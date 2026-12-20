import React from "react";
import {
  compStrokes,
  tintedStrokes,
  StrokeField,
  strokeContours,
  strokeRings,
  clamp01,
  easeOutCubic,
  easeOutBack,
  groupMatrixFor,
} from "./glyph.tsx";
import type { StrokeItem, ContourPath } from "./glyph.tsx";
import type { CompSpec, PropNode } from "../../../pv/model/types.ts";
import { child, children, evalVec } from "../ae/eval.ts";
import { worldMatrix } from "../ae/transform.ts";
import {
  mIdentity,
  mMultiply,
  transformPoint,
  type Mat4,
} from "../ae/mat4.ts";
import {
  SCENE_B_DESIGN,
  evalSceneBActiveStep,
} from "../design/choreography.ts";
import {
  GridRef,
  MASTER_GRID,
  buildSceneBAccordionRig,
} from "../design/rig.ts";
import {
  CUT_BEATS,
  beatToFrame,
  easeInOutCubic,
  expoOut,
  seg,
} from "../design/timeScore.ts";
import { bEntry } from "../design/world.ts";
import {
  COLOR,
  GRID,
  STEP,
  STEP_INFERRED_FILL,
  TOKENS,
} from "../design/tokens.ts";

// Scene B [3.9, 7.96) per SPEC §5 B.
//
// The scene reproduces the ORIGINAL AEP's accordion "how it works" stage:
// four tab cards in the recovered AEP accordion rig, the extracted 筆 glyph
// drawn from the real Restro output geometry, and the AEP "Lens magnifier".
//
// What changed in this revision (owner review of the previous build):
//
// 1. COLOUR HIERARCHY. The AEP paints the character as a black "FUDE outline
//    base" shape with the "FUDE outline inset" shape on top — and the dumped
//    inset fill is #F7F7F7, i.e. the AEP's own character body is NEAR WHITE.
//    The previous build painted that body with a fully saturated step colour
//    (#FF3B30 / #34C759 / #007AFF / #FFCC00) and then drew the analysis on
//    top of it, so the contour of the extended outline, the inferred region,
//    the 29 vertex markers and the source ring all disappeared into the fill.
//    The hierarchy is now inverted on purpose:
//      * the character body is a quiet near-white base that carries only a
//        10% tint of the running step (STEP_FILL) — it recedes;
//      * the analysis owns the saturated ink (STEP_INK): the scanline, the
//        extended contours, the inferred hatch, the vertex markers;
//      * the RUNNING STEP is coded where it does not fight the analysis:
//        the active tab's number and the active card's outline carry the
//        step ink, and the body tint repeats it very quietly.
//    The 4px black contour (the AEP's "outline base") is kept: it is the
//    character's silhouette, not its fill.
//
// 2. FRAMING. The analysed target is the vertical stem of the 聿 whose
//    hidden parts the plugin infers (FUDE extend B / 25 of the 29 FUDE
//    points live in master x 911..985, y 500..908) plus the top-left
//    inference region (FUDE extend A / FUDE inferred, master x 690..849,
//    y 357..416). The active card only spans master x 546..1048 and its
//    vertical window MOVES with the accordion, so the glyph used to be
//    cropped by the card and the analysis was cut in half. The glyph is now
//    placed by an explicit master->screen transform (glyphTransform(t)) that
//    puts the whole analysis envelope inside the card in every step, and
//    the card no longer clips the glyph — the glyph keeps the AEP's bleed
//    (it runs past the card's right edge and off the frame).
//
// 3. LENS. The AEP lens is a 420px disc that magnifies the master region
//    around the focal (771.67, 399.37) 3x and marks the source with a
//    dashed 140px ring at (772,403). The previous build drew the SAME
//    saturated character inside the disc that sat behind it, so the lens
//    read as a flat blob, and it sat on top of the "04 一画ずつに分割"
//    tab row. The lens now
//      * shows the running step's ANALYSIS as line art (not a second copy
//        of the coloured body), so it is unmistakably a different picture;
//      * sits tangent under the dashed source ring, so the ring and the
//        disc read as one magnifier;
//      * clears the bottom tab stack and the analysed stem entirely.
//
// 4. ART-DIRECTOR REVIEW FIXES (this revision).
//    a. FRAMING. The world shot SHOTS.analysis frames the whole 筆 at
//       screen 588..1152: it crosses the 1080 frame edge AND the
//       accordion panel's right edge (1049), so the character was cropped
//       by the frame and the panel never contained it. The panel IS the
//       region under inspection, so scene B re-frames the character INTO
//       it (see SHOTS.analysis in design/world.ts).
//    b. LENS IN FRONT. The panel border and the sliding step tab were
//       painted OVER the lens face, so the chrome drew lines across the
//       magnified picture. The lens (disc + rim + source ring) is now
//       rendered LAST, after the panel and the tabs.
//    c. ONE THING IN THE LOUPE. The lens face used to carry every
//       analysis layer at once (hatch, construction lines, measured
//       vertex rings, the black contour). It now carries ONLY the
//       running step's ink, so one reading survives inside the disc.
//    d. THE SPLIT READS AS A SPLIT. Step 4 draws the 13 REAL per-stroke
//       shapes Restro produced (FUDE S01..S13) as filled pieces with a
//       dark outline, so the character reads as 13 strokes instead of one
//       gold silhouette with fine lines on it.
//
// The rig connection is unchanged: every card, tab, the lens disc, the
// source ring and the focal still come from buildSceneBAccordionRig.

const T0 = 3.9;
const T1 = 7.96;
// Step boundaries single-sourced from the Scene B design spec
// (choreography.ts SCENE_B_DESIGN.stepTimes). The values are the bracket
// midpoints measured from the original AEP frames (red->green in
// (4.688, 5.156], green->blue in (5.625, 6.094], blue->yellow in
// (6.562, 7.031]).
const STEP_T: readonly number[] = SCENE_B_DESIGN.stepTimes;
const STEP_LABELS = [
  "輪郭を解析",
  "輪郭線を延長",
  "隠れた頂点を推定",
  "一画ずつに分割",
];
// AEP step hues (the STEP draft "FUDE outline inset" fills).
// The four step colours are the design package's registered ones.
const STEP_COLORS = [STEP.s1.outline, STEP.s2.outline, STEP.s3.outline, STEP.s4.outline];
// The character's body: the AEP's own inset fill (#F7F7F7) with a 10% step
// tint so the running step still whispers, without competing with the ink.
const STEP_FILL = [STEP.s1.fill, STEP.s2.fill, STEP.s3.fill, STEP.s4.fill];
// The analysis ink: a deeper version of each step hue, saturated enough to
// read on the pale body and on the white lens disc.
const STEP_INK = [STEP.s1.ink, STEP.s2.ink, STEP.s3.ink, STEP.s4.ink];
// Tab typography: one bold run, number + label + inline state suffix.
// The AEP renders the running state as "…中・" and the finished state as
// "…した"; pending rows are the 55% grey #8D8D8D.
const STATE_RUN = "中・";
const STATE_DONE = "した";
const TAB_TEXT_ACTIVE = COLOR.ink;
const TAB_TEXT_PENDING = COLOR.muted;
// The solver's vertex markers keep the AEP's vertex-blue role.
// The solver's markers are the step-3 inference colour from the token
// set (docs/design/01-theme-tokens.md): the registered blue, not a
// darker one invented for the implementation.
const VERTEX_BLUE = STEP.s3.ink;
const MARKER_HALO = COLOR.halo;
const TAB_FONT_SIZE = 28;
// the card's own height: the label must sit inside the card, not on
// its rules (the AEP's 29px card with a 30px label did not)
const TAB_CARD_H = 34;
const TAB_STRIP_H = 30;
const TAB_TEXT_X = 560;

// ---- master -> screen placement of the glyph --------------------------------
// The glyph is drawn 1:1 in master coordinates (the dumped FUDE geometry
// measures (602,297.1)-(1290.5,994.1) in master px) and then mapped to the
// screen by this affine transform. The scale/offset are chosen so that the
// analysis envelope (master x 690..1027, y 357..908) lands inside the
// active card of EVERY step: the card's window moves down 38.667px per
// step, so the envelope has to fit the intersection of the four windows
// (master y 339.5..844.5 at 0.82 scale) with room to spare.
// The character is placed by the shared world (video/src/design/world.ts):
// it arrives on the crossing scene A2 left on screen, at the crossing's
// size, and the camera then travels back to the analysis framing. The
// analysis geometry is in the master's coordinates and is mapped through
// the same placement, so the overlays travel with the character.
const GLYPH_ANCHOR: [number, number] = [690, 357]; // master px (analysis top-left)
/** The character's current placement on screen, from the shared world. */
const placement = (t: number) => {
  const p = bEntry(t);
  return {
    scale: p.scale,
    origin: [
      p.origin[0] + p.scale * GLYPH_ANCHOR[0],
      p.origin[1] + p.scale * GLYPH_ANCHOR[1],
    ] as [number, number],
  };
};

/** The character's transform, from the shared world. */
const glyphTransform = (t: number) => {
  const pl = placement(t);
  return `translate(${pl.origin[0]}px, ${pl.origin[1]}px) scale(${pl.scale}) translate(-${GLYPH_ANCHOR[0]}px, -${GLYPH_ANCHOR[1]}px)`;
};

/** master px -> screen px */
function gx(x: number, t: number): number {
  const pl = placement(t);
  return pl.origin[0] + pl.scale * (x - GLYPH_ANCHOR[0]);
}
function gy(y: number, t: number): number {
  const pl = placement(t);
  return pl.origin[1] + pl.scale * (y - GLYPH_ANCHOR[1]);
}
/** screen px -> master px */
function mx(x: number, t: number): number {
  const pl = placement(t);
  return GLYPH_ANCHOR[0] + (x - pl.origin[0]) / pl.scale;
}
function my(y: number, t: number): number {
  const pl = placement(t);
  return GLYPH_ANCHOR[1] + (y - pl.origin[1]) / pl.scale;
}

// Accordion stage geometry is OWNED by the recovered AEP rig
// (design/rig.ts buildSceneBAccordionRig): stage band x546..1048 y191..967,
// 4 tabs of 38.67px accumulating top-stack/bottom-stack around a rigid
// 660px active slot, plus the 140->420px (300%) lens chain. All rects below
// are read from evaluated rig node worldRects — never hardcoded.
const SCENE_B_GRID = new GridRef(MASTER_GRID);

// Restro pipeline comps (checkpoint = state before the wipe-removal pass
// stripped the analysis layers from the STEP drafts).
const PROC_COMP = "STEP3 infer [checkpoint before wipe removal]";
const SCAN_COMP = "STEP1 outline [checkpoint before wipe removal]";
const POSE = 6.0; // static rest pose for measurement/render of unkeyed layers

// The lens fades in just after the first step starts (measured on the
// original frames: absent at 4.6875, fully in by 5.156) and leaves with the
// stage at 7.917.
const LENS_FADE_IN = [4.94, 5.0];
const LENS_OUT = 7.917;
// The lens disc's centre ON SCREEN. Chosen so that the disc is tangent
// under the dashed source ring (which the T transform puts at screen
// (727.2, 377.7) with r 57.4) and clear of both the analysed stem (screen
// x 841..903) and the bottom tab stack (master y 855.5 and down).
//
// r38: the disc is bigger (see the rig call below), so the centre drops
// to 600 — the enlarged circle then spans screen y 439..761, clear of
// the source ring above (ends 443) and of the pending step cards below
// (start 760).
const LENS_SCREEN_CENTER: [number, number] = [690, 600];
// The lens chain (r38): the source region and the magnification both
// grow, so the magnified picture shows more of the drawing instead of
// the same patch harder. Display = 168 * 2.75 = 462 master px, which is
// 322px on the 1080x1080 output.
const LENS_SOURCE_D = 168;
const LENS_ZOOM = 2.75;

function lensStepIndex(t: number): number {
  // The lens shows the running step's analysis, so it follows the stage.
  return stepIndex(t);
}

// ---- real inferred-vertex extraction ---------------------------------------
// "FUDE points" stores the solver's inferred vertices as 29 size-0 ellipse
// markers. Ellipse geometry is never emitted as paths, so we walk the vector
// tree exactly like glyph.tsx's contour collector and read each ellipse
// center through the same group/world matrix composition — the positions
// ARE Restro's output, only repainted as markers.

const ELLIPSE = "ADBE Vector Shape - Ellipse";
const TRANSFORM_GROUP = "ADBE Vector Transform Group";
const SHAPE_GROUP = "ADBE Vector Shape - Group";
const VECTOR_GROUP = "ADBE Vector Group";
const VECTORS_GROUP = "ADBE Vectors Group";

function collectEllipseCenters(
  node: PropNode,
  m: Mat4,
  t: number,
  wm: Mat4,
  out: number[][],
): void {
  for (const k of children(node)) {
    if (k.matchName === TRANSFORM_GROUP) continue;
    const sub = children(k);
    const tf = sub.find((c) => c.matchName === TRANSFORM_GROUP);
    const m2 = tf ? mMultiply(m, groupMatrixFor(tf, t)) : m;
    if (k.matchName === ELLIPSE) {
      const ep = evalVec(child(k, "ADBE Vector Ellipse Position"), t, 2);
      const M = mMultiply(wm, m2);
      out.push(transformPoint(M, ep[0] ?? 0, ep[1] ?? 0, 0));
      continue;
    }
    if (
      k.matchName === VECTOR_GROUP ||
      k.matchName === VECTORS_GROUP ||
      k.matchName === SHAPE_GROUP ||
      (k.properties ?? []).length > 0
    ) {
      collectEllipseCenters(k, m2, t, wm, out);
    }
  }
}

function inferredPoints(comp: CompSpec, t: number): [number, number][] {
  const layer = comp.layers.find((l) => l.name === "FUDE points");
  if (!layer?.shapes) return [];
  const cache = new Map<number, ReturnType<typeof worldMatrix>>();
  const w = worldMatrix(layer, comp.layers, t, cache);
  const pts: number[][] = [];
  collectEllipseCenters(layer.shapes, mIdentity(), t, w.matrix, pts);
  return pts
    .map((p) => [p[0], p[1]] as [number, number])
    .filter((p) => isFinite(p[0]) && isFinite(p[1]));
}

// ---- per-stroke step-4 presentation -----------------------------------------

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [r + m, g + m, b + m];
}

// stroke writing order = the S-number in the dumped layer name
function strokeOrderIndex(name: string): number {
  const m = /S(\d+)/.exec(name);
  return m ? parseInt(m[1], 10) : 99;
}

interface BData {
  comp: CompSpec;
  scanComp: CompSpec;
  strokes: StrokeItem[];
  outlineBase: StrokeItem;
  outlineInset: StrokeItem;
  extendA: ContourPath[];
  extendB: ContourPath[];
  inferred: StrokeItem;
  inferredContours: ContourPath[];
  outlineBaseContours: ContourPath[];
  outlineInsetContours: ContourPath[];
  points: [number, number][];
  // comp-space vertices of the step-2 analysis strokes (extend A/B +
  // inferred render) — used only to aim the lens at content-dense windows
  analysisPts: [number, number][];
  scanline: StrokeItem;
  outlineBaseTint: StrokeItem;
  edgeContours: ContourPath[][];
  selContours: ContourPath[];
  // real anchor vertices of the extracted outline (base+inset rings) and of
  // the extend A/B paths — plotted as dots so step2's blue solver markers
  // read as NEWLY INFERRED vertices against existing junctions, and step1's
  // green nodes mark the extension joints
  existingVerts: [number, number][];
  extendVerts: [number, number][];
  // the 13 real per-stroke contours of the 筆 (Restro's own output),
  // used for the step-4 "一画ずつに分割" split
  splitContours: ContourPath[][];
  // per-piece fill for the split: one tight gold family with a lightness
  // stair, so overlapping pieces still read as separate strokes
  pieceFills: string[];
  // lens focal anchors (comp space): where each step's analysis actually
  // happens, so the loupe follows the running work instead of parking on
  // one junction (r4 review: "the inset covers part of the glyph without
  // following the action")
  extendCentroid: [number, number];
  inferCentroid: [number, number];
  // step-2 solver markers in angular propagation order + their mean
  // radius around the glyph centroid — the loupe's focal rides the
  // frontier of the marker wave
  markerAngles: number[];
  markerRadius: number;
  // step-4 split pieces' centroids in strokes[] order
  splitCenters: [number, number][];
  finalItems: StrokeItem[];
  edgeColors: string[]; // darker per-stroke edge tone matching finalItems
  selIndex: number;
  rankOf: number[]; // strokes[] index -> writing-order rank
  displace: [number, number][]; // strokes[] index -> comp-space offset at full reveal
  glyphCenter: [number, number];
}

let cached: BData | null = null;

function glyphData(): BData {
  if (cached) return cached;
  const { comp, strokes } = compStrokes(PROC_COMP, {
    pattern: /^FUDE S\d+/,
    poseT: POSE,
  });
  const outlineBaseRes = compStrokes(PROC_COMP, {
    pattern: /^FUDE outline base/,
    poseT: POSE,
  });
  const outlineInsetRes = compStrokes(PROC_COMP, {
    pattern: /^FUDE outline inset/,
    poseT: POSE,
  });
  const outlineBase = outlineBaseRes.strokes[0];
  const outlineInset = outlineInsetRes.strokes[0];
  if (!outlineBase || !outlineInset)
    throw new Error("FUDE outline base/inset not found");

  const extendAItem = compStrokes(PROC_COMP, {
    pattern: /^FUDE extend A/,
    poseT: POSE,
  }).strokes[0];
  const extendBItem = compStrokes(PROC_COMP, {
    pattern: /^FUDE extend B/,
    poseT: POSE,
  }).strokes[0];
  const inferredItem = compStrokes(PROC_COMP, {
    pattern: /^FUDE inferred/,
    poseT: POSE,
  }).strokes[0];
  if (!extendAItem || !extendBItem || !inferredItem)
    throw new Error("FUDE extend/inferred not found");

  const scanRes = compStrokes(SCAN_COMP, {
    pattern: /^FUDE scanline/,
    poseT: POSE,
  });
  const scanline = scanRes.strokes[0];
  if (!scanline) throw new Error("FUDE scanline not found");

  const outlineBaseContours = strokeContours(comp, outlineBase, POSE);
  const outlineInsetContours = strokeContours(comp, outlineInset, POSE);
  // rings carry every bezier anchor (690 pts) — subsample to a dotted
  // measured-contour baseline so it reads as vertex evidence, not a blob
  const existingVertsAll = [
    ...strokeRings(comp, outlineBase, POSE).flat(),
    ...strokeRings(comp, outlineInset, POSE).flat(),
  ];
  const existingVerts = existingVertsAll.filter((_, i) => i % 16 === 0);
  const inferredContours = strokeContours(comp, inferredItem, POSE);
  const extendA = strokeContours(comp, extendAItem, POSE);
  const extendB = strokeContours(comp, extendBItem, POSE);
  const extendVerts = [
    ...strokeRings(comp, extendAItem, POSE).flat(),
    ...strokeRings(comp, extendBItem, POSE).flat(),
  ];
  const points = inferredPoints(comp, POSE);

  // glyph centroid from stroke bbox centers
  let cx = 0;
  let cy = 0;
  for (const s of strokes) {
    cx += s.center[0];
    cy += s.center[1];
  }
  cx /= strokes.length;
  cy /= strokes.length;
  const glyphCenter: [number, number] = [cx, cy];

  // selected stroke: widest bbox (a long horizontal reads clearly)
  let selIndex = 0;
  let selW = -1;
  strokes.forEach((s, i) => {
    const w = s.bbox[2] - s.bbox[0];
    if (w > selW) {
      selW = w;
      selIndex = i;
    }
  });

  // writing-order rank per strokes[] index
  const order = strokes
    .map((s, i) => ({ i, k: strokeOrderIndex(s.name) }))
    .sort((a, b) => a.k - b.k);
  const rankOf = new Array(strokes.length).fill(0);
  order.forEach((o, r) => {
    rankOf[o.i] = r;
  });

  // outward displacement per stroke (comp units) — kept minimal: the split
  // must read as strokes peeling off ONE parent glyph at their analyzed
  // positions, not parts flying away into separate shapes
  const displace: [number, number][] = strokes.map((s, i) => {
    const dx = s.center[0] - glyphCenter[0];
    const dy = s.center[1] - glyphCenter[1];
    const d = Math.hypot(dx, dy) || 1;
    const dist = 4 + (rankOf[i] % 3) * 2;
    return [(dx / d) * dist, (dy / d) * dist];
  });

  // per-stroke palette: ONE tight amber family — separation is carried by
  // the staggered reveal, not by a rainbow that reads as decorative palette
  const tintOf = (i: number): [number, number, number] => {
    if (i === selIndex) return hslToRgb(44, 0.9, 0.42);
    const hue = 44 + ((i * 7) % 4);
    const light = 0.34 + (((i * 11) % 5) - 2) * 0.02;
    return hslToRgb(hue, 0.78, light);
  };
  const finalItems = tintedStrokes(strokes, (_item, i) => tintOf(i));
  const edgeColors = strokes.map((_s, i) => {
    const [r, g, b] = tintOf(i);
    return `rgb(${Math.round(r * 100)},${Math.round(g * 100)},${Math.round(
      b * 100,
    )})`;
  });

  // The AEP STEP drafts paint the character as two stacked vector layers:
  //   "FUDE outline base"  — the black shape (the contour rim)
  //   "FUDE outline inset" — the step-coloured shape drawn on top
  // In the recovered dump both carry the same path, so the rim is produced
  // by stroking the real contour path and filling the same path on top.
  const outlineBaseTint = tintedStrokes([outlineBase], () => {
    const n = parseInt(STEP_COLORS[0].slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  })[0];

  // red-tinted scanline clone (real scan path, recolored to analysis red and
  // widened so the sweep reads at 1080p)
  const scanRed = tintedStrokes([scanline], () => {
    const n = parseInt(STEP_COLORS[0].slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  })[0];
  widenStroke(scanRed.layer.shapes, 7);

  cached = {
    comp,
    scanComp: scanRes.comp,
    strokes,
    outlineBase,
    outlineInset,
    extendA,
    extendB,
    inferred: inferredItem,
    inferredContours,
    outlineBaseContours,
    outlineInsetContours,
    points,
    analysisPts: [
      ...extendAItem.points,
      ...extendBItem.points,
      ...inferredItem.points,
    ],
    scanline: scanRed,
    outlineBaseTint,
    edgeContours: strokes.map((s) => strokeContours(comp, s, POSE)),
    selContours: strokes.length
      ? strokeContours(comp, strokes[selIndex], POSE)
      : [],
    existingVerts,
    extendVerts,
    splitContours: strokes.map((s) => strokeContours(comp, s, POSE)),
    pieceFills: strokes.map((_, i) => {
      const [r, g, b] = hslToRgb(44, 0.5, 0.6 + (i % 3) * 0.06);
      return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
    }),
    finalItems,
    edgeColors,
    selIndex,
    rankOf,
    displace,
    glyphCenter,
    extendCentroid: (() => {
      let x = 0, y = 0;
      for (const p of extendVerts) { x += p[0]; y += p[1]; }
      return extendVerts.length ? ([x / extendVerts.length, y / extendVerts.length] as [number, number]) : glyphCenter;
    })(),
    inferCentroid: (() => {
      let x = 0, y = 0;
      for (const p of points) { x += p[0]; y += p[1]; }
      return points.length ? ([x / points.length, y / points.length] as [number, number]) : glyphCenter;
    })(),
    markerAngles: (() => {
      // same angular propagation order the markers pop in (component's
      // markerRank): sorted by atan2 around the glyph centroid
      const sorted = points
        .map((p) => Math.atan2(p[1] - glyphCenter[1], p[0] - glyphCenter[0]))
        .sort((a, b) => a - b);
      return sorted;
    })(),
    markerRadius: (() => {
      const rs = points.map((p) => Math.hypot(p[0] - glyphCenter[0], p[1] - glyphCenter[1]));
      return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0;
    })(),
    splitCenters: strokes.map((s) => s.center as [number, number]),
  };
  return cached;
}

// bump every vector stroke width in a shape tree (comp units)
function widenStroke(node: PropNode | undefined, w: number): void {
  if (!node) return;
  if (node.matchName === "ADBE Vector Stroke Width") {
    node.value = w;
    node.keys = undefined;
  }
  for (const p of node.properties ?? []) widenStroke(p, w);
}

// DrawnContours: ContourField variant where each item draws ON along its
// real bezier path (dash reveal over pathLength=1) instead of fading in.
// This is what makes each step read as an operation producing geometry —
// the scanline finds the contour, the extension strokes literally draw
// outward, the inferred boundary draws around the inferred regions —
// rather than four static layer swaps (whole-film M3 v14 critique).
const DrawnContours: React.FC<{
  comp: CompSpec;
  contours: ContourPath[][];
  color: string;
  width: number;
  itemOpacity?: (i: number) => number;
  itemColor?: (i: number) => string | undefined;
  itemTransform?: (i: number) => string | undefined;
  // draw fraction 0..1 per item; <1 renders a partial dash from path start
  itemProgress: (i: number) => number;
}> = ({
  comp,
  contours,
  color,
  width,
  itemOpacity,
  itemColor,
  itemTransform,
  itemProgress,
}) => (
  <svg
    width={comp.width}
    height={comp.height}
    viewBox={`0 0 ${comp.width} ${comp.height}`}
    style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
  >
    {contours.map((paths, i) => {
      const p = clamp01(itemProgress(i));
      const op = itemOpacity ? itemOpacity(i) : 1;
      if (p <= 0 || op <= 0) return null;
      return (
        <g
          key={i}
          opacity={op}
          transform={itemTransform ? itemTransform(i) : undefined}
        >
          {/* r31: the analysis ink is 2-3px over the confirmed grid, so
              it read as dirt on the drafting table rather than as the
              analysis itself. A white underlay under each path gives the
              ink its own ground without touching the confirmed
              background (G1's "解析" has to be readable; G4 forbids
              fading the grid instead). */}
          {paths.map((cp, j) => (
            <path
              key={`h${j}`}
              d={cp.d}
              transform={cp.matrix}
              fill="none"
              stroke={COLOR.card}
              strokeWidth={width + 3.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.92}
            />
          ))}
          {paths.map((cp, j) => (
            <path
              key={j}
              d={cp.d}
              transform={cp.matrix}
              fill="none"
              stroke={itemColor ? itemColor(i) ?? color : color}
              strokeWidth={width}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={p >= 1 ? undefined : `${p} 1.4`}
            />
          ))}
        </g>
      );
    })}
  </svg>
);

// SplitFields: the step-4 "一画ずつに分割" reveal. Each real per-stroke
// shape lands as a FILLED piece with a dark outline, in writing order —
// a stroke is a shape, not a line, so the split reads as 13 separate
// pieces peeling off the parent glyph instead of fine lines on one
// silhouette (r3 review). The fill stamps on quickly while the outline
// still draws along the real path.
const SplitFields: React.FC<{
  comp: CompSpec;
  contours: ContourPath[][];
  fill: string;
  fillOf?: (i: number) => string;
  edge: string;
  edgeWidth: number;
  itemOpacity?: (i: number) => number;
  itemTransform?: (i: number) => string | undefined;
  itemProgress: (i: number) => number;
}> = ({ comp, contours, fill, fillOf, edge, edgeWidth, itemOpacity, itemTransform, itemProgress }) => (
  <svg
    width={comp.width}
    height={comp.height}
    viewBox={`0 0 ${comp.width} ${comp.height}`}
    style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
  >
    {contours.map((paths, i) => {
      const p = clamp01(itemProgress(i));
      const op = itemOpacity ? itemOpacity(i) : 1;
      if (p <= 0 || op <= 0) return null;
      // The OUTLINE runs ahead of the fill. The fill used to saturate at
      // 62% of the piece's progress while the outline's dash was still
      // only at the piece's own progress, so up to 37% of a piece's
      // boundary was missing while its fill was already opaque — the
      // long bottom stroke's edge visibly dropped out (r6 review, 7.5s).
      // A piece now floods in behind an edge that is already drawn.
      const edgeP = clamp01(p * 1.25);
      const fillP = clamp01((p - 0.4) * 2.2);
      if (fillP <= 0 && edgeP <= 0) return null;
      return (
        <g
          key={i}
          opacity={op}
          transform={itemTransform ? itemTransform(i) : undefined}
        >
          {paths.map((cp, j) => (
            <path
              key={j}
              d={cp.d}
              transform={cp.matrix}
              fill={fillOf ? fillOf(i) : fill}
              fillOpacity={fillP}
              stroke="none"
            />
          ))}
          {paths.map((cp, j) => (
            <path
              key={`e${j}`}
              d={cp.d}
              transform={cp.matrix}
              fill="none"
              stroke={edge}
              strokeWidth={edgeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={edgeP >= 1 ? undefined : `${edgeP} 1.4`}
              opacity={1}
            />
          ))}
        </g>
      );
    })}
  </svg>
);

// current step index from STEP_T boundaries
function stepIndex(t: number): number {
  return Math.max(
    0,
    STEP_T.reduce((acc, st, i) => (t >= st ? i : acc), 0),
  );
}

// per-step target value lookup (instant step semantics; ramps are applied
// separately where a transition is wanted)
function stepVal(t: number, vals: number[]): number {
  return vals[stepIndex(t)];
}

const ramp = (t: number, a: number, b: number) =>
  easeOutCubic(clamp01((t - a) / (b - a)));

// The character shape: the real contour paths of the AEP's "FUDE outline
// base" layer, painted as plain SVG paths so the step-coloured inset can be
// eroded (the AEP paints a black base shape with the colour shape 4px
// inside it — that difference IS the black contour).
//
// Rendered as an SVG <g> so the same component can be used both in the
// full-frame stage SVG and inside the lens' magnified <g>.
const CharPaths: React.FC<{
  contours: ContourPath[];
  fill: string;
  /** erode the fill by 4px (the AEP's outline inset) */
  inset?: boolean;
  filterId?: string;
  opacity?: number;
  /** line-art mode: the lens shows the contour, not a second coloured body */
  line?: boolean;
  lineWidth?: number;
}> = ({ contours, fill, inset, filterId, opacity = 1, line, lineWidth = 2 }) => (
  <>
    {inset && filterId && (
      <defs>
        <filter
          id={filterId}
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feMorphology operator="erode" radius="4" />
        </filter>
      </defs>
    )}
    <g
      filter={inset && filterId ? `url(#${filterId})` : undefined}
      opacity={opacity}
    >
      {contours.map((cp, i) => (
        <path
          key={i}
          d={cp.d}
          transform={cp.matrix}
          fill={line ? "none" : fill}
          fillRule="nonzero"
          stroke={line ? fill : undefined}
          strokeWidth={line ? lineWidth : undefined}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </g>
  </>
);

// Full-frame stage SVG wrapper for the character.
const CharShape: React.FC<{
  contours: ContourPath[];
  fill: string;
  inset?: boolean;
  filterId?: string;
  opacity?: number;
  line?: boolean;
  lineWidth?: number;
}> = (props) => (
  <svg
    width={1080}
    height={1080}
    viewBox="0 0 1080 1080"
    style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
  >
    <CharPaths {...props} />
  </svg>
);

export const SceneB: React.FC<{ t: number }> = ({ t }) => {
  // The stage mounts this scene from 3.85 (see STAGE_SCENES); the guard
  // matches so the entrance ramp below is already running at mount.
  if (t < 3.85 || t >= T1) return null;
  const d = glyphData();
  if (!d.strokes.length) return null;

  // The entrance is under way before the nominal boundary so the stage
  // is never empty between A2's fade tail and the glyph's arrival. It
  // used to start at 3.82, so the 「筆」 was already 75% present while
  // the A3 bridge's giant 解 was still fading up underneath it and the
  // two silhouettes merged (r6 review, 4.00s). The 筆 now arrives with
  // the bridge, not under it.
  // The reveal arrives WHILE scene A2 is still leaving: the stage is
// never empty between the acts (the independent review of r45 and r47
// both read the hand-off as a faint panel over an empty stage).
const appear = ramp(t, 3.9, 4.3);
  const cur = stepIndex(t);
  // Accordion rig: fractional activeStep drives tab stacking AND the slot
  // position continuously (0.22s transitions), matching AEP P19..22.
  const activeStep = evalSceneBActiveStep(t);
  // The lens disc's centre is authored on SCREEN and converted back to
  // master space for the rig, so the disc keeps the AEP's 420px / 3x
  // relation to the 140px source ring while sitting in its new place.
  const LENS_DISPLAY_CENTER: [number, number] = [
    mx(LENS_SCREEN_CENTER[0], t),
    my(LENS_SCREEN_CENTER[1], t),
  ];
  const rig = buildSceneBAccordionRig(SCENE_B_GRID, {
    activeStep,
    lensDisplayCenter: LENS_DISPLAY_CENTER,
    // The loupe used to be a 292px screen disc sitting over the LEFT
    // 59% of the character for the whole of scene B, hiding exactly the
    // seams the full-character view has to show (r6 review: the
    // magnifier covers the left side of 「筆」 throughout). It is now a
    // 214px disc, tangent to its source ring, and its face is not
    // opaque — the character reads through it.
    //
    // r38 (the current SPEC's B clause): 「レンズ自体の画面上の表示面積を
    // 十分に拡大し、詳細な処理が見えるようにする。内部倍率を上げるだけ
    // では不足。」 The 214px disc failed that: on the 1080x1080 output it
    // was a pale disc in which the analysis could not be read at all —
    // the vertex markers, the extended contours and the inferred region
    // were all sub-pixel. The lens is now 322px on the output (a 462px
    // master disc) and its source region grows with it (168 master px
    // against 140), so the magnified picture shows MORE of the drawing,
    // not merely the same patch harder. The disc's centre moves down to
    // (690, 600) so the bigger circle still clears the dashed source ring
    // above it and the pending step cards below.
    lensZoom: LENS_ZOOM,
    lensSourceDiameter: LENS_SOURCE_D,
  });
  const rect = (id: string) => rig.nodes.get(id)!.worldRect!;

  // ---- AEP card geometry (all read from rig nodes) ------------------------
  // bTabCard_k  : the 504x29 outlined tab card (top stack / bottom stack /
  //               sliding during a transition).
  // bStepCard_k : the 621px tall active card of step k (top 224+38.667k,
  //               bottom 845+38.667k).
  const tabCards = STEP_LABELS.map((_, k) => {
    const r = rect(`bTabCard_${k}`);
    const top = Math.floor(r.y);
    return {
      x: Math.round(r.x),
      y: top,
      w: Math.round(r.w),
      // the card's bottom edge = the top of the expanded card below it
      bottom: top + 28,
    };
  });
  const stepCards = STEP_LABELS.map((_, k) => {
    const r = rect(`bStepCard_${k}`);
    return { x: Math.round(r.x), w: Math.round(r.w), bottom: Math.floor(r.y + r.h) };
  });

  // The expanded card of the CURRENT step: its top edge is the active tab's
  // bottom edge, its bottom edge is the fixed 845+38.667k line.
  const activeTop = tabCards[cur].bottom;
  const activeBottom = stepCards[cur].bottom;
  // While the accordion is still sliding to the current step, the PREVIOUS
  // step's character stays visible ABOVE the sliding tab (the original AEP
  // shows the red 筆 above the moving "02" tab and the green one below it).
  const prevVisible = cur > 0 && activeStep < cur - 1e-6;
  const prevTop = stepCards[cur - 1]
    ? Math.floor(rect(`bStepCard_${cur - 1}`).y)
    : activeTop;

  // ---- analysis layer visibility -------------------------------------------
  // Analysis layers fade out over the last few frames BEFORE reconstruction
  // begins so the step4 boundary is a natural hand-off, not a hard pop.
  // wu-b-v20: the analysis stack retires BEFORE the split populates so a
  // partial yellow fill never shares the frame with a fading blue
  // inferred boundary (v19-r4 FAIL: blue outline visible over partial
  // fill at f170-178). Fade now runs 6.80->6.96 — fully drawn inferred
  // boundary holds ~0.1s, then hands off to the gray ghosts as the first
  // strokes start at 6.95.
  // The analysis recedes over half a second while the split is drawn on
  // top of it. It used to be removed in four frames, which read as the
  // evidence being deleted rather than as one drawing becoming another
  // (SPEC section 5 B: the accumulation is about what is added, and the
  // subject must stay legible throughout).
  const analysisGate = 1 - easeInOutCubic(seg(t, STEP_T[3] - 0.35, STEP_T[3] + 0.15));

  // real scanline sweep: visible only through the 輪郭を解析 window
  const scanOp =
    ramp(t, 4.28, 4.42) * (1 - ramp(t, 4.7, 4.94)) * appear;

  // ---- per-step draw-on schedules ---------------------------------------
  // Each step's real intermediate geometry draws along its own path across
  // most of its window, so the ~0.9s step reads as work in progress.
  // Progress is independent of the hold/ghost opacity gates below.
  const extendPaths = [...d.extendA, ...d.extendB];
  const extendItems = extendPaths.map((c) => [c]);
  const inferItems = d.inferredContours.map((c) => [c]);
  const drawExtend = (i: number) =>
    clamp01((t - (STEP_T[1] + 0.08 + i * 0.036)) / 0.34);
  // wu-b-v19: inferred boundary draw-on is delayed until AFTER the solver
  // markers finish propagating (cause -> effect). Markers now run a
  // compressed stagger (last one lands ~6.55s); the 4 inferred-contour
  // paths draw 6.58->6.86, i.e. f158->f164.6 — fully drawn before the
  // analysisGate fade (6.88+) and before the step3 boundary (6.95).
  const drawInfer = (i: number) =>
    clamp01((t - (STEP_T[2] + 0.53 + i * 0.028)) / 0.2);

  // step1: real extended contours — draw on staggered in dump order, hold
  // as context into step2, recede before reconstruction
  const extendOp = stepVal(t, [0, 1, 0.35, 0]) * appear * analysisGate;

  // step2: Restro's own inferred render + the 29 real inferred vertex
  // markers. Markers pop in angular order around the glyph centroid so the
  // inference visibly propagates across the skeleton instead of appearing
  // as an unordered dot dump.
  const inferOp =
    ramp(t, STEP_T[2] + 0.3, STEP_T[2] + 0.62) *
    stepVal(t, [0, 0, 1, 0]) *
    appear *
    analysisGate;
  const markerRank = new Map<number, number>();
  {
    const orderIdx = d.points
      .map((p, j) => ({
        j,
        a: Math.atan2(
          p[1] - d.glyphCenter[1],
          p[0] - d.glyphCenter[0],
        ),
      }))
      .sort((a, b) => a.a - b.a);
    orderIdx.forEach((o, r) => markerRank.set(o.j, r));
  }
  const markerOp = (j: number) => {
    const r = markerRank.get(j) ?? j;
    // compressed propagation (wu-b-v19): 0.016->0.009 stagger, 0.2->0.15s
    // pop, so the full 29-marker set lands by ~6.55s and the inferred
    // boundary can draw afterwards within the same step window
    const p = easeOutBack(
      clamp01((t - (STEP_T[2] + 0.1 + r * 0.009)) / 0.15),
    );
    return clamp01(p) * stepVal(t, [0, 0, 1, 0]) * appear * analysisGate;
  };

  // step3 (一画ずつに分割): the AEP's fourth STEP draft is the SAME extracted
  // contour; the "split" the label promises is the per-stroke decomposition
  // of the character, and the dumped Restro output carries exactly that:
  // 13 real per-stroke shapes (FUDE S01..S13). The split now outlines
  // those real per-stroke contours in the step's ink, in writing order,
  // each peeling a couple of pixels off the parent glyph — so the label is
  // demonstrated by real geometry and the body stays a quiet base.
  const splitGate = stepVal(t, [0, 0, 0, 1]) * appear;
  const drawSplit = (i: number) => {
    const rank = d.rankOf[i] ?? i;
    return clamp01((t - (STEP_T[3] + 0.12 + rank * 0.045)) / 0.26);
  };
  const splitTransform = (i: number) => {
    const [dx, dy] = d.displace[i] ?? [0, 0];
    return `translate(${dx}px, ${dy}px)`;
  };
  // The body keeps its tone in step 4: the split is ADDED to the drawing,
  // it does not replace it. (Fading the body would reveal the black base
  // shape underneath and darken the character instead of quieting it.)

  // real vertex dots: outline anchor points ride the outline's own ghost
  // schedule; extend joints ride the extend hold. In step2 the blue solver
  // markers pop ON TOP of these existing vertices, so "hidden vertex
  // inference" reads as new dots appearing among known junctions.
  const vertBaseOp =
    ramp(t, 4.5, 4.9) *
    stepVal(t, [0.55, 0.4, 0.05, 0]) *
    (1 - 0.6 * ramp(t, STEP_T[2] + 0.1, STEP_T[2] + 0.5)) *
    appear *
    analysisGate;
  // extend joints recede once inference starts so the blue solver markers
  // own the "new vertices" read
  const vertExtendOp =
    extendOp * 0.9 * (1 - 0.55 * ramp(t, STEP_T[2], STEP_T[2] + 0.4));
  // all four step items list from the start of B; state tracks progress
  const labelStates = STEP_T.map((st, i) => {
    const active = t >= st && (i === 3 || t < STEP_T[i + 1]);
    const done = t >= st + 0.95 || i < cur;
    return { active, done };
  });

  // ---- the character: quiet body + black contour --------------------------
  // The STEP draft comp space IS master space (the dumped FUDE geometry
  // measures (602,297.1)-(1290.5,994.1) in master px), so the character is
  // drawn with NO fit transform of its own and mapped to the screen by
  // glyphTransform(t).
  //
  // The AEP paints the character as two stacked vector layers: the black
  // "FUDE outline base" shape and the "FUDE outline inset" shape, the
  // latter 4px inside the former — so the 4px BLACK contour is simply the
  // base shape showing around the inset. The recovered dump carries both
  // shapes on the same path, so the inset is reproduced with a 4px erosion
  // of the real contour path. The inset fill is the AEP's own near-white
  // (#F7F7F7) with a 10% step tint.
  // The character's body colour used to flip in a SINGLE FRAME at each
  // step boundary: the contour geometry is step-independent, so the
  // colour was the only thing that changed, and the whole 筆 went from
  // blue to gold between two samples — the change pulled the eye off the
  // first stroke separation (r6 review, 6.5-7.0s). The tint now
  // cross-fades across the boundary instead.
  const mixHex = (a: string, b: string, k: number): string => {
    const hx = (c: string) => parseInt(c.slice(1), 16);
    const m = (x: number, y: number) => Math.round(x + (y - x) * k);
    return `rgb(${m((hx(a) >> 16) & 255, (hx(b) >> 16) & 255)},${m((hx(a) >> 8) & 255, (hx(b) >> 8) & 255)},${m(hx(a) & 255, hx(b) & 255)})`;
  };
  const bodyFillFor = (k: number): string => {
    if (k <= 0) return STEP_FILL[0];
    const prev = STEP_FILL[k - 1];
    const now = STEP_FILL[k];
    const u = easeInOutCubic(seg(t, STEP_T[k] - 0.3, STEP_T[k] + 0.3));
    return u <= 0 ? prev : mixHex(prev, now, u);
  };
  // The active card's outline ink used to snap in a single frame at each
  // step boundary (blue -> olive at 6.8s read as a hard flip while the
  // accordion row moved at the same beat — r32 blind review, unmet 2).
  // It now cross-fades across the same ±0.3s window as the body tint.
  const cardInkFor = (k: number): string => {
    if (k <= 0) return STEP_INK[0];
    const prev = STEP_INK[k - 1];
    const now = STEP_INK[k];
    const u = easeInOutCubic(seg(t, STEP_T[k] - 0.3, STEP_T[k] + 0.3));
    return u <= 0 ? prev : mixHex(prev, now, u);
  };

  const charPaths = (
    k: number,
    boost = 1,
    filterId = "scene-b-ink-inset",
    line = false,
    bodyBoost = 1,
  ) => (
    <>
      {/* the black base shape (the AEP's "FUDE outline base") — the
          character's silhouette; it stays solid so the drawing never
          dissolves, even when the body recedes for the step-4 split */}
      <CharPaths
        contours={d.outlineBaseContours}
        fill={line ? COLOR.ink : COLOR.frame}
        line={line}
        lineWidth={1.6}
        opacity={Math.min(1, appear * boost)}
      />
      {/* the body shape (the AEP's "FUDE outline inset") */}
      {!line && (
        <CharPaths
          contours={d.outlineBaseContours}
          fill={bodyFillFor(k)}
          inset
          filterId={filterId}
          opacity={Math.min(1, appear * boost * bodyBoost)}
        />
      )}
    </>
  );

  const charLayers = (
    k: number,
    boost = 1,
    filterId = "scene-b-ink-inset",
    line = false,
    bodyBoost = 1,
  ) => (
    <svg
      width={1080}
      height={1080}
      viewBox="0 0 1080 1080"
      style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
    >
      {charPaths(k, boost, filterId, line, bodyBoost)}
    </svg>
  );

  // ---- analysis overlays (the ink; the body is only the base) -------------
  // Every overlay is drawn in the step's ink so it reads on the pale body,
  // and the same fragment is reused inside the lens, where it is magnified
  // 3x and therefore becomes the detail view of the analysis.
  //
  // `onlyStep` restricts the stack to ONE step's ink — the lens passes the
  // running step so the loupe carries a single reading instead of every
  // analysis layer at once (r3 review: hatch + construction lines + vertex
  // rings + contour all competing inside the disc). `lite` additionally
  // drops the context layers that are not the running step's own ink:
  // the pre-existing vertex dots and the inferred-region hatch fill.
  const analysisLayers = (idSuffix: string, onlyStep?: number, lite = false) => {
    const showStep = (steps: number[]) =>
      onlyStep === undefined || steps.includes(onlyStep);
    return (
    <>
      {/* step0/1: the REAL anchor vertices of the extracted outline, plotted
          as dots so later inferred markers have a visible baseline */}
      {!lite && showStep([0, 1]) && (
      <svg
        width={d.comp.width}
        height={d.comp.height}
        viewBox={`0 0 ${d.comp.width} ${d.comp.height}`}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        {vertBaseOp > 0 &&
          d.existingVerts.map((p, j) => (
            <circle
              key={j}
              cx={p[0]}
              cy={p[1]}
              r={4}
              fill="none"
              stroke={COLOR.ink}
              strokeWidth={2.2}
              strokeDasharray="3 2.5"
              opacity={Math.min(1, vertBaseOp * 0.8)}
            />
          ))}
      </svg>
      )}
      {/* step0: real Restro scanline sweep (animated layer position).
          The dumped sweep starts at comp y223 — above the glyph top — which
          would cross the step-tab band; clip the render to comp y>=310 so
          the visible sweep begins at the glyph's top edge, same as a
          viewport/mask bound. */}
      {showStep([0]) && (
      <div
        style={{
          position: "absolute",
          inset: 0,
          clipPath: "inset(310px 0 0 0)",
        }}
      >
        <StrokeField
          comp={d.scanComp}
          strokes={[d.scanline]}
          poseT={t}
          strokeOpacity={() => scanOp}
        />
      </div>
      )}
      {/* step1: real extended contours (FUDE extend A + B), drawn on along
          their real paths in dump order — the step's ink on the quiet body */}
      {showStep([1]) && (
      <DrawnContours
        comp={d.comp}
        contours={extendItems}
        color={STEP_INK[1]}
        width={3.4}
        itemOpacity={() => Math.min(1, extendOp)}
        itemProgress={drawExtend}
      />
      )}
      {/* step1: real vertices of the extend A/B paths as joint nodes */}
      {!lite && showStep([1]) && (
      <svg
        width={d.comp.width}
        height={d.comp.height}
        viewBox={`0 0 ${d.comp.width} ${d.comp.height}`}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        {vertExtendOp > 0 &&
          d.extendVerts.map((p, j) => (
            <circle
              key={j}
              cx={p[0]}
              cy={p[1]}
              r={3.6}
              fill="none"
              stroke={COLOR.ink}
              strokeWidth={2}
              opacity={Math.min(1, vertExtendOp * 0.8)}
            />
          ))}
      </svg>
      )}
      {/* step2: the inferred region — hatched, because a region the solver
          GUESSED is exactly what hatching means in a technical drawing.
          The loupe drops it: at 3x the hatch competes with the vertex
          markers that ARE the step's reading. */}
      {!lite && showStep([2]) && (
      <svg
        width={d.comp.width}
        height={d.comp.height}
        viewBox={`0 0 ${d.comp.width} ${d.comp.height}`}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        <defs>
          <pattern
            id={`b-hatch-${idSuffix}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              stroke={STEP_INK[2]}
              strokeWidth="2.4"
            />
          </pattern>
        </defs>
        {inferItems.map((paths, j) =>
          paths.map((cp, k) => (
            <path
              key={`${j}-${k}`}
              d={cp.d}
              transform={cp.matrix}
              fill={STEP_INFERRED_FILL}
              fillOpacity={0.16}
              stroke="none"
              opacity={Math.min(1, inferOp)}
            />
          )),
        )}
        {inferItems.map((paths, j) =>
          paths.map((cp, k) => (
            <path
              key={`h-${j}-${k}`}
              d={cp.d}
              transform={cp.matrix}
              fill={`url(#b-hatch-${idSuffix})`}
              stroke="none"
              opacity={Math.min(1, inferOp)}
            />
          )),
        )}
      </svg>
      )}
      {/* step2: the inferred boundary drawn on along its real path */}
      {showStep([2]) && (
      <>
      <DrawnContours
        comp={d.comp}
        contours={inferItems}
        color={COLOR.card}
        width={7}
        itemOpacity={() =>
          Math.min(1, stepVal(t, [0, 0, 1, 0]) * appear * analysisGate * 0.9)
        }
        itemProgress={drawInfer}
      />
      <DrawnContours
        comp={d.comp}
        contours={inferItems}
        color={VERTEX_BLUE}
        width={3}
        itemOpacity={() =>
          Math.min(1, stepVal(t, [0, 0, 1, 0]) * appear * analysisGate)
        }
        itemProgress={drawInfer}
      />
      </>
      )}
      {/* step3: the real per-stroke split — the 13 strokes Restro produced,
          drawn as filled pieces with a dark outline in writing order, each
          peeling a couple of pixels off the parent glyph, so the label is
          demonstrated by real geometry and the body stays a quiet base. */}
      {showStep([3]) && (
      <SplitFields
        comp={d.comp}
        contours={d.splitContours}
        fill={STEP_FILL[3]}
        fillOf={(i) => d.pieceFills[i] ?? STEP_FILL[3]}
        edge={COLOR.frame}
        edgeWidth={3}
        itemOpacity={() => Math.min(1, splitGate)}
        itemProgress={drawSplit}
        itemTransform={splitTransform}
      />
      )}
      {/* step2: the 29 real inferred vertex positions as markers */}
      {showStep([2]) && (
      <svg
        width={d.comp.width}
        height={d.comp.height}
        viewBox={`0 0 ${d.comp.width} ${d.comp.height}`}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        {d.points.map((p, j) => {
          const op = markerOp(j);
          if (op <= 0) return null;
          const r = 5 + 1.5 * op;
          return (
            <g key={j} opacity={op}>
              {/* dark halo ring: the marker must read on the pale body AND
                  on the white lens disc */}
              <circle
                cx={p[0]}
                cy={p[1]}
                r={r + 1.6}
                fill="none"
                stroke={MARKER_HALO}
                strokeWidth={1.6}
              />
              {/* double ring + solid core: reads as "inferred vertex",
                  distinct from the hollow measured-point dots */}
              <circle
                cx={p[0]}
                cy={p[1]}
                r={r}
                fill="none"
                stroke={VERTEX_BLUE}
                strokeWidth={1.8}
              />

              <circle cx={p[0]} cy={p[1]} r={2.2} fill={VERTEX_BLUE} />
            </g>
          );
        })}
      </svg>
      )}
    </>
    );
  };

  // ---- lens ---------------------------------------------------------------
  const lensDisp = rect("lensDisplay");
  const LENS_CX = lensDisp.x + lensDisp.w / 2;
  const LENS_CY = lensDisp.y + lensDisp.h / 2;
  const LENS_R = lensDisp.w / 2; // 154 master px (308px display diameter)

  const lensAlpha =
    ramp(t, LENS_FADE_IN[0], LENS_FADE_IN[1]) *
    (1 - ramp(t, LENS_OUT - 0.06, LENS_OUT));
  // The travelling step header crosses the magnifier's band. Its label
  // used to ride on top of the magnified picture with no card under it,
  // so the text was stranded over the image (r6 review: the step 02
  // header bisects the magnifier; the step 04 header crosses it too).
  // The header now goes BEHIND the loupe, exactly as its card does.
  const lensScreenR = LENS_R * placement(t).scale;
  const labelOccluded = (y: number): number => {
    if (lensAlpha <= 0.02) return 1;
    const d = Math.abs(y + 12 - LENS_SCREEN_CENTER[1]) - lensScreenR;
    return clamp01(d / 26);
  };
  const lensStep = lensStepIndex(t);
  // arrival scale for the loupe (see the wrapper in the JSX below)
  const lensPop =
    0.55 +
    0.45 *
      easeOutBack(
        clamp01((t - LENS_FADE_IN[0]) / (LENS_FADE_IN[1] - LENS_FADE_IN[0] + 0.12)),
      );

  // r21 note: a content-derived focal was tried here (per-step anchors,
  // marker-wave orbit, split-frontier centroid) and REVERTED after the r5
  // review — moving the focal moved the dashed source ring away from the
  // disc's tangent position ("target straddles the rim") and could park
  // the loupe on empty grid ("lens is mostly empty grid"). The AEP's
  // measured focal/ring pair is restored; the disc keeps its pop-in.
  const focalRect = rect("lensFocalPoint");
  const LENS_FX = focalRect.x;
  const LENS_FY = focalRect.y;
  const srcRing = rect("lensSourceRing");
  const SRC_CX = srcRing.x + srcRing.w / 2;
  const SRC_CY = srcRing.y + srcRing.h / 2;
  const SRC_R = srcRing.w / 2; // 70

  // viewport face fades in as the A3 bridge exits (~f100); it is rendered
  // UNDER the clipped glyph so the glyph's own `appear` ramp is unaffected
  // while the grid inside the stage is masked.
  const viewOp = ramp(t, 3.88, 4.1);
  // r20: the step band retires before the B->C handoff so the finished
  // 筆 is the sole subject on the last frames. wu-b-v20: the fade is
  // stretched to 7.50->7.90 (was 7.36->7.66) — v19-r4 FAIL read the
  // earlier window as the band "suddenly vanishing" around f182; the
  // slower ramp dissolves the rows across ~10 frames ending just
  // before the C cut at 7.96, so no chrome pops off mid-hold.
  // The tab band is the explanation's history and stays on screen to
  // the end of the scene (SPEC section 5 B: the step labels' history is
  // kept). It used to retire at 7.5-7.9 s, so the last thing the audience
  // saw was the band dissolving before the cut.
  const bandOut = 1 - ramp(t, 7.94, 7.96);

  // The lens content is the master region around the focal, magnified 3x
  // and centred on the disc: the transform maps the master focal onto the
  // disc's centre. The translate is expressed against the disc's master
  // CENTRE (the content div sits at the disc's master origin, so the
  // centre is what the focal has to land on).
  const lensContentTransform = `translate(${LENS_CX - LENS_FX * LENS_ZOOM}px, ${
    LENS_CY - LENS_FY * LENS_ZOOM
  }px) scale(${LENS_ZOOM})`;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {/* NO full-stage white veil/backing: the AEP keeps the perspective
          grid visible everywhere except inside the local white mattes
          (the tab label strips). The expanded card is an OUTLINE, so the
          grid reads through it exactly as in the original. */}
      {/* the expanded card: OUTLINE only — the perspective grid reads
          through it (measured: gray 95..225 inside the card region).
          The ACTIVE card's outline carries the running step's ink, which
          is how the step stays instantly readable now that the body is
          quiet. It is drawn BEHIND the glyph: the character keeps the
          AEP's bleed past the card edge, and a hairline rule painted over
          that ink read as the frame cutting the strokes (r35 blind
          review). The frame still reads wherever it is not covered. */}
      <svg
        width={1080}
        height={1080}
        style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
      >
        <g fill={cardInkFor(cur)} opacity={viewOp}>
          <rect
            x={stepCards[cur].x}
            y={activeTop}
            width={stepCards[cur].w}
            height={2.5}
          />
          <rect
            x={stepCards[cur].x}
            y={activeBottom - 1}
            width={stepCards[cur].w}
            height={2.5}
          />
          <rect
            x={stepCards[cur].x}
            y={activeTop}
            width={2.5}
            height={activeBottom - activeTop}
          />
          <rect
            x={stepCards[cur].x + stepCards[cur].w - 2.5}
            y={activeTop}
            width={2.5}
            height={activeBottom - activeTop}
          />
        </g>
      </svg>

      {/* ---- the glyph, the analysis and the lens share ONE master->screen
          transform, so the analysis envelope lands inside the card of
          every step and the lens magnifies exactly the region its dashed
          source ring marks. ---- */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1080,
          height: 1080,
          transform: glyphTransform(t),
          transformOrigin: "0 0",
        }}
      >
        {prevVisible && (
          <div
            style={{
              position: "absolute",
              left: stepCards[cur - 1].x,
              top: prevTop,
              width: stepCards[cur - 1].w,
              height: Math.max(0, activeTop - prevTop),
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: -stepCards[cur - 1].x,
                top: -prevTop,
                width: 1080,
                height: 1080,
              }}
            >
              {charLayers(cur - 1, 1, "scene-b-ink-inset-prev")}
            </div>
          </div>
        )}
        {/* the character: quiet body + black contour, no card clip (the
            glyph keeps the AEP's bleed past the card and off the frame) */}
        {charLayers(cur, 1, "scene-b-ink-inset-cur")}
        {analysisLayers("cur")}
      </div>

      {/* accordion tabs: the recovered AEP structure — 4 cards whose
          positions come from buildSceneBAccordionRig (top stack for done
          steps, bottom waiting stack for pending). Each card is an
          OUTLINED 504x29 rectangle with an opaque white label strip; the
          background grid shows through the gaps. The running step's
          number is inked in the step colour. */}
      {STEP_LABELS.map((label, i) => {
        const s = labelStates[i];
        const active = s.active && !s.done;
        const c = tabCards[i];
        return (
          <div key={i}>
            <svg
              width={1080}
              height={1080}
              style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
            >
              <g opacity={appear * bandOut}>
                <rect
                  x={c.x + 1}
                  y={c.y + 2}
                  width={c.w - 2}
                  height={TAB_STRIP_H}
                  fill={COLOR.card}
                />
                <g fill={COLOR.frame}>
                  <rect x={c.x} y={c.y} width={c.w} height={2} />
                  <rect x={c.x} y={c.y + TAB_CARD_H - 1} width={c.w} height={1} />
                  <rect x={c.x} y={c.y} width={1} height={TAB_CARD_H} />
                  <rect x={c.x + c.w - 1} y={c.y} width={1} height={TAB_CARD_H} />
                </g>
              </g>
            </svg>
          </div>
        );
      })}

      {/* the lens: the AEP "Lens magnifier" — a 420px display circle
          showing the master region around the focal magnified 300%,
          plus the dashed 140px source ring that marks exactly that
          region. It renders LAST, after the card outline and the tab
          chrome, so no panel line is ever painted across the magnified
          picture (r3 review). The disc carries ONLY the running step's
          ink — one reading inside the loupe. It shares the glyph's
          master->screen transform, so it rides the same camera. */}
      {lensAlpha > 0 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1080,
            height: 1080,
            transform: glyphTransform(t),
            transformOrigin: "0 0",
            pointerEvents: "none",
          }}
        >
          {/* the loupe arrives as a magnifier, not a wipe: the disc and
              its rim scale up around the disc centre while fading in, so
              the pale face never reads as a blank strip crossing the
              glyph (r4 review, ~5.0s) */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 1080,
              height: 1080,
              transform: `scale(${lensPop.toFixed(4)})`,
              transformOrigin: `${LENS_CX}px ${LENS_CY}px`,
            }}
          >
          <div
            style={{
              position: "absolute",
              left: lensDisp.x,
              top: lensDisp.y,
              width: lensDisp.w,
              height: lensDisp.h,
              borderRadius: "50%",
              overflow: "hidden",
              // The face is not opaque: the character's own body reads
              // through the loupe, so the local change stays connected to
              // the whole glyph (r6 review: the inset covers much of
              // 「筆」 and makes the local change hard to connect to it).
              background: "rgba(255,255,255,0.86)",
              opacity: lensAlpha,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: -lensDisp.x,
                top: -lensDisp.y,
                width: 1080,
                height: 1080,
                transform: lensContentTransform,
                transformOrigin: "0 0",
              }}
            >
              {/* the glyph's own linework recedes inside the loupe so the
                  running step's ink is the single reading (r4 review) */}
              {charLayers(lensStep, 0.5, "scene-b-ink-inset-lens", true)}
              {analysisLayers("lens", lensStep, true)}
              {/* step 4's reading IS the split — magnify the pieces too */}
              {lensStep === 3 && (
                <SplitFields
                  comp={d.comp}
                  contours={d.splitContours}
                  fill={STEP_FILL[3]}
                  fillOf={(i) => d.pieceFills[i] ?? STEP_FILL[3]}
                  edge={COLOR.frame}
                  edgeWidth={3}
                  itemOpacity={() => Math.min(1, splitGate)}
                  itemProgress={drawSplit}
                  itemTransform={splitTransform}
                />
              )}
            </div>
          </div>
          <svg
            width={1080}
            height={1080}
            style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
          >
            {/* the lens rim is an explicit circle (a CSS border on a
                border-radius:50% box leaves a gap in Chromium) */}
            <circle
              cx={LENS_CX}
              cy={LENS_CY}
              r={LENS_R}
              fill="none"
              stroke={COLOR.frame}
              strokeWidth={4}
              opacity={lensAlpha}
            />
            {/* the AEP's dashed 140px source ring — the region the disc
                magnifies, tangent to the disc as measured */}
            <circle
              cx={SRC_CX}
              cy={SRC_CY}
              r={SRC_R}
              fill="none"
              stroke={COLOR.frame}
              strokeWidth={2.5}
              strokeDasharray="10 8"
              opacity={lensAlpha}
            />
          </svg>
          </div>
        </div>
      )}

      {/* step labels render ABOVE the lens: the loupe's rim used to cut
          through a sliding tab label and leave text fragments around the
          disc edge (r4/r5 reviews). The card chrome stays under the
          magnifier; only the label ink rides on top. */}
      {STEP_LABELS.map((label, i) => {
        const s = labelStates[i];
        const active = s.active && !s.done;
        const c = tabCards[i];
        // AEP state suffix: "中・" while the step runs, "した" once it is
        // finished, nothing at all while the step is still pending.
        const suffix = s.done ? STATE_DONE : active ? STATE_RUN : "";
        const color = active || s.done ? TAB_TEXT_ACTIVE : TAB_TEXT_PENDING;
        return (
          <div
            key={`lbl-${i}`}
            style={{
              position: "absolute",
              left: TAB_TEXT_X,
              top: c.y + 4,
              fontFamily: "'Noto Sans JP', 'Hiragino Sans', sans-serif",
              fontSize: TAB_FONT_SIZE,
              fontWeight: 700,
              lineHeight: 1,
              letterSpacing: "0.01em",
              // the AEP's proportional Japanese face puts the label 55px
              // after the number; Noto Sans JP needs +4.5px per space to
              // land the label on the same column (measured 616 in the
              // original frames)
              wordSpacing: "4.5px",
              color,
              whiteSpace: "nowrap",
              opacity: appear * bandOut * labelOccluded(c.y + 4),
            }}
          >
            <span style={{ color: active ? STEP_INK[i] : color }}>
              {String(i + 1).padStart(2, "0")}
            </span>
            {`  ${label}${suffix}`}
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------
// SSOT Storyboard Scene B (Issue #41, docs/design/11-storyboard-spec.md)
// Edge-to-edge horizontal filter band over a fixed giant 「筆」 hero.
// All coordinates match docs/design/storyboard/render-stage.js 1:1.
// ---------------------------------------------------------------------------

const SB_FONT_FAMILY =
  "'Noto Sans JP', 'Hiragino Sans', 'Zen Kaku Gothic Antique', sans-serif";
const SB_BAND_X = GRID.leftGuardX; // 460
const SB_BAND_W = GRID.w - GRID.leftGuardX; // 620
const SB_BAND_FILL_OPACITY = 0.93;

const SB_STEP_BANDS = {
  s01: { y: 156, h: 360 },
  s03: { y: 196, h: 400 },
  s04: { y: 116, h: 840 },
} as const;

type SeparatedStroke =
  | {
      kind: "path";
      d: string;
      fill: string;
      offset: readonly [number, number];
    }
  | {
      kind: "polygon";
      points: string;
      fill: string;
      offset: readonly [number, number];
    };

/**
 * Closed filled-contour separated strokes of 「筆」 matching render-stage.js.
 * The central vertical stroke (x=756..792, y=412..892, #E51515) is one single
 * unbroken closed polygon with no horizontal slicing.
 */
const SB_SEPARATED_STROKES: readonly SeparatedStroke[] = [
  {
    kind: "path",
    d: "M 612 296 L 648 304 C 630 356, 602 406, 566 444 L 534 426 C 568 390, 594 344, 612 296 Z",
    fill: TOKENS.secondary,
    offset: [-14, -10],
  },
  {
    kind: "polygon",
    points: "602,344 742,344 742,374 592,374",
    fill: TOKENS.muted,
    offset: [-8, -14],
  },
  {
    kind: "polygon",
    points: "650,378 678,372 698,430 670,436",
    fill: TOKENS.accent,
    offset: [-10, 6],
  },
  {
    kind: "path",
    d: "M 838 296 L 874 304 C 858 354, 834 402, 804 438 L 774 420 C 802 386, 824 342, 838 296 Z",
    fill: TOKENS.muted,
    offset: [10, -12],
  },
  {
    kind: "polygon",
    points: "834,344 1004,344 1004,374 826,374",
    fill: TOKENS.raw,
    offset: [14, -8],
  },
  {
    kind: "polygon",
    points: "894,378 922,372 942,430 914,436",
    fill: TOKENS.secondary,
    offset: [12, 6],
  },
  {
    kind: "polygon",
    points: "586,454 952,454 952,608 920,608 920,484 586,484",
    fill: TOKENS.muted,
    offset: [8, -6],
  },
  {
    kind: "polygon",
    points: "528,518 1020,518 1020,548 528,548",
    fill: TOKENS.secondary,
    offset: [-12, 0],
  },
  {
    kind: "polygon",
    points: "586,580 952,580 952,608 586,608",
    fill: TOKENS.raw,
    offset: [10, 4],
  },
  {
    kind: "polygon",
    points: "566,640 968,640 968,668 566,668",
    fill: TOKENS.muted,
    offset: [-10, 8],
  },
  {
    kind: "polygon",
    points: "528,700 1020,700 1020,730 528,730",
    fill: TOKENS.raw,
    offset: [12, 12],
  },
  {
    kind: "polygon",
    points: "756,412 792,412 792,892 756,892",
    fill: TOKENS.accent,
    offset: [0, 14],
  },
];

const GiantFude: React.FC<{
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}> = ({ fill, stroke = "none", strokeWidth = 0 }) => (
  <text
    x={488}
    y={800}
    fontSize={600}
    fontWeight={900}
    fill={fill}
    stroke={stroke}
    strokeWidth={strokeWidth}
    fontFamily={SB_FONT_FAMILY}
  >
    筆
  </text>
);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const SceneBStoryboard: React.FC<{ beat: number; frame: number }> = ({
  beat,
  frame,
}) => {
  // Suppress unused warning while keeping frame available in the public contract.
  void frame;

  const bStart = CUT_BEATS.B[0]; // 10.0
  const bEnd = CUT_BEATS.B[1]; // 16.0
  const b03 = 12.0;
  const b04 = 14.2;
  const bExit = 15.5;

  const isStep04 = beat >= b04;
  const isStep03 = beat >= b03 && beat < b04;
  const stepCode = isStep04 ? "04" : isStep03 ? "03" : "01";

  // Smooth band geometry transitions using expoOut (settled before each board beat).
  const to03 = expoOut(seg(beat, b03, b03 + 0.45));
  const to04 = expoOut(seg(beat, b04, b04 + 0.35));

  const bandY01to03 = lerp(SB_STEP_BANDS.s01.y, SB_STEP_BANDS.s03.y, to03);
  const bandH01to03 = lerp(SB_STEP_BANDS.s01.h, SB_STEP_BANDS.s03.h, to03);
  const bandY = lerp(bandY01to03, SB_STEP_BANDS.s04.y, to04);
  const bandH = lerp(bandH01to03, SB_STEP_BANDS.s04.h, to04);

  // Subtle step-03 inset reveal (settled cleanly before B12.8 PEAK board).
  const insetProgress = expoOut(seg(beat, b03 + 0.15, b03 + 0.55));
  const insetOpacity = isStep03 ? insetProgress : 0;

  // Step-04 separation converges smoothly with expoOut onto exact SSOT polygons.
  const s04Settle = expoOut(seg(beat, b04, b04 + 0.6));
  const sepFactor = 1 - s04Settle;

  // Smooth B -> C left-push transition over B15.5-16.0 as Scene C enters from x=1080.
  const exitProgress = easeInOutCubic(seg(beat, bExit, bEnd));
  const exitTranslateX = -exitProgress * SB_BAND_W;

  // Deterministic frame-based sanity reference for timeline alignment.
  const isActive = beat >= bStart && beat <= bEnd;
  const _startFrame = beatToFrame(bStart);
  void _startFrame;

  if (!isActive) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: SB_BAND_X,
        top: 0,
        width: SB_BAND_W,
        height: GRID.h,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <svg
        width={GRID.w}
        height={GRID.h}
        viewBox={`0 0 ${GRID.w} ${GRID.h}`}
        style={{
          position: "absolute",
          left: -SB_BAND_X,
          top: 0,
          overflow: "hidden",
        }}
      >
        <defs>
          <clipPath id="sb-b-right-stage">
            <rect x={SB_BAND_X} y={0} width={SB_BAND_W} height={GRID.h} />
          </clipPath>
          <clipPath id="sb-b-filter-band">
            <rect x={SB_BAND_X} y={bandY} width={SB_BAND_W} height={bandH} />
          </clipPath>
          <clipPath id="sb-b-aux-inset">
            <rect x={1} y={1} width={310} height={310} />
          </clipPath>
        </defs>
        <title>Scene B Storyboard</title>

        <g clipPath="url(#sb-b-right-stage)">
          <g transform={`translate(${exitTranslateX}, 0)`}>
            {/* Fixed giant raw 「筆」 hero (never moves or shrinks across B10-B16). */}
            <GiantFude fill={TOKENS.raw} />

            {/* Full-width hairline filter band surface (x=460..1080). */}
            <rect
              x={SB_BAND_X}
              y={bandY}
              width={SB_BAND_W}
              height={bandH}
              fill={TOKENS.paper}
              fillOpacity={SB_BAND_FILL_OPACITY}
            />

            {/* Clipped internal filter content. */}
            <g clipPath="url(#sb-b-filter-band)">
              {!isStep03 && !isStep04 && (
                <>
                  <GiantFude
                    fill="rgba(229,21,21,0.14)"
                    stroke={TOKENS.accent}
                    strokeWidth={4.5}
                  />
                  <rect
                    x={556}
                    y={246}
                    width={132}
                    height={132}
                    fill="none"
                    stroke={TOKENS.raw}
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                  />
                </>
              )}

              {isStep03 && (
                <>
                  <GiantFude
                    fill="rgba(29,78,216,0.18)"
                    stroke={TOKENS.secondary}
                    strokeWidth={4}
                  />
                  <rect
                    x={574}
                    y={264}
                    width={96}
                    height={96}
                    fill="none"
                    stroke={TOKENS.accent}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                  />
                </>
              )}

              {isStep04 && (
                <>
                  <GiantFude fill="none" stroke="#E4E4E7" strokeWidth={1.5} />
                  {SB_SEPARATED_STROKES.map((s, idx) => {
                    const tx = s.offset[0] * sepFactor;
                    const ty = s.offset[1] * sepFactor;
                    if (s.kind === "path") {
                      return (
                        <path
                          key={`sb-s-${idx}`}
                          d={s.d}
                          fill={s.fill}
                          transform={`translate(${tx}, ${ty})`}
                        />
                      );
                    }
                    return (
                      <polygon
                        key={`sb-s-${idx}`}
                        points={s.points}
                        fill={s.fill}
                        transform={`translate(${tx}, ${ty})`}
                      />
                    );
                  })}
                  <rect
                    x={1044}
                    y={SB_STEP_BANDS.s04.y}
                    width={36}
                    height={SB_STEP_BANDS.s04.h}
                    fill="#111216"
                  />
                </>
              )}
            </g>

            {/* Top and bottom 1.5px hairlines bounding the filter band. */}
            <line
              x1={SB_BAND_X}
              y1={bandY}
              x2={GRID.w}
              y2={bandY}
              stroke={TOKENS.raw}
              strokeWidth={1.5}
            />
            <line
              x1={SB_BAND_X}
              y1={bandY + bandH}
              x2={GRID.w}
              y2={bandY + bandH}
              stroke={TOKENS.raw}
              strokeWidth={1.5}
            />

            {/* Minimal step index code (no verbose explanation banner). */}
            <text
              x={478}
              y={bandY - 12}
              fontSize={16}
              fontWeight={800}
              fill={TOKENS.accent}
              letterSpacing={1.5}
              fontFamily="monospace"
            >
              {stepCode}
            </text>

            {/* Step 03 lower-right rectilinear inset + leader line. */}
            {isStep03 && (
              <g opacity={insetOpacity}>
                <line
                  x1={654}
                  y1={358}
                  x2={736}
                  y2={648}
                  stroke={TOKENS.raw}
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />
                <g transform="translate(736, 648)">
                  <rect
                    x={0}
                    y={0}
                    width={312}
                    height={312}
                    fill="#FFFFFF"
                    stroke={TOKENS.raw}
                    strokeWidth={1.5}
                  />
                  <g clipPath="url(#sb-b-aux-inset)">
                    <path
                      d="M 78 0 L 128 0 C 122 108, 102 214, 62 312 L 10 312 C 52 214, 72 108, 78 0 Z"
                      fill="rgba(29,78,216,0.22)"
                      stroke={TOKENS.secondary}
                      strokeWidth={2}
                    />
                    <polygon
                      points="64,124 312,124 312,184 56,184"
                      fill="rgba(29,78,216,0.24)"
                      stroke={TOKENS.secondary}
                      strokeWidth={2}
                    />
                    <path
                      d="M 164 152 L 204 148 C 224 204, 246 258, 268 312 L 214 312 C 194 258, 178 206, 164 152 Z"
                      fill="rgba(229,21,21,0.26)"
                      stroke={TOKENS.accent}
                      strokeWidth={3}
                    />
                    <circle
                      cx={164}
                      cy={152}
                      r={7}
                      fill={TOKENS.accent}
                      stroke="#FFFFFF"
                      strokeWidth={2.5}
                    />
                    <circle
                      cx={204}
                      cy={148}
                      r={7}
                      fill={TOKENS.accent}
                      stroke="#FFFFFF"
                      strokeWidth={2.5}
                    />
                  </g>
                </g>
              </g>
            )}
          </g>
        </g>
      </svg>
    </div>
  );
};
