"use client";

import type { ReactNode } from "react";
import { ROOM_INFO, ROOM_KEYS, propertyById, roomRange, type PropertyId, type RoomKey, type Rooms, type ServiceId } from "./data";

const p = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

const ICONS: Record<RoomKey, ReactNode> = {
  bedrooms: <svg {...p}><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" /><circle cx="7" cy="11" r="1.5" /></svg>,
  halls: <svg {...p}><path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z" /><path d="M6 18v2M18 18v2" /></svg>,
  kitchens: <svg {...p}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 9h16M8 6h.01M12 6h.01M8 14h8" /></svg>,
  bathrooms: <svg {...p}><path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2" /></svg>,
};

type Props = {
  rooms: Rooms;
  onChange: (key: RoomKey, value: number) => void;
  propertyId: PropertyId;
  serviceId: ServiceId;
};

export default function RoomCounters({ rooms, onChange, propertyId, serviceId }: Props) {
  const property = propertyById(propertyId);
  // Move-In / Move-Out cleans the whole empty home, so only the bedrooms are needed
  const keys = serviceId === "move" ? (["bedrooms"] as RoomKey[]) : ROOM_KEYS;

  const btn =
    "flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-300 bg-white text-lg font-bold text-neutral-800 transition-colors hover:border-[#0E7C3A] hover:text-[#0E7C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {keys.map((key) => {
          const { min, max } = roomRange(key, propertyId);
          const value = Math.min(Math.max(rooms[key], min), max);
          const fixed = min === max;
          const info = ROOM_INFO[key];
          return (
            <li key={key} className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-4">
              <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E3F4E8] text-[#0E7C3A]">{ICONS[key]}</span>
              <div className="min-w-0 flex-1">
                <p id={`room-${key}`} className="text-sm font-bold text-neutral-900">{info.label}</p>
                <p className="text-xs text-neutral-500">
                  {fixed ? `A ${property.name} has ${min} bedrooms` : key === "bedrooms" ? `${min} to ${max} for a ${property.name}` : `${min} to ${max}`}
                </p>
              </div>
              <div role="group" aria-labelledby={`room-${key}`} className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => onChange(key, value - 1)} disabled={value <= min} aria-label={`Fewer ${info.plural.toLowerCase()}`} className={btn}>−</button>
                <output aria-live="polite" className="w-7 text-center text-lg font-extrabold text-neutral-900">{value}</output>
                <button type="button" onClick={() => onChange(key, value + 1)} disabled={value >= max} aria-label={`More ${info.plural.toLowerCase()}`} className={btn}>+</button>
              </div>
            </li>
          );
        })}
      </ul>
      {serviceId === "move" && (
        <p className="mt-3 rounded-lg bg-[#F1F8F0] px-4 py-3 text-sm text-neutral-700">
          The living room / hall, kitchen and bathrooms are all included in a Move-In / Move-Out clean.
        </p>
      )}
    </div>
  );
}