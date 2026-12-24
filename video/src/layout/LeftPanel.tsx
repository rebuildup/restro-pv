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
// Fade out cleanly across f364..f372 (15.17..15.50s) BEFORE the left matte
// begins closing at 15.50s so D->E (f378->f379) never shows a 1-frame snap.
const T_OUT_START = 358 / FPS;
const T_OUT_END = 365 / FPS;
const GRID_HALO =
  "0 0 6px #f7f7f7, 0 0 12px #f7f7f7, 0 0 2px #f7f7f7";

const grid = new GridRef(MASTER_GRID);

const ramp = (t: number, a: number, b: number) =>
  Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (x: number) => x * x * (3 - 2 * x);

export const LeftCopy: React.FC<{ t: number }> = ({ t }) => {
  const dActive = t >= T0_D && t < T_OUT_END;
  if (!dActive) return null;

  const dIn = smooth(ramp(t, T0_D - 0.04, T0_D + 0.16));
  const dOut = 1 - smooth(ramp(t, T_OUT_START, T_OUT_END));
  const alpha = dIn * dOut;
  if (alpha <= 0.001) return null;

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
          top: 18,
          width: matte.w - 12,
          opacity: alpha,
          transform: `translateY(${((1 - dIn) * 10 - (1 - dOut) * 6).toFixed(2)}px)`,
          fontFamily: JP,
          color: COLOR.ink,
          textShadow: GRID_HALO,
        }}
      >
        <div
          style={{
            fontSize: TYPE.scale.meta,
            fontWeight: TYPE.uiBold,
            letterSpacing: TYPE.tracking.meta * 12,
            lineHeight: TYPE.leading.meta,
            marginBottom: 10,
            color: COLOR.ink,
            opacity: 0.82,
          }}
        >
          AE WORKFLOW
        </div>
        <div
          style={{
            fontSize: 32,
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
            fontSize: 32,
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
            fontWeight: 500,
            color: COLOR.ink,
            opacity: 0.96,
            lineHeight: TYPE.leading.body,
            letterSpacing: TYPE.tracking.body,
          }}
        >
          <div>分解：字形を筆画ごとのレイヤーへ</div>
          <div>統合：選んだ筆画を1つの形に戻す</div>
        </div>
      </div>
    </div>
  );
};
