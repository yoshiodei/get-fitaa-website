"use client";

import { useMemo } from "react";
import { useAdmin } from "@/components/admin/Store";
import { PageHeader, EmptyState } from "@/components/admin/Ui";

function localTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function timeToMinutes(value: string) {
  const match = /^([0-9]{1,2}):([0-9]{2})\s*(AM|PM)$/i.exec(value.trim());
  if (!match) return Number.MAX_SAFE_INTEGER;
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hour += 12;
  return hour * 60 + Number(match[2]);
}

export default function TodaysSchedulePage() {
  const { bookings } = useAdmin();
  const today = localTodayIso();

  const scheduled = useMemo(
    () => bookings
      .filter((booking) => booking.date === today && booking.status === "Confirmed")
      .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time)),
    [bookings, today],
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Today's Schedule" description="Confirmed cleaning bookings scheduled for today, arranged by start time." />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-neutral-500">Today's confirmed cleans</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0E7C3A]">{scheduled.length}</p>
        </div>
        <p className="rounded-full bg-green-100 px-3 py-1.5 text-xs font-bold text-green-800">{today}</p>
      </div>

      {scheduled.length === 0 ? (
        <EmptyState text="There are no confirmed bookings scheduled for today." />
      ) : (
        <div className="space-y-3">
          {scheduled.map((booking, index) => (
            <article key={booking.id} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 min-w-10 items-center justify-center rounded-xl bg-[#EAF7EC] px-2 text-sm font-extrabold text-[#0E7C3A]">{index + 1}</span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-[#0E7C3A]">{booking.id}</p>
                    <h2 className="mt-1 text-lg font-bold text-neutral-900">{booking.service} · {booking.property}</h2>
                    <p className="mt-1 text-sm font-semibold text-neutral-700">{booking.time}</p>
                  </div>
                </div>
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">Confirmed</span>
              </div>

              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-neutral-50 p-3">
                  <p className="font-semibold text-neutral-900">Customer</p>
                  <p className="mt-1 text-neutral-600">{booking.customer || "—"}</p>
                  <p className="text-neutral-600">{booking.phone || "—"}</p>
                </div>
                <div className="rounded-xl bg-neutral-50 p-3">
                  <p className="font-semibold text-neutral-900">Location</p>
                  <p className="mt-1 text-neutral-600">{booking.address || "—"}</p>
                  <p className="text-neutral-600">{booking.zone || "—"}</p>
                </div>
              </div>

              {booking.notes && <p className="mt-3 rounded-lg bg-[#F7FCF7] p-3 text-sm text-neutral-700"><span className="font-semibold">Customer note:</span> {booking.notes}</p>}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4">
                <p className="text-lg font-extrabold text-[#0E7C3A]">₵ {Number(booking.price || 0).toLocaleString("en-GH")}</p>
                <p className="text-xs text-neutral-500">Payment: {booking.payment || "—"} · Cleaners assigned: {booking.cleanersCount || 0}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
