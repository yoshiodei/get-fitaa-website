"use client";

import { ADDITIONAL_SPACES, money } from "./data";

type Props = { selected: string[]; onToggle: (id: string) => void };

export default function AdditionalSpaces({ selected, onToggle }: Props) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {ADDITIONAL_SPACES.map((s) => {
        const on = selected.includes(s.id);
        return (
          <li key={s.id}>
            <label className="flex cursor-pointer">
              <input type="checkbox" role="switch" checked={on} onChange={() => onToggle(s.id)} className="peer sr-only" />
              <span className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0E7C3A] peer-focus-visible:ring-offset-2 ${on ? "border-[#0E7C3A] bg-[#F1F8F0]" : "border-neutral-200 bg-white hover:border-[#0E7C3A]"}`}>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-neutral-900">{s.label}</span>
                  <span className="block text-xs font-semibold text-[#0E7C3A]">+{money(s.price)}</span>
                </span>
                <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-[#0E7C3A]" : "bg-neutral-300"}`}>
                  <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${on ? "translate-x-5" : ""}`} />
                </span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}