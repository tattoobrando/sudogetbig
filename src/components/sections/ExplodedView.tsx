"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import SectionHead from "@/components/ui/SectionHead";
import { LOG, legsTrend } from "@/lib/lifts";

/*
  Exploded view: Human, Model 39 (unoptimized).
  A stack of isometric plates that comes apart as you scroll, with spec-sheet
  callouts, then reassembles. Scroll progress drives one CSS variable (--e,
  0 = assembled, 1 = exploded) so scrolling never re-renders the stack.
  Reduced motion: shown exploded and still.
*/

type Status = "ok" | "warn" | "fail" | "missing";
interface Layer {
  id: string;
  name: string;
  status: Status;
  state: string;
  spec: [string, string];
  icon: ReactNode;
}

const STATUS_COLOR: Record<Status, string> = {
  ok: "var(--accent)",
  warn: "var(--amber)",
  fail: "var(--red)",
  missing: "var(--dim)",
};

/* Line icons drawn on each plate (100×100, stroke = currentColor). */
const I = {
  delts: (
    <>
      <path d="M14 62 C14 36 34 26 46 34" />
      <path d="M86 62 C86 36 66 26 54 34" />
      <path d="M22 64 C24 48 34 42 42 44 M78 64 C76 48 66 42 58 44" opacity=".55" />
    </>
  ),
  chest: (
    <>
      <rect x="16" y="30" width="32" height="40" rx="10" />
      <rect x="52" y="30" width="32" height="40" rx="10" />
      <path d="M50 26 V74" opacity=".45" />
    </>
  ),
  arms: (
    <>
      <rect x="10" y="38" width="10" height="24" rx="2" />
      <rect x="20" y="33" width="8" height="34" rx="2" />
      <rect x="72" y="33" width="8" height="34" rx="2" />
      <rect x="80" y="38" width="10" height="24" rx="2" />
      <path d="M28 50 H72" strokeWidth="5" />
    </>
  ),
  core: (
    <>
      {[0, 1, 2].map((r) =>
        [0, 1].map((c) => <rect key={`${r}${c}`} x={30 + c * 22} y={18 + r * 22} width="18" height="18" rx="5" />),
      )}
    </>
  ),
  protein: (
    <>
      <ellipse cx="50" cy="26" rx="24" ry="9" />
      <path d="M26 26 V72 C26 84 74 84 74 72 V26" />
      <path d="M26 46 C26 56 74 56 74 46" opacity=".5" />
    </>
  ),
  daemon: (
    <>
      <circle cx="50" cy="50" r="14" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return <path key={i} d={`M${50 + Math.cos(a) * 22} ${50 + Math.sin(a) * 22} L${50 + Math.cos(a) * 32} ${50 + Math.sin(a) * 32}`} strokeWidth="7" />;
      })}
    </>
  ),
  legs: (
    <>
      <rect x="28" y="14" width="16" height="72" rx="7" />
      <rect x="56" y="14" width="16" height="72" rx="7" />
      <path d="M22 50 H78" strokeDasharray="4 5" opacity=".6" />
    </>
  ),
  calves: (
    <>
      <path d="M38 36 C38 24 62 24 62 36 C62 46 50 46 50 56" />
      <circle cx="50" cy="70" r="2.5" fill="currentColor" />
    </>
  ),
  chassis: (
    <>
      <rect x="10" y="10" width="80" height="80" rx="4" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${18 + i * 8} 10 V${i % 2 ? 16 : 20}`} />
      ))}
      <path d="M26 74 H74 M26 82 H54" opacity=".5" />
    </>
  ),
};

function useLayers(): Layer[] {
  return useMemo(() => {
    const share = (g: string) => LOG.groups.find((x) => x.group === g)?.share ?? 0;
    const legs = legsTrend();
    const t = LOG.totals;
    return [
      { id: "delts", name: "/dev/delts", status: "ok", state: "mounted rw", spec: ["Mounted read-write. Overclocked.", "Doorframes have been notified."], icon: I.delts },
      { id: "chest", name: "bench.so", status: "ok", state: "Mondays", spec: ["Scheduled every Monday, worldwide.", `${share("Chest")}% of all sets. Real numbers.`], icon: I.chest },
      { id: "arms", name: "arm_stack", status: "ok", state: "sleeves degraded", spec: [`Biceps ${share("Biceps")}% · triceps ${share("Triceps")}% of sets.`, "Sleeve compatibility: degraded."], icon: I.arms },
      { id: "core", name: "core_firmware", status: "warn", state: "present, cached", spec: ["Installed. Hidden under the cache layer.", "Visible in bathroom lighting only."], icon: I.core },
      { id: "protein", name: "protein_cache", status: "warn", state: "200 g/day", spec: ["Target 200 g/day. Hit rate: questionable.", "Eviction policy: none. Shakes persist."], icon: I.protein },
      { id: "daemon", name: "excuse_daemon", status: "warn", state: "PID 1", spec: ["Runs as PID 1. Restart=always.", "kill -9 has never worked."], icon: I.daemon },
      {
        id: "legs",
        name: "leg_day.service",
        status: "fail",
        state: `inactive · ${legs.recent}%`,
        spec: [`Inactive. ${legs.recent}% of recent sets (was ${legs.early}%).`, "Source: root's actual lift log. Sorry."],
        icon: I.legs,
      },
      { id: "calves", name: "calves.dll", status: "missing", state: "not found", spec: ["File not found.", "Requires genetics ≥ 2.0. Installed: 1.4."], icon: I.calves },
      {
        id: "chassis",
        name: "chassis",
        status: "ok",
        state: "warranty void",
        spec: ["Human, Model 39. Stock frame.", `Uptime: ${t.current_streak} weeks, no missed week.`],
        icon: I.chassis,
      },
    ];
  }, []);
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

/* Scroll phases (fraction of the tall scroll track). */
const OPEN = [0.1, 0.38];
const CLOSE = [0.8, 0.95];
function explodeAt(p: number) {
  if (p <= OPEN[0] || p >= CLOSE[1]) return 0;
  if (p < OPEN[1]) return ease((p - OPEN[0]) / (OPEN[1] - OPEN[0]));
  if (p <= CLOSE[0]) return 1;
  return 1 - ease((p - CLOSE[0]) / (CLOSE[1] - CLOSE[0]));
}

export default function ExplodedView() {
  const layers = useLayers();
  const n = layers.length;
  const reduce = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scrollActive, setScrollActive] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [phase, setPhase] = useState<"start" | "open" | "end">("start");
  const [geo, setGeo] = useState({ side: 200, gapOpen: 62, top: 56, topClosed: 160, cx: 0.3 });

  // Fit the stack to the stage: plate size, exploded spacing, horizontal position.
  const measure = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const side = w < 640 ? 118 : w < 1024 ? 160 : 190;
    const plateH = side * 0.7071;
    const gapOpen = Math.max(34, Math.min(74, (h - plateH - 96) / (n - 1)));
    const closedH = (n - 1) * 16 + plateH + 8 + 40; // + room for the build status line
    setGeo({ side, gapOpen, top: 56, topClosed: Math.max(56, (h - closedH) / 2), cx: w < 640 ? 0.29 : w < 1024 ? 0.3 : 0.32 });
  }, [n]);

  useEffect(() => {
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  useEffect(() => {
    const st = stage.current;
    if (!st) return;
    if (reduce) {
      st.style.setProperty("--e", "1");
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const t = track.current;
      if (!t) return;
      const r = t.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = clamp01(-r.top / span);
      st.style.setProperty("--e", explodeAt(p).toFixed(4));
      const ph = p < OPEN[1] ? "start" : p <= CLOSE[0] ? "open" : "end";
      setPhase(ph);
      setScrollActive(ph === "open" ? Math.min(n - 1, Math.floor(((p - OPEN[1]) / (CLOSE[0] - OPEN[1])) * n)) : null);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduce, n]);

  // A picked layer only sticks while the stack is open.
  const active = phase === "open" || reduce ? (picked ?? scrollActive) : null;
  const plateW = geo.side * 1.4142;
  const plateH = geo.side * 0.7071;
  const gapClosed = 16;

  const stageStyle = {
    "--e": reduce ? 1 : 0,
    "--gap": `calc(${gapClosed}px + var(--e) * ${geo.gapOpen - gapClosed}px)`,
    // Assembled, the stack sits centered; it slides left and up as it opens.
    "--top": `calc(${geo.top}px + (1 - var(--e)) * ${geo.topClosed - geo.top}px)`,
    "--cx": `calc((${geo.cx} + (1 - var(--e)) * ${0.5 - geo.cx}) * 100%)`,
  } as CSSProperties;

  return (
    <section id="exploded" className="scroll-mt-20 border-b border-line">
      <div className="mx-auto max-w-[1240px] px-4 pt-20 sm:px-6 md:pt-28">
        <SectionHead index="01" command="lsmod --exploded --verbose" title={<>Exploded <span className="text-accent">view.</span></>}>
          Human, Model 39 (unoptimized). Scroll to take it apart. Tap any part for specs. Two of the readings come from root&apos;s real lift log, which is the
          worst part.
        </SectionHead>
      </div>

      <div ref={track} className={reduce ? "" : "relative h-[300vh]"}>
        <div
          ref={stage}
          style={stageStyle}
          className={`${reduce ? "relative h-[760px]" : "sticky top-14 h-[calc(100svh-3.5rem)]"} mx-auto max-w-[1240px] overflow-hidden px-4 sm:px-6`}
        >
          {/* drawing frame + title block */}
          <div className="pointer-events-none absolute inset-x-4 inset-y-3 rounded-xl border border-line dotgrid sm:inset-x-6" aria-hidden />
          <div className="pointer-events-none absolute bottom-6 right-8 hidden border border-line-2 bg-bg/80 text-[10px] uppercase tracking-[0.14em] text-dim md:block" aria-hidden>
            <div className="grid grid-cols-[auto_auto]">
              <span className="border-b border-r border-line-2 px-2 py-1">dwg no.</span>
              <span className="border-b border-line-2 px-2 py-1 text-muted">SGB-039</span>
              <span className="border-b border-r border-line-2 px-2 py-1">scale</span>
              <span className="border-b border-line-2 px-2 py-1 text-muted">1:1 (after bulk)</span>
              <span className="border-r border-line-2 px-2 py-1">rev</span>
              <span className="px-2 py-1 text-muted">{LOG.range.last.slice(0, 7)}</span>
            </div>
          </div>

          <div
            className="absolute text-[11px] text-dim transition-opacity duration-300 motion-reduce:hidden"
            style={{ left: 36, top: 22, opacity: phase === "start" && !reduce ? 1 : 0 }}
            aria-hidden
          >
            ↓ scroll to disassemble
          </div>

          {/* the stack */}
          <ol aria-label="Exploded view of the human body as a system, top to bottom" className="absolute inset-0">
            {layers.map((l, i) => {
              const on = active === i;
              const color = STATUS_COLOR[l.status];
              const dim = active !== null && !on;
              return (
                <li
                  key={l.id}
                  className="absolute left-0 right-0"
                  style={{
                    top: `calc(var(--top) + ${i} * var(--gap))`,
                    zIndex: n - i,
                    height: plateH + 10,
                    transition: reduce ? undefined : "opacity .25s",
                    opacity: dim ? 0.38 : 1,
                  }}
                >
                  {/* plate: thickness edge + top face, isometric */}
                  <button
                    type="button"
                    onClick={() => setPicked((x) => (x === i ? null : i))}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setPicked(i)}
                    onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && setPicked(i)}
                    aria-label={`${l.name}: ${l.state}. ${l.spec.join(" ")}`}
                    aria-pressed={on}
                    className="absolute block outline-none"
                    style={{ left: `calc(var(--cx) - ${plateW / 2}px)`, width: plateW, height: plateH + 8 }}
                  >
                    <span
                      className="absolute left-1/2 top-1/2 block"
                      style={{
                        width: geo.side,
                        height: geo.side,
                        marginLeft: -geo.side / 2,
                        marginTop: -geo.side / 2 + 7,
                        transform: "rotateX(60deg) rotateZ(-45deg)",
                        background: "color-mix(in oklab, var(--bg) 80%, black)",
                        border: "1px solid var(--line-2)",
                        borderRadius: 6,
                      }}
                      aria-hidden
                    />
                    <span
                      className="absolute left-1/2 top-1/2 block transition-[border-color,background-color] duration-200"
                      style={{
                        width: geo.side,
                        height: geo.side,
                        marginLeft: -geo.side / 2,
                        marginTop: -geo.side / 2,
                        transform: "rotateX(60deg) rotateZ(-45deg)",
                        background: on ? `color-mix(in oklab, ${color} 16%, var(--panel))` : "var(--panel)",
                        border: `1px ${l.status === "missing" ? "dashed" : "solid"} ${on || l.status !== "ok" ? color : "var(--line-2)"}`,
                        borderRadius: 6,
                        color,
                        opacity: l.status === "missing" ? 0.75 : 1,
                      }}
                      aria-hidden
                    >
                      <svg viewBox="0 0 100 100" className="h-full w-full p-[12%]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        {l.icon}
                      </svg>
                    </span>
                  </button>

                  {/* callout: leader line + label, fades in as the stack opens */}
                  <div
                    className="pointer-events-none absolute flex items-start"
                    style={{
                      left: `calc(var(--cx) + ${plateW / 2 - 6}px)`,
                      right: 12,
                      top: plateH / 2 - 7,
                      opacity: "clamp(0, calc((var(--e) - 0.55) * 3), 1)",
                    }}
                  >
                    <span
                      className="mt-[7px] block shrink-0 border-t border-dashed"
                      style={{ width: "calc(var(--e) * clamp(18px, 6vw, 72px))", borderColor: on ? color : "var(--line-2)" }}
                      aria-hidden
                    />
                    <span className="block h-[5px] w-[5px] shrink-0 translate-y-[5px] rounded-full" style={{ background: color }} aria-hidden />
                    <span className="pointer-events-auto min-w-0 pl-2 leading-tight">
                      <button
                        type="button"
                        onClick={() => setPicked((x) => (x === i ? null : i))}
                        onPointerEnter={(e) => e.pointerType === "mouse" && setPicked(i)}
                        onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}
                        className="text-left outline-none"
                        tabIndex={-1}
                      >
                        <span className={`text-[11px] sm:text-[13px] ${on ? "font-bold text-text" : "text-muted"}`}>{l.name}</span>{" "}
                        <span className="whitespace-nowrap text-[10px] sm:text-[11px]" style={{ color }}>
                          [{l.state}]
                        </span>
                      </button>
                      <span
                        className="block overflow-hidden text-[10.5px] text-muted transition-[max-height,opacity] duration-200 sm:text-[12px]"
                        style={{ maxHeight: on ? 40 : 0, opacity: on ? 1 : 0 }}
                      >
                        {l.spec[0]}
                        <span className="hidden sm:inline">
                          <br />
                          {l.spec[1]}
                        </span>
                      </span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* reassembled: build status */}
          <div
            className="absolute text-[12px] transition-opacity duration-300 sm:text-[13px]"
            style={{
              left: "50%",
              transform: "translateX(-50%)",
              whiteSpace: "nowrap",
              top: `calc(var(--top) + ${(n - 1) * gapClosed + plateH + 34}px)`,
              opacity: phase === "end" && !reduce ? 1 : 0,
            }}
            aria-live="polite"
          >
            <span className="text-muted">BUILD STATUS:</span> <span className="text-amber">still compiling</span>
            <span className="cursor ml-1 h-[1em] w-[0.5em]" aria-hidden />
          </div>
        </div>
      </div>
    </section>
  );
}
