"use client";

// Signatures and seals kept for the certificates (GET/POST/PATCH
// /admin/signature-seals). Each record has a generated ID, the name of the
// person, a signature image and/or a seal image, and who created / last
// updated it. Images go through POST /files/upload-document and are shown from
// GET /files/:id/download.

import { useEffect, useRef, useState } from "react";
import { Pencil, Plus, Search, Upload, X } from "lucide-react";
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
import { apiDownload, apiFetch } from "@/lib/api";
import { roleLabel } from "@/lib/roles";
import { useLocale } from "@/components/locale-provider";

type Person = {
  first_name_en?: string;
  last_name_en?: string;
  first_name_kh?: string;
  last_name_kh?: string;
} | null;
type FileRef = { _id: string; original_name?: string; mimetype?: string } | null;
type Row = {
  _id: string;
  seal_no: string;
  person_name: string;
  person?: string | null;
  signature_file: FileRef;
  seal_file: FileRef;
  created_by: Person;
  updated_by: Person;
  createdAt: string;
  updatedAt: string;
};

const PAGE_SIZE = 20;

const personName = (p: Person, km: boolean) => {
  if (!p) return "-";
  const en = [p.first_name_en, p.last_name_en].filter(Boolean).join(" ").trim();
  const kh = [p.first_name_kh, p.last_name_kh].filter(Boolean).join(" ").trim();
  return (km ? kh || en : en || kh) || "-";
};

const formatDateTime = (iso?: string | null) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "-"
    : d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
};

// A signature / seal image loaded through the authenticated download endpoint.
function FileImage({ id, alt, className }: { id: string; alt: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let revoked = false;
    let objectUrl: string | null = null;
    apiDownload(`/files/${id}/download`)
      .then((blob) => {
        if (revoked) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => setUrl(null));
    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={alt} className={className} /> : <span>-</span>;
}

type Uploaded = { _id: string; name: string } | null;

function ImageField({
  label,
  value,
  onChange,
  onError,
  km,
}: {
  label: string;
  value: Uploaded;
  onChange: (next: Uploaded) => void;
  onError: (message: string | null) => void;
  km: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onError(km ? "សូមជ្រើសរើសឯកសាររូបភាព។" : "Please choose an image file.");
      if (input.current) input.current.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onError(
        km
          ? "ឯកសារធំពេក។ ទំហំអតិបរមា 10 MB។"
          : "File is too large. The limit is 10 MB.",
      );
      if (input.current) input.current.value = "";
      return;
    }
    setUploading(true);
    onError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch<{ _id: string; original_name?: string }>(
        "/files/upload-document",
        { method: "POST", body: form },
      );
      if (!res.data) throw new Error("Upload failed");
      onChange({ _id: res.data._id, name: res.data.original_name ?? file.name });
    } catch (e) {
      onError(e instanceof Error && !/413/.test(e.message) ? e.message : km ? "មិនអាចផ្ទុកឡើងបានទេ។" : "Could not upload.");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-3 rounded-lg border border-dashed border-gray-300 p-3">
        <div className="flex h-16 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded bg-gray-50 text-xs text-gray-400">
          {value ? (
            <FileImage id={value._id} alt={label} className="h-full w-full object-contain" />
          ) : (
            <span>{km ? "មិនទាន់មាន" : "None"}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-gray-500">{value?.name ?? ""}</p>
          <div className="mt-1 flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => input.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading
                ? km
                  ? "កំពុងផ្ទុក..."
                  : "Uploading..."
                : value
                  ? km
                    ? "ប្តូរ"
                    : "Replace"
                  : km
                    ? "ផ្ទុកឡើង"
                    : "Upload"}
            </Button>
            {value && (
              <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
                <X className="h-3.5 w-3.5" />
                {km ? "លុប" : "Remove"}
              </Button>
            )}
          </div>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}

export default function SignatureSeal({ kind }: { kind: "signature" | "seal" }) {
  const { locale } = useLocale();
  const km = locale === "km";
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  // This page lists and edits one kind: the signature page or the seal page.
  const mode = kind;
  // "Name of the person" is chosen from the staff users.
  const [personId, setPersonId] = useState("");
  const [people, setPeople] = useState<(NonNullable<Person> & { _id: string; role?: string })[]>(
    [],
  );
  useEffect(() => {
    apiFetch<(NonNullable<Person> & { _id: string; role?: string })[]>(
      "/admin/signature-seals/people",
    )
      .then((res) => setPeople(res.data ?? []))
      .catch(() => setPeople([]));
  }, []);
  const [signature, setSignature] = useState<Uploaded>(null);
  const [seal, setSeal] = useState<Uploaded>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (search) query.set("search", search);
    query.set("kind", kind);
    apiFetch<{ items: Row[]; total: number }>(`/admin/signature-seals?${query}`)
      .then((res) => {
        if (cancelled) return;
        setRows(res.data?.items ?? []);
        setTotal(res.data?.total ?? 0);
        setLoadError(null);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Could not load the list.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, search, refreshToken, kind]);

  const openCreate = () => {
    setEditing(null);
    setPersonId("");
    setSignature(null);
    setSeal(null);
    setFormError(null);
    setDialogOpen(true);
  };
  const openEdit = (row: Row) => {
    setEditing(row);
    setPersonId(row.person ? String(row.person) : "");
    setSignature(
      row.signature_file
        ? { _id: row.signature_file._id, name: row.signature_file.original_name ?? "" }
        : null,
    );
    setSeal(
      row.seal_file ? { _id: row.seal_file._id, name: row.seal_file.original_name ?? "" } : null,
    );
    setFormError(null);
    setDialogOpen(true);
  };

  const save = async () => {
    // An older record with no linked user may keep its name until one is picked.
    if (!personId && !editing) {
      setFormError(km ? "សូមជ្រើសរើសឈ្មោះ។" : "Select the name of the person.");
      return;
    }
    const missing = mode === "signature" ? !signature : !seal;
    if (missing) {
      setFormError(
        mode === "seal"
          ? km
            ? "សូមផ្ទុកត្រា។"
            : "Upload the seal."
          : km
            ? "សូមផ្ទុកហត្ថលេខា។"
            : "Upload the signature.",
      );
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      // Only this page's image is sent; a record's other image is left alone.
      const body = JSON.stringify({
        ...(personId ? { person_id: personId } : {}),
        ...(mode === "signature"
          ? { signature_file: signature?._id ?? null }
          : { seal_file: seal?._id ?? null }),
      });
      await apiFetch(editing ? `/admin/signature-seals/${editing._id}` : "/admin/signature-seals", {
        method: editing ? "PATCH" : "POST",
        body,
      });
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

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {kind === "seal" ? (km ? "ត្រា" : "Seal") : km ? "ហត្ថលេខា" : "Signature"}
          </h1>
          <p className="text-sm text-gray-500">
            {km
              ? "ហត្ថលេខា និងត្រាដែលប្រើសម្រាប់វិញ្ញាបនបត្រ។"
              : "Signatures and seals kept for the certificates."}
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {kind === "seal"
            ? km
              ? "បន្ថែមត្រា"
              : "Add Seal"
            : km
              ? "បន្ថែមហត្ថលេខា"
              : "Add Signature"}
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[240px] flex-1 space-y-2">
            <Label>{km ? "ស្វែងរក" : "Search"}</Label>
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setPage(1);
                  setSearch(searchInput.trim());
                }
              }}
              placeholder={km ? "លេខសម្គាល់ ឬឈ្មោះ..." : "ID or name..."}
            />
          </div>
          <Button
            onClick={() => {
              setPage(1);
              setSearch(searchInput.trim());
            }}
          >
            <Search className="h-4 w-4" />
            {km ? "ស្វែងរក" : "Search"}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-4 py-3">{km ? "លេខសម្គាល់" : "ID"}</th>
              <th className="px-4 py-3">{km ? "ឈ្មោះ" : "Name of the person"}</th>
              <th className="px-4 py-3">
                {kind === "seal" ? (km ? "ត្រា" : "Seal") : km ? "ហត្ថលេខា" : "Signature"}
              </th>
              <th className="px-4 py-3">{km ? "បង្កើតដោយ" : "Created by"}</th>
              <th className="px-4 py-3">{km ? "កែប្រែដោយ" : "Updated by"}</th>
              <th className="w-16 px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                  {km ? "កំពុងផ្ទុក..." : "Loading..."}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                  {km ? "មិនមានទិន្នន័យទេ" : "No records yet."}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row._id}>
                  <td className="px-4 py-3 font-medium text-gray-800">{row.seal_no}</td>
                  <td className="px-4 py-3 text-gray-800">{row.person_name}</td>
                  <td className="px-4 py-3">
                    {(kind === "seal" ? row.seal_file : row.signature_file) ? (
                      <FileImage
                        id={(kind === "seal" ? row.seal_file : row.signature_file)!._id}
                        alt={kind === "seal" ? "Seal" : "Signature"}
                        className={
                          kind === "seal" ? "h-12 w-12 object-contain" : "h-12 w-24 object-contain"
                        }
                      />
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{personName(row.created_by, km)}</div>
                    <div className="text-xs text-gray-400">{formatDateTime(row.createdAt)}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{personName(row.updated_by, km)}</div>
                    <div className="text-xs text-gray-400">{formatDateTime(row.updatedAt)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(row)}
                      aria-label={km ? "កែប្រែ" : "Edit"}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-end gap-3 text-sm text-gray-600">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            {km ? "មុន" : "Previous"}
          </Button>
          <span>
            {page} / {pages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            {km ? "បន្ទាប់" : "Next"}
          </Button>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {(() => {
                const what =
                  mode === "seal"
                    ? km
                      ? "ត្រា"
                      : "Seal"
                    : mode === "signature"
                      ? km
                        ? "ហត្ថលេខា"
                        : "Signature"
                      : km
                        ? "ហត្ថលេខា និងត្រា"
                        : "Signature and Seal";
                return editing
                  ? km
                    ? `កែប្រែ${what}`
                    : `Edit ${what}`
                  : km
                    ? `បន្ថែម${what}`
                    : `Add ${what}`;
              })()}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {editing && (
              <div className="space-y-2">
                <Label>{km ? "លេខសម្គាល់" : "ID"}</Label>
                <Input value={editing.seal_no} disabled />
              </div>
            )}
            <div className="space-y-2">
              <Label>
                {km ? "ឈ្មោះអ្នកចុះហត្ថលេខា ឬត្រា" : "Name of the person"}{" "}
                <span className="text-red-500">*</span>
              </Label>
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">
                  {editing && !editing.person ? editing.person_name : km ? "ជ្រើសរើស" : "Select"}
                </option>
                {people.map((u) => (
                  <option key={u._id} value={u._id}>
                    {personName(u, km)}
                    {u.role ? ` — ${roleLabel(u.role)}` : ""}
                  </option>
                ))}
              </select>
            </div>
            {mode !== "seal" && (
              <ImageField
                label={km ? "ហត្ថលេខា" : "Signature"}
                value={signature}
                onChange={setSignature}
                onError={setFormError}
                km={km}
              />
            )}
            {mode !== "signature" && (
              <ImageField
                label={km ? "ត្រា" : "Seal"}
                value={seal}
                onChange={setSeal}
                onError={setFormError}
                km={km}
              />
            )}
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
