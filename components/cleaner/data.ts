/**
 * SAMPLE DATA for the cleaner profile: replace with the signed-in cleaner's real data from your API.
 */
export const ZONES = ["Spintex", "Nungua", "Klagon", "Tema", "Lashibi"];
export const NETWORKS = ["MTN MoMo", "Telecel Cash", "AirtelTigo Money"];

export const CLEANER = {
  id: "EMP-003",
  name: "Kofi Asante",
  role: "Deep Clean Specialist",
  email: "kofi.asante@example.com",
  phone: "020 555 0143",
  zone: "Nungua",
  joined: "September 2025",
  rating: 4.9,
  reviews: 118,
  jobs: 142,
  onTime: 96,
  areas: ["Nungua", "Tema", "Spintex"],
  emergency: { name: "Akosua Asante", relation: "Sister", phone: "024 555 0190" },
  payout: { network: "MTN MoMo", number: "020 555 0143", accountName: "Kofi Asante" },
};

export type JobStatus = "Requested" | "Assigned" | "Completed";

export type Job = {
  id: string;
  service: string;
  date: string;
  time: string;
  zone: string;
  address: string;
  customer: string;
  phone: string;
  property: string;
  team: number;
  teammates: string[];
  pay: number; // what the cleaner earns for this job
  status: JobStatus;
  notes: string;
  rating?: number;
};

export const JOBS: Job[] = [
  { id: "J-2041", service: "Deep Clean", date: "Wed, 14 Oct 2026", time: "10:00 AM", zone: "Tema", address: "Community 18, near Anchor Plaza", customer: "Ama S.", phone: "024 123 4567", property: "Large Home", team: 4, teammates: ["Efua M.", "Kwame B.", "Yaw D."], pay: 318, status: "Assigned", notes: "There is a friendly dog at the property. Please focus on the kitchen and both bathrooms." },
  { id: "J-2044", service: "Deep Clean", date: "Fri, 16 Oct 2026", time: "9:00 AM", zone: "Nungua", address: "House 22, Nungua Barrier", customer: "Efua B.", phone: "054 555 0102", property: "Medium Home", team: 3, teammates: ["Abena O.", "Adwoa S."], pay: 294, status: "Requested", notes: "Please bring a ladder for the high windows." },
  { id: "J-2047", service: "Move-In / Move-Out", date: "Mon, 19 Oct 2026", time: "8:00 AM", zone: "Spintex", address: "Baatsona Total, behind the pharmacy", customer: "David O.", phone: "026 555 0119", property: "Small Home", team: 1, teammates: [], pay: 270, status: "Assigned", notes: "Empty apartment. Keys are with the caretaker." },
  { id: "J-2052", service: "Deep Clean", date: "Sat, 24 Oct 2026", time: "11:00 AM", zone: "Tema", address: "Community 25, Flat 4B", customer: "Naana O.", phone: "055 555 0127", property: "Medium Home", team: 3, teammates: ["Efua M.", "Samuel T."], pay: 294, status: "Requested", notes: "" },
  { id: "J-2019", service: "Deep Clean", date: "Mon, 5 Oct 2026", time: "9:00 AM", zone: "Nungua", address: "Nungua Estates, House 7", customer: "Yaw F.", phone: "024 555 0150", property: "Medium Home", team: 3, teammates: ["Abena O.", "Samuel T."], pay: 294, status: "Completed", notes: "", rating: 5 },
  { id: "J-2011", service: "Move-In / Move-Out", date: "Fri, 2 Oct 2026", time: "8:00 AM", zone: "Tema", address: "Community 12, Block C", customer: "Esi A.", phone: "020 555 0161", property: "Medium Home", team: 2, teammates: ["Efua M."], pay: 300, status: "Completed", notes: "", rating: 5 },
  { id: "J-2004", service: "Deep Clean", date: "Tue, 29 Sep 2026", time: "10:00 AM", zone: "Nungua", address: "Lashibi Road, House 3", customer: "Kojo B.", phone: "054 555 0178", property: "Small Home", team: 2, teammates: ["Adwoa S."], pay: 270, status: "Completed", notes: "", rating: 4 },
  { id: "J-1996", service: "Deep Clean", date: "Thu, 24 Sep 2026", time: "9:00 AM", zone: "Spintex", address: "Spintex Road, Opeibea House", customer: "Afia G.", phone: "055 555 0183", property: "Large Home", team: 4, teammates: ["Efua M.", "Kwame B.", "Yaw D."], pay: 318, status: "Completed", notes: "", rating: 5 },
  { id: "J-1988", service: "Deep Clean", date: "Mon, 21 Sep 2026", time: "1:00 PM", zone: "Nungua", address: "Nungua, behind the market", customer: "Grace T.", phone: "026 555 0194", property: "Small Home", team: 2, teammates: ["Abena O."], pay: 270, status: "Completed", notes: "", rating: 5 },
];

export const MONTHLY_EARNINGS = [
  { label: "May", amount: 1860 },
  { label: "Jun", amount: 2040 },
  { label: "Jul", amount: 2310 },
  { label: "Aug", amount: 2480 },
  { label: "Sep", amount: 2590 },
  { label: "Oct", amount: 2640 },
];

export type Payout = { id: string; date: string; amount: number; method: string; status: "Paid" | "Pending" };
export const PAYOUTS: Payout[] = [
  { id: "P-311", date: "Oct 2026 (this week)", amount: 612, method: "MTN MoMo", status: "Pending" },
  { id: "P-305", date: "Sat, 3 Oct 2026", amount: 1176, method: "MTN MoMo", status: "Paid" },
  { id: "P-298", date: "Sat, 19 Sep 2026", amount: 1068, method: "MTN MoMo", status: "Paid" },
  { id: "P-291", date: "Sat, 5 Sep 2026", amount: 1236, method: "MTN MoMo", status: "Paid" },
];

export type DocStatus = "Verified" | "Pending review" | "Expiring soon" | "Expired";
export type Doc = { id: string; name: string; status: DocStatus; detail: string };
export const DOCS: Doc[] = [
  { id: "d1", name: "Ghana Card (national ID)", status: "Verified", detail: "Verified on 2 Sep 2025" },
  { id: "d2", name: "Background check", status: "Verified", detail: "Cleared on 5 Sep 2025" },
  { id: "d3", name: "Deep-clean certification", status: "Verified", detail: "Valid until 14 Mar 2027" },
  { id: "d4", name: "First aid certificate", status: "Expiring soon", detail: "Expires 30 Nov 2026" },
];

export type Review = { id: string; customer: string; rating: number; text: string; date: string; service: string };
export const REVIEWS: Review[] = [
  { id: "r1", customer: "Yaw F.", rating: 5, text: "Kofi and his team were punctual, polite and thorough. The house has never been this clean.", date: "5 Oct 2026", service: "Deep Clean" },
  { id: "r2", customer: "Esi A.", rating: 5, text: "Excellent move-out clean. I got my full deposit back. Highly recommended.", date: "2 Oct 2026", service: "Move-In / Move-Out" },
  { id: "r3", customer: "Kojo B.", rating: 4, text: "Great job overall. The balcony needed a little extra attention but they were quick to fix it.", date: "29 Sep 2026", service: "Deep Clean" },
  { id: "r4", customer: "Afia G.", rating: 5, text: "Very professional. Arrived early and left everything spotless.", date: "24 Sep 2026", service: "Deep Clean" },
];

export const RATING_COUNTS: Record<number, number> = { 5: 96, 4: 17, 3: 4, 2: 1, 1: 0 };

export type DayKey = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
export const DAYS: DayKey[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const DEFAULT_WEEK: Record<DayKey, { morning: boolean; afternoon: boolean }> = {
  Mon: { morning: true, afternoon: true },
  Tue: { morning: true, afternoon: true },
  Wed: { morning: true, afternoon: true },
  Thu: { morning: true, afternoon: false },
  Fri: { morning: true, afternoon: true },
  Sat: { morning: true, afternoon: false },
  Sun: { morning: false, afternoon: false },
};