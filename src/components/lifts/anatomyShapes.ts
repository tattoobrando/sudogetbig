/*
  Original low-poly figure for the muscle map, front and back, in a
  200 × 420 box. Shapes are drawn for the viewer's left side only and
  mirrored across x = 100; shapes marked `mid` straddle the center line.
*/
import type { MuscleId } from "@/lib/muscles";

export type Pt = [number, number];
export interface Shape {
  muscle?: MuscleId; // undefined = body outline (head, hands, knees…)
  pts: Pt[];
  mid?: boolean;
}

const hand: Pt[] = [[50, 206], [58, 204], [60, 222], [54, 230], [48, 222]];
const forearm: Pt[] = [[54, 148], [62, 152], [62, 172], [58, 204], [50, 206], [46, 186], [48, 162]];
const knee: Pt[] = [[80, 300], [92, 298], [93, 316], [82, 318]];
const foot: Pt[] = [[76, 392], [90, 392], [94, 404], [72, 406]];
const neck: Pt[] = [[93, 47], [107, 47], [109, 58], [91, 58]];

export const FRONT: Shape[] = [
  { pts: neck, mid: true },
  { muscle: "traps", pts: [[91, 57], [74, 64], [88, 65]] },
  { muscle: "sideDelts", pts: [[70, 66], [60, 70], [54, 82], [54, 96], [60, 90], [62, 74]] },
  { muscle: "frontDelts", pts: [[80, 66], [70, 66], [62, 74], [60, 90], [66, 96], [74, 86], [80, 76]] },
  { muscle: "chest", pts: [[82, 68], [99, 70], [99, 104], [90, 110], [78, 106], [72, 96], [74, 86], [80, 76]] },
  { muscle: "biceps", pts: [[60, 98], [66, 96], [70, 104], [68, 140], [62, 150], [54, 144], [52, 118], [54, 102]] },
  { muscle: "forearms", pts: forearm },
  { pts: hand },
  { muscle: "abs", pts: [[78, 108], [88, 112], [88, 150], [86, 176], [80, 176], [74, 150], [74, 118]] },
  { muscle: "abs", pts: [[90, 112], [99, 110], [99, 176], [88, 176], [89, 150]] },
  { pts: [[80, 178], [120, 178], [114, 198], [100, 205], [86, 198]], mid: true },
  { muscle: "quads", pts: [[78, 184], [86, 200], [97, 208], [95, 256], [92, 294], [82, 298], [74, 270], [70, 232], [72, 200]] },
  { muscle: "adductors", pts: [[97, 208], [100, 206], [100, 214], [97, 246], [95, 256]] },
  { pts: knee },
  { muscle: "calves", pts: [[78, 320], [84, 320], [84, 360], [80, 388], [76, 386], [74, 350]] },
  { pts: [[84, 320], [92, 318], [90, 360], [86, 390], [80, 390], [84, 360]] },
  { pts: foot },
];

export const BACK: Shape[] = [
  { pts: neck, mid: true },
  { muscle: "traps", pts: [[93, 50], [100, 50], [100, 110], [92, 98], [84, 78], [70, 66], [80, 62]] },
  { muscle: "sideDelts", pts: [[60, 70], [54, 80], [54, 96], [56, 84]] },
  { muscle: "rearDelts", pts: [[70, 66], [60, 70], [56, 84], [62, 92], [72, 82], [78, 72]] },
  { muscle: "triceps", pts: [[56, 96], [62, 92], [68, 104], [68, 138], [62, 150], [54, 144], [52, 116]] },
  { muscle: "forearms", pts: forearm },
  { pts: hand },
  { muscle: "midBack", pts: [[84, 78], [92, 98], [100, 110], [100, 126], [90, 118], [82, 96]] },
  { muscle: "lats", pts: [[78, 74], [82, 96], [90, 118], [96, 138], [90, 156], [80, 160], [72, 130], [70, 100], [72, 84]] },
  { muscle: "lowerBack", pts: [[92, 140], [100, 130], [100, 176], [90, 178], [88, 160]] },
  { muscle: "glutes", pts: [[80, 178], [100, 180], [100, 222], [88, 228], [76, 218], [74, 196]] },
  { muscle: "hamstrings", pts: [[76, 224], [88, 230], [98, 226], [96, 262], [92, 294], [82, 298], [74, 270], [72, 240]] },
  { pts: knee },
  { muscle: "calves", pts: [[78, 318], [92, 318], [94, 340], [90, 372], [82, 376], [76, 350]] },
  { pts: [[82, 376], [90, 372], [88, 390], [80, 390]] },
  { pts: foot },
];

export const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [200 - x, y]);
export const toPoints = (pts: Pt[]) => pts.map((p) => p.join(",")).join(" ");
