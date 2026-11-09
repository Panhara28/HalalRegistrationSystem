// Turns free-text search input into a case-insensitive "contains" filter.
// The text is matched literally: regex characters are escaped, so a "(" or
// "." typed into a search box can't break the query or match every record.
// Returns null for anything that isn't a non-blank string.
export function containsText(value: unknown): { $regex: string; $options: "i" } | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  return { $regex: text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
}

// A filter matching the text in any of the given fields, or null when there
// is nothing to search for.
export function anyFieldContains(value: unknown, fields: string[]) {
  const text = containsText(value);
  return text ? { $or: fields.map((field) => ({ [field]: text })) } : null;
}

// Filter clauses for the name search params shared by the application and
// request lists: `name` matches either language, `nameEn`/`nameKh` only one.
export function nameSearchClauses(search: { name?: unknown; nameEn?: unknown; nameKh?: unknown }) {
  const clauses: Record<string, unknown>[] = [];
  const name = containsText(search.name);
  const nameEn = containsText(search.nameEn);
  const nameKh = containsText(search.nameKh);
  if (name) clauses.push({ $or: [{ name_en: name }, { name_kh: name }] });
  if (nameEn) clauses.push({ name_en: nameEn });
  if (nameKh) clauses.push({ name_kh: nameKh });
  return clauses;
}
