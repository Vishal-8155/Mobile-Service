"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface CustomSelectOption {
  value: string;
  label: string;
}

/**
 * Custom accessible dropdown matching TRADe's emerald theme so OS native blue
 * <select> highlight popups never appear.
 */
export function CustomSelect({
  id,
  name,
  ariaLabel,
  value,
  options,
  onChange,
  variant = "input",
  required = false,
  highlightActive = false,
}: {
  id?: string;
  name?: string;
  ariaLabel: string;
  value: string;
  options: CustomSelectOption[];
  onChange: (val: string) => void;
  variant?: "pill" | "input";
  required?: boolean;
  highlightActive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value) ?? options[0];
  const isPill = variant === "pill";
  const isFiltered = highlightActive && Boolean(value);

  return (
    <div ref={rootRef} className="relative">
      {name && (
        <select
          name={name}
          value={value}
          required={required}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}

      <button
        type="button"
        id={id}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className={
          isPill
            ? `flex w-full items-center justify-between gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition ${
                open || isFiltered
                  ? "border-[#0B3B2B] bg-emerald-50/70 text-[#0B3B2B]"
                  : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
              }`
            : `flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm text-zinc-900 transition focus:outline-none ${
                open
                  ? "border-emerald-600 ring-2 ring-emerald-500/20"
                  : "border-zinc-200 hover:border-zinc-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
              }`
        }
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown
          className={`shrink-0 transition-transform ${isPill ? "h-3.5 w-3.5" : "h-4 w-4"} ${
            open ? "rotate-180 text-emerald-700" : "text-zinc-500"
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute left-0 right-0 z-40 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-xl ${
            isPill ? "" : "ring-1 ring-black/5"
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value || "__all"}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setOpen(false);
                  if (opt.value !== value) onChange(opt.value);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                  isPill ? "text-xs px-2.5" : "text-sm"
                } ${
                  active
                    ? "bg-emerald-50 font-semibold text-[#0B3B2B]"
                    : "text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && (
                  <Check
                    className={`shrink-0 text-emerald-700 ${
                      isPill ? "h-3.5 w-3.5" : "h-4 w-4"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
