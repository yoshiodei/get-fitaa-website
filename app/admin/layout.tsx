import type { Metadata } from "next";
import type { ReactNode } from "react";
import AdminShell from "@/components/admin/AdminShell";
import RequireAuth from "@/components/auth/RequireAuth";

export const metadata: Metadata = {
  title: { default: "Admin | getFitaa", template: "%s | getFitaa Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  // Only signed-in users whose profile has role "admin" get in.
  return (
    <RequireAuth roles={["admin"]}>
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  );
}