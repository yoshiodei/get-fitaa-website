"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useLoginGate } from "@/components/auth/useLoginGate";
import { PROPERTY_TYPES, SERVICE_OPTIONS, ZONE_NAMES } from "@/components/book/data";

/* ---------- small inline icons (no extra dependency) ---------- */
const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const BroomIcon = () => (
  <svg {...iconProps}>
    <path d="m14 4 6 6M13 5l-3 5 4 4 5-3M9.5 9.5 4 15l5 5 5.5-5.5" />
  </svg>
);
const HomeIcon = () => (
  <svg {...iconProps}>
    <path d="M4 11 12 4l8 7v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9Z" />
    <path d="M10 21v-6h4v6" />
  </svg>
);
const PinIcon = () => (
  <svg {...iconProps}>
    <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);
const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/* ---------- field wrapper: icon + small label + dropdown ---------- */
function Field({ icon, label, htmlFor, children }: { icon: ReactNode; label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="relative flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 transition-colors focus-within:border-[#0E7C3A] focus-within:ring-2 focus-within:ring-[#0E7C3A]/20">
      <span className="shrink-0 text-[#0B3D22]">{icon}</span>
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="block text-[10px] font-medium leading-tight text-neutral-500">
          {label}
        </label>
        {children}
      </div>
      <span className="pointer-events-none shrink-0 text-neutral-500">
        <Chevron />
      </span>
    </div>
  );
}

const controlClass = "block w-full appearance-none bg-transparent p-0 text-sm font-semibold text-neutral-900 outline-none";

/**
 * The home page "Book Your Clean" card: three dropdowns only.
 *  - Signed in:  opens /book with ONLY these three choices selected.
 *  - Signed out: shows a toast and opens the login page, then brings them back to /book with the same choices.
 */
export default function BookingCard() {
  const router = useRouter();
  const gate = useLoginGate();
  const uid = useId();
  const [form, setForm] = useState({ service: SERVICE_OPTIONS[0].name, property: PROPERTY_TYPES[0].id as string, zone: "" });

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ service: form.service, property: form.property });
    if (form.zone) params.set("zone", form.zone);

    gate.notify("Please log in to book a clean.")(); // toast, only when signed out
    router.push(gate.hrefFor(`/book?${params.toString()}`)); // login page when signed out, otherwise the booking page
  }

  return (
    <form onSubmit={onSubmit} className="w-full rounded-2xl bg-white p-5 shadow-xl shadow-black/10 sm:p-6" aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`} className="mb-4 text-lg font-bold text-[#0B2A1A]">
        Book Your Clean
      </h2>

      <div className="space-y-3">
        <Field icon={<BroomIcon />} label="Service Type" htmlFor={`${uid}-service`}>
          <select id={`${uid}-service`} value={form.service} onChange={set("service")} className={controlClass}>
            {SERVICE_OPTIONS.map((s) => (
              <option key={s.id}>{s.name}</option>
            ))}
          </select>
        </Field>

        <Field icon={<HomeIcon />} label="Property Type" htmlFor={`${uid}-property`}>
          <select id={`${uid}-property`} value={form.property} onChange={set("property")} className={controlClass}>
            {PROPERTY_TYPES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.bedrooms})
              </option>
            ))}
          </select>
        </Field>

        <Field icon={<PinIcon />} label="Service Location" htmlFor={`${uid}-zone`}>
          <select id={`${uid}-zone`} value={form.zone} onChange={set("zone")} className={controlClass}>
            <option value="">Select location</option>
            {ZONE_NAMES.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </Field>
      </div>

      <button
        type="submit"
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#0E7C3A] px-5 py-3 text-sm font-semibold transition-colors hover:bg-[#0B6430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] focus-visible:ring-offset-2"
      >
        <span className="text-white">Book a Clean</span>
        <span className="text-white">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>

      <p className="mt-3 text-center text-xs text-neutral-500">Quick • Easy • Secure</p>
    </form>
  );
}