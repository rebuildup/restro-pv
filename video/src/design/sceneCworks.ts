import { compByName } from "../ae/project.ts";
import { compStrokes, strokeContours } from "../scenes/glyph.tsx";
import { CUT_FRAMES } from "./timeScore.ts";

const restored = (comp: string, count: number) => ({
  comp, count, pattern: /^STROKE_(\d+)_/, poseT: 0.5, idShift: 0, dy: 0,
});

// Scene C sends ten restored works left across the stage on two rows.
// A row travels at one constant speed and its columns sit one pitch apart:
//   x = 800 + column * ROW_PITCH[row] - ROW_SPEED[row] * local
// The rows move at different speeds so the two lanes never lock step.
export const ROW_Y = [305, 765] as const;
export const ROW_SPEED = [10.5, 9.5] as const;
export const ROW_PITCH = [280, 252] as const;

// Shared action windows for the five columns. The lower row runs each
// window 3 frames earlier, except the first column which keeps its own.
const ACT_WINDOWS = [
  [0, 17],
  [14, 37],
  [40, 63],
  [66, 89],
  [90, 105],
] as const;
const LOWER_LEAD = 3;

const act = (row: number, col: number): readonly [number, number] => {
  const [a, b] = ACT_WINDOWS[col];
  return row === 1 && col > 0 ? [a - LOWER_LEAD, b - LOWER_LEAD] : [a, b];
};

export const WORK_SOURCES = [
  { id: "rain",   ...restored("NEWMAT 無 mincho", 12), row: 0, col: 0, size: 220, act: act(0, 0) },
  { id: "canopy", ...restored("NEWMAT 森 gothic", 12), row: 0, col: 1, size: 240, dy: -42, act: act(0, 1) },
  { id: "gust",   ...restored("NEWMAT 風 gothic", 9),  row: 0, col: 2, size: 250, dy: 52, act: act(0, 2) },
  { id: "loom",   ...restored("NEWMAT 織 mincho", 21), row: 0, col: 3, size: 258, dy: -36, act: act(0, 3) },
  { id: "dance",  ...restored("NEWMAT 舞 gothic", 16), row: 0, col: 4, size: 236, dy: 25, act: act(0, 4) },
  { id: "east",   ...restored("NEWMAT 東 gothic", 7),  row: 1, col: 0, size: 205, act: act(1, 0) },
  { id: "dream",  ...restored("NEWMAT 夢 mincho", 14), row: 1, col: 1, size: 240, dy: 24, act: act(1, 1) },
  { id: "dew",    ...restored("NEWMAT 露 gothic", 22), row: 1, col: 2, size: 225, act: act(1, 2) },
  { id: "write",  ...restored("NEWMAT 書 gothic", 12), row: 1, col: 3, size: 220, dy: -35, act: act(1, 3) },
  {
    // The same `筆` whose single stroke Scene B reconstructs: PROC dump at
    // its rest pose, with the S01..S13 extraction ids shifted down to 0..12.
    id: "fude",
    comp: "STEP3 infer [checkpoint before wipe removal]",
    count: 13,
    pattern: /^FUDE S(\d+)/,
    poseT: 6.0,
    idShift: 1,
    row: 1,
    col: 4,
    size: 208,
    dy: 30,
    act: act(1, 4),
  },
] as const;

export type Work = (typeof WORK_SOURCES)[number];

export function sceneCWorkSources(has = (name: string) => !!compByName(name)) {
  // The articulation pivots belong to these exact dumps. Never silently
  // substitute a different face or renumber another extraction to fit.
  return WORK_SOURCES.filter(({ comp }) => has(comp));
}

export function placement(work: Work, frame: number) {
  // Before the cut the works already sit on the rails; the push-in that
  // carries them on stage is handled by the caller, not the rail position.
  const local = Math.max(0, frame - CUT_FRAMES.C[0]);
  const x = 800 + work.col * ROW_PITCH[work.row] - ROW_SPEED[work.row] * local;
  return { x, y: ROW_Y[work.row] + work.dy, size: work.size, local };
}

export function loadArtwork(work: Work) {
  const { pattern, poseT, count } = work;
  const { comp, strokes } = compStrokes(work.comp, { pattern, poseT });
  const pieces = strokes.map((stroke) => ({
    // Extraction IDs only; no implication of writing order.
    id: Number(pattern.exec(stroke.name)![1]) - work.idShift,
    bbox: stroke.bbox,
    cx: stroke.center[0],
    cy: stroke.center[1],
    paths: strokeContours(comp, stroke, poseT),
  }));
  const ids = new Set(pieces.map((p) => p.id));
  if (pieces.length !== count || ids.size !== count ||
      pieces.some(({ id, paths }) => id < 0 || id >= count || !paths.length)) {
    throw new Error(`Incomplete Restro extraction: ${work.comp}`);
  }
  const left = Math.min(...strokes.map((s) => s.bbox[0]));
  const top = Math.min(...strokes.map((s) => s.bbox[1]));
  const right = Math.max(...strokes.map((s) => s.bbox[2]));
  const bottom = Math.max(...strokes.map((s) => s.bbox[3]));
  return {
    pieces,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
    scale: work.size / Math.max(right - left, bottom - top),
  };
}

export type Artwork = ReturnType<typeof loadArtwork>;
