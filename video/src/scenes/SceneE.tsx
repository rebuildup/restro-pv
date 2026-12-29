import React from "react";
import { CompView } from "../ae/layer.tsx";
import { chromeBaseCtx } from "../layout/Chrome.tsx";
import {
  type CompSpec,
  compByName,
  masterComp,
} from "../ae/project.ts";
import {
  beatToFrame,
  CUT_FRAMES,
  clamp01,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  FPS,
  seg,
} from "../design/timeScore.ts";
import { COLOR, TOKENS } from "../design/tokens.ts";
import { LEFT_COLUMN_MAX_X, STAGE_MIN_X } from "../layout/zones.ts";
import {
  type ContourPath,
  compStrokes,
  StrokeField,
  type StrokeItem,
  strokeContours,
  tintedStrokes,
} from "./glyph.tsx";

// Scene E [B34.0–43.0, f379..f479] — real Restro stroke-assembly announcement
// & 100% thumbnail loop return (Issue #44).
//
// Two acts on the unified 43-beat / 129.2 BPM SSOT timebase:
//
//   Act E1 (B34.0–40.0, f379..f445):
//     Solo hero on the right stage driven exclusively by real AE + Ae_Restro
//     Decompose outputs ("NEWMAT BOOTH" 8 strokes + "NEWMAT 販売中" 25 strokes).
//     Zero fallback glyphs, zero SVG mocks, zero blueprint ghosts, zero URL/Web chrome.
//       1. Crisp Closed-Stroke Arrival Trajectories (B34.0–36.2, f379..f404, Panel 16 @ f388):
//          Every real closed stroke launches to 100% solid opaque ink within 0.03s (<1f)
//          and sweeps ~110px along one unified calligraphic entry vector ([135, 165] comp px)
//          with a crisp ±9° -> 0° tilt settle into reading order (BOOTH -> 販 -> 売 -> 中).
//          Clipped cleanly at left: 478 so incoming strokes never leak into the left column.
//       2. Living Hero-Stroke Hold (B36.2–38.4, f404..f428, Panel 17 @ f418):
//          `BOOTH / 販売中` holds locked to the Left Column's `Restro / 筆画復元` vertical
//          band (y = 435..695) with generous gutter (x >= 505) and right margin (x <= 1026).
//          `中`'s brand-red (`#E51515`) vertical spine (`STROKE_022_runs9`) stays cleanly
//          seated inside the character geometry, pulsing subtly (scale 1.00 -> 1.04 -> 1.00
//          anchored at its center) with crisp 1.5px `#F5F5F5` paper hair-separation at the
//          horizontal box crossings — zero protruding hollow outline.
//       3. Solid Opaque Whip-Out (B38.4–40.0, f428..f444):
//          All departing strokes remain at 100% solid opaque ink (opacity: 1) as they
//          accelerate decisively off the top-right stage edge along EXIT_VEC = [220, -480]
//          (scaled to clear the stage top cleanly), clipped by overflow: hidden before f445.
//
//   Act E2 (B40.0–43.0, f446..f479):
//     100% thumbnail loop return using exact HERO_GROUP from masterComp() at
//     t = 0 through AE_RENDER_CAMERA:
//       - B40.0–41.2 (f446..f458): crisp expoOut arrival clipped at x >= 460
//         (`clipPath: "inset(0 0 0 460px)"`) so left-column diffPixels === 0.
//       - B41.2–43.0 (f459..f479): unwrapped exact static hold -> f479 matches f000
//         pixel-for-pixel (diffPixels = 0).

const T_E1 = CUT_FRAMES.E1[0] / FPS; // f379 (B34.0)
const T_HOLD = beatToFrame(36.2) / FPS; // f403 (B36.2)
const T_SWEEP = beatToFrame(38.4) / FPS; // f428 (B38.4)
const T_E2 = CUT_FRAMES.E2[0] / FPS; // f446 (B40.0)
const T_E2_ENTER = 444.5 / FPS; // Starts off-screen right (x >= 1080) as `中` clears top at f445
const T_LAND = 461 / FPS; // Smooth quartic arrival -> exact static hold f461..f479 (f479 == f000)

const T_PULSE_START = T_HOLD + 2 / FPS; // f405
const T_PULSE_PEAK_IN = T_HOLD + 11 / FPS; // f414
const T_PULSE_PEAK_OUT = T_SWEEP - 9 / FPS; // f419
const T_PULSE_END = T_SWEEP - 1 / FPS; // f427

const E1_CLIP_LEFT = STAGE_MIN_X - 2; // 478px clean clip right of column gap
const E2_CLIP_LEFT = LEFT_COLUMN_MAX_X; // 460px strict left-column protection

const SALES_COMP_PRIMARY = "NEWMAT 販売中";
const SALES_COMP_SECONDARY = "NEWMAT BOOTH";
const HERO_SPINE_NAME = "STROKE_022_runs9";

const INK: [number, number, number] = COLOR.inkRGB;
const ACCENT: [number, number, number] = COLOR.brandRGB;

const ENTER_VEC: readonly [number, number] = [0, 72];
const ENTER_DUR_SEC = 0.28;
const ENTER_TILT_DEG = 2.5;
const IN_ALPHA_DUR_SEC = 0.001;

const EXIT_VEC: readonly [number, number] = [40, -520];
// Tight cohesive upward sweep so BOOTH / 販売中 exit cleanly together (zero debris shatter).
const EXIT_CLEARANCE = 1.45;
const EXIT_TILT_DEG = 0;

const HERO_PULSE_SCALE = 0.04;
const HERO_HAIR_SEP_PX = 1.5;

interface StrokeMotion {
  rank: number;
  tiltSign: -1 | 1;
  enterStart: number;
  enterDur: number;
  exitStart: number;
  exitDur: number;
}

interface E1StrokeGroup {
  id: string;
  comp: CompSpec;
  poseT: number;
  inkStrokes: StrokeItem[];
  nonHeroStrokes: StrokeItem[];
  nonHeroOrigIndices: number[];
  heroStroke: StrokeItem | null;
  heroContours: ContourPath[];
  accentIndex: number;
  core: [number, number];
  baseScale: number;
  targetCenter: [number, number];
  motion: StrokeMotion[];
}

function measureUnionBBox(strokes: StrokeItem[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of strokes) {
    if (s.bbox[0] < x0) x0 = s.bbox[0];
    if (s.bbox[1] < y0) y0 = s.bbox[1];
    if (s.bbox[2] > x1) x1 = s.bbox[2];
    if (s.bbox[3] > y1) y1 = s.bbox[3];
  }
  return [x0, y0, x1, y1];
}

function parseStrokeOrderKey(name: string, isSales: boolean): number {
  const match = /^STROKE_(\d+)/.exec(name);
  const id = match ? Number.parseInt(match[1], 10) : 999;
  if (!isSales) {
    // BOOTH: B(0) -> O(1) -> O(2) -> T bar(3) -> T stem(4) -> H left(6) -> H bar(5) -> H right(7)
    if (id === 6) return 5;
    if (id === 5) return 6;
    return id;
  }
  // 販売中: 販(0..10) -> 売(11..19) -> 中 box (left 21, top 20, right 23, bottom 24) -> central red spine (22) last
  if (id === 21) return 20;
  if (id === 20) return 21;
  if (id === 23) return 22;
  if (id === 24) return 23;
  if (id === 22) return 24;
  return id;
}

interface GroupTiming {
  assembleDelaySec: number;
  assembleStaggerSec: number;
  assembleDurSec: number;
  sweepDelaySec: number;
  sweepStaggerSec: number;
  sweepDurSec: number;
}

function buildGroup(
  id: string,
  comp: CompSpec,
  strokes: StrokeItem[],
  poseT: number,
  orderedIndices: number[],
  accentIndex: number,
  targetBox: { cx: number; cy: number; maxW: number; maxH: number },
  timing: GroupTiming,
): E1StrokeGroup {
  const [x0, y0, x1, y1] = measureUnionBBox(strokes);
  const core: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const baseScale = Math.min(
    targetBox.maxW / Math.max(1, x1 - x0),
    targetBox.maxH / Math.max(1, y1 - y0),
  );

  const rankByStroke = Array.from({ length: strokes.length }, () => 0);
  orderedIndices.forEach((strokeIdx, seqRank) => {
    rankByStroke[strokeIdx] = seqRank;
  });

  const n = Math.max(1, strokes.length - 1);
  const motion: StrokeMotion[] = strokes.map((_s, i) => {
    const rank = rankByStroke[i];
    const frac = rank / n;
    return {
      rank,
      tiltSign: rank % 2 === 0 ? -1 : 1,
      enterStart: T_E1 + timing.assembleDelaySec + frac * timing.assembleStaggerSec,
      enterDur: timing.assembleDurSec,
      exitStart: T_SWEEP + timing.sweepDelaySec + frac * timing.sweepStaggerSec,
      exitDur: timing.sweepDurSec,
    };
  });

  const inkStrokes = tintedStrokes(strokes, (_s, i) =>
    i === accentIndex ? ACCENT : INK,
  );
  const nonHeroStrokes: StrokeItem[] = [];
  const nonHeroOrigIndices: number[] = [];
  inkStrokes.forEach((s, i) => {
    if (i !== accentIndex) {
      nonHeroStrokes.push(s);
      nonHeroOrigIndices.push(i);
    }
  });
  const heroStroke = accentIndex >= 0 ? inkStrokes[accentIndex] : null;
  const heroContours =
    accentIndex >= 0 ? strokeContours(comp, strokes[accentIndex], poseT) : [];

  return {
    id,
    comp,
    poseT,
    inkStrokes,
    nonHeroStrokes,
    nonHeroOrigIndices,
    heroStroke,
    heroContours,
    accentIndex,
    core,
    baseScale,
    targetCenter: [targetBox.cx, targetBox.cy],
    motion,
  };
}

function buildNewmatGroup(
  compName: string,
  targetBox: { cx: number; cy: number; maxW: number; maxH: number },
  useBrandAccent: boolean,
  timing: GroupTiming,
): E1StrokeGroup {
  if (!compByName(compName)) {
    throw new Error(`Required real Restro E1 comp missing from pv/generated: ${compName}`);
  }
  const { comp, strokes } = compStrokes(compName, {
    pattern: /^STROKE_/,
    poseT: 0.5,
  });
  if (!strokes.length) {
    throw new Error(`Required real Restro E1 comp has zero STROKE_* layers: ${compName}`);
  }

  // Strict character-by-character, stroke-by-stroke reading order
  const orderedIndices = strokes
    .map((_s, i) => i)
    .sort(
      (a, b) =>
        parseStrokeOrderKey(strokes[a].name, useBrandAccent) -
        parseStrokeOrderKey(strokes[b].name, useBrandAccent),
    );

  let accentIndex = -1;
  if (useBrandAccent) {
    accentIndex = strokes.findIndex((s) => s.name === HERO_SPINE_NAME);
    if (accentIndex < 0) {
      let bestScore = -Infinity;
      strokes.forEach((s, i) => {
        const w = s.bbox[2] - s.bbox[0];
        const h = s.bbox[3] - s.bbox[1];
        const score = h * 1.4 - w * 0.6 + s.center[0] * 0.18;
        if (score > bestScore) {
          bestScore = score;
          accentIndex = i;
        }
      });
    }
  }

  return buildGroup(
    compName,
    comp,
    strokes,
    0.5,
    orderedIndices,
    accentIndex,
    targetBox,
    timing,
  );
}

let cachedGroups: E1StrokeGroup[] | null = null;

function loadE1Groups(): E1StrokeGroup[] {
  if (cachedGroups) return cachedGroups;

  // Swiss editorial lockup aligned strictly to Left Column's `Restro / 筆画復元`
  // cap/baseline vertical band (y = 435..695, total 260px):
  //   BOOTH: y = 435..537 (h = 102px, w ≈ 407px, x = 564..970)
  //   16px clean air gap
  //   販売中: y = 553..695 (h = 142px, w ≈ 433px, x = 551..983)
  // Centered at screen cx = 767: left gutter >= 90px from x=460 (>= 48px),
  // right margin >= 96px from x=1080 (>= 54px).
  const boothGroup = buildNewmatGroup(
    SALES_COMP_SECONDARY,
    {
      cx: 767,
      cy: 486,
      maxW: 472,
      maxH: 102,
    },
    false,
    {
      assembleDelaySec: -1 / FPS,
      assembleStaggerSec: 0.16,
      assembleDurSec: ENTER_DUR_SEC,
      sweepDelaySec: 0.04,
      sweepStaggerSec: 0.08,
      sweepDurSec: 0.54,
    },
  );
  const salesGroup = buildNewmatGroup(
    SALES_COMP_PRIMARY,
    {
      cx: 767,
      cy: 624,
      maxW: 496,
      maxH: 142,
    },
    true,
    {
      assembleDelaySec: 0.06,
      assembleStaggerSec: 0.26,
      assembleDurSec: ENTER_DUR_SEC,
      sweepDelaySec: 0.1,
      sweepStaggerSec: 0.11,
      sweepDurSec: 0.54,
    },
  );

  cachedGroups = [boothGroup, salesGroup];
  return cachedGroups;
}

// The loop return must reproduce frame 0's stage pixels exactly. Frame 0 is
// painted by PvChromeBase with chromeBaseCtx, so E2 renders the same comp
// through the same context at t=0 — identical layer set, identical union
// fill grouping, identical rasterization. A HERO_GROUP-only filter would
// change which shape layers are consecutive and therefore how their fills
// merge, breaking pixel parity at the seam.
const heroReturnCtx = chromeBaseCtx;

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const e1Live = t >= T_E1 && t < T_E2;
  const e2Live = t >= T_E2_ENTER;

  if (!e1Live && !e2Live) return null;

  // Act E2 (f445..f479): continuous off-right whip-in from x >= 1080 (zero mid-screen
  // pop-in at f446!) -> unwrapped exact static hold f461..f479 (f479 == f000, diffPixels = 0).
  const renderE2 = () => {
    if (!e2Live) return null;
    if (t >= T_LAND) {
      return (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1080,
            height: 1080,
          }}
        >
          <CompView comp={masterComp()} ctx={heroReturnCtx} t={0} />
        </div>
      );
    }

    const u = clamp01((t - T_E2_ENTER) / (T_LAND - T_E2_ENTER));
    const rem = (1 - u) ** 4;
    const dx = 640 * rem;
    const scale = 1 + 0.04 * rem;

    return (
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1080,
          height: 1080,
          overflow: "hidden",
          clipPath: `inset(0 0 0 ${E2_CLIP_LEFT}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1080,
            height: 1080,
            transform: `translate(${dx.toFixed(2)}px, 0px) scale(${scale.toFixed(5)})`,
            transformOrigin: "780px 540px",
          }}
        >
          <CompView comp={masterComp()} ctx={heroReturnCtx} t={0} />
        </div>
      </div>
    );
  };

  if (!e1Live) return renderE2();

  // Act E1 (B34.0–40.0, f379..f445): solid closed-stroke calligraphic assembly,
  // seated hero-spine micro-pulse hold, and 100% opaque top-right whip-out.
  const groups = loadE1Groups();
  // Subtle monotonic forward settle locking cleanly to exact 1.00 by T_HOLD
  const push = 0.985 + 0.015 * easeOutCubic(seg(t, T_E1, T_HOLD));

  // Restrained center-anchored elastic emphasis pulse ONLY on `中`'s seated
  // brand-red vertical spine across Hold (f405..f427, peaking across Panel 17 @ f418).
  const pulseIn = easeOutCubic(seg(t, T_PULSE_START, T_PULSE_PEAK_IN));
  const pulseOut = easeInOutCubic(seg(t, T_PULSE_PEAK_OUT, T_PULSE_END));
  const pulse = clamp01(pulseIn * (1 - pulseOut));

  // Crisp 1.5px `#F5F5F5` hair-separation behind `中`'s red spine across the
  // horizontal box crossings while seated in Hold (zero outline during flight/exit).
  const hairIn = easeOutCubic(seg(t, T_HOLD - 1 / FPS, T_HOLD + 1 / FPS));
  const hairOut = easeInCubic(seg(t, T_SWEEP - 1 / FPS, T_SWEEP));
  const hairSep = clamp01(hairIn * (1 - hairOut));

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1080,
          height: 1080,
          overflow: "hidden",
          clipPath: `inset(0 0 0 ${E1_CLIP_LEFT}px)`,
          pointerEvents: "none",
        }}
      >
        {groups.map((group) => {
          const k = group.baseScale * push;
          const tx = group.targetCenter[0] - k * group.core[0];
          const ty = group.targetCenter[1] - k * group.core[1];
          const exitCompScale = EXIT_CLEARANCE / k;

          const strokeTransformFor = (origIdx: number): string | undefined => {
            const m = group.motion[origIdx];
            const rawIn = clamp01((t - m.enterStart) / m.enterDur);
            const remainIn = 1 - easeOutCubic(rawIn);
            const ax = ENTER_VEC[0] * remainIn;
            const ay = ENTER_VEC[1] * remainIn;

            const rawOut = clamp01((t - m.exitStart) / m.exitDur);
            const outEase = easeInCubic(rawOut);
            const ex = EXIT_VEC[0] * exitCompScale * outEase;
            const ey = EXIT_VEC[1] * exitCompScale * outEase;

            const rotDeg =
              m.tiltSign * ENTER_TILT_DEG * remainIn + EXIT_TILT_DEG * outEase;
            const scale =
              origIdx === group.accentIndex ? 1 + HERO_PULSE_SCALE * pulse : 1;

            const dx = ax + ex;
            const dy = ay + ey;
            if (
              Math.abs(dx) < 1e-4 &&
              Math.abs(dy) < 1e-4 &&
              Math.abs(rotDeg) < 1e-4 &&
              Math.abs(scale - 1) < 1e-5
            ) {
              return undefined;
            }

            const [cx, cy] = group.inkStrokes[origIdx].center;
            return `translate(${(dx + cx).toFixed(2)}px, ${(dy + cy).toFixed(2)}px) rotate(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(5)}) translate(${(-cx).toFixed(2)}px, ${(-cy).toFixed(2)}px)`;
          };

          const strokeOpacityFor = (origIdx: number): number => {
            const m = group.motion[origIdx];
            const inAlpha = clamp01((t - m.enterStart) / IN_ALPHA_DUR_SEC);
            const rawOut = clamp01((t - m.exitStart) / m.exitDur);
            return rawOut >= 1 ? 0 : inAlpha;
          };

          const heroTransform =
            group.accentIndex >= 0 ? strokeTransformFor(group.accentIndex) : undefined;
          const heroOpacity =
            group.accentIndex >= 0 ? strokeOpacityFor(group.accentIndex) : 0;

          return (
            <div
              key={group.id}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: group.comp.width,
                height: group.comp.height,
                transform: `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${k.toFixed(5)})`,
                transformOrigin: "0 0",
              }}
            >
              {/* Flat crisp #0A0A0A ink strokes (zero shadows, zero ghost outlines) */}
              <div style={{ position: "absolute", left: 0, top: 0, zIndex: 1 }}>
                <StrokeField
                  comp={group.comp}
                  strokes={group.nonHeroStrokes}
                  poseT={group.poseT}
                  strokeOpacity={(_s, idx) =>
                    strokeOpacityFor(group.nonHeroOrigIndices[idx])
                  }
                  strokeTransform={(_s, idx) =>
                    strokeTransformFor(group.nonHeroOrigIndices[idx])
                  }
                />
              </div>

              {/* Crisp 1.5px #F5F5F5 paper hair-separation behind `中`'s seated red spine
                  so horizontal box crossings read cleanly with zero protruding hollow outline */}
              {group.heroStroke && hairSep > 0.01 && heroOpacity > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: group.comp.width,
                    height: group.comp.height,
                    transform: heroTransform,
                    transformOrigin: "0 0",
                    zIndex: 3,
                    opacity: heroOpacity,
                  }}
                >
                  <svg
                    width={group.comp.width}
                    height={group.comp.height}
                    viewBox={`0 0 ${group.comp.width} ${group.comp.height}`}
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      overflow: "visible",
                    }}
                  >
                    {group.heroContours.map((cp, j) => (
                      <path
                        key={j}
                        d={cp.d}
                        transform={cp.matrix}
                        fill="none"
                        stroke={TOKENS.paper}
                        strokeWidth={((HERO_HAIR_SEP_PX * 2) / k) * hairSep}
                        strokeLinejoin="round"
                      />
                    ))}
                  </svg>
                </div>
              )}

              {/* Brand-red hero central vertical spine (`STROKE_022_runs9`),
                  cleanly seated inside `中` with center-anchored emphasis pulse */}
              {group.heroStroke && (
                <div style={{ position: "absolute", left: 0, top: 0, zIndex: 4 }}>
                  <StrokeField
                    comp={group.comp}
                    strokes={[group.heroStroke]}
                    poseT={group.poseT}
                    strokeOpacity={() => heroOpacity}
                    strokeTransform={() => heroTransform}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {renderE2()}
    </>
  );
};
