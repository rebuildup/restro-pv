import React from "react";
import {
  compStrokes,
  easeInOutCubic,
  seg,
  StrokeField,
  tintedStrokes,
} from "./glyph.tsx";
import type { StrokeItem } from "./glyph.tsx";
import { COLOR, GRID, TOKENS } from "../design/tokens.ts";
import { CUT_BEATS, clamp01, expoOut } from "../design/timeScore.ts";
import { mTranslation, type Mat4 } from "../ae/mat4.ts";
import { SCENE_A2 } from "../design/choreography.ts";

// Scene A2, frames [45,100) = seconds [1.875,4.17) per SPEC §3/§5 A2.
//
// r52 rework (A2 subject): the subject is NO LONGER the 解 crossing
// cluster. It is 東 — the glyph whose stroke structure was measured in
// verification/a2-subject/a2-subject-higash-east-gothic.json:
//
//   STROKE_001_runs4  the enclosing box; it is painted OVER the two
//                     strokes it covers, so the viewer sees a finished
//                     東 and cannot tell what is underneath.
//   STROKE_002_runs6  fully hidden under the box (measured occlusion).
//   STROKE_003_runs2  fully hidden under the box.
//
// That is exactly the case SPEC §5 A2 asks the scene to prove useful:
// recovering the HIDDEN shape of a stroke. The inference arrives
// BEFORE the answer — the concealed strokes are proposed as a dashed
// outline while the box still covers them, and only when the box lifts
// does the proposal become solid ink. A separation with no proposal
// would be a contour tool demo; the proposal is what makes it an
// argument about occluded stroke structure.
//
// The glyph is a flat NEWMAT comp (no 3D, no camera), so the field is
// framed by a single comp->screen similarity like scene C's works.
// Beats (rel = comp-local seconds - SCENE_A2.t0):
//   0.00-0.35  the finished 東 establishes; the field settles in
//   0.35-0.85  INFERENCE: dashed proposals of the two hidden strokes
//   0.60-1.15  the box lifts, the hidden strokes separate and ink in
//   1.00-1.40  the accent takes the two restored strokes
//   1.05-2.05  comparison hold — the revealed strokes carry the proof
//   1.90-2.30  the group drifts up and fades into scene B
//
const { t0: T0, t1: T1 } = SCENE_A2;

const COMP_NAME = "NEWMAT 東 gothic";
const POSE_T = 0.5;
const STROKE_PATTERN = /^STROKE_/;
const OCCLUDER = "STROKE_001_runs4";
const HIDDEN = ["STROKE_002_runs6", "STROKE_003_runs2"] as const;
const HIDDEN_SET = new Set<string>(HIDDEN);

// Framing: the character is ~429 comp px wide. At k≈1.35 it lands
// ~580 screen px wide, centred right of the reserved left column —
// the same "character larger than the panel" read scene A's hero had.
const FIT_W = 580;
const ANCHOR: [number, number] = [790, 545];

// Motion magnitudes, in COMP px (the fit scale turns them into screen
// px): the box lifts clear of the strokes it covered; the two revealed
// strokes part along their own long axes.
const LIFT = [0, -150] as [number, number];
const SEPARATE: Record<string, [number, number]> = {
  STROKE_002_runs6: [-46, -18],
  STROKE_003_runs2: [40, 22],
};
const DRIFT_UP = 230;

// Beats (rel seconds).
const INFER_BEAT = SCENE_A2.INFER_BEAT;
const ATTACK = [0.6, 1.15] as [number, number];
const ACCENT_IN = [1.0, 1.4] as [number, number];
const RECESS = [0.55, 1.1] as [number, number];
const EXIT_T = [1.9, 2.3] as [number, number];

interface Pack {
  comp: ReturnType<typeof compStrokes>["comp"];
  strokes: StrokeItem[];
  accent: StrokeItem[];
  k: number;
  tx: number;
  ty: number;
  fitCss: string;
}

let cached: Pack | null = null;

function buildPack(): Pack {
  const { comp, strokes } = compStrokes(COMP_NAME, {
    pattern: STROKE_PATTERN,
    poseT: POSE_T,
  });
  if (!strokes.length) throw new Error(`${COMP_NAME} strokes not found`);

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
  const k = FIT_W / Math.max(1, maxX - minX);
  const tx = ANCHOR[0] - cx * k;
  const ty = ANCHOR[1] - cy * k;

  const hiddenItems = strokes.filter((s) => HIDDEN_SET.has(s.name));
  const accent = tintedStrokes(hiddenItems, () => COLOR.brandRGB);
  return {
    comp,
    strokes,
    accent,
    k,
    tx,
    ty,
    fitCss: `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${k.toFixed(5)})`,
  };
}

export const SceneA2: React.FC<{ t: number }> = ({ t }) => {
  const pack = (cached ??= buildPack());
  const rel = t - T0;
  if (rel < 0 || rel > T1 - T0) return null;

  const { comp, strokes, accent, fitCss } = pack;

  // Establish settle: the field arrives almost still — the motion belongs
  // to the strokes, not the camera.
  const settle = 1 + 0.012 * easeInOutCubic(seg(rel, 0, 0.55));
  // The comparison hold is a camera move, not a freeze: a slow push-in
  // carries the whole field while the revealed strokes carry the proof
  // (r53/r54 dead beat f76-90 — the hold read as ~0.5s of stillness).
  const holdPush = 1 + 0.04 * easeInOutCubic(seg(rel, 1.15, 1.95));
  const drift = -DRIFT_UP * easeInOutCubic(seg(rel, EXIT_T[0], EXIT_T[1]));
  const sceneOpacity =
    easeInOutCubic(seg(rel, 0, 0.12)) *
    (1 - easeInOutCubic(seg(rel, EXIT_T[0] + 0.05, EXIT_T[1])));

  // INFERENCE beat envelopes.
  const inferIn = easeInOutCubic(seg(rel, INFER_BEAT[0], INFER_BEAT[1]));
  const inferOut = 1 - easeInOutCubic(seg(rel, 1.16, 1.42));
  const inferOp = inferIn * inferOut;

  // Attack: the occluder lifts, the hidden strokes separate.
  const attack = easeInOutCubic(seg(rel, ATTACK[0], ATTACK[1]));
  // The separation keeps resolving slowly through the hold (same rule
  // the crossing trio followed: a flat hold reads as a dead beat). The
  // hold term is additive — once `attack` saturates at 1 the (1-attack)
  // factor would freeze `sep` entirely, leaving rel ~1.4-1.9 motionless.
  const creep = easeInOutCubic(seg(rel, ATTACK[1], 2.0));
  const sep = attack + 0.35 * creep * (1 - attack) + 0.35 * creep;

  // Recession: once the reveal lands, the strokes that are not part of
  // the proof step back so the two restored strokes carry the frame.
  const recess = easeInOutCubic(seg(rel, RECESS[0], RECESS[1]));
  const strokeOpacity = (item: StrokeItem): number =>
    HIDDEN_SET.has(item.name) || item.name === OCCLUDER ? 1 : 1 - 0.5 * recess;

  const strokeMatrix = (item: StrokeItem): Mat4 | undefined => {
    if (item.name === OCCLUDER) {
      return mTranslation(LIFT[0] * attack, LIFT[1] * (attack + 0.18 * creep));
    }
    const d = SEPARATE[item.name];
    if (!d) return undefined;
    return mTranslation(d[0] * sep, d[1] * sep);
  };

  const accentOp = easeInOutCubic(seg(rel, ACCENT_IN[0], ACCENT_IN[1]));

  // Dashed proposals of the concealed strokes, in comp space inside the
  // same fit transform. They are the "before" the accent answers.
  const proposal = strokes
    .filter((s) => HIDDEN_SET.has(s.name))
    .map((s) => {
      const d = s.points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
      return (
        <path
          key={s.name}
          d={d}
          fill="none"
          stroke={COLOR.inkSoft}
          strokeWidth={3}
          strokeDasharray="12 9"
          opacity={inferOp * 0.85}
        />
      );
    });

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
          transform: `${fitCss} translate(0px,${drift.toFixed(2)}px) scale(${(settle * holdPush).toFixed(5)})`,
        }}
      >
        {/* ink pass — natural layer order keeps the box over the
            concealed strokes until it lifts */}
        <StrokeField
          comp={comp}
          strokes={strokes}
          poseT={POSE_T}
          strokeMatrix={strokeMatrix}
          strokeOpacity={(item) => strokeOpacity(item)}
        />
        {/* accent pass — the two restored strokes, tracking the same
            separation so the mark lands on the ink */}
        <StrokeField
          comp={comp}
          strokes={accent}
          poseT={POSE_T}
          strokeMatrix={strokeMatrix}
          strokeOpacity={() => accentOp}
        />
        <svg
          width={comp.width}
          height={comp.height}
          viewBox={`0 0 ${comp.width} ${comp.height}`}
          style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
        >
          {proposal}
        </svg>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Storyboard SSOT Scenes — Cut A1 & Cut A2 (docs/design/11-storyboard-spec.md)
// ---------------------------------------------------------------------------

const STAGE_CLIP_X = GRID.leftGuardX;
const STAGE_CLIP_W = GRID.w - GRID.leftGuardX;

const A1_VERMILION_FILL_PEAK = "rgba(229,21,21,0.10)";
const A1_VERMILION_FILL_OUT = "rgba(229,21,21,0.12)";
const A2_VERMILION_CONTOUR_FILL = "rgba(229,21,21,0.28)";
const A2_COBALT_CONTOUR_FILL = "rgba(29,78,216,0.22)";

// Closed filled contour paths for 「解」 → 「角」上部「ク」 single curve crossing.
// Exact geometry from docs/design/storyboard/render-stage.js (no single-line sticks).
const A2_KAI_STROKE_VERMILION =
  "M 96 10 C 82 78, 50 144, 2 200 L 40 220 C 92 158, 126 88, 140 18 Z";
const A2_KAI_STROKE_COBALT =
  "M 76 62 C 132 58, 184 56, 224 54 C 210 116, 184 164, 146 206 L 112 182 C 146 148, 168 114, 178 88 C 138 90, 100 94, 62 100 Z";

const lerp = (a: number, b: number, u: number): number => a + (b - a) * clamp01(u);

export const SceneA1Storyboard: React.FC<{ beat: number; frame: number }> = ({ beat }) => {
  const [a1Start, a1End] = CUT_BEATS.A1;
  if (beat < a1Start || beat >= a1End) return null;

  // B0.0–2.0: Hold exact 3D tilted composition (matches E2 B41–43 for seamless loop 0f === 479f).
  // B2.0–3.0: Push toward upper-left corner 「ク」 keeping skewY(-6) constant (no 3D→2D un-tilt).
  // B3.0–3.5: Continue push to OUT framing (445, 25) scale 1.36, hold B3.5–4.0 into A2 match cut.
  const p1 = easeInOutCubic(seg(beat, 2.0, 3.0));
  const p2 = easeInOutCubic(seg(beat, 3.0, 3.5));

  const tx = beat < 3.0 ? lerp(500, 480, p1) : lerp(480, 445, p2);
  const ty = beat < 3.0 ? lerp(120, 95, p1) : lerp(95, 25, p2);
  const scale = beat < 3.0 ? lerp(1.0, 1.06, p1) : lerp(1.06, 1.36, p2);

  const ringOp = easeInOutCubic(seg(beat, 2.0, 2.35));
  const ringR = lerp(82, 72, p2);
  const ringFill = p2 > 0.5 ? A1_VERMILION_FILL_OUT : A1_VERMILION_FILL_PEAK;
  const ringDash = p2 > 0.5 ? "12 7" : "14 8";

  const transform =
    beat <= 2.0
      ? "translate(500, 120) skewY(-6)"
      : `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) skewY(-6) scale(${scale.toFixed(4)})`;

  return (
    <svg
      width={GRID.w}
      height={GRID.h}
      viewBox={`0 0 ${GRID.w} ${GRID.h}`}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id="scene-a1-stage-clip">
          <rect x={STAGE_CLIP_X} y={0} width={STAGE_CLIP_W} height={GRID.h} />
        </clipPath>
      </defs>
      <g clipPath="url(#scene-a1-stage-clip)">
        <g transform={transform}>
          <text
            x={-10}
            y={640}
            fontSize={660}
            fontWeight={900}
            fill={TOKENS.raw}
            fontFamily="sans-serif"
          >
            解
          </text>
          {ringOp > 0.001 && (
            <circle
              cx={152}
              cy={148}
              r={ringR}
              fill={ringFill}
              stroke={TOKENS.accent}
              strokeWidth={5}
              strokeDasharray={ringDash}
              opacity={ringOp}
            />
          )}
        </g>
      </g>
    </svg>
  );
};

export const SceneA2Storyboard: React.FC<{ beat: number; frame: number }> = ({ beat }) => {
  const [a2Start, a2End] = CUT_BEATS.A2;
  if (beat < a2Start || beat >= a2End) return null;

  // B4.0–4.5: Strong-beat match cut landing deceleration (1.04 -> 1.00).
  const landScale = lerp(1.04, 1.0, expoOut(seg(beat, 4.0, 4.5)));

  // B6.0–9.5: Body fill dims quietly (1.0 -> 0.14 at B7.0 -> 0.08 at B9.5) while thin contour emerges.
  const dimPhase1 = easeInOutCubic(seg(beat, 6.0, 7.0));
  const dimPhase2 = easeInOutCubic(seg(beat, 7.0, 9.5));
  const bodyFillOp = beat < 7.0 ? lerp(1.0, 0.14, dimPhase1) : lerp(0.14, 0.08, dimPhase2);
  const contourOp = beat < 7.0 ? lerp(0.0, 0.9, dimPhase1) : lerp(0.9, 0.55, dimPhase2);

  // B5.8–6.6: Closed filled contour crossing reveal on 「角」上部「ク」.
  const crossOp = easeInOutCubic(seg(beat, 5.8, 6.6));
  const peakRingOp =
    easeInOutCubic(seg(beat, 6.2, 6.9)) * (1 - easeInOutCubic(seg(beat, 8.5, 9.2)));

  // B8.5–10.0: A2→B descending hairline shutter (x=460..1080, height 0 -> 156px).
  const shutterH = lerp(0, 156, expoOut(seg(beat, 8.5, 10.0)));

  return (
    <svg
      width={GRID.w}
      height={GRID.h}
      viewBox={`0 0 ${GRID.w} ${GRID.h}`}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id="scene-a2-stage-clip">
          <rect x={STAGE_CLIP_X} y={0} width={STAGE_CLIP_W} height={GRID.h} />
        </clipPath>
      </defs>
      <g clipPath="url(#scene-a2-stage-clip)">
        <g transform={`translate(485, 65) scale(${landScale.toFixed(4)})`}>
          <text
            x={-12}
            y={750}
            fontSize={820}
            fontWeight={900}
            fill={TOKENS.raw}
            fillOpacity={bodyFillOp}
            fontFamily="sans-serif"
          >
            解
          </text>
          {contourOp > 0.001 && (
            <text
              x={-12}
              y={750}
              fontSize={820}
              fontWeight={900}
              fill="none"
              stroke={TOKENS.raw}
              strokeWidth={2}
              opacity={contourOp}
              fontFamily="sans-serif"
            >
              解
            </text>
          )}
        </g>

        {crossOp > 0.001 && (
          <g transform="translate(546, 134)" opacity={crossOp}>
            <path
              d={A2_KAI_STROKE_VERMILION}
              fill={A2_VERMILION_CONTOUR_FILL}
              stroke={TOKENS.accent}
              strokeWidth={3.5}
            />
            <path
              d={A2_KAI_STROKE_COBALT}
              fill={A2_COBALT_CONTOUR_FILL}
              stroke={TOKENS.secondary}
              strokeWidth={3.5}
            />
            <circle
              cx={96}
              cy={78}
              r={8}
              fill={TOKENS.accent}
              stroke="#FFFFFF"
              strokeWidth={2.5}
            />
            {peakRingOp > 0.001 && (
              <circle
                cx={96}
                cy={78}
                r={50}
                fill="none"
                stroke={TOKENS.accent}
                strokeWidth={2}
                strokeDasharray="8 5"
                opacity={peakRingOp}
              />
            )}
          </g>
        )}

        {shutterH > 0.5 && (
          <>
            <rect
              x={STAGE_CLIP_X}
              y={0}
              width={STAGE_CLIP_W}
              height={shutterH}
              fill={TOKENS.paper}
              fillOpacity={0.72}
            />
            <line
              x1={STAGE_CLIP_X}
              y1={shutterH}
              x2={GRID.w}
              y2={shutterH}
              stroke={TOKENS.raw}
              strokeWidth={2}
            />
          </>
        )}
      </g>
    </svg>
  );
};
