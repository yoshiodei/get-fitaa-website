"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { AdminProvider, useAdmin } from "./Store";
import { Icon, ICON } from "./Ui";

const NAV = [
  { href: "/admin", label: "Overview", d: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { href: "/admin/today", label: "Today's Schedule", d: "M12 8v4l3 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" },
  { href: "/admin/calendar", label: "Calendar", d: ICON.calendar, badge: "pending" },
  { href: "/admin/bookings", label: "Bookings", d: "M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 5h6M9 12h6M9 16h4", badge: "pending" },
  { href: "/admin/cleaners", label: "Cleaners", d: ICON.shield },
  { href: "/admin/customers", label: "Customers", d: ICON.users },
  { href: "/admin/applications", label: "Hiring / Applications", d: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6", badge: "hiring" },
  { href: "/admin/notifications", label: "Notifications", d: "M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8zM10 20a2 2 0 0 0 4 0", badge: "notifications" },
  { href: "/admin/services", label: "Services & pricing", d: "M20 12 12 20a2 2 0 0 1-3 0l-5-5a2 2 0 0 1 0-3l8-8h6z" },
  { href: "/admin/payments", label: "Payments", d: ICON.wallet },
  { href: "/admin/reviews", label: "Reviews", d: ICON.star },
  { href: "/admin/analytics", label: "Analytics", d: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/admin/settings", label: "Settings", d: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M14 4v4M8 10v4M16 16v4" },
];

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { bookings } = useAdmin();
  const [open, setOpen] = useState(false);
  const [pendingApplications, setPendingApplications] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const counts: Record<string, number> = {
    pending: bookings.filter((b) => b.status === "Pending").length,
    hiring: pendingApplications,
    notifications: unreadNotifications,
  };

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "cleanerApplications"), where("status", "==", "pending")),
        (snapshot) => setPendingApplications(snapshot.size),
        (error) => console.error("Could not load pending cleaner applications:", error),
      ),
    [],
  );

  useEffect(() => onSnapshot(collection(db, "adminNotifications"), (snapshot) => {
    setUnreadNotifications(snapshot.docs.filter((item) => item.data().isRead !== true && String(item.data().status ?? "unread").toLowerCase() !== "read").length);
  }, (error) => console.error("Could not load admin notifications:", error)), []);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  function logOut() {
    // TODO: call your sign-out, then leave the admin area
    router.push("/login");
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0B3D22]">
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-white/10 px-5">
        <span className="text-xl font-extrabold tracking-tight"><span className="text-white">get</span><span className="text-[#7BE08F]">Fitaa</span></span>
        <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"><span className="text-white">Admin</span></span>
      </div>

      <nav aria-label="Admin" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.map((n) => {
          const on = isActive(n.href);
          const count = n.badge ? counts[n.badge] : 0;
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${on ? "bg-white/15" : "hover:bg-white/10"}`}>
              <span className={on ? "text-white" : "text-white/70"}><Icon d={n.d} /></span>
              <span className={on ? "text-white" : "text-white/80"}>{n.label}</span>
              {count > 0 && <span className="ml-auto rounded-full bg-[#17B917] px-2 py-0.5 text-[11px] font-bold"><span className="text-white">{count}</span></span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <span className="text-white/70"><Icon d="M14 3h7v7M21 3l-9 9M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4" /></span>
          <span className="text-white/80">View website</span>
        </Link>
        <button type="button" onClick={logOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <span className="text-white/70"><Icon d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></span>
          <span className="text-white/80">Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F8F4] lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/50" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-2xl">{sidebar}</aside>
        </div>
      )}

      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-neutral-200 bg-white/95 px-4 backdrop-blur sm:px-6">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="rounded-lg p-2 text-neutral-700 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] lg:hidden">
          <Icon d="M4 7h16M4 12h16M4 17h16" size={24} />
        </button>
        <p className="hidden text-sm text-neutral-500 lg:block">Welcome back, admin</p>
        <div className="ml-auto flex items-center gap-3">
          <Link href="/admin/notifications" className="relative rounded-full p-2 text-neutral-700 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A]" aria-label={`${unreadNotifications} unread notifications`}>
            <Icon d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8zM10 20a2 2 0 0 0 4 0" />
            {unreadNotifications > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold"><span className="text-white">{unreadNotifications}</span></span>}
          </Link>
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0E7C3A] text-sm font-bold"><span className="text-white">AD</span></span>
        </div>
      </header>

      <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      <Shell>{children}</Shell>
    </AdminProvider>
  );
}