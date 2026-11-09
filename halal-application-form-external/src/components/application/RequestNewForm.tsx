"use client";

import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, Send, Upload, X } from "lucide-react";
import { useState } from "react";
import { apiFetch, type ApiEnvelope } from "@/lib/api";
import { uploadRequestFile, type UploadedFile } from "@/lib/domain-api";
// Renewal and amendment use HalalCertForm; only cancellation is generic now.
const FORM_CONFIGS: Record<
  string,
  { fields: { key: string; label: string; type: string; required?: boolean }[] }
> = {
  "cancel-application": {
    fields: [
      { key: "application_no", label: "Application No.", type: "text", required: true },
      { key: "cancel_date", label: "Cancellation Date", type: "date", required: true },
      { key: "reason", label: "Reason for Cancellation", type: "textarea", required: true },
    ],
  },
};

export default function RequestNewForm({ type }: { type: string }) {
  const t = useTranslations("request");
  const locale = useLocale();
  const router = useRouter();

  const config = FORM_CONFIGS[type];
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [documents, setDocuments] = useState<UploadedFile[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const typeLabel = (() => {
    const key = type.replace(/-/g, "_").toUpperCase();
    try {
      return t(`types.${key}`);
    } catch {
      return type.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
  })();

  if (!config) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-10 text-center text-slate-500">
        <p className="font-medium">Unknown request type: {type}</p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const allTouched = Object.fromEntries([
      ...config.fields.map((f) => [f.key, true]),
      ["applicant", true],
    ]);
    setTouched(allTouched);
    const hasErrors =
      !formData.applicant || config.fields.some((f) => f.required && !formData[f.key]);
    if (hasErrors) return;

    setIsSubmitting(true);
    setSubmitMessage(null);

    try {
      // Two-step against the real API: save as a draft, then submit it
      // (DRAFT -> REQUEST) so it actually shows up for admin review.
      const draftResult = await apiFetch<{ _id: string }>("/v1/requests/draft", {
        method: "POST",
        body: JSON.stringify({
          name_kh: formData.applicant,
          name_en: formData.applicant,
          request_type: type.replace(/-/g, "_").toUpperCase(),
          reference: { ...formData, documents },
        }),
      });
      const requestId = (draftResult as ApiEnvelope<{ _id: string }>).data?._id;
      if (!requestId) throw new Error("Draft request was not created.");

      await apiFetch(`/v1/requests/${requestId}/submit`, { method: "POST" });
      router.push(`/${locale}/applications/${requestId}`);
    } catch (err) {
      setSubmitMessage(err instanceof Error ? err.message : "Unable to submit request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setUploadError(null);

    try {
      const uploaded = await uploadRequestFile(file, type, type);
      if (!uploaded) throw new Error("Upload failed");
      setDocuments((current) => [...current, uploaded]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-5 py-4">
        <button
          onClick={() => router.push(`/${locale}/applications`)}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600 mb-2 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t("backToList")}
        </button>
        <h1 className="text-lg font-semibold text-slate-800">{typeLabel}</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 pb-2 border-b border-slate-100">
            {t("requestForm")}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Applicant Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.applicant ?? ""}
                onChange={(e) => setFormData((p) => ({ ...p, applicant: e.target.value }))}
                onBlur={() => setTouched((p) => ({ ...p, applicant: true }))}
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${touched.applicant && !formData.applicant ? "border-red-400" : "border-slate-300"}`}
              />
              {touched.applicant && !formData.applicant && (
                <p className="mt-1 text-xs text-red-600">{t("required")}</p>
              )}
            </div>
            {config.fields.map((field) => {
              const error =
                touched[field.key] && field.required && !formData[field.key] ? t("required") : "";
              return (
                <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      value={formData[field.key] ?? ""}
                      onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                      onBlur={() => setTouched((p) => ({ ...p, [field.key]: true }))}
                      rows={3}
                      className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${error ? "border-red-400" : "border-slate-300"}`}
                    />
                  ) : (
                    <input
                      type={field.type}
                      value={formData[field.key] ?? ""}
                      onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                      onBlur={() => setTouched((p) => ({ ...p, [field.key]: true }))}
                      className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${error ? "border-red-400" : "border-slate-300"}`}
                    />
                  )}
                  {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
                </div>
              );
            })}
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Documents</label>
              <label className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 hover:border-blue-400 hover:bg-blue-50 cursor-pointer">
                <Upload className="h-4 w-4" />
                Upload request document
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                />
              </label>
              {uploadError && <p className="mt-1 text-xs text-red-600">{uploadError}</p>}
              {documents.length > 0 && (
                <div className="mt-3 space-y-2">
                  {documents.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"
                    >
                      <FileText className="h-4 w-4 text-blue-500" />
                      <span className="flex-1 truncate">
                        {doc.original_name || doc.filename || doc._id}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDocuments((current) => current.filter((item) => item._id !== doc._id))
                        }
                        className="text-slate-400 hover:text-red-500"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-4 bg-white rounded-xl border border-slate-200 shadow-sm px-5 py-4">
          {submitMessage && (
            <p
              className={`mr-auto self-center text-xs ${submitMessage.includes("Unable") ? "text-red-600" : "text-green-700"}`}
            >
              {submitMessage}
            </p>
          )}
          <button
            type="button"
            onClick={() => router.push(`/${locale}/applications`)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {isSubmitting ? t("submitting") : t("submit")}
          </button>
        </div>
      </form>
    </div>
  );
}
