"use client";

import type { ReactNode } from "react";
import { FormAlert } from "@/components/auth/AuthFields";
import { ADDITIONAL_SPACES, ROOM_INFO, ROOM_KEYS, money, type PriceLine, type PropertyType, type Rooms, type ServiceOption } from "./data";

type Props = {
  service: ServiceOption;
  property: PropertyType;
  rooms: Rooms;
  spaces: string[];
  zone: string;
  address: string;
  dateLabel: string;
  time: string;
  contact: { name: string; phone: string; email: string };
  notes: string;
  lines: PriceLine[];
  total: number;
  onBack: () => void;
  onConfirm: () => void;
  loading: boolean;
  error: string;
};

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-neutral-200 py-6 first:pt-0">
      <h2 className="text-base font-bold text-neutral-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-1.5 text-sm">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-neutral-900">{value}</dd>
    </div>
  );
}

/** A tick when selected, a cross when not, so every choice is clear at a glance. */
function CheckRow({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <li className="flex items-center gap-3 py-1.5 text-sm">
      <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${ok ? "bg-[#0E7C3A]" : "bg-red-50"}`}>
        <span className={ok ? "text-white" : "text-red-500"}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d={ok ? "m5 12.5 4.5 4.5L19 7.5" : "M6 6l12 12M18 6 6 18"} />
          </svg>
        </span>
      </span>
      <span className={ok ? "font-semibold text-neutral-900" : "text-neutral-500"}>{label}</span>
      {detail && <span className="ml-auto shrink-0 font-semibold text-[#0E7C3A]">{detail}</span>}
      <span className="sr-only">{ok ? "Selected" : "Not selected"}</span>
    </li>
  );
}

export default function ReviewBooking(p: Props) {
  const isMove = p.service.id === "move";
  const chosen = ADDITIONAL_SPACES.filter((a) => p.spaces.includes(a.id)).length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm shadow-black/5 sm:p-8">
        <h2 className="text-2xl font-extrabold text-neutral-900 sm:text-3xl">Review your booking</h2>
        <p className="mt-1 text-sm text-neutral-600">Please check everything below. A green tick means selected and a red cross means not selected. You can go back to change anything.</p>

        <div className="mt-6">
          <Block title="Service and property">
            <dl>
              <Row label="Service" value={p.service.name} />
              <Row label="Property type" value={`${p.property.name} (${p.property.bedrooms})`} />
            </dl>
          </Block>

          <Block title="Where to clean">
            <ul>
              {ROOM_KEYS.map((k) => {
                const included = isMove && k !== "bedrooms";
                return (
                  <CheckRow key={k} ok label={ROOM_INFO[k].label} detail={included ? "Included" : `${p.rooms[k]} ${p.rooms[k] === 1 ? "room" : "rooms"}`} />
                );
              })}
            </ul>
          </Block>

          <Block title={`Additional spaces and features (${chosen} of ${ADDITIONAL_SPACES.length} selected)`}>
            <ul className="grid sm:grid-cols-2 sm:gap-x-8">
              {ADDITIONAL_SPACES.map((a) => {
                const ok = p.spaces.includes(a.id);
                return <CheckRow key={a.id} ok={ok} label={a.label} detail={ok ? `+${money(a.price)}` : undefined} />;
              })}
            </ul>
          </Block>

          <Block title="Location, date and time">
            <dl>
              <Row label="Area" value={p.zone} />
              <Row label="Address" value={p.address} />
              <Row label="Date" value={p.dateLabel} />
              <Row label="Arrival time" value={p.time} />
            </dl>
          </Block>

          <Block title="Your details">
            <dl>
              <Row label="Name" value={p.contact.name} />
              <Row label="Phone" value={p.contact.phone} />
              <Row label="Email" value={p.contact.email} />
            </dl>
          </Block>

          <Block title="Specific needs">
            <p className="text-sm text-neutral-800">{p.notes.trim() || <span className="text-neutral-500">None added.</span>}</p>
          </Block>

          <Block title="Price">
            <dl className="space-y-1.5 text-sm">
              {p.lines.map((l) => (
                <div key={l.label} className="flex justify-between gap-3">
                  <dt className="text-neutral-600">{l.label}</dt>
                  <dd className="shrink-0 font-semibold text-neutral-900">{money(l.amount)}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-[#C9F2CE] px-4 py-3">
              <span className="text-sm font-bold text-[#0B3D22]">Total estimate</span>
              <span className="text-xl font-extrabold text-[#0B3D22]">{money(p.total)}</span>
            </div>
            <p className="mt-2 text-xs text-neutral-500">No hidden fees. Your area never adds a charge.</p>
          </Block>
        </div>

        <div className="mt-6 space-y-4">
          {p.error && <FormAlert>{p.error}</FormAlert>}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button type="button" onClick={p.onBack} disabled={p.loading} className="group inline-flex items-center justify-center rounded-lg border border-neutral-300 bg-white px-6 py-3 text-sm font-semibold transition-colors hover:border-[#0E7C3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] focus-visible:ring-offset-2 disabled:opacity-60">
              <span className="text-neutral-800 group-hover:text-[#0E7C3A]">Back to edit</span>
            </button>
            <button type="button" onClick={p.onConfirm} disabled={p.loading} className="inline-flex items-center justify-center rounded-lg bg-[#0E7C3A] px-6 py-3 text-sm font-semibold transition-colors hover:bg-[#0B6430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C3A] focus-visible:ring-offset-2 disabled:opacity-70">
              <span className="text-white">{p.loading ? "Placing booking..." : `Confirm booking • ${money(p.total)}`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}