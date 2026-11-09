import { describe, expect, it } from "vitest";
import { passwordProblem } from "../../src/utils/password";

describe("passwordProblem", () => {
  it.each(["Strong-Pass1!", "Aa1!aaaa", "ពាក្យ-Secret9!"])("accepts %s", (password) => {
    expect(passwordProblem(password)).toBeNull();
  });

  it.each([
    ["too short", "Aa1!aaa"],
    ["no uppercase", "strong-pass1!"],
    ["no lowercase", "STRONG-PASS1!"],
    ["no digit", "Strong-Pass!"],
    ["no symbol", "StrongPass12"],
  ])("refuses a password with %s", (_reason, password) => {
    expect(passwordProblem(password)).toEqual(expect.any(String));
  });

  it("refuses anything that is not a string", () => {
    for (const value of [undefined, null, 12345678, { $ne: null }, ["Strong-Pass1!"]]) {
      expect(passwordProblem(value)).toEqual(expect.any(String));
    }
  });

  it("refuses passwords longer than bcrypt can hash", () => {
    expect(passwordProblem("Aa1!" + "x".repeat(70))).toBe("Password is too long.");
  });
});
