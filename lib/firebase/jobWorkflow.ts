"use client";

import {
  arrayUnion,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import type { WorkMedia } from "@/lib/firebase/bookings";
import { saveWorkFiles, deleteEvidenceMedia } from "@/lib/firebase/jobEvidence";

export async function uploadWorkFiles(bookingId: string, cleanerId: string, files: File[]): Promise<WorkMedia[]> {
  return saveWorkFiles(bookingId, cleanerId, files);
}

/** Save proof-of-clean without completing the booking. Only the assigned supervisor may do this. */
export async function saveBookingWorkEvidence(bookingId: string, media: WorkMedia[]) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again.");
  if (!media.length) throw new Error("Choose at least one photo or video before submitting proof.");
  if (media.some((item) =>
    item.uploadedBy !== user.uid ||
    !(item.provider === "mock"
      ? item.storagePath.startsWith(`mock://work/${bookingId}/${user.uid}/`)
      : item.storagePath.startsWith(`booking-evidence/${bookingId}/${user.uid}/work/`))
  )) {
    throw new Error("The proof files do not belong to this supervisor and booking.");
  }

  const bookingRef = doc(db, "bookings", bookingId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const booking = snap.data();

    if (booking.userId === user.uid) throw new Error("The customer cannot submit cleaner work evidence.");
    if (String(booking.supervisorId ?? "") !== user.uid) throw new Error("Only the assigned supervisor can submit proof of clean.");
    if (!Array.isArray(booking.cleaners) || !booking.cleaners.includes(user.uid)) throw new Error("You are not assigned to this booking.");
    if (!["Confirmed", "In progress"].includes(String(booking.status))) throw new Error("This booking is not open for proof submission.");

    const existing = Array.isArray(booking.workMedia) ? booking.workMedia as WorkMedia[] : [];
    const existingPaths = new Set(existing.map((item) => item.storagePath));
    const merged = [
      ...existing,
      ...media.filter((item) => !existingPaths.has(item.storagePath)),
    ];

    tx.update(bookingRef, {
      workMedia: merged,
      evidenceProvider: merged.every((item) => item.provider === "mock") ? "mock" : "firebase",
      updatedAt: serverTimestamp(),
      history: arrayUnion(`Supervisor submitted ${media.length} proof-of-clean file(s)`),
    });
  });
}

/** Complete only after proof has already been saved to the booking. */
export async function completeBookingAsSupervisor(bookingId: string) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again.");

  const bookingRef = doc(db, "bookings", bookingId);
  const customerNotificationRef = doc(collection(db, "customerNotifications"));

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const booking = snap.data();

    if (booking.userId === user.uid) throw new Error("The customer cannot complete cleaner work.");
    if (String(booking.supervisorId ?? "") !== user.uid) throw new Error("Only the assigned supervisor can mark this clean as complete.");
    if (!Array.isArray(booking.cleaners) || !booking.cleaners.includes(user.uid)) throw new Error("You are not assigned to this booking.");
    if (!["Confirmed", "In progress"].includes(String(booking.status))) throw new Error("This booking is no longer awaiting completion.");

    const media = Array.isArray(booking.workMedia) ? booking.workMedia as WorkMedia[] : [];
    const ownEvidence = media.filter((item) =>
      item.uploadedBy === user.uid &&
      (item.provider === "mock"
        ? item.storagePath.startsWith(`mock://work/${bookingId}/${user.uid}/`)
        : item.storagePath.startsWith(`booking-evidence/${bookingId}/${user.uid}/work/`))
    );
    if (!ownEvidence.length) {
      throw new Error("Submit at least one proof-of-clean photo or video before marking the clean complete.");
    }
    if (booking.reviewStatus === "submitted" || booking.reviewStatus === "skipped") {
      throw new Error("This booking's review process has already been closed.");
    }

    tx.update(bookingRef, {
      status: "Completed",
      completedAt: serverTimestamp(),
      reviewStatus: "pending",
      updatedAt: serverTimestamp(),
      history: arrayUnion("Supervisor marked the clean complete after submitting proof of clean"),
    });
    tx.set(customerNotificationRef, {
      userId: booking.userId,
      type: "review_request",
      title: "Your clean is complete",
      message: `Your ${booking.serviceName ?? "clean"} is complete. Share your rating for the service and cleaning team.`,
      bookingId,
      bookingReference: booking.reference ?? bookingId,
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
      href: "/profile#bookings",
    });
  });
}

export async function submitBookingReview(input: {
  bookingId: string;
  overallRating: number;
  cleanerRatings: Record<string, number>;
  sameRating: boolean;
  comment: string;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in to leave a review.");
  const overall = Math.round(input.overallRating);
  if (!Number.isFinite(overall) || overall < 1 || overall > 5) throw new Error("Choose an overall rating from 1 to 5 stars.");
  const ratings = Object.fromEntries(Object.entries(input.cleanerRatings).map(([id, value]) => [id, Math.round(value)]));
  if (Object.values(ratings).some((value) => !Number.isFinite(value) || value < 1 || value > 5)) throw new Error("Rate every cleaner from 1 to 5 stars.");
  const bookingRef = doc(db, "bookings", input.bookingId);
  const reviewRef = doc(db, "bookingReviews", input.bookingId);
  const customerNotificationRef = doc(collection(db, "customerNotifications"));

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const booking = snap.data();
    if (booking.userId !== user.uid) throw new Error("You can only review your own booking.");
    if (booking.status !== "Completed") throw new Error("You can review this booking after the clean is complete.");
    if (booking.reviewStatus === "submitted" || booking.customerReview) throw new Error("You have already reviewed this clean.");
    if (booking.reviewStatus === "skipped") throw new Error("You chose to close this review request.");
    const cleanerIds: string[] = Array.isArray(booking.cleaners) ? booking.cleaners : [];
    if (cleanerIds.length === 0) throw new Error("This booking has no assigned cleaners to rate.");
    const finalRatings = input.sameRating
      ? Object.fromEntries(cleanerIds.map((id) => [id, overall]))
      : ratings;
    if (cleanerIds.some((id) => !finalRatings[id] || finalRatings[id] < 1 || finalRatings[id] > 5)) {
      throw new Error("Please rate each cleaner, or turn on the same rating for everyone.");
    }
    const reviewerName = String(booking.customerName || user.displayName || "Customer").trim() || "Customer";
    const review = {
      overallRating: overall,
      cleanerRatings: finalRatings,
      sameRating: input.sameRating,
      comment: input.comment.trim().slice(0, 1200),
      reviewerId: user.uid,
      reviewerName,
      submittedAt: serverTimestamp(),
    };
    tx.update(bookingRef, {
      customerReview: review,
      reviewStatus: "submitted",
      updatedAt: serverTimestamp(),
      history: arrayUnion("Customer submitted service and cleaner ratings"),
    });
    tx.set(reviewRef, {
      bookingId: input.bookingId,
      bookingReference: booking.reference ?? input.bookingId,
      customerId: user.uid,
      reviewerId: user.uid,
      reviewerName,
      cleanerIds,
      serviceName: booking.serviceName ?? "Cleaning service",
      serviceDate: booking.date ?? "",
      serviceRating: overall,
      cleanerRatings: finalRatings,
      sameRating: input.sameRating,
      comment: input.comment.trim().slice(0, 1200),
      createdAt: serverTimestamp(),
    });
    tx.set(customerNotificationRef, {
      userId: user.uid,
      type: "review_submitted",
      title: "Thanks for your feedback",
      message: "Your rating has been saved. Thank you for helping us improve getFitaa.",
      bookingId: input.bookingId,
      status: "unread",
      isRead: false,
      createdAt: serverTimestamp(),
    });
  });
}

/**
 * Lets the booking owner close the appreciation/review request without leaving a rating.
 * The skipped state is persisted so the card does not return on the next profile visit.
 */
export async function dismissBookingReview(bookingId: string) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again.");
  const bookingRef = doc(db, "bookings", bookingId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists()) throw new Error("Booking not found.");
    const booking = snap.data();
    if (booking.userId !== user.uid) throw new Error("You can only close the review request for your own booking.");
    if (booking.status !== "Completed") throw new Error("This review request is no longer available.");
    if (booking.reviewStatus === "submitted" || booking.customerReview) throw new Error("This booking has already been reviewed.");
    if (booking.reviewStatus === "skipped") return;

    tx.update(bookingRef, {
      reviewStatus: "skipped",
      reviewDismissedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      history: arrayUnion("Customer closed the review request without leaving a rating"),
    });
  });
}

export async function deleteWorkMedia(media: WorkMedia[]) {
  await deleteEvidenceMedia(media);
}
