import React from "react";
import { OffthreadVideo, Sequence, staticFile } from "remotion";
import { easeInOutCubic, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS, expoOut } from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene D — two stacked real After Effects recordings (SPEC §5 D, GOAL G2/G3).
//   Upper window (decompose-drag.mp4): the whole 筆 in the viewer; the 13 stroke
//     layers appear in the list, then the crown strokes are dragged out while
//     the lower strokes stay put.
//   Lower window (merge-selection.mp4): the 4 selected STROKE names highlight in
//     the layer list, then Restro: Merge collapses them into one Ae_Restro
//     merged shape while the other 9 strokes stay unchanged.
// Each feed is remapped piecewise-linearly from output frames to source frames,
// so the key action lands before the exit at f359.
// Exit order: lower window, upper window, backdrop scrim; all gone by f378.

const F_IN = CUT_FRAMES.D[0]; // f290 (B26.0)
const F_OUT = CUT_FRAMES.D[1]; // f379 (B34.0)
const T0 = F_IN / FPS;
const T1 = F_OUT / FPS;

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

interface FeedSpec {
  src: string;
  srcW: number;
  srcH: number;
  /** [output frame offset from f290, source frame] keys; linear between keys */
  keys: readonly (readonly [number, number])[];
}

interface PaneSpec {
  roi: Roi;
  filter?: string;
  /** "topleft" pins the ROI's top-left corner and fits by width, so the pane height may change freely */
  anchor?: "center" | "topleft";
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
  // Hold the original 筆, then show 13 generated strokes, crown selection,
  // and the drag that leaves the lower strokes in place.
  keys: [
    [0, 0],
    [7, 110],
    [12, 132],
    [17, 200],
    [21, 250],
    [24, 293],
    [33, 320],
    [89, 348],
  ],
};

const MERGE_FEED: FeedSpec = {
  src: "assets/rec/merge-selection.mp4",
  srcW: 2560,
  srcH: 1352,
  // The take shows the unselected layer list, then 4 contiguous STROKE names
  // highlight in the name column at src f25, Restro: Merge collapses them
  // through intermediate states at src f369 to one Ae_Restro merged shape at
  // src f372, and the result holds to the end. The [46,33]->[47,357] key is an
  // explicit source cut that drops only idle take time; a 1-frame segment
  // samples s0 alone (see CropFeed playbackRate).
  keys: [
    [0, 0],
    [37, 24],
    [38, 25],
    [46, 33],
    [47, 357],
    [50, 366],
    [53, 369],
    [56, 372],
    [89, 405],
  ],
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

// Keep room for both the lifted crown and the base of the central stroke.
const UPPER_VIEWER: Roi = { x: 510, y: 176, w: 1380, h: 660 };
const UPPER_LIST: Roi = { x: 40, y: 918, w: 620, h: 292 };
const LOWER_VIEWER: Roi = { x: 557, y: 244, w: 1456, h: 592 };
// The name column carries the evidence now: 4 selected STROKE names highlight
// in place, then collapse to the single merged row while the other strokes
// stay put. x78..336 covers the full name highlight (src x150..293) and 6 rows.
const LOWER_LIST: Roi = { x: 78, y: 1026, w: 258, h: 132 };

const WINDOWS: readonly WindowSpec[] = [
  {
    id: "DECOMPOSE",
    tier: 2,
    hero: true,
    x: 492,
    y: 40,
    w: 566,
    h: 480,
    topH: 268,
    feed: DECOMPOSE_FEED,
    top: { roi: UPPER_VIEWER, filter: "brightness(0.95) contrast(1.06)" },
    bottom: { roi: UPPER_LIST, anchor: "topleft" },
    op: [3, 37],
    settle: { dx: 34, dy: -10, dScale: 0.022 },
  },
  {
    id: "MERGE",
    tier: 1,
    x: 492,
    y: 540,
    w: 566,
    h: 480,
    topH: 228,
    feed: MERGE_FEED,
    top: { roi: LOWER_VIEWER, filter: "saturate(3) contrast(1.12)" },
    bottom: { roi: LOWER_LIST, anchor: "topleft", filter: "contrast(1.18)" },
    op: [34, 74],
    settle: { dx: 26, dy: 4, dScale: 0.016 },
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
  if (anchor === "topleft") {
    const k = w / roi.w;
    return {
      width: feed.srcW * k,
      height: feed.srcH * k,
      left: -roi.x * k,
      top: -roi.y * k,
    };
  }
  const s = Math.max(w / roi.w, h / roi.h);
  return {
    width: feed.srcW * s,
    height: feed.srcH * s,
    left: w / 2 - (roi.x + roi.w / 2) * s,
    top: h / 2 - (roi.y + roi.h / 2) * s,
  };
}

const CropFeed: React.FC<{
  feed: FeedSpec;
  pane: PaneSpec;
  w: number;
  h: number;
}> = ({ feed, pane, w, h }) => {
  const vb = coverBox(feed, pane.roi, w, h, pane.anchor);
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
      {feed.keys.slice(0, -1).map(([k0, s0], i) => {
        const [k1, s1] = feed.keys[i + 1];
        return (
          <Sequence
            key={k0}
            from={F_IN + k0}
            durationInFrames={k1 - k0}
            layout="none"
          >
            <OffthreadVideo
              src={staticFile(feed.src)}
              trimBefore={s0}
              playbackRate={k1 - k0 === 1 ? 1 : (s1 - s0) / (k1 - k0)}
              muted
              style={{ width: "100%", height: "100%", display: "block" }}
            />
          </Sequence>
        );
      })}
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

  const topH = win.topH;
  const bottomH = win.h - topH - PANE_DIVIDER;
  const follow = easeInOutCubic(seg(globalFrame, 302, 311));
  const list = win.hero ? { ...win.bottom, roi: { ...UPPER_LIST, y: UPPER_LIST.y + 48 * follow } } : win.bottom;
  const viewer = win.top;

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
        filter: [blurFilter, `brightness(${(0.66 + 0.34 * opRamp).toFixed(3)})`]
          .filter(Boolean)
          .join(" "),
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
          height: topH,
          overflow: "hidden",
          background: tier.surface,
        }}
      >
        <CropFeed feed={win.feed} pane={viewer} w={win.w} h={topH} />
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          top: topH,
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
          top: topH + PANE_DIVIDER,
          width: win.w,
          height: bottomH,
          overflow: "hidden",
          background: tier.surface,
        }}
      >
        <CropFeed feed={win.feed} pane={list} w={win.w} h={bottomH} />
      </div>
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

  // Parallax drifts subtly until f301, then freezes so the windows hold
  // still while the merge evidence plays out.
  const travel = 0.15 * easeInOutCubic(seg(globalFrame, 290, 301));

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
