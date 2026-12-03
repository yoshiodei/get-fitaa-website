"use client";

import { useEffect, useState } from "react";
import { EMPLOYEES, TIME_SLOTS, isCleaner, propertyName, serviceName, todayIso } from "./data";
import { useAdmin } from "./Store";
import { Badge, Btn, Field, Modal, fmtDate, fmtLong, inputCls, money } from "./Ui";
import { bookingStartsAt, markBookingIncomplete, proposeBookingReschedule, sendBookingInvitations } from "@/lib/firebase/bookings";

export type Mode = "view" | "accept" | "decline" | "reschedule" | "cancel";

const DECLINE_REASONS = ["Fully booked on that date", "Not enough cleaners available", "Outside our service area", "Property details need clarification", "Other"];
const RESCHEDULE_REASONS = ["Requested date is fully booked", "Cleaners are not available at that time", "Bad weather expected", "Customer asked to move it", "Other"];

type Props = { bookingId: string | null; mode?: Mode; onClose: () => void; onDone?: (message: string) => void };

export default function BookingDialog({ bookingId, mode: initialMode = "view", onClose, onDone }: Props) {
  const { bookings, employees, updateBooking, dayBlock } = useAdmin();
  const booking = bookings.find((b) => b.id === bookingId) ?? null;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [reason, setReason] = useState(DECLINE_REASONS[0]);
  const [explanation, setExplanation] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  // reset the form each time a booking is opened
  useEffect(() => {
    if (!booking) return;
    setMode(initialMode);
    setReason(initialMode === "reschedule" ? RESCHEDULE_REASONS[0] : DECLINE_REASONS[0]);
    setExplanation("");
    setNewDate(booking.date);
    setNewTime(booking.time);
    setPicked(booking.invitedCleanerIds?.length ? booking.invitedCleanerIds : booking.cleaners);
    setError("");
    setSavingAction(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId, initialMode]);

  if (!booking) return <Modal open={false} onClose={onClose} title="Booking">{null}</Modal>;

  const cleaners = employees.filter((e) => isCleaner(e) && e.status === "Active");
  const assigned = booking.cleaners.map((id) => employees.find((e) => e.id === id)?.name ?? EMPLOYEES.find((e) => e.id === id)?.name ?? id);
  const open = booking.status === "Pending" || booking.status === "Confirmed" || booking.status === "In progress";
  const pastBooking = booking.date < todayIso();
  const hasProposal = Boolean(booking.rescheduleProposal);

  const goMode = (m: Mode) => {
    setMode(m);
    setError("");
    setExplanation("");
    setReason(m === "reschedule" ? RESCHEDULE_REASONS[0] : DECLINE_REASONS[0]);
  };

  const finish = (msg: string) => {
    onDone?.(msg);
    onClose();
  };

  async function accept() {
    if (picked.length === 0) return setError("Select at least one cleaner to invite.");
    if (picked.length > 5) return setError("You can invite up to 5 cleaners to a booking.");
    try {
      await sendBookingInvitations(booking!.id, picked);
      finish(`Job invitations sent for booking ${booking!.id}. The booking remains Pending until a supervisor is assigned and you confirm it.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send job invitations.");
    }
  }

  async function decline() {
    const text = explanation.trim();
    if (text.length < 10) return setError("Please explain your decision to the customer (at least 10 characters).");
    const full = `${reason}. ${text}`;
    try {
      await updateBooking(booking!.id, { status: mode === "cancel" ? "Cancelled" : "Declined", reason: full, payment: booking!.payment === "Paid" ? "Refunded" : booking!.payment }, `${mode === "cancel" ? "Cancelled" : "Declined"}: ${full}`);
      finish(`Booking ${booking!.id} ${mode === "cancel" ? "cancelled" : "declined"}. The customer has been told why.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update this booking.");
    }
  }

  async function reschedule() {
    const text = explanation.trim();
    if (!newDate) return setError("Choose a new date.");
    if (newDate === booking!.date && newTime === booking!.time) return setError("Pick a different date or time.");
    if (newDate < todayIso()) return setError("Choose today or a future date.");
    if (bookingStartsAt({ date: newDate, time: newTime }).getTime() <= Date.now()) return setError("Choose a future time for the proposed reschedule.");
    const blocked = dayBlock(newDate);
    if (blocked) return setError(`${fmtDate(newDate)} can't be used: ${blocked}.`);
    if (text.length < 10) return setError("Please explain the change to the customer (at least 10 characters).");
    const full = `${reason}. ${text}`;
    try {
      await proposeBookingReschedule(booking!.id, newDate, newTime, full);
      finish(`Reschedule proposal sent for booking ${booking!.id}. The original date and time remain until the customer responds.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the reschedule proposal.");
    }
  }

  async function markIncomplete() {
    if (!window.confirm(`Mark booking ${booking!.id} as Incomplete?`)) return;
    setSavingAction(true);
    setError("");
    try {
      await markBookingIncomplete(booking!.id);
      finish(`Booking ${booking!.id} marked incomplete.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not mark this booking incomplete.");
    } finally {
      setSavingAction(false);
    }
  }

  const toggleCleaner = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const rows: [string, string][] = [
    ["Customer", booking.customer],
    ["Phone", booking.phone],
    ["Service", serviceName(booking.service)],
    ["Property", propertyName(booking.property)],
    ["When", `${fmtLong(booking.date)}, ${booking.time}`],
    ["Location", `${booking.address}, ${booking.zone}`],
    ["Total", money(booking.price)],
  ];

  return (
    <Modal open onClose={onClose} title={`Booking ${booking.id}`} size="lg">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{booking.status}</Badge>
        <Badge>{booking.payment}</Badge>
        {pastBooking && open && <span className="text-xs font-semibold text-red-600">Booking date has passed</span>}
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-3 rounded-xl bg-[#F7FCF7] p-4 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}><dt className="text-xs text-neutral-500">{k}</dt><dd className="font-semibold text-neutral-900">{v}</dd></div>
        ))}
        <div className="sm:col-span-2">
          <dt className="text-xs text-neutral-500">Cleaners who accepted</dt>
          <dd className="font-semibold text-neutral-900">{assigned.length ? assigned.join(", ") : "Not assigned yet"}</dd>
        </div>
        {booking.notes && <div className="sm:col-span-2"><dt className="text-xs text-neutral-500">Customer's specific needs</dt><dd className="text-neutral-800">{booking.notes}</dd></div>}
        {booking.reason && <div className="sm:col-span-2"><dt className="text-xs text-neutral-500">Reason given to customer</dt><dd className="text-neutral-800">{booking.reason}</dd></div>}
        {booking.rescheduleProposal && <div className="sm:col-span-2 rounded-lg border border-sky-200 bg-sky-50 p-3"><dt className="text-xs font-semibold text-sky-800">Reschedule awaiting customer response</dt><dd className="mt-1 text-sm text-sky-900">Proposed: {fmtLong(booking.rescheduleProposal.date)}, {booking.rescheduleProposal.time}</dd><dd className="mt-1 text-xs text-sky-800">{booking.rescheduleProposal.reason}</dd></div>}
      </dl>

      {/* ---------- Action forms ---------- */}
      {mode === "accept" && (
        <div className="mt-5 rounded-xl border border-[#0E7C3A]/30 p-4">
          <h3 className="font-bold text-neutral-900">{booking.invitedCleanerIds?.length ? "Manage job invitations" : "Accept booking & invite cleaners"}</h3>
          <p className="mt-1 text-sm text-neutral-600">Select up to 5 cleaners to invite. The booking will remain Pending while they respond; you will assign a supervisor after they accept.</p>
          <ul className="mt-3 grid max-h-52 gap-2 overflow-y-auto sm:grid-cols-2">
            {cleaners.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-neutral-200 px-3 py-2 text-sm hover:border-[#0E7C3A]">
                  <input type="checkbox" checked={picked.includes(c.id)} disabled={booking.cleaners.includes(c.id)} onChange={() => toggleCleaner(c.id)} className="h-4 w-4 accent-[#0E7C3A] disabled:opacity-60" />
                  <span className="min-w-0"><span className="block truncate font-semibold text-neutral-900">{c.name}</span><span className="block text-xs text-neutral-500">{c.zone}{c.zone === booking.zone ? " • same area" : ""}{booking.cleaners.includes(c.id) ? " • accepted" : ""}</span></span>
                </label>
              </li>
            ))}
          </ul>
          {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <Btn onClick={accept}>{booking.invitedCleanerIds?.length ? "Update invitations" : "Send job invitations"}</Btn>
            <Btn variant="secondary" onClick={() => goMode("view")}>Back</Btn>
          </div>
        </div>
      )}

      {(mode === "decline" || mode === "cancel") && (
        <div className="mt-5 rounded-xl border border-red-200 p-4">
          <h3 className="font-bold text-neutral-900">{mode === "cancel" ? "Cancel this booking" : "Decline this request"}</h3>
          <p className="mt-1 text-sm text-neutral-600">The customer will see your explanation.</p>
          <div className="mt-3 space-y-4">
            <Field id="reason" label="Reason">
              <select id="reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>{DECLINE_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
            </Field>
            <Field id="explain" label="Explanation for the customer">
              <textarea id="explain" rows={3} value={explanation} onChange={(e) => { setExplanation(e.target.value); setError(""); }} placeholder="e.g. We are sorry, all our deep-clean teams are booked that day. Could you pick Thursday instead?" className={`${inputCls} resize-y`} />
            </Field>
          </div>
          {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
          {booking.payment === "Paid" && <p className="mt-3 text-sm text-neutral-600">This booking was paid, so it will be marked as refunded.</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <Btn variant="danger" onClick={decline}>{mode === "cancel" ? "Cancel booking" : "Decline request"}</Btn>
            <Btn variant="secondary" onClick={() => goMode("view")}>Back</Btn>
          </div>
        </div>
      )}

      {mode === "reschedule" && (
        <div className="mt-5 rounded-xl border border-sky-200 p-4">
          <h3 className="font-bold text-neutral-900">Reschedule</h3>
          <p className="mt-1 text-sm text-neutral-600">Pick a new date and time. Blocked and closed days can't be chosen.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field id="new-date" label="New date">
              <input id="new-date" type="date" min={todayIso()} value={newDate} onChange={(e) => { setNewDate(e.target.value); setError(""); }} className={inputCls} />
            </Field>
            <Field id="new-time" label="New time">
              <select id="new-time" value={newTime} onChange={(e) => setNewTime(e.target.value)} className={inputCls}>{TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}</select>
            </Field>
            <Field id="resched-reason" label="Reason">
              <select id="resched-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>{RESCHEDULE_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
            </Field>
          </div>
          <div className="mt-4">
            <Field id="resched-explain" label="Message to the customer">
              <textarea id="resched-explain" rows={3} value={explanation} onChange={(e) => { setExplanation(e.target.value); setError(""); }} placeholder="e.g. We can't reach your area on Friday, so we have moved your clean to Saturday morning." className={`${inputCls} resize-y`} />
            </Field>
          </div>
          {newDate && newDate !== booking.date && dayBlock(newDate) && <p className="mt-3 text-sm font-medium text-amber-700">{fmtDate(newDate)} is unavailable: {dayBlock(newDate)}.</p>}
          {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <Btn onClick={reschedule}>Reschedule booking</Btn>
            <Btn variant="secondary" onClick={() => goMode("view")}>Back</Btn>
          </div>
        </div>
      )}

      {/* ---------- Main actions ---------- */}
      {mode === "view" && error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
      {mode === "view" && open && !hasProposal && (
        <div className="mt-5 flex flex-wrap gap-3">
          {pastBooking ? (
            <>
              <Btn variant="secondary" onClick={() => goMode("reschedule")}>Reschedule</Btn>
              <Btn variant="danger" disabled={savingAction} onClick={markIncomplete}>{savingAction ? "Saving…" : "Mark as incomplete"}</Btn>
            </>
          ) : (
            <>
              {booking.status === "Pending" && <Btn onClick={() => goMode("accept")}>Accept</Btn>}
              {booking.status === "Confirmed" && <Btn variant="secondary" onClick={() => goMode("accept")}>Assign cleaners / supervisor</Btn>}
              <Btn variant="secondary" onClick={() => goMode("reschedule")}>Reschedule</Btn>
              {booking.status === "Pending" ? <Btn variant="danger" onClick={() => goMode("decline")}>Decline</Btn> : <Btn variant="danger" onClick={() => goMode("cancel")}>Cancel booking</Btn>}
            </>
          )}
        </div>
      )}
      {mode === "view" && hasProposal && <p className="mt-5 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">The customer has a reschedule proposal awaiting their response. Mark incomplete is disabled until they respond.</p>}

      {/* ---------- History ---------- */}
      <div className="mt-6">
        <h3 className="text-sm font-bold text-neutral-900">History</h3>
        <ol className="mt-2 space-y-2 border-l-2 border-[#E3F4E8] pl-4 text-sm text-neutral-700">
          {booking.history.map((h, i) => <li key={i} className="relative"><span aria-hidden="true" className="absolute -left-[1.38rem] top-1.5 h-2 w-2 rounded-full bg-[#0E7C3A]" />{h}</li>)}
        </ol>
      </div>
    </Modal>
  );
}