import type { MouseEvent, ReactNode } from "react";

export const ic = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const money = (n: number) => `₵ ${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

export const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export function JumpLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={`#${to}`}
      onClick={(e: MouseEvent) => {
        e.preventDefault();
        jump(to);
      }}
      className={className}
    >
      {children}
    </a>
  );
}

const TONES = {
  green: "bg-[#E3F4E8] text-[#0B3D22]",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  blue: "bg-sky-50 text-sky-800",
  gray: "bg-neutral-100 text-neutral-700",
};
const STATUS_TONE: Record<string, keyof typeof TONES> = {
  Verified: "green", Approved: "green", Paid: "green", Completed: "green", Assigned: "blue", Requested: "amber",
  "Pending review": "amber", Pending: "amber", "Expiring soon": "amber", Expired: "red",
};

export function Badge({ children }: { children: string }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${TONES[STATUS_TONE[children] ?? "gray"]}`}>{children}</span>;
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={n <= Math.round(value) ? "#F5B800" : "none"} stroke={n <= Math.round(value) ? "#F5B800" : "#D1D5DB"} strokeWidth="1.5" strokeLinejoin="round">
          <path d="m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9L12 2.5Z" />
        </svg>
      ))}
    </span>
  );
}

export const splitDate = (d: string) => {
  const [weekday, day, month] = d.replace(",", "").split(" ");
  return { weekday, day, month };
};