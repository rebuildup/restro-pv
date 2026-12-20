import React from "react";
import { CompView, type RenderCtx } from "./ae/layer.tsx";
import { GENERATED_COMPS, GENERATED_FOOTAGE, mattePairs, mattePairsFor } from "./ae/project.ts";
import { unpatchedMasterComp } from "./ae/masterPatch.ts";
import { AE_RENDER_CAMERA } from "./design/rig.ts";
import { chromeCtx, PvChrome, PvChromeBase, PvChromeOverlay, PvLeftGuard, StoryboardLeftChrome } from "./layout/Chrome.tsx";
import { PvStage } from "./layout/Stage.tsx";
import { CUT_FRAMES, ECUE, TOTAL_FRAMES, frameToBeat } from "./design/timeScore.ts";
import { GRID, TOKENS } from "./design/tokens.ts";
import { SceneA1Storyboard, SceneA2Storyboard } from "./scenes/SceneA2.tsx";
import { SceneBStoryboard } from "./scenes/SceneB.tsx";
import { SceneCStoryboard } from "./scenes/SceneC.tsx";
import { SceneDStoryboard } from "./scenes/SceneD.tsx";
import { SceneEStoryboard } from "./scenes/SceneE.tsx";
import { clamp01, easeInOutCubic, seg } from "./scenes/glyph.tsx";
import { useCurrentFrame, useVideoConfig } from "remotion";

// Top-level PV composition (PV-Master, the official entry — Issue #30):
// PvChromeBase renders the common layout minus protected chrome layers,
// PvStage mounts the registered right-stage scenes through the explicit
// slot in layout/Stage.tsx, PvLeftGuard repaints the confirmed
// background inside the left column, and PvChromeOverlay repaints the
// protected chrome (brand lockup + left column + LeftCopy) LAST so
// scene content cannot obscure or alter the confirmed layout. Scene
// bleed outside the stage area is preserved — protection is compositing
// order plus a left-column clip, not a stage clip.

/**
 * The closing camera move, shared by the production composition and by
 * the chrome-only reference.
 *
 * The closing beat never freezes: once the end card has settled, the
 * whole frame makes one slow push-and-drift — a camera move, not a
 * content change, so every layer (brand, grid, card, reprise) travels
 * together and no layout relationship is disturbed. Without it the last
 * ~1.9s are pixel-identical (freezedetect flagged it; the r5 review read
 * the tail as "effectively static"). The drift starts AFTER the card's
 * own settle has finished (it runs to ~18.6s), so it reads as the
 * follow-through of the reveal instead of a second, unrelated move
 * superimposed on it (r6 review). Its amplitude is large enough to read
 * as a camera move at 0.25s sampling (r8 review: "the glyph and grid
 * drift slightly, but the sampled poses show no clear settle").
 *
 * The chrome-only reference composition has to carry the SAME move: the
 * layout contract is "the stage must not alter the confirmed left
 * column", and a camera move of the whole picture alters it in both
 * compositions equally, so the diff still proves what it is meant to
 * prove (without this, the contract failed at f468 with SSIM 0.295).
 */
export const endPushAt = (t: number): number =>
  easeInOutCubic(clamp01(seg(t, 18.62, 19.95)));

export const endPushCss = (t: number): string => {
  const p = endPushAt(t);
  // r36: the previous drift (12px / 1.8%) was ~0.5px per frame — under
  // the perceptual threshold, which is why six independent reviews
  // still read the tail as "effectively static". The closing move is
  // now a real push: the frame travels ~2.3x further and grows 6.5%,
  // clearly readable as a camera move at 0.25s sampling.
  return `translate(${(28 * p).toFixed(2)}px, ${(-34 * p).toFixed(2)}px) scale(${(1 + 0.065 * p).toFixed(4)})`;
};

export const PvVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // The film ends on a fade, not on a cut to nothing: the purchase card
  // was still fully lit in the last frame (blind review of r28, 20.00s:
  // "the film hard-cuts to black while the CTA card is still fully
  // lit, so the purchase URL gets no fade-out or hold").
  const endFade = 1 - easeInOutCubic(clamp01(seg(t, ECUE.endFade, ECUE.endFade + 0.7)));
  return (
    <div
      style={{
        position: "relative",
        width: 1080,
        height: 1080,
        opacity: endFade.toFixed(4),
        // No whole-frame push: the closing frame must BE the confirmed
        // thumbnail's composition (SPEC §5 E), and a camera move away
        // from it would break that. The ending's motion comes from the
        // character arriving and the purchase information being set —
        // and the last frame before the fade is the confirmed frame
        // itself, pixel for pixel.
        transform: "none",
        transformOrigin: "50% 50%",
      }}
    >
      <PvChromeBase t={t} />
      <PvStage t={t} />
      <PvLeftGuard t={t} />
      <PvChromeOverlay t={t} />
    </div>
  );
};

// Debug composition: renders a single dumped comp full-frame.
// `raw` bypasses the chrome layerFilter/windowFilter so the render is a
// faithful reproduction of the dumped comp — used by the AE-vs-port
// pixel comparison (verification/easing), where the production chrome
// filters would hide layers AE still draws.
const rawCtx: RenderCtx = {
  comps: GENERATED_COMPS,
  footage: GENERATED_FOOTAGE,
  camera: AE_RENDER_CAMERA,
  matteMap: mattePairs(),
};

export const CompOnly: React.FC<{ compName?: string; raw?: boolean; unpatched?: boolean; onlyLayers?: number[]; excludeLayers?: number[]; bg?: string }> = ({ compName, raw, unpatched, onlyLayers, excludeLayers, bg }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // `unpatched` renders the master comp's PRE-patch dump state — the same
  // conditions the untouched AEP renders under (verification/easing).
  // applyMasterPatches() has already run at module load (Chrome.tsx), so
  // the pristine clone captured inside it is the only faithful source.
  const found = GENERATED_COMPS.find((c) => c.name === (compName ?? "description"));
  const comp =
    raw && unpatched && compName === "master"
      ? (unpatchedMasterComp() ?? found)
      : found;
  if (!comp) return null;
  // onlyLayers/excludeLayers apply to the ROOT comp only: nested comps
  // render their full layer set (their indices collide with the root's).
  const ctx: RenderCtx =
    raw && unpatched && compName === "master"
      ? {
          ...rawCtx,
          comps: GENERATED_COMPS,
          matteMap: new Map([[comp, mattePairsFor(comp)]]),
          layerFilter: (c, layer) =>
            c !== comp ||
            ((onlyLayers ? onlyLayers.includes(layer.index) : true) &&
              !(excludeLayers && excludeLayers.includes(layer.index))),
        }
      : raw && (onlyLayers || excludeLayers)
        ? {
            ...rawCtx,
            layerFilter: (c, layer) =>
              c !== comp ||
              ((onlyLayers ? onlyLayers.includes(layer.index) : true) &&
                !(excludeLayers && excludeLayers.includes(layer.index))),
          }
        : raw
          ? rawCtx
          : chromeCtx;
  return (
    <div style={{ position: "relative", width: comp.width, height: comp.height, background: bg }}>
      <CompView comp={comp} ctx={ctx} t={t} isRoot />
    </div>
  );
};

// Debug composition: chrome layer only (no stage scenes): base + overlay.
// Used to verify that right-stage content cannot affect the confirmed
// layout — diff PV-Master against PV-Chrome; differences must be
// confined to scene content (see tests/pv-layout-contract.test.ts,
// tools/verify-layout.ts and docs/issue30-recovery.md).
export const ChromeOnly: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <div
      style={{
        position: "relative",
        width: 1080,
        height: 1080,
        // No whole-frame push: the closing frame must BE the confirmed
        // thumbnail's composition (SPEC §5 E), and a camera move away
        // from it would break that. The ending's motion comes from the
        // character arriving and the purchase information being set —
        // and the last frame before the fade is the confirmed frame
        // itself, pixel for pixel.
        transform: "none",
        transformOrigin: "50% 50%",
      }}
    >
      <PvChrome t={t} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 43-Beat Storyboard Master Composition (Issue #45)
// Wires all 6 SSOT storyboard cuts (A1, A2, B, C, D, E) and the 4-comp
// open/close left chrome onto a single 480-frame (24fps, 129.2 BPM) clock.
// ---------------------------------------------------------------------------

const StoryboardPerspectiveGrid: React.FC<{ tiltLevel: 0 | 1 }> = ({
  tiltLevel,
}) => {
  if (tiltLevel === 0) {
    const indices = Array.from({ length: 21 }, (_, i) => i);
    return (
      <svg
        viewBox={`0 0 ${GRID.w} ${GRID.h}`}
        width={GRID.w}
        height={GRID.h}
        style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
      >
        <title>Drafting Grid</title>
        {indices.map((i) => (
          <line
            key={`v-${i}`}
            x1={i * 54}
            y1={0}
            x2={i * 54}
            y2={GRID.h}
            stroke="#E4E4E7"
            strokeWidth={1}
            opacity={0.65}
          />
        ))}
        {indices.map((j) => (
          <line
            key={`h-${j}`}
            x1={0}
            y1={j * 54}
            x2={GRID.w}
            y2={j * 54}
            stroke="#E4E4E7"
            strokeWidth={1}
            opacity={0.65}
          />
        ))}
      </svg>
    );
  }

  const dx = -210;
  const dy = -135;
  const vIndices = Array.from({ length: 33 }, (_, i) => i - 5);
  const hIndices = Array.from({ length: 29 }, (_, j) => j - 3);
  return (
    <svg
      viewBox={`0 0 ${GRID.w} ${GRID.h}`}
      width={GRID.w}
      height={GRID.h}
      style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
    >
      <title>Perspective Drafting Grid</title>
      {vIndices.map((i) => (
        <line
          key={`pv-${i}`}
          x1={i * 52}
          y1={-40}
          x2={i * 52 + dx}
          y2={1120}
          stroke="#D4D4D8"
          strokeWidth={1.3}
          opacity={0.78}
        />
      ))}
      {hIndices.map((j) => (
        <line
          key={`ph-${j}`}
          x1={-40}
          y1={j * 52 + 48}
          x2={1120}
          y2={j * 52 + dy}
          stroke="#D4D4D8"
          strokeWidth={1.3}
          opacity={0.78}
        />
      ))}
    </svg>
  );
};

export const PvStoryboardStage: React.FC<{ beat: number; frame: number }> = ({
  beat,
  frame,
}) => {
  const safeFrame = Math.max(0, Math.min(TOTAL_FRAMES - 1, frame));
  const [, a1End] = CUT_FRAMES.A1;
  const [a2Start, a2End] = CUT_FRAMES.A2;
  const [bStart, bEnd] = CUT_FRAMES.B;
  const [cStart, cEnd] = CUT_FRAMES.C;
  const [dStart, dEnd] = CUT_FRAMES.D;
  const [eStart] = CUT_FRAMES.E;

  if (safeFrame < a1End) {
    return <SceneA1Storyboard beat={beat} frame={safeFrame} />;
  }
  if (safeFrame >= a2Start && safeFrame < a2End) {
    return <SceneA2Storyboard beat={beat} frame={safeFrame} />;
  }
  if (safeFrame >= bStart && safeFrame < bEnd) {
    return <SceneBStoryboard beat={beat} frame={safeFrame} />;
  }
  if (safeFrame >= cStart && safeFrame < cEnd) {
    return <SceneCStoryboard beat={beat} frame={safeFrame} />;
  }
  if (safeFrame >= dStart && safeFrame < dEnd) {
    return <SceneDStoryboard beat={beat} frame={safeFrame} />;
  }
  if (safeFrame >= eStart) {
    return <SceneEStoryboard beat={beat} frame={safeFrame} />;
  }
  return null;
};

export const PvStoryboardMaster: React.FC = () => {
  const frame = useCurrentFrame();
  const safeFrame = Math.max(0, Math.min(TOTAL_FRAMES - 1, frame));
  // Clamp final frame (479) to beat 0 so 0f and 479f are 100% pixel-identical for seamless loop.
  const isLoopReturnHold = safeFrame >= CUT_FRAMES.E2[0] + 11; // >= B41.0 (~457f)
  const beat = frameToBeat(safeFrame);
  const tiltLevel: 0 | 1 =
    safeFrame < CUT_FRAMES.A1[1] || isLoopReturnHold ? 1 : 0;

  return (
    <div
      style={{
        position: "relative",
        width: GRID.w,
        height: GRID.h,
        backgroundColor: TOKENS.paper,
        overflow: "hidden",
      }}
    >
      <StoryboardPerspectiveGrid tiltLevel={tiltLevel} />
      {/* Hard-clipped right stage x in [460, 1080] */}
      <div
        data-stage="right"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: GRID.w,
          height: GRID.h,
          clipPath: `inset(0 0 0 ${GRID.leftGuardX}px)`,
        }}
      >
        <PvStoryboardStage beat={beat} frame={safeFrame} />
      </div>
      {/* Protected left-column 4-comp chrome painted last over x in [0, 460) */}
      <StoryboardLeftChrome beat={isLoopReturnHold ? 0 : beat} />
    </div>
  );
};

export const PvStoryboardChromeOnly: React.FC = () => {
  const frame = useCurrentFrame();
  const safeFrame = Math.max(0, Math.min(TOTAL_FRAMES - 1, frame));
  const isLoopReturnHold = safeFrame >= CUT_FRAMES.E2[0] + 11;
  const beat = frameToBeat(safeFrame);
  const tiltLevel: 0 | 1 =
    safeFrame < CUT_FRAMES.A1[1] || isLoopReturnHold ? 1 : 0;

  return (
    <div
      style={{
        position: "relative",
        width: GRID.w,
        height: GRID.h,
        backgroundColor: TOKENS.paper,
        overflow: "hidden",
      }}
    >
      <StoryboardPerspectiveGrid tiltLevel={tiltLevel} />
      <StoryboardLeftChrome beat={isLoopReturnHold ? 0 : beat} />
    </div>
  );
};
