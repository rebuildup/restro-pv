import React from "react";
import { OffthreadVideo, Sequence, staticFile } from "remotion";
import { aepTravel, easeInOutCubic, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS, beatToSec, expoOut } from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene D — two stacked real After Effects recordings (SPEC §5 D, GOAL G2/G3).
//   Upper window (decompose-drag.mp4): 筆 in the viewer; 13 stroke layers
//     appear in the layer list, then the four crown strokes are dragged out.
//   Lower window (merge-ui.mp4): the 13 selected strokes become one
//     Ae_Restro merged shape; the timeline collapses 14 -> 2 rows and the
//     Layer Contents pane names the merged shape.
// Each pane pushes its region of interest along a keyed track, so the list
// and the viewer stay at a readable scale.
// Exit order: lower window, upper window, backdrop scrim; all gone by f378.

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

type DepthTier = 1 | 2;

interface Roi {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface RoiKey {
  frame: number;
  roi: Roi;
}

interface FeedSpec {
  src: string;
  srcW: number;
  srcH: number;
  /** source frame shown at the cut (f290) */
  from: number;
  /** source frames per output frame */
  rate: number;
}

interface PaneSpec {
  track: readonly RoiKey[];
  anchor: "center" | "topleft";
  filter?: string;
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
  top: PaneSpec;
  bottom: PaneSpec;
  op: readonly [number, number];
  settle: { dx: number; dy: number; dScale: number };
}

const DECOMPOSE_FEED: FeedSpec = {
  src: "assets/rec/decompose-drag.mp4",
  srcW: 2560,
  srcH: 1440,
  // layers appear at ~f302 and the crown drags run through f368
  from: 98,
  rate: 2.66,
};

const MERGE_FEED: FeedSpec = {
  src: "assets/rec/merge-ui.mp4",
  srcW: 2576,
  srcH: 1456,
  // 13 layers selected from the cut, merged at ~f322 (source 5.1s), held to the exit
  from: 79,
  rate: 1.33,
};

const TIER_MOTION: Record<DepthTier, TierMotion> = {
  1: {
    zIndex: 20,
    baseScale: 1.0,
    surface: TOKENS.aeMid,
    border: "1.5px solid rgba(255, 255, 255, 0.22)",
    shadow: "0 22px 46px rgba(0, 0, 0, 0.54)",
    settleFrames: 8,
    parallax: { dx: -4, dy: -5, dScale: 0.005 },
    whip: {
      startFrame: 359,
      endFrame: 370,
      dx: 900,
      dy: 14,
      dScale: 0.05,
      rotateDeg: 1.2,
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
      startFrame: 363,
      endFrame: 375,
      dx: 900,
      dy: -16,
      dScale: 0.07,
      rotateDeg: 1.8,
    },
  },
};

const DECOMPOSE_VIEWER: Roi = { x: 673, y: 230, w: 1054, h: 620 };
const DECOMPOSE_CROWN: Roi = { x: 880, y: 230, w: 480, h: 280 };
const MERGE_VIEWER: Roi = { x: 562, y: 309, w: 600, h: 320 };
const MERGE_LAYERS_CAUSE: Roi = { x: 1396, y: 250, w: 790, h: 276 };
const MERGE_LAYERS_RESULT: Roi = { x: 1396, y: 264, w: 154, h: 54 };
const MERGE_PROPERTIES: Roi = { x: 1370, y: 440, w: 816, h: 285 };

const WINDOWS: readonly WindowSpec[] = [
  {
    id: "DECOMPOSE",
    tier: 2,
    hero: true,
    x: 492,
    y: 40,
    w: 566,
    h: 480,
    topH: 330,
    feed: DECOMPOSE_FEED,
    top: {
      track: [
        { frame: F_IN, roi: DECOMPOSE_VIEWER },
        { frame: 320, roi: DECOMPOSE_VIEWER },
        { frame: 340, roi: DECOMPOSE_CROWN },
      ],
      anchor: "center",
      filter: "brightness(0.95) contrast(1.06)",
    },
    bottom: {
      track: [{ frame: F_IN, roi: { x: 20, y: 990, w: 680, h: 260 } }],
      anchor: "topleft",
    },
    op: [10, 72],
    settle: { dx: 34, dy: -10, dScale: 0.022 },
  },
  {
    id: "MERGE",
    tier: 1,
    x: 492,
    y: 540,
    w: 566,
    h: 500,
    topH: 300,
    feed: MERGE_FEED,
    top: {
      track: [{ frame: F_IN, roi: MERGE_VIEWER }],
      anchor: "center",
    },
    bottom: {
      track: [
        { frame: F_IN, roi: MERGE_LAYERS_CAUSE },
        { frame: 318, roi: MERGE_LAYERS_CAUSE },
        { frame: 320, roi: MERGE_LAYERS_RESULT },
        { frame: 345, roi: MERGE_LAYERS_RESULT },
        { frame: 346, roi: MERGE_PROPERTIES },
        { frame: 359, roi: MERGE_PROPERTIES },
      ],
      anchor: "topleft",
    },
    op: [16, 70],
    settle: { dx: 26, dy: 4, dScale: 0.016 },
  },
];

function expWhip(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return (Math.pow(2, 5 * u) - 1) / 31;
}

/** The region of interest of a pane at a global frame, eased between keys. */
function roiAt(track: readonly RoiKey[], frame: number): Roi {
  if (frame <= track[0].frame) return track[0].roi;
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1];
    const b = track[i];
    if (frame <= b.frame) {
      const u = easeInOutCubic(seg(frame, a.frame, b.frame));
      return {
        x: a.roi.x + (b.roi.x - a.roi.x) * u,
        y: a.roi.y + (b.roi.y - a.roi.y) * u,
        w: a.roi.w + (b.roi.w - a.roi.w) * u,
        h: a.roi.h + (b.roi.h - a.roi.h) * u,
      };
    }
  }
  return track[track.length - 1].roi;
}

function coverBox(
  feed: FeedSpec,
  roi: Roi,
  w: number,
  h: number,
  anchor: "center" | "topleft",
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
  globalFrame: number;
  w: number;
  h: number;
}> = ({ feed, pane, globalFrame, w, h }) => {
  const vb = coverBox(
    feed,
    roiAt(pane.track, globalFrame),
    w,
    h,
    pane.anchor,
  );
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
  const stretchX = 1 + 0.28 * whipSpeed;
  const rotateDeg = tier.whip.rotateDeg * whip;
  const blurFilter =
    whipSpeed > 0.01 ? `blur(${(whipSpeed * 2.8).toFixed(1)}px)` : undefined;

  const opRamp =
    seg(localFrame, win.op[0], win.op[0] + 4) *
    (1 - seg(localFrame, win.op[1] - 4, win.op[1]));

  const bottomH = win.h - win.topH - PANE_DIVIDER;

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
          pane={win.top}
          globalFrame={globalFrame}
          w={win.w}
          h={win.topH}
        />
      </div>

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
          pane={win.bottom}
          globalFrame={globalFrame}
          w={win.w}
          h={bottomH}
        />
      </div>

      {/* 2px brand-red active edge on the hero window during execution */}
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

  // The backdrop scrim retracts last, after both windows have left.
  const scrimU = seg(globalFrame, 372, 378);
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
