"use client";

import { useEffect, useMemo, useState } from "react";

const COUNTRY_CODES = [
  { code: "+7", label: "KZ +7" },
  { code: "+380", label: "UA +380" },
  { code: "+996", label: "KG +996" },
  { code: "+998", label: "UZ +998" },
  { code: "+993", label: "TM +993" }
] as const;

function normalizeNumber(value: string) {
  return value.replace(/\D/g, "");
}

function splitPhone(full: string) {
  const sanitized = full.trim().replace(/\s+/g, "");
  if (!sanitized) return { code: "+7", number: "" };

  const match = [...COUNTRY_CODES]
    .sort((a, b) => b.code.length - a.code.length)
    .find((item) => sanitized.startsWith(item.code));

  if (match) {
    return {
      code: match.code,
      number: normalizeNumber(sanitized.slice(match.code.length))
    };
  }

  if (sanitized.startsWith("+")) {
    const withoutPlus = sanitized.slice(1);
    return {
      code: "+7",
      number: normalizeNumber(withoutPlus)
    };
  }

  return {
    code: "+7",
    number: normalizeNumber(sanitized)
  };
}

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hasError?: boolean;
  className?: string;
};

export function PhoneInput({ value, onChange, placeholder, hasError, className }: Props) {
  const initial = useMemo(() => splitPhone(value), [value]);
  const [code, setCode] = useState(initial.code);
  const [number, setNumber] = useState(initial.number);

  useEffect(() => {
    const next = splitPhone(value);
    setCode(next.code);
    setNumber(next.number);
  }, [value]);

  const borderClass = hasError ? "border-red-500 focus:border-red-500" : "border-slate-200 focus:border-accent";

  return (
    <div className={`grid grid-cols-[120px_1fr] gap-2 ${className || ""}`}>
      <select
        className={`h-11 w-full rounded-xl border bg-white/95 px-3 text-sm text-slate-800 outline-none transition focus:ring-2 focus:ring-blue-100 ${borderClass}`}
        value={code}
        onChange={(event) => {
          const nextCode = event.target.value;
          setCode(nextCode);
          onChange(`${nextCode}${number}`);
        }}
      >
        {COUNTRY_CODES.map((item, idx) => (
          <option key={`${item.label}-${idx}`} value={item.code}>
            {item.label}
          </option>
        ))}
      </select>
      <input
        type="tel"
        inputMode="numeric"
        placeholder={placeholder ?? "Номер"}
        className={`h-11 w-full rounded-xl border bg-white/95 px-3 text-sm text-slate-800 outline-none transition focus:ring-2 focus:ring-blue-100 ${borderClass}`}
        value={number}
        onChange={(event) => {
          const nextNumber = normalizeNumber(event.target.value);
          setNumber(nextNumber);
          onChange(`${code}${nextNumber}`);
        }}
      />
    </div>
  );
}
