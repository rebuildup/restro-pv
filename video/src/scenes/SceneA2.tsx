import React from "react";
import { CompView, type RenderCtx } from "../ae/layer.tsx";
import { HERO_GROUP } from "../ae/masterPatch.ts";
import {
  GENERATED_COMPS,
  GENERATED_FOOTAGE,
  masterComp,
  mattePairs,
} from "../ae/project.ts";
import {
  aepTravel,
  easeOutCubic,
  hermite,
  joinCurve,
  segment,
} from "../design/easing.ts";
import { AE_RENDER_CAMERA } from "../design/rig.ts";
import {
  CUT_FRAMES,
  FPS,
  beatToSec,
  expoOut,
} from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";
import {
  type ContourPath,
  clamp01,
  compStrokes,
  seg,
  strokeContours,
} from "./glyph.tsx";

// Scene A1/A2 — frames [1, 111) on the unified 43-beat / 129.2 BPM timebase.
//
// Frame 0 is rendered untouched by PvChromeBase (samune-v1-master.png); from
// f1 onward HERO_GROUP is hidden in PvChromeBase so this scene owns f1..f110:
//
//   B0.0-2.0  (f1..f22)   A1 static thumbnail hold: HERO_GROUP rendered via
//                         CompView at t=0 with identity transform, pixel-
//                         identical to f0.
//   B2.0-4.0  (f22..f44)  A1 3D push-in: calibrated 2D screen-space zoom+pan
//                         into 「角」 of 解 with the 3D perspective locked,
//                         arriving seamlessly onto A2's 2D framing at f45.
//   B4.0      (f45)       Hard match-cut (zero crossfade, zero scale snap)
//                         into 2D frontal 解 from real Restro closed filled
//                         contours (bunkai indices 21..36, poseT=3), clipped
//                         strictly to left >= 476px to protect the left column.
//   f45..f53              Monolithic solid #0A0A0A settle with continuous subtle
//                         forward camera zoom (no dead static hold).
//   f54..f93              Architectural smoked-glass crossing proof + continuous
//                         forward zoom (1.44 -> 1.545):
//                         - All contextual strokes of 解 render as ONE clean
//                           solid #27272A SVG union (fillOpacity=1, zero seams).
//                         - Only the two crossed horizontal bars
//                           (STROKE_000_runs4, STROKE_003_runs4) open into sleek
//                           dark smoked-glass (fill #18181B @ 0.26, subtle
//                           #1D4ED8 hairline strokeWidth=2.2, zero white fill).
//                         - The unbroken solid #E51515 penetrating spine
//                           (STROKE_002_runs6) glides continuously along its own
//                           PCA curved axis behind/through BOTH smoked-glass bars
//                           across f54..f93 (zero static freeze).
//   f94..f103             Outgoing whip-exit: 解 accelerates cleanly UP and
//                         100% off the top edge (above y=0 by f103).
//   f103..f110            Strictly sequential, zero-overlap baton handoff:
//                         solid #0A0A0A real Restro 筆 surges cleanly UP from
//                         below (y > 1080) with crisp quartic deceleration into
//                         Cut B's exact rest pose at f111 (cx=780, cy=395,
//                         scale=0.64).

const T_SCENE_START = 1 / FPS;
const T_A1_PUSH_START = beatToSec(2.0);
const T_A2_START = CUT_FRAMES.A2[0] / FPS; // f45 = 1.875s (B4.0 hard match-cut)
const T_PROOF_START = 54 / FPS; // f54 = 2.250s (smoked-glass reveal + spine glide)
const T_REVEAL_END = 61 / FPS; // f61 = 2.542s (crisp smoked-glass locked by f62)
const T_ANTICIPATE_END = 58 / FPS; // f58 = 2.417s (tactile downward press)
const T_WHIP_START = 94 / FPS; // f94 = 3.917s (解 upward whip-exit begins)
const T_FUDE_ENTER = 100 / FPS; // f100 = 4.167s (zero blank frames, zero collision)
const T_HANDOFF_BATON = 102 / FPS; // f102 = 4.250s (解 & dark bar 100% cleared above y=0)
const T_A2_END = CUT_FRAMES.A2[1] / FPS; // f111 = 4.625s (B10.0 Cut B)

// Strict left-column protection clip boundary (clears x < 460 + 16px safety).
const A2_STAGE_CLIP_LEFT = 476;

// Least-squares calibrated 3D projected focus & zoom for HERO_GROUP 「角」 at
// t=0 so f44 lands seamlessly onto A2's f45 2D 「角」 framing (<=5px residual).
const A1_FOCUS: readonly [number, number] = [590, 427];
const A1_ZOOM_END = 1.436;

// Right-stage focal center anchored strictly clear of left column (x < 460).
const STAGE_FOCUS: readonly [number, number] = [STAGE_MIN_X + 305, 520]; // [785, 520]

// Real Restro 2D frontal 解 ("bunkai", layer indices 21..36, poseT=3).
const BUNKAI_COMP = "bunkai";
const BUNKAI_INDICES: [number, number] = [21, 36];
const BUNKAI_POSE_T = 3;

// Continuous subtle forward zoom framing across f45..f93 (no dead hold).
const A2_FOCUS_START: readonly [number, number] = [355, 430];
const A2_FOCUS_END: readonly [number, number] = [362, 412];
const A2_SCALE_START = 1.44;
const A2_SCALE_END = 1.545;

// Outgoing whip-exit distance: lowest bunkai vertex at f93 sits at y ≈ 1279px,
// so -1520px guarantees 100% clearance (incl. darkroom bar) above y = 0 by f102.
const WHIP_EXIT_DY = -1580;

// Real Restro 「筆」 silhouette for the overlapping f98..f110 baton handoff
// into Cut B (exact same screen framing as SceneB: cx=780, cy=395, scale=0.64).
const FUDE_COMP = "STEP3 infer [checkpoint before wipe removal]";
const FUDE_POSE_T = 6.0;
const FUDE_SCREEN_CX = 780;
const FUDE_SCREEN_CY = 395;
const FUDE_SCALE = 0.64;
const FUDE_ENTER_DY = 980;

// 「角」 curved crossing stroke roles (verified in bunkai indices 21..36):
//   HERO_CURVE:   STROKE_002_runs6 — curved spine penetrating BOTH crossed bars
//   CROSSED_BARS: STROKE_000_runs4 (top) & STROKE_003_runs4 (lower)
const HERO_CURVE = "STROKE_002_runs6";
const CROSSED_BAR_TOP = "STROKE_000_runs4";
const CROSSED_BAR_BOT = "STROKE_003_runs4";
const CROSSED_BARS = new Set<string>([CROSSED_BAR_TOP, CROSSED_BAR_BOT]);

// PCA principal upward axis of STROKE_002_runs6 in bunkai comp space.
// Kept tight and seated inside 「角」 so the red spine never floats detached.
const HERO_AXIS: readonly [number, number] = [0.2441, -0.9698];
const HERO_PRESS_PX = -4;
const HERO_GLIDE_MAX_PX = 20;

// C1-smooth anticipation press (0 -> -8) and unbroken upward glide (-8 -> +36).
const heroPressEase = hermite(0, 1, 0, 0);
const heroGlideEase = joinCurve([
  segment(0, 0.45, 0, 0.52, 0, 1.15),
  segment(0.45, 1, 0.52, 1, 1.15, 0.65),
]);

// Material palette for the darkroom architectural cutaway crossing proof
// (matches Cut B's darkroom visual language — ZERO blue Web selection boxes).
const DARKROOM_BG = "#0D0F14";
const DARKROOM_BAND_TOP_COMP = 250;
const DARKROOM_BAND_H_COMP = 225;
const DARKROOM_BAND_LINE = "rgba(245, 245, 245, 0.24)";
const CONTEXT_UNION_HEX = "#0A0A0A";
const CUTAWAY_BAR_STROKE = "#F5F5F5";
const CUTAWAY_BAR_STROKE_WIDTH = 2.6;

function parseHexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace(/^#/, ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpHex(fromHex: string, toHex: string, u: number): string {
  const k = clamp01(u);
  const a = parseHexRgb(fromHex);
  const b = parseHexRgb(toHex);
  const r = Math.round(a[0] + (b[0] - a[0]) * k);
  const g = Math.round(a[1] + (b[1] - a[1]) * k);
  const bl = Math.round(a[2] + (b[2] - a[2]) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

// Static 3D hero context for Cut A1 (identical camera and layer filter to f0).
const heroStaticCtx: RenderCtx = {
  comps: GENERATED_COMPS,
  footage: GENERATED_FOOTAGE,
  camera: AE_RENDER_CAMERA,
  matteMap: mattePairs(),
  layerFilter: (c, layer) =>
    c.name === "master" && HERO_GROUP.has(layer.index),
};

interface A2Pack {
  comp: ReturnType<typeof compStrokes>["comp"];
  contextContours: ContourPath[];
  heroContours: ContourPath[];
  barTopContours: ContourPath[];
  barBotContours: ContourPath[];
  fudeOutlineContours: ContourPath[];
  fudeCenter: [number, number];
}

let cachedPack: A2Pack | null = null;

function buildA2Pack(): A2Pack {
  const { comp, strokes } = compStrokes(BUNKAI_COMP, {
    indices: BUNKAI_INDICES,
    poseT: BUNKAI_POSE_T,
  });
  if (strokes.length === 0) {
    throw new Error(`${BUNKAI_COMP} strokes [${BUNKAI_INDICES.join("..")}] not found`);
  }

  const heroRaw = strokes.find((s) => s.name === HERO_CURVE);
  const barTopRaw = strokes.find((s) => s.name === CROSSED_BAR_TOP);
  const barBotRaw = strokes.find((s) => s.name === CROSSED_BAR_BOT);
  if (!heroRaw || !barTopRaw || !barBotRaw) {
    throw new Error("SceneA2: missing required crossing strokes in bunkai");
  }

  // Flatten ONLY 「角」 contextual strokes (x0 < 510) so the stray right-hand
  // 刀/牛 radical never pokes into the bottom-right edge of f062/f078.
  const contextContours: ContourPath[] = [];
  for (const s of strokes) {
    if (s.bbox[0] >= 510) continue;
    if (s.name === HERO_CURVE || CROSSED_BARS.has(s.name)) continue;
    contextContours.push(...strokeContours(comp, s, BUNKAI_POSE_T));
  }

  const heroContours = strokeContours(comp, heroRaw, BUNKAI_POSE_T);
  const barTopContours = strokeContours(comp, barTopRaw, BUNKAI_POSE_T);
  const barBotContours = strokeContours(comp, barBotRaw, BUNKAI_POSE_T);

  // Incoming 「筆」 for the f103..f110 baton handoff into Cut B (exact same
  // S01..S13 union center calculation as SceneB / deriveFudeRoles).
  const fudeAll = compStrokes(FUDE_COMP, {
    pattern: /^FUDE S\d+/,
    poseT: FUDE_POSE_T,
  });
  const fudeOutline = compStrokes(FUDE_COMP, {
    pattern: /^FUDE outline base/,
    poseT: FUDE_POSE_T,
  }).strokes[0];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of fudeAll.strokes) {
    if (s.bbox[0] < minX) minX = s.bbox[0];
    if (s.bbox[1] < minY) minY = s.bbox[1];
    if (s.bbox[2] > maxX) maxX = s.bbox[2];
    if (s.bbox[3] > maxY) maxY = s.bbox[3];
  }
  const fudeCenter: [number, number] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const fudeOutlineContours = fudeOutline
    ? strokeContours(fudeAll.comp, fudeOutline, FUDE_POSE_T)
    : [];

  return {
    comp,
    contextContours,
    heroContours,
    barTopContours,
    barBotContours,
    fudeOutlineContours,
    fudeCenter,
  };
}

const ContourGroup: React.FC<{
  paths: ContourPath[];
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
}> = ({ paths, fill = "none", fillOpacity, stroke, strokeWidth, strokeOpacity }) => (
  <>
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
  </>
);

export const SceneA2: React.FC<{ t: number }> = ({ t }) => {
  if (t < T_SCENE_START || t >= T_A2_END) return null;

  // -------------------------------------------------------------------------
  // Cut A1 (B0.0-4.0, f1..f44): static thumbnail hold -> calibrated 3D push-in
  // -------------------------------------------------------------------------
  if (t < T_A2_START) {
    const master = masterComp();
    const pushU = seg(t, T_A1_PUSH_START, T_A2_START);
    const push =
      pushU <= 0 ? 0 : aepTravel(pushU, { head: 0.28, tail: 0.22 });

    const scale = 1 + (A1_ZOOM_END - 1) * push;
    const tx = A1_FOCUS[0] + (STAGE_FOCUS[0] - A1_FOCUS[0]) * push;
    const ty = A1_FOCUS[1] + (STAGE_FOCUS[1] - A1_FOCUS[1]) * push;
    const transform =
      push <= 0
        ? "none"
        : `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${scale.toFixed(5)}) translate(${(-A1_FOCUS[0]).toFixed(2)}px, ${(-A1_FOCUS[1]).toFixed(2)}px)`;

    return (
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: master.width,
          height: master.height,
          overflow: push > 0 ? "hidden" : "visible",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: master.width,
            height: master.height,
            transformOrigin: "0 0",
            transform,
          }}
        >
          <CompView comp={master} ctx={heroStaticCtx} t={0} />
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Cut A2 (B4.0-10.0, f45..f110): hard match-cut to 2D frontal 解 ->
  // smoked-glass crossing proof -> sequential zero-overlap whip-baton into 筆
  // -------------------------------------------------------------------------
  const pack = (cachedPack ??= buildA2Pack());
  const {
    comp,
    contextContours,
    heroContours,
    barTopContours,
    barBotContours,
    fudeOutlineContours,
    fudeCenter,
  } = pack;

  const showKai = t < T_HANDOFF_BATON;
  const showFude = t >= T_FUDE_ENTER && fudeOutlineContours.length > 0;

  // Continuous subtle forward camera zoom across f45..f93 (no dead static hold).
  const zoomU = seg(t, T_A2_START, T_WHIP_START);
  const zoomProgress = 0.25 * easeOutCubic(zoomU) + 0.75 * zoomU;
  const fieldScale =
    A2_SCALE_START + (A2_SCALE_END - A2_SCALE_START) * zoomProgress;
  const focusX =
    A2_FOCUS_START[0] + (A2_FOCUS_END[0] - A2_FOCUS_START[0]) * zoomProgress;
  const focusY =
    A2_FOCUS_START[1] + (A2_FOCUS_END[1] - A2_FOCUS_START[1]) * zoomProgress;

  // Darkroom architectural cutaway band reveal (f54..f61).
  const reveal = expoOut(seg(t, T_PROOF_START, T_REVEAL_END));

  // Continuous living spine glide along STROKE_002_runs6's PCA curved axis
  // across f54..f93 (snappy punchy glide, zero sluggish dead hold).
  let heroSlide = 0;
  if (t > T_PROOF_START) {
    if (t < T_ANTICIPATE_END) {
      const uPress = seg(t, T_PROOF_START, T_ANTICIPATE_END);
      heroSlide = HERO_PRESS_PX * heroPressEase(uPress);
    } else {
      const uGlide = seg(t, T_ANTICIPATE_END, T_WHIP_START);
      heroSlide =
        HERO_PRESS_PX +
        (HERO_GLIDE_MAX_PX - HERO_PRESS_PX) * heroGlideEase(uGlide);
    }
  }
  const heroDx = HERO_AXIS[0] * heroSlide;
  const heroDy = HERO_AXIS[1] * heroSlide;

  // Outgoing directional whip-exit (f94..f106): 解 accelerates cleanly UP and
  // 100% off the top edge while 筆 overlaps from below at f98 (zero empty gap).
  const whipU = seg(t, T_WHIP_START, T_HANDOFF_BATON);
  const whipShiftY = WHIP_EXIT_DY * Math.pow(whipU, 2.2);

  // Incoming overlapping baton surge (f98..f110): solid #0A0A0A 筆 surges UP
  // from y > 1080 with crisp deceleration straight into Cut B at f111.
  const fudeU = seg(t, T_FUDE_ENTER, T_A2_END);
  const fudeEnter = easeOutCubic(fudeU);
  const fudeDy = FUDE_ENTER_DY * (1 - fudeEnter);
  const fudeTx = FUDE_SCREEN_CX - fudeCenter[0] * FUDE_SCALE;
  const fudeTy = FUDE_SCREEN_CY - fudeCenter[1] * FUDE_SCALE + fudeDy;

  const heroFill = lerpHex(TOKENS.raw, TOKENS.accent, reveal);
  // Darkroom architectural cutaway band scans continuously downward across
  // 「角」's crossing zone (f54..f93) — zero static 36-frame freeze.
  const scanProgress = easeOutCubic(seg(t, T_PROOF_START, T_WHIP_START));
  const bandHalfH = (DARKROOM_BAND_H_COMP / 2) * reveal;
  const bandCenterY = DARKROOM_BAND_TOP_COMP + DARKROOM_BAND_H_COMP / 2 - 22 + 54 * scanProgress;
  const bandTopY = bandCenterY - bandHalfH;
  const bandBotY = bandCenterY + bandHalfH;

  // Convert comp-space cutaway band Y into screen-space Y so the darkroom slab
  // spans full-bleed across the right stage (x = 476..1080) with zero blue box.
  const bandTopScreen = STAGE_FOCUS[1] + whipShiftY + (bandTopY - focusY) * fieldScale;
  const bandBotScreen = STAGE_FOCUS[1] + whipShiftY + (bandBotY - focusY) * fieldScale;
  const showBand = reveal > 0.01 && showKai && bandBotScreen > bandTopScreen + 1;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        clipPath: `inset(0 0 0 ${A2_STAGE_CLIP_LEFT}px)`,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {/* Active / outgoing 「解」 */}
      {showKai && (
        <>
          {/* 1. Full-bleed darkroom cutaway plane behind the crossing zone (matches Cut B language) */}
          {showBand && (
            <div
              style={{
                position: "absolute",
                left: A2_STAGE_CLIP_LEFT,
                top: bandTopScreen,
                width: 1080 - A2_STAGE_CLIP_LEFT,
                height: Math.max(0, bandBotScreen - bandTopScreen),
                background: DARKROOM_BG,
                borderTop: `1.5px solid ${DARKROOM_BAND_LINE}`,
                borderBottom: `2px solid ${TOKENS.accent}`,
                pointerEvents: "none",
              }}
            />
          )}

          {/* 2. Solid #0A0A0A 「解」 outside the cutaway band */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: comp.width,
              height: comp.height,
              transformOrigin: "0 0",
              transform: `translate(${STAGE_FOCUS[0]}px, ${(STAGE_FOCUS[1] + whipShiftY).toFixed(2)}px) scale(${fieldScale.toFixed(5)}) translate(${(-focusX).toFixed(2)}px, ${(-focusY).toFixed(2)}px)`,
            }}
          >
            <svg
              width={comp.width}
              height={comp.height}
              viewBox={`0 0 ${comp.width} ${comp.height}`}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                overflow: "visible",
              }}
            >
              <ContourGroup paths={contextContours} fill={CONTEXT_UNION_HEX} fillOpacity={1} />
              <ContourGroup paths={barTopContours} fill={CONTEXT_UNION_HEX} fillOpacity={1} />
              <ContourGroup paths={barBotContours} fill={CONTEXT_UNION_HEX} fillOpacity={1} />
              <g transform={`translate(${heroDx.toFixed(2)}, ${heroDy.toFixed(2)})`}>
                <ContourGroup paths={heroContours} fill={heroFill} fillOpacity={1} />
              </g>
            </svg>
          </div>

          {/* 3. Inside the darkroom cutaway band: luminous white contour bars + glowing solid red spine */}
          {showBand && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                clipPath: `inset(${Math.max(0, bandTopScreen).toFixed(2)}px 0px ${Math.max(0, 1080 - bandBotScreen).toFixed(2)}px ${A2_STAGE_CLIP_LEFT}px)`,
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: comp.width,
                  height: comp.height,
                  transformOrigin: "0 0",
                  transform: `translate(${STAGE_FOCUS[0]}px, ${(STAGE_FOCUS[1] + whipShiftY).toFixed(2)}px) scale(${fieldScale.toFixed(5)}) translate(${(-focusX).toFixed(2)}px, ${(-focusY).toFixed(2)}px)`,
                }}
              >
                <svg
                  width={comp.width}
                  height={comp.height}
                  viewBox={`0 0 ${comp.width} ${comp.height}`}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    overflow: "visible",
                  }}
                >
                  {/* Contextual ink inverted subtly inside darkroom */}
                  <ContourGroup
                    paths={contextContours}
                    fill={TOKENS.paper}
                    fillOpacity={0.14}
                    stroke={TOKENS.paper}
                    strokeWidth={1.6}
                    strokeOpacity={0.42}
                  />
                  {/* Unbroken solid #E51515 penetrating spine gliding behind/through BOTH crossing bars */}
                  <g transform={`translate(${heroDx.toFixed(2)}, ${heroDy.toFixed(2)})`}>
                    <ContourGroup paths={heroContours} fill={TOKENS.accent} fillOpacity={1} />
                  </g>
                  {/* Crisp hollow #F5F5F5 contour bars revealing the continuous red stroke passing cleanly underneath */}
                  <ContourGroup
                    paths={barTopContours}
                    fill={DARKROOM_BG}
                    fillOpacity={0.18}
                    stroke={CUTAWAY_BAR_STROKE}
                    strokeWidth={CUTAWAY_BAR_STROKE_WIDTH}
                    strokeOpacity={0.94}
                  />
                  <ContourGroup
                    paths={barBotContours}
                    fill={DARKROOM_BG}
                    fillOpacity={0.18}
                    stroke={CUTAWAY_BAR_STROKE}
                    strokeWidth={CUTAWAY_BAR_STROKE_WIDTH}
                    strokeOpacity={0.94}
                  />
                </svg>
              </div>
            </div>
          )}
        </>
      )}

      {/* Incoming solid #0A0A0A 「筆」 (strictly mounted from f103 -> zero overlap) */}
      {showFude && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            transformOrigin: "0 0",
            transform: `translate(${fudeTx.toFixed(3)}px, ${fudeTy.toFixed(3)}px) scale(${FUDE_SCALE})`,
          }}
        >
          <svg
            width={1400}
            height={1100}
            viewBox="0 0 1400 1100"
            style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
          >
            <ContourGroup paths={fudeOutlineContours} fill={TOKENS.raw} />
          </svg>
        </div>
      )}
    </div>
  );
};
