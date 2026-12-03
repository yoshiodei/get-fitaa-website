"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import Link from "next/link";
import { db } from "@/lib/firebase/client";
import { EmptyState } from "./Ui";

type AdminNotification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  action?: string;
  status?: string;
  isRead?: boolean;
  createdAt?: { toDate?: () => Date } | Date | null;
  adminLink?: string;
  bookingId?: string;
  bookingReference?: string;
};

const dateLabel = (value: AdminNotification["createdAt"]) => {
  const date = value instanceof Date ? value : value?.toDate?.();
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })
    : "Date unavailable";
};

export default function AdminNotifications({ className = "", fullPage = false }: { className?: string; fullPage?: boolean }) {
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [selected, setSelected] = useState<AdminNotification | null>(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => onSnapshot(
    query(collection(db, "adminNotifications"), orderBy("createdAt", "desc"), limit(fullPage ? 100 : 5)),
    (snapshot) => setItems(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as AdminNotification))),
    (snapshotError) => {
      console.error("Could not load admin notifications:", snapshotError);
      setError("Could not load notifications. Check your connection and admin permissions.");
    },
  ), [fullPage]);

  const unread = useMemo(() => items.filter((item) => !item.isRead).length, [items]);

  async function markRead(item: AdminNotification) {
    if (item.isRead) return;
    setBusyId(item.id);
    try {
      await updateDoc(doc(db, "adminNotifications", item.id), { isRead: true, status: "read", readAt: serverTimestamp() });
      setSelected((current) => current?.id === item.id ? { ...current, isRead: true } : current);
    } catch (saveError) {
      console.error("Could not mark admin notification as read:", saveError);
      setError("Could not mark this notification as read.");
    } finally {
      setBusyId("");
    }
  }

  const bookingHref = (item: AdminNotification) => `/admin/bookings?booking=${encodeURIComponent(item.bookingId || item.bookingReference || "")}`;

  return (
    <div className={className}>
      <section className={fullPage ? "overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm" : ""} aria-label="Notifications">
        {fullPage && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
          <div><h2 className="text-lg font-bold text-neutral-900">All notifications</h2><p className="mt-0.5 text-sm text-neutral-500">Booking updates and customer responses</p></div>
          <span className="rounded-full bg-[#E3F4E8] px-3 py-1 text-xs font-bold text-[#0B3D22]">{unread} unread</span>
        </div>}
        <div className={fullPage ? "p-5 sm:p-6" : ""}>
        {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {items.length === 0 ? <EmptyState text="No notifications yet." /> : (
          <ul className="divide-y divide-neutral-100">
            {items.map((item) => (
              <li key={item.id} className={`py-3 ${item.isRead ? "opacity-75" : ""}`}>
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.isRead ? "bg-neutral-300" : "bg-[#0E7C3A]"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-neutral-900">{item.title ?? "Notification"}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-neutral-600">{item.message ?? item.bookingReference ?? "A new update is available."}</p>
                    <p className="mt-1 text-xs text-neutral-400">{dateLabel(item.createdAt)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      <button type="button" onClick={() => { setSelected(item); void markRead(item); }} className="font-semibold text-[#0E7C3A] hover:underline">View notification</button>
                      {Boolean(item.bookingId || item.bookingReference) && <Link href={bookingHref(item)} className="font-semibold text-[#0E7C3A] hover:underline">View booking</Link>}
                      {!item.isRead && <button type="button" disabled={busyId === item.id} onClick={() => markRead(item)} className="font-semibold text-neutral-500 hover:text-neutral-900 disabled:opacity-50">{busyId === item.id ? "Saving…" : "Mark read"}</button>}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        </div>
      </section>

      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="admin-notification-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-[#0E7C3A]">Notification details</p>
                <h2 id="admin-notification-title" className="mt-1 text-xl font-extrabold text-neutral-900">{selected.title ?? "Notification"}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close notification" className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100">✕</button>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{selected.message ?? "No additional details are available."}</p>
            <div className="mt-4 rounded-xl bg-neutral-50 p-3 text-xs text-neutral-500">
              <p>{dateLabel(selected.createdAt)}</p>
              {selected.bookingReference && <p className="mt-1">Booking reference: <span className="font-semibold text-neutral-700">{selected.bookingReference}</span></p>}
              {selected.action && <p className="mt-1">Action: {selected.action.replaceAll("_", " ")}</p>}
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">Close</button>
              {Boolean(selected.bookingId || selected.bookingReference) && <Link href={bookingHref(selected)} className="rounded-lg bg-[#0E7C3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B6430]">View booking</Link>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
