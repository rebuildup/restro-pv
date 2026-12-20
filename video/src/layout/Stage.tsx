import React from "react";
import { clamp01, easeInOutCubic, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import { SceneA2 } from "../scenes/SceneA2.tsx";
import { SceneB } from "../scenes/SceneB.tsx";
import { SceneC } from "../scenes/SceneC.tsx";
import { SceneD } from "../scenes/SceneD.tsx";
import { SceneE } from "../scenes/SceneE.tsx";

// The explicit connection surface for right-stage content (Issue #30).
// This registry is the ONLY way scene content enters the official PV:
// PV-Master mounts PvChromeBase, then PvStage (this list), then
// PvChromeOverlay — the protected chrome (brand lockup + left column)
// is composited LAST, so scene content cannot obscure or alter the
// confirmed layout pixels. Scenes may still paint anywhere on screen
// (intentional bleed is preserved); what they cannot do is cover the
// protected chrome. Enforced by tests/pv-layout-contract.test.ts and
// tools/verify-layout.ts; see docs/issue30-recovery.md.

export interface StageScene {
  id: string;
  /** comp-time window [from, to) in seconds; the scene mounts only inside it */
  window: readonly [number, number];
  /** Optional comp-time opacity ramps [start, end] in seconds. */
  fadeIn?: readonly [number, number];
  fadeOut?: readonly [number, number];
  /** Optional seconds added to the scene's internal rel clock at mount. */
  leadIn?: number;
  Component: React.FC<{ t: number; leadIn?: number }>;
}

// Unified 43-beat / 129.2 BPM cut boundaries (Issue #39 SSOT):
//   A1: B0-4   [0, 45)    (f0 stays pure PvChromeBase; f1..44 A1 hold + 3D push-in)
//   A2: B4-10  [45, 111)  (B4.0 hard match-cut -> 2D frontal 解 + 1-pt crossing)
//   B:  B10-16 [111, 178) (fixed 筆 + filter band + hidden interior vertices)
//   C:  B16-26 [178, 290) (full-bleed start + continuous scroll + B26.0 hard cut)
//   D:  B26-34 [290, 379) (multi-layer real AE recordings + B32.5-34.0 whip exit)
//   E:  B34-43 [379, 480) (E1 B34-40 -> E2 B40-43 100% thumbnail loop return)
export const STAGE_SCENES: readonly StageScene[] = [
  { id: "A2", window: [1 / FPS, CUT_FRAMES.A2[1] / FPS], Component: SceneA2 },
  { id: "B", window: [CUT_FRAMES.B[0] / FPS, CUT_FRAMES.B[1] / FPS], Component: SceneB },
  { id: "C", window: [CUT_FRAMES.C[0] / FPS, CUT_FRAMES.C[1] / FPS], Component: SceneC },
  { id: "D", window: [CUT_FRAMES.D[0] / FPS, CUT_FRAMES.D[1] / FPS], Component: SceneD },
  { id: "E", window: [CUT_FRAMES.E[0] / FPS, 20], Component: SceneE },
];

export const PvStage: React.FC<{ t: number }> = ({ t }) => {
  return (
    <>
      {STAGE_SCENES.map(({ id, window: [from, to], fadeIn, fadeOut, leadIn, Component }) => {
        if (t < from || t >= to) return null;
        let opacity = 1;
        if (fadeIn) opacity *= easeInOutCubic(seg(t, fadeIn[0], fadeIn[1]));
        if (fadeOut) opacity *= 1 - easeInOutCubic(seg(t, fadeOut[0], fadeOut[1]));
        opacity = clamp01(opacity);
        return (
          <div key={id} style={{ position: "absolute", inset: 0, opacity }}>
            <Component t={t} leadIn={leadIn} />
          </div>
        );
      })}
    </>
  );
};
