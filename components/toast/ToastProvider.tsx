"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type ToastType = "info" | "success" | "error";
type ToastOptions = { type?: ToastType; duration?: number };
type ToastItem = { id: number; message: string; type: ToastType };

type ToastCtx = {
  /** Show a message at the bottom of the screen. It disappears by itself after a few seconds. */
  showToast: (message: string, options?: ToastOptions) => void;
};

const Ctx = createContext<ToastCtx | null>(null);

const STYLES: Record<ToastType, { box: string; icon: string }> = {
  info: { box: "bg-[#0B3D22]", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01" },
  success: { box: "bg-[#0E7C3A]", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6" },
  error: { box: "bg-red-600", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v5M12 16h.01" },
};

/**
 * Put this once in the root layout (above everything else). Because it lives above the pages,
 * a toast keeps showing when the visitor is sent to another page, for example to the login page.
 *
 * Use it anywhere in a client component:
 *   const { showToast } = useToast();
 *   showToast("Saved!", { type: "success" });
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const showToast = useCallback<ToastCtx["showToast"]>((message, options) => {
    const id = Date.now() + Math.random();
    // show the same message only once, and keep at most 3 on screen
    setToasts((t) => [...t.filter((x) => x.message !== message).slice(-2), { id, message, type: options?.type ?? "info" }]);
    timers.current.set(id, setTimeout(() => dismiss(id), options?.duration ?? 5000));
  }, [dismiss]);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  return (
    <Ctx.Provider value={{ showToast }}>
      {children}

      {/* The live region stays on the page so screen readers announce each new message */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-5 z-[200] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl px-4 py-3 shadow-xl shadow-black/20 ${STYLES[t.type].box}`}>
            <span className="mt-0.5 shrink-0 text-white">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={STYLES[t.type].icon} /></svg>
            </span>
            <p className="min-w-0 flex-1 text-sm font-semibold leading-snug"><span className="text-white">{t.message}</span></p>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss message" className="shrink-0 rounded p-0.5 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <span className="text-white">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </span>
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useToast must be used inside <ToastProvider>");
  return c;
}