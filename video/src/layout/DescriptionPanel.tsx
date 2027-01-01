import React from "react";
import { COLOR, TYPE } from "../design/tokens.ts";
import { aepSettle, clamp01 } from "../design/easing.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import {
  GridRef,
  MASTER_GRID,
  buildLeftChromeRig,
  leftChromeOpenProgress,
} from "../design/rig.ts";

// The left column's per-act explanation — chrome-owned and typeset in the
// shared type scale inside the confirmed description aperture (the rig's
// `descMatteSlot`), so the column's opening and closing stay the confirmed
// structure.

const grid = new GridRef(MASTER_GRID);

/** The acts that carry an explanation, synced to the CUT_FRAMES SSOT. */
const B_START = CUT_FRAMES.B[0] / FPS;
const B_ARRIVE = B_START;
const B_END = CUT_FRAMES.B[1] / FPS;
const C_START = CUT_FRAMES.C[0] / FPS;
const C_END = CUT_FRAMES.C[1] / FPS;

/** The B act's copy — a heading only. */
const B_COPY = {
  heading: ["交差の奥まで、", "一画ずつ復元。"],
};

/** The C act's copy — a heading only. */
const C_COPY = {
  heading: ["一画ずつ、", "動きはあなた次第。"],
};

/** The measure of the block: the aperture's own width, minus its inset. */
const INSET = 6;

/** Soft paper halo so body copy stays crisp across drafting grid lines. */
const GRID_HALO =
  "0 0 6px #f7f7f7, 0 0 12px #f7f7f7, 0 0 2px #f7f7f7";

const Heading: React.FC<{ lines: string[] }> = ({ lines }) => (
  <>
    {lines.map((l) => (
      <div
        key={l}
        style={{
          fontSize: TYPE.scale.heading,
          fontWeight: TYPE.uiBold,
          lineHeight: TYPE.leading.heading,
          letterSpacing: TYPE.tracking.heading,
          color: COLOR.ink,
          textShadow: GRID_HALO,
        }}
      >
        {l}
      </div>
    ))}
  </>
);

export const DescriptionCopy: React.FC<{ t: number }> = ({ t }) => {
  const inB = t >= B_START && t < B_END;
  const inC = t >= C_START && t < C_END;
  if (!inB && !inC) return null;

  // Synced to the exact cut boundary: Scene C copy lands crisp on C's first
  // frame so left-column copy and Scene C start on the exact same frame (#42).
  const actStart = inB ? B_ARRIVE : C_START;
  const u = inC ? 1 : aepSettle(clamp01((t - actStart) / 0.35));
  const opacity = inC ? 1 : clamp01((t - actStart) / 0.12);

  const { nodes } = buildLeftChromeRig(grid, {
    openProgress: leftChromeOpenProgress(t),
  });
  const matte = nodes.get("descMatteSlot")!.worldRect!;

  return (
    <div
      style={{
        position: "absolute",
        left: matte.x + INSET,
        top: matte.y + 18,
        width: matte.w - INSET * 2,
        height: Math.max(0, matte.h - 26),
        overflow: "hidden",
        pointerEvents: "none",
        fontFamily: TYPE.uiFont,
        opacity,
        transform: `translateY(${((1 - u) * 12).toFixed(2)}px)`,
      }}
    >
      <Heading lines={inB ? B_COPY.heading : C_COPY.heading} />
    </div>
  );
};
