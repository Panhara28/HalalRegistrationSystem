import { describe, expect, it } from "vitest";
import { containsText, nameSearchClauses } from "../../src/utils/search";

describe("containsText", () => {
  it("matches the text case-insensitively", () => {
    expect(containsText("halal")).toEqual({ $regex: "halal", $options: "i" });
  });

  it("trims surrounding whitespace", () => {
    expect(containsText("  halal  ")).toEqual({ $regex: "halal", $options: "i" });
  });

  it.each(["(", "[", "a.b", "a+b?", "^x$", "a|b", "{1}", "back\\slash", "*"])(
    "matches %s literally",
    (text) => {
      const filter = containsText(text);
      const pattern = new RegExp(filter!.$regex, filter!.$options);
      expect(pattern.test(`before ${text} after`)).toBe(true);
      expect(pattern.test("nothing in common")).toBe(false);
    },
  );

  it("returns null for blank or non-string input", () => {
    for (const value of ["", "   ", undefined, null, 123, { $ne: null }, ["halal"]]) {
      expect(containsText(value)).toBeNull();
    }
  });
});

describe("nameSearchClauses", () => {
  const halal = { $regex: "halal", $options: "i" };

  it("returns no clauses when nothing is searched", () => {
    expect(nameSearchClauses({})).toEqual([]);
    expect(nameSearchClauses({ name: " ", nameEn: undefined, nameKh: ["x"] })).toEqual([]);
  });

  it("searches both languages for name", () => {
    expect(nameSearchClauses({ name: "halal" })).toEqual([
      { $or: [{ name_en: halal }, { name_kh: halal }] },
    ]);
  });

  it("searches one language for nameEn and nameKh", () => {
    expect(nameSearchClauses({ nameEn: "halal" })).toEqual([{ name_en: halal }]);
    expect(nameSearchClauses({ nameKh: "halal" })).toEqual([{ name_kh: halal }]);
  });

  it("combines every given search", () => {
    expect(nameSearchClauses({ name: "halal", nameEn: "halal", nameKh: "halal" })).toHaveLength(3);
  });
});
