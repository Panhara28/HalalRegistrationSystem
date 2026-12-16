import { describe, expect, it } from "vitest";
import {
  formatCertificateNumber,
  phnomPenhYear,
  toKhmerDigits,
} from "../../src/utils/certificate-number";

describe("toKhmerDigits", () => {
  it("converts 0-9 and leaves other characters", () => {
    expect(toKhmerDigits("0123456789")).toBe("០១២៣៤៥៦៧៨៩");
    expect(toKhmerDigits("001/27")).toBe("០០១/២៧");
  });
});

describe("formatCertificateNumber", () => {
  it("pads the sequence to 3 digits and uses the 2-digit year", () => {
    expect(formatCertificateNumber(2027, 1)).toEqual({
      year: 2027,
      seq: 1,
      en: "001/27",
      khmer: "០០១/២៧",
    });
    expect(formatCertificateNumber(2027, 42).en).toBe("042/27");
    expect(formatCertificateNumber(2027, 999).en).toBe("999/27");
  });

  it("keeps counting past 999", () => {
    expect(formatCertificateNumber(2027, 1000).en).toBe("1000/27");
    expect(formatCertificateNumber(2027, 1000).khmer).toBe("១០០០/២៧");
  });

  it("pads a year such as 2005 to 05", () => {
    expect(formatCertificateNumber(2005, 7).en).toBe("007/05");
  });
});

describe("phnomPenhYear (year rollover, Asia/Phnom_Penh = UTC+7)", () => {
  it("is still the old year just before midnight on 31 December", () => {
    expect(phnomPenhYear(new Date("2026-12-31T16:59:59Z"))).toBe(2026);
  });
  it("is the new year from midnight on 1 January, even while UTC is still 31 December", () => {
    expect(phnomPenhYear(new Date("2026-12-31T17:00:00Z"))).toBe(2027);
    expect(formatCertificateNumber(phnomPenhYear(new Date("2026-12-31T17:00:00Z")), 1).en).toBe(
      "001/27",
    );
  });
});
