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

// Scene C — B16.0..26.0 (f178..f289), full-bleed 2-column staggered mosaic
// strictly unified under the 5-token semantic palette (zero text labels, zero
// step numbers, zero off-palette card backgrounds, zero blank void from f178,
// hard cut on B26.0 f290).

const T0 = CUT_FRAMES.C[0] / FPS;
const T1 = CUT_FRAMES.C[1] / FPS;
const SCENE_LEN = T1 - T0; // 112/24 = 4.6667s

/** Full-bleed right-stage viewport flush to PvLeftGuard (x=460..1080, y=0..1080). */
const WIN_X = 460;
const WIN_Y = 0;
const WIN_W = 620;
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
// 2-Column Staggered 5-Token Mosaic Specification (13 real Restro works)
// ---------------------------------------------------------------------------

type TileSurface = "paper" | "ink" | "slate";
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
  | "cascade"
  | "drop"
  | "triad";

interface MosaicTileSpec {
  id: string;
  lane: 0 | 1;
  comp: string;
  candidates?: string[];
  pattern?: RegExp;
  indices?: [number, number];
  poseT: number;
  surface: TileSurface;
  accentToken: "accent" | "secondary";
  motion: TileMotion;
  /** Relative scene seconds at which this tile's signature motion peaks. */
  cueStart: number;
  cueDur: number;
  /** Fraction of tile width occupied by the character (gives varied monumental scale). */
  fitFrac: number;
  /** Optional subtle anchor bias inside tile [dx, dy] in px. */
  bias?: [number, number];
}

const LANE_GAP = 2;
const LANE_W = (WIN_W - LANE_GAP) / 2; // 309px per lane
const TILE_PITCH = 360;
const TILE_H = TILE_PITCH - LANE_GAP; // 358px height -> 3.0+ tiles per lane = 6-7 simultaneous works!

// Lane 0 (left) starts cut at top (-90px) and scrolls 1.0x;
// Lane 1 (right) starts staggered (-245px) and scrolls 1.12x for rich asymmetrical parallax.
const LANE_BASE_Y: readonly [number, number] = [-90, -245];
const LANE_SPEED: readonly [number, number] = [0.92, 1.04];

function hexToRgb01(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace(/^#/, ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const SURFACE_PALETTE: Record<
  TileSurface,
  {
    bg: string;
    gridLine: string;
    inkRGB: [number, number, number];
    mutedRGB: [number, number, number];
  }
> = {
  paper: {
    bg: "#FFFFFF",
    gridLine: "rgba(10, 10, 10, 0.06)",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
  },
  ink: {
    bg: TOKENS.raw,
    gridLine: "rgba(245, 245, 245, 0.08)",
    inkRGB: hexToRgb01(TOKENS.paper),
    mutedRGB: hexToRgb01(TOKENS.mutedLight),
  },
  slate: {
    bg: "#EAEAEF",
    gridLine: "rgba(10, 10, 10, 0.08)",
    inkRGB: hexToRgb01(TOKENS.raw),
    mutedRGB: hexToRgb01(TOKENS.muted),
  },
};

const ACCENT_RGB_MAP: Record<"accent" | "secondary", [number, number, number]> = {
  accent: COLOR.brandRGB,
  secondary: hexToRgb01(TOKENS.secondary),
};

const MOSAIC_TILES: readonly MosaicTileSpec[] = [
  // ---- Lane 0 (Left column: x = 0..309) ----
  {
    id: "L0-fude",
    lane: 0,
    comp: "PV glyph",
    pattern: /^FUDE S\d+/,
    poseT: 2,
    surface: "paper",
    accentToken: "accent",
    motion: "write",
    cueStart: -0.78,
    cueDur: 0.9,
    fitFrac: 0.78,
    bias: [4, 56],
  },
  {
    id: "L1-kai",
    lane: 0,
    comp: "bunkai",
    indices: [21, 36],
    poseT: 3,
    surface: "ink",
    accentToken: "accent",
    motion: "separate",
    cueStart: -0.1,
    cueDur: 1.5,
    fitFrac: 0.68,
  },
  {
    id: "L2-mu",
    lane: 0,
    comp: "NEWMAT 無 mincho",
    candidates: ["NEWMAT 無 gothic", "NEWMAT 無"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "slate",
    accentToken: "secondary",
    motion: "flight",
    cueStart: 0.12,
    cueDur: 1.35,
    fitFrac: 0.72,
  },
  {
    id: "L3-ori",
    lane: 0,
    comp: "NEWMAT 織 mincho",
    candidates: ["NEWMAT 織 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    accentToken: "secondary",
    motion: "weave",
    cueStart: 1.45,
    cueDur: 1.4,
    fitFrac: 0.72,
  },
  {
    id: "L4-ryu",
    lane: 0,
    comp: "NEWMAT 龍 gothic",
    candidates: ["NEWMAT 龍 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "ink",
    accentToken: "accent",
    motion: "orbit",
    cueStart: 2.45,
    cueDur: 1.45,
    fitFrac: 0.72,
  },
  {
    id: "L5-hibiki",
    lane: 0,
    comp: "NEWMAT 響 mincho",
    candidates: ["NEWMAT 響 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    accentToken: "accent",
    motion: "echo",
    cueStart: 3.35,
    cueDur: 1.3,
    fitFrac: 0.72,
  },
  {
    id: "L6-migaku",
    lane: 0,
    comp: "NEWMAT 磨 gothic",
    candidates: ["NEWMAT 磨 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "slate",
    accentToken: "secondary",
    motion: "cascade",
    cueStart: 3.9,
    cueDur: 1.0,
    fitFrac: 0.72,
  },

  // ---- Lane 1 (Right column: x = 311..620, staggered vertically) ----
  {
    id: "R0-yume",
    lane: 1,
    comp: "NEWMAT 夢 mincho",
    candidates: ["NEWMAT 夢 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "ink",
    accentToken: "accent",
    motion: "reveal",
    cueStart: -0.45,
    cueDur: 0.95,
    fitFrac: 0.74,
    bias: [-4, 24],
  },
  {
    id: "R1-kaze",
    lane: 1,
    comp: "NEWMAT 風 gothic",
    candidates: ["NEWMAT 風 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "slate",
    accentToken: "secondary",
    motion: "wind",
    cueStart: -0.05,
    cueDur: 1.25,
    fitFrac: 0.72,
  },
  {
    id: "R2-mai",
    lane: 1,
    comp: "NEWMAT 舞 gothic",
    candidates: ["NEWMAT 舞 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    accentToken: "accent",
    motion: "bloom",
    cueStart: 0.65,
    cueDur: 1.4,
    fitFrac: 0.74,
  },
  {
    id: "R3-sho",
    lane: 1,
    comp: "NEWMAT 書 mincho",
    candidates: ["NEWMAT 書 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "ink",
    accentToken: "accent",
    motion: "cascade",
    cueStart: 1.55,
    cueDur: 1.3,
    fitFrac: 0.7,
  },
  {
    id: "R4-tsuyu",
    lane: 1,
    comp: "NEWMAT 露 mincho",
    candidates: ["NEWMAT 露 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "paper",
    accentToken: "secondary",
    motion: "drop",
    cueStart: 2.35,
    cueDur: 1.35,
    fitFrac: 0.72,
  },
  {
    id: "R5-mori",
    lane: 1,
    comp: "NEWMAT 森 gothic",
    candidates: ["NEWMAT 森 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "slate",
    accentToken: "accent",
    motion: "triad",
    cueStart: 3.15,
    cueDur: 1.35,
    fitFrac: 0.74,
  },
  {
    id: "R6-kotobuki",
    lane: 1,
    comp: "NEWMAT 壽 mincho",
    candidates: ["NEWMAT 壽 gothic"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    surface: "ink",
    accentToken: "accent",
    motion: "bloom",
    cueStart: 3.85,
    cueDur: 1.1,
    fitFrac: 0.72,
  },
];

// ---------------------------------------------------------------------------
// Cached mosaic tile compilation
// ---------------------------------------------------------------------------

interface FitXform {
  k: number;
  tx: number;
  ty: number;
  css: string;
}

interface CompiledTile {
  spec: MosaicTileSpec;
  slotIndex: number;
  comp: CompSpec;
  poseT: number;
  strokes: StrokeItem[];
  styledStrokes: StrokeItem[];
  accentIndices: Set<number>;
  bbox: [number, number, number, number];
  center: [number, number];
  fit: FitXform;
  fudeRoles?: StrokeRoleInfo[];
  kaiParts?: StructuralPart[];
  kaiPartMap?: Map<number, number>;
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
  fitFrac: number,
  bias: [number, number] = [0, 0],
): FitXform {
  const cx = (bbox[0] + bbox[2]) / 2;
  const cy = (bbox[1] + bbox[3]) / 2;
  const w = Math.max(1, bbox[2] - bbox[0]);
  const h = Math.max(1, bbox[3] - bbox[1]);
  const maxW = LANE_W * fitFrac;
  const maxH = TILE_H * fitFrac;
  const k = Math.min(maxW / w, maxH / h);
  const tx = LANE_W / 2 + bias[0] - cx * k;
  const ty = TILE_H / 2 + bias[1] - cy * k;
  return {
    k,
    tx,
    ty,
    css: `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${k.toFixed(5)})`,
  };
}

function buildMosaicTiles(): CompiledTile[] {
  if (cachedTiles) return cachedTiles;
  const laneCount: [number, number] = [0, 0];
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
    const bbox = measureBBox(strokes);
    const center: [number, number] = [
      (bbox[0] + bbox[2]) / 2,
      (bbox[1] + bbox[3]) / 2,
    ];
    const fit = makeTileFit(bbox, spec.fitFrac, spec.bias);
    const pal = SURFACE_PALETTE[spec.surface];
    const accentRGB = ACCENT_RGB_MAP[spec.accentToken];

    // Pick 1-2 signature structural accent strokes strictly from real geometry
    const accentIndices = new Set<number>();
    if (spec.motion === "write") {
      const roles = deriveFudeRoles(strokes).roles;
      const vIdx = roles.findIndex((r) => r.role === "vertical");
      if (vIdx >= 0) accentIndices.add(vIdx);
    } else if (spec.motion === "separate") {
      // Penetrating stroke inside 解
      const idx = strokes.findIndex((s) => s.name === "STROKE_002_runs6");
      accentIndices.add(idx >= 0 ? idx : 0);
    } else if (spec.motion === "weave") {
      // Accent horizontal strokes vs ink vertical strokes
      strokes.forEach((s, i) => {
        const w = s.bbox[2] - s.bbox[0];
        const h = s.bbox[3] - s.bbox[1];
        if (w > h * 1.4 && i % 2 === 0) accentIndices.add(i);
      });
    } else {
      // Single prominent focal stroke (longest span or sweeping tail)
      let best = 0;
      let bestSpan = -1;
      strokes.forEach((s, i) => {
        const span = Math.hypot(s.bbox[2] - s.bbox[0], s.bbox[3] - s.bbox[1]);
        if (span > bestSpan) {
          bestSpan = span;
          best = i;
        }
      });
      accentIndices.add(best);
      if (strokes.length >= 16) {
        accentIndices.add(Math.floor(strokes.length * 0.65));
      }
    }

    const styledStrokes = strokes.map((s, i) => {
      const shapes = cleanShapes(s.layer.shapes);
      const isAccent = accentIndices.has(i);
      const isMuted =
        spec.motion === "separate" && !isAccent && i % 3 === 0;
      recolorShapes(
        shapes,
        isAccent ? accentRGB : isMuted ? pal.mutedRGB : pal.inkRGB,
      );
      return { ...s, layer: { ...s.layer, shapes } };
    });

    const fudeRoles =
      spec.motion === "write" ? deriveFudeRoles(strokes).roles : undefined;
    let kaiParts: StructuralPart[] | undefined;
    let kaiPartMap: Map<number, number> | undefined;
    if (spec.motion === "separate") {
      kaiParts = splitKaiParts(strokes);
      kaiPartMap = new Map<number, number>();
      kaiParts.forEach((p, pi) => {
        for (const member of p.members) kaiPartMap!.set(member, pi);
      });
    }

    out.push({
      spec,
      slotIndex,
      comp,
      poseT: spec.poseT,
      strokes,
      styledStrokes,
      accentIndices,
      bbox,
      center,
      fit,
      fudeRoles,
      kaiParts,
      kaiPartMap,
    });
  }

  cachedTiles = out;
  return out;
}

function transformAbout(
  center: [number, number],
  dx: number,
  dy: number,
  rot = 0,
  scale = 1,
): string {
  const [cx, cy] = center;
  return (
    `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px)` +
    ` translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})` +
    ` translate(${(-cx).toFixed(2)}px,${(-cy).toFixed(2)}px)`
  );
}

// ---------------------------------------------------------------------------
// Single mosaic tile renderer (pure 5-token geometry, zero text labels)
// ---------------------------------------------------------------------------

const MosaicTile: React.FC<{ tile: CompiledTile; rel: number }> = ({
  tile,
  rel,
}) => {
  const { spec, comp, poseT, strokes, styledStrokes, bbox, center, fit } = tile;
  const pal = SURFACE_PALETTE[spec.surface];
  const n = Math.max(1, strokes.length);
  const k = Math.max(0.0001, fit.k);
  const bw = Math.max(1, bbox[2] - bbox[0]);
  const bh = Math.max(1, bbox[3] - bbox[1]);

  const strokeTransform = (s: StrokeItem, i: number): string | undefined => {
    const nx = (s.center[0] - center[0]) / (bw / 2);
    const ny = (s.center[1] - center[1]) / (bh / 2);

    switch (spec.motion) {
      case "write": {
        const role = tile.fudeRoles?.[i];
        const ord = role ? (role.order - 1) / 12 : i / n;
        const p = easeInOutCubic(
          seg(rel, spec.cueStart + ord * 0.65, spec.cueStart + ord * 0.65 + 0.28),
        );
        const inv = 1 - p;
        return inv > 0.001
          ? transformAbout(s.center, 0, (-24 * inv) / k, 0, 1 + 0.05 * inv)
          : undefined;
      }
      case "separate": {
        const pi = tile.kaiPartMap?.get(i) ?? 0;
        const part = STAGE_PARTS[pi] ?? STAGE_PARTS[0];
        // Bell curve: parts explode apart clearly while on stage, then glide smoothly
        const spread = easeOutCubic(seg(rel, spec.cueStart, spec.cueStart + 0.95));
        const dx = (part.dx * 1.15 * spread) / k;
        const dy = (part.dy * 1.05 * spread) / k;
        const rot = part.rot * 1.3 * spread;
        const sc = 1 + (part.scale - 1) * 0.9 * spread;
        return transformAbout(s.center, dx, dy, rot, sc);
      }
      case "flight": {
        const st = i / n;
        const p = easeOutCubic(
          seg(rel, spec.cueStart + st * 0.45, spec.cueStart + st * 0.45 + 0.55),
        );
        const inv = 1 - p;
        const isHero = tile.accentIndices.has(i);
        const escape = isHero
          ? easeInOutCubic(
              seg(rel, spec.cueStart + 0.85, spec.cueStart + 1.45),
            )
          : 0;
        const dx = (-170 * inv + 95 * escape) / k;
        const dy = (55 * ny * inv - 36 * escape) / k;
        const rot = (i % 2 === 0 ? 1 : -1) * 14 * inv + 18 * escape;
        return transformAbout(s.center, dx, dy, rot, 1 - 0.06 * inv);
      }
      case "weave": {
        const w = s.bbox[2] - s.bbox[0];
        const h = s.bbox[3] - s.bbox[1];
        const horiz = w >= h;
        const p = easeInOutCubic(
          seg(
            rel,
            spec.cueStart + (i % 5) * 0.07,
            spec.cueStart + (i % 5) * 0.07 + 0.72,
          ),
        );
        const inv = 1 - p;
        const sign = i % 2 === 0 ? 1 : -1;
        const dx = horiz ? (sign * 130 * inv) / k : 0;
        const dy = horiz ? 0 : (sign * 130 * inv) / k;
        return inv > 0.001 ? transformAbout(s.center, dx, dy) : undefined;
      }
      case "orbit": {
        const p = easeInOutCubic(
          seg(
            rel,
            spec.cueStart + (i / n) * 0.45,
            spec.cueStart + (i / n) * 0.45 + 0.75,
          ),
        );
        const inv = 1 - p;
        if (inv <= 0.001) return undefined;
        const ang = i * 2.399 + nx * 0.8 + rel * 0.85 * inv;
        const r = (105 / k) * (0.55 + 0.45 * Math.hypot(nx, ny));
        return transformAbout(
          s.center,
          Math.cos(ang) * r * inv,
          Math.sin(ang) * r * inv,
          (i % 2 === 0 ? 1 : -1) * 24 * inv,
          1 + 0.05 * inv,
        );
      }
      case "echo": {
        // Radial staggered expansion outward from core (explodes cleanly on stage)
        const expand = easeOutCubic(
          seg(rel, spec.cueStart, spec.cueStart + 0.9),
        );
        const dist = Math.max(1, Math.hypot(nx, ny));
        const push = (48 * expand) / k;
        return transformAbout(
          s.center,
          (nx / dist) * push,
          (ny / dist) * push,
          nx * 7 * expand,
          1 - 0.04 * expand,
        );
      }
      case "reveal": {
        const st = (i / n) * 0.55;
        const p = easeOutCubic(
          seg(rel, spec.cueStart + st, spec.cueStart + st + 0.35),
        );
        const inv = 1 - p;
        return inv > 0.001
          ? transformAbout(
              s.center,
              (28 * inv) / k,
              (-32 * inv) / k,
              (i % 2 === 0 ? 1 : -1) * 5 * inv,
              1 + 0.06 * inv,
            )
          : undefined;
      }
      case "wind": {
        const shear = easeInOutCubic(
          seg(rel, spec.cueStart, spec.cueStart + 0.95),
        );
        const inv = 1 - shear;
        const sweep = (115 * inv * (0.55 + 0.45 * (1 - ny))) / k;
        return inv > 0.001
          ? transformAbout(s.center, sweep, (-28 * inv) / k, -10 * inv)
          : undefined;
      }
      case "bloom": {
        // Petal-like radial spread that settles crisply
        const p = easeInOutCubic(
          seg(rel, spec.cueStart, spec.cueStart + 1.05),
        );
        const spread = Math.sin(p * Math.PI);
        const dist = Math.max(0.25, Math.hypot(nx, ny));
        const push = (58 * spread) / k;
        return transformAbout(
          s.center,
          (nx / dist) * push,
          (ny / dist) * push,
          (i % 2 === 0 ? 1 : -1) * 12 * spread,
          1 + 0.05 * spread,
        );
      }
      case "cascade": {
        const st = (i / n) * 0.5;
        const p = easeOutCubic(
          seg(rel, spec.cueStart + st, spec.cueStart + st + 0.55),
        );
        const inv = 1 - p;
        const sign = i % 2 === 0 ? -1 : 1;
        return inv > 0.001
          ? transformAbout(s.center, (sign * 135 * inv) / k, 0)
          : undefined;
      }
      case "drop": {
        const st = (i / n) * 0.45;
        const p = easeOutCubic(
          seg(rel, spec.cueStart + st, spec.cueStart + st + 0.6),
        );
        const inv = 1 - p;
        return inv > 0.001
          ? transformAbout(s.center, 0, (-140 * inv) / k, 0, 1 + 0.04 * inv)
          : undefined;
      }
      case "triad": {
        // 3-zone triangular expansion (top vs bottom-left vs bottom-right)
        const expand = easeOutCubic(
          seg(rel, spec.cueStart, spec.cueStart + 0.95),
        );
        let dx = 0;
        let dy = 0;
        if (ny < -0.1) {
          dy = -42 * expand;
        } else if (nx < 0) {
          dx = -44 * expand;
          dy = 28 * expand;
        } else {
          dx = 44 * expand;
          dy = 28 * expand;
        }
        return transformAbout(s.center, dx / k, dy / k, nx * 5 * expand);
      }
    }
  };

  const strokeMask = (s: StrokeItem, i: number) => {
    if (spec.motion === "write" && tile.fudeRoles) {
      const role = tile.fudeRoles[i];
      const ord = (role.order - 1) / 12;
      const p = easeInOutCubic(
        seg(rel, spec.cueStart + ord * 0.65, spec.cueStart + ord * 0.65 + 0.28),
      );
      return brushRevealMask(s, role.axis, p);
    }
    if (spec.motion === "reveal") {
      const st = (i / n) * 0.55;
      const p = easeInOutCubic(
        seg(rel, spec.cueStart + st, spec.cueStart + st + 0.35),
      );
      const [x0, y0, x1, y1] = s.bbox;
      return brushRevealMask(s, { start: [x0, y0], end: [x1, y1] }, p);
    }
    return undefined;
  };

  const strokeOpacity = (_s: StrokeItem, i: number): number => {
    if (spec.motion === "flight" || spec.motion === "drop" || spec.motion === "cascade") {
      const st = (i / n) * 0.45;
      const p = seg(rel, spec.cueStart + st, spec.cueStart + st + 0.35);
      return 0.68 + 0.32 * clamp01(p);
    }
    return 1;
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: pal.bg,
        overflow: "hidden",
      }}
    >
      {/* Subtle architectural registration crosshairs (pure geometry, zero text or marks) */}
      <svg
        width={LANE_W}
        height={TILE_H}
        viewBox={`0 0 ${LANE_W} ${TILE_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <line
          x1={LANE_W / 2}
          y1={0}
          x2={LANE_W / 2}
          y2={TILE_H}
          stroke={pal.gridLine}
          strokeWidth={1}
        />
        <line
          x1={0}
          y1={TILE_H / 2}
          x2={LANE_W}
          y2={TILE_H / 2}
          stroke={pal.gridLine}
          strokeWidth={1}
        />
      </svg>

      {/* Real Restro closed-stroke field */}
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
          strokes={styledStrokes}
          poseT={poseT}
          strokeMask={strokeMask}
          strokeTransform={strokeTransform}
          strokeOpacity={strokeOpacity}
          zIndex={(_s, i) => (tile.accentIndices.has(i) ? 5 : 1)}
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
  const sy = sceneCScroll(rel) - SCROLL_FROM; // 0 .. 1235px continuous linear travel

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1,
        pointerEvents: "none",
      }}
    >
      {/* Full-bleed 2-column mosaic viewport flush to PvLeftGuard (x=460..1080, y=0..1080) */}
      <div
        style={{
          position: "absolute",
          left: WIN_X,
          top: WIN_Y,
          width: WIN_W,
          height: WIN_H,
          background: TOKENS.raw,
          overflow: "hidden",
        }}
      >
        {tiles.map((tile) => {
          const laneX = tile.spec.lane === 0 ? 0 : LANE_W + LANE_GAP;
          const tileY =
            LANE_BASE_Y[tile.spec.lane] +
            tile.slotIndex * TILE_PITCH -
            sy * LANE_SPEED[tile.spec.lane];
          if (tileY >= WIN_H || tileY + TILE_H <= 0) return null;

          return (
            <div
              key={tile.spec.id}
              style={{
                position: "absolute",
                left: laneX,
                top: tileY,
                width: LANE_W,
                height: TILE_H,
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
