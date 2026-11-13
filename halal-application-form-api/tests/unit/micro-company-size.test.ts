import { describe, expect, it } from "vitest";
import {
  COMPANY_SIZES,
  COMPANY_SIZE_FEE_KHR,
  HALAL_CERT_BASE_FEE_KHR,
  REAUDIT_FEE_KHR,
} from "../../src/utils/constants";
import { amendmentFeeKhr, renewalFeeKhr } from "../../src/utils/halal-cert";

describe("company size: micro enterprise", () => {
  it("is a company size with a 200,000 fee", () => {
    expect(COMPANY_SIZES).toContain("MICRO_BUSINESS");
    expect(HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR.MICRO_BUSINESS).toBe(200000);
  });

  it("pays half the fee for a re-audit and for an amendment, the full fee for a renewal", () => {
    expect(REAUDIT_FEE_KHR.MICRO_BUSINESS).toBe(100000);
    const record = { company_size: "MICRO_BUSINESS" };
    expect(renewalFeeKhr(record)).toBe(200000);
    expect(amendmentFeeKhr(record)).toBe(100000);
  });

  it("keeps the other fees", () => {
    expect(COMPANY_SIZE_FEE_KHR).toMatchObject({
      SMALL_BUSINESS: 500000,
      MEDIUM_BUSINESS: 1000000,
      LARGE_BUSINESS: 1500000,
    });
  });
});
