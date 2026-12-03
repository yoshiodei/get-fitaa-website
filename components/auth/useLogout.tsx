"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@/components/toast/ToastProvider";
import { useAuth } from "./AuthProvider";

/**
 * Returns a function that logs the visitor out, shows a toast and sends them to the home page.
 *
 *   const logOut = useLogout();
 *   <button onClick={logOut}>Log out</button>
 */
export function useLogout() {
  const { signOut } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  return async function logOut() {
    try {
      await signOut();
      showToast("You have been logged out. See you soon!", { type: "success" });
      router.push("/");
    } catch {
      showToast("We could not log you out. Please try again.", { type: "error" });
    }
  };
}