import React from "react";
import type { CompSpec } from "../../../pv/types.ts";
import { aepSettle } from "../design/easing.ts";
import {
  deriveFudeRoles,
  type StrokeRoleInfo,
} from "../design/strokeSemantics.ts";
import {
  clamp01,
  CUT_FRAMES,
  easeInOutCubic,
  expoOut,
  FPS,
  frameToBeat,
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

// Scene B — Cut B (B10.0..16.0, frames 111..177).
//
// Three causal stages on a fixed monumental `筆` (right stage strictly inside
// x >= 480 so the left column's "AFTER EFFECTS" right edge at x ≈ 466 is never
// clipped by even 1px):
//   1. Darkroom optical band — contour & extension analysis (f111..f153):
//      Full-bleed deep obsidian (#0D0F14) architectural band sweeps edge-to-edge
//      across the right stage (x = 480..1080) with razor-sharp 2px horizontal
//      scanner hairlines ONLY on top/bottom edges (zero 4-sided marquee frame).
//      Inside the band, `筆` inverts into a luminous #F5F5F5 contour + cobalt
//      blueprint extensions (`FUDE extend A/B`) + inferred zones (`FUDE inferred`).
//      Outside the band, `筆` remains 100% raw solid #0A0A0A ink on #F5F5F5.
//      Before f154, the band sweeps ALL THE WAY past glyphBottomY (y = 655+)
//      and unmounts completely (zero filter, mask, or scanline residue at f154..f177).
//   2. Hidden-tip reconstruction + borderless auxiliary plate (f126..f147):
//      Inside the band, `S05 x S06` first shows the unified crossing without
//      `S05`'s hidden tip. The missing tip then fills along the real `S05`
//      geometry from `S06`'s lower edge toward the hidden top. The filled
//      stroke later leaves as one piece. Two real interior vertices stay
//      secondary. Strictly below `筆` (88px clear vertical air, ZERO occlusion),
//      a borderless darkroom slab (x = 480..1080, y = 706..1016, 2.5x zoom)
//      frames the same crossing with symmetric ~56px padding and connects via
//      a single right-margin #E51515 hairline at x=1044.
//   3. Sculptural 13-stroke elastic separation (f154..f177):
//      Starting smoothly from sep = 0 at f154 at the EXACT SAME scale (0.64)
//      and centroid (cx = 780, cy = 395) — ZERO scale pop — all 13 real Restro
//      closed strokes (`FUDE S01..S13`) open via symmetric `aepSettle` springs
//      (±28..52px balanced around centroid) + calligraphic tilt (±5.5°..±10.5°)
//      in a crisp `#E51515` + `#0A0A0A` + `#27272A` ink hierarchy, staying
//      strictly inside x ∈ [492, 1064], y ∈ [50, 1015] with ZERO pink echo.

const PROC_COMP = "STEP3 infer [checkpoint before wipe removal]";
const POSE_T = 6.0;

const B_START_SEC = CUT_FRAMES.B[0] / FPS;
const B_END_SEC = CUT_FRAMES.B[1] / FPS;

// Frame 148: smooth handoff boundary where the 13-stroke separation begins
// directly out of the darkroom analysis with ZERO plain-black reset frame.
const F_SEP_START = 148;
const B_SEP_START = frameToBeat(F_SEP_START);

// Fixed `筆` framing matching Cut A2's f110 -> f111 handoff 1:1:
// occupies screen x ≈ 560..1000, y ≈ 172..618, leaving 88px+ clear vertical air
// above the non-occluding auxiliary slab (y = 706..1016).
const GLYPH_SCREEN_CX = 780;
const GLYPH_SCREEN_CY = 395;
const GLYPH_SCALE = 0.64;

const COMP_SVG_W = 1400;
const COMP_SVG_H = 1100;

// Full-bleed darkroom optical band & Cut B right-stage clip (x = 480..1080):
// protects the left column's "AFTER EFFECTS" trailing edge (x ≈ 466) with 14px air.
const BAND_LEFT = 480;
const BAND_RIGHT = 1080;

// Band sweeps cleanly below glyphBottomY (~618) and past y = 655 before unmount.
const BAND_SWEEP_EXIT_Y = 678;

// Borderless darkroom auxiliary slab strictly below `筆` (glyph ends at y ≈ 618).
// At 2.5x relative zoom (comp scale 1.60), S05+S06 (305.7 x 122.2 comp px)
// renders at 489 x 196 px inside 600 x 310 -> ~56px balanced padding on all sides.
const INSET_X = 480;
const INSET_Y = 706;
const INSET_W = 600;
const INSET_H = 310;
const INSET_ZOOM_REL = 2.5;
const INSET_COMP_SCALE = GLYPH_SCALE * INSET_ZOOM_REL;

// Pulled inward to x = 1044 for 36px clean margin from the right frame edge (1080).
const LEADER_RAIL_X = 1044;

// Darkroom architectural surface, blueprint luminance, and ink hierarchy constants.
const DARKROOM_BG = "#0D0F14";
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

// ---- center-pivot transform helpers (comp space, constant scale = 1) --------

function cssStrokeTransform(
  center: [number, number],
  dx: number,
  dy: number,
  rotDeg: number,
): string {
  const [cx, cy] = center;
  return `translate(${(cx + dx).toFixed(2)}px, ${(cy + dy).toFixed(2)}px) rotate(${rotDeg.toFixed(2)}deg) translate(${(-cx).toFixed(2)}px, ${(-cy).toFixed(2)}px)`;
}

function svgStrokeTransform(
  center: [number, number],
  dx: number,
  dy: number,
  rotDeg: number,
): string {
  const [cx, cy] = center;
  return `translate(${(cx + dx).toFixed(2)}, ${(cy + dy).toFixed(2)}) rotate(${rotDeg.toFixed(2)}) translate(${(-cx).toFixed(2)}, ${(-cy).toFixed(2)})`;
}

// ---- cached real Restro asset pack ------------------------------------------

interface StrokeMotionSpec {
  /** Target comp-space displacement [dx, dy] during elastic separation. */
  offset: [number, number];
  /** Target calligraphic rotation in degrees around the stroke's real center. */
  rotateDeg: number;
  /** Beat stagger offset for wave release (crown & spine first, then bars). */
  stagger: number;
}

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
  s05Contours: ContourPath[];
  s06Contours: ContourPath[];
  s05Bbox: [number, number, number, number];
  s06Bbox: [number, number, number, number];
  hiddenVertices: [number, number][];
  insetFocus: [number, number];
  verticalIndex: number;
  s05Index: number;
  resolvedStrokes: StrokeItem[];
  strokeMotions: StrokeMotionSpec[];
}

let cachedPack: SceneBPack | null = null;

function screenToCompOffset(dxScreen: number, dyScreen: number): [number, number] {
  return [dxScreen / GLYPH_SCALE, dyScreen / GLYPH_SCALE];
}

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

  // Crisp architectural ink hierarchy for the 13 independent strokes:
  //   - #E51515: central vertical hero (`FUDE S13`) and reconstructed diagonal
  //              (`FUDE S05`), so the filled hidden tip leaves as the same stroke
  //   - #0A0A0A: primary structural bars & major sweeps (fold-bar, widest bars, crown sweeps)
  //   - #27272A: secondary bars, fold-stem, and crown bars/dots
  const targetRgbList: [number, number, number][] = strokes.map((_s, i) => {
    if (i === verticalIndex) return RGB_ACCENT;
    if (i === s05Index) return RGB_ACCENT;
    const info = roles[i];
    if (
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

  const resolvedStrokes = tintedStrokes(strokes, (_item, i) => targetRgbList[i]);

  // Balanced symmetric elastic separation (±28..52px screen, mean ≈ [0, -5]px)
  // + lively calligraphic tilt (±5.5°..±10.5°) at constant scale = 0.64.
  // Verified across full overshoot (k = 1.14): every vertex stays strictly
  // inside x ∈ [515, 1048] ⊂ [492, 1064] and y ∈ [112, 648] ⊂ [50, 1015].
  const strokeMotions: StrokeMotionSpec[] = strokes.map((_s, i) => {
    const info = roles[i];
    if (i === verticalIndex) {
      return { offset: screenToCompOffset(0, -42), rotateDeg: 0, stagger: 0.06 };
    }
    // Left bamboo radical (orders 1..3): fans outward up-left & drops dot cleanly
    if (info.order === 1) {
      return {
        offset: screenToCompOffset(-46, -50),
        rotateDeg: -10.0,
        stagger: 0.0,
      };
    }
    if (info.order === 2) {
      return {
        offset: screenToCompOffset(-22, -46),
        rotateDeg: -6.0,
        stagger: 0.04,
      };
    }
    if (info.order === 3) {
      return {
        offset: screenToCompOffset(-30, 2),
        rotateDeg: 10.5,
        stagger: 0.08,
      };
    }
    // Right bamboo radical (orders 4..6):
    // S06 (horizontal bar, order 5) lifts decisively UP-RIGHT (dy=-68 screen -> -106 comp)
    // while S05 (estimated diagonal) slides decisively DOWN-RIGHT (dy=+22 screen -> +34 comp),
    // opening >=52px of pure open #F5F5F5 daylight so 100% of S05's newly-estimated
    // hidden top tip stands completely unobstructed by S06 or any other stroke!
    if (i === s05Index) {
      return {
        offset: screenToCompOffset(52, 22),
        rotateDeg: 11.0,
        stagger: 0.0,
      };
    }
    if (info.order === 4) {
      return {
        offset: screenToCompOffset(16, -62),
        rotateDeg: -8.0,
        stagger: 0.02,
      };
    }
    if (info.order === 5) {
      return {
        offset: screenToCompOffset(44, -68),
        rotateDeg: -6.5,
        stagger: 0.01,
      };
    }
    if (info.order === 6) {
      return {
        offset: screenToCompOffset(48, 28),
        rotateDeg: -10.5,
        stagger: 0.08,
      };
    }
    // Body fold-bar & fold-stem: opens wide daylight channel clear of S05's bottom
    if (info.role === "fold-bar") {
      return {
        offset: screenToCompOffset(-44, 6),
        rotateDeg: -5.5,
        stagger: 0.1,
      };
    }
    if (info.role === "fold-stem") {
      return {
        offset: screenToCompOffset(52, 34),
        rotateDeg: 8.0,
        stagger: 0.12,
      };
    }
    // Remaining 4 horizontal bars (orders 8..11): alternating left/right cascade
    if (info.order === 8) {
      return {
        offset: screenToCompOffset(-40, 16),
        rotateDeg: 5.5,
        stagger: 0.18,
      };
    }
    if (info.order === 9) {
      return {
        offset: screenToCompOffset(40, 30),
        rotateDeg: -6.5,
        stagger: 0.21,
      };
    }
    if (info.order === 10) {
      return {
        offset: screenToCompOffset(-42, 44),
        rotateDeg: 6.5,
        stagger: 0.24,
      };
    }
    return {
      offset: screenToCompOffset(36, 52),
      rotateDeg: -6.0,
      stagger: 0.27,
    };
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
    s05Contours: strokeContours(comp, s05, POSE_T),
    s06Contours: strokeContours(comp, s06, POSE_T),
    s05Bbox: s05.bbox,
    s06Bbox: s06.bbox,
    hiddenVertices,
    insetFocus,
    verticalIndex,
    s05Index,
    resolvedStrokes,
    strokeMotions,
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

// ---- SceneB component -------------------------------------------------------

export const SceneB: React.FC<{ t: number }> = ({ t }) => {
  if (t < B_START_SEC || t >= B_END_SEC) return null;

  const pack = (cachedPack ??= buildPack());
  const {
    comp,
    strokes,
    glyphBbox,
    glyphCenter,
    outlineBaseContours,
    extendAContours,
    extendBContours,
    inferredContours,
    strokeContourList,
    s05Contours,
    s06Contours,
    s05Bbox,
    s06Bbox,
    hiddenVertices,
    insetFocus,
    verticalIndex,
    s05Index,
    resolvedStrokes,
    strokeMotions,
  } = pack;

  const b = secToBeat(t);
  const frame = t * FPS;
  const preSepWindow = frame < F_SEP_START - 0.5;

  const glyphTx = GLYPH_SCREEN_CX - glyphCenter[0] * GLYPH_SCALE;
  const glyphTy = GLYPH_SCREEN_CY - glyphCenter[1] * GLYPH_SCALE;
  const glyphTransform = `translate(${glyphTx.toFixed(3)}px, ${glyphTy.toFixed(3)}px) scale(${GLYPH_SCALE})`;

  const compToScreenX = (cx: number) => glyphTx + cx * GLYPH_SCALE;
  const compToScreenY = (cy: number) => glyphTy + cy * GLYPH_SCALE;

  const glyphTopY = compToScreenY(glyphBbox[1]); // ~171.9

  // Phase 1 (f111..f130): Darkroom optical band enters smoothly from top of `筆`
  // (height 0 at f111 for seamless f110->f111 handoff; covers upper ~50% at f117).
  const bandEntry = expoOut(seg(b, 9.96, 10.65));
  const extReveal = expoOut(seg(b, 10.05, 11.4));
  const inferredReveal = expoOut(seg(b, 10.35, 11.6));

  // Phase 2: unfilled crossing, then hidden-tip fill along real S05 geometry.
  const crossReveal = expoOut(seg(frame, 126, 132));
  const fillU = easeInOutCubic(seg(frame, 132, 142));
  const fillRect = hiddenTipFillRect(s05Bbox, s06Bbox, fillU);
  const vertexReveal = expoOut(seg(frame, 138, 144));

  // Darkroom optical band vertical sweep (strictly pre-f154):
  // - f111: starts at 0 height (seamless with Cut A2 f110).
  // - f117 (B10.5 Panel 7): covers y ≈ 150..400 (upper ~50% of `筆`).
  // - f143 (B12.8 Panel 8): covers y ≈ 158..444 (frames S05 x S06, leaves lower
  //   body y = 444..618 100% raw solid black).
  // - f144..f153: sweeps ALL THE WAY down past glyphBottomY (618) and past y = 655
  //   to BAND_SWEEP_EXIT_Y (678), collapsing to 0 height & 0 opacity by f153.
  // - f154..f177: preSepWindow === false -> 100% unmounted (ZERO residue).
  const phase2Sweep = easeInOutCubic(seg(frame, 122, 142));
  const sweepBottom = easeInOutCubic(seg(frame, 145.5, 152));
  const sweepTop = easeInOutCubic(seg(frame, 146, 153));
  const bandStartY = glyphTopY - 22; // ~149.9
  const bandTop =
    bandStartY +
    8 * phase2Sweep +
    (BAND_SWEEP_EXIT_Y - (bandStartY + 8)) * sweepTop;
  const bandBottom =
    bandStartY +
    250 * bandEntry +
    44 * phase2Sweep +
    (BAND_SWEEP_EXIT_Y - (bandStartY + 294)) * sweepBottom;
  const bandActiveOp = preSepWindow ? 1 - seg(b, 13.18, 13.28) : 0;
  const bandVisible =
    preSepWindow && bandActiveOp > 0.001 && bandBottom > bandTop + 2;

  // Phase 3 (f128..f146): Borderless darkroom auxiliary slab strictly below `筆`
  // (x = 480..1080, y = 706..1016). Crisp vertical clip-wipe reveal and clean
  // retraction BEFORE the darkroom band exits (zero dangling callout line).
  const insetIn = expoOut(seg(frame, 126, 132));
  const insetOut = easeInOutCubic(seg(frame, 145.5, 147.6));
  const insetReveal = preSepWindow ? clamp01(insetIn * (1 - insetOut)) : 0;
  const insetOp = insetReveal > 0.01 ? 1 : 0;
  const insetDy = (1 - insetIn) * 10 + insetOut * 10;

  // Phase 4 (f148..f177): Smooth 13-stroke elastic separation starting IMMEDIATELY
  // at f148 with reconstructed S05 and central S13 already unveiled as the same
  // filled strokes directly above the exiting darkroom band (ZERO plain-black reset!).
  const showResolved = !preSepWindow;
  const activeStrokes = resolvedStrokes;

  const strokeSep = (i: number) => {
    const st = strokeMotions[i].stagger;
    const uSpring = seg(b, B_SEP_START + st, B_SEP_START + st + 1.05);
    const spring = aepSettle(uSpring, {
      anticipate: 0.1,
      pullback: 0.02,
      overshoot: 0.08,
    });
    const follow =
      0.16 * easeInOutCubic(seg(b, B_SEP_START + st + 0.8, 15.98));
    return spring + follow;
  };

  const heroSep = showResolved ? strokeSep(verticalIndex) : 0;
  const heroSepPos = clamp01(heroSep);
  const heroMotion = strokeMotions[verticalIndex];
  const heroCenter = strokes[verticalIndex].center;
  const heroDx = heroMotion.offset[0] * heroSep;
  const heroDy = heroMotion.offset[1] * heroSep;

  const avgSepDepth = showResolved
    ? clamp01(
        aepSettle(seg(b, B_SEP_START + 0.08, B_SEP_START + 1.25), {
          anticipate: 0.12,
          pullback: 0.03,
          overshoot: 0.08,
        }),
      )
    : 0;

  // Auxiliary slab magnification alignment (2.5x relative zoom centered on S05 + S06).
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
          strokes={resolvedStrokes}
          poseT={POSE_T}
          zIndex={(_item, i) =>
            i === verticalIndex ? 10 : i === s05Index ? 8 : 1
          }
        />
      </div>
    </div>
  );

  const unveilResolvedAbove = sweepTop > 0.001;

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

      {/* 2. DARKROOM ARCHITECTURAL OPTICAL BAND (f111..f153) — FULL-BLEED x=480..1080 */}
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

      {/* 3. BORDERLESS DARKROOM AUXILIARY PLATE (f129..f151) — 88PX+ CLEAR BELOW `筆` */}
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
              stroke={DARKROOM_BG}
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
                    x={fillRect.x}
                    y={fillRect.y}
                    width={fillRect.w}
                    height={fillRect.h}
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

              {/* Magnified real FUDE S05 x S06 geometry (2.5x) centered cleanly with ~56px padding */}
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

                <g mask={fillU < 0.999 ? `url(#${S05_VISIBLE_INSET_MASK_ID})` : undefined}>
                  <PathGroup
                    paths={s05Contours}
                    fill={BLUEPRINT_EXT_CORE}
                    fillOpacity={0.36}
                    stroke={BLUEPRINT_EXT_CORE}
                    strokeWidth={2.4}
                  />
                </g>

                {fillU > 0.001 && (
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

                {vertexReveal > 0.01 &&
                  hiddenVertices.map(([vx, vy], idx) => {
                    const dotR = (8.6 / INSET_COMP_SCALE) * vertexReveal;
                    const haloR = (17.2 / INSET_COMP_SCALE) * vertexReveal;
                    return (
                      <g key={idx} opacity={vertexReveal}>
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

      {/* 4. SCULPTURAL 13-STROKE ELASTIC SEPARATION (f154..f177) — ZERO SCALE POP, ZERO PINK ECHO */}
      {showResolved && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            transform: glyphTransform,
            transformOrigin: "0 0",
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
              const m = strokeMotions[i];
              const sep = strokeSep(i);
              const rimW = 6.4 * clamp01(sep);
              if (rimW < 0.05) return null;
              const dx = m.offset[0] * sep;
              const dy = m.offset[1] * sep;
              const rotDeg = m.rotateDeg * sep;
              return (
                <g
                  key={i}
                  transform={svgStrokeTransform(
                    strokes[i].center,
                    dx,
                    dy,
                    rotDeg,
                  )}
                >
                  <PathGroup
                    paths={paths}
                    stroke={TOKENS.paper}
                    strokeWidth={rimW}
                  />
                </g>
              );
            })}
          </svg>

          {/* 12 contextual closed strokes in crisp #0A0A0A + #27272A ink hierarchy */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              filter: `drop-shadow(0px ${(5 * avgSepDepth).toFixed(1)}px ${(10 * avgSepDepth).toFixed(1)}px rgba(10, 10, 10, ${(0.15 * avgSepDepth).toFixed(3)}))`,
            }}
          >
            <StrokeField
              comp={comp}
              strokes={activeStrokes}
              poseT={POSE_T}
              zIndex={(_item, i) => (i === s05Index ? 8 : 1)}
              strokeOpacity={(_item, i) => (i === verticalIndex ? 0 : 1)}
              strokeTransform={(item, i) => {
                if (i === verticalIndex) return undefined;
                const m = strokeMotions[i];
                const sep = strokeSep(i);
                const dx = m.offset[0] * sep;
                const dy = m.offset[1] * sep;
                const rotDeg = m.rotateDeg * sep;
                return cssStrokeTransform(item.center, dx, dy, rotDeg);
              }}
            />
          </div>

          {/* Central vertical stroke (`FUDE S13`) — ONE single unbroken closed piece
              in #E51515 with crisp neutral dark drop-shadow + #F5F5F5 separation rim
              (ZERO pink echo, ZERO red glow, ZERO scale pop) */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              zIndex: 10,
              filter: `drop-shadow(0px ${(12 * heroSepPos).toFixed(1)}px ${(18 * heroSepPos).toFixed(1)}px rgba(10, 10, 10, ${(0.24 * heroSepPos).toFixed(3)}))`,
            }}
          >
            {heroSepPos > 0.01 && (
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
                <g transform={svgStrokeTransform(heroCenter, heroDx, heroDy, 0)}>
                  <PathGroup
                    paths={strokeContourList[verticalIndex]}
                    stroke={TOKENS.paper}
                    strokeWidth={2.2 * heroSepPos}
                  />
                </g>
              </svg>
            )}

            <StrokeField
              comp={comp}
              strokes={[activeStrokes[verticalIndex]]}
              poseT={POSE_T}
              zIndex={() => 10}
              strokeTransform={() =>
                cssStrokeTransform(heroCenter, heroDx, heroDy, 0)
              }
            />
          </div>
        </div>
      )}
    </div>
  );
};
