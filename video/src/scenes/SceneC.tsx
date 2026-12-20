import React from "react";
import { GRID, TOKENS, TYPE } from "../design/tokens.ts";
import { CUT_BEATS, SEC_PER_BEAT } from "../design/timeScore.ts";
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
import type { CompSpec } from "../../../pv/model/types.ts";
import {
  FIELD_FLIGHT,
  FIELD_GROUND,
  FIELD_SHADOW,
  FIELD_WORK,
  ORBIT_WORK,
  REVEAL_WORK,
  SCENE_C_CELL,
  SCENE_C_LABEL,
  SCENE_C_WALL,
  SHEET_GROUND,
  SHEET_WORK,
  STAGE_GROUND,
  STAGE_PARTS,
  STAGE_WORK,
  type SceneCWork,
} from "../design/sceneCworks.ts";

// Scene C [191,281) — the works gallery.
//
// A continuous RIBBON of landscape plates.
//
// SPEC §5 C: 「1ターン1作品1カードを廃止し、複数作品が同時に見える状態を
// 基本に、作品群を連続的・線形にスクロールする。個々の作例が固有の動きを
// 持ち、同時に見えている時間でそれらの表現を認識できる構成。作品ごとの拍
// 同期・中央で停止するページ送り・カードへの閉じ込めを前提にしない。」
//
// So the strip does not turn pages; it TRAVELS. Three works, each a
// 600×430 plate, stacked with a 470 pitch (a band of canvas between the
// plates), and the whole ribbon moves up through the stage window on ONE
// near-linear ramp. Two works are on screen at all times and all three
// overlap through most of the scene, so the gallery reads as a set of
// simultaneous pictures rather than a sequence of cards.
//
//   Work 01 「墨帖」 — SHEET. A copybook SPREAD lying askew on a dark desk:
//     the copy column is on the right page, the 筆順 score in the left
//     margin, and the character is written in the order a human writes it
//     (the plugin's FUDE S01..S13 numbering is an extraction index, not a
//     writing order), each stroke revealed along the direction the brush
//     travelled. Motion law: writing.
//
//   Work 02 「深解」 — STAGE. A dark room with a floor and a horizon. The
//     16 pieces are split into the character's own structural parts
//     (角 / 刀 / 牛), and each part sits at the depth of its place in the
//     writing order, so the character comes apart in the order it was
//     written. Motion law: separation in depth.
//
//   Work 03 「飛白」 — FIELD. An open dusk field with a light direction.
//     A THIRD character, decomposed by the real Restro plugin in After
//     Effects (verification/rec-newmat). The official brand `Logo` comp is
//     NOT used here: the lockup is chrome, and the brand emblem must not
//     be shown as a restored-brush-stroke artwork. The strokes arrive as
//     independent objects in flight and one of them leaves the character.
//     Motion law: free movement.
//
// The scroll is NOT on the 128 BPM beat grid. A page turn is a beat
// gesture; this scene is not a page turn. The travel is one continuous
// ramp from rel 0 to rel 3.75, and the only other motion in the scene is
// each work's own law — writing, separation, flight.

const T0 = 191 / 24;
const T1 = 281 / 24;

/** the stage window (SPEC's right zone) */
const WIN_X = 480;
const WIN_Y = 60;
const WIN_W = SCENE_C_CELL.w;
const WIN_H = 960;

/** the ribbon's plates */
const CELL_H = SCENE_C_CELL.h;
const PITCH = SCENE_C_CELL.pitch;
/**
 * The ribbon's plate positions.
 *
 * The ribbon's length follows the works it actually has: the material
 * comes from the dump, and a work whose decomposition is not in the
 * dump is not shown at all. The count is therefore a runtime value, and
 * the plates are derived from it rather than fixed at three.
 */
const cellTops = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i * PITCH);
const stripHeight = (count: number): number =>
  Math.max(0, count - 1) * PITCH + CELL_H;

/** the scene's own length (rel seconds) */
const SCENE_LEN = 3.75;

/**
 * The ribbon's offset at the scene's open and at its close (screen px).
 *
 * At rel 0 the first plate sits in the upper half of the stage with the
 * second already entering from the bottom; at rel 3.75 the second and third
 * plates are both whole in the window and the first has gone.
 *
 * The opening offset is -110 rather than a deeper -240: at -240 the top
 * 240 units of the stage stood empty for the first second and a half of
 * the scene, which read as an unfilled panel rather than as a gallery
 * wall. At -110 the stage is filled from the first frame, the copybook
 * sheet stands in the upper half, and the dark room is already arriving
 * from the bottom. The travel is 650 units over the scene — about 173
 * units a second (a fifth of a plate a second: the ribbon must READ as
 * scrolling, and the independent review of r38 read the slower travel
 * as a frozen gallery).
 */
const SCROLL_FROM = -430;
const SCROLL_TO = 1560;

// ---------------------------------------------------------------------------
// The scroll
// ---------------------------------------------------------------------------

/** the fractions of the travel given to the ease at each end */
const RAMP_HEAD = 0.12;
const RAMP_TAIL = 0.12;

/**
 * The ribbon's travel, normalised to [0..1] over the scene.
 *
 * The scroll must not stop, so it cannot be `aepTravel` on its own — that
 * curve comes to rest at both ends, because it is a camera ARRIVING. What
 * the scroll takes from aepTravel is its HEAD and its TAIL: the film's own
 * acceleration out of rest and its own settling back into rest, which are
 * exactly the two short eases a continuous travel may have. Between them
 * the ribbon runs at a constant speed.
 *
 * the ramp is a position curve of x² (a constant acceleration from
 * rest), so `rampQuadratic` is used directly
 * is x²/2, and its tail is the same shape mirrored.
 */
function ribbonRamp(u: number): number {
  const x = clamp01(u);
  const h = RAMP_HEAD;
  const t = RAMP_TAIL;
  // the glide's speed, as a fraction of the whole travel
  const v = 1 / (1 - (h + t) / 2);
  if (x < h) return (v * rampQuadratic(x)) / h;
  if (x > 1 - t) return 1 - (v * rampQuadratic(1 - x)) / t;
  return v * (h / 2 + (x - h));
}

/** The ribbon's offset (screen px, measured up from the window's top). */
export function sceneCScroll(rel: number): number {
  const u = clamp01(rel / SCENE_LEN);
  return SCROLL_FROM + (SCROLL_TO - SCROLL_FROM) * ribbonRamp(u);
}

// ---------------------------------------------------------------------------
// Per-work material and staging.
// ---------------------------------------------------------------------------

interface WorkSource {
  comp: string;
  /** real-material fallbacks, tried in order when `comp` is absent */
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
    // 夢, mincho first: a brush-derived face beside the gothic 墨帖/深解.
    comp: "NEWMAT 夢 mincho",
    candidates: ["NEWMAT 夢 gothic", "NEWMAT 夢 mincho"],
    pattern: /^STROKE_/,
    poseT: 0.5,
    title: "夢",
    staging: REVEAL_WORK,
  },
  {
    // 解, the runs4 group of `bunkai` (indices 21..36) — 16 real plugin
    // pieces of the character, split further into its structural parts.
    comp: "bunkai",
    indices: [21, 36],
    poseT: 3,
    title: "深解",
    staging: STAGE_WORK,
  },
  {
    // 飛白 — 無, decomposed by the real Restro plugin in After Effects
    // (verification/rec-newmat). The official brand Logo comp is
    // deliberately NOT used here: the lockup is chrome, and the brand
    // emblem must not be presented as a restored-brush-stroke artwork.
    comp: "NEWMAT 無 mincho",
    candidates: [
      "NEWMAT 無 mincho",
      "NEWMAT 無 gothic",
      "NEWMAT 無",
    ],
    pattern: /^STROKE_/,
    poseT: 0.5,
    title: "飛白",
    staging: FIELD_WORK,
  },
  {
    // 龍, gothic: the densest decomposition in the NEWMAT2 set, so the
    // orbit assembly has enough independent strokes to read as a system.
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
  // A NEWMAT work whose decomposition is not in the dump is not shown at
  // all: the gallery never falls back to the brand Logo comp, and a
  // duplicate 解 group would present the same artwork twice.
  if (src.comp.startsWith("NEWMAT")) return null;
  throw new Error(`Scene C: material comp not found: ${src.comp}`);
}

/**
 * The works the ribbon can show with the material currently in the dump.
 * `has` lets a caller state which comps exist (the default is the real
 * dump), so the two-work fallback can be exercised without the dump.
 */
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
  screen: (p: [number, number]) => [number, number];
  ink: StrokeItem[];
  /** STAGE only: strokes grouped by structural part, each tinted for its depth */
  partStrokes: StrokeItem[][];
  /** STAGE only: the character's structural parts */
  parts: StructuralPart[];
  /** STAGE only: screen-space centre of each structural part */
  partCenters: [number, number][];
  /** character bbox in comp space */
  bbox: [number, number, number, number];
}

let cached: WorkPack[] | null = null;

function buildWork(src: WorkSource): WorkPack {
  const { comp, strokes } = compStrokes(src.comp, {
    pattern: src.pattern,
    indices: src.indices,
    poseT: src.poseT,
  });
  if (!strokes.length)
    throw new Error(`${src.comp} strokes not found for ${src.title}`);

  let minX = 1e9,
    minY = 1e9,
    maxX = -1e9,
    maxY = -1e9;
  for (const s of strokes)
    for (const [x, y] of s.points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const charW = Math.max(1, maxX - minX);
  const k = src.staging.fitW / charW;
  const tx = src.staging.anchor[0] - cx * k;
  const ty = src.staging.anchor[1] - cy * k;
  const fit: FitXform = {
    k,
    tx,
    ty,
    css: `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${k.toFixed(5)})`,
  };
  const screen = (p: [number, number]): [number, number] => [
    p[0] * k + tx,
    p[1] * k + ty,
  ];

  const ink = strokes.map((s) => {
    const shapes = cleanShapes(s.layer.shapes);
    recolorShapes(shapes, src.staging.ink);
    return { ...s, layer: { ...s.layer, shapes } };
  });

  // STAGE: the character's structural parts, each painted in the value of
  // its depth plane (the parts are the same ink on the sheet; the dark room
  // turns them into lit forms).
  const partStrokes: StrokeItem[][] = [];
  const parts: StructuralPart[] = [];
  const partCenters: [number, number][] = [];
  if (src.staging.ground === "stage") {
    parts.push(...splitKaiParts(strokes));
    for (const part of parts) {
      const pi = part.place === "left" ? 0 : part.place === "upper-right" ? 1 : 2;
      partStrokes[pi] = part.members.map((i) => {
        const s = strokes[i];
        const shapes = cleanShapes(s.layer.shapes);
        recolorShapes(shapes, STAGE_GROUND.partRGB[pi]);
        return { ...s, layer: { ...s.layer, shapes } };
      });
      let px = 0,
        py = 0;
      for (const i of part.members) {
        const c = screen(strokes[i].center);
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
    screen,
    ink,
    partStrokes,
    parts,
    partCenters,
    bbox: [minX, minY, maxX, maxY],
  };
}

function buildData(): WorkPack[] {
  if (cached) return cached;
  cached = sceneCWorkSources().map((s) => buildWork(s));
  return cached;
}

// transform string helpers (comp space, origin 0,0; rotate about stroke
// center then translate — same composition idiom as the other scenes)
function transformAbout(
  center: [number, number],
  dx: number,
  dy: number,
  rot = 0,
  scale = 1,
): string {
  const [cx, cy] = center;
  return (
    `translate(${dx}px,${dy}px)` +
    ` translate(${cx}px,${cy}px) rotate(${rot}deg) scale(${scale})` +
    ` translate(${-cx}px,${-cy}px)`
  );
}

// ---------------------------------------------------------------------------
// The clocks.
//
// Each work's own animation is timed to when that work is ON STAGE, not
// to a beat grid: the ribbon is always moving, so a work can begin its
// motion while the one above it is still finishing.
//
//   墨帖  the writing is already under way when the scene opens (it starts
//         before rel 0) and the last stroke lands at 0.90; the seal is
//         pressed right after. It is the first plate on screen, so it is
//         the first work to be read.
//   夢    the ink study reveals its strokes from 0.45 while the second
//         plate is still rising into the window.
//   深解  the parts leave the character from 1.55 to 2.15, once the third
//         plate's subject is whole in the window.
//   飛白  the strokes arrive from 2.30 and one stroke leaves the character
//         across the field before the last plate takes the stage.
//   龍    the orbit assembly runs from 2.95 to about 3.38, so the finished
//         glyph still has a readable hold before the hand-off to scene D.
// ---------------------------------------------------------------------------

// 墨帖 — the writing.
const WRITE_START = -0.32;
const WRITE_END = 0.9;
/** the beat between two strokes */
const BRUSH_GAP = 0.015;

// 夢 — the reveal.
const REVEAL_START = 0.45;
const REVEAL_STAGGER = 0.045;
const REVEAL_DUR = 0.24;

// 深解 — the separation.
const SEP_START = 1.55;
/** the delay between one part leaving and the next */
const SEP_STEP = 0.08;
/** how long one part takes to leave */
const SEP_DUR = 0.44;

// 飛白 — the arrivals.
const FLY_START = 2.3;

// 龍 — the orbit assembly.
const ORBIT_START = 2.95;
const ORBIT_STAGGER = 0.005;
const ORBIT_DUR = 0.32;

/**
 * When each work's own motion begins (rel seconds).
 *
 * The label waits for it: a plate whose subject has not started to move
 * is still an empty picture, and a label over an empty picture names
 * nothing. 墨帖 is already being written when the scene opens, and
 * 深解's character is already standing in the room (its -1 is "from the
 * first frame"), so only 飛白's label has to wait for its strokes to
 * come in.
 */
const WORK_STARTS = [
  WRITE_START,
  REVEAL_START,
  SEP_START - 0.4,
  FLY_START,
  ORBIT_START,
];

/**
 * The scene's timing contract.
 *
 * The old slots were the 128 BPM page-turn legs. There are no legs now:
 * the scene is one continuous travel, and these are the times the three
 * works' own motions run inside it.
 */
export const SCENE_C_SLOTS = {
  /** the scene's own length (rel seconds) */
  sceneLen: SCENE_LEN,
  /** the ribbon's offset at the scene's open */
  scrollFrom: SCROLL_FROM,
  /** the ribbon's offset at the scene's close */
  scrollTo: SCROLL_TO,
  /** each plate's top inside the ribbon (cell px) */
  cellTops: cellTops(sceneCWorkSources().length),
  /** a plate's height (cell px) */
  cellH: CELL_H,
  /** the distance from one plate's top to the next's (cell px) */
  pitch: PITCH,
  /** 墨帖 — the writing is already under way when the scene opens */
  writeStart: WRITE_START,
  /** the last stroke of 墨帖 is laid down */
  writeEnd: WRITE_END,
  /** 夢 — the first stroke begins to reveal */
  revealStart: REVEAL_START,
  /** 夢 — the last stroke has been revealed (24-stroke bound) */
  revealEnd: REVEAL_START + REVEAL_STAGGER * 24 + REVEAL_DUR,
  /** 深解 — the first part leaves the character */
  sepStart: SEP_START,
  /** the last part has left */
  sepEnd: SEP_START + SEP_DUR + SEP_STEP * 2,
  /** 飛白 — the first stroke begins to arrive */
  flyStart: FLY_START,
  /** the last stroke has landed */
  flyEnd:
    FLY_START + 0.01 + FIELD_FLIGHT.groupBeat * 2 + FIELD_FLIGHT.arrival,
  /** 飛白 — the departing stroke leaves */
  flourishFrom: FIELD_FLIGHT.flourishFrom,
  /** 飛白 — the departing stroke has gone */
  flourishTo: FIELD_FLIGHT.flourishTo,
  /** 龍 — the first stroke leaves the orbit */
  orbitStart: ORBIT_START,
  /** 龍 — the last stroke has landed (24-stroke bound) */
  orbitEnd: ORBIT_START + ORBIT_STAGGER * 24 + ORBIT_DUR,
};

/**
 * How long each finished work stays readable on stage — the hold the SPEC
 * asks for (SPEC §5 C: the finished form must not be on screen for only a
 * few frames).
 *
 * A ribbon plate does not need to be wholly inside the window to be read:
 * the works travel through a 960px window on a continuous scroll, so the
 * measure is the time the subject keeps at least 60% of its fitted height
 * inside that window after its own motion has finished.
 */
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
        Math.max(0, Math.min(WIN_H, subjectBottom - s) - Math.max(0, subjectTop - s)) /
        subjectH;
      if (vis >= 0.6) last = rel;
    }
    return Math.max(0, last - done);
  };
  const bandOf = (w: number): [number, number] => {
    const work = WORK_SOURCES[w].staging;
    // the characters are square to within a few percent, so the fitted
    // width is the fitted height; the subject's band is its own extent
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
        return FIELD_FLIGHT.flourishTo;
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

/**
 * The schedule is built from the derived writing order: every piece is
 * written for as long as the brush needs to travel its length, and the
 * next piece starts a beat later. Longer strokes therefore take longer —
 * the rhythm comes from the character, not from a fixed stagger. The
 * brush speed is derived from the slot so that the last stroke always
 * lands at WRITE_END and the finished sheet can be read.
 */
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
    const dur = Math.max(0.03, (r.length * k) / speed);
    steps.push({ index: i, order: r.order, step: r.step, start: t, dur });
    t += dur + BRUSH_GAP;
  }
  return steps;
}

// ---------------------------------------------------------------------------
// 墨帖 — SHEET. The copybook spread, lying askew on a desk.
// ---------------------------------------------------------------------------

const SheetCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const G = SHEET_GROUND;
  // The writing order is derived from the real stroke geometry, never
  // from the plugin's extraction index.
  const roles = deriveFudeRoles(pack.strokes);
  const schedule = buildWriteSchedule(roles.roles, pack.fit.k);
  const progress = (i: number): number => {
    const s = schedule.find((x) => x.index === i);
    if (!s) return 1;
    return easeInOutCubic(seg(rel, s.start, s.start + s.dur));
  };
  const writeEnd = schedule.length
    ? schedule[schedule.length - 1].start + schedule[schedule.length - 1].dur
    : 0;
  // the seal lands once the last stroke has been laid down
  const sealStart = writeEnd + 0.03;
  const sealOp = clamp01(seg(rel, sealStart, sealStart + 0.05));
  const sealScale =
    1.75 - 0.75 * easeOutBack(clamp01(seg(rel, sealStart, sealStart + 0.11)));

  // The sheet is an object on a desk, not a picture of a page: it lies
  // askew, it casts a shadow, and the desk shows past its corners. The
  // writing is inside the sheet's own plane, on the sheet's own rules.
  const sx = G.center[0] - G.width / 2;
  const sy = G.center[1] - G.height / 2;

  // the page's guide lines: they run to the sheet's edges, so the sheet
  // reads as a copybook and not as a card.
  const rules: number[] = [];
  for (let y = G.ruleTop; y < G.height; y += G.rulePitch) rules.push(y);

  // 筆順 margin: a score of the writing in the margin. One row per true
  // writing stroke (the 横折 counts once), filling in as the stroke is
  // laid down. The column spans the character's own height, so the margin
  // reads as the length of the writing rather than as decoration.
  const charTop = pack.bbox[1] * pack.fit.k + pack.fit.ty - sy;
  const charBot = pack.bbox[3] * pack.fit.k + pack.fit.ty - sy;
  const charLeft = pack.bbox[0] * pack.fit.k + pack.fit.tx - sx;
  const orderDone = new Map<number, boolean>();
  roles.roles.forEach((r, i) => {
    const done = progress(i) > 0.02;
    orderDone.set(r.order, (orderDone.get(r.order) ?? true) && done);
  });
  const orders = [...orderDone.keys()].sort((a, b) => a - b);
  const marginTicks = orders.map((order, k) => ({
    key: order,
    x: G.scoreX,
    y: charTop + ((charBot - charTop) * k) / Math.max(1, orders.length - 1),
    order,
    done: orderDone.get(order) ?? false,
  }));

  // the sheet is already on the desk when the scene opens, but it is
  // still settling: a small drop-and-right that finishes inside the
  // first half-second, so the gallery entrance has a landing instead of
  // reading as a cut to a card. The writing is under way throughout —
  // the brush does not wait for the paper.
  const settle = easeOutCubic(seg(rel, 0, 0.5));
  const settleDy = (1 - settle) * 22;
  const settleRot = (1 - settle) * 2.4;
  const settleScale = 0.982 + 0.018 * settle;

  return (
    <>
      {/* the desk the spread lies on */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(124% 96% at 44% 42%, ${G.deskLight} 0%, ${G.desk} 68%)`,
        }}
      />
      {/* the sheet */}
      <div
        style={{
          position: "absolute",
          left: sx,
          top: sy,
          width: G.width,
          height: G.height,
          transform: `translateY(${settleDy.toFixed(2)}px) rotate(${(G.tilt + settleRot).toFixed(2)}deg) scale(${settleScale.toFixed(4)})`,
          transformOrigin: "50% 50%",
          background: `linear-gradient(112deg, ${G.paperHi} 0%, ${G.paper} 46%, ${G.paperLo} 100%)`,
          boxShadow: G.shadow,
        }}
      >
        {/* the copybook's guide lines */}
        {rules.map((y) => (
          <div
            key={y}
            style={{
              position: "absolute",
              left: 0,
              top: y,
              width: G.width,
              height: 1,
              background: G.rule,
              opacity: 0.85,
            }}
          />
        ))}
        {/* the writing column's own rules (the right page of the spread) */}
        {G.columnX.map((x) => (
          <div
            key={x}
            style={{
              position: "absolute",
              left: x,
              top: 0,
              width: 1,
              height: G.height,
              background: G.rule,
              opacity: 0.95,
            }}
          />
        ))}
        {/* the vermilion margin rule of the copybook */}
        <div
          style={{
            position: "absolute",
            left: G.marginX,
            top: 0,
            width: 1.5,
            height: G.height,
            background: G.marginRule,
            opacity: 0.55,
          }}
        />
        {/* the character, written stroke by stroke */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: pack.comp.width,
            height: pack.comp.height,
            transform: `translate(${(-sx).toFixed(2)}px,${(-sy).toFixed(2)}px) ${pack.fit.css}`,
            transformOrigin: "0 0",
          }}
        >
          <StrokeField
            comp={pack.comp}
            strokes={pack.ink}
            poseT={pack.poseT}
            strokeMask={(s, i) =>
              brushRevealMask(s, roles.roles[i].axis, progress(i))
            }
            strokeTransform={(s, i) => {
              const p = progress(i);
              if (p >= 0.999) return "";
              // A stroke that has not been written yet sits a hair above
              // the paper, as if the brush were still on it.
              const inv = 1 - p;
              return transformAbout(s.center, 0, -10 * inv, 0, 1 + 0.05 * inv);
            }}
          />
        </div>
        {/* 筆順 margin: numbered ticks at the height each stroke was
            started, filling in as the writing proceeds */}
        {marginTicks.map((m) => (
          <div key={m.key}>
            <div
              style={{
                position: "absolute",
                left: m.x - 3,
                top: m.y - 3,
                width: 6,
                height: 6,
                borderRadius: "50%",
                border: `1px solid ${G.score}`,
                background: G.paper,
                opacity: m.done ? 0.9 : 0.25,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: m.x + 7,
                top: m.y - 7,
                fontFamily: TYPE.uiFont,
                fontSize: TYPE.scale.meta,
                letterSpacing: 0.5,
                color: G.score,
                opacity: m.done ? 0.95 : 0.2,
              }}
            >
              {String(m.order).padStart(2, "0")}
            </div>
          </div>
        ))}
        {/* vermilion seal, pressed after the last stroke */}
        {sealOp > 0.001 && (
          <div
            style={{
              position: "absolute",
              left: charLeft + 190,
              top: charBot + 2,
              width: 26,
              height: 26,
              borderRadius: 2,
              background: `rgb(${G.seal.map((v) => Math.round(v * 255)).join(",")})`,
              opacity: sealOp * 0.92,
              transform: `scale(${sealScale.toFixed(3)})`,
              transformOrigin: "50% 50%",
            }}
          />
        )}
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// 深解 — STAGE. The dark room and the separated structure.
// ---------------------------------------------------------------------------

const StageCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const G = STAGE_GROUND;
  // The parts come apart in the order the character is written: 角 (written
  // first) recedes first, 牛 (written last) comes forward last. The piece
  // ends on the separated structure — that IS the work.
  const partSep = (k: number): number =>
    easeInOutCubic(seg(rel, SEP_START + k * SEP_STEP, SEP_START + SEP_DUR + k * SEP_STEP));

  // The room does not drift. The camera makes ONE move — a slow push in on
  // the structure, timed to the separation — and then holds. A periodic
  // sway would read as the parts still travelling (r34) and the SPEC
  // forbids periodic drift as a default.
  const push = easeOutCubic(
    seg(rel, SEP_START - 0.24, SCENE_C_SLOTS.sepEnd + 0.2),
  );
  const zoom = 1 + 0.04 * push;

  const assembly = () => (
    <div
      style={{
        position: "absolute",
        inset: 0,
        perspective: "1500px",
        perspectiveOrigin: "45% 26%",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transformStyle: "preserve-3d",
          transform: `scale(${zoom.toFixed(4)})`,
          transformOrigin: `${pack.src.staging.anchor[0]}px ${pack.src.staging.anchor[1]}px`,
        }}
      >
        {pack.parts.map((part, pi) => {
          const members = pack.partStrokes[pi] ?? [];
          const sep = partSep(pi);
          const spec = STAGE_PARTS[pi];
          const [pcx, pcy] = pack.partCenters[pi] ?? [0, 0];
          const move =
            `translate(${pcx.toFixed(2)}px,${pcy.toFixed(2)}px)` +
            ` translate(${(spec.dx * sep).toFixed(2)}px,${(spec.dy * sep).toFixed(2)}px)` +
            ` rotate(${(spec.rot * sep).toFixed(2)}deg)` +
            ` scale(${(1 + (spec.scale - 1) * sep).toFixed(4)})` +
            ` translate(${(-pcx).toFixed(2)}px,${(-pcy).toFixed(2)}px)`;
          return (
            <div
              key={part.place}
              style={{
                position: "absolute",
                inset: 0,
                transform: move,
                transformOrigin: "0 0",
                filter: `brightness(${(1 - 0.28 * sep).toFixed(3)}) blur(${(spec.blur * sep).toFixed(2)}px)`,
              }}
            >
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
                  strokes={members}
                  poseT={pack.poseT}
                  strokeTransform={(s, i) => {
                    // The part is one plate, but the strokes inside it are
                    // not one body: each member answers the plate's
                    // separation with its own delay, so a group reads as
                    // pieces that come apart rather than as one slice
                    // that slides (r6 review). The 角/刀/牛 grouping itself
                    // is the real Restro output and is untouched — only
                    // the movement inside it changes.
                    const m = members.length;
                    const lead = (i / Math.max(1, m - 1)) * 0.09;
                    const sepI = easeInOutCubic(
                      seg(
                        rel,
                        SEP_START + pi * SEP_STEP + lead,
                        SEP_START + SEP_DUR + pi * SEP_STEP + lead,
                      ),
                    );
                    const lag = sep - sepI;
                    if (lag <= 0.002) return "";
                    const k = pack.fit.k;
                    return transformAbout(
                      s.center,
                      (spec.dx * 0.24 * lag) / k,
                      (spec.dy * 0.24 * lag) / k,
                      spec.rot * 0.24 * lag,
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

  const floorTop = G.horizon;
  return (
    <>
      {/* the room */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(120% 68% at 18% 4%, ${G.lamp} 0%, rgba(0,0,0,0) 62%)`,
        }}
      />
      {/* the floor, and the pool of light it catches */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: floorTop,
          width: WIN_W,
          height: CELL_H - floorTop,
          background: `linear-gradient(to bottom, ${G.floorFar} 0%, ${G.floorNear} 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: floorTop,
          width: WIN_W,
          height: CELL_H - floorTop,
          background: `radial-gradient(64% 42% at 46% 4%, rgba(154,172,212,0.12) 0%, rgba(0,0,0,0) 74%)`,
        }}
      />
      {/* the horizon */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: floorTop - 0.5,
          width: WIN_W,
          height: 1,
          background: "rgba(180,198,232,0.16)",
        }}
      />
      {/* the structure's reflection in the polished floor. The ghost is a
          narrow band just under the horizon: a reflection that filled the
          lower half of the plate read as an empty black plate rather than
          as a room (r6 review). */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          WebkitMaskImage: `linear-gradient(to bottom, rgba(0,0,0,0) ${G.horizon - 2}px, rgba(0,0,0,0.7) ${G.horizon + 12}px, rgba(0,0,0,0) ${G.horizon + 74}px)`,
          maskImage: `linear-gradient(to bottom, rgba(0,0,0,0) ${G.horizon - 2}px, rgba(0,0,0,0.7) ${G.horizon + 12}px, rgba(0,0,0,0) ${G.horizon + 74}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformOrigin: `50% ${G.horizon}px`,
            transform: "scaleY(-1)",
            opacity: 0.055,
            filter: "blur(3px)",
          }}
        >
          {assembly()}
        </div>
      </div>
      {/* the structure itself */}
      {assembly()}
    </>
  );
};

// ---------------------------------------------------------------------------
// 飛白 — FIELD. The open dusk field and the strokes in flight.
// ---------------------------------------------------------------------------

const FieldCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const G = FIELD_GROUND;
  const F = FIELD_FLIGHT;
  const S = FIELD_SHADOW;

  // The character is split by its own structure into three groups: the
  // upper structure, the verticals, and the lower marks — the order the
  // character is written in. The strokes arrive in those groups.
  const groupOf = (i: number): number => {
    const y = pack.strokes[i].center[1];
    const t = (y - pack.bbox[1]) / Math.max(1, pack.bbox[3] - pack.bbox[1]);
    return t < 0.34 ? 0 : t < 0.68 ? 1 : 2;
  };

  // Each stroke travels in on its own path: the air comes from the lower
  // left, so the strokes are carried in from there and each keeps a little
  // of its own place in the character.
  const travel = (i: number): { dx: number; dy: number } => {
    const b = pack.bbox;
    const w = Math.max(1, b[2] - b[0]);
    const h = Math.max(1, b[3] - b[1]);
    const c = pack.strokes[i].center;
    const nx = (c[0] - (b[0] + b[2]) / 2) / (w / 2);
    const ny = (c[1] - (b[1] + b[3]) / 2) / (h / 2);
    const dist = F.travel * (0.6 + 0.4 * Math.abs(ny));
    return {
      dx: -0.85 * dist + nx * 0.35 * dist,
      dy: 0.3 * dist + ny * 0.25 * dist,
    };
  };

  // when one stroke begins its arrival
  const arrivalStart = (i: number): number =>
    FLY_START + 0.01 + groupOf(i) * F.groupBeat + (i % 4) * 0.006;

  const arrival = (i: number, at: number): number =>
    easeOutCubic(clamp01(seg(at, arrivalStart(i), arrivalStart(i) + F.arrival)));

  // One stroke leaves the character and goes on alone across the field.
  // It is one of the character's own bottom marks — 無 ends in four
  // separate dots — so the character stays legible without it.
  const bottomBand = pack.bbox[3] - 0.12 * (pack.bbox[3] - pack.bbox[1]);
  const bottomIdx = pack.strokes
    .map((s, i) => ({ i, s }))
    .filter((e) => e.s.bbox[3] >= bottomBand)
    .sort((a, b) => b.s.center[0] - a.s.center[0])[0]?.i;

  const strokeTransformAt = (s: StrokeItem, i: number, at: number): string => {
    const p = arrival(i, at);
    const inv = 1 - p;
    const isFlourish = i === bottomIdx;
    let dx = 0;
    let dy = 0;
    let rot = 0;
    if (isFlourish) {
      const fl = easeInOutCubic(seg(at, F.flourishFrom, F.flourishTo));
      dx += F.flourishDx * fl;
      dy += F.flourishDy * fl;
      rot += 18 * fl;
    }
    if (inv > 0.001) {
      const tv = travel(i);
      dx += tv.dx * inv;
      dy += tv.dy * inv;
      rot += (i % 2 === 0 ? 1 : -1) * 9 * inv;
    }
    // A stroke that has landed is not a frozen piece: it goes on a little
    // further along the line it arrived on, decelerating to a stop. The
    // travel is monotone — it never returns and never repeats, so the
    // finished work can hold without turning into a sway.
    const rest = easeOutCubic(
      seg(at, arrivalStart(i) + F.arrival, arrivalStart(i) + F.arrival + 0.8),
    );
    if (rest > 0.001) {
      const tv = travel(i);
      dx -= tv.dx * 0.07 * rest;
      dy -= tv.dy * 0.07 * rest;
    }
    if (dx === 0 && dy === 0 && rot === 0) return "";
    return transformAbout(s.center, dx, dy, rot, 1 - 0.03 * inv);
  };

  const field = (at: number, opacity: number, blur: number) => (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: pack.comp.width,
        height: pack.comp.height,
        transform: pack.fit.css,
        transformOrigin: "0 0",
        opacity: opacity,
        filter: blur > 0 ? `blur(${blur}px)` : undefined,
      }}
    >
      <StrokeField
        comp={pack.comp}
        strokes={pack.ink}
        poseT={pack.poseT}
        // a stroke is only in the air once its own arrival has begun: the
        // plate may sit in the window for a second before the character
        // starts to arrive, and it must not show a scattered character
        // waiting for its turn.
        strokeOpacity={(_s, i) => clamp01(arrival(i, at) / 0.35)}
        strokeTransform={(s, i) => strokeTransformAt(s, i, at)}
      />
    </div>
  );

  // The work's shadow on the field: the low sun is at the left of the
  // horizon, so the shadow runs to the right and stretches with the
  // height of the stroke that casts it.
  const yTop = pack.bbox[1] * pack.fit.k + pack.fit.ty;
  const yBot = pack.bbox[3] * pack.fit.k + pack.fit.ty;
  const shadowX = S.shear * yBot;
  const shadowY = S.far - S.squash * yTop;
  const shadowShear = (-Math.atan(S.shear) * 180) / Math.PI;

  return (
    <>
      {/* the dusk: a hazy sky over a pale field, with the last light on
          the horizon at the left — the light direction the whole work
          obeys */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIN_W,
          height: G.horizon,
          background: `linear-gradient(to bottom, ${G.skyTop} 0%, ${G.skyLow} 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: G.horizon,
          width: WIN_W,
          height: CELL_H - G.horizon,
          background: `linear-gradient(to bottom, ${G.groundFar} 0%, ${G.groundNear} 100%)`,
        }}
      />
      {/* the low sun at the left of the horizon: the light direction */}
      <div
        style={{
          position: "absolute",
          left: -150,
          top: G.horizon - 80,
          width: 560,
          height: 190,
          background: `radial-gradient(closest-side, ${G.sun} 0%, ${G.sunGlow} 40%, rgba(0,0,0,0) 76%)`,
        }}
      />
      {/* the shadow the suspended strokes cast on the field */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIN_W,
          height: CELL_H,
          transformOrigin: "0 0",
          transform: `translate(${shadowX.toFixed(2)}px,${shadowY.toFixed(2)}px) scaleY(${S.squash}) skewX(${shadowShear.toFixed(3)}deg)`,
          opacity: S.opacity,
          filter: `blur(${S.blur}px)`,
        }}
      >
        {field(rel, 1, 0)}
      </div>
      {/* the strokes themselves, with the air still moving behind them */}
      {field(rel - 0.1, 0.14, 7)}
      {field(rel - 0.05, 0.3, 4)}
      {field(rel, 1, 0)}
    </>
  );
};

// ---------------------------------------------------------------------------
// 夢 — REVEAL. The ink-study plate: strokes are laid along their own axes.
// ---------------------------------------------------------------------------

const RevealCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const work = pack.src.staging;
  const dir = work.revealDir ?? "tl-br";
  // Reveal in reading order — top to bottom, then left to right — so the
  // finished glyph assembles the way the eye scans it, not by extraction
  // index.
  const rank = new Map(
    pack.strokes
      .map((s, i) => ({ i, y: s.center[1], x: s.center[0] }))
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((e, r) => [e.i, r] as const),
  );
  const progress = (i: number): number =>
    easeInOutCubic(
      seg(rel, REVEAL_START + (rank.get(i) ?? 0) * REVEAL_STAGGER, REVEAL_START + (rank.get(i) ?? 0) * REVEAL_STAGGER + REVEAL_DUR),
    );
  const axisFor = (b: [number, number, number, number]) => {
    const [x0, y0, x1, y1] = b;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    switch (dir) {
      case "tr-bl":
        return { start: [x1, y0] as [number, number], end: [x0, y1] as [number, number] };
      case "left-right":
        return { start: [x0, my] as [number, number], end: [x1, my] as [number, number] };
      case "top-bottom":
        return { start: [mx, y0] as [number, number], end: [mx, y1] as [number, number] };
      default:
        return { start: [x0, y0] as [number, number], end: [x1, y1] as [number, number] };
    }
  };

  return (
    <>
      {/* the study's faint ruling — paper, not a desk */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `repeating-linear-gradient(to bottom, transparent 0 34px, ${work.ruleInk} 34px 35px)`,
          opacity: 0.16,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 64,
          top: 0,
          width: 1,
          height: CELL_H,
          background: work.ruleInk,
          opacity: 0.22,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(90% 70% at 68% 30%, ${work.titleInk} 0%, transparent 58%)`,
          opacity: 0.07,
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
          strokeMask={(s, i) =>
            brushRevealMask(s, axisFor(s.bbox), progress(i))
          }
          strokeTransform={(s, i) => {
            const p = progress(i);
            if (p >= 0.999) return "";
            const inv = 1 - p;
            return transformAbout(s.center, 0, -12 * inv, 0, 1 + 0.04 * inv);
          }}
        />
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// 龍 — ORBIT. The dark assembly room: strokes arrive on a ring, then settle.
// ---------------------------------------------------------------------------

const OrbitCell: React.FC<{ pack: WorkPack; rel: number }> = ({
  pack,
  rel,
}) => {
  const work = pack.src.staging;
  const O = work.orbit ?? { radius: 150, spin: 1.7, arrive: 0.36 };
  const k = Math.max(0.0001, pack.fit.k);
  const b = pack.bbox;
  const bw = Math.max(1, b[2] - b[0]);
  const bh = Math.max(1, b[3] - b[1]);
  const ccx = (b[0] + b[2]) / 2;
  const ccy = (b[1] + b[3]) / 2;
  // The ring radius is a screen-space distance; strokeTransform works in
  // comp space, so the orbit is expressed in the comp's own units.
  const R = O.radius / k;
  const progress = (i: number): number =>
    easeInOutCubic(
      seg(rel, ORBIT_START + i * ORBIT_STAGGER, ORBIT_START + i * ORBIT_STAGGER + ORBIT_DUR),
    );

  const [ax, ay] = work.anchor;
  const rings = [72, 128, 184].map((r, i) => (
    <div
      key={r}
      style={{
        position: "absolute",
        left: ax - r,
        top: ay - r,
        width: r * 2,
        height: r * 2,
        borderRadius: "50%",
        border: `1px solid ${work.ruleInk}`,
        opacity: 0.26 - i * 0.07,
      }}
    />
  ));

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(110% 80% at 30% 18%, ${work.titleInk} 0%, transparent 55%)`,
          opacity: 0.08,
        }}
      />
      {rings}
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
          strokeOpacity={(_s, i) => clamp01(progress(i) / 0.28)}
          strokeTransform={(s, i) => {
            const p = progress(i);
            if (p >= 0.999) return "";
            const inv = 1 - p;
            const nx = (s.center[0] - ccx) / (bw / 2);
            const ny = (s.center[1] - ccy) / (bh / 2);
            const ang = i * 2.399 + nx * 0.7 + ny * 0.4;
            const rr = R * (0.5 + 0.5 * Math.abs(ny));
            const ox =
              Math.cos(ang) * rr * inv + Math.sin(ang * 0.7) * R * 0.22 * inv;
            const oy = Math.sin(ang) * rr * inv - R * 0.14 * inv;
            const spin = (i % 2 === 0 ? 1 : -1) * O.spin * 18 * inv;
            return transformAbout(s.center, ox, oy, spin, 1 + 0.05 * inv);
          }}
        />
      </div>
    </>
  );
};

// ---------------------------------------------------------------------------
// The gallery label — identical on every plate.
// ---------------------------------------------------------------------------

const Caption: React.FC<{
  work: SceneCWork;
  index: number;
  title: string;
  op?: number;
}> = ({ work, index, title, op = 1 }) => {
  // The label is typeset on the work's own ground, so it reads in that
  // work's ink: the room is dark and wants a pale label, the dusk field
  // is pale and wants a dark one.
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: SCENE_C_LABEL.ruleY,
          width: WIN_W,
          height: 1,
          background: work.ruleInk,
          opacity: 0.7 * op,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: SCENE_C_LABEL.left,
          top: SCENE_C_LABEL.textY,
          display: "flex",
          alignItems: "baseline",
          gap: 12,
        }}
      >
        <span
          style={{
            fontFamily: TYPE.uiFont,
            fontSize: TYPE.scale.meta,
            fontWeight: TYPE.uiBold,
            letterSpacing: 2.6,
            color: work.titleInk,
            opacity: 0.8 * op,
          }}
        >
          作例 {String(index).padStart(2, "0")}
        </span>
        <span
          style={{
            fontFamily: TYPE.uiFont,
            fontSize: TYPE.scale.heading,
            fontWeight: 700,
            letterSpacing: 3,
            color: work.titleInk,
            opacity: op,
          }}
        >
          {title}
        </span>
      </div>
    </>
  );
};

export const SceneC: React.FC<{ t: number; leadIn?: number }> = ({ t, leadIn }) => {
  // The gallery holds THROUGH its own boundary and fades out over the
  // fifth of a second in which scene D's windows arrive (SPEC §16.2 ②).
  // The internal guard used to cut the scene exactly at its boundary, so
  // the designed cross-dissolve never happened: the stage went back to
  // the bare grid for a beat and the AE footage came up translucent over
  // it (r6 review, ~11.75s). The mount window in layout/Stage.tsx
  // already reaches this far.
  if (t < T0 || t >= T1 + 0.24) return null;
  const works = buildData();
  const rel = t - T0 + (leadIn ?? 0);
  const sy = sceneCScroll(rel);

  // The label belongs to its work, and it is legible while the work is
  // legible: the label's own opacity follows how much of the work's
  // subject is inside the stage window. The ribbon is always moving, so
  // a label that stayed at full strength would name a picture that has
  // already gone by.
  const captionOp = (w: number): number => {
    const work = works[w].src.staging;
    const half = work.fitW / 2;
    const top = cellTops(works.length)[w] + work.anchor[1] - half - sy;
    const bot = cellTops(works.length)[w] + work.anchor[1] + half - sy;
    const vis = Math.max(0, Math.min(WIN_H, bot) - Math.max(0, top));
    const frac = vis / Math.max(1, work.fitW);
    // the label does not appear before its work does: it needs a tenth of
    // the subject on stage to be there at all, it is fully legible once
    // two fifths of it is there, and it waits for the work's own motion
    // to have begun.
    const started = clamp01((rel - (WORK_STARTS[w] ?? 0)) / 0.3);
    return clamp01((frac - 0.1) / 0.3) * started;
  };

  // the strip dissolves into the D scene over the last four frames, so
  // the stage is never empty at the cut
  // The gallery dissolves into scene D's opening: it holds through the
  // boundary and fades over the fifth of a second in which D's windows
  // are already rising, so the incoming footage establishes first and the
  // outgoing gallery recedes underneath it, which is what a hand-off
  // should look like.
  // The fade range is shifted by the same lead-in the rel clock got, so
  // the ABSOLUTE dissolve window is unchanged: the scene opens early but
  // still hands off on the authored boundary.
  const lead = leadIn ?? 0;
  const sceneOpacity = 1 - seg(rel, 3.8 + lead, 3.96 + lead);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: sceneOpacity,
        pointerEvents: "none",
      }}
    >
      {/* the gallery's wall — the stage window is the gallery's own space
          for this scene, so the legacy AEP gallery card does not show
          through the bands of wall between the plates */}
      <div
        style={{
          position: "absolute",
          left: WIN_X,
          top: WIN_Y,
          width: WIN_W,
          height: WIN_H,
          background: `linear-gradient(to bottom, ${SCENE_C_WALL.top} 0%, ${SCENE_C_WALL.bottom} 100%)`,
        }}
      />
      {/* the ribbon, travelling up through the stage window */}
      <div
        style={{
          position: "absolute",
          left: WIN_X,
          top: WIN_Y,
          width: WIN_W,
          height: WIN_H,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: -sy,
            width: WIN_W,
            height: stripHeight(works.length),
          }}
        >
          {works.map((pack, w) => {
            const work = pack.src.staging;
            const plateTop = cellTops(works.length)[w];
            // The ribbon is one translated strip, but a plate that is
            // wholly above or below the window has no pixels to paint —
            // cull it so off-stage works do not keep five glyph fields
            // (and their masks/transforms) mounted through the scene.
            if (plateTop - sy >= WIN_H || plateTop + CELL_H - sy <= 0) {
              return null;
            }
            return (
              <div
                key={w}
                style={{
                  position: "absolute",
                  left: 0,
                  top: cellTops(works.length)[w],
                  width: WIN_W,
                  height: CELL_H,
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
                <Caption
                  work={work}
                  index={w + 1}
                  title={pack.src.title}
                  op={captionOp(w)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// SceneCStoryboard — Issue #42 (Cut C, B16.0–B26.0)
// SSOT: docs/design/11-storyboard-spec.md & docs/design/storyboard/render-pieces.js
//
// Full-bleed cropped 2-row gallery strip inside the fixed right stage window
// x in [460, 1080]. All 10 works (00..09) use closed filled-contour vector
// geometry ported 1:1 from render-pieces.js with distinct deterministic
// per-stroke motion grammars driven by `beat`. Zero Math.random(), zero Web
// card chrome/borders/rounded corners/shadows, zero in-frame labels.
// ===========================================================================

const SB_TILE_W = 290;
const SB_TILE_H = 442;
const SB_PITCH = 312;
const SB_TOP_Y = 86;
const SB_BOTTOM_Y = 558;
const SB_TOP_START_X = 340;
const SB_BOTTOM_START_X = 300;
const SB_TOP_VEL_PX_S = -220;
const SB_BOTTOM_VEL_PX_S = -202;

const SB_STAGE_X = GRID.leftGuardX;
const SB_STAGE_W = GRID.w - GRID.leftGuardX;

const SB_EDITORIAL_GROUNDS = {
  dark: "#111216",
  warmPaper: "#FAF8F4",
  stone: "#EAEAE6",
  slate: "#181A20",
  white: "#FFFFFF",
  guide: "#D4D4D8",
} as const;

type GalleryWorkId =
  | "00"
  | "01"
  | "02"
  | "03"
  | "04"
  | "05"
  | "06"
  | "07"
  | "08"
  | "09";

const SB_TOP_ROW_IDS: readonly GalleryWorkId[] = ["00", "01", "02", "06", "08"];
const SB_BOTTOM_ROW_IDS: readonly GalleryWorkId[] = [
  "03",
  "04",
  "05",
  "07",
  "09",
];

const TAU = Math.PI * 2;

function wave01(phase: number): number {
  return 0.5 + 0.5 * Math.sin(phase);
}

function galleryBg(id: GalleryWorkId): string {
  switch (id) {
    case "00":
      return SB_EDITORIAL_GROUNDS.dark;
    case "01":
      return SB_EDITORIAL_GROUNDS.warmPaper;
    case "02":
      return TOKENS.raw;
    case "03":
      return SB_EDITORIAL_GROUNDS.stone;
    case "04":
      return SB_EDITORIAL_GROUNDS.slate;
    case "05":
      return SB_EDITORIAL_GROUNDS.white;
    case "06":
      return TOKENS.raw;
    case "07":
      return SB_EDITORIAL_GROUNDS.dark;
    case "08":
      return TOKENS.paper;
    case "09":
      return SB_EDITORIAL_GROUNDS.stone;
  }
}

/**
 * Render one of the 10 closed filled-contour gallery works in local tile space
 * `[0, 0, 290, 442]` with its own deterministic beat-driven motion grammar.
 */
function renderGalleryWorkBody(
  id: GalleryWorkId,
  beat: number,
): React.ReactNode {
  const b = beat - CUT_BEATS.C[0];

  if (id === "00") {
    // 音: Radial filled-contour stroke burst pulse around (145, 220)
    const pulse = wave01(b * Math.PI * 0.9);
    const rOuter = 134 + pulse * 10;
    const rInner = 88 + (1 - pulse) * 8;
    const burst = (dx: number, dy: number, phaseOffset: number): string => {
      const k = Math.sin((b + phaseOffset) * Math.PI * 0.9) * 0.5 + 0.5;
      return `translate(${(dx * k).toFixed(2)}, ${(dy * k).toFixed(2)})`;
    };
    return (
      <>
        <circle
          cx={145}
          cy={220}
          r={rOuter}
          fill="none"
          stroke={TOKENS.accent}
          strokeWidth={1}
          opacity={0.35 + pulse * 0.3}
        />
        <circle
          cx={145}
          cy={220}
          r={rInner}
          fill="none"
          stroke={TOKENS.muted}
          strokeWidth={1}
          strokeDasharray="5 5"
        />
        <polygon
          points="135,70 155,70 155,112 135,112"
          fill={TOKENS.accent}
          transform={burst(0, -10, 0.0)}
        />
        <polygon
          points="58,120 232,120 232,138 58,138"
          fill={TOKENS.paper}
          transform={burst(0, -6, 0.15)}
        />
        <polygon
          points="88,146 106,146 118,184 100,184"
          fill={TOKENS.secondary}
          transform={burst(-9, -4, 0.25)}
        />
        <polygon
          points="184,146 202,146 188,184 170,184"
          fill={TOKENS.secondary}
          transform={burst(9, -4, 0.25)}
        />
        <polygon
          points="34,194 256,194 256,214 34,214"
          fill={TOKENS.accent}
          transform={burst(0, 0, 0.35)}
        />
        <polygon
          points="68,232 88,232 88,374 68,374"
          fill={TOKENS.paper}
          transform={burst(-9, 6, 0.45)}
        />
        <polygon
          points="92,232 224,232 224,374 204,374 204,250 92,250"
          fill={TOKENS.muted}
          transform={burst(9, 6, 0.5)}
        />
        <polygon
          points="94,292 198,292 198,310 94,310"
          fill={TOKENS.accent}
          transform={burst(0, 7, 0.6)}
        />
        <polygon
          points="86,356 206,356 206,374 86,374"
          fill={TOKENS.paper}
          transform={burst(0, 11, 0.7)}
        />
      </>
    );
  }

  if (id === "01") {
    // 筆: Stroke-order staggered reveal (active penetrating vermilion stem)
    const cycle = (b * 0.42) % 1;
    const stepOpacity = (idx: number, total: number): number => {
      const start = (idx / total) * 0.58;
      const u = clamp01((cycle - start) / 0.18);
      return 0.22 + 0.78 * u;
    };
    const stepShiftY = (idx: number, total: number): number => {
      const start = (idx / total) * 0.58;
      const u = clamp01((cycle - start) / 0.18);
      return (1 - u) * -8;
    };
    const total = 10;
    return (
      <>
        <text
          x={24}
          y={SB_TILE_H * 0.69}
          fontSize={245}
          fontWeight={900}
          fill="none"
          stroke={SB_EDITORIAL_GROUNDS.guide}
          strokeWidth={1.5}
          fontFamily="sans-serif"
        >
          筆
        </text>
        <path
          d="M 74 92 L 92 96 C 80 134, 62 162, 44 182 L 28 172 C 46 152, 64 124, 74 92 Z"
          fill={TOKENS.raw}
          opacity={stepOpacity(0, total)}
          transform={`translate(0, ${stepShiftY(0, total).toFixed(2)})`}
        />
        <polygon
          points="66,122 138,122 138,138 62,138"
          fill={TOKENS.raw}
          opacity={stepOpacity(1, total)}
          transform={`translate(0, ${stepShiftY(1, total).toFixed(2)})`}
        />
        <polygon
          points="92,142 108,142 118,172 102,172"
          fill={TOKENS.muted}
          opacity={stepOpacity(2, total)}
          transform={`translate(0, ${stepShiftY(2, total).toFixed(2)})`}
        />
        <path
          d="M 174 92 L 192 96 C 182 130, 168 154, 154 174 L 138 164 C 152 144, 164 122, 174 92 Z"
          fill={TOKENS.raw}
          opacity={stepOpacity(3, total)}
          transform={`translate(0, ${stepShiftY(3, total).toFixed(2)})`}
        />
        <polygon
          points="168,122 246,122 246,138 164,138"
          fill={TOKENS.raw}
          opacity={stepOpacity(4, total)}
          transform={`translate(0, ${stepShiftY(4, total).toFixed(2)})`}
        />
        <polygon
          points="72,186 230,186 230,274 212,274 212,204 72,204"
          fill={TOKENS.muted}
          opacity={stepOpacity(5, total)}
          transform={`translate(0, ${stepShiftY(5, total).toFixed(2)})`}
        />
        <polygon
          points="42,224 252,224 252,242 42,242"
          fill={TOKENS.secondary}
          opacity={stepOpacity(6, total)}
          transform={`translate(0, ${stepShiftY(6, total).toFixed(2)})`}
        />
        <polygon
          points="72,260 214,260 214,276 72,276"
          fill={TOKENS.raw}
          opacity={stepOpacity(7, total)}
          transform={`translate(0, ${stepShiftY(7, total).toFixed(2)})`}
        />
        {/* Continuous penetrating central vertical stroke */}
        <polygon
          points="136,166 156,166 156,374 136,374"
          fill={TOKENS.accent}
          opacity={stepOpacity(8, total)}
          transform={`translate(0, ${(stepShiftY(9, total) * 2.2).toFixed(2)})`}
        />
      </>
    );
  }

  if (id === "02") {
    // 解: 3-plane Z-depth drift (Far cobalt, Mid paper/muted, Near vermilion)
    const drift = Math.sin(b * Math.PI * 0.55);
    const farX = 16 + drift * 10;
    const farY = -14 - drift * 8;
    const midX = drift * -3;
    const midY = drift * 2;
    const nearX = -10 - drift * 10;
    const nearY = 10 + drift * 8;
    return (
      <>
        <g
          transform={`translate(${farX.toFixed(2)}, ${farY.toFixed(2)})`}
          opacity={0.72}
        >
          <polygon
            points="62,240 142,240 142,256 62,256"
            fill={TOKENS.secondary}
          />
          <polygon
            points="62,288 142,288 142,304 62,304"
            fill={TOKENS.secondary}
          />
          <polygon
            points="166,238 252,238 252,256 166,256"
            fill={TOKENS.secondary}
          />
        </g>
        <g transform={`translate(${midX.toFixed(2)}, ${midY.toFixed(2)})`}>
          <polygon
            points="48,190 66,190 66,360 48,360"
            fill={TOKENS.paper}
          />
          <polygon
            points="52,190 148,190 148,360 130,360 130,208 52,208"
            fill={TOKENS.muted}
          />
          <path
            d="M 162 110 L 254 110 C 252 172, 242 204, 214 210 L 206 190 C 226 186, 232 162, 234 128 L 162 128 Z"
            fill={TOKENS.paper}
          />
          <polygon
            points="158,290 262,290 262,308 158,308"
            fill={TOKENS.paper}
          />
        </g>
        <g transform={`translate(${nearX.toFixed(2)}, ${nearY.toFixed(2)})`}>
          <path
            d="M 82 94 L 102 98 C 88 142, 68 178, 44 204 L 26 192 C 50 168, 68 134, 82 94 Z"
            fill={TOKENS.accent}
          />
          <path
            d="M 74 120 L 148 120 L 118 192 L 98 184 L 122 138 L 74 138 Z"
            fill={TOKENS.accent}
          />
          <polygon
            points="202,218 222,218 222,374 202,374"
            fill={TOKENS.accent}
          />
        </g>
      </>
    );
  }

  if (id === "03") {
    // 無: Directional H/V/dot separation (horizontals right, verticals drop, 4 dots bounce)
    const sep = wave01(b * Math.PI * 0.72);
    const hShift = sep * 14;
    const vDrop = sep * 14;
    const dotBounce = (idx: number): number =>
      Math.abs(Math.sin((b + idx * 0.22) * Math.PI * 0.85)) * -12;
    return (
      <>
        <polygon
          points="66,88 84,94 52,146 34,138"
          fill={TOKENS.raw}
          transform={`translate(${(-hShift * 0.5).toFixed(2)}, ${(-vDrop * 0.35).toFixed(2)})`}
        />
        <polygon
          points="66,114 254,114 254,132 66,132"
          fill={TOKENS.raw}
          transform={`translate(${(hShift * 0.7).toFixed(2)}, 0)`}
        />
        <polygon
          points="42,176 268,176 268,196 42,196"
          fill={TOKENS.accent}
          transform={`translate(${hShift.toFixed(2)}, 0)`}
        />
        <polygon
          points="60,238 248,238 248,256 60,256"
          fill={TOKENS.raw}
          transform={`translate(${(hShift * 0.55).toFixed(2)}, 0)`}
        />
        <polygon
          points="76,130 92,130 92,238 76,238"
          fill={TOKENS.secondary}
          transform={`translate(0, ${(vDrop * 0.6).toFixed(2)})`}
        />
        <polygon
          points="118,148 134,148 134,256 118,256"
          fill={TOKENS.muted}
          transform={`translate(0, ${vDrop.toFixed(2)})`}
        />
        <polygon
          points="160,126 176,126 176,234 160,234"
          fill={TOKENS.muted}
          transform={`translate(0, ${(vDrop * 0.45).toFixed(2)})`}
        />
        <polygon
          points="202,154 218,154 218,262 202,262"
          fill={TOKENS.secondary}
          transform={`translate(0, ${(vDrop * 0.85).toFixed(2)})`}
        />
        <polygon
          points="58,292 76,294 62,356 44,352"
          fill={TOKENS.raw}
          transform={`translate(0, ${dotBounce(0).toFixed(2)})`}
        />
        <polygon
          points="108,308 128,308 132,368 112,368"
          fill={TOKENS.raw}
          transform={`translate(0, ${dotBounce(1).toFixed(2)})`}
        />
        <polygon
          points="164,286 184,286 192,348 172,348"
          fill={TOKENS.accent}
          transform={`translate(0, ${dotBounce(2).toFixed(2)})`}
        />
        <polygon
          points="216,302 236,298 254,360 234,366"
          fill={TOKENS.raw}
          transform={`translate(0, ${dotBounce(3).toFixed(2)})`}
        />
      </>
    );
  }

  if (id === "04") {
    // 波: Elastic shear wave across closed contours (phase-shifted by vertical position)
    const shear = (phaseOffset: number): string => {
      const s = Math.sin(b * Math.PI * 0.85 + phaseOffset);
      const tx = s * 9;
      const sk = s * 5.5;
      return `translate(${tx.toFixed(2)}, 0) skewX(${sk.toFixed(2)})`;
    };
    return (
      <>
        <polygon
          points="44,116 62,112 90,146 74,156"
          fill={TOKENS.secondary}
          transform={shear(0.0)}
        />
        <polygon
          points="32,192 50,188 80,222 64,232"
          fill={TOKENS.secondary}
          transform={shear(0.8)}
        />
        <polygon
          points="40,342 58,350 90,270 72,262"
          fill={TOKENS.secondary}
          transform={shear(1.6)}
        />
        <path
          d="M 118 142 Q 188 116, 260 142 L 240 198 L 222 190 L 234 156 Q 188 138, 118 162 Z"
          fill={TOKENS.paper}
          transform={shear(0.5)}
        />
        <path
          d="M 116 144 L 136 144 C 136 236, 124 312, 100 370 L 82 360 C 104 304, 116 232, 116 144 Z"
          fill={TOKENS.paper}
          transform={shear(1.1)}
        />
        <polygon
          points="176,88 196,88 196,224 176,224"
          fill={TOKENS.accent}
          transform={shear(0.2)}
        />
        <path
          d="M 136 222 L 248 222 C 232 294, 192 344, 132 374 L 120 356 C 174 330, 208 288, 222 240 L 136 240 Z"
          fill={TOKENS.muted}
          transform={shear(1.5)}
        />
        <path
          d="M 142 256 L 160 248 Q 204 314, 264 360 L 250 376 Q 188 328, 142 256 Z"
          fill={TOKENS.accent}
          transform={shear(2.0)}
        />
      </>
    );
  }

  if (id === "05") {
    // 飛: Per-stroke Centre-anchor rotation around crosshair anchors
    const upperAngle = -11 + Math.sin(b * Math.PI * 0.78) * 10;
    const lowerAngle = 13 + Math.sin(b * Math.PI * 0.78 + Math.PI * 0.75) * 11;
    const featherA = Math.sin(b * Math.PI * 0.9) * 8;
    const featherB = -Math.sin(b * Math.PI * 0.9) * 8;
    return (
      <>
        <g transform={`rotate(${upperAngle.toFixed(2)} 150 146)`}>
          <path
            d="M 58 108 L 206 108 C 206 164, 224 198, 258 202 L 254 222 C 208 216, 186 176, 186 128 L 58 128 Z"
            fill={TOKENS.raw}
          />
          <circle
            cx={150}
            cy={146}
            r={7}
            fill="none"
            stroke={TOKENS.accent}
            strokeWidth={2}
          />
          <line
            x1={140}
            y1={146}
            x2={160}
            y2={146}
            stroke={TOKENS.accent}
            strokeWidth={1.5}
          />
          <line
            x1={150}
            y1={136}
            x2={150}
            y2={156}
            stroke={TOKENS.accent}
            strokeWidth={1.5}
          />
        </g>
        <polygon
          points="122,152 142,152 142,360 122,360"
          fill={TOKENS.muted}
        />
        <g transform={`rotate(${lowerAngle.toFixed(2)} 164 288)`}>
          <path
            d="M 68 246 L 206 246 C 206 308, 226 342, 262 346 L 258 366 C 210 360, 186 318, 186 266 L 68 266 Z"
            fill={TOKENS.accent}
          />
          <circle
            cx={164}
            cy={288}
            r={7}
            fill="none"
            stroke={TOKENS.raw}
            strokeWidth={2}
          />
          <line
            x1={154}
            y1={288}
            x2={174}
            y2={288}
            stroke={TOKENS.raw}
            strokeWidth={1.5}
          />
          <line
            x1={164}
            y1={278}
            x2={164}
            y2={298}
            stroke={TOKENS.raw}
            strokeWidth={1.5}
          />
        </g>
        <polygon
          points="212,132 248,112 256,126 220,146"
          fill={TOKENS.secondary}
          transform={`rotate(${featherA.toFixed(2)} 234 129)`}
        />
        <polygon
          points="214,272 250,252 258,266 222,286"
          fill={TOKENS.raw}
          transform={`rotate(${featherB.toFixed(2)} 236 269)`}
        />
      </>
    );
  }

  if (id === "06") {
    // 明: Stroke-by-stroke polarity pulse across split paper/raw ground
    const phase = Math.floor(b * 1.25) % 4;
    const invLeft = phase === 1 || phase === 3;
    const invRight = phase === 2 || phase === 3;
    const leftInk = invLeft ? TOKENS.muted : TOKENS.raw;
    const leftAccent = invLeft ? TOKENS.secondary : TOKENS.accent;
    const rightAccent = invRight ? TOKENS.paper : TOKENS.accent;
    const rightMain = invRight ? TOKENS.accent : TOKENS.paper;
    return (
      <>
        <rect x={0} y={0} width={SB_TILE_W / 2} height={SB_TILE_H} fill={TOKENS.paper} />
        <polygon points="36,140 56,140 56,320 36,320" fill={leftInk} />
        <polygon
          points="42,140 132,140 132,320 112,320 112,160 42,160"
          fill={leftAccent}
        />
        <polygon
          points="52,218 118,218 118,236 52,236"
          fill={phase === 2 ? TOKENS.accent : TOKENS.raw}
        />
        <polygon
          points="36,302 132,302 132,320 36,320"
          fill={invLeft ? TOKENS.accent : TOKENS.secondary}
        />
        <path
          d="M 168 108 L 188 108 L 188 268 C 188 322, 176 352, 156 374 L 140 362 C 158 342, 168 314, 168 268 Z"
          fill={rightAccent}
        />
        <polygon
          points="176,108 262,108 262,364 224,364 224,344 242,344 242,128 176,128"
          fill={rightMain}
        />
        <polygon
          points="184,184 246,184 246,202 184,202"
          fill={phase === 1 ? TOKENS.secondary : TOKENS.paper}
        />
        <polygon
          points="182,260 246,260 246,278 182,278"
          fill={invRight ? TOKENS.paper : TOKENS.secondary}
        />
      </>
    );
  }

  if (id === "07") {
    // 光: Per-stroke contour-to-fill stagger
    const fillLevel = (idx: number): number => {
      const wave = wave01(b * Math.PI * 0.75 + idx * (TAU / 6));
      return wave > 0.42 ? 1 : 0;
    };
    return (
      <>
        <polygon
          points="135,90 155,90 155,226 135,226"
          fill={TOKENS.accent}
          fillOpacity={fillLevel(0)}
          stroke={TOKENS.accent}
          strokeWidth={2.5}
        />
        <polygon
          points="62,134 80,126 110,190 92,198"
          fill={TOKENS.paper}
          fillOpacity={fillLevel(1)}
          stroke={TOKENS.paper}
          strokeWidth={2.5}
        />
        <polygon
          points="212,124 230,134 198,198 180,190"
          fill={TOKENS.secondary}
          fillOpacity={fillLevel(2)}
          stroke={TOKENS.secondary}
          strokeWidth={2.5}
        />
        <polygon
          points="38,218 252,218 252,238 38,238"
          fill={TOKENS.paper}
          fillOpacity={fillLevel(3)}
          stroke={TOKENS.paper}
          strokeWidth={2.5}
        />
        <path
          d="M 106 236 L 126 236 C 120 306, 92 352, 50 380 L 36 364 C 74 338, 100 298, 106 236 Z"
          fill={TOKENS.accent}
          fillOpacity={fillLevel(4)}
          stroke={TOKENS.accent}
          strokeWidth={3}
        />
        <path
          d="M 164 236 L 184 236 L 184 340 C 184 354, 194 358, 236 358 L 242 328 L 262 334 L 252 378 L 190 378 C 170 378, 164 364, 164 342 Z"
          fill={TOKENS.paper}
          fillOpacity={fillLevel(5)}
          stroke={TOKENS.paper}
          strokeWidth={2.5}
        />
      </>
    );
  }

  if (id === "08") {
    // 風: Outer 「几」 anchored, inner 「虫」 strokes blown rightward
    const gust = (phaseOffset: number, amp: number): number =>
      wave01(b * Math.PI * 0.9 + phaseOffset) * amp;
    const g1 = gust(0.0, 14);
    const g2 = gust(0.45, 22);
    const g3 = gust(0.9, 18);
    const g4 = gust(1.3, 24);
    const g5 = gust(1.7, 28);
    return (
      <>
        {/* Anchored outer 「几」 */}
        <path
          d="M 48 102 L 68 102 L 68 268 C 68 326, 54 358, 34 380 L 18 368 C 36 348, 48 318, 48 268 Z"
          fill={TOKENS.raw}
        />
        <path
          d="M 56 102 L 232 102 C 232 254, 242 336, 272 358 L 260 378 C 220 350, 212 262, 212 122 L 56 122 Z"
          fill={TOKENS.raw}
        />
        {/* Inner 「虫」 strokes blown rightward independently */}
        <polygon
          points="98,154 214,132 218,148 102,170"
          fill={TOKENS.secondary}
          transform={`translate(${g1.toFixed(2)}, ${(-g1 * 0.2).toFixed(2)})`}
        />
        <g
          transform={`translate(${(12 + g2 * 0.65).toFixed(2)}, -6) rotate(${(5 + g2 * 0.22).toFixed(2)} 148 226)`}
        >
          <path
            d="M 94 196 L 186 196 L 186 258 L 94 258 Z M 110 212 L 110 242 L 170 242 L 170 212 Z"
            fill={TOKENS.muted}
            fillRule="evenodd"
          />
        </g>
        <polygon
          points="148,162 166,164 152,328 134,326"
          fill={TOKENS.accent}
          transform={`translate(${g3.toFixed(2)}, 0)`}
        />
        <polygon
          points="104,324 234,300 238,316 108,340"
          fill={TOKENS.secondary}
          transform={`translate(${g4.toFixed(2)}, ${(-g4 * 0.15).toFixed(2)})`}
        />
        <polygon
          points="214,282 230,276 266,320 250,328"
          fill={TOKENS.accent}
          transform={`translate(${g5.toFixed(2)}, ${(-g5 * 0.22).toFixed(2)})`}
        />
      </>
    );
  }

  // 09 立: Directional shadow elevation breathing
  const lift = (phaseOffset: number): number =>
    wave01(b * Math.PI * 0.75 + phaseOffset) * 7;
  const fg = (offset: number): string => {
    const l = lift(offset);
    return `translate(${(-l * 0.7).toFixed(2)}, ${(-l).toFixed(2)})`;
  };
  const sh = (offset: number): string => {
    const l = lift(offset);
    return `translate(${(l * 0.55).toFixed(2)}, ${(l * 0.55).toFixed(2)})`;
  };
  return (
    <>
      <polygon
        points="54,342 258,342 258,364 54,364"
        fill={TOKENS.mutedLight}
        transform={sh(0.0)}
      />
      <polygon
        points="42,328 246,328 246,350 42,350"
        fill={TOKENS.raw}
        transform={fg(0.0)}
      />

      <polygon
        points="92,198 112,194 138,322 118,326"
        fill={TOKENS.mutedLight}
        transform={sh(0.5)}
      />
      <polygon
        points="78,186 98,182 124,310 104,314"
        fill={TOKENS.muted}
        transform={fg(0.5)}
      />

      <polygon
        points="202,192 222,198 188,326 168,320"
        fill={TOKENS.mutedLight}
        transform={sh(1.0)}
      />
      <polygon
        points="188,178 208,184 174,312 154,306"
        fill={TOKENS.accent}
        transform={fg(1.0)}
      />

      <polygon
        points="72,164 238,164 238,184 72,184"
        fill={TOKENS.mutedLight}
        transform={sh(1.5)}
      />
      <polygon
        points="58,148 224,148 224,168 58,168"
        fill={TOKENS.raw}
        transform={fg(1.5)}
      />

      <polygon
        points="148,100 168,100 168,154 148,154"
        fill={TOKENS.mutedLight}
        transform={sh(2.0)}
      />
      <polygon
        points="134,84 154,84 154,138 134,138"
        fill={TOKENS.accent}
        transform={fg(2.0)}
      />
    </>
  );
}

interface GallerySlot {
  key: string;
  id: GalleryWorkId;
  x: number;
  y: number;
}

/**
 * Deterministic wrapped horizontal slots for one scrolling gallery row.
 * Guarantees seamless full-bleed density across B16.0–B26.0 (and beyond)
 * with exact SSOT positions at B16.0 (`t = 0`).
 */
function buildRowSlots(
  ids: readonly GalleryWorkId[],
  startX: number,
  y: number,
  velPxPerSec: number,
  tSec: number,
  rowKey: string,
): GallerySlot[] {
  const period = ids.length * SB_PITCH;
  const rawShift = velPxPerSec * tSec;
  const slots: GallerySlot[] = [];

  for (let i = 0; i < ids.length; i++) {
    const base = startX + i * SB_PITCH + rawShift;
    // Wrap seamlessly at the exact left clip edge (`x + SB_TILE_W === SB_STAGE_X`)
    // so every slot preserves exact pitch and all 10 works enter in order with zero pop.
    const minX = SB_STAGE_X - SB_TILE_W;
    const offset = (((base - minX) % period) + period) % period;
    const x = minX + offset;
    if (x + SB_TILE_W >= SB_STAGE_X && x <= GRID.w) {
      slots.push({
        key: `${rowKey}-${i}-${ids[i]}`,
        id: ids[i],
        x,
        y,
      });
    }
  }
  return slots;
}

export const SceneCStoryboard: React.FC<{ beat: number; frame: number }> = ({
  beat,
}) => {
  const t = (beat - CUT_BEATS.C[0]) * SEC_PER_BEAT;
  const topSlots = buildRowSlots(
    SB_TOP_ROW_IDS,
    SB_TOP_START_X,
    SB_TOP_Y,
    SB_TOP_VEL_PX_S,
    t,
    "top",
  );
  const bottomSlots = buildRowSlots(
    SB_BOTTOM_ROW_IDS,
    SB_BOTTOM_START_X,
    SB_BOTTOM_Y,
    SB_BOTTOM_VEL_PX_S,
    t,
    "bot",
  );
  const visibleSlots = [...topSlots, ...bottomSlots];

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: GRID.w,
        height: GRID.h,
        pointerEvents: "none",
      }}
    >
      {/* Fixed right-stage trim window hard-clipped to x in [460, 1080] */}
      <div
        style={{
          position: "absolute",
          left: SB_STAGE_X,
          top: 0,
          width: SB_STAGE_W,
          height: GRID.h,
          overflow: "hidden",
          background: TOKENS.paper,
        }}
      >
        <svg
          width={SB_STAGE_W}
          height={GRID.h}
          viewBox={`${SB_STAGE_X} 0 ${SB_STAGE_W} ${GRID.h}`}
          style={{ display: "block" }}
        >
          <defs>
            {visibleSlots.map((slot) => (
              <clipPath
                key={`clip-${slot.key}`}
                id={`sc-sb-clip-${slot.key}`}
              >
                <rect x={0} y={0} width={SB_TILE_W} height={SB_TILE_H} />
              </clipPath>
            ))}
          </defs>
          {visibleSlots.map((slot) => (
            <g
              key={slot.key}
              transform={`translate(${slot.x.toFixed(2)}, ${slot.y})`}
            >
              <rect
                x={0}
                y={0}
                width={SB_TILE_W}
                height={SB_TILE_H}
                fill={galleryBg(slot.id)}
              />
              <g clipPath={`url(#sc-sb-clip-${slot.key})`}>
                {renderGalleryWorkBody(slot.id, beat)}
              </g>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};
