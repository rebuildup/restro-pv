import React from "react";
import { COLOR } from "../design/tokens.ts";
import {
  compStrokes,
  StrokeField,
  tintedStrokes,
} from "./glyph.tsx";
import type { StrokeItem } from "./glyph.tsx";
import { aepSettle } from "../design/easing.ts";
import {
  CUT_FRAMES,
  FPS,
  beatToFrame,
  clamp01,
  easeInCubic,
  easeOutCubic,
  expoOut,
  seg,
} from "../design/timeScore.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";
import { CompView, type RenderCtx } from "../ae/layer.tsx";
import {
  GENERATED_COMPS,
  GENERATED_FOOTAGE,
  compByName,
  masterComp,
  mattePairs,
} from "../ae/project.ts";
import type { CompSpec } from "../ae/project.ts";
import { HERO_GROUP } from "../ae/masterPatch.ts";
import { AE_RENDER_CAMERA } from "../design/rig.ts";

// Scene E [B34.0–43.0, f379..f479] — real Restro sales lockup & 100% thumbnail loop return.
//
// Two acts on the unified 43-beat / 129.2 BPM SSOT timebase:
//
//   Act E1 (B34.0–40.0, f379..f445):
//     Solo hero on the right stage driven exclusively by real AE + Ae_Restro
//     Decompose outputs:
//       - "NEWMAT BOOTH" (8 real Restro closed filled strokes)
//       - "NEWMAT 販売中" (25 real Restro closed filled strokes)
//     Zero fallback glyphs, zero SVG/rectangle mocks, zero URL/Web chrome.
//     Three beats inside B34.0–40.0:
//       1. Assemble (B34.0–36.2): immediate launch, reading-order stagger via aepSettle.
//       2. Readable Hold (B36.2–38.4): crisp typographic lockup ("BOOTH" above "販売中")
//          with gentle monotonic push and a single non-periodic accent lift.
//       3. Per-Stroke Sweep-Out (B38.4–40.0): strokes exit along their own outward
//          directions in reading order, completing before f446 for a spotless stage.
//
//   Act E2 (B40.0–43.0, f446..f479):
//     100% thumbnail loop return using the exact confirmed HERO_GROUP from masterComp()
//     at t = 0 through AE_RENDER_CAMERA:
//       - B40.0–41.2 (f446..f459): single-body authoritative arrival (expoOut).
//       - B41.2–43.0 (f460..f479): exact static hold with zero transform/opacity/clip
//         wrapper differences so f479 matches f000 pixel-for-pixel (diffPixels = 0).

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
  /** dense 0-based writing / reading order index */
  rank: number;
  /** unit vector from group core toward this stroke */
  dir: [number, number];
  /** proximity to the accent stroke (0..1) */
  near: number;
  /** assemble window strictly inside [T_E1 - lead, T_HOLD) */
  enterStart: number;
  enterDur: number;
  /** sweep-out window strictly inside [T_SWEEP, T_E2) */
  exitStart: number;
  exitDur: number;
}

interface E1StrokeGroup {
  id: string;
  comp: CompSpec;
  poseT: number;
  inkStrokes: StrokeItem[];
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

function buildGroup(
  id: string,
  comp: CompSpec,
  strokes: StrokeItem[],
  poseT: number,
  orderedIndices: number[],
  accentIndex: number,
  targetBox: { cx: number; cy: number; maxW: number; maxH: number },
): E1StrokeGroup {
  const [x0, y0, x1, y1] = measureUnionBBox(strokes);
  const core: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const baseScale = Math.min(
    targetBox.maxW / Math.max(1, x1 - x0),
    targetBox.maxH / Math.max(1, y1 - y0),
  );
  const accentCenter = strokes[accentIndex].center;

  const rankByStroke = new Array<number>(strokes.length).fill(0);
  orderedIndices.forEach((strokeIdx, seqRank) => {
    rankByStroke[strokeIdx] = seqRank;
  });

  const n = Math.max(1, strokes.length - 1);
  const assembleSpan = T_HOLD - T_E1;
  // Slight lead on stroke 0 ensures visible motion on the very first E1 frame (f379)
  // while the last stroke finishes settling before T_HOLD.
  const assembleLead = 1.5 / FPS;
  const assembleStagger = assembleSpan * 0.44;
  const assembleDur = assembleSpan * 0.54;

  const sweepSpan = T_E2 - T_SWEEP;
  // Every stroke completes exit by T_SWEEP + 0.92 * sweepSpan (< f445/24 < T_E2)
  // so zero strokes linger past f445 when E2 lands on the stage.
  const sweepStagger = sweepSpan * 0.46;
  const sweepDur = sweepSpan * 0.46;

  const motion: StrokeMotion[] = strokes.map((s, i) => {
    const rank = rankByStroke[i];
    const frac = rank / n;
    const dx = s.center[0] - core[0];
    const dy = s.center[1] - core[1];
    const len = Math.hypot(dx, dy);
    const dir: [number, number] = len > 40 ? [dx / len, dy / len] : [0, -1];
    const near = Math.exp(
      -Math.hypot(s.center[0] - accentCenter[0], s.center[1] - accentCenter[1]) / 240,
    );
    return {
      rank,
      dir,
      near,
      enterStart: T_E1 - assembleLead + frac * assembleStagger,
      enterDur: assembleDur,
      exitStart: T_SWEEP + frac * sweepStagger,
      exitDur: sweepDur,
    };
  });

  return {
    id,
    comp,
    poseT,
    inkStrokes: tintedStrokes(strokes, (_s, i) => (i === accentIndex ? ACCENT : INK)),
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

  const orderedIndices = strokes
    .map((_s, i) => i)
    .sort((a, b) => {
      const sa = strokes[a].center;
      const sb = strokes[b].center;
      return sa[0] * 0.85 + sa[1] * 0.15 - (sb[0] * 0.85 + sb[1] * 0.15);
    });

  // For the primary Japanese sales word ("販売中"), accent the tall central vertical
  // spine of "中" (rightmost tall vertical stroke); for "BOOTH", keep pure ink so the
  // lockup carries one restrained brand-red focal point.
  let accentIndex = -1;
  if (useBrandAccent) {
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

  const group = buildGroup(
    compName,
    comp,
    strokes,
    0.5,
    orderedIndices,
    accentIndex >= 0 ? accentIndex : 0,
    targetBox,
  );
  if (!useBrandAccent) {
    return {
      ...group,
      accentIndex: -1,
      inkStrokes: tintedStrokes(strokes, () => INK),
    };
  }
  return group;
}

let cachedGroups: E1StrokeGroup[] | null = null;

function loadE1Groups(): E1StrokeGroup[] {
  if (cachedGroups) return cachedGroups;

  const boothGroup = buildNewmatGroup(
    SALES_COMP_SECONDARY,
    {
      cx: STAGE_WIDTH / 2,
      cy: 430,
      maxW: 432,
      maxH: 138,
    },
    false,
  );
  const salesGroup = buildNewmatGroup(
    SALES_COMP_PRIMARY,
    {
      cx: STAGE_WIDTH / 2,
      cy: 615,
      maxW: 484,
      maxH: 190,
    },
    true,
  );

  cachedGroups = [boothGroup, salesGroup];
  return cachedGroups;
}

/**
 * Render context for Act E2: renders ONLY the confirmed A1 HERO_GROUP from
 * masterComp() through AE_RENDER_CAMERA at t = 0 — the exact same layers and
 * projection that PvChromeBase renders at f000 (samune-v1-master.png).
 */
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

  // Act E1 (B34.0–40.0, f379..f445): real Restro closed strokes on the right stage.
  if (e1Live) {
    const groups = loadE1Groups();
    // Gentle monotonic camera push across Assemble + Hold (no periodic wobble).
    const push = 1 + 0.055 * easeOutCubic(seg(t, T_E1, T_SWEEP));
    // Single non-periodic spine lift during Readable Hold (B36.2–38.4),
    // cleanly settled back to 0 before Per-Stroke Sweep-Out begins at B38.4.
    const liftUp = easeOutCubic(seg(t, T_HOLD + 0.08, T_HOLD + 0.42));
    const liftDown = easeOutCubic(seg(t, T_HOLD + 0.5, T_HOLD + 0.86));
    const spineLift = 34 * (liftUp - liftDown);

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

            const strokeTransform = (s: StrokeItem, i: number): string => {
              const m = group.motion[i];
              const rawIn = clamp01((t - m.enterStart) / m.enterDur);
              const settle = aepSettle(rawIn, {
                anticipate: 0.1,
                pullback: 0.04,
                overshoot: 0.035,
              });
              const remainIn = 1 - settle;
              const enterDist = 140 + (m.rank % 3) * 32;
              const ax = m.dir[0] * enterDist * remainIn;
              const ay = m.dir[1] * enterDist * remainIn + 36 * remainIn;
              const arot = (m.rank % 2 === 0 ? -1 : 1) * (4.5 + (m.rank % 3) * 1.8) * remainIn;

              const isAccent = i === group.accentIndex;
              const ownY = isAccent ? -spineLift : 0.14 * spineLift * m.near;
              const tiltA = isAccent ? (spineLift / 34) * 1.8 : 0;

              const rawOut = clamp01((t - m.exitStart) / m.exitDur);
              const outEase = easeInCubic(rawOut);
              const sweepDist = 180 + m.rank * 14;
              const ex = m.dir[0] * sweepDist * outEase;
              const ey = m.dir[1] * sweepDist * outEase - (110 + m.rank * 9) * outEase;
              const erot = (m.rank % 2 === 0 ? 1 : -1) * (6 + m.rank * 0.65) * outEase;

              const [cx, cy] = s.center;
              return (
                `translate(${(ax + ex).toFixed(2)}px,${(ay + ey + ownY).toFixed(2)}px)` +
                ` translate(${cx}px,${cy}px) rotate(${(arot + tiltA + erot).toFixed(3)}deg)` +
                ` translate(${-cx}px,${-cy}px)`
              );
            };

            const strokeOpacity = (_s: StrokeItem, i: number): number => {
              const m = group.motion[i];
              const inAlpha = clamp01((t - m.enterStart) / 0.075);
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
                <StrokeField
                  comp={group.comp}
                  strokes={group.inkStrokes}
                  poseT={group.poseT}
                  zIndex={(_s, i) => (i === group.accentIndex ? 1 : 0)}
                  strokeOpacity={strokeOpacity}
                  strokeTransform={strokeTransform}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Act E2 (B40.0–43.0, f446..f479): 100% thumbnail loop return (samune-v1-master.png).
  // B41.2–43.0 (t >= T_LAND, f459..f479): exact static hold with ZERO transform,
  // ZERO opacity wrapper, ZERO overflow difference, ZERO band divs -> diffPixels = 0 vs f000.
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

  // B40.0–41.2 (f446..f458): crisp single-body landing into the exact thumbnail pose.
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
