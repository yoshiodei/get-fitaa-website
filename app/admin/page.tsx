"use client";

import Link from "next/link";
import { useState } from "react";
import BookingDialog, { type Mode } from "@/components/admin/BookingDialog";
import { AreaLineChart, BarList, ColumnChart, DonutChart } from "@/components/admin/Charts";
import { MONTHLY, ZONES, isCleaner, propertyName, serviceName, SERVICES, todayIso } from "@/components/admin/data";
import { useToast } from "@/components/admin/Hooks";
import { useAdmin } from "@/components/admin/Store";
import { Avatar, Badge, Btn, Card, EmptyState, ICON, LinkBtn, PageHeader, Rating, StatCard, fmtDate, money } from "@/components/admin/Ui";

const pct = (a: number, b: number) => Math.round(((a - b) / b) * 100);

export default function AdminOverview() {
  const { bookings, employees, applications, reviews, payouts, customers } = useAdmin();
  const { toast, show } = useToast();
  const [dialog, setDialog] = useState<{ id: string; mode: Mode } | null>(null);

  const last = MONTHLY[MONTHLY.length - 1];
  const prev = MONTHLY[MONTHLY.length - 2];
  const currentDate = todayIso();
  const pending = bookings.filter((b) => b.status === "Pending" && b.date >= currentDate).sort((a, b) => a.date.localeCompare(b.date));
  const today = bookings.filter((b) => b.date === currentDate && !["Declined", "Cancelled"].includes(b.status));
  const activeCleaners = employees.filter((e) => isCleaner(e) && e.status === "Active").length;
  const published = reviews.filter((r) => r.status === "Published");
  const avgRating = published.reduce((s, r) => s + r.rating, 0) / (published.length || 1);
  const decided = bookings.filter((b) => ["Completed", "Incomplete", "Cancelled", "Declined"].includes(b.status));
  const completion = Math.round((decided.filter((b) => b.status === "Completed").length / (decided.length || 1)) * 100);
  const pendingPayouts = payouts.filter((p) => p.status === "Pending").reduce((s, p) => s + p.amount, 0);
  const newCustomers = customers.filter((c) => c.joined >= "2026-10-01").length || last.customers - prev.customers;

  const statusColors: Record<string, string> = { Pending: "#F59E0B", Confirmed: "#0EA5E9", "In progress": "#8B5CF6", Completed: "#0E7C3A", Incomplete: "#8B5CF6", Declined: "#EF4444", Cancelled: "#9CA3AF" };
  const statusData = Object.keys(statusColors).map((s) => ({ label: s, value: bookings.filter((b) => b.status === s).length, color: statusColors[s] })).filter((d) => d.value > 0);

  const byService = SERVICES.map((s) => ({ label: s.name, value: bookings.filter((b) => b.service === s.id && b.status !== "Declined").length }));
  const byZone = ZONES.map((z) => ({ label: z, value: bookings.filter((b) => b.zone === z && b.status !== "Declined").length })).sort((a, b) => b.value - a.value);

  const topCleaners = employees.filter((e) => isCleaner(e) && e.status === "Active").sort((a, b) => b.rating * 100 + b.jobs / 10 - (a.rating * 100 + a.jobs / 10)).slice(0, 5);

  const alerts = [
    { n: pending.length, text: "booking requests waiting for a decision", href: "/admin/calendar" },
    { n: applications.filter((a) => a.status === "New").length, text: "new job applications to review", href: "/admin/applications" },
    { n: employees.filter((e) => e.docs !== "Verified" && isCleaner(e)).length, text: "cleaners with documents expiring or missing", href: "/admin/cleaners" },
    { n: bookings.filter((b) => b.status === "Confirmed" && b.payment === "Unpaid").length, text: "confirmed bookings not yet paid", href: "/admin/payments" },
    { n: reviews.filter((r) => r.status === "Pending").length, text: "reviews waiting for moderation", href: "/admin/reviews" },
    { n: bookings.filter((b) => b.status === "Confirmed" && b.cleaners.length < b.cleanersCount && b.date >= currentDate).length, text: "upcoming bookings missing cleaners", href: "/admin/bookings" },
  ].filter((a) => a.n > 0);

  return (
    <>
      <PageHeader title="Overview" description={`Today is ${fmtDate(currentDate)}. Here is how getFitaa is doing.`} actions={<LinkBtn href="/admin/calendar" variant="primary">Open calendar</LinkBtn>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue this month" value={money(last.revenue)} note={`${pct(last.revenue, prev.revenue) >= 0 ? "+" : ""}${pct(last.revenue, prev.revenue)}% vs last month`} icon={ICON.wallet} />
        <StatCard label="Bookings this month" value={String(last.bookings)} note={`${pct(last.bookings, prev.bookings) >= 0 ? "+" : ""}${pct(last.bookings, prev.bookings)}% vs last month`} icon={ICON.calendar} />
        <StatCard label="Pending requests" value={String(pending.length)} note={pending.length ? "Needs your decision" : "All caught up"} noteTone={pending.length ? "down" : "up"} icon={ICON.inbox} />
        <StatCard label="New customers" value={String(newCustomers)} note={`${customers.length} customers in total`} noteTone="neutral" icon={ICON.users} />
        <StatCard label="Active cleaners" value={String(activeCleaners)} note={`${employees.filter((e) => e.status === "On leave").length} on leave`} noteTone="neutral" icon={ICON.shield} />
        <StatCard label="Average rating" value={avgRating.toFixed(1)} note={`${published.length} published reviews`} noteTone="neutral" icon={ICON.star} />
        <StatCard label="Completion rate" value={`${completion}%`} note="Completed vs cancelled or declined" noteTone="neutral" icon={ICON.check} />
        <StatCard label="Payouts due" value={money(pendingPayouts)} note="Owed to cleaners" noteTone="neutral" icon={ICON.clock} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Revenue by month" className="xl:col-span-2"><AreaLineChart name="Revenue" data={MONTHLY.map((m) => ({ label: m.label, value: m.revenue }))} format={money} /></Card>
        <Card title="Booking status"><DonutChart name="Booking status" data={statusData} centerLabel="bookings" /></Card>
        <Card title="Bookings per month" className="xl:col-span-2"><ColumnChart name="Bookings" data={MONTHLY.map((m) => ({ label: m.label, value: m.bookings }))} /></Card>
        <Card title="Needs your attention">
          {alerts.length === 0 ? <EmptyState text="Nothing needs attention right now." /> : (
            <ul className="space-y-2">
              {alerts.map((a) => (
                <li key={a.text}>
                  <Link href={a.href} className="flex items-center gap-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]">
                    <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-amber-500 px-2 text-xs font-bold"><span className="text-white">{a.n}</span></span>
                    <span className="text-amber-950">{a.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Bookings by service"><BarList items={byService} /></Card>
        <Card title="Bookings by area"><BarList items={byZone} /></Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title={`Pending requests (${pending.length})`} action={<LinkBtn href="/admin/calendar" size="sm">View all</LinkBtn>} className="xl:col-span-2">
          {pending.length === 0 ? <EmptyState text="No pending requests." /> : (
            <ul className="divide-y divide-neutral-100">
              {pending.slice(0, 5).map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-neutral-900">{b.customer} <span className="font-normal text-neutral-500">• {b.id}</span></p>
                    <p className="text-xs text-neutral-600">{serviceName(b.service)} • {propertyName(b.property)} • {fmtDate(b.date)}, {b.time}</p>
                  </div>
                  <span className="text-sm font-bold text-neutral-900">{money(b.price)}</span>
                  <div className="flex gap-2">
                    <Btn size="sm" onClick={() => setDialog({ id: b.id, mode: "accept" })}>{b.invitedCleanerIds.length ? "Manage invitations" : "Accept & invite"}</Btn>
                    <Btn size="sm" variant="danger" onClick={() => setDialog({ id: b.id, mode: "decline" })}>Decline</Btn>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Top cleaners">
          <ul className="space-y-3">
            {topCleaners.map((c) => (
              <li key={c.id} className="flex items-center gap-3">
                <Avatar name={c.name} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-neutral-900">{c.name}</p><p className="text-xs text-neutral-500">{c.jobs} jobs • {c.onTime}% on time</p></div>
                <Rating value={c.rating} />
              </li>
            ))}
          </ul>
          <div className="mt-4"><LinkBtn href="/admin/cleaners" size="sm">See all cleaners</LinkBtn></div>
        </Card>
      </div>

      <Card title={`Today's schedule (${today.length})`} className="mt-6">
        {today.length === 0 ? <EmptyState text="No jobs today." /> : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {today.map((b) => (
              <li key={b.id} className="rounded-xl border border-neutral-200 p-3">
                <div className="flex items-start justify-between gap-2"><p className="text-sm font-bold text-neutral-900">{b.time} • {b.customer}</p><Badge>{b.status}</Badge></div>
                <p className="mt-1 text-xs text-neutral-600">{serviceName(b.service)} • {b.zone}</p>
                <Btn size="sm" variant="ghost" className="mt-2" onClick={() => setDialog({ id: b.id, mode: "view" })}>Details</Btn>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <BookingDialog bookingId={dialog?.id ?? null} mode={dialog?.mode} onClose={() => setDialog(null)} onDone={show} />
      {toast}
    </>
  );
}