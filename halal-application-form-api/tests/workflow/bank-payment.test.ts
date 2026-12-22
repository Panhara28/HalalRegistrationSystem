import { createHmac } from "crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../src/app";
import { reconcileBankPayments } from "../../src/controllers/payments/bank-payment.controller";
import { runAutoRejectUnpaidJob } from "../../src/jobs/auto-reject-unpaid";
import PaymentEventModel from "../../src/models/payment-event.model";
import PaymentModel from "../../src/models/payment.model";
import RequestModel from "../../src/models/request.model";
import RequestTrackingModel from "../../src/models/request-tracking.model";
import UserNotificationModel from "../../src/models/user-notification.model";
import { APP_STATUS, PAYMENT_DEADLINE_MS, PAYMENT_STATUS, ROLES } from "../../src/utils/constants";
import { abaHash } from "../../src/utils/payments/aba";
import { acledaHash } from "../../src/utils/payments/acleda";
import { receiptLines } from "../../src/utils/payments/receipt";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  createApplicant,
  createRequest,
  createUser,
  seedDefaultRoles,
} from "../helpers/factories";

useDatabase();

// The banks' servers are replaced here; everything on our side is real.
const FEE = 1060000;
const MINUTE = 60 * 1000;

type Sent = Record<string, unknown> & { xpayTransaction?: Record<string, string> };
type Reported = { amount?: number; currency?: string; txid?: string };

let applicant: Awaited<ReturnType<typeof createApplicant>>;
let sent: { url: string; body: Sent }[];
let sessions: number;
// What the bank says about the payment: null is "not paid".
// The currency of the account an ABA payer paid from, when it isn't the fee's.
let payerCurrency: string | null;
let abaDetails: boolean;
let paid: Reported | null;
let down: boolean;

beforeEach(async () => {
  await seedDefaultRoles();
  applicant = await createApplicant();
  sent = [];
  sessions = 0;
  paid = null;
  down = false;
  payerCurrency = null;
  abaDetails = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("ACLEDA_MERCHANT_ID", "merchant=");
  vi.stubEnv("ACLEDA_LOGIN_ID", "login");
  vi.stubEnv("ACLEDA_PASSWORD", "password");
  vi.stubEnv("ACLEDA_SECRET_KEY", "secret");
  vi.stubEnv("ABA_MERCHANT_ID", "aba-merchant");
  vi.stubEnv("ABA_API_KEY", "aba-key");
  vi.stubEnv("PAYMENT_RETURN_BASE_URL", "https://halal.example");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (down) throw new Error("timeout");
    const body = JSON.parse(String(init.body)) as Sent;
    sent.push({ url, body });
    if (url.endsWith("/openSessionV2")) {
      sessions++;
      return Response.json({
        result: {
          code: 0,
          errorDetails: "SUCCESS",
          sessionid: `session-${sessions}`,
          xTran: { paymentTokenid: `token-${sessions}` },
        },
      });
    }
    if (url.endsWith("/getTxnStatus")) {
      if (!paid) return Response.json({ result: { code: 1, errorDetails: "NOT FOUND" } });
      const payment = await PaymentModel.findOne({ payment_token: body.paymentTokenid });
      return Response.json({
        result: {
          code: 0,
          errorDetails: "SUCCESS",
          coreRefNum: "FT123",
          payerAccountNo: "855******041",
          bankName: "Acleda Bank Plc.",
          paymentMethod: "khqr",
          xTran: {
            txid: paid.txid ?? payment!.txid,
            purchaseAmount: paid.amount ?? FEE,
            purchaseCurrency: paid.currency ?? "KHR",
          },
        },
      });
    }
    if (url.endsWith("/check-transaction-2")) {
      if (!paid)
        return Response.json({ status: { code: "00" }, data: { payment_status: "PENDING" } });
      return Response.json({
        status: { code: "00" },
        data: {
          payment_status: "APPROVED",
          original_amount: paid.amount ?? FEE,
          payment_currency: payerCurrency ?? paid.currency ?? "KHR",
          apv: "123456",
        },
      });
    }
    if (url.endsWith("/transaction-detail")) {
      if (!abaDetails) return Response.json({ status: { code: "00" } });
      return Response.json({
        status: { code: "00" },
        data: {
          payment_status: "APPROVED",
          original_amount: paid?.amount ?? FEE,
          original_currency: paid?.currency ?? "KHR",
          payment_amount: 37.5,
          payment_currency: payerCurrency ?? paid?.currency ?? "KHR",
          apv: "123456",
          payer_account: "*002",
          bank_name: "ABA Bank",
        },
      });
    }
    return Response.json({ status: { code: "00" } });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const due = (overrides: Record<string, unknown> = {}) =>
  createRequest({
    applicant: applicant.applicant._id,
    status: APP_STATUS.AWAITING_PAYMENT,
    payment_gateway: "BANK",
    payment_status: PAYMENT_STATUS.UNPAID,
    payment_amount: FEE,
    payment_currency: "KHR",
    ...overrides,
  });
const post = (path: string, body: object = {}, token = applicant.token) =>
  request(app).post(path).set(bearer(token)).send(body);
const start = (id: unknown, bank = "ACLEDA") => post(`/v1/requests/${id}/payments`, { bank });
const statusOf = async (id: unknown) =>
  (await request(app).get(`/v1/payments/${id}/status`).set(bearer(applicant.token))).body.data;
// Status checks are spaced out; let the next one through.
const letCheck = () => PaymentModel.updateMany({}, { $set: { last_checked_at: null } });
const reload = async (id: unknown) => (await RequestModel.findById(id).lean())!;
const calls = (path: string) => sent.filter((call) => call.url.endsWith(path));

describe("hashes", () => {
  it("makes ACLEDA's uppercase hex HMAC-SHA512 of the joined fields", () => {
    const hash = acledaHash("4CCF4B77E2E001");
    expect(hash).toMatch(/^[0-9A-F]{128}$/);
    expect(hash).toBe(
      createHmac("sha512", "secret")
        .update("merchant=loginpassword4CCF4B77E2E001")
        .digest("hex")
        .toUpperCase(),
    );
  });
});

describe("starting a payment", () => {
  it("opens an ACLEDA session for the fee on record and returns its payment page", async () => {
    const record = await due();
    const res = await post(`/v1/requests/${record._id}/payments`, {
      bank: "ACLEDA",
      locale: "en",
      amount: 1,
      fee: "CERTIFICATE",
    });

    const order = calls("/openSessionV2")[0]!.body;
    const txid = order.xpayTransaction!.txid!;
    expect(txid).toMatch(/^[0-9A-Z]{16}$/);
    expect(order.hash).toBe(acledaHash(txid));
    expect(order.xpayTransaction).toMatchObject({
      purchaseAmount: String(FEE),
      purchaseCurrency: "KHR",
      expiryTime: "5",
    });
    expect(order.xpayTransaction!.purchaseDesc!.length).toBeLessThanOrEqual(16);

    const { payment_id, action, fields } = res.body.data;
    expect(action).toMatch(/\/MOCHALALREGISTRATION\/paymentPage\.jsp$/);
    expect(fields).toMatchObject({
      merchantID: "merchant=",
      sessionid: "session-1",
      paymenttokenid: "token-1",
      amount: String(FEE),
      currencytype: "KHR",
      transactionID: txid,
      successUrlToReturn: `https://halal.example/en/payments/${payment_id}`,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password|secret/);
    expect((await PaymentModel.findById(payment_id))!.fee).toBe("APPLICATION");
  });

  it("returns the form for ABA's checkout window, signed in PayWay's field order", async () => {
    const record = await due();
    const { payment_id, action, fields } = (await start(record._id, "ABA")).body.data;

    expect(action).toBe(
      "https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase",
    );
    // Without payment_gate=0 PayWay answers with JSON, not its checkout page.
    expect(fields).toMatchObject({
      payment_gate: "0",
      skip_success_page: "1",
      view_type: "popup",
      payment_option: "abapay_khqr",
      cancel_url: `https://halal.example/km/applications/${record._id}`,
      continue_success_url: `https://halal.example/km/payments/${payment_id}`,
    });
    expect(Buffer.from(fields.return_url, "base64").toString()).toBe(
      "https://halal.example/v1/payments/aba/callback",
    );
    expect(fields.hash).toBe(
      abaHash([
        fields.req_time,
        "aba-merchant",
        fields.tran_id,
        String(FEE),
        "purchase",
        "abapay_khqr",
        fields.return_url,
        fields.cancel_url,
        fields.continue_success_url,
        "KHR",
        "15",
        "1",
      ]),
    );
  });

  it("opens ABA's window on a new number each time, closing the one before", async () => {
    const record = await due();
    const first = (await start(record._id, "ABA")).body.data;
    const second = (await start(record._id, "ABA")).body.data;
    expect(second.fields.tran_id).not.toBe(first.fields.tran_id);
    expect(calls("/close-transaction")[0]!.body.tran_id).toBe(first.fields.tran_id);
  });

  it("refuses other applicants, unknown banks and requests with nothing due", async () => {
    const record = await due();
    const other = await createApplicant();

    const foreign = await post(`/v1/requests/${record._id}/payments`, { bank: "ABA" }, other.token);
    expect(foreign.body.status).toBe(0);
    expect((await start(record._id, "WING")).body.status).toBe(-1);
    const approved = await due({ status: APP_STATUS.APPROVED });
    expect((await start(approved._id)).body.status).toBe(0);
    expect(await PaymentModel.countDocuments()).toBe(0);
  });

  it("goes back to an open ACLEDA session, and opens a new one once it expired", async () => {
    const record = await due();
    const first = (await start(record._id)).body.data;
    expect((await start(record._id)).body.data.payment_id).toBe(first.payment_id);
    expect(sessions).toBe(1);

    await PaymentModel.updateMany({}, { $set: { expires_at: new Date(Date.now() - 1000) } });
    const second = (await start(record._id)).body.data;
    expect(second.payment_id).not.toBe(first.payment_id);
    expect(second.fields.transactionID).not.toBe(first.fields.transactionID);
    expect((await PaymentModel.findById(first.payment_id))!.status).toBe("EXPIRED");
  });

  it("opens one payment when the button is pressed twice", async () => {
    const record = await due();
    await PaymentModel.init();
    await Promise.all([start(record._id), start(record._id), start(record._id)]);
    expect(sessions).toBe(1);
    expect(await PaymentModel.countDocuments({ status: "PENDING" })).toBe(1);
  });

  it("closes the ABA payment when the applicant switches to ACLEDA", async () => {
    const record = await due();
    const first = (await start(record._id, "ABA")).body.data;
    await start(record._id, "ACLEDA");
    expect(calls("/close-transaction")[0]!.body.tran_id).toBe(first.fields.tran_id);
    expect((await PaymentModel.findById(first.payment_id))!.status).toBe("CANCELLED");
  });

  it("leaves the request as it was when the bank is down", async () => {
    const record = await due();
    down = true;
    expect((await start(record._id)).body.status).toBe(-1);
    expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
    down = false;
    expect((await start(record._id)).body.status).toBe(1);
  });
});

describe("confirming a payment", () => {
  it.each(["ACLEDA", "ABA"])("moves the request on once %s says it is paid", async (bank) => {
    const record = await due();
    const { payment_id } = (await start(record._id, bank)).body.data;

    expect((await statusOf(payment_id)).status).toBe("PENDING");
    expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
    paid = {};
    await letCheck();
    expect(await statusOf(payment_id)).toMatchObject({ status: "PAID", needs_review: false });

    expect(await reload(record._id)).toMatchObject({
      status: APP_STATUS.REQUEST,
      payment_status: PAYMENT_STATUS.PAID,
    });
  });

  it.each(["NEW_HALAL_CERT", "RENEW_HALAL_CERT"])("covers the three fees of %s", async (type) => {
    paid = {};
    const base = {
      request_type: type,
      ...(type === "NEW_HALAL_CERT"
        ? {}
        : { certificate_snapshot: { status: "APPROVED" }, payment_gateway: null }),
    };
    const pay = async (overrides: Record<string, unknown>) => {
      const record = await due({ ...base, ...overrides });
      paid = null;
      const { payment_id } = (await start(record._id)).body.data;
      paid = {};
      await letCheck();
      await statusOf(payment_id);
      const { fee, applied_at } = (await PaymentModel.findById(payment_id))!;
      expect(applied_at).toBeTruthy();
      return [fee, (await reload(record._id)).status];
    };

    expect(await pay({})).toEqual(["APPLICATION", APP_STATUS.REQUEST]);
    expect(await pay({ request_types: "RE_AUDIT_REQUEST" })).toEqual([
      "RE_AUDIT",
      APP_STATUS.EXPERT_REVIEW,
    ]);
    const certificate = { certificate_khr: 1, product_count: 1, unit_khr: 1, amount: FEE };
    expect(await pay({ certificate_fee: { ...certificate, paid_at: null } })).toEqual([
      "CERTIFICATE",
      APP_STATUS.APPROVED,
    ]);
  });

  it("counts repeated callbacks and status checks once", async () => {
    const record = await due();
    const { payment_id, fields } = (await start(record._id)).body.data;
    paid = {};
    const callback = () =>
      request(app).post("/v1/payments/acleda/callback").send({
        _paymenttokenid: fields.paymenttokenid,
        _transactionid: fields.transactionID,
        _resultCode: 0,
        _paymentresult: "SUCCESS",
        _amount: FEE,
      });
    const answers = await Promise.all([callback(), callback(), callback(), statusOf(payment_id)]);
    expect(answers[0].status).toBe(200);

    await vi.waitFor(async () =>
      expect((await PaymentModel.findById(payment_id))!.applied_at).toBeTruthy(),
    );
    await callback();
    const entries = await RequestTrackingModel.find({ ref_id: record._id });
    expect(entries.map((entry) => entry.status)).toEqual(["CONFIRM_PAYMENT"]);
    expect((await PaymentModel.findById(payment_id))!.review_reason).toBeNull();
  });

  it("doesn't trust a callback the bank doesn't confirm", async () => {
    const record = await due();
    const { payment_id, fields } = (await start(record._id, "ABA")).body.data;
    await request(app)
      .post("/v1/payments/aba/callback")
      .send({ tran_id: fields.tran_id, status: "0", payment_amount: FEE });

    await vi.waitFor(() => expect(calls("/check-transaction-2")).toHaveLength(1));
    expect((await PaymentModel.findById(payment_id))!.status).toBe("PENDING");
    expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
  });

  it.each([{ amount: 100 }, { currency: "USD" }, { txid: "SOMEONEELSES0000" }])(
    "flags a payment that differs from the fee: %o",
    async (difference) => {
      const { user } = await createUser(ROLES.ADMIN);
      const record = await due();
      const { payment_id } = (await start(record._id)).body.data;
      paid = difference;

      expect(await statusOf(payment_id)).toMatchObject({ status: "FAILED", needs_review: true });
      expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
      const alert = await UserNotificationModel.findOne({ user: user._id }).lean();
      expect(alert?.type).toBe("PAYMENT_REVIEW");
    },
  );

  it("accepts a Riel fee paid through ABA from a Dollar account", async () => {
    const record = await due();
    const { payment_id } = (await start(record._id, "ABA")).body.data;
    paid = {};
    payerCurrency = "USD";

    expect(await statusOf(payment_id)).toMatchObject({ status: "PAID", needs_review: false });
    expect(await PaymentModel.findById(payment_id)).toMatchObject({
      amount: FEE,
      currency: "KHR",
      payer_account: "*002",
    });
    expect((await reload(record._id)).payment_status).toBe(PAYMENT_STATUS.PAID);
  });

  it.each([{ amount: 100 }, { currency: "USD" }])(
    "flags an ABA payment from a Dollar account that differs from the fee: %o",
    async (difference) => {
      const record = await due();
      const { payment_id } = (await start(record._id, "ABA")).body.data;
      paid = difference;
      payerCurrency = "USD";

      expect(await statusOf(payment_id)).toMatchObject({ status: "FAILED", needs_review: true });
      expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
    },
  );

  it("waits while ABA has no details of a payment in another currency", async () => {
    const record = await due();
    const { payment_id } = (await start(record._id, "ABA")).body.data;
    paid = {};
    payerCurrency = "USD";
    abaDetails = false;
    expect(await statusOf(payment_id)).toMatchObject({ status: "PENDING", needs_review: false });

    abaDetails = true;
    await letCheck();
    expect(await statusOf(payment_id)).toMatchObject({ status: "PAID" });
  });

  describe("receipt", () => {
    const receiptOf = async (id: unknown, token = applicant.token) =>
      (await request(app).get(`/v1/payments/${id}/receipt`).set(bearer(token))).body;
    const pay = async (overrides: Record<string, unknown> = {}) => {
      const record = await due({
        name_kh: "ក្រុមហ៊ុន",
        name_en: "Test Co",
        company_size: "SMALL_BUSINESS",
        reference: { ad_full_name: "Sok Dara" },
        ...overrides,
      });
      const { payment_id } = (await start(record._id, "ABA")).body.data;
      paid = { amount: Number(record.payment_amount) };
      await statusOf(payment_id);
      return { record, payment_id };
    };
    const linesOf = (body: { data: { lines: { quantity: number; unit_fee: number }[] } }) =>
      body.data.lines.map(({ quantity, unit_fee }) => [quantity, unit_fee]);

    it("is issued once, with what was paid for, and never changes", async () => {
      const { record, payment_id } = await pay({ payment_amount: 1_060_000 });
      const first = await receiptOf(payment_id);
      expect(first.data).toMatchObject({
        no: expect.stringMatching(/^HAL-RCP-\d{4}-0001$/),
        single_id: record.single_id,
        entity_kh: "ក្រុមហ៊ុន",
        entity_en: "Test Co",
        requested_by: "Sok Dara",
        bank: "ABA",
        amount: 1_060_000,
      });
      expect(linesOf(first)).toEqual([
        [1, 60_000],
        [1, 1_000_000],
      ]);

      await record.updateOne({ $set: { name_en: "Renamed", company_size: "LARGE_BUSINESS" } });
      expect((await receiptOf(payment_id)).data).toEqual(first.data);
      const list = await request(app)
        .get(`/v1/requests/${record._id}/receipts`)
        .set(bearer(applicant.token));
      expect(list.body.data).toMatchObject([{ _id: payment_id, amount: 1_060_000 }]);

      const second = await pay({ payment_amount: 1_060_000 });
      expect((await receiptOf(second.payment_id)).data.no).toMatch(/-0002$/);
    });

    it("is only for the applicant, and only once paid", async () => {
      const { payment_id } = await pay({ payment_amount: 1_060_000 });
      const other = await createApplicant();
      expect((await receiptOf(payment_id, other.token)).status).toBe(0);

      const record = await due();
      const open = (await start(record._id, "ACLEDA")).body.data;
      expect((await receiptOf(open.payment_id)).status).toBe(0);
    });

    it.each([
      ["APPLICATION", "RENEW_HALAL_CERT", "MEDIUM_BUSINESS", 1_560_000, [60_000, 1_500_000]],
      ["RE_AUDIT", "NEW_HALAL_CERT", "LARGE_BUSINESS", 1_000_000, [1_000_000]],
      ["CERTIFICATE", "NEW_HALAL_CERT", "SMALL_BUSINESS", 350_000, [100_000, 50_000]],
      ["APPLICATION", "NEW_HALAL_CERT", "SMALL_BUSINESS", 999, [999]],
      ["APPLICATION", "NEW_HALAL_CERT", null, 1_060_000, [1_060_000]],
    ] as const)("lists the %s fee of a %s, %s: %i", (fee, request_type, size, amount, fees) => {
      const lines = receiptLines({ fee, request_type, amount }, size);
      expect(lines.map((line) => line.unit_fee)).toEqual(fees);
      expect(lines.reduce((sum, l) => sum + l.quantity * l.unit_fee, 0)).toBe(amount);
    });
  });

  it("flags the second payment when both banks were paid", async () => {
    const record = await due();
    const first = (await start(record._id, "ACLEDA")).body.data;
    const second = (await start(record._id, "ABA")).body.data;
    paid = {};
    await statusOf(second.payment_id);
    await letCheck();
    await statusOf(first.payment_id);

    expect((await PaymentModel.findById(second.payment_id))!.applied_at).toBeTruthy();
    const extra = (await PaymentModel.findById(first.payment_id))!;
    expect(extra).toMatchObject({ status: "PAID", review_reason: "NOT_DUE", applied_at: null });
  });

  it("can't be confirmed by the applicant, for any fee", async () => {
    for (const overrides of [{}, { request_types: "RE_AUDIT_REQUEST" }]) {
      const record = await due(overrides);
      expect((await post(`/v1/requests/${record._id}/confirm-payment`)).status).toBe(404);
      expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
    }
  });
});

describe("reconcile", () => {
  const age = (minutes: number) =>
    PaymentModel.collection.updateMany(
      {},
      { $set: { createdAt: new Date(Date.now() - minutes * MINUTE) } },
    );

  it("finds a payment whose callback never came, even after it expired", async () => {
    const record = await due();
    const { payment_id } = (await start(record._id)).body.data;
    await age(10);
    await PaymentModel.updateMany({}, { $set: { expires_at: new Date(Date.now() - MINUTE) } });
    await reconcileBankPayments();
    expect((await PaymentModel.findById(payment_id))!.status).toBe("EXPIRED");

    paid = {};
    await reconcileBankPayments();
    expect((await PaymentModel.findById(payment_id))!.status).toBe("PAID");
    expect((await reload(record._id)).status).toBe(APP_STATUS.REQUEST);
  });

  it("finishes a paid attempt that was interrupted before the request moved", async () => {
    const record = await due();
    const { payment_id } = (await start(record._id)).body.data;
    await age(2);
    await PaymentModel.updateOne({ _id: payment_id }, { $set: { status: "PAID" } });
    await reconcileBankPayments();
    expect((await reload(record._id)).status).toBe(APP_STATUS.REQUEST);
  });

  it("keeps the auto-reject job off a request that is being paid", async () => {
    const record = await due({
      awaiting_payment_at: new Date(Date.now() - PAYMENT_DEADLINE_MS - MINUTE),
    });
    await start(record._id);
    expect(await runAutoRejectUnpaidJob()).toBe(0);
    await PaymentModel.updateMany({}, { $set: { status: "EXPIRED" } });
    expect(await runAutoRejectUnpaidJob()).toBe(1);
  });
});

describe("cancelling a renewal", () => {
  const renewal = () =>
    due({
      request_type: "RENEW_HALAL_CERT",
      certificate_snapshot: { status: "APPROVED" },
      payment_gateway: null,
    });
  const cancel = (id: unknown) => post(`/v1/requests/${id}/cancel-payment`);

  it("waits while an ACLEDA page can still take the money", async () => {
    const record = await renewal();
    await start(record._id);
    expect((await cancel(record._id)).body.status).toBe(-1);
    await PaymentModel.updateMany({}, { $set: { expires_at: new Date(Date.now() - 1000) } });
    expect((await cancel(record._id)).body.status).toBe(1);
    expect((await reload(record._id)).status).toBe(APP_STATUS.DRAFT);
  });

  it("closes an ABA payment first", async () => {
    const record = await renewal();
    await start(record._id, "ABA");
    expect((await cancel(record._id)).body.status).toBe(1);
    expect(calls("/close-transaction")).toHaveLength(1);
  });
});

describe("finance's list", () => {
  it("is for admins, with filters, and leaves the bank's tokens out", async () => {
    const { token } = await createUser(ROLES.ADMIN);
    const record = await due();
    await start(record._id);
    const list = (query: string, as = token) =>
      request(app).get(`/v1/admin/payments${query}`).set(bearer(as));

    const all = await list("");
    expect(all.body.data.total).toBe(1);
    expect(JSON.stringify(all.body)).not.toMatch(/token-1|session-1/);
    expect((await list("?bank=ABA")).body.data.total).toBe(0);
    expect((await list(`?request=${record.single_id}&status=PENDING`)).body.data.total).toBe(1);
    expect((await list("", applicant.token)).status).not.toBe(200);
  });

  it("shows one payment to admins, without the bank's tokens or answers", async () => {
    const { token } = await createUser(ROLES.ADMIN);
    const record = await due();
    const { body } = await start(record._id);
    const id = body.data.payment_id;
    const one = (as = token, target = id) =>
      request(app).get(`/v1/admin/payments/${target}`).set(bearer(as));

    const found = await one();
    expect(found.body.data.single_id).toBe(record.single_id);
    expect(found.body.data.attempts).toHaveLength(1);
    expect(found.body.data.raw_callback).toBeUndefined();
    expect(JSON.stringify(found.body)).not.toMatch(/token-1|session-1/);
    expect((await one(token, "64b000000000000000000000")).body.status).toBe(0);
    expect((await one(applicant.token)).status).not.toBe(200);
  });
});

describe("payment log", () => {
  const logOf = (token: string, query = "") =>
    request(app).get(`/v1/admin/payment-logs${query}`).set(bearer(token));

  it("records how each attempt went, for both banks, and is for admins", async () => {
    const { token } = await createUser(ROLES.ADMIN);

    // ACLEDA: started, pending, then paid and applied.
    const acleda = await due();
    const first = (await start(acleda._id)).body.data.payment_id;
    await statusOf(first);
    paid = {};
    await letCheck();
    await statusOf(first);

    // ABA: the bank is down when starting.
    const aba = await due();
    down = true;
    await start(aba._id, "ABA");
    down = false;

    const types = async (id: unknown) =>
      (await PaymentEventModel.find({ payment: id }).sort({ createdAt: 1, _id: 1 }).lean()).map(
        (event) => `${event.type}:${event.outcome}`,
      );
    expect(await types(first)).toEqual([
      "CREATED:INFO",
      "SESSION_OPENED:SUCCESS",
      "CHECK:PENDING",
      "CHECK:SUCCESS",
      "PAID:SUCCESS",
      "APPLIED:SUCCESS",
    ]);

    const all = await logOf(token);
    expect(all.body.data.total).toBeGreaterThanOrEqual(7);
    expect(JSON.stringify(all.body)).not.toMatch(/token-1|session-1/);
    const failed = await logOf(token, "?bank=ACLEDA&outcome=FAILED");
    expect(failed.body.data.total).toBe(0);
    const abaLog = await logOf(token, `?request=${aba.single_id}`);
    const events = abaLog.body.data.events.map((e: { type: string }) => e.type);
    expect(events).toContain("CREATED");
    expect((await logOf(applicant.token)).status).not.toBe(200);

    // The same attempt on its detail page, oldest first.
    const detail = await request(app).get(`/v1/admin/payments/${first}`).set(bearer(token));
    expect(detail.body.data.events.map((e: { type: string }) => e.type)[0]).toBe("CREATED");
  });
});

describe("which banks are offered", () => {
  it("lists them in PAYMENT_BANKS order, and refuses one that is left out", async () => {
    vi.stubEnv("PAYMENT_BANKS", "ABA");
    const config = await request(app).get("/v1/payments/config").set(bearer(applicant.token));
    expect(config.body.data.banks.map((b: { code: string }) => b.code)).toEqual(["ABA"]);
    const record = await due();
    expect((await start(record._id, "ACLEDA")).body.status).toBe(-1);
    expect(await PaymentModel.countDocuments()).toBe(0);
    expect((await start(record._id, "ABA")).body.status).toBe(1);

    vi.stubEnv("PAYMENT_BANKS", "ABA,ACLEDA");
    const both = await request(app).get("/v1/payments/config").set(bearer(applicant.token));
    expect(both.body.data.banks.map((b: { code: string }) => b.code)).toEqual(["ABA", "ACLEDA"]);
  });
});
