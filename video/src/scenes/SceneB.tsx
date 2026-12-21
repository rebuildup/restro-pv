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
// Three causal stages on a fixed monumental `筆` (right stage x >= 480,
// left column x < 460 protected):
//   1. Contour & extension analysis (B10.0..11.8, Board 7 @ B10.5):
//      Opaque cobalt-tinted optical filter plane sweeps over the upper `筆`,
//      creating unmistakable plane-vs-plane contrast against the 100% raw solid
//      black lower `筆` outside the band. Inside the band, bold unified outer
//      contour + real `FUDE extend A/B` extension lines + inferred solver zones
//      pop cleanly with zero grid muddying.
//   2. Hidden interior vertices (B11.6..14.1, Board 8 @ B12.8):
//      The optical band frames the `S05 x S06` junction while keeping the lower
//      `筆` 100% raw solid black and keeping the upper `筆` clearly legible.
//      Strictly below `筆` (93px clear vertical air, ZERO occlusion), a 3.1x
//      auxiliary inset proves the 2 real hidden interior vertices of `S05` sit
//      strictly INSIDE `S06`'s filled interior (not on the outer outline).
//   3. 13 independent closed strokes separated (B13.8..15.5, Board 9 @ B15.0):
//      All 13 real Restro closed strokes (`FUDE S01..S13`) burst cleanly apart
//      with clear daylight gaps between every stroke so all 13 shapes read
//      individually, while the central vertical stroke (`FUDE S13`) lifts in
//      brand red (#E51515) as ONE unbroken closed piece across all 5 bars.
//   4. Upward directional push-out (B15.5..16.0) handing momentum into Cut C.

const PROC_COMP = "STEP3 infer [checkpoint before wipe removal]";
const POSE_T = 6.0;

const B_START_SEC = CUT_FRAMES.B[0] / FPS;
const B_END_SEC = CUT_FRAMES.B[1] / FPS;

// Fixed `筆` framing: occupies y ≈ 172..617, leaving 93px clear vertical air
// above the non-occluding auxiliary inset (y = 710..996).
const GLYPH_SCREEN_CX = 780;
const GLYPH_SCREEN_CY = 395;
const GLYPH_SCALE = 0.64;

const COMP_SVG_W = 1400;
const COMP_SVG_H = 1100;

// Optical filter plane bounds across the right stage (clear of x < 460).
const BAND_LEFT = 488;
const BAND_RIGHT = 1062;

// Non-occluding auxiliary inset strictly below `筆` (glyph ends at y ≈ 617).
const INSET_X = 516;
const INSET_Y = 710;
const INSET_W = 524;
const INSET_H = 286;
const INSET_ZOOM_REL = 3.1;
const INSET_COMP_SCALE = GLYPH_SCALE * INSET_ZOOM_REL;

const LEADER_RAIL_X = 1054;

const OUTER_CONTOUR_FILTER_ID = "scene-b-outer-contour";
const EXTEND_CLIP_ID = "scene-b-extend-clip";
const S06_INTERIOR_CLIP_ID = "scene-b-s06-interior-clip";
const S06_INSET_CLIP_ID = "scene-b-s06-inset-clip";

function hexToRgb01(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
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
  hiddenVertices: [number, number][];
  insetFocus: [number, number];
  verticalIndex: number;
  resolvedStrokes: StrokeItem[];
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

  const insetFocus: [number, number] =
    hiddenVertices.length >= 2
      ? [
          (hiddenVertices[0][0] + hiddenVertices[1][0]) / 2 + 12,
          (hiddenVertices[0][1] + hiddenVertices[1][1]) / 2 + 16,
        ]
      : [s05.center[0], s06.center[1] + 16];

  const resolvedStrokes = tintedStrokes(strokes, (_item, i) =>
    i === verticalIndex ? RGB_ACCENT : RGB_MUTED,
  );

  // Generous exploded-view comp-space offsets so ALL 13 closed strokes open
  // unmistakable daylight gaps and read as 13 independent shapes, while the
  // unbroken central vertical stroke (`FUDE S13`) lifts cleanly in brand red.
  const separationOffsets: [number, number][] = strokes.map((s, i) => {
    const info = roles[i];
    if (i === verticalIndex) {
      return [22, -36];
    }
    // Left bamboo radical (orders 1..3): fan cleanly up-left
    if (info.order === 1) return [-68, -74];
    if (info.order === 2) return [-30, -56];
    if (info.order === 3) return [-20, -2];
    // Right bamboo radical (orders 4..6): fan up-right, S05 detaches cleanly below S06
    if (info.order === 4) return [24, -76];
    if (info.order === 5) return [64, -54];
    if (info.order === 6) return [74, 6];
    // Body fold-bar (order 7 step 0) and fold-stem (order 7 step 1)
    if (info.role === "fold-bar") return [-48, -16];
    if (info.role === "fold-stem") return [72, 18];
    // Remaining 4 horizontal bars (orders 8..11): clear vertical + alternating spread
    if (info.order === 8) return [-58, 28];
    if (info.order === 9) return [56, 62];
    if (info.order === 10) return [-48, 98];
    return [44, 136];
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

  const b = secToBeat(t);

  const glyphTx = GLYPH_SCREEN_CX - glyphCenter[0] * GLYPH_SCALE;
  const glyphTy = GLYPH_SCREEN_CY - glyphCenter[1] * GLYPH_SCALE;
  const glyphTransform = `translate(${glyphTx.toFixed(3)}px, ${glyphTy.toFixed(3)}px) scale(${GLYPH_SCALE})`;

  const compToScreenX = (cx: number) => glyphTx + cx * GLYPH_SCALE;
  const compToScreenY = (cy: number) => glyphTy + cy * GLYPH_SCALE;

  const glyphTopY = compToScreenY(glyphBbox[1]); // ~172
  const glyphBottomY = compToScreenY(glyphBbox[3]); // ~617

  // Phase 1 (B10.0..11.8): Optical filter plane scans the upper `筆`
  const bandEntry = expoOut(seg(b, 9.95, 10.6));
  const extReveal = expoOut(seg(b, 10.05, 11.4));
  const inferredReveal = expoOut(seg(b, 10.35, 11.6));

  // Phase 2 (B11.5..13.8): S05 x S06 crossing + hidden interior vertices
  const crossReveal = expoOut(seg(b, 11.5, 12.2));
  const vertexReveal = expoOut(seg(b, 11.85, 12.45));

  // Optical filter plane vertical sweep:
  // - At B10.5 (Panel 7): covers upper ~48% of `筆` (y ≈ 156..388), leaving lower 52% 100% raw black.
  // - At B12.8 (Panel 8): covers upper-mid `S05 x S06` zone (y ≈ 178..452), leaving lower body
  //   (y = 452..617) 100% raw solid black outside the band!
  // - At B13.6..14.15: sweeps cleanly past the bottom of `筆` and closes.
  const phase2Sweep = easeInOutCubic(seg(b, 11.6, 13.5));
  const bandClear = easeInOutCubic(seg(b, 13.55, 14.15));
  const bandTop =
    glyphTopY - 16 + 22 * phase2Sweep + (glyphBottomY + 26 - (glyphTopY + 6)) * bandClear;
  const bandBottom =
    glyphTopY +
    80 +
    144 * bandEntry +
    62 * phase2Sweep +
    (glyphBottomY + 30 - (glyphTopY + 286)) * bandClear;
  const bandActiveOp = 1 - seg(b, 13.95, 14.18);
  const bandVisible = bandActiveOp > 0.001 && bandBottom > bandTop + 2;

  // Phase 3 (B11.6..14.15): Non-occluding auxiliary inset strictly below `筆` (93px clear gap).
  const insetIn = expoOut(seg(b, 11.6, 12.15));
  const insetOut = expoOut(seg(b, 13.65, 14.15));
  const insetOp = clamp01(insetIn * (1 - insetOut));
  const insetDy = (1 - insetIn) * 18 + insetOut * 16;

  // Phase 4 (B13.75..15.5): 13 independent closed strokes burst cleanly apart;
  // central vertical stroke (`FUDE S13`) lifts in #E51515 as ONE unbroken piece.
  const resolveFade = easeInOutCubic(seg(b, 13.72, 14.08));
  const sepProgress = expoOut(seg(b, 13.85, 14.85));
  const verticalLift =
    expoOut(seg(b, 13.95, 14.95)) + 0.08 * easeInOutCubic(seg(b, 14.95, 15.5));
  const showResolved = resolveFade > 0.001;
  const rawBaseOpacity = 1 - resolveFade;

  // Phase 5 (B15.5..16.0): Smooth directional upward push-out into Cut C.
  const exitU = aepTravel(seg(b, 15.5, 16.0), { head: 0.42, tail: 0.12 });
  const exitDy = -160 * exitU;
  const exitScale = 1 + 0.04 * exitU;
  const exitOpacity = 1 - 0.12 * seg(b, 15.84, 16.0);

  // Source-frame rect on `筆` corresponding 1:1 to the magnified inset crop.
  const cropCompW = INSET_W / INSET_COMP_SCALE;
  const cropCompH = INSET_H / INSET_COMP_SCALE;
  const cropCompX0 = insetFocus[0] - cropCompW / 2;
  const cropCompY0 = insetFocus[1] - cropCompH / 2;
  const srcRectX = compToScreenX(cropCompX0);
  const srcRectY = compToScreenY(cropCompY0);
  const srcRectW = cropCompW * GLYPH_SCALE;
  const srcRectH = cropCompH * GLYPH_SCALE;

  const insetTx = INSET_W / 2 - insetFocus[0] * INSET_COMP_SCALE;
  const insetTy = INSET_H / 2 - insetFocus[1] * INSET_COMP_SCALE;

  const extClipTop = 340;
  const extClipMaxH = 590;
  const extClipH = Math.max(0, extClipMaxH * extReveal);

  const _sceneDurationSec = beatToSec(16) - beatToSec(10);
  void _sceneDurationSec;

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

  const leaderStartX = srcRectX + srcRectW;
  const leaderStartY = srcRectY + srcRectH * 0.5;
  const leaderEndX = INSET_X + INSET_W;
  const leaderEndY = INSET_Y + insetDy + 26;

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
        {/* 1. FIXED MONUMENTAL `筆` — 100% RAW SOLID BLACK STRICTLY OUTSIDE FILTER PLANE */}
        {rawBaseOpacity > 0.001 &&
          (bandVisible ? (
            <>
              {renderRawBlackGlyph(
                `inset(0px 0px ${(1080 - clampedBandTop).toFixed(2)}px 0px)`,
                "raw-above",
              )}
              {renderRawBlackGlyph(
                `inset(${clampedBandBottom.toFixed(2)}px 0px 0px 0px)`,
                "raw-below",
              )}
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
          ))}

        {/* 2. OPTICAL FILTER PLANE INTERIOR (B10.0..14.15) — HIGH-CONTRAST BLUEPRINT SURFACE */}
        {bandVisible && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              clipPath: `inset(${clampedBandTop.toFixed(2)}px ${(1080 - BAND_RIGHT).toFixed(2)}px ${(1080 - clampedBandBottom).toFixed(2)}px ${BAND_LEFT}px)`,
              opacity: bandActiveOp,
            }}
          >
            {/* Opaque cobalt-tinted optical plane — cleanly blocks drafting grid for sharp surface contrast */}
            <div
              style={{
                position: "absolute",
                left: BAND_LEFT,
                top: clampedBandTop,
                width: BAND_RIGHT - BAND_LEFT,
                height: Math.max(0, clampedBandBottom - clampedBandTop),
                background:
                  "linear-gradient(180deg, rgba(224, 236, 255, 0.97) 0%, rgba(238, 245, 255, 0.97) 50%, rgba(224, 236, 255, 0.97) 100%)",
                boxShadow:
                  "inset 0 8px 16px rgba(29, 78, 216, 0.14), inset 0 -8px 16px rgba(29, 78, 216, 0.14)",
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
                  {/* Bold morphological outer-contour extractor on the unified `筆` silhouette */}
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
                      radius="4.6"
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

                  <clipPath id={EXTEND_CLIP_ID}>
                    <rect
                      x={640}
                      y={extClipTop}
                      width={680}
                      height={extClipH}
                    />
                  </clipPath>

                  <clipPath id={S06_INTERIOR_CLIP_ID}>
                    {s06Contours.map((cp, idx) => (
                      <path key={idx} d={cp.d} transform={cp.matrix} />
                    ))}
                  </clipPath>
                </defs>

                {/* Phase 1 & 2: Strong blueprint fill + bold unified outer contour (never washes out!) */}
                <PathGroup
                  paths={outlineBaseContours}
                  fill={TOKENS.secondary}
                  fillOpacity={0.18 - 0.03 * crossReveal}
                />
                <PathGroup
                  paths={outlineBaseContours}
                  fill={TOKENS.secondary}
                  filter={`url(#${OUTER_CONTOUR_FILTER_ID})`}
                  opacity={1 - 0.18 * crossReveal}
                />

                {/* Phase 1: Real solver-inferred polygons (`FUDE inferred`) */}
                {inferredReveal > 0.01 && (
                  <PathGroup
                    paths={inferredContours}
                    fill={TOKENS.secondary}
                    fillOpacity={0.22 * inferredReveal}
                    stroke={TOKENS.secondary}
                    strokeWidth={3.2}
                    strokeOpacity={0.78 * inferredReveal}
                  />
                )}

                {/* Phase 1: Real extended contour paths (`FUDE extend A` & `FUDE extend B`) */}
                {extReveal > 0.01 && (
                  <g clipPath={`url(#${EXTEND_CLIP_ID})`}>
                    <PathGroup
                      paths={[...extendAContours, ...extendBContours]}
                      stroke="#FFFFFF"
                      strokeWidth={9.2}
                      strokeOpacity={0.95}
                    />
                    <PathGroup
                      paths={[...extendAContours, ...extendBContours]}
                      stroke={TOKENS.secondary}
                      strokeWidth={5.2}
                      strokeOpacity={1 - 0.25 * crossReveal}
                    />
                  </g>
                )}

                {/* Phase 2: S05 x S06 crossing analysis directly on the fixed `筆` */}
                {crossReveal > 0.01 && (
                  <g opacity={crossReveal}>
                    <PathGroup
                      paths={s06Contours}
                      fill={TOKENS.secondary}
                      fillOpacity={0.36}
                      stroke={TOKENS.secondary}
                      strokeWidth={4.2}
                    />
                    <PathGroup
                      paths={s05Contours}
                      fill={TOKENS.raw}
                      fillOpacity={0.16}
                      stroke={TOKENS.raw}
                      strokeWidth={3.8}
                    />
                    <PathGroup
                      paths={s05Contours}
                      stroke={TOKENS.accent}
                      strokeWidth={4.6}
                      clipPath={`url(#${S06_INTERIOR_CLIP_ID})`}
                    />
                  </g>
                )}

                {/* Phase 2: 2 real hidden interior vertices strictly inside S06 fill */}
                {vertexReveal > 0.01 &&
                  hiddenVertices.map(([vx, vy], idx) => {
                    const r = 8.6 * vertexReveal;
                    return (
                      <g key={idx} opacity={vertexReveal}>
                        <circle
                          cx={vx}
                          cy={vy}
                          r={r + 7.5}
                          fill="none"
                          stroke={TOKENS.accent}
                          strokeWidth={2.5}
                          strokeOpacity={0.55}
                        />
                        <circle
                          cx={vx}
                          cy={vy}
                          r={r}
                          fill={TOKENS.accent}
                          stroke="#FFFFFF"
                          strokeWidth={3.4}
                        />
                      </g>
                    );
                  })}
              </svg>
            </div>
          </div>
        )}

        {/* 2b. OPTICAL FILTER PLANE SCANNER RAILS (bold 2.5px #1D4ED8 frame) */}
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
            <rect
              x={BAND_LEFT}
              y={clampedBandTop}
              width={BAND_RIGHT - BAND_LEFT}
              height={Math.max(1, clampedBandBottom - clampedBandTop)}
              fill="none"
              stroke={TOKENS.secondary}
              strokeWidth={1.2}
              strokeOpacity={0.38}
            />
            <line
              x1={BAND_LEFT}
              y1={clampedBandTop}
              x2={BAND_RIGHT}
              y2={clampedBandTop}
              stroke={TOKENS.secondary}
              strokeWidth={2.8}
            />
            <line
              x1={BAND_LEFT}
              y1={clampedBandBottom}
              x2={BAND_RIGHT}
              y2={clampedBandBottom}
              stroke={TOKENS.secondary}
              strokeWidth={2.8}
            />
          </svg>
        )}

        {/* 3. NON-OCCLUDING AUXILIARY INSET (B11.6..14.15) — 93PX CLEAR BELOW `筆` */}
        {insetOp > 0.005 && (
          <>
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
                strokeWidth={2}
              />
              <polyline
                points={`${leaderStartX.toFixed(1)},${leaderStartY.toFixed(1)} ${LEADER_RAIL_X},${leaderStartY.toFixed(1)} ${LEADER_RAIL_X},${leaderEndY.toFixed(1)} ${leaderEndX},${leaderEndY.toFixed(1)}`}
                fill="none"
                stroke={TOKENS.secondary}
                strokeWidth={1.6}
                strokeOpacity={0.75}
              />
              <circle
                cx={leaderStartX}
                cy={leaderStartY}
                r={3.2}
                fill={TOKENS.secondary}
              />
            </svg>

            <div
              style={{
                position: "absolute",
                left: INSET_X,
                top: INSET_Y + insetDy,
                width: INSET_W,
                height: INSET_H,
                background: "#FFFFFF",
                border: `2px solid ${TOKENS.raw}`,
                boxSizing: "border-box",
                overflow: "hidden",
                opacity: insetOp,
                boxShadow: "0 10px 26px rgba(10, 10, 10, 0.12)",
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

                {/* Magnified real FUDE S05 x S06 geometry (3.1x) */}
                <g
                  transform={`translate(${insetTx.toFixed(2)}, ${insetTy.toFixed(2)}) scale(${INSET_COMP_SCALE.toFixed(4)})`}
                >
                  <PathGroup
                    paths={s04Contours}
                    fill={TOKENS.muted}
                    fillOpacity={0.08}
                    stroke={TOKENS.mutedLight}
                    strokeWidth={0.8}
                  />

                  <PathGroup
                    paths={s06Contours}
                    fill={TOKENS.secondary}
                    fillOpacity={0.3}
                    stroke={TOKENS.secondary}
                    strokeWidth={1.6}
                  />

                  <PathGroup
                    paths={s05Contours}
                    fill={TOKENS.raw}
                    fillOpacity={0.14}
                    stroke={TOKENS.raw}
                    strokeWidth={1.7}
                  />

                  <PathGroup
                    paths={s05Contours}
                    stroke={TOKENS.accent}
                    strokeWidth={2.2}
                    clipPath={`url(#${S06_INSET_CLIP_ID})`}
                  />

                  {vertexReveal > 0.01 &&
                    hiddenVertices.map(([vx, vy], idx) => {
                      const dotR = (9.2 / INSET_COMP_SCALE) * vertexReveal;
                      const haloR = (18.0 / INSET_COMP_SCALE) * vertexReveal;
                      return (
                        <g key={idx} opacity={vertexReveal}>
                          <circle
                            cx={vx}
                            cy={vy}
                            r={haloR}
                            fill="none"
                            stroke={TOKENS.accent}
                            strokeWidth={1.8 / INSET_COMP_SCALE}
                            strokeOpacity={0.55}
                          />
                          <circle
                            cx={vx}
                            cy={vy}
                            r={dotR}
                            fill={TOKENS.accent}
                            stroke="#FFFFFF"
                            strokeWidth={3.0 / INSET_COMP_SCALE}
                          />
                        </g>
                      );
                    })}
                </g>

                {/* Subtle solid registration ticks (no dashes, no text) */}
                <g stroke={TOKENS.mutedLight} strokeWidth={1.2}>
                  <polyline points="10,20 10,10 20,10" fill="none" />
                  <polyline
                    points={`${INSET_W - 20},10 ${INSET_W - 10},10 ${INSET_W - 10},20`}
                    fill="none"
                  />
                  <polyline
                    points={`10,${INSET_H - 20} 10,${INSET_H - 10} 20,${INSET_H - 10}`}
                    fill="none"
                  />
                  <polyline
                    points={`${INSET_W - 20},${INSET_H - 10} ${INSET_W - 10},${INSET_H - 10} ${INSET_W - 10},${INSET_H - 20}`}
                    fill="none"
                  />
                </g>
              </svg>
            </div>
          </>
        )}

        {/* 4. 13 INDEPENDENT CLOSED STROKES EXPLODED SEPARATION (B13.8..15.5) */}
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
            {/* Paper-tone separation rim around each of the 12 contextual strokes */}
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
                      strokeWidth={6.4}
                    />
                  </g>
                );
              })}
            </svg>

            {/* 12 contextual closed strokes clearly separated into independent shapes */}
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                filter: `drop-shadow(0px ${(5 * sepProgress).toFixed(1)}px ${(9 * sepProgress).toFixed(1)}px rgba(10, 10, 10, ${(0.14 * sepProgress).toFixed(3)}))`,
              }}
            >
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
            </div>

            {/* Central vertical stroke (`FUDE S13`) — ONE single unbroken closed piece
                in brand red (#E51515), lifted boldly forward across all 5 separated bars */}
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                zIndex: 10,
                filter: `drop-shadow(0px ${(16 * verticalLift).toFixed(1)}px ${(24 * verticalLift).toFixed(1)}px rgba(10, 10, 10, ${(0.28 * clamp01(verticalLift)).toFixed(3)}))`,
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
                <g
                  transform={`translate(${(separationOffsets[verticalIndex][0] * verticalLift).toFixed(2)}, ${(separationOffsets[verticalIndex][1] * verticalLift).toFixed(2)})`}
                >
                  <PathGroup
                    paths={strokeContourList[verticalIndex]}
                    stroke={TOKENS.paper}
                    strokeWidth={8.0 * clamp01(verticalLift)}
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
