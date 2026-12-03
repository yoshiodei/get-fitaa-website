"use client";

import type { BookingRecord } from "@/lib/firebase/bookings";

type Props = {
  bookings: BookingRecord[];
  cleanerId: string;
};

function formatDate(value: Date | null, fallback: string) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" });
  }
  if (!fallback) return "Date not available";
  const parsed = new Date(`${fallback}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" });
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold text-neutral-800" aria-label={`${value} out of 5 stars`}>
      <span className="tracking-wide text-amber-400">{"★".repeat(Math.max(0, Math.min(5, value)))}</span>
      <span>{value.toFixed(1)}/5</span>
    </span>
  );
}

export default function CleanerReviews({ bookings, cleanerId }: Props) {
  const reviews = bookings
    .filter((booking) => booking.customerReview && Number(booking.customerReview.cleanerRatings?.[cleanerId]) >= 1)
    .sort((a, b) => (b.customerReview?.submittedAt?.getTime() ?? 0) - (a.customerReview?.submittedAt?.getTime() ?? 0));

  const values = reviews.map((booking) => Number(booking.customerReview?.cleanerRatings?.[cleanerId]) || 0);
  const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

  return (
    <section id="cleaner-reviews" className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm shadow-black/5 sm:p-6" aria-labelledby="cleaner-reviews-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="cleaner-reviews-heading" className="text-lg font-extrabold text-neutral-900">Customer reviews</h2>
          <p className="mt-1 text-sm text-neutral-500">Ratings and feedback customers have shared about your cleaning work.</p>
        </div>
        <div className="rounded-xl bg-[#F1F8F0] px-4 py-3 text-right">
          <p className="text-2xl font-extrabold text-neutral-900">{average ? average.toFixed(1) : "—"} <span className="text-amber-400">★</span></p>
          <p className="text-xs text-neutral-600">{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</p>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-5 py-8 text-center">
          <p className="font-bold text-neutral-800">No customer reviews yet</p>
          <p className="mt-1 text-sm text-neutral-500">When a customer rates a completed job, their feedback will appear here.</p>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {reviews.map((booking) => {
            const review = booking.customerReview!;
            const rating = Number(review.cleanerRatings[cleanerId]) || 0;
            return (
              <li key={booking.id} className="rounded-xl border border-neutral-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-neutral-900">Reviewed by {review.reviewerName || booking.customerName || "getFitaa customer"}</p>
                    <p className="mt-1 text-xs text-neutral-500">{booking.serviceName} · Ref {booking.reference} · {formatDate(review.submittedAt, booking.date)}</p>
                  </div>
                  <Stars value={rating} />
                </div>
                {review.comment ? <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-neutral-700">“{review.comment}”</p> : <p className="mt-3 text-xs italic text-neutral-400">No written comment was left.</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
