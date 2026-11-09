import { describe, expect, it } from "vitest";
import { runAutoRejectUnpaidJob } from "../../src/jobs/auto-reject-unpaid";
import RequestModel from "../../src/models/request.model";
import RequestTrackingModel from "../../src/models/request-tracking.model";
import { APP_STATUS, PAYMENT_DEADLINE_MS } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import { createRequest } from "../helpers/factories";

useDatabase();

const HOUR = 60 * 60 * 1000;

describe("auto-reject of unpaid requests", () => {
  it("rejects a request left unpaid past the deadline and logs why", async () => {
    const overdue = await createRequest({
      status: APP_STATUS.AWAITING_PAYMENT,
      awaiting_payment_at: new Date(Date.now() - PAYMENT_DEADLINE_MS - HOUR),
    });

    expect(await runAutoRejectUnpaidJob()).toBe(1);

    const saved = (await RequestModel.findById(overdue._id).lean()) as Record<string, unknown>;
    expect(saved.status).toBe(APP_STATUS.REJECTED);
    expect(saved.awaiting_payment_at).toBeNull();
    const entry = await RequestTrackingModel.findOne({ ref_id: overdue._id }).lean();
    expect(entry?.status).toBe("REJECT");
    expect(entry?.description).toMatch(/auto-rejected/i);
  });

  it("leaves requests that are still within the deadline, already paid, or in another stage", async () => {
    const waiting = await createRequest({
      status: APP_STATUS.AWAITING_PAYMENT,
      awaiting_payment_at: new Date(Date.now() - PAYMENT_DEADLINE_MS + HOUR),
    });
    const paid = await createRequest({ status: APP_STATUS.APPROVED, awaiting_payment_at: null });
    const open = await createRequest({ status: APP_STATUS.REVIEWING });

    expect(await runAutoRejectUnpaidJob()).toBe(0);

    expect((await RequestModel.findById(waiting._id))!.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    expect((await RequestModel.findById(paid._id))!.status).toBe(APP_STATUS.APPROVED);
    expect((await RequestModel.findById(open._id))!.status).toBe(APP_STATUS.REVIEWING);
    expect(await RequestTrackingModel.countDocuments()).toBe(0);
  });

  it("does nothing on a second run", async () => {
    await createRequest({
      status: APP_STATUS.AWAITING_PAYMENT,
      awaiting_payment_at: new Date(Date.now() - PAYMENT_DEADLINE_MS - HOUR),
    });

    await runAutoRejectUnpaidJob();

    expect(await runAutoRejectUnpaidJob()).toBe(0);
    expect(await RequestTrackingModel.countDocuments()).toBe(1);
  });
});
