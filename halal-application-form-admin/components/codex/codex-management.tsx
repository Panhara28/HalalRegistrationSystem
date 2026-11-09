"use client";

// Reference view + light management for the Codex STAN 192 (Annex B) food
// category tree (GET/POST/PATCH /admin/codex-categories). Rendered as an
// expandable tree (level 1 -> 4, following parent_code) since that's what
// the data actually is — a flat paged table hid the hierarchy. Only ~266
// rows total, so the whole tree is fetched once and filtered client-side.
// Staff can add a category (optionally as a child of an existing one) and
// edit its names/business types; the code and its place in the tree are
// fixed once created — see the API controller for why.

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/locale-provider";

type CodexRow = {
  _id: string;
  code: string;
  name_en: string;
  name_kh?: string;
  level: number;
  parent_code: string | null;
  top_code: string;
  is_leaf: boolean;
  business_types?: string[];
};

// Same fixed list the applicant picks from on the request form's "Type of
// Business" step (external app's BUSINESS_TYPES in src/lib/halal-cert-fields.ts).
const BUSINESS_TYPES: { value: string; labelKm: string; labelEn: string }[] = [
  { value: "Services", labelKm: "សេវាកម្ម", labelEn: "Services" },
  { value: "Foods", labelKm: "ផលិតផលម្ហូបអាហារ", labelEn: "Foods" },
  { value: "Beverages", labelKm: "ផលិតផលភេសជ្ជៈ", labelEn: "Beverages" },
  { value: "Slaughterhouse", labelKm: "សត្តឃាតដ្ឋាន", labelEn: "Slaughterhouse" },
  { value: "Meat Process", labelKm: "ផលិតកម្មសាច់", labelEn: "Meat Process" },
  { value: "Cosmetics", labelKm: "គ្រឿងសម្អាង", labelEn: "Cosmetics" },
  {
    value: "Consumer Products",
    labelKm: "សម្ភារៈ ឬផលិតផលប្រើប្រាស់",
    labelEn: "Consumer Products",
  },
  {
    value: "Agricultural Products",
    labelKm: "ផលិតផលកសិកម្ម (មិនទាន់កែច្នៃ និងកែច្នៃរួច)",
    labelEn: "Agricultural Products",
  },
  { value: "Others", labelKm: "ផ្សេងៗ", labelEn: "Others" },
];

type FormState = {
  code: string;
  name_en: string;
  name_kh: string;
  parent_code: string;
  business_types: string[];
};

const EMPTY_FORM: FormState = {
  code: "",
  name_en: "",
  name_kh: "",
  parent_code: "",
  business_types: [],
};

function TreeRow({
  row,
  childrenByParent,
  expanded,
  toggle,
  visible,
  km,
  onEdit,
  onAddChild,
}: {
  row: CodexRow;
  childrenByParent: Map<string | null, CodexRow[]>;
  expanded: Set<string>;
  toggle: (code: string) => void;
  visible: Set<string> | null;
  km: boolean;
  onEdit: (row: CodexRow) => void;
  onAddChild: (parentCode: string) => void;
}) {
  const children = childrenByParent.get(row.code) ?? [];
  const hasChildren = children.length > 0;
  const isOpen = expanded.has(row.code);
  const visibleChildren = visible ? children.filter((c) => visible.has(c.code)) : children;

  return (
    <div>
      <div
        className="group flex items-center gap-2 border-b border-gray-100 py-2 pr-4 hover:bg-blue-50/60"
        style={{ paddingLeft: `${12 + (row.level - 1) * 24}px` }}
      >
        <span
          className={cn(
            "flex h-5 w-5 flex-shrink-0 items-center justify-center text-gray-400",
            hasChildren && "cursor-pointer",
          )}
          onClick={() => hasChildren && toggle(row.code)}
        >
          {hasChildren ? (
            isOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )
          ) : null}
        </span>
        <span
          className="w-24 flex-shrink-0 cursor-pointer font-medium text-gray-900"
          onClick={() => hasChildren && toggle(row.code)}
        >
          {row.code}
        </span>
        <span className="min-w-0 flex-1 truncate text-gray-700">{row.name_en}</span>
        <span className="w-32 flex-shrink-0 truncate text-gray-500">{row.name_kh || "-"}</span>
        <span className="flex w-40 flex-shrink-0 flex-wrap gap-1">
          {(row.business_types ?? []).map((bt) => (
            <Badge
              key={bt}
              variant="outline"
              className="border-transparent bg-blue-50 text-[10px] text-blue-700"
            >
              {bt}
            </Badge>
          ))}
        </span>
        <Badge
          variant="outline"
          className={cn(
            "w-16 flex-shrink-0 justify-center border-transparent",
            hasChildren ? "bg-gray-100 text-gray-700" : "bg-green-100 text-green-700",
          )}
        >
          {hasChildren ? (km ? "ក្រុម" : "Group") : km ? "ចុងបញ្ចប់" : "Leaf"}
        </Badge>
        <span className="flex w-16 flex-shrink-0 items-center justify-end gap-1 opacity-0 group-hover:opacity-100">
          <button
            type="button"
            title={km ? "បន្ថែមប្រភេទរង" : "Add sub-category"}
            onClick={() => onAddChild(row.code)}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={km ? "កែប្រែ" : "Edit"}
            onClick={() => onEdit(row)}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
      {hasChildren && isOpen && (
        <div>
          {visibleChildren.map((child) => (
            <TreeRow
              key={child.code}
              row={child}
              childrenByParent={childrenByParent}
              expanded={expanded}
              toggle={toggle}
              visible={visible}
              km={km}
              onEdit={onEdit}
              onAddChild={onAddChild}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CodexManagement() {
  const { locale } = useLocale();
  const km = locale === "km";

  const [searchInput, setSearchInput] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [rows, setRows] = useState<CodexRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [refreshToken, setRefreshToken] = useState(0);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CodexRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    apiFetch<{ items: CodexRow[]; total: number }>("/admin/codex-categories?limit=1000")
      .then((res) => {
        if (cancelled) return;
        setRows(Array.isArray(res.data?.items) ? res.data.items : []);
      })
      .catch(
        (e) =>
          !cancelled &&
          setLoadError(
            e instanceof Error
              ? e.message
              : km
                ? "មិនអាចផ្ទុកបញ្ជីកូដិចបានទេ។"
                : "Unable to load the Codex categories.",
          ),
      )
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  const childrenByParent = useMemo(() => {
    const map = new Map<string | null, CodexRow[]>();
    for (const row of rows) {
      const list = map.get(row.parent_code) ?? [];
      list.push(row);
      map.set(row.parent_code, list);
    }
    return map;
  }, [rows]);

  const roots = childrenByParent.get(null) ?? [];

  // Search: show only matches plus their ancestors (so a hit is reachable),
  // auto-expanded so the match is visible without manual clicking.
  const { visible, autoExpanded } = useMemo(() => {
    if (!searchValue.trim()) return { visible: null as Set<string> | null, autoExpanded: null };
    const text = searchValue.trim().toLowerCase();
    const byCode = new Map(rows.map((r) => [r.code, r]));
    const show = new Set<string>();
    const toExpand = new Set<string>();
    for (const row of rows) {
      const hit =
        row.code.toLowerCase().includes(text) ||
        row.name_en.toLowerCase().includes(text) ||
        (row.name_kh ?? "").toLowerCase().includes(text);
      if (!hit) continue;
      let current: CodexRow | undefined = row;
      while (current) {
        show.add(current.code);
        if (current.code !== row.code) toExpand.add(current.code);
        current = current.parent_code ? byCode.get(current.parent_code) : undefined;
      }
    }
    return { visible: show, autoExpanded: toExpand };
  }, [searchValue, rows]);

  const toggle = (code: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const effectiveExpanded = autoExpanded ? new Set([...expanded, ...autoExpanded]) : expanded;
  const visibleRoots = visible ? roots.filter((r) => visible.has(r.code)) : roots;

  const handleSearch = () => setSearchValue(searchInput.trim());
  const resetFilters = () => {
    setSearchInput("");
    setSearchValue("");
  };

  const openCreate = (parentCode = "") => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, parent_code: parentCode });
    setFormError(null);
    setDialogOpen(true);
  };
  const openEdit = (row: CodexRow) => {
    setEditing(row);
    setForm({
      code: row.code,
      name_en: row.name_en,
      name_kh: row.name_kh ?? "",
      parent_code: row.parent_code ?? "",
      business_types: row.business_types ?? [],
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const toggleBusinessType = (value: string) => {
    setForm((prev) => ({
      ...prev,
      business_types: prev.business_types.includes(value)
        ? prev.business_types.filter((v) => v !== value)
        : [...prev.business_types, value],
    }));
  };

  const save = async () => {
    setFormError(null);
    if (!editing && !form.code.trim()) {
      setFormError(km ? "កូដត្រូវការ។" : "Code is required.");
      return;
    }
    if (!form.name_en.trim()) {
      setFormError(km ? "ឈ្មោះ (អង់គ្លេស) ត្រូវការ។" : "Name (English) is required.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/admin/codex-categories/${editing._id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name_en: form.name_en.trim(),
            name_kh: form.name_kh.trim(),
            business_types: form.business_types,
          }),
        });
      } else {
        await apiFetch("/admin/codex-categories", {
          method: "POST",
          body: JSON.stringify({
            code: form.code.trim(),
            name_en: form.name_en.trim(),
            name_kh: form.name_kh.trim(),
            parent_code: form.parent_code.trim() || null,
            business_types: form.business_types,
          }),
        });
      }
      setDialogOpen(false);
      setRefreshToken((n) => n + 1);
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : km ? "មិនអាចរក្សាទុកបានទេ។" : "Could not save.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {km ? "គ្រប់គ្រងកូដិច" : "Codex Management"}
          </h1>
          <p className="text-sm text-gray-500">
            {km
              ? "ប្រព័ន្ធចំណាត់ថ្នាក់ចំណីអាហារ Codex (CODEX STAN 192, ឧបសម្ព័ន្ធ B)។"
              : "The Codex food category system (CODEX STAN 192, Annex B)."}
          </p>
        </div>
        <Button onClick={() => openCreate()}>
          <Plus className="h-4 w-4" />
          {km ? "បន្ថែមប្រភេទ" : "Add Category"}
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[240px] flex-1 space-y-2">
            <Label>{km ? "ស្វែងរក" : "Search"}</Label>
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              placeholder={km ? "កូដ ឬឈ្មោះ..." : "Code or name..."}
            />
          </div>
          <Button variant="outline" onClick={resetFilters}>
            {km ? "កំណត់ឡើងវិញ" : "Reset"}
          </Button>
          <Button onClick={handleSearch}>
            <Search className="h-4 w-4" />
            {km ? "ស្វែងរក" : "Search"}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50 px-4 py-3 text-xs font-semibold text-gray-500">
          <span className="w-5 flex-shrink-0" />
          <span className="w-24 flex-shrink-0">{km ? "កូដ" : "Code"}</span>
          <span className="min-w-0 flex-1">{km ? "ឈ្មោះ (អង់គ្លេស)" : "Name (English)"}</span>
          <span className="w-32 flex-shrink-0">{km ? "ឈ្មោះ (ខ្មែរ)" : "Name (Khmer)"}</span>
          <span className="w-40 flex-shrink-0">{km ? "ប្រភេទអាជីវកម្ម" : "Business Types"}</span>
          <span className="w-16 flex-shrink-0 text-center">{km ? "ប្រភេទ" : "Type"}</span>
          <span className="w-16 flex-shrink-0" />
        </div>
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="px-4 py-10 text-center text-sm text-gray-500">
              {km ? "កំពុងផ្ទុក..." : "Loading..."}
            </div>
          ) : visibleRoots.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-gray-500">
              {km ? "មិនមានទិន្នន័យទេ" : "No categories found."}
            </div>
          ) : (
            visibleRoots.map((row) => (
              <TreeRow
                key={row.code}
                row={row}
                childrenByParent={childrenByParent}
                expanded={effectiveExpanded}
                toggle={toggle}
                visible={visible}
                km={km}
                onEdit={openEdit}
                onAddChild={openCreate}
              />
            ))
          )}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? km
                  ? "កែប្រែប្រភេទ"
                  : "Edit Category"
                : km
                  ? "បន្ថែមប្រភេទ"
                  : "Add Category"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{km ? "កូដ" : "Code"}</Label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
                  placeholder="e.g. 01.9"
                  disabled={!!editing}
                />
              </div>
              <div className="space-y-2">
                <Label>{km ? "កូដមេ (ស្រេចចិត្ត)" : "Parent code (optional)"}</Label>
                <Input
                  value={form.parent_code}
                  onChange={(e) => setForm((prev) => ({ ...prev, parent_code: e.target.value }))}
                  placeholder="e.g. 01.0"
                  disabled={!!editing}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{km ? "ឈ្មោះ (អង់គ្លេស)" : "Name (English)"}</Label>
              <Input
                value={form.name_en}
                onChange={(e) => setForm((prev) => ({ ...prev, name_en: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>{km ? "ឈ្មោះ (ខ្មែរ)" : "Name (Khmer)"}</Label>
              <Input
                value={form.name_kh}
                onChange={(e) => setForm((prev) => ({ ...prev, name_kh: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>{km ? "ប្រភេទអាជីវកម្ម" : "Type of Business"}</Label>
              <p className="text-xs text-gray-500">
                {km
                  ? "កូដមួយអាចមានប្រភេទអាជីវកម្មច្រើន។"
                  : "One code can have multiple types of business."}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {BUSINESS_TYPES.map((bt) => (
                  <label key={bt.value} className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={form.business_types.includes(bt.value)}
                      onChange={() => toggleBusinessType(bt.value)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    {km ? bt.labelKm : bt.labelEn}
                  </label>
                ))}
              </div>
            </div>
            {formError && <p className="text-sm text-red-600">{formError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              {km ? "បោះបង់" : "Cancel"}
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? (km ? "កំពុងរក្សាទុក..." : "Saving...") : km ? "រក្សាទុក" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
