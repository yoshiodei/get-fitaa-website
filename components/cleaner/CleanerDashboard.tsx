"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLogout } from "@/components/auth/useLogout";
import { db } from "@/lib/firebase/client";
import type { BookingRecord } from "@/lib/firebase/bookings";
import { toBooking } from "@/lib/firebase/bookings";
import Jobs from "./Jobs";
import CleanerReviews from "./CleanerReviews";
import NextJob from "./NextJob";
import Settings from "./Settings";
import { ic, money } from "./Shared";

const SECTIONS = [
  { id: "cleaner-next-job", label: "Next clean", icon: <svg {...ic}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg> },
  { id: "jobs", label: "My jobs", icon: <svg {...ic}><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/></svg> },
  { id: "cleaner-reviews", label: "Customer reviews", icon: <svg {...ic}><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/></svg> },
  { id: "cleaner-address", label: "Cleaner address", icon: <svg {...ic}><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg> },
  { id: "cleaner-payment", label: "Payment method", icon: <svg {...ic}><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/></svg> },
  { id: "cleaner-personal", label: "Personal details", icon: <svg {...ic}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg> },
  { id: "cleaner-photo", label: "Profile photo", icon: <svg {...ic}><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="m5 8 2-2"/></svg> },
  { id: "cleaner-password", label: "Change password", icon: <svg {...ic}><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> },
  { id: "cleaner-delete-account", label: "Delete account", icon: <svg {...ic}><path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/></svg> },
];

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function JumpLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return <a href={`#${to}`} onClick={(event) => { event.preventDefault(); document.getElementById(to)?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className={className}>{children}</a>;
}

export default function CleanerDashboard() {
  const { user, profile } = useAuth();
  const logOut = useLogout();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [received, setReceived] = useState(0);
  const [photoUrl, setPhotoUrl] = useState(profile?.profilePhotoUrl ?? "");
  const [area, setArea] = useState("");
  const [profileData, setProfileData] = useState<Record<string, unknown>>({});

  useEffect(() => {
    if (!user) return;
    const stopUser = onSnapshot(doc(db, "users", user.uid), (snap) => {
      const data = snap.data() ?? {};
      setProfileData(data);
      setPhotoUrl(String(data.profilePhotoUrl || user.photoURL || ""));
      setArea(String(data.cleanerAddress || data.area || ""));
    });
    const stopBookings = onSnapshot(query(collection(db, "bookings"), where("cleaners", "array-contains", user.uid)), (snap) => {
      setBookings(snap.docs.map((item) => toBooking(item.id, item.data({ serverTimestamps: "estimate" }))));
    });
    const stopInvites = onSnapshot(query(collection(db, "jobInvites"), where("cleanerId", "==", user.uid)), (snap) => setReceived(snap.size));
    return () => { stopUser(); stopBookings(); stopInvites(); };
  }, [user]);

  const completed = bookings.filter((booking) => booking.status === "Completed").length;
  const month = new Date().toISOString().slice(0, 7);
  const earned = bookings.filter((booking) => booking.status === "Completed" && booking.date.startsWith(month)).reduce((sum, booking) => sum + booking.total / Math.max(1, booking.cleaners.length), 0);
  const myRatings = bookings
    .map((booking) => Number(booking.customerReview?.cleanerRatings?.[user?.uid ?? ""]) || 0)
    .filter((value) => value >= 1 && value <= 5);
  const ratingAverage = myRatings.length ? myRatings.reduce((sum, value) => sum + value, 0) / myRatings.length : 0;
  const rating = myRatings.length ? ratingAverage.toFixed(1) : (typeof profileData.rating === "number" ? profileData.rating.toFixed(1) : "—");
  const reviewCount = myRatings.length || (typeof profileData.reviewCount === "number" ? profileData.reviewCount : 0);
  const name = String(profileData.name || profile?.name || user?.displayName || "Cleaner");
  const email = String(profileData.email || user?.email || "");
  const phone = String(profileData.phone || "Not added yet");
  const createdAt = profileData.createdAt as { toDate?: () => Date } | Date | undefined;
  const createdDate = createdAt && typeof (createdAt as { toDate?: () => Date }).toDate === "function" ? (createdAt as { toDate: () => Date }).toDate() : createdAt instanceof Date ? createdAt : profile?.createdAt;
  const joined = createdDate instanceof Date && !Number.isNaN(createdDate.getTime()) ? createdDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "Recently";
  const stats = [
    { value: String(completed), label: "Jobs completed", icon: <svg {...ic}><path d="m5 12 4 4L19 6"/></svg> },
    { value: String(received), label: "Jobs received", icon: <svg {...ic}><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/></svg> },
    { value: rating, label: reviewCount ? `${reviewCount} reviews` : "Customer rating", icon: <svg {...ic}><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/></svg> },
    { value: money(earned), label: "Earned this month", icon: <svg {...ic}><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/></svg> },
  ];
  const chip = "group inline-flex shrink-0 items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-[#0E7C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]";

  return (
    <div className="bg-[#F4F8F4] px-3 py-5 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-6xl">
        {/* Profile header follows the customer profile's cover, avatar and stat-card design. */}
        <section aria-labelledby="cleaner-profile-heading" className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm shadow-black/5">
          <div className="relative h-32 overflow-hidden bg-gradient-to-r from-[#16591B] via-[#0E7C3A] to-[#17B917] sm:h-44">
            <div aria-hidden="true" className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div aria-hidden="true" className="absolute bottom-[-4rem] left-1/3 h-48 w-48 rounded-full bg-white/10" />
            <div aria-hidden="true" className="absolute inset-0 opacity-20 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:18px_18px]" />
          </div>
          <div className="px-4 pb-6 sm:px-8">
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-[auto_minmax(0,1fr)]">
              <div className="relative z-10 -mt-14 w-fit sm:-mt-16">
                <span className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[#0B3D22] text-4xl font-extrabold text-white ring-4 ring-white sm:h-32 sm:w-32 sm:text-5xl">
                  {photoUrl ? <Image src={photoUrl} alt={`${name} profile photo`} width={128} height={128} className="h-full w-full object-cover" unoptimized /> : initials(name) || "?"}
                </span>
              </div>
              <div className="min-w-0 sm:pt-3">
                <h1 id="cleaner-profile-heading" className="break-words text-2xl font-extrabold text-neutral-900 sm:text-3xl">{name}</h1>
                <p className="mt-0.5 break-all text-sm text-neutral-600">{email}</p>
                <p className="mt-2 inline-flex rounded-full bg-[#0E7C3A] px-3 py-1 text-xs font-bold text-white">getFitaa Cleaning Crew</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-neutral-500"><span>{area || "Service area not set"}</span><span>Joined {joined}</span></p>
              </div>
            </div>
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map((stat) => <li key={stat.label} className="flex items-center gap-3 rounded-xl bg-[#F1F8F0] p-3.5"><span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0E7C3A] shadow-sm">{stat.icon}</span><span className="min-w-0"><span className="block text-lg font-extrabold leading-tight text-neutral-900">{stat.value}</span><span className="block truncate text-xs text-neutral-600">{stat.label}</span></span></li>)}
            </ul>
          </div>
        </section>

        {/* Mobile section chips match the ordinary profile; only cleaner sections are listed. */}
        <nav aria-label="Cleaner profile sections" className="-mx-3 mt-4 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden">
          {SECTIONS.map((section) => <JumpLink key={section.id} to={section.id} className={chip}><span className="text-[#0E7C3A]">{section.icon}</span><span className="text-neutral-700 group-hover:text-[#0E7C3A]">{section.label}</span></JumpLink>)}
        </nav>

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="min-w-0 space-y-6">
            <NextJob bookings={bookings} cleanerId={user?.uid ?? ""} />
            <section id="jobs" className="scroll-mt-24"><Jobs /></section>
            <CleanerReviews bookings={bookings} cleanerId={user?.uid ?? ""} />
            {/* Settings contains only cleaner-specific cards, in the requested order. */}
            <Settings onNameChange={() => {}} photoUrl={photoUrl} onPhotoUploaded={setPhotoUrl} />
            <button type="button" onClick={logOut} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-red-200 bg-white px-5 py-3 text-sm font-semibold hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 lg:hidden">
              <svg {...ic} width={18} height={18}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg><span className="text-red-600">Log out</span>
            </button>
          </div>

          {/* Same two-card account sidebar used by the ordinary profile, with cleaner-only links. */}
          <aside className="space-y-6" aria-label="Account summary">
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm shadow-black/5">
              <div className="flex items-center justify-between"><h2 className="text-base font-bold text-neutral-900">Account</h2><JumpLink to="cleaner-personal" className="rounded text-sm font-semibold text-[#0E7C3A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]">Edit</JumpLink></div>
              <ul className="mt-4 space-y-4 text-sm">
                {[
                  { icon: <svg {...ic} width={18} height={18}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>, label: "Email", value: email },
                  { icon: <svg {...ic} width={18} height={18}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>, label: "Phone", value: phone },
                  { icon: <svg {...ic} width={18} height={18}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>, label: "Member since", value: joined },
                ].map((row) => <li key={row.label} className="flex items-center gap-3"><span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E3F4E8] text-[#0E7C3A]">{row.icon}</span><span className="min-w-0"><span className="block text-xs text-neutral-500">{row.label}</span><span className="block truncate font-semibold text-neutral-900">{row.value}</span></span></li>)}
              </ul>
            </section>
            <div className="hidden lg:sticky lg:top-24 lg:block">
              <nav aria-label="Cleaner account sections" className="rounded-2xl border border-neutral-200 bg-white p-2 shadow-sm shadow-black/5">
                {SECTIONS.map((section) => <JumpLink key={section.id} to={section.id} className="group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors hover:bg-[#F1F8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]"><span className="text-[#0E7C3A]">{section.icon}</span><span className="text-neutral-700 group-hover:text-[#0E7C3A]">{section.label}</span><svg {...ic} width={16} height={16} className="ml-auto text-neutral-300 group-hover:text-[#0E7C3A]"><path d="m9 6 6 6-6 6"/></svg></JumpLink>)}
                <Link href="/faq" className="group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors hover:bg-[#F1F8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]"><span className="text-[#0E7C3A]"><svg {...ic}><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/></svg></span><span className="text-neutral-700 group-hover:text-[#0E7C3A]">Help & FAQs</span><svg {...ic} width={16} height={16} className="ml-auto text-neutral-300 group-hover:text-[#0E7C3A]"><path d="m9 6 6 6-6 6"/></svg></Link>
                <button type="button" onClick={logOut} className="mt-1 flex w-full items-center gap-3 rounded-xl border-t border-neutral-100 px-3 py-3 text-left text-sm font-semibold transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"><svg {...ic}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg><span className="text-red-600">Log out</span></button>
              </nav>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
