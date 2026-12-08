export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function readParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function paginate<T>(items: T[], pageParam: string, perPage: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const page = Math.min(Math.max(1, Number.parseInt(pageParam, 10) || 1), totalPages);
  return {
    page,
    totalPages,
    items: items.slice((page - 1) * perPage, page * perPage),
  };
}

/** Case-insensitive match of `q` against any of the given fields. */
export function matches(q: string, ...fields: (string | undefined)[]): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  return fields.some((f) => f?.toLowerCase().includes(needle));
}
