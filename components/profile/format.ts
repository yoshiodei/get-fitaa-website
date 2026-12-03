/** "2026-10-24" -> { weekday: "Sat", day: "24", month: "Oct", year: "2026", long: "Sat, 24 Oct 2026" } (no time zone surprises) */
export function formatBookingDate(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  const opts = { timeZone: "UTC" } as const;
  return {
    weekday: d.toLocaleDateString("en-GB", { ...opts, weekday: "short" }),
    day: d.toLocaleDateString("en-GB", { ...opts, day: "numeric" }),
    month: d.toLocaleDateString("en-GB", { ...opts, month: "short" }),
    year: d.toLocaleDateString("en-GB", { ...opts, year: "numeric" }),
    long: d.toLocaleDateString("en-GB", { ...opts, weekday: "short", day: "numeric", month: "short", year: "numeric" }),
  };
}

export const money = (n: number) => `₵ ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;