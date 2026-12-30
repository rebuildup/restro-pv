import { compByName } from "../ae/project.ts";
import { compStrokes, strokeContours } from "../scenes/glyph.tsx";
import { CUT_FRAMES } from "./timeScore.ts";

const restored = (comp: string, count: number) => ({
  comp, count, pattern: /^STROKE_(\d+)_/, poseT: 0.5,
});

// Rest-pose centres in the open strip. Action windows are frame offsets
// from the cut.
export const WORK_SOURCES = [
  { id: "rain", ...restored("NEWMAT 無 mincho", 12), x: 710, y: 510, size: 346, act: [0, 18] },
  { id: "canopy", ...restored("NEWMAT 森 gothic", 12), x: 858, y: 939, size: 370, act: [25, 49] },
  { id: "gust", ...restored("NEWMAT 風 gothic", 9), x: 700, y: 1378, size: 380, act: [50, 73] },
  { id: "loom", ...restored("NEWMAT 織 mincho", 21), x: 736, y: 1834, size: 448, act: [82, 98] },
] as const;

export type Work = (typeof WORK_SOURCES)[number];

export function sceneCWorkSources(has = (name: string) => !!compByName(name)) {
  // The articulation pivots belong to these exact dumps. Never silently
  // substitute a different face or renumber another extraction to fit.
  return WORK_SOURCES.filter(({ comp }) => has(comp));
}

export function sceneCScroll(frame: number) {
  return 12 * (frame - CUT_FRAMES.C[0]);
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
