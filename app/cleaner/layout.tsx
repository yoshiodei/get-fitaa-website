import type { ReactNode } from "react";
import RequireAuth from "@/components/auth/RequireAuth";
import PageShell from "@/components/PageShell";
import SimpleNavbar from "@/components/SimpleNavbar";
import SimpleFooter from "@/components/SimpleFooter";

export default function CleanerLayout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={["cleaner"]}><PageShell><SimpleNavbar /><main>{children}</main><SimpleFooter /></PageShell></RequireAuth>;
}
