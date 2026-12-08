"use client";

import { useMemo, useRef, useState } from "react";

export type RatingPoint = { t: number; rating: number; delta: number; rank: number; contest: string; url?: string };

const W = 720;
const H = 240;
const PAD = { l: 44, r: 16, t: 14, b: 28 };

function niceTicks(min: number, max: number, count = 4) {
  const span = Math.max(1, max - min);
  const step = [50, 100, 200, 250, 500, 1000].find((s) => span / s <= count) ?? 1000;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
  return out;
}

const fmtDate = (t: number) => new Date(t).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

/** Single-series rating line: 2px line, recessive grid, crosshair + tooltip on hover, table view below. */
export function RatingChart({ points, color, label }: { points: RatingPoint[]; color: string; label: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  const geo = useMemo(() => {
    if (!points.length) return null;
    const ys = points.map((p) => p.rating);
    const lo = Math.floor((Math.min(...ys) - 50) / 100) * 100;
    const hi = Math.ceil((Math.max(...ys) + 50) / 100) * 100;
    const t0 = points[0].t;
    const t1 = points.at(-1)!.t;
    const x = (t: number) => PAD.l + (t1 === t0 ? (W - PAD.l - PAD.r) / 2 : ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r));
    const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
    const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.rating).toFixed(1)}`).join("");
    const yTicks = niceTicks(lo, hi);
    const years = new Set<number>();
    const xTicks: number[] = [];
    for (const p of points) {
      const yr = new Date(p.t).getFullYear();
      if (!years.has(yr)) {
        years.add(yr);
        xTicks.push(Date.UTC(yr, 0, 1) < t0 ? t0 : Date.UTC(yr, 0, 1));
      }
    }
    return { x, y, path, yTicks, xTicks: xTicks.slice(-8) };
  }, [points]);

  if (!geo) return <p className="text-sm text-fog">No rated contests yet.</p>;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(geo!.x(points[i].t) - px) < Math.abs(geo!.x(points[best].t) - px)) best = i;
    setHover(best);
  }

  const hp = hover != null ? points[hover] : null;
  const hx = hp ? geo.x(hp.t) : 0;

  return (
    <div>
      <div className="relative">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-label={`${label} over ${points.length} contests, now ${points.at(-1)!.rating}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {geo.yTicks.map((v) => (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={geo.y(v)} y2={geo.y(v)} stroke="var(--line)" strokeWidth={1} />
              <text x={PAD.l - 8} y={geo.y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)" fontFamily="var(--font-mono)">{v}</text>
            </g>
          ))}
          {geo.xTicks.map((t) => (
            <text key={t} x={geo.x(t)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted)" fontFamily="var(--font-mono)">{new Date(t).getFullYear()}</text>
          ))}
          <path d={geo.path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {/* last point marker */}
          <circle cx={geo.x(points.at(-1)!.t)} cy={geo.y(points.at(-1)!.rating)} r={4} fill={color} stroke="var(--surface)" strokeWidth={2} />
          {hp && (
            <g pointerEvents="none">
              <line x1={hx} x2={hx} y1={PAD.t} y2={H - PAD.b} stroke="var(--line-strong)" strokeWidth={1} />
              <circle cx={hx} cy={geo.y(hp.rating)} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} />
            </g>
          )}
        </svg>
        {hp && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-60 rounded-xl border border-line bg-ink-2 p-3 text-xs shadow-lg"
            style={{ left: `clamp(0px, calc(${(hx / W) * 100}% - 7.5rem), calc(100% - 15rem))` }}
          >
            <p className="font-medium leading-snug">{hp.contest}</p>
            <p className="mt-1 text-fog">{fmtDate(hp.t)} · rank {hp.rank.toLocaleString()}</p>
            <p className="mt-1 font-mono">
              {hp.rating} <span className="text-fog">({hp.delta >= 0 ? "+" : ""}{hp.delta})</span>
            </p>
          </div>
        )}
      </div>
      <button onClick={() => setTable((v) => !v)} className="mt-2 text-xs text-fog underline-offset-4 hover:text-paper hover:underline">
        {table ? "Hide table" : "Show as table"}
      </button>
      {table && (
        <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-ink-3 text-fog">
              <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Contest</th><th className="px-3 py-2 text-right">Rank</th><th className="px-3 py-2 text-right">Δ</th><th className="px-3 py-2 text-right">Rating</th></tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.t + p.contest} className="border-t border-line">
                  <td className="whitespace-nowrap px-3 py-1.5 text-fog">{new Date(p.t).toLocaleDateString("en-GB")}</td>
                  <td className="px-3 py-1.5">{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{p.contest}</a> : p.contest}</td>
                  <td className="px-3 py-1.5 text-right font-mono">{p.rank}</td>
                  <td className="px-3 py-1.5 text-right font-mono">{p.delta >= 0 ? "+" : ""}{p.delta}</td>
                  <td className="px-3 py-1.5 text-right font-mono">{p.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Single-series vertical bars (e.g. solved problems per Codeforces difficulty). */
export function BarsChart({ data, color, label }: { data: { x: string; y: number }[]; color: string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return <p className="text-sm text-fog">Nothing yet.</p>;
  const max = Math.max(...data.map((d) => d.y));
  const BW = 720;
  const BH = 180;
  const pad = { l: 8, r: 8, t: 18, b: 24 };
  const slot = (BW - pad.l - pad.r) / data.length;
  const bw = Math.max(4, slot - 2);
  return (
    <svg viewBox={`0 0 ${BW} ${BH}`} className="h-auto w-full" role="img" aria-label={label} onPointerLeave={() => setHover(null)}>
      <line x1={pad.l} x2={BW - pad.r} y1={BH - pad.b} y2={BH - pad.b} stroke="var(--line-strong)" />
      {data.map((d, i) => {
        const h = (d.y / max) * (BH - pad.t - pad.b);
        const x = pad.l + i * slot + (slot - bw) / 2;
        const y = BH - pad.b - h;
        const r = Math.min(4, bw / 2, h);
        return (
          <g key={d.x} onPointerEnter={() => setHover(i)}>
            <rect x={pad.l + i * slot} y={pad.t} width={slot} height={BH - pad.t - pad.b} fill="transparent" />
            <path
              d={`M${x},${BH - pad.b}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${BH - pad.b}Z`}
              fill={color}
              opacity={hover == null || hover === i ? 1 : 0.45}
            />
            {(hover === i || (data.length <= 14 && d.y === max)) && (
              <text x={x + bw / 2} y={y - 5} textAnchor="middle" fontSize={11} fill="var(--fg)" fontFamily="var(--font-mono)">{d.y}</text>
            )}
            {(data.length <= 16 || i % 2 === 0) && (
              <text x={x + bw / 2} y={BH - 8} textAnchor="middle" fontSize={10} fill="var(--muted)" fontFamily="var(--font-mono)">{d.x}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
