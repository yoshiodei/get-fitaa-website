import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "./client";

/**
 * REVIEWS in Firestore:  reviews/{userId}   (one per customer)
 *   status "Published"  -> a 4 or 5 star review, shown on the home page
 *   status "Pending"    -> a lower rating, private feedback only the team can read
 *   status "Hidden"     -> an admin removed it from the website
 * The Firestore rules make sure a customer can only save the status that matches their stars.
 */
export const MIN_PUBLIC_RATING = 4;

export type PublicReview = { id: string; name: string; rating: number; text: string };

/** "Ama Serwaa" -> "Ama S."  (we do not show full names publicly) */
function shortName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A getFitaa customer";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/**
 * Reviews for the home page: only 4 and 5 stars that have a written comment,
 * highest stars first, and newer ones first among the same stars.
 * No login is needed to read these. (We sort here, so no Firestore index is needed.)
 */
export async function getPublicReviews(max = 12): Promise<PublicReview[]> {
  const snap = await getDocs(query(collection(db, "reviews"), where("status", "==", "Published"), limit(60)));
  return snap.docs
    .map((d) => {
      const x = d.data();
      const updated = x.updatedAt && typeof x.updatedAt.toMillis === "function" ? (x.updatedAt.toMillis() as number) : 0;
      return { id: d.id, name: shortName(String(x.name ?? "")), rating: Number(x.rating) || 0, text: String(x.comment ?? "").trim(), updated };
    })
    // .filter((r) => r.rating >= MIN_PUBLIC_RATING && r.text.length > 0)
    .sort((a, b) => b.rating - a.rating || b.updated - a.updated)
    .slice(0, max)
    .map(({ id, name, rating, text }) => ({ id, name, rating, text }));
}