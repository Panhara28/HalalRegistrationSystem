import { createDecipheriv, createHash } from "crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../src/app";
import RequestModel from "../../src/models/request.model";
import { APP_STATUS, PAYMENT_STATUS } from "../../src/utils/constants";
import { wingPayloadHash } from "../../src/utils/wing";
import { useDatabase } from "../helpers/db";
import { bearer, createApplicant, createRequest, seedDefaultRoles } from "../helpers/factories";

useDatabase();

// Wing's server is replaced here; everything on our side is real.
const CLIENT_ID = "test-client-id-0123456789abcdef";

describe("new application fee through Wing", () => {
  let applicant: Awaited<ReturnType<typeof createApplicant>>;
  let paidAmount: string | null;
  let sent: { payload: string; hash: string } | null;

  beforeEach(async () => {
    await seedDefaultRoles();
    applicant = await createApplicant();
    paidAmount = null;
    sent = null;
    vi.stubEnv("WING_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("WING_CLIENT_SECRET", "test-secret");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (url.endsWith("/idp/v1/token")) {
        return Response.json({ access_token: "token", expires_in: 3600 });
      }
      if (url.endsWith("/generate/khqr")) {
        const headers = init.headers as Record<string, string>;
        sent = {
          payload: JSON.parse(String(init.body)).payload,
          hash: headers["X-Payload-Hash"]!,
        };
        return Response.json({ data: { web_payment_url: "https://pay.example/khqr" } });
      }
      if (paidAmount === null) return Response.json({}, { status: 404 });
      return Response.json({
        data: { amount: paidAmount, currency: "KHR", transaction_id: "T1" },
      });
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const due = () =>
    createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.AWAITING_PAYMENT,
      payment_gateway: "WING",
      payment_status: PAYMENT_STATUS.UNPAID,
      payment_amount: 1060000,
      payment_currency: "KHR",
    });
  const post = (path: string, body: object = {}) =>
    request(app).post(path).set(bearer(applicant.token)).send(body);
  const reload = async (id: unknown) => (await RequestModel.findById(id).lean())!;

  it("sends Wing an encrypted order for the amount due, and returns its payment page", async () => {
    const record = await due();

    const res = await post(`/v1/requests/${record._id}/wing-payment`, { locale: "en" });
    expect(res.body.data.payment_url).toBe("https://pay.example/khqr");

    const raw = Buffer.from(sent!.payload, "base64");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      Buffer.from(CLIENT_ID.padEnd(32, "0").slice(0, 32)),
      Buffer.from(CLIENT_ID.slice(0, 12)),
    );
    decipher.setAuthTag(raw.subarray(-16));
    const order = JSON.parse(
      Buffer.concat([decipher.update(raw.subarray(0, -16)), decipher.final()]).toString(),
    );
    expect(order).toMatchObject({ amount: "1060000.00", currency: "KHR" });
    expect(order.order_reference_no.length).toBeLessThanOrEqual(24);
    expect(order.return_url).toContain(`/en/applications/${record._id}?wing=return`);
    expect(sent!.hash).toBe(
      wingPayloadHash(
        [
          CLIENT_ID,
          order.amount,
          order.currency,
          order.order_reference_no,
          order.return_url,
          order.cancel_url,
          order.timestamp,
        ],
        CLIENT_ID,
      ),
    );
    expect(sent!.hash).toHaveLength(createHash("sha256").digest("hex").length);
  });

  it("is paid only when Wing reports the full amount", async () => {
    const record = await due();
    await post(`/v1/requests/${record._id}/wing-payment`);
    const verify = () => post(`/v1/requests/${record._id}/wing-payment/verify`);

    expect((await verify()).body.data.paid).toBe(false);
    paidAmount = "100";
    expect((await verify()).body.data.paid).toBe(false);
    paidAmount = "1060000";
    expect((await verify()).body.data.paid).toBe(true);

    const paid = await reload(record._id);
    expect(paid.status).toBe(APP_STATUS.REQUEST);
    expect(paid.wing_transaction_id).toBe("T1");
  });

  it("doesn't trust the callback: it asks Wing", async () => {
    const record = await due();
    await post(`/v1/requests/${record._id}/wing-payment`);
    const [orderRef] = (await reload(record._id)).wing_order_refs!;
    const callback = () =>
      request(app)
        .post("/v1/payments/wing/webhook")
        .send({ order_reference_no: orderRef, amount: "1060000" });

    expect((await callback()).status).toBe(200);
    expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
    paidAmount = "1060000";
    await callback();
    expect((await reload(record._id)).status).toBe(APP_STATUS.REQUEST);
  });

  it("can't be marked paid by the applicant, either way", async () => {
    const record = await due();

    expect((await post(`/v1/requests/${record._id}/confirm-payment`)).body.status).toBe(-1);
    await post("/v1/requests/draft", {
      _id: String(record._id),
      payment_status: PAYMENT_STATUS.PAID,
      payment_amount: 1,
    });

    const after = await reload(record._id);
    expect(after.payment_status).toBe(PAYMENT_STATUS.UNPAID);
    expect(after.payment_amount).toBe(1060000);
  });
});
