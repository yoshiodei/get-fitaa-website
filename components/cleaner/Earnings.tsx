import { SectionCard } from "@/components/profile/Ui";
import { MONTHLY_EARNINGS, PAYOUTS } from "./data";
import { Badge, ic, money } from "./Shared";

export default function Earnings() {
  const last = MONTHLY_EARNINGS[MONTHLY_EARNINGS.length - 1];
  const prev = MONTHLY_EARNINGS[MONTHLY_EARNINGS.length - 2];
  const change = Math.round(((last.amount - prev.amount) / prev.amount) * 100);
  const max = Math.max(...MONTHLY_EARNINGS.map((m) => m.amount));
  const pending = PAYOUTS.filter((p) => p.status === "Pending").reduce((s, p) => s + p.amount, 0);
  const lastPaid = PAYOUTS.find((p) => p.status === "Paid");

  const CARDS = [
    { label: "Earned this month", value: money(last.amount), note: `${change >= 0 ? "+" : ""}${change}% vs last month`, up: change >= 0 },
    { label: "Pending payout", value: money(pending), note: "Paid out every other Saturday" },
    { label: "Last payout", value: lastPaid ? money(lastPaid.amount) : "-", note: lastPaid?.date ?? "" },
  ];

  return (
    <SectionCard title="Earnings & payouts" description="What you have earned and when it is paid.">
      <ul className="grid gap-3 sm:grid-cols-3">
        {CARDS.map((c) => (
          <li key={c.label} className="rounded-xl bg-[#F1F8F0] p-4">
            <p className="text-xs text-neutral-600">{c.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-neutral-900">{c.value}</p>
            <p className={`mt-1 text-xs font-semibold ${c.up ? "text-[#0E7C3A]" : "text-neutral-500"}`}>{c.note}</p>
          </li>
        ))}
      </ul>

      {/* Monthly earnings chart */}
      <div className="mt-7">
        <h3 className="text-sm font-bold text-neutral-900">Last 6 months</h3>
        <div role="img" aria-label={`Monthly earnings: ${MONTHLY_EARNINGS.map((m) => `${m.label} ${money(m.amount)}`).join(", ")}`} className="mt-4 flex h-44 items-end gap-2 sm:gap-4">
          {MONTHLY_EARNINGS.map((m, i) => (
            <div key={m.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <span className="text-[11px] font-semibold text-neutral-600 sm:text-xs">{money(m.amount)}</span>
              <div className={`w-full max-w-[3.5rem] rounded-t-lg ${i === MONTHLY_EARNINGS.length - 1 ? "bg-[#0E7C3A]" : "bg-[#9ED9AC]"}`} style={{ height: `${(m.amount / max) * 100 * 0.72}%` }} />
              <span className="text-xs text-neutral-500">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Payout history */}
      <div className="mt-7">
        <h3 className="text-sm font-bold text-neutral-900">Payout history</h3>
        <ul className="mt-3 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          {PAYOUTS.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E3F4E8] text-[#0E7C3A]">
                <svg {...ic}><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M3 10h18M16 15h2" /></svg>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-neutral-900">{p.date}</p>
                <p className="text-xs text-neutral-500">{p.method} • {p.id}</p>
              </div>
              <Badge>{p.status}</Badge>
              <p className="w-24 text-right text-sm font-extrabold text-neutral-900">{money(p.amount)}</p>
            </li>
          ))}
        </ul>
      </div>
    </SectionCard>
  );
}