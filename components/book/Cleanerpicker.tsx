"use client";

import { money } from "./data";

type Props = {
  min: number;
  max: number;
  value: number;
  onChange: (n: number) => void;
  rate: number; // price per cleaner
  propertyName: string;
  serviceName: string;
};

export default function CleanerPicker({ min, max, value, onChange, rate, propertyName, serviceName }: Props) {
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const fixed = options.length === 1;

  return (
    <div>
      <p className="mb-3 text-sm text-neutral-600">
        {fixed
          ? `A ${propertyName} ${serviceName} is done by ${min} ${min === 1 ? "cleaner" : "cleaners"}.`
          : `For a ${propertyName}, you can choose between ${min} and ${max} cleaners. More cleaners finish faster.`}
      </p>

      <div role="radiogroup" aria-label="Number of cleaners" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {options.map((n) => {
          const on = n === value;
          return (
            <label key={n} className="flex cursor-pointer">
              <input type="radio" name="cleaners" value={n} checked={on} onChange={() => onChange(n)} disabled={fixed} className="peer sr-only" />
              <span className={`flex w-full items-center gap-3 rounded-xl border p-3.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0E7C3A] peer-focus-visible:ring-offset-2 ${on ? "border-[#0E7C3A] bg-[#F1F8F0] ring-2 ring-[#0E7C3A]" : "border-neutral-200 bg-white hover:border-[#0E7C3A]"}`}>
                <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${on ? "bg-[#0E7C3A] text-white" : "bg-[#E3F4E8] text-[#0E7C3A]"}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-neutral-900">{n} {n === 1 ? "cleaner" : "cleaners"}</span>
                  <span className="block text-xs text-neutral-600">{money(rate * n)}</span>
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}