import React from "react";
import {
  GridRef,
  MASTER_GRID,
  buildLeftChromeRig,
  leftChromeOpenProgress,
} from "../design/rig.ts";

// Left-column copy owned by the chrome layer (Issue #30 + Issue #32 structural restore).
// Anchored inside the L2/L4 `descMatteSlot` of our 4-layer decoupled rig so Scene D's
// left copy strictly tracks Logo/Heading aperture (y=546..883 matte window) instead of
// colliding with static top:648/706 values.
// During Scene E (t >= 371/24), the matte closes (h=337->27) and restored Heading [15]
// (y=746..812) + Logo [18] (y=435..695) return cleanly via P 5..12 without overlay collision.

import { COLOR, TYPE } from "../design/tokens.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";

const JP = TYPE.uiFont;
const T0_D = CUT_FRAMES.D[0] / FPS; // f290 (B26.0)
const T1_D = CUT_FRAMES.D[1] / FPS; // f379 (B34.0)

const grid = new GridRef(MASTER_GRID);

const ramp = (t: number, a: number, b: number) =>
  Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (x: number) => x * x * (3 - 2 * x);

export const LeftCopy: React.FC<{ t: number }> = ({ t }) => {
  const dActive = t >= T0_D && t < T1_D;
  if (!dActive) return null;

  const dIn = smooth(ramp(t, T0_D - 0.04, T0_D + 0.16));
  if (dIn <= 0) return null;

  const { nodes } = buildLeftChromeRig(grid, { openProgress: leftChromeOpenProgress(t) });
  const matte = nodes.get("descMatteSlot")!.worldRect!;

  return (
    <div
      style={{
        position: "absolute",
        left: matte.x,
        top: matte.y,
        width: matte.w,
        height: matte.h,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 6,
          top: 32,
          width: matte.w - 12,
          opacity: dIn,
          transform: `translateY(${(1 - dIn) * 10}px)`,
          fontFamily: JP,
          color: "#111",
        }}
      >
        {/* The micro label is a label, not a whisper: at 1080x1080 the
            old 13px sat at ~11 effective pixels and disappeared against
            the drafting grid. The shared scale's meta size is 16px with
            the confirmed tracking, and the body line below it is set in
            the confirmed ink rather than in a grey that the grid ate. */}
        <div
          style={{
            fontSize: TYPE.scale.meta,
            fontWeight: TYPE.uiBold,
            letterSpacing: TYPE.tracking.meta * 12,
            marginBottom: 16,
            color: COLOR.ink,
          }}
        >
          AE WORKFLOW
        </div>
        <div
          style={{
            fontSize: TYPE.scale.heading,
            fontWeight: TYPE.uiBold,
            lineHeight: TYPE.leading.heading,
            letterSpacing: TYPE.tracking.heading,
            color: COLOR.ink,
          }}
        >
          After Effectsで、
        </div>
        <div
          style={{
            fontSize: TYPE.scale.heading,
            fontWeight: TYPE.uiBold,
            lineHeight: TYPE.leading.heading,
            letterSpacing: TYPE.tracking.heading,
            color: COLOR.ink,
          }}
        >
          そのまま動かせる。
        </div>
        <div
          style={{
            marginTop: 16,
            fontSize: TYPE.scale.body,
            fontWeight: TYPE.uiRegular,
            color: COLOR.ink,
            opacity: 0.72,
            lineHeight: TYPE.leading.body,
            letterSpacing: TYPE.tracking.body,
          }}
        >
          分解した筆画がレイヤーとして動く
        </div>
      </div>
    </div>
  );
};
