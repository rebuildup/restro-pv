import React from "react";
import { Sequence, Video, staticFile } from "remotion";
import { AE_UI, COLOR, LINE, TYPE } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";
import { aepSettle, aepTravel, seg } from "../design/easing.ts";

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
  /** viewer strip width. Decompose/Merge prove themselves in the layer
      list (rows appearing/collapsing), so they get a narrower viewer;
      Refine/Stroke edit prove themselves in the viewer (strokes
      redrawing/separating), so they get the wide one — r70 codex review:
      "Refine and Stroke edit are hardest to distinguish". */
  viewW: number;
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
    viewW: 250,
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
    viewW: 250,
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
    viewW: 340,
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
    viewW: 340,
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
const GAP_W = 8;
const TAG_H = 24;

const RegionFootage: React.FC<{ reg: RegionSpec; f: number }> = ({ reg, f }) => {
  const contentH = reg.h - TAG_H;
  const viewW = reg.viewW;
  const listW = reg.w - viewW - GAP_W;
  const active = f >= reg.op[0] && f <= reg.op[1];
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: TAG_H,
          width: viewW,
          height: contentH,
          overflow: "hidden",
        }}
      >
        <CropFeed feed={reg.view} roi={ROI_VIEW} w={viewW} h={contentH} />
      </div>
      <div
        style={{
          position: "absolute",
          left: viewW + GAP_W,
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
  // r72 review: at full strength until f96 the bench competed with the
  // returning artwork for a beat too long ("the 筆 covers the feature
  // panel while its labels and timelines are still visible"). The
  // recede now starts on the cut itself and completes ~0.5s sooner, so
  // the interface is already yielding while the character grows out of
  // where the viewer was.
  const recede = 1 - seg(f, 89, 101);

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
