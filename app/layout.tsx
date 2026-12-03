import type { Metadata } from "next";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { ToastProvider } from "@/components/toast/ToastProvider";
import "./globals.css";

/**
 * ROOT layout: only the things every page shares (html, body, global CSS).
 * The navbar, footer and page width live in the route-group layouts:
 *   app/(main)/layout.tsx    -> full navbar (home, about, faq, ...)
 *   app/(simple)/layout.tsx  -> simple navbar (book, login, signup, ...)
 */
export const metadata: Metadata = {
  title: "CleanGo | Clean Homes. Brighter Lives.",
  description: "Book trusted, certified cleaners for your home or office.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white antialiased">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}