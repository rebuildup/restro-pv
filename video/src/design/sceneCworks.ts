// Staging for Scene C's three gallery works (video/src/scenes/SceneC.tsx).
//
// The works' own palettes are local exceptions (tokens.ts: "Scene C's works
// are free"), but the vermilion SEAL is not: it is the film's one red
// thread — scene A2's continuity rail and scene E's spine are the same
// value (docs/design/10-time-and-space-score.md §2), so the seal reads it
// from the shared token instead of keeping a third literal.
//
// The three works must not read as three versions of the same specimen —
// one character, centred, on a flat ground, captioned underneath. Each work
// therefore gets its OWN kind of space, its OWN composition and its OWN
// motion law, and the three must be visibly different from each other.
//
// The gallery is a continuous RIBBON of landscape plates, not a row of
// cards (SPEC §5 C: 「1ターン1作品1カードを廃止し、複数作品が同時に見える
// 状態を基本に、作品群を連続的・線形にスクロールする」). Every work is
// therefore staged for a 600×430 LANDSCAPE cell, and each one is composed
// for the band of its cell the audience sees FIRST (the ribbon comes up
// from the bottom) and for the band it sees LAST (it leaves at the top):
//
//   01 墨帖 — SHEET. A copybook sheet lying askew on a dark desk, seen
//     from above: a two-page SPREAD, with the copy column on the RIGHT
//     page and the 筆順 score in the LEFT margin. The sheet casts a
//     shadow and the desk shows past its corners, so the frame holds an
//     object in a space rather than a character on a background.
//     Motion law: WRITING — the ink is laid down along the direction the
//     brush travelled, in the true writing order.
//
//   02 深解 — STAGE. A dark room with a floor and a horizon. The
//     character's own structural parts (角 / 刀 / 牛) are three separate
//     plates held at three depths; they come apart in the order the
//     character is written — the far part recedes and dims, the near part
//     advances and grows — and the room gives the separation somewhere to
//     happen.
//     Motion law: SEPARATION — by the character's own structure.
//
//   03 飛白 — FIELD. An open dusk field with a light direction. The twelve
//     strokes are independent objects in flight: they arrive along their
//     own paths with the air still moving behind them, and one of them
//     leaves the character and goes on alone across the field.
//     Motion law: FREE MOVEMENT — the strokes as independent objects.
//
// CELL SPACE. Every number below is in the 600×430 cell: (0,0) is the
// cell's top-left corner and y grows down. The cell's head band carries
// the gallery label (SCENE_C_LABEL), so a work's own composition starts
// below it — a work's subject never climbs into the label.

import { COLOR } from "./tokens.ts";

/** The kind of space a gallery work is staged in. */
type SceneCGround = "sheet" | "stage" | "field" | "reveal" | "orbit";

/** The law that drives a work's motion. */
type SceneCMotion = "write" | "separate" | "drift" | "reveal" | "orbit";

/** The direction a REVEAL work's brush mask travels. */
type RevealDir = "tl-br" | "tr-bl" | "left-right" | "top-bottom";

/**
 * The ribbon's cell: a landscape plate.
 *
 * The ribbon stacks the plates vertically with a PITCH of 470 for a plate
 * of 430, so a band of 40 units of canvas runs between two plates — the
 * gallery wall the works hang on. The stage window is 960 tall, so TWO
 * plates are on screen at all times and all three overlap through most of
 * the scene.
 */
export const SCENE_C_CELL = {
  /** the plate's width (the stage window's width) */
  w: 600,
  /** the plate's height */
  h: 430,
  /** the distance from one plate's top to the next one's */
  pitch: 470,
} as const;

/**
 * The gallery label that sits at the HEAD of every plate.
 *
 * The label is above its work, not below it, because the ribbon travels
 * upward: a label below its picture would arrive after the picture had
 * already gone by, and a label above it leaves with the picture.
 */
export const SCENE_C_LABEL = {
  /** the hairline rule that closes the label band */
  ruleY: 52,
  /** the label's text block */
  textY: 4,
  /** the label's left margin */
  left: 36,
} as const;

/**
 * The gallery's wall — the surface the plates hang on.
 *
 * The AEP's own scene-C card (a white window with a gold frame, drawn in
 * the master's background) belongs to the old one-card-per-beat gallery.
 * The SPEC frees the right stage to be re-authored (「右側の表現、題材、
 * カード、窓数…は固定しない」), so scene C gives the stage its own wall
 * and the plates ride on it. Without it the legacy card would show
 * through the bands of wall between the plates, and the stage would keep
 * a white panel where the ribbon has not reached yet.
 */
export const SCENE_C_WALL = {
  /** the wall just under the top of the stage */
  top: "#e6e1d6",
  /** the wall at the bottom of the stage */
  bottom: "#d3cec3",
} as const;


export interface SceneCWork {
  /** the kind of space the work is staged in */
  ground: SceneCGround;
  /** the law that drives the work's motion */
  motion: SceneCMotion;
  /** cell-space position of the measured character bbox centre */
  anchor: [number, number];
  /** on-screen width the measured bbox is fitted to */
  fitW: number;
  /** the cell's base colour */
  base: string;
  /** gallery footer ink */
  titleInk: string;
  /** gallery footer hairline */
  ruleInk: string;
  /** ink colour of the strokes (0..1 rgb) */
  ink: [number, number, number];
  /** REVEAL only: the brush direction the reveal mask travels */
  revealDir?: RevealDir;
  /** ORBIT only: the assembly ring's radius and spin */
  orbit?: { radius: number; spin: number; arrive: number };
}

/** 墨帖 — the copybook spread. */
export const SHEET_WORK: SceneCWork = {
  ground: "sheet",
  motion: "write",
  // The spread lies across the cell and the copy column sits on the RIGHT
  // page, so the character's mass is well right of the cell's centre line
  // and the 筆順 score keeps the left margin. The character is held high
  // enough that the label band above it stays clear.
  anchor: [430, 237],
  fitW: 240,
  base: "#241f1a",
  titleInk: "#ece7db",
  ruleInk: "#5b5346",
  ink: [0.09, 0.088, 0.082],
};

/** 深解 — the dark stage. */
export const STAGE_WORK: SceneCWork = {
  ground: "stage",
  motion: "separate",
  // The structure hangs right of centre, clear of the label band, with its
  // feet just above the horizon and the floor running to the bottom of the
  // plate. The room gives the separation somewhere to happen.
  anchor: [340, 183],
  fitW: 210,
  base: "#0b0d12",
  titleInk: "#eceae2",
  ruleInk: "#3a3d46",
  ink: [0.96, 0.94, 0.9],
};

/** 飛白 — the open field. */
export const FIELD_WORK: SceneCWork = {
  ground: "field",
  motion: "drift",
  // The strokes fly in from the lower left over the field and the
  // departing stroke crosses the empty right third, so the character's mass
  // is left of the cell's centre line and the field runs out to the right.
  anchor: [250, 180],
  fitW: 190,
  // A pale dusk ground: the strokes are deep ink and must read as
  // silhouettes, and the plate is the one light work in the ribbon.
  base: "#d8ccb2",
  titleInk: "#3a342c",
  ruleInk: "#8f8369",
  ink: [0.07, 0.075, 0.085],
};

/** 夢 — the ink-study reveal. */
export const REVEAL_WORK: SceneCWork = {
  ground: "reveal",
  motion: "reveal",
  // The study sits high on the plate: the character's mass is right of
  // centre and the faint ruling keeps the left third quiet, so the reveal
  // reads as ink being laid on paper rather than as another copybook.
  anchor: [370, 190],
  fitW: 190,
  base: "#e7dfcf",
  titleInk: "#2f2a22",
  ruleInk: "#a3977f",
  ink: [0.075, 0.07, 0.06],
  revealDir: "tl-br",
};

/** 龍 — the orbit assembly. */
export const ORBIT_WORK: SceneCWork = {
  ground: "orbit",
  motion: "orbit",
  // The complex glyph assembles low on the plate, left of centre, inside a
  // dark room lit by one lamp; the orbit ring gives the strokes a place to
  // come from before they become the character.
  anchor: [255, 235],
  fitW: 220,
  base: "#131720",
  titleInk: "#e8e4d8",
  ruleInk: "#39414f",
  ink: [0.9, 0.88, 0.84],
  orbit: { radius: 150, spin: 1.7, arrive: 0.36 },
};

// ---------------------------------------------------------------------------
// SHEET — the copybook spread.
// ---------------------------------------------------------------------------

export interface SheetGround {
  /** the lit paper tone at the top-left of the sheet */
  paperHi: string;
  /** the mid paper tone */
  paper: string;
  /** the shaded paper tone at the bottom-right */
  paperLo: string;
  /** the copybook's guide lines */
  rule: string;
  /** the vermilion margin rule of the copybook */
  marginRule: string;
  /** the ink of the 筆順 score column */
  score: string;
  /** the vermilion seal */
  seal: [number, number, number];
  /** vertical pitch of the horizontal guide lines (sheet px) */
  rulePitch: number;
  /** y of the first guide line — the written column stands on it */
  ruleTop: number;
  /** x of the vermilion margin rule (sheet px) */
  marginX: number;
  /** x of the 筆順 score column (sheet px) */
  scoreX: number;
  /** x of the writing column's own rules (the RIGHT page of the spread) */
  columnX: number[];
  /** the desk the sheet lies on */
  desk: string;
  deskLight: string;
  /** the sheet's own size and place, in cell px */
  width: number;
  height: number;
  /** the sheet's centre in cell px */
  center: [number, number];
  /** how far the sheet lies askew on the desk (deg) */
  tilt: number;
  /** the sheet's shadow on the desk */
  shadow: string;
}

export const SHEET_GROUND: SheetGround = {
  // The paper's peak tone is held below the canvas white: a blown-out
  // page beside the confirmed grid was the brightest thing in the frame
  // and pulled the eye off the stage (r6 review).
  paperHi: "#f6efdf",
  paper: "#eee8d8",
  paperLo: "#ddd4bd",
  rule: "#d8cfb4",
  marginRule: "#b5432f",
  score: "#a79d88",
  seal: COLOR.brandRGB,
  // The spread is wide and short, so the guide lines are closer together
  // than on the old portrait page.
  rulePitch: 38,
  ruleTop: 22,
  // The margin rule and the 筆順 score live in the LEFT margin; the copy
  // column's own rules bound the RIGHT page.
  marginX: 48,
  scoreX: 78,
  columnX: [272, 530],
  desk: "#241f1a",
  deskLight: "#4b4234",
  width: 540,
  height: 310,
  center: [300, 237],
  tilt: -4,
  shadow:
    "20px 26px 46px rgba(12,8,3,0.5), 0 2px 6px rgba(12,8,3,0.38)",
};

// ---------------------------------------------------------------------------
// STAGE — the dark room.
// ---------------------------------------------------------------------------

export interface StageGround {
  /** y of the floor/void horizon (cell px) */
  horizon: number;
  /** the floor just under the horizon */
  floorFar: string;
  /** the floor nearest the camera */
  floorNear: string;
  /** the lamp glow in the upper-left of the room */
  lamp: string;
  /** one value per structural part, far -> near (atmospheric perspective) */
  partRGB: [number, number, number][];
}

export const STAGE_GROUND: StageGround = {
  horizon: 280,
  floorFar: "#191d26",
  floorNear: "#080a0e",
  lamp: "rgba(146,166,206,0.16)",
  partRGB: [
    [0.42, 0.45, 0.52],
    [0.7, 0.72, 0.77],
    [0.96, 0.94, 0.9],
  ],
};

/**
 * How each structural part leaves the character (screen px).
 *
 * The order is the writing order: 角 is written first and recedes, 刀 holds
 * the middle, 牛 is written last and comes forward. Each part also tilts
 * a little, so the three read as separate plates rather than as one glyph
 * that has been sliced.
 *
 * The distances are the landscape ones: a part that recedes far enough to
 * cross the label band would read as a piece of type, not as a plate.
 */
export const STAGE_PARTS: {
  dx: number;
  dy: number;
  scale: number;
  rot: number;
  blur: number;
}[] = [
  { dx: -52, dy: -22, scale: 0.86, rot: -5, blur: 1.8 },
  { dx: 3, dy: -6, scale: 1.0, rot: 1.2, blur: 0 },
  { dx: 58, dy: 40, scale: 1.14, rot: 4.5, blur: 0 },
];

// ---------------------------------------------------------------------------
// FIELD — the open dusk field.
// ---------------------------------------------------------------------------

export interface FieldGround {
  /** the sky at the top of the frame */
  skyTop: string;
  /** the sky just above the horizon */
  skyLow: string;
  /** the field just below the horizon */
  groundFar: string;
  /** the field nearest the camera */
  groundNear: string;
  /** y of the horizon (cell px) */
  horizon: number;
  /** the low sun at the left of the horizon — the light direction */
  sun: string;
  /** the sun's halo */
  sunGlow: string;
}

export const FIELD_GROUND: FieldGround = {
  // A pale, hazy late-day field rather than a night one: the strokes
  // are deep ink and must read as silhouettes. Against a dark sky the
  // character and the sky differed by ~15 levels, so the subject of work
  // 03 was unreadable while its cast shadow was not.
  skyTop: "#b6b1a6",
  skyLow: "#f2e5cd",
  groundFar: "#ded1b8",
  groundNear: "#b3a48b",
  horizon: 265,
  sun: "rgba(255,222,168,0.75)",
  sunGlow: "rgba(255,214,150,0.3)",
};

/**
 * The work's shadow on the field.
 *
 * The low sun is at the left of the horizon, so the shadow runs to the
 * right and is stretched along the ground; the higher up the stroke is,
 * the further its shadow lies from the character. That is what ties the
 * suspended strokes to the field they hang over.
 */
export interface FieldShadow {
  /** the screen y of the shadow's far end (cell px) */
  far: number;
  /** how much of the height the ground plane keeps */
  squash: number;
  /** how far the shadow runs sideways per unit of height */
  shear: number;
  /** the shadow's opacity */
  opacity: number;
  /** the shadow's softness */
  blur: number;
}

export const FIELD_SHADOW: FieldShadow = {
  // The shadow lands just under the horizon and stretches down the near
  // ground, so the character hangs over the field instead of standing on
  // a coloured blob.
  far: 272,
  squash: 0.52,
  shear: 0.3,
  opacity: 0.19,
  blur: 9,
};

export interface FieldFlight {
  /** how far a stroke travels before it settles (comp px) */
  travel: number;
  /** how long one stroke takes to arrive (scene seconds) */
  arrival: number;
  /** the beat between the three structural groups of the character */
  groupBeat: number;
  /** when the departing stroke leaves (scene seconds, from the cut) */
  flourishFrom: number;
  /** when the departing stroke has gone (scene seconds, from the cut) */
  flourishTo: number;
  /** how far the departing stroke travels (screen px) */
  flourishDx: number;
  /** how far the departing stroke falls toward the field (screen px) */
  flourishDy: number;
}

export const FIELD_FLIGHT: FieldFlight = {
  travel: 210,
  arrival: 0.2,
  groupBeat: 0.17,
  // the flourish is timed against the scene, not against a page turn: the
  // character has to be complete and readable before a piece of it leaves.
  flourishFrom: 3.02,
  flourishTo: 3.28,
  flourishDx: 200,
  flourishDy: -12,
};
