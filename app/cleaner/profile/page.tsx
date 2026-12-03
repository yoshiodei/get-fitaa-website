import type { Metadata } from "next";
import CleanerDashboard from "@/components/cleaner/CleanerDashboard";

export const metadata: Metadata = {
  title: "Cleaner Profile | getFitaa",
  description: "View your cleaner profile and manage job invitations and accepted jobs.",
  robots: { index: false, follow: false },
};

export default function CleanerProfilePage() {
  return <CleanerDashboard />;
}
