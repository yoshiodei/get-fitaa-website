import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, writeBatch, type Unsubscribe } from "firebase/firestore";
import { auth, db } from "./client";

/**
 * SAVED ADDRESSES in Firestore:  users/{uid}/addresses/{addressId}
 *   { label: "Home", zone: "Spintex", line: "House 14, near the pharmacy", isDefault: true, createdAt }
 * The first address a person saves is their default. The default one is shown on their profile.
 */
export type Address = { id: string; label: string; zone: string; line: string; isDefault: boolean; createdAt: Date | null };

const toDate = (v: unknown) => (v && typeof (v as { toDate?: unknown }).toDate === "function" ? (v as { toDate: () => Date }).toDate() : null);

function uidOrThrow() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw Object.assign(new Error("Not signed in"), { code: "auth/no-current-user" });
  return uid;
}

/** Live list of the signed-in person's addresses (default first). */
export function subscribeToMyAddresses(onData: (a: Address[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    collection(db, "users", uid, "addresses"),
    (snap) =>
      onData(
        snap.docs
          .map((s) => {
            const d = s.data({ serverTimestamps: "estimate" });
            return { id: s.id, label: d.label ?? "", zone: d.zone ?? "", line: d.line ?? "", isDefault: !!d.isDefault, createdAt: toDate(d.createdAt) } as Address;
          })
          .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)),
      ),
    onError,
  );
}

export async function addAddress(input: { label: string; zone: string; line: string }, isFirst: boolean) {
  const uid = uidOrThrow();
  await addDoc(collection(db, "users", uid, "addresses"), {
    label: input.label.trim(),
    zone: input.zone,
    line: input.line.trim(),
    isDefault: isFirst, // the first address becomes the default
    createdAt: serverTimestamp(),
  });
}

/** Makes one address the default and un-defaults the others, in a single save. */
export async function setDefaultAddress(id: string, all: Address[]) {
  const uid = uidOrThrow();
  const batch = writeBatch(db);
  all.forEach((a) => {
    if (a.isDefault !== (a.id === id)) batch.update(doc(db, "users", uid, "addresses", a.id), { isDefault: a.id === id });
  });
  await batch.commit();
}

/** Removes an address. If it was the default, the next one becomes the default. */
export async function removeAddress(id: string, all: Address[]) {
  const uid = uidOrThrow();
  const removed = all.find((a) => a.id === id);
  const batch = writeBatch(db);
  batch.delete(doc(db, "users", uid, "addresses", id));
  const next = all.find((a) => a.id !== id);
  if (removed?.isDefault && next) batch.update(doc(db, "users", uid, "addresses", next.id), { isDefault: true });
  await batch.commit();
}

/** Used when a whole account is deleted. */
export async function deleteAllAddresses(all: Address[]) {
  const uid = uidOrThrow();
  await Promise.all(all.map((a) => deleteDoc(doc(db, "users", uid, "addresses", a.id))));
}