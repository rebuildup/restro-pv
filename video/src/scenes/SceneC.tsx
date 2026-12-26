import React from "react";
import type { CompSpec } from "../../../pv/types.ts";
import { compByName } from "../ae/project.ts";
import {
  aepSettle,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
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
} from "../design/strokeSemantics.ts";
import { CUT_FRAMES, FPS, expoOut } from "../design/timeScore.ts";
import { COLOR, TOKENS } from "../design/tokens.ts";
import {
  cleanShapes,
  compStrokes,
  recolorShapes,
  StrokeField,
  type StrokeItem,
} from "./glyph.tsx";

// Scene C — B16.0..26.0 (f178..f289), full-bleed asymmetric 2-lane Swiss
// editorial showcase strictly inside x=480..1080 (zero overlap with left
// column), driven by ONE unified continuous linear scroll (`sceneCScroll`,
// 1:1 between rendered travel and `SCENE_C_SLOTS`/`SCENE_C_HOLDS`).
//
// ALL 10 real Restro works genuinely enter, execute distinct ONE-WAY directional
// stroke choreographies (ZERO periodic sin/cos micro-wobble per SPEC §4), and
// settle into crisp readable holds within f178..f289:
//   Feature Lane (356px):   筆 (write-on), 解 (3-part depth lockup, obsidian
//                           centerpiece), 無 (sliding louvers), 織 (orthogonal
//                           loom), 龍 (serpentine spine build)
//   Companion Lane (242px): 夢 (diagonal brush cascade), 風 (wind-gust entry),
//                           舞 (3-tier assembly), 書 (spine-first strata),
//                           森 (3-beat triad assembly)

const T0 = CUT_FRAMES.C[0] / FPS;
const T1 = CUT_FRAMES.C[1] / FPS;
const SCENE_LEN = T1 - T0; // 112/24 = 4.6667s

/** Full-bleed right-stage viewport strictly clear of left column (x=480..1080, y=0..1080). */
const WIN_X = 480;
const WIN_Y = 0;
const WIN_W = 600;
const WIN_H = 1080;

/** Logical staging metrics kept 1:1 with rendered scroll travel. */
const CELL_H = SCENE_C_CELL.h;
const PITCH = SCENE_C_CELL.pitch;
const cellTops = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i * PITCH);

const SCROLL_FROM = 85;
const SCROLL_TO = 985;
/** Continuous linear vertical travel (screen px) — exact 1:1 authority for render & holds. */
export function sceneCScroll(rel: number): number {
  const u = clamp01(rel / SCENE_LEN);
  return SCROLL_FROM + (SCROLL_TO - SCROLL_FROM) * u;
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

// ---------------------------------------------------------------------------
// Asymmetric 2-Lane Swiss Editorial Showcase (10 genuinely visible Restro works)
// Strict 5-token palette + ONE deliberate obsidian centerpiece (解).
// ZERO periodic sin/cos oscillation — every work performs a decisive directional
// stroke choreography timed to its on-screen focal window.
// ---------------------------------------------------------------------------

type TileSurface = "white" | "paper" | "tint" | "obsidian";
type StrokeTone = "ink" | "muted" | "mid" | "red" | "blue";
type TileMotion =
  | "write"
  | "depthLock"
  | "louvers"
  | "loom"
  | "serpentine"
  | "cascade"
  | "windEntry"
  | "tierStack"
  | "spineStrata"
  | "triad";

interface MosaicTileSpec {
  id: string;
  lane: 0 | 1;
  tileH: number;
  comp: string;
  candidates?: string[];
  pattern?: RegExp;
  indices?: [number, number];
  poseT: number;
  surface: TileSurface;
  motion: TileMotion;
  fitFrac: number;
  /** Choreography length in seconds, ending at the tile's centre-band climax. */
  lead: number;
}

const LANE_GAP = 2;
const DIVIDER_COLOR = "#DFDFE6";
/** Asymmetric editorial contrast: 356px Feature Lane + 2px seam + 242px Companion Lane = 600px exact. */
const LANE_W: readonly [number, number] = [356, 242];
const LANE_X: readonly [number, number] = [0, LANE_W[0] + LANE_GAP];
/** Staggered starts so horizontal seams never align across lanes; 1:1 with sceneCScroll. */
const LANE_BASE_Y: readonly [number, number] = [-20, -24];
const LANE_SPEED: readonly [number, number] = [1.0, 0.5];
/** Centre band: |tile midline - CENTRE_LINE| <= BAND_HALF keeps strokes on their final pose. */
const CENTRE_LINE = 540;
const BAND_HALF = 105;
const BAND_OUT = 520;
/** Choreography keeps running this long past the centre-band crossing. */
const ACT_POST = 0.5;
/** Unit directions of the depth-plane drift, cycled over the strokes. */
const FOCUS_DIRS: readonly (readonly [number, number])[] = [
  [-0.8, -0.6],
  [0.9, -0.4],
  [-0.5, 0.85],
  [0.7, 0.7],
  [0.2, -1],
  [-1, 0.2],
  [1, 0.1],
  [-0.3, 0.95],
];
const FOCUS_ROT = 6;

function hexToRgb01(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace(/^#/, ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const SURFACE_PALETTE: Record<
  TileSurface,
  {
    bg: string;
    border: string | null;
    inkRGB: [number, number, number];
    mutedRGB: [number, number, number];
    midRGB: [number, number, number];
  }
> = {
  white: {
    bg: "#FFFFFF",
    border: "#DFDFE6",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
    midRGB: hexToRgb01("#27272A"),
  },
  paper: {
    bg: TOKENS.paper,
    border: "#DFDFE6",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
    midRGB: hexToRgb01("#27272A"),
  },
  tint: {
    bg: "#EAEAEF",
    border: "#D8D8E0",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
    midRGB: hexToRgb01("#27272A"),
  },
  obsidian: {
    bg: "#0D0F14",
    border: null,
    inkRGB: hexToRgb01(TOKENS.paper),
    mutedRGB: hexToRgb01(TOKENS.mutedLight),
    midRGB: hexToRgb01("#D4D4D8"),
  },
};

const RED_RGB: [number, number, number] = COLOR.brandRGB;
const BLUE_RGB: [number, number, number] = hexToRgb01(TOKENS.secondary);

// All 10 works span y ∈ [-90..2318] and are 100% exposed within sy ∈ [0..1235] (f178..f289).
const MOSAIC_TILES: readonly MosaicTileSpec[] = [
  // ---- Lane 0: 356px Feature Plates (5 distinct works) ----
  {
    id: "L0-fude",
    lane: 0,
    tileH: 392,
    comp: "PV glyph",
    pattern: /^FUDE S\d+/,
    poseT: 2,
    surface: "white",
    motion: "write",
    fitFrac: 0.71,
    lead: 1.45,
  },
  {
    id: "L1-kai",
    lane: 0,
    tileH: 396,
    comp: "bunkai",
    indices: [21, 36],
    poseT: 3,
    surface: "obsidian",
    motion: "depthLock",
    fitFrac: 0.75,
    lead: 1.35,
  },
  {
    id: "L2-mu",
    lane: 0,
    tileH: 400,
    comp: "NEWMAT 無 mincho",
    candidates: ["NEWMAT 無 gothic", "NEWMAT 無"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "louvers",
    fitFrac: 0.71,
    lead: 2.25,
  },
  {
    id: "L3-ori",
    lane: 0,
    tileH: 400,
    comp: "NEWMAT 織 mincho",
    candidates: ["NEWMAT 織 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "loom",
    fitFrac: 0.71,
    lead: 2.25,
  },
  {
    id: "L4-ryu",
    lane: 0,
    tileH: 420,
    comp: "NEWMAT 龍 gothic",
    candidates: ["NEWMAT 龍 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "tint",
    motion: "serpentine",
    fitFrac: 0.71,
    lead: 1.16,
  },

  // ---- Lane 1: 242px Companion Plates (5 distinct works) ----
  {
    id: "R0-yume",
    lane: 1,
    tileH: 314,
    comp: "NEWMAT 夢 mincho",
    candidates: ["NEWMAT 夢 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "cascade",
    fitFrac: 0.71,
    lead: 1.05,
  },
  {
    id: "R1-kaze",
    lane: 1,
    tileH: 314,
    comp: "NEWMAT 風 gothic",
    candidates: ["NEWMAT 風 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "windEntry",
    fitFrac: 0.71,
    lead: 1.3,
  },
  {
    id: "R2-mai",
    lane: 1,
    tileH: 320,
    comp: "NEWMAT 舞 gothic",
    candidates: ["NEWMAT 舞 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "tint",
    motion: "tierStack",
    fitFrac: 0.73,
    lead: 1.9,
  },
  {
    id: "R3-sho",
    lane: 1,
    tileH: 320,
    comp: "NEWMAT 書 mincho",
    candidates: ["NEWMAT 書 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "white",
    motion: "spineStrata",
    fitFrac: 0.73,
    lead: 1.9,
  },
  {
    id: "R4-mori",
    lane: 1,
    tileH: 340,
    comp: "NEWMAT 森 gothic",
    candidates: ["NEWMAT 森 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    motion: "triad",
    fitFrac: 0.71,
    lead: 1.36,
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
  isHoriz: boolean;
  isVert: boolean;
  rank: number;
}

interface CompiledTile {
  spec: MosaicTileSpec;
  tileW: number;
  tileH: number;
  baseTop: number;
  act: readonly [number, number];
  /** stage y at which the tile reaches its finished pose: the centre, or its resting place if it never gets there */
  focusLine: number;
  comp: CompSpec;
  poseT: number;
  strokes: StrokeItem[];
  variants: Record<StrokeTone, StrokeItem[]>;
  metrics: StrokeMetrics[];
  fit: FitXform;
  fudeRoles?: StrokeRoleInfo[];
  kaiPartMap?: Map<number, number>;
  kaiHeroIndex?: number;
  spineIndex?: number;
  horizOrder: Map<number, number>;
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
  const k = Math.min((tileW * fitFrac) / w, (tileH * fitFrac) / h);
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

    const rawOrder = strokes
      .map((s, i) => ({
        i,
        score: ((s.center[1] - bbox[1]) / bh) * 1.2 + ((s.center[0] - bbox[0]) / bw) * 0.55,
      }))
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
        isHoriz: w > h * 1.15,
        isVert: h > w * 1.15,
        rank: rankOf[i],
      };
    });

    const fudeRoles =
      spec.motion === "write" ? deriveFudeRoles(strokes).roles : undefined;

    let kaiPartMap: Map<number, number> | undefined;
    let kaiHeroIndex: number | undefined;
    if (spec.motion === "depthLock") {
      const parts = splitKaiParts(strokes);
      kaiPartMap = new Map<number, number>();
      parts.forEach((p, pi) => {
        for (const member of p.members) kaiPartMap!.set(member, pi);
      });
      const heroIdx = strokes.findIndex((s) => s.name === "STROKE_002_runs6");
      kaiHeroIndex = heroIdx >= 0 ? heroIdx : 0;
    }

    let spineIndex: number | undefined;
    if (spec.motion === "spineStrata") {
      let best = 0;
      let bestScore = -Infinity;
      strokes.forEach((s, i) => {
        const w = Math.max(1, s.bbox[2] - s.bbox[0]);
        const h = s.bbox[3] - s.bbox[1];
        const score = h / w - (Math.abs(s.center[0] - center[0]) / bw) * 2.4;
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      });
      spineIndex = best;
    }

    const horizOrder = new Map<number, number>();
    metrics
      .map((m, i) => ({ i, ny: m.ny, isHoriz: m.isHoriz }))
      .filter((e) => e.isHoriz && e.i !== spineIndex)
      .sort((a, b) => a.ny - b.ny)
      .forEach((e, idx) => horizOrder.set(e.i, idx));

    const inkStrokes = tintAll(strokes, pal.inkRGB);
    const mutedStrokes = tintAll(strokes, pal.mutedRGB);
    const midStrokes =
      spec.motion === "depthLock" ? tintAll(strokes, pal.midRGB) : inkStrokes;
    const redStrokes = tintAll(strokes, RED_RGB);
    const usesBlue =
      spec.motion === "loom" ||
      spec.motion === "cascade" ||
      spec.motion === "windEntry";
    const blueStrokes = usesBlue ? tintAll(strokes, BLUE_RGB) : redStrokes;

    out.push({
      spec,
      tileW,
      tileH,
      baseTop,
      act: actWindowOf(baseTop, spec.lane, tileH, spec.lead),
      focusLine: Math.max(CENTRE_LINE, stageTopAt(baseTop, spec.lane, SCENE_LEN) + tileH / 2),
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
      fit,
      fudeRoles,
      kaiPartMap,
      kaiHeroIndex,
      spineIndex,
      horizOrder,
    });
  }

  cachedTiles = out;
  return out;
}

function transformAbout(
  center: [number, number],
  dxScreen: number,
  dyScreen: number,
  k: number,
  rotDeg = 0,
  scale = 1,
): string | undefined {
  if (
    Math.abs(dxScreen) < 0.05 &&
    Math.abs(dyScreen) < 0.05 &&
    Math.abs(rotDeg) < 0.05 &&
    Math.abs(scale - 1) < 1e-4
  ) {
    return undefined;
  }
  const dx = dxScreen / k;
  const dy = dyScreen / k;
  const [cx, cy] = center;
  return (
    `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px)` +
    ` translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px) rotate(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})` +
    ` translate(${(-cx).toFixed(2)}px,${(-cy).toFixed(2)}px)`
  );
}

// ---------------------------------------------------------------------------
// Single editorial showcase tile — ZERO sin/cos wobble, pure directional action
// ---------------------------------------------------------------------------

const MosaicTile: React.FC<{
  tile: CompiledTile;
  rel: number;
  push: number;
}> = ({ tile, rel, push }) => {
  const { spec, comp, poseT, strokes, variants, metrics, fit } = tile;
  const pal = SURFACE_PALETTE[spec.surface];
  const n = Math.max(1, strokes.length);
  const k = Math.max(0.0001, fit.k);
  const [actStart, actEnd] = tile.act;
  const uAct = seg(rel, actStart, actEnd);

  const tones: StrokeTone[] = Array.from({ length: n }, () => "ink");
  const isAccent = Array.from({ length: n }, () => false);
  const transforms: (string | undefined)[] = Array.from({ length: n }, () => undefined);

  for (let i = 0; i < n; i++) {
    const s = strokes[i];
    const m = metrics[i];
    const rankFrac = m.rank / Math.max(1, n - 1);

    switch (spec.motion) {
      case "write": {
        // 筆 (Feature 1): True 12-stroke calligraphic write-on via brushRevealMask.
        // Active writing stroke flashes #E51515, locks cleanly to solid #0A0A0A.
        const role = tile.fudeRoles?.[i];
        const ord = role ? (role.order - 1) / 11 : rankFrac;
        const p = seg(uAct, ord * 0.65, ord * 0.65 + 0.35);
        const isSpine = role?.role === "vertical";
        if ((p > 0.02 && p < 0.96) || (isSpine && p >= 0.85)) {
          tones[i] = "red";
          isAccent[i] = true;
        }
        const inv = 1 - expoOut(p);
        transforms[i] = transformAbout(s.center, 0, -28 * inv, k);
        break;
      }
      case "depthLock": {
        // 解 (Feature 2, obsidian centerpiece): 3 real structural layers (角/刀/牛)
        // start exploded in depth (scale & offset), then snap decisively into lockup
        // in 3 staggered beats while the crossing stroke glides cleanly home in #E51515.
        const pi = tile.kaiPartMap?.get(i) ?? 0;
        const part = STAGE_PARTS[pi] ?? STAGE_PARTS[0];
        const p = aepSettle(seg(uAct, pi * 0.16, pi * 0.16 + 0.62), {
          anticipate: 0.08,
          pullback: 0.02,
          overshoot: 0.05,
        });
        const inv = 0.32 * (1 - p);
        const dx = part.dx * 1.15 * inv;
        const dy = part.dy * 1.15 * inv;
        const rot = part.rot * 0.9 * inv;
        const sc = 1 + (part.scale - 1) * 0.65 * inv;
        if (i === tile.kaiHeroIndex) {
          tones[i] = "red";
          isAccent[i] = true;
          const hp = easeInOutCubic(seg(rel, 0.06, 1.04));
          const arc = Math.sin(Math.PI * hp);
          transforms[i] = transformAbout(
            s.center,
            dx + 86 * (1 - hp) + 44 * arc,
            dy + 148 * (1 - hp) - 38 * arc,
            k,
            rot + 122 * (1 - hp),
            sc + 1.65 * arc,
          );
        } else {
          tones[i] = pi === 0 ? "ink" : pi === 1 ? "mid" : "muted";
          transforms[i] = transformAbout(s.center, dx, dy, k, rot, sc);
        }
        break;
      }
      case "louvers": {
        // 無 (Feature 3): Architectural sliding louvers — horizontal bars slide from
        // alternating edges, vertical ribs drop from top, 4 bottom dots stamp 1-2-3-4 in red.
        const isDot = m.ny > 0.34;
        if (isDot) {
          const dotRank = clamp01((m.nx + 1) / 2);
          const p = expoOut(seg(uAct, 0.48 + dotRank * 0.28, 0.72 + dotRank * 0.28));
          tones[i] = "red";
          isAccent[i] = true;
          const wave = Math.sin(Math.PI * seg(rel, 1.36 + dotRank * 0.62, 2.14 + dotRank * 0.62));
          transforms[i] = transformAbout(s.center, 0, -19 * (1 - p) + 22 * wave, k, (dotRank - 0.5) * 96 * wave, 1 + 0.18 * wave);
        } else if (m.isHoriz) {
          const sign = m.ny < 0 ? -1 : 1;
          const p = expoOut(seg(uAct, 0.0, 0.52));
          const fold = Math.sin(Math.PI * seg(rel, 0.76 + m.ny * 0.3, 1.74 + m.ny * 0.3));
          const [cx, cy] = s.center;
          transforms[i] = `translate(${cx}px,${cy}px) perspective(${480 / k}px) rotateY(${sign * 68 * fold}deg) translate(${-cx + sign * 19 * (1 - p) / k}px,${-cy}px)`;
        } else {
          const ribOrd = clamp01((m.nx + 1) / 2);
          const p = expoOut(seg(uAct, 0.2 + ribOrd * 0.22, 0.56 + ribOrd * 0.22));
          tones[i] = "mid";
          transforms[i] = transformAbout(s.center, 0, -23 * (1 - p), k);
        }
        break;
      }
      case "loom": {
        // 織 (Feature 4): Swiss orthogonal loom — vertical ink warp shoots down from top,
        // horizontal cobalt weft shoots across from left, weaving into crisp 織.
        if (m.isHoriz) {
          const rowFrac = clamp01((m.ny + 1) / 2);
          const p = expoOut(seg(uAct, 0.18 + rowFrac * 0.34, 0.58 + rowFrac * 0.34));
          tones[i] = "blue";
          isAccent[i] = true;
          const shuttle = Math.sin(Math.PI * seg(rel, 3.04 + rowFrac * 0.64, 3.9 + rowFrac * 0.64));
          const side = i % 2 === 0 ? 1 : -1;
          transforms[i] = transformAbout(s.center, -20 * (1 - p) + side * 23 * shuttle, 0, k, side * 32 * shuttle, 1 + 0.16 * shuttle);
        } else {
          const colFrac = clamp01((m.nx + 1) / 2);
          const p = expoOut(seg(uAct, colFrac * 0.32, 0.44 + colFrac * 0.32));
          tones[i] = "ink";
          transforms[i] = transformAbout(s.center, 0, -44 * (1 - p), k);
        }
        break;
      }
      case "serpentine": {
        // 龍 (Feature 5): strokes arrive from depth in rank order (scale 1.25 -> 1),
        // then the crimson lead stroke travels out across the tile and comes back.
        const p = expoOut(seg(uAct, rankFrac * 0.5, rankFrac * 0.5 + 0.4));
        const depth = 1 + 0.25 * (1 - p);
        if (m.rank === n - 1) {
          const out = easeOutCubic(seg(uAct, 0.3, 0.62));
          const back = 1 - easeInOutCubic(seg(uAct, 0.62, 1.0));
          const reach = out * back;
          tones[i] = "red";
          isAccent[i] = true;
          transforms[i] = transformAbout(
            s.center,
            -170 * reach,
            120 * reach,
            k,
            -14 * reach,
            depth,
          );
        } else {
          transforms[i] = transformAbout(s.center, 0, 0, k, 0, depth);
        }
        break;
      }
      case "cascade": {
        // 夢 (Companion 1): 45-degree diagonal brush cascade with cobalt leading stroke.
        const diag = clamp01((m.nx + m.ny + 2) / 4);
        const p = expoOut(seg(uAct, diag * 0.48, diag * 0.48 + 0.46));
        if (p > 0.05 && p < 0.94) {
          tones[i] = "blue";
          isAccent[i] = true;
        }
        transforms[i] = transformAbout(s.center, -20 * (1 - p), -68 * (1 - p), k);
        break;
      }
      case "windEntry": {
        // 風 (Companion 2): Outer enclosure anchors solid first; inner strokes sweep right->left.
        const isInner = Math.abs(m.nx) < 0.45 && m.ny > -0.35;
        if (!isInner) {
          const p = expoOut(seg(uAct, 0.0, 0.36));
          transforms[i] = transformAbout(s.center, 0, -48 * (1 - p), k);
        } else {
          const p = expoOut(seg(uAct, 0.28 + rankFrac * 0.25, 0.68 + rankFrac * 0.25));
          tones[i] = "blue";
          isAccent[i] = true;
          transforms[i] = transformAbout(s.center, 24 * (1 - p), -12 * (1 - p), k, -9 * (1 - p));
        }
        break;
      }
      case "tierStack": {
        // 舞 (Companion 3): 3-tier assembly — crown drops, feet rise, central comb stamps in red.
        if (m.ny < -0.25) {
          const p = expoOut(seg(uAct, 0.0, 0.46));
          transforms[i] = transformAbout(s.center, 0, -28 * (1 - p), k);
        } else if (m.ny > 0.28) {
          const p = expoOut(seg(uAct, 0.14, 0.62));
          const kick = Math.sin(Math.PI * seg(rel, 1.7 + rankFrac * 0.48, 2.54 + rankFrac * 0.48));
          transforms[i] = transformAbout(s.center, 16 * kick, 18 * (1 - p) - 20 * kick, k, 34 * kick);
        } else {
          const col = clamp01((m.nx + 1) / 2);
          const p = expoOut(seg(uAct, 0.34 + col * 0.3, 0.68 + col * 0.3));
          tones[i] = "red";
          isAccent[i] = true;
          transforms[i] = transformAbout(s.center, 0, -48 * (1 - p), k);
        }
        break;
      }
      case "spineStrata": {
        // 書 (Companion 4): Central #E51515 spine shoots down first, then horizontal bars slide in.
        if (i === tile.spineIndex) {
          tones[i] = "red";
          isAccent[i] = true;
        } else {
          const hRank = tile.horizOrder.get(i) ?? 0;
          const hFrac = hRank / Math.max(1, tile.horizOrder.size - 1);
          const sign = hRank % 2 === 0 ? -1 : 1;
          const p = aepSettle(seg(uAct, 0.26 + hFrac * 0.38, 0.62 + hFrac * 0.38), {
            anticipate: 0.06,
            pullback: 0,
            overshoot: 0.08,
          });
          const fan = Math.sin(Math.PI * seg(rel, 2.52 + hFrac * 0.56, 3.65 + hFrac * 0.56));
          transforms[i] = transformAbout(s.center, sign * 15 * (1 - p), 0, k, sign * 21 * fan, 1 - 0.15 * fan);
        }
        break;
      }
      case "triad": {
        // 森 (Companion 5): 3 木 radicals assemble in 3 distinct rhythmic beats (top red -> L -> R).
        const treeId = m.ny < -0.05 ? 0 : m.nx < 0 ? 1 : 2;
        const t0 = treeId * 0.24;
        const p = expoOut(seg(uAct, t0, t0 + 0.44));
        const depth = 1 + 0.12 * (1 - p);
        if (treeId === 0) {
          tones[i] = "red";
          isAccent[i] = true;
          transforms[i] = transformAbout(s.center, 0, -20 * (1 - p), k, 0, depth);
        } else if (treeId === 1) {
          transforms[i] = transformAbout(s.center, -15 * (1 - p), 24 * (1 - p), k, -16 * (1 - p), depth);
        } else {
          transforms[i] = transformAbout(s.center, 15 * (1 - p), 24 * (1 - p), k, 16 * (1 - p), depth);
        }
        break;
      }
    }
  }

  // Focus assembly: strokes sit on parallax depth planes while the tile is away from
  // the stage centre and click onto the finished glyph as it crosses the centre band.
  const focus = focusAmount(centreDyAt(tile.baseTop, spec.lane, tile.tileH, rel, tile.focusLine));
  if (focus > 0.002) {
    for (let i = 0; i < n; i++) {
      const plane = ((i * 5) % n) / Math.max(1, n - 1);
      const [ux, uy] = FOCUS_DIRS[i % FOCUS_DIRS.length];
      const mag = focus * (spec.lane === 1 ? 6 * plane : 7 + 14 * plane);
      const dx = (ux * mag) / k;
      const dy = (uy * mag) / k;
      const rot = focus * FOCUS_ROT * (i % 2 === 0 ? 1 : -1) * plane;
      const [cx, cy] = strokes[i].center;
      const outer =
        `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px)` +
        ` translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)` +
        ` translate(${(-cx).toFixed(2)}px,${(-cy).toFixed(2)}px)`;
      transforms[i] = transforms[i] ? `${outer} ${transforms[i]}` : outer;
    }
  }

  const frameStrokes: StrokeItem[] = strokes.map((_, i) => variants[tones[i]][i]);

  const strokeMask = (s: StrokeItem, i: number) => {
    if (spec.motion === "write" && tile.fudeRoles) {
      const role = tile.fudeRoles[i];
      const ord = (role.order - 1) / 11;
      const p = easeInOutCubic(seg(uAct, ord * 0.65, ord * 0.65 + 0.35));
      if (p >= 0.995) return undefined;
      return brushRevealMask(s, role.axis, 0.68 + 0.32 * p);
    }
    if (spec.motion === "spineStrata" && i === tile.spineIndex) {
      const p = easeOutCubic(seg(uAct, 0.0, 0.42));
      if (p >= 0.995) return undefined;
      const [x0, y0, x1, y1] = s.bbox;
      const cx = (x0 + x1) / 2;
      return brushRevealMask(s, { start: [cx, y0], end: [cx, y1] }, 0.55 + 0.45 * p);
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
        transform: `scale(${push.toFixed(4)})`,
      }}
    >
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
          strokeTransform={(_s, i) => transforms[i]}
          zIndex={(_s, i) => (isAccent[i] ? 5 : 1)}
        />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Scene C entry component
// ---------------------------------------------------------------------------

/** A lane tile's top edge in stage px at scene time `rel`: the one placement authority for render and staging checks. */
function stageTopAt(baseTop: number, lane: 0 | 1, rel: number): number {
  const sy = sceneCScroll(rel) - SCROLL_FROM;
  return baseTop - sy * LANE_SPEED[lane];
}

function tileScreenTop(tile: CompiledTile, rel: number): number {
  return stageTopAt(tile.baseTop, tile.spec.lane, rel);
}

/** Signed offset of a tile's midline from the centre band line at `rel`. */
function centreDyAt(
  baseTop: number,
  lane: 0 | 1,
  tileH: number,
  rel: number,
  line = CENTRE_LINE,
): number {
  return stageTopAt(baseTop, lane, rel) + tileH / 2 - line;
}

/** Scene time at which a tile's midline crosses the centre line, clamped to the scene. */
function climaxRel(baseTop: number, lane: 0 | 1, tileH: number): number {
  let lo = -2;
  let hi = SCENE_LEN + 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (centreDyAt(baseTop, lane, tileH, mid) > 0) lo = mid;
    else hi = mid;
  }
  return Math.min(SCENE_LEN, Math.max(0, (lo + hi) / 2));
}

/** The choreography window of a tile: it ends at its centre-band climax. */
function actWindowOf(
  baseTop: number,
  lane: 0 | 1,
  tileH: number,
  lead: number,
): readonly [number, number] {
  const end = Math.min(SCENE_LEN, climaxRel(baseTop, lane, tileH) + ACT_POST);
  return [Math.max(-0.5, end - lead), end];
}

/** Focus assembly: 0 inside the centre band (strokes on their final pose), 1 far off-centre. */
export function focusAmount(dy: number): number {
  const x = clamp01((Math.abs(dy) - BAND_HALF) / (BAND_OUT - BAND_HALF));
  return x * x * (3 - 2 * x);
}

/** The stage box of every work at scene time `rel` (stage px). */
export function sceneCStageBoxes(rel: number): {
  id: string;
  lane: 0 | 1;
  top: number;
  bottom: number;
  act: readonly [number, number];
}[] {
  return buildMosaicTiles().map((tile) => {
    const top = tileScreenTop(tile, rel);
    return {
      id: tile.spec.id,
      lane: tile.spec.lane,
      top,
      bottom: top + tile.tileH,
      act: tile.act,
    };
  });
}

export const SceneC: React.FC<{ t: number; leadIn?: number }> = ({
  t,
  leadIn,
}) => {
  if (t < T0 || t >= T1) return null;

  const tiles = buildMosaicTiles();
  const rel = t - T0 + (leadIn ?? 0);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1,
        pointerEvents: "none",
      }}
    >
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
          const tileY = tileScreenTop(tile, rel);
          if (tileY >= WIN_H || tileY + tile.tileH <= 0) return null;
          const push = 1 + 0.035 * clamp01(1 - (tileY + tile.tileH / 2) / WIN_H);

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
              <MosaicTile tile={tile} rel={rel} push={push} />
            </div>
          );
        })}
      </div>
    </div>
  );
};
