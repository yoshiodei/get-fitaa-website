"use client";

import type { WorkMedia } from "@/lib/firebase/bookings";

export type EvidenceRecord = {
  provider: "mock" | "firebase";
  url: string;
  storagePath: string;
  name: string;
  type: "image" | "video";
  size: number;
  uploadedBy: string;
  submittedAt: string;
};

const provider = process.env.NEXT_PUBLIC_JOB_EVIDENCE_PROVIDER === "firebase" ? "firebase" : "mock";
export const isMockEvidence = provider === "mock";

function validateFile(file: File, allowVideo: boolean) {
  if (!file.type.startsWith("image/") && !(allowVideo && file.type.startsWith("video/"))) {
    throw new Error(allowVideo ? "Choose an image or video file." : "Choose an image file.");
  }
  if (file.size > 100 * 1024 * 1024) throw new Error("Each file must be 100 MB or smaller.");
}

export async function saveAcceptanceImage(bookingId: string, cleanerId: string, file: File): Promise<EvidenceRecord> {
  validateFile(file, false);
  if (file.size > 10 * 1024 * 1024) throw new Error("Acceptance image must be 10 MB or smaller.");
  if (provider === "firebase") {
    const adapter = await import("@/lib/firebase/jobEvidenceStorage");
    return adapter.uploadEvidenceFile("acceptance", bookingId, cleanerId, file);
  }
  return {
    provider: "mock", url: "", storagePath: `mock://acceptance/${bookingId}/${cleanerId}/${Date.now()}`,
    name: file.name, type: "image", size: file.size, uploadedBy: cleanerId, submittedAt: new Date().toISOString(),
  };
}

export async function deleteAcceptanceImage(record?: EvidenceRecord) {
  if (!record || record.provider === "mock" || !record.storagePath) return;
  const adapter = await import("@/lib/firebase/jobEvidenceStorage");
  await adapter.deleteEvidencePath(record.storagePath);
}

export async function saveWorkFiles(bookingId: string, cleanerId: string, files: File[]): Promise<WorkMedia[]> {
  if (!files.length) throw new Error("Choose at least one photo or video.");
  if (files.length > 12) throw new Error("Choose up to 12 photos or videos at a time.");
  files.forEach((file) => validateFile(file, true));
  if (provider === "firebase") {
    const adapter = await import("@/lib/firebase/jobEvidenceStorage");
    const uploaded: WorkMedia[] = [];
    try {
      for (const file of files) {
        uploaded.push(await adapter.uploadEvidenceFile("work", bookingId, cleanerId, file));
      }
      return uploaded;
    } catch (error) {
      await Promise.all(uploaded.map((item) => adapter.deleteEvidencePath(item.storagePath).catch(() => undefined)));
      throw error;
    }
  }
  return files.map((file, index) => ({
    provider: "mock", url: "", type: file.type.startsWith("video/") ? "video" : "image",
    name: file.name, size: file.size, storagePath: `mock://work/${bookingId}/${cleanerId}/${Date.now()}-${index}`,
    uploadedBy: cleanerId,
  }));
}

export async function deleteEvidenceMedia(media: WorkMedia[]) {
  const real = media.filter((item) => item.provider === "firebase" && item.storagePath);
  if (!real.length) return;
  const adapter = await import("@/lib/firebase/jobEvidenceStorage");
  await Promise.all(real.map((item) => adapter.deleteEvidencePath(item.storagePath).catch(() => undefined)));
}

export async function saveCleanerProfilePhoto(cleanerId: string, file: File) {
  validateFile(file, false);
  if (file.size > 5 * 1024 * 1024) throw new Error("Profile image must be 5 MB or smaller.");
  if (provider === "firebase") {
    const adapter = await import("@/lib/firebase/jobEvidenceStorage");
    return adapter.uploadEvidenceFile("profile", "profile", cleanerId, file);
  }
  return {
    provider: "mock" as const, url: "/cleaner-photo-placeholder.svg",
    storagePath: `mock://profile/${cleanerId}/${Date.now()}`, name: file.name,
    type: "image" as const, size: file.size, uploadedBy: cleanerId, submittedAt: new Date().toISOString(),
  };
}
