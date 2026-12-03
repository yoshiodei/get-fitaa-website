"use client";

import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { app } from "@/lib/firebase/client";
import type { EvidenceRecord } from "@/lib/firebase/jobEvidence";

const storage = getStorage(app);

export async function uploadEvidenceFile(kind: "acceptance" | "work" | "profile", bookingId: string, cleanerId: string, file: File): Promise<EvidenceRecord> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "evidence";
  const base = kind === "profile" ? `cleaner-profile-photos/${cleanerId}` : `booking-evidence/${bookingId}/${cleanerId}/${kind}`;
  const path = `${base}/${Date.now()}-${safeName}`;
  const target = ref(storage, path);
  await uploadBytes(target, file, { contentType: file.type });
  const url = await getDownloadURL(target);
  return { provider: "firebase", url, storagePath: path, name: file.name, type: file.type.startsWith("video/") ? "video" : "image", size: file.size, uploadedBy: cleanerId, submittedAt: new Date().toISOString() };
}

export async function deleteEvidencePath(path: string) {
  if (!path || path.startsWith("mock://")) return;
  await deleteObject(ref(storage, path));
}

export function toWorkMedia(record: EvidenceRecord): WorkMedia {
  return { ...record };
}
