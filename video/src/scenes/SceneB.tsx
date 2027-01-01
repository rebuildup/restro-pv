import React from "react";
import type { CompSpec } from "../../../pv/types.ts";
import { aepSettle } from "../design/easing.ts";
import { deriveFudeRoles } from "../design/strokeSemantics.ts";
import {
  clamp01,
  CUT_FRAMES,
  easeInOutCubic,
  expoOut,
  FPS,
  seg,
} from "../design/timeScore.ts";
import { TOKENS, TYPE } from "../design/tokens.ts";
import {
  type ContourPath,
  compStrokes,
  StrokeField,
  type StrokeItem,
  strokeContours,
  strokeRings,
  tintedStrokes,
} from "./glyph.tsx";

// Scene B — Cut B.
//
// A fixed monumental `筆` on the right stage (x >= 480): plain-ink entry,
// then a darkroom optical band walks the reconstruction steps in order —
// contour analysis, contour extension, hidden-tip inference, stroke
// rebuild — with the short step names left above the glyph as the work
// proceeds. The magnified inset tracks the same hidden tip and leaves as
// the band sweeps off; ResolvedFude then lifts the red S05 into open
// space before the other strokes fan out, and the whole group exits left
// on the push that brings Scene C in.

const PROC_COMP = "STEP3 infer [checkpoint before wipe removal]";
const POSE_T = 6.0;

const B_START_SEC = CUT_FRAMES.B[0] / FPS;
const B_END_SEC = CUT_FRAMES.B[1] / FPS;

// Frame 156: ResolvedFude mounts once the band sweep has completed
// (by f155) with ZERO plain-black reset frame.
const RESOLVE_START = 156;

// Fixed `筆` framing matching Cut A2's outgoing handoff 1:1:
// occupies screen y ≈ 151..639, leaving 67px+ clear vertical air
// above the non-occluding auxiliary slab (y = 706..1016).
const GLYPH_SCREEN_CX = 780;
const GLYPH_SCREEN_CY = 395;
const GLYPH_SCALE = 0.70;

const COMP_SVG_W = 1400;
const COMP_SVG_H = 1100;

// Full-bleed darkroom optical band & Cut B right-stage clip (x = 480..1080):
// protects the left column's "AFTER EFFECTS" trailing edge (x ≈ 466) with 14px air.
const BAND_LEFT = 480;
const BAND_RIGHT = 1080;

// Band sweeps cleanly below glyphBottomY (~639) and past y = 655 before unmount.
const BAND_SWEEP_EXIT_Y = 678;

// Borderless darkroom auxiliary slab strictly below `筆` (glyph ends at y ≈ 639).
// At comp scale 1.60, S05+S06 (305.7 x 122.2 comp px)
// renders at 489 x 196 px inside 600 x 310 -> ~56px balanced padding on all sides.
const INSET_X = 480;
const INSET_Y = 706;
const INSET_W = 600;
const INSET_H = 310;
const INSET_ZOOM_REL = 1.60 / GLYPH_SCALE;
const INSET_COMP_SCALE = GLYPH_SCALE * INSET_ZOOM_REL;

// Pulled inward to x = 1044 for 36px clean margin from the right frame edge (1080).
const LEADER_RAIL_X = 1044;

// The reconstruction steps in order — short names that accumulate as the
// work proceeds. Two columns x two rows reading across, above the glyph.
const STEPS = [
  [108, "輪郭を解析"],
  [120, "輪郭線を延長"],
  [132, "隠れた先端を推定"],
  [142, "一画として再構成"],
] as const;
const STEP_X = 494;
const STEP_Y = 20;
const STEP_COL_W = 287;

// The whole Cut B group exits left with Scene C's push-in (f176..f186).
const PUSH_FROM = 176;
const PUSH_TO = 186;
const PUSH_X = 600;

// Darkroom architectural surface, blueprint luminance, and ink hierarchy constants.
const DARKROOM_BG = "#101b37";
const DARKROOM_TRAILING_LINE = "rgba(245, 245, 245, 0.28)";
const DARKROOM_BOTTOM_LINE = "rgba(245, 245, 245, 0.14)";
const BLUEPRINT_EXT_GLOW = "#3B82F6";
const BLUEPRINT_EXT_CORE = "#60A5FA";
const BLUEPRINT_S06_FILL = "#2563EB";
const BLUEPRINT_S06_STROKE = "#93C5FD";
const CHARCOAL_INK_HEX = "#27272A";

const OUTER_CONTOUR_FILTER_ID = "scene-b-outer-contour";
const EXTEND_CLIP_ID = "scene-b-extend-clip";
const S06_INTERIOR_CLIP_ID = "scene-b-s06-interior-clip";
const S06_INSET_CLIP_ID = "scene-b-s06-inset-clip";
const S05_FILL_CLIP_ID = "scene-b-s05-fill-clip";
const S05_FILL_INSET_CLIP_ID = "scene-b-s05-fill-inset-clip";
const S05_VISIBLE_MASK_ID = "scene-b-s05-visible-mask";
const S05_VISIBLE_INSET_MASK_ID = "scene-b-s05-visible-inset-mask";

function hexToRgb01(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const RGB_RAW = hexToRgb01(TOKENS.raw);
const RGB_CHARCOAL = hexToRgb01(CHARCOAL_INK_HEX);
const RGB_ACCENT = hexToRgb01(TOKENS.accent);

// ---- pure geometric helpers for real hidden interior vertices ----------------

function pointInRing(pt: [number, number], ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects =
      yi > pt[1] !== yj > pt[1] &&
      pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function distToRingEdge(
  pt: [number, number],
  ring: [number, number][],
): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const u = Math.max(
      0,
      Math.min(1, ((pt[0] - ax) * dx + (pt[1] - ay) * dy) / len2),
    );
    const px = ax + u * dx;
    const py = ay + u * dy;
    const d = Math.hypot(pt[0] - px, pt[1] - py);
    if (d < best) best = d;
  }
  return best;
}

function findDeepInteriorVertices(
  probeRings: [number, number][][],
  hostRings: [number, number][][],
  count = 2,
  minEdgeMargin = 6,
  dedupeRadius = 12,
): [number, number][] {
  const candidates: { pt: [number, number]; depth: number }[] = [];
  for (const ring of probeRings) {
    for (const pt of ring) {
      for (const host of hostRings) {
        if (!pointInRing(pt, host)) continue;
        const depth = distToRingEdge(pt, host);
        if (depth >= minEdgeMargin) {
          candidates.push({ pt, depth });
        }
      }
    }
  }
  candidates.sort((a, b) => b.depth - a.depth);
  const picked: [number, number][] = [];
  for (const c of candidates) {
    const tooClose = picked.some(
      (p) => Math.hypot(p[0] - c.pt[0], p[1] - c.pt[1]) < dedupeRadius,
    );
    if (!tooClose) {
      picked.push(c.pt);
      if (picked.length >= count) break;
    }
  }
  return picked;
}

// ---- cached real Restro asset pack ------------------------------------------

interface SceneBPack {
  comp: CompSpec;
  glyphBbox: [number, number, number, number];
  glyphCenter: [number, number];
  outlineBaseContours: ContourPath[];
  extendAContours: ContourPath[];
  extendBContours: ContourPath[];
  inferredContours: ContourPath[];
  s05Contours: ContourPath[];
  s06Contours: ContourPath[];
  s05Bbox: [number, number, number, number];
  s06Bbox: [number, number, number, number];
  hiddenVertices: [number, number][];
  insetFocus: [number, number];
  verticalIndex: number;
  s05Index: number;
  fudeStrokes: StrokeItem[];
}

let cachedPack: SceneBPack | null = null;

function buildPack(): SceneBPack {
  const { comp, strokes } = compStrokes(PROC_COMP, {
    pattern: /^FUDE S\d+/,
    poseT: POSE_T,
  });
  const roleSet = deriveFudeRoles(strokes);
  const { roles, bbox: glyphBbox, center: glyphCenter } = roleSet;

  const outlineBase = compStrokes(PROC_COMP, {
    pattern: /^FUDE outline base/,
    poseT: POSE_T,
  }).strokes[0];
  const extendA = compStrokes(PROC_COMP, {
    pattern: /^FUDE extend A/,
    poseT: POSE_T,
  }).strokes[0];
  const extendB = compStrokes(PROC_COMP, {
    pattern: /^FUDE extend B/,
    poseT: POSE_T,
  }).strokes[0];
  const inferred = compStrokes(PROC_COMP, {
    pattern: /^FUDE inferred/,
    poseT: POSE_T,
  }).strokes[0];

  if (!outlineBase || !extendA || !extendB || !inferred) {
    throw new Error("SceneB: missing required FUDE analysis layers");
  }

  const s05 = strokes.find((s) => /^FUDE S05\b/.test(s.name));
  const s06 = strokes.find((s) => /^FUDE S06\b/.test(s.name));
  if (!s05 || !s06) {
    throw new Error("SceneB: missing FUDE S05/S06 crown strokes");
  }

  const verticalIndex = roles.findIndex((r) => r.role === "vertical");
  if (verticalIndex < 0) {
    throw new Error("SceneB: central vertical stroke not found");
  }
  const s05Index = strokes.indexOf(s05);
  if (s05Index < 0) {
    throw new Error("SceneB: FUDE S05 index not found");
  }

  const s05Rings = strokeRings(comp, s05, POSE_T);
  const s06Rings = strokeRings(comp, s06, POSE_T);
  const hiddenVertices = findDeepInteriorVertices(s05Rings, s06Rings, 2, 6, 12);

  // Center the magnified darkroom inset on the exact union center of S05 + S06
  // so both strokes and the 2 interior vertices have balanced ~56px padding.
  const uMinX = Math.min(s05.bbox[0], s06.bbox[0]);
  const uMinY = Math.min(s05.bbox[1], s06.bbox[1]);
  const uMaxX = Math.max(s05.bbox[2], s06.bbox[2]);
  const uMaxY = Math.max(s05.bbox[3], s06.bbox[3]);
  const insetFocus: [number, number] = [
    (uMinX + uMaxX) / 2,
    (uMinY + uMaxY) / 2,
  ];

  // ResolvedFude ink hierarchy: the reconstructed S05 alone stays #E51515 as
  // the single focal stroke; every other stroke — the vertical included —
  // falls back to the #0A0A0A / #27272A ink hierarchy.
  const fudeStrokes = tintedStrokes(strokes, (_item, i) => {
    if (i === s05Index) return RGB_ACCENT;
    const info = roles[i];
    if (
      i === verticalIndex ||
      info.role === "fold-bar" ||
      info.order === 1 ||
      info.order === 4 ||
      info.order === 8 ||
      info.order === 11
    ) {
      return RGB_RAW;
    }
    return RGB_CHARCOAL;
  });

  return {
    comp,
    glyphBbox,
    glyphCenter,
    outlineBaseContours: strokeContours(comp, outlineBase, POSE_T),
    extendAContours: strokeContours(comp, extendA, POSE_T),
    extendBContours: strokeContours(comp, extendB, POSE_T),
    inferredContours: strokeContours(comp, inferred, POSE_T),
    s05Contours: strokeContours(comp, s05, POSE_T),
    s06Contours: strokeContours(comp, s06, POSE_T),
    s05Bbox: s05.bbox,
    s06Bbox: s06.bbox,
    hiddenVertices,
    insetFocus,
    verticalIndex,
    s05Index,
    fudeStrokes,
  };
}

function hiddenTipFillRect(
  s05Bbox: [number, number, number, number],
  s06Bbox: [number, number, number, number],
  fillU: number,
): { x: number; y: number; w: number; h: number } {
  const pad = 6;
  const hiddenTop = s05Bbox[1];
  const hiddenBottom = s06Bbox[3];
  const span = Math.max(1, hiddenBottom - hiddenTop);
  const y = hiddenBottom - clamp01(fillU) * span - pad;
  return {
    x: s05Bbox[0] - pad,
    y,
    w: s05Bbox[2] - s05Bbox[0] + pad * 2,
    h: hiddenBottom - y + pad,
  };
}

// ---- reusable SVG path groups -----------------------------------------------

const PathGroup: React.FC<{
  paths: ContourPath[];
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  opacity?: number;
  filter?: string;
  clipPath?: string;
}> = ({
  paths,
  fill = "none",
  fillOpacity,
  stroke,
  strokeWidth,
  strokeOpacity,
  opacity,
  filter,
  clipPath,
}) => (
  <g opacity={opacity} filter={filter} clipPath={clipPath}>
    {paths.map((cp, idx) => (
      <path
        key={idx}
        d={cp.d}
        transform={cp.matrix}
        fill={fill}
        fillRule="nonzero"
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ))}
  </g>
);

// ---- ResolvedFude: the separated reconstructed `筆` ------------------------------
//
// Independent separation in real comp units at the glyph's constant original
// center and scale: S05 (the reconstructed stroke) extracts up into open
// space first, its neighbors fan out after. All parallel horizontal strokes
// stay parallel and the vertical stays continuous; nothing resets.

// Per-stroke comp-space displacement, keyed by the numeric id in `FUDE S<id>`.
const STROKE_DISPLACEMENTS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-58, -58],
  [-35, 24],
  [-50, -48],
  [-26, -62],
  [82, -104],
  [34, -8],
  [-24, 18],
  [36, 25],
  [20, 47],
  [-10, 80],
  [12, 111],
  [-20, 146],
  [0, 180],
];

const strokeIdOf = (name: string) =>
  Number(/^FUDE S(\d+)/.exec(name)![1]);

export const ResolvedFude: React.FC<{ frame: number }> = ({ frame }) => {
  const pack = (cachedPack ??= buildPack());
  const { comp, glyphCenter, s05Index, fudeStrokes } = pack;

  const tx = GLYPH_SCREEN_CX - glyphCenter[0] * GLYPH_SCALE;
  const ty = GLYPH_SCREEN_CY - glyphCenter[1] * GLYPH_SCALE;

  const amountOf = (id: number) =>
    id === 5
      ? aepSettle(seg(frame, 157, 168), { pullback: 0.01, overshoot: 0.03 })
      : aepSettle(seg(frame, 169 + (id % 3), 180 + (id % 3)), {
          pullback: 0,
          overshoot: 0.03,
        });

  // B→C bridge: S05 cancels the group exit and travels toward Rain.
  const handoff = easeInOutCubic(seg(frame, PUSH_FROM, PUSH_TO));
  const push = PUSH_X * handoff;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        pointerEvents: "none",
        transform: `translate(${tx.toFixed(3)}px, ${ty.toFixed(3)}px) scale(${GLYPH_SCALE})`,
        transformOrigin: "0 0",
      }}
    >
      <StrokeField
        comp={comp}
        strokes={fudeStrokes}
        poseT={POSE_T}
        zIndex={(_item, i) => (i === s05Index ? 10 : 1)}
        strokeTransform={(item) => {
          const id = strokeIdOf(item.name);
          const amount = amountOf(id);
          const [dx, dy] = STROKE_DISPLACEMENTS[id];
          const startX = GLYPH_SCREEN_CX + (item.center[0] - glyphCenter[0] + dx * amount) * GLYPH_SCALE;
          const bridgeX = id === 5 ? (push + (714 - startX) * handoff) / GLYPH_SCALE : 0;
          const bridgeY = id === 5 ? (110 * handoff) / GLYPH_SCALE : 0;
          const move = `translate(${(dx * amount + bridgeX).toFixed(2)}px, ${(dy * amount + bridgeY).toFixed(2)}px)`;
          if (id !== 5) return move;
          const scale = 1 - 0.95 * easeInOutCubic(seg(frame, 180, 184));
          const [cx, cy] = item.center;
          return `${move} translate(${cx}px, ${cy}px) scale(${scale}) translate(${-cx}px, ${-cy}px)`;
        }}
      />
    </div>
  );
};

// ---- SceneB component -------------------------------------------------------

export const SceneB: React.FC<{ t: number }> = ({ t }) => {
  if (t < B_START_SEC || t >= B_END_SEC) return null;

  const pack = (cachedPack ??= buildPack());
  const {
    comp,
    glyphBbox,
    glyphCenter,
    outlineBaseContours,
    extendAContours,
    extendBContours,
    inferredContours,
    s05Contours,
    s06Contours,
    s05Bbox,
    s06Bbox,
    hiddenVertices,
    insetFocus,
    verticalIndex,
    s05Index,
    fudeStrokes,
  } = pack;

  const frame = t * FPS;
  const preSepWindow = frame < RESOLVE_START;

  const glyphTx = GLYPH_SCREEN_CX - glyphCenter[0] * GLYPH_SCALE;
  const glyphTy = GLYPH_SCREEN_CY - glyphCenter[1] * GLYPH_SCALE;
  const glyphTransform = `translate(${glyphTx.toFixed(3)}px, ${glyphTy.toFixed(3)}px) scale(${GLYPH_SCALE})`;

  const compToScreenX = (cx: number) => glyphTx + cx * GLYPH_SCALE;
  const compToScreenY = (cy: number) => glyphTy + cy * GLYPH_SCALE;

  const glyphTopY = compToScreenY(glyphBbox[1]);

  // Phase 1 (f108..f141): Darkroom optical band reveals smoothly from the top
  // of `筆` (height 0 at entry for the seamless plain-ink handoff), then
  // extends the real contours and marks the inferred zone in step order.
  const bandEntry = expoOut(seg(frame, 108, 121));
  const extReveal = expoOut(seg(frame, 120, 131));
  const inferredReveal = expoOut(seg(frame, 132, 141));

  // Phase 2 (f120..f146): lenses hold the unfilled crossing, then the hidden
  // tip fills along real S05 geometry — the magnified inset and the main
  // band read the same linear fill (f134..f146, vertices f142..f146).
  const crossReveal = expoOut(seg(frame, 120, 128));
  const fillU = seg(frame, 134, 146);
  const fillRect = hiddenTipFillRect(s05Bbox, s06Bbox, fillU);
  const vertexReveal = expoOut(seg(frame, 142, 146));
  const insetFillU = fillU;
  const insetFillRect = hiddenTipFillRect(s05Bbox, s06Bbox, insetFillU);
  const insetVertexReveal = expoOut(seg(frame, 142, 146));

  // Darkroom optical band vertical sweep (strictly pre-f156):
  // - f108: starts at 0 height (seamless with the plain-ink entry).
  // - f120..f155: covers the S05 x S06 crossing while the lenses are on.
  // - sweeps ALL THE WAY down past glyphBottomY (~639) and past y = 655 to
  //   BAND_SWEEP_EXIT_Y (678), collapsing to 0 height & 0 opacity by f155 —
  //   fully retracted before ResolvedFude mounts at f156.
  const phase2Sweep = easeInOutCubic(seg(frame, 120, 130));
  const sweepBottom = easeInOutCubic(seg(frame, 146, 153));
  const sweepTop = easeInOutCubic(seg(frame, 147, 155));
  const bandStartY = glyphTopY - 22;
  const bandTop =
    bandStartY +
    8 * phase2Sweep +
    (BAND_SWEEP_EXIT_Y - (bandStartY + 8)) * sweepTop;
  const bandBottom =
    bandStartY +
    250 * bandEntry +
    44 * phase2Sweep +
    (BAND_SWEEP_EXIT_Y - (bandStartY + 294)) * sweepBottom;
  const bandActiveOp = preSepWindow ? 1 - seg(frame, 151, 155) : 0;
  const bandVisible =
    preSepWindow && bandActiveOp > 0.001 && bandBottom > bandTop + 2;

  // Phase 3 (f127..f160): Borderless darkroom auxiliary slab strictly below `筆`
  // (x = 480..1080, y = 706..1016). It mounts ahead of the inference step and
  // lingers past the band exit so the solid red stays readable longer.
  const insetIn = expoOut(seg(frame, 127, 134));
  const insetOut = easeInOutCubic(seg(frame, 154, 160));
  const insetReveal = clamp01(insetIn * (1 - insetOut));
  const insetOp = insetReveal > 0.01 ? 1 : 0;
  const insetDy = (1 - insetIn) * 10 + insetOut * 10;

  // Auxiliary slab magnification alignment centered on S05 + S06.
  const insetTx = INSET_W / 2 - insetFocus[0] * INSET_COMP_SCALE;
  const insetTy = INSET_H / 2 - insetFocus[1] * INSET_COMP_SCALE;

  // Single right-margin #E51515 alignment hairline from S05 x S06 junction
  // straight out to x = LEADER_RAIL_X (1044) and vertically down into the slab top edge.
  const junctionAnchorX =
    hiddenVertices.length >= 2
      ? compToScreenX(Math.max(hiddenVertices[0][0], hiddenVertices[1][0])) + 16
      : compToScreenX(insetFocus[0]) + 28;
  const junctionAnchorY =
    hiddenVertices.length >= 2
      ? compToScreenY((hiddenVertices[0][1] + hiddenVertices[1][1]) / 2)
      : compToScreenY(insetFocus[1]);
  const slabTopY = INSET_Y + insetDy;

  const extClipTop = 340;
  const extClipMaxH = 590;
  const extClipH = Math.max(0, extClipMaxH * extReveal);

  const clampedBandTop = Math.max(0, Math.min(1080, bandTop));
  const clampedBandBottom = Math.max(
    clampedBandTop,
    Math.min(1080, bandBottom),
  );

  const renderRawBlackGlyph = (clipCss: string, key: string) => (
    <div
      key={key}
      style={{
        position: "absolute",
        inset: 0,
        clipPath: clipCss,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transform: glyphTransform,
          transformOrigin: "0 0",
        }}
      >
        <svg
          width={COMP_SVG_W}
          height={COMP_SVG_H}
          viewBox={`0 0 ${COMP_SVG_W} ${COMP_SVG_H}`}
          style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
        >
          <PathGroup paths={outlineBaseContours} fill={TOKENS.raw} />
        </svg>
      </div>
    </div>
  );

  const renderResolvedStaticGlyph = (clipCss: string, key: string) => (
    <div
      key={key}
      style={{
        position: "absolute",
        inset: 0,
        clipPath: clipCss,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transform: glyphTransform,
          transformOrigin: "0 0",
        }}
      >
        <StrokeField
          comp={comp}
          strokes={fudeStrokes}
          poseT={POSE_T}
          zIndex={(_item, i) =>
            i === s05Index ? 10 : i === verticalIndex ? 8 : 1
          }
        />
      </div>
    </div>
  );

  const unveilResolvedAbove = sweepTop > 0.001;

  // The whole group exits left as Scene C pushes in from +600 on the same
  // ease — the clip above stays fixed on the stage.
  const push = PUSH_X * easeInOutCubic(seg(frame, PUSH_FROM, PUSH_TO));

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        clipPath: `inset(0px 0px 0px ${BAND_LEFT}px)`,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(${(-push).toFixed(2)}px, 0px)`,
        }}
      >
      {/* 1. FIXED MONUMENTAL `筆` — RAW BLACK BEFORE SWEEP-OUT; UNVEILS RESOLVED COLOR STROKES DIRECTLY ABOVE THE EXITING BAND */}
      {preSepWindow &&
        (bandVisible ? (
          <>
            {unveilResolvedAbove
              ? renderResolvedStaticGlyph(
                  `inset(0px 0px ${(1080 - clampedBandTop).toFixed(2)}px 0px)`,
                  "resolved-above",
                )
              : renderRawBlackGlyph(
                  `inset(0px 0px ${(1080 - clampedBandTop).toFixed(2)}px 0px)`,
                  "raw-above",
                )}
            {renderRawBlackGlyph(
              `inset(${clampedBandBottom.toFixed(2)}px 0px 0px 0px)`,
              "raw-below",
            )}
          </>
        ) : unveilResolvedAbove ? (
          renderResolvedStaticGlyph(
            "inset(0px 0px 0px 0px)",
            "resolved-full",
          )
        ) : (
          renderRawBlackGlyph("inset(0px 0px 0px 0px)", "raw-full")
        ))}

      {/* 2. DARKROOM ARCHITECTURAL OPTICAL BAND (f108..f155) — FULL-BLEED x=480..1080 */}
      {bandVisible && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            clipPath: `inset(${clampedBandTop.toFixed(2)}px ${(1080 - BAND_RIGHT).toFixed(2)}px ${(1080 - clampedBandBottom).toFixed(2)}px ${BAND_LEFT}px)`,
            opacity: bandActiveOp,
          }}
        >
          {/* Deep obsidian darkroom plane — stark contrast against bright #F5F5F5 drafting paper */}
          <div
            style={{
              position: "absolute",
              left: BAND_LEFT,
              top: clampedBandTop,
              width: BAND_RIGHT - BAND_LEFT,
              height: Math.max(0, clampedBandBottom - clampedBandTop),
              background: DARKROOM_BG,
            }}
          />

          {/* 1:1 aligned luminous architectural blueprint in comp space */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              transform: glyphTransform,
              transformOrigin: "0 0",
            }}
          >
            <svg
              width={COMP_SVG_W}
              height={COMP_SVG_H}
              viewBox={`0 0 ${COMP_SVG_W} ${COMP_SVG_H}`}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                overflow: "visible",
              }}
            >
              <defs>
                {/* Luminous #F5F5F5 morphological outer-contour extractor on unified `筆` */}
                <filter
                  id={OUTER_CONTOUR_FILTER_ID}
                  filterUnits="userSpaceOnUse"
                  x={560}
                  y={260}
                  width={780}
                  height={780}
                  colorInterpolationFilters="sRGB"
                >
                  <feMorphology
                    in="SourceAlpha"
                    operator="erode"
                    radius="4.2"
                    result="eroded"
                  />
                  <feComposite
                    in="SourceAlpha"
                    in2="eroded"
                    operator="out"
                    result="rim"
                  />
                  <feFlood
                    floodColor={TOKENS.paper}
                    floodOpacity="1"
                    result="ink"
                  />
                  <feComposite in="ink" in2="rim" operator="in" />
                </filter>

                <clipPath id={EXTEND_CLIP_ID}>
                  <rect x={640} y={extClipTop} width={680} height={extClipH} />
                </clipPath>

                <clipPath id={S06_INTERIOR_CLIP_ID}>
                  {s06Contours.map((cp, idx) => (
                    <path key={idx} d={cp.d} transform={cp.matrix} />
                  ))}
                </clipPath>
                <clipPath id={S05_FILL_CLIP_ID}>
                  <rect
                    x={fillRect.x}
                    y={fillRect.y}
                    width={fillRect.w}
                    height={fillRect.h}
                  />
                </clipPath>
                <mask id={S05_VISIBLE_MASK_ID}>
                  <rect
                    x={0}
                    y={0}
                    width={COMP_SVG_W}
                    height={COMP_SVG_H}
                    fill="#FFFFFF"
                  />
                  {s06Contours.map((cp, idx) => (
                    <path
                      key={idx}
                      d={cp.d}
                      transform={cp.matrix}
                      fill="#000000"
                    />
                  ))}
                </mask>
              </defs>

              {/* Subtle luminous silhouette + razor-sharp #F5F5F5 unified outer contour */}
              <PathGroup
                paths={outlineBaseContours}
                fill={TOKENS.paper}
                fillOpacity={0.08 - 0.015 * crossReveal}
              />
              <PathGroup
                paths={outlineBaseContours}
                fill={TOKENS.paper}
                filter={`url(#${OUTER_CONTOUR_FILTER_ID})`}
                opacity={0.96 - 0.14 * crossReveal}
              />

              {/* Phase 1: Real solver-inferred zones (`FUDE inferred`) */}
              {inferredReveal > 0.01 && (
                <PathGroup
                  paths={inferredContours}
                  fill={TOKENS.secondary}
                  fillOpacity={0.34 * inferredReveal}
                  stroke={BLUEPRINT_EXT_CORE}
                  strokeWidth={2.4}
                  strokeOpacity={0.85 * inferredReveal}
                />
              )}

              {/* Phase 1: Real extended contour paths (`FUDE extend A` & `FUDE extend B`) */}
              {extReveal > 0.01 && (
                <g clipPath={`url(#${EXTEND_CLIP_ID})`}>
                  <PathGroup
                    paths={[...extendAContours, ...extendBContours]}
                    stroke={BLUEPRINT_EXT_GLOW}
                    strokeWidth={7.4}
                    strokeOpacity={0.44 * (1 - 0.22 * crossReveal)}
                  />
                  <PathGroup
                    paths={[...extendAContours, ...extendBContours]}
                    stroke={BLUEPRINT_EXT_CORE}
                    strokeWidth={3.8}
                    strokeOpacity={1 - 0.22 * crossReveal}
                  />
                </g>
              )}

              {/* Phase 2: unfilled crossing, then hidden tip fills along real S05 */}
              {crossReveal > 0.01 && (
                <g opacity={crossReveal}>
                  <PathGroup
                    paths={s06Contours}
                    fill={BLUEPRINT_S06_FILL}
                    fillOpacity={0.42}
                    stroke={BLUEPRINT_S06_STROKE}
                    strokeWidth={3.0}
                  />
                  <g mask={fillU < 0.999 ? `url(#${S05_VISIBLE_MASK_ID})` : undefined}>
                    <PathGroup
                      paths={s05Contours}
                      fill={BLUEPRINT_EXT_CORE}
                      fillOpacity={0.34}
                      stroke={BLUEPRINT_EXT_CORE}
                      strokeWidth={3.6}
                    />
                  </g>
                  {fillU > 0.001 && (
                    <g clipPath={`url(#${S06_INTERIOR_CLIP_ID})`}>
                      <g clipPath={`url(#${S05_FILL_CLIP_ID})`}>
                        <PathGroup
                          paths={s05Contours}
                          fill={TOKENS.accent}
                          fillOpacity={0.78}
                          stroke={TOKENS.accent}
                          strokeWidth={4.8}
                        />
                      </g>
                    </g>
                  )}
                  {/* Reconstructed S05 as ONE full #E51515 silhouette — the same
                      read as the slab lens and the resolved glyph on stage */}
                  {fillU > 0.67 && (
                    <PathGroup
                      paths={s05Contours}
                      fill={TOKENS.accent}
                      fillOpacity={0.9 * seg(fillU, 0.67, 1)}
                    />
                  )}
                </g>
              )}

              {/* Phase 2: 2 real hidden interior vertices glowing strictly inside S06 fill */}
              {vertexReveal > 0.01 &&
                hiddenVertices.map(([vx, vy], idx) => {
                  const r = 8.6 * vertexReveal;
                  return (
                    <g key={idx} opacity={vertexReveal}>
                      <circle
                        cx={vx}
                        cy={vy}
                        r={r + 8.5}
                        fill={TOKENS.accent}
                        fillOpacity={0.24}
                      />
                      <circle
                        cx={vx}
                        cy={vy}
                        r={r + 7.2}
                        fill="none"
                        stroke={TOKENS.accent}
                        strokeWidth={2.2}
                        strokeOpacity={0.8}
                      />
                      <circle
                        cx={vx}
                        cy={vy}
                        r={r}
                        fill={TOKENS.accent}
                        stroke="#FFFFFF"
                        strokeWidth={3.2}
                      />
                    </g>
                  );
                })}
            </svg>
          </div>
        </div>
      )}

      {/* 2b. HORIZONTAL SCANNER HAIRLINES ONLY (TOP TRAILING + BOTTOM LEADING — ZERO SIDE BOX BORDERS) */}
      {bandVisible && (
        <svg
          width={1080}
          height={1080}
          viewBox="0 0 1080 1080"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            opacity: bandActiveOp,
          }}
        >
          <line
            x1={BAND_LEFT}
            y1={clampedBandTop}
            x2={BAND_RIGHT}
            y2={clampedBandTop}
            stroke={DARKROOM_TRAILING_LINE}
            strokeWidth={2}
          />
          <line
            x1={BAND_LEFT}
            y1={clampedBandBottom}
            x2={BAND_RIGHT}
            y2={clampedBandBottom}
            stroke={TOKENS.accent}
            strokeWidth={2}
          />
        </svg>
      )}

      {/* 3. BORDERLESS DARKROOM AUXILIARY PLATE (f120..f146) — 88PX+ CLEAR BELOW `筆` */}
      {insetOp > 0.005 && (
        <>
          {/* Single razor-clean solid right-margin #E51515 alignment hairline at x = 1044 */}
          <svg
            width={1080}
            height={1080}
            viewBox="0 0 1080 1080"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              opacity: insetReveal,
            }}
          >
            <polyline
              points={`${junctionAnchorX.toFixed(1)},${junctionAnchorY.toFixed(1)} ${LEADER_RAIL_X},${junctionAnchorY.toFixed(1)} ${LEADER_RAIL_X},${slabTopY.toFixed(1)}`}
              fill="none"
              stroke={TOKENS.accent}
              strokeWidth={1.5}
            />
            <circle
              cx={junctionAnchorX}
              cy={junctionAnchorY}
              r={2.8}
              fill={TOKENS.accent}
              stroke={TOKENS.raw}
              strokeWidth={1.2}
            />
          </svg>

          {/* Full-bleed borderless darkroom slab (crisp clip-wipe reveal, zero gray alpha fade) */}
          <div
            style={{
              position: "absolute",
              left: INSET_X,
              top: slabTopY,
              width: INSET_W,
              height: INSET_H,
              background: DARKROOM_BG,
              overflow: "hidden",
              clipPath: `inset(0px 0px ${((1 - insetReveal) * INSET_H).toFixed(1)}px 0px)`,
            }}
          >
            <svg
              width={INSET_W}
              height={INSET_H}
              viewBox={`0 0 ${INSET_W} ${INSET_H}`}
              style={{ position: "absolute", left: 0, top: 0 }}
            >
              <defs>
                <clipPath id={S06_INSET_CLIP_ID}>
                  {s06Contours.map((cp, idx) => (
                    <path key={idx} d={cp.d} transform={cp.matrix} />
                  ))}
                </clipPath>
                <clipPath id={S05_FILL_INSET_CLIP_ID}>
                  <rect
                    x={insetFillRect.x}
                    y={insetFillRect.y}
                    width={insetFillRect.w}
                    height={insetFillRect.h}
                  />
                </clipPath>
                <mask id={S05_VISIBLE_INSET_MASK_ID}>
                  <rect
                    x={0}
                    y={0}
                    width={COMP_SVG_W}
                    height={COMP_SVG_H}
                    fill="#FFFFFF"
                  />
                  {s06Contours.map((cp, idx) => (
                    <path
                      key={idx}
                      d={cp.d}
                      transform={cp.matrix}
                      fill="#000000"
                    />
                  ))}
                </mask>
              </defs>

              {/* Magnified real FUDE S05 x S06 geometry centered with ~56px padding */}
              <g
                transform={`translate(${insetTx.toFixed(2)}, ${insetTy.toFixed(2)}) scale(${INSET_COMP_SCALE.toFixed(4)})`}
              >
                <PathGroup
                  paths={s06Contours}
                  fill={BLUEPRINT_S06_FILL}
                  fillOpacity={0.42}
                  stroke={BLUEPRINT_S06_STROKE}
                  strokeWidth={2.0}
                />

                <g mask={insetFillU < 0.999 ? `url(#${S05_VISIBLE_INSET_MASK_ID})` : undefined}>
                  <PathGroup
                    paths={s05Contours}
                    fill={BLUEPRINT_EXT_CORE}
                    fillOpacity={0.36}
                    stroke={BLUEPRINT_EXT_CORE}
                    strokeWidth={2.4}
                  />
                </g>

                {insetFillU > 0.001 && (
                  <g clipPath={`url(#${S06_INSET_CLIP_ID})`}>
                    <g clipPath={`url(#${S05_FILL_INSET_CLIP_ID})`}>
                      <PathGroup
                        paths={s05Contours}
                        fill={TOKENS.accent}
                        fillOpacity={0.82}
                        stroke={TOKENS.accent}
                        strokeWidth={3.2}
                      />
                    </g>
                  </g>
                )}

                {insetFillU > 0.67 && (
                  <PathGroup
                    paths={s05Contours}
                    fill={TOKENS.accent}
                    fillOpacity={0.9 * seg(insetFillU, 0.67, 1)}
                  />
                )}

                {insetVertexReveal > 0.01 &&
                  hiddenVertices.map(([vx, vy], idx) => {
                    const dotR = (8.6 / INSET_COMP_SCALE) * insetVertexReveal;
                    const haloR = (17.2 / INSET_COMP_SCALE) * insetVertexReveal;
                    return (
                      <g key={idx} opacity={insetVertexReveal}>
                        <circle
                          cx={vx}
                          cy={vy}
                          r={haloR}
                          fill={TOKENS.accent}
                          fillOpacity={0.22}
                          stroke={TOKENS.accent}
                          strokeWidth={1.6 / INSET_COMP_SCALE}
                          strokeOpacity={0.82}
                        />
                        <circle
                          cx={vx}
                          cy={vy}
                          r={dotR}
                          fill={TOKENS.accent}
                          stroke="#FFFFFF"
                          strokeWidth={2.8 / INSET_COMP_SCALE}
                        />
                      </g>
                    );
                  })}
              </g>

              {/* Razor-sharp 2px #E51515 top accent hairline + clean bottom edge */}
              <line
                x1={0}
                y1={1}
                x2={INSET_W}
                y2={1}
                stroke={TOKENS.accent}
                strokeWidth={2}
              />
              <line
                x1={0}
                y1={INSET_H - 0.5}
                x2={INSET_W}
                y2={INSET_H - 0.5}
                stroke={DARKROOM_BOTTOM_LINE}
                strokeWidth={1}
              />
            </svg>
          </div>
        </>
      )}

      {/* 4. RESOLVEDFUDE (f156..) — INDEPENDENT SEPARATION IN COMP UNITS */}
      {frame >= RESOLVE_START && <ResolvedFude frame={frame} />}

      {/* 5. STEP NAMES — cumulative, current in accent / finished in raw.
          The last step stays accent through the departure push. */}
      {STEPS.map(([start, label], i) => {
        const next = i + 1 < STEPS.length ? STEPS[i + 1][0] : RESOLVE_START;
        const seen = expoOut(seg(frame, start, start + 4));
        if (seen <= 0.001) return null;
        const done = i + 1 < STEPS.length && frame >= next;
        const col = i % 2;
        const row = Math.floor(i / 2);
        const y = STEP_Y + row * 42;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: STEP_X + col * STEP_COL_W,
              top: y,
              fontFamily: TYPE.uiFont,
              fontWeight: TYPE.uiBold,
              fontSize: 31,
              lineHeight: 1,
              whiteSpace: "nowrap",
              color: done ? TOKENS.raw : TOKENS.accent,
              opacity: seen * (1 - seg(frame, 172, 177)),
            }}
          >
            {label}
          </div>
        );
      })}

      </div>
    </div>
  );
};
