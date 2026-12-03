"use client";

import { useState, type FormEvent } from "react";
import { Notice, SectionCard, inputClass, primaryBtn } from "@/components/profile/Ui";
import { CLEANER, DAYS, DEFAULT_WEEK, ZONES, type DayKey } from "./data";
import { Badge } from "./Shared";

const chipBase =
  "flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-center text-sm font-semibold transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0E7C3A] peer-focus-visible:ring-offset-2";

type TimeOff = { id: string; from: string; to: string; reason: string; status: string };

export default function Availability() {
  const [week, setWeek] = useState(DEFAULT_WEEK);
  const [areas, setAreas] = useState<string[]>(CLEANER.areas);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [off, setOff] = useState({ from: "", to: "", reason: "Personal" });
  const [offError, setOffError] = useState("");
  const [timeOff, setTimeOff] = useState<TimeOff[]>([
    { id: "t1", from: "2026-12-23", to: "2026-12-28", reason: "Family", status: "Approved" },
  ]);

  const toggleSlot = (d: DayKey, slot: "morning" | "afternoon") => {
    setWeek((w) => ({ ...w, [d]: { ...w[d], [slot]: !w[d][slot] } }));
    setSaved(false);
  };
  const toggleArea = (z: string) => {
    setAreas((a) => (a.includes(z) ? a.filter((x) => x !== z) : [...a, z]));
    setSaved(false);
  };

  async function save() {
    setSaving(true);
    // TODO: save availability and areas to your API
    await new Promise((r) => setTimeout(r, 700));
    setSaving(false);
    setSaved(true);
  }

  function requestOff(e: FormEvent) {
    e.preventDefault();
    if (!off.from || !off.to) return setOffError("Choose both a start and an end date.");
    if (off.to < off.from) return setOffError("The end date cannot be before the start date.");
    setOffError("");
    // TODO: send the time-off request to your API
    setTimeOff((l) => [{ id: `t${Date.now()}`, ...off, status: "Pending" }, ...l]);
    setOff({ from: "", to: "", reason: "Personal" });
  }

  return (
    <SectionCard title="Availability" description="Tell us when you can work so we assign you the right jobs.">
      {saved && <div className="mb-4"><Notice>Your availability has been saved.</Notice></div>}

      <h3 className="text-sm font-bold text-neutral-900">Weekly schedule</h3>
      <ul className="mt-3 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
        {DAYS.map((d) => (
          <li key={d} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-12 text-sm font-bold text-neutral-900">{d}</span>
            <div className="grid flex-1 grid-cols-2 gap-2">
              {(["morning", "afternoon"] as const).map((slot) => {
                const on = week[d][slot];
                return (
                  <label key={slot}>
                    <input type="checkbox" checked={on} onChange={() => toggleSlot(d, slot)} className="peer sr-only" />
                    <span className={`${chipBase} ${on ? "border-[#0E7C3A] bg-[#0E7C3A]" : "border-neutral-300 bg-white hover:border-[#0E7C3A]"}`}>
                      <span className={on ? "text-white" : "text-neutral-600"}>
                        {slot === "morning" ? "Morning (8-12)" : "Afternoon (12-5)"}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </li>
        ))}
      </ul>

      <h3 className="mt-7 text-sm font-bold text-neutral-900">Areas you can work in</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        {ZONES.map((z) => {
          const on = areas.includes(z);
          return (
            <label key={z}>
              <input type="checkbox" checked={on} onChange={() => toggleArea(z)} className="peer sr-only" />
              <span className={`${chipBase} px-4 ${on ? "border-[#0E7C3A] bg-[#0E7C3A]" : "border-neutral-300 bg-white hover:border-[#0E7C3A]"}`}>
                <span className={on ? "text-white" : "text-neutral-700"}>{z}</span>
              </span>
            </label>
          );
        })}
      </div>

      <button type="button" onClick={save} disabled={saving} className={`${primaryBtn} mt-6`}>
        <span className="text-white">{saving ? "Saving..." : "Save availability"}</span>
      </button>

      {/* Time off */}
      <div className="mt-8 border-t border-neutral-200 pt-7">
        <h3 className="text-sm font-bold text-neutral-900">Request time off</h3>
        <form onSubmit={requestOff} noValidate className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="off-from" className="mb-1.5 block text-sm font-semibold text-neutral-800">From</label>
            <input id="off-from" type="date" value={off.from} onChange={(e) => setOff((o) => ({ ...o, from: e.target.value }))} className={inputClass} />
          </div>
          <div>
            <label htmlFor="off-to" className="mb-1.5 block text-sm font-semibold text-neutral-800">To</label>
            <input id="off-to" type="date" value={off.to} onChange={(e) => setOff((o) => ({ ...o, to: e.target.value }))} className={inputClass} />
          </div>
          <div>
            <label htmlFor="off-reason" className="mb-1.5 block text-sm font-semibold text-neutral-800">Reason</label>
            <select id="off-reason" value={off.reason} onChange={(e) => setOff((o) => ({ ...o, reason: e.target.value }))} className={inputClass}>
              {["Personal", "Family", "Health", "Travel", "Other"].map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
          {offError && <p className="text-xs font-medium text-red-600 sm:col-span-3">{offError}</p>}
          <div className="sm:col-span-3">
            <button type="submit" className={primaryBtn}><span className="text-white">Send request</span></button>
          </div>
        </form>

        {timeOff.length > 0 && (
          <ul className="mt-5 space-y-2">
            {timeOff.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F7FCF7] px-4 py-3 text-sm">
                <span className="font-semibold text-neutral-800">{t.from} to {t.to}</span>
                <span className="text-neutral-600">{t.reason}</span>
                <Badge>{t.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}