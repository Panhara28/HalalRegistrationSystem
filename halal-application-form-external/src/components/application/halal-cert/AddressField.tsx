"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";
import { getCommunes, getDistricts, getProvinces, type ReferenceOption } from "@/lib/domain-api";
import {
  ADDRESS_LEVELS,
  emptyAddress,
  parseAddress,
  type AddressPart,
  type AddressValue,
} from "@/lib/halal-cert-fields";

// Village is typed in, not picked, so only these three levels have a list.
type Level = "province" | "district" | "commune";

const toPart = (o: ReferenceOption): AddressPart => ({
  code: o.code,
  name_en: o.name_en,
  name_kh: o.name_kh,
});

// Picking a level clears everything below it.
const CLEARS: Record<Level, Array<Level | "village">> = {
  province: ["district", "commune", "village"],
  district: ["commune", "village"],
  commune: ["village"],
};

type Props = {
  value: string; // JSON-encoded AddressValue (see halal-cert-fields.ts)
  onChange: (raw: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  showErrors?: boolean;
};

// Province → District → Commune → Village cascade, plus street and house
// number. Used for every address on the Halal certificate forms.
export default function AddressField({ value, onChange, onBlur, disabled, showErrors }: Props) {
  const locale = useLocale();
  const km = locale === "km";
  // A legacy plain-text address can't be mapped to codes — start blank.
  const address = parseAddress(value) ?? emptyAddress();

  const [options, setOptions] = useState<Record<Level, ReferenceOption[]>>({
    province: [],
    district: [],
    commune: [],
  });

  const load = (level: Level, loader: () => Promise<ReferenceOption[]>) => {
    loader()
      .then((list) => setOptions((p) => ({ ...p, [level]: list })))
      .catch(() => setOptions((p) => ({ ...p, [level]: [] })));
  };

  const provinceCode = address.province?.code ?? "";
  const districtCode = address.district?.code ?? "";
  const communeCode = address.commune?.code ?? "";

  useEffect(() => load("province", getProvinces), []);
  useEffect(() => load("district", () => getDistricts(provinceCode)), [provinceCode]);
  useEffect(() => load("commune", () => getCommunes(districtCode)), [districtCode]);

  const update = (next: AddressValue) => onChange(JSON.stringify(next));

  const pick = (level: Level, code: string) => {
    const option = options[level].find((o) => o.code === code);
    const next: AddressValue = { ...address, [level]: option ? toPart(option) : null };
    for (const lower of CLEARS[level]) next[lower] = null;
    update(next);
  };

  // Fields that can't be filled yet (the level above isn't picked, or the
  // whole field is read-only) are greyed out.
  const inputClass = (missing: boolean, locked: boolean) =>
    cn(
      "w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors",
      locked
        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
        : cn(
            "bg-white text-slate-800",
            showErrors && missing ? "border-red-400" : "border-slate-300",
          ),
    );

  const label = (text: string, locked: boolean, required = true) => (
    <label
      className={cn("mb-1 block text-xs font-medium", locked ? "text-slate-400" : "text-slate-600")}
    >
      {text} {required && <span className={locked ? "text-red-300" : "text-red-500"}>*</span>}
    </label>
  );

  // Street and house number can be typed at any time.
  const detailsLocked = !!disabled;

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 rounded-xl border p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3",
        disabled ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-slate-50/70",
      )}
      onBlur={onBlur}
    >
      {ADDRESS_LEVELS.map((lvl, i) => {
        const selected = address[lvl.key];
        const parentPicked = i === 0 || !!address[ADDRESS_LEVELS[i - 1].key];
        const locked = !!disabled || !parentPicked;
        if (lvl.key === "village") {
          // Free text: stored with no code, the typed name goes in both languages.
          const text = selected
            ? km
              ? selected.name_kh || selected.name_en
              : selected.name_en || selected.name_kh
            : "";
          return (
            <div key={lvl.key}>
              {label(km ? lvl.labelKm : lvl.labelEn, locked)}
              <input
                type="text"
                value={text}
                disabled={locked}
                placeholder={km ? "វាយឈ្មោះភូមិ" : "Type village name"}
                onChange={(e) => {
                  const v = e.target.value;
                  update({
                    ...address,
                    village: v.trim() ? { code: "", name_en: v, name_kh: v } : null,
                  });
                }}
                className={inputClass(!selected, locked)}
              />
            </div>
          );
        }
        return (
          <div key={lvl.key}>
            {label(km ? lvl.labelKm : lvl.labelEn, locked)}
            <select
              value={selected?.code ?? ""}
              disabled={locked}
              onChange={(e) => pick(lvl.key, e.target.value)}
              className={inputClass(!selected, locked)}
            >
              <option value="">{km ? "ជ្រើសរើស..." : "Select..."}</option>
              {/* Keep a saved value visible even if it's no longer in the list. */}
              {selected && !options[lvl.key].some((o) => o.code === selected.code) && (
                <option value={selected.code}>
                  {km ? selected.name_kh || selected.name_en : selected.name_en}
                </option>
              )}
              {options[lvl.key].map((o) => (
                <option key={o.code} value={o.code}>
                  {km ? o.name_kh || o.name_en : o.name_en || o.name_kh}
                </option>
              ))}
            </select>
          </div>
        );
      })}
      <div>
        {label(km ? "ផ្លូវ" : "Street", detailsLocked, false)}
        <input
          type="text"
          value={address.street}
          placeholder={km ? "ផ្លូវ" : "Street"}
          disabled={detailsLocked}
          onChange={(e) => update({ ...address, street: e.target.value })}
          className={inputClass(false, detailsLocked)}
        />
      </div>
      <div>
        {label(km ? "ផ្ទះលេខ/អគារលេខ" : "House/Building No.", detailsLocked, false)}
        <input
          type="text"
          value={address.house_no}
          placeholder={km ? "លេខ" : "No."}
          disabled={detailsLocked}
          onChange={(e) => update({ ...address, house_no: e.target.value })}
          className={inputClass(false, detailsLocked)}
        />
      </div>
    </div>
  );
}

// First entry at every list level — for the form's "Auto-fill fake data" helper.
export async function sampleAddress(): Promise<string> {
  const [province] = await getProvinces();
  if (!province) return "";
  const [district] = await getDistricts(province.code);
  const [commune] = district ? await getCommunes(district.code) : [];
  const value: AddressValue = {
    province: toPart(province),
    district: district ? toPart(district) : null,
    commune: commune ? toPart(commune) : null,
    village: commune ? { code: "", name_en: "Sample Village", name_kh: "ភូមិគំរូ" } : null,
    street: "271",
    house_no: "12A",
  };
  return JSON.stringify(value);
}
