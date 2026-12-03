"use client";

import { useToast } from "@/components/toast/ToastProvider";
import { useAuth } from "./AuthProvider";

/**
 * Use this for any button or link that is only for logged-in users.
 *
 *   const gate = useLoginGate();
 *   <Link href={gate.hrefFor("/book")} onClick={gate.notify("Please log in to book a clean.")}>Book</Link>
 *
 * Signed-out visitors are taken to the login page (and brought back to /book after logging in),
 * and see a toast explaining why. Signed-in visitors just go to the page.
 */
export function useLoginGate() {
  const { user, loading } = useAuth();
  const { showToast } = useToast();
  const locked = !loading && !user; // "loading" = Firebase hasn't answered yet, so don't block anyone

  return {
    locked,
    hrefFor: (path: string) => (locked ? `/login?next=${encodeURIComponent(path)}` : path),
    notify: (message: string) => () => {
      if (locked) showToast(message, { type: "info" });
    },
  };
}