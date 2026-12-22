"use client";

// One Activities Log entry in full: who did what to which record, the note, the
// departments and people it moved between, and the record's other actions.
// (GET /admin/activities/:kind/:id)

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { ACTIONS } from "./activities-log";

type Person = {
  first_name_en?: string;
  last_name_en?: string;
  first_name_kh?: string;
  last_name_kh?: string;
  email?: string;
  role?: string;
} | null;
type Department = { name_en?: string; name_kh?: string } | null;

type Detail = {
  _id: string;
  kind: "requests" | "applications";
  status: string;
  description?: string | null;
  createdAt: string;
  from_user?: Person;
  to_user?: Person;
  from_department?: Department;
  to_department?: Department;
  ref_id?: {
    _id: string;
    single_id?: string;
    name_en?: string;
    name_kh?: string;
    status?: string;
    request_type?: string;
  } | null;
  attachments?: { name: string; mimetype?: string | null }[];
  product_results?: { name: string; brand?: string; result: "PASS" | "FAIL" }[];
  timeline: { _id: string; status: string; description?: string | null; createdAt: string; from_user?: Person }[];
};

const personName = (p?: Person) =>
  [p?.first_name_en, p?.last_name_en].filter(Boolean).join(" ").trim() ||
  [p?.first_name_kh, p?.last_name_kh].filter(Boolean).join(" ").trim() ||
  p?.email ||
  "";
const departmentName = (d?: Department) => d?.name_en || d?.name_kh || "";
const label = (action: string) => ACTIONS.find((a) => a.value === action)?.label ?? action;
const dateTime = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "N/A";
};

function Field({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{title}</p>
      <div className="mt-0.5 break-words text-sm font-medium text-gray-900">{children || "-"}</div>
    </div>
  );
}

export default function ActivityDetail({ kind, id }: { kind: string; id: string }) {
  const [activity, setActivity] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiFetch<Detail>(`/admin/activities/${kind}/${id}`)
      .then((result) => {
        if (!mounted) return;
        if (result.data) setActivity(result.data);
        else setError(result.message || "Activity not found.");
      })
      .catch((err: Error) => mounted && setError(err.message || "Unable to load the activity."));
    return () => {
      mounted = false;
    };
  }, [kind, id]);

  const back = (
    <Button variant="outline" size="sm" asChild>
      <Link href="/activities-log">
        <ArrowLeft className="h-4 w-4" />
        Back to activities
      </Link>
    </Button>
  );

  if (error) {
    return (
      <div className="space-y-4">
        {back}
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }
  if (!activity) return <p className="py-10 text-center text-gray-500">Loading...</p>;

  const record = activity.ref_id;
  const moved =
    departmentName(activity.from_department) || departmentName(activity.to_department)
      ? `${departmentName(activity.from_department) || "-"} → ${departmentName(activity.to_department) || "-"}`
      : "";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{label(activity.status)}</h1>
          <p className="text-sm text-gray-500">
            {record?.single_id ?? "Record"} · {dateTime(activity.createdAt)}
          </p>
        </div>
        {back}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-gray-900">Action</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field title="Action">{label(activity.status)}</Field>
          <Field title="Done by">
            {personName(activity.from_user) || "System"}
            {activity.from_user?.role ? (
              <span className="block text-xs font-normal text-gray-400">
                {activity.from_user.role.toUpperCase()}
              </span>
            ) : null}
          </Field>
          <Field title="Handed to">{personName(activity.to_user)}</Field>
          <Field title="Department">{moved}</Field>
          <Field title="When">{dateTime(activity.createdAt)}</Field>
          <Field title="Kind">{activity.kind === "requests" ? "Request" : "Application"}</Field>
        </div>
        <div className="mt-4">
          <p className="text-xs text-gray-500">Note</p>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-gray-900">
            {activity.description || "-"}
          </p>
        </div>
        {activity.attachments?.length ? (
          <div className="mt-4">
            <p className="text-xs text-gray-500">Attached files</p>
            <ul className="mt-0.5 list-inside list-disc text-sm text-gray-900">
              {activity.attachments.map((file, i) => (
                <li key={`${file.name}-${i}`}>{file.name}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {activity.product_results?.length ? (
          <div className="mt-4">
            <p className="mb-1 text-xs text-gray-500">Product results</p>
            <div className="flex flex-wrap gap-2">
              {activity.product_results.map((p, i) => (
                <Badge
                  key={`${p.name}-${i}`}
                  variant="outline"
                  className={`border-transparent ${p.result === "PASS" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                >
                  {p.name}
                  {p.brand ? ` (${p.brand})` : ""}: {p.result}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-gray-900">Record</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field title="Number">
            {record?._id ? (
              <Link
                href={`/${activity.kind}/${record._id}`}
                className="text-blue-600 hover:underline"
              >
                {record.single_id}
              </Link>
            ) : (
              ""
            )}
          </Field>
          <Field title="Name">{record?.name_en || record?.name_kh}</Field>
          <Field title="Status now">{record?.status}</Field>
          <Field title="Type">{record?.request_type}</Field>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <h2 className="px-5 pt-5 text-base font-semibold text-gray-900">
          All actions on this record
        </h2>
        <div className="overflow-x-auto p-2">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">When</th>
                <th className="px-4 py-3 text-left">Action</th>
                <th className="px-4 py-3 text-left">Done by</th>
                <th className="px-4 py-3 text-left">Note</th>
              </tr>
            </thead>
            <tbody>
              {activity.timeline.map((t, index) => (
                <tr
                  key={t._id}
                  className={`${index % 2 === 0 ? "bg-white" : "bg-blue-50/40"} ${t._id === activity._id ? "font-semibold" : ""}`}
                >
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                    {dateTime(t.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {t._id === activity._id ? (
                      `${label(t.status)} (this one)`
                    ) : (
                      <Link
                        href={`/activities-log/${activity.kind}/${t._id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {label(t.status)}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{personName(t.from_user) || "System"}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <span className="block max-w-[360px] truncate">{t.description || "-"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
