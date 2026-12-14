"use client";

import { useEffect, useState } from "react";
import { arrayRemove, arrayUnion, collection, doc, getDoc, getDocs, onSnapshot, query, runTransaction, serverTimestamp, where } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { db } from "@/lib/firebase/client";
import { toBooking, type BookingRecord } from "@/lib/firebase/bookings";
import { SectionCard, primaryBtn, secondaryBtn } from "@/components/profile/Ui";
import { money } from "./Shared";

type Invite = { id: string; bookingId: string; status: string; role?: string; booking: BookingRecord | null };
type Tab = "invites" | "awaiting" | "upcoming" | "completed";

export default function Jobs() {
  const { user } = useAuth();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [tab, setTab] = useState<Tab>("invites");
  const [busy, setBusy] = useState<string>("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!user) return;
    const stopInvites = onSnapshot(query(collection(db, "jobInvites"), where("cleanerId", "==", user.uid)), async (snap) => {
      const loaded = await Promise.all(snap.docs.map(async (s) => {
        const data = s.data();
        const bookingId = String(data.bookingId ?? "");
        const bookingSnap = bookingId ? await getDoc(doc(db, "bookings", bookingId)) : null;
        return { id: s.id, bookingId, status: String(data.status ?? "pending").toLowerCase(), role: String(data.role ?? ""), booking: bookingSnap?.exists() ? toBooking(bookingSnap.id, bookingSnap.data({ serverTimestamps: "estimate" })) : null } as Invite;
      }));
      setInvites(loaded);
    }, (e) => { console.error("Job invitations", e); setMessage("Could not load job invitations."); });
    return () => stopInvites();
  }, [user]);

  const isLiveUpcoming = (booking: BookingRecord) =>
    booking.date >= todayIso() &&
    !["Completed", "Declined", "Cancelled", "Incomplete"].includes(booking.status) &&
    getStart(booking.date, booking.time) >= Date.now();

  // Before confirmation, the only available actions on an invitation are Accept and Decline.
  const pending = invites.filter((i) =>
    i.status === "pending" && !!i.booking && i.booking.status === "Pending" &&
    i.booking.invitedCleanerIds.includes(user?.uid ?? "") && isLiveUpcoming(i.booking),
  );
  const acceptedInvites = invites.filter((i) => i.status === "accepted" && !!i.booking && !!user && i.booking.cleaners.includes(user.uid));
  const awaiting = acceptedInvites.filter((i) => i.booking!.status === "Pending");
  const upcoming = acceptedInvites
    .filter((i) => ["Confirmed", "In progress"].includes(i.booking!.status))
    .map((i) => i.booking!)
    .sort((a, b) => getStart(a.date, a.time) - getStart(b.date, b.time));
  const completed = acceptedInvites.filter((i) => i.booking!.status === "Completed").map((i) => i.booking!);
  const counts = { invites: pending.length, awaiting: awaiting.length, upcoming: upcoming.length, completed: completed.length };

  async function respond(invite: Invite, response: "accepted" | "declined") {
    if (!user) return;
    setBusy(invite.id); setMessage("");
    try {
      // Firestore transactions only support document reads, not query reads.
      // Read existing assigned bookings before opening the transaction; the per-day
      // cleanerSchedules document is still read transactionally to serialize accepts.
      const assignedBookings = response === "accepted"
        ? await getDocs(query(collection(db, "bookings"), where("cleaners", "array-contains", user.uid)))
        : null;

      await runTransaction(db, async (tx) => {
        const inviteRef = doc(db, "jobInvites", invite.id);
        const bookingRef = doc(db, "bookings", invite.bookingId);
        const userRef = doc(db, "users", user.uid);
        const [inviteSnap, bookingSnap, userSnap] = await Promise.all([
          tx.get(inviteRef), tx.get(bookingRef), tx.get(userRef),
        ]);
        if (!inviteSnap.exists() || String(inviteSnap.data().status ?? "").toLowerCase() !== "pending") throw new Error("This job invitation is no longer available.");
        if (!bookingSnap.exists()) throw new Error("The booking for this invitation could not be found.");
        if (String(userSnap.data()?.cleanerStatus ?? "active").toLowerCase() === "suspended") throw new Error("Your cleaner account is suspended. Contact the getFitaa team.");
        const candidate = toBooking(bookingSnap.id, bookingSnap.data());
        if (candidate.status !== "Pending" || !candidate.invitedCleanerIds.includes(user.uid)) throw new Error("This booking is no longer accepting responses.");
        if (candidate.date < todayIso() || getStart(candidate.date, candidate.time) <= Date.now()) throw new Error("This job's scheduled date or time has already passed.");

        const scheduleRef = doc(db, "cleanerSchedules", `${user.uid}_${candidate.date}`);
        const scheduleSnap = await tx.get(scheduleRef);
        const savedSlots = (scheduleSnap.data()?.jobs ?? []) as { bookingId: string; time: string; durationHours?: number }[];
        if (response === "accepted") {
          const candidateHours = Number(bookingSnap.data().durationHours) || 3;
          const gapMs = 2 * 60 * 60 * 1000;
          const bookedSlots = [
            ...(assignedBookings?.docs ?? []).filter((s) => s.id !== candidate.id && ["Confirmed", "In progress"].includes(String(s.data().status)) && String(s.data().date) === candidate.date)
              .map((s) => ({ bookingId: s.id, time: String(s.data().time), durationHours: Number(s.data().durationHours) || 3 })),
            ...savedSlots.filter((s) => s.bookingId !== candidate.id),
          ];
          for (const slot of bookedSlots) {
            const existingStart = getStart(candidate.date, slot.time);
            const existingHours = Number(slot.durationHours) || 3;
            const overlap = getStart(candidate.date, candidate.time) < existingStart
              ? getStart(candidate.date, candidate.time) + candidateHours * 3600000 + gapMs > existingStart
              : existingStart + existingHours * 3600000 + gapMs > getStart(candidate.date, candidate.time);
            if (overlap) throw new Error("This job conflicts with another accepted job. Keep at least a 2-hour gap between jobs.");
          }
          tx.set(scheduleRef, { cleanerId: user.uid, date: candidate.date, jobs: [...savedSlots.filter((s) => s.bookingId !== candidate.id), { bookingId: candidate.id, time: candidate.time, durationHours: candidateHours }], updatedAt: serverTimestamp() });
          tx.update(inviteRef, { status: "accepted", acceptedAt: serverTimestamp(), updatedAt: serverTimestamp() });
          tx.update(bookingRef, { cleaners: arrayUnion(user.uid), declinedCleanerIds: arrayRemove(user.uid), updatedAt: serverTimestamp(), history: arrayUnion(`${user.displayName || "Cleaner"} accepted job invitation`) });
        } else {
          tx.update(inviteRef, { status: "declined", declinedAt: serverTimestamp(), updatedAt: serverTimestamp() });
          if (scheduleSnap.exists()) tx.update(scheduleRef, { jobs: savedSlots.filter((slot) => slot.bookingId !== invite.bookingId), updatedAt: serverTimestamp() });
          tx.update(bookingRef, { cleaners: arrayRemove(user.uid), declinedCleanerIds: arrayUnion(user.uid), updatedAt: serverTimestamp(), history: arrayUnion(`${user.displayName || "Cleaner"} declined job invitation`) });
          tx.set(doc(db, "adminNotifications", `job_decline_${invite.id}`), {
            type: "job_invite_declined", title: "Cleaner declined a job invitation",
            message: `${user.displayName || user.email || "A cleaner"} declined booking ${invite.bookingId}.`,
            cleanerUid: user.uid, cleanerName: user.displayName || "Cleaner", bookingId: invite.bookingId,
            inviteId: invite.id, status: "unread", isRead: false, createdAt: serverTimestamp(),
          });
        }
      });
      setMessage(response === "accepted" ? "Invitation accepted. Please wait for the admin to confirm the job before it appears in your upcoming jobs." : "Invitation declined.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : `Could not ${response} this invitation.`);
    } finally { setBusy(""); }
  }

  const visible = tab === "invites" ? pending : tab === "awaiting" ? awaiting : tab === "upcoming" ? upcoming : completed;
  return <SectionCard title="My jobs" description="Respond to invitations, track jobs awaiting confirmation and view confirmed work.">
    <div role="group" aria-label="Filter jobs" className="flex max-w-full flex-wrap gap-1 rounded-xl bg-[#F1F8F0] p-1">
      {(["invites", "awaiting", "upcoming", "completed"] as const).map((t) => <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold sm:text-sm ${tab === t ? "bg-[#0E7C3A] text-white shadow-sm" : "text-neutral-700"}`}>{t === "invites" ? "Invitations" : t === "awaiting" ? "Awaiting confirmation" : t === "upcoming" ? "Upcoming jobs" : "Completed"} ({counts[t]})</button>)}
    </div>
    {message && <p role="status" className="mt-4 rounded-lg bg-[#F7FCF7] px-4 py-3 text-sm font-medium text-neutral-700">{message}</p>}
    {visible.length === 0 ? <p className="mt-6 rounded-xl bg-[#F7FCF7] px-6 py-10 text-center text-sm font-semibold text-neutral-700">{tab === "invites" ? "No new job invitations right now." : tab === "awaiting" ? "No accepted invitations are waiting for admin confirmation." : tab === "upcoming" ? "No confirmed upcoming jobs yet." : "No completed jobs yet."}</p> : <ul className="mt-6 space-y-4">{visible.map((item) => {
      const isInvite = "booking" in item;
      const booking = isInvite ? item.booking : item;
      if (!booking) return null;
      const invite = isInvite ? item : null;
      return <li key={isInvite ? invite!.id : booking.id} className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-neutral-900">{booking.serviceName}</h3>
            <p className="mt-1 text-sm text-neutral-600">{formatDate(booking.date)} at {booking.time} · {booking.zone}</p>
            <p className="text-sm text-neutral-600">{booking.propertyName} · {booking.customerName}</p>
            <p className="mt-1 text-sm text-neutral-600">{booking.address}</p>
          </div>
          <div className="text-right">
            {/* <p className="text-xs text-neutral-500">Your estimated share</p>
            <p className="text-lg font-extrabold text-[#0E7C3A]">{money(booking.total / Math.max(1, booking.cleaners.length || 1))}</p> */}
          </div>
        </div>
        {booking.notes && <p className="mt-3 rounded-lg bg-[#F7FCF7] px-3 py-2 text-sm text-neutral-700"><strong>Customer note:</strong> {booking.notes}</p>}
        {tab === "awaiting" && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-3 text-sm font-semibold text-amber-800">Invitation accepted. This is not a confirmed job yet. The job card and work instructions will become available after the admin confirms the team.</p>}
        {tab === "upcoming" && <div className="mt-3 rounded-lg bg-[#F7FCF7] px-3 py-3 text-sm text-neutral-700"><p className="font-bold text-[#0E7C3A]">Confirmed job</p>{booking.supervisorId === user?.uid ? <p className="mt-1">You are the team supervisor. Open the Next clean card above to coordinate the team and submit proof of clean.</p> : <p className="mt-1">Your job is confirmed. Follow the supervisor's instructions and coordinate with your team.</p>}</div>}
        {invite && <div className="mt-4 flex flex-wrap gap-3"><button type="button" disabled={busy === invite.id} onClick={() => respond(invite, "accepted")} className={primaryBtn}><span className="text-white">{busy === invite.id ? "Please wait…" : "Accept"}</span></button><button type="button" disabled={busy === invite.id} onClick={() => respond(invite, "declined")} className={secondaryBtn}><span className="text-neutral-800">Decline</span></button></div>}
      </li>;
    })}</ul>}
  </SectionCard>;
}

function todayIso() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function getStart(date: string, time: string) {
  const match = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return new Date(`${date}T00:00:00`).getTime();
  let hour = Number(match[1]) % 12; if (match[3].toUpperCase() === "PM") hour += 12;
  return new Date(`${date}T${String(hour).padStart(2, "0")}:${match[2]}:00`).getTime();
}
function formatDate(value: string) { const d = new Date(`${value}T12:00:00`); return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GH", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
