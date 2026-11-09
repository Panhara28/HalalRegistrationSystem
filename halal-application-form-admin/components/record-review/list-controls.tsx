"use client";

// The search bar and the paging footer shared by the simpler list pages.
// The search runs on the Search button or Enter, not while typing.

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/components/locale-provider";
import { t } from "@/lib/i18n";

export function ListSearchBar({
  value,
  onChange,
  onSearch,
  onReset,
}: {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
  onReset: () => void;
}) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Input
        className="min-w-[220px] flex-1 sm:max-w-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSearch();
        }}
        placeholder={t(locale, "filter.idOrName")}
      />
      <Button variant="outline" onClick={onReset}>
        {t(locale, "common.reset")}
      </Button>
      <Button onClick={onSearch}>
        <Search className="h-4 w-4" />
        {t(locale, "common.search")}
      </Button>
    </div>
  );
}

export function ListPager({
  page,
  totalPages,
  shown,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  shown: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-sm text-gray-500">
        {t(locale, "common.showing")} {shown} {t(locale, "common.of")} {total}
      </div>
      <div className="flex items-center gap-3">
        <div className="text-sm text-gray-500">
          {t(locale, "common.page")} {page} {t(locale, "common.of")} {totalPages}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            {t(locale, "common.previous")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
          >
            {t(locale, "common.next")}
          </Button>
        </div>
      </div>
    </div>
  );
}
