"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, Save, User } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { apiFetch, type ApiEnvelope } from "@/lib/api";
import { showSuccessToast, showErrorToast } from "@/lib/toast";

const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*])(?=.{8,})/;

type ProfileData = {
  first_name_en: string;
  last_name_en: string;
  first_name_kh: string;
  last_name_kh: string;
  email: string;
  mobile_phone: string;
};

export default function ProfileForm() {
  const t = useTranslations("profile");
  const locale = useLocale();

  const [profile, setProfile] = useState<ProfileData>({
    first_name_en: "",
    last_name_en: "",
    first_name_kh: "",
    last_name_kh: "",
    email: "",
    mobile_phone: "",
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Partial<ProfileData>>({});
  const [profileTouched, setProfileTouched] = useState<Partial<Record<keyof ProfileData, boolean>>>(
    {},
  );

  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [pwErrors, setPwErrors] = useState<Partial<typeof pwForm>>({});
  const [pwTouched, setPwTouched] = useState<Partial<Record<keyof typeof pwForm, boolean>>>({});
  const [pwSaving, setPwSaving] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    apiFetch<ProfileData>("/v1/profile")
      .then((res) => {
        const data = (res as ApiEnvelope<ProfileData>).data;
        if (data)
          setProfile({
            first_name_en: data.first_name_en ?? "",
            last_name_en: data.last_name_en ?? "",
            first_name_kh: data.first_name_kh ?? "",
            last_name_kh: data.last_name_kh ?? "",
            email: data.email ?? "",
            mobile_phone: data.mobile_phone ?? "",
          });
      })
      .catch(() => showErrorToast("Failed to load profile"))
      .finally(() => setProfileLoading(false));
  }, []);

  const validateProfile = (d: ProfileData) => {
    const errors: Partial<ProfileData> = {};
    if (!d.first_name_en.trim())
      errors.first_name_en = locale === "km" ? "តម្រូវឱ្យបំពេញ" : "Required";
    if (!d.last_name_en.trim())
      errors.last_name_en = locale === "km" ? "តម្រូវឱ្យបំពេញ" : "Required";
    if (!d.email.trim()) errors.email = locale === "km" ? "តម្រូវឱ្យបំពេញ" : "Required";
    return errors;
  };

  const validatePassword = (d: typeof pwForm) => {
    const errors: Partial<typeof pwForm> = {};
    if (!d.current_password)
      errors.current_password = locale === "km" ? "តម្រូវឱ្យបំពេញ" : "Required";
    if (!d.new_password) errors.new_password = locale === "km" ? "តម្រូវឱ្យបំពេញ" : "Required";
    else if (!PASSWORD_PATTERN.test(d.new_password))
      errors.new_password =
        locale === "km"
          ? "យ៉ាងហោចណាស់ ៨ តួ មានអក្សរធំ អក្សរតូច លេខ និងអក្សរពិសេស"
          : "Min 8 chars with uppercase, lowercase, digit and special character";
    if (!d.confirm_password)
      errors.confirm_password = locale === "km" ? "តម្រូវឱ្យបំពេញ" : "Required";
    else if (d.new_password !== d.confirm_password)
      errors.confirm_password =
        locale === "km" ? "លេខសម្ងាត់មិនត្រូវគ្នា" : "Passwords do not match";
    return errors;
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const allTouched = Object.fromEntries(
      Object.keys(profile).map((k) => [k, true]),
    ) as typeof profileTouched;
    setProfileTouched(allTouched);
    const errors = validateProfile(profile);
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setProfileSaving(true);
    try {
      await apiFetch("/v1/profile", {
        method: "PUT",
        body: JSON.stringify(profile),
      });
      showSuccessToast(
        locale === "km" ? "ប្រវត្តិរូបបានធ្វើបច្ចុប្បន្នភាព" : "Profile updated successfully",
      );
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const allTouched = Object.fromEntries(
      Object.keys(pwForm).map((k) => [k, true]),
    ) as typeof pwTouched;
    setPwTouched(allTouched);
    const errors = validatePassword(pwForm);
    setPwErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setPwSaving(true);
    try {
      await apiFetch("/v1/profile/password", {
        method: "PUT",
        body: JSON.stringify({
          current_password: pwForm.current_password,
          new_password: pwForm.new_password,
        }),
      });
      showSuccessToast(
        locale === "km" ? "លេខសម្ងាត់បានផ្លាស់ប្តូរដោយជោគជ័យ" : "Password changed successfully",
      );
      setPwForm({ current_password: "", new_password: "", confirm_password: "" });
      setPwTouched({});
      setPwErrors({});
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setPwSaving(false);
    }
  };

  const fieldErr = (key: keyof ProfileData) =>
    profileTouched[key] && profileErrors[key] ? (
      <p className="mt-1 text-xs text-red-600">{profileErrors[key]}</p>
    ) : null;

  const pwFieldErr = (key: keyof typeof pwForm) =>
    pwTouched[key] && pwErrors[key] ? (
      <p className="mt-1 text-xs text-red-600">{pwErrors[key]}</p>
    ) : null;

  const inputCls = (err: boolean) =>
    err ? "border-red-400 focus-visible:border-red-400 focus-visible:ring-red-200" : "";

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400 text-sm">
        {locale === "km" ? "កំពុងផ្ទុក..." : "Loading..."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Profile Info Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
          <User className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-800">
            {locale === "km" ? "ព័ត៌មានផ្ទាល់ខ្លួន" : "Personal Information"}
          </h2>
        </div>
        <form onSubmit={handleProfileSave} className="px-5 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "នាមត្រកូល (ខ្មែរ)" : "Last Name (Khmer)"}
              </Label>
              <Input
                className="mt-1"
                value={profile.last_name_kh}
                onChange={(e) => setProfile((p) => ({ ...p, last_name_kh: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "នាមខ្លួន (ខ្មែរ)" : "First Name (Khmer)"}
              </Label>
              <Input
                className="mt-1"
                value={profile.first_name_kh}
                onChange={(e) => setProfile((p) => ({ ...p, first_name_kh: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "នាមត្រកូល (អង់គ្លេស)" : "Last Name (English)"}{" "}
                <span className="text-red-500">*</span>
              </Label>
              <Input
                className={`mt-1 ${inputCls(!!(profileTouched.last_name_en && profileErrors.last_name_en))}`}
                value={profile.last_name_en}
                onChange={(e) => setProfile((p) => ({ ...p, last_name_en: e.target.value }))}
                onBlur={() => setProfileTouched((p) => ({ ...p, last_name_en: true }))}
              />
              {fieldErr("last_name_en")}
            </div>
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "នាមខ្លួន (អង់គ្លេស)" : "First Name (English)"}{" "}
                <span className="text-red-500">*</span>
              </Label>
              <Input
                className={`mt-1 ${inputCls(!!(profileTouched.first_name_en && profileErrors.first_name_en))}`}
                value={profile.first_name_en}
                onChange={(e) => setProfile((p) => ({ ...p, first_name_en: e.target.value }))}
                onBlur={() => setProfileTouched((p) => ({ ...p, first_name_en: true }))}
              />
              {fieldErr("first_name_en")}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "អុីម៉ែល" : "Email"} <span className="text-red-500">*</span>
              </Label>
              <Input
                type="text"
                className={`mt-1 ${inputCls(!!(profileTouched.email && profileErrors.email))}`}
                value={profile.email}
                onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                onBlur={() => setProfileTouched((p) => ({ ...p, email: true }))}
              />
              {fieldErr("email")}
            </div>
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "លេខទូរស័ព្ទ" : "Phone Number"}
              </Label>
              <Input
                type="tel"
                className="mt-1"
                value={profile.mobile_phone}
                onChange={(e) => setProfile((p) => ({ ...p, mobile_phone: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={profileSaving}>
              <Save className="h-4 w-4 mr-2" />
              {profileSaving
                ? locale === "km"
                  ? "កំពុងរក្សាទុក..."
                  : "Saving..."
                : locale === "km"
                  ? "រក្សាទុក"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>

      {/* Change Password Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
          <KeyRound className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-800">
            {locale === "km" ? "ផ្លាស់ប្តូរលេខសម្ងាត់" : "Change Password"}
          </h2>
        </div>
        <form onSubmit={handlePasswordSave} className="px-5 py-5 space-y-4">
          <div>
            <Label className="text-sm text-slate-700">
              {locale === "km" ? "លេខសម្ងាត់បច្ចុប្បន្ន" : "Current Password"}{" "}
              <span className="text-red-500">*</span>
            </Label>
            <div className="relative mt-1">
              <Input
                type={showCurrent ? "text" : "password"}
                className={`pr-10 ${inputCls(!!(pwTouched.current_password && pwErrors.current_password))}`}
                value={pwForm.current_password}
                onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
                onBlur={() => setPwTouched((p) => ({ ...p, current_password: true }))}
              />
              <button
                type="button"
                tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                onClick={() => setShowCurrent(!showCurrent)}
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {pwFieldErr("current_password")}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "លេខសម្ងាត់ថ្មី" : "New Password"}{" "}
                <span className="text-red-500">*</span>
              </Label>
              <div className="relative mt-1">
                <Input
                  type={showNew ? "text" : "password"}
                  className={`pr-10 ${inputCls(!!(pwTouched.new_password && pwErrors.new_password))}`}
                  value={pwForm.new_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
                  onBlur={() => setPwTouched((p) => ({ ...p, new_password: true }))}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  onClick={() => setShowNew(!showNew)}
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {pwFieldErr("new_password")}
            </div>
            <div>
              <Label className="text-sm text-slate-700">
                {locale === "km" ? "បញ្ជាក់លេខសម្ងាត់ថ្មី" : "Confirm New Password"}{" "}
                <span className="text-red-500">*</span>
              </Label>
              <div className="relative mt-1">
                <Input
                  type={showConfirm ? "text" : "password"}
                  className={`pr-10 ${inputCls(!!(pwTouched.confirm_password && pwErrors.confirm_password))}`}
                  value={pwForm.confirm_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, confirm_password: e.target.value }))}
                  onBlur={() => setPwTouched((p) => ({ ...p, confirm_password: true }))}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  onClick={() => setShowConfirm(!showConfirm)}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {pwFieldErr("confirm_password")}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pwSaving}>
              <KeyRound className="h-4 w-4 mr-2" />
              {pwSaving
                ? locale === "km"
                  ? "កំពុងរក្សាទុក..."
                  : "Saving..."
                : locale === "km"
                  ? "ផ្លាស់ប្តូរលេខសម្ងាត់"
                  : "Change Password"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
