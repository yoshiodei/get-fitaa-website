"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { doc, getDoc } from "firebase/firestore";
import type { BookingRecord, WorkMedia } from "@/lib/firebase/bookings";
import { db } from "@/lib/firebase/client";
import { uploadWorkFiles, saveBookingWorkEvidence, completeBookingAsSupervisor, deleteWorkMedia } from "@/lib/firebase/jobWorkflow";
import { isMockEvidence } from "@/lib/firebase/jobEvidence";
import { money } from "./Shared";

export default function NextJob({ bookings, cleanerId }: { bookings: BookingRecord[]; cleanerId: string }) {
  const [busy, setBusy] = useState<"proof" | "complete" | "">("");
  const [error, setError] = useState("");
  const [progressText, setProgressText] = useState("");
  const [showSupervisorInfo, setShowSupervisorInfo] = useState(false);
  const [teamNames, setTeamNames] = useState<Record<string, string>>({});
  const [localEvidence, setLocalEvidence] = useState<Record<string, WorkMedia[]>>({});

  const next = useMemo(() => {
    const now = Date.now();
    return bookings
      .filter((b) => b.cleaners.includes(cleanerId))
      .filter((b) => ["Confirmed", "In progress"].includes(b.status))
      .filter((b) => b.status === "In progress" || getStart(b.date, b.time) >= now)
      .sort((a, b) => getStart(a.date, a.time) - getStart(b.date, b.time))[0] ?? null;
  }, [bookings, cleanerId]);

  const isSupervisor = Boolean(next && cleanerId && next.supervisorId === cleanerId);
  const submittedEvidence = useMemo(() => {
    if (!next) return [];
    const all = [...(next.workMedia ?? []), ...(localEvidence[next.id] ?? [])];
    const seen = new Set<string>();
    return all.filter((item) => {
      if (item.uploadedBy !== cleanerId || !item.storagePath || seen.has(item.storagePath)) return false;
      seen.add(item.storagePath);
      return true;
    });
  }, [next, localEvidence, cleanerId]);

  useEffect(() => {
    let active = true;
    async function loadTeam() {
      if (!next?.cleaners?.length) { setTeamNames({}); return; }
      const entries = await Promise.all(next.cleaners.map(async (id) => {
        try {
          const snap = await getDoc(doc(db, "users", id));
          const data = snap.data() ?? {};
          return [id, String(data.name || data.fullName || data.displayName || (id === cleanerId ? "You" : "Team cleaner"))] as const;
        } catch { return [id, id === cleanerId ? "You" : "Team cleaner"] as const; }
      }));
      if (active) setTeamNames(Object.fromEntries(entries));
    }
    void loadTeam();
    return () => { active = false; };
  }, [next?.id, next?.cleaners.join("|"), cleanerId]);

  if (!next) return null;

  const earn = next.total / Math.max(1, next.cleaners.length);
  const team = next.cleaners.map((id) => ({ id, name: teamNames[id] || (id === cleanerId ? "You" : "Team cleaner"), isSupervisor: id === next.supervisorId }));

  async function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length) return;
    if (selected.some((file) => !file.type.startsWith("image/") && !file.type.startsWith("video/"))) { setError("Choose image or video files only."); return; }
    if (selected.length + submittedEvidence.length > 12) { setError("A job can have up to 12 proof photos or videos."); return; }
    if (selected.some((file) => file.size > 100 * 1024 * 1024)) { setError("Each file must be 100 MB or smaller."); return; }
    setBusy("proof"); setError("");
    setProgressText(isMockEvidence ? "Saving proof details… mock mode does not upload the actual files." : "Uploading proof-of-clean files…");
    let uploaded: WorkMedia[] = [];
    try {
      uploaded = await uploadWorkFiles(next.id, cleanerId, selected);
      await saveBookingWorkEvidence(next.id, uploaded);
      setLocalEvidence((current) => ({ ...current, [next.id]: [...(current[next.id] ?? []), ...uploaded] }));
      setProgressText(`${uploaded.length} proof file(s) submitted. You can now mark the clean as complete.`);
    } catch (e) {
      if (uploaded.length) await deleteWorkMedia(uploaded).catch(() => undefined);
      setError(e instanceof Error ? e.message : "Could not submit proof of clean. Please try again.");
      setProgressText("");
    } finally { setBusy(""); }
  }

  async function markComplete() {
    if (!isSupervisor || !submittedEvidence.length || busy) return;
    setBusy("complete"); setError(""); setProgressText("Marking the clean as complete and notifying the customer…");
    try {
      await completeBookingAsSupervisor(next.id);
      setProgressText("Clean marked complete. The customer has been invited to leave a review.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not mark the clean complete.");
      setProgressText("");
    } finally { setBusy(""); }
  }

  return (
    <section id="cleaner-next-job" aria-labelledby="next-job-heading" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B3D22] via-[#16591B] to-[#0E7C3A] p-5 text-white shadow-lg shadow-[#0E7C3A]/15 sm:p-7">
      <div aria-hidden="true" className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/5" />
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7BE08F]">{next.status === "In progress" ? "Your current job" : "Your next confirmed job"}</p>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">{next.status}</span>
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-4 sm:gap-5">
          <div className="min-w-0 flex-1"><h2 id="next-job-heading" className="text-xl font-extrabold sm:text-2xl">{next.serviceName}</h2><p className="mt-1 text-sm text-white/85">{formatDate(next.date)} at {next.time}</p><p className="text-sm text-white/85">{next.zone} · Job {next.reference}</p></div>
          <div className="text-right"><p className="text-xs text-white/70">Your share</p><p className="text-2xl font-extrabold">{money(earn)}</p></div>
        </div>

        {isSupervisor ? <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-violet-200/30 bg-violet-950/25 px-3 py-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-violet-800"><span aria-hidden="true">★</span> YOU ARE THE TEAM SUPERVISOR</span>
          <button type="button" onClick={() => setShowSupervisorInfo(true)} className="inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-black text-[#16591B]">i</span> What is my role?</button>
        </div> : <div className="mt-4 rounded-xl border border-white/15 bg-white/10 px-3 py-3 text-sm text-white/90">Your job is confirmed. Work with your team supervisor and follow the clean plan.</div>}

        <dl className="mt-5 grid gap-3 rounded-xl bg-white/10 p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-white/70">Customer</dt><dd className="font-semibold">{next.customerName}</dd></div>
          <div><dt className="text-xs text-white/70">Property</dt><dd className="font-semibold">{next.propertyName}</dd></div>
          <div><dt className="text-xs text-white/70">Address</dt><dd className="font-semibold">{next.address}</dd></div>
          <div><dt className="text-xs text-white/70">Contact</dt><dd className="font-semibold">{next.customerPhone}</dd></div>
          {next.notes && <div className="sm:col-span-2"><dt className="text-xs text-white/70">Customer notes</dt><dd>{next.notes}</dd></div>}
        </dl>

        <div className="mt-5 rounded-xl bg-white p-4 text-neutral-900 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-extrabold">Cleaning team</h3><p className="mt-0.5 text-xs text-neutral-500">{team.length} team member{team.length === 1 ? "" : "s"} assigned</p></div>{isSupervisor && <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-bold text-violet-800">Team lead</span>}</div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">{team.map((member) => <li key={member.id} className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2"><span className="min-w-0 truncate text-sm font-semibold">{member.name}{member.id === cleanerId ? " (you)" : ""}</span>{member.isSupervisor ? <span className="shrink-0 rounded-full bg-violet-50 px-2 py-1 text-[10px] font-extrabold text-violet-800">SUPERVISOR</span> : <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-1 text-[10px] font-bold text-neutral-600">CLEANER</span>}</li>)}</ul>
          {isSupervisor && <p className="mt-3 rounded-lg bg-[#F1F8F0] px-3 py-2 text-xs leading-relaxed text-neutral-700">Coordinate arrival and task allocation, make sure every assigned cleaner understands their area, check the work together, and submit proof once the property is clean.</p>}
        </div>

        {isSupervisor && <div className="mt-5 rounded-2xl border border-white/20 bg-white p-4 text-neutral-900 shadow-xl sm:p-5">
          <div><h3 className="font-extrabold">Proof of clean</h3><p className="mt-1 text-sm text-neutral-600">Only the assigned supervisor can submit photos or videos. Submit the evidence first; this does not complete the booking.</p></div>
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#0E7C3A]/35 bg-[#F7FCF7] px-4 py-6 text-center transition hover:border-[#0E7C3A] hover:bg-[#F0F9F0]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0E7C3A] shadow-sm"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg></span>
            <span className="mt-2 text-sm font-bold">Choose photos or videos</span><span className="mt-1 text-xs text-neutral-500">Selecting files submits them as proof · Up to 12 files · 100 MB each</span>
            <input type="file" accept="image/*,video/*" multiple disabled={Boolean(busy)} onChange={(event) => { void selectFiles(event); }} className="sr-only" />
          </label>
          {submittedEvidence.length > 0 && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3"><p className="text-sm font-bold text-emerald-800">Proof submitted · {submittedEvidence.length} file(s)</p><ul className="mt-2 space-y-1">{submittedEvidence.map((item) => <li key={item.storagePath} className="truncate text-xs text-emerald-800">{item.type === "video" ? "Video" : "Photo"}: {item.name}</li>)}</ul></div>}
          {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
          {progressText && <p role="status" className="mt-3 text-sm font-medium text-neutral-600">{progressText}</p>}
          <button type="button" onClick={markComplete} disabled={Boolean(busy) || submittedEvidence.length === 0} className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-[#0E7C3A] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#0B6430] disabled:cursor-not-allowed disabled:opacity-50">{busy === "proof" ? "Submitting proof…" : busy === "complete" ? "Completing clean…" : "Mark clean as complete"}</button>
          {!submittedEvidence.length && <p className="mt-2 text-center text-xs text-neutral-500">Submit at least one proof photo or video to enable completion.</p>}
        </div>}
      </div>

      {showSupervisorInfo && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowSupervisorInfo(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="supervisor-info-title" className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-neutral-900 shadow-2xl sm:p-6">
          <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-violet-700">Additional responsibility</p><h3 id="supervisor-info-title" className="mt-1 text-xl font-extrabold">Your role as team supervisor</h3></div><button type="button" onClick={() => setShowSupervisorInfo(false)} aria-label="Close supervisor information" className="rounded-full px-3 py-1 text-xl font-bold text-neutral-500 hover:bg-neutral-100">×</button></div>
          <p className="mt-3 text-sm leading-relaxed text-neutral-600">You are the point person for this cleaning team. You are responsible for coordinating the work and confirming that the clean meets getFitaa's expected standard.</p>
          <ol className="mt-4 space-y-3 text-sm text-neutral-700">
            <li className="flex gap-3"><b className="text-violet-700">1.</b><span><strong>Coordinate the team:</strong> contact the assigned cleaners, confirm arrival, and make sure everyone understands the plan.</span></li>
            <li className="flex gap-3"><b className="text-violet-700">2.</b><span><strong>Organise the work:</strong> divide rooms or cleaning tasks fairly and check progress across the property.</span></li>
            <li className="flex gap-3"><b className="text-violet-700">3.</b><span><strong>Maintain quality:</strong> inspect the completed areas, resolve missed tasks, and raise any customer or safety concerns.</span></li>
            <li className="flex gap-3"><b className="text-violet-700">4.</b><span><strong>Submit proof:</strong> upload clear photos or videos showing the finished work. Only you can submit this evidence.</span></li>
            <li className="flex gap-3"><b className="text-violet-700">5.</b><span><strong>Close the job:</strong> after proof is submitted, mark the clean complete so the customer can be notified to review the service.</span></li>
          </ol>
          <button type="button" onClick={() => setShowSupervisorInfo(false)} className="mt-6 w-full rounded-xl bg-[#0E7C3A] px-4 py-3 text-sm font-bold text-white">Got it</button>
        </section>
      </div>}
    </section>
  );
}

function getStart(date: string, time: string) {
  const match = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return new Date(`${date}T00:00:00`).getTime();
  let hour = Number(match[1]) % 12; if (match[3].toUpperCase() === "PM") hour += 12;
  return new Date(`${date}T${String(hour).padStart(2, "0")}:${match[2]}:00`).getTime();
}
function formatDate(value: string) { const d = new Date(`${value}T12:00:00`); return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GH", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
function formatSize(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }
