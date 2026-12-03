"use client";

import { useMemo, useRef, useState } from "react";
import BookingDialog, { type Mode } from "@/components/admin/BookingDialog";
import { TIME_SLOTS, addDays, serviceName, todayIso, type Booking, type BookingStatus } from "@/components/admin/data";
import { useToast } from "@/components/admin/Hooks";
import { useAdmin } from "@/components/admin/Store";
import { Badge, Btn, Card, EmptyState, Field, ICON, Icon, PageHeader, fmtDate, fmtLong, inputCls } from "@/components/admin/Ui";
import {
  setBlockedDate,
  toggleBookingClosedDay,
  markBookingIncomplete,
} from "@/lib/firebase/bookings";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAY_NUM = [1, 2, 3, 4, 5, 6, 0]; // Monday first -> getUTCDay values
const BLOCK_REASONS = ["Public holiday", "Staff training day", "Bad weather", "Maintenance / no cleaners", "Other"];
const pad = (n: number) => String(n).padStart(2, "0");
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Booking status colours shown on the calendar. */
type Bucket = "Confirmed" | "Pending" | "Completed" | "Cancelled" | "Incomplete";
const BUCKETS: Bucket[] = ["Completed", "Pending", "Cancelled", "Incomplete", "Confirmed"];
const BADGE: Record<Bucket, string> = {
  Completed: "bg-blue-600 text-white",
  Pending: "bg-neutral-500 text-white",
  Cancelled: "bg-red-500 text-white",
  Confirmed: "bg-[#0E7C3A] text-white",
  Incomplete: "bg-violet-600 text-white",
};
const DOT: Record<Bucket, string> = { Completed: "bg-blue-600", Pending: "bg-neutral-500", Cancelled: "bg-red-500", Confirmed: "bg-[#0E7C3A]", Incomplete: "bg-violet-600" };

/** "In progress" is treated as Confirmed, and Declined requests are not shown as calendar badges. */
const bucketOf = (s: BookingStatus): Bucket | null => (s === "Declined" ? null : s === "In progress" ? "Confirmed" : s);
const shownStatus = (s: BookingStatus) => (s === "In progress" ? "Confirmed" : s);

const emptyCounts = (): Record<Bucket, number> => ({ Completed: 0, Pending: 0, Cancelled: 0, Confirmed: 0, Incomplete: 0 });

export default function CalendarPage() {
  const { bookings, blocks, setBlocks, closedDays, setClosedDays, dayBlock } = useAdmin();
  const { toast, show } = useToast();

  // The calendar always opens on today, with today's details showing.
  const [today] = useState(todayIso);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(today);
  const [filter, setFilter] = useState("All");
  const [dialog, setDialog] = useState<{ id: string; mode: Mode } | null>(null);
  const [markingIncomplete, setMarkingIncomplete] = useState("");
  const detailsRef = useRef<HTMLDivElement>(null);

  const [reason, setReason] = useState(BLOCK_REASONS[0]);
  const [custom, setCustom] = useState("");
  const [range, setRange] = useState({ from: "", to: "", reason: BLOCK_REASONS[0] });
  const [rangeError, setRangeError] = useState("");

  const ty = Number(today.slice(0, 4));
  const tm = Number(today.slice(5, 7)) - 1;
  const year = ty + Math.floor((tm + offset) / 12);
  const month = (((tm + offset) % 12) + 12) % 12;
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  // bookings grouped by day, and a count for each status colour
  const { byDate, countsByDate } = useMemo(() => {
    const map = new Map<string, Booking[]>();
    const counts = new Map<string, Record<Bucket, number>>();
    bookings
      .filter((b) => filter === "All" || bucketOf(b.status) === filter)
      .forEach((b) => {
        map.set(b.date, [...(map.get(b.date) ?? []), b]);
        const bucket = bucketOf(b.status);
        if (bucket) {
          const c = counts.get(b.date) ?? emptyCounts();
          c[bucket] += 1;
          counts.set(b.date, c);
        }
      });
    map.forEach((l) => l.sort((a, b) => TIME_SLOTS.indexOf(a.time) - TIME_SLOTS.indexOf(b.time)));
    return { byDate: map, countsByDate: counts };
  }, [bookings, filter]);

  const live = (b: Booking) => !["Declined", "Cancelled", "Incomplete"].includes(b.status);
  const canMarkIncomplete = (b: Booking) => b.date < today && ["Pending", "Confirmed", "In progress"].includes(b.status) && !b.rescheduleProposal;

  async function markIncomplete(b: Booking) {
    if (!canMarkIncomplete(b)) return;
    if (!window.confirm(`Mark booking ${b.id} as Incomplete? This will update its status.`)) return;

    setMarkingIncomplete(b.id);
    try {
      await markBookingIncomplete(b.id);
      show(`Booking ${b.id} marked as incomplete.`);
    } catch (error) {
      console.error("Could not mark booking incomplete:", error);
      show("Could not mark this booking incomplete. Check admin access and try again.");
    } finally {
      setMarkingIncomplete("");
    }
  }
  const pending = bookings.filter((b) => b.status === "Pending" || canMarkIncomplete(b) || Boolean(b.rescheduleProposal)).sort((a, b) => a.date.localeCompare(b.date));
  const todayCount = bookings.filter((b) => b.date === today && live(b)).length;
  const weekCount = bookings.filter((b) => b.date >= today && b.date <= addDays(today, 6) && live(b)).length;
  const closedList = Object.entries(blocks).filter(([d]) => d >= today).sort(([a], [b]) => a.localeCompare(b));

  const dayBookings = byDate.get(selected) ?? [];
  const dayCounts = countsByDate.get(selected) ?? emptyCounts();
  const selectedBlock = blocks[selected];
  const selectedClosed = !selectedBlock && closedDays.includes(new Date(`${selected}T00:00:00Z`).getUTCDay());
  const selectedPast = selected < today;

  function pickDay(iso: string) {
    setSelected(iso);
    // on small screens the details card sits below the calendar, so bring it into view
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1279px)").matches) {
      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function blockDay() {
    const why = reason === "Other" ? custom.trim() : reason;

    if (!why) {
      return show("Please type a reason for blocking this day.");
    }

      try {
        await setBlockedDate(selected, why);

        setBlocks((b) => ({ ...b, [selected]: why }));

        show(`${fmtDate(selected)} is now closed. Customers can't book it.`);
        setCustom("");
      } catch (error) {
        console.error("Could not block date:", error);
        show("Could not save the blocked date. Please try again.");
      }
    }

    async function unblock(date: string) {
    try {
      await setBlockedDate(date, null);

      setBlocks((b) => {
        const next = { ...b };
        delete next[date];
        return next;
      });

      show(`${fmtDate(date)} is open for bookings again.`);
    } catch (error) {
      console.error("Could not unblock date:", error);
      show("Could not reopen the date. Please try again.");
    }
  }

  async function toggleClosed(n: number) {
    try {
      const next = await toggleBookingClosedDay(n);

      // Update the UI using the value saved by Firestore.
      setClosedDays(next);

      show("Weekly closed days updated.");
    } catch (error) {
      console.error("Could not update weekly closed days:", error);
      show("Could not update weekly closed days. Please try again.");
    }
  }

  async function blockRange() {
    if (!range.from || !range.to) {
      return setRangeError("Choose a start and an end date.");
    }

    if (range.to < range.from) {
      return setRangeError("The end date can't be before the start date.");
    }

    if (range.to < today) {
      return setRangeError("Those dates are in the past.");
    }

    const start = range.from < today ? today : range.from;
    const next: Record<string, string> = {};

    for (
      let d = start, i = 0;
      d <= range.to && i < 120;
      d = addDays(d, 1), i++
    ) {
      next[d] = range.reason;
    }

    try {
      for (const [date, why] of Object.entries(next)) {
        await setBlockedDate(date, why);
      }

      setBlocks((b) => ({ ...b, ...next }));

      setRangeError("");
      show(`${Object.keys(next).length} day(s) closed.`);
      setRange({ from: "", to: "", reason: BLOCK_REASONS[0] });
    } catch (error) {
      console.error("Could not save blocked date range:", error);
      show("Could not save all blocked dates. Please try again.");
    }
  }

  const nav = "flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:border-[#0E7C3A] hover:text-[#0E7C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <>
      <PageHeader title="Calendar" description="Review booking requests, reschedule, and close days so customers can't book them." />

      {/* ---------- Info cards ---------- */}
      <ul className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Awaiting your decision", value: pending.length, tone: "text-amber-700" },
          { label: "Today's jobs", value: todayCount, tone: "text-neutral-900" },
          { label: "Next 7 days", value: weekCount, tone: "text-neutral-900" },
          { label: "Closed days ahead", value: closedList.length, tone: "text-red-600" },
        ].map((s) => (
          <li key={s.label} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm shadow-black/5">
            <p className={`text-2xl font-extrabold ${s.tone}`}>{s.value}</p>
            <p className="text-xs text-neutral-600">{s.label}</p>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">
        <div className="min-w-0 space-y-6">
          {/* ---------- Month grid ---------- */}
          <Card pad={false}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-4">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setOffset((o) => o - 1)} disabled={offset <= -3} aria-label="Previous month" className={nav}><Icon d={ICON.chevL} /></button>
                <h2 aria-live="polite" className="min-w-[10rem] text-center text-lg font-bold text-neutral-900">{MONTHS[month]} {year}</h2>
                <button type="button" onClick={() => setOffset((o) => o + 1)} disabled={offset >= 8} aria-label="Next month" className={nav}><Icon d={ICON.chevR} /></button>
              </div>
              <div className="flex items-center gap-3">
                <Btn variant="secondary" size="sm" onClick={() => { setOffset(0); setSelected(today); }}>Today</Btn>
                <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm">
                  {["All", ...BUCKETS].map((s) => <option key={s} value={s}>{s === "All" ? "All statuses" : s}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-7 border-b border-neutral-100 bg-[#F7FCF7] text-center text-xs font-bold uppercase tracking-wide text-neutral-500">
              {WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}
            </div>

            <div role="group" aria-label={`${MONTHS[month]} ${year}`} className="grid grid-cols-7 gap-px bg-neutral-200">
              {cells.map((day, i) => {
                if (day === null) return <div key={`b${i}`} className="bg-neutral-50" />;
                const iso = toIso(year, month, day);
                const counts = countsByDate.get(iso);
                const block = blocks[iso];
                const closed = !!block || closedDays.includes(new Date(`${iso}T00:00:00Z`).getUTCDay());
                const isSel = iso === selected;
                const isToday = iso === today;
                const summary = BUCKETS.filter((b) => counts?.[b]).map((b) => `${counts![b]} ${b.toLowerCase()}`);

                return (
                  <button key={iso} type="button" onClick={() => pickDay(iso)} aria-pressed={isSel}
                    aria-label={`${fmtLong(iso)}${summary.length ? `: ${summary.join(", ")}` : ": no bookings"}${closed ? ", closed" : ""}`}
                    className={`relative flex min-h-[8.5rem] flex-col gap-1.5 p-1.5 text-left transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0E7C3A] sm:min-h-[9rem] sm:p-2 ${
                      isSel ? "bg-[#E3F4E8] ring-2 ring-inset ring-[#0E7C3A]" : closed ? "bg-red-50/70 hover:bg-red-50" : iso < today ? "bg-neutral-50 hover:bg-neutral-100" : "bg-white hover:bg-[#F7FCF7]"
                    }`}>
                    <span className="flex items-center justify-between">
                      <span className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold ${isToday ? "bg-[#0E7C3A]" : ""}`}>
                        <span className={isToday ? "text-white" : iso < today ? "text-neutral-400" : "text-neutral-800"}>{day}</span>
                      </span>
                      {closed && <span className="text-red-500" title={block ?? "Closed"}><Icon d={ICON.lock} size={14} /></span>}
                    </span>

                    {/* up to four lines, one per status: the number and its label, in the status colour */}
                    {counts && (
                      <span className="flex flex-col items-start gap-1">
                        {BUCKETS.filter((b) => counts[b] > 0).map((b) => (
                          <span
                            key={b}
                            aria-hidden="true"
                            title={`${counts[b]} ${b.toLowerCase()}`}
                            className={`inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5 rounded-md px-1 py-0.5 leading-tight ${BADGE[b]}`}
                          >
                            <span className="text-[10px] font-extrabold sm:text-xs">{counts[b]}</span>
                            <span className="whitespace-normal break-words text-[9px] font-semibold sm:text-[10px]">{b}</span>
                          </span>
                        ))}
                      </span>
                    )}

                    {closed && <span className="hidden text-[10px] font-semibold text-red-600 sm:block">Closed</span>}
                  </button>
                );
              })}
            </div>

            <ul className="flex flex-wrap gap-x-5 gap-y-2 border-t border-neutral-100 p-4 text-xs text-neutral-600">
              {BUCKETS.map((b) => (
                <li key={b} className="flex items-center gap-2"><span aria-hidden="true" className={`h-3.5 w-3.5 rounded-full ${DOT[b]}`} />{b}</li>
              ))}
              <li className="flex items-center gap-2"><span aria-hidden="true" className="h-3.5 w-3.5 rounded bg-red-50 ring-1 ring-red-300" />Closed</li>
            </ul>
          </Card>

          {/* ---------- Pending requests ---------- */}
          <Card title={`Bookings needing attention (${pending.length})`} action={<span className="text-xs text-neutral-500">Oldest date first</span>}>
            {pending.length === 0 ? <EmptyState text="No bookings need attention right now." /> : (
              <ul className="divide-y divide-neutral-100">
                {pending.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-neutral-900">{b.customer} <span className="font-normal text-neutral-500">• {b.id}</span></p>
                      <p className="text-xs text-neutral-600">{serviceName(b.service)} • {fmtDate(b.date)}, {b.time} • {b.zone}</p>
                      {b.date >= today && dayBlock(b.date) && <p className="mt-0.5 text-xs font-semibold text-red-600">Requested date is closed: {dayBlock(b.date)}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {b.rescheduleProposal ? <span className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800">Awaiting customer response</span> : b.date < today ? (
                        <>
                          <Btn size="sm" variant="secondary" onClick={() => setDialog({ id: b.id, mode: "reschedule" })}>Reschedule</Btn>
                          {canMarkIncomplete(b) && <Btn size="sm" variant="secondary" disabled={markingIncomplete === b.id} onClick={() => markIncomplete(b)}>{markingIncomplete === b.id ? "Saving…" : "Mark as incomplete"}</Btn>}
                        </>
                      ) : b.status === "Pending" ? (
                        <>
                          <Btn size="sm" onClick={() => setDialog({ id: b.id, mode: "accept" })}>{b.invitedCleanerIds.length ? "Manage invitations" : "Accept & invite"}</Btn>
                          <Btn size="sm" variant="secondary" onClick={() => setDialog({ id: b.id, mode: "reschedule" })}>Reschedule</Btn>
                          <Btn size="sm" variant="danger" onClick={() => setDialog({ id: b.id, mode: "decline" })}>Decline</Btn>
                        </>
                      ) : <Btn size="sm" variant="secondary" onClick={() => setDialog({ id: b.id, mode: "reschedule" })}>Reschedule</Btn>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* ---------- Day details + closing tools ---------- */}
        <div className="min-w-0 space-y-6">
          <div ref={detailsRef} className="scroll-mt-24">
            <Card
              title={selected === today ? `Today • ${fmtLong(selected)}` : fmtLong(selected)}
              action={selectedBlock || selectedClosed ? <Badge tone="red">Closed</Badge> : selectedPast ? <Badge tone="gray">Past</Badge> : <Badge tone="green">Open</Badge>}
            >
              {/* counts for the day, in the same four colours as the calendar */}
              <ul className="mb-4 flex flex-wrap gap-2" aria-label="Bookings on this day">
                {BUCKETS.map((b) => (
                  <li key={b} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${dayCounts[b] ? BADGE[b] : "bg-neutral-100 text-neutral-400"}`}>
                    <span>{dayCounts[b]}</span><span className="font-semibold">{b}</span>
                  </li>
                ))}
              </ul>

              {selectedBlock && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Closed: <span className="font-semibold">{selectedBlock}</span>. Customers can't book this day.</p>}
              {selectedClosed && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">This weekday is closed every week.</p>}

              {dayBookings.length === 0 ? <EmptyState text="No bookings on this day." /> : (
                <ul className="space-y-3">
                  {dayBookings.map((b) => (
                    <li key={b.id} className="rounded-xl border border-neutral-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-neutral-900">{b.time} • {b.customer}</p>
                          <p className="text-xs text-neutral-600">{serviceName(b.service)} • {b.zone}</p>
                        </div>
                        <Badge>{shownStatus(b.status)}</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {b.rescheduleProposal ? <span className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800">Awaiting customer response</span> : selectedPast ? (
                          <>
                            {canMarkIncomplete(b) && <Btn size="sm" variant="secondary" disabled={markingIncomplete === b.id} onClick={() => markIncomplete(b)}>{markingIncomplete === b.id ? "Saving…" : "Mark as incomplete"}</Btn>}
                            {canMarkIncomplete(b) && <Btn size="sm" variant="secondary" onClick={() => setDialog({ id: b.id, mode: "reschedule" })}>Reschedule</Btn>}
                          </>
                        ) : (
                          <>
                            {b.status === "Pending" && <Btn size="sm" onClick={() => setDialog({ id: b.id, mode: "accept" })}>{b.invitedCleanerIds.length ? "Manage invitations" : "Accept & invite"}</Btn>}
                            {b.status === "Pending" && <Btn size="sm" variant="danger" onClick={() => setDialog({ id: b.id, mode: "decline" })}>Decline</Btn>}
                            {(["Pending", "Confirmed", "In progress"].includes(b.status)) && <Btn size="sm" variant="secondary" onClick={() => setDialog({ id: b.id, mode: "reschedule" })}>Reschedule</Btn>}
                          </>
                        )}
                        <Btn size="sm" variant="ghost" onClick={() => setDialog({ id: b.id, mode: "view" })}>Details</Btn>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* Block / unblock this day */}
              {!selectedPast && (
                <div className="mt-5 border-t border-neutral-100 pt-5">
                  {selectedBlock ? (
                    <Btn variant="secondary" onClick={() => unblock(selected)}><Icon d={ICON.refresh} size={16} />Open this day again</Btn>
                  ) : selectedClosed ? null : (
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-neutral-900">Close this day</h3>
                      {dayBookings.some((b) => ["Pending", "Confirmed", "In progress"].includes(b.status)) && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">This day already has bookings. Closing it stops new bookings but does not cancel these ones. Reschedule or decline them separately.</p>
                      )}
                      <Field id="block-reason" label="Reason">
                        <select id="block-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>{BLOCK_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
                      </Field>
                      {reason === "Other" && (
                        <Field id="block-custom" label="Type the reason">
                          <input id="block-custom" value={custom} onChange={(e) => setCustom(e.target.value)} className={inputCls} />
                        </Field>
                      )}
                      <Btn variant="danger" onClick={blockDay}><Icon d={ICON.lock} size={16} />Close this day</Btn>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>

          <Card title="Close several days">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <Field id="range-from" label="From"><input id="range-from" type="date" min={today} value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className={inputCls} /></Field>
              <Field id="range-to" label="To"><input id="range-to" type="date" min={today} value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className={inputCls} /></Field>
              <Field id="range-reason" label="Reason">
                <select id="range-reason" value={range.reason} onChange={(e) => setRange((r) => ({ ...r, reason: e.target.value }))} className={inputCls}>{BLOCK_REASONS.filter((r) => r !== "Other").map((r) => <option key={r}>{r}</option>)}</select>
              </Field>
            </div>
            {rangeError && <p className="mt-2 text-xs font-medium text-red-600">{rangeError}</p>}
            <div className="mt-3"><Btn variant="danger" onClick={blockRange}>Close these days</Btn></div>

            <div className="mt-6 border-t border-neutral-100 pt-5">
              <h3 className="text-sm font-bold text-neutral-900">Closed every week</h3>
              <p className="mt-1 text-xs text-neutral-500">Customers can't book these weekdays.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {WEEKDAYS.map((d, i) => {
                  const on = closedDays.includes(WEEKDAY_NUM[i]);
                  return (
                    <button key={d} type="button" aria-pressed={on} onClick={() => toggleClosed(WEEKDAY_NUM[i])}
                      className={`rounded-lg border px-3 py-1.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] ${on ? "border-red-500 bg-red-500" : "border-neutral-300 bg-white hover:border-[#0E7C3A]"}`}>
                      <span className={on ? "text-white" : "text-neutral-700"}>{d}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          <Card title={`Closed days (${closedList.length})`}>
            {closedList.length === 0 ? <EmptyState text="No days are closed." /> : (
              <ul className="max-h-72 divide-y divide-neutral-100 overflow-y-auto">
                {closedList.map(([d, r]) => (
                  <li key={d} className="flex items-center justify-between gap-3 py-2.5">
                    <button type="button" onClick={() => { setSelected(d); setOffset((Number(d.slice(0, 4)) - ty) * 12 + Number(d.slice(5, 7)) - 1 - tm); }} className="min-w-0 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]">
                      <span className="block text-sm font-semibold text-neutral-900">{fmtDate(d)}</span>
                      <span className="block truncate text-xs text-neutral-500">{r}</span>
                    </button>
                    <Btn size="sm" variant="secondary" onClick={() => unblock(d)}>Open</Btn>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <BookingDialog bookingId={dialog?.id ?? null} mode={dialog?.mode} onClose={() => setDialog(null)} onDone={show} />
      {toast}
    </>
  );
}


