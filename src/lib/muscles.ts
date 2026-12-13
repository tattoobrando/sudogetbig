/* ------------------------------------------------------------------
   Muscle map: which muscles each lift trains, and how much of root's
   training each muscle got in a time window. Exercise → muscle comes from
   the exercise name (primary = 1, secondary = 0.3–0.5), so a set of
   incline bench counts fully for chest and partly for front delts and
   triceps. Pure functions, no app imports.
   ------------------------------------------------------------------ */

import type { Lift, LiftLog } from "./liftsCore";

export type MuscleId =
  | "chest"
  | "frontDelts"
  | "sideDelts"
  | "rearDelts"
  | "traps"
  | "lats"
  | "midBack"
  | "lowerBack"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "glutes"
  | "quads"
  | "adductors"
  | "hamstrings"
  | "calves";

export const MUSCLES: { id: MuscleId; name: string }[] = [
  { id: "chest", name: "Chest" },
  { id: "frontDelts", name: "Front delts" },
  { id: "sideDelts", name: "Side delts" },
  { id: "rearDelts", name: "Rear delts" },
  { id: "traps", name: "Traps" },
  { id: "lats", name: "Lats" },
  { id: "midBack", name: "Mid back" },
  { id: "lowerBack", name: "Lower back" },
  { id: "biceps", name: "Biceps" },
  { id: "triceps", name: "Triceps" },
  { id: "forearms", name: "Forearms" },
  { id: "abs", name: "Abs" },
  { id: "glutes", name: "Glutes" },
  { id: "quads", name: "Quads" },
  { id: "adductors", name: "Adductors" },
  { id: "hamstrings", name: "Hamstrings" },
  { id: "calves", name: "Calves" },
];
export const MUSCLE_NAME = Object.fromEntries(MUSCLES.map((m) => [m.id, m.name])) as Record<MuscleId, string>;

type Hit = Partial<Record<MuscleId, number>>;

/* First match wins. Order matters: "leg curl" before "curl", "reverse fly" before "fly". */
const RULES: [RegExp, Hit][] = [
  [/wrist|dead hang|dumb+ell hold|farmer/, { forearms: 1 }],
  [/crunch|sit-?up|plank|leg raise|knee raise|flutter|heel touch|twist|oblique|ab wheel/, { abs: 1 }],
  [/reverse (barbell |ez bar |grip )?curl/, { forearms: 1, biceps: 0.5 }],
  [/leg curl|hamstring curl/, { hamstrings: 1 }],
  [/leg extension/, { quads: 1 }],
  [/calf/, { calves: 1 }],
  [/adduct/, { adductors: 1 }],
  [/abduct|hip thrust|glute/, { glutes: 1 }],
  [/romanian|rdl|stiff leg/, { hamstrings: 1, glutes: 0.7, lowerBack: 0.4 }],
  [/hex bar deadlift|trap bar deadlift/, { quads: 0.7, glutes: 1, hamstrings: 0.6, lowerBack: 0.4, traps: 0.3 }],
  [/deadlift/, { hamstrings: 0.8, glutes: 1, lowerBack: 0.7, traps: 0.3 }],
  [/split squat|lunge|step ?up/, { quads: 1, glutes: 0.7, adductors: 0.3 }],
  [/squat|leg press|hack/, { quads: 1, glutes: 0.5, adductors: 0.3 }],
  [/back ext|hyperext|good morning/, { lowerBack: 1, glutes: 0.5, hamstrings: 0.4 }],
  [/reverse fly|rear delt|face pull/, { rearDelts: 1, midBack: 0.4 }],
  [/lateral raise|upright row/, { sideDelts: 1, traps: 0.3 }],
  [/front raise/, { frontDelts: 1 }],
  [/shrug/, { traps: 1 }],
  [/shoulder press|overhead press|military|arnold/, { frontDelts: 1, sideDelts: 0.4, triceps: 0.4 }],
  [/dip/, { triceps: 1, chest: 0.5, frontDelts: 0.3 }],
  [/close grip .*(bench|press)/, { triceps: 1, chest: 0.5 }],
  [/tricep|pushdown|skull|kickback/, { triceps: 1 }],
  [/pull ?ups?|\bchin|pulldown/, { lats: 1, biceps: 0.4, midBack: 0.3 }],
  [/straight arm|pullover/, { lats: 1 }],
  [/high row/, { lats: 0.8, midBack: 0.8, biceps: 0.3, rearDelts: 0.3 }],
  [/row/, { midBack: 1, lats: 0.6, biceps: 0.3, rearDelts: 0.3 }],
  [/hammer/, { biceps: 1, forearms: 0.5 }],
  [/curl/, { biceps: 1, forearms: 0.2 }],
  [/fly|pec deck|crossover/, { chest: 1, frontDelts: 0.2 }],
  [/incline .*(press|bench)|incline bench/, { chest: 1, frontDelts: 0.5, triceps: 0.4 }],
  [/bench|chest press|push ?up|decline/, { chest: 1, triceps: 0.4, frontDelts: 0.3 }],
];
const GROUP_FALLBACK: Record<string, Hit> = {
  Chest: { chest: 1 },
  Back: { midBack: 1, lats: 0.5 },
  Shoulders: { sideDelts: 1 },
  Biceps: { biceps: 1 },
  Triceps: { triceps: 1 },
  Forearms: { forearms: 1 },
  Legs: { quads: 1 },
  Core: { abs: 1 },
};

export function musclesFor(exercise: string, group = ""): Hit {
  const n = exercise.toLowerCase();
  for (const [re, hit] of RULES) if (re.test(n)) return hit;
  return GROUP_FALLBACK[group] ?? {};
}

/** Each lift's sets per day: exact when the export has them, otherwise estimated. */
function liftDays(l: Lift): [string, number][] {
  if (l.days?.length) return l.days;
  if (l.series?.length) {
    const per = l.sets / Math.max(1, l.series.length);
    return l.series.map(([d]) => [d, per]);
  }
  // bodyweight lift with no per-day data: spread its sets evenly over the weeks it was done
  const a = Date.parse(l.first);
  const b = Date.parse(l.last);
  const weeks = Math.max(1, Math.round((b - a) / 604800000) + 1);
  return Array.from({ length: weeks }, (_, i) => [new Date(a + i * 604800000).toISOString().slice(0, 10), l.sets / weeks]);
}

export interface MuscleIndex {
  /** muscle → date → weighted sets */
  byDay: Record<MuscleId, Map<string, number>>;
  /** muscle → lifts that train it as a primary mover (weight ≥ 0.7) */
  lifts: Record<MuscleId, Lift[]>;
  exact: boolean;
}

export function indexMuscles(log: LiftLog): MuscleIndex {
  const byDay = Object.fromEntries(MUSCLES.map((m) => [m.id, new Map<string, number>()])) as MuscleIndex["byDay"];
  const lifts = Object.fromEntries(MUSCLES.map((m) => [m.id, [] as Lift[]])) as MuscleIndex["lifts"];
  for (const l of log.lifts) {
    const hit = musclesFor(l.exercise, l.group);
    for (const [m, w] of Object.entries(hit) as [MuscleId, number][]) {
      if (w >= 0.7) lifts[m].push(l);
      for (const [d, n] of liftDays(l)) byDay[m].set(d, (byDay[m].get(d) ?? 0) + n * w);
    }
  }
  return { byDay, lifts, exact: log.lifts.some((l) => l.days?.length) };
}

export interface MuscleStat {
  id: MuscleId;
  name: string;
  sets: number; // weighted sets in the window
  prev: number; // same-length window before it
  share: number; // % of all weighted sets in the window
  intensity: number; // 0..1 for the map
  last: string | null; // last day it got real work (≥ 1 weighted set)
  top: { lift: Lift; sets: number }[];
}

/** Stats for a window [from, to] (ISO dates, inclusive). */
export function muscleStats(idx: MuscleIndex, from: string, to: string): MuscleStat[] {
  const span = Date.parse(to) - Date.parse(from);
  const prevFrom = new Date(Date.parse(from) - span - 86400000).toISOString().slice(0, 10);
  const prevTo = new Date(Date.parse(from) - 86400000).toISOString().slice(0, 10);
  const sum = (m: Map<string, number>, a: string, b: string) => {
    let t = 0;
    for (const [d, n] of m) if (d >= a && d <= b) t += n;
    return t;
  };
  const rows = MUSCLES.map(({ id, name }) => {
    const m = idx.byDay[id];
    let last: string | null = null;
    for (const [d, n] of m) if (n >= 1 && d <= to && (!last || d > last)) last = d;
    const top = idx.lifts[id]
      .map((lift) => ({ lift, sets: liftDays(lift).reduce((s, [d, n]) => (d >= from && d <= to ? s + n : s), 0) }))
      .filter((x) => x.sets > 0)
      .sort((a, b) => b.sets - a.sets)
      .slice(0, 3);
    return { id, name, sets: sum(m, from, to), prev: sum(m, prevFrom, prevTo), share: 0, intensity: 0, last, top };
  });
  const total = rows.reduce((s, r) => s + r.sets, 0) || 1;
  const max = Math.max(...rows.map((r) => r.sets), 1);
  for (const r of rows) {
    r.share = (r.sets / total) * 100;
    r.intensity = Math.sqrt(r.sets / max); // sqrt so small muscles still show
  }
  return rows;
}

export type Tier = "overclocked" | "maintained" | "underpowered" | "neglected" | "not found";
export function tierOf(s: MuscleStat): Tier {
  if (s.sets < 1) return "not found";
  if (s.intensity >= 0.8) return "overclocked";
  if (s.intensity >= 0.5) return "maintained";
  if (s.intensity >= 0.28) return "underpowered";
  return "neglected";
}
