import { SearchField } from "@/components/site/search-field";

export function SearchBox({ defaultValue, className }: { defaultValue?: string; className?: string }) {
  return <SearchField defaultValue={defaultValue} className={className} />;
}

/** SearchBox pre-filled from `?q=`; render inside <Suspense> (it reads request data). */
export async function SearchBoxFromParams({
  searchParams,
  className,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  className?: string;
}) {
  const q = (await searchParams).q;
  return <SearchBox defaultValue={Array.isArray(q) ? q[0] : q} className={className} />;
}
