import React from "react";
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
  Component: React.FC<{ t: number }>;
}

export const STAGE_SCENES: readonly StageScene[] = [
  // A2+A3 bridge (SPEC §5 A2/A3): [1.875, 4.208)
  { id: "A2", window: [45 / 24, 101 / 24], Component: SceneA2 },
  // B principle scene (SPEC §5 B): overlaps A2 tail intentionally.
  // It mounts five frames before its nominal boundary so the glyph's
  // entrance ramp is already under way when A2's fade tail ends —
  // stage-luma measurement on pv-r17 showed a ~0.15s empty-stage beat
  // at 3.85-4.0s without it.
  { id: "B", window: [3.85, 7.96], Component: SceneB },
  // C works strip (SPEC §5 C): [7.958, 11.708)
  // Scene C reaches a fifth of a second past its own boundary so it can
  // dissolve into scene D's opening instead of leaving the stage empty.
  { id: "C", window: [191 / 24, 281 / 24 + 0.22], Component: SceneC },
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
  { id: "D", window: [281 / 24, 371 / 24 + 0.42], Component: SceneD },
  // E closing + product card (SPEC §5 E): [15.458, 20)
  { id: "E", window: [371 / 24, 20], Component: SceneE },
];

export const PvStage: React.FC<{ t: number }> = ({ t }) => {
  return (
    <>
      {STAGE_SCENES.map(({ id, window: [from, to], Component }) =>
        t >= from && t < to ? <Component key={id} t={t} /> : null,
      )}
    </>
  );
};
