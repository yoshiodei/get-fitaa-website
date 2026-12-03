import {
  EmailAuthProvider, deleteUser, reauthenticateWithCredential, updatePassword, updateProfile, type User,
} from "firebase/auth";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { collection, getDocs } from "firebase/firestore";
import { auth, db } from "./client";

/* ---------------- One-week lock ---------------- */
export const LOCK_DAYS = 7;
const WEEK_MS = LOCK_DAYS * 24 * 60 * 60 * 1000;

/** The moment a lock ends, counted from when the account was created or last changed. */
export const lockedUntil = (from: Date | null | undefined) => (from ? new Date(from.getTime() + WEEK_MS) : null);
export const isLocked = (until: Date | null) => !!until && until.getTime() > Date.now();
export const formatLockDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/* ---------------- Notifications ---------------- */
export type NotificationPrefs = { bookingEmail: boolean; bookingSms: boolean; reminders: boolean; promos: boolean; news: boolean };
export const DEFAULT_NOTIFICATIONS: NotificationPrefs = { bookingEmail: true, bookingSms: true, reminders: true, promos: false, news: false };

/* ---------------- Helpers ---------------- */
function currentUser(): User {
  const u = auth.currentUser;
  if (!u) throw Object.assign(new Error("Not signed in"), { code: "auth/no-current-user" });
  return u;
}

/** Firebase asks for the password again before sensitive changes (password change, delete account). */
async function confirmPassword(user: User, password: string) {
  if (!user.email) throw Object.assign(new Error("No email"), { code: "auth/invalid-email" });
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
}

/* ---------------- Account actions ---------------- */
export async function updateDetails(input: { firstName: string; lastName: string; phone: string }) {
  const user = currentUser();
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const name = `${firstName} ${lastName}`;
  await updateDoc(doc(db, "users", user.uid), {
    firstName,
    lastName,
    name,
    phone: input.phone.trim(),
    detailsUpdatedAt: serverTimestamp(), // starts the one-week lock
  });
  await updateProfile(user, { displayName: name });
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const user = currentUser();
  await confirmPassword(user, currentPassword);
  await updatePassword(user, newPassword);
  await updateDoc(doc(db, "users", user.uid), { passwordChangedAt: serverTimestamp() }); // starts the one-week lock
}

export async function saveNotifications(prefs: NotificationPrefs) {
  const user = currentUser();
  await updateDoc(doc(db, "users", user.uid), { notifications: prefs });
}

/** Deletes the person's data first (while they can still be authorised), then their login. */
export async function deleteAccount(password: string) {
  const user = currentUser();
  await confirmPassword(user, password);
  // saved addresses live in a sub-collection, so they must be removed one by one
  const addresses = await getDocs(collection(db, "users", user.uid, "addresses"));
  await Promise.all(addresses.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, "reviews", user.uid));
  await deleteDoc(doc(db, "users", user.uid));
  await deleteUser(user);
}

/* ---------------- Reviews (one per person, they can edit it) ---------------- */
export type ReviewData = { rating: number; tags: string[]; comment: string };
export type SavedReview = ReviewData & { status: string };

export async function getMyReview(uid: string): Promise<SavedReview | null> {
  const snap = await getDoc(doc(db, "reviews", uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return { rating: Number(d.rating) || 0, tags: Array.isArray(d.tags) ? d.tags : [], comment: (d.comment as string) ?? "", status: (d.status as string) ?? "Pending" };
}

export async function saveMyReview(review: ReviewData, displayName: string, isNew: boolean) {
  const user = currentUser();
  const data = {
    userId: user.uid,
    name: displayName,
    rating: review.rating,
    tags: review.tags,
    comment: review.comment.trim(),
    source: "App rating",
    // 4 and 5 star reviews are shown on the home page. Lower ratings stay private feedback for the team.
    status: review.rating >= 4 ? "Published" : "Pending",
    updatedAt: serverTimestamp(),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  };
  await setDoc(doc(db, "reviews", user.uid), data, { merge: true });
}