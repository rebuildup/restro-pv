import React from "react";
import { TYPE } from "../design/tokens.ts";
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
