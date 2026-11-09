import { describe, expect, it } from "vitest";
import { certificateIssuedAt, productsAddedByAmendments } from "../../src/utils/halal-cert";

const day = (d: string) => new Date(d);
const annexAmendment = (previous: string) => ({
  request_type: "AMEND_APPLICATION",
  outcome: "APPROVED",
  annex_products: [{ category: "Foods", name: "Yogurt" }],
  previous_issued_at: day(previous),
});

describe("certificateIssuedAt", () => {
  const approval = { cabinet_at: day("2026-06-01") };

  it("is the Cabinet's approval day when nothing amended the certificate", () => {
    expect(certificateIssuedAt({ certificate_approval: approval })).toEqual(day("2026-06-01"));
  });

  it("stays the original issue date after an amendment that added products", () => {
    const issued = certificateIssuedAt({
      certificate_approval: approval, // the amendment's own approval
      change_history: [annexAmendment("2026-01-10")],
    });
    expect(issued).toEqual(day("2026-01-10"));
  });

  it("is the first amendment's date when several amendments followed one another", () => {
    const issued = certificateIssuedAt({
      certificate_approval: approval,
      change_history: [annexAmendment("2026-01-10"), annexAmendment("2026-03-05")],
    });
    expect(issued).toEqual(day("2026-01-10"));
  });

  it("ignores amendments that added nothing and rejected changes", () => {
    const issued = certificateIssuedAt({
      certificate_approval: approval,
      change_history: [
        { request_type: "AMEND_APPLICATION", outcome: "APPROVED", annex_products: [] },
        { request_type: "RENEW_HALAL_CERT", outcome: "REJECTED" },
      ],
    });
    expect(issued).toEqual(day("2026-06-01"));
  });

  it("starts over after a renewal, which issues a new certificate", () => {
    const issued = certificateIssuedAt({
      certificate_approval: approval,
      change_history: [
        annexAmendment("2026-01-10"),
        { request_type: "RENEW_HALAL_CERT", outcome: "APPROVED" },
      ],
    });
    expect(issued).toEqual(day("2026-06-01"));
  });
});

describe("productsAddedByAmendments", () => {
  it("lists the products approved amendments added, in the same key format as the certificate's", () => {
    expect(
      productsAddedByAmendments([
        annexAmendment("2026-01-10"),
        { outcome: "REJECTED", annex_products: [{ category: "Foods", name: "Cheese" }] },
      ]),
    ).toEqual(["Foods::yogurt"]);
  });
});
