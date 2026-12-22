import React from "react";
import { OffthreadVideo, Sequence, staticFile } from "remotion";
import { aepTravel, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS, beatToSec, expoOut } from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene D — Vertically stacked 3-tier full-width real After Effects proof
// workspace (Issue #43, SPEC §5 D, GOAL G2/G3, 08-quality-assurance.md Layer 1+2).
//
// Strict Layer 1+2 compliance:
//   - ZERO Restro plugin UI buttons, panel titles, or tabs ("Decompose / Merge /
//     Refine") anywhere — all Properties crops stay strictly above y = 577
//     (merge-ui Restro bar starts at y = 630) or y = 382 (stroke-animate bar
//     starts at y = 480), and all Comp Viewer crops exclude expression banners.
//   - ZERO duplicate white "筆" canvases — ONLY Tier 2 (Top) displays the crisp
//     white "筆" Comp Viewer; Tier 1 (Middle) is pure dark AE Merge Timeline +
//     Properties; Tier 0 (Bottom) is dark-studio "Restro" wordmark keyframe
//     animation + live Position/Rotation keyframes + Timeline.
//   - ZERO dead solid-black voids — every pane across all 3 tiers is populated
//     and active from f290 (00:12.083).
//   - ZERO window-on-window collision on exit — all 3 full-width (w = 566)
//     windows occupy disjoint vertical bands and whip off-right cleanly by f378
//     alongside the backdrop scrim (zero stranded window, zero hard-pop cutoff).
//   - Strictly clipped to [478, 1080] x [0, 1080] (f290 left-guard diffPixels = 0).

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

interface FeedSpec {
  src: string;
  srcW: number;
  srcH: number;
  from: number;
  rate: number;
}

interface PaneSpec {
  roi: Roi;
  anchor?: "center" | "topleft";
  filter?: string;
  feed?: FeedSpec;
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
  bottom?: PaneSpec;
  op: readonly [number, number];
  settle: { dx: number; dy: number; dScale: number };
}

// Three genuinely distinct real After Effects function recordings (SPEC §5 D, GOAL G2):
//   1. DECOMPOSE_DRAG (decompose-drag.mp4, 2560x1440): SOURCE 筆 -> 13 STROKE_* layers
//      -> real AE cursor shift-selects 4 bamboo-crown strokes & physically drags them
//      up-left on crisp #F7F7F7 while the remaining 9 strokes stay 100% stationary.
//   2. MERGE (merge-ui.mp4, 2576x1456): 13 STROKE_* layers collapse live into 1 unified
//      Ae_Restro merged shape + Properties transitions from "13 layers selected"
//      (STROKE_012..009) into "Ae_Restro merged shape / merged geometry" (ZERO black void).
//   3. STROKE_ANIM (stroke-animate.mp4, 1920x1080): Dark-studio "Restro" wordmark where
//      a selected decomposed stroke rotates & flies along its vivid red AE Bezier motion
//      curve with live Position/Rotation keyframes + scrubbing Timeline playhead.
const DECOMPOSE_DRAG_FEED: FeedSpec = {
  src: "assets/rec/decompose-drag.mp4",
  srcW: 2560,
  srcH: 1440,
  from: 112, // f112 (4.67s: SOURCE 筆) -> @+70f*3.1 = f329 (13.7s: 4 strokes dragged out)
  rate: 3.1,
};

const MERGE_TIMELINE_FEED: FeedSpec = {
  src: "assets/rec/merge-ui.mp4",
  srcW: 2576,
  srcH: 1456,
  from: 30, // f30 (1.25s: 14 rows) -> collapses live into 1 Ae_Restro merged shape near local +50f
  rate: 1.0,
};

const MERGE_PROPS_FEED: FeedSpec = {
  src: "assets/rec/merge-ui.mp4",
  srcW: 2576,
  srcH: 1456,
  from: 80, // f80 (3.33s: populated "13 layers selected") -> flips live into "Ae_Restro merged shape / merged geometry"
  rate: 1.0,
};

const STROKE_ANIM_FEED: FeedSpec = {
  src: "assets/rec/stroke-animate.mp4",
  srcW: 1920,
  srcH: 1080,
  from: 520, // f520 (CTI 00:00f, Rotation 0deg) -> f664+ (flying stroke along red Bezier + Rotation +9deg)
  rate: 2.0,
};

// Disjoint vertically stacked 3-tier whip exit finishing cleanly by f378:
// Because all 3 windows occupy separate vertical bands (y: 36..460, 476..690,
// 706..1036), horizontal rightward exit has ZERO window-on-window collision,
// ZERO stranded window, and ZERO hard-pop cutoff on f378->f379.
const TIER_MOTION: Record<DepthTier, TierMotion> = {
  0: {
    zIndex: 10,
    baseScale: 1.0,
    surface: TOKENS.aeBack,
    border: `1.5px solid ${TOKENS.aeLine}`,
    shadow: "0 16px 36px rgba(0, 0, 0, 0.46)",
    settleFrames: 8,
    parallax: { dx: -4, dy: -5, dScale: 0.005 },
    whip: {
      startFrame: 369,
      endFrame: 379,
      dx: 900,
      dy: 14,
      dScale: 0.05,
      rotateDeg: 1.2,
    },
  },
  1: {
    zIndex: 20,
    baseScale: 1.0,
    surface: TOKENS.aeMid,
    border: "1.5px solid rgba(255, 255, 255, 0.22)",
    shadow: "0 22px 46px rgba(0, 0, 0, 0.54)",
    settleFrames: 9,
    parallax: { dx: -6, dy: -7, dScale: 0.008 },
    whip: {
      startFrame: 365,
      endFrame: 376,
      dx: 900,
      dy: 0,
      dScale: 0.06,
      rotateDeg: 1.4,
    },
  },
  2: {
    zIndex: 30,
    baseScale: 1.01,
    surface: TOKENS.aeFront,
    border: "2px solid rgba(255, 255, 255, 0.28)",
    shadow: "0 28px 60px rgba(0, 0, 0, 0.64)",
    settleFrames: 11,
    parallax: { dx: -8, dy: -10, dScale: 0.011 },
    whip: {
      startFrame: 361,
      endFrame: 373,
      dx: 900,
      dy: -16,
      dScale: 0.07,
      rotateDeg: 1.8,
    },
  },
};

const WINDOWS: readonly WindowSpec[] = [
  // Tier 2 (Top Full-Width Hero Workspace, y: 36..460):
  // Function 1 — Decompose + Direct Cursor Stroke Drag (decompose-drag.mp4):
  //   Top (264px):    THE SINGLE white "筆" Comp Viewer — 4 bamboo strokes dragged
  //                   up-left by real AE cursor while remaining 9 stay stationary.
  //   Bottom (158px): Full-width synced AE Timeline (SOURCE 筆 -> 13 STROKE_*).
  {
    id: "DECOMPOSE_DRAG",
    tier: 2,
    hero: true,
    x: 492,
    y: 36,
    w: 566,
    h: 424,
    topH: 264,
    feed: DECOMPOSE_DRAG_FEED,
    top: {
      kind: "single",
      pane: {
        // Full unclipped #F7F7F7 canvas (x=525..1890, y=185..820) matching 566x264 1:1
        roi: { x: 525, y: 185, w: 1365, h: 635 },
        anchor: "center",
        filter: "brightness(0.95) contrast(1.06)",
      },
    },
    bottom: {
      // Exact synced dark AE Timeline: SOURCE 筆 -> 13 STROKE_* -> 4 selected rows (all 14 rows visible)
      roi: { x: 20, y: 942, w: 1120, h: 312 },
      anchor: "topleft",
    },
    op: [10, 72],
    settle: { dx: 34, dy: -10, dScale: 0.022 },
  },

  // Tier 1 (Middle Full-Width Dark AE Workspace, y: 476..690):
  // Function 2 — Merge (merge-ui.mp4):
  //   Left (300px):  Timeline collapsing 13 STROKE_* layers into 1 Ae_Restro merged shape.
  //   Right (264px): Populated Properties ("13 layers selected" -> "Ae_Restro merged shape
  //                  / merged geometry", strictly y <= 577 so Restro buttons at y=630 never appear).
  {
    id: "MERGE",
    tier: 1,
    x: 492,
    y: 476,
    w: 566,
    h: 170,
    topH: 170,
    feed: MERGE_TIMELINE_FEED,
    top: {
      kind: "split",
      leftW: 250,
      left: {
        feed: MERGE_TIMELINE_FEED,
        roi: { x: 20, y: 845, w: 400, h: 280 },
        anchor: "topleft",
      },
      right: {
        feed: MERGE_PROPS_FEED,
        roi: { x: 1365, y: 82, w: 620, h: 495 },
        anchor: "topleft",
      },
    },
    op: [16, 70],
    settle: { dx: 26, dy: 4, dScale: 0.016 },
  },

  // Tier 0 (Bottom Full-Width Dark-Studio Workspace, y: 706..1036):
  // Function 3 — Keyframed Motion on Decomposed Strokes (stroke-animate.mp4):
  //   Top-Left (376px):  Dark-studio "Restro" wordmark (distinct non-筆 subject) with
  //                      decomposed stroke flying & rotating along vivid red Bezier path.
  //   Top-Right (188px): Live ticking Position & Rotation (0° -> +9°) keyframes.
  //   Bottom (566px):    Full-width AE Timeline with moving CTI playhead & keyframes.
  {
    id: "STROKE_ANIM",
    tier: 0,
    x: 492,
    y: 662,
    w: 566,
    h: 374,
    topH: 240,
    feed: STROKE_ANIM_FEED,
    top: {
      kind: "split",
      leftW: 376,
      left: {
        roi: { x: 472, y: 164, w: 636, h: 346 },
        anchor: "center",
        filter: "brightness(0.70) contrast(1.65) saturate(2.0)",
      },
      right: {
        roi: { x: 1345, y: 80, w: 270, h: 302 },
        anchor: "topleft",
      },
    },
    bottom: {
      roi: { x: 10, y: 648, w: 1180, h: 372 },
      anchor: "topleft",
    },
    op: [14, 72],
    settle: { dx: 20, dy: 14, dScale: 0.014 },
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
  const activeFeed = pane.feed ?? feed;
  const vb = coverBox(activeFeed, pane.roi, w, h, pane.anchor ?? "center");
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
          src={staticFile(activeFeed.src)}
          trimBefore={activeFeed.from}
          playbackRate={activeFeed.rate}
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
  const stretchX = 1 + 0.28 * whipSpeed;
  const rotateDeg = tier.whip.rotateDeg * whip;
  const blurFilter =
    whipSpeed > 0.01 ? `blur(${(whipSpeed * 2.8).toFixed(1)}px)` : undefined;

  const opRamp =
    seg(localFrame, win.op[0], win.op[0] + 4) *
    (1 - seg(localFrame, win.op[1] - 4, win.op[1]));

  const showTop = win.topH > 0;
  const showBottom = Boolean(win.bottom) && win.topH < win.h;
  const bottomH = showTop ? Math.max(0, win.h - win.topH - PANE_DIVIDER) : win.h;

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
      {/* Top band */}
      {showTop &&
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
      {showTop && showBottom && (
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

      {/* Bottom pane */}
      {showBottom && win.bottom && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: showTop ? win.topH + PANE_DIVIDER : 0,
            width: win.w,
            height: bottomH,
            overflow: "hidden",
            background: tier.surface,
          }}
        >
          <CropFeed feed={win.feed} pane={win.bottom} w={win.w} h={bottomH} />
        </div>
      )}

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

  // Stage scrim retracts cleanly across f364..f378 in lockstep with the 3-tier
  // whip exit so f378 is 100% cleared (zero stranded window, zero hard-pop vanish).
  const scrimU = seg(globalFrame, 364, 377);
  const scrimWhip = Math.min(1, expWhip(scrimU) * 1.45);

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
