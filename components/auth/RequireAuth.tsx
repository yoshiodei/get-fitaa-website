"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useToast } from "@/components/toast/ToastProvider";
import { homeFor, useAuth, type Role } from "./AuthProvider";

/**
 * Wrap a page in this to keep signed-out visitors (and the wrong kind of user) out.
 *   <RequireAuth>...</RequireAuth>                       any signed-in user
 *   <RequireAuth roles={["admin"]}>...</RequireAuth>     admins only
 *
 * This is a convenience for the visitor. The real protection for your data is the Firestore
 * security rules, which are checked on Google's servers no matter what the browser does.
 */
export default function RequireAuth({ roles, message, children }: { roles?: Role[]; message?: string; children: ReactNode }) {
  const { user, profile, loading, isSigningOut } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const pathname = usePathname();

  const allowed = !!user && !!profile && (!roles || roles.includes(profile.role));

  useEffect(() => {
    if (loading) return;
    if (!user) {
      if (!isSigningOut()) {
        if (message) showToast(message, { type: "info" });
        router.replace(`/login?next=${encodeURIComponent(pathname + window.location.search)}`);
      }
    }
    else if (profile && roles && !roles.includes(profile.role)) router.replace(homeFor(profile.role));
  }, [loading, user, profile, roles, router, pathname, isSigningOut, message, showToast]);

  if (!allowed) {
  const profileFailed = !loading && !!user && !profile;

  return (
    <div
      role="status"
      className="flex min-h-[50vh] items-center justify-center px-4 text-center text-sm font-semibold text-neutral-600"
    >
      {profileFailed ? (
        <div className="max-w-md">
          <p className="text-neutral-800">
            We couldn't load your account details.
          </p>

          <p className="mt-2 text-sm font-normal">
            Please check your connection and try again.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-[#0E7C3A] px-5 py-2.5 text-white"
          >
            Try again
          </button>
        </div>
      ) : (
        "Checking your account..."
      )}
    </div>
  );
}
  return <>{children}</>;
}