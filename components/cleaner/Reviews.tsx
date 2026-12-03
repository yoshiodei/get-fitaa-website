import { SectionCard } from "@/components/profile/Ui";
import { CLEANER, RATING_COUNTS, REVIEWS } from "./data";
import { Stars } from "./Shared";

export default function Reviews() {
  const total = Object.values(RATING_COUNTS).reduce((a, b) => a + b, 0);

  return (
    <SectionCard title="Ratings & reviews" description="What customers say about your work.">
      <div className="grid gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        <div className="text-center sm:px-6">
          <p className="text-5xl font-extrabold text-neutral-900">{CLEANER.rating.toFixed(1)}</p>
          <div className="mt-1 flex justify-center"><Stars value={CLEANER.rating} size={20} /></div>
          <p className="mt-1 text-sm text-neutral-600">{CLEANER.reviews} reviews</p>
        </div>

        <ul className="space-y-2" aria-label="Rating breakdown">
          {[5, 4, 3, 2, 1].map((n) => (
            <li key={n} className="flex items-center gap-3 text-sm">
              <span className="w-10 shrink-0 text-neutral-600">{n} star</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
                <span className="block h-full rounded-full bg-[#F5B800]" style={{ width: `${(RATING_COUNTS[n] / total) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right text-neutral-500">{RATING_COUNTS[n]}</span>
            </li>
          ))}
        </ul>
      </div>

      <ul className="mt-7 space-y-4">
        {REVIEWS.map((r) => (
          <li key={r.id} className="rounded-xl border border-neutral-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-neutral-900">{r.customer}</p>
              <p className="text-xs text-neutral-500">{r.date} • {r.service}</p>
            </div>
            <div className="mt-1"><Stars value={r.rating} size={14} /></div>
            <p className="mt-2 text-sm leading-relaxed text-neutral-700">{r.text}</p>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}