import React from "react";
import { COLOR, TOKENS, TYPE } from "../design/tokens.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import {
  rampQuadratic,
  clamp01,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  seg,
} from "../design/easing.ts";
import {
  cleanShapes,
  compStrokes,
  recolorShapes,
  StrokeField,
} from "./glyph.tsx";
import type { StrokeItem } from "./glyph.tsx";
import {
  brushRevealMask,
  deriveFudeRoles,
  splitKaiParts,
  type StrokeRoleInfo,
  type StructuralPart,
} from "../design/strokeSemantics.ts";
import { compByName } from "../ae/project.ts";
import type { CompSpec } from "../../../pv/types.ts";
import {
  FIELD_FLIGHT,
  FIELD_GROUND,
  FIELD_SHADOW,
  FIELD_WORK,
  ORBIT_WORK,
  REVEAL_WORK,
  SCENE_C_CELL,
  SHEET_GROUND,
  SHEET_WORK,
  STAGE_GROUND,
  STAGE_PARTS,
  STAGE_WORK,
  type SceneCWork,
} from "../design/sceneCworks.ts";

// Scene C — B16.0..26.0 (f178..f289), the full-bleed kinetic works ribbon.
//
// Unified 43-beat SSOT timing:
//   T0 = CUT_FRAMES.C[0] / FPS (178 / 24 = 7.4167s, synced to DescriptionCopy)
//   T1 = CUT_FRAMES.C[1] / FPS (290 / 24 = 12.0833s, crisp hard-cut to Scene D)
//   SCENE_LEN = 112 / 24 = 4.6667s
//
// Full-bleed right-stage viewport:
//   x in [460, 1080] (flush against PvLeftGuard), y in [0, 1080] (edge-to-edge).
//   Starts at SCROLL_FROM = 85 so Plate 01 (墨帖) is already edge-cut at the
//   top, Plate 02 (夢) fills the center, and Plate 03 (深解) enters across the
//   bottom — three live Restro works on screen from frame 1, zero blank wall.
//   Ends at SCROLL_TO = 1320 with Plates 03..05 plus the trailing real-Restro
//   companion plate (響) filling all 1080px right into the B26.0 hard cut.

const T0 = CUT_FRAMES.C[0] / FPS;
const T1 = CUT_FRAMES.C[1] / FPS;

/** Full-bleed right-stage viewport (flush to leftGuardX=460, full 1080 height). */
const WIN_X = 460;
const WIN_Y = 0;
const WIN_W = 620;
const WIN_H = 1080;

/** Logical ribbon plate metrics (pinned by tests/scene-c-staging.test.ts). */
const CELL_H = SCENE_C_CELL.h;
const PITCH = SCENE_C_CELL.pitch;
/** Rendered band height fills the pitch down to a 2px razor editorial seam. */
const PLATE_H = PITCH - 2;

const cellTops = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i * PITCH);
const stripHeight = (count: number): number =>
  Math.max(0, count - 1) * PITCH + CELL_H;

/** Exact scene duration in relative seconds (112 / 24 = 4.6667s). */
const SCENE_LEN = T1 - T0;

/**
 * Positive opening scroll (85px) cuts Plate 01 at the top edge and brings
 * Plates 01, 02, and 03 simultaneously on screen from f178 (zero blank space).
 * Closing scroll (1320px) keeps Plates 03..05 and the trailing companion plate
 * filling y = 0..1080 continuously into the B26.0 hard cut.
 */
const SCROLL_FROM = 85;
const SCROLL_TO = 1320;

// ---------------------------------------------------------------------------
// Continuous linear scroll with subtle quadratic head/tail easements.
// ---------------------------------------------------------------------------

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

/** The ribbon's vertical scroll offset (screen px). */
export function sceneCScroll(rel: number): number {
  const u = clamp01(rel / SCENE_LEN);
  return SCROLL_FROM + (SCROLL_TO - SCROLL_FROM) * ribbonRamp(u);
}

// ---------------------------------------------------------------------------
// Per-work real-Restro material and staging.
// ---------------------------------------------------------------------------

interface WorkSource {
  comp: string;
  /** Real-material fallbacks, tried in order when `comp` is absent. */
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

/**
 * Full-bleed editorial display fits inside the 620x468 band.
 * Keeps `WORK_SOURCES[i].staging` untouched for contract stability while
 * giving the rendered ribbon bold, edge-cut kinetic scale.
 */
const DISPLAY_FIT: Record<
  SceneCWork["ground"],
  { anchor: [number, number]; fitW: number }
> = {
  sheet: { anchor: [408, 224], fitW: 308 },
  reveal: { anchor: [452, 236], fitW: 344 },
  stage: { anchor: [344, 214], fitW: 284 },
  field: { anchor: [248, 214], fitW: 266 },
  orbit: { anchor: [288, 240], fitW: 298 },
};

/**
 * Optional real-Restro edge companion plates above Plate 01 (top = -PITCH)
 * and below Plate 05 (top = 5 * PITCH) so extreme edges always bleed rich
 * decomposed typography with zero blank wall.
 */
interface CompanionSpec {
  id: "crown" | "tail";
  comp: string;
  candidates: string[];
  title: string;
  indexLabel: string;
  base: string;
  titleInk: string;
  ink: [number, number, number];
  accentRGB: [number, number, number];
  anchor: [number, number];
  fitW: number;
}

const COMPANION_SPECS: CompanionSpec[] = [
  {
    id: "crown",
    comp: "NEWMAT 舞 gothic",
    candidates: ["NEWMAT 舞 mincho", "NEWMAT 舞 gothic"],
    title: "舞",
    indexLabel: "00",
    base: "#12151d",
    titleInk: "#ece8dd",
    ink: [0.92, 0.9, 0.85],
    accentRGB: COLOR.brandRGB,
    anchor: [320, 290],
    fitW: 340,
  },
  {
    id: "tail",
    comp: "NEWMAT 響 mincho",
    candidates: ["NEWMAT 響 gothic", "NEWMAT 風 mincho"],
    title: "響",
    indexLabel: "06",
    base: "#171114",
    titleInk: "#f0e8e2",
    ink: [0.94, 0.91, 0.87],
    accentRGB: COLOR.brandRGB,
    anchor: [320, 150],
    fitW: 380,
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

interface WorkGeom {
  centers: [number, number][];
}

interface FitXform {
  k: number;
  tx: number;
  ty: number;
  css: string;
}

interface WorkPack {
  comp: CompSpec;
  poseT: number;
  src: WorkSource;
  strokes: StrokeItem[];
  geom: WorkGeom;
  fit: FitXform;
  displayFit: FitXform;
  screen: (p: [number, number]) => [number, number];
  displayScreen: (p: [number, number]) => [number, number];
  ink: StrokeItem[];
  /** Accent-tinted strokes for single-stroke vermilion thread highlights. */
  accentInk: StrokeItem[];
  /** STAGE only: strokes grouped by structural part, each tinted for its depth. */
  partStrokes: StrokeItem[][];
  parts: StructuralPart[];
  partCenters: [number, number][];
  bbox: [number, number, number, number];
}

interface CompanionPack {
  spec: CompanionSpec;
  comp: CompSpec;
  poseT: number;
  strokes: StrokeItem[];
  ink: StrokeItem[];
  fit: FitXform;
  bbox: [number, number, number, number];
}

let cached: WorkPack[] | null = null;
let cachedCompanions: Record<"crown" | "tail", CompanionPack | null> | null =
  null;

function makeFit(
  bbox: [number, number, number, number],
  anchor: [number, number],
  fitW: number,
): FitXform {
  const cx = (bbox[0] + bbox[2]) / 2;
  const cy = (bbox[1] + bbox[3]) / 2;
  const charW = Math.max(1, bbox[2] - bbox[0]);
  const k = fitW / charW;
  const tx = anchor[0] - cx * k;
  const ty = anchor[1] - cy * k;
  return {
    k,
    tx,
    ty,
    css: `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${k.toFixed(5)})`,
  };
}

function measureBBox(strokes: StrokeItem[]): [number, number, number, number] {
  let minX = 1e9,
    minY = 1e9,
    maxX = -1e9,
    maxY = -1e9;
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

function buildWork(src: WorkSource): WorkPack {
  const { comp, strokes } = compStrokes(src.comp, {
    pattern: src.pattern,
    indices: src.indices,
    poseT: src.poseT,
  });
  if (!strokes.length) {
    throw new Error(`${src.comp} strokes not found for ${src.title}`);
  }

  const bbox = measureBBox(strokes);
  const fit = makeFit(bbox, src.staging.anchor, src.staging.fitW);
  const disp = DISPLAY_FIT[src.staging.ground];
  const displayFit = makeFit(bbox, disp.anchor, disp.fitW);

  const screen = (p: [number, number]): [number, number] => [
    p[0] * fit.k + fit.tx,
    p[1] * fit.k + fit.ty,
  ];
  const displayScreen = (p: [number, number]): [number, number] => [
    p[0] * displayFit.k + displayFit.tx,
    p[1] * displayFit.k + displayFit.ty,
  ];

  const ink = strokes.map((s) => {
    const shapes = cleanShapes(s.layer.shapes);
    recolorShapes(shapes, src.staging.ink);
    return { ...s, layer: { ...s.layer, shapes } };
  });

  const accentInk = strokes.map((s) => {
    const shapes = cleanShapes(s.layer.shapes);
    recolorShapes(shapes, COLOR.brandRGB);
    return { ...s, layer: { ...s.layer, shapes } };
  });

  const partStrokes: StrokeItem[][] = [];
  const parts: StructuralPart[] = [];
  const partCenters: [number, number][] = [];
  if (src.staging.ground === "stage") {
    parts.push(...splitKaiParts(strokes));
    for (const part of parts) {
      const pi =
        part.place === "left" ? 0 : part.place === "upper-right" ? 1 : 2;
      partStrokes[pi] = part.members.map((i) => {
        const s = strokes[i];
        const shapes = cleanShapes(s.layer.shapes);
        recolorShapes(shapes, STAGE_GROUND.partRGB[pi]);
        return { ...s, layer: { ...s.layer, shapes } };
      });
      let px = 0,
        py = 0;
      for (const i of part.members) {
        const c = displayScreen(strokes[i].center);
        px += c[0];
        py += c[1];
      }
      partCenters[pi] = [px / part.members.length, py / part.members.length];
    }
  }

  return {
    comp,
    poseT: src.poseT,
    src,
    strokes,
    geom: { centers: strokes.map((s) => s.center) },
    fit,
    displayFit,
    screen,
    displayScreen,
    ink,
    accentInk,
    partStrokes,
    parts,
    partCenters,
    bbox,
  };
}

function buildData(): WorkPack[] {
  if (cached) return cached;
  cached = sceneCWorkSources().map((s) => buildWork(s));
  return cached;
}

function buildCompanions(): Record<"crown" | "tail", CompanionPack | null> {
  if (cachedCompanions) return cachedCompanions;
  const out: Record<"crown" | "tail", CompanionPack | null> = {
    crown: null,
    tail: null,
  };
  for (const spec of COMPANION_SPECS) {
    const name = compByName(spec.comp)
      ? spec.comp
      : spec.candidates.find((c) => !!compByName(c));
    if (!name) continue;
    const { comp, strokes } = compStrokes(name, {
      pattern: /^STROKE_/,
      poseT: 0.5,
    });
    if (!strokes.length) continue;
    const bbox = measureBBox(strokes);
    const fit = makeFit(bbox, spec.anchor, spec.fitW);
    const ink = strokes.map((s, i) => {
      const shapes = cleanShapes(s.layer.shapes);
      const isAccent = i === strokes.length - 1 || i === Math.floor(strokes.length / 3);
      recolorShapes(shapes, isAccent ? spec.accentRGB : spec.ink);
      return { ...s, layer: { ...s.layer, shapes } };
    });
    out[spec.id] = { spec, comp, poseT: 0.5, strokes, ink, fit, bbox };
  }
  cachedCompanions = out;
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
// Per-work clocks calibrated to SCENE_LEN = 112/24 (4.6667s) and
// SCROLL_FROM = 85 -> SCROLL_TO = 1320 so every work is visibly alive on
// stage and holds >= 0.45s in its finished state.
// ---------------------------------------------------------------------------

// 01 墨帖 — already ~72% written at f178, finishes at 0.24s, seal stamps at 0.26s.
const WRITE_START = -0.65;
const WRITE_END = 0.24;
const BRUSH_GAP = 0.012;

// 02 夢 — already brushing in at f178, completes all 14 mincho strokes at 0.84s.
const REVEAL_START = -0.18;
const REVEAL_STAGGER = 0.055;
const REVEAL_DUR = 0.3;

// 03 深解 — structural separation of 角 / 刀 / 牛 in depth (1.25s..1.91s).
const SEP_START = 1.25;
const SEP_STEP = 0.09;
const SEP_DUR = 0.48;

// 04 飛白 — strokes fly in from off-screen left (2.50s..3.05s); flourish departs 3.15s..3.48s.
const FLY_START = 2.5;
const FLOURISH_FROM = 3.15;
const FLOURISH_TO = 3.48;

// 05 龍 — 22 gothic strokes converge from live orbital suspension (3.48s..4.07s).
const ORBIT_START = 3.48;
const ORBIT_STAGGER = 0.008;
const ORBIT_DUR = 0.42;

const WORK_STARTS = [
  WRITE_START,
  REVEAL_START,
  SEP_START - 1.3, // already visible on stage from f178
  FLY_START - 0.55,
  ORBIT_START - 0.8, // strokes already alive in orbit on entry
];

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
  const bandOf = (w: number): [number, number] => {
    const work = WORK_SOURCES[w].staging;
    const half = work.fitW / 2;
    const top = cellTops(WORK_SOURCES.length)[w];
    return [top + work.anchor[1] - half, top + work.anchor[1] + half];
  };
  const packs = buildData();
  const doneOf = (w: number): number => {
    const pack = packs[w];
    const n = Math.max(1, pack?.strokes.length ?? 1);
    switch (pack?.src.staging.motion) {
      case "write":
        return WRITE_END;
      case "reveal":
        return REVEAL_START + (n - 1) * REVEAL_STAGGER + REVEAL_DUR;
      case "separate":
        return SCENE_C_SLOTS.sepEnd;
      case "drift":
        return FLOURISH_TO;
      case "orbit":
        return ORBIT_START + (n - 1) * ORBIT_STAGGER + ORBIT_DUR;
      default:
        return SCENE_LEN;
    }
  };
  const holds: Record<string, number> = {};
  for (let w = 0; w < WORK_SOURCES.length; w++) {
    const [top, bottom] = bandOf(w);
    holds[WORK_SOURCES[w].title] = holdOf(doneOf(w), top, bottom);
  }
  return holds;
})();

interface WriteStep {
  index: number;
  order: number;
  step: number;
  start: number;
  dur: number;
}

function buildWriteSchedule(
  roles: StrokeRoleInfo[],
  k: number,
): WriteStep[] {
  const order = roles
    .map((r, i) => ({ i, r }))
    .sort((a, b) => a.r.order - b.r.order || a.r.step - b.r.step);
  const travel = order.reduce((sum, { r }) => sum + r.length * k, 0);
  const budget = Math.max(0.2, WRITE_END - WRITE_START);
  const speed = travel / Math.max(0.05, budget - (order.length - 1) * BRUSH_GAP);
  const steps: WriteStep[] = [];
  let t = WRITE_START;
  for (const { i, r } of order) {
    const dur = Math.max(0.025, (r.length * k) / speed);
    steps.push({ index: i, order: r.order, step: r.step, start: t, dur });
    t += dur + BRUSH_GAP;
  }
  return steps;
}

// ---------------------------------------------------------------------------
// 01 墨帖 — SHEET. Full-bleed copybook spread (zero dark bottom-left void).
// ---------------------------------------------------------------------------

const SheetCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const G = SHEET_GROUND;
  const roles = deriveFudeRoles(pack.strokes);
  const schedule = buildWriteSchedule(roles.roles, pack.displayFit.k);

  const progress = (i: number): number => {
    const s = schedule.find((x) => x.index === i);
    if (!s) return 1;
    return easeInOutCubic(seg(rel, s.start, s.start + s.dur));
  };
  const isActiveStroke = (i: number): boolean => {
    const p = progress(i);
    return p > 0.01 && p < 0.99;
  };
  const writeEnd = schedule.length
    ? schedule[schedule.length - 1].start + schedule[schedule.length - 1].dur
    : WRITE_END;
  const sealStart = writeEnd + 0.02;
  const sealOp = clamp01(seg(rel, sealStart, sealStart + 0.04));
  const sealScale =
    1.65 - 0.65 * easeOutBack(clamp01(seg(rel, sealStart, sealStart + 0.11)));

  // Oversized full-bleed paper sheet covering the entire 620x468 band edge-to-edge.
  const sheetW = 760;
  const sheetH = 540;
  const sx = WIN_W / 2 - sheetW / 2;
  const sy = PLATE_H / 2 - sheetH / 2;

  const rules: number[] = [];
  for (let y = 26; y < sheetH; y += 36) rules.push(y);

  const _charTop = pack.bbox[1] * pack.displayFit.k + pack.displayFit.ty - sy;
  const charBot = pack.bbox[3] * pack.displayFit.k + pack.displayFit.ty - sy;
  const charRight = pack.bbox[2] * pack.displayFit.k + pack.displayFit.tx - sx;

  const orderDone = new Map<number, boolean>();
  roles.roles.forEach((r, i) => {
    const done = progress(i) > 0.02;
    orderDone.set(r.order, (orderDone.get(r.order) ?? true) && done);
  });
  const orders = [...orderDone.keys()].sort((a, b) => a - b);
  const scoreX = 128;
  const tickTop = 186;
  const tickBot = sheetH - 58;
  const marginTicks = orders.map((order, k) => ({
    key: order,
    x: scoreX,
    y: tickTop + ((tickBot - tickTop) * k) / Math.max(1, orders.length - 1),
    order,
    done: orderDone.get(order) ?? false,
  }));

  // Live strokes: highlight the stroke currently being laid down in subtle ink+vermilion
  // while completed strokes lock into crisp sumi ink.
  const styledStrokes = pack.ink.map((s, i) =>
    isActiveStroke(i) ? pack.accentInk[i] : s,
  );

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: sx,
          top: sy,
          width: sheetW,
          height: sheetH,
          transform: "rotate(-2.2deg)",
          transformOrigin: "50% 50%",
          background: `linear-gradient(118deg, ${G.paperHi} 0%, ${G.paper} 50%, ${G.paperLo} 100%)`,
        }}
      >
        {/* Horizontal copybook guide lines bleeding past both edges */}
        {rules.map((y) => (
          <div
            key={y}
            style={{
              position: "absolute",
              left: 0,
              top: y,
              width: sheetW,
              height: 1,
              background: G.rule,
              opacity: 0.78,
            }}
          />
        ))}
        {/* Writing column vertical rules */}
        {[296, 616].map((x) => (
          <div
            key={x}
            style={{
              position: "absolute",
              left: x,
              top: 0,
              width: 1,
              height: sheetH,
              background: G.rule,
              opacity: 0.9,
            }}
          />
        ))}
        {/* Vermilion margin rule */}
        <div
          style={{
            position: "absolute",
            left: 102,
            top: 0,
            width: 2,
            height: sheetH,
            background: TOKENS.accent,
            opacity: 0.55,
          }}
        />
        {/* The character, written stroke-by-stroke in derived 12-stroke order */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: pack.comp.width,
            height: pack.comp.height,
            transform: `translate(${(-sx).toFixed(2)}px,${(-sy).toFixed(2)}px) ${pack.displayFit.css}`,
            transformOrigin: "0 0",
          }}
        >
          <StrokeField
            comp={pack.comp}
            strokes={styledStrokes}
            poseT={pack.poseT}
            strokeMask={(s, i) =>
              brushRevealMask(s, roles.roles[i].axis, progress(i))
            }
            strokeTransform={(s, i) => {
              const p = progress(i);
              if (p >= 0.999) return "";
              const inv = 1 - p;
              return transformAbout(s.center, 0, -14 * inv, 0, 1 + 0.06 * inv);
            }}
          />
        </div>
        {/* 筆順 score column (sharp editorial hairlines, zero rounded dots) */}
        {marginTicks.map((m) => (
          <div key={m.key}>
            <div
              style={{
                position: "absolute",
                left: m.x - 10,
                top: m.y,
                width: m.done ? 12 : 6,
                height: 2,
                background: m.done ? TOKENS.accent : G.score,
                opacity: m.done ? 0.85 : 0.35,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: m.x + 8,
                top: m.y - 8,
                fontFamily: TYPE.uiFont,
                fontSize: 13,
                fontWeight: m.done ? 700 : 400,
                letterSpacing: 1,
                color: m.done ? "#2b251e" : G.score,
                opacity: m.done ? 0.92 : 0.32,
              }}
            >
              {String(m.order).padStart(2, "0")}
            </div>
          </div>
        ))}
        {/* Sharp vermilion seal stamped after final stroke */}
        {sealOp > 0.001 && (
          <div
            style={{
              position: "absolute",
              left: Math.min(sheetW - 96, charRight - 24),
              top: Math.min(sheetH - 84, charBot - 16),
              width: 30,
              height: 30,
              background: TOKENS.accent,
              opacity: sealOp * 0.94,
              transform: `scale(${sealScale.toFixed(3)})`,
              transformOrigin: "50% 50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#f6efdf",
              fontFamily: TYPE.uiFont,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            筆
          </div>
        )}
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// 02 夢 — REVEAL. Full-bleed monumental mincho brush reveal bleeding right.
// ---------------------------------------------------------------------------

const RevealCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const work = pack.src.staging;
  const dir = work.revealDir ?? "tl-br";
  const sorted = pack.strokes
    .map((s, i) => ({ i, y: s.center[1], x: s.center[0] }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const rank = new Map(sorted.map((e, r) => [e.i, r] as const));
  const accentIdx = sorted[sorted.length - 1]?.i ?? 0;

  const progress = (i: number): number =>
    easeInOutCubic(
      seg(
        rel,
        REVEAL_START + (rank.get(i) ?? 0) * REVEAL_STAGGER,
        REVEAL_START + (rank.get(i) ?? 0) * REVEAL_STAGGER + REVEAL_DUR,
      ),
    );

  const axisFor = (b: [number, number, number, number]) => {
    const [x0, y0, x1, y1] = b;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    switch (dir) {
      case "tr-bl":
        return {
          start: [x1, y0] as [number, number],
          end: [x0, y1] as [number, number],
        };
      case "left-right":
        return {
          start: [x0, my] as [number, number],
          end: [x1, my] as [number, number],
        };
      case "top-bottom":
        return {
          start: [mx, y0] as [number, number],
          end: [mx, y1] as [number, number],
        };
      default:
        return {
          start: [x0, y0] as [number, number],
          end: [x1, y1] as [number, number],
        };
    }
  };

  // Single-stroke vermilion accent on the final sweeping mincho radical.
  const mixedStrokes = pack.ink.map((s, i) =>
    i === accentIdx ? pack.accentInk[i] : s,
  );

  return (
    <>
      {/* Diagonal daylight archival paper surface */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(128deg, #f0e8d9 0%, #e5dcc9 55%, #d6cab3 100%)",
        }}
      />
      {/* Fine vertical registration lines (bleeding top-to-bottom) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `repeating-linear-gradient(to bottom, transparent 0 38px, ${work.ruleInk} 38px 39px)`,
          opacity: 0.14,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 88,
          top: 0,
          width: 1,
          height: PLATE_H,
          background: work.ruleInk,
          opacity: 0.28,
        }}
      />
      {/* Subtle architectural ghost impression so the full glyph geometry reads immediately */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: pack.comp.width,
          height: pack.comp.height,
          transform: `translate(18px, 10px) ${pack.displayFit.css}`,
          transformOrigin: "0 0",
          opacity: 0.065,
        }}
      >
        <StrokeField comp={pack.comp} strokes={pack.ink} poseT={pack.poseT} />
      </div>
      {/* Hero monumental mincho strokes bleeding intentionally off the right edge */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: pack.comp.width,
          height: pack.comp.height,
          transform: pack.displayFit.css,
          transformOrigin: "0 0",
        }}
      >
        <StrokeField
          comp={pack.comp}
          strokes={mixedStrokes}
          poseT={pack.poseT}
          strokeMask={(s, i) =>
            brushRevealMask(s, axisFor(s.bbox), progress(i))
          }
          strokeTransform={(s, i) => {
            const p = progress(i);
            if (p >= 0.999) return "";
            const inv = 1 - p;
            const r = (rank.get(i) ?? 0) % 2 === 0 ? 1 : -1;
            return transformAbout(
              s.center,
              18 * inv,
              -22 * inv,
              r * 3.5 * inv,
              1 + 0.08 * inv,
            );
          }}
        />
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// 03 深解 — STAGE. Monumental dark studio with 3-depth structural separation.
// ---------------------------------------------------------------------------

const StageCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const G = STAGE_GROUND;
  const horizonY = Math.round((G.horizon / CELL_H) * PLATE_H);

  const partSep = (k: number): number =>
    easeInOutCubic(
      seg(rel, SEP_START + k * SEP_STEP, SEP_START + SEP_DUR + k * SEP_STEP),
    );

  const push = easeOutCubic(
    seg(rel, SEP_START - 0.25, SCENE_C_SLOTS.sepEnd + 0.22),
  );
  const zoom = 1 + 0.065 * push;

  const assembly = () => (
    <div
      style={{
        position: "absolute",
        inset: 0,
        perspective: "1400px",
        perspectiveOrigin: "44% 26%",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transformStyle: "preserve-3d",
          transform: `scale(${zoom.toFixed(4)})`,
          transformOrigin: `${DISPLAY_FIT.stage.anchor[0]}px ${DISPLAY_FIT.stage.anchor[1]}px`,
        }}
      >
        {pack.parts.map((part, pi) => {
          const members = pack.partStrokes[pi] ?? [];
          const sep = partSep(pi);
          const spec = STAGE_PARTS[pi];
          const amp = 1.38;
          const [pcx, pcy] = pack.partCenters[pi] ?? [0, 0];
          const move =
            `translate(${pcx.toFixed(2)}px,${pcy.toFixed(2)}px)` +
            ` translate(${(spec.dx * amp * sep).toFixed(2)}px,${(spec.dy * amp * sep).toFixed(2)}px)` +
            ` rotate(${(spec.rot * 1.25 * sep).toFixed(2)}deg)` +
            ` scale(${(1 + (spec.scale - 1) * 1.25 * sep).toFixed(4)})` +
            ` translate(${(-pcx).toFixed(2)}px,${(-pcy).toFixed(2)}px)`;
          return (
            <div
              key={part.place}
              style={{
                position: "absolute",
                inset: 0,
                transform: move,
                transformOrigin: "0 0",
                filter: `brightness(${(1 - 0.24 * sep).toFixed(3)}) blur(${(spec.blur * sep).toFixed(2)}px)`,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: pack.comp.width,
                  height: pack.comp.height,
                  transform: pack.displayFit.css,
                  transformOrigin: "0 0",
                }}
              >
                <StrokeField
                  comp={pack.comp}
                  strokes={members}
                  poseT={pack.poseT}
                  strokeTransform={(s, i) => {
                    const m = members.length;
                    const lead = (i / Math.max(1, m - 1)) * 0.1;
                    const sepI = easeInOutCubic(
                      seg(
                        rel,
                        SEP_START + pi * SEP_STEP + lead,
                        SEP_START + SEP_DUR + pi * SEP_STEP + lead,
                      ),
                    );
                    const lag = sep - sepI;
                    if (Math.abs(lag) <= 0.002) return "";
                    const k = pack.displayFit.k;
                    return transformAbout(
                      s.center,
                      (spec.dx * 0.34 * lag) / k,
                      (spec.dy * 0.34 * lag) / k,
                      spec.rot * 0.3 * lag,
                      1,
                    );
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* Volumetric directional studio glow */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(125% 75% at 16% 6%, rgba(146,174,230,0.22) 0%, rgba(29,78,216,0.06) 38%, rgba(0,0,0,0) 68%)`,
        }}
      />
      {/* Studio floor */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: horizonY,
          width: WIN_W,
          height: PLATE_H - horizonY,
          background: `linear-gradient(to bottom, ${G.floorFar} 0%, ${G.floorNear} 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: horizonY,
          width: WIN_W,
          height: PLATE_H - horizonY,
          background:
            "radial-gradient(70% 48% at 50% 4%, rgba(164,186,232,0.16) 0%, rgba(0,0,0,0) 76%)",
        }}
      />
      {/* Horizon keyline */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: horizonY - 0.5,
          width: WIN_W,
          height: 1,
          background: "rgba(186,204,240,0.22)",
        }}
      />
      {/* Floor reflection */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          WebkitMaskImage: `linear-gradient(to bottom, rgba(0,0,0,0) ${horizonY - 2}px, rgba(0,0,0,0.75) ${horizonY + 14}px, rgba(0,0,0,0) ${horizonY + 86}px)`,
          maskImage: `linear-gradient(to bottom, rgba(0,0,0,0) ${horizonY - 2}px, rgba(0,0,0,0.75) ${horizonY + 14}px, rgba(0,0,0,0) ${horizonY + 86}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformOrigin: `50% ${horizonY}px`,
            transform: "scaleY(-1)",
            opacity: 0.08,
            filter: "blur(3px)",
          }}
        >
          {assembly()}
        </div>
      </div>
      {/* Monumental 3-depth structural assembly */}
      {assembly()}
    </>
  );
};

// ---------------------------------------------------------------------------
// 04 飛白 — FIELD. Full-bleed dusk horizon with vermilion escaping flourish.
// ---------------------------------------------------------------------------

const FieldCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const G = FIELD_GROUND;
  const F = FIELD_FLIGHT;
  const S = FIELD_SHADOW;
  const horizonY = Math.round((G.horizon / CELL_H) * PLATE_H);

  const groupOf = (i: number): number => {
    const y = pack.strokes[i].center[1];
    const t = (y - pack.bbox[1]) / Math.max(1, pack.bbox[3] - pack.bbox[1]);
    return t < 0.34 ? 0 : t < 0.68 ? 1 : 2;
  };

  const travel = (i: number): { dx: number; dy: number } => {
    const b = pack.bbox;
    const w = Math.max(1, b[2] - b[0]);
    const h = Math.max(1, b[3] - b[1]);
    const c = pack.strokes[i].center;
    const nx = (c[0] - (b[0] + b[2]) / 2) / (w / 2);
    const ny = (c[1] - (b[1] + b[3]) / 2) / (h / 2);
    const dist = F.travel * 1.18 * (0.62 + 0.38 * Math.abs(ny));
    return {
      dx: -0.92 * dist + nx * 0.32 * dist,
      dy: 0.28 * dist + ny * 0.24 * dist,
    };
  };

  const arrivalStart = (i: number): number =>
    FLY_START + 0.01 + groupOf(i) * F.groupBeat + (i % 4) * 0.006;

  const arrival = (i: number, at: number): number =>
    easeOutCubic(
      clamp01(seg(at, arrivalStart(i), arrivalStart(i) + F.arrival)),
    );

  // Bottom-right dot breaks away across the right edge in crisp vermilion.
  const bottomBand = pack.bbox[3] - 0.12 * (pack.bbox[3] - pack.bbox[1]);
  const bottomIdx = pack.strokes
    .map((s, i) => ({ i, s }))
    .filter((e) => e.s.bbox[3] >= bottomBand)
    .sort((a, b) => b.s.center[0] - a.s.center[0])[0]?.i;

  const mixedStrokes = pack.ink.map((s, i) =>
    i === bottomIdx ? pack.accentInk[i] : s,
  );

  const strokeTransformAt = (
    s: StrokeItem,
    i: number,
    at: number,
  ): string => {
    const p = arrival(i, at);
    const inv = 1 - p;
    const isFlourish = i === bottomIdx;
    let dx = 0;
    let dy = 0;
    let rot = 0;
    if (isFlourish) {
      const fl = easeInOutCubic(seg(at, FLOURISH_FROM, FLOURISH_TO));
      dx += (F.flourishDx * 1.35) * fl;
      dy += (F.flourishDy * 1.35) * fl;
      rot += 24 * fl;
    }
    if (inv > 0.001) {
      const tv = travel(i);
      dx += tv.dx * inv;
      dy += tv.dy * inv;
      rot += (i % 2 === 0 ? 1 : -1) * 11 * inv;
    }
    const rest = easeOutCubic(
      seg(at, arrivalStart(i) + F.arrival, arrivalStart(i) + F.arrival + 0.75),
    );
    if (rest > 0.001) {
      const tv = travel(i);
      dx -= tv.dx * 0.06 * rest;
      dy -= tv.dy * 0.06 * rest;
    }
    if (dx === 0 && dy === 0 && rot === 0) return "";
    return transformAbout(s.center, dx, dy, rot, 1 - 0.04 * inv);
  };

  const field = (at: number, opacity: number, blur: number) => (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: pack.comp.width,
        height: pack.comp.height,
        transform: pack.displayFit.css,
        transformOrigin: "0 0",
        opacity,
        filter: blur > 0 ? `blur(${blur}px)` : undefined,
      }}
    >
      <StrokeField
        comp={pack.comp}
        strokes={mixedStrokes}
        poseT={pack.poseT}
        // Subtle wind-borne anticipation ghost right before arrival so the
        // plate already feels kinetically charged as it scrolls into view.
        strokeOpacity={(_s, i) => {
          const arr = arrival(i, at);
          const pre = clamp01(seg(at, FLY_START - 0.65, FLY_START)) * 0.2;
          return Math.max(pre, clamp01(arr / 0.3));
        }}
        strokeTransform={(s, i) => strokeTransformAt(s, i, at)}
      />
    </div>
  );

  const yTop = pack.bbox[1] * pack.displayFit.k + pack.displayFit.ty;
  const yBot = pack.bbox[3] * pack.displayFit.k + pack.displayFit.ty;
  const shadowX = S.shear * yBot;
  const shadowY = horizonY + 8 - S.squash * yTop;
  const shadowShear = (-Math.atan(S.shear) * 180) / Math.PI;

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIN_W,
          height: horizonY,
          background: `linear-gradient(to bottom, ${G.skyTop} 0%, ${G.skyLow} 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: horizonY,
          width: WIN_W,
          height: PLATE_H - horizonY,
          background: `linear-gradient(to bottom, ${G.groundFar} 0%, ${G.groundNear} 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -140,
          top: horizonY - 88,
          width: 580,
          height: 210,
          background: `radial-gradient(closest-side, ${G.sun} 0%, ${G.sunGlow} 42%, rgba(0,0,0,0) 76%)`,
        }}
      />
      {/* Ground cast shadow */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIN_W,
          height: PLATE_H,
          transformOrigin: "0 0",
          transform: `translate(${shadowX.toFixed(2)}px,${shadowY.toFixed(2)}px) scaleY(${S.squash}) skewX(${shadowShear.toFixed(3)}deg)`,
          opacity: S.opacity,
          filter: `blur(${S.blur}px)`,
        }}
      >
        {field(rel, 1, 0)}
      </div>
      {/* Directional slipstream echoes */}
      {field(rel - 0.1, 0.14, 6)}
      {field(rel - 0.045, 0.28, 3)}
      {field(rel, 1, 0)}
    </>
  );
};

// ---------------------------------------------------------------------------
// 05 龍 — ORBIT. Dense 22-stroke gothic orbital convergence before B26.0 cut.
// ---------------------------------------------------------------------------

const OrbitCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const work = pack.src.staging;
  const O = work.orbit ?? { radius: 150, spin: 1.7, arrive: 0.36 };
  const k = Math.max(0.0001, pack.displayFit.k);
  const b = pack.bbox;
  const bw = Math.max(1, b[2] - b[0]);
  const bh = Math.max(1, b[3] - b[1]);
  const ccx = (b[0] + b[2]) / 2;
  const ccy = (b[1] + b[3]) / 2;
  const R = (O.radius * 1.15) / k;

  const progress = (i: number): number =>
    easeInOutCubic(
      seg(
        rel,
        ORBIT_START + i * ORBIT_STAGGER,
        ORBIT_START + i * ORBIT_STAGGER + ORBIT_DUR,
      ),
    );

  // Subtle vermilion accent on two structural spine strokes of 龍.
  const n = pack.ink.length;
  const accentA = Math.floor(n * 0.22);
  const accentB = Math.floor(n * 0.72);
  const mixedStrokes = pack.ink.map((s, i) =>
    i === accentA || i === accentB ? pack.accentInk[i] : s,
  );

  const [ax, ay] = DISPLAY_FIT.orbit.anchor;

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(115% 88% at 28% 18%, rgba(232,228,216,0.12) 0%, rgba(14,17,24,0) 58%)",
        }}
      />
      {/* Edge-cut SVG orbital rings (zero CSS borderRadius) */}
      <svg
        width={WIN_W}
        height={PLATE_H}
        viewBox={`0 0 ${WIN_W} ${PLATE_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {[86, 152, 224, 304].map((r, i) => (
          <circle
            key={r}
            cx={ax}
            cy={ay}
            r={r}
            fill="none"
            stroke={work.ruleInk}
            strokeWidth={1}
            opacity={0.32 - i * 0.06}
          />
        ))}
        <line
          x1={0}
          y1={ay}
          x2={WIN_W}
          y2={ay}
          stroke={work.ruleInk}
          strokeWidth={1}
          opacity={0.16}
        />
        <line
          x1={ax}
          y1={0}
          x2={ax}
          y2={PLATE_H}
          stroke={work.ruleInk}
          strokeWidth={1}
          opacity={0.16}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: pack.comp.width,
          height: pack.comp.height,
          transform: pack.displayFit.css,
          transformOrigin: "0 0",
        }}
      >
        <StrokeField
          comp={pack.comp}
          strokes={mixedStrokes}
          poseT={pack.poseT}
          // Strokes are already visibly suspended in live orbital motion as
          // Plate 05 rises into view, then snap-lock at ORBIT_START.
          strokeOpacity={(_s, i) => 0.78 + 0.22 * progress(i)}
          strokeTransform={(s, i) => {
            const p = progress(i);
            if (p >= 0.999) return "";
            const inv = 1 - p;
            const nx = (s.center[0] - ccx) / (bw / 2);
            const ny = (s.center[1] - ccy) / (bh / 2);
            const preDrift = Math.min(0, rel - ORBIT_START) * 0.55;
            const ang = i * 2.399 + nx * 0.7 + ny * 0.4 + preDrift * inv;
            const rr = R * (0.48 + 0.52 * Math.abs(ny));
            const ox =
              Math.cos(ang) * rr * inv + Math.sin(ang * 0.7) * R * 0.2 * inv;
            const oy = Math.sin(ang) * rr * inv - R * 0.12 * inv;
            const spin = (i % 2 === 0 ? 1 : -1) * O.spin * 20 * inv;
            return transformAbout(s.center, ox, oy, spin, 1 + 0.06 * inv);
          }}
        />
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// Companion edge-bleed plate (00 舞 / 06 響) — real Restro radial wave motion.
// ---------------------------------------------------------------------------

const CompanionCell: React.FC<{ pack: CompanionPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const b = pack.bbox;
  const ccx = (b[0] + b[2]) / 2;
  const ccy = (b[1] + b[3]) / 2;
  const k = Math.max(0.0001, pack.fit.k);
  const amp = 26 / k;

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            pack.spec.id === "tail"
              ? "radial-gradient(120% 85% at 68% 24%, rgba(229,21,21,0.14) 0%, rgba(23,17,20,0) 64%)"
              : "radial-gradient(120% 85% at 32% 76%, rgba(160,180,220,0.12) 0%, rgba(18,21,29,0) 64%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: pack.comp.width,
          height: pack.comp.height,
          transform: pack.fit.css,
          transformOrigin: "0 0",
        }}
      >
        <StrokeField
          comp={pack.comp}
          strokes={pack.ink}
          poseT={pack.poseT}
          strokeTransform={(s, i) => {
            const dx0 = s.center[0] - ccx;
            const dy0 = s.center[1] - ccy;
            const dist = Math.max(1, Math.hypot(dx0, dy0));
            const phase = rel * 3.2 - i * 0.34;
            const wave = Math.sin(phase);
            const push = (0.35 + 0.65 * Math.abs(wave)) * amp;
            const ux = dx0 / dist;
            const uy = dy0 / dist;
            return transformAbout(
              s.center,
              ux * push * wave,
              uy * push * 0.6 * wave,
              wave * 5.5,
              1 + 0.03 * wave,
            );
          }}
        />
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// Minimal borderless editorial corner stamp (zero Web card header bar).
// ---------------------------------------------------------------------------

const PlateStamp: React.FC<{
  titleInk: string;
  indexLabel: string;
  title: string;
  op: number;
  topPx?: number;
}> = ({ titleInk, indexLabel, title, op, topPx = 18 }) => {
  if (op <= 0.01) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 20,
        top: topPx,
        display: "flex",
        alignItems: "center",
        gap: 10,
        opacity: op,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: 2,
          height: 18,
          background: TOKENS.accent,
        }}
      />
      <span
        style={{
          fontFamily: TYPE.uiFont,
          fontSize: TYPE.scale.meta,
          fontWeight: TYPE.uiBold,
          letterSpacing: 2.2,
          color: titleInk,
          opacity: 0.72,
        }}
      >
        {indexLabel}
      </span>
      <span
        style={{
          fontFamily: TYPE.uiFont,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: 2.5,
          color: titleInk,
        }}
      >
        {title}
      </span>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Scene C entry component.
// ---------------------------------------------------------------------------

export const SceneC: React.FC<{ t: number; leadIn?: number }> = ({
  t,
  leadIn,
}) => {
  // Exact 43-beat hard window: mounts at B16.0 (f178) and unmounts cleanly at
  // B26.0 (f290) with zero fade-in and zero fade-out.
  if (t < T0 || t >= T1) return null;

  const works = buildData();
  const companions = buildCompanions();
  const rel = t - T0 + (leadIn ?? 0);
  const sy = sceneCScroll(rel);
  const tops = cellTops(works.length);

  const stampOp = (w: number): number => {
    const work = works[w].src.staging;
    const half = work.fitW / 2;
    const top = tops[w] + work.anchor[1] - half - sy;
    const bot = tops[w] + work.anchor[1] + half - sy;
    const vis = Math.max(0, Math.min(WIN_H, bot) - Math.max(0, top));
    const frac = vis / Math.max(1, work.fitW);
    const started = clamp01((rel - (WORK_STARTS[w] ?? 0)) / 0.25);
    return clamp01((frac - 0.08) / 0.28) * started;
  };

  const crownTop = -PITCH;
  const tailTop = works.length * PITCH;
  const showCrown =
    companions.crown && crownTop - sy < WIN_H && crownTop + PLATE_H - sy > 0;
  const showTail =
    companions.tail && tailTop - sy < WIN_H && tailTop + PLATE_H - sy > 0;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1,
        pointerEvents: "none",
      }}
    >
      {/* Full-bleed dark editorial seam backing across x=[460,1080], y=[0,1080] */}
      <div
        style={{
          position: "absolute",
          left: WIN_X,
          top: WIN_Y,
          width: WIN_W,
          height: WIN_H,
          background: "#0a0a0d",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: -sy,
            width: WIN_W,
            height: stripHeight(works.length) + PITCH,
          }}
        >
          {showCrown && companions.crown && (
            <div
              style={{
                position: "absolute",
                left: 0,
                top: crownTop,
                width: WIN_W,
                height: PLATE_H,
                overflow: "hidden",
                background: companions.crown.spec.base,
              }}
            >
              <CompanionCell pack={companions.crown} rel={rel} />
            </div>
          )}

          {works.map((pack, w) => {
            const work = pack.src.staging;
            const plateTop = tops[w];
            if (plateTop - sy >= WIN_H || plateTop + PLATE_H - sy <= 0) {
              return null;
            }
            // Plate 01 enters edge-cut at y = -85, so seat its corner stamp
            // inside the visible upper-left paper margin at y = 104.
            const stampTop = w === 0 ? 104 : 18;
            const stampInk = w === 0 ? "#241f1a" : work.titleInk;
            return (
              <div
                key={w}
                style={{
                  position: "absolute",
                  left: 0,
                  top: plateTop,
                  width: WIN_W,
                  height: PLATE_H,
                  overflow: "hidden",
                  background: work.base,
                }}
              >
                {work.ground === "sheet" && (
                  <SheetCell pack={pack} rel={rel} />
                )}
                {work.ground === "stage" && (
                  <StageCell pack={pack} rel={rel} />
                )}
                {work.ground === "field" && (
                  <FieldCell pack={pack} rel={rel} />
                )}
                {work.ground === "reveal" && (
                  <RevealCell pack={pack} rel={rel} />
                )}
                {work.ground === "orbit" && (
                  <OrbitCell pack={pack} rel={rel} />
                )}
                <PlateStamp
                  titleInk={stampInk}
                  indexLabel={String(w + 1).padStart(2, "0")}
                  title={pack.src.title}
                  op={stampOp(w)}
                  topPx={stampTop}
                />
              </div>
            );
          })}

          {showTail && companions.tail && (
            <div
              style={{
                position: "absolute",
                left: 0,
                top: tailTop,
                width: WIN_W,
                height: PLATE_H,
                overflow: "hidden",
                background: companions.tail.spec.base,
              }}
            >
              <CompanionCell pack={companions.tail} rel={rel} />
              <PlateStamp
                titleInk={companions.tail.spec.titleInk}
                indexLabel={companions.tail.spec.indexLabel}
                title={companions.tail.spec.title}
                op={clamp01((WIN_H - (tailTop - sy)) / 60)}
                topPx={14}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
