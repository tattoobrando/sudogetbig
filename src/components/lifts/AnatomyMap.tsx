"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fmtDate, LOG, nf, pct } from "@/lib/lifts";
import { indexMuscles, muscleStats, tierOf, type MuscleId, type MuscleStat, type Tier } from "@/lib/muscles";
import { BACK, FRONT, mirror, toPoints, type Shape } from "./anatomyShapes";

/*
  Muscle map: front and back figure, each muscle lit by how much of root's
  training it got in the chosen window. Tap a muscle for its numbers.
*/

const DAY = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const END = LOG.range.last;
const PRESETS = [
  { id: "30", label: "30 days", days: 30 },
  { id: "90", label: "90 days", days: 90 },
  { id: "365", label: "1 year", days: 365 },
  { id: "all", label: "All time", days: 0 },
] as const;
type Win = { kind: "preset"; id: (typeof PRESETS)[number]["id"] } | { kind: "month"; month: string };

const TIER_COLOR: Record<Tier, string> = {
  overclocked: "var(--accent)",
  maintained: "var(--accent)",
  underpowered: "var(--amber)",
  neglected: "var(--red)",
  "not found": "var(--dim)",
};

function windowRange(w: Win): { from: string; to: string; label: string } {
  if (w.kind === "month") {
    const [y, m] = w.month.split("-").map(Number);
    const last = iso(Date.UTC(y, m, 0));
    return { from: `${w.month}-01`, to: last < END ? last : END, label: fmtDate(w.month) };
  }
  const p = PRESETS.find((x) => x.id === w.id)!;
  if (!p.days) return { from: LOG.range.first, to: END, label: "all time" };
  return { from: iso(Date.parse(END) - (p.days - 1) * DAY), to: END, label: `the last ${p.label}` };
}

function Figure({ shapes, stats, sel, onPick, label }: { shapes: Shape[]; stats: Map<MuscleId, MuscleStat>; sel: MuscleId | null; onPick: (m: MuscleId) => void; label: string }) {
  const draw = (s: Shape, pts: typeof s.pts, key: string) => {
    if (!s.muscle) {
      return <polygon key={key} points={toPoints(pts)} fill="var(--bg-2)" stroke="var(--line-2)" strokeWidth={0.8} strokeLinejoin="round" />;
    }
    const st = stats.get(s.muscle)!;
    const tier = tierOf(st);
    const on = sel === s.muscle;
    const missing = tier === "not found";
    const lit = 0.07 + st.intensity * 0.83;
    return (
      <polygon
        key={key}
        points={toPoints(pts)}
        fill={
          missing
            ? "transparent"
            : tier === "neglected"
              ? `color-mix(in oklab, var(--red) ${Math.round(22 + st.intensity * 40)}%, var(--panel))`
              : tier === "underpowered"
                ? `color-mix(in oklab, var(--amber) ${Math.round(18 + st.intensity * 45)}%, var(--panel))`
                : `color-mix(in oklab, var(--accent) ${Math.round(lit * 100)}%, var(--panel))`
        }
        stroke={
          on
            ? "var(--text)"
            : missing
              ? "var(--dim)"
              : tier === "neglected"
                ? "var(--red)"
                : tier === "underpowered"
                  ? "color-mix(in oklab, var(--amber) 55%, var(--line-2))"
                  : "color-mix(in oklab, var(--accent) 35%, var(--line-2))"
        }
        strokeWidth={on ? 2 : 0.9}
        strokeDasharray={missing ? "3 3" : undefined}
        strokeLinejoin="round"
        className="cursor-pointer transition-[fill,stroke] duration-300"
        onClick={() => onPick(s.muscle!)}
      />
    );
  };
  return (
    <figure className="m-0 flex flex-col items-center">
      <svg viewBox="0 0 200 420" className="h-auto w-full max-w-[220px]" role="img" aria-label={`${label} view of the muscle map`}>
        <ellipse cx="100" cy="30" rx="15" ry="19" fill="var(--bg-2)" stroke="var(--line-2)" strokeWidth={0.8} />
        {shapes.map((s, i) => (s.mid ? draw(s, s.pts, `${i}`) : [draw(s, s.pts, `${i}l`), draw(s, mirror(s.pts), `${i}r`)]))}
      </svg>
      <figcaption className="mt-1 text-[10.5px] uppercase tracking-[0.16em] text-dim">{label}</figcaption>
    </figure>
  );
}

export default function AnatomyMap({ compact = false }: { compact?: boolean }) {
  const idx = useMemo(() => indexMuscles(LOG), []);
  const months = useMemo(() => LOG.monthly.map((m) => m.month), []);
  const [win, setWin] = useState<Win>({ kind: "preset", id: "90" });
  const [sel, setSel] = useState<MuscleId | null>(null);
  const [playing, setPlaying] = useState(false);

  const range = windowRange(win);
  const rows = useMemo(() => muscleStats(idx, range.from, range.to), [idx, range.from, range.to]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const ranked = useMemo(() => [...rows].sort((a, b) => b.sets - a.sets), [rows]);
  const cur = sel ? byId.get(sel)! : null;

  // ▶: step through the months, one every 700 ms
  useEffect(() => {
    if (!playing) return;
    const i = win.kind === "month" ? months.indexOf(win.month) : -1;
    const t = setTimeout(() => {
      if (i >= months.length - 1) setPlaying(false);
      else setWin({ kind: "month", month: months[i + 1] });
    }, 700);
    return () => clearTimeout(t);
  }, [playing, win, months]);

  const monthIdx = win.kind === "month" ? months.indexOf(win.month) : months.length - 1;
  const figures = (
    <div className="grid grid-cols-2 gap-2 sm:gap-4">
      <Figure shapes={FRONT} stats={byId} sel={sel} onPick={(m) => setSel((x) => (x === m ? null : m))} label="front" />
      <Figure shapes={BACK} stats={byId} sel={sel} onPick={(m) => setSel((x) => (x === m ? null : m))} label="back" />
    </div>
  );

  if (compact) {
    const top = ranked.filter((r) => r.sets >= 1).slice(0, 3);
    const bottom = [...ranked].reverse().slice(0, 3);
    return (
      <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Link href="/lifts#anatomy" className="block" aria-label="Open the muscle map">
          {figures}
        </Link>
        <div className="text-[12.5px] leading-relaxed">
          <div className="text-[11px] uppercase tracking-[0.14em] text-dim">last 90 days</div>
          <div className="mt-1">
            <span className="text-accent">most trained:</span> {top.map((r) => r.name.toLowerCase()).join(", ")}
          </div>
          <div>
            <span className="text-red">least trained:</span> {bottom.map((r) => r.name.toLowerCase()).join(", ")}
          </div>
          <Link href="/lifts#anatomy" className="mt-3 inline-block text-accent hover:underline">
            $ open the muscle map →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* window controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Time window" className="inline-flex rounded-lg border border-line-2 bg-bg-2 p-0.5">
          {PRESETS.map((p) => {
            const on = win.kind === "preset" && win.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setPlaying(false);
                  setWin({ kind: "preset", id: p.id });
                }}
                className={`rounded-md px-2.5 py-1 text-[12px] ${on ? "bg-accent text-accent-ink" : "text-muted hover:text-text"}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11.5px] text-dim">or by month:</span>
        <button
          type="button"
          onClick={() => {
            if (!playing && (win.kind !== "month" || monthIdx >= months.length - 1)) setWin({ kind: "month", month: months[0] });
            setPlaying((x) => !x);
          }}
          className="rounded-md border border-line-2 px-2 py-1 text-[12px] text-text hover:border-accent hover:text-accent"
          aria-label={playing ? "Pause the month replay" : "Replay month by month"}
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <input
          type="range"
          min={0}
          max={months.length - 1}
          value={monthIdx}
          onChange={(e) => {
            setPlaying(false);
            setWin({ kind: "month", month: months[Number(e.target.value)] });
          }}
          aria-label="Month"
          className="h-1 min-w-[120px] flex-1 accent-[var(--accent)]"
        />
        <span className="w-[8ch] text-[12px] tabular-nums text-text">{win.kind === "month" ? fmtDate(win.month) : ""}</span>
      </div>

      <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {figures}

        {/* side panel: ranking, or one muscle's details */}
        <div className="min-w-0 text-[12.5px]">
          {!cur ? (
            <>
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-[11px] uppercase tracking-[0.14em] text-dim">{range.label} · tap a muscle</span>
                <span className="text-[11px] text-dim">sets</span>
              </div>
              <ul className="space-y-1">
                {ranked.map((r) => {
                  const tier = tierOf(r);
                  const max = ranked[0].sets || 1;
                  return (
                    <li key={r.id}>
                      <button type="button" onClick={() => setSel(r.id)} className="grid w-full grid-cols-[11ch_minmax(0,1fr)_5ch] items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-panel-2">
                        <span className={tier === "neglected" || tier === "not found" ? "text-red" : "text-text"}>{r.name}</span>
                        <span className="h-2 rounded-r-[3px] bg-line/60">
                          <span className="block h-full rounded-r-[3px]" style={{ width: `${(r.sets / max) * 100}%`, background: TIER_COLOR[tier] }} />
                        </span>
                        <span className="text-right tabular-nums text-muted">{r.sets < 1 ? "0" : nf(Math.round(r.sets))}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div>
              <button type="button" onClick={() => setSel(null)} className="text-[11.5px] text-muted hover:text-accent">
                ← all muscles
              </button>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
                <h3 className="text-xl font-bold text-text">{cur.name}</h3>
                <span className="text-[12px]" style={{ color: TIER_COLOR[tierOf(cur)] }}>
                  [{tierOf(cur)}]
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3">
                {[
                  ["sets", cur.sets < 1 ? "0" : nf(Math.round(cur.sets)), range.label],
                  ["share", `${cur.share.toFixed(1)}%`, "of all sets"],
                  [
                    "vs before",
                    cur.prev < 1 ? (cur.sets < 1 ? "—" : "new") : pct(((cur.sets - cur.prev) / cur.prev) * 100),
                    "same length window",
                  ],
                ].map(([k, v, sub]) => (
                  <div key={k}>
                    <div className="text-[10.5px] uppercase tracking-[0.14em] text-dim">{k}</div>
                    <div className="text-lg font-bold tabular-nums text-text">{v}</div>
                    <div className="text-[10.5px] text-muted">{sub}</div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-muted">
                Last real work: <span className="text-text">{cur.last ? fmtDate(cur.last) : "never logged"}</span>
              </p>
              <div className="mt-3 text-[10.5px] uppercase tracking-[0.14em] text-dim">top lifts in this window</div>
              {cur.top.length ? (
                <ul className="mt-1 space-y-1">
                  {cur.top.map(({ lift, sets }) => (
                    <li key={lift.exercise} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-text">{lift.exercise}</span>
                      <span className="shrink-0 tabular-nums text-muted">
                        {Math.round(sets)} sets
                        {lift.change_pct !== undefined ? (
                          <span className={lift.change_pct >= 0 ? " text-accent" : " text-red"}> {pct(lift.change_pct)}</span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-muted">Nothing. {cur.id === "calves" ? "calves.dll: file not found." : "Not one set."}</p>
              )}
            </div>
          )}
        </div>
      </div>

      <p className="mt-4 text-[11.5px] leading-relaxed text-dim">
        Brightness = sets in the window, compared with the most-trained muscle. Green: trained. Amber: underpowered. Red: neglected. Dashed: not found. Compound lifts count partly toward helpers (incline bench: chest fully, front delts and
        triceps partly). Muscles are matched from exercise names.
        {idx.exact ? "" : " Set counts per day are estimated until the next Liftoff sync."}
      </p>
    </div>
  );
}
