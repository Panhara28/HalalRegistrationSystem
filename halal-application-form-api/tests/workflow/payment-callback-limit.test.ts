import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../../src/app";

// The banks' callbacks are public. One payment number may be reported only a few
// times a minute, from any address, so nobody can make us spam the bank's API.
describe("payment callback rate limit", () => {
  it("refuses a payment number that is reported too often", async () => {
    const send = (txid: string) =>
      request(app).post("/v1/payments/aba/callback").send({ tran_id: txid });
    const codes: number[] = [];
    for (let i = 0; i < 8; i++) codes.push((await send("SPAMMED000000001")).status);
    expect(codes.slice(0, 6).every((code) => code === 200)).toBe(true);
    expect(codes.slice(6).every((code) => code === 429)).toBe(true);
    // Another payment is not affected.
    expect((await send("OTHER0000000001")).status).toBe(200);
  });

  it("still rejects a callback with no payment number", async () => {
    const res = await request(app).post("/v1/payments/acleda/callback").send({});
    expect(res.status).toBe(400);
  });
});
