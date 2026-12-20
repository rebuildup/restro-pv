import React from "react";
import { Sequence, Video, staticFile } from "remotion";
import { AE_UI, COLOR, GRID, LINE, TOKENS, TYPE } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";
import { aepSettle, aepTravel, seg } from "../design/easing.ts";
import {
  CUT_BEATS,
  beatToFrame,
  clamp01,
  easeInCubic,
  expoOut,
  seg as beatSeg,
} from "../design/timeScore.ts";

// Scene D — SPEC §5 D「機能」 (docs/SPEC.md @ 71214f3, docs/GOAL.md G2/P1).
//
// The section asks for SEVERAL of Restro's real capabilities shown IN
// PARALLEL — not one operation blown up, not the features one after
// another. r50 showed three windows of ONE Decompose take, which reads
// as a single operation. This scene is a bench of FOUR takes, one per
// capability, all rolling at the same time:
//
//   Decompose  assets/rec/ae-decompose-take2.mp4 — "Restro: Decompose"
//              runs on the selected SOURCE 筆: the layer list gains
//              thirteen STROKE_*_runs4 rows while the glyph itself is
//              untouched (decomposition changes the document, not the
//              picture).
//   Merge      assets/rec/ae-merge-ui.mp4 — "Restro: Merge" runs on
//              the selected strokes: the thirteen rows collapse back
//              into one layer (the reply: items=1 created=1
//              removed=13).
//   Refine     assets/rec/ae-refine-ui.mp4 — "Restro: Refine" runs on
//              the selected strokes: the stroke set is rebuilt
//              (items=8 created=8 removed=4) and the strokes redraw.
//   Stroke edit assets/rec/ae-stroke-edit-ui.mp4 — a Position keyframe
//              on one stroke is moved, so the glyph separates on
//              camera: proof that the strokes are independent objects,
//              not a flat image.
//
// Every window is a DIFFERENT take of the same REC-FUNC comp (筆, the
// real plugin's own output), so no two windows are the same operation
// relabelled. Each region stacks the two regions that carry the
// causality: the comp viewer on top (the result the viewer sees) and
// the timeline's layer list below (the operation's evidence).
//
// r64 review still read the four framed windows as "separate pasted
// screenshots" on a "technical dashboard": equal chrome, equal labels,
// a grid competing behind them, and no single instrument they belong
// to. This revision rebuilds the stage as ONE bench — a single framed
// instrument with a header, internal channels and a progress rule —
// so the four takes read as four functions of one product, not four
// applications. The grid is dimmed by a stage scrim while the bench is
// up, the function tags light their red tick while their operation is
// actually on screen, and the takes are trimmed so each operation
// lands inside the scene instead of before it.
//
// Recording notes: the takes are WGC captures of the live AE workspace
// (2576x1456, 24fps). The plugin commands were executed through
// app.executeCommand on the real Restro menu commands — the Electron
// panel cannot be clicked synthetically — and the replies are recorded
// in .tmp/rec-func/op.log (restro.reply.v1). Source times below were
// measured on the delivered mp4s with verification/rec-func/audit-take.py:
//
//   decompose  op cluster t=2.9..5.7s  (rows land, viewer repaints)
//   merge      op cluster t=3.3..5.3s  (rows collapse, huge timeline diff)
//   refine     op cluster t=4.7..7.1s  (rows rebuild, strokes redraw)
//   animate    op cluster t=10.8..12.0s (keyframe move, stroke separates)
//
// The Restro panel itself is not in these takes (AE 2027 keeps it
// docked and the toggle state was not stable across runs); the
// function names on the tags are the scene's own labels, and the
// command names match the plugin's real menu items.

const T0 = 281 / 24;
// The bench stays mounted past the nominal cut so its recede can
// complete UNDER the returning artwork instead of being switched off
// mid-fade (r65 review: the D->E hand-off still read as a gap).
const T1 = 371 / 24 + 1.25;
const FPS = 24;
/** The scene's own first frame (f281). */
const F_IN = 281;
const SRC_W = 2576;
const SRC_H = 1456;

type Roi = { x: number; y: number; w: number; h: number };

// ---------------------------------------------------------------------------
// ROIs in SOURCE pixels of the 2576x1456 takes. All four takes share the
// same REC-FUNC workspace layout, so the regions are common:
//
//   ROI_VIEW  the comp viewer's glyph area — the #f7f7f7 canvas is
//             ~(370,0,986,748); the crop keeps the whole 筆 glyph plus
//             the corridor a separated stroke travels through.
//   ROI_LIST  the timeline's layer rows — the band y≈780..1140 where
//             the takes' frame diffs actually concentrate.
// ---------------------------------------------------------------------------

const ROI_VIEW: Roi = { x: 430, y: 150, w: 900, h: 680 };
// The layer rows live across the take's lower band: measured on
// ae-decompose-take2.mp4 (frame diff t=2.5 vs t=6.0) the operation's
// rows land and change in y≈860..1100, x≈40..2160 — the earlier
// y752..950 window sat ABOVE the action and read as a static field.
// This ROI covers the whole band and stops at the names column's right
// edge: at the strip's ~380px width a wider ROI would shrink the row
// text below legibility (r68 review: "row changes not clearly
// perceptible"). The strips are top-left anchored so every channel
// shows the same source region — names column first, rows below —
// regardless of strip size.
const ROI_LIST: Roi = { x: 40, y: 780, w: 620, h: 360 };

// ---------------------------------------------------------------------------
// One feed = one take's operation window. trimBefore is in SOURCE frames
// (24fps); the segment plays at ~real speed so the operation reads as it
// happened, then the window holds the result.
// ---------------------------------------------------------------------------

interface Feed {
  src: string;
  /** first source frame shown */
  from: number;
  /** source frames shown */
  frames: number;
  /** screen frames the feed occupies (>= frames keeps ~1:1) */
  screenFrames: number;
}

interface RegionSpec {
  id: string;
  label: string;
  /** one-line plain-language outcome, so the four channels are
      distinguishable by WHAT THEY DO, not only by title (r69 review:
      "distinguishable by title only; demonstrated behavior is not") */
  desc: string;
  /** position inside the bench frame, bench-local px */
  x: number;
  y: number;
  w: number;
  h: number;
  view: Feed;
  list: Feed;
  arrive: { from: number; to: number; kind: "travel" | "settle"; dx: number; dy: number };
  /**
   * Scene-local frame range (f0 = the scene's first frame) during which
   * this feed's operation cluster is actually on screen. The tag's red
   * tick is lit only inside this range, so the bench marks WHICH
   * function is working at each moment instead of labelling four
   * identical always-on windows.
   */
  op: readonly [number, number];
}

// Each feed opens BEFORE its operation cluster so the region shows the
// populated "before" state (viewer glyph + full layer list) and the
// operation lands as a visible change inside the scene. The trims are
// chosen so the four operation clusters land staggered across the
// scene's ~100 frames — Decompose's row-build runs most of the scene,
// Stroke edit separates first, Merge collapses next, Refine rebuilds
// last — instead of all four piles landing in the same second (r64
// review: "little visible internal operation").
const DECOMPOSE: Feed = {
  src: "assets/rec/ae-decompose-take2.mp4",
  from: 36, // t≈1.5s — pre-op state, then the command lands ~2.9s
  frames: 104, // t≈1.5..5.8s — rows land and hold
  screenFrames: 106,
};
const MERGE: Feed = {
  src: "assets/rec/ae-merge-ui.mp4",
  from: 33, // t≈1.4s — selection made, rows still expanded
  frames: 110, // t≈1.4..6.0s — collapse runs ~3.3..5.3s, then holds
  screenFrames: 112,
};
const REFINE: Feed = {
  src: "assets/rec/ae-refine-ui.mp4",
  from: 58, // t≈2.4s — pre-rebuild state
  frames: 112, // t≈2.4..7.1s — rebuild ~4.7..7.1s, redraw, hold
  screenFrames: 114,
};
const STROKE: Feed = {
  src: "assets/rec/ae-stroke-edit-ui.mp4",
  from: 225, // t≈9.4s — pre-separation state, keyframe about to move
  frames: 105, // t≈9.4..13.8s — separation ~10.8..12.0s, then holds
  screenFrames: 109,
};

/**
 * The bench is ONE instrument, not four applications: a single framed
 * panel with a header, four internal channels and a progress rule.
 * Four horizontal tracks stacked inside the one bench — the instrument
 * reads as a single timeline of operations, not four pasted windows.
 * Each track pairs the two regions that carry the causality SIDE BY
 * SIDE: the comp viewer on the left (the result the viewer sees,
 * ~190px so the glyph is actually readable — the r67 review read the
 * 62px strips as "white canvas with black blocks") and the timeline's
 * layer list on the right (the operation's evidence, showing the full
 * measured row band y≈780..1140). Decompose is the entry operation and
 * takes the tallest track.
 */
const REGIONS: RegionSpec[] = [
  {
    id: "DECOMPOSE",
    label: "Decompose",
    desc: "1つの筆画グループ → 13のストロークレイヤー",
    x: 10,
    y: 92,
    w: 574,
    h: 250,
    view: DECOMPOSE,
    list: DECOMPOSE,
    arrive: { from: -2, to: 14, kind: "travel", dx: -140, dy: 0 },
    op: [33, 99],
  },
  {
    id: "MERGE",
    label: "Merge",
    desc: "13のストロークレイヤー → 1つのグループ",
    x: 10,
    y: 350,
    w: 574,
    h: 220,
    view: MERGE,
    list: MERGE,
    arrive: { from: 2, to: 20, kind: "settle", dx: -40, dy: 24 },
    op: [46, 96],
  },
  {
    id: "REFINE",
    label: "Refine",
    desc: "ストロークを再構成して描き直す",
    x: 10,
    y: 578,
    w: 574,
    h: 220,
    view: REFINE,
    list: REFINE,
    arrive: { from: 6, to: 24, kind: "settle", dx: 40, dy: -20 },
    op: [54, 100],
  },
  {
    id: "STROKE",
    label: "Stroke edit",
    desc: "1本のストロークをキーで独立して動かす",
    x: 10,
    y: 806,
    w: 574,
    h: 220,
    view: STROKE,
    list: STROKE,
    arrive: { from: 10, to: 28, kind: "travel", dx: 110, dy: 26 },
    op: [35, 66],
  },
];

/**
 * The bench frame: one panel holding all four channels. It starts just
 * inside the stage's left edge — the confirmed left information column
 * ends at x460 and the stage begins at x480.
 */
const BENCH = { x: STAGE_MIN_X + 4, y: 34, w: 594, h: 1040 };
const HEADER_H = 46;
/** Scene-local frames over which the header's progress rule travels. */
const PROGRESS_SPAN = 96;

// ---------------------------------------------------------------------------
// Chrome. One frame, one shadow — the channels inside have none, so the
// bench reads as a single object. The shadow tint is COLOR.halo at a low
// alpha; it is kept small enough that it never reaches x460.
// ---------------------------------------------------------------------------

const FRAME_W = LINE.card;
const FRAME_COLOR = COLOR.chrome;

const SHADOW = "0 14px 30px rgba(16, 20, 24, 0.34)";

/**
 * Uniform cover of `roi` inside a w x h box. `anchor` picks which part of
 * the roi survives the crop when the box is narrower than the scaled roi:
 * "center" (default) keeps the roi's middle, "left" keeps its left edge —
 * the layer list's name column must never be centre-cropped away.
 */
function coverBox(roi: Roi, w: number, h: number, anchor: "center" | "left" | "topleft" = "center") {
  const s = Math.max(w / roi.w, h / roi.h);
  const left =
    anchor === "center" ? w / 2 - (roi.x + roi.w / 2) * s : -roi.x * s;
  const top =
    anchor === "topleft" ? -roi.y * s : h / 2 - (roi.y + roi.h / 2) * s;
  return {
    scale: s,
    width: SRC_W * s,
    height: SRC_H * s,
    left,
    top,
  };
}

/**
 * One cropped feed of a take: the whole operation segment, laid into
 * the channel's content box.
 */
const CropFeed: React.FC<{ feed: Feed; roi: Roi; w: number; h: number; anchor?: "center" | "left" | "topleft" }> = ({
  feed,
  roi,
  w,
  h,
  anchor,
}) => {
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
      <Sequence
        from={F_IN}
        durationInFrames={feed.screenFrames}
        layout="none"
      >
        <Video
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

/**
 * One channel's footage: the viewer crop over the layer-list crop, both
 * from the SAME take at the SAME source times, so the two regions stay
 * synchronised. The function tag floats over the footage's top-left —
 * it is chrome of the bench, not a bar of the window.
 */
const VIEW_W = 300;
const GAP_W = 8;
const TAG_H = 24;

const RegionFootage: React.FC<{ reg: RegionSpec; f: number }> = ({ reg, f }) => {
  const contentH = reg.h - TAG_H;
  const listW = reg.w - VIEW_W - GAP_W;
  const active = f >= reg.op[0] && f <= reg.op[1];
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: TAG_H,
          width: VIEW_W,
          height: contentH,
          overflow: "hidden",
        }}
      >
        <CropFeed feed={reg.view} roi={ROI_VIEW} w={VIEW_W} h={contentH} />
      </div>
      <div
        style={{
          position: "absolute",
          left: VIEW_W + GAP_W,
          top: TAG_H,
          width: listW,
          height: contentH,
          overflow: "hidden",
          borderLeft: `1px solid ${AE_UI.panelAlt}`,
        }}
      >
        <CropFeed feed={reg.list} roi={ROI_LIST} w={listW} h={contentH} anchor="topleft" />
      </div>
      {/* The function tag: lit with the brand tick only while this
          channel's operation is actually running on screen. */}
      <div
        style={{
          position: "absolute",
          left: 10,
          top: 10,
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          gap: 9,
          padding: "7px 13px",
          background: "rgba(12, 12, 14, 0.88)",
          borderLeft: `3px solid ${active ? COLOR.brand : "rgba(255,255,255,0.16)"}`,
          fontFamily: TYPE.uiFont,
          fontSize: TYPE.scale.body,
          fontWeight: TYPE.uiBold,
          letterSpacing: "0.05em",
          color: active ? "#f4f4f4" : "#b9b9c0",
          whiteSpace: "nowrap",
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: active ? COLOR.brand : "#4a4a52",
            flex: "0 0 auto",
          }}
        />
        {reg.label}
      </div>
      {/* The outcome line: what this operation actually did, in plain
          words. r69 review: the four rows were "distinguishable by
          title only" — the captions make each channel's result readable
          without decoding the screen capture. */}
      <div
        style={{
          position: "absolute",
          left: 10,
          right: 10,
          bottom: 6,
          zIndex: 2,
          padding: "4px 10px",
          background: "rgba(10, 10, 12, 0.78)",
          fontFamily: TYPE.uiFont,
          fontSize: TYPE.scale.meta,
          fontWeight: TYPE.uiBold,
          letterSpacing: "0.04em",
          color: "#d8d8de",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {reg.desc}
      </div>
    </>
  );
};

/**
 * The arrival of one channel: the movement carries it, and a four-frame
 * opacity ramp rides along at the head of the arrival so the channel is
 * not simply switched on. The bench's overflow clips the travel, so a
 * channel slides in from behind the bench's own edge.
 */
function arrivalOf(reg: RegionSpec, f: number) {
  const { from, to, kind, dx, dy } = reg.arrive;
  const u = seg(f, from, to);
  const opacity = seg(f, from, from + 2);
  if (kind === "travel") {
    // A camera arrive: a short head, a long glide, a gentle stop.
    const p = aepTravel(u, { head: 0.28, tail: 0.72 });
    return {
      opacity,
      transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px) scale(${
        0.94 + 0.06 * p
      })`,
    };
  }
  // Set down: a small pull-back, the travel, a hair of overshoot.
  const p = aepSettle(u, { anticipate: 0.18, pullback: 0.12, overshoot: 0.05 });
  return {
    opacity,
    transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px) scale(${
      0.96 + 0.04 * p
    })`,
  };
}

const DRegion: React.FC<{ reg: RegionSpec; f: number }> = ({ reg, f }) => {
  const a = arrivalOf(reg, f);
  // While this channel's operation is on screen, a red keyline marks it
  // as the working channel — the tag tick alone was too subtle to read
  // as "this is what is happening now" (r65 review).
  const opRamp =
    seg(f, reg.op[0], reg.op[0] + 4) * (1 - seg(f, reg.op[1] - 4, reg.op[1]));
  return (
    <div
      style={{
        position: "absolute",
        left: reg.x,
        top: reg.y,
        width: reg.w,
        height: reg.h,
        opacity: a.opacity,
        transform: a.transform,
        transformOrigin: "50% 50%",
        overflow: "hidden",
        background: AE_UI.backing,
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.07), inset 0 0 0 2px rgba(229,21,21,${(0.6 * opRamp).toFixed(3)})`,
      }}
    >
      <RegionFootage reg={reg} f={f} />
    </div>
  );
};

export const SceneD: React.FC<{ t: number }> = ({ t }) => {
  // The scene's own window (f281..f370). The stage mounts it here, so
  // there is no lead-in: the first frame is the first frame of the
  // proof.
  if (t < T0 || t >= T1) return null;

  const f = Math.round(t * FPS) - F_IN;

  // ONE camera move for the bench: a slow shared push, so the channels
  // travel together and the stage never reads as a set of stills. The
  // push is the only global motion; it is monotonic (aepTravel), never
  // a drift or a wobble.
  const push = aepTravel(seg(t, T0 + 0.25, T1 - 0.15));

  // The rig's own centre, used as the camera's pivot.
  const PIVOT = "768px 560px";

  // The rig recedes as the closing act takes over: the scene stays
  // mounted well past the cut so the bench can fade out UNDER the
  // returning artwork — the hand-off is one space, not a switch.
  const recede = 1 - seg(f, 96, 110);

  // The header's progress rule: the bench is an instrument, so it shows
  // its own elapsed time. Continuous motion for the whole scene, in
  // the brand colour — the film's one red accent on the stage.
  const progress = Math.min(1, Math.max(0, f / PROGRESS_SPAN));

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity: recede,
      }}
    >
      {/* The stage scrim: dims the drafting grid behind the bench so the
          instrument reads as the subject, not as one more panel on the
          grid (r64 review: "the persistent grid background competes").
          It covers the stage only — the confirmed left column is
          chrome-owned and untouched. */}
      <div
        style={{
          position: "absolute",
          left: STAGE_MIN_X,
          top: 0,
          width: 1080 - STAGE_MIN_X,
          height: 1080,
          background: "rgba(10, 12, 14, 0.5)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(${-9 * push}px, ${-13 * push}px) scale(${
            1 + 0.05 * push
          })`,
          transformOrigin: PIVOT,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: BENCH.x,
            top: BENCH.y,
            width: BENCH.w,
            height: BENCH.h,
            boxSizing: "border-box",
            border: `${FRAME_W}px solid ${FRAME_COLOR}`,
            background: AE_UI.panel,
            boxShadow: SHADOW,
            overflow: "hidden",
          }}
        >
          {/* Header: the instrument's own title plate. */}
          <div
            style={{
              position: "absolute",
              left: FRAME_W,
              top: FRAME_W,
              right: FRAME_W,
              height: HEADER_H - FRAME_W,
              background: AE_UI.panelAlt,
              display: "flex",
              alignItems: "center",
              padding: "0 18px",
              fontFamily: TYPE.uiFont,
              fontSize: TYPE.scale.step,
              fontWeight: TYPE.uiBold,
              letterSpacing: "0.08em",
              color: "#ececf0",
            }}
          >
            Restro — 機能
          </div>
          {/* Progress rule: the bench's own clock, in brand red. */}
          <div
            style={{
              position: "absolute",
              left: FRAME_W + 18,
              right: FRAME_W + 18,
              top: FRAME_W + HEADER_H - 9,
              height: 3,
              background: "rgba(255, 255, 255, 0.10)",
            }}
          >
            <div
              style={{
                width: `${(progress * 100).toFixed(2)}%`,
                height: "100%",
                background: COLOR.brand,
              }}
            />
          </div>
          {REGIONS.map((reg) => (
            <DRegion key={reg.id} reg={reg} f={f} />
          ))}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// Scene D Storyboard (Issue #43 / docs/design/11-storyboard-spec.md Cut D)
//
// Deterministic 2-phrase × 3-tier depth architecture (B26.0–34.0):
//   - Phrase 1 (B26.0–30.0): D1-BACK / D1-MID (hero) / D1-FRONT
//   - Phrase 2 (B30.0–32.5): D2-BACK / D2-MID (hero) / D2-FRONT
//   - 3-Tier Staggered Whip Exit (B32.5–34.0): ghost outlines + cubic
//     acceleration along exact exitTo vectors with depth-linked scaling.
//
// Right stage is hard-clipped strictly to x in [460, 1080].
// ZERO Math.random(), ZERO explanatory overlay banners.
// ===========================================================================

type DepthTier = "BACK" | "MID-HERO" | "FRONT";

interface DepthWindowBase {
  id:
    | "D1-BACK"
    | "D1-MID"
    | "D1-FRONT"
    | "D2-BACK"
    | "D2-MID"
    | "D2-FRONT";
  depth: DepthTier;
  z: number;
  x: number;
  y: number;
  w: number;
  h: number;
  surface: string;
  border: string;
  enterBeat: number;
}

interface Phrase1Window extends DepthWindowBase {
  id: "D1-BACK" | "D1-MID" | "D1-FRONT";
  exitBeat: number;
}

interface Phrase2Window extends DepthWindowBase {
  id: "D2-BACK" | "D2-MID" | "D2-FRONT";
  exitStart: number;
  exitEnd: number;
  exitTo: { x: number; y: number; scale: number };
}

const DEPTH_SHADOW: Record<DepthTier, string> = {
  BACK: "0 6px 16px rgba(0, 0, 0, 0.16)",
  "MID-HERO": "0 16px 36px rgba(0, 0, 0, 0.34)",
  FRONT: "0 26px 52px rgba(0, 0, 0, 0.46)",
};

const D_PHRASE_1: readonly Phrase1Window[] = [
  {
    id: "D1-BACK",
    depth: "BACK",
    z: 10,
    x: 615,
    y: 68,
    w: 540,
    h: 310,
    surface: TOKENS.aeBack,
    border: TOKENS.aeLine,
    enterBeat: 26.0,
    exitBeat: 29.8,
  },
  {
    id: "D1-MID",
    depth: "MID-HERO",
    z: 20,
    x: 506,
    y: 278,
    w: 500,
    h: 460,
    surface: TOKENS.aeMid,
    border: "#383C47",
    enterBeat: 26.3,
    exitBeat: 29.9,
  },
  {
    id: "D1-FRONT",
    depth: "FRONT",
    z: 30,
    x: 688,
    y: 684,
    w: 430,
    h: 250,
    surface: TOKENS.aeFront,
    border: "#3F4350",
    enterBeat: 27.2,
    exitBeat: 30.0,
  },
] as const;

const D_PHRASE_2: readonly Phrase2Window[] = [
  {
    id: "D2-BACK",
    depth: "BACK",
    z: 10,
    x: 642,
    y: -36,
    w: 490,
    h: 380,
    surface: TOKENS.aeBack,
    border: TOKENS.aeLine,
    enterBeat: 30.0,
    exitStart: 33.1,
    exitEnd: 34.0,
    exitTo: { x: 642, y: -480, scale: 0.9 },
  },
  {
    id: "D2-MID",
    depth: "MID-HERO",
    z: 20,
    x: 496,
    y: 264,
    w: 515,
    h: 430,
    surface: TOKENS.aeMid,
    border: "#383C47",
    enterBeat: 30.3,
    exitStart: 32.8,
    exitEnd: 33.6,
    exitTo: { x: 240, y: 120, scale: 1.18 },
  },
  {
    id: "D2-FRONT",
    depth: "FRONT",
    z: 30,
    x: 564,
    y: 650,
    w: 560,
    h: 345,
    surface: TOKENS.aeFront,
    border: "#3F4350",
    enterBeat: 31.0,
    exitStart: 32.5,
    exitEnd: 33.3,
    exitTo: { x: 564, y: 1140, scale: 1.32 },
  },
] as const;

const D1_TIMELINE_BARS = [
  { index: 0, label: "解_s01", color: TOKENS.accent },
  { index: 1, label: "解_s02", color: TOKENS.secondary },
  { index: 2, label: "解_s03", color: "#71717A" },
  { index: 3, label: "解_s04", color: "#52525B" },
  { index: 4, label: "解_s05", color: TOKENS.secondary },
  { index: 5, label: "解_s06", color: "#71717A" },
] as const;

const D2_KEYFRAME_TRACKS = [
  { y: 52, color: TOKENS.accent, k1: 214, k2: 330 },
  { y: 94, color: "#71717A", k1: 244, k2: 362 },
  { y: 136, color: TOKENS.secondary, k1: 274, k2: 392 },
  { y: 178, color: "#D4D4D8", k1: 304, k2: 422 },
  { y: 220, color: "#71717A", k1: 334, k2: 452 },
  { y: 262, color: TOKENS.accent, k1: 364, k2: 482 },
] as const;

// ---------------------------------------------------------------------------
// Per-window SVG contents (local coords 0..w, 0..h — exact SSOT geometry)
// ---------------------------------------------------------------------------

const D1BackContent: React.FC<{ beat: number }> = ({ beat }) => {
  const playheadU = clamp01(beatSeg(beat, 26.2, 29.8));
  const playheadX = 116 + playheadU * 390;

  return (
    <svg
      width={540}
      height={310}
      viewBox="0 0 540 310"
      style={{ display: "block" }}
    >
      <title>AE Timeline Chained Stroke Layers</title>
      {D1_TIMELINE_BARS.map((bar) => {
        const i = bar.index;
        const barStart = 26.15 + i * 0.14;
        const barReveal = expoOut(beatSeg(beat, barStart, barStart + 0.45));
        const maxW = 390 - i * 24;
        const barW = Math.max(0, maxW * barReveal);
        const y = 32 + i * 42;
        return (
          <g key={bar.label}>
            <rect x={14} y={y} width={92} height={22} fill={TOKENS.aeMid} />
            <text
              x={22}
              y={y + 16}
              fontSize={12.5}
              fontWeight={700}
              fill="#D4D4D8"
              fontFamily="monospace"
            >
              {bar.label}
            </text>
            <rect
              x={116 + i * 24}
              y={y}
              width={barW}
              height={22}
              fill={bar.color}
              opacity={0.88}
            />
          </g>
        );
      })}
      <line
        x1={playheadX}
        y1={14}
        x2={playheadX}
        y2={292}
        stroke={TOKENS.accent}
        strokeWidth={2}
      />
      <polygon
        points={`${playheadX - 5},14 ${playheadX + 5},14 ${playheadX},22`}
        fill={TOKENS.accent}
      />
    </svg>
  );
};

const D1MidContent: React.FC<{ beat: number }> = ({ beat }) => {
  const decomposeU = expoOut(beatSeg(beat, 26.5, 27.6));
  const handleAlpha = clamp01(beatSeg(beat, 26.85, 27.35));

  return (
    <svg
      width={500}
      height={460}
      viewBox="0 0 500 460"
      style={{ display: "block" }}
    >
      <title>Decomposed Closed Filled Contours</title>
      <text
        x={78}
        y={375}
        fontSize={345}
        fontWeight={900}
        fill="none"
        stroke={TOKENS.aeLine}
        strokeWidth={1.5}
        fontFamily="sans-serif"
      >
        解
      </text>
      <polygon points="116,192 134,192 134,366 116,366" fill="#D4D4D8" />
      <polygon
        points="122,192 228,192 228,366 210,366 210,210 122,210"
        fill="#71717A"
      />
      <polygon points="130,246 214,246 214,262 130,262" fill={TOKENS.mutedLight} />
      <polygon points="130,298 214,298 214,314 130,314" fill={TOKENS.mutedLight} />
      <polygon points="164,204 180,204 180,310 164,310" fill="#D4D4D8" />
      <path
        d="M 250 106 L 372 106 C 368 176, 354 212, 322 216 L 314 196 C 338 192, 346 164, 350 126 L 250 126 Z"
        fill="#D4D4D8"
      />
      <path
        d="M 292 114 L 312 116 C 304 170, 284 206, 256 228 L 242 214 C 266 194, 284 162, 292 114 Z"
        fill="#71717A"
      />
      <polygon points="256,254 370,254 370,270 256,270" fill={TOKENS.mutedLight} />
      <polygon points="242,310 386,310 386,328 242,328" fill="#D4D4D8" />
      {/* Crossing strokes highlighted in secondary blue */}
      <polygon points="308,220 326,220 326,376 308,376" fill={TOKENS.secondary} />
      <path
        d="M 144 118 L 222 118 L 190 192 L 172 184 L 196 136 L 144 136 Z"
        fill={TOKENS.secondary}
      />
      {/* Hero restored brush stroke in accent red with subtle lift */}
      <g
        transform={`translate(${(-6 * decomposeU).toFixed(2)}, ${(-4 * decomposeU).toFixed(2)})`}
      >
        <path
          d="M 150 88 L 170 92 C 156 140, 136 178, 112 206 L 96 194 C 118 168, 136 134, 150 88 Z"
          fill={TOKENS.accent}
        />
        <g opacity={handleAlpha}>
          <rect
            x={88}
            y={80}
            width={88}
            height={132}
            fill="none"
            stroke={TOKENS.secondary}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <rect
            x={85}
            y={77}
            width={6}
            height={6}
            fill={TOKENS.paper}
            stroke={TOKENS.secondary}
            strokeWidth={1.5}
          />
          <rect
            x={173}
            y={77}
            width={6}
            height={6}
            fill={TOKENS.paper}
            stroke={TOKENS.secondary}
            strokeWidth={1.5}
          />
          <rect
            x={85}
            y={209}
            width={6}
            height={6}
            fill={TOKENS.paper}
            stroke={TOKENS.secondary}
            strokeWidth={1.5}
          />
          <rect
            x={173}
            y={209}
            width={6}
            height={6}
            fill={TOKENS.paper}
            stroke={TOKENS.secondary}
            strokeWidth={1.5}
          />
        </g>
      </g>
    </svg>
  );
};

const D1FrontContent: React.FC<{ beat: number }> = ({ beat }) => {
  const pulse = clamp01(beatSeg(beat, 27.6, 27.95)) * (1 - clamp01(beatSeg(beat, 28.0, 28.35)));
  const decomposeFill = pulse > 0.05 ? "#FF2A2A" : TOKENS.accent;

  return (
    <svg
      width={430}
      height={250}
      viewBox="0 0 430 250"
      style={{ display: "block" }}
    >
      <title>Restro Native AEGP Panel</title>
      <rect x={0} y={0} width={430} height={28} fill="#1B1D24" />
      <text
        x={16}
        y={19}
        fontSize={12}
        fontWeight={700}
        fill={TOKENS.mutedLight}
        fontFamily="sans-serif"
      >
        Restro — AEGP Panel
      </text>
      <line x1={0} y1={28} x2={430} y2={28} stroke={TOKENS.aeLine} strokeWidth={1} />
      <rect x={18} y={44} width={122} height={38} fill={decomposeFill} />
      <text
        x={79}
        y={68}
        textAnchor="middle"
        fontSize={14.5}
        fontWeight={800}
        fill="#FFFFFF"
        fontFamily="sans-serif"
      >
        Decompose
      </text>
      <rect x={150} y={44} width={102} height={38} fill={TOKENS.aeBack} />
      <text
        x={201}
        y={68}
        textAnchor="middle"
        fontSize={14.5}
        fontWeight={700}
        fill="#D4D4D8"
        fontFamily="sans-serif"
      >
        Merge
      </text>
      <rect x={262} y={44} width={102} height={38} fill={TOKENS.aeBack} />
      <text
        x={313}
        y={68}
        textAnchor="middle"
        fontSize={14.5}
        fontWeight={700}
        fill="#D4D4D8"
        fontFamily="sans-serif"
      >
        Refine
      </text>
      <line x1={18} y1={100} x2={394} y2={100} stroke={TOKENS.aeLine} strokeWidth={1} />
      <rect x={18} y={116} width={180} height={34} fill={TOKENS.secondary} />
      <text
        x={30}
        y={138}
        fontSize={13}
        fontWeight={700}
        fill="#FFFFFF"
        fontFamily="sans-serif"
      >
        ● 1画ごとレイヤー
      </text>
      <rect x={206} y={116} width={180} height={34} fill="#1B1D24" />
      <text
        x={218}
        y={138}
        fontSize={13}
        fontWeight={600}
        fill={TOKENS.mutedLight}
        fontFamily="sans-serif"
      >
        ○ 1レイヤーグループ
      </text>
      <rect x={18} y={166} width={116} height={30} fill="#1B1D24" />
      <text
        x={76}
        y={186}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight={600}
        fill={TOKENS.mutedLight}
        fontFamily="sans-serif"
      >
        Keep
      </text>
      <rect x={144} y={166} width={116} height={30} fill={TOKENS.aeLine} />
      <text
        x={202}
        y={186}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight={800}
        fill="#FFFFFF"
        fontFamily="sans-serif"
      >
        ● Hide
      </text>
      <rect x={270} y={166} width={116} height={30} fill="#1B1D24" />
      <text
        x={328}
        y={186}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight={600}
        fill={TOKENS.mutedLight}
        fontFamily="sans-serif"
      >
        Delete
      </text>
    </svg>
  );
};

const D2BackContent: React.FC = () => (
  <svg
    width={490}
    height={380}
    viewBox="0 0 490 380"
    style={{ display: "block" }}
  >
    <title>Closed Contours Bezier Optimization</title>
    <polygon points="94,90 338,90 338,106 94,106" fill={TOKENS.muted} />
    <polygon points="70,154 358,154 358,172 70,172" fill={TOKENS.secondary} />
    <polygon points="86,218 338,218 338,234 86,234" fill={TOKENS.muted} />
    <polygon points="118,104 132,104 132,222 118,222" fill={TOKENS.mutedLight} />
    <polygon points="178,104 192,104 192,222 178,222" fill={TOKENS.accent} />
    <polygon points="238,104 252,104 252,222 238,222" fill={TOKENS.mutedLight} />
    <polygon points="296,104 310,104 310,222 296,222" fill={TOKENS.mutedLight} />
    <rect
      x={67}
      y={151}
      width={6}
      height={6}
      fill={TOKENS.paper}
      stroke={TOKENS.secondary}
      strokeWidth={1.5}
    />
    <rect
      x={355}
      y={151}
      width={6}
      height={6}
      fill={TOKENS.paper}
      stroke={TOKENS.secondary}
      strokeWidth={1.5}
    />
    <rect
      x={175}
      y={101}
      width={6}
      height={6}
      fill={TOKENS.paper}
      stroke={TOKENS.accent}
      strokeWidth={1.5}
    />
    <rect
      x={175}
      y={219}
      width={6}
      height={6}
      fill={TOKENS.paper}
      stroke={TOKENS.accent}
      strokeWidth={1.5}
    />
    <polygon points="90,262 106,264 92,316 76,312" fill="#71717A" />
    <polygon points="162,262 178,262 182,316 166,316" fill="#71717A" />
    <polygon points="236,262 252,262 262,316 246,316" fill={TOKENS.accent} />
    <polygon points="306,262 322,258 342,314 326,318" fill="#71717A" />
  </svg>
);

const D2MidContent: React.FC<{ beat: number }> = ({ beat }) => {
  const handleReveal = expoOut(beatSeg(beat, 30.55, 31.15));

  return (
    <svg
      width={515}
      height={430}
      viewBox="0 0 515 430"
      style={{ display: "block" }}
    >
      <title>Bezier Handles and Centre Anchor</title>
      <polygon
        points="122,154 254,154 254,178 114,178"
        fill={TOKENS.secondary}
        opacity={0.72}
      />
      <polygon points="174,184 196,180 218,264 196,270" fill={TOKENS.muted} />
      <path
        d="M 306 86 L 332 92 C 316 168, 296 228, 268 280 L 244 266 C 270 218, 290 162, 306 86 Z"
        fill={TOKENS.muted}
      />
      <polygon points="298,154 452,154 452,178 292,178" fill={TOKENS.muted} />
      <polygon points="354,184 376,180 402,264 380,270" fill={TOKENS.muted} />
      <path
        d="M 136 82 L 166 90 C 146 174, 114 244, 70 306 L 42 288 C 84 232, 116 164, 136 82 Z"
        fill="rgba(229, 21, 21, 0.34)"
        stroke={TOKENS.accent}
        strokeWidth={2.5}
      />
      <g opacity={handleReveal}>
        <line
          x1={166}
          y1={90}
          x2={144}
          y2={186}
          stroke={TOKENS.paper}
          strokeWidth={1.5}
        />
        <line
          x1={70}
          y1={306}
          x2={118}
          y2={232}
          stroke={TOKENS.paper}
          strokeWidth={1.5}
        />
        <rect
          x={162}
          y={86}
          width={8}
          height={8}
          fill="#FFFFFF"
          stroke={TOKENS.accent}
          strokeWidth={2}
        />
        <rect
          x={66}
          y={302}
          width={8}
          height={8}
          fill="#FFFFFF"
          stroke={TOKENS.accent}
          strokeWidth={2}
        />
        <circle cx={144} cy={186} r={4.5} fill="#FFFFFF" />
        <circle cx={118} cy={232} r={4.5} fill="#FFFFFF" />
      </g>
      {/* Centre anchor crosshair */}
      <circle
        cx={108}
        cy={194}
        r={14}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={2}
      />
      <line x1={88} y1={194} x2={128} y2={194} stroke="#FFFFFF" strokeWidth={1.8} />
      <line x1={108} y1={174} x2={108} y2={214} stroke="#FFFFFF" strokeWidth={1.8} />
    </svg>
  );
};

const D2FrontContent: React.FC<{ beat: number }> = ({ beat }) => {
  const playheadU = clamp01(beatSeg(beat, 31.1, 32.6));
  const playheadX = 214 + playheadU * 268;

  return (
    <svg
      width={560}
      height={345}
      viewBox="0 0 560 345"
      style={{ display: "block" }}
    >
      <title>Staggered Keyframe Diamond Timeline</title>
      <polygon points="88,44 102,44 102,124 88,124" fill={TOKENS.accent} />
      <polygon points="48,68 62,62 78,104 64,110" fill="#71717A" />
      <polygon points="130,62 144,68 126,110 112,104" fill={TOKENS.secondary} />
      <polygon points="36,120 154,120 154,134 36,134" fill={TOKENS.paper} />
      <path
        d="M 74 134 L 88 134 C 84 174, 68 200, 46 216 L 36 204 C 56 190, 70 168, 74 134 Z"
        fill={TOKENS.mutedLight}
      />
      <path
        d="M 106 134 L 120 134 L 120 194 C 120 200, 126 202, 154 202 L 154 216 L 120 216 C 110 216, 106 208, 106 196 Z"
        fill={TOKENS.accent}
      />
      <line x1={184} y1={24} x2={184} y2={296} stroke={TOKENS.aeLine} strokeWidth={1.5} />
      {D2_KEYFRAME_TRACKS.map((t) => (
        <g key={t.y}>
          <line
            x1={198}
            y1={t.y}
            x2={514}
            y2={t.y}
            stroke={TOKENS.aeBack}
            strokeWidth={1.5}
          />
          <rect
            x={t.k1}
            y={t.y - 6}
            width={t.k2 - t.k1}
            height={12}
            fill={t.color}
            opacity={0.88}
          />
          <polygon
            points={`${t.k1},${t.y - 8} ${t.k1 + 8},${t.y} ${t.k1},${t.y + 8} ${t.k1 - 8},${t.y}`}
            fill={TOKENS.paper}
            stroke={t.color}
            strokeWidth={2}
          />
          <polygon
            points={`${t.k2},${t.y - 8} ${t.k2 + 8},${t.y} ${t.k2},${t.y + 8} ${t.k2 - 8},${t.y}`}
            fill={TOKENS.paper}
            stroke={t.color}
            strokeWidth={2}
          />
        </g>
      ))}
      <line
        x1={playheadX}
        y1={24}
        x2={playheadX}
        y2={296}
        stroke={TOKENS.accent}
        strokeWidth={2}
      />
    </svg>
  );
};

// ---------------------------------------------------------------------------
// Transform helpers
// ---------------------------------------------------------------------------

function phrase1Motion(spec: Phrase1Window, beat: number) {
  const enterU = expoOut(beatSeg(beat, spec.enterBeat, spec.enterBeat + 0.45));
  const exitU = easeInCubic(beatSeg(beat, spec.exitBeat, spec.exitBeat + 0.24));

  let dx = 0;
  let dy = 0;
  let scale = 1;

  if (spec.id === "D1-BACK") {
    dx = (1 - enterU) * 260 - exitU * 140;
    dy = -exitU * 180;
  } else if (spec.id === "D1-MID") {
    dy = (1 - enterU) * 140 - exitU * 190;
    dx = -exitU * 110;
    scale = 0.96 + 0.04 * enterU - 0.04 * exitU;
  } else {
    dy = (1 - enterU) * 56 - exitU * 140;
    dx = (1 - enterU) * 44 - exitU * 80;
    scale = 0.9 + 0.1 * enterU;
  }

  const opacity = clamp01(enterU * 2.2) * (1 - exitU);
  return { dx, dy, scale, opacity };
}

function phrase2Motion(spec: Phrase2Window, beat: number) {
  const enterU = expoOut(beatSeg(beat, spec.enterBeat, spec.enterBeat + 0.42));
  const exitU = easeInCubic(beatSeg(beat, spec.exitStart, spec.exitEnd));

  let enterDx = 0;
  let enterDy = 0;
  let enterScale = 1;

  if (spec.id === "D2-BACK") {
    enterDx = (1 - enterU) * 140;
    enterDy = -(1 - enterU) * 80;
  } else if (spec.id === "D2-MID") {
    enterDy = (1 - enterU) * 110;
    enterScale = 0.96 + 0.04 * enterU;
  } else {
    enterDy = (1 - enterU) * 64;
    enterScale = 0.92 + 0.08 * enterU;
  }

  const exitDx = (spec.exitTo.x - spec.x) * exitU;
  const exitDy = (spec.exitTo.y - spec.y) * exitU;
  const exitScale = 1 + (spec.exitTo.scale - 1) * exitU;

  return {
    dx: enterDx + exitDx,
    dy: enterDy + exitDy,
    scale: enterScale * exitScale,
    opacity: clamp01(enterU * 2.4) * (1 - 0.16 * exitU),
    exitU,
  };
}

// ---------------------------------------------------------------------------
// Storyboard Export (Beat 26.0–34.0 / 290–379f)
// ---------------------------------------------------------------------------

export const SceneDStoryboard: React.FC<{ beat: number; frame: number }> = ({
  beat,
  frame,
}) => {
  const [cutStart, cutEnd] = CUT_BEATS.D;
  if (beat < cutStart || beat >= cutEnd) return null;

  // Derived purely for deterministic verification / frame-exact parity.
  const whipStartFrame = beatToFrame(32.5);
  const inWhipExit = beat >= 32.5 || frame >= whipStartFrame;
  const trailAlpha = inWhipExit ? clamp01(beatSeg(beat, 32.5, 32.9)) * 0.88 : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: GRID.leftGuardX,
        top: 0,
        width: GRID.w - GRID.leftGuardX,
        height: GRID.h,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {/* Inner 1080×1080 coordinate space shifted so SSOT x coordinates map 1:1 */}
      <div
        style={{
          position: "absolute",
          left: -GRID.leftGuardX,
          top: 0,
          width: GRID.w,
          height: GRID.h,
        }}
      >
        {/* Phrase 1: B26.0–30.0 */}
        {beat < 30.25 &&
          D_PHRASE_1.map((spec) => {
            const m = phrase1Motion(spec, beat);
            if (m.opacity <= 0.005) return null;
            return (
              <div
                key={spec.id}
                style={{
                  position: "absolute",
                  left: spec.x,
                  top: spec.y,
                  width: spec.w,
                  height: spec.h,
                  zIndex: spec.z,
                  background: spec.surface,
                  border: `2px solid ${spec.border}`,
                  boxSizing: "border-box",
                  boxShadow: DEPTH_SHADOW[spec.depth],
                  overflow: "hidden",
                  opacity: m.opacity,
                  transformOrigin: "50% 50%",
                  transform: `translate(${m.dx.toFixed(2)}px, ${m.dy.toFixed(2)}px) scale(${m.scale.toFixed(4)})`,
                }}
              >
                {spec.id === "D1-BACK" && <D1BackContent beat={beat} />}
                {spec.id === "D1-MID" && <D1MidContent beat={beat} />}
                {spec.id === "D1-FRONT" && <D1FrontContent beat={beat} />}
              </div>
            );
          })}

        {/* Phrase 2 Ghost Outlines during 3-Tier Whip Exit (B32.5–34.0) */}
        {inWhipExit &&
          D_PHRASE_2.map((spec) => (
            <div
              key={`${spec.id}-ghost`}
              style={{
                position: "absolute",
                left: spec.x,
                top: spec.y,
                width: spec.w,
                height: spec.h,
                zIndex: spec.z - 5,
                background: "rgba(24, 24, 27, 0.12)",
                border: `2.5px dashed ${spec.border}`,
                boxSizing: "border-box",
                opacity: 0.22,
              }}
            />
          ))}

        {/* Phrase 2 Active Depth Layers: B30.0–34.0 */}
        {beat >= 30.0 &&
          D_PHRASE_2.map((spec) => {
            const m = phrase2Motion(spec, beat);
            if (m.opacity <= 0.005) return null;
            return (
              <div
                key={spec.id}
                style={{
                  position: "absolute",
                  left: spec.x,
                  top: spec.y,
                  width: spec.w,
                  height: spec.h,
                  zIndex: spec.z,
                  background: spec.surface,
                  border: `2px solid ${spec.border}`,
                  boxSizing: "border-box",
                  boxShadow: DEPTH_SHADOW[spec.depth],
                  overflow: "hidden",
                  opacity: m.opacity,
                  transformOrigin: "0 0",
                  transform: `translate(${m.dx.toFixed(2)}px, ${m.dy.toFixed(2)}px) scale(${m.scale.toFixed(4)})`,
                }}
              >
                {spec.id === "D2-BACK" && <D2BackContent />}
                {spec.id === "D2-MID" && <D2MidContent beat={beat} />}
                {spec.id === "D2-FRONT" && <D2FrontContent beat={beat} />}
              </div>
            );
          })}

        {/* Whip-exit trajectory vectors (B32.5–34.0) */}
        {trailAlpha > 0.01 && (
          <svg
            width={GRID.w}
            height={GRID.h}
            viewBox={`0 0 ${GRID.w} ${GRID.h}`}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              zIndex: 40,
              opacity: trailAlpha,
              pointerEvents: "none",
            }}
          >
            <title>Whip Exit Trajectories</title>
            <defs>
              <marker
                id="scened-whip-arrow"
                markerWidth={10}
                markerHeight={7}
                refX={8}
                refY={3.5}
                orient="auto"
              >
                <polygon points="0 0, 10 3.5, 0 7" fill={TOKENS.accent} />
              </marker>
            </defs>
            {D_PHRASE_2.map((s) => {
              const x1 = Math.min(1020, s.x + s.w * 0.45);
              const y1 = Math.max(80, Math.min(980, s.y + s.h * 0.45));
              const x2 = Math.max(
                476,
                Math.min(1050, s.x + (s.exitTo.x - s.x) * 0.52 + s.w * 0.45),
              );
              const y2 = Math.max(
                24,
                Math.min(1056, s.y + (s.exitTo.y - s.y) * 0.52 + s.h * 0.45),
              );
              return (
                <line
                  key={`${s.id}-trail`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={TOKENS.accent}
                  strokeWidth={3}
                  strokeDasharray="10 6"
                  markerEnd="url(#scened-whip-arrow)"
                />
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
};
