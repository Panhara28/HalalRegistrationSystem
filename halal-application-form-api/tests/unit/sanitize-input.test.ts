import type { Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { sanitizeInput } from "../../src/middleware/security";

const run = (input: { body?: unknown; query?: unknown }) => {
  const req = { body: input.body, query: input.query } as unknown as Request;
  sanitizeInput(req, {} as Response, () => undefined);
  return req;
};

describe("sanitizeInput", () => {
  it("removes MongoDB operators from the body, at any depth", () => {
    const { body } = run({
      body: {
        email: { $ne: null },
        filter: { role: { $in: ["admin"] }, nested: [{ $where: "1" }, { ok: true }] },
      },
    });

    expect(body).toEqual({ email: {}, filter: { role: {}, nested: [{}, { ok: true }] } });
  });

  it("removes dotted keys, which would reach into nested fields", () => {
    const { body } = run({ body: { "profile.role": "admin", name: "Sok" } });

    expect(body).toEqual({ name: "Sok" });
  });

  it("removes operators from the query string", () => {
    const { query } = run({ query: { status: { $ne: "DRAFT" }, $where: "1", page: "2" } });

    expect(query).toEqual({ status: {}, page: "2" });
  });

  it("leaves ordinary input exactly as it was", () => {
    const body = { email: "a@b.kh", amount: 1500000, tags: ["a", "b"], price: "$5", when: null };

    expect(run({ body: structuredClone(body) }).body).toEqual(body);
  });
});
