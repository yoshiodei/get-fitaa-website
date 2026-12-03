"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

/* ---------- classes ---------- */
export const inputCls =
  "block w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none transition-colors focus:border-[#0E7C3A] focus:ring-2 focus:ring-[#0E7C3A]/20";
export const selectSm =
  "rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-800 outline-none focus:border-[#0E7C3A] focus:ring-2 focus:ring-[#0E7C3A]/20";
export const thCls = "whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-neutral-500";
export const tdCls = "whitespace-nowrap px-4 py-3 text-sm text-neutral-800";

/* ---------- buttons: the label always sits in its own coloured <span> ---------- */
type Variant = "primary" | "secondary" | "danger" | "ghost";
const VARIANTS: Record<Variant, { box: string; text: string }> = {
  primary: { box: "border border-transparent bg-[#0E7C3A] hover:bg-[#0B6430]", text: "text-white" },
  secondary: { box: "border border-neutral-300 bg-white hover:border-[#0E7C3A]", text: "text-neutral-800 group-hover:text-[#0E7C3A]" },
  danger: { box: "border border-transparent bg-red-600 hover:bg-red-700", text: "text-white" },
  ghost: { box: "border border-transparent bg-transparent hover:bg-[#F1F8F0]", text: "text-[#0E7C3A]" },
};
const btnBase = "group inline-flex items-center justify-center rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2.5 text-sm" };

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" };
export function Btn({ variant = "primary", size = "md", className = "", children, ...rest }: BtnProps) {
  return (
    <button type="button" {...rest} className={`${btnBase} ${sizes[size]} ${VARIANTS[variant].box} ${className}`}>
      <span className={`inline-flex items-center gap-2 ${VARIANTS[variant].text}`}>{children}</span>
    </button>
  );
}

export function LinkBtn({ href, variant = "secondary", size = "md", className = "", children, external }: { href: string; variant?: Variant; size?: "sm" | "md"; className?: string; children: ReactNode; external?: boolean }) {
  const cls = `${btnBase} ${sizes[size]} ${VARIANTS[variant].box} ${className}`;
  const inner = <span className={`inline-flex items-center gap-2 ${VARIANTS[variant].text}`}>{children}</span>;
  return external ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a> : <Link href={href} className={cls}>{inner}</Link>;
}

/* ---------- formatting ---------- */
export const money = (n: number) => `₵ ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
export const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const fmtLong = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const initials = (name: string) => name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- icons ---------- */
export function Icon({ d, size = 20, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={d} />
    </svg>
  );
}
export const ICON = {
  wallet: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12H5a2 2 0 0 1-2-2zM3 10h18M16 15h2",
  calendar: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14H3zM3 10h18M8 2v4M16 2v4",
  users: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  shield: "M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6zM9 12l2 2 4-4",
  star: "m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z",
  inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  check: "m5 12.5 4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6 6 18",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  refresh: "M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5",
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  chevL: "m15 6-6 6 6 6",
  chevR: "m9 6 6 6-6 6",
  plus: "M12 5v14M5 12h14",
  download: "M12 3v12m0 0 4-4m-4 4-4-4M4 19h16",
};

/* ---------- badges ---------- */
const TONES = {
  green: "bg-[#E3F4E8] text-[#0B3D22]",
  gray: "bg-neutral-100 text-neutral-700",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  blue: "bg-sky-50 text-sky-800",
  purple: "bg-violet-50 text-violet-800",
};
export const STATUS_TONE: Record<string, keyof typeof TONES> = {
  Pending: "amber", Confirmed: "blue", "In progress": "purple", Completed: "green", Incomplete: "purple", Declined: "red", Cancelled: "gray",
  Paid: "green", Unpaid: "amber", Refunded: "gray",
  Active: "green", "On leave": "amber", Suspended: "red", Inactive: "gray",
  New: "blue", Reviewing: "amber", Interview: "purple", Hired: "green", Rejected: "red",
  Published: "green", Hidden: "gray", Open: "green", Closed: "gray",
  Verified: "green", "Expiring soon": "amber", Missing: "red", Blocked: "red",
};
export function Badge({ children, tone }: { children: string; tone?: keyof typeof TONES }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${TONES[tone ?? STATUS_TONE[children] ?? "gray"]}`}>{children}</span>;
}

/* ---------- layout pieces ---------- */
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold text-neutral-900 sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-neutral-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "", pad = true }: { title?: string; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`rounded-2xl border border-neutral-200 bg-white shadow-sm shadow-black/5 ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
          {title && <h2 className="text-base font-bold text-neutral-900">{title}</h2>}
          {action}
        </header>
      )}
      <div className={pad ? (title || action ? "p-5 pt-4" : "p-5") : title || action ? "pt-4" : ""}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, note, noteTone = "up", icon }: { label: string; value: string; note?: string; noteTone?: "up" | "down" | "neutral"; icon: string }) {
  const noteCls = noteTone === "up" ? "text-[#0E7C3A]" : noteTone === "down" ? "text-red-600" : "text-neutral-500";
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm shadow-black/5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-neutral-600">{label}</p>
          <p className="mt-1 truncate text-2xl font-extrabold text-neutral-900 sm:text-3xl">{value}</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3F4E8] text-[#0E7C3A]"><Icon d={icon} size={22} /></span>
      </div>
      {note && <p className={`mt-3 text-xs font-semibold ${noteCls}`}>{note}</p>}
    </div>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.38 }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#0E7C3A] font-bold text-white">
      {initials(name)}
    </span>
  );
}

export function Rating({ value }: { value: number }) {
  if (!value) return <span className="text-neutral-400">-</span>;
  return (
    <span className="inline-flex items-center gap-1 font-semibold">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="#F5B800" aria-hidden="true"><path d={ICON.star} /></svg>
      {value.toFixed(1)}
    </span>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <p className="rounded-xl bg-[#F7FCF7] px-6 py-10 text-center text-sm font-semibold text-neutral-600">{text}</p>;
}

export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div>
        <p id={`${id}-l`} className="text-sm font-semibold text-neutral-900">{label}</p>
        {description && <p className="mt-0.5 text-sm text-neutral-600">{description}</p>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-l`} onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] focus-visible:ring-offset-2 ${checked ? "bg-[#0E7C3A]" : "bg-neutral-300"}`}>
        <span aria-hidden="true" className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${checked ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

/* ---------- filters ---------- */
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={`${inputCls} pl-9`} />
    </div>
  );
}

export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`${selectSm} py-2.5`}>
      <option value="All">{label}: All</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

/* ---------- pagination ---------- */
export function usePagination<T>(items: T[], pageSize: number) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const safe = Math.min(page, pageCount);
  return { page: safe, setPage, pageCount, total: items.length, pageSize, slice: items.slice((safe - 1) * pageSize, safe * pageSize) };
}

export function Pagination({ page, pageCount, total, pageSize, onPage }: { page: number; pageCount: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-4 py-3 text-sm text-neutral-600">
      <p>Showing {from} to {to} of {total}</p>
      <div className="flex items-center gap-2">
        <Btn variant="secondary" size="sm" onClick={() => onPage(page - 1)} disabled={page <= 1}>Previous</Btn>
        <span className="px-1 font-semibold">Page {page} of {pageCount}</span>
        <Btn variant="secondary" size="sm" onClick={() => onPage(page + 1)} disabled={page >= pageCount}>Next</Btn>
      </div>
    </div>
  );
}

/* ---------- modal (native <dialog>: focus trap and Esc are built in) ---------- */
export function Modal({ open, onClose, title, children, size = "md" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; size?: "md" | "lg" | "xl" }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const width = size === "xl" ? "max-w-4xl" : size === "lg" ? "max-w-2xl" : "max-w-lg";
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-labelledby={titleId}
      className={`m-auto max-h-[92vh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-2xl p-0 shadow-2xl backdrop:bg-black/50 ${width}`}>
      {open && (
        <div className="p-4 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl font-bold text-neutral-900">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]">
              <Icon d={ICON.x} />
            </button>
          </div>
          <div className="mt-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-neutral-800">{label}</label>
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-neutral-500">{hint}</p> : null}
    </div>
  );
}