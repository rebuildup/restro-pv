import React from "react";
import type { CompSpec } from "../../../pv/types.ts";
import { aepTravel } from "../design/easing.ts";
import {
  deriveFudeRoles,
  type StrokeRoleInfo,
} from "../design/strokeSemantics.ts";
import {
  beatToSec,
  clamp01,
  CUT_FRAMES,
  easeInOutCubic,
  expoOut,
  FPS,
  secToBeat,
  seg,
} from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import {
  type ContourPath,
  compStrokes,
  StrokeField,
  type StrokeItem,
  strokeContours,
  strokeRings,
  tintedStrokes,
} from "./glyph.tsx";

// Scene B — Cut B (B10.0..16.0, frames 111..177, Issue #41).
//
// Expressive structure on the right stage (x >= 480, left column x < 460 protected):
//   1. Fixed monumental `筆` silhouette in raw ink (#0A0A0A), anchored cleanly on the
//      right stage without shrinking or jumping during B10.0..15.5.
//   2. Optical filter band (B10.0..14.2) sweeps smoothly over the fixed `筆`:
//      - Strictly outside the band: `筆` remains 100% raw solid black (#0A0A0A).
//      - Strictly inside the band: 1:1 aligned live analysis from real Restro assets:
//        * Phase 1 (B10.0..11.8): unified outer silhouette contour (#1D4ED8) +
//          real `FUDE extend A/B` bezier extension paths revealing smoothly.
//        * Phase 2 (B11.5..13.8): crossing analysis on `FUDE S05 x S06` showing
//          `S06` translucent cobalt fill, `S05` penetrating closed contour, and
//          the 2 real hidden interior vertices dynamically measured inside `S06`.
//   3. Non-occluding auxiliary inset (B11.6..14.2) below the fixed `筆` magnifying
//      the real `S05 x S06` junction (~2.75x) with the 2 real hidden interior
//      vertices clearly inside `S06`'s filled interior.
//   4. Independent closed stroke separation (B13.8..15.5): all 13 real Restro
//      closed strokes (`FUDE S01..S13`) separate cleanly, with the central
//      vertical stroke (`FUDE S13`, role="vertical") lifting in brand red (#E51515)
//      as ONE unbroken closed piece across all 5 horizontal bars.
//   5. Upward directional push-out (B15.5..16.0) handing momentum into Cut C.

const PROC_COMP = "STEP3 infer [checkpoint before wipe removal]";
const POSE_T = 6.0;

// Exact 43-beat timebase window from SSOT CUT_FRAMES.B.
const B_START_SEC = CUT_FRAMES.B[0] / FPS;
const B_END_SEC = CUT_FRAMES.B[1] / FPS;

// Right-stage framing (strictly clear of x < 480; left guard sits at x = 460).
const GLYPH_SCREEN_CX = 785;
const GLYPH_SCREEN_CY = 455;
const GLYPH_SCALE = 0.72;

// Comp-space SVG viewport wide enough to contain FUDE maxX (~1291) without clipping.
const COMP_SVG_W = 1400;
const COMP_SVG_H = 1100;

// Optical filter band horizontal bounds (spans the full glyph cleanly in x >= 480).
const BAND_LEFT = 492;
const BAND_RIGHT = 1056;

// Non-occluding auxiliary inset strictly below the main `筆` (glyph ends at y ≈ 706).
const INSET_X = 537;
const INSET_Y = 748;
const INSET_W = 496;
const INSET_H = 248;
const INSET_ZOOM_REL = 2.75; // 2.75x relative to main glyph
const INSET_COMP_SCALE = GLYPH_SCALE * INSET_ZOOM_REL;

// Right-margin corridor for the thin solid leader connecting source frame to inset.
const LEADER_RAIL_X = 1046;

// SVG filter / clip IDs (unique to Scene B).
const OUTER_CONTOUR_FILTER_ID = "scene-b-outer-contour";
const EXTEND_CLIP_ID = "scene-b-extend-clip";
const S06_INTERIOR_CLIP_ID = "scene-b-s06-interior-clip";
const S06_INSET_CLIP_ID = "scene-b-s06-inset-clip";

function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const RGB_MUTED = hexToRgb01(TOKENS.muted);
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

/**
 * Find the deepest strictly-interior vertices of `probeRings` that lie inside
 * `hostRings` (excluding boundary-grazing points and near-duplicate vertices).
 */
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
  strokes: StrokeItem[];
  roles: StrokeRoleInfo[];
  glyphBbox: [number, number, number, number];
  glyphCenter: [number, number];
  outlineBaseContours: ContourPath[];
  extendAContours: ContourPath[];
  extendBContours: ContourPath[];
  inferredContours: ContourPath[];
  strokeContourList: ContourPath[][];
  s04Contours: ContourPath[];
  s05Contours: ContourPath[];
  s06Contours: ContourPath[];
  /** 2 real hidden interior vertices of FUDE S05 strictly inside FUDE S06 */
  hiddenVertices: [number, number][];
  /** Comp-space focal point for the S05 x S06 magnified inset */
  insetFocus: [number, number];
  /** Index of the unbroken central vertical stroke (FUDE S13, role="vertical") */
  verticalIndex: number;
  /** Resolved strokes: 12 muted contextual strokes + 1 brand-red unbroken vertical */
  resolvedStrokes: StrokeItem[];
  /** Per-stroke comp-space micro-separation vectors at full resolve */
  separationOffsets: [number, number][];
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

  const s04 = strokes.find((s) => /^FUDE S04\b/.test(s.name));
  const s05 = strokes.find((s) => /^FUDE S05\b/.test(s.name));
  const s06 = strokes.find((s) => /^FUDE S06\b/.test(s.name));
  if (!s04 || !s05 || !s06) {
    throw new Error("SceneB: missing FUDE S04/S05/S06 crown strokes");
  }

  const verticalIndex = roles.findIndex((r) => r.role === "vertical");
  if (verticalIndex < 0) {
    throw new Error("SceneB: central vertical stroke not found");
  }

  const s05Rings = strokeRings(comp, s05, POSE_T);
  const s06Rings = strokeRings(comp, s06, POSE_T);
  const hiddenVertices = findDeepInteriorVertices(s05Rings, s06Rings, 2, 6, 12);

  // Center the magnified inset on the measured hidden vertices with slight
  // downward bias so S05's diagonal body and S06's full bar thickness read cleanly.
  const insetFocus: [number, number] =
    hiddenVertices.length >= 2
      ? [
          (hiddenVertices[0][0] + hiddenVertices[1][0]) / 2 + 12,
          (hiddenVertices[0][1] + hiddenVertices[1][1]) / 2 + 14,
        ]
      : [s05.center[0], s06.center[1] + 16];

  const resolvedStrokes = tintedStrokes(strokes, (_item, i) =>
    i === verticalIndex ? RGB_ACCENT : RGB_MUTED,
  );

  // Subtle, disciplined per-stroke separation along each stroke's real writing
  // role and position so all 13 closed strokes read independently while the
  // central vertical stroke lifts cleanly as one unbroken piece.
  const separationOffsets: [number, number][] = strokes.map((s, i) => {
    const info = roles[i];
    if (i === verticalIndex) {
      // Screen lift: dx = +10px, dy = -26px -> comp-space offset at scale 0.72.
      return [10 / GLYPH_SCALE, -26 / GLYPH_SCALE];
    }
    const axDx = info.axis.end[0] - info.axis.start[0];
    const axDy = info.axis.end[1] - info.axis.start[1];
    const axLen = Math.hypot(axDx, axDy) || 1;
    const ux = axDx / axLen;
    const uy = axDy / axLen;

    // Bamboo crown (orders 1..6): gentle lift and local parting.
    if (info.order <= 3) {
      const nudge = info.role === "dot" ? 10 : info.role === "sweep" ? 8 : 6;
      return [-14 + ux * nudge, -16 + uy * nudge];
    }
    if (info.order <= 6) {
      // Echo the S05 x S06 separation: S05 (dot, order 6) parts down-right from S06.
      if (info.role === "dot") return [18, 12];
      if (info.role === "bar") return [14, -18];
      return [6 + ux * 8, -20 + uy * 6];
    }
    // Body fold-bar (order 7 step 0) and fold-stem (order 7 step 1).
    if (info.role === "fold-bar") return [-10, -10];
    if (info.role === "fold-stem") return [18, 4];

    // Remaining 4 horizontal bars (orders 8..11): quiet staggered breathing.
    const barIdx = info.order - 8;
    const signX = barIdx % 2 === 0 ? -1 : 1;
    const shiftY = -2 + barIdx * 6;
    return [signX * 12, shiftY];
  });

  return {
    comp,
    strokes,
    roles,
    glyphBbox,
    glyphCenter,
    outlineBaseContours: strokeContours(comp, outlineBase, POSE_T),
    extendAContours: strokeContours(comp, extendA, POSE_T),
    extendBContours: strokeContours(comp, extendB, POSE_T),
    inferredContours: strokeContours(comp, inferred, POSE_T),
    strokeContourList: strokes.map((s) => strokeContours(comp, s, POSE_T)),
    s04Contours: strokeContours(comp, s04, POSE_T),
    s05Contours: strokeContours(comp, s05, POSE_T),
    s06Contours: strokeContours(comp, s06, POSE_T),
    hiddenVertices,
    insetFocus,
    verticalIndex,
    resolvedStrokes,
    separationOffsets,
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
    strokeContourList,
    s04Contours,
    s05Contours,
    s06Contours,
    hiddenVertices,
    insetFocus,
    verticalIndex,
    resolvedStrokes,
    separationOffsets,
  } = pack;

  // Continuous musical beat (B10.0 .. B16.0).
  const b = secToBeat(t);

  // Comp -> right-stage screen affine mapping (fixed during B10.0..15.5).
  const glyphTx = GLYPH_SCREEN_CX - glyphCenter[0] * GLYPH_SCALE;
  const glyphTy = GLYPH_SCREEN_CY - glyphCenter[1] * GLYPH_SCALE;
  const glyphTransform = `translate(${glyphTx.toFixed(3)}px, ${glyphTy.toFixed(3)}px) scale(${GLYPH_SCALE})`;

  const compToScreenX = (cx: number) => glyphTx + cx * GLYPH_SCALE;
  const compToScreenY = (cy: number) => glyphTy + cy * GLYPH_SCALE;

  // Screen Y bounds of the fixed `筆`.
  const glyphTopY = compToScreenY(glyphBbox[1]); // ~204
  const glyphBottomY = compToScreenY(glyphBbox[3]); // ~706

  // -------------------------------------------------------------------------
  // Beat-choreographed phase progress (B10.0..16.0)
  // -------------------------------------------------------------------------

  // Phase 1 (B10.0..11.8): Optical filter band opens over the upper `筆` and
  // sweeps into the bamboo crown + upper spine; real extension paths draw on.
  const bandEntry = expoOut(seg(b, 9.95, 10.65));
  const extReveal = expoOut(seg(b, 10.1, 11.75));
  const inferredReveal = expoOut(seg(b, 10.8, 11.9));

  // Phase 2 (B11.5..13.8): Crossing focus on S05 x S06 + hidden interior vertices.
  const crossReveal = expoOut(seg(b, 11.5, 12.2));
  const vertexReveal = expoOut(seg(b, 11.85, 12.45));

  // Optical filter band vertical envelope:
  // - B10.0..11.6: top stays above crown (~188), bottom glides from 268 -> 418
  //   so at B10.5 (Board 7) upper crown is analyzed and lower 60% is raw black.
  // - B11.6..13.6: top eases slightly (188 -> 208), bottom glides 418 -> 555
  //   so at B12.8 (Board 8) S05 x S06 + upper spine are inside the band while
  //   the bottom bars remain 100% raw solid black outside the band.
  // - B13.6..14.2: band sweeps down past the glyph bottom and closes cleanly.
  const phase2Sweep = easeInOutCubic(seg(b, 11.6, 13.6));
  const bandClear = easeInOutCubic(seg(b, 13.6, 14.2));
  const bandTop =
    glyphTopY - 16 + 20 * phase2Sweep + (glyphBottomY + 28 - (glyphTopY + 4)) * bandClear;
  const bandBottom =
    glyphTopY +
    64 +
    150 * bandEntry +
    137 * phase2Sweep +
    (glyphBottomY + 32 - (glyphTopY + 351)) * bandClear;
  const bandActiveOp = 1 - seg(b, 14.0, 14.22);
  const bandVisible = bandActiveOp > 0.001 && bandBottom > bandTop + 2;

  // Phase 3 (B11.6..14.2): Non-occluding auxiliary inset strictly below `筆`.
  const insetIn = expoOut(seg(b, 11.6, 12.15));
  const insetOut = expoOut(seg(b, 13.7, 14.2));
  const insetOp = clamp01(insetIn * (1 - insetOut));
  const insetDy = (1 - insetIn) * 18 + insetOut * 16;

  // Phase 4 (B13.8..15.5): 13 independent closed strokes separate cleanly;
  // central vertical stroke (`FUDE S13`) lifts in #E51515 as 1 unbroken piece.
  const resolveFade = easeInOutCubic(seg(b, 13.72, 14.12));
  const sepProgress = expoOut(seg(b, 13.85, 14.9));
  const verticalLift =
    expoOut(seg(b, 13.98, 15.05)) + 0.1 * easeInOutCubic(seg(b, 15.05, 15.5));
  const showResolved = resolveFade > 0.001;
  const rawBaseOpacity = 1 - resolveFade;

  // Phase 5 (B15.5..16.0): Smooth directional upward push-out into Scene C.
  const exitU = aepTravel(seg(b, 15.5, 16.0), { head: 0.42, tail: 0.12 });
  const exitDy = -140 * exitU;
  const exitScale = 1 + 0.035 * exitU;
  const exitOpacity = 1 - 0.12 * seg(b, 15.84, 16.0);

  // Source-frame rect on the main `筆` corresponding 1:1 to the magnified inset crop.
  const cropCompW = INSET_W / INSET_COMP_SCALE;
  const cropCompH = INSET_H / INSET_COMP_SCALE;
  const cropCompX0 = insetFocus[0] - cropCompW / 2;
  const cropCompY0 = insetFocus[1] - cropCompH / 2;
  const srcRectX = compToScreenX(cropCompX0);
  const srcRectY = compToScreenY(cropCompY0);
  const srcRectW = cropCompW * GLYPH_SCALE;
  const srcRectH = cropCompH * GLYPH_SCALE;

  // Inset internal SVG transform mapping comp space -> inset viewport (496 x 248).
  const insetTx = INSET_W / 2 - insetFocus[0] * INSET_COMP_SCALE;
  const insetTy = INSET_H / 2 - insetFocus[1] * INSET_COMP_SCALE;

  // Extension path clip bounds (sweeps smoothly top-to-bottom across FUDE extend A/B).
  const extClipTop = 340;
  const extClipMaxH = 590;
  const extClipH = Math.max(0, extClipMaxH * extReveal);

  // Keep beatToSec referenced for exact boundary auditability.
  const _sceneDurationSec = beatToSec(16) - beatToSec(10);
  void _sceneDurationSec;

  // Unified raw black `筆` rendered with exact exclusion of the active filter band
  // (so strictly outside the band = 100% raw solid black; inside = 0% black bleed).
  const clampedBandTop = Math.max(0, Math.min(1080, bandTop));
  const clampedBandBottom = Math.max(clampedBandTop, Math.min(1080, bandBottom));

  const renderRawBlackGlyph = (clipCss: string, key: string) => (
    <div
      key={key}
      style={{
        position: "absolute",
        inset: 0,
        clipPath: clipCss,
        opacity: rawBaseOpacity,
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

  // Leader anchor points connecting the S05 x S06 source rect to the auxiliary inset
  // via the quiet right margin (never crossing the raw black glyph body).
  const leaderStartX = srcRectX + srcRectW;
  const leaderStartY = srcRectY + srcRectH * 0.5;
  const leaderEndX = INSET_X + INSET_W;
  const leaderEndY = INSET_Y + insetDy + 24;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        pointerEvents: "none",
        opacity: exitOpacity,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translateY(${exitDy.toFixed(2)}px) scale(${exitScale.toFixed(4)})`,
          transformOrigin: `${GLYPH_SCREEN_CX}px ${GLYPH_SCREEN_CY}px`,
        }}
      >
        {/* 1. FIXED GIANT `筆` — RAW SOLID BLACK STRICTLY OUTSIDE FILTER BAND */}
        {rawBaseOpacity > 0.001 && (
          bandVisible ? (
            <>
              {/* Region strictly above the filter band */}
              {renderRawBlackGlyph(
                `inset(0px 0px ${(1080 - clampedBandTop).toFixed(2)}px 0px)`,
                "raw-above",
              )}
              {/* Region strictly below the filter band */}
              {renderRawBlackGlyph(
                `inset(${clampedBandBottom.toFixed(2)}px 0px 0px 0px)`,
                "raw-below",
              )}
              {/* Regions left/right of band edges (guard for exact horizontal band bounds) */}
              {renderRawBlackGlyph(
                `inset(${clampedBandTop.toFixed(2)}px ${(1080 - BAND_LEFT).toFixed(2)}px ${(1080 - clampedBandBottom).toFixed(2)}px 0px)`,
                "raw-left",
              )}
              {renderRawBlackGlyph(
                `inset(${clampedBandTop.toFixed(2)}px 0px ${(1080 - clampedBandBottom).toFixed(2)}px ${BAND_RIGHT}px)`,
                "raw-right",
              )}
            </>
          ) : (
            renderRawBlackGlyph("inset(0px 0px 0px 0px)", "raw-full")
          )
        )}

        {/* 2. OPTICAL FILTER BAND INTERIOR (B10.0..14.2) — 1:1 ALIGNED ANALYSIS */}
        {bandVisible && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              clipPath: `inset(${clampedBandTop.toFixed(2)}px ${(1080 - BAND_RIGHT).toFixed(2)}px ${(1080 - clampedBandBottom).toFixed(2)}px ${BAND_LEFT}px)`,
              opacity: bandActiveOp,
            }}
          >
            {/* Subtle drafting wash inside the optical filter band only */}
            <div
              style={{
                position: "absolute",
                left: BAND_LEFT,
                top: clampedBandTop,
                width: BAND_RIGHT - BAND_LEFT,
                height: Math.max(0, clampedBandBottom - clampedBandTop),
                background: "rgba(245, 245, 245, 0.92)",
              }}
            />

            {/* 1:1 aligned live analysis in comp space */}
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
                  {/* Morphological outer-contour extractor on the unified `筆` silhouette:
                      shows ONLY the connected outer contour, never internal splits. */}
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
                      radius="3.2"
                      result="eroded"
                    />
                    <feComposite
                      in="SourceAlpha"
                      in2="eroded"
                      operator="out"
                      result="rim"
                    />
                    <feFlood
                      floodColor={TOKENS.secondary}
                      floodOpacity="1"
                      result="ink"
                    />
                    <feComposite in="ink" in2="rim" operator="in" />
                  </filter>

                  {/* Smooth reveal clip for real FUDE extend A/B paths */}
                  <clipPath id={EXTEND_CLIP_ID}>
                    <rect
                      x={640}
                      y={extClipTop}
                      width={680}
                      height={extClipH}
                    />
                  </clipPath>

                  {/* S06 filled interior clip for highlighting S05's hidden interior boundary */}
                  <clipPath id={S06_INTERIOR_CLIP_ID}>
                    {s06Contours.map((cp, idx) => (
                      <path key={idx} d={cp.d} transform={cp.matrix} />
                    ))}
                  </clipPath>
                </defs>

                {/* Phase 1: Soft cobalt silhouette body + crisp unified outer contour */}
                <PathGroup
                  paths={outlineBaseContours}
                  fill={TOKENS.secondary}
                  fillOpacity={0.07 - 0.025 * crossReveal}
                />
                <PathGroup
                  paths={outlineBaseContours}
                  fill={TOKENS.secondary}
                  filter={`url(#${OUTER_CONTOUR_FILTER_ID})`}
                  opacity={0.94 - 0.36 * crossReveal}
                />

                {/* Phase 1: Real solver-inferred polygons (`FUDE inferred`) */}
                {inferredReveal > 0.01 && (
                  <PathGroup
                    paths={inferredContours}
                    fill={TOKENS.secondary}
                    fillOpacity={0.14 * inferredReveal}
                    stroke={TOKENS.secondary}
                    strokeWidth={2.4}
                    strokeOpacity={0.55 * inferredReveal}
                  />
                )}

                {/* Phase 1: Real extended contour paths (`FUDE extend A` & `FUDE extend B`) */}
                {extReveal > 0.01 && (
                  <g clipPath={`url(#${EXTEND_CLIP_ID})`}>
                    <PathGroup
                      paths={[...extendAContours, ...extendBContours]}
                      stroke={TOKENS.paper}
                      strokeWidth={7.2}
                      strokeOpacity={0.9}
                    />
                    <PathGroup
                      paths={[...extendAContours, ...extendBContours]}
                      stroke={TOKENS.secondary}
                      strokeWidth={3.8}
                      strokeOpacity={0.95 - 0.35 * crossReveal}
                    />
                  </g>
                )}

                {/* Phase 2: S05 x S06 crossing analysis directly on the fixed `筆` */}
                {crossReveal > 0.01 && (
                  <g opacity={crossReveal}>
                    {/* S06 horizontal bar: translucent cobalt fill + crisp solid contour */}
                    <PathGroup
                      paths={s06Contours}
                      fill={TOKENS.secondary}
                      fillOpacity={0.22}
                      stroke={TOKENS.secondary}
                      strokeWidth={3.0}
                    />
                    {/* S05 diagonal stroke: real closed Restro contour penetrating S06 */}
                    <PathGroup
                      paths={s05Contours}
                      fill={TOKENS.raw}
                      fillOpacity={0.09}
                      stroke={TOKENS.raw}
                      strokeWidth={2.8}
                    />
                    {/* Hidden interior segment of S05 strictly inside S06 fill */}
                    <PathGroup
                      paths={s05Contours}
                      stroke={TOKENS.accent}
                      strokeWidth={3.2}
                      clipPath={`url(#${S06_INTERIOR_CLIP_ID})`}
                    />
                  </g>
                )}

                {/* Phase 2: 2 real hidden interior vertices strictly inside S06 fill */}
                {vertexReveal > 0.01 &&
                  hiddenVertices.map(([vx, vy], idx) => {
                    const r = 7.4 * vertexReveal;
                    return (
                      <g key={idx} opacity={vertexReveal}>
                        <circle
                          cx={vx}
                          cy={vy}
                          r={r + 6.5}
                          fill="none"
                          stroke={TOKENS.accent}
                          strokeWidth={2.0}
                          strokeOpacity={0.45}
                        />
                        <circle
                          cx={vx}
                          cy={vy}
                          r={r}
                          fill={TOKENS.accent}
                          stroke="#FFFFFF"
                          strokeWidth={3.0}
                        />
                      </g>
                    );
                  })}
              </svg>
            </div>
          </div>
        )}

        {/* 2b. OPTICAL FILTER BAND LEADING EDGES (solid 1.5px #1D4ED8 hairlines) */}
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
            {/* Top leading hairline + corner ticks */}
            <line
              x1={BAND_LEFT}
              y1={clampedBandTop}
              x2={BAND_RIGHT}
              y2={clampedBandTop}
              stroke={TOKENS.secondary}
              strokeWidth={1.5}
            />
            <line
              x1={BAND_LEFT}
              y1={clampedBandTop}
              x2={BAND_LEFT}
              y2={clampedBandTop + 7}
              stroke={TOKENS.secondary}
              strokeWidth={1.5}
            />
            <line
              x1={BAND_RIGHT}
              y1={clampedBandTop}
              x2={BAND_RIGHT}
              y2={clampedBandTop + 7}
              stroke={TOKENS.secondary}
              strokeWidth={1.5}
            />

            {/* Bottom leading hairline + corner ticks */}
            <line
              x1={BAND_LEFT}
              y1={clampedBandBottom}
              x2={BAND_RIGHT}
              y2={clampedBandBottom}
              stroke={TOKENS.secondary}
              strokeWidth={1.5}
            />
            <line
              x1={BAND_LEFT}
              y1={clampedBandBottom - 7}
              x2={BAND_LEFT}
              y2={clampedBandBottom}
              stroke={TOKENS.secondary}
              strokeWidth={1.5}
            />
            <line
              x1={BAND_RIGHT}
              y1={clampedBandBottom - 7}
              x2={BAND_RIGHT}
              y2={clampedBandBottom}
              stroke={TOKENS.secondary}
              strokeWidth={1.5}
            />
          </svg>
        )}

        {/* 3. NON-OCCLUDING AUXILIARY INSET (B11.6..14.2) — BELOW `筆` */}
        {insetOp > 0.005 && (
          <>
            {/* Solid source-region indicator on S05 x S06 + right-margin leader line */}
            <svg
              width={1080}
              height={1080}
              viewBox="0 0 1080 1080"
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                opacity: insetOp,
              }}
            >
              <rect
                x={srcRectX}
                y={srcRectY}
                width={srcRectW}
                height={srcRectH}
                fill="none"
                stroke={TOKENS.secondary}
                strokeWidth={1.5}
              />
              <polyline
                points={`${leaderStartX.toFixed(1)},${leaderStartY.toFixed(1)} ${LEADER_RAIL_X},${leaderStartY.toFixed(1)} ${LEADER_RAIL_X},${leaderEndY.toFixed(1)} ${leaderEndX},${leaderEndY.toFixed(1)}`}
                fill="none"
                stroke={TOKENS.secondary}
                strokeWidth={1.25}
                strokeOpacity={0.62}
              />
              <circle
                cx={leaderStartX}
                cy={leaderStartY}
                r={2.5}
                fill={TOKENS.secondary}
              />
            </svg>

            {/* Magnified auxiliary plate strictly below `筆` (zero overlap with glyph) */}
            <div
              style={{
                position: "absolute",
                left: INSET_X,
                top: INSET_Y + insetDy,
                width: INSET_W,
                height: INSET_H,
                background: "#FFFFFF",
                border: `1.5px solid ${TOKENS.raw}`,
                boxSizing: "border-box",
                overflow: "hidden",
                opacity: insetOp,
                boxShadow: "0 6px 18px rgba(10, 10, 10, 0.08)",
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
                </defs>

                {/* Magnified real FUDE S05 x S06 geometry (2.75x) */}
                <g
                  transform={`translate(${insetTx.toFixed(2)}, ${insetTy.toFixed(2)}) scale(${INSET_COMP_SCALE.toFixed(4)})`}
                >
                  {/* Quiet neighboring bamboo sweep S04 for structural grounding */}
                  <PathGroup
                    paths={s04Contours}
                    fill={TOKENS.muted}
                    fillOpacity={0.08}
                    stroke={TOKENS.mutedLight}
                    strokeWidth={0.8}
                  />

                  {/* FUDE S06 horizontal bar: translucent cobalt fill + crisp solid border */}
                  <PathGroup
                    paths={s06Contours}
                    fill={TOKENS.secondary}
                    fillOpacity={0.22}
                    stroke={TOKENS.secondary}
                    strokeWidth={1.25}
                  />

                  {/* FUDE S05 diagonal stroke: real closed Restro polygon entering S06 */}
                  <PathGroup
                    paths={s05Contours}
                    fill={TOKENS.raw}
                    fillOpacity={0.11}
                    stroke={TOKENS.raw}
                    strokeWidth={1.25}
                  />

                  {/* Hidden interior boundary of S05 strictly inside S06's filled interior */}
                  <PathGroup
                    paths={s05Contours}
                    stroke={TOKENS.accent}
                    strokeWidth={1.5}
                    clipPath={`url(#${S06_INSET_CLIP_ID})`}
                  />

                  {/* 2 real hidden interior vertices strictly inside S06 fill */}
                  {vertexReveal > 0.01 &&
                    hiddenVertices.map(([vx, vy], idx) => {
                      const dotR = (7.8 / INSET_COMP_SCALE) * vertexReveal;
                      const haloR = (15.5 / INSET_COMP_SCALE) * vertexReveal;
                      return (
                        <g key={idx} opacity={vertexReveal}>
                          <circle
                            cx={vx}
                            cy={vy}
                            r={haloR}
                            fill="none"
                            stroke={TOKENS.accent}
                            strokeWidth={1.4 / INSET_COMP_SCALE}
                            strokeOpacity={0.45}
                          />
                          <circle
                            cx={vx}
                            cy={vy}
                            r={dotR}
                            fill={TOKENS.accent}
                            stroke="#FFFFFF"
                            strokeWidth={2.5 / INSET_COMP_SCALE}
                          />
                        </g>
                      );
                    })}
                </g>

                {/* Crisp solid corner registration ticks (no dashes, no text) */}
                <g stroke={TOKENS.mutedLight} strokeWidth={1}>
                  <polyline points="10,18 10,10 18,10" fill="none" />
                  <polyline
                    points={`${INSET_W - 18},10 ${INSET_W - 10},10 ${INSET_W - 10},18`}
                    fill="none"
                  />
                  <polyline
                    points={`10,${INSET_H - 18} 10,${INSET_H - 10} 18,${INSET_H - 10}`}
                    fill="none"
                  />
                  <polyline
                    points={`${INSET_W - 18},${INSET_H - 10} ${INSET_W - 10},${INSET_H - 10} ${INSET_W - 10},${INSET_H - 18}`}
                    fill="none"
                  />
                </g>
              </svg>
            </div>
          </>
        )}

        {/* 4. INDEPENDENT CLOSED STROKE SEPARATION (B13.8..15.5) */}
        {showResolved && (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              transform: glyphTransform,
              transformOrigin: "0 0",
              opacity: resolveFade,
            }}
          >
            {/* Paper-tone separation hairlines behind the 12 contextual strokes so every
                independent closed stroke reads cleanly even where adjacent strokes meet */}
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
              {strokeContourList.map((paths, i) => {
                if (i === verticalIndex) return null;
                const [ox, oy] = separationOffsets[i];
                const dx = ox * sepProgress;
                const dy = oy * sepProgress;
                return (
                  <g
                    key={i}
                    transform={`translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`}
                  >
                    <PathGroup
                      paths={paths}
                      stroke={TOKENS.paper}
                      strokeWidth={4.2}
                    />
                  </g>
                );
              })}
            </svg>

            {/* 12 contextual closed strokes rendered via real Restro StrokeField */}
            <StrokeField
              comp={comp}
              strokes={resolvedStrokes}
              poseT={POSE_T}
              strokeOpacity={(_item, i) => (i === verticalIndex ? 0 : 1)}
              strokeTransform={(_item, i) => {
                if (i === verticalIndex) return undefined;
                const [ox, oy] = separationOffsets[i];
                const dx = ox * sepProgress;
                const dy = oy * sepProgress;
                return `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
              }}
            />

            {/* Central vertical stroke (`FUDE S13`, role="vertical") — ONE single unbroken
                closed piece in brand red (#E51515), lifted cleanly above all 5 horizontal bars */}
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                zIndex: 10,
                filter: `drop-shadow(0px ${(12 * verticalLift).toFixed(1)}px ${(18 * verticalLift).toFixed(1)}px rgba(10, 10, 10, ${(0.2 * clamp01(verticalLift)).toFixed(3)}))`,
              }}
            >
              {/* Clean paper separation halo beneath the unbroken red spine */}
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
                <g
                  transform={`translate(${(separationOffsets[verticalIndex][0] * verticalLift).toFixed(2)}, ${(separationOffsets[verticalIndex][1] * verticalLift).toFixed(2)})`}
                >
                  <PathGroup
                    paths={strokeContourList[verticalIndex]}
                    stroke={TOKENS.paper}
                    strokeWidth={5.2 * clamp01(verticalLift)}
                  />
                </g>
              </svg>

              <StrokeField
                comp={comp}
                strokes={[resolvedStrokes[verticalIndex]]}
                poseT={POSE_T}
                zIndex={() => 10}
                strokeTransform={() => {
                  const [ox, oy] = separationOffsets[verticalIndex];
                  const dx = ox * verticalLift;
                  const dy = oy * verticalLift;
                  return `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
