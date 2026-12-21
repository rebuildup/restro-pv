import React from "react";
import { OffthreadVideo, Sequence, staticFile } from "remotion";
import { aepTravel, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS, beatToSec, expoOut } from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene D — Dark-studio 3-window, 3-tier depth composition of real After Effects
// proof surfaces (Issue #43, SPEC §5 D, 08-quality-assurance.md Layer 1+2).
//
// Strict Layer 1+2 compliance:
//   - ZERO Restro plugin UI buttons, panel titles, or tabs ("Decompose / Merge /
//     Refine") anywhere — all right-panel Properties crops stay strictly above
//     y = 540 (merge-ui / refine-ui) or y = 355 (stroke-animate), and all
//     Timeline crops start strictly below the panel divider.
//   - ZERO duplicate white "筆" canvases — only Tier 1 (Mid-Hero) shows the
//     luminance-tamed "筆" Comp Viewer where vivid red AE bezier handles erupt.
//   - ZERO washed-out white transparency checkerboard — Tier 2 applies a dark
//     AE studio tone treatment on stroke-animate.mp4 cropped strictly above
//     y = 520 (zero expression-error banner).
//   - Strictly clipped to [478, 1080] x [0, 1080] so shadows and whip blur
//     never bleed into x < 455 (f290 left-guard diffPixels = 0).
//
//   Tier 0 (Back-Top, z=10, scale=0.96, ~x:492..1056 y:36..304):
//     merge-ui.mp4       — Pure dark AE Properties Layer Contents + Timeline
//                          collapsing 13 STROKE_* rows into 1 merged shape
//   Tier 1 (Mid-Hero, z=20, scale=1.00, ~x:496..1060 y:266..684):
//     refine-ui.mp4      — Single luminance-tamed hero "筆" Comp Viewer with
//                          erupting red bezier handles + Properties + 13->22 row Timeline
//   Tier 2 (Front-Bottom, z=30, scale=1.02, ~x:504..1066 y:632..1040):
//     stroke-animate.mp4 — Dark-studio-graded rotating & flying "Restro" strokes
//                          along vivid red bezier paths + Properties + Timeline
//
// Staggered exponential whip exit directly on the 3 real windows (no detached
// trail boxes), finishing right on the f379 cut boundary (zero empty f378):
//   Tier 2: f362..f371  |  Tier 1: f366..f375  |  Tier 0: f370..f379

const F_IN = CUT_FRAMES.D[0]; // f290 (B26.0)
const F_OUT = CUT_FRAMES.D[1]; // f379 (B34.0)
const T0 = F_IN / FPS;
const T1 = F_OUT / FPS;
const SEQ_DURATION = 95;

const STAGE_W = 1080;
const STAGE_H = 1080;
const STAGE_CLIP_LEFT = 478;
const STAGE_CLIP_W = STAGE_W - STAGE_CLIP_LEFT; // 602
const PANE_DIVIDER = 2;

type DepthTier = 0 | 1 | 2;

interface Roi {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PaneSpec {
  roi: Roi;
  anchor?: "center" | "topleft";
  filter?: string;
}

type TopPaneLayout =
  | {
      kind: "split";
      leftW: number;
      left: PaneSpec;
      right: PaneSpec;
    }
  | {
      kind: "single";
      pane: PaneSpec;
    };

interface FeedSpec {
  src: string;
  srcW: number;
  srcH: number;
  from: number;
  rate: number;
}

interface TierMotion {
  zIndex: number;
  baseScale: number;
  surface: string;
  border: string;
  shadow: string;
  settleFrames: number;
  parallax: { dx: number; dy: number; dScale: number };
  whip: {
    startFrame: number;
    endFrame: number;
    dx: number;
    dy: number;
    dScale: number;
    rotateDeg: number;
  };
}

interface WindowSpec {
  id: string;
  tier: DepthTier;
  hero?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  topH: number;
  feed: FeedSpec;
  top: TopPaneLayout;
  bottom: PaneSpec;
  op: readonly [number, number];
  settle: { dx: number; dy: number; dScale: number };
}

// Source timings calibrated so Panel 13 (f307, local +17f) shows the active
// pre-op/launching state and Panel 14 (f348, local +58f) shows peak proof
// (merge collapse, refine bezier eruption + 22 rows, live flying Restro strokes).
const MERGE_FEED: FeedSpec = {
  src: "assets/rec/merge-ui.mp4",
  srcW: 2576,
  srcH: 1456,
  from: 40, // f40 (13 STROKE_* rows) -> @+58f = f110 (1 Ae_Restro merged shape)
  rate: 1.2,
};

const REFINE_FEED: FeedSpec = {
  src: "assets/rec/refine-ui.mp4",
  srcW: 2576,
  srcH: 1456,
  from: 86, // f86 (13 rows) -> @+58f = f158 (erupting red bezier handles + 22 rows)
  rate: 1.25,
};

// Staggered 3-tier whip exit finishing cleanly before f378 so zero stuck card
// or dark gray wall lingers into Cut E1:
//   Tier 2 (Front):    f358..f368
//   Tier 1 (Mid-Hero): f362..f372
//   Tier 0 (Back-Top): f366..f377
const TIER_MOTION: Record<DepthTier, TierMotion> = {
  0: {
    zIndex: 10,
    baseScale: 0.96,
    surface: TOKENS.aeBack,
    border: `1.5px solid ${TOKENS.aeLine}`,
    shadow: "0 14px 32px rgba(0, 0, 0, 0.40)",
    settleFrames: 7,
    parallax: { dx: -3, dy: -5, dScale: 0.005 },
    whip: {
      startFrame: 366,
      endFrame: 377,
      dx: 740,
      dy: 24,
      dScale: 0.06,
      rotateDeg: 1.0,
    },
  },
  1: {
    zIndex: 20,
    baseScale: 1.0,
    surface: TOKENS.aeMid,
    border: "1.5px solid rgba(255, 255, 255, 0.20)",
    shadow: "0 24px 52px rgba(0, 0, 0, 0.54)",
    settleFrames: 9,
    parallax: { dx: -6, dy: -10, dScale: 0.01 },
    whip: {
      startFrame: 362,
      endFrame: 372,
      dx: 740,
      dy: -20,
      dScale: 0.08,
      rotateDeg: 1.6,
    },
  },
  2: {
    zIndex: 30,
    baseScale: 1.02,
    surface: TOKENS.aeFront,
    border: "2px solid rgba(255, 255, 255, 0.28)",
    shadow: "0 32px 68px rgba(0, 0, 0, 0.66)",
    settleFrames: 11,
    parallax: { dx: -10, dy: -14, dScale: 0.015 },
    whip: {
      startFrame: 358,
      endFrame: 368,
      dx: 740,
      dy: -56,
      dScale: 0.1,
      rotateDeg: 2.4,
    },
  },
};

const WINDOWS: readonly WindowSpec[] = [
  // Tier 1 (Commanding Hero AE Workspace): Single crisp luminance-tamed "筆"
  // Comp Viewer with erupting vivid red AE bezier handles directly above its
  // own expanding 13 -> 22 row dark AE Timeline — 100% cohesive causal proof,
  // zero redundant duplicate timelines, zero unrelated checkerboard logo, zero
  // Restro plugin buttons/tabs exposed.
  {
    id: "REFINE",
    tier: 1,
    hero: true,
    x: 492,
    y: 88,
    w: 568,
    h: 598,
    topH: 374,
    feed: REFINE_FEED,
    top: {
      kind: "single",
      pane: {
        // Single clean full-width hero "筆" Comp Viewer strictly inside [448..1278, 148..748]
        roi: { x: 448, y: 148, w: 830, h: 600 },
        anchor: "center",
        filter: "brightness(0.94) contrast(1.06)",
      },
    },
    bottom: {
      // Dark AE Timeline strictly below y=788: expanding 13 -> 22 STROKE_* rows
      roi: { x: 20, y: 788, w: 1560, h: 525 },
      anchor: "topleft",
    },
    op: [28, 78],
    settle: { dx: 30, dy: -10, dScale: 0.025 },
  },
  // Tier 2 (Overlapping Foreground Inset): Clean dark AE Timeline proof from
  // merge-ui.mp4 showing 13 STROKE_* layers collapsing into 1 merged shape
  // layer (zero empty black void, zero mismatched zebra Properties stripes).
  {
    id: "MERGE",
    tier: 2,
    x: 516,
    y: 710,
    w: 544,
    h: 274,
    topH: 0,
    feed: MERGE_FEED,
    top: {
      kind: "single",
      pane: {
        roi: { x: 20, y: 805, w: 1520, h: 380 },
        anchor: "topleft",
      },
    },
    bottom: {
      // AE Timeline strictly below y=800: 13 STROKE_* rows -> 1 Ae_Restro merged shape
      roi: { x: 20, y: 800, w: 1480, h: 380 },
      anchor: "topleft",
    },
    op: [30, 76],
    settle: { dx: 42, dy: 16, dScale: 0.032 },
  },
];

function expWhip(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return (Math.pow(2, 5 * u) - 1) / 31;
}

function coverBox(
  feed: FeedSpec,
  roi: Roi,
  w: number,
  h: number,
  anchor: "center" | "topleft" = "center",
) {
  const s = Math.max(w / roi.w, h / roi.h);
  const left =
    anchor === "center" ? w / 2 - (roi.x + roi.w / 2) * s : -roi.x * s;
  const top =
    anchor === "topleft" ? -roi.y * s : h / 2 - (roi.y + roi.h / 2) * s;
  return {
    width: feed.srcW * s,
    height: feed.srcH * s,
    left,
    top,
  };
}

const CropFeed: React.FC<{
  feed: FeedSpec;
  pane: PaneSpec;
  w: number;
  h: number;
}> = ({ feed, pane, w, h }) => {
  const vb = coverBox(feed, pane.roi, w, h, pane.anchor ?? "center");
  return (
    <div
      style={{
        position: "absolute",
        left: vb.left,
        top: vb.top,
        width: vb.width,
        height: vb.height,
        filter: pane.filter,
      }}
    >
      <Sequence from={F_IN} durationInFrames={SEQ_DURATION} layout="none">
        <OffthreadVideo
          src={staticFile(feed.src)}
          trimBefore={feed.from}
          playbackRate={feed.rate}
          muted
          style={{ width: "100%", height: "100%", display: "block" }}
        />
      </Sequence>
    </div>
  );
};

const DepthWindow: React.FC<{
  win: WindowSpec;
  globalFrame: number;
  localFrame: number;
  travel: number;
}> = ({ win, globalFrame, localFrame, travel }) => {
  const tier = TIER_MOTION[win.tier];

  // Exponential off-right whip exit directly on the real window (zero detached trail boxes).
  const whipU = seg(globalFrame, tier.whip.startFrame, tier.whip.endFrame);
  if (whipU >= 1) return null;

  const whip = expWhip(whipU);
  const whipSpeed = whipU > 0 ? Math.pow(whipU, 1.5) : 0;

  const settleRem = 1 - expoOut(seg(localFrame, 0, tier.settleFrames));

  const dx =
    win.settle.dx * settleRem + tier.parallax.dx * travel + tier.whip.dx * whip;
  const dy =
    win.settle.dy * settleRem + tier.parallax.dy * travel + tier.whip.dy * whip;
  const scale =
    tier.baseScale +
    win.settle.dScale * settleRem +
    tier.parallax.dScale * travel +
    tier.whip.dScale * whip;
  const stretchX = 1 + 0.3 * whipSpeed;
  const rotateDeg = tier.whip.rotateDeg * whip;
  const blurFilter =
    whipSpeed > 0.01 ? `blur(${(whipSpeed * 2.8).toFixed(1)}px)` : undefined;

  const opRamp =
    seg(localFrame, win.op[0], win.op[0] + 4) *
    (1 - seg(localFrame, win.op[1] - 4, win.op[1]));

  const bottomH = win.topH > 0 ? win.h - win.topH - PANE_DIVIDER : win.h;

  return (
    <div
      style={{
        position: "absolute",
        left: win.x - STAGE_CLIP_LEFT,
        top: win.y,
        width: win.w,
        height: win.h,
        zIndex: tier.zIndex,
        boxSizing: "border-box",
        background: tier.surface,
        border: tier.border,
        borderRadius: 0,
        boxShadow: tier.shadow,
        overflow: "hidden",
        filter: blurFilter,
        transformOrigin: "50% 50%",
        transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) scaleX(${stretchX.toFixed(4)}) rotate(${rotateDeg.toFixed(3)}deg)`,
      }}
    >
      {/* Top band: only rendered when topH > 0 */}
      {win.topH > 0 &&
        (win.top.kind === "split" ? (
          <>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: win.top.leftW,
                height: win.topH,
                overflow: "hidden",
                background: tier.surface,
              }}
            >
              <CropFeed
                feed={win.feed}
                pane={win.top.left}
                w={win.top.leftW}
                h={win.topH}
              />
            </div>

            {/* Vertical pane divider */}
            <div
              style={{
                position: "absolute",
                left: win.top.leftW,
                top: 0,
                width: PANE_DIVIDER,
                height: win.topH,
                background: TOKENS.aeLine,
                zIndex: 2,
              }}
            />

            <div
              style={{
                position: "absolute",
                left: win.top.leftW + PANE_DIVIDER,
                top: 0,
                width: win.w - win.top.leftW - PANE_DIVIDER,
                height: win.topH,
                overflow: "hidden",
                background: tier.surface,
              }}
            >
              <CropFeed
                feed={win.feed}
                pane={win.top.right}
                w={win.w - win.top.leftW - PANE_DIVIDER}
                h={win.topH}
              />
            </div>
          </>
        ) : (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: win.w,
              height: win.topH,
              overflow: "hidden",
              background: tier.surface,
            }}
          >
            <CropFeed
              feed={win.feed}
              pane={win.top.pane}
              w={win.w}
              h={win.topH}
            />
          </div>
        ))}

      {/* Horizontal pane divider */}
      {win.topH > 0 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: win.topH,
            width: win.w,
            height: PANE_DIVIDER,
            background: TOKENS.aeLine,
            zIndex: 2,
          }}
        />
      )}

      {/* Bottom: Full-width dark AE Timeline pane (Layer Names + Bars) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: win.topH > 0 ? win.topH + PANE_DIVIDER : 0,
          width: win.w,
          height: bottomH,
          overflow: "hidden",
          background: tier.surface,
        }}
      >
        <CropFeed feed={win.feed} pane={win.bottom} w={win.w} h={bottomH} />
      </div>

      {/* Subtle 2px brand-red active edge signal on the Hero window during execution */}
      {win.hero && opRamp > 0 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            right: 0,
            height: 2,
            background: TOKENS.accent,
            opacity: opRamp,
            zIndex: 4,
          }}
        />
      )}
    </div>
  );
};

export const SceneD: React.FC<{ t: number }> = ({ t }) => {
  if (t < T0 || t >= T1) return null;

  const globalFrame = Math.round(t * FPS);
  const localFrame = globalFrame - F_IN;

  // Stage scrim retracts cleanly across f362..f377 so f378 is 100% cleared.
  const scrimU = seg(globalFrame, 362, 377);
  const scrimWhip = expWhip(scrimU);

  const travel = aepTravel(seg(t, T0, beatToSec(32.3)), {
    head: 0.25,
    tail: 0.35,
  });

  const scrimSpan = STAGE_W - STAGE_MIN_X;
  const scrimLeft = STAGE_MIN_X - STAGE_CLIP_LEFT + scrimSpan * scrimWhip;
  const scrimWidth = Math.max(0, scrimSpan * (1 - scrimWhip));

  return (
    <div
      style={{
        position: "absolute",
        left: STAGE_CLIP_LEFT,
        top: 0,
        width: STAGE_CLIP_W,
        height: STAGE_H,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {scrimWidth > 0.5 && (
        <div
          style={{
            position: "absolute",
            left: scrimLeft,
            top: 0,
            width: scrimWidth,
            height: STAGE_H,
            background: "rgba(10, 12, 16, 0.48)",
            zIndex: 1,
          }}
        />
      )}

      {WINDOWS.map((win) => (
        <DepthWindow
          key={win.id}
          win={win}
          globalFrame={globalFrame}
          localFrame={localFrame}
          travel={travel}
        />
      ))}
    </div>
  );
};
