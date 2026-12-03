import { formatLockDate } from "@/lib/firebase/account";

/** Explains why a form is switched off and when it opens again. */
export default function LockNotice({ until, what }: { until: Date; what: string }) {
  return (
    <div role="status" className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0 text-amber-700">
        <path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <p>
        You can change your {what} again on <span className="font-bold">{formatLockDate(until)}</span>. For your security, {what} are locked for 7 days after your account is created or after each change.
      </p>
    </div>
  );
}