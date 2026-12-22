import { randomBytes } from "crypto";
import { Request, Response } from "express";
import mongoose, { FilterQuery } from "mongoose";
import PaymentEventModel, {
  EVENT_OUTCOMES,
  EVENT_TYPES,
  IPaymentEvent,
} from "../../models/payment-event.model";
import PaymentModel, {
  ATTEMPT_STATUSES,
  Bank,
  IPayment,
  PAYMENT_FEES,
  PaymentDocument,
} from "../../models/payment.model";
import RequestModel from "../../models/request.model";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { APP_STATUS, ROLES } from "../../utils/constants";
import { pageOf } from "../../utils/paging";
import { bankOptions, enabledBanks, isBank, paymentGateway, providers } from "../../utils/payments";
import { BANK_TIMEOUT_MS, BankProvider } from "../../utils/payments/provider";
import { fireEvent } from "../../utils/notify";
import { logPayment, shouldLogCheck } from "../../utils/payments/log";
import { issueReceipt } from "../../utils/payments/receipt";
import { notifyUser } from "../notifications/user-notification.controller";
import { dueFeeOf, settleDueFee } from "../requests/request.controller";

type Id = mongoose.Types.ObjectId | string;

const MINUTE_MS = 60 * 1000;
const FEE_WORDS: Record<string, string> = {
  APPLICATION: "application fee",
  RE_AUDIT: "re-audit fee",
  CERTIFICATE: "certificate fee",
};
// How long after its expiry an attempt is still checked with the bank.
const CHECK_AFTER_EXPIRY_MS = 15 * MINUTE_MS;
// The result page asks every few seconds; the bank isn't asked more than this.
const MIN_CHECK_GAP_MS = 3000;

const load = (id: Id) => PaymentModel.findById(id).select("+session_id +payment_token");

// 16 letters and digits: the time, then a random part.
const newTxid = () =>
  (Date.now().toString(36).padStart(8, "0") + randomBytes(4).toString("hex")).toUpperCase();

async function flagForReview(
  payment: PaymentDocument,
  reason: "MISMATCH" | "NOT_DUE",
  detail?: unknown,
) {
  const flagged = await PaymentModel.findOneAndUpdate(
    { _id: payment._id, review_reason: null, applied_at: null },
    { $set: { review_reason: reason, ...(reason === "MISMATCH" ? { status: "FAILED" } : {}) } },
  );
  if (!flagged) return;
  await logPayment(
    payment,
    reason,
    "WARNING",
    reason === "MISMATCH"
      ? "The bank reports another amount, currency or transaction than ours. Not counted as paid: compare it with the bank's portal."
      : "Paid, but no fee was due any more (paid twice, or the request moved on). Refund it.",
    detail,
  );
  await fireEvent("PAYMENT_UNDER_REVIEW", payment.request, {
    amount: payment.amount,
    currency: payment.currency,
    fee: FEE_WORDS[payment.fee],
    bank: payment.bank,
  });
  console.error(`[payments] ${payment.bank} ${payment.txid} needs review: ${reason}`);
  const admins = await UserModel.find({ role: ROLES.ADMIN, is_active: { $ne: false } })
    .select("_id")
    .lean();
  await Promise.all(
    admins.map((admin) =>
      notifyUser(admin._id, payment.request, "PAYMENT_REVIEW", {
        single_id: payment.single_id,
        bank: payment.bank,
        txid: payment.txid,
        reason,
      }),
    ),
  );
}

// Moves the request on for a paid attempt. Safe to repeat: the request
// remembers the payments that moved it.
async function apply(payment: PaymentDocument) {
  if (payment.applied_at || payment.review_reason) return;
  const { _id, request, fee, amount, currency, bank } = payment;
  const moved =
    (await settleDueFee(request, { payment: { id: _id, fee, amount, currency, bank } })) ??
    (await RequestModel.exists({ _id: request, settled_payments: _id }));
  if (!moved) return flagForReview(payment, "NOT_DUE");
  // Only the call that marks it logs and notifies: a callback and a status check
  // can arrive together.
  const marked = await PaymentModel.updateOne(
    { _id, applied_at: null },
    { $set: { applied_at: new Date() } },
  );
  if (!marked.modifiedCount) return;
  await logPayment(payment, "APPLIED", "SUCCESS", `The ${fee} fee moved the request on.`);
  // The payment stands without it: opening the receipt tries again.
  const receipt = await issueReceipt(_id).catch((error: Error) => {
    console.error(`[payments] ${payment.txid} receipt:`, error.message);
    return null;
  });
  await fireEvent("PAYMENT_PAID", request, {
    amount: amount,
    currency,
    fee: FEE_WORDS[fee],
    bank,
    receipt_no: receipt?.no ?? "",
    payment_id: _id,
  });
}

// Asks the bank about an attempt and records the answer. Throws when the bank
// can't be reached, leaving the attempt as it was.
async function settle(id: Id): Promise<PaymentDocument | null> {
  const payment = await load(id);
  if (!payment || payment.review_reason) return payment;
  if (payment.status === "PAID") {
    await apply(payment);
    return load(id);
  }

  let answer: Awaited<ReturnType<BankProvider["check"]>>;
  try {
    answer = await providers[payment.bank].check(payment);
  } catch (error) {
    await logPayment(
      payment,
      "CHECK_ERROR",
      "FAILED",
      `The bank could not be asked or gave no usable answer: ${(error as Error).message}`,
    );
    throw error;
  }
  const checkMessage =
    answer.state === "PAID"
      ? "Bank says: paid"
      : answer.state === "FAILED"
        ? "Bank says: declined or cancelled"
        : "Bank says: not paid yet";
  if (await shouldLogCheck(id, checkMessage)) {
    await logPayment(
      payment,
      "CHECK",
      answer.state === "PAID" ? "SUCCESS" : answer.state === "FAILED" ? "FAILED" : "PENDING",
      checkMessage,
      answer.raw,
    );
  }
  const seen = { raw_status: answer.raw, last_checked_at: new Date() };

  if (answer.state === "PAID") {
    if (
      answer.txid !== payment.txid ||
      answer.amount !== payment.amount ||
      answer.currency !== payment.currency
    ) {
      await PaymentModel.updateOne({ _id: id }, { $set: seen });
      await flagForReview(payment, "MISMATCH", {
        ours: { txid: payment.txid, amount: payment.amount, currency: payment.currency },
        bank: { txid: answer.txid, amount: answer.amount, currency: answer.currency },
      });
      return load(id);
    }
    const paid = await PaymentModel.findOneAndUpdate(
      { _id: id, status: { $ne: "PAID" }, review_reason: null },
      {
        $set: {
          ...seen,
          status: "PAID",
          paid_at: new Date(),
          bank_reference: answer.reference,
          payment_method: answer.method ?? null,
          payer_account: answer.payerAccount ?? null,
          payer_bank: answer.payerBank ?? null,
        },
      },
      { new: true },
    );
    if (paid) {
      await logPayment(
        payment,
        "PAID",
        "SUCCESS",
        `Bank confirmed the payment of ${payment.amount} ${payment.currency}` +
          (answer.reference ? ` (bank reference ${answer.reference}).` : "."),
      );
    }
    // Someone else (callback, status check, reconcile) got here first.
    await apply(paid ?? (await load(id))!);
    return load(id);
  }

  await PaymentModel.updateOne({ _id: id }, { $set: seen });
  const ended =
    answer.state === "FAILED" ? "FAILED" : payment.expires_at < new Date() ? "EXPIRED" : null;
  if (ended) {
    const moved = await PaymentModel.updateOne(
      { _id: id, status: "PENDING" },
      { $set: { status: ended } },
    );
    if (moved.modifiedCount) {
      await logPayment(
        payment,
        ended,
        "FAILED",
        ended === "FAILED"
          ? "The bank declined or cancelled the payment."
          : "The payment was not made in time and expired.",
      );
      await fireEvent(ended === "FAILED" ? "PAYMENT_FAILED" : "PAYMENT_EXPIRED", payment.request, {
        amount: payment.amount,
        currency: payment.currency,
        fee: FEE_WORDS[payment.fee],
        bank: payment.bank,
      });
    }
  }
  return load(id);
}

// Attempts the bank may still report as paid.
const unsettled = (now = new Date()): FilterQuery<IPayment> => ({
  review_reason: null,
  $or: [
    { status: "PENDING" },
    { status: { $ne: "PAID" }, check_until: { $gt: now } },
    { status: "PAID", applied_at: null },
  ],
});

// Checks every open attempt of a request. True when one of them has paid.
async function settleOpen(request: Id): Promise<boolean> {
  let paid = false;
  for (const { _id } of await PaymentModel.find({ request, ...unsettled() }).select("_id")) {
    const payment = await settle(_id);
    if (payment?.status === "PAID" && payment.applied_at) paid = true;
  }
  return paid;
}

// Stops the bank from taking the money, where it can be asked to.
async function cancelAttempt(payment: PaymentDocument): Promise<void> {
  await providers[payment.bank].close?.(payment);
  const moved = await PaymentModel.updateOne(
    { _id: payment._id, status: "PENDING" },
    { $set: { status: "CANCELLED" } },
  );
  if (moved.modifiedCount) {
    await logPayment(
      payment,
      "CANCELLED",
      "INFO",
      "Cancelled: replaced by another attempt, or the request stopped waiting for the fee.",
    );
  }
}

// Before a request stops waiting for its fee. BUSY: an open payment page could
// still take the money, and the bank has no way to close it.
export async function releasePayments(request: Id): Promise<"FREE" | "PAID" | "BUSY"> {
  if (await settleOpen(request)) return "PAID";
  const payable = await PaymentModel.find({
    request,
    status: { $in: ["PENDING", "CANCELLED"] },
    expires_at: { $gt: new Date() },
  }).select("+session_id +payment_token");
  let busy = false;
  for (const payment of payable) {
    if (providers[payment.bank].close) {
      try {
        await cancelAttempt(payment);
      } catch (error) {
        console.error(`[payments] ${payment.txid} not closed:`, (error as Error).message);
        busy = true;
      }
    } else if (payment.session_id) busy = true;
  }
  return busy ? "BUSY" : "FREE";
}

export const config = (_req: Request, res: Response) =>
  CommonUtil.success(res, "Success", {
    gateway: paymentGateway(),
    banks: bankOptions(),
  });

// Starts paying whatever fee the request is waiting for. The amount and the kind
// of fee come from the request, never from the caller.
export const start = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const bank: unknown = req.body?.bank;
    if (!isBank(bank) || !enabledBanks().includes(bank)) {
      return CommonUtil.fail(res, -1, "Choose a bank.");
    }
    const provider = providers[bank];
    if (!provider.ready()) return CommonUtil.fail(res, -1, "This bank is not available yet.");

    const waiting = {
      _id: id,
      applicant: req.applicant!._id,
      status: APP_STATUS.AWAITING_PAYMENT,
    };
    if (!(await RequestModel.exists(waiting))) {
      return CommonUtil.fail(res, 0, "There is no payment due on this request.");
    }
    // Never pay twice: an earlier attempt may have been paid already.
    try {
      if (await settleOpen(id)) return CommonUtil.success(res, "Already paid.", { paid: true });
    } catch (error) {
      console.error(`[payments] ${id}:`, (error as Error).message);
      return CommonUtil.fail(
        res,
        -1,
        "Your earlier payment could not be checked with the bank. Please try again in a few minutes.",
      );
    }
    const due = await RequestModel.findOne(waiting).lean();
    if (!due || !due.payment_amount || !due.payment_currency) {
      return CommonUtil.fail(res, 0, "There is no payment due on this request.");
    }
    const fee = dueFeeOf(due);
    const now = Date.now();

    const reply = (payment: PaymentDocument) =>
      CommonUtil.success(res, "Success", {
        payment_id: payment._id,
        bank: payment.bank,
        ...provider.checkout(payment),
      });

    const open = await PaymentModel.findOne({ request: id, fee, status: "PENDING" }).select(
      "+session_id +payment_token",
    );
    if (open) {
      const unopened = !!providers[open.bank].open && !open.session_id;
      if (unopened && now - open.createdAt.getTime() < 2 * BANK_TIMEOUT_MS) {
        return CommonUtil.fail(res, -1, "The payment is already being started. Please wait.");
      }
      // The bank's page is still good for a while: go back to it. ABA takes each
      // number once, so its window always opens on a new one.
      if (
        open.session_id &&
        open.bank === bank &&
        open.amount === due.payment_amount &&
        open.currency === due.payment_currency &&
        open.expires_at.getTime() > now + MINUTE_MS
      ) {
        return reply(open);
      }
      await cancelAttempt(open);
    }

    const expiresAt = now + provider.lifetimeMinutes() * MINUTE_MS;
    let payment: PaymentDocument;
    try {
      payment = await PaymentModel.create({
        request: id,
        applicant: req.applicant!._id,
        single_id: due.single_id,
        bank,
        fee,
        request_type: due.request_type,
        amount: due.payment_amount,
        currency: due.payment_currency,
        txid: newTxid(),
        locale: req.body?.locale === "en" ? "en" : "km",
        expires_at: new Date(expiresAt),
        check_until: new Date(expiresAt + CHECK_AFTER_EXPIRY_MS),
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      return CommonUtil.fail(res, -1, "The payment is already being started. Please wait.");
    }

    await logPayment(
      payment,
      "CREATED",
      "INFO",
      `Payment started with ${bank}: ${fee} fee, ${due.payment_amount} ${due.payment_currency}.`,
    );
    if (provider.open) {
      try {
        const session = await provider.open(payment);
        payment.session_id = session.sessionId;
        payment.payment_token = session.token;
        payment.raw_session = session.raw;
        await payment.save();
        await logPayment(payment, "SESSION_OPENED", "SUCCESS", `${bank} accepted the payment.`);
      } catch (error) {
        console.error(`[payments] ${bank} ${payment.txid}:`, (error as Error).message);
        await PaymentModel.updateOne({ _id: payment._id }, { $set: { status: "FAILED" } });
        await logPayment(
          payment,
          "SESSION_FAILED",
          "FAILED",
          `${bank} refused or could not be reached when starting: ${(error as Error).message}`,
        );
        return CommonUtil.fail(
          res,
          -1,
          "The bank is not available right now. Please try again, or choose another bank.",
        );
      }
    }
    return reply(payment);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The result page and the open payment dialog ask this.
export const status = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid payment id");
    let payment = await PaymentModel.findOne({ _id: id, applicant: req.applicant!._id });
    if (!payment) return CommonUtil.fail(res, 0, "Payment not found");
    const checkedAt = payment.last_checked_at?.getTime() ?? 0;
    if (
      Date.now() - checkedAt > MIN_CHECK_GAP_MS &&
      (await PaymentModel.exists({ _id: id, ...unsettled() }))
    ) {
      try {
        payment = (await settle(id)) ?? payment;
      } catch (error) {
        // The bank didn't answer: show what we know, the page asks again.
        console.error(`[payments] ${payment.bank} ${payment.txid}:`, (error as Error).message);
      }
    }
    return CommonUtil.success(res, "Success", {
      _id: payment._id,
      request: payment.request,
      single_id: payment.single_id,
      bank: payment.bank,
      fee: payment.fee,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      bank_reference: payment.bank_reference,
      paid_at: payment.paid_at,
      needs_review: !!payment.review_reason,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The receipts of a request, newest first.
export const receipts = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const payments = await PaymentModel.find({
      request: id,
      applicant: req.applicant!._id,
      status: "PAID",
      applied_at: { $ne: null },
    })
      .select("fee amount currency paid_at")
      .sort({ paid_at: -1 })
      .lean();
    return CommonUtil.success(res, "Success", payments);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const receipt = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid payment id");
    const payment = await PaymentModel.findOne({ _id: id, applicant: req.applicant!._id });
    const issued = payment && (await issueReceipt(payment._id));
    if (!issued) return CommonUtil.fail(res, 0, "There is no receipt for this payment.");
    return CommonUtil.success(res, "Success", {
      ...issued,
      request: payment.request,
      single_id: payment.single_id,
      bank: payment.bank,
      amount: payment.amount,
      paid_at: payment.paid_at,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// A bank's callback is only a hint: whatever it says, the bank is asked. It gets
// its 200 first; if the check fails here, the reconcile job repeats it.
async function onCallback(bank: Bank, body: unknown, match: FilterQuery<IPayment>) {
  try {
    const payment = await PaymentModel.findOneAndUpdate(
      { bank, ...match },
      { $set: { raw_callback: body } },
    );
    if (payment) {
      await logPayment(payment, "CALLBACK", "INFO", `${bank} called us about this payment.`, body);
      await settle(payment._id);
    }
  } catch (error) {
    console.error(`[payments] ${bank} callback:`, (error as Error).message);
  }
}

export const acledaCallback = (req: Request, res: Response) => {
  const { _transactionid: txid, _paymenttokenid: token } = req.body ?? {};
  if (typeof txid !== "string" || !txid || typeof token !== "string" || !token) {
    return res.status(400).json({ status: 0, message: "Invalid callback" });
  }
  res.json({ status: 1, message: "Received" });
  void onCallback("ACLEDA", req.body, { txid, payment_token: token });
};

export const abaCallback = (req: Request, res: Response) => {
  const txid: unknown = req.body?.tran_id;
  if (typeof txid !== "string" || !txid) {
    return res.status(400).json({ status: 0, message: "Invalid callback" });
  }
  res.json({ status: 1, message: "Received" });
  void onCallback("ABA", req.body, { txid });
};

// Catches payments whose callback never arrived and whose payer didn't come back.
export async function reconcileBankPayments(): Promise<void> {
  const open = await PaymentModel.find({
    ...unsettled(),
    createdAt: { $lt: new Date(Date.now() - MINUTE_MS) },
  }).select("_id bank txid");
  for (const { _id, bank, txid } of open) {
    // Its credentials were removed: nobody to ask.
    if (!providers[bank].ready()) continue;
    try {
      await settle(_id);
    } catch (error) {
      console.error(`[payments] ${bank} ${txid}:`, (error as Error).message);
    }
  }
}

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
const day = (value: unknown, end = false) => {
  const date = new Date(`${text(value)}T${end ? "23:59:59.999" : "00:00:00"}+07:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

// ?status= ?bank= ?fee= ?request_type= ?request= (its number) ?review=1 ?from= ?to=
// (dates, Phnom Penh time).
export const adminList = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = pageOf(req, 20);
    const { query } = req;
    const condition: FilterQuery<IPayment> = {};
    if (ATTEMPT_STATUSES.some((s) => s === query.status)) condition.status = query.status;
    if (isBank(query.bank)) condition.bank = query.bank;
    if (PAYMENT_FEES.some((f) => f === query.fee)) condition.fee = query.fee;
    if (text(query.request_type)) condition.request_type = text(query.request_type);
    if (text(query.request)) condition.single_id = text(query.request);
    if (query.review === "1") condition.review_reason = { $ne: null };
    const from = day(query.from);
    const to = day(query.to, true);
    if (from || to) {
      condition.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    }
    const [payments, total] = await Promise.all([
      PaymentModel.find(condition)
        .populate("applicant", "first_name_en last_name_en first_name_kh last_name_kh email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PaymentModel.countDocuments(condition),
    ]);
    return CommonUtil.success(res, "Success", { payments, total, page, limit });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// One payment, for finance.
export const adminGet = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid payment id");
    const payment = await PaymentModel.findById(id)
      .populate(
        "applicant",
        "first_name_en last_name_en first_name_kh last_name_kh email mobile_phone",
      )
      .lean();
    if (!payment) return CommonUtil.fail(res, 0, "Payment not found");
    const siblings = await PaymentModel.find({ request: payment.request })
      .select("fee bank amount currency status createdAt paid_at txid")
      .sort({ createdAt: -1 })
      .lean();
    const events = await PaymentEventModel.find({ payment: payment._id })
      .select("type outcome message detail createdAt")
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    return CommonUtil.success(res, "Success", {
      ...payment,
      attempts: siblings,
      events,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The payment log of every bank, newest first.
// ?bank= ?outcome= ?type= ?request= (its number) ?txid= ?from= ?to= (dates, Phnom Penh time)
export const adminLogs = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = pageOf(req, 20);
    const { query } = req;
    const condition: FilterQuery<IPaymentEvent> = {};
    if (isBank(query.bank)) condition.bank = query.bank;
    if (EVENT_OUTCOMES.some((o) => o === query.outcome)) condition.outcome = query.outcome as never;
    if (EVENT_TYPES.some((t) => t === query.type)) condition.type = query.type as never;
    if (text(query.request)) condition.single_id = text(query.request);
    if (text(query.txid)) condition.txid = text(query.txid);
    const from = day(query.from);
    const to = day(query.to, true);
    if (from || to) {
      condition.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    }
    const [events, total] = await Promise.all([
      PaymentEventModel.find(condition)
        .select("-detail")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PaymentEventModel.countDocuments(condition),
    ]);
    return CommonUtil.success(res, "Success", { events, total, page, limit });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
