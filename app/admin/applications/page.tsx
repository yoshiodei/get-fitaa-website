"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection, doc, getDocs, onSnapshot, query, runTransaction, serverTimestamp,
  where, writeBatch, type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/components/auth/AuthProvider";
import { Btn, PageHeader } from "@/components/admin/Ui";

type Application = {
  id: string;
  uid?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  area?: string;
  status?: "pending" | "approved" | "declined" | string;
  declineNote?: string;
  appliedAt?: Timestamp | { toDate?: () => Date } | null;
  updatedAt?: Timestamp | null;
};

function dateLabel(value: Application["appliedAt"]) {
  const date = value && typeof value.toDate === "function" ? value.toDate() : null;
  return date ? date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Date unavailable";
}

const statusStyle: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  declined: "bg-red-100 text-red-700",
};

export default function CleanerApplicationsPage() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [selectedId, setSelectedId] = useState("");
  const [declineNote, setDeclineNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "cleanerApplications"), (snapshot) => {
      const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Application));
      rows.sort((a, b) => {
        const aTime = a.appliedAt && typeof a.appliedAt.toDate === "function" ? a.appliedAt.toDate().getTime() : 0;
        const bTime = b.appliedAt && typeof b.appliedAt.toDate === "function" ? b.appliedAt.toDate().getTime() : 0;
        return bTime - aTime;
      });
      setApplications(rows);
      setLoading(false);
    }, (err) => {
      console.error("Failed to load cleaner applications", err);
      setError("Could not load applications. Check your Firestore rules and connection.");
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("applicationId");
    if (requested) setSelectedId(requested);
  }, []);

  const selected = useMemo(() => applications.find((a) => a.id === selectedId) ?? null, [applications, selectedId]);
  const filtered = useMemo(() => filter === "all" ? applications : applications.filter((a) => a.status === filter), [applications, filter]);

  const markNotificationRead = useCallback(async (applicationId: string) => {
    try {
      const q = query(collection(db, "adminNotifications"), where("applicantUid", "==", applicationId));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return;
      const batch = writeBatch(db);
      let hasUnread = false;
      snapshot.docs.forEach((item) => {
        if (item.data().type === "cleaner_application" && item.data().isRead !== true) {
          batch.update(item.ref, { isRead: true, status: "read", readAt: serverTimestamp() });
          hasUnread = true;
        }
      });
      if (hasUnread) await batch.commit();
    } catch (err) {
      // The application remains available even if marking its notification read fails.
      console.warn("Could not mark application notification as read", err);
    }
  }, []);

  useEffect(() => {
    if (selectedId) void markNotificationRead(selectedId);
  }, [selectedId, markNotificationRead]);

  function openApplication(app: Application) {
    setSelectedId(app.id);
    setDeclineNote(app.declineNote ?? "");
    setError("");
    setSuccess("");
  }

  async function decide(decision: "approved" | "declined") {
    if (!selected || !user) return;
    if (decision === "declined" && !declineNote.trim()) {
      setError("Please add a short note explaining the decision before declining.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const applicationRef = doc(db, "cleanerApplications", selected.id);
      const userRef = doc(db, "users", selected.uid || selected.id);
      await runTransaction(db, async (tx) => {
        const appSnap = await tx.get(applicationRef);
        const userSnap = await tx.get(userRef);
        if (!appSnap.exists()) throw new Error("This application no longer exists.");
        if (!userSnap.exists()) throw new Error("The applicant's user profile was not found.");
        const current = appSnap.data();
        if (current.status !== "pending") throw new Error(`This application has already been ${current.status}. Refresh the list to see the latest status.`);
        const common = { reviewedAt: serverTimestamp(), reviewedBy: user.uid, updatedAt: serverTimestamp() };
        if (decision === "approved") {
          tx.update(userRef, { role: "cleaner", cleanerApprovedAt: serverTimestamp() });
          tx.update(applicationRef, { ...common, status: "approved", declineNote: "" });
        } else {
          tx.update(applicationRef, { ...common, status: "declined", declineNote: declineNote.trim() });
        }
      });
      setSuccess(decision === "approved" ? "Application approved. The user's account is now a cleaner." : "Application declined. The applicant can see your note on their profile.");
      setSelectedId("");
    } catch (err) {
      console.error("Could not process cleaner application", err);
      setError(err instanceof Error ? err.message : "Could not save this decision.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Cleaner applications" description="Review applications submitted by signed-in getFitaa members and decide who can join the cleaning crew." />

      <div className="mb-5 flex flex-wrap gap-2">
        {(["pending", "approved", "declined", "all"] as const).map((value) => {
          const count = value === "all" ? applications.length : applications.filter((a) => a.status === value).length;
          return <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${filter === value ? "bg-[#0B3D22] text-white" : "border border-neutral-300 bg-white text-neutral-700 hover:border-[#0E7C3A]"}`}>{value} <span className="ml-1 opacity-75">{count}</span></button>;
        })}
      </div>

      {success && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">{success}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</p>}

      {loading ? <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-sm text-neutral-600">Loading applications…</div> : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center"><h2 className="font-bold text-neutral-900">No {filter === "all" ? "applications" : `${filter} applications`}</h2><p className="mt-1 text-sm text-neutral-600">New cleaner applications will appear here.</p></div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left">
            <thead className="bg-neutral-50"><tr><th className="px-5 py-3 text-xs font-bold uppercase tracking-wide text-neutral-500">Applicant</th><th className="px-5 py-3 text-xs font-bold uppercase tracking-wide text-neutral-500">Area</th><th className="px-5 py-3 text-xs font-bold uppercase tracking-wide text-neutral-500">Submitted</th><th className="px-5 py-3 text-xs font-bold uppercase tracking-wide text-neutral-500">Status</th><th className="px-5 py-3" /></tr></thead>
            <tbody className="divide-y divide-neutral-100">{filtered.map((app) => <tr key={app.id} className="hover:bg-[#F7FCF7]"><td className="px-5 py-4"><p className="font-bold text-neutral-900">{app.fullName || `${app.firstName ?? ""} ${app.lastName ?? ""}`.trim() || "Applicant"}</p><p className="text-xs text-neutral-500">{app.email}</p></td><td className="px-5 py-4 text-sm text-neutral-700">{app.area || "Not provided"}</td><td className="px-5 py-4 text-sm text-neutral-600">{dateLabel(app.appliedAt)}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusStyle[app.status ?? ""] ?? "bg-neutral-100 text-neutral-600"}`}>{app.status ?? "unknown"}</span></td><td className="px-5 py-4 text-right"><button type="button" onClick={() => openApplication(app)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold text-[#0E7C3A] hover:border-[#0E7C3A]">Review</button></td></tr>)}</tbody>
          </table></div>
        </div>
      )}

      {selected && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-labelledby="application-detail-title">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7">
          <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wide text-[#0E7C3A]">Cleaner application</p><h2 id="application-detail-title" className="mt-1 text-xl font-extrabold text-neutral-900">{selected.fullName || `${selected.firstName ?? ""} ${selected.lastName ?? ""}`.trim()}</h2><p className="mt-1 text-sm text-neutral-500">Submitted {dateLabel(selected.appliedAt)}</p></div><button type="button" onClick={() => setSelectedId("")} aria-label="Close application" className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100">✕</button></div>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">{[{ label: "Email", value: selected.email }, { label: "Phone", value: selected.phone }, { label: "Area", value: selected.area }, { label: "Application ID", value: selected.id }].map((field) => <div key={field.label} className="rounded-xl bg-neutral-50 p-3"><dt className="text-xs font-semibold text-neutral-500">{field.label}</dt><dd className="mt-1 break-words text-sm font-semibold text-neutral-900">{field.value || "Not provided"}</dd></div>)}</dl>
          <div className="mt-5"><label htmlFor="decline-note" className="mb-1.5 block text-sm font-semibold text-neutral-800">Admin response / decline note</label><textarea id="decline-note" rows={4} value={declineNote} onChange={(e) => setDeclineNote(e.target.value)} placeholder="Add a clear note for the applicant if declining…" className="block w-full rounded-lg border border-neutral-300 px-3.5 py-3 text-sm outline-none focus:border-[#0E7C3A] focus:ring-2 focus:ring-[#0E7C3A]/20" /></div>
          {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-3"><Btn variant="secondary" onClick={() => setSelectedId("")} disabled={saving}>Close</Btn>{selected.status === "pending" && <><Btn variant="danger" onClick={() => decide("declined")} disabled={saving}>{saving ? "Saving…" : "Decline application"}</Btn><Btn onClick={() => decide("approved")} disabled={saving}>{saving ? "Saving…" : "Approve & make cleaner"}</Btn></>}</div>
          {selected.status !== "pending" && <p className="mt-3 text-xs text-neutral-500">This application has already been processed.</p>}
        </div>
      </div>}
    </div>
  );
}
