"use client";

import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/toast/ToastProvider";
import { bookingStartsAt, canCancel, cancelMyBooking, isUpcoming, respondToBookingReschedule, type BookingRecord, type BookingStatus, type PaymentStatus } from "@/lib/firebase/bookings";
import { formatBookingDate, money } from "./format";
import { submitBookingReview } from "@/lib/firebase/jobWorkflow";
import { SectionCard, primaryBtn, secondaryBtn } from "./Ui";

const STATUS_BADGE: Record<BookingStatus, string> = {
  Pending: "bg-amber-50 text-amber-800",
  Confirmed: "bg-sky-50 text-sky-800",
  "In progress": "bg-violet-50 text-violet-800",
  Completed: "bg-[#E3F4E8] text-[#0B3D22]",
  Incomplete: "bg-violet-50 text-violet-800",
  Declined: "bg-red-50 text-red-700",
  Cancelled: "bg-neutral-100 text-neutral-700",
};
const PAYMENT_BADGE: Record<PaymentStatus, string> = {
  Unpaid: "bg-amber-50 text-amber-800",
  Paid: "bg-[#E3F4E8] text-[#0B3D22]",
  Refunded: "bg-neutral-100 text-neutral-700",
};

type Props = { bookings: BookingRecord[]; loading: boolean; error: string };

function StarPicker({ rating, onChange, label }: { rating: number; onChange: (rating: number) => void; label: string }) {
  return <div role="group" aria-label={`Rate ${label}`} className="mt-2 flex items-center gap-1">
    {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" onClick={() => onChange(value)} aria-label={`${value} star${value === 1 ? "" : "s"}`} aria-pressed={rating === value} className={`rounded-md p-1 text-2xl leading-none transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] ${value <= rating ? "text-amber-400" : "text-neutral-300"}`}>★</button>)}
    <span className="ml-2 text-xs font-semibold text-neutral-500">{rating ? `${rating}/5` : "Select"}</span>
  </div>;
}

export default function Bookings({ bookings, loading, error }: Props) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<"upcoming" | "past">("upcoming");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rescheduleBusyId, setRescheduleBusyId] = useState<string | null>(null);
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);
  const [reviewForms, setReviewForms] = useState<Record<string, { overall: number; same: boolean; ratings: Record<string, number>; comment: string }>>({});
  const [cleanerNames, setCleanerNames] = useState<Record<string, string>>({});
  const cleanerIdsKey = Array.from(new Set(bookings.flatMap((booking) => booking.cleaners))).sort().join("|");

  useEffect(() => {
    const ids = cleanerIdsKey ? cleanerIdsKey.split("|") : [];
    if (!ids.length) { setCleanerNames({}); return; }
    let cancelled = false;
    Promise.all(ids.map(async (id) => {
      try {
        const snap = await getDoc(doc(db, "users", id));
        const data = snap.data() ?? {};
        const name = String(data.name ?? data.displayName ?? [data.firstName, data.lastName].filter(Boolean).join(" ") ?? "").trim();
        return [id, name] as const;
      } catch {
        return [id, ""] as const;
      }
    })).then((entries) => {
      if (!cancelled) setCleanerNames(Object.fromEntries(entries.filter(([, name]) => name)));
    });
    return () => { cancelled = true; };
  }, [cleanerIdsKey]);

  const start = (b: BookingRecord) => bookingStartsAt(b).getTime();
  const upcoming = bookings.filter(isUpcoming).sort((a, b) => start(a) - start(b)); // soonest first
  const past = bookings.filter((b) => !isUpcoming(b)).sort((a, b) => start(b) - start(a)); // most recent first
  const visible = filter === "upcoming" ? upcoming : past;
  const rescheduleRequests = bookings.filter((b) => Boolean(b.rescheduleProposal));
  const reviewRequests = bookings.filter((b) => b.status === "Completed" && b.reviewStatus === "pending" && !b.customerReview);

  // if nothing is coming up but there is history, open on the Past tab the first time bookings arrive
  const picked = useRef(false);
  useEffect(() => {
    if (picked.current || loading || bookings.length === 0) return;
    picked.current = true;
    if (reviewRequests.length > 0 || (upcoming.length === 0 && past.length > 0)) setFilter("past");
  }, [loading, bookings.length, upcoming.length, past.length, reviewRequests.length]);

  async function cancel(b: BookingRecord) {
    setBusyId(b.id);
    try {
      await cancelMyBooking(b.id);
      showToast(`Booking ${b.reference} has been cancelled.`, { type: "success" });
      setConfirmId(null);
    } catch {
      showToast("We could not cancel this booking. Please try again.", { type: "error" });
    } finally {
      setBusyId(null);
    }
  }


  async function respondReschedule(b: BookingRecord, response: "accept" | "decline") {
    setRescheduleBusyId(b.id);
    try {
      await respondToBookingReschedule(b.id, response);
      showToast(response === "accept" ? `Your booking has been moved to the proposed date and time.` : `You declined the reschedule. The booking is now incomplete and its original date and time remain.`, { type: "success" });
    } catch (e) {
      showToast(e instanceof Error ? e.message : "We could not submit your reschedule response. Please try again.", { type: "error" });
    } finally {
      setRescheduleBusyId(null);
    }
  }

  function reviewForm(b: BookingRecord) {
    return reviewForms[b.id] ?? {
      overall: 5,
      same: true,
      ratings: Object.fromEntries(b.cleaners.map((id) => [id, 0])),
      comment: "",
    };
  }

  async function sendReview(b: BookingRecord) {
    const form = reviewForm(b);
    setReviewBusyId(b.id);
    try {
      await submitBookingReview({
        bookingId: b.id,
        overallRating: form.overall,
        cleanerRatings: form.same ? Object.fromEntries(b.cleaners.map((id) => [id, form.overall])) : form.ratings,
        sameRating: form.same,
        comment: form.comment,
      });
      showToast("Thank you. Your review has been submitted.", { type: "success" });
    } catch (e) {
      showToast(e instanceof Error ? e.message : "We could not submit your review. Please try again.", { type: "error" });
    } finally {
      setReviewBusyId(null);
    }
  }

  const bookAgainHref = (b: BookingRecord) =>
    `/book?service=${encodeURIComponent(b.serviceName)}&property=${b.propertyType}${b.zone ? `&zone=${encodeURIComponent(b.zone)}` : ""}`;

  return (
    <SectionCard title="My bookings" description="Your upcoming cleans and your booking history.">
      {loading ? (
        <p role="status" className="py-8 text-center text-sm text-neutral-500">Loading your bookings...</p>
      ) : error ? (
        <p role="alert" className="py-8 text-center text-sm font-semibold text-red-600">{error}</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl bg-[#F7FCF7] px-6 py-10 text-center">
          <p className="text-lg font-extrabold text-neutral-900">You have not made any bookings yet.</p>
          <p className="mt-1 text-sm text-neutral-600">When you book a clean, it will show up here.</p>
          <Link href="/book" className={`${primaryBtn} mt-5`}><span className="text-white">Book a Clean</span></Link>
        </div>
      ) : (
        <>
          {rescheduleRequests.length > 0 && (
            <div className="mb-6 space-y-3">
              {rescheduleRequests.map((b) => (
                <div key={`reschedule-${b.id}`} className="rounded-xl border border-sky-200 bg-sky-50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold text-sky-950">Reschedule request · {b.serviceName}</p>
                      <p className="mt-1 text-sm text-sky-900">Current booking: {formatBookingDate(b.date).long} at {b.time}.</p>
                      <p className="mt-1 text-sm text-sky-900">Proposed new slot: {formatBookingDate(b.rescheduleProposal!.date).long} at {b.rescheduleProposal!.time}.</p>
                      {b.rescheduleProposal!.reason && <p className="mt-2 text-sm text-sky-800">{b.rescheduleProposal!.reason}</p>}
                      <p className="mt-2 text-xs text-sky-800">Your original booking date and time will remain until you accept.</p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-sky-800">Needs your response</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={rescheduleBusyId === b.id} onClick={() => respondReschedule(b, "accept")} className="rounded-lg bg-[#0E7C3A] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{rescheduleBusyId === b.id ? "Submitting…" : "Accept new time"}</button>
                    <button type="button" disabled={rescheduleBusyId === b.id} onClick={() => respondReschedule(b, "decline")} className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700 disabled:opacity-50">Decline</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {reviewRequests.length > 0 && (
            <div className="mb-5 rounded-2xl border border-[#0E7C3A]/20 bg-gradient-to-r from-[#F0F9F0] to-white p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0E7C3A] shadow-sm">★</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-extrabold text-neutral-900">Your clean is ready to review</h3>
                  <p className="mt-1 text-sm text-neutral-600">{reviewRequests.length === 1 ? "Your cleaning team has finished a job. Share your rating for the service and the cleaners." : `${reviewRequests.length} completed cleans are waiting for your rating.`}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {reviewRequests.map((booking) => <button key={booking.id} type="button" onClick={() => setFilter("past")} className="rounded-lg bg-[#0E7C3A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B6430]">Rate {booking.serviceName} · {booking.reference}</button>)}
                  </div>
                </div>
              </div>
            </div>
          )}
          <div role="group" aria-label="Filter bookings" className="inline-flex rounded-full bg-[#F1F8F0] p-1">
            {(["upcoming", "past"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`group rounded-full px-5 py-2 text-sm font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] ${filter === f ? "bg-[#0E7C3A]" : ""}`}
              >
                <span className={filter === f ? "text-white" : "text-neutral-700 group-hover:text-[#0E7C3A]"}>
                  {f} ({f === "upcoming" ? upcoming.length : past.length})
                </span>
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="mt-6 rounded-xl bg-[#F7FCF7] px-6 py-10 text-center text-lg font-extrabold text-neutral-900">
              {filter === "upcoming" ? "No upcoming bookings." : "No past bookings yet."}
            </p>
          ) : (
            <ul className="mt-6 space-y-4">
              {visible.map((b) => {
                const date = formatBookingDate(b.date);
                return (
                  <li key={b.id} className="rounded-xl border border-neutral-200 p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-neutral-900">{b.serviceName}</h3>
                        <p className="text-xs text-neutral-500">Ref {b.reference} • {b.propertyName}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_BADGE[b.status]}`}>{b.status}</span>
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${PAYMENT_BADGE[b.paymentStatus]}`}>{b.paymentStatus}</span>
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
                      <div><dt className="text-xs text-neutral-500">Date</dt><dd className="font-semibold text-neutral-800">{date.long}</dd></div>
                      <div><dt className="text-xs text-neutral-500">Time</dt><dd className="font-semibold text-neutral-800">{b.time}</dd></div>
                      <div><dt className="text-xs text-neutral-500">Area</dt><dd className="font-semibold text-neutral-800">{b.zone}</dd></div>
                      <div><dt className="text-xs text-neutral-500">Total</dt><dd className="font-semibold text-neutral-800">{money(b.total)}</dd></div>
                    </dl>

                    {b.status === "Completed" && b.reviewStatus === "pending" && !b.customerReview && (
                      <div className="mt-4 rounded-2xl border border-[#0E7C3A]/25 bg-gradient-to-br from-[#F7FCF7] to-white p-4 sm:p-5">
                        <div className="flex items-start gap-3">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3F4E8] text-[#0E7C3A]">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/></svg>
                          </span>
                          <div><h3 className="font-extrabold text-neutral-900">How was your clean?</h3><p className="mt-1 text-sm text-neutral-600">Your cleaning team has submitted the completed work. Share a quick rating to help us improve.</p></div>
                        </div>
                        {(() => {
                          const form = reviewForm(b);
                          const update = (patch: Partial<typeof form>) => setReviewForms((current) => ({ ...current, [b.id]: { ...form, ...patch } }));
                          return (
                            <div className="mt-4 space-y-4">
                              <div className="rounded-xl bg-white p-3">
                                <p className="text-sm font-bold text-neutral-800">Overall service rating</p>
                                <StarPicker rating={form.overall} onChange={(rating) => update({ overall: rating, ratings: form.same ? Object.fromEntries(b.cleaners.map((id) => [id, rating])) : form.ratings })} label="overall service" />
                              </div>
                              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-neutral-200 bg-white p-3">
                                <input type="checkbox" checked={form.same} onChange={(event) => update({ same: event.target.checked, ratings: event.target.checked ? Object.fromEntries(b.cleaners.map((id) => [id, form.overall])) : form.ratings })} className="mt-1 h-4 w-4 accent-[#0E7C3A]" />
                                <span><span className="block text-sm font-bold text-neutral-900">Give everyone the same rating</span><span className="block text-xs text-neutral-500">Use your overall service rating for every cleaner on this booking.</span></span>
                              </label>
                              {!form.same && <div className="space-y-3">{b.cleaners.map((cleanerId, index) => <div key={cleanerId} className="rounded-xl bg-white p-3"><p className="text-sm font-bold text-neutral-800">{cleanerNames[cleanerId] || `Cleaner ${index + 1}`}</p><StarPicker rating={form.ratings[cleanerId] ?? 0} onChange={(rating) => update({ ratings: { ...form.ratings, [cleanerId]: rating } })} label={cleanerNames[cleanerId] || `cleaner ${index + 1}`} /></div>)}</div>}
                              <label className="block text-sm font-bold text-neutral-800">Additional feedback <span className="font-normal text-neutral-500">(optional)</span><textarea value={form.comment} onChange={(event) => update({ comment: event.target.value })} rows={3} maxLength={1200} placeholder="Tell us what went well or what we could improve…" className="mt-2 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#0E7C3A] focus:ring-2 focus:ring-[#0E7C3A]/20" /></label>
                              <button type="button" disabled={reviewBusyId === b.id} onClick={() => sendReview(b)} className="inline-flex w-full items-center justify-center rounded-xl bg-[#0E7C3A] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#0B6430] disabled:opacity-50">{reviewBusyId === b.id ? "Submitting review…" : "Submit rating"}</button>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                    {b.status === "Completed" && b.reviewStatus === "submitted" && <p className="mt-4 rounded-xl bg-[#E3F4E8] px-4 py-3 text-sm font-semibold text-[#0B3D22]">Thank you for rating your clean and cleaning team.</p>}

                    {b.status === "Pending" && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Waiting for us to confirm your booking.</p>}
                    {(b.status === "Declined" || b.status === "Cancelled" || b.status === "Incomplete") && b.statusReason && (
                      <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-700"><span className="font-semibold">Reason:</span> {b.statusReason}</p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {canCancel(b) &&
                        (confirmId === b.id ? (
                          <div role="alertdialog" aria-label="Confirm cancellation" className="flex flex-wrap items-center gap-3">
                            <p className="text-sm font-medium text-neutral-800">Cancel this booking?</p>
                            <button type="button" onClick={() => cancel(b)} disabled={busyId === b.id} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:opacity-60">
                              <span className="text-white">{busyId === b.id ? "Cancelling..." : "Yes, cancel"}</span>
                            </button>
                            <button type="button" onClick={() => setConfirmId(null)} className={secondaryBtn}><span className="text-neutral-800 group-hover:text-[#0E7C3A]">Keep it</span></button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setConfirmId(b.id)} className="rounded text-sm font-semibold text-red-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600">
                            Cancel booking
                          </button>
                        ))}
                      {!isUpcoming(b) && <Link href={bookAgainHref(b)} className={secondaryBtn}><span className="text-neutral-800 group-hover:text-[#0E7C3A]">Book again</span></Link>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </SectionCard>
  );
}