"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { PageHeader, EmptyState } from "@/components/admin/Ui";

type Filter = "all" | "unread" | "read";
type Note = {
  id: string;
  title: string;
  message: string;
  type: string;
  status: "read" | "unread";
  createdAt: Date | null;
  link: string;
  applicantName: string;
};

function asDate(value: any): Date | null {
  return value?.toDate?.() ?? (value instanceof Date ? value : null);
}

export default function AdminNotificationsPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "adminNotifications"), orderBy("createdAt", "desc")),
        (snapshot) =>
          setNotes(
            snapshot.docs.map((document) => {
              const data = document.data();
              const read =
                data.isRead === true || String(data.status ?? "").toLowerCase() === "read";
              return {
                id: document.id,
                title: String(data.title ?? "Notification"),
                message: String(data.message ?? ""),
                type: String(data.type ?? data.action ?? "general"),
                status: read ? "read" : "unread",
                createdAt: asDate(data.createdAt),
                link: String(
                  data.adminLink ??
                    data.link ??
                    (data.applicationId
                      ? `/admin/applications?applicationId=${encodeURIComponent(String(data.applicationId))}`
                      : ""),
                ),
                applicantName: String(data.applicantName ?? data.cleanerName ?? ""),
              };
            }),
          ),
        (snapshotError) => {
          console.error(snapshotError);
          setError("Could not load notifications. Check your connection and admin permissions.");
        },
      ),
    [],
  );

  const counts = useMemo(
    () => ({
      all: notes.length,
      unread: notes.filter((note) => note.status === "unread").length,
      read: notes.filter((note) => note.status === "read").length,
    }),
    [notes],
  );

  const visibleNotes = useMemo(
    () => notes.filter((note) => filter === "all" || note.status === filter),
    [notes, filter],
  );

  async function mark(note: Note, status: "read" | "unread") {
    setBusyId(note.id);
    setError("");
    try {
      await updateDoc(doc(db, "adminNotifications", note.id), {
        status,
        isRead: status === "read",
        readAt: status === "read" ? serverTimestamp() : null,
      });
    } catch (updateError) {
      console.error(updateError);
      setError("Could not update notification status. Please try again.");
    } finally {
      setBusyId("");
    }
  }

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "All notifications" },
    { value: "unread", label: "Unread" },
    { value: "read", label: "Read" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Review cleaner applications, booking updates and other admin alerts."
      />

      <div
        className="mb-5 flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 shadow-sm"
        role="group"
        aria-label="Notification filter"
      >
        {filters.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              filter === value
                ? "bg-[#0E7C3A] text-white"
                : "text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            {label} ({counts[value]})
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {visibleNotes.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <EmptyState
            text={
              notes.length === 0
                ? "No notifications yet."
                : `No ${filter === "all" ? "" : `${filter} `}notifications.`
            }
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleNotes.map((note) => (
            <li
              key={note.id}
              className={`rounded-2xl border bg-white p-5 shadow-sm transition-colors ${
                note.status === "unread"
                  ? "border-[#0E7C3A]/40 ring-1 ring-[#0E7C3A]/10"
                  : "border-neutral-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-neutral-900">{note.title}</h2>
                    <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-bold capitalize text-neutral-600">
                      {note.type.replaceAll("_", " ").replaceAll("-", " ")}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                        note.status === "unread"
                          ? "bg-green-100 text-green-800"
                          : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {note.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-neutral-600">{note.message}</p>
                  <p className="mt-2 text-xs text-neutral-400">
                    {note.createdAt ? note.createdAt.toLocaleString("en-GH") : "Date unavailable"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {note.link && (
                  <button
                    type="button"
                    onClick={() => { setSelectedNote(note); if (note.status === "unread") void mark(note, "read"); }}
                    className="rounded-lg bg-[#0E7C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B6430]"
                  >
                    Open
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === note.id}
                  onClick={() => void mark(note, note.status === "unread" ? "read" : "unread")}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyId === note.id
                    ? "Saving…"
                    : `Mark as ${note.status === "unread" ? "read" : "unread"}`}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {selectedNote && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedNote(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="notification-detail-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#0E7C3A]">Notification details</p>
                <h2 id="notification-detail-title" className="mt-1 text-xl font-extrabold text-neutral-900">{selectedNote.title}</h2>
              </div>
              <button type="button" onClick={() => setSelectedNote(null)} aria-label="Close notification details" className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100">✕</button>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{selectedNote.message || "No additional details are available."}</p>
            <div className="mt-4 space-y-2 rounded-xl bg-neutral-50 p-3 text-sm text-neutral-600">
              <p><span className="font-semibold text-neutral-800">Type:</span> {selectedNote.type.replaceAll("_", " ").replaceAll("-", " ")}</p>
              <p><span className="font-semibold text-neutral-800">Status:</span> {selectedNote.status}</p>
              <p><span className="font-semibold text-neutral-800">Date:</span> {selectedNote.createdAt ? selectedNote.createdAt.toLocaleString("en-GH") : "Date unavailable"}</p>
              {selectedNote.applicantName && <p><span className="font-semibold text-neutral-800">Related person:</span> {selectedNote.applicantName}</p>}
              {selectedNote.link && <p className="break-all"><span className="font-semibold text-neutral-800">Related section:</span> {selectedNote.link}</p>}
            </div>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setSelectedNote(null)} className="rounded-lg bg-[#0E7C3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B6430]">Close</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
