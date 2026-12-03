"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import BookingDialog, { type Mode } from "@/components/admin/BookingDialog";
import { EmptyState, PageHeader } from "@/components/admin/Ui";
import { db } from "@/lib/firebase/client";
import { confirmBookingAfterInvitations, markBookingIncomplete, toBooking, updateBookingRecord, type BookingRecord } from "@/lib/firebase/bookings";
import { useAdmin } from "@/components/admin/Store";

 type Filter = "all" | "upcoming" | "past" | "completed";
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const active = (booking: BookingRecord) => ["Pending", "Confirmed", "In progress"].includes(booking.status);
const pastUnfinished = (booking: BookingRecord, currentDate: string) => booking.date < currentDate && active(booking) && !booking.rescheduleProposal;

export default function AdminBookingsPage() {
  const { employees } = useAdmin();
  const [records, setRecords] = useState<BookingRecord[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [reason, setReason] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<{ id: string; mode: Mode } | null>(null);
  const [completedDetails, setCompletedDetails] = useState<BookingRecord | null>(null);
  const [mediaViewer, setMediaViewer] = useState<{ booking: BookingRecord; index: number } | null>(null);
  const [supervisorChoices, setSupervisorChoices] = useState<Record<string, string>>({});
  const currentDate = today();

  useEffect(() => onSnapshot(collection(db, "bookings"), (snapshot) => {
    setRecords(snapshot.docs.map((document) => toBooking(document.id, document.data({ serverTimestamps: "estimate" })))
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)));
  }, (snapshotError) => {
    console.error(snapshotError);
    setError("Could not load booking requests.");
  }), []);

  const tabCounts = useMemo(() => ({
    all: records.filter((booking) => booking.status !== "Completed").length,
    upcoming: records.filter((booking) => booking.date >= currentDate && booking.status !== "Completed").length,
    past: records.filter((booking) => booking.date < currentDate && booking.status !== "Completed").length,
    completed: records.filter((booking) => booking.status === "Completed").length,
  }), [records, currentDate]);

  const visible = useMemo(
    () => records.filter((booking) =>
      filter === "completed"
        ? booking.status === "Completed"
        : filter === "all"
          ? booking.status !== "Completed"
          : filter === "upcoming"
            ? booking.date >= currentDate && booking.status !== "Completed"
            : booking.date < currentDate && booking.status !== "Completed"),
    [records, filter, currentDate],
  );

  function cleanerName(cleanerId: string) {
    return employees.find((employee) => employee.id === cleanerId)?.name ?? cleanerId;
  }

  async function confirmTeam(booking: BookingRecord) {
    const acceptedIds = booking.cleaners ?? [];
    const selectedSupervisor = supervisorChoices[booking.id] ??
      (acceptedIds.includes(booking.supervisorId ?? "") ? booking.supervisorId ?? "" : "");
    if (!acceptedIds.length) {
      setError("At least one cleaner must accept the invitation before this booking can be confirmed.");
      return;
    }
    if (!selectedSupervisor || !acceptedIds.includes(selectedSupervisor)) {
      setError("Choose a supervisor from the cleaners who accepted.");
      return;
    }
    setBusy(booking.id);
    setError("");
    try {
      await confirmBookingAfterInvitations(booking.id, selectedSupervisor);
      setMessage(`Booking ${booking.reference} confirmed and ${cleanerName(selectedSupervisor)} assigned as supervisor.`);
      setSupervisorChoices((current) => {
        const next = { ...current };
        delete next[booking.id];
        return next;
      });
    } catch (saveError) {
      console.error(saveError);
      setError(saveError instanceof Error ? saveError.message : "Could not confirm this booking.");
    } finally {
      setBusy("");
    }
  }

  async function respond(booking: BookingRecord, action: "Confirmed" | "Declined" | "Cancelled") {
    if (booking.date < currentDate) return;
    if (action !== "Confirmed" && (reason[booking.id] ?? "").trim().length < 3) {
      setError("Add a short reason before declining a booking.");
      return;
    }
    setBusy(booking.id);
    setError("");
    try {
      const why = (reason[booking.id] ?? "").trim();
      await updateBookingRecord(booking.id, {
        status: action,
        statusReason: action === "Confirmed" ? "" : why,
        ...(booking.rescheduleAccepted ? { rescheduleAccepted: false } : {}),
      }, action === "Confirmed"
        ? "Booking confirmed by admin after reschedule acceptance"
        : action === "Cancelled"
          ? `Booking cancelled by admin after reschedule acceptance: ${why}`
          : `Booking declined by admin: ${why}`);
      setMessage(`Booking ${booking.reference} ${action === "Confirmed" ? "confirmed" : action === "Cancelled" ? "cancelled" : "declined"}.`);
    } catch (saveError) {
      console.error(saveError);
      setError(saveError instanceof Error ? saveError.message : "Could not respond to this booking. Check admin access and try again.");
    } finally {
      setBusy("");
    }
  }

  async function markIncomplete(booking: BookingRecord) {
    if (!pastUnfinished(booking, currentDate)) return;
    if (!window.confirm(`Mark booking ${booking.reference} as Incomplete?`)) return;
    setBusy(booking.id);
    setError("");
    try {
      await markBookingIncomplete(booking.id);
      setMessage(`Booking ${booking.reference} marked incomplete.`);
    } catch (saveError) {
      console.error(saveError);
      setError(saveError instanceof Error ? saveError.message : "Could not mark this booking incomplete.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <PageHeader title="Bookings" description="Manage requests, propose new time slots, and review unfinished past bookings." />
      {message && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-800">{message}</p>}
      <div className="mb-5 flex flex-wrap gap-2 rounded-xl bg-white p-2" role="group" aria-label="Booking date filter">
        {(["all", "upcoming", "past", "completed"] as const).map((option) => (
          <button key={option} type="button" onClick={() => setFilter(option)} aria-pressed={filter === option}
            className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${filter === option ? "bg-[#0E7C3A] text-white" : "text-neutral-600 hover:bg-neutral-100"}`}>
            {option === "all" ? "Active bookings" : option === "completed" ? "Completed bookings" : `${option} bookings`} ({tabCounts[option]})
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!visible.length ? <EmptyState text={`No ${filter} bookings found.`} /> : (
        <div className="space-y-4">
          {visible.map((booking) => {
            const isPast = booking.date < currentDate;
            const needsIncompleteOrReschedule = pastUnfinished(booking, currentDate);
            const pendingProposal = Boolean(booking.rescheduleProposal);
            const invitedIds = booking.invitedCleanerIds ?? [];
            const acceptedIds = booking.cleaners ?? [];
            const declinedIds = booking.declinedCleanerIds ?? [];
            const pendingInviteIds = invitedIds.filter((id) => !acceptedIds.includes(id) && !declinedIds.includes(id));
            const hasInvitations = booking.status === "Pending" && invitedIds.length > 0;
            const selectedSupervisor = supervisorChoices[booking.id] ??
              (acceptedIds.includes(booking.supervisorId ?? "") ? booking.supervisorId ?? "" : "");
            return (
              <article key={booking.id} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-[#0E7C3A]">{booking.reference}</p>
                    <h2 className="mt-1 text-lg font-bold">{booking.serviceName} · {booking.propertyName}</h2>
                    <p className="mt-1 text-sm text-neutral-600">{booking.date} at {booking.time} · {booking.zone}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${booking.status === "Pending" ? "bg-amber-100 text-amber-800" : booking.status === "Confirmed" ? "bg-green-100 text-green-800" : booking.status === "Incomplete" ? "bg-violet-100 text-violet-800" : "bg-neutral-100 text-neutral-700"}`}>
                    {booking.status}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div className="rounded-xl bg-neutral-50 p-3">
                    <p className="font-semibold">Customer</p>
                    <p className="mt-1 text-neutral-600">{booking.customerName} · {booking.customerPhone}</p>
                    <p className="text-neutral-600">{booking.customerEmail}</p>
                  </div>
                  <div className="rounded-xl bg-neutral-50 p-3">
                    <p className="font-semibold">Service location</p>
                    <p className="mt-1 text-neutral-600">{booking.address}</p>
                    <p className="text-neutral-600">{booking.zone}</p>
                  </div>
                </div>

                {booking.notes && <p className="mt-3 rounded-lg bg-[#F7FCF7] p-3 text-sm text-neutral-700"><b>Customer note:</b> {booking.notes}</p>}
                {pendingProposal && <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900"><b>Reschedule awaiting response:</b> Proposed {booking.rescheduleProposal!.date} at {booking.rescheduleProposal!.time}. Original slot remains until customer accepts.</div>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-lg font-extrabold text-[#0E7C3A]">₵ {booking.total.toLocaleString("en-GH")}</p>
                  <span className="text-xs text-neutral-500">Payment: {booking.paymentStatus}</span>
                </div>

                {hasInvitations && (
                  <section className="mt-4 rounded-xl border border-[#B9DCC2] bg-[#F7FCF7] p-4" aria-label="Cleaner invitation tracking">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-extrabold text-neutral-900">Cleaner invitation progress</h3>
                        <p className="mt-1 text-sm text-neutral-600">This booking remains Pending until you select a supervisor from the cleaners who accept and confirm the clean.</p>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0E7C3A]">
                        {acceptedIds.length} accepted · {pendingInviteIds.length} awaiting · {declinedIds.filter((id) => invitedIds.includes(id)).length} declined
                      </span>
                    </div>

                    <ul className="mt-4 space-y-2">
                      {invitedIds.map((cleanerId) => {
                        const accepted = acceptedIds.includes(cleanerId);
                        const declined = declinedIds.includes(cleanerId);
                        const statusLabel = accepted ? "Accepted" : declined ? "Declined" : "Awaiting response";
                        const statusClass = accepted
                          ? "bg-green-100 text-green-800"
                          : declined
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800";
                        return (
                          <li key={cleanerId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2.5">
                            <span className="min-w-0 text-sm font-semibold text-neutral-800">{cleanerName(cleanerId)}</span>
                            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusClass}`}>{statusLabel}</span>
                          </li>
                        );
                      })}
                    </ul>

                    {acceptedIds.length > 0 ? (
                      <div className="mt-4 flex flex-col gap-3 border-t border-[#D8EBDD] pt-4 sm:flex-row sm:items-end">
                        <label className="block min-w-0 flex-1 text-sm font-semibold text-neutral-800">
                          Select supervisor from accepted cleaners
                          <select
                            value={selectedSupervisor}
                            onChange={(event) => setSupervisorChoices((current) => ({ ...current, [booking.id]: event.target.value }))}
                            className="mt-1.5 block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0E7C3A] focus:ring-2 focus:ring-[#0E7C3A]/20"
                            disabled={busy === booking.id}
                          >
                            <option value="">Choose an accepted cleaner</option>
                            {acceptedIds.map((id) => <option key={id} value={id}>{cleanerName(id)}</option>)}
                          </select>
                        </label>
                        <button
                          type="button"
                          disabled={busy === booking.id || !selectedSupervisor || isPast || pendingProposal}
                          onClick={() => confirmTeam(booking)}
                          className="rounded-lg bg-[#0E7C3A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0B6430] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busy === booking.id ? "Confirming…" : "Assign & Confirm Booking"}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                        You can assign a supervisor and confirm the booking once at least one invited cleaner accepts.
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-neutral-500">You can invite additional cleaners while the booking is still pending.</p>
                      <button type="button" disabled={busy === booking.id || isPast || invitedIds.length >= 5}
                        onClick={() => setDialog({ id: booking.id, mode: "accept" })}
                        className="rounded-lg border border-[#0E7C3A] px-3 py-2 text-xs font-bold text-[#0E7C3A] hover:bg-[#EAF6ED] disabled:opacity-50">
                        {invitedIds.length >= 5 ? "Invitation limit reached" : "Manage invitations"}
                      </button>
                    </div>
                  </section>
                )}

                {booking.status === "Completed" && (
                  <div className="mt-4 border-t border-neutral-100 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-neutral-900">Cleaning evidence</p>
                        <p className="mt-1 text-xs text-neutral-500">
                          {booking.workMedia.filter((item) => item.type === "image").length} photos · {booking.workMedia.filter((item) => item.type === "video").length} videos submitted
                        </p>
                      </div>
                      <button type="button" onClick={() => setCompletedDetails(booking)}
                        className="rounded-lg bg-[#0E7C3A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0B6430]">
                        View details
                      </button>
                    </div>
                    {booking.workMedia.length > 0 ? (
                      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {booking.workMedia.slice(0, 4).map((media, index) => (
                          <button key={`${media.storagePath}-${index}`} type="button"
                            onClick={() => media.url && setMediaViewer({ booking, index })}
                            disabled={!media.url}
                            aria-label={media.url ? `View ${media.type} ${index + 1}` : `${media.name} preview unavailable in mock evidence mode`}
                            className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100 text-left disabled:cursor-default">
                            {media.type === "image" && media.url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={media.url} alt={media.name || "Cleaning evidence"} className="h-full w-full object-cover" />
                            ) : (
                              <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-neutral-500">
                                <span className="text-2xl">{media.type === "video" ? "▶" : "▧"}</span>
                                <span className="max-w-full truncate px-1 text-[10px]">{media.type === "video" ? "Video" : "Photo"}</span>
                              </span>
                            )}
                            {index === 3 && booking.workMedia.length > 4 && (
                              <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-lg font-extrabold text-white">+{booking.workMedia.length - 4}</span>
                            )}
                            {media.type === "video" && media.url && <span className="absolute inset-0 flex items-center justify-center bg-black/20 text-3xl text-white">▶</span>}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-neutral-500">No cleaning photos or videos were attached to this booking.</p>
                    )}
                  </div>
                )}

                {needsIncompleteOrReschedule && (
                  <div className="mt-4 border-t border-neutral-100 pt-4">
                    <p className="mb-2 text-sm text-amber-800">This booking date has passed and the booking is unfinished.</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busy === booking.id} onClick={() => setDialog({ id: booking.id, mode: "reschedule" })} className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-bold text-neutral-800 hover:border-[#0E7C3A] disabled:opacity-50">Reschedule</button>
                      <button type="button" disabled={busy === booking.id} onClick={() => markIncomplete(booking)} className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-bold text-violet-800 hover:bg-violet-100 disabled:opacity-50">{busy === booking.id ? "Saving…" : "Mark as incomplete"}</button>
                    </div>
                  </div>
                )}

                {!isPast && !pendingProposal && booking.status === "Pending" && !hasInvitations && (
                  <div className="mt-4 border-t border-neutral-100 pt-4">
                    <label htmlFor={`reason-${booking.id}`} className="block text-sm font-semibold">
                      {booking.rescheduleAccepted ? "Cancellation reason (required to cancel)" : "Decline reason (required to decline)"}
                    </label>
                    <textarea id={`reason-${booking.id}`} rows={2} value={reason[booking.id] ?? ""} onChange={(event) => setReason((current) => ({ ...current, [booking.id]: event.target.value }))}
                      className="mt-2 w-full rounded-xl border border-neutral-300 p-3 text-sm" placeholder={booking.rescheduleAccepted ? "Explain why this accepted booking must be cancelled…" : "Explain why the booking cannot be accepted…"} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={busy === booking.id} onClick={() => setDialog({ id: booking.id, mode: "accept" })} className="rounded-lg bg-[#0E7C3A] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Invite cleaners</button>
                      <button type="button" disabled={busy === booking.id} onClick={() => setDialog({ id: booking.id, mode: "reschedule" })} className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-bold text-neutral-700 disabled:opacity-50">Reschedule</button>
                      {booking.rescheduleAccepted ? (
                        <button type="button" disabled={busy === booking.id} onClick={() => respond(booking, "Cancelled")} className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-50">Cancel booking</button>
                      ) : (
                        <button type="button" disabled={busy === booking.id} onClick={() => respond(booking, "Declined")} className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-50">Decline booking</button>
                      )}
                    </div>
                  </div>
                )}
                {!isPast && !pendingProposal && ["Confirmed", "In progress"].includes(booking.status) && (
                  <div className="mt-4 border-t border-neutral-100 pt-4"><button type="button" onClick={() => setDialog({ id: booking.id, mode: "reschedule" })} className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-bold text-neutral-700 hover:border-[#0E7C3A]">Reschedule</button></div>
                )}
              </article>
            );
          })}
        </div>
      )}
      {completedDetails && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setCompletedDetails(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="completed-booking-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#0E7C3A]">Completed booking · {completedDetails.reference}</p>
                <h2 id="completed-booking-title" className="mt-1 text-xl font-extrabold">{completedDetails.serviceName} · {completedDetails.propertyName}</h2>
                <p className="mt-1 text-sm text-neutral-500">{completedDetails.date} at {completedDetails.time}</p>
              </div>
              <button type="button" onClick={() => setCompletedDetails(null)} aria-label="Close details" className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100">✕</button>
            </div>
            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-neutral-50 p-3"><p className="font-semibold">Customer</p><p className="mt-1">{completedDetails.customerName}</p><p className="text-neutral-600">{completedDetails.customerPhone}</p><p className="text-neutral-600">{completedDetails.customerEmail}</p></div>
              <div className="rounded-xl bg-neutral-50 p-3"><p className="font-semibold">Service location</p><p className="mt-1">{completedDetails.address}</p><p className="text-neutral-600">{completedDetails.zone}</p></div>
              <div className="rounded-xl bg-neutral-50 p-3"><p className="font-semibold">Booking summary</p><p className="mt-1">{completedDetails.propertyName} · {completedDetails.serviceName}</p><p className="text-neutral-600">Total: ₵ {completedDetails.total.toLocaleString("en-GH")}</p><p className="text-neutral-600">Payment: {completedDetails.paymentStatus}</p></div>
              <div className="rounded-xl bg-neutral-50 p-3"><p className="font-semibold">Team and completion</p><p className="mt-1">{completedDetails.cleaners.length} assigned cleaner(s)</p><p className="text-neutral-600">Supervisor assigned: {completedDetails.supervisorId ? "Yes" : "Not recorded"}</p><p className="text-neutral-600">Completed: {completedDetails.completedAt?.toLocaleString("en-GH") ?? "Date unavailable"}</p></div>
            </div>
            {completedDetails.notes && <p className="mt-3 rounded-xl bg-neutral-50 p-3 text-sm"><b>Customer notes:</b> {completedDetails.notes}</p>}
            <div className="mt-5">
              <h3 className="font-bold">Cleaning evidence</h3>
              <p className="mt-1 text-sm text-neutral-500">{completedDetails.workMedia.filter((item) => item.type === "image").length} photos · {completedDetails.workMedia.filter((item) => item.type === "video").length} videos</p>
              {completedDetails.workMedia.length ? (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {completedDetails.workMedia.map((media, index) => (
                    <button key={`${media.storagePath}-${index}`} type="button" disabled={!media.url}
                      onClick={() => setMediaViewer({ booking: completedDetails, index })}
                      className="overflow-hidden rounded-xl border border-neutral-200 text-left disabled:cursor-default">
                      <div className="relative aspect-video bg-neutral-100">
                        {media.type === "image" && media.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={media.url} alt={media.name || "Cleaning evidence"} className="h-full w-full object-cover" />
                        ) : <div className="flex h-full items-center justify-center text-3xl text-neutral-500">{media.type === "video" ? "▶" : "▧"}</div>}
                        {media.type === "video" && media.url && <span className="absolute inset-0 flex items-center justify-center bg-black/20 text-3xl text-white">▶</span>}
                      </div>
                      <p className="truncate px-2 py-2 text-xs font-medium text-neutral-700">{media.name}</p>
                    </button>
                  ))}
                </div>
              ) : <p className="mt-2 text-sm text-neutral-500">No evidence files recorded.</p>}
              {completedDetails.workMedia.some((item) => !item.url) && <p className="mt-3 text-xs text-amber-700">Some evidence entries are metadata-only because mock evidence mode is enabled; their original media files are not stored.</p>}
            </div>
            <div className="mt-6 flex justify-end"><button type="button" onClick={() => setCompletedDetails(null)} className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-semibold">Close</button></div>
          </section>
        </div>
      )}

      {mediaViewer && (() => {
        const media = mediaViewer.booking.workMedia[mediaViewer.index];
        return (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-4" role="presentation"
            onMouseDown={(event) => { if (event.target === event.currentTarget) setMediaViewer(null); }}>
            <section role="dialog" aria-modal="true" aria-label="Cleaning evidence viewer" className="relative flex max-h-[92vh] w-full max-w-5xl flex-col items-center">
              <div className="mb-3 flex w-full items-center justify-between gap-3 text-white">
                <p className="truncate text-sm">{media.name} · {mediaViewer.index + 1} of {mediaViewer.booking.workMedia.length}</p>
                <button type="button" onClick={() => setMediaViewer(null)} className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10">Close</button>
              </div>
              {media.type === "video" ? (
                <video key={media.url} src={media.url} controls autoPlay className="max-h-[78vh] max-w-full rounded-lg" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={media.url} alt={media.name || "Cleaning evidence"} className="max-h-[78vh] max-w-full rounded-lg object-contain" />
              )}
            </section>
          </div>
        );
      })()}

      <BookingDialog bookingId={dialog?.id ?? null} mode={dialog?.mode} onClose={() => setDialog(null)} onDone={setMessage} />
    </div>
  );
}
