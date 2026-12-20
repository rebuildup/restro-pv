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
import { COLOR, TOKENS, TYPE } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene D — Multi-layer depth composition of four live After Effects recordings
// (Issue #43, SPEC §5 D).
//
// Four real WGC captures (2576x1456, 24fps) of Restro's actual menu commands
// run simultaneously across a 3-tier Z-depth spatial rig on the right stage
// (x >= STAGE_MIN_X, leaving x < 460 strictly to the protected left column):
//
//   Tier 0 (Back, z=10, scale=0.94, bleed +30px right):
//     - Merge       (ae-merge-ui.mp4, from f33)    13 strokes -> 1 group
//     - Refine      (ae-refine-ui.mp4, from f58)   stroke set rebuilt & redrawn
//   Tier 1 (Mid Hero, z=20, scale=1.00, commanding focal plane):
//     - Decompose   (ae-decompose-take2.mp4, f36)  SOURCE 筆 -> 13 STROKE_* rows
//   Tier 2 (Front Foreground, z=30, scale=1.03, overlaps Hero & Lower-Back):
//     - Stroke edit (ae-stroke-edit-ui.mp4, f225)  independent keyframe drag
//
// Timing (SSOT 43-beat timebase, 129.2 BPM):
//   B26.0 (f290): Hard cut entry at full opacity with crisp expoOut depth settle.
//   B26.0-32.5:   Monotonic depth-tiered parallax camera travel (no jitter/wobble).
//   B32.5-34.0:   3-layer staggered cubic whip exit (Front -> Mid -> Back) with
//                 depth-linked scale-up and hard unmount off-screen (zero ghosts).

const F_IN = CUT_FRAMES.D[0]; // f290 (B26.0)
const F_OUT = CUT_FRAMES.D[1]; // f379 (B34.0)
const T0 = F_IN / FPS;
const T1 = F_OUT / FPS;
const SEQ_DURATION = 95;

const SRC_W = 2576;
const SRC_H = 1456;
const STAGE_W = 1080;
const STAGE_H = 1080;

type DepthTier = 0 | 1 | 2;
type Roi = { x: number; y: number; w: number; h: number };
type TagAnchor = "top-left" | "bottom-left";

// Measured ROIs in 2576x1456 source coordinates (shared across all 4 REC-FUNC takes):
//   ROI_VIEW  comp viewer showing 筆 on the clean #f7f7f7 canvas
//   ROI_LIST  timeline layer rows band where STROKE_* rows create/collapse/rebuild
const ROI_VIEW: Roi = { x: 430, y: 150, w: 900, h: 680 };
const ROI_LIST: Roi = { x: 40, y: 780, w: 620, h: 360 };

interface FeedSpec {
  src: string;
  /** First source frame shown (passed to OffthreadVideo trimBefore). */
  from: number;
  /** Verified source frames spanning pre-op -> operation -> hold. */
  frames: number;
  /** Scene-local frames over which `frames` play (slightly brisk so all 4 ops land before B32.5). */
  screenFrames: number;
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
  label: string;
  tier: DepthTier;
  hero?: boolean;
  tagPos: TagAnchor;
  x: number;
  y: number;
  w: number;
  h: number;
  viewW: number;
  feed: FeedSpec;
  /** Scene-local frame interval during which this op cluster is visibly executing. */
  op: readonly [number, number];
  /** Initial displacement at f0 that settles to 0 via expoOut over tier.settleFrames. */
  settle: { dx: number; dy: number; dScale: number };
}

const DECOMPOSE: FeedSpec = {
  src: "assets/rec/decompose-take2.mp4",
  from: 36,
  frames: 104,
  screenFrames: 90,
};

const MERGE: FeedSpec = {
  src: "assets/rec/merge-ui.mp4",
  from: 33,
  frames: 110,
  screenFrames: 90,
};

const REFINE: FeedSpec = {
  src: "assets/rec/refine-ui.mp4",
  from: 58,
  frames: 112,
  screenFrames: 90,
};

const STROKE: FeedSpec = {
  src: "assets/rec/stroke-edit.mp4",
  from: 225,
  frames: 105,
  screenFrames: 90,
};

const TIER_MOTION: Record<DepthTier, TierMotion> = {
  0: {
    zIndex: 10,
    baseScale: 0.94,
    surface: TOKENS.aeBack,
    border: `1px solid ${TOKENS.aeLine}`,
    shadow: "0 10px 26px rgba(0, 0, 0, 0.30)",
    settleFrames: 7,
    parallax: { dx: -2, dy: -5, dScale: 0.005 },
    whip: {
      startFrame: beatToFrame(33.15), // f369
      endFrame: beatToFrame(33.92), // f378
      dx: 720,
      dy: 40,
      dScale: 0.06,
      rotateDeg: 0,
    },
  },
  1: {
    zIndex: 20,
    baseScale: 1.0,
    surface: TOKENS.aeMid,
    border: "1.5px solid rgba(255, 255, 255, 0.14)",
    shadow: "0 22px 48px rgba(0, 0, 0, 0.44)",
    settleFrames: 9,
    parallax: { dx: -4, dy: -11, dScale: 0.01 },
    whip: {
      startFrame: beatToFrame(32.85), // f366
      endFrame: beatToFrame(33.6), // f374
      dx: 740,
      dy: -35,
      dScale: 0.1,
      rotateDeg: 1.4,
    },
  },
  2: {
    zIndex: 30,
    baseScale: 1.03,
    surface: TOKENS.aeFront,
    border: "2px solid rgba(255, 255, 255, 0.22)",
    shadow: "0 30px 64px rgba(0, 0, 0, 0.58)",
    settleFrames: 11,
    parallax: { dx: -9, dy: -18, dScale: 0.018 },
    whip: {
      startFrame: beatToFrame(32.5), // f362
      endFrame: beatToFrame(33.25), // f371
      dx: 760,
      dy: -95,
      dScale: 0.16,
      rotateDeg: 2.2,
    },
  },
};

const WINDOWS: readonly WindowSpec[] = [
  {
    id: "MERGE",
    label: "Merge",
    tier: 0,
    tagPos: "top-left",
    x: 578,
    y: 26,
    w: 532,
    h: 300,
    viewW: 240,
    feed: MERGE,
    op: [36, 77],
    settle: { dx: 20, dy: -12, dScale: -0.025 },
  },
  {
    id: "REFINE",
    label: "Refine",
    tier: 0,
    // Bottom-left tag stays cleanly visible below the foreground Stroke edit overlap.
    tagPos: "bottom-left",
    x: 562,
    y: 748,
    w: 548,
    h: 304,
    viewW: 248,
    feed: REFINE,
    op: [44, 86],
    settle: { dx: 22, dy: 14, dScale: -0.025 },
  },
  {
    id: "DECOMPOSE",
    label: "Decompose",
    tier: 1,
    hero: true,
    tagPos: "top-left",
    x: 486,
    y: 196,
    w: 576,
    h: 448,
    viewW: 310,
    feed: DECOMPOSE,
    op: [28, 84],
    settle: { dx: 32, dy: -10, dScale: 0.03 },
  },
  {
    id: "STROKE",
    label: "Stroke edit",
    tier: 2,
    tagPos: "top-left",
    x: 508,
    y: 560,
    w: 486,
    h: 342,
    viewW: 276,
    feed: STROKE,
    op: [28, 60],
    settle: { dx: 42, dy: 16, dScale: 0.045 },
  },
];

const PANE_DIVIDER = 2;

/** Uniform cover of `roi` inside a w x h viewport, keeping the name column intact on `topleft`. */
function coverBox(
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
    width: SRC_W * s,
    height: SRC_H * s,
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
  const vb = coverBox(roi, w, h, anchor);
  const rate = feed.frames / feed.screenFrames;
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
          playbackRate={rate}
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

  // Staggered cubic whip exit: unmounts immediately once off-screen (zero opacity ghosts).
  const whipU = seg(globalFrame, tier.whip.startFrame, tier.whip.endFrame);
  const whip = whipU * whipU * whipU;
  if (whip >= 1) return null;

  // Hard-cut entry settle (f0..settleFrames) at full opacity.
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

  const active = localFrame >= win.op[0] && localFrame <= win.op[1];
  const opRamp =
    seg(localFrame, win.op[0], win.op[0] + 4) *
    (1 - seg(localFrame, win.op[1] - 4, win.op[1]));

  const listW = win.w - win.viewW - PANE_DIVIDER;
  const tagVertStyle: React.CSSProperties =
    win.tagPos === "bottom-left" ? { bottom: 10 } : { top: 10 };

  return (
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
      {/* Comp viewer pane (left) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: win.viewW,
          height: win.h,
          overflow: "hidden",
          background: tier.surface,
        }}
      >
        <CropFeed
          feed={win.feed}
          roi={ROI_VIEW}
          w={win.viewW}
          h={win.h}
          anchor="center"
        />
      </div>

      {/* Hairline pane divider */}
      <div
        style={{
          position: "absolute",
          left: win.viewW,
          top: 0,
          width: PANE_DIVIDER,
          height: win.h,
          background: TOKENS.aeLine,
          zIndex: 2,
        }}
      />

      {/* Timeline layer rows pane (right) */}
      <div
        style={{
          position: "absolute",
          left: win.viewW + PANE_DIVIDER,
          top: 0,
          width: listW,
          height: win.h,
          overflow: "hidden",
          background: tier.surface,
        }}
      >
        <CropFeed
          feed={win.feed}
          roi={ROI_LIST}
          w={listW}
          h={win.h}
          anchor="topleft"
        />
      </div>

      {/* Hero active brand-red edge accent (Decompose) */}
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

      {/* Minimal dark tag strip */}
      <div
        style={{
          position: "absolute",
          left: 10,
          ...tagVertStyle,
          zIndex: 5,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: win.hero ? "6px 12px" : "5px 10px",
          background: "rgba(11, 12, 16, 0.90)",
          borderLeft: `2px solid ${active ? COLOR.brand : TOKENS.aeLine}`,
          borderRadius: 0,
          fontFamily: TYPE.uiFont,
          fontSize: win.hero ? 20 : 18,
          fontWeight: TYPE.uiBold,
          letterSpacing: "0.05em",
          lineHeight: 1.15,
          color: active ? "#F5F5F7" : "#C4C6CE",
          whiteSpace: "nowrap",
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            background: active ? TOKENS.accent : "#4A4D58",
            flex: "0 0 auto",
          }}
        />
        {win.label}
      </div>
    </div>
  );
};

export const SceneD: React.FC<{ t: number }> = ({ t }) => {
  if (t < T0 || t >= T1) return null;

  const globalFrame = Math.round(t * FPS);
  const localFrame = globalFrame - F_IN;

  // Back-tier whip progress also drives the stage scrim retraction so the entire
  // right stage clears to the bright #f7f7f7 drafting grid by f378 (zero ghosts).
  const backWhipU = seg(
    globalFrame,
    TIER_MOTION[0].whip.startFrame,
    TIER_MOTION[0].whip.endFrame,
  );
  const backWhip = backWhipU * backWhipU * backWhipU;
  if (backWhip >= 1) return null;

  // Monotonic depth-parallax travel across B26.0-32.5 (f290..f362).
  const travel = aepTravel(seg(t, T0, beatToSec(32.5)), {
    head: 0.25,
    tail: 0.35,
  });

  const scrimSpan = STAGE_W - STAGE_MIN_X;
  const scrimLeft = STAGE_MIN_X + scrimSpan * backWhip;
  const scrimWidth = scrimSpan * (1 - backWhip);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {/* Subtle dark stage scrim on x >= STAGE_MIN_X that wipes off cleanly with the back tier */}
      <div
        style={{
          position: "absolute",
          left: scrimLeft,
          top: 0,
          width: scrimWidth,
          height: STAGE_H,
          background: "rgba(10, 12, 16, 0.42)",
          zIndex: 1,
        }}
      />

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
