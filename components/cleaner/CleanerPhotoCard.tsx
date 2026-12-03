"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { db } from "@/lib/firebase/client";
import { saveCleanerProfilePhoto, isMockEvidence } from "@/lib/firebase/jobEvidence";

export default function CleanerPhotoCard({ photoUrl, onUploaded }: { photoUrl: string; onUploaded: (url: string) => void }) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("pending");
  useEffect(() => { if (!user) return; return onSnapshot(doc(db, "users", user.uid), (snap) => setApprovalStatus(String(snap.data()?.profilePhotoStatus ?? (snap.data()?.profilePhotoUrl ? "pending" : "none")))); }, [user]);

  async function upload(file?: File) {
    if (!file || !user) return;
    setError("");
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > 5 * 1024 * 1024) return setError("Image must be 5 MB or smaller.");
    setBusy(true);
    try {
      const evidence = await saveCleanerProfilePhoto(user.uid, file);
      const url = evidence.url;
      await updateDoc(doc(db, "users", user.uid), { profilePhotoUrl: url, profilePhotoEvidence: evidence, profilePhotoMock: evidence.provider === "mock", profilePhotoStatus: "pending", updatedAt: serverTimestamp() });
      onUploaded(url);
    } catch (e) {
      console.error("Cleaner profile photo upload failed", e);
      setError("Could not upload your photo. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <section id="cleaner-photo" className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm shadow-black/5 sm:p-7" aria-labelledby="cleaner-photo-title">
      <h2 id="cleaner-photo-title" className="text-lg font-bold text-neutral-900">Your profile photo</h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-neutral-600">Upload a clear, recent photo of yourself so customers and the getFitaa team can recognize you. Use a front-facing head-and-shoulders photo, good lighting, and a plain background. Your face should be centered and fully visible.</p>
      <div className="mt-5 flex flex-col items-center rounded-xl border border-neutral-100 bg-white px-4 py-6 text-center">
        <div className="relative flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border border-neutral-200 bg-white">
          {photoUrl ? <Image src={photoUrl} alt="Your cleaner profile photo" fill sizes="144px" className="object-cover" unoptimized /> : <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>}
        </div>
        <p className="mt-3 text-sm font-semibold text-neutral-800">{photoUrl ? (approvalStatus === "approved" ? "Profile photo approved" : "Image pending approval") : "No profile photo yet"}</p>
        {photoUrl && <p className="mt-1 max-w-sm text-xs text-neutral-500">{isMockEvidence ? "Mock mode records the image details only. No photo is uploaded; switch the evidence provider to Firebase when ready." : "Your photo has been submitted for review. You can edit it below if you need to upload a clearer image."}</p>}
        <input ref={inputRef} type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="mt-4 rounded-lg bg-[#0E7C3A] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? "Submitting photo…" : photoUrl ? "Edit photo" : "Upload photo"}</button>
        <p className="mt-2 text-xs text-neutral-500">JPG, PNG or WEBP · Max 5 MB</p>
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
    </section>
  );
}
