import {
  arrayRemove, arrayUnion, collection, deleteField, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, runTransaction,
  type DocumentData, type Unsubscribe,
} from "firebase/firestore";
import type { PriceLine, PropertyId, Rooms, ServiceId } from "@/components/book/data";
import { auth, db } from "./client";




/**
 * BOOKINGS in Firestore:  bookings/{reference}   (the document id IS the booking reference, e.g. "GF-7K3M9P")
 *
 *   status          "Pending" when created. Sending cleaner invitations keeps it Pending;
 *                   only final team confirmation changes it to Confirmed. Then In progress / Completed / Cancelled.
 *                   An admin can manually mark an overdue unfinished booking as Incomplete.
 *   paymentStatus   "Unpaid" when created. Only an admin can change it, when the payment is confirmed: -> Paid (or Refunded)
 *
 * Every page reads bookings through the helpers below, so the shape lives in one place.
 */

export type BookingStatus = "Pending" | "Confirmed" | "In progress" | "Completed" | "Incomplete" | "Declined" | "Cancelled";
export type PaymentStatus = "Unpaid" | "Paid" | "Refunded";

export type WorkMedia = {
  provider?: "mock" | "firebase";
  url: string;
  type: "image" | "video";
  name: string;
  size: number;
  storagePath: string;
  uploadedBy: string;
};

export type BookingCustomerReview = {
  overallRating: number;
  cleanerRatings: Record<string, number>;
  sameRating: boolean;
  comment: string;
  reviewerId?: string;
  reviewerName?: string;
  submittedAt: Date | null;
};

export type RescheduleProposal = {
  date: string;
  time: string;
  reason: string;
  proposedAt?: Date | null;
};

export type BookingRecord = {
  id: string; // same as reference
  reference: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  service: ServiceId;
  serviceName: string;
  propertyType: PropertyId;
  propertyName: string;
  rooms: Rooms;
  additionalSpaces: string[];
  zone: string;
  address: string;
  date: string; // "YYYY-MM-DD" (sorts correctly as text)
  time: string; // "9:00 AM"
  notes: string;
  priceLines: PriceLine[];
  total: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  cleaners: string[]; // user ids of cleaners who accepted the invitation
  invitedCleanerIds: string[]; // cleaners invited by admin before final confirmation
  declinedCleanerIds: string[]; // cleaners who declined the invitation
  invitationSentAt: Date | null;
  supervisorId?: string; // selected supervisor among assigned cleaners
  workMedia: WorkMedia[];
  completedAt: Date | null;
  reviewStatus: "pending" | "submitted" | "skipped" | "";
  customerReview: BookingCustomerReview | null;
  statusReason: string; // why it was declined / cancelled / marked incomplete
  rescheduleProposal: RescheduleProposal | null;
  rescheduleAccepted: boolean; // customer accepted a proposed slot; admin review starts again
  history: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
};

const COLLECTION = "bookings";

/* ---------------- reading ---------------- */
const toDate = (v: unknown) => (v && typeof (v as { toDate?: unknown }).toDate === "function" ? (v as { toDate: () => Date }).toDate() : null);

/** Turns a Firestore document into a BookingRecord (safe defaults for anything missing). */
export function toBooking(id: string, d: DocumentData): BookingRecord {
  return {
    id,
    reference: d.reference ?? id,
    userId: d.userId ?? "",
    customerName: d.customerName ?? "",
    customerEmail: d.customerEmail ?? "",
    customerPhone: d.customerPhone ?? "",
    service: d.service,
    serviceName: d.serviceName ?? "",
    propertyType: d.propertyType,
    propertyName: d.propertyName ?? "",
    rooms: d.rooms ?? { bedrooms: 1, halls: 1, kitchens: 1, bathrooms: 1 },
    additionalSpaces: d.additionalSpaces ?? [],
    zone: d.zone ?? "",
    address: d.address ?? "",
    date: d.date ?? "",
    time: d.time ?? "",
    notes: d.notes ?? "",
    priceLines: d.priceLines ?? [],
    total: Number(d.total) || 0,
    status: d.status ?? "Pending",
    paymentStatus: d.paymentStatus ?? "Unpaid",
    cleaners: Array.isArray(d.cleaners) ? d.cleaners : [],
    invitedCleanerIds: Array.isArray(d.invitedCleanerIds) ? d.invitedCleanerIds : [],
    declinedCleanerIds: Array.isArray(d.declinedCleanerIds) ? d.declinedCleanerIds : [],
    invitationSentAt: toDate(d.invitationSentAt),
    supervisorId: d.supervisorId ?? "",
    workMedia: Array.isArray(d.workMedia) ? d.workMedia : [],
    completedAt: toDate(d.completedAt),
    reviewStatus: d.reviewStatus === "pending" || d.reviewStatus === "submitted" || d.reviewStatus === "skipped" ? d.reviewStatus : "",
    customerReview: d.customerReview ? {
      overallRating: Number(d.customerReview.overallRating) || 0,
      cleanerRatings: d.customerReview.cleanerRatings ?? {},
      sameRating: d.customerReview.sameRating === true,
      comment: String(d.customerReview.comment ?? ""),
      reviewerId: String(d.customerReview.reviewerId ?? d.userId ?? ""),
      reviewerName: String(d.customerReview.reviewerName ?? d.customerName ?? ""),
      submittedAt: toDate(d.customerReview.submittedAt),
    } : null,
    statusReason: d.statusReason ?? "",
    rescheduleAccepted: d.rescheduleAccepted === true,
    rescheduleProposal: d.rescheduleProposal
      ? {
          date: d.rescheduleProposal.date ?? "",
          time: d.rescheduleProposal.time ?? "",
          reason: d.rescheduleProposal.reason ?? "",
          proposedAt: toDate(d.rescheduleProposal.proposedAt),
        }
      : null,
    history: d.history ?? [],
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

// Newest first. (We sort here instead of in the query, so no extra Firestore index is needed.)
const newestFirst = (a: BookingRecord, b: BookingRecord) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);

export async function getBooking(reference: string): Promise<BookingRecord | null> {
  const snap = await getDoc(doc(db, COLLECTION, reference));
  return snap.exists() ? toBooking(snap.id, snap.data({ serverTimestamps: "estimate" })) : null;
}

/** The signed-in customer's own bookings (one-time read). */
export async function getMyBookings(): Promise<BookingRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const snap = await getDocs(query(collection(db, COLLECTION), where("userId", "==", uid)));
  return snap.docs.map((s) => toBooking(s.id, s.data({ serverTimestamps: "estimate" }))).sort(newestFirst);
}

/** Live list: the callback runs now and again every time one of the customer's bookings changes. */
export function subscribeToMyBookings(onData: (b: BookingRecord[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, COLLECTION), where("userId", "==", uid)),
    (snap) => onData(snap.docs.map((s) => toBooking(s.id, s.data({ serverTimestamps: "estimate" }))).sort(newestFirst)),
    onError,
  );
}

/** Admin only: every booking, live. (Firestore rules refuse this for anyone who is not an admin.) */
export function subscribeToAllBookings(onData: (b: BookingRecord[]) => void, onError?: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    collection(db, COLLECTION),
    (snap) => onData(snap.docs.map((s) => toBooking(s.id, s.data({ serverTimestamps: "estimate" }))).sort(newestFirst)),
    onError,
  );
}

/* ---------------- saving a new booking ---------------- */
export type NewBookingInput = {
  serviceId: ServiceId;
  serviceName: string;
  propertyId: PropertyId;
  propertyName: string;
  rooms: Rooms;
  spaces: string[];
  zone: string;
  address: string;
  date: string;
  time: string;
  notes: string;
  contact: { name: string; phone: string; email: string };
  lines: PriceLine[];
  total: number;
};

/** A short, readable reference like "GF-7K3M9P" (no 0/O/1/I so it is easy to read out). */
function makeReference() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `GF-${Array.from(bytes, (b) => chars[b % chars.length]).join("")}`;
}

/** Saves a new booking. It is ALWAYS created as Pending / Unpaid. Returns the booking reference. */
export async function createBooking(input: NewBookingInput): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw Object.assign(new Error("Not signed in"), { code: "auth/no-current-user" });

  const reference = makeReference();
  const bookingRef = doc(db, COLLECTION, reference);
  const notificationRef = doc(collection(db, "adminNotifications"));
  const customerName = input.contact.name.trim();
  await runTransaction(db, async (tx) => {
    tx.set(bookingRef, {
      reference,
      userId: user.uid,
      customerName,
      customerEmail: input.contact.email.trim(),
      customerPhone: input.contact.phone.trim(),
      service: input.serviceId,
      serviceName: input.serviceName,
      propertyType: input.propertyId,
      propertyName: input.propertyName,
      rooms: input.rooms,
      additionalSpaces: input.spaces,
      zone: input.zone,
      address: input.address.trim(),
      date: input.date,
      time: input.time,
      notes: input.notes.trim(),
      priceLines: input.lines,
      total: input.total,
      status: "Pending",
      paymentStatus: "Unpaid",
      cleaners: [],
      invitedCleanerIds: [],
      declinedCleanerIds: [],
      statusReason: "",
      rescheduleAccepted: false,
      history: ["Booking requested"],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.set(notificationRef, {
      type: "booking_update",
      title: "New booking request",
      message: `${customerName} requested ${input.serviceName} for ${input.date} at ${input.time}.`,
      bookingId: reference,
      bookingReference: reference,
      applicantUid: user.uid,
      action: "booking_requested",
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
      adminLink: "/admin/bookings",
    });
  });
  return reference;
}

/* ---------------- admin actions (the rules only allow admins to do these) ---------------- */

export async function declineBooking(reference: string, reason: string) {
  await updateDoc(doc(db, COLLECTION, reference), {
    status: "Declined",
    statusReason: reason,
    history: arrayUnion(`Declined: ${reason}`),
    updatedAt: serverTimestamp(),
  });
}

type AdminNotificationInput = {
  title: string;
  message: string;
  bookingId: string;
  bookingReference: string;
  userId?: string;
  action: string;
};

/** Persist an in-app admin notification in the same collection used by cleaner applications. */
export async function createAdminNotification(input: AdminNotificationInput) {
  const notificationRef = doc(collection(db, "adminNotifications"));
  await setDoc(notificationRef, {
    type: "booking_update",
    title: input.title,
    message: input.message,
    bookingId: input.bookingId,
    bookingReference: input.bookingReference,
    applicantUid: input.userId ?? "",
    action: input.action,
    status: "unread",
    isRead: false,
    createdAt: serverTimestamp(),
    adminLink: "/admin/bookings",
  });
}

export async function updateBookingRecord(
  reference: string,
  updates: Record<string, unknown>,
  log?: string,
) {
  const bookingRef = doc(db, COLLECTION, reference);
  const notificationRef = typeof updates.status === "string" ? doc(collection(db, "adminNotifications")) : null;

  await runTransaction(db, async (tx) => {
    const current = await tx.get(bookingRef);
    if (!current.exists()) throw new Error("Booking not found.");
    const data = current.data();

    tx.update(bookingRef, {
      ...updates,
      updatedAt: serverTimestamp(),
      ...(log ? { history: arrayUnion(log) } : {}),
    });
    if (notificationRef) {
      const nextStatus = String(updates.status);
      tx.set(notificationRef, {
        type: "booking_update",
        title: `Booking ${nextStatus.toLowerCase()}`,
        message: `${data.customerName ?? "A customer"}'s booking ${data.reference ?? reference} was changed to ${nextStatus}.`,
        bookingId: reference,
        bookingReference: data.reference ?? reference,
        applicantUid: data.userId ?? "",
        action: `admin_status_${nextStatus.toLowerCase().replace(/\s+/g, "_")}`,
        status: "unread",
        isRead: false,
        createdAt: serverTimestamp(),
        adminLink: "/admin/bookings",
      });
    }
  });
}

/** Admin sends job invitations without confirming the customer booking. */
export async function sendBookingInvitations(reference: string, cleanerIds: string[]) {
  const selected = [...new Set(cleanerIds.map(String).filter(Boolean))];
  if (!selected.length) throw new Error("Select at least one cleaner to invite.");
  if (selected.length > 5) throw new Error("You can invite up to 5 cleaners to a booking.");

  const bookingRef = doc(db, COLLECTION, reference);
  await runTransaction(db, async (tx) => {
    const bookingSnap = await tx.get(bookingRef);
    if (!bookingSnap.exists()) throw new Error("Booking not found.");
    const booking = bookingSnap.data();
    if (String(booking.status) !== "Pending") throw new Error("Only pending bookings can receive job invitations.");

    const acceptedIds = Array.isArray(booking.cleaners) ? booking.cleaners.map(String) : [];
    const previousInvited = Array.isArray(booking.invitedCleanerIds) ? booking.invitedCleanerIds.map(String) : [];
    const allInvited = [...new Set([...acceptedIds, ...selected])];
    if (allInvited.length > 5) throw new Error("A booking can have up to 5 accepted or invited cleaners.");

    const inviteRefs = allInvited.map((cleanerId) => ({ cleanerId, ref: doc(db, "jobInvites", `${reference}_${cleanerId}`) }));
    const inviteSnaps = await Promise.all(inviteRefs.map((item) => tx.get(item.ref)));
    const removedRefs = previousInvited
      .filter((id) => !allInvited.includes(id) && !acceptedIds.includes(id))
      .map((cleanerId) => ({ cleanerId, ref: doc(db, "jobInvites", `${reference}_${cleanerId}`) }));
    const removedSnaps = await Promise.all(removedRefs.map((item) => tx.get(item.ref)));

    tx.update(bookingRef, {
      invitedCleanerIds: allInvited,
      declinedCleanerIds: arrayRemove(...selected),
      updatedAt: serverTimestamp(),
      invitationSentAt: serverTimestamp(),
      history: arrayUnion(`Job invitations sent to ${allInvited.length} cleaner(s)`),
    });

    inviteRefs.forEach((item, index) => {
      const previous = inviteSnaps[index];
      const previousStatus = previous.exists() ? String(previous.data().status ?? "").toLowerCase() : "";
      tx.set(item.ref, {
        bookingId: reference,
        cleanerId: item.cleanerId,
        supervisorId: "",
        role: "cleaner",
        status: previousStatus === "accepted" ? "accepted" : "pending",
        ...(previous.exists() ? {} : { createdAt: serverTimestamp() }),
        updatedAt: serverTimestamp(),
      }, { merge: true });
    });
    removedRefs.forEach((item, index) => {
      if (removedSnaps[index].exists() && String(removedSnaps[index].data().status ?? "").toLowerCase() === "pending") {
        tx.update(item.ref, { status: "cancelled", updatedAt: serverTimestamp() });
      }
    });
  });
}

/** Final confirmation is only possible after at least one cleaner accepts and a supervisor is selected from that accepted team. */
export async function confirmBookingAfterInvitations(reference: string, supervisorId: string) {
  if (!supervisorId) throw new Error("Choose a supervisor from the cleaners who accepted.");
  const bookingRef = doc(db, COLLECTION, reference);
  const notificationRef = doc(collection(db, "adminNotifications"));

  await runTransaction(db, async (tx) => {
    const bookingSnap = await tx.get(bookingRef);
    if (!bookingSnap.exists()) throw new Error("Booking not found.");
    const booking = bookingSnap.data();
    if (String(booking.status) !== "Pending") throw new Error("This booking is no longer awaiting confirmation.");

    const acceptedIds = Array.isArray(booking.cleaners) ? [...new Set(booking.cleaners.map(String))] : [];
    const invitedIds = Array.isArray(booking.invitedCleanerIds) ? booking.invitedCleanerIds.map(String) : [];
    if (!invitedIds.length) throw new Error("Send job invitations before confirming this booking.");
    if (!acceptedIds.length) throw new Error("Wait for at least one cleaner to accept the invitation.");
    if (!acceptedIds.includes(supervisorId)) throw new Error("The supervisor must be one of the cleaners who accepted.");

    const inviteRefs = invitedIds.map((cleanerId) => ({ cleanerId, ref: doc(db, "jobInvites", `${reference}_${cleanerId}`) }));
    const inviteSnaps = await Promise.all(inviteRefs.map((item) => tx.get(item.ref)));

    tx.update(bookingRef, {
      status: "Confirmed",
      cleaners: acceptedIds,
      supervisorId,
      statusReason: "",
      updatedAt: serverTimestamp(),
      history: arrayUnion(`Booking confirmed after ${acceptedIds.length} cleaner(s) accepted; supervisor assigned`),
    });

    inviteRefs.forEach((item, index) => {
      const snap = inviteSnaps[index];
      if (!snap.exists()) return;
      const inviteStatus = String(snap.data().status ?? "").toLowerCase();
      if (inviteStatus === "accepted") {
        tx.update(item.ref, {
          supervisorId,
          role: item.cleanerId === supervisorId ? "supervisor" : "cleaner",
          updatedAt: serverTimestamp(),
        });
      } else if (inviteStatus === "pending") {
        tx.update(item.ref, { status: "cancelled", updatedAt: serverTimestamp() });
      }
    });

    tx.set(notificationRef, {
      type: "booking_update",
      title: "Booking confirmed",
      message: `${booking.customerName ?? "Your booking"}'s booking ${booking.reference ?? reference} has been confirmed.`,
      bookingId: reference,
      bookingReference: booking.reference ?? reference,
      applicantUid: booking.userId ?? "",
      action: "admin_status_confirmed",
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
      adminLink: "/admin/bookings",
    });
  });
}

/** Admin proposes a new slot. The existing booking date/time are intentionally untouched until the customer accepts. */
export async function proposeBookingReschedule(reference: string, date: string, time: string, reason: string) {
  const bookingRef = doc(db, COLLECTION, reference);
  const notificationRef = doc(collection(db, "adminNotifications"));
  if (date < todayIso()) throw new Error("Choose today or a future date for the proposed reschedule.");
  if (bookingStartsAt({ date, time }).getTime() <= Date.now()) throw new Error("Choose a future time for the proposed reschedule.");
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const data = snap.data();
    if (!["Pending", "Confirmed", "In progress"].includes(data.status)) throw new Error("This booking can no longer be rescheduled.");
    if (data.rescheduleProposal) throw new Error("A reschedule proposal is already awaiting the customer's response.");
    const oldSlot = `${data.date ?? ""} ${data.time ?? ""}`;
    tx.update(bookingRef, {
      rescheduleProposal: { date, time, reason, proposedAt: serverTimestamp() },
      updatedAt: serverTimestamp(),
      history: arrayUnion(`Reschedule proposed: ${oldSlot} → ${date} ${time}. ${reason}`),
    });
    tx.set(notificationRef, {
      type: "booking_update",
      title: "Reschedule proposal sent",
      message: `A reschedule was proposed for booking ${data.reference ?? reference}; waiting for the customer to respond.`,
      bookingId: reference,
      bookingReference: data.reference ?? reference,
      applicantUid: data.userId ?? "",
      action: "reschedule_proposed",
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
      adminLink: "/admin/bookings",
    });
  });
}

/** Customer accepts or declines a pending reschedule. On decline, the original slot is preserved. */
export async function respondToBookingReschedule(reference: string, response: "accept" | "decline") {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in to respond to this reschedule.");
  const bookingRef = doc(db, COLLECTION, reference);
  const notificationRef = doc(collection(db, "adminNotifications"));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const data = snap.data();
    const proposal = data.rescheduleProposal;
    if (data.userId !== user.uid) throw new Error("You can only respond to your own booking.");
    if (!["Pending", "Confirmed", "In progress"].includes(data.status)) throw new Error("This booking is no longer eligible for a reschedule response.");
    if (!proposal?.date || !proposal?.time) throw new Error("There is no reschedule proposal awaiting your response.");

    if (response === "accept") {
      tx.update(bookingRef, {
        date: proposal.date,
        time: proposal.time,
        status: "Pending",
        statusReason: "",
        rescheduleAccepted: true,
        rescheduleProposal: deleteField(),
        updatedAt: serverTimestamp(),
        history: arrayUnion(`Customer accepted reschedule: ${data.date} ${data.time} → ${proposal.date} ${proposal.time}. Booking returned to Pending for admin review.`),
      });
    } else {
      const reason = `Customer declined the proposed reschedule. Original booking slot retained: ${data.date} ${data.time}.`;
      tx.update(bookingRef, {
        status: "Incomplete",
        statusReason: reason,
        rescheduleAccepted: false,
        rescheduleProposal: deleteField(),
        updatedAt: serverTimestamp(),
        history: arrayUnion(`Customer declined reschedule. Booking marked Incomplete; original slot ${data.date} ${data.time} retained.`),
      });
    }

    tx.set(notificationRef, {
      type: "booking_update",
      title: response === "accept" ? "Customer accepted reschedule" : "Customer declined reschedule",
      message: `${data.customerName ?? "Customer"} ${response === "accept" ? "accepted the proposed new slot" : "declined the proposed new slot"} for booking ${data.reference ?? reference}${response === "accept" ? ". The booking is Pending again and needs admin confirmation" : ""}.`,
      bookingId: reference,
      bookingReference: data.reference ?? reference,
      applicantUid: user.uid,
      action: response === "accept" ? "reschedule_accepted" : "reschedule_declined",
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
      adminLink: "/admin/bookings",
    });
  });
}

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Admin manually marks an overdue active booking incomplete. */
export async function markBookingIncomplete(reference: string) {
  const bookingRef = doc(db, COLLECTION, reference);
  const notificationRef = doc(collection(db, "adminNotifications"));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const data = snap.data();
    const today = todayIso();
    if (!(String(data.date ?? "") < today) || !["Pending", "Confirmed", "In progress"].includes(data.status)) {
      throw new Error("Only past unfinished bookings can be marked incomplete.");
    }
    if (data.rescheduleProposal) throw new Error("This booking has a reschedule awaiting the customer's response.");
    const reason = "Marked incomplete by admin because the booking date passed without completion.";
    tx.update(bookingRef, {
      status: "Incomplete",
      statusReason: reason,
      updatedAt: serverTimestamp(),
      history: arrayUnion(reason),
    });
    tx.set(notificationRef, {
      type: "booking_update",
      title: "Booking marked incomplete",
      message: `Booking ${data.reference ?? reference} was manually marked incomplete.`,
      bookingId: reference,
      bookingReference: data.reference ?? reference,
      applicantUid: data.userId ?? "",
      action: "booking_marked_incomplete",
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
      adminLink: "/admin/bookings",
    });
  });
}

/** Call this when the payment has been received. */
export async function confirmPayment(reference: string) {
  await updateDoc(doc(db, COLLECTION, reference), {
    paymentStatus: "Paid",
    history: arrayUnion("Payment confirmed"),
    updatedAt: serverTimestamp(),
  });
}

/* ---------------- helpers for showing bookings ---------------- */

/** "9:00 AM" -> hours and minutes in 24h time. */
function parseTime(time: string) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time.trim());
  if (!m) return { h: 0, min: 0 };
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return { h, min: Number(m[2]) };
}

/** When the clean starts (date + arrival time) as a Date. */
export function bookingStartsAt(b: Pick<BookingRecord, "date" | "time">): Date {
  const [y, mo, d] = b.date.split("-").map(Number);
  const { h, min } = parseTime(b.time);
  return new Date(y, (mo || 1) - 1, d || 1, h, min);
}

/** A booking that is still "live" (not finished, declined or cancelled). */
export const isActiveStatus = (s: BookingStatus) => s === "Pending" || s === "Confirmed" || s === "In progress";

/** Active AND its date is today or later. Used for the "Upcoming" list. */
export function isUpcoming(b: BookingRecord) {
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return isActiveStatus(b.status) && b.date >= todayIso;
}

/** The earliest active booking whose start time has not passed yet (the "Your next clean" card). */
export function findNextClean(bookings: BookingRecord[]): BookingRecord | null {
  const now = Date.now();
  return (
    bookings
      .filter((b) => isActiveStatus(b.status) && (b.status === "In progress" || bookingStartsAt(b).getTime() >= now))
      .sort((a, b) => bookingStartsAt(a).getTime() - bookingStartsAt(b).getTime())[0] ?? null
  );
}

/** Customers may cancel while a booking is Pending or Confirmed. (Refunds are handled by an admin.) */
export const canCancel = (b: BookingRecord) => b.status === "Pending" || b.status === "Confirmed";

export async function cancelMyBooking(reference: string) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in to cancel this booking.");
  const bookingRef = doc(db, COLLECTION, reference);
  const notificationRef = doc(collection(db, "adminNotifications"));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const data = snap.data();
    if (data.userId !== user.uid) throw new Error("You can only cancel your own booking.");
    if (!["Pending", "Confirmed"].includes(data.status)) throw new Error("This booking can no longer be cancelled.");
    tx.update(bookingRef, {
      status: "Cancelled",
      statusReason: "Cancelled by the customer.",
      rescheduleProposal: deleteField(),
      history: arrayUnion("Cancelled by the customer"),
      updatedAt: serverTimestamp(),
    });
    tx.set(notificationRef, {
      type: "booking_update",
      title: "Customer cancelled booking",
      message: `${data.customerName ?? "Customer"} cancelled booking ${data.reference ?? reference}.`,
      bookingId: reference,
      bookingReference: data.reference ?? reference,
      applicantUid: user.uid,
      action: "booking_cancelled_by_customer",
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
      adminLink: "/admin/bookings",
    });
  });
}


export type BookingAvailability = {
  blocks: Record<string, string>;
  closedDays: number[];
  openDates: string[];
};

const AVAILABILITY_DOC = doc(db, "bookingAvailability", "calendar");

/**
 * Listen to the shared booking availability document.
 */
export function subscribeToBookingAvailability(
  onData: (availability: BookingAvailability) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    AVAILABILITY_DOC,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({
          blocks: {},
          closedDays: [],
          openDates: [],
        });
        return;
      }

      const data = snapshot.data();

      onData({
        blocks: data.blocks && typeof data.blocks === "object" && !Array.isArray(data.blocks) ? data.blocks : {},
        closedDays: Array.isArray(data.closedDays) ? data.closedDays.filter((day: unknown): day is number => typeof day === "number") : [],
        openDates: Array.isArray(data.openDates) ? data.openDates.filter((date: unknown): date is string => typeof date === "string") : [],
      });
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function setBlockedDate(
  date: string,
  reason: string | null,
) {
  const availabilityRef = doc(db, "bookingAvailability", "calendar");

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(availabilityRef);
    const data = snapshot.exists() ? snapshot.data() : {};
    const blocks: Record<string, string> = data.blocks && typeof data.blocks === "object" && !Array.isArray(data.blocks)
      ? { ...data.blocks }
      : {};
    const openDates: string[] = Array.isArray(data.openDates)
      ? data.openDates.filter((value: unknown): value is string => typeof value === "string")
      : [];

    if (reason) {
      blocks[date] = reason;
      const index = openDates.indexOf(date);
      if (index >= 0) openDates.splice(index, 1);
    } else {
      delete blocks[date];
      if (!openDates.includes(date)) openDates.push(date);
    }

    const update = { blocks, openDates, updatedAt: serverTimestamp() };
    if (snapshot.exists()) {
      // update() replaces the top-level blocks map, so deleted date keys are actually removed.
      transaction.update(availabilityRef, update);
    } else {
      transaction.set(availabilityRef, { ...update, closedDays: [] });
    }
  });
}

    export async function setBookingClosedDays(
      closedDays: number[],
    ) {
      const availabilityRef = doc(
        db,
        "bookingAvailability",
        "calendar",
      );

      await setDoc(
        availabilityRef,
        {
          closedDays,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }

    export async function toggleBookingClosedDay(day: number) {
  const availabilityRef = doc(db, "bookingAvailability", "calendar");

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(availabilityRef);
    const data = snapshot.exists() ? snapshot.data() : {};

    const currentDays: number[] = Array.isArray(data.closedDays)
      ? data.closedDays.filter(
          (value: unknown): value is number =>
            typeof value === "number",
        )
      : [];

    const nextDays = currentDays.includes(day)
      ? currentDays.filter((value) => value !== day)
      : [...currentDays, day];

    nextDays.sort((a, b) => a - b);

    transaction.set(
      availabilityRef,
      {
        closedDays: nextDays,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    return nextDays;
  });
}