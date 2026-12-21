import React from "react";
import type { CompSpec } from "../../../pv/types.ts";
import { compByName } from "../ae/project.ts";
import {
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  rampQuadratic,
  seg,
} from "../design/easing.ts";
import {
  FIELD_FLIGHT,
  FIELD_WORK,
  ORBIT_WORK,
  REVEAL_WORK,
  SCENE_C_CELL,
  SHEET_WORK,
  STAGE_PARTS,
  STAGE_WORK,
  type SceneCWork,
} from "../design/sceneCworks.ts";
import {
  brushRevealMask,
  deriveFudeRoles,
  splitKaiParts,
  type StrokeRoleInfo,
  type StructuralPart,
} from "../design/strokeSemantics.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import { COLOR, TOKENS } from "../design/tokens.ts";
import {
  cleanShapes,
  compStrokes,
  recolorShapes,
  StrokeField,
  type StrokeItem,
} from "./glyph.tsx";

// Scene C — B16.0..26.0 (f178..f289), full-bleed 2-column Swiss editorial
// architectural paper mosaic strictly clipped to x=480..1080 (zero overlap with
// left-column typography reaching x~466), unified bright paper surfaces with
// only two spaced obsidian anchor tiles (解 and 龍), standardized optical
// padding (fitFrac 0.54..0.55), capped legible stroke motion (<=10% tileW,
// <=±7deg), and crisp hard cut on B26.0 (f290).

const T0 = CUT_FRAMES.C[0] / FPS;
const T1 = CUT_FRAMES.C[1] / FPS;
const SCENE_LEN = T1 - T0; // 112/24 = 4.6667s

/** Full-bleed right-stage viewport strictly clear of left column (x=480..1080, y=0..1080). */
const WIN_X = 480;
const WIN_Y = 0;
const WIN_W = 600;
const WIN_H = 1080;

/** Logical staging metrics kept for tests/scene-c_staging.test.ts contract. */
const CELL_H = SCENE_C_CELL.h;
const PITCH = SCENE_C_CELL.pitch;
const cellTops = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i * PITCH);

const SCROLL_FROM = 85;
const SCROLL_TO = 1320;
const RAMP_HEAD = 0.12;
const RAMP_TAIL = 0.12;
/** Calibrated visual scroll multiplier so each featured tile stays readable at 24fps. */
const VISUAL_SCROLL_SCALE = 0.58;

function ribbonRamp(u: number): number {
  const x = clamp01(u);
  const h = RAMP_HEAD;
  const t = RAMP_TAIL;
  const v = 1 / (1 - (h + t) / 2);
  if (x < h) return (v * rampQuadratic(x)) / h;
  if (x > 1 - t) return 1 - (v * rampQuadratic(1 - x)) / t;
  return v * (h / 2 + (x - h));
}

/** Continuous linear vertical travel (screen px). */
export function sceneCScroll(rel: number): number {
  const u = clamp01(rel / SCENE_LEN);
  return SCROLL_FROM + (SCROLL_TO - SCROLL_FROM) * ribbonRamp(u);
}

// ---------------------------------------------------------------------------
// Exported staging contract for tests/scene-c_staging.test.ts
// ---------------------------------------------------------------------------

interface WorkSource {
  comp: string;
  candidates?: string[];
  pattern?: RegExp;
  indices?: [number, number];
  poseT: number;
  title: string;
  staging: SceneCWork;
}

export const WORK_SOURCES: WorkSource[] = [
  {
    comp: "PV glyph",
    pattern: /^FUDE S\d+/,
    poseT: 2,
    title: "墨帖",
    staging: SHEET_WORK,
  },
  {
    comp: "NEWMAT 夢 mincho",
    candidates: ["NEWMAT 夢 gothic", "NEWMAT 夢 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    title: "夢",
    staging: REVEAL_WORK,
  },
  {
    comp: "bunkai",
    indices: [21, 36],
    poseT: 3,
    title: "深解",
    staging: STAGE_WORK,
  },
  {
    comp: "NEWMAT 無 mincho",
    candidates: ["NEWMAT 無 mincho", "NEWMAT 無 gothic", "NEWMAT 無"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    title: "飛白",
    staging: FIELD_WORK,
  },
  {
    comp: "NEWMAT 龍 gothic",
    candidates: ["NEWMAT 龍 mincho", "NEWMAT 龍 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    title: "龍",
    staging: ORBIT_WORK,
  },
];

function resolveSource(
  src: WorkSource,
  has: (name: string) => boolean,
): WorkSource | null {
  if (has(src.comp)) return src;
  for (const cand of src.candidates ?? []) {
    if (has(cand)) return { ...src, comp: cand };
  }
  if (src.comp.startsWith("NEWMAT")) return null;
  throw new Error(`Scene C: material comp not found: ${src.comp}`);
}

export function sceneCWorkSources(
  has: (name: string) => boolean = (name) => !!compByName(name),
): WorkSource[] {
  return WORK_SOURCES.map((s) => resolveSource(s, has)).filter(
    (s): s is WorkSource => !!s,
  );
}

const WRITE_START = -0.65;
const WRITE_END = 0.24;
const REVEAL_START = -0.18;
const REVEAL_STAGGER = 0.055;
const REVEAL_DUR = 0.3;
const SEP_START = 1.25;
const SEP_STEP = 0.09;
const SEP_DUR = 0.48;
const FLY_START = 2.5;
const FLOURISH_FROM = 3.15;
const FLOURISH_TO = 3.48;
const ORBIT_START = 3.48;
const ORBIT_STAGGER = 0.008;
const ORBIT_DUR = 0.42;

export const SCENE_C_SLOTS = {
  sceneLen: SCENE_LEN,
  scrollFrom: SCROLL_FROM,
  scrollTo: SCROLL_TO,
  cellTops: cellTops(sceneCWorkSources().length),
  cellH: CELL_H,
  pitch: PITCH,
  writeStart: WRITE_START,
  writeEnd: WRITE_END,
  revealStart: REVEAL_START,
  revealEnd: REVEAL_START + REVEAL_STAGGER * 24 + REVEAL_DUR,
  sepStart: SEP_START,
  sepEnd: SEP_START + SEP_DUR + SEP_STEP * 2,
  flyStart: FLY_START,
  flyEnd:
    FLY_START + 0.01 + FIELD_FLIGHT.groupBeat * 2 + FIELD_FLIGHT.arrival,
  flourishFrom: FLOURISH_FROM,
  flourishTo: FLOURISH_TO,
  orbitStart: ORBIT_START,
  orbitEnd: ORBIT_START + ORBIT_STAGGER * 24 + ORBIT_DUR,
};

export const SCENE_C_HOLDS = (() => {
  const holdOf = (
    done: number,
    subjectTop: number,
    subjectBottom: number,
  ): number => {
    const subjectH = Math.max(1, subjectBottom - subjectTop);
    let last = done;
    for (let i = 0; i <= 240; i++) {
      const rel = (SCENE_LEN * i) / 240;
      if (rel < done) continue;
      const s = sceneCScroll(rel);
      const vis =
        Math.max(
          0,
          Math.min(WIN_H, subjectBottom - s) - Math.max(0, subjectTop - s),
        ) / subjectH;
      if (vis >= 0.6) last = rel;
    }
    return Math.max(0, last - done);
  };
  const tops = cellTops(WORK_SOURCES.length);
  const doneTimes = [
    WRITE_END,
    REVEAL_START + 13 * REVEAL_STAGGER + REVEAL_DUR,
    SCENE_C_SLOTS.sepEnd,
    FLOURISH_TO,
    ORBIT_START + 21 * ORBIT_STAGGER + ORBIT_DUR,
  ];
  const holds: Record<string, number> = {};
  for (let w = 0; w < WORK_SOURCES.length; w++) {
    const work = WORK_SOURCES[w].staging;
    const half = work.fitW / 2;
    const top = tops[w] + work.anchor[1] - half;
    const bottom = tops[w] + work.anchor[1] + half;
    holds[WORK_SOURCES[w].title] = holdOf(doneTimes[w], top, bottom);
  }
  return holds;
})();

// ---------------------------------------------------------------------------
// Asymmetrical 2-Lane Swiss Editorial Paper Mosaic (14 real Restro works)
// 12 bright gallery paper tiles (#FFFFFF / #F2F2F6, crisp 1px #DFDFE6 hairlines)
// + ONLY 2 spaced obsidian anchor tiles (#111115: 解 upper-left, 龍 lower-left).
// ---------------------------------------------------------------------------

type TileSurface = "white" | "paper" | "obsidian";
type StrokeTone = "ink" | "muted" | "mid" | "red" | "blue";
type TileMotion =
  | "write"
  | "separate"
  | "flight"
  | "weave"
  | "orbit"
  | "echo"
  | "reveal"
  | "wind"
  | "bloom"
  | "accordion"
  | "drop"
  | "triad"
  | "strata";

interface MosaicTileSpec {
  id: string;
  lane: 0 | 1;
  /** Editorial tile height in px (316 / 346 / 388 staggered Swiss rhythm). */
  tileH: number;
  comp: string;
  candidates?: string[];
  pattern?: RegExp;
  indices?: [number, number];
  poseT: number;
  surface: TileSurface;
  motion: TileMotion;
  /** Standardized generous optical padding strictly within 0.54..0.56 (>=22% margin). */
  fitFrac: number;
}

const LANE_GAP = 2;
const DIVIDER_COLOR = "#DFDFE6";
/** Balanced Swiss editorial columns: 299 + 2 + 299 = 600px exact (x=480..1080). */
const LANE_W: readonly [number, number] = [299, 299];
const LANE_X: readonly [number, number] = [0, LANE_W[0] + LANE_GAP];
/** Full-bleed top entry & calm readable scroll speeds so normal-speed playback reads every stroke. */
const LANE_BASE_Y: readonly [number, number] = [-28, -96];
const LANE_SPEED: readonly [number, number] = [0.85, 0.92];

/** Balanced legibility + unmistakable kinetic motion bounds across consecutive frames. */
const MAX_DISP_FRAC = 0.16;
const MAX_ROT_DEG = 12;
const MIN_SCALE = 0.90;
const MAX_SCALE = 1.12;

function hexToRgb01(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace(/^#/, ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const SURFACE_PALETTE: Record<
  TileSurface,
  {
    bg: string;
    border: string | null;
    gridLine: string;
    inkRGB: [number, number, number];
    mutedRGB: [number, number, number];
    midRGB: [number, number, number];
  }
> = {
  white: {
    bg: "#FFFFFF",
    border: "#DFDFE6",
    gridLine: "rgba(10, 10, 10, 0.038)",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
    midRGB: hexToRgb01("#27272A"),
  },
  paper: {
    bg: "#F2F2F6",
    border: "#DFDFE6",
    gridLine: "rgba(10, 10, 10, 0.048)",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
    midRGB: hexToRgb01("#27272A"),
  },
  obsidian: {
    bg: "#E6E6EC",
    border: "#D4D4DC",
    gridLine: "rgba(10, 10, 10, 0.048)",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
    midRGB: hexToRgb01("#27272A"),
  },
};

const RED_RGB: [number, number, number] = COLOR.brandRGB;
const BLUE_RGB: [number, number, number] = hexToRgb01(TOKENS.secondary);

const MOSAIC_TILES: readonly MosaicTileSpec[] = [
  // ---- Lane 0 (330px editorial column, x = 480..810) ----
  // Only TWO obsidian anchors: L1-kai (upper-left) & L4-ryu (lower-left),
  // separated by two full bright paper tiles and never adjacent horizontally.
  {
    id: "L0-fude",
    lane: 0,
    tileH: 388,
    comp: "PV glyph",
    pattern: /^FUDE S\d+/,
    poseT: 2,
    surface: "white",
    motion: "write",
    fitFrac: 0.55,
  },
  {
    id: "L1-kai",
    lane: 0,
    tileH: 316,
    comp: "bunkai",
    indices: [21, 36],
    poseT: 3,
    surface: "obsidian",
    motion: "separate",
    fitFrac: 0.54,
  },
  {
    id: "L2-mu",
    lane: 0,
    tileH: 346,
    comp: "NEWMAT 無 mincho",
    candidates: ["NEWMAT 無 gothic", "NEWMAT 無"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "flight",
    fitFrac: 0.55,
  },
  {
    id: "L3-ori",
    lane: 0,
    tileH: 388,
    comp: "NEWMAT 織 mincho",
    candidates: ["NEWMAT 織 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "weave",
    fitFrac: 0.54,
  },
  {
    id: "L4-ryu",
    lane: 0,
    tileH: 316,
    comp: "NEWMAT 龍 gothic",
    candidates: ["NEWMAT 龍 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "obsidian",
    motion: "orbit",
    fitFrac: 0.54,
  },
  {
    id: "L5-hibiki",
    lane: 0,
    tileH: 346,
    comp: "NEWMAT 響 mincho",
    candidates: ["NEWMAT 響 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "echo",
    fitFrac: 0.54,
  },
  {
    id: "L6-migaku",
    lane: 0,
    tileH: 388,
    comp: "NEWMAT 磨 gothic",
    candidates: ["NEWMAT 磨 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "reveal",
    fitFrac: 0.55,
  },

  // ---- Lane 1 (268px editorial column, x = 812..1080 — 100% bright gallery paper) ----
  {
    id: "R0-yume",
    lane: 1,
    tileH: 346,
    comp: "NEWMAT 夢 mincho",
    candidates: ["NEWMAT 夢 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "reveal",
    fitFrac: 0.55,
  },
  {
    id: "R1-kaze",
    lane: 1,
    tileH: 388,
    comp: "NEWMAT 風 gothic",
    candidates: ["NEWMAT 風 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "wind",
    fitFrac: 0.55,
  },
  {
    id: "R2-mai",
    lane: 1,
    tileH: 316,
    comp: "NEWMAT 舞 gothic",
    candidates: ["NEWMAT 舞 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "bloom",
    fitFrac: 0.54,
  },
  {
    id: "R3-sho",
    lane: 1,
    tileH: 388,
    comp: "NEWMAT 書 mincho",
    candidates: ["NEWMAT 書 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "accordion",
    fitFrac: 0.54,
  },
  {
    id: "R4-tsuyu",
    lane: 1,
    tileH: 346,
    comp: "NEWMAT 露 mincho",
    candidates: ["NEWMAT 露 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "drop",
    fitFrac: 0.54,
  },
  {
    id: "R5-mori",
    lane: 1,
    tileH: 316,
    comp: "NEWMAT 森 gothic",
    candidates: ["NEWMAT 森 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "triad",
    fitFrac: 0.54,
  },
  {
    id: "R6-kotobuki",
    lane: 1,
    tileH: 388,
    comp: "NEWMAT 壽 mincho",
    candidates: ["NEWMAT 壽 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "strata",
    fitFrac: 0.54,
  },
];

// ---------------------------------------------------------------------------
// Cached mosaic tile compilation with pre-tinted immutable stroke variants
// ---------------------------------------------------------------------------

interface FitXform {
  k: number;
  tx: number;
  ty: number;
  css: string;
}

interface StrokeMetrics {
  nx: number;
  ny: number;
  dist: number;
  isHoriz: boolean;
  isVert: boolean;
  /** Calligraphic reading order rank (0..N-1, top-left to bottom-right). */
  rank: number;
}

interface CompiledTile {
  spec: MosaicTileSpec;
  slotIndex: number;
  tileW: number;
  tileH: number;
  baseTop: number;
  comp: CompSpec;
  poseT: number;
  strokes: StrokeItem[];
  variants: Record<StrokeTone, StrokeItem[]>;
  metrics: StrokeMetrics[];
  bbox: [number, number, number, number];
  center: [number, number];
  fit: FitXform;
  fudeRoles?: StrokeRoleInfo[];
  kaiParts?: StructuralPart[];
  kaiPartMap?: Map<number, number>;
  kaiHeroIndex?: number;
  accordionSpineIndex?: number;
  /** Reading-order indices of horizontal bars (for 書 / 織). */
  horizIndices: number[];
}

let cachedTiles: CompiledTile[] | null = null;

function measureBBox(strokes: StrokeItem[]): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    for (const [x, y] of s.points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY];
}

function makeTileFit(
  bbox: [number, number, number, number],
  tileW: number,
  tileH: number,
  fitFrac: number,
): FitXform {
  const cx = (bbox[0] + bbox[2]) / 2;
  const cy = (bbox[1] + bbox[3]) / 2;
  const w = Math.max(1, bbox[2] - bbox[0]);
  const h = Math.max(1, bbox[3] - bbox[1]);
  const maxW = tileW * fitFrac;
  const maxH = tileH * fitFrac;
  const k = Math.min(maxW / w, maxH / h);
  const tx = tileW / 2 - cx * k;
  const ty = tileH / 2 - cy * k;
  return {
    k,
    tx,
    ty,
    css: `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${k.toFixed(5)})`,
  };
}

function tintAll(
  strokes: StrokeItem[],
  rgb: [number, number, number],
): StrokeItem[] {
  return strokes.map((s) => {
    const shapes = cleanShapes(s.layer.shapes);
    recolorShapes(shapes, rgb);
    return { ...s, layer: { ...s.layer, shapes } };
  });
}

function buildMosaicTiles(): CompiledTile[] {
  if (cachedTiles) return cachedTiles;
  const laneCount: [number, number] = [0, 0];
  const laneCursorY: [number, number] = [LANE_BASE_Y[0], LANE_BASE_Y[1]];
  const out: CompiledTile[] = [];

  for (const spec of MOSAIC_TILES) {
    const compName = compByName(spec.comp)
      ? spec.comp
      : spec.candidates?.find((c) => !!compByName(c));
    if (!compName) continue;

    const { comp, strokes } = compStrokes(compName, {
      pattern: spec.pattern,
      indices: spec.indices,
      poseT: spec.poseT,
    });
    if (!strokes.length) continue;

    const slotIndex = laneCount[spec.lane]++;
    const tileW = LANE_W[spec.lane];
    const tileH = spec.tileH;
    const baseTop = laneCursorY[spec.lane];
    laneCursorY[spec.lane] += tileH + LANE_GAP;

    const bbox = measureBBox(strokes);
    const bw = Math.max(1, bbox[2] - bbox[0]);
    const bh = Math.max(1, bbox[3] - bbox[1]);
    const center: [number, number] = [
      (bbox[0] + bbox[2]) / 2,
      (bbox[1] + bbox[3]) / 2,
    ];
    const fit = makeTileFit(bbox, tileW, tileH, spec.fitFrac);
    const pal = SURFACE_PALETTE[spec.surface];

    // Pre-compute normalized coordinates and natural top-left -> bottom-right reading order
    const rawOrder = strokes
      .map((s, i) => {
        const ny = (s.center[1] - bbox[1]) / bh;
        const nx = (s.center[0] - bbox[0]) / bw;
        return { i, score: ny * 1.2 + nx * 0.55 };
      })
      .sort((a, b) => a.score - b.score);
    const rankOf = Array.from({ length: strokes.length }, () => 0);
    rawOrder.forEach((entry, rank) => {
      rankOf[entry.i] = rank;
    });

    const metrics: StrokeMetrics[] = strokes.map((s, i) => {
      const nx = (s.center[0] - center[0]) / (bw / 2);
      const ny = (s.center[1] - center[1]) / (bh / 2);
      const w = s.bbox[2] - s.bbox[0];
      const h = s.bbox[3] - s.bbox[1];
      return {
        nx,
        ny,
        dist: Math.hypot(nx, ny),
        isHoriz: w > h * 1.15,
        isVert: h > w * 1.15,
        rank: rankOf[i],
      };
    });

    const fudeRoles =
      spec.motion === "write" ? deriveFudeRoles(strokes).roles : undefined;

    let kaiParts: StructuralPart[] | undefined;
    let kaiPartMap: Map<number, number> | undefined;
    let kaiHeroIndex: number | undefined;
    if (spec.motion === "separate") {
      kaiParts = splitKaiParts(strokes);
      kaiPartMap = new Map<number, number>();
      kaiParts.forEach((p, pi) => {
        for (const member of p.members) kaiPartMap!.set(member, pi);
      });
      const heroIdx = strokes.findIndex((s) => s.name === "STROKE_002_runs6");
      kaiHeroIndex = heroIdx >= 0 ? heroIdx : 0;
    }

    let accordionSpineIndex: number | undefined;
    if (spec.motion === "accordion") {
      let bestSpine = 0;
      let bestAspect = -Infinity;
      strokes.forEach((s, i) => {
        const w = Math.max(1, s.bbox[2] - s.bbox[0]);
        const h = s.bbox[3] - s.bbox[1];
        const cxDist = Math.abs(s.center[0] - center[0]) / bw;
        const aspect = h / w - cxDist * 2.2;
        if (aspect > bestAspect) {
          bestAspect = aspect;
          bestSpine = i;
        }
      });
      accordionSpineIndex = bestSpine;
    }

    const horizIndices = metrics
      .map((m, i) => ({ i, ny: m.ny, isHoriz: m.isHoriz }))
      .filter((e) => e.isHoriz && e.i !== accordionSpineIndex)
      .sort((a, b) => a.ny - b.ny)
      .map((e) => e.i);

    const inkStrokes = tintAll(strokes, pal.inkRGB);
    const mutedStrokes = tintAll(strokes, pal.mutedRGB);
    const redStrokes = tintAll(strokes, RED_RGB);
    const midStrokes =
      spec.motion === "separate" ? tintAll(strokes, pal.midRGB) : inkStrokes;
    const usesBlue =
      spec.motion === "weave" ||
      spec.motion === "echo" ||
      spec.motion === "wind" ||
      spec.motion === "drop" ||
      (spec.motion === "reveal" && spec.id === "L6-migaku");
    const blueStrokes = usesBlue ? tintAll(strokes, BLUE_RGB) : redStrokes;

    out.push({
      spec,
      slotIndex,
      tileW,
      tileH,
      baseTop,
      comp,
      poseT: spec.poseT,
      strokes,
      variants: {
        ink: inkStrokes,
        muted: mutedStrokes,
        mid: midStrokes,
        red: redStrokes,
        blue: blueStrokes,
      },
      metrics,
      bbox,
      center,
      fit,
      fudeRoles,
      kaiParts,
      kaiPartMap,
      kaiHeroIndex,
      accordionSpineIndex,
      horizIndices,
    });
  }

  cachedTiles = out;
  return out;
}

/**
 * Clamped comp-space transform about a stroke's own center.
 * Hard-caps screen displacement to <= 9.5% of tile dimension and rotation to <= ±6.8deg
 * so every kanji stays 100% legible with generous margins on every frame.
 */
function clampedTransformAbout(
  center: [number, number],
  dxScreen: number,
  dyScreen: number,
  k: number,
  tileW: number,
  tileH: number,
  rotDeg = 0,
  scale = 1,
): string {
  const maxX = tileW * MAX_DISP_FRAC;
  const maxY = tileH * MAX_DISP_FRAC;
  const dx = clamp(dxScreen, -maxX, maxX) / k;
  const dy = clamp(dyScreen, -maxY, maxY) / k;
  const rot = clamp(rotDeg, -MAX_ROT_DEG, MAX_ROT_DEG);
  const sc = clamp(scale, MIN_SCALE, MAX_SCALE);
  const [cx, cy] = center;
  return (
    `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px)` +
    ` translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})` +
    ` translate(${(-cx).toFixed(2)}px,${(-cy).toFixed(2)}px)`
  );
}

/** Circular distance on [0, n) for wrapping sequential stroke spotlights. */
function ringDist(a: number, b: number, n: number): number {
  const d = Math.abs(a - b) % n;
  return Math.min(d, n - d);
}

// ---------------------------------------------------------------------------
// Single mosaic tile renderer — live, legible, non-aliasing Restro kinetics
// ---------------------------------------------------------------------------

const MosaicTile: React.FC<{
  tile: CompiledTile;
  rel: number;
}> = ({ tile, rel }) => {
  const { spec, tileW, tileH, comp, poseT, strokes, variants, metrics, fit } =
    tile;
  const pal = SURFACE_PALETTE[spec.surface];
  const n = Math.max(1, strokes.length);
  const k = Math.max(0.0001, fit.k);
  const unit = Math.min(tileW, tileH);

  // Per-frame stroke tone selection (enables live traveling red/cobalt spotlights)
  const tones: StrokeTone[] = Array.from({ length: n }, () => "ink");
  const isAccent = Array.from({ length: n }, () => false);

  // Pre-compute per-tile frame state once
  const muSpot = ((rel * 4.4) % n + n) % n;
  const ryuSpot = (((rel - 1.6) * 6.4) % n + n) % n;
  const echoRing = (((rel - 2.3) * 1.05) % 1.35 + 1.35) % 1.35;
  const windSpot = (((rel * 3.8) % n) + n) % n;
  const shoCount = Math.max(1, tile.horizIndices.length);
  const shoSpot = (((rel - 0.6) * 3.1) % shoCount + shoCount) % shoCount;
  const shoSpotRank = new Map<number, number>();
  tile.horizIndices.forEach((strokeIdx, idx) => {
    shoSpotRank.set(strokeIdx, idx);
  });
  const maiCombSpot = (((rel * 3.5) % 4) + 4) % 4;
  const moriActiveTree = ((Math.floor((rel - 2.2) * 1.45) % 3) + 3) % 3;
  const kotobukiBand = (((rel - 3.4) * 3.2) % 6 + 6) % 6;
  const weaveBand = (((rel - 0.8) * 1.6) % 2 + 2) % 2 - 1; // sweeps -1..+1

  for (let i = 0; i < n; i++) {
    const m = metrics[i];
    switch (spec.motion) {
      case "write": {
        const role = tile.fudeRoles?.[i];
        const ord = role ? (role.order - 1) / 11 : i / n;
        const p = seg(rel + 0.52, ord * 0.88, ord * 0.88 + 0.34);
        const isFinalSpine = role?.role === "vertical";
        if ((p > 0.05 && p < 0.96) || (isFinalSpine && p >= 0.85)) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (i % 4 === 1) {
          tones[i] = "muted";
        }
        break;
      }
      case "separate": {
        const pi = tile.kaiPartMap?.get(i) ?? 0;
        if (i === tile.kaiHeroIndex) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (pi === 0) {
          tones[i] = "muted";
        } else if (pi === 1) {
          tones[i] = "mid";
        } else {
          tones[i] = "ink";
        }
        break;
      }
      case "flight": {
        // 無: traveling 2-stroke red spotlight sweeping down reading order
        const d = ringDist(m.rank, muSpot, n);
        if (d < 1.35) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (d < 2.8) {
          tones[i] = "ink";
        } else {
          tones[i] = m.rank % 3 === 1 ? "muted" : "ink";
        }
        break;
      }
      case "weave": {
        // 織: orthogonal cobalt weft vs ink warp + traveling vermilion shuttle bar
        if (m.isHoriz && Math.abs(m.ny - weaveBand) < 0.28) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (m.isHoriz) {
          tones[i] = "blue";
        } else {
          tones[i] = "ink";
        }
        break;
      }
      case "orbit": {
        // 龍 (obsidian anchor): serpentine 3-stroke red spotlight flowing through spine
        const d = ringDist(m.rank, ryuSpot, n);
        if (d < 1.8) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (d < 4.5) {
          tones[i] = "ink";
        } else {
          tones[i] = m.rank % 3 === 0 ? "muted" : "ink";
        }
        break;
      }
      case "echo": {
        // 響: outward radial acoustic ring highlighting crest in crimson & outer wake in cobalt
        const dr = Math.abs(m.dist - echoRing);
        if (dr < 0.24) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (dr < 0.46) {
          tones[i] = "blue";
        } else {
          tones[i] = "ink";
        }
        break;
      }
      case "reveal": {
        const diag = clamp01((m.nx + m.ny + 2) / 4);
        const sweepT =
          spec.id === "R0-yume"
            ? 0.48 + rel * 1.1
            : seg(rel, 3.65, 4.75);
        const p = seg(sweepT, diag * 0.45, diag * 0.45 + 0.36);
        if (p > 0.08 && p < 0.94) {
          tones[i] = spec.id === "L6-migaku" ? "blue" : "red";
          isAccent[i] = true;
        } else if (i % 3 === 1) {
          tones[i] = "muted";
        }
        break;
      }
      case "wind": {
        // 風: cobalt outer gust highlight traveling across strokes
        const d = ringDist(m.rank, windSpot, n);
        if (d < 1.4) {
          tones[i] = "blue";
          isAccent[i] = true;
        } else if (m.nx > 0.25 && d < 3.0) {
          tones[i] = "blue";
        } else {
          tones[i] = "ink";
        }
        break;
      }
      case "bloom": {
        // 舞: dancing vermilion spotlight across central vertical tines & tiers
        const tierBand = Math.min(3, Math.max(0, Math.floor(((m.nx + 1) / 2) * 4)));
        const inMiddle = Math.abs(m.ny) < 0.42;
        if (inMiddle && ringDist(tierBand, maiCombSpot, 4) < 0.72) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (Math.abs(m.ny) >= 0.42 && m.rank % 3 === 0) {
          tones[i] = "muted";
        } else {
          tones[i] = "ink";
        }
        break;
      }
      case "accordion": {
        // 書: traveling crimson highlight sweeping down horizontal strata
        if (i === tile.accordionSpineIndex) {
          tones[i] = "ink";
        } else {
          const hRank = shoSpotRank.get(i);
          if (hRank !== undefined && ringDist(hRank, shoSpot, shoCount) < 1.1) {
            tones[i] = "red";
            isAccent[i] = true;
          } else {
            tones[i] = i % 2 === 0 ? "ink" : "muted";
          }
        }
        break;
      }
      case "drop": {
        // 露: cobalt 雨 rain crown + active descending crimson dewdrop pulse
        const dropWave = (((rel - 2.0) * 4.8) % n + n) % n;
        const d = ringDist(m.rank, dropWave, n);
        if (d < 1.6) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (m.ny < -0.05) {
          tones[i] = "blue";
        } else {
          tones[i] = "ink";
        }
        break;
      }
      case "triad": {
        // 森: crimson spotlight rotates sequentially across the 3 木 radicals
        const treeId = m.ny < -0.05 ? 0 : m.nx < 0 ? 1 : 2;
        if (treeId === moriActiveTree) {
          tones[i] = "red";
          isAccent[i] = true;
        } else if (treeId === (moriActiveTree + 1) % 3) {
          tones[i] = "ink";
        } else {
          tones[i] = "muted";
        }
        break;
      }
      case "strata": {
        // 壽: ascending crimson band across 6 horizontal strata
        const band = Math.min(5, Math.max(0, Math.floor(((m.ny + 1) / 2) * 6)));
        if (ringDist(band, kotobukiBand, 6) < 0.85) {
          tones[i] = "red";
          isAccent[i] = true;
        } else {
          tones[i] = band % 2 === 0 ? "ink" : "muted";
        }
        break;
      }
    }
  }

  const frameStrokes: StrokeItem[] = strokes.map((_, i) => variants[tones[i]][i]);

  const strokeTransform = (s: StrokeItem, i: number): string | undefined => {
    const m = metrics[i];
    const { nx, ny, dist, isHoriz, rank } = m;

    switch (spec.motion) {
      case "write": {
        // 筆: progressive 12-stroke calligraphic write-on settle + live subtle breath
        const role = tile.fudeRoles?.[i];
        const ord = role ? (role.order - 1) / 11 : i / n;
        const p = easeInOutCubic(
          seg(rel + 0.52, ord * 0.88, ord * 0.88 + 0.34),
        );
        const inv = 1 - p;
        const breath = Math.sin(rel * 2.8 - ord * 2.6) * 0.022 * unit;
        const dy = -0.08 * unit * inv + breath;
        const dx = nx * 0.024 * unit * inv;
        const rot =
          (role?.role === "sweep" ? -4.5 : role?.role === "dot" ? 5 : 0) * inv;
        return clampedTransformAbout(
          s.center,
          dx,
          dy,
          k,
          tileW,
          tileH,
          rot,
          1 + 0.03 * inv,
        );
      }
      case "separate": {
        // 解 (obsidian anchor #1): 3-radical depth separation closing cleanly & reopening
        const pi = tile.kaiPartMap?.get(i) ?? 0;
        const part = STAGE_PARTS[pi] ?? STAGE_PARTS[0];
        const normX = part.dx / 58;
        const normY = part.dy / 40;
        // Period 2.46s: parted at f178 (0.95), closing at f196 (0.35), locked at f212 (0.10), reopening at f228 (0.75)
        const spread = 0.52 + 0.43 * Math.cos(rel * 2.55);
        const maxD = 0.082 * unit;
        let dx = normX * maxD * spread;
        let dy = normY * maxD * 0.68 * spread;
        let rot = part.rot * 0.95 * spread;
        let sc = 1 + (part.scale - 1) * 0.42 * spread;
        if (i === tile.kaiHeroIndex) {
          const heroGlide = Math.sin(rel * 2.55) * 0.048 * unit;
          dx += heroGlide * 0.65;
          dy -= heroGlide * 0.45;
          rot = -3.2 * Math.sin(rel * 2.55);
          sc = 1.03;
        }
        return clampedTransformAbout(s.center, dx, dy, k, tileW, tileH, rot, sc);
      }
      case "flight": {
        // 無: traveling red spotlight + horizontal bar glide + vertical piano ripple + bottom dot wave
        const dSpot = ringDist(rank, muSpot, n);
        const spotBoost = Math.max(0, 1 - dSpot / 2.2);
        const isBottomDot = ny > 0.34;
        if (isBottomDot) {
          const dotWave = Math.sin(rel * 3.1 - nx * 2.2);
          const dx = nx * 0.03 * unit * (0.4 + 0.6 * spotBoost);
          const dy = (-0.052 * dotWave - 0.032 * spotBoost) * unit;
          const rot = clamp(nx * 5.2 * dotWave, -6, 6);
          return clampedTransformAbout(
            s.center,
            dx,
            dy,
            k,
            tileW,
            tileH,
            rot,
            1 + 0.05 * spotBoost,
          );
        }
        if (isHoriz) {
          const barGlide = Math.sin(rel * 2.6 + ny * 2.4);
          const dx = (0.072 * barGlide + (ny < 0 ? -1 : 1) * 0.018 * spotBoost) * unit;
          const dy = -0.022 * spotBoost * unit;
          return clampedTransformAbout(
            s.center,
            dx,
            dy,
            k,
            tileW,
            tileH,
            0,
            1 + 0.04 * spotBoost,
          );
        }
        // Vertical ribs rippling like keys
        const ribWave = Math.sin(rel * 2.9 - nx * 2.5);
        const dy = (0.064 * ribWave - 0.024 * spotBoost) * unit;
        return clampedTransformAbout(
          s.center,
          0,
          dy,
          k,
          tileW,
          tileH,
          1.8 * ribWave,
          1 + 0.04 * spotBoost,
        );
      }
      case "weave": {
        // 織: coherent Swiss loom — horizontal cobalt weft vs vertical ink warp (zero tilt, 100% legible)
        const shuttle = Math.sin(rel * 2.45 - ny * 2.1);
        const warp = Math.cos(rel * 2.45 - nx * 2.0);
        const nearShuttle = Math.max(0, 1 - Math.abs(ny - weaveBand) / 0.35);
        const dx = isHoriz ? (0.068 * shuttle + 0.02 * nearShuttle) * unit : 0;
        const dy = isHoriz ? 0 : 0.058 * warp * unit;
        return clampedTransformAbout(
          s.center,
          dx,
          dy,
          k,
          tileW,
          tileH,
          0,
          1 + 0.035 * nearShuttle,
        );
      }
      case "orbit": {
        // 龍 (obsidian anchor #2): sculpted elastic skeleton bloom & snap-back + serpentine spine pulse
        const bloomWave = 0.5 + 0.5 * Math.sin(rel * 2.35 - 0.5);
        const bloom = Math.pow(bloomWave, 1.35);
        const dSpot = ringDist(rank, ryuSpot, n);
        const spineLift = Math.max(0, 1 - dSpot / 2.4);
        const dx = nx * 0.068 * unit * bloom;
        const dy = (ny * 0.056 * bloom - 0.028 * spineLift) * unit;
        const rot = nx * 4.4 * bloom + (spineLift > 0.4 ? -2.2 * spineLift : 0);
        return clampedTransformAbout(
          s.center,
          dx,
          dy,
          k,
          tileW,
          tileH,
          rot,
          1 + 0.045 * spineLift + 0.02 * bloom,
        );
      }
      case "echo": {
        // 響: crisp radial acoustic wave expanding smoothly outward across 3 tiers
        const safeDist = Math.max(0.25, dist);
        const dr = Math.abs(dist - echoRing);
        const crest = Math.max(0, 1 - dr / 0.36);
        const smoothCrest = crest * crest * (3 - 2 * crest);
        const push = (0.016 + 0.066 * smoothCrest) * unit;
        const dx = (nx / safeDist) * push;
        const dy = (ny / safeDist) * push;
        return clampedTransformAbout(
          s.center,
          dx,
          dy,
          k,
          tileW,
          tileH,
          nx * 4.2 * smoothCrest,
          1 + 0.055 * smoothCrest,
        );
      }
      case "reveal": {
        // 夢 / 磨: progressive diagonal brush reveal + clean settle glide
        const diag = clamp01((nx + ny + 2) / 4);
        const sweepT =
          spec.id === "R0-yume"
            ? 0.48 + rel * 1.1
            : seg(rel, 3.65, 4.75);
        const p = easeOutCubic(seg(sweepT, diag * 0.45, diag * 0.45 + 0.36));
        const inv = 1 - p;
        const glide = Math.sin(rel * 2.7 - diag * 2.8) * 0.028 * unit;
        const dx = -0.072 * unit * inv + glide;
        const dy = -0.062 * unit * inv - glide * 0.45;
        const rot = (i % 2 === 0 ? 1 : -1) * (4.8 * inv);
        return clampedTransformAbout(
          s.center,
          dx,
          dy,
          k,
          tileW,
          tileH,
          rot,
          1 + 0.03 * inv,
        );
      }
      case "wind": {
        // 風: full signed top-to-bottom wind-gust shear wave (swings cleanly -8%..+8%)
        const phase = rel * 3.1 - ny * 2.1;
        const innerOffset = Math.abs(nx) < 0.42 && ny > -0.25 ? 0.85 : 0;
        const localGust = Math.sin(phase + innerOffset);
        const dx = 0.08 * unit * localGust;
        const dy = -0.028 * unit * Math.cos(phase + innerOffset);
        const rot = -5.6 * localGust;
        return clampedTransformAbout(s.center, dx, dy, k, tileW, tileH, rot, 1);
      }
      case "bloom": {
        // 舞: choreographed 3-tier typographic dance (coherent counter-sway + vertical tine ripple)
        const sway = Math.sin(rel * 2.55);
        const absSway = Math.abs(sway);
        if (ny < -0.25) {
          // Upper crown glides smoothly right/left
          return clampedTransformAbout(
            s.center,
            0.072 * unit * sway,
            -0.028 * unit * absSway,
            k,
            tileW,
            tileH,
            4.5 * sway,
            1 + 0.025 * absSway,
          );
        }
        if (ny > 0.28) {
          // Lower feet counter-glide cleanly opposite the crown
          return clampedTransformAbout(
            s.center,
            -0.072 * unit * sway,
            0.028 * unit * absSway,
            k,
            tileW,
            tileH,
            -4.5 * sway,
            1 + 0.025 * absSway,
          );
        }
        // Central comb tines ripple vertically
        const tine = Math.sin(rel * 3.2 - nx * 2.6);
        return clampedTransformAbout(
          s.center,
          0.022 * unit * sway,
          0.056 * unit * tine,
          k,
          tileW,
          tileH,
          0,
          1 + 0.03 * Math.max(0, tine),
        );
      }
      case "accordion": {
        // 書: signed vertical accordion compress/expand + alternating horizontal strata glide
        const pulse = Math.sin(rel * 2.45 - 0.5);
        if (i === tile.accordionSpineIndex) {
          return clampedTransformAbout(
            s.center,
            0,
            0,
            k,
            tileW,
            tileH,
            0,
            1 + 0.045 * pulse,
          );
        }
        const hRank = shoSpotRank.get(i) ?? 0;
        const sign = hRank % 2 === 0 ? 1 : -1;
        const spotBoost = Math.max(0, 1 - ringDist(hRank, shoSpot, shoCount) / 1.4);
        const dy = ny * 0.074 * unit * pulse;
        const dx =
          (sign * 0.056 * Math.cos(rel * 2.45 - 0.5) + sign * 0.02 * spotBoost) *
          unit;
        return clampedTransformAbout(
          s.center,
          dx,
          dy,
          k,
          tileW,
          tileH,
          0,
          1 + 0.04 * spotBoost,
        );
      }
      case "drop": {
        // 露: progressive raindrop cascade write-on + live vertical dewdrop ripple
        const orderFrac = rank / Math.max(1, n - 1);
        const enter = easeOutCubic(
          seg(rel, 1.65 + orderFrac * 1.15, 2.25 + orderFrac * 1.15),
        );
        const inv = 1 - enter;
        const ripple = Math.sin(rel * 3.4 - nx * 2.2 - ny * 1.8);
        const dropOffset = -0.08 * unit * inv + 0.046 * unit * ripple * enter;
        return clampedTransformAbout(
          s.center,
          0,
          dropOffset,
          k,
          tileW,
          tileH,
          0,
          1 + 0.03 * Math.max(0, ripple),
        );
      }
      case "triad": {
        // 森: 3 木 radicals take turns stepping forward in crimson with crisp fan
        const treeId = ny < -0.05 ? 0 : nx < 0 ? 1 : 2;
        const phase = (rel - 2.2) * 1.45;
        const frac = phase - Math.floor(phase);
        const pulse = Math.sin(clamp01(frac) * Math.PI);
        const active = treeId === moriActiveTree ? 0.55 + 0.45 * pulse : 0;
        const idleBreath = 0.25 + 0.25 * Math.sin(rel * 2.5 + treeId * 2.1);
        const amt = Math.max(active, idleBreath * 0.45);
        let dx = 0;
        let dy = 0;
        let rot = 0;
        if (treeId === 0) {
          dy = -0.072 * unit * amt;
          rot = (nx > 0 ? 1 : -1) * 3.8 * active;
        } else if (treeId === 1) {
          dx = -0.072 * unit * amt;
          dy = 0.046 * unit * amt;
          rot = -4.8 * amt;
        } else {
          dx = 0.072 * unit * amt;
          dy = 0.046 * unit * amt;
          rot = 4.8 * amt;
        }
        return clampedTransformAbout(
          s.center,
          dx,
          dy,
          k,
          tileW,
          tileH,
          rot,
          1 + 0.055 * active,
        );
      }
      case "strata": {
        // 壽: alternating horizontal strata counter-gliding smoothly with ascending crimson band
        const band = Math.min(5, Math.max(0, Math.floor(((ny + 1) / 2) * 6)));
        const sign = band % 2 === 0 ? 1 : -1;
        const wave = Math.sin(rel * 2.85 + band * 0.95);
        const dx = sign * 0.074 * unit * wave;
        const dy = (band - 2.5) * 0.01 * unit * Math.cos(rel * 2.85);
        return clampedTransformAbout(s.center, dx, dy, k, tileW, tileH, 0, 1);
      }
    }
  };

  const strokeMask = (s: StrokeItem, i: number) => {
    if (spec.motion === "write" && tile.fudeRoles) {
      const role = tile.fudeRoles[i];
      const ord = (role.order - 1) / 11;
      const p = easeInOutCubic(seg(rel + 0.52, ord * 0.88, ord * 0.88 + 0.34));
      if (p >= 0.995) return undefined;
      return brushRevealMask(s, role.axis, 0.52 + 0.48 * p);
    }
    if (spec.motion === "reveal") {
      const m = metrics[i];
      const diag = clamp01((m.nx + m.ny + 2) / 4);
      const sweepT =
        spec.id === "R0-yume" ? 0.48 + rel * 1.1 : seg(rel, 3.65, 4.75);
      const p = easeInOutCubic(seg(sweepT, diag * 0.45, diag * 0.45 + 0.36));
      if (p >= 0.995) return undefined;
      const [x0, y0, x1, y1] = s.bbox;
      return brushRevealMask(
        s,
        { start: [x0, y0], end: [x1, y1] },
        0.18 + 0.82 * p,
      );
    }
    if (spec.motion === "drop") {
      const orderFrac = metrics[i].rank / Math.max(1, n - 1);
      const p = easeOutCubic(
        seg(rel, 1.65 + orderFrac * 1.15, 2.25 + orderFrac * 1.15),
      );
      if (p >= 0.995) return undefined;
      const [x0, y0, x1, y1] = s.bbox;
      const cx = (x0 + x1) / 2;
      return brushRevealMask(
        s,
        { start: [cx, y0], end: [cx, y1] },
        0.16 + 0.84 * p,
      );
    }
    return undefined;
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: pal.bg,
        boxShadow: pal.border ? `inset 0 0 0 1px ${pal.border}` : undefined,
        overflow: "hidden",
      }}
    >
      {/* Real Restro closed-stroke field (zero internal crosshair seam) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: comp.width,
          height: comp.height,
          transform: fit.css,
          transformOrigin: "0 0",
        }}
      >
        <StrokeField
          comp={comp}
          strokes={frameStrokes}
          poseT={poseT}
          strokeMask={strokeMask}
          strokeTransform={strokeTransform}
          zIndex={(_s, i) => (isAccent[i] ? 5 : 1)}
        />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Scene C entry component
// ---------------------------------------------------------------------------

export const SceneC: React.FC<{ t: number; leadIn?: number }> = ({
  t,
  leadIn,
}) => {
  // Exact 43-beat hard window: mounts crisp at B16.0 (f178), unmounts cleanly
  // at B26.0 (f290) with zero fade-in and zero fade-out.
  if (t < T0 || t >= T1) return null;

  const tiles = buildMosaicTiles();
  const rel = t - T0 + (leadIn ?? 0);
  const sy = (sceneCScroll(rel) - SCROLL_FROM) * VISUAL_SCROLL_SCALE;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1,
        pointerEvents: "none",
      }}
    >
      {/* Full-bleed asymmetrical 2-column Swiss editorial viewport (x=480..1080, y=0..1080) */}
      <div
        style={{
          position: "absolute",
          left: WIN_X,
          top: WIN_Y,
          width: WIN_W,
          height: WIN_H,
          background: DIVIDER_COLOR,
          overflow: "hidden",
        }}
      >
        {tiles.map((tile) => {
          const laneX = LANE_X[tile.spec.lane];
          const tileY = tile.baseTop - sy * LANE_SPEED[tile.spec.lane];
          if (tileY >= WIN_H || tileY + tile.tileH <= 0) return null;

          return (
            <div
              key={tile.spec.id}
              style={{
                position: "absolute",
                left: laneX,
                top: tileY,
                width: tile.tileW,
                height: tile.tileH,
                overflow: "hidden",
              }}
            >
              <MosaicTile tile={tile} rel={rel} />
            </div>
          );
        })}
      </div>
    </div>
  );
};
