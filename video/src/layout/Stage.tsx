import React from "react";
import { clamp01, easeInOutCubic, seg } from "../design/easing.ts";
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
  /**
   * Optional comp-time opacity ramps, applied as a wrapper so two
   * overlapping scenes can cross-dissolve instead of hard-cutting.
   * fadeIn/fadeOut are [start, end] second ranges; opacity is 0 before
   * fadeIn.start, 1 between the ramps, 0 after fadeOut.end.
   */
  fadeIn?: readonly [number, number];
  fadeOut?: readonly [number, number];
  /**
   * Optional seconds added to the scene's internal rel clock at mount.
   * Used when the incoming scene's own opening has a sparse pre-roll
   * (an empty wash before the subject forms): leading the clock in
   * lets the subject materialize DURING the outgoing scene's tail
   * instead of after the stage has already gone quiet.
   */
  leadIn?: number;
  Component: React.FC<{ t: number; leadIn?: number }>;
}

export const STAGE_SCENES: readonly StageScene[] = [
  // A2+A3 bridge (SPEC §5 A2/A3): [1.875, 4.208)
  { id: "A2", window: [45 / 24, 101 / 24], Component: SceneA2 },
  // B principle scene (SPEC §5 B): overlaps A2 tail intentionally.
  // It mounts five frames before its nominal boundary so the glyph's
  // entrance ramp is already under way when A2's fade tail ends —
  // stage-luma measurement on pv-r17 showed a ~0.15s empty-stage beat
  // at 3.85-4.0s without it.
  // B->C hand-off (r52 continuity measurement: the gallery card popped
  // in fully formed on the first C frame — a 163px ink-box jump, the
  // only remaining CUT boundary): Scene B's own content self-clears at
  // its nominal end, so it cannot cover the hand-off — measured: any
  // B-side fade leaves a near-empty stage at f192-193 because B's
  // picture is already gone. The fix is on the C side: the formed
  // gallery card fades in over its first ~4 frames instead of popping.
  { id: "B", window: [3.85, 7.96], Component: SceneB },
  // C works strip (SPEC §5 C): [7.958, 11.708)
  // Scene C reaches a fifth of a second past its own boundary so it can
  // dissolve into scene D's opening instead of leaving the stage empty.
  // Its pre-roll state (t < 191/24) is a different picture — an empty
  // wash — so it must NOT mount early. The ramp therefore starts BEFORE
  // the mount: at the first visible frame the card is already ~36%
  // opaque and it reaches full strength by 8.15s — a soft arrival that
  // never leaves the stage empty (measured: a ramp starting at the
  // mount leaves f192-193 washed out because Scene B self-clears at
  // 7.96s and cannot cover).
  { id: "C", window: [191 / 24, 281 / 24 + 0.22], fadeIn: [7.9, 8.15], leadIn: 0.3, Component: SceneC },
  // D real-AE-operation proof (SPEC §5 D): [11.708, 15.458)
  // Scene D starts four frames before its nominal boundary so its windows
  // can cross-dissolve with the outgoing gallery strip instead of the
  // stage going empty for a frame at the cut.
  // Scene D opens on the AEP's own boundary (11.708 s), which is 92 ms
  // before the track's accent at 11.80 s. The gallery holds through the
  // hand-off (its window reaches past the boundary) so the stage is never
  // empty at the cut.
  // Scene D stays mounted ten frames past the cut: the closing act's
  // restored artwork travels OUT of the comp-viewer window, and the
  // interface has to still be there for that to read.
  { id: "D", window: [281 / 24, 371 / 24 + 1.25], Component: SceneD },
  // E closing + product card (SPEC §5 E): [15.458, 20)
  { id: "E", window: [371 / 24, 20], Component: SceneE },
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
