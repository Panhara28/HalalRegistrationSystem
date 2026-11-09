"use client";

import { useEffect, useState } from "react";
import { Building2, Mail, ShieldCheck, User as UserIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, getStoredUser, updateStoredUser } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

type Profile = {
  _id: string;
  email?: string;
  username?: string;
  role?: "admin" | "reviewer";
  department?: { name_en?: string; name_kh?: string } | null;
  first_name_en?: string;
  last_name_en?: string;
  first_name_kh?: string;
  last_name_kh?: string;
  phone_number?: string | null;
  createdAt?: string;
};

function initials(p: Profile | null) {
  const parts = [p?.first_name_en, p?.last_name_en]
    .filter(Boolean)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return (p?.email?.[0] || "U").toUpperCase();
  return `${parts[0]?.[0] || ""}${parts.length > 1 ? parts[parts.length - 1][0] : ""}`.toUpperCase();
}

function formatDate(iso?: string) {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

export default function ProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState({
    first_name_en: "",
    last_name_en: "",
    first_name_kh: "",
    last_name_kh: "",
    phone_number: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pw, setPw] = useState({ current_password: "", new_password: "", confirm: "" });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    apiFetch<Profile>("/admin/profile")
      .then((res) => {
        const data = (res.data as Profile) || null;
        setProfile(data);
        if (data) {
          setForm({
            first_name_en: data.first_name_en || "",
            last_name_en: data.last_name_en || "",
            first_name_kh: data.first_name_kh || "",
            last_name_kh: data.last_name_kh || "",
            phone_number: data.phone_number || "",
          });
        }
      })
      .catch((err) => setLoadError((err as Error)?.message || "Unable to load your profile."))
      .finally(() => setIsLoading(false));
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.first_name_en.trim() || !form.last_name_en.trim()) {
      toast({
        variant: "destructive",
        title: "Missing name",
        description: "First and last name are required.",
      });
      return;
    }
    setSavingProfile(true);
    try {
      const res = await apiFetch<Profile>("/admin/profile", {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      const data = (res.data as Profile) || null;
      setProfile(data);
      updateStoredUser({
        first_name_en: form.first_name_en,
        last_name_en: form.last_name_en,
        first_name_kh: form.first_name_kh,
        last_name_kh: form.last_name_kh,
      });
      toast({
        variant: "success",
        title: "Profile updated",
        description: "Your details have been saved.",
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: (err as Error)?.message || "Failed to save.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    // Same rule the API enforces (utils/password.ts).
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/.test(pw.new_password)) {
      toast({
        variant: "destructive",
        title: "Weak password",
        description:
          "Use at least 8 characters with an uppercase letter, a lowercase letter, a number and a symbol.",
      });
      return;
    }
    if (pw.new_password !== pw.confirm) {
      toast({
        variant: "destructive",
        title: "Passwords don't match",
        description: "Re-enter the new password.",
      });
      return;
    }
    setSavingPw(true);
    try {
      await apiFetch("/admin/profile/password", {
        method: "PATCH",
        body: JSON.stringify({
          current_password: pw.current_password,
          new_password: pw.new_password,
        }),
      });
      setPw({ current_password: "", new_password: "", confirm: "" });
      toast({
        variant: "success",
        title: "Password changed",
        description: "Use your new password next time you sign in.",
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: (err as Error)?.message || "Failed to change password.",
      });
    } finally {
      setSavingPw(false);
    }
  };

  if (isLoading) return <p className="text-sm text-gray-500">Loading...</p>;

  if (loadError || !profile) {
    return <p className="text-sm text-red-600">{loadError || "Profile not found."}</p>;
  }

  const p = profile;
  const roleLabel = p.role === "admin" ? "Admin" : "Reviewer";
  const deptName = p.department?.name_en || p.department?.name_kh || "-";
  const stored = getStoredUser();
  const isAdmin = (stored?.role || p.role) === "admin";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">My Profile</h1>
        <p className="text-sm text-gray-500">Your account details and password.</p>
      </div>

      {/* Identity card */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-[#2F6D83] text-xl font-semibold text-white">
            {initials(p)}
          </div>
          <div className="min-w-0">
            <p className="text-lg font-semibold text-gray-900">
              {[p.first_name_en, p.last_name_en].filter(Boolean).join(" ") || p.email}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
              <Badge
                variant="outline"
                className={`border-transparent ${isAdmin ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700"}`}
              >
                <ShieldCheck className="mr-1 h-3 w-3" />
                {roleLabel}
              </Badge>
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {deptName}
              </span>
            </div>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-3">
          <div>
            <dt className="flex items-center gap-1 text-xs text-gray-500">
              <Mail className="h-3.5 w-3.5" /> Email
            </dt>
            <dd className="mt-0.5 text-sm font-medium text-gray-900">{p.email || "-"}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-gray-500">
              <UserIcon className="h-3.5 w-3.5" /> Username
            </dt>
            <dd className="mt-0.5 text-sm font-medium text-gray-900">
              {p.username ? `@${p.username}` : "-"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500">Member since</dt>
            <dd className="mt-0.5 text-sm font-medium text-gray-900">{formatDate(p.createdAt)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-gray-400">
          Email, username, role and department are managed by an administrator.
        </p>
      </div>

      {/* Edit personal info */}
      <form
        onSubmit={saveProfile}
        className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-semibold text-gray-900">Personal information</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="first_name_en">First name (English)</Label>
            <Input
              id="first_name_en"
              value={form.first_name_en}
              onChange={(e) => setForm((f) => ({ ...f, first_name_en: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="last_name_en">Last name (English)</Label>
            <Input
              id="last_name_en"
              value={form.last_name_en}
              onChange={(e) => setForm((f) => ({ ...f, last_name_en: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="first_name_kh">First name (Khmer)</Label>
            <Input
              id="first_name_kh"
              value={form.first_name_kh}
              onChange={(e) => setForm((f) => ({ ...f, first_name_kh: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="last_name_kh">Last name (Khmer)</Label>
            <Input
              id="last_name_kh"
              value={form.last_name_kh}
              onChange={(e) => setForm((f) => ({ ...f, last_name_kh: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone_number">Phone</Label>
            <Input
              id="phone_number"
              value={form.phone_number}
              onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>

      {/* Change password */}
      <form
        onSubmit={savePassword}
        className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-semibold text-gray-900">Change password</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="current_password">Current password</Label>
            <Input
              id="current_password"
              type="password"
              autoComplete="current-password"
              value={pw.current_password}
              onChange={(e) => setPw((s) => ({ ...s, current_password: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new_password">New password</Label>
            <Input
              id="new_password"
              type="password"
              autoComplete="new-password"
              value={pw.new_password}
              onChange={(e) => setPw((s) => ({ ...s, new_password: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm new password</Label>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={pw.confirm}
              onChange={(e) => setPw((s) => ({ ...s, confirm: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <Button type="submit" disabled={savingPw || !pw.current_password || !pw.new_password}>
            {savingPw ? "Updating..." : "Update password"}
          </Button>
        </div>
      </form>
    </div>
  );
}
