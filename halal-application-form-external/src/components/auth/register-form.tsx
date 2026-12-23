"use client";

import { useState } from "react";
import { Eye, EyeOff, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import { apiFetch } from "@/lib/api";
import { showSuccessToast } from "@/lib/toast";

// ─── Constants ────────────────────────────────────────────────────────────────

const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*])(?=.{8,})/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// A Cambodian mobile number, or another country's with its + code. The API has
// the last word (normalizePhone).
const isPhone = (value: string) =>
  /^((\+?855|0)0?[16789]\d{7,8}|\+(?!855)[1-9]\d{7,14})$/.test(value.replace(/[\s().-]/g, ""));

// ─── Character filter helpers (ported from Angular component) ─────────────────

/** keypressKh: allow only Khmer characters and space; block Latin, Hebrew, Khmer digits */
function filterKhmerKey(e: React.KeyboardEvent<HTMLInputElement>) {
  const code = e.which || e.charCode || e.keyCode;
  if (code === 0) return; // non-printable (arrows, backspace, etc.)
  const allow =
    code === 32 || // space
    (code !== 0x200b &&
      !(0 <= code && code <= 0x024f) &&
      !(0x0590 <= code && code <= 0x05ff) &&
      !(6112 <= code && code <= 6121)); // block Khmer digits in names
  if (!allow) e.preventDefault();
}

/** keypressEn: allow only A–Z, a–z, space; block Khmer and numbers */
function filterEnglishKey(e: React.KeyboardEvent<HTMLInputElement>) {
  const code = e.which || e.charCode || e.keyCode;
  if (code === 0) return;
  const allow =
    code === 32 || // space
    (65 <= code && code <= 90) || // A–Z
    (97 <= code && code <= 122); // a–z
  if (!allow) e.preventDefault();
}

// ─── Value formatters (ported from Angular component) ────────────────────────

/** onChangeNameKh: strip non-Khmer chars, fix spaces, uppercase */
function formatKhmerName(value: string): string {
  // Remove English/Latin and Hebrew characters; keep Khmer and space
  let output = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const isKhmerDigit = 0x17e0 <= code && code <= 0x17e9;
    const isLatin = 0 <= code && code <= 0x024f;
    const isHebrew = 0x0590 <= code && code <= 0x05ff;
    const isZeroWidthSpace = code === 0x200b;
    if (code === 32) {
      output += " ";
      continue;
    }
    if (isKhmerDigit || isLatin || isHebrew || isZeroWidthSpace) continue;
    output += value.charAt(i);
  }
  // Collapse spaces and trim
  output = output.replace(/\s{2,}/g, " ").trim();
  // Remove useless words
  if (output === "គ្មាន" || output === "ទទេ") output = "";
  return output.toUpperCase();
}

/** onChangeNameEn: strip non-Latin chars, Title Case */
function formatEnglishName(value: string, isLastName = false): string {
  let output = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 32 || (65 <= code && code <= 90) || (97 <= code && code <= 122)) {
      output += value.charAt(i).toLowerCase();
    }
  }
  // Collapse spaces
  output = output.replace(/\s{2,}/g, " ");
  if (!isLastName) output = output.trim();

  // Title case each word
  let result = "";
  for (let i = 0; i < output.length; i++) {
    if (i === 0 && output.charAt(0) !== " ") {
      result += output.charAt(0).toUpperCase();
    } else if (output.charCodeAt(i) === 32) {
      result += " ";
      if (i + 1 < output.length) {
        result += output.charAt(i + 1).toUpperCase();
        i += 1;
      }
    } else {
      result += output.charAt(i);
    }
  }

  return !isLastName || value !== " " ? result.trim() : result;
}

// ─── Types ────────────────────────────────────────────────────────────────────

type FormData = {
  last_name_kh: string;
  first_name_kh: string;
  last_name_en: string;
  first_name_en: string;
  phone_number: string;
  gender: string;
  username: string;
  email: string;
  password: string;
  c_password: string;
};

type FieldErrors = Partial<Record<keyof FormData, string>>;

// ─── Fake data (dev/test convenience, mirrors HalalCertForm's
// "Auto-fill fake data" button) ────────────────────────────────────────────────

function fakeRegisterValues(): FormData {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return {
    last_name_kh: "សុខ",
    first_name_kh: "ដារា",
    last_name_en: "Sok",
    first_name_en: "Dara",
    // Yours to fill in: the code is texted to it, and a made-up one may be somebody's.
    phone_number: "",
    gender: Math.random() < 0.5 ? "M" : "F",
    username: `dara.sok${suffix}`,
    email: `dara.sok${suffix}@example.com`,
    password: "Passw0rd!",
    c_password: "Passw0rd!",
  };
}

// ─── Component ────────────────────────────────────────────────────────────────

export function RegisterForm() {
  const t = useTranslations("auth.register");
  const locale = useLocale();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({});

  const [form, setForm] = useState<FormData>({
    last_name_kh: "",
    first_name_kh: "",
    last_name_en: "",
    first_name_en: "",
    phone_number: "",
    gender: "",
    username: "",
    email: "",
    password: "",
    c_password: "",
  });

  const setField = (key: keyof FormData, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleAutoFill = () => {
    setForm(fakeRegisterValues());
    setFieldErrors({});
    setTouched({});
    setServerError(null);
  };

  const touchField = (key: keyof FormData) => setTouched((prev) => ({ ...prev, [key]: true }));

  const validate = (data: FormData): FieldErrors => {
    const errors: FieldErrors = {};
    // Required fields
    if (!data.last_name_en.trim()) errors.last_name_en = `${t("lastNameEn")} ${t("required")}`;
    if (!data.first_name_en.trim()) errors.first_name_en = `${t("firstNameEn")} ${t("required")}`;
    if (!data.phone_number.trim()) errors.phone_number = `${t("phone")} ${t("required")}`;
    else if (!isPhone(data.phone_number)) errors.phone_number = t("phoneInvalid");
    if (!data.gender) errors.gender = `${t("gender")} ${t("required")}`;
    if (!data.username.trim()) errors.username = `${t("username")} ${t("required")}`;
    if (!data.email.trim()) errors.email = `${t("email")} ${t("required")}`;
    else if (!EMAIL_PATTERN.test(data.email)) errors.email = t("emailInvalid");
    // Password (required on register form for UX)
    if (!data.password) errors.password = `${t("password")} ${t("required")}`;
    else if (!PASSWORD_PATTERN.test(data.password)) errors.password = t("passwordPattern");
    if (!data.c_password) errors.c_password = `${t("confirmPassword")} ${t("required")}`;
    else if (data.password !== data.c_password) errors.c_password = t("mustMatch");
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const allTouched = Object.fromEntries(Object.keys(form).map((k) => [k, true])) as Partial<
      Record<keyof FormData, boolean>
    >;
    setTouched(allTouched);

    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    try {
      // Real API's applicant.model.ts fields: email, password, first/last
      // name kh/en, personal_code, mobile_phone (form's phone_number maps
      // to mobile_phone — gender/username/c_password aren't stored there).
      // The API texts a 6-digit code to that phone; the account can't sign in
      // until it is confirmed on the OTP screen.
      const result = (await apiFetch("/v1/auth/register", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          email: form.email,
          username: form.username.trim(),
          password: form.password,
          first_name_kh: form.first_name_kh,
          last_name_kh: form.last_name_kh,
          first_name_en: form.first_name_en,
          last_name_en: form.last_name_en,
          mobile_phone: form.phone_number,
        }),
      })) as { email?: string; phone_hint?: string; otp_debug?: string };
      showSuccessToast(t("successToast"));
      // For the OTP screen: the end of the phone number and, while SMS isn't set
      // up, the code itself. Not in the URL, which history and logs keep.
      try {
        sessionStorage.setItem("otp_phone_hint", result.phone_hint ?? "");
        if (result.otp_debug) sessionStorage.setItem("otp_debug_code", result.otp_debug);
      } catch {
        /* private mode — the OTP screen just won't show them */
      }
      const params = new URLSearchParams({ email: result.email || form.email });
      window.location.href = `/${locale}/auth/otp?${params.toString()}`;
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
      );
      setIsLoading(false);
    }
  };

  const errMsg = (key: keyof FormData) =>
    touched[key] && fieldErrors[key] ? (
      <p className="mt-1 text-xs text-red-600">{fieldErrors[key]}</p>
    ) : null;

  const hasErr = (key: keyof FormData) => !!(touched[key] && fieldErrors[key]);

  const inputCls = (key: keyof FormData) =>
    hasErr(key) ? "border-red-400 focus-visible:border-red-400 focus-visible:ring-red-200" : "";

  return (
    <div className="relative w-full">
      <button
        type="button"
        onClick={handleAutoFill}
        className="absolute right-0 top-0 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-100 transition-colors"
      >
        <Sparkles className="h-3.5 w-3.5" />
        {locale === "km" ? "បំពេញទិន្នន័យសាកល្បងស្វ័យប្រវត្តិ" : "Auto-fill fake data"}
      </button>
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-slate-900">{t("title")}</h2>
        <p className="text-slate-500 text-sm mt-1">{t("subtitle")}</p>
      </div>

      {serverError && (
        <div className="mb-4 p-3 rounded-md bg-red-100 text-red-700 text-sm">{serverError}</div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {/* Row 1: Khmer names (optional) */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <Label htmlFor="last_name_kh" className="text-sm text-slate-700">
              {t("lastNameKh")}
            </Label>
            <Input
              id="last_name_kh"
              type="text"
              className="mt-1 h-11 bg-slate-50"
              value={form.last_name_kh}
              onKeyPress={filterKhmerKey}
              onChange={(e) => setField("last_name_kh", formatKhmerName(e.target.value))}
            />
          </div>
          <div>
            <Label htmlFor="first_name_kh" className="text-sm text-slate-700">
              {t("firstNameKh")}
            </Label>
            <Input
              id="first_name_kh"
              type="text"
              className="mt-1 h-11 bg-slate-50"
              value={form.first_name_kh}
              onKeyPress={filterKhmerKey}
              onChange={(e) => setField("first_name_kh", formatKhmerName(e.target.value))}
            />
          </div>
        </div>

        {/* Row 2: English names */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <Label htmlFor="last_name_en" className="text-sm text-slate-700">
              {t("lastNameEn")} <span className="text-red-500">*</span>
            </Label>
            <Input
              id="last_name_en"
              type="text"
              className={`mt-1 h-11 bg-slate-50 ${inputCls("last_name_en")}`}
              value={form.last_name_en}
              onKeyPress={filterEnglishKey}
              onChange={(e) => setField("last_name_en", formatEnglishName(e.target.value, true))}
              onBlur={() => touchField("last_name_en")}
            />
            {errMsg("last_name_en")}
          </div>
          <div>
            <Label htmlFor="first_name_en" className="text-sm text-slate-700">
              {t("firstNameEn")} <span className="text-red-500">*</span>
            </Label>
            <Input
              id="first_name_en"
              type="text"
              className={`mt-1 h-11 bg-slate-50 ${inputCls("first_name_en")}`}
              value={form.first_name_en}
              onKeyPress={filterEnglishKey}
              onChange={(e) => setField("first_name_en", formatEnglishName(e.target.value))}
              onBlur={() => touchField("first_name_en")}
            />
            {errMsg("first_name_en")}
          </div>
        </div>

        {/* Row 3: Phone */}
        <div className="mb-4">
          <Label htmlFor="phone_number" className="text-sm text-slate-700">
            {t("phone")} <span className="text-red-500">*</span>
          </Label>
          <Input
            id="phone_number"
            type="tel"
            className={`mt-1 h-11 bg-slate-50 ${inputCls("phone_number")}`}
            autoComplete="tel"
            placeholder="012 345 678"
            value={form.phone_number}
            onChange={(e) => setField("phone_number", e.target.value)}
            onBlur={() => touchField("phone_number")}
          />
          {errMsg("phone_number") ?? (
            <p className="mt-1 text-xs text-slate-500">{t("phoneHint")}</p>
          )}
        </div>

        {/* Row 4: Gender (1/6) + Username (2/6) + Email (3/6) */}
        <div className="grid grid-cols-6 gap-4 mb-4">
          <div className="col-span-1">
            <Label htmlFor="gender" className="text-sm text-slate-700">
              {t("gender")} <span className="text-red-500">*</span>
            </Label>
            <select
              id="gender"
              className={`mt-1 w-full rounded-md border px-3 py-2 text-sm outline-none transition focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white ${
                hasErr("gender") ? "border-red-400" : "border-slate-300"
              }`}
              value={form.gender}
              onChange={(e) => {
                setField("gender", e.target.value);
                touchField("gender");
              }}
              onBlur={() => touchField("gender")}
            >
              <option value="">{t("genderSelect")}</option>
              <option value="M">{t("genderMale")}</option>
              <option value="F">{t("genderFemale")}</option>
            </select>
            {errMsg("gender")}
          </div>
          <div className="col-span-2">
            <Label htmlFor="username" className="text-sm text-slate-700">
              {t("username")} <span className="text-red-500">*</span>
            </Label>
            <Input
              id="username"
              type="text"
              className={`mt-1 h-11 bg-slate-50 ${inputCls("username")}`}
              value={form.username}
              onChange={(e) => setField("username", e.target.value)}
              onBlur={() => touchField("username")}
            />
            {errMsg("username")}
          </div>
          <div className="col-span-3">
            <Label htmlFor="email" className="text-sm text-slate-700">
              {t("email")} <span className="text-red-500">*</span>
            </Label>
            <Input
              id="email"
              type="email"
              className={`mt-1 h-11 bg-slate-50 ${inputCls("email")}`}
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              onBlur={() => touchField("email")}
            />
            {errMsg("email")}
          </div>
        </div>

        {/* Row 5: Password + Confirm Password */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <Label htmlFor="password" className="text-sm text-slate-700">
              {t("password")} <span className="text-red-500">*</span>
            </Label>
            <div className="relative mt-1">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                className={`h-11 bg-slate-50 pr-10 ${inputCls("password")}`}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setField("password", e.target.value)}
                onBlur={() => touchField("password")}
              />
              <button
                type="button"
                tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errMsg("password")}
          </div>
          <div>
            <Label htmlFor="c_password" className="text-sm text-slate-700">
              {t("confirmPassword")} <span className="text-red-500">*</span>
            </Label>
            <div className="relative mt-1">
              <Input
                id="c_password"
                type={showConfirm ? "text" : "password"}
                className={`h-11 bg-slate-50 pr-10 ${inputCls("c_password")}`}
                autoComplete="new-password"
                value={form.c_password}
                onChange={(e) => setField("c_password", e.target.value)}
                onBlur={() => touchField("c_password")}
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
            {errMsg("c_password")}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <Link
            href={`/${locale}/auth/login`}
            className="text-sm text-slate-600 hover:text-slate-800"
          >
            {t("cancel")}
          </Link>
          <Button
            type="submit"
            disabled={isLoading}
            className="h-11 bg-gradient-to-r from-[#3b4fa0] to-[#4a63b5] text-white hover:from-[#2f4189] hover:to-[#3d539f]"
          >
            {isLoading ? t("submitting") : t("submit")}
          </Button>
        </div>
      </form>

      <div className="mt-5 text-center text-sm text-slate-500">
        {t("haveAccount")}{" "}
        <Link href={`/${locale}/auth/login`} className="text-slate-900 font-medium hover:underline">
          {t("signIn")}
        </Link>
      </div>
    </div>
  );
}
