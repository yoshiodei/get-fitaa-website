"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

/* ---------- helpers ---------- */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const f = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return f * p;
}
const compact = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v));

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, w };
}

/* ---------- line / area chart ---------- */
type Point = { label: string; value: number };

export function AreaLineChart({ data, format = (v: number) => String(v), height = 260, color = "#0E7C3A", name }: { data: Point[]; format?: (v: number) => string; height?: number; color?: string; name: string }) {
  const { ref, w } = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const m = { t: 16, r: 16, b: 28, l: 44 };
  const iw = w - m.l - m.r;
  const ih = height - m.t - m.b;
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const x = (i: number) => m.l + (data.length === 1 ? iw / 2 : (i * iw) / (data.length - 1));
  const y = (v: number) => m.t + ih - (v / max) * ih;
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.value)}`).join(" ");
  const area = `${line} L${x(data.length - 1)},${m.t + ih} L${x(0)},${m.t + ih} Z`;
  const gid = `g-${name.replace(/\W/g, "")}`;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let best = 0;
    let dist = Infinity;
    data.forEach((_, i) => {
      const d = Math.abs(x(i) - px);
      if (d < dist) { dist = d; best = i; }
    });
    setHover(best);
  };

  return (
    <div ref={ref} className="relative">
      <svg width={w} height={height} role="img" aria-label={`${name}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((k) => {
          const v = (max * k) / 4;
          return (
            <g key={k}>
              <line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} stroke="#E5E7EB" strokeDasharray={k ? "3 4" : undefined} />
              <text x={m.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6B7280">{compact(v)}</text>
            </g>
          );
        })}
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => (
          <g key={d.label}>
            <circle cx={x(i)} cy={y(d.value)} r={hover === i ? 5 : 3} fill="#fff" stroke={color} strokeWidth="2" />
            <text x={x(i)} y={height - 8} textAnchor="middle" fontSize="11" fill="#6B7280">{d.label}</text>
          </g>
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} stroke={color} strokeOpacity="0.3" />}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-[#0B3D22] px-3 py-1.5 text-xs font-semibold text-white shadow-lg" style={{ left: Math.min(Math.max(x(hover), 50), w - 50), top: Math.max(y(data[hover].value) - 44, 0) }}>
          <span className="text-white">{data[hover].label}: {format(data[hover].value)}</span>
        </div>
      )}
    </div>
  );
}

/* ---------- column chart ---------- */
export function ColumnChart({ data, format = (v: number) => String(v), name, highlightLast = true }: { data: Point[]; format?: (v: number) => string; name: string; highlightLast?: boolean }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div role="img" aria-label={`${name}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`} className="flex h-52 items-end gap-1.5 sm:gap-3">
      {data.map((d, i) => (
        <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-[10px] font-semibold text-neutral-600 sm:text-xs">{format(d.value)}</span>
          <div title={`${d.label}: ${format(d.value)}`} className={`w-full max-w-[3rem] rounded-t-md ${highlightLast && i === data.length - 1 ? "bg-[#0E7C3A]" : "bg-[#9ED9AC]"}`} style={{ height: `${(d.value / max) * 72}%`, minHeight: d.value ? 4 : 0 }} />
          <span className="text-[10px] text-neutral-500 sm:text-xs">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- donut ---------- */
export function DonutChart({ data, name, centerLabel }: { data: { label: string; value: number; color: string }[]; name: string; centerLabel?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = 52;
  const C = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={`${name}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
          <circle cx="70" cy="70" r={r} fill="none" stroke="#F3F4F6" strokeWidth="18" />
          {data.map((d) => {
            const len = (d.value / total) * C;
            const el = <circle key={d.label} cx="70" cy="70" r={r} fill="none" stroke={d.color} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} />;
            acc += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold text-neutral-900">{total}</span>
          <span className="text-xs text-neutral-500">{centerLabel ?? "total"}</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ background: d.color }} />
            <span className="text-neutral-700">{d.label}</span>
            <span className="ml-auto pl-3 font-bold text-neutral-900">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- horizontal bars ---------- */
export function BarList({ items, format = (v: number) => String(v) }: { items: { label: string; value: number; sub?: string }[]; format?: (v: number) => string }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium text-neutral-800">{i.label}{i.sub && <span className="ml-2 text-xs font-normal text-neutral-500">{i.sub}</span>}</span>
            <span className="shrink-0 font-bold text-neutral-900">{format(i.value)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100">
            <div className="h-full rounded-full bg-[#0E7C3A]" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}