import React from "react";
import { Sequence, Video, staticFile } from "remotion";
import { AE_UI, COLOR, LINE } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";
import { aepSettle, aepTravel, seg } from "../design/easing.ts";

// Scene D — SPEC §5 D「機能」 (docs/SPEC.md @ 71214f3, docs/GOAL.md G2/P1).
//
// The section asks for SEVERAL of Restro's real capabilities shown IN
// PARALLEL — not one operation blown up, not the features one after
// another. So the stage is a workspace of THREE windows cut from ONE
// take, at three different scales, sharing one camera move:
//
//   W_view   large  460x432 — the comp viewer. The payoff: the 筆 has
//            been decomposed into independent strokes, four of them are
//            selected (red AE control handles) and dragged clear of the
//            character.
//   W_layers medium 312x475 — the After Effects timeline's layer list.
//            The proof of decomposition: "SOURCE 筆" is replaced by
//            thirteen "STROKE_*_runs4" rows, four of them highlighted as
//            the selected ones.
//   W_panel  small  112x640 — the Restro plugin panel: the whole
//            function set (Decompose / Merge / Refine) with the cursor
//            arriving at Decompose.
//
// The three windows are ONE playhead: every window shows the same
// source frame of the same take at the same moment, so the causality is
// readable — the button is pressed while the layer list generates while
// the character stands in the viewer. A window never shows a different
// take, and a different function is never shown as if it were the same
// operation.
//
// Recording (authoritative): assets/rec/ae-decompose-ui.mp4 — 2560x1440,
// 24fps, 403 frames / 16.79s. Event times MEASURED on the delivered
// file (the capture timeline and the delivered file disagree, so every
// number below was read off the shipped mp4):
//
//   t=3.80        the cursor arrives at the Restro panel's Decompose button
//   t=4.58        the click — AE's blue busy spinner replaces the cursor
//   t=4.96..5.83  the thirteen STROKE_*_runs4 rows land in the layer list
//   t=5.83..9.58  NOTHING happens in AE (the take's idle gap)
//   t=9.58..10.50 four shift-clicks; the red control handles build
//   t=11.88       four layers selected
//   t=12.17..13.04 the group drag — the strokes leave the character
//   t=13.04..     the separated result holds
//
// The idle gap is CUT OUT (see SEGMENTS). The previous plan sat on it,
// so the payoff was a single-frame flash and the rest of the scene was
// a freeze; nothing is lost by cutting it, because nothing changes in
// AE during it. The cuts themselves land on the beats: the first cut
// is the click, the second is the moment the handles are complete.

const T0 = 281 / 24;
const T1 = 371 / 24 + 0.42;
const FPS = 24;
/** The scene's own first frame (f281). */
const F_IN = 281;
const SRC_W = 2560;
const SRC_H = 1440;

type Roi = { x: number; y: number; w: number; h: number };

// ---------------------------------------------------------------------------
// The three ROIs, in SOURCE pixels of assets/rec/ae-decompose-ui.mp4.
// Each one was extracted from the delivered file at the exact rectangle
// and read, so the crops are verified against the footage rather than
// assumed.
// ---------------------------------------------------------------------------

/**
 * The comp viewer: the character 筆 (ink x955..1445 / y280..780) plus
 * the corridor the four selected strokes travel through during the
 * group drag (they end at x855..1260 / y215..375, carrying their red
 * AE control handles). The rectangle keeps the whole glyph AND the
 * separated strokes inside the frame at every source time of the scene,
 * and leaves a white margin on the right for the panel window to sit
 * over without ever covering a stroke.
 */
const ROI_VIEWER: Roi = { x: 835, y: 200, w: 640, h: 600 };

/**
 * The timeline's layer list: the row numbers (x106..113), the layer
 * colour chips, the shape-layer stars (x134..144), the "Layer Name"
 * header and every "STROKE_*_runs4" name (x150..254), rows y985..1242.
 * The right edge stops in the empty gutter before the next column, so
 * no name is ever cut.
 */
const ROI_LAYERS: Roi = { x: 84, y: 980, w: 192, h: 272 };

/**
 * The Restro plugin panel: the three function buttons with their
 * captions — Decompose (icon x2442..2469 / y514..541, caption
 * y552..559), Merge (icon y701..728, caption y739..749), Refine (icon
 * y888..915, caption y926..933) — and the cursor that lands on
 * Decompose.
 */
const ROI_PANEL: Roi = { x: 2418, y: 502, w: 74, h: 436 };

// ---------------------------------------------------------------------------
// The playhead. Source frames are integers (24 fps), so the segments
// butt together exactly and the cut is a cut, not a drift.
// ---------------------------------------------------------------------------

interface Segment {
  /** first source frame of the segment */
  srcFrom: number;
  /** last source frame of the segment (exclusive) */
  srcTo: number;
  /** screen frames the segment occupies */
  frames: number;
}

const SEGMENTS: Segment[] = [
  // t3.00 -> 4.58: the cursor crosses to the Restro panel and presses
  // Decompose (the click lands exactly on the segment boundary, so it
  // lands on the scene's cut — and on the last frame of the stage's
  // assembly).
  { srcFrom: 72, srcTo: 110, frames: 22 },
  // t4.58 -> 5.83: the busy state on the button, and the thirteen
  // STROKE_*_runs4 rows land in the layer list.
  { srcFrom: 110, srcTo: 140, frames: 20 },
  // t9.58 -> 10.50: the four shift-clicks; the red control handles
  // build on the four strokes. (Cuts over the take's idle gap,
  // t5.83..9.58, in which nothing in AE changes.)
  { srcFrom: 230, srcTo: 252, frames: 10 },
  // t10.50 -> 12.17: the fourth stroke joins the selection.
  { srcFrom: 252, srcTo: 292, frames: 16 },
  // t12.17 -> 13.04: the group drag — the strokes leave the character.
  { srcFrom: 292, srcTo: 313, frames: 14 },
  // t13.04 -> 13.50: the separated result holds.
  { srcFrom: 313, srcTo: 324, frames: 8 },
];

const SEG_START: number[] = (() => {
  const out: number[] = [];
  let at = 0;
  for (const s of SEGMENTS) {
    out.push(at);
    at += s.frames;
  }
  return out;
})();

// ---------------------------------------------------------------------------
// The windows. Their inner boxes are sized to each ROI's aspect, so the
// crop fills the window exactly — no letterbox, no accidental cut.
// ---------------------------------------------------------------------------

interface Arrive {
  /** first screen frame of the arrival */
  from: number;
  /** last screen frame of the arrival */
  to: number;
  /** "travel" for the window that comes in from outside, "settle" for
   *  the windows that are set down onto the stage */
  kind: "travel" | "settle";
  /** where the window comes from */
  dx: number;
  dy: number;
}

interface WinSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  roi: Roi;
  arrive: Arrive;
  /** the elevation: the deeper the window sits, the further back it is */
  lift: "back" | "mid" | "front";
}

/**
 * The rig starts just inside the stage's left edge: the windows carry a
 * drop shadow and the camera push widens the rig, and neither may
 * bleed into the confirmed left information column (which ends at
 * x460).
 */
const RIG_X = STAGE_MIN_X + 10;

const W_VIEW: WinSpec = {
  id: "W_VIEW",
  x: RIG_X,
  y: 40,
  w: 460,
  h: 432,
  roi: ROI_VIEWER,
  // The largest window is set down last, on the beat of the click.
  arrive: { from: 4, to: 13, kind: "settle", dx: -46, dy: 12 },
  lift: "back",
};

const W_LAYERS: WinSpec = {
  id: "W_LAYERS",
  x: 617,
  y: 500,
  w: 340,
  h: 480,
  roi: ROI_LAYERS,
  arrive: { from: 0, to: 7, kind: "settle", dx: -18, dy: 40 },
  lift: "mid",
};

const W_PANEL: WinSpec = {
  id: "W_PANEL",
  x: 935,
  y: 40,
  w: 112,
  h: 640,
  roi: ROI_PANEL,
  // The narrowest window travels in from the right, over the white
  // margin of the viewer — the first thing to arrive is the cause. It
  // starts late enough that the outgoing gallery has already left the
  // stage.
  arrive: { from: -4, to: 4, kind: "travel", dx: 130, dy: 0 },
  lift: "front",
};

const WINDOWS: WinSpec[] = [W_VIEW, W_LAYERS, W_PANEL];

// ---------------------------------------------------------------------------
// Chrome. The frame weight and the frame colour are shared tokens; the
// drop shadow is a LOCAL exception (tokens.ts has no elevation token
// and must not be edited here). Its tint is COLOR.halo at a low alpha,
// and it is kept small enough that the shadow of the leftmost window
// never reaches x460.
// ---------------------------------------------------------------------------

const FRAME_W = LINE.card;
const FRAME_COLOR = COLOR.chrome;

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
 * One window's footage: the whole playhead, laid into the window's
 * content box. Every window renders the SAME segments at the SAME
 * source times, so the three views of the take are synchronised.
 */
const WindowFootage: React.FC<{ win: WinSpec }> = ({ win }) => {
  const innerW = win.w - FRAME_W * 2;
  const innerH = win.h - FRAME_W * 2;
  const vb = coverBox(win.roi, innerW, innerH);
  return (
    <>
      {SEGMENTS.map((s, i) => {
        const rate = (s.srcTo - s.srcFrom) / s.frames;
        return (
          <Sequence
            key={i}
            from={F_IN + SEG_START[i]}
            durationInFrames={s.frames}
            layout="none"
          >
            <div
              style={{
                position: "absolute",
                left: vb.left,
                top: vb.top,
                width: vb.width,
                height: vb.height,
              }}
            >
              <Video
                src={staticFile("assets/rec/ae-decompose-ui.mp4")}
                trimBefore={s.srcFrom}
                playbackRate={rate}
                muted
                style={{ width: "100%", height: "100%", display: "block" }}
              />
            </div>
          </Sequence>
        );
      })}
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
  // three windows travel together and the stage never reads as a set
  // of stills. The push is the only global motion; it is monotonic
  // (aepTravel), never a drift or a wobble.
  const push = aepTravel(seg(t, T0 + 0.25, T1 - 0.15));

  // The rig's own centre, used as the camera's pivot.
  const PIVOT = "768px 510px";

  // Left-column copy is chrome-owned (video/src/layout/LeftCopy.tsx,
  // Issue #30) — scenes never paint the left information column, and
  // nothing here is placed left of the stage.

  // The rig recedes as the closing act takes over: the scene stays
  // mounted for ten frames past the cut so the restored artwork can be
  // seen travelling OUT of the viewer it came from, instead of the
  // interface being switched off under it (the independent review of
  // r38: "the application view disappears in a hard jump to the
  // enlarged character; the artwork doesn't visibly travel out of the
  // viewer").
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
          transform: `translate(${-6 * push}px, ${-9 * push}px) scale(${
            1 + 0.035 * push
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
