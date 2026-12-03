"use client";

import {
  browserLocalPersistence, browserSessionPersistence, createUserWithEmailAndPassword, onAuthStateChanged,
  sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut as fbSignOut, updateProfile, type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { auth, db } from "@/lib/firebase/client";
import { deleteAccount as deleteAccountFn, DEFAULT_NOTIFICATIONS, type NotificationPrefs } from "@/lib/firebase/account";

export type Role = "customer" | "cleaner" | "admin";
export type Profile = {
  uid: string; firstName: string; lastName: string; name: string; email: string; phone: string; role: Role; profilePhotoUrl?: string;
  /** when the account was created, and when details / password were last changed (used for the one-week lock) */
  createdAt: Date | null; detailsUpdatedAt: Date | null; passwordChangedAt: Date | null;
  notifications: NotificationPrefs;
};

type AuthCtx = {
  user: User | null;
  profile: Profile | null;
  /** true until Firebase has told us whether someone is signed in */
  loading: boolean;
  signIn: (email: string, password: string, remember: boolean) => Promise<Profile | null>;
  signUp: (input: { firstName: string; lastName: string; email: string; phone: string; password: string }) => Promise<Profile>;
  signOut: () => Promise<void>;
  /** true while a log out is in progress, so protected pages do not redirect to /login */
  isSigningOut: () => boolean;
  /** reload the profile from Firestore after something changed */
  refreshProfile: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

/** Where each kind of user lands after signing in. */
export const homeFor = (role: Role | undefined) => (role === "admin" ? "/admin" : role === "cleaner" ? "/cleaner/profile" : "/profile");

/** Only allow redirects to pages on this site (stops "?next=https://evil.com"). */
export const safeNext = (next: string | null) => (next && next.startsWith("/") && !next.startsWith("//") ? next : null);

/** Turns Firebase error codes into messages a customer can understand. */
export function friendlyAuthError(err: unknown) {
  const code = (err as { code?: string })?.code ?? "";
  // Always log the real Firebase code so problems are easy to diagnose in the browser console
  console.error("Firebase error:", code || err);
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-login-credentials":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try logging in instead.";
    case "auth/weak-password":
      return "Choose a stronger password (at least 8 characters).";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "No internet connection. Check your network and try again.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact support.";
    case "auth/requires-recent-login":
      return "For your security, please log out, log back in and try again.";
    case "auth/operation-not-allowed":
      return "Email sign-up is not switched on yet. In the Firebase console, open Authentication > Sign-in method and enable Email/Password.";
    case "auth/configuration-not-found":
      return "Firebase Authentication is not set up yet. In the Firebase console, open Authentication and press Get started.";
    case "auth/invalid-api-key":
    case "auth/api-key-not-valid.-please-pass-a-valid-api-key.":
      return "The Firebase API key in .env.local is not valid. Check it and restart the dev server.";
    case "permission-denied":
    case "firestore/permission-denied":
      return "We could not save your details. Please try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

async function loadProfile(user: User): Promise<Profile> {
  const snap = await getDoc(doc(db, "users", user.uid));
  // "estimate" gives a usable time even for a timestamp the server has only just written
  const d = snap.exists() ? snap.data({ serverTimestamps: "estimate" }) : {};
  const toDate = (v: unknown) => (v && typeof (v as { toDate?: unknown }).toDate === "function" ? (v as { toDate: () => Date }).toDate() : null);
  const fullName = (d.name as string) || user.displayName || "";
  const [first = "", ...rest] = fullName.split(" ");
  return {
    uid: user.uid,
    firstName: (d.firstName as string) || first,
    lastName: (d.lastName as string) || rest.join(" "),
    name: fullName,
    email: (d.email as string) || user.email || "",
    phone: (d.phone as string) || "",
    profilePhotoUrl: (d.profilePhotoUrl as string) || user.photoURL || "",
    role: (["customer", "cleaner", "admin"].includes(d.role) ? d.role : "customer") as Role,
    createdAt: toDate(d.createdAt),
    detailsUpdatedAt: toDate(d.detailsUpdatedAt),
    passwordChangedAt: toDate(d.passwordChangedAt),
    notifications: { ...DEFAULT_NOTIFICATIONS, ...(d.notifications ?? {}) },
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const signingOut = useRef(false);
  const pathname = usePathname();

  // once we have arrived on another page, the log out is finished
  useEffect(() => {
    signingOut.current = false;
  }, [pathname]);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setLoading(false);
        return;
      }
      try {
        setProfile(await loadProfile(u));
      } catch {
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const signIn = useCallback<AuthCtx["signIn"]>(async (email, password, remember) => {
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      const p = await loadProfile(cred.user);
      setProfile(p);
      return p;
    } catch {
      return null;
    }
  }, []);

  const signUp = useCallback<AuthCtx["signUp"]>(async ({ firstName, lastName, email, phone, password }) => {
    const first = firstName.trim();
    const last = lastName.trim();
    const fullName = `${first} ${last}`;
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: fullName });
    // New accounts are always customers. Admin and cleaner roles are given by an admin (see firestore.rules).
    await setDoc(doc(db, "users", cred.user.uid), {
      firstName: first,
      lastName: last,
      name: fullName,
      email: email.trim(),
      phone: phone.trim(),
      role: "customer",
      createdAt: serverTimestamp(),
    });
    const p = await loadProfile(cred.user);
    setProfile(p);
    return p;
  }, []);

  const signOut = useCallback(async () => {
    signingOut.current = true;
    try {
      await fbSignOut(auth);
    } catch (err) {
      signingOut.current = false;
      throw err;
    }
  }, []);

  const isSigningOut = useCallback(() => signingOut.current, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) setProfile(await loadProfile(auth.currentUser));
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    signingOut.current = true; // stops protected pages from sending the visitor to /login
    try {
      await deleteAccountFn(password);
      setProfile(null);
    } catch (err) {
      signingOut.current = false;
      throw err;
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      // Don't reveal whether an account exists for this email
      if ((err as { code?: string }).code === "auth/user-not-found") return;
      throw err;
    }
  }, []);

  return <Ctx.Provider value={{ user, profile, loading, signIn, signUp, signOut, isSigningOut, refreshProfile, deleteAccount, resetPassword }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside <AuthProvider>");
  return c;
}