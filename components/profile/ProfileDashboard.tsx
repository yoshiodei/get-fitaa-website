"use client";

import Link from "next/link";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLogout } from "@/components/auth/useLogout";
import { findNextClean, isUpcoming, type BookingRecord } from "@/lib/firebase/bookings";
import { useMyAddresses } from "@/lib/firebase/useAddresses";
import { useMyBookings } from "@/lib/firebase/useBookings";
import { formatBookingDate, money } from "./format";
import Addresses from "./Addresses";
import Bookings from "./Bookings";
import Notifications from "./Notifications";
import ProfileDetails, { initials } from "./Profiledetail";
import RateApp from "./Rateapp";
import Security from "./Security";

const ic = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

function JumpLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={`#${to}`}
      onClick={(e: MouseEvent) => {
        e.preventDefault();
        jump(to);
      }}
      className={className}
    >
      {children}
    </a>
  );
}

const NAV = [
  { id: "bookings", label: "My bookings", icon: <svg {...ic}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg> },
  { id: "addresses", label: "Saved addresses", icon: <svg {...ic}><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg> },
  { id: "feedback", label: "Rate getFitaa", icon: <svg {...ic}><path d="m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9L12 2.5Z" /></svg> },
  { id: "settings", label: "Settings & security", icon: <svg {...ic}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg> },
];

/* ---------- Next clean hero card ---------- */
const STEPS = ["Booked", "Confirmed", "Cleaner assigned", "Completed"];

function NextClean({ bookings, loading }: { bookings: BookingRecord[]; loading: boolean }) {
  const next = findNextClean(bookings);

  if (loading) {
    return (
      <section aria-label="Your next clean" className="rounded-2xl border border-neutral-200 bg-white p-8 text-center">
        <p role="status" className="text-sm text-neutral-500">Loading your next clean...</p>
      </section>
    );
  }

  if (!next) {
    return (
      <section aria-label="Your next clean" className="rounded-2xl border border-dashed border-[#0E7C3A]/40 bg-white p-8 text-center">
        <h2 className="text-lg font-extrabold text-neutral-900">You have no upcoming cleans.</h2>
        <p className="mt-1 text-sm text-neutral-600">Book your next clean in a few easy steps.</p>
        <Link href="/book" className="mt-4 inline-flex rounded-lg bg-[#0E7C3A] px-5 py-2.5 text-sm font-semibold hover:bg-[#0B6430]"><span className="text-white">Book a Clean</span></Link>
      </section>
    );
  }

  const date = formatBookingDate(next.date);
  // Booked is always done. The others follow what has actually happened to the booking.
  const confirmed = next.status === "Confirmed" || next.status === "In progress";
  const done = 1 + (confirmed ? 1 : 0) + (confirmed && next.cleaners.length > 0 ? 1 : 0);

  return (
    <section aria-labelledby="next-heading" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B3D22] via-[#16591B] to-[#0E7C3A] p-5 text-white shadow-lg shadow-[#0E7C3A]/15 sm:p-7">
      <div aria-hidden="true" className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/5" />

      <div className="relative">
        <p className="text-xs font-bold uppercase tracking-wider text-[#7BE08F]">Your next clean</p>

        <div className="mt-4 flex flex-wrap items-center gap-4 sm:gap-5">
          <div aria-hidden="true" className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-white text-[#0B3D22]">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#0E7C3A]">{date.month}</span>
            <span className="text-3xl font-extrabold leading-none">{date.day}</span>
            <span className="text-[11px] text-neutral-500">{date.weekday}</span>
          </div>

          <div className="min-w-0 flex-1">
            <h2 id="next-heading" className="text-xl font-extrabold sm:text-2xl">{next.serviceName}</h2>
            <p className="mt-1 text-sm text-white/85">{date.long} at {next.time}</p>
            <p className="text-sm text-white/85">{next.propertyName} • {next.zone} • Ref {next.reference}</p>
          </div>

          <div className="text-right">
            <p className="text-xs text-white/70">Estimated total</p>
            <p className="text-2xl font-extrabold">{money(next.total)}</p>
          </div>
        </div>

        {next.status === "Pending" && (
          <p className="mt-5 rounded-lg bg-white/15 px-4 py-2.5 text-sm font-semibold">Waiting for us to confirm your booking. We will let you know soon.</p>
        )}

        {/* Progress tracker */}
        <ol className="mt-6 grid grid-cols-4" aria-label="Booking progress">
          {STEPS.map((label, i) => {
            const complete = i < done;
            return (
              <li key={label} className="relative flex flex-col items-center text-center">
                {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-4 h-0.5 w-full ${i < done ? "bg-white" : "bg-white/25"}`} />}
                <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${complete ? "bg-white text-[#0E7C3A]" : "border-2 border-white/40 bg-[#16591B] text-white/70"}`}>
                  {complete ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg> : i + 1}
                </span>
                <span className={`mt-2 text-[11px] leading-tight sm:text-xs ${complete ? "font-semibold text-white" : "text-white/70"}`}>{label}</span>
                <span className="sr-only">{complete ? "(done)" : "(pending)"}</span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 flex flex-wrap gap-3">
          <JumpLink to="bookings" className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-sm font-bold transition-colors hover:bg-[#D9F7D5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#16591B]">
            <span className="text-[#0B3D22]">Manage booking</span>
          </JumpLink>
          <Link href="/faq" className="inline-flex items-center justify-center rounded-lg border-2 border-white/60 px-5 py-2.5 text-sm font-bold transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#16591B]">
            <span className="text-white">Need help?</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ---------- Page ---------- */
export default function ProfileDashboard() {
  const logOut = useLogout();
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const [application, setApplication] = useState<Record<string, unknown> | null>(null);
  const [applicationLoading, setApplicationLoading] = useState(true);
  const [reapplyLoading, setReapplyLoading] = useState(false);
  const [applicationError, setApplicationError] = useState("");

  useEffect(() => {
    if (!user?.uid) {
      setApplication(null);
      setApplicationLoading(false);
      return;
    }
    setApplicationLoading(true);
    return onSnapshot(doc(db, "cleanerApplications", user.uid), (snap) => {
      setApplication(snap.exists() ? snap.data() as Record<string, unknown> : null);
      setApplicationLoading(false);
    }, (error) => {
      console.error("Could not load cleaner application:", error);
      setApplicationError("We couldn't load your cleaner application status.");
      setApplicationLoading(false);
    });
  }, [user?.uid]);

  useEffect(() => {
    if (profile?.role === "cleaner") router.replace("/cleaner/profile");
  }, [profile?.role, router]);

  async function reapply() {
    if (!user?.uid) return;
    setApplicationError("");
    setReapplyLoading(true);
    try {
      const notificationRef = doc(collection(db, "adminNotifications"));
      await runTransaction(db, async (tx) => {
        const ref = doc(db, "cleanerApplications", user.uid);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error("Application record not found.");
        const data = snap.data();
        if (data.status !== "declined") throw new Error("This application cannot be resubmitted yet.");
        const appliedAt = data.appliedAt?.toDate?.() as Date | undefined;
        if (!appliedAt || Date.now() < appliedAt.getTime() + 14 * 24 * 60 * 60 * 1000) {
          throw new Error("You can reapply 14 days after your application date.");
        }
        const applicantName = typeof data.fullName === "string" ? data.fullName : profile?.name ?? "getFitaa member";
        tx.update(ref, { status: "pending", declineNote: "", appliedAt: serverTimestamp(), updatedAt: serverTimestamp() });
        tx.set(notificationRef, {
          type: "cleaner_application",
          title: "Cleaner application resubmitted",
          message: `${applicantName} has resubmitted their application to join the getFitaa cleaning crew.`,
          applicantUid: user.uid,
          applicationId: user.uid,
          applicantName,
          applicantEmail: typeof data.email === "string" ? data.email : profile?.email ?? "",
          applicantPhone: typeof data.phone === "string" ? data.phone : profile?.phone ?? "",
          area: typeof data.area === "string" ? data.area : "",
          status: "unread",
          isRead: false,
          createdAt: serverTimestamp(),
          readAt: null,
          link: `/admin/applications?applicationId=${encodeURIComponent(user.uid)}`,
        });
      });
    } catch (error) {
      setApplicationError(error instanceof Error ? error.message : "Could not resubmit your application.");
    } finally {
      setReapplyLoading(false);
    }
  }

  const applicationStatus = typeof application?.status === "string" ? application.status : "";
  const isApplicant = profile?.role !== "cleaner" && ["pending", "declined", "approved"].includes(applicationStatus);

  useEffect(() => {
    if (applicationStatus === "approved" && profile?.role !== "cleaner") {
      void refreshProfile();
    }
  }, [applicationStatus, profile?.role, refreshProfile]);
  const appliedAt = application?.appliedAt && typeof (application.appliedAt as { toDate?: unknown }).toDate === "function"
    ? (application.appliedAt as { toDate: () => Date }).toDate() : null;
  const reapplyAt = appliedAt ? new Date(appliedAt.getTime() + 14 * 24 * 60 * 60 * 1000) : null;
  const canReapply = applicationStatus === "declined" && !!reapplyAt && Date.now() >= reapplyAt.getTime();

  // Everything below comes from Firebase.
  const me = {
    name: profile?.name ?? "",
    email: profile?.email ?? "",
    phone: profile?.phone || "Not added yet",
    memberSince: profile?.createdAt ? profile.createdAt.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "Recently",
  };
  const name = me.name;

  const { bookings, loading: bookingsLoading, error: bookingsError } = useMyBookings();
  const { addresses, loading: addressesLoading, error: addressesError } = useMyAddresses();
  const home = addresses.find((a) => a.isDefault) ?? addresses[0]; // the default address (or the first one)

  const upcomingCount = bookings.filter(isUpcoming).length;
  const completedCount = bookings.filter((b) => b.status === "Completed").length;

  const STATS: { icon: ReactNode; value: string; label: string }[] = [
    { icon: <svg {...ic}><circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" /></svg>, value: String(completedCount), label: "Cleans done" },
    { icon: <svg {...ic}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>, value: String(upcomingCount), label: "Upcoming" },
    { icon: <svg {...ic}><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>, value: String(addresses.length), label: "Saved addresses" },
    { icon: <svg {...ic}><path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>, value: me.memberSince.split(" ").pop() ?? "", label: "Member since" },
  ];

  const chip =
    "group inline-flex shrink-0 items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-[#0E7C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]";

  return (
    <div className="bg-[#F4F8F4] px-3 py-5 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-6xl">
        {/* ---------- Header: cover, avatar, stats ---------- */}
        <section aria-labelledby="profile-heading" className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm shadow-black/5">
          <div className="relative h-32 overflow-hidden bg-gradient-to-r from-[#16591B] via-[#0E7C3A] to-[#17B917] sm:h-44">
            <div aria-hidden="true" className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div aria-hidden="true" className="absolute bottom-[-4rem] left-1/3 h-48 w-48 rounded-full bg-white/10" />
            <div aria-hidden="true" className="absolute inset-0 opacity-20 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:18px_18px]" />
          </div>

          <div className="px-4 pb-6 sm:px-8">
            {/* Only the avatar overlaps the green cover. The name, email and buttons all sit below it. */}
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_auto]">
              <div className="relative z-10 -mt-14 w-fit sm:-mt-16">
                <span aria-hidden="true" className="flex h-28 w-28 items-center justify-center rounded-full bg-[#0B3D22] text-4xl font-extrabold text-white ring-4 ring-white sm:h-32 sm:w-32 sm:text-5xl">
                  {initials(name) || "?"}
                </span>
              </div>

              <div className="min-w-0 sm:pt-3">
                <div className="flex items-center gap-2">
                  <h1 id="profile-heading" className="truncate text-2xl font-extrabold text-neutral-900 sm:text-3xl">{name}</h1>
                  <span className="shrink-0 text-[#0E7C3A]" title="Verified account">
                    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.4 2 3.1-.3 1 3 2.7 1.6-.8 3 .8 3-2.7 1.6-1 3-3.1-.3L12 22l-2.4-2-3.1.3-1-3L2.8 15.7l.8-3-.8-3 2.7-1.6 1-3 3.1.3L12 2Z" /><path d="m8.5 12.2 2.3 2.3 4.7-4.8" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    <span className="sr-only">Verified account</span>
                  </span>
                </div>
                <p className="mt-0.5 break-all text-sm text-neutral-600">{me.email}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-neutral-500">
                  {home && (
                    <span className="flex items-center gap-1.5">
                      <svg {...ic} width={15} height={15}><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                      {home.zone}
                    </span>
                  )}
                  
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:flex lg:col-span-1 lg:pt-3">
                <Link href="/book" className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0E7C3A] px-5 py-3 text-sm font-semibold transition-colors hover:bg-[#0B6430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] focus-visible:ring-offset-2">
                  <span className="text-white">Book a Clean</span>
                </Link>
                <JumpLink to="settings" className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-neutral-300 bg-white px-5 py-3 text-sm font-semibold transition-colors hover:border-[#0E7C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] focus-visible:ring-offset-2">
                  <span className="text-neutral-800 group-hover:text-[#0E7C3A]">Edit profile</span>
                </JumpLink>
              </div>
            </div>

            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {STATS.map((s) => (
                <li key={s.label} className="flex items-center gap-3 rounded-xl bg-[#F1F8F0] p-3.5">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0E7C3A] shadow-sm">{s.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-lg font-extrabold leading-tight text-neutral-900">{s.value}</span>
                    <span className="block truncate text-xs text-neutral-600">{s.label}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Quick links: chips on small screens (the sidebar card is for large screens) */}
        <nav aria-label="Jump to a section" className="-mx-3 mt-4 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden">
          {NAV.map((n) => (
            <JumpLink key={n.id} to={n.id} className={chip}>
              <span className="text-[#0E7C3A]">{n.icon}</span>
              <span className="text-neutral-700 group-hover:text-[#0E7C3A]">{n.label}</span>
            </JumpLink>
          ))}
        </nav>

        {/* ---------- Content ---------- */}
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="min-w-0 space-y-6">
            {!applicationLoading && isApplicant && (
              <section aria-labelledby="cleaner-application-heading" className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${applicationStatus === "pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>
                    {applicationStatus === "pending" ? "…" : "!"}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#0E7C3A]">Cleaner application</p>
                    <h2 id="cleaner-application-heading" className="mt-1 text-xl font-extrabold text-neutral-900">
                      {applicationStatus === "pending" ? "Your application is under review" : applicationStatus === "declined" ? "Your application was not approved" : "Your application has been approved"}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-neutral-600">
                      {applicationStatus === "pending" ? "Our team is reviewing your details. We’ll update this card when a decision is made." : applicationStatus === "declined" ? "Thank you for applying to join the getFitaa cleaning crew. Please review the note from our admin below." : "Your hiring request has been approved. We’re updating your account to the cleaner dashboard now."}
                    </p>
                    {applicationStatus === "declined" && (
                      <div className="mt-4 rounded-xl bg-red-50 p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-red-700">Note from the admin</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-red-900">{typeof application?.declineNote === "string" && application.declineNote.trim() ? application.declineNote : "No additional note was provided."}</p>
                      </div>
                    )}
                    {applicationStatus === "declined" && (
                      <div className="mt-5">
                        <button type="button" onClick={reapply} disabled={!canReapply || reapplyLoading} className="rounded-lg bg-[#0E7C3A] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0B6430] disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600">
                          {reapplyLoading ? "Submitting…" : "Reapply to join the crew"}
                        </button>
                        {!canReapply && reapplyAt && <p className="mt-2 text-xs text-neutral-600">You can reapply from {reapplyAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} (14 days after your application).</p>}
                      </div>
                    )}
                    {applicationError && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{applicationError}</p>}
                  </div>
                </div>
              </section>
            )}
            <NextClean bookings={bookings} loading={bookingsLoading} />
            <section id="bookings" className="scroll-mt-24"><Bookings bookings={bookings} loading={bookingsLoading} error={bookingsError} /></section>
            <section id="addresses" className="scroll-mt-24"><Addresses addresses={addresses} loading={addressesLoading} error={addressesError} /></section>
            <section id="feedback" className="scroll-mt-24"><RateApp /></section>
            <section id="settings" className="scroll-mt-24 space-y-6">
              <ProfileDetails />
              <Notifications />
              <Security />
            </section>

            <button type="button" onClick={logOut} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-red-200 bg-white px-5 py-3 text-sm font-semibold hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 lg:hidden">
              <svg {...ic} width={18} height={18}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
              <span className="text-red-600">Log out</span>
            </button>
          </div>

          {/* ---------- Sidebar ---------- */}
          <aside className="space-y-6" aria-label="Account summary">
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm shadow-black/5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-neutral-900">Account</h2>
                <JumpLink to="settings" className="rounded text-sm font-semibold text-[#0E7C3A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]">Edit</JumpLink>
              </div>
              <ul className="mt-4 space-y-4 text-sm">
                {[
                  { icon: <svg {...ic} width={18} height={18}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>, label: "Email", value: me.email },
                  { icon: <svg {...ic} width={18} height={18}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" /></svg>, label: "Phone", value: me.phone },
                  { icon: <svg {...ic} width={18} height={18}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>, label: "Member since", value: me.memberSince },
                ].map((r) => (
                  <li key={r.label} className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E3F4E8] text-[#0E7C3A]">{r.icon}</span>
                    <span className="min-w-0">
                      <span className="block text-xs text-neutral-500">{r.label}</span>
                      <span className="block truncate font-semibold text-neutral-900">{r.value}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="hidden lg:sticky lg:top-24 lg:block">
              <nav aria-label="Account sections" className="rounded-2xl border border-neutral-200 bg-white p-2 shadow-sm shadow-black/5">
                {NAV.map((n) => (
                  <JumpLink key={n.id} to={n.id} className="group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors hover:bg-[#F1F8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]">
                    <span className="text-[#0E7C3A]">{n.icon}</span>
                    <span className="text-neutral-700 group-hover:text-[#0E7C3A]">{n.label}</span>
                    <svg {...ic} width={16} height={16} className="ml-auto text-neutral-300 group-hover:text-[#0E7C3A]"><path d="m9 6 6 6-6 6" /></svg>
                  </JumpLink>
                ))}
                <Link href="/faq" className="group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors hover:bg-[#F1F8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]">
                  <span className="text-[#0E7C3A]"><svg {...ic}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .900-1 1.7M12 17h.01" /></svg></span>
                  <span className="text-neutral-700 group-hover:text-[#0E7C3A]">Help & FAQs</span>
                  <svg {...ic} width={16} height={16} className="ml-auto text-neutral-300 group-hover:text-[#0E7C3A]"><path d="m9 6 6 6-6 6" /></svg>
                </Link>
                <button type="button" onClick={logOut} className="mt-1 flex w-full items-center gap-3 rounded-xl border-t border-neutral-100 px-3 py-3 text-left text-sm font-semibold transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
                  <svg {...ic}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
                  <span className="text-red-600">Log out</span>
                </button>
              </nav>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}