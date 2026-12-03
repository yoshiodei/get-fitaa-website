/**
 * SAMPLE DATA for the admin dashboard.
 * Everything here is made up and generated the same way on every load.
 * Replace each export with data from your database / API.
 */
import { POSITIONS, type Position } from "@/lib/join/positions";

export const TODAY = "2026-10-13"; // used only to generate the sample data below

/** The real current date (in the browser's time zone) as "YYYY-MM-DD". */
export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const ZONES = ["Spintex", "Nungua", "Klagon", "Tema", "Lashibi"];
export const TIME_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];

/* ---------------- Services, property types, pricing ---------------- */
export type ServiceId = "standard" | "deep" | "move";
export type PropertyId = "small" | "medium" | "large";

export type ServiceItem = { id: ServiceId; name: string; active: boolean; description: string };
export const SERVICES: ServiceItem[] = [
  { id: "standard", name: "Standard Clean", active: true, description: "Regular upkeep for your home." },
  { id: "deep", name: "Deep Clean", active: true, description: "A top-to-bottom scrub." },
  { id: "move", name: "Move-In / Move-Out", active: true, description: "Spotless before or after a move." },
];
export const serviceName = (id: string) => SERVICES.find((s) => s.id === id)?.name ?? id;

export const PROPERTIES: { id: PropertyId; name: string; beds: string }[] = [
  { id: "small", name: "Small Home", beds: "1-2 bedrooms" },
  { id: "medium", name: "Medium Home", beds: "3 bedrooms" },
  { id: "large", name: "Large Home", beds: "4-5 bedrooms" },
];
export const propertyName = (id: string) => PROPERTIES.find((p) => p.id === id)?.name ?? id;

/** Price PER CLEANER for each service and property type. */
export type Rates = Record<ServiceId, Record<PropertyId, number>>;
export const RATES: Rates = {
  standard: { small: 370, medium: 400, large: 430 },
  deep: { small: 450, medium: 490, large: 530 },
  move: { small: 450, medium: 500, large: 550 },
};
export const ZONE_FEES: Record<string, number> = { Spintex: 0, Tema: 20, Nungua: 20, Lashibi: 25, Klagon: 30 };

/** Allowed number of cleaners [min, max] */
export const CLEANER_RANGES: Record<ServiceId, Record<PropertyId, [number, number]>> = {
  standard: { small: [1, 2], medium: [3, 4], large: [4, 5] },
  deep: { small: [1, 2], medium: [3, 4], large: [4, 5] },
  move: { small: [1, 1], medium: [2, 2], large: [3, 4] },
};

/* ---------------- Helpers ---------------- */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const rand = rng(2026);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const pickMany = <T,>(arr: readonly T[], n: number) => {
  const pool = [...arr];
  const out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
};

/* ---------------- Employees ---------------- */
export const ROLES = ["Home Cleaner", "Deep Clean Specialist", "Office Cleaner", "Team Supervisor", "Customer Support Agent"] as const;
export type Role = (typeof ROLES)[number];
export type EmployeeStatus = "Active" | "On leave" | "Suspended" | "Inactive";
export type DocState = "Verified" | "Expiring soon" | "Missing";

export type Employee = {
  id: string; name: string; email: string; phone: string; role: Role; zone: string;
  status: EmployeeStatus; joined: string; jobs: number; rating: number; onTime: number;
  earnings: number; docs: DocState; certs: string[]; notes: string;
};

const CERTS: Record<Role, string[]> = {
  "Home Cleaner": ["Vetted", "Cleaning basics"],
  "Deep Clean Specialist": ["Vetted", "Deep-clean certified"],
  "Office Cleaner": ["Vetted", "Cleaning basics"],
  "Team Supervisor": ["Vetted", "Team lead", "First aid"],
  "Customer Support Agent": ["Customer service"],
};

const EMP_ROWS: [string, Role, string, EmployeeStatus, string, number, number, number, number, DocState][] = [
  ["Kwame Boateng", "Home Cleaner", "Spintex", "Active", "2025-11-03", 214, 4.9, 98, 2150, "Verified"],
  ["Efua Mensah", "Home Cleaner", "Tema", "Active", "2025-12-15", 187, 4.8, 97, 1980, "Verified"],
  ["Kofi Asante", "Deep Clean Specialist", "Nungua", "Active", "2025-09-01", 142, 4.9, 96, 2640, "Expiring soon"],
  ["Abena Owusu", "Office Cleaner", "Lashibi", "Active", "2026-01-12", 118, 4.7, 95, 1720, "Verified"],
  ["Yaw Darko", "Home Cleaner", "Klagon", "Active", "2026-02-02", 96, 4.6, 92, 1540, "Verified"],
  ["Akosua Frimpong", "Team Supervisor", "Spintex", "Active", "2025-07-14", 260, 4.9, 99, 3200, "Verified"],
  ["Nana Yaa Adjei", "Customer Support Agent", "Tema", "Active", "2026-03-09", 0, 4.8, 97, 1800, "Verified"],
  ["Kojo Amponsah", "Deep Clean Specialist", "Tema", "On leave", "2025-10-20", 131, 4.8, 94, 0, "Verified"],
  ["Adwoa Sarpong", "Home Cleaner", "Nungua", "Active", "2026-04-18", 74, 4.5, 90, 1320, "Expiring soon"],
  ["Samuel Tetteh", "Office Cleaner", "Tema", "Active", "2026-05-05", 61, 4.6, 93, 1260, "Verified"],
  ["Mary Quaye", "Home Cleaner", "Lashibi", "Suspended", "2025-08-11", 98, 4.2, 85, 0, "Missing"],
  ["Ibrahim Mohammed", "Home Cleaner", "Klagon", "Active", "2026-06-22", 38, 4.7, 96, 1180, "Verified"],
];

export const EMPLOYEES: Employee[] = EMP_ROWS.map((r, i) => ({
  id: `e${i + 1}`,
  name: r[0],
  email: `${r[0].toLowerCase().replace(/[^a-z ]/g, "").split(" ").join(".")}@example.com`,
  phone: `0${["24", "20", "54", "55", "26"][i % 5]} ${100 + i * 37} ${1000 + i * 211}`,
  role: r[1], zone: r[2], status: r[3], joined: r[4], jobs: r[5], rating: r[6], onTime: r[7],
  earnings: r[8], docs: r[9], certs: CERTS[r[1]], notes: "",
}));

export const isCleaner = (e: Employee) => ["Home Cleaner", "Deep Clean Specialist", "Office Cleaner", "Team Supervisor"].includes(e.role);

/* ---------------- Customers ---------------- */
export type Customer = { id: string; name: string; email: string; phone: string; zone: string; joined: string; blocked: boolean };
const CUSTOMER_NAMES = ["Ama Serwaa", "Kwame Mensah", "Efua Boateng", "Naana Owusu", "Yaw Frimpong", "Esi Adjei", "Kojo Bonsu", "Afia Gyamfi", "Nii Lamptey", "Akua Danso", "Selina Opoku", "Michael Agyei", "Grace Tawiah", "David Ofori"];
export const CUSTOMERS: Customer[] = CUSTOMER_NAMES.map((name, i) => ({
  id: `c${i + 1}`,
  name,
  email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
  phone: `0${["24", "20", "54", "55", "26"][(i + 2) % 5]} ${200 + i * 53} ${2000 + i * 137}`,
  zone: ZONES[i % ZONES.length],
  joined: addDays("2026-01-10", i * 19),
  blocked: false,
}));

/* ---------------- Bookings ---------------- */
export type BookingStatus = "Pending" | "Confirmed" | "In progress" | "Completed" | "Incomplete" | "Declined" | "Cancelled";
export type PaymentStatus = "Paid" | "Unpaid" | "Refunded";

export type Booking = {
  id: string; customer: string; phone: string; service: ServiceId; property: PropertyId;
  cleanersCount: number; zone: string; address: string; date: string; time: string;
  price: number; status: BookingStatus; payment: PaymentStatus; cleaners: string[]; invitedCleanerIds: string[]; declinedCleanerIds: string[]; supervisorId?: string;
  notes: string; reason: string; history: string[];
  rescheduleProposal: { date: string; time: string; reason: string } | null;
};

const CLEANER_IDS = EMPLOYEES.filter((e) => isCleaner(e) && e.status === "Active").map((e) => e.id);
const NOTES = ["", "", "", "Please focus on the kitchen and both bathrooms.", "There is a friendly dog at the property.", "Please bring a ladder for high windows.", "Keys are with the caretaker.", "I would like the balcony and stairs cleaned too."];
const STREETS = ["Community 18, near Anchor Plaza", "Baatsona Total, behind the pharmacy", "Nungua Barrier, House 22", "Lashibi Road, House 3", "Community 25, Flat 4B", "Klagon Estates, Block C", "Spintex Road, Opeibea House"];

const raw = Array.from({ length: 60 }, () => {
  const c = pick(CUSTOMERS);
  const service = pick(["standard", "deep", "move"] as ServiceId[]);
  const property = pick(["small", "medium", "large"] as PropertyId[]);
  const [min, max] = CLEANER_RANGES[service][property];
  const cleanersCount = min + Math.floor(rand() * (max - min + 1));
  const date = addDays("2026-09-01", Math.floor(rand() * 92));
  const price = RATES[service][property] * cleanersCount + (ZONE_FEES[c.zone] ?? 0);
  const history = ["Booking requested"];

  let status: BookingStatus;
  let payment: PaymentStatus;
  let reason = "";
  if (date < TODAY) {
    const r = rand();
    status = r < 0.86 ? "Completed" : r < 0.94 ? "Cancelled" : "Declined";
    payment = status === "Completed" ? "Paid" : status === "Cancelled" ? "Refunded" : "Unpaid";
  } else if (date === TODAY) {
    status = "In progress";
    payment = "Paid";
  } else if (rand() < 0.62) {
    status = "Confirmed";
    payment = rand() < 0.6 ? "Paid" : "Unpaid";
  } else {
    status = "Pending";
    payment = "Unpaid";
  }
  if (status === "Declined") {
    reason = "We are fully booked on that date.";
    history.push(`Declined: ${reason}`);
  }
  if (status === "Cancelled") {
    reason = "The customer asked to cancel.";
    history.push(`Cancelled: ${reason}`);
  }
  const assigned = ["Completed", "Confirmed", "In progress"].includes(status) ? pickMany(CLEANER_IDS, cleanersCount) : [];
  if (assigned.length) history.push("Accepted and cleaners assigned");
  return {
    customer: c.name, phone: c.phone, service, property, cleanersCount, zone: c.zone, address: pick(STREETS),
    date, time: pick(TIME_SLOTS), price, status, payment, cleaners: assigned, invitedCleanerIds: [], declinedCleanerIds: [], notes: pick(NOTES), reason, history, rescheduleProposal: null,
  };
});

export const BOOKINGS: Booking[] = raw
  .sort((a, b) => a.date.localeCompare(b.date))
  .map((b, i) => ({ id: `CG-${1100 + i}`, ...b }));

/* ---------------- Blocked dates ---------------- */
export const BLOCKS: Record<string, string> = {
  "2026-10-16": "Maintenance / no cleaners",
  "2026-10-17": "Maintenance / no cleaners",
  "2026-10-23": "Bad weather",
  "2026-10-30": "Staff training day",
  "2026-12-04": "Public holiday",
  "2026-12-25": "Public holiday",
  "2026-12-26": "Public holiday",
  "2027-01-01": "Public holiday",
};

export const CLOSED_WEEKDAYS: number[] = [];

/* ---------------- Applications, vacancies ---------------- */
export type AppStatus = "New" | "Reviewing" | "Interview" | "Hired" | "Rejected";
export type Application = { id: string; name: string; email: string; phone: string; position: string; zone: string; experience: string; applied: string; status: AppStatus; message: string };
export const APPLICATIONS: Application[] = [
  { id: "a1", name: "Phyllis Ampofo", email: "phyllis.a@example.com", phone: "024 555 0101", position: "Home Cleaner", zone: "Spintex", experience: "1 to 3 years", applied: "2026-10-11", status: "New", message: "I have cleaned homes for two years and I am very reliable." },
  { id: "a2", name: "Daniel Kwarteng", email: "d.kwarteng@example.com", phone: "020 555 0102", position: "Deep Clean Specialist", zone: "Tema", experience: "More than 3 years", applied: "2026-10-10", status: "New", message: "Experienced with post-construction and move-out cleaning." },
  { id: "a3", name: "Rita Nyarko", email: "rita.n@example.com", phone: "054 555 0103", position: "Office Cleaner", zone: "Lashibi", experience: "Less than 1 year", applied: "2026-10-09", status: "Reviewing", message: "Available early mornings and evenings." },
  { id: "a4", name: "Emmanuel Sackey", email: "e.sackey@example.com", phone: "055 555 0104", position: "Team Supervisor", zone: "Spintex", experience: "More than 3 years", applied: "2026-10-07", status: "Interview", message: "I have led a cleaning team of eight for three years." },
  { id: "a5", name: "Joyce Anim", email: "joyce.anim@example.com", phone: "026 555 0105", position: "Customer Support Agent", zone: "Tema", experience: "1 to 3 years", applied: "2026-10-05", status: "Interview", message: "Previously worked in a call centre." },
  { id: "a6", name: "Isaac Badu", email: "isaac.b@example.com", phone: "024 555 0106", position: "Home Cleaner", zone: "Nungua", experience: "No experience yet", applied: "2026-10-03", status: "Reviewing", message: "Eager to learn and start working." },
  { id: "a7", name: "Comfort Yeboah", email: "comfort.y@example.com", phone: "020 555 0107", position: "Home Cleaner", zone: "Klagon", experience: "1 to 3 years", applied: "2026-09-28", status: "Rejected", message: "" },
];

export type Vacancy = Position & { open: boolean };
export const VACANCIES: Vacancy[] = POSITIONS.map((p) => ({ ...p, open: p.openings > 0 }));

/* ---------------- Reviews ---------------- */
export type ReviewStatus = "Published" | "Pending" | "Hidden";
export type Review = { id: string; name: string; rating: number; text: string; date: string; status: ReviewStatus; source: "Testimonial" | "App rating"; featured: boolean };
export const REVIEWS: Review[] = [
  { id: "r1", name: "Ama Serwaa", rating: 5, text: "getFitaa transformed my apartment in one afternoon. On time, polite and spotless.", date: "2026-10-08", status: "Published", source: "Testimonial", featured: true },
  { id: "r2", name: "Kwame Mensah", rating: 5, text: "Booking was quick and the price was exactly what I was quoted.", date: "2026-10-05", status: "Published", source: "Testimonial", featured: true },
  { id: "r3", name: "Efua Boateng", rating: 4, text: "Great move-out clean. Got my full deposit back.", date: "2026-10-02", status: "Published", source: "Testimonial", featured: false },
  { id: "r4", name: "Naana Owusu", rating: 5, text: "The deep clean was worth every cedi.", date: "2026-09-29", status: "Pending", source: "Testimonial", featured: false },
  { id: "r5", name: "Yaw Frimpong", rating: 3, text: "App is easy to use, but I would like more evening time slots.", date: "2026-09-26", status: "Pending", source: "App rating", featured: false },
  { id: "r6", name: "Esi Adjei", rating: 5, text: "Love the reminders and how easy rebooking is.", date: "2026-09-22", status: "Published", source: "App rating", featured: false },
  { id: "r7", name: "Kojo Bonsu", rating: 2, text: "My cleaner arrived late and I could not reach support quickly.", date: "2026-09-18", status: "Pending", source: "App rating", featured: false },
  { id: "r8", name: "Afia Gyamfi", rating: 4, text: "Very professional team. The website is simple and clear.", date: "2026-09-12", status: "Published", source: "App rating", featured: false },
];

/* ---------------- Payouts ---------------- */
export type Payout = { id: string; employeeId: string; period: string; jobs: number; amount: number; status: "Pending" | "Paid" };
export const PAYOUTS: Payout[] = [
  { id: "P-401", employeeId: "e1", period: "1-10 Oct 2026", jobs: 8, amount: 1176, status: "Pending" },
  { id: "P-402", employeeId: "e2", period: "1-10 Oct 2026", jobs: 7, amount: 1008, status: "Pending" },
  { id: "P-403", employeeId: "e3", period: "1-10 Oct 2026", jobs: 6, amount: 1824, status: "Pending" },
  { id: "P-404", employeeId: "e4", period: "1-10 Oct 2026", jobs: 5, amount: 812, status: "Pending" },
  { id: "P-395", employeeId: "e1", period: "19-30 Sep 2026", jobs: 9, amount: 1296, status: "Paid" },
  { id: "P-396", employeeId: "e2", period: "19-30 Sep 2026", jobs: 8, amount: 1104, status: "Paid" },
  { id: "P-397", employeeId: "e3", period: "19-30 Sep 2026", jobs: 7, amount: 2016, status: "Paid" },
];

/* ---------------- Business figures for charts ---------------- */
export const MONTHLY = [
  { label: "Jan", revenue: 4200, bookings: 19, customers: 8 },
  { label: "Feb", revenue: 5100, bookings: 23, customers: 12 },
  { label: "Mar", revenue: 6400, bookings: 29, customers: 17 },
  { label: "Apr", revenue: 7300, bookings: 33, customers: 22 },
  { label: "May", revenue: 8800, bookings: 40, customers: 29 },
  { label: "Jun", revenue: 9600, bookings: 44, customers: 35 },
  { label: "Jul", revenue: 11200, bookings: 51, customers: 43 },
  { label: "Aug", revenue: 12500, bookings: 57, customers: 52 },
  { label: "Sep", revenue: 13900, bookings: 63, customers: 61 },
  { label: "Oct", revenue: 14600, bookings: 66, customers: 68 },
];

/* ---------------- Settings ---------------- */
export const SETTINGS = {
  email: "hello@example.com",
  phone: "+233 419 419 419",
  address: "Community 18, Tema, Greater Accra, Ghana",
  hours: "Mon to Sat, 7:00 AM to 6:00 PM",
  leadDays: 1,
  maxMonthsAhead: 3,
  acceptBookings: true,
  requirePayment: false,
  alertNewBooking: true,
  alertNewApplication: true,
  alertLowRating: true,
};






// /**
//  * SAMPLE DATA for the admin dashboard.
//  * Everything here is made up and generated the same way on every load.
//  * Replace each export with data from your database / API.
//  */
// import { POSITIONS, type Position } from "@/lib/join/positions";

// export const TODAY = "2026-10-13";
// export const ZONES = ["Spintex", "Nungua", "Klagon", "Tema", "Lashibi"];
// export const TIME_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];

// /* ---------------- Services, property types, pricing ---------------- */
// export type ServiceId = "standard" | "deep" | "move";
// export type PropertyId = "small" | "medium" | "large";

// export type ServiceItem = { id: ServiceId; name: string; active: boolean; description: string };
// export const SERVICES: ServiceItem[] = [
//   { id: "standard", name: "Standard Clean", active: true, description: "Regular upkeep for your home." },
//   { id: "deep", name: "Deep Clean", active: true, description: "A top-to-bottom scrub." },
//   { id: "move", name: "Move-In / Move-Out", active: true, description: "Spotless before or after a move." },
// ];
// export const serviceName = (id: string) => SERVICES.find((s) => s.id === id)?.name ?? id;

// export const PROPERTIES: { id: PropertyId; name: string; beds: string }[] = [
//   { id: "small", name: "Small Home", beds: "1-2 bedrooms" },
//   { id: "medium", name: "Medium Home", beds: "3 bedrooms" },
//   { id: "large", name: "Large Home", beds: "4-5 bedrooms" },
// ];
// export const propertyName = (id: string) => PROPERTIES.find((p) => p.id === id)?.name ?? id;

// /** Price PER CLEANER for each service and property type. */
// export type Rates = Record<ServiceId, Record<PropertyId, number>>;
// export const RATES: Rates = {
//   standard: { small: 370, medium: 400, large: 430 },
//   deep: { small: 450, medium: 490, large: 530 },
//   move: { small: 450, medium: 500, large: 550 },
// };
// export const ZONE_FEES: Record<string, number> = { Spintex: 0, Tema: 20, Nungua: 20, Lashibi: 25, Klagon: 30 };

// /** Allowed number of cleaners [min, max] */
// export const CLEANER_RANGES: Record<ServiceId, Record<PropertyId, [number, number]>> = {
//   standard: { small: [1, 2], medium: [3, 4], large: [4, 5] },
//   deep: { small: [1, 2], medium: [3, 4], large: [4, 5] },
//   move: { small: [1, 1], medium: [2, 2], large: [3, 4] },
// };

// /* ---------------- Helpers ---------------- */
// function rng(seed: number) {
//   let s = seed;
//   return () => {
//     s = (s * 1664525 + 1013904223) % 4294967296;
//     return s / 4294967296;
//   };
// }
// const rand = rng(2026);
// const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
// export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
// const pickMany = <T,>(arr: readonly T[], n: number) => {
//   const pool = [...arr];
//   const out: T[] = [];
//   while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
//   return out;
// };

// /* ---------------- Employees ---------------- */
// export const ROLES = ["Home Cleaner", "Deep Clean Specialist", "Office Cleaner", "Team Supervisor", "Customer Support Agent"] as const;
// export type Role = (typeof ROLES)[number];
// export type EmployeeStatus = "Active" | "On leave" | "Suspended" | "Inactive";
// export type DocState = "Verified" | "Expiring soon" | "Missing";

// export type Employee = {
//   id: string; name: string; email: string; phone: string; role: Role; zone: string;
//   status: EmployeeStatus; joined: string; jobs: number; rating: number; onTime: number;
//   earnings: number; docs: DocState; certs: string[]; notes: string;
// };

// const CERTS: Record<Role, string[]> = {
//   "Home Cleaner": ["Vetted", "Cleaning basics"],
//   "Deep Clean Specialist": ["Vetted", "Deep-clean certified"],
//   "Office Cleaner": ["Vetted", "Cleaning basics"],
//   "Team Supervisor": ["Vetted", "Team lead", "First aid"],
//   "Customer Support Agent": ["Customer service"],
// };

// const EMP_ROWS: [string, Role, string, EmployeeStatus, string, number, number, number, number, DocState][] = [
//   ["Kwame Boateng", "Home Cleaner", "Spintex", "Active", "2025-11-03", 214, 4.9, 98, 2150, "Verified"],
//   ["Efua Mensah", "Home Cleaner", "Tema", "Active", "2025-12-15", 187, 4.8, 97, 1980, "Verified"],
//   ["Kofi Asante", "Deep Clean Specialist", "Nungua", "Active", "2025-09-01", 142, 4.9, 96, 2640, "Expiring soon"],
//   ["Abena Owusu", "Office Cleaner", "Lashibi", "Active", "2026-01-12", 118, 4.7, 95, 1720, "Verified"],
//   ["Yaw Darko", "Home Cleaner", "Klagon", "Active", "2026-02-02", 96, 4.6, 92, 1540, "Verified"],
//   ["Akosua Frimpong", "Team Supervisor", "Spintex", "Active", "2025-07-14", 260, 4.9, 99, 3200, "Verified"],
//   ["Nana Yaa Adjei", "Customer Support Agent", "Tema", "Active", "2026-03-09", 0, 4.8, 97, 1800, "Verified"],
//   ["Kojo Amponsah", "Deep Clean Specialist", "Tema", "On leave", "2025-10-20", 131, 4.8, 94, 0, "Verified"],
//   ["Adwoa Sarpong", "Home Cleaner", "Nungua", "Active", "2026-04-18", 74, 4.5, 90, 1320, "Expiring soon"],
//   ["Samuel Tetteh", "Office Cleaner", "Tema", "Active", "2026-05-05", 61, 4.6, 93, 1260, "Verified"],
//   ["Mary Quaye", "Home Cleaner", "Lashibi", "Suspended", "2025-08-11", 98, 4.2, 85, 0, "Missing"],
//   ["Ibrahim Mohammed", "Home Cleaner", "Klagon", "Active", "2026-06-22", 38, 4.7, 96, 1180, "Verified"],
// ];

// export const EMPLOYEES: Employee[] = EMP_ROWS.map((r, i) => ({
//   id: `e${i + 1}`,
//   name: r[0],
//   email: `${r[0].toLowerCase().replace(/[^a-z ]/g, "").split(" ").join(".")}@example.com`,
//   phone: `0${["24", "20", "54", "55", "26"][i % 5]} ${100 + i * 37} ${1000 + i * 211}`,
//   role: r[1], zone: r[2], status: r[3], joined: r[4], jobs: r[5], rating: r[6], onTime: r[7],
//   earnings: r[8], docs: r[9], certs: CERTS[r[1]], notes: "",
// }));

// export const isCleaner = (e: Employee) => ["Home Cleaner", "Deep Clean Specialist", "Office Cleaner", "Team Supervisor"].includes(e.role);

// /* ---------------- Customers ---------------- */
// export type Customer = { id: string; name: string; email: string; phone: string; zone: string; joined: string; blocked: boolean };
// const CUSTOMER_NAMES = ["Ama Serwaa", "Kwame Mensah", "Efua Boateng", "Naana Owusu", "Yaw Frimpong", "Esi Adjei", "Kojo Bonsu", "Afia Gyamfi", "Nii Lamptey", "Akua Danso", "Selina Opoku", "Michael Agyei", "Grace Tawiah", "David Ofori"];
// export const CUSTOMERS: Customer[] = CUSTOMER_NAMES.map((name, i) => ({
//   id: `c${i + 1}`,
//   name,
//   email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
//   phone: `0${["24", "20", "54", "55", "26"][(i + 2) % 5]} ${200 + i * 53} ${2000 + i * 137}`,
//   zone: ZONES[i % ZONES.length],
//   joined: addDays("2026-01-10", i * 19),
//   blocked: false,
// }));

// /* ---------------- Bookings ---------------- */
// export type BookingStatus = "Pending" | "Confirmed" | "In progress" | "Completed" | "Incomplete" | "Declined" | "Cancelled";
// export type PaymentStatus = "Paid" | "Unpaid" | "Refunded";

// export type Booking = {
//   id: string; customer: string; phone: string; service: ServiceId; property: PropertyId;
//   cleanersCount: number; zone: string; address: string; date: string; time: string;
//   price: number; status: BookingStatus; payment: PaymentStatus; cleaners: string[]; supervisorId?: string;
//   notes: string; reason: string; history: string[];
// };

// const CLEANER_IDS = EMPLOYEES.filter((e) => isCleaner(e) && e.status === "Active").map((e) => e.id);
// const NOTES = ["", "", "", "Please focus on the kitchen and both bathrooms.", "There is a friendly dog at the property.", "Please bring a ladder for high windows.", "Keys are with the caretaker.", "I would like the balcony and stairs cleaned too."];
// const STREETS = ["Community 18, near Anchor Plaza", "Baatsona Total, behind the pharmacy", "Nungua Barrier, House 22", "Lashibi Road, House 3", "Community 25, Flat 4B", "Klagon Estates, Block C", "Spintex Road, Opeibea House"];

// const raw = Array.from({ length: 60 }, () => {
//   const c = pick(CUSTOMERS);
//   const service = pick(["standard", "deep", "move"] as ServiceId[]);
//   const property = pick(["small", "medium", "large"] as PropertyId[]);
//   const [min, max] = CLEANER_RANGES[service][property];
//   const cleanersCount = min + Math.floor(rand() * (max - min + 1));
//   const date = addDays("2026-09-01", Math.floor(rand() * 92));
//   const price = RATES[service][property] * cleanersCount + (ZONE_FEES[c.zone] ?? 0);
//   const history = ["Booking requested"];

//   let status: BookingStatus;
//   let payment: PaymentStatus;
//   let reason = "";
//   if (date < TODAY) {
//     const r = rand();
//     status = r < 0.86 ? "Completed" : r < 0.94 ? "Cancelled" : "Declined";
//     payment = status === "Completed" ? "Paid" : status === "Cancelled" ? "Refunded" : "Unpaid";
//   } else if (date === TODAY) {
//     status = "In progress";
//     payment = "Paid";
//   } else if (rand() < 0.62) {
//     status = "Confirmed";
//     payment = rand() < 0.6 ? "Paid" : "Unpaid";
//   } else {
//     status = "Pending";
//     payment = "Unpaid";
//   }
//   if (status === "Declined") {
//     reason = "We are fully booked on that date.";
//     history.push(`Declined: ${reason}`);
//   }
//   if (status === "Cancelled") {
//     reason = "The customer asked to cancel.";
//     history.push(`Cancelled: ${reason}`);
//   }
//   const assigned = ["Completed", "Confirmed", "In progress"].includes(status) ? pickMany(CLEANER_IDS, cleanersCount) : [];
//   if (assigned.length) history.push("Accepted and cleaners assigned");
//   return {
//     customer: c.name, phone: c.phone, service, property, cleanersCount, zone: c.zone, address: pick(STREETS),
//     date, time: pick(TIME_SLOTS), price, status, payment, cleaners: assigned, invitedCleanerIds: [], declinedCleanerIds: [], notes: pick(NOTES), reason, history,
//   };
// });

// export const BOOKINGS: Booking[] = raw
//   .sort((a, b) => a.date.localeCompare(b.date))
//   .map((b, i) => ({ id: `CG-${1100 + i}`, ...b }));

// /* ---------------- Blocked dates ---------------- */
// export const BLOCKS: Record<string, string> = {
//   "2026-10-16": "Fully booked",
//   "2026-10-17": "Fully booked",
//   "2026-10-23": "Fully booked",
//   "2026-10-30": "Staff training day",
//   "2026-12-04": "Public holiday",
//   "2026-12-25": "Public holiday",
//   "2026-12-26": "Public holiday",
//   "2027-01-01": "Public holiday",
// };
// export const CLOSED_WEEKDAYS = [0]; // Sunday

// /* ---------------- Applications, vacancies ---------------- */
// export type AppStatus = "New" | "Reviewing" | "Interview" | "Hired" | "Rejected";
// export type Application = { id: string; name: string; email: string; phone: string; position: string; zone: string; experience: string; applied: string; status: AppStatus; message: string };
// export const APPLICATIONS: Application[] = [
//   { id: "a1", name: "Phyllis Ampofo", email: "phyllis.a@example.com", phone: "024 555 0101", position: "Home Cleaner", zone: "Spintex", experience: "1 to 3 years", applied: "2026-10-11", status: "New", message: "I have cleaned homes for two years and I am very reliable." },
//   { id: "a2", name: "Daniel Kwarteng", email: "d.kwarteng@example.com", phone: "020 555 0102", position: "Deep Clean Specialist", zone: "Tema", experience: "More than 3 years", applied: "2026-10-10", status: "New", message: "Experienced with post-construction and move-out cleaning." },
//   { id: "a3", name: "Rita Nyarko", email: "rita.n@example.com", phone: "054 555 0103", position: "Office Cleaner", zone: "Lashibi", experience: "Less than 1 year", applied: "2026-10-09", status: "Reviewing", message: "Available early mornings and evenings." },
//   { id: "a4", name: "Emmanuel Sackey", email: "e.sackey@example.com", phone: "055 555 0104", position: "Team Supervisor", zone: "Spintex", experience: "More than 3 years", applied: "2026-10-07", status: "Interview", message: "I have led a cleaning team of eight for three years." },
//   { id: "a5", name: "Joyce Anim", email: "joyce.anim@example.com", phone: "026 555 0105", position: "Customer Support Agent", zone: "Tema", experience: "1 to 3 years", applied: "2026-10-05", status: "Interview", message: "Previously worked in a call centre." },
//   { id: "a6", name: "Isaac Badu", email: "isaac.b@example.com", phone: "024 555 0106", position: "Home Cleaner", zone: "Nungua", experience: "No experience yet", applied: "2026-10-03", status: "Reviewing", message: "Eager to learn and start working." },
//   { id: "a7", name: "Comfort Yeboah", email: "comfort.y@example.com", phone: "020 555 0107", position: "Home Cleaner", zone: "Klagon", experience: "1 to 3 years", applied: "2026-09-28", status: "Rejected", message: "" },
// ];

// export type Vacancy = Position & { open: boolean };
// export const VACANCIES: Vacancy[] = POSITIONS.map((p) => ({ ...p, open: p.openings > 0 }));

// /* ---------------- Reviews ---------------- */
// export type ReviewStatus = "Published" | "Pending" | "Hidden";
// export type Review = { id: string; name: string; rating: number; text: string; date: string; status: ReviewStatus; source: "Testimonial" | "App rating"; featured: boolean };
// export const REVIEWS: Review[] = [
//   { id: "r1", name: "Ama Serwaa", rating: 5, text: "getFitaa transformed my apartment in one afternoon. On time, polite and spotless.", date: "2026-10-08", status: "Published", source: "Testimonial", featured: true },
//   { id: "r2", name: "Kwame Mensah", rating: 5, text: "Booking was quick and the price was exactly what I was quoted.", date: "2026-10-05", status: "Published", source: "Testimonial", featured: true },
//   { id: "r3", name: "Efua Boateng", rating: 4, text: "Great move-out clean. Got my full deposit back.", date: "2026-10-02", status: "Published", source: "Testimonial", featured: false },
//   { id: "r4", name: "Naana Owusu", rating: 5, text: "The deep clean was worth every cedi.", date: "2026-09-29", status: "Pending", source: "Testimonial", featured: false },
//   { id: "r5", name: "Yaw Frimpong", rating: 3, text: "App is easy to use, but I would like more evening time slots.", date: "2026-09-26", status: "Pending", source: "App rating", featured: false },
//   { id: "r6", name: "Esi Adjei", rating: 5, text: "Love the reminders and how easy rebooking is.", date: "2026-09-22", status: "Published", source: "App rating", featured: false },
//   { id: "r7", name: "Kojo Bonsu", rating: 2, text: "My cleaner arrived late and I could not reach support quickly.", date: "2026-09-18", status: "Pending", source: "App rating", featured: false },
//   { id: "r8", name: "Afia Gyamfi", rating: 4, text: "Very professional team. The website is simple and clear.", date: "2026-09-12", status: "Published", source: "App rating", featured: false },
// ];

// /* ---------------- Payouts ---------------- */
// export type Payout = { id: string; employeeId: string; period: string; jobs: number; amount: number; status: "Pending" | "Paid" };
// export const PAYOUTS: Payout[] = [
//   { id: "P-401", employeeId: "e1", period: "1-10 Oct 2026", jobs: 8, amount: 1176, status: "Pending" },
//   { id: "P-402", employeeId: "e2", period: "1-10 Oct 2026", jobs: 7, amount: 1008, status: "Pending" },
//   { id: "P-403", employeeId: "e3", period: "1-10 Oct 2026", jobs: 6, amount: 1824, status: "Pending" },
//   { id: "P-404", employeeId: "e4", period: "1-10 Oct 2026", jobs: 5, amount: 812, status: "Pending" },
//   { id: "P-395", employeeId: "e1", period: "19-30 Sep 2026", jobs: 9, amount: 1296, status: "Paid" },
//   { id: "P-396", employeeId: "e2", period: "19-30 Sep 2026", jobs: 8, amount: 1104, status: "Paid" },
//   { id: "P-397", employeeId: "e3", period: "19-30 Sep 2026", jobs: 7, amount: 2016, status: "Paid" },
// ];

// /* ---------------- Business figures for charts ---------------- */
// export const MONTHLY = [
//   { label: "Jan", revenue: 4200, bookings: 19, customers: 8 },
//   { label: "Feb", revenue: 5100, bookings: 23, customers: 12 },
//   { label: "Mar", revenue: 6400, bookings: 29, customers: 17 },
//   { label: "Apr", revenue: 7300, bookings: 33, customers: 22 },
//   { label: "May", revenue: 8800, bookings: 40, customers: 29 },
//   { label: "Jun", revenue: 9600, bookings: 44, customers: 35 },
//   { label: "Jul", revenue: 11200, bookings: 51, customers: 43 },
//   { label: "Aug", revenue: 12500, bookings: 57, customers: 52 },
//   { label: "Sep", revenue: 13900, bookings: 63, customers: 61 },
//   { label: "Oct", revenue: 14600, bookings: 66, customers: 68 },
// ];

// /* ---------------- Settings ---------------- */
// export const SETTINGS = {
//   email: "hello@example.com",
//   phone: "+233 419 419 419",
//   address: "Community 18, Tema, Greater Accra, Ghana",
//   hours: "Mon to Sat, 7:00 AM to 6:00 PM",
//   leadDays: 1,
//   maxMonthsAhead: 3,
//   acceptBookings: true,
//   requirePayment: false,
//   alertNewBooking: true,
//   alertNewApplication: true,
//   alertLowRating: true,
// };