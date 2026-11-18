"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";
import {
  getCommunes,
  getDistricts,
  getProvinces,
  getVillages,
  type ReferenceOption,
} from "@/lib/domain-api";
import {
  ADDRESS_LEVELS,
  emptyAddress,
  parseAddress,
  type AddressPart,
  type AddressValue,
} from "@/lib/halal-cert-fields";

type Level = "province" | "district" | "commune" | "village";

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
  village: [],
};

type Props = {
  value: string; // JSON-encoded AddressValue (see halal-cert-fields.ts)
  onChange: (raw: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  showErrors?: boolean;
};

// Province → District → Commune → Village cascade (each picked from a list or
// typed in), plus street and house number. Used for every address on the Halal certificate forms.
export default function AddressField({ value, onChange, onBlur, disabled, showErrors }: Props) {
  const locale = useLocale();
  const km = locale === "km";
  // A legacy plain-text address can't be mapped to codes — start blank.
  const address = parseAddress(value) ?? emptyAddress();

  const [options, setOptions] = useState<Record<Level, ReferenceOption[]>>({
    province: [],
    district: [],
    commune: [],
    village: [],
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
  useEffect(() => load("village", () => getVillages(communeCode)), [communeCode]);

  const update = (next: AddressValue) => onChange(JSON.stringify(next));

  // Every level is picked from its list, or typed in by choosing "Type manually".
  // A typed name is stored with no code (the name goes in both languages).
  // Changing which listed place is chosen clears the levels below it, since their
  // lists belong to it.
  const MANUAL = "__manual__";
  const [manual, setManual] = useState<Partial<Record<Level, boolean>>>({});
  const nameOf = (v: { name_en: string; name_kh?: string }) =>
    km ? v.name_kh || v.name_en : v.name_en || v.name_kh || "";
  const setPart = (level: Level, part: AddressPart | null) => {
    const next: AddressValue = { ...address, [level]: part };
    if ((address[level]?.code ?? "") !== (part?.code ?? "")) {
      for (const lower of CLEARS[level]) next[lower] = null;
    }
    update(next);
  };
  const pick = (level: Level, code: string) => {
    if (code === MANUAL) {
      setManual((m) => ({ ...m, [level]: true }));
      setPart(level, null);
      return;
    }
    const option = options[level].find((o) => o.code === code);
    setPart(level, option ? toPart(option) : null);
  };
  const type = (level: Level, text: string) =>
    setPart(level, text.trim() ? { code: "", name_en: text, name_kh: text } : null);
  const backToList = (level: Level) => {
    setManual((m) => ({ ...m, [level]: false }));
    setPart(level, null);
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
        const parent = i === 0 ? null : address[ADDRESS_LEVELS[i - 1].key];
        const parentPicked = i === 0 || !!parent;
        const locked = !!disabled || !parentPicked;
        // Typed in: chosen with "Type manually", already saved as typed text, or
        // under a parent that was typed (it has no list of its own).
        const typing =
          !!manual[lvl.key] ||
          (!!selected && !selected.code) ||
          (i > 0 && !!parent && !parent.code);
        return (
          <div key={lvl.key}>
            {label(km ? lvl.labelKm : lvl.labelEn, locked)}
            {typing ? (
              <div>
                <input
                  type="text"
                  value={selected ? nameOf(selected) : ""}
                  disabled={locked}
                  autoFocus={!!manual[lvl.key] && !selected}
                  placeholder={km ? "វាយបញ្ចូល" : "Type here"}
                  onChange={(e) => type(lvl.key, e.target.value)}
                  className={inputClass(!selected, locked)}
                />
                {!locked && !(i > 0 && !!parent && !parent.code) && (
                  <button
                    type="button"
                    onClick={() => backToList(lvl.key)}
                    className="mt-1 text-xs font-medium text-blue-600 hover:underline"
                  >
                    {km ? "ជ្រើសរើសពីបញ្ជី" : "Choose from list"}
                  </button>
                )}
              </div>
            ) : (
              <select
                value={selected?.code ?? ""}
                disabled={locked}
                onChange={(e) => pick(lvl.key, e.target.value)}
                className={inputClass(!selected, locked)}
              >
                <option value="">{km ? "ជ្រើសរើស..." : "Select..."}</option>
                {/* Keep a saved value visible even if it's no longer in the list. */}
                {selected && !options[lvl.key].some((o) => o.code === selected.code) && (
                  <option value={selected.code}>{nameOf(selected)}</option>
                )}
                {options[lvl.key].map((o) => (
                  <option key={o.code} value={o.code}>
                    {nameOf(o)}
                  </option>
                ))}
                <option value={MANUAL}>{km ? "✎ វាយបញ្ចូលដោយខ្លួនឯង" : "✎ Type manually"}</option>
              </select>
            )}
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
  const [village] = commune ? await getVillages(commune.code) : [];
  const value: AddressValue = {
    province: toPart(province),
    district: district ? toPart(district) : null,
    commune: commune ? toPart(commune) : null,
    village: village
      ? toPart(village)
      : commune
        ? { code: "", name_en: "Sample Village", name_kh: "ភូមិគំរូ" }
        : null,
    street: "271",
    house_no: "12A",
  };
  return JSON.stringify(value);
}
