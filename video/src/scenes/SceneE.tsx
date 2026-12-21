import React from "react";
import { CompView, type RenderCtx } from "../ae/layer.tsx";
import { HERO_GROUP } from "../ae/masterPatch.ts";
import {
  type CompSpec,
  compByName,
  GENERATED_COMPS,
  GENERATED_FOOTAGE,
  masterComp,
  mattePairs,
} from "../ae/project.ts";
import { aepSettle } from "../design/easing.ts";
import { AE_RENDER_CAMERA } from "../design/rig.ts";
import {
  beatToFrame,
  CUT_FRAMES,
  clamp01,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  expoOut,
  FPS,
  seg,
} from "../design/timeScore.ts";
import { COLOR, TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";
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
//     Zero fallback glyphs, zero SVG mocks, zero URL/Web UI chrome.
//       1. Orderly Brush-Axis Assembly (B34.0–36.2, Panel 16 @ B34.8):
//          Rest-position cobalt blueprint contours establish the visual target;
//          each real closed stroke glides cleanly into place strictly along its
//          own dominant axis (vertical strokes descend, horizontal strokes glide
//          from right) in reading order (B->O->O->T->H / 販->売->中) with zero
//          chaotic rotation or collision.
//       2. Living Stroke Relief Hold (B36.2–38.4, Panel 17 @ B37.5):
//          Monumental, balanced `BOOTH / 販売中` lockup stays 100% readable while
//          Restro's independent closed strokes visibly separate in relief:
//          `中`'s brand-red central vertical spine lifts authoritatively forward
//          and secondary structural strokes breathe gently along their own axes,
//          exposing the cobalt closed-contour registration underneath.
//       3. Orderly Reading-Order Sweep-Out (B38.4–40.0):
//          Strokes glide out cleanly along their own axes before f446.
//
//   Act E2 (B40.0–43.0, f446..f479):
//     100% thumbnail loop return using exact HERO_GROUP from masterComp() at
//     t = 0 through AE_RENDER_CAMERA:
//       - B40.0–41.2 (f446..f458): crisp expoOut arrival.
//       - B41.2–43.0 (f459..f479): exact static hold -> f479 matches f000
//         pixel-for-pixel (diffPixels = 0).

const T_E1 = CUT_FRAMES.E1[0] / FPS; // f379 (B34.0)
const T_HOLD = beatToFrame(36.2) / FPS; // f403 (B36.2)
const T_SWEEP = beatToFrame(38.4) / FPS; // f428 (B38.4)
const T_E2 = CUT_FRAMES.E2[0] / FPS; // f446 (B40.0)
const T_LAND = beatToFrame(41.2) / FPS; // f459 (B41.2)

const STAGE_WIDTH = 1080 - STAGE_MIN_X; // 600px right stage (x = 480..1080)

const SALES_COMP_PRIMARY = "NEWMAT 販売中";
const SALES_COMP_SECONDARY = "NEWMAT BOOTH";

const INK: [number, number, number] = COLOR.inkRGB;
const ACCENT: [number, number, number] = COLOR.brandRGB;

interface StrokeMotion {
  rank: number;
  /** Clean brush-axis entry vector [dx, dy] in comp px (vertical->from top, horizontal->from right). */
  enterVec: [number, number];
  /** Clean brush-axis exit vector [dx, dy] in comp px. */
  exitVec: [number, number];
  /** Disciplined relief offset during Hold [dx, dy] in comp px (proves independent closed strokes). */
  reliefVec: [number, number];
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
  contours: ContourPath[][];
  accentIndex: number;
  secondaryIndices: Set<number>;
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

function buildGroup(
  id: string,
  comp: CompSpec,
  strokes: StrokeItem[],
  poseT: number,
  orderedIndices: number[],
  accentIndex: number,
  secondaryIndices: Set<number>,
  targetBox: { cx: number; cy: number; maxW: number; maxH: number },
  assembleDelaySec: number,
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
  const assembleSpan = T_HOLD - T_E1 - assembleDelaySec;
  const assembleLead = 1.5 / FPS;
  const assembleStagger = assembleSpan * 0.56;
  const assembleDur = assembleSpan * 0.42;

  const sweepSpan = T_E2 - T_SWEEP;
  const sweepStagger = sweepSpan * 0.48;
  const sweepDur = sweepSpan * 0.44;

  const motion: StrokeMotion[] = strokes.map((s, i) => {
    const rank = rankByStroke[i];
    const frac = rank / n;
    const w = s.bbox[2] - s.bbox[0];
    const h = s.bbox[3] - s.bbox[1];
    const isVertical = h >= w * 1.15;
    const isHero = i === accentIndex;
    const isSecondary = secondaryIndices.has(i);

    // Orderly vertical-lane entry (zero horizontal cross-character collisions):
    // vertical strokes descend cleanly from above; horizontal strokes rise cleanly
    // from below into their exact blueprint target contours in reading order.
    const enterVec: [number, number] = isVertical
      ? [0, -(112 + (rank % 3) * 14)]
      : [0, 96 + (rank % 3) * 14];

    const exitVec: [number, number] = isVertical
      ? [0, -(250 + rank * 10)]
      : [290 + rank * 12, -40];

    // Disciplined relief separation during Hold: hero red vertical lifts boldly;
    // subtle micro-steps expose the cobalt closed-contour registration underneath
    // while keeping BOOTH / 販売中 razor-sharp and readable.
    let reliefVec: [number, number] = [0, 0];
    if (isHero) {
      reliefVec = [0, -46];
    } else if (isSecondary) {
      reliefVec = isVertical ? [0, -16] : [0, -12];
    } else if (rank % 4 === 0) {
      reliefVec = isVertical ? [0, 8] : [0, 8];
    }

    return {
      rank,
      enterVec,
      exitVec,
      reliefVec,
      enterStart: T_E1 + assembleDelaySec - assembleLead + frac * assembleStagger,
      enterDur: assembleDur,
      exitStart: T_SWEEP + frac * sweepStagger,
      exitDur: sweepDur,
    };
  });

  const contours = strokes.map((s) => strokeContours(comp, s, poseT));
  const inkStrokes = tintedStrokes(strokes, (_s, i) => {
    if (i === accentIndex) return ACCENT;
    return INK;
  });

  return {
    id,
    comp,
    poseT,
    inkStrokes,
    contours,
    accentIndex,
    secondaryIndices,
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
  assembleDelaySec: number,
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

  // Strict reading order: character column (left -> right), then top -> bottom within char
  const orderedIndices = strokes
    .map((_s, i) => i)
    .sort((a, b) => {
      const sa = strokes[a].center;
      const sb = strokes[b].center;
      const colA = Math.floor(sa[0] / 180);
      const colB = Math.floor(sb[0] / 180);
      if (colA !== colB) return colA - colB;
      return sa[1] - sb[1] || sa[0] - sb[0];
    });

  let accentIndex = -1;
  const secondaryIndices = new Set<number>();

  if (useBrandAccent) {
    // Primary focal stroke: tall central vertical spine of 「中」 (rightmost tall vertical)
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
    // Pick the top vertical spine of 「売」 (STROKE_012_runs6) for subtle relief lift
    const uriTopVert = strokes.findIndex((s) => s.name === "STROKE_012_runs6");
    if (uriTopVert >= 0 && uriTopVert !== accentIndex) secondaryIndices.add(uriTopVert);
  } else {
    // In BOOTH, give the T crossbar subtle cobalt registration relief on hold
    const tBar = strokes.findIndex((s) => s.name === "STROKE_003_runs5");
    if (tBar >= 0) secondaryIndices.add(tBar);
  }

  return buildGroup(
    compName,
    comp,
    strokes,
    0.5,
    orderedIndices,
    accentIndex,
    secondaryIndices,
    targetBox,
    assembleDelaySec,
  );
}

let cachedGroups: E1StrokeGroup[] | null = null;

function loadE1Groups(): E1StrokeGroup[] {
  if (cachedGroups) return cachedGroups;

  // Monumental, well-balanced editorial lockup filling x=505..1055, y=310..760
  // in direct visual harmony with the Left Column (Ae + Restro + 筆画復元 + Heading).
  const boothGroup = buildNewmatGroup(
    SALES_COMP_SECONDARY,
    {
      cx: STAGE_WIDTH / 2,
      cy: 395,
      maxW: 528,
      maxH: 165,
    },
    false,
    0,
  );
  const salesGroup = buildNewmatGroup(
    SALES_COMP_PRIMARY,
    {
      cx: STAGE_WIDTH / 2,
      cy: 630,
      maxW: 552,
      maxH: 225,
    },
    true,
    0.16,
  );

  cachedGroups = [boothGroup, salesGroup];
  return cachedGroups;
}

const heroReturnCtx: RenderCtx = {
  comps: GENERATED_COMPS,
  footage: GENERATED_FOOTAGE,
  camera: AE_RENDER_CAMERA,
  matteMap: mattePairs(),
  layerFilter: (c, layer) => c.name === "master" && HERO_GROUP.has(layer.index),
};

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const e1Live = t >= T_E1 && t < T_E2;
  const e2Live = t >= T_E2;

  if (!e1Live && !e2Live) return null;

  // Act E1 (B34.0–40.0, f379..f445): orderly real-Restro stroke assembly + living relief hold.
  if (e1Live) {
    const groups = loadE1Groups();
    // Subtle monotonic forward scale breath through Hold
    const push = 1 + 0.045 * easeOutCubic(seg(t, T_E1, T_SWEEP));

    // Smooth single-arc living relief envelope across Readable Hold (B36.2..38.4),
    // peaking cleanly across Panel 17 (B37.5 = f418) so independent closed strokes
    // and blueprint registration contours read unmistakably.
    const reliefIn = easeOutCubic(seg(t, T_HOLD - 0.05, T_HOLD + 0.45));
    const reliefOut = easeInOutCubic(seg(t, T_SWEEP - 0.35, T_SWEEP));
    const relief = clamp01(reliefIn * (1 - reliefOut));

    // Blueprint registration contours appear immediately at E1 start (guiding the eye
    // during orderly assembly on Panel 16) and fade cleanly as sweep-out begins.
    const guideIn = easeOutCubic(seg(t, T_E1, T_E1 + 0.2));
    const guideOut = 1 - easeInCubic(seg(t, T_SWEEP, T_SWEEP + 0.35));
    const guideAlpha = guideIn * guideOut;

    return (
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <div
          style={{
            position: "absolute",
            left: STAGE_MIN_X,
            top: 0,
            width: STAGE_WIDTH,
            height: 1080,
            overflow: "hidden",
          }}
        >
          {groups.map((group) => {
            const k = group.baseScale * push;
            const tx = group.targetCenter[0] - k * group.core[0];
            const ty = group.targetCenter[1] - k * group.core[1];

            const strokeTransform = (_s: StrokeItem, i: number): string => {
              const m = group.motion[i];
              const rawIn = clamp01((t - m.enterStart) / m.enterDur);
              const settle = aepSettle(rawIn, {
                anticipate: 0.06,
                pullback: 0.025,
                overshoot: 0.025,
              });
              const remainIn = 1 - settle;
              const ax = m.enterVec[0] * remainIn;
              const ay = m.enterVec[1] * remainIn;

              const rx = m.reliefVec[0] * relief;
              const ry = m.reliefVec[1] * relief;

              const rawOut = clamp01((t - m.exitStart) / m.exitDur);
              const outEase = easeInCubic(rawOut);
              const ex = m.exitVec[0] * outEase;
              const ey = m.exitVec[1] * outEase;

              return `translate(${(ax + rx + ex).toFixed(2)}px, ${(ay + ry + ey).toFixed(2)}px)`;
            };

            const strokeOpacity = (_s: StrokeItem, i: number): number => {
              const m = group.motion[i];
              const inAlpha = clamp01((t - m.enterStart) / 0.08);
              const rawOut = clamp01((t - m.exitStart) / m.exitDur);
              const outAlpha = 1 - clamp01((rawOut - 0.65) / 0.35);
              return inAlpha * outAlpha;
            };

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
                {/* Real Restro rest-position closed blueprint contours: gives visual order
                    during assembly (Panel 16) and exposes closed-stroke geometry under
                    relief lift (Panel 17). */}
                {guideAlpha > 0.01 && (
                  <svg
                    width={group.comp.width}
                    height={group.comp.height}
                    viewBox={`0 0 ${group.comp.width} ${group.comp.height}`}
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      overflow: "visible",
                      opacity: guideAlpha,
                    }}
                  >
                    {group.contours.map((paths, i) => {
                      const isAccent = i === group.accentIndex;
                      const strokeColor = isAccent
                        ? TOKENS.accent
                        : TOKENS.secondary;
                      const op = isAccent ? 0.55 : 0.28;
                      return (
                        <g key={i} opacity={op}>
                          {paths.map((cp, j) => (
                            <path
                              key={j}
                              d={cp.d}
                              transform={cp.matrix}
                              fill={isAccent ? TOKENS.accent : "none"}
                              fillOpacity={isAccent ? 0.12 : 0}
                              stroke={strokeColor}
                              strokeWidth={isAccent ? 4.2 : 2.8}
                              strokeLinejoin="round"
                            />
                          ))}
                        </g>
                      );
                    })}
                  </svg>
                )}

                {/* Paper halo behind lifted strokes during Hold relief so every crossing
                    between independent closed strokes reads razor-sharp */}
                {relief > 0.02 && (
                  <svg
                    width={group.comp.width}
                    height={group.comp.height}
                    viewBox={`0 0 ${group.comp.width} ${group.comp.height}`}
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      overflow: "visible",
                      zIndex: 1,
                    }}
                  >
                    {group.contours.map((paths, i) => {
                      const m = group.motion[i];
                      if (
                        Math.abs(m.reliefVec[0]) < 1 &&
                        Math.abs(m.reliefVec[1]) < 1
                      ) {
                        return null;
                      }
                      const rx = m.reliefVec[0] * relief;
                      const ry = m.reliefVec[1] * relief;
                      return (
                        <g
                          key={i}
                          transform={`translate(${rx.toFixed(2)}, ${ry.toFixed(2)})`}
                        >
                          {paths.map((cp, j) => (
                            <path
                              key={j}
                              d={cp.d}
                              transform={cp.matrix}
                              fill="none"
                              stroke={TOKENS.paper}
                              strokeWidth={8.5 * relief}
                              strokeLinejoin="round"
                            />
                          ))}
                        </g>
                      );
                    })}
                  </svg>
                )}

                {/* Real Restro closed filled strokes */}
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    zIndex: 2,
                    filter:
                      relief > 0.02
                        ? `drop-shadow(0px ${(8 * relief).toFixed(1)}px ${(14 * relief).toFixed(1)}px rgba(10, 10, 10, ${(0.18 * relief).toFixed(3)}))`
                        : undefined,
                  }}
                >
                  <StrokeField
                    comp={group.comp}
                    strokes={group.inkStrokes}
                    poseT={group.poseT}
                    zIndex={(_s, i) =>
                      i === group.accentIndex
                        ? 10
                        : group.secondaryIndices.has(i)
                          ? 5
                          : 1
                    }
                    strokeOpacity={strokeOpacity}
                    strokeTransform={strokeTransform}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Act E2 (B40.0–43.0, f446..f479): 100% thumbnail loop return (samune-v1-master.png).
  // B41.2–43.0 (f459..f479): exact static hold with ZERO transform/opacity wrapper
  // differences so f479 matches f000 pixel-for-pixel (diffPixels = 0).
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

  const p = expoOut(clamp01((t - T_E2) / (T_LAND - T_E2)));
  const dx = 90 * (1 - p);
  const dy = 56 * (1 - p);
  const scale = 1 + 0.04 * (1 - p);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 1080,
        height: 1080,
        transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${scale.toFixed(5)})`,
        transformOrigin: "780px 540px",
      }}
    >
      <CompView comp={masterComp()} ctx={heroReturnCtx} t={0} />
    </div>
  );
};
