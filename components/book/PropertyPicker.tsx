"use client";

import type { ReactNode } from "react";
import { PROPERTY_TYPES, type PropertyId } from "./data";

const p = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

const ICONS: Record<PropertyId, ReactNode> = {
  small: <svg {...p}><path d="M5 12 12 6l7 6v8H5v-8Z" /><path d="M10 20v-5h4v5" /></svg>,
  medium: <svg {...p}><path d="M3 12 12 4l9 8v8H3v-8Z" /><path d="M9 20v-5h6v5M8 12h.01M16 12h.01" /></svg>,
  large: <svg {...p}><path d="M2 13 12 3l10 10v8H2v-8Z" /><path d="M9 21v-6h6v6M6 13h.01M18 13h.01M12 9h.01" /></svg>,
};

type Props = { value: PropertyId; onChange: (id: PropertyId) => void };

export default function PropertyPicker({ value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label="Property type" className="grid gap-3 sm:grid-cols-3">
      {PROPERTY_TYPES.map((t) => {
        const on = t.id === value;
        return (
          <label key={t.id} className="flex cursor-pointer">
            <input type="radio" name="propertyType" value={t.id} checked={on} onChange={() => onChange(t.id)} className="peer sr-only" />
            <span className={`relative flex w-full items-center gap-4 rounded-xl border p-4 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0E7C3A] peer-focus-visible:ring-offset-2 sm:flex-col sm:items-start sm:gap-3 ${on ? "border-[#0E7C3A] bg-[#F1F8F0] ring-2 ring-[#0E7C3A]" : "border-neutral-200 bg-white hover:border-[#0E7C3A]"}`}>
              <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${on ? "bg-[#0E7C3A] text-white" : "bg-[#E3F4E8] text-[#0E7C3A]"}`}>
                {ICONS[t.id]}
              </span>
              <span className="min-w-0">
                <span className="block text-base font-bold text-neutral-900">{t.name}</span>
                <span className="block text-sm text-neutral-600">{t.bedrooms}</span>
              </span>
              {on && (
                <span aria-hidden="true" className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#0E7C3A] text-white">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}