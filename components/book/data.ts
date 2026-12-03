/**
 * SAMPLE PRICING for the booking calculator: replace with your real rates.
 *
 * How the estimate works (no per-cleaner pricing, and the area never adds a charge):
 *  1. Each service + property type has a STARTING price. It covers the smallest bedroom count for that
 *     property type plus 1 living room/hall, 1 kitchen and 1 bathroom/toilet.
 *  2. Every extra bedroom adds the "perExtraBedroom" amount for that service and property type.
 *  3. (Standard / Deep only) every extra living room, kitchen or bathroom adds a small amount.
 *  4. Each additional space the customer switches on (staircase, garage...) adds its price.
 *
 * Prices you gave:  Standard small 370 (1 bedroom) and 540 (2 bedrooms) | Deep small 450, medium 850, large 1550
 *                   | Move small 450 (1 bedroom).
 * Prices I worked out from those (edit them freely): Standard medium 710, large 1300 | Move medium 850, large 1550
 *                   | the per-extra-bedroom amounts and the extra hall / kitchen / bathroom amounts.
 */
export type ServiceId = "standard" | "deep" | "move";

export type ServiceOption = {
  id: ServiceId;
  name: string;
  price: number; // "from" price shown on the card
  description: string;
  image: string;
};

export const SERVICE_OPTIONS: ServiceOption[] = [
  { id: "standard", name: "Standard Clean", price: 370, description: "Regular upkeep for your home.", image: "/images/services/standard-clean.jpg" },
  { id: "deep", name: "Deep Clean", price: 450, description: "A top-to-bottom scrub.", image: "/images/services/deep-clean.jpg" },
  { id: "move", name: "Move-In / Move-Out", price: 450, description: "Spotless before or after a move.", image: "/images/services/move-in-out.jpg" },
];

/* ---------------- Property types ---------------- */
export type PropertyId = "small" | "medium" | "large";
export type PropertyType = { id: PropertyId; name: string; bedrooms: string; min: number; max: number };

export const PROPERTY_TYPES: PropertyType[] = [
  { id: "small", name: "Small Home", bedrooms: "1-2 bedrooms", min: 1, max: 2 },
  { id: "medium", name: "Medium Home", bedrooms: "3 bedrooms", min: 3, max: 3 },
  { id: "large", name: "Large Home", bedrooms: "4+ bedrooms", min: 4, max: 10 },
];
export const propertyById = (id: PropertyId) => PROPERTY_TYPES.find((p) => p.id === id) ?? PROPERTY_TYPES[0];

/* ---------------- Rooms to clean ---------------- */
export type RoomKey = "bedrooms" | "halls" | "kitchens" | "bathrooms";
export type Rooms = Record<RoomKey, number>;

export const ROOM_INFO: Record<RoomKey, { label: string; plural: string; hint: string; min: number; max: number }> = {
  bedrooms: { label: "Bedroom", plural: "Bedrooms", hint: "Rooms where people sleep", min: 1, max: 10 }, // real range depends on the property type
  halls: { label: "Living Room / Hall", plural: "Living Rooms / Halls", hint: "Sitting rooms and halls", min: 1, max: 5 },
  kitchens: { label: "Kitchen", plural: "Kitchens", hint: "Cooking and dining areas", min: 1, max: 3 },
  bathrooms: { label: "Bathroom / Toilet", plural: "Bathrooms / Toilets", hint: "Bathrooms and toilets", min: 1, max: 10 },
};
export const ROOM_KEYS: RoomKey[] = ["bedrooms", "halls", "kitchens", "bathrooms"];

/** Allowed count for a room type. Bedrooms depend on the property type; the others start at 1. */
export function roomRange(key: RoomKey, propertyId: PropertyId) {
  if (key === "bedrooms") {
    const p = propertyById(propertyId);
    return { min: p.min, max: p.max };
  }
  return { min: ROOM_INFO[key].min, max: ROOM_INFO[key].max };
}

export const defaultRooms = (propertyId: PropertyId): Rooms => ({ bedrooms: propertyById(propertyId).min, halls: 1, kitchens: 1, bathrooms: 1 });

/* ---------------- Additional spaces and features ---------------- */
export const ADDITIONAL_SPACES = [
  { id: "staircase", label: "Staircase", price: 40 },
  { id: "garage", label: "Garage", price: 50 },
  { id: "balcony", label: "Balcony / Veranda", price: 30 },
  { id: "laundry", label: "Laundry room", price: 30 },
  { id: "store", label: "Store room", price: 30 },
  { id: "office", label: "Home Office / Study", price: 40 },
  { id: "entrance", label: "Entrance / Porch", price: 30 },
  { id: "compound", label: "Outdoor compound / Yard", price: 60 },
];

/* ---------------- Pricing ---------------- */
const BEDROOM_PRICING: Record<ServiceId, Record<PropertyId, { start: number; perExtra: number }>> = {
  standard: { small: { start: 370, perExtra: 170 }, medium: { start: 710, perExtra: 0 }, large: { start: 1300, perExtra: 210 } },
  deep: { small: { start: 450, perExtra: 200 }, medium: { start: 850, perExtra: 0 }, large: { start: 1550, perExtra: 250 } },
  move: { small: { start: 450, perExtra: 200 }, medium: { start: 850, perExtra: 0 }, large: { start: 1550, perExtra: 250 } },
};

/** Added for each living room / kitchen / bathroom beyond the first. (Not used for Move-In / Move-Out.) */
const EXTRA_ROOM_RATES: Record<"standard" | "deep", Record<"halls" | "kitchens" | "bathrooms", number>> = {
  standard: { halls: 40, kitchens: 50, bathrooms: 40 },
  deep: { halls: 60, kitchens: 80, bathrooms: 60 },
};

export type PriceLine = { label: string; amount: number };

export function calcPrice(input: { service: ServiceOption; propertyId: PropertyId; rooms: Rooms; spaces: string[] }) {
  const { service, propertyId, rooms, spaces } = input;
  const property = propertyById(propertyId);
  const tier = BEDROOM_PRICING[service.id][propertyId];
  const beds = rooms.bedrooms;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const lines: PriceLine[] = [
    { label: `${service.name}: ${property.name}, ${plural(beds, "bedroom", "bedrooms")}`, amount: tier.start + Math.max(0, beds - property.min) * tier.perExtra },
  ];

  if (service.id !== "move") {
    const rates = EXTRA_ROOM_RATES[service.id];
    (["halls", "kitchens", "bathrooms"] as const).forEach((k) => {
      const extra = Math.max(0, rooms[k] - 1);
      if (extra) lines.push({ label: `Extra ${ROOM_INFO[k].label.toLowerCase()} × ${extra}`, amount: extra * rates[k] });
    });
  }

  ADDITIONAL_SPACES.filter((a) => spaces.includes(a.id)).forEach((a) => lines.push({ label: a.label, amount: a.price }));

  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}

/* ---------------- Locations (no extra charge) ---------------- */
export const ZONE_NAMES = ["Spintex", "Nungua", "Klagon", "Tema", "Lashibi"];

export const TIME_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];

export const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export const money = (n: number) => `₵ ${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

export const formatLongDate = (iso: string) =>
  iso
    ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : "";

/* ---------------- Availability (sample rules: replace with your real ones) ---------------- */
export const CLOSED_WEEKDAYS: number[] = [];
export const LEAD_DAYS = 1; // earliest bookable day is tomorrow
export const MAX_MONTHS_AHEAD = 3; // how many months after this one can be booked

/** Dates that cannot be booked, with the reason shown to the customer. */
export const BLOCKED_DATES: Record<string, string> = {
  "2026-10-16": "Fully booked",
  "2026-10-17": "Fully booked",
  "2026-10-23": "Fully booked",
  "2026-10-24": "Fully booked",
  "2026-10-30": "Fully booked",
  "2026-11-06": "Fully booked",
  "2026-11-07": "Fully booked",
  "2026-12-04": "Public holiday",
  "2026-12-25": "Public holiday",
  "2026-12-26": "Public holiday",
  "2027-01-01": "Public holiday",
};

export const addDaysIso = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Returns the reason a date can't be booked, or null when it is available. */
export function dateStatus(iso: string, today: string): string | null {
  if (iso < today) return "Past date";
  if (iso < addDaysIso(today, LEAD_DAYS)) return "Too soon to book";
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay();
  if (CLOSED_WEEKDAYS.includes(weekday)) return "Closed on Sundays";
  if (BLOCKED_DATES[iso]) return BLOCKED_DATES[iso];
  return null;
}