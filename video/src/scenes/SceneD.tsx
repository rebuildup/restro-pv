import React from "react";
import { OffthreadVideo, Sequence, staticFile } from "remotion";
import { aepTravel, seg } from "../design/easing.ts";
import {
  CUT_FRAMES,
  FPS,
  beatToFrame,
  beatToSec,
  expoOut,
} from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene D — Multi-layer depth composition of four real After Effects recordings
// (Issue #43, SPEC §5 D).
//
// Zero floating internal feature-name tabs ("Decompose" etc.) — every window
// displays authentic AE workspace panes (Comp Viewer + real Restro Panel /
// Properties + full AE Timeline) so the viewer directly reads "operation ->
// timeline/layer expansion -> glyph transformation" inside After Effects:
//
//   Tier 0 (Back-Top, z=10, scale=0.88):
//     merge-ui.mp4       — 13 STROKE_* rows collapse into 1 merged shape + red bbox
//   Tier 0 (Back-Bottom, z=10, scale=0.88):
//     refine-ui.mp4      — red bezier handles rebuild crown strokes + 22-row timeline
//   Tier 1 (Mid Hero, z=20, scale=1.00):
//     decompose-take2.mp4 — Comp Viewer + real Restro panel + Timeline (1 -> 13 STROKE_*)
//   Tier 2 (Front Foreground, z=30, scale=1.04):
//     stroke-animate.mp4 — individual strokes rotating/traveling along red bezier paths
//
// Timing (SSOT 43-beat timebase, 129.2 BPM):
//   B26.0 (f290):       Hard cut entry at full opacity with crisp depth settle.
//   B26.0-32.4:         Monotonic depth-tiered parallax travel (zero wobble).
//   B32.4-33.92 (f361..f378):
//                       3-layer staggered high-speed whip exit (Front -> Mid -> Back)
//                       with directional speed trails and hard unmount off-screen.

const F_IN = CUT_FRAMES.D[0]; // f290 (B26.0)
const F_OUT = CUT_FRAMES.D[1]; // f379 (B34.0)
const T0 = F_IN / FPS;
const T1 = F_OUT / FPS;
const SEQ_DURATION = 95;

const STAGE_W = 1080;
const STAGE_H = 1080;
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
    trailSpan: number;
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
  topLeftW: number;
  feed: FeedSpec;
  roiTopLeft: Roi;
  roiTopRight: Roi;
  roiBottom: Roi;
  bottomAnchor: "center" | "topleft";
  op: readonly [number, number];
  settle: { dx: number; dy: number; dScale: number };
}

// Verified source timings calibrated so Panel 13 (f307, local +17f) shows the
// pre-op / launching state and Panel 14 (f348, local +58f) shows the completed
// timeline expansion & live glyph transformation.
const DECOMPOSE_FEED: FeedSpec = {
  src: "assets/rec/decompose-take2.mp4",
  srcW: 2576,
  srcH: 1456,
  from: 36, // 1.50s (SOURCE 筆) -> @+58f = f94 (3.92s: 13 STROKE_* rows + Properties)
  rate: 1.05,
};

const STROKE_ANIM_FEED: FeedSpec = {
  src: "assets/rec/stroke-animate.mp4",
  srcW: 1920,
  srcH: 1080,
  from: 468, // 19.5s (strokes selected) -> @+58f = 26.8s (strokes flying along red bezier paths!)
  rate: 3.0,
};

const MERGE_FEED: FeedSpec = {
  src: "assets/rec/merge-ui.mp4",
  srcW: 2576,
  srcH: 1456,
  from: 40, // 1.67s (13 rows) -> @+58f = f110 (4.58s: 1 Ae_Restro merged shape + red bbox)
  rate: 1.2,
};

const REFINE_FEED: FeedSpec = {
  src: "assets/rec/refine-ui.mp4",
  srcW: 2576,
  srcH: 1456,
  from: 86, // 3.58s (13 rows) -> @+58f = f158 (6.58s: red bezier handles + 22 rows)
  rate: 1.25,
};

// Staggered 3-tier whip timing calibrated so Panel 15 (B33.2 = f370) captures
// all 3 depth layers actively flying off-right at distinct velocities.
const TIER_MOTION: Record<DepthTier, TierMotion> = {
  0: {
    zIndex: 10,
    baseScale: 0.88,
    surface: TOKENS.aeBack,
    border: `1.5px solid ${TOKENS.aeLine}`,
    shadow: "0 12px 28px rgba(0, 0, 0, 0.34)",
    settleFrames: 7,
    parallax: { dx: -3, dy: -5, dScale: 0.005 },
    whip: {
      startFrame: beatToFrame(32.9), // f367
      endFrame: beatToFrame(33.92), // f378
      dx: 760,
      dy: 32,
      dScale: 0.07,
      rotateDeg: 1.0,
      trailSpan: 95,
    },
  },
  1: {
    zIndex: 20,
    baseScale: 1.0,
    surface: TOKENS.aeMid,
    border: "1.5px solid rgba(255, 255, 255, 0.18)",
    shadow: "0 24px 52px rgba(0, 0, 0, 0.48)",
    settleFrames: 9,
    parallax: { dx: -6, dy: -11, dScale: 0.012 },
    whip: {
      startFrame: beatToFrame(32.6), // f363
      endFrame: beatToFrame(33.55), // f374
      dx: 780,
      dy: -34,
      dScale: 0.12,
      rotateDeg: 2.2,
      trailSpan: 145,
    },
  },
  2: {
    zIndex: 30,
    baseScale: 1.04,
    surface: TOKENS.aeFront,
    border: "2px solid rgba(255, 255, 255, 0.26)",
    shadow: "0 32px 68px rgba(0, 0, 0, 0.60)",
    settleFrames: 11,
    parallax: { dx: -10, dy: -16, dScale: 0.018 },
    whip: {
      startFrame: beatToFrame(32.5), // f362
      endFrame: beatToFrame(33.42), // f372
      dx: 760,
      dy: -76,
      dScale: 0.16,
      rotateDeg: 3.2,
      trailSpan: 220,
    },
  },
};

const WINDOWS: readonly WindowSpec[] = [
  // Back-Top (Tier 0, compact recessed): Merge workflow
  {
    id: "MERGE",
    tier: 0,
    x: 642,
    y: 22,
    w: 458,
    h: 222,
    topH: 110,
    topLeftW: 186,
    feed: MERGE_FEED,
    roiTopLeft: { x: 450, y: 120, w: 860, h: 620 },
    roiTopRight: { x: 1360, y: 215, w: 740, h: 350 },
    roiBottom: { x: 25, y: 785, w: 1480, h: 350 },
    bottomAnchor: "topleft",
    op: [34, 78],
    settle: { dx: 24, dy: -14, dScale: -0.025 },
  },
  // Back-Bottom (Tier 0, compact recessed): Refine bezier rebuild workflow
  {
    id: "REFINE",
    tier: 0,
    x: 484,
    y: 822,
    w: 468,
    h: 234,
    topH: 118,
    topLeftW: 204,
    feed: REFINE_FEED,
    roiTopLeft: { x: 450, y: 120, w: 860, h: 520 },
    roiTopRight: { x: 1360, y: 200, w: 760, h: 350 },
    roiBottom: { x: 25, y: 785, w: 1480, h: 360 },
    bottomAnchor: "topleft",
    op: [40, 84],
    settle: { dx: 24, dy: 16, dScale: -0.025 },
  },
  // Mid Hero (Tier 1, commanding focal workspace): Decompose -> 13 STROKE_* layers
  {
    id: "DECOMPOSE",
    tier: 1,
    hero: true,
    x: 486,
    y: 206,
    w: 564,
    h: 378,
    topH: 166,
    topLeftW: 224,
    feed: DECOMPOSE_FEED,
    roiTopLeft: { x: 440, y: 120, w: 860, h: 630 },
    // Real Restro panel (all 3 Decompose / Merge / Refine buttons uncropped) + Properties above
    roiTopRight: { x: 1356, y: 365, w: 854, h: 416 },
    // Full-width AE Timeline (Layer Name column + red shape bars)
    roiBottom: { x: 20, y: 782, w: 1580, h: 385 },
    bottomAnchor: "topleft",
    op: [24, 82],
    settle: { dx: 34, dy: -12, dScale: 0.03 },
  },
  // Front Foreground (Tier 2, overlaps lower-right): Live stroke motion along red bezier paths
  {
    id: "STROKE_ANIM",
    tier: 2,
    x: 546,
    y: 544,
    w: 506,
    h: 308,
    topH: 180,
    topLeftW: 278,
    feed: STROKE_ANIM_FEED,
    // Strictly above y=535 so zero error banner enters the frame
    roiTopLeft: { x: 545, y: 140, w: 525, h: 350 },
    // Properties transform + Restro panel on right
    roiTopRight: { x: 1340, y: 120, w: 280, h: 210 },
    // STROKE_009..000 timeline rows + moving blue CTI
    roiBottom: { x: 12, y: 632, w: 1200, h: 280 },
    bottomAnchor: "topleft",
    op: [22, 68],
    settle: { dx: 46, dy: 18, dScale: 0.045 },
  },
];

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
  roi: Roi;
  w: number;
  h: number;
  anchor?: "center" | "topleft";
}> = ({ feed, roi, w, h, anchor = "center" }) => {
  const vb = coverBox(feed, roi, w, h, anchor);
  return (
    <div
      style={{
        position: "absolute",
        left: vb.left,
        top: vb.top,
        width: vb.width,
        height: vb.height,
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

  // Energetic quadratic whip exit: builds immediate visual speed across B32.4..33.92
  // and hard-unmounts once off-screen (zero ghosts).
  const whipU = seg(globalFrame, tier.whip.startFrame, tier.whip.endFrame);
  const whip = whipU * whipU;
  if (whip >= 1) return null;

  const settleRem = 1 - expoOut(seg(localFrame, 0, tier.settleFrames));

  const dx =
    win.settle.dx * settleRem +
    tier.parallax.dx * travel +
    tier.whip.dx * whip;
  const dy =
    win.settle.dy * settleRem +
    tier.parallax.dy * travel +
    tier.whip.dy * whip;
  const scale =
    tier.baseScale +
    win.settle.dScale * settleRem +
    tier.parallax.dScale * travel +
    tier.whip.dScale * whip;
  const rotateDeg = tier.whip.rotateDeg * whip;

  const opRamp =
    seg(localFrame, win.op[0], win.op[0] + 4) *
    (1 - seg(localFrame, win.op[1] - 4, win.op[1]));

  const topRightW = win.w - win.topLeftW - PANE_DIVIDER;
  const bottomH = win.h - win.topH - PANE_DIVIDER;

  // Directional speed trail bars trailing cleanly to the left during whip flight
  const whipSpeed = whipU > 0.04 ? Math.sin(whipU * Math.PI) : 0;

  return (
    <>
      {whipSpeed > 0.02 && (
        <>
          <div
            style={{
              position: "absolute",
              left: win.x,
              top: win.y,
              width: win.w,
              height: win.h,
              zIndex: tier.zIndex - 2,
              background: tier.surface,
              border: `1.5px solid rgba(255, 255, 255, 0.18)`,
              opacity: 0.34 * whipSpeed,
              transformOrigin: "50% 50%",
              transform: `translate3d(${(dx - tier.whip.trailSpan * whipSpeed).toFixed(2)}px, ${(dy + 8 * whipSpeed).toFixed(2)}px, 0) scale(${(scale - 0.025).toFixed(4)}) rotate(${(rotateDeg * 0.55).toFixed(3)}deg)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: win.x,
              top: win.y,
              width: win.w,
              height: win.h,
              zIndex: tier.zIndex - 1,
              background: tier.surface,
              border: `1.5px solid rgba(255, 255, 255, 0.24)`,
              opacity: 0.52 * whipSpeed,
              transformOrigin: "50% 50%",
              transform: `translate3d(${(dx - tier.whip.trailSpan * 0.48 * whipSpeed).toFixed(2)}px, ${(dy + 4 * whipSpeed).toFixed(2)}px, 0) scale(${(scale - 0.012).toFixed(4)}) rotate(${(rotateDeg * 0.78).toFixed(3)}deg)`,
            }}
          />
        </>
      )}

      <div
        style={{
          position: "absolute",
          left: win.x,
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
          transformOrigin: "50% 50%",
          transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${rotateDeg.toFixed(3)}deg)`,
        }}
      >
        {/* Top-Left: Comp Viewer pane */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: win.topLeftW,
            height: win.topH,
            overflow: "hidden",
            background: tier.surface,
          }}
        >
          <CropFeed
            feed={win.feed}
            roi={win.roiTopLeft}
            w={win.topLeftW}
            h={win.topH}
            anchor="center"
          />
        </div>

        {/* Vertical pane divider */}
        <div
          style={{
            position: "absolute",
            left: win.topLeftW,
            top: 0,
            width: PANE_DIVIDER,
            height: win.topH,
            background: TOKENS.aeLine,
            zIndex: 2,
          }}
        />

        {/* Top-Right: Real Restro Panel / Properties pane */}
        <div
          style={{
            position: "absolute",
            left: win.topLeftW + PANE_DIVIDER,
            top: 0,
            width: topRightW,
            height: win.topH,
            overflow: "hidden",
            background: tier.surface,
          }}
        >
          <CropFeed
            feed={win.feed}
            roi={win.roiTopRight}
            w={topRightW}
            h={win.topH}
            anchor="center"
          />
        </div>

        {/* Horizontal pane divider */}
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

        {/* Bottom: Full-width AE Timeline pane (Layer Names + Bars) */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: win.topH + PANE_DIVIDER,
            width: win.w,
            height: bottomH,
            overflow: "hidden",
            background: tier.surface,
          }}
        >
          <CropFeed
            feed={win.feed}
            roi={win.roiBottom}
            w={win.w}
            h={bottomH}
            anchor={win.bottomAnchor}
          />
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
    </>
  );
};

export const SceneD: React.FC<{ t: number }> = ({ t }) => {
  if (t < T0 || t >= T1) return null;

  const globalFrame = Math.round(t * FPS);
  const localFrame = globalFrame - F_IN;

  const backWhipU = seg(
    globalFrame,
    TIER_MOTION[0].whip.startFrame,
    TIER_MOTION[0].whip.endFrame,
  );
  const backWhip = backWhipU * backWhipU;
  if (backWhip >= 1) return null;

  // Stage scrim retracts slightly ahead of back tier so clean drafting grid
  // visibly opens behind the whipping windows on Panel 15 (f370).
  const scrimU = seg(globalFrame, beatToFrame(32.5), beatToFrame(33.8));
  const scrimWhip = scrimU * scrimU;

  const travel = aepTravel(seg(t, T0, beatToSec(32.35)), {
    head: 0.25,
    tail: 0.35,
  });

  const scrimSpan = STAGE_W - STAGE_MIN_X;
  const scrimLeft = STAGE_MIN_X + scrimSpan * scrimWhip;
  const scrimWidth = Math.max(0, scrimSpan * (1 - scrimWhip));

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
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
            background: "rgba(10, 12, 16, 0.44)",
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
