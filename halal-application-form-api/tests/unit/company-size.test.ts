import { describe, expect, it } from "vitest";
import { COMPANY_SIZES, COMPANY_SIZE_FEE_KHR, REAUDIT_FEE_KHR } from "../../src/utils/constants";
import { amendmentFeeKhr, renewalFeeKhr } from "../../src/utils/halal-cert";

describe("company sizes", () => {
  it("are Small, Medium and Large, with their fees", () => {
    expect(COMPANY_SIZES).toEqual(["SMALL_BUSINESS", "MEDIUM_BUSINESS", "LARGE_BUSINESS"]);
    expect(COMPANY_SIZE_FEE_KHR).toEqual({
      SMALL_BUSINESS: 1000000,
      MEDIUM_BUSINESS: 1500000,
      LARGE_BUSINESS: 2000000,
    });
    expect(REAUDIT_FEE_KHR).toEqual({
      SMALL_BUSINESS: 500000,
      MEDIUM_BUSINESS: 750000,
      LARGE_BUSINESS: 1000000,
    });
  });

  it("price a renewal at today's size fee plus the request fee", () => {
    expect(renewalFeeKhr({ company_size: "SMALL_BUSINESS", certification_fee_khr: 500000 })).toBe(
      1060000,
    );
  });

  it("count an old Micro record as Small, keeping half its saved fee for an amendment", () => {
    const record = { company_size: "MICRO_BUSINESS", certification_fee_khr: 200000 };
    expect(renewalFeeKhr(record)).toBe(1060000);
    expect(amendmentFeeKhr(record)).toBe(100000);
  });
});
