import React from "react";
import { CompView, type RenderCtx } from "../ae/layer.tsx";
import { HERO_GROUP } from "../ae/masterPatch.ts";
import {
  GENERATED_COMPS,
  GENERATED_FOOTAGE,
  masterComp,
  mattePairs,
} from "../ae/project.ts";
import { aepSettle, aepTravel, easeInCubic } from "../design/easing.ts";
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
  StrokeField,
  clamp01,
  compStrokes,
  easeInOutCubic,
  seg,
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
//                         the upper「角」(ク) crossing of 解 with the 3D
//                         perspective angle locked (no 3D->2D tilt-up).
//   B4.0      (f45)       Hard match-cut (zero crossfade) into 2D frontal 解
//                         from real Restro closed filled contours (bunkai
//                         indices 21..36, poseT=3).
//   B4.0-6.0  (f45..f67)  Monolithic solid black settle (TOKENS.raw) so the
//                         curved stroke and horizontal bars read fused.
//   B6.0-8.5  (f67..f95)  1-point curved crossing visualization using ONLY
//                         real Restro closed filled stroke geometry:
//                         contextual strokes recede to TOKENS.muted, the
//                         penetrating curved diagonal (STROKE_002_runs6)
//                         and companion sweep (STROKE_001_runs5) take
//                         TOKENS.accent while crossed bars (STROKE_000_runs4,
//                         STROKE_003_runs4) take TOKENS.secondary and part
//                         counter-directionally to reveal the hidden closed
//                         contour inside the crossing.
//   B8.5-10.0 (f95..f110) Directional bridge (zoom-out + upward carry + clean
//                         exit release) into Cut B at B10.0 (f111).

const T_SCENE_START = 1 / FPS;
const T_A1_PUSH_START = beatToSec(2);
const T_A2_START = CUT_FRAMES.A2[0] / FPS; // f45 = 1.875s (B4.0 hard match-cut)
const T_A2_SETTLE_END = beatToSec(5.2);
const T_CROSS_START = beatToSec(6.0);
const T_COLOR_END = beatToSec(6.75);
const T_SEP_END = beatToSec(7.35);
const T_BRIDGE_START = beatToSec(8.5);
const T_EXIT_FADE_START = beatToSec(9.2);
const T_A2_END = CUT_FRAMES.A2[1] / FPS; // f111 = 4.625s (B10.0 Cut B)

// Measured 3D projected screen center of HERO_GROUP「角」上部（ク）at t=0.
const A1_FOCUS: readonly [number, number] = [595, 310];
const A1_ZOOM_END = 2.05;

// Right-stage focal center anchored relative to STAGE_MIN_X (480) so all
// focal strokes remain cleanly clear of the protected left column (x < 460).
const STAGE_FOCUS: readonly [number, number] = [STAGE_MIN_X + 315, 495]; // [795, 495]

// Real Restro 2D frontal 解 ("bunkai", layer indices 21..36, poseT=3).
const BUNKAI_COMP = "bunkai";
const BUNKAI_INDICES: [number, number] = [21, 36];
const BUNKAI_POSE_T = 3;
const A2_FOCUS: readonly [number, number] = [355, 330];
const A2_BASE_SCALE = 1.62;

//「角」上部（ク）crossing stroke roles.
const HERO_CURVE = "STROKE_002_runs6";
const COMPANION_CURVE = "STROKE_001_runs5";
const CROSSED_BAR_TOP = "STROKE_000_runs4";
const CROSSED_BAR_BOT = "STROKE_003_runs4";
const CROSSED_BARS = new Set<string>([CROSSED_BAR_TOP, CROSSED_BAR_BOT]);

// Comp-space separation vectors (scaled by A2_BASE_SCALE on screen).
// Chosen from measured vertex overlap so both crossings open with clear
// daylight while keeping every focal stroke within [STAGE_MIN_X, 1080].
const SEPARATION_DELTA: Readonly<Record<string, readonly [number, number]>> = {
  [HERO_CURVE]: [38, -34],
  [COMPANION_CURVE]: [0, -14],
  [CROSSED_BAR_TOP]: [-20, -6],
  [CROSSED_BAR_BOT]: [-10, 32],
};

function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace(/^#/, ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const RAW_RGB = hexToRgb(TOKENS.raw);
const ACCENT_RGB = hexToRgb(TOKENS.accent);
const SECONDARY_RGB = hexToRgb(TOKENS.secondary);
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
  semanticStrokes: StrokeItem[];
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

  const rawStrokes = tintedStrokes(strokes, () => RAW_RGB);
  const semanticStrokes = tintedStrokes(strokes, (item) => {
    if (item.name === HERO_CURVE || item.name === COMPANION_CURVE) {
      return ACCENT_RGB;
    }
    if (CROSSED_BARS.has(item.name)) {
      return SECONDARY_RGB;
    }
    return MUTED_RGB;
  });

  return { comp, rawStrokes, semanticStrokes };
}

function strokeZIndex(item: StrokeItem): number {
  if (item.name === HERO_CURVE) return 30;
  if (item.name === COMPANION_CURVE) return 20;
  if (CROSSED_BARS.has(item.name)) return 15;
  return 1;
}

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
  const { comp, rawStrokes, semanticStrokes } = (cachedPack ??= buildA2Pack());

  // B4.0-6.0: crisp arrival punch-settle into monumental 2D frontal framing,
  // followed by subtle forward breath through the crossing hold.
  const arrivalPunch = 1 + 0.03 * (1 - expoOut(seg(t, T_A2_START, T_A2_SETTLE_END)));
  const holdBreath = 1 + 0.022 * easeInOutCubic(seg(t, T_A2_SETTLE_END, T_BRIDGE_START));

  // B6.0-8.5: 1-point curved crossing separation + semantic color shift.
  const colorMix = expoOut(seg(t, T_CROSS_START, T_COLOR_END));
  const sepAttack =
    t <= T_CROSS_START
      ? 0
      : aepSettle(seg(t, T_CROSS_START, T_SEP_END), {
          anticipate: 0.14,
          pullback: 0.07,
          overshoot: 0.05,
        });
  const sepGlide = easeInOutCubic(seg(t, T_SEP_END, T_BRIDGE_START));

  // B8.5-10.0: directional bridge (zoom-out + upward carry + clean release).
  const bridge = easeInCubic(seg(t, T_BRIDGE_START, T_A2_END));
  const bridgeScale = 1 - 0.16 * bridge;
  const bridgeShiftY = -170 * bridge;
  const sceneOpacity =
    1 - easeInOutCubic(seg(t, T_EXIT_FADE_START, T_A2_END));

  const sep = sepAttack + 0.18 * sepGlide + 0.12 * bridge;
  const fieldScale = A2_BASE_SCALE * arrivalPunch * holdBreath * bridgeScale;

  const strokeTransform = (item: StrokeItem): string | undefined => {
    if (sep === 0) return undefined;
    const delta = SEPARATION_DELTA[item.name];
    if (!delta) return undefined;
    return `translate(${(delta[0] * sep).toFixed(2)}px, ${(delta[1] * sep).toFixed(2)}px)`;
  };

  const rawOpacity = (): number => clamp01(1 - colorMix);

  const semanticOpacity = (item: StrokeItem): number => {
    if (colorMix <= 0) return 0;
    const focusRamp = clamp01(colorMix * 1.8);
    if (item.name === HERO_CURVE || CROSSED_BARS.has(item.name)) {
      return focusRamp;
    }
    if (item.name === COMPANION_CURVE) {
      return focusRamp * 0.72;
    }
    return 0.24 * colorMix;
  };

  const showRaw = colorMix < 0.999;
  const showSemantic = colorMix > 0.001;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: sceneOpacity,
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
          transform: `translate(${STAGE_FOCUS[0]}px, ${(STAGE_FOCUS[1] + bridgeShiftY).toFixed(2)}px) scale(${fieldScale.toFixed(5)}) translate(${(-A2_FOCUS[0]).toFixed(2)}px, ${(-A2_FOCUS[1]).toFixed(2)}px)`,
        }}
      >
        {showRaw && (
          <StrokeField
            comp={comp}
            strokes={rawStrokes}
            poseT={BUNKAI_POSE_T}
            strokeTransform={strokeTransform}
            strokeOpacity={rawOpacity}
            zIndex={strokeZIndex}
          />
        )}
        {showSemantic && (
          <StrokeField
            comp={comp}
            strokes={semanticStrokes}
            poseT={BUNKAI_POSE_T}
            strokeTransform={strokeTransform}
            strokeOpacity={semanticOpacity}
            zIndex={strokeZIndex}
          />
        )}
      </div>
    </div>
  );
};
