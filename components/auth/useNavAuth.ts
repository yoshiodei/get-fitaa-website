"use client";

import { homeFor, useAuth } from "./AuthProvider";
import { useLoginGate } from "./useLoginGate";

/**
 * What the navbar needs to know about the visitor.
 *  - loggedIn / loading:  who is signed in (loading = Firebase hasn't answered yet)
 *  - accountHref:         the signed-in visitor's own page (customer, cleaner or admin)
 *  - bookHref:            where "Book a Clean" goes (the login page when signed out)
 *  - onBookClick:         shows the "please log in" toast when signed out
 */
export function useNavAuth() {
  const { user, profile, loading } = useAuth();
  const gate = useLoginGate();
  return {
    loggedIn: !!user,
    isCleaner: profile?.role === "cleaner",
    loading,
    accountHref: homeFor(profile?.role ?? "customer"),
    bookHref: gate.hrefFor("/book"),
    onBookClick: gate.notify("Please log in to book a clean."),
  };
}