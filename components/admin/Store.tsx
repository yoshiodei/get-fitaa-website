
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase/client";

import {
  subscribeToAllBookings,
  subscribeToBookingAvailability,
  updateBookingRecord,
  type BookingRecord,
  type BookingAvailability,
} from "@/lib/firebase/bookings";

import {
  APPLICATIONS,
  BLOCKS,
  CLOSED_WEEKDAYS,
  CUSTOMERS,
  EMPLOYEES,
  PAYOUTS,
  RATES,
  REVIEWS,
  SERVICES,
  SETTINGS,
  VACANCIES,
  ZONE_FEES,
  todayIso,
  type Application,
  type Booking,
  type Customer,
  type Employee,
  type Payout,
  type Rates,
  type Review,
  type ServiceItem,
  type Vacancy,
} from "./data";

type Setter<T> = Dispatch<SetStateAction<T>>;

function toCalendarBooking(record: BookingRecord): Booking {
  return {
    id: record.reference || record.id,
    customer: record.customerName,
    phone: record.customerPhone,
    service: record.service as Booking["service"],
    property: record.propertyType as Booking["property"],
    cleanersCount: Math.max(1, record.cleaners?.length ?? 0),
    zone: record.zone,
    address: record.address,
    date: record.date,
    time: record.time,
    price: record.total,
    status: record.status as Booking["status"],
    payment: record.paymentStatus as Booking["payment"],
    cleaners: record.cleaners ?? [],
    invitedCleanerIds: record.invitedCleanerIds ?? [],
    declinedCleanerIds: record.declinedCleanerIds ?? [],
    supervisorId: record.supervisorId ?? "",
    notes: record.notes ?? "",
    reason: record.statusReason ?? "",
    history: record.history ?? [],
    rescheduleProposal: record.rescheduleProposal ? { date: record.rescheduleProposal.date, time: record.rescheduleProposal.time, reason: record.rescheduleProposal.reason } : null,
  };
}

function toFirestorePatch(patch: Partial<Booking>) {
  const result: Record<string, unknown> = {};

  if ("customer" in patch) result.customerName = patch.customer;
  if ("phone" in patch) result.customerPhone = patch.phone;
  if ("service" in patch) result.service = patch.service;
  if ("property" in patch) result.propertyType = patch.property;
  if ("zone" in patch) result.zone = patch.zone;
  if ("address" in patch) result.address = patch.address;
  if ("date" in patch) result.date = patch.date;
  if ("time" in patch) result.time = patch.time;
  if ("price" in patch) result.total = patch.price;
  if ("status" in patch) result.status = patch.status;
  if ("payment" in patch) result.paymentStatus = patch.payment;
  if ("cleaners" in patch) result.cleaners = patch.cleaners;
  if ("invitedCleanerIds" in patch) result.invitedCleanerIds = patch.invitedCleanerIds;
  if ("declinedCleanerIds" in patch) result.declinedCleanerIds = patch.declinedCleanerIds;
  if ("supervisorId" in patch) result.supervisorId = patch.supervisorId;
  if ("notes" in patch) result.notes = patch.notes;
  if ("reason" in patch) result.statusReason = patch.reason;
  if ("rescheduleProposal" in patch) result.rescheduleProposal = patch.rescheduleProposal;

  return result;
}

type Admin = {
  bookings: Booking[];
  setBookings: Setter<Booking[]>;
  blocks: Record<string, string>;
  setBlocks: Setter<Record<string, string>>;
  closedDays: number[];
  setClosedDays: Setter<number[]>;
  employees: Employee[];
  setEmployees: Setter<Employee[]>;
  customers: Customer[];
  setCustomers: Setter<Customer[]>;
  applications: Application[];
  setApplications: Setter<Application[]>;
  vacancies: Vacancy[];
  setVacancies: Setter<Vacancy[]>;
  reviews: Review[];
  setReviews: Setter<Review[]>;
  payouts: Payout[];
  setPayouts: Setter<Payout[]>;
  services: ServiceItem[];
  setServices: Setter<ServiceItem[]>;
  rates: Rates;
  setRates: Setter<Rates>;
  zoneFees: Record<string, number>;
  setZoneFees: Setter<Record<string, number>>;
  settings: typeof SETTINGS;
  setSettings: Setter<typeof SETTINGS>;
  updateBooking: (id: string, patch: Partial<Booking>, log?: string) => Promise<void>;
  dayBlock: (iso: string) => string | null;
};

const Ctx = createContext<Admin | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [blocks, setBlocks] = useState(BLOCKS);
  // const [closedDays, setClosedDays] = useState(CLOSED_WEEKDAYS);
  const [closedDays, setClosedDays] = useState<number[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  // Load the live cleaner accounts used by the acceptance/assignment dialog.
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        const liveEmployees = snapshot.docs
          .filter((item) => String(item.data().role ?? "").toLowerCase() === "cleaner")
          .map((item) => {
            const data = item.data();
            const cleanerStatus = String(data.cleanerStatus ?? data.status ?? "Active").toLowerCase();
            return {
              id: item.id,
              name: String(data.name ?? data.firstName ?? "Cleaner"),
              email: String(data.email ?? ""),
              phone: String(data.phone ?? ""),
              role: String(data.cleanerRole ?? data.position ?? "Home Cleaner") as Employee["role"],
              zone: String(data.cleanerAddress ?? data.area ?? data.zone ?? ""),
              status: cleanerStatus === "active" ? "Active" : cleanerStatus === "on leave" ? "On leave" : cleanerStatus === "suspended" ? "Suspended" : "Inactive",
              joined: "", jobs: 0, rating: Number(data.rating) || 0, onTime: 0, earnings: 0,
              docs: "Missing", certs: [], notes: String(data.adminCleanerNotes ?? ""),
            } as Employee;
          });
        setEmployees(liveEmployees);
      },
      (error) => console.error("Could not load cleaner accounts for booking assignment:", error),
    );
    return unsubscribe;
  }, []);
  const [customers, setCustomers] = useState(CUSTOMERS);
  const [applications, setApplications] = useState(APPLICATIONS);
  const [vacancies, setVacancies] = useState(VACANCIES);
  const [reviews, setReviews] = useState(REVIEWS);
  const [payouts, setPayouts] = useState(PAYOUTS);
  const [services, setServices] = useState(SERVICES);
  const [rates, setRates] = useState(RATES);
  const [zoneFees, setZoneFees] = useState(ZONE_FEES);
  const [settings, setSettings] = useState(SETTINGS);

  // Keep the admin calendar synced with Firestore.
  useEffect(() => {
    const unsubscribe = subscribeToAllBookings(
      (records) => {
        setBookings(records.map(toCalendarBooking));
      },
      (error) => {
        console.error("Could not load admin bookings:", error);
      },
    );

    return unsubscribe;
  }, []);

  // Keep blocked dates and weekly closed days synced with Firestore.
  useEffect(() => {
    const unsubscribe = subscribeToBookingAvailability(
      (availability) => {
        setBlocks(availability.blocks);
        setClosedDays(availability.closedDays);
      },
      (error) => {
        console.error("Could not load booking availability:", error);
      },
    );

    return unsubscribe;
  }, []);

  const updateBooking: Admin["updateBooking"] = async (id, patch, log) => {
    const firestorePatch = toFirestorePatch(patch);
    await updateBookingRecord(id, firestorePatch, log);
    setBookings((current) =>
      current.map((booking) =>
        booking.id === id
          ? { ...booking, ...patch, history: log ? [...booking.history, log] : booking.history }
          : booking,
      ),
    );
  };

  const dayBlock: Admin["dayBlock"] = (iso) => {
    if (iso < todayIso()) return "Past date";
    if (blocks[iso]) return blocks[iso];

    if (
      closedDays.includes(
        new Date(`${iso}T00:00:00Z`).getUTCDay(),
      )
    ) {
      return "Closed day of the week";
    }

    return null;
  };

  return (
    <Ctx.Provider
      value={{
        bookings,
        setBookings,
        blocks,
        setBlocks,
        closedDays,
        setClosedDays,
        employees,
        setEmployees,
        customers,
        setCustomers,
        applications,
        setApplications,
        vacancies,
        setVacancies,
        reviews,
        setReviews,
        payouts,
        setPayouts,
        services,
        setServices,
        rates,
        setRates,
        zoneFees,
        setZoneFees,
        settings,
        setSettings,
        updateBooking,
        dayBlock,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAdmin() {
  const context = useContext(Ctx);

  if (!context) {
    throw new Error("useAdmin must be used inside <AdminProvider>");
  }

  return context;
}




// "use client";

// import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
// import {
//   APPLICATIONS, BLOCKS, BOOKINGS, CLOSED_WEEKDAYS, CUSTOMERS, EMPLOYEES, PAYOUTS, RATES, REVIEWS, SERVICES, SETTINGS, VACANCIES, ZONE_FEES, todayIso,
//   type Application, type Booking, type Customer, type Employee, type Payout, type Rates, type Review, type ServiceItem, type Vacancy,
// } from "./data";

// type Setter<T> = Dispatch<SetStateAction<T>>;

// type Admin = {
//   bookings: Booking[]; setBookings: Setter<Booking[]>;
//   blocks: Record<string, string>; setBlocks: Setter<Record<string, string>>;
//   closedDays: number[]; setClosedDays: Setter<number[]>;
//   employees: Employee[]; setEmployees: Setter<Employee[]>;
//   customers: Customer[]; setCustomers: Setter<Customer[]>;
//   applications: Application[]; setApplications: Setter<Application[]>;
//   vacancies: Vacancy[]; setVacancies: Setter<Vacancy[]>;
//   reviews: Review[]; setReviews: Setter<Review[]>;
//   payouts: Payout[]; setPayouts: Setter<Payout[]>;
//   services: ServiceItem[]; setServices: Setter<ServiceItem[]>;
//   rates: Rates; setRates: Setter<Rates>;
//   zoneFees: Record<string, number>; setZoneFees: Setter<Record<string, number>>;
//   settings: typeof SETTINGS; setSettings: Setter<typeof SETTINGS>;
//   /** Update one booking and (optionally) add a line to its history. */
//   updateBooking: (id: string, patch: Partial<Booking>, log?: string) => Promise<void>;
//   /** Why a date can't be booked, or null when it is open. */
//   dayBlock: (iso: string) => string | null;
// };

// const Ctx = createContext<Admin | null>(null);

// /**
//  * Keeps the admin data in memory so every admin page sees the same bookings, blocked dates, etc.
//  * Replace the useState calls with data loaded from (and saved to) your API.
//  */
// export function AdminProvider({ children }: { children: ReactNode }) {
//   const [bookings, setBookings] = useState(BOOKINGS);
//   const [blocks, setBlocks] = useState(BLOCKS);
//   const [closedDays, setClosedDays] = useState(CLOSED_WEEKDAYS);
//   const [employees, setEmployees] = useState(EMPLOYEES);
//   const [customers, setCustomers] = useState(CUSTOMERS);
//   const [applications, setApplications] = useState(APPLICATIONS);
//   const [vacancies, setVacancies] = useState(VACANCIES);
//   const [reviews, setReviews] = useState(REVIEWS);
//   const [payouts, setPayouts] = useState(PAYOUTS);
//   const [services, setServices] = useState(SERVICES);
//   const [rates, setRates] = useState(RATES);
//   const [zoneFees, setZoneFees] = useState(ZONE_FEES);
//   const [settings, setSettings] = useState(SETTINGS);

//   const updateBooking: Admin["updateBooking"] = (id, patch, log) =>
//     setBookings((l) => l.map((b) => (b.id === id ? { ...b, ...patch, history: log ? [...b.history, log] : b.history } : b)));

//   const dayBlock: Admin["dayBlock"] = (iso) => {
//     if (iso < todayIso()) return "Past date";
//     if (blocks[iso]) return blocks[iso];
//     if (closedDays.includes(new Date(`${iso}T00:00:00Z`).getUTCDay())) return "Closed day of the week";
//     return null;
//   };

//   return (
//     <Ctx.Provider value={{
//       bookings, setBookings, blocks, setBlocks, closedDays, setClosedDays, employees, setEmployees, customers, setCustomers,
//       applications, setApplications, vacancies, setVacancies, reviews, setReviews, payouts, setPayouts, services, setServices,
//       rates, setRates, zoneFees, setZoneFees, settings, setSettings, updateBooking, dayBlock,
//     }}>
//       {children}
//     </Ctx.Provider>
//   );
// }

// export function useAdmin() {
//   const c = useContext(Ctx);
//   if (!c) throw new Error("useAdmin must be used inside <AdminProvider>");
//   return c;
// }