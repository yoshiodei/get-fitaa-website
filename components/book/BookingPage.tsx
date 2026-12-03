"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { friendlyAuthError, useAuth } from "@/components/auth/AuthProvider";
import { useToast } from "@/components/toast/ToastProvider";
import { BookingAvailability, createBooking, subscribeToBookingAvailability } from "@/lib/firebase/bookings";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { SubmitButton, TextField } from "@/components/auth/AuthFields";
import { focusFirstError, isEmail, isGhanaPhone } from "@/lib/auth/validation";
import {
  PROPERTY_TYPES, SERVICE_OPTIONS, TIME_SLOTS, ZONE_NAMES,
  calcPrice, dateStatus, defaultRooms, formatLongDate, money, normalize, propertyById, roomRange,
  type PropertyId, type RoomKey, type Rooms,
} from "./data";
import AdditionalSpaces from "./AdditionalSpaces";
import AvailabilityCalendar from "./Availabilitycalendar";
import PropertyPicker from "./PropertyPicker";
import ReviewBooking from "./ReviewBooking";
import RoomCounters from "./RoomCounters";
import ServicePicker from "./ServicePicker";
import SummaryCard from "./SummaryCard";
import ZonePicker from "./ZonePicker";

const fieldCls = "block w-full rounded-lg border bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition-colors focus:ring-2";
const okCls = "border-neutral-300 focus:border-[#0E7C3A] focus:ring-[#0E7C3A]/20";
const chipBase = "block cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm font-semibold transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#0E7C3A] peer-focus-visible:ring-offset-2";
const chipOff = "border-neutral-300 bg-white text-neutral-700 hover:border-[#0E7C3A]";
const chipOn = "border-[#0E7C3A] bg-[#0E7C3A] text-white";

type Errors = Partial<Record<"zone" | "address" | "date" | "time" | "name" | "phone" | "email", string>>;
type Stage = "form" | "review" | "done";

function Step({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="border-b border-neutral-200 py-7 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 rounded-full bg-[#0E7C3A]" />
        <div>
          <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
          <p className="text-sm text-neutral-600">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function BookingPage() {
  const params = useSearchParams();

  const initialService = SERVICE_OPTIONS.find((s) => normalize(s.name) === normalize(params.get("service") ?? ""))?.id ?? SERVICE_OPTIONS[0].id;
  const initialZone = ZONE_NAMES.includes(params.get("zone") ?? "") ? (params.get("zone") as string) : "";
  const initialTime = TIME_SLOTS.includes(params.get("time") ?? "") ? (params.get("time") as string) : "";
  const propertyParam = params.get("property") ?? "";
  const initialProperty: PropertyId =
    PROPERTY_TYPES.find((p) => p.id === propertyParam || normalize(p.name) === normalize(propertyParam))?.id ?? "small";
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [stage, setStage] = useState<Stage>("form");
  const [serviceId, setServiceId] = useState(initialService);
  const [propertyId, setPropertyId] = useState<PropertyId>(initialProperty);
  const [rooms, setRooms] = useState<Rooms>(defaultRooms(initialProperty));
  const [spaces, setSpaces] = useState<string[]>([]);
  const [zone, setZone] = useState(initialZone);
  const [address, setAddress] = useState("");
  const [date, setDate] = useState(params.get("date") ?? "");
  const [time, setTime] = useState(initialTime);
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [notes, setNotes] = useState("");
  const [availability, setAvailability] = useState<BookingAvailability>({
  blocks: {},
  closedDays: [],
  openDates: [],
  });

  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [reference, setReference] = useState("");
  const [today, setToday] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = subscribeToBookingAvailability(
      setAvailability,
      (error) => {
        console.error("Could not load booking availability:", error);
      },
    );

    return unsubscribe;
  }, []);

  useEffect(() => setToday(new Date().toISOString().slice(0, 10)), []);

  // fill in the customer's name, phone and email from their account (only the empty fields)
  useEffect(() => {
    if (!profile) return;
    setContact((c) => ({ name: c.name || profile.name, phone: c.phone || profile.phone, email: c.email || profile.email }));
  }, [profile]);

  // Move to the top whenever the page changes between form, review and confirmation
  useEffect(() => {
    if (stage !== "form") topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [stage]);

  const service = SERVICE_OPTIONS.find((s) => s.id === serviceId) ?? SERVICE_OPTIONS[0];
  const property = propertyById(propertyId);
  const price = calcPrice({ service, propertyId, rooms, spaces });
  const clear = (k: keyof Errors) => setErrors((p) => ({ ...p, [k]: undefined }));
  const beds = rooms.bedrooms;

  const safeAvailabilityBlocks = availability?.blocks && typeof availability.blocks === "object" ? availability.blocks : {};
  const safeClosedDays = Array.isArray(availability?.closedDays) ? availability.closedDays : [];
  const safeOpenDates = Array.isArray(availability?.openDates) ? availability.openDates : [];

  const blockedReason = date
  ? safeAvailabilityBlocks[date] ??
    (!safeOpenDates.includes(date) && safeClosedDays.includes(
      new Date(`${date}T00:00:00Z`).getUTCDay(),
    )
      ? "Closed day of the week"
      : dateStatus(date, today))
  : "";

  // If a link pre-filled a date that can't be booked, clear it
  useEffect(() => {
  if (today && date && blockedReason) {
    setDate("");
  }
  }, [today, date, blockedReason]);

  function chooseProperty(id: PropertyId) {
    setPropertyId(id);
    setRooms((r) => ({ ...r, bedrooms: propertyById(id).min })); // start from the smallest number for that size
  }

  function changeRoom(key: RoomKey, value: number) {
    const { min, max } = roomRange(key, propertyId);
    setRooms((r) => ({ ...r, [key]: Math.min(Math.max(value, min), max) }));
  }

  const toggleSpace = (id: string) => setSpaces((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  function onReview(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!zone) next.zone = "Choose your area.";
    if (address.trim().length < 5) next.address = "Enter your street, house number or nearest landmark.";
    if (!date) next.date = "Pick an available date.";
    else if (blockedReason) {
      next.date = `That date is unavailable${safeAvailabilityBlocks[date] ? `: ${safeAvailabilityBlocks[date]}` : ""}. Please pick another.`;
    }
    if (!time) next.time = "Pick a time slot.";
    if (contact.name.trim().length < 2) next.name = "Enter your full name.";
    if (!isGhanaPhone(contact.phone)) next.phone = "Use a valid number, e.g. 024 123 4567 or +233 24 123 4567.";
    if (!isEmail(contact.email)) next.email = "Enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length) {
      const order = ["zone", "address", "date", "time", "name", "phone", "email"];
      return focusFirstError(order.filter((k) => k in next).map((k) => `bk-${k}`));
    }
    setFormError("");
    setStage("review");
  }

  async function confirm() {
    setFormError("");
    setLoading(true);
    try {
      // Saved to Firestore as Pending / Unpaid. An admin accepts or declines it later.
      const ref = await createBooking({
        serviceId: service.id, serviceName: service.name, propertyId, propertyName: property.name,
        rooms, spaces, zone, address, date, time, notes, contact, lines: price.lines, total: price.total,
      });
      setReference(ref);
      setStage("done");
      showToast("Your booking request has been sent. We will confirm it shortly.", { type: "success" });
    } catch (err) {
      setFormError(friendlyAuthError(err));
      showToast("We could not save your booking. Please try again.", { type: "error" });
    } finally {
      setLoading(false);
    }
  }

  const summaryProps = {
    service,
    details: service.id === "move"
      ? `${property.name} • ${beds} ${beds === 1 ? "bedroom" : "bedrooms"}`
      : `${property.name} • ${beds} ${beds === 1 ? "bedroom" : "bedrooms"} • ${rooms.bathrooms} ${rooms.bathrooms === 1 ? "bathroom" : "bathrooms"}`,
    zone,
    dateLabel: formatLongDate(date),
    time,
    lines: price.lines,
    total: price.total,
  };

  /* ---------- Final confirmation page ---------- */
  if (stage === "review") {
    return (
      <div ref={topRef} className="scroll-mt-24">
        <ReviewBooking
          service={service} property={property} rooms={rooms} spaces={spaces} zone={zone} address={address}
          dateLabel={formatLongDate(date)} time={time} contact={contact} notes={notes}
          lines={price.lines} total={price.total} loading={loading} error={formError}
          onBack={() => { setFormError(""); setStage("form"); }} onConfirm={confirm}
        />
      </div>
    );
  }

  /* ---------- Booking received ---------- */
  if (stage === "done") {
    return (
      <div ref={topRef} className="mx-auto max-w-2xl scroll-mt-24 rounded-2xl bg-white p-6 text-center shadow-sm shadow-black/5 sm:p-10">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#0E7C3A]">
          <span className="text-white"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
        </span>
        <h2 role="status" className="mt-5 text-2xl font-extrabold text-neutral-900 sm:text-3xl">Booking request received!</h2>
        <p className="mt-2 text-neutral-700">
          Thank you, {contact.name.trim().split(" ")[0]}. Your reference is <span className="font-bold text-[#0E7C3A]">{reference}</span>. We will confirm your booking shortly using the details you gave us.
        </p>
        <dl className="mx-auto mt-6 max-w-sm space-y-2 rounded-xl bg-[#F7FCF7] p-5 text-left text-sm">
          <div className="flex justify-between gap-4"><dt className="text-neutral-600">Service</dt><dd className="font-semibold">{service.name}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-neutral-600">Property</dt><dd className="text-right font-semibold">{property.name}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-neutral-600">When</dt><dd className="text-right font-semibold">{formatLongDate(date)}, {time}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-neutral-600">Area</dt><dd className="font-semibold">{zone}</dd></div>
          <div className="flex justify-between gap-4 border-t border-neutral-200 pt-2"><dt className="font-bold">Total estimate</dt><dd className="font-extrabold text-[#0E7C3A]">{money(price.total)}</dd></div>
        </dl>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/profile" className="inline-flex items-center justify-center rounded-lg bg-[#0E7C3A] px-6 py-3 text-sm font-semibold hover:bg-[#0B6430]"><span className="text-white">View my bookings</span></Link>
          <Link href="/" className="group inline-flex items-center justify-center rounded-lg border border-neutral-300 px-6 py-3 text-sm font-semibold hover:border-[#0E7C3A]"><span className="text-neutral-800 group-hover:text-[#0E7C3A]">Back to home</span></Link>
        </div>
      </div>
    );
  }

  /* ---------- Booking form ---------- */
  return (
    <div ref={topRef} className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start xl:grid-cols-[minmax(0,1fr)_380px]">
      <form onSubmit={onReview} noValidate className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm shadow-black/5 sm:p-7">
        <Step title="Choose your service" description="Pick the clean that fits your needs.">
          <ServicePicker services={SERVICE_OPTIONS} value={serviceId} onChange={setServiceId} />
        </Step>

        <Step title="Property type" description="Choose the size of your home.">
          <PropertyPicker value={propertyId} onChange={chooseProperty} />
        </Step>

        <Step title="Where to clean" description={service.id === "move" ? "Tell us how many bedrooms your home has." : "Tell us how many of each space you would like cleaned."}>
          <RoomCounters rooms={rooms} onChange={changeRoom} propertyId={propertyId} serviceId={serviceId} />

          <div className="mt-8">
            <h3 className="text-base font-bold text-neutral-900">Additional spaces and features</h3>
            <p className="mb-4 text-sm text-neutral-600">Switch on any other space you would like us to clean.</p>
            <AdditionalSpaces selected={spaces} onToggle={toggleSpace} />
          </div>
        </Step>

        <Step title="Service location" description="Where should our cleaners come? Your area never adds a charge.">
          <div className="space-y-6">
            <fieldset id="bk-zone" tabIndex={-1} className="outline-none">
              <legend className="mb-2 text-sm font-semibold text-neutral-800">Area</legend>
              <ZonePicker value={zone} onChange={(z) => { setZone(z); clear("zone"); }} />
              {errors.zone && <p className="mt-2 text-xs font-medium text-red-600">{errors.zone}</p>}
            </fieldset>
            <TextField id="bk-address" label="Street address or landmark" placeholder="House number, street, nearest landmark" autoComplete="street-address" value={address} onChange={(e) => { setAddress(e.target.value); clear("address"); }} error={errors.address} />
          </div>
        </Step>

        <Step title="Date & arrival time" description="Choose an available date, then pick a time.">
          <div className="grid gap-6 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
            <div id="bk-date" tabIndex={-1} className="outline-none">
              <p className="mb-2 text-sm font-semibold text-neutral-800">Date</p>
              <AvailabilityCalendar
                value={date}
                onSelect={setDate}
                today={today}
                blocks={safeAvailabilityBlocks}
                closedDays={safeClosedDays}
                openDates={safeOpenDates}
              />
              {errors.date && <p className="mt-2 text-xs font-medium text-red-600">{errors.date}</p>}
            </div>

            <fieldset id="bk-time" tabIndex={-1} className="outline-none">
              <legend className="mb-2 text-sm font-semibold text-neutral-800">Arrival time</legend>
              <p className="mb-3 text-xs text-neutral-500">{date ? `Available times on ${formatLongDate(date)}` : "Pick a date to see times."}</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-2 lg:grid-cols-5 xl:grid-cols-2">
                {TIME_SLOTS.map((t) => (
                  <label key={t}>
                    <input type="radio" name="time" value={t} checked={time === t} onChange={() => { setTime(t); clear("time"); }} className="peer sr-only" />
                    <span className={`${chipBase} px-2 ${time === t ? chipOn : chipOff}`}><span className={time === t ? "text-white" : "text-neutral-700"}>{t}</span></span>
                  </label>
                ))}
              </div>
              {errors.time && <p className="mt-2 text-xs font-medium text-red-600">{errors.time}</p>}
            </fieldset>
          </div>
        </Step>

        <Step title="Your details" description="So we can confirm your booking.">
          <div className="space-y-5">
            <TextField id="bk-name" label="Full name" autoComplete="name" placeholder="Ama Serwaa" value={contact.name} onChange={(e) => { setContact((c) => ({ ...c, name: e.target.value })); clear("name"); }} error={errors.name} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="bk-phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" placeholder="024 123 4567" value={contact.phone} onChange={(e) => { setContact((c) => ({ ...c, phone: e.target.value })); clear("phone"); }} error={errors.phone} />
              <TextField id="bk-email" label="Email address" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={contact.email} onChange={(e) => { setContact((c) => ({ ...c, email: e.target.value })); clear("email"); }} error={errors.email} />
            </div>
          </div>
        </Step>

        <Step title="Specific needs" description="Tell us anything specific, especially if the service you want is not listed above.">
          <label htmlFor="bk-notes" className="mb-1.5 block text-sm font-semibold text-neutral-800">Your request <span className="font-normal text-neutral-500">(optional)</span></label>
          <textarea id="bk-notes" rows={5} maxLength={600} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Please focus on the kitchen and balcony. Or describe the kind of cleaning you need if it is not one of the services above." className={`${fieldCls} ${okCls} resize-y placeholder:text-neutral-400`} />
          <p className="mt-1 text-right text-xs text-neutral-500">{notes.length}/600</p>
        </Step>

        {/* Summary on small screens (large screens use the sticky sidebar) */}
        <div className="mt-2 lg:hidden"><SummaryCard {...summaryProps} /></div>

        <div className="mt-6 space-y-4">
          <SubmitButton loading={false}>{`Review your booking • ${money(price.total)}`}</SubmitButton>
          <p className="text-center text-xs text-neutral-500">You will see everything once more before you confirm.</p>
        </div>
      </form>

      {/* Live price calculator: large screens */}
      <aside className="hidden lg:sticky lg:top-24 lg:block"><SummaryCard {...summaryProps} /></aside>
    </div>
  );
}