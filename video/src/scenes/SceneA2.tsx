import React from "react";
import { CompView, type RenderCtx } from "../ae/layer.tsx";
import { HERO_GROUP } from "../ae/masterPatch.ts";
import {
  GENERATED_COMPS,
  GENERATED_FOOTAGE,
  masterComp,
  mattePairs,
} from "../ae/project.ts";
import { aepSettle, aepTravel, easeInOutCubic } from "../design/easing.ts";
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
  StrokeField,
  clamp01,
  compStrokes,
  seg,
  strokeContours,
  tintedStrokes,
  type StrokeItem,
} from "./glyph.tsx";

// Scene A1/A2 — frames [1, 111) on the unified 43-beat / 129.2 BPM timebase.
//
// Frame 0 is rendered untouched by PvChromeBase (samune-v1-master.png); from
// f1 onward HERO_GROUP is hidden in PvChromeBase so this scene owns f1..f110:
//
//   B0.0-2.0  (f1..f22)   A1 static thumbnail hold: HERO_GROUP rendered via
//                         CompView at t=0 with identity transform, pixel-
//                         identical to f0.
//   B2.0-4.0  (f22..f44)  A1 3D push-in: pure 2D screen-space zoom+pan into
//                         「角」 of 解 with the 3D perspective angle locked
//                         (no 3D->2D tilt-up), matching A2's framing 1:1.
//   B4.0      (f45)       Hard match-cut (zero crossfade) into 2D frontal 解
//                         from real Restro closed filled contours (bunkai
//                         indices 21..36, poseT=3) at the SAME scale/framing.
//   B4.0-5.6  (f45..f62)  Monolithic solid black settle (TOKENS.raw) so all
//                         crossings in 「角」 read as one fused vector outline.
//   B5.6-8.5  (f62..f95)  Continuous-scale 1-point curved crossing proof:
//                         the entire 「角」 stays clearly visible at the EXACT
//                         same scale in TOKENS.muted so composition continuity
//                         never breaks; the two crossed bars (STROKE_000_runs4,
//                         STROKE_003_runs4) turn translucent cobalt blueprint
//                         (TOKENS.secondary) revealing the unbroken closed
//                         contour of STROKE_002_runs6 penetrating straight
//                         through BOTH intersections, while the solid brand-red
//                         closed stroke (TOKENS.accent) lifts forward and
//                         glides along its own curved axis out of its footprint.
//   B8.5-10.0 (f95..f110) Clear directional handoff into Cut B: 「解」 sweeps
//                         decisively upward out of frame while the solid black
//                         「筆」 rises from below into Cut B's exact rest pose
//                         at B10.0 (f111).

const T_SCENE_START = 1 / FPS;
const T_A1_PUSH_START = beatToSec(2.0);
const T_A2_START = CUT_FRAMES.A2[0] / FPS; // f45 = 1.875s (B4.0 hard match-cut)
const T_A2_SETTLE_END = beatToSec(5.0);
const T_CROSS_START = beatToSec(5.6);
const T_COLOR_END = beatToSec(6.45);
const T_SEP_END = beatToSec(7.2);
const T_BRIDGE_START = beatToSec(8.5);
const T_FUDE_ENTER = beatToSec(8.85);
const T_A2_END = CUT_FRAMES.A2[1] / FPS; // f111 = 4.625s (B10.0 Cut B)

// Measured 3D projected center of HERO_GROUP 「角」 at t=0, calibrated so the
// A1 push-in arrives directly onto A2's 2D 「角」 framing with zero scale jump.
const A1_FOCUS: readonly [number, number] = [612, 388];
const A1_ZOOM_END = 1.82;

// Right-stage focal center anchored strictly clear of left column (x < 460).
const STAGE_FOCUS: readonly [number, number] = [STAGE_MIN_X + 305, 520]; // [785, 520]

// Real Restro 2D frontal 解 ("bunkai", layer indices 21..36, poseT=3).
const BUNKAI_COMP = "bunkai";
const BUNKAI_INDICES: [number, number] = [21, 36];
const BUNKAI_POSE_T = 3;
// Comp-space focus centered on 「角」 so both upper ク and lower 用 fill the
// right stage monumentally (x = 515..1037, y = 145..1220) without shrinking.
const A2_FOCUS: readonly [number, number] = [355, 430];
const A2_BASE_SCALE = 1.48;

// Real Restro 「筆」 silhouette for the directional B8.85-10.0 handoff into Cut B
// (exact same screen framing as SceneB: cx=780, cy=395, scale=0.64).
const FUDE_COMP = "STEP3 infer [checkpoint before wipe removal]";
const FUDE_POSE_T = 6.0;
const FUDE_SCREEN_CX = 780;
const FUDE_SCREEN_CY = 395;
const FUDE_SCALE = 0.64;

// 「角」 curved crossing stroke roles:
//   HERO_CURVE:   STROKE_002_runs6 — curved sweep penetrating BOTH horizontal bars
//   CROSSED_BARS: STROKE_000_runs4 (top) & STROKE_003_runs4 (lower)
const HERO_CURVE = "STROKE_002_runs6";
const CROSSED_BAR_TOP = "STROKE_000_runs4";
const CROSSED_BAR_BOT = "STROKE_003_runs4";
const CROSSED_BARS = new Set<string>([CROSSED_BAR_TOP, CROSSED_BAR_BOT]);

// Disciplined lift vector along HERO_CURVE's own tangent (comp px, scaled 1.48x on screen).
// Keeps the lifted stroke visibly connected to its penetrating footprint inside the
// translucent cobalt bars so the viewer sees ONE unbroken closed shape emerging from
// the crossing rather than detached colored blocks.
const HERO_SLIDE: readonly [number, number] = [38, -42];
const BAR_SHIFT: Readonly<Record<string, readonly [number, number]>> = {
  [CROSSED_BAR_TOP]: [-8, 0],
  [CROSSED_BAR_BOT]: [-6, 8],
};

function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace(/^#/, ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const RAW_RGB = hexToRgb(TOKENS.raw);
const ACCENT_RGB = hexToRgb(TOKENS.accent);
const MUTED_RGB = hexToRgb(TOKENS.muted);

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
  rawStrokes: StrokeItem[];
  contextStrokes: StrokeItem[];
  heroStroke: StrokeItem;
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

  const rawStrokes = tintedStrokes(strokes, () => RAW_RGB);
  // Contextual strokes stay crisp & legible in TOKENS.muted so 「角」 remains
  // unmistakably the same character at the same scale as A2 IN.
  const contextStrokes = tintedStrokes(
    strokes.filter((s) => s.name !== HERO_CURVE && !CROSSED_BARS.has(s.name)),
    () => MUTED_RGB,
  );
  const heroStroke = tintedStrokes([heroRaw], () => ACCENT_RGB)[0];

  const heroContours = strokeContours(comp, heroRaw, BUNKAI_POSE_T);
  const barTopContours = strokeContours(comp, barTopRaw, BUNKAI_POSE_T);
  const barBotContours = strokeContours(comp, barBotRaw, BUNKAI_POSE_T);

  // Incoming 「筆」 for the B8.85-10.0 directional bridge into Cut B.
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
    rawStrokes,
    contextStrokes,
    heroStroke,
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
  // Cut A1 (B0.0-4.0, f1..f44): static thumbnail hold -> locked-3D push-in
  // -------------------------------------------------------------------------
  if (t < T_A2_START) {
    const master = masterComp();
    const pushU = seg(t, T_A1_PUSH_START, T_A2_START);
    const push =
      pushU <= 0 ? 0 : aepTravel(pushU, { head: 0.25, tail: 0.35 });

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
  // Cut A2 (B4.0-10.0, f45..f110): hard match-cut to 2D frontal 解
  // -------------------------------------------------------------------------
  const pack = (cachedPack ??= buildA2Pack());
  const {
    comp,
    rawStrokes,
    contextStrokes,
    heroStroke,
    heroContours,
    barTopContours,
    barBotContours,
    fudeOutlineContours,
    fudeCenter,
  } = pack;

  // B4.0-5.0: crisp arrival punch-settle at the exact same framing as A1 push-in.
  const arrivalPunch = 1 + 0.024 * (1 - expoOut(seg(t, T_A2_START, T_A2_SETTLE_END)));

  // B5.6-8.5: 1-point curved crossing penetration proof (scale locked!).
  const reveal = expoOut(seg(t, T_CROSS_START, T_COLOR_END));
  const sepAttack =
    t <= T_CROSS_START
      ? 0
      : aepSettle(seg(t, T_CROSS_START, T_SEP_END), {
          anticipate: 0.12,
          pullback: 0.05,
          overshoot: 0.04,
        });
  const sepGlide = easeInOutCubic(seg(t, T_SEP_END, T_BRIDGE_START));
  const sep = sepAttack + 0.12 * sepGlide;

  // B8.5-10.0: unmistakable directional handoff into Cut B.
  // 「解」 sweeps cleanly upward out of frame while 「筆」 rises from below
  // into its exact Cut B rest pose at B10.0 (f111).
  const bridge = easeInOutCubic(seg(t, T_BRIDGE_START, T_A2_END));
  const bridgeShiftY = -640 * bridge;
  const bridgeScale = 1 - 0.16 * bridge;
  const kaiOpacity = 1 - clamp01((bridge - 0.65) / 0.35);

  const fudeEnter = expoOut(seg(t, T_FUDE_ENTER, T_A2_END));
  const fudeDy = 620 * (1 - fudeEnter);
  const fudeTx = FUDE_SCREEN_CX - fudeCenter[0] * FUDE_SCALE;
  const fudeTy = FUDE_SCREEN_CY - fudeCenter[1] * FUDE_SCALE + fudeDy;

  const fieldScale = A2_BASE_SCALE * arrivalPunch * bridgeScale;
  const heroDx = HERO_SLIDE[0] * sep;
  const heroDy = HERO_SLIDE[1] * sep;
  const topDx = BAR_SHIFT[CROSSED_BAR_TOP][0] * sep;
  const topDy = BAR_SHIFT[CROSSED_BAR_TOP][1] * sep;
  const botDx = BAR_SHIFT[CROSSED_BAR_BOT][0] * sep;
  const botDy = BAR_SHIFT[CROSSED_BAR_BOT][1] * sep;

  const showRaw = reveal < 0.999;
  const showProof = reveal > 0.001;

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      {/* Outgoing / active 「解」 */}
      {kaiOpacity > 0.001 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: kaiOpacity,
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
              transform: `translate(${STAGE_FOCUS[0]}px, ${(STAGE_FOCUS[1] + bridgeShiftY).toFixed(2)}px) scale(${fieldScale.toFixed(5)}) translate(${(-A2_FOCUS[0]).toFixed(2)}px, ${(-A2_FOCUS[1]).toFixed(2)}px)`,
            }}
          >
            {/* Monolithic solid black state (B4.0-5.6) */}
            {showRaw && (
              <StrokeField
                comp={comp}
                strokes={rawStrokes}
                poseT={BUNKAI_POSE_T}
                strokeOpacity={() => clamp01(1 - reveal)}
              />
            )}

            {/* Continuous-scale crossing proof (B5.6-10.0) */}
            {showProof && (
              <>
                {/* 1. Full 「角」 contextual strokes kept strong & legible so character identity never breaks */}
                <StrokeField
                  comp={comp}
                  strokes={contextStrokes}
                  poseT={BUNKAI_POSE_T}
                  strokeOpacity={() => 0.84 * reveal}
                />

                {/* 2. Translucent cobalt crossed bars + unbroken penetrating red footprint inside them */}
                <svg
                  width={comp.width}
                  height={comp.height}
                  viewBox={`0 0 ${comp.width} ${comp.height}`}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    overflow: "visible",
                    opacity: reveal,
                    zIndex: 10,
                  }}
                >
                  {/* Crossed horizontal bars in translucent cobalt blueprint so penetration reads straight through */}
                  <g transform={`translate(${topDx.toFixed(2)}, ${topDy.toFixed(2)})`}>
                    <ContourGroup
                      paths={barTopContours}
                      fill={TOKENS.secondary}
                      fillOpacity={0.34}
                      stroke={TOKENS.secondary}
                      strokeWidth={3.4}
                    />
                  </g>
                  <g transform={`translate(${botDx.toFixed(2)}, ${botDy.toFixed(2)})`}>
                    <ContourGroup
                      paths={barBotContours}
                      fill={TOKENS.secondary}
                      fillOpacity={0.34}
                      stroke={TOKENS.secondary}
                      strokeWidth={3.4}
                    />
                  </g>

                  {/* Rest-position closed contour of HERO_CURVE penetrating unbroken through BOTH cobalt bars */}
                  <ContourGroup
                    paths={heroContours}
                    fill={TOKENS.accent}
                    fillOpacity={0.22}
                    stroke={TOKENS.accent}
                    strokeWidth={4.2}
                  />

                  {/* Paper separation halo directly behind the lifted red hero stroke */}
                  <g transform={`translate(${heroDx.toFixed(2)}, ${heroDy.toFixed(2)})`}>
                    <ContourGroup
                      paths={heroContours}
                      stroke={TOKENS.paper}
                      strokeWidth={7.5 * clamp01(sep)}
                    />
                  </g>
                </svg>

                {/* 3. Lifted solid brand-red closed stroke gliding cleanly along its own curved axis */}
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    zIndex: 25,
                    opacity: reveal,
                    filter: `drop-shadow(0px ${(12 * clamp01(sep)).toFixed(1)}px ${(20 * clamp01(sep)).toFixed(1)}px rgba(10, 10, 10, ${(0.28 * clamp01(sep)).toFixed(3)}))`,
                  }}
                >
                  <StrokeField
                    comp={comp}
                    strokes={[heroStroke]}
                    poseT={BUNKAI_POSE_T}
                    strokeTransform={() =>
                      `translate(${heroDx.toFixed(2)}px, ${heroDy.toFixed(2)}px)`
                    }
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Incoming raw black 「筆」 rising cleanly from below during B8.85-10.0 into Cut B's exact rest pose */}
      {t >= T_FUDE_ENTER && fudeOutlineContours.length > 0 && (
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
