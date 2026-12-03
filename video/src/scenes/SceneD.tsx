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
//   W_decompose  assets/rec/ae-decompose-take2.mp4 — "Restro: Decompose"
//                runs on the selected SOURCE 筆: the layer list gains
//                thirteen STROKE_*_runs4 rows while the glyph itself is
//                untouched (decomposition changes the document, not the
//                picture).
//   W_merge      assets/rec/ae-merge-ui.mp4 — "Restro: Merge" runs on
//                the selected strokes: the thirteen rows collapse back
//                into one layer (the reply: items=1 created=1
//                removed=13).
//   W_refine     assets/rec/ae-refine-ui.mp4 — "Restro: Refine" runs on
//                the selected strokes: the stroke set is rebuilt
//                (items=8 created=8 removed=4) and the strokes redraw.
//   W_stroke     assets/rec/ae-stroke-edit-ui.mp4 — a Position keyframe
//                on one stroke is moved, so the glyph separates on
//                camera: proof that the strokes are independent objects,
//                not a flat image.
//
// Every window is a DIFFERENT take of the same REC-FUNC comp (筆, the
// real plugin's own output), so no two windows are the same operation
// relabelled. Each window stacks the two regions that carry the
// causality: the comp viewer on top (the result the viewer sees) and
// the timeline's layer list below (the operation's evidence). The
// windows share one camera push and arrive on the scene's beats.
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
// function names on the window tabs are the scene's own labels, and the
// command names match the plugin's real menu items.

const T0 = 281 / 24;
const T1 = 371 / 24 + 0.42;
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
//   ROI_LIST  the timeline's layer rows — names and switches, rows
//             y~890..1130, the name column plus the columns beside it.
// ---------------------------------------------------------------------------

const ROI_VIEW: Roi = { x: 430, y: 150, w: 900, h: 680 };
const ROI_LIST: Roi = { x: 56, y: 884, w: 660, h: 252 };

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

interface WinSpec {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  view: Feed;
  list: Feed;
  arrive: { from: number; to: number; kind: "travel" | "settle"; dx: number; dy: number };
  lift: "back" | "mid" | "front";
  /** viewer share of the content box; lower values give the layer list more room */
  viewShare?: number;
  /** hero windows get a brand-red edge so the focal point survives the contact-sheet scale */
  accent?: boolean;
}

// Each feed opens BEFORE its operation cluster so the window shows the
// populated "before" state (viewer glyph + full layer list) and the
// operation lands as a visible change instead of the panel sitting
// empty or half-drawn. r63 review: Merge/Refine read as blank panels
// because the takes started mid-operation.
const DECOMPOSE: Feed = {
  src: "assets/rec/ae-decompose-take2.mp4",
  from: 36, // t≈1.5s — pre-op state, then the command lands ~2.9s
  frames: 104, // t≈1.5..5.8s — rows land and hold
  screenFrames: 106,
};
const MERGE: Feed = {
  src: "assets/rec/ae-merge-ui.mp4",
  from: 30, // t≈1.25s — selection made, rows still expanded
  frames: 100, // t≈1.25..5.4s — collapse runs ~3.3..5.3s, then holds
  screenFrames: 104,
};
const REFINE: Feed = {
  src: "assets/rec/ae-refine-ui.mp4",
  from: 58, // t≈2.4s — pre-rebuild state
  frames: 112, // t≈2.4..7.1s — rebuild ~4.7..7.1s, redraw, hold
  screenFrames: 114,
};
const STROKE: Feed = {
  src: "assets/rec/ae-stroke-edit-ui.mp4",
  from: 248, // t≈10.3s — keyframe already moved, separation underway
  frames: 90, // t≈10.3..14.0s — separation, hold
  screenFrames: 92,
};

/**
 * The rig starts just inside the stage's left edge: the windows carry a
 * drop shadow and the camera push widens the rig, and neither may
 * bleed into the confirmed left information column (which ends at
 * x460).
 */
// The bench is not a four-equal dashboard. Decompose is the entry
// operation and takes the large left window; Merge and Refine are its
// two consequences and stack at a readable secondary size on the right;
// Stroke edit is the independence proof and runs as a wide lower band,
// aligned to the rig's baseline instead of floating as a detached card.
const RIG_X = STAGE_MIN_X + 10;
const RIGHT_X = RIG_X + 352;
const RIGHT_W = 228;

const W_DECOMPOSE: WinSpec = {
  id: "W_DECOMPOSE",
  label: "Decompose",
  x: RIG_X,
  y: 46,
  w: 344,
  h: 706,
  view: DECOMPOSE,
  list: DECOMPOSE,
  arrive: { from: -2, to: 14, kind: "travel", dx: -120, dy: 0 },
  lift: "back",
  // The hero carries the film's one red accent so the focal point is
  // readable at delivery scale (r60-r63 reviews: no brand colour on
  // the stage, hierarchy unreadable).
  accent: true,
};

const W_MERGE: WinSpec = {
  id: "W_MERGE",
  label: "Merge",
  x: RIGHT_X,
  y: 56,
  w: RIGHT_W,
  h: 330,
  view: MERGE,
  list: MERGE,
  arrive: { from: 4, to: 22, kind: "settle", dx: -30, dy: 26 },
  lift: "mid",
  viewShare: 0.5,
};

const W_REFINE: WinSpec = {
  id: "W_REFINE",
  label: "Refine",
  x: RIGHT_X,
  y: 406,
  w: RIGHT_W,
  h: 330,
  view: REFINE,
  list: REFINE,
  arrive: { from: 10, to: 30, kind: "settle", dx: 30, dy: -20 },
  lift: "mid",
  viewShare: 0.5,
};

// The stroke-edit take proves stroke independence rather than hosting a
// plugin command, so it reads as the bench's evidence strip: wide,
// lower, and aligned with the other windows' baseline instead of a
// fourth equal card. It arrives with the row, not after it.
const W_STROKE: WinSpec = {
  id: "W_STROKE",
  label: "Stroke edit",
  x: RIG_X,
  y: 812,
  w: 556,
  h: 224,
  view: STROKE,
  list: STROKE,
  arrive: { from: 16, to: 38, kind: "travel", dx: 90, dy: 40 },
  lift: "front",
  viewShare: 0.6,
};

const WINDOWS: WinSpec[] = [W_DECOMPOSE, W_MERGE, W_REFINE, W_STROKE];

// ---------------------------------------------------------------------------
// Chrome. The frame weight and the frame colour are shared tokens; the
// drop shadow is a LOCAL exception (tokens.ts has no elevation token
// and must not be edited here). Its tint is COLOR.halo at a low alpha,
// and it is kept small enough that the shadow of the leftmost window
// never reaches x460.
// ---------------------------------------------------------------------------

const FRAME_W = LINE.card;
const FRAME_COLOR = COLOR.chrome;
const LABEL_H = 30;

const SHADOW: Record<WinSpec["lift"], string> = {
  back: "0 6px 16px rgba(16, 20, 24, 0.20)",
  mid: "0 8px 18px rgba(16, 20, 24, 0.22)",
  front: "0 10px 20px rgba(16, 20, 24, 0.24)",
};

/** Uniform cover of `roi` inside a w x h box, then centre the roi. */
function coverBox(roi: Roi, w: number, h: number) {
  const s = Math.max(w / roi.w, h / roi.h);
  return {
    scale: s,
    width: SRC_W * s,
    height: SRC_H * s,
    left: w / 2 - (roi.x + roi.w / 2) * s,
    top: h / 2 - (roi.y + roi.h / 2) * s,
  };
}

/**
 * One cropped feed of a take: the whole operation segment, laid into
 * the window's content box.
 */
const CropFeed: React.FC<{ feed: Feed; roi: Roi; w: number; h: number }> = ({
  feed,
  roi,
  w,
  h,
}) => {
  const vb = coverBox(roi, w, h);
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
 * One window's footage: the viewer crop over the layer-list crop, both
 * from the SAME take at the SAME source times, so the two regions stay
 * synchronised.
 */
const WindowFootage: React.FC<{ win: WinSpec }> = ({ win }) => {
  const innerW = win.w - FRAME_W * 2;
  const innerH = win.h - FRAME_W * 2 - LABEL_H; // room for the label tab
  // Split: the viewer keeps most of the box (it carries the result), the
  // layer list gets the rest (it carries the operation's evidence). The
  // wide stroke strip gives the viewer still more room because its proof
  // is the separated stroke, not the row count.
  const viewH = Math.round(innerH * (win.viewShare ?? 0.58));
  const listH = innerH - viewH;
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: innerW,
          height: viewH,
          overflow: "hidden",
        }}
      >
        <CropFeed feed={win.view} roi={ROI_VIEW} w={innerW} h={viewH} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: viewH,
          width: innerW,
          height: listH,
          overflow: "hidden",
          borderTop: `1px solid ${AE_UI.panelAlt}`,
        }}
      >
        <CropFeed feed={win.list} roi={ROI_LIST} w={innerW} h={listH} />
      </div>
      {/* The function label: the scene's own caption naming the real
          command this take executed. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: viewH + listH,
          width: innerW,
          height: LABEL_H,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: AE_UI.panel,
          color: AE_UI.text,
          fontFamily: TYPE.uiFont,
          fontSize: TYPE.scale.body,
          letterSpacing: "0.08em",
        }}
      >
        Restro: {win.label}
      </div>
    </>
  );
};

/**
 * The arrival of one window: the movement carries it, and a four-frame
 * opacity ramp rides along at the head of the arrival so the window is
 * not simply switched on.
 */
function arrivalOf(win: WinSpec, f: number) {
  const { from, to, kind, dx, dy } = win.arrive;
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

const DWindow: React.FC<{ win: WinSpec; f: number }> = ({ win, f }) => {
  const a = arrivalOf(win, f);
  return (
    <div
      style={{
        position: "absolute",
        left: win.x,
        top: win.y,
        width: win.w,
        height: win.h,
        opacity: a.opacity,
        transform: a.transform,
        transformOrigin: "50% 50%",
        boxShadow: SHADOW[win.lift],
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          border: `${FRAME_W}px solid ${FRAME_COLOR}`,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: FRAME_W,
            top: FRAME_W,
            width: win.w - FRAME_W * 2,
            height: win.h - FRAME_W * 2,
            overflow: "hidden",
            background: AE_UI.backing,
          }}
        >
          <WindowFootage win={win} />
        </div>
        {win.accent ? (
          <div
            style={{
              position: "absolute",
              left: FRAME_W,
              top: FRAME_W,
              bottom: FRAME_W,
              width: 6,
              background: COLOR.brand,
            }}
          />
        ) : null}
      </div>
    </div>
  );
};

export const SceneD: React.FC<{ t: number }> = ({ t }) => {
  // The scene's own window (f281..f370). The stage mounts it here, so
  // there is no lead-in: the first frame is the first frame of the
  // proof.
  if (t < T0 || t >= T1) return null;

  const f = Math.round(t * FPS) - F_IN;

  // ONE camera move for the whole rig: a slow shared push, so the
  // windows travel together and the stage never reads as a set of
  // stills. The push is the only global motion; it is monotonic
  // (aepTravel), never a drift or a wobble.
  const push = aepTravel(seg(t, T0 + 0.25, T1 - 0.15));

  // The rig's own centre, used as the camera's pivot.
  const PIVOT = "768px 560px";

  // Left-column copy is chrome-owned (video/src/layout/LeftCopy.tsx,
  // Issue #30) — scenes never paint the left information column, and
  // nothing here is placed left of the stage.

  // The rig recedes as the closing act takes over: the scene stays
  // mounted for ten frames past the cut so the restored artwork can be
  // seen travelling OUT of the viewer it came from, instead of the
  // interface being switched off under it.
  const recede = 1 - seg(f, 90, 100);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity: recede,
      }}
    >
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
        {WINDOWS.map((win) => (
          <DWindow key={win.id} win={win} f={f} />
        ))}
      </div>
    </div>
  );
};
