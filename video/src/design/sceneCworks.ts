import { compByName } from "../ae/project.ts";
import { compStrokes, strokeContours } from "../scenes/glyph.tsx";
import { CUT_FRAMES } from "./timeScore.ts";

const fude = {
  comp: "STEP3 infer [checkpoint before wipe removal]",
  pattern: /^FUDE S(\d+)\b/,
  poseT: 6,
  count: 13,
};
const restored = (comp: string, count: number) => ({
  comp, count, pattern: /^STROKE_(\d+)_/, poseT: 0.5,
});

// Rest-pose centres in the open strip at B's exit. The two 筆 are bookends,
// not two different acquisitions. Wind is a cropped counterweight, not a
// sixth foreground cue. Action windows are frame offsets from the cut.
export const WORK_SOURCES = [
  { id: "resolve", ...fude, x: 780, y: 500, size: 420, act: [0, 12] },
  { id: "rain", ...restored("NEWMAT 無 mincho", 12), x: 695, y: 920, size: 318, act: [12, 35] },
  { id: "canopy", ...restored("NEWMAT 森 gothic", 12), x: 908, y: 1222, size: 304, act: [30, 54] },
  { id: "loom", ...restored("NEWMAT 織 mincho", 21), x: 664, y: 1522, size: 342, act: [48, 75] },
  { id: "crown", ...fude, x: 770, y: 1816, size: 230, act: [78, 101] },
  { id: "gust", ...restored("NEWMAT 風 gothic", 9), x: 973, y: 2150, size: 378, act: [72, 88] },
] as const;

export type Work = (typeof WORK_SOURCES)[number];

export function sceneCWorkSources(has = (name: string) => !!compByName(name)) {
  // The articulation pivots belong to these exact dumps. Never silently
  // substitute a different face or renumber another extraction to fit.
  return WORK_SOURCES.filter(({ comp }) => has(comp));
}

export function sceneCScroll(frame: number) {
  return 16 * (frame - CUT_FRAMES.C[0]);
}

export function placement(work: Work, frame: number) {
  return { x: work.x, y: work.y - sceneCScroll(frame), size: work.size };
}

export function loadArtwork(work: Work) {
  const { pattern, poseT, count } = work;
  const { comp, strokes } = compStrokes(work.comp, { pattern, poseT });
  const pieces = strokes.map((stroke) => ({
    // Extraction IDs only; no implication of writing order.
    id: Number(pattern.exec(stroke.name)![1]),
    paths: strokeContours(comp, stroke, poseT),
  }));
  const ids = new Set(pieces.map((p) => p.id));
  const first = work.comp === fude.comp ? 1 : 0;
  if (pieces.length !== count || ids.size !== count ||
      pieces.some(({ id, paths }) => id < first || id >= first + count || !paths.length)) {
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
