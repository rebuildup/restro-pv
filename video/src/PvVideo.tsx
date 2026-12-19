import React from "react";
import { CompView, type RenderCtx } from "./ae/layer.tsx";
import { GENERATED_COMPS, GENERATED_FOOTAGE, mattePairs, mattePairsFor } from "./ae/project.ts";
import { unpatchedMasterComp } from "./ae/masterPatch.ts";
import { AE_RENDER_CAMERA } from "./design/rig.ts";
import { chromeCtx, PvChrome, PvChromeBase, PvChromeOverlay, PvLeftGuard } from "./layout/Chrome.tsx";
import { PvStage } from "./layout/Stage.tsx";
import { ECUE } from "./design/timeScore.ts";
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

// `bg` overrides the comp's dumped bgColor for root renders. After
// Effects' saveFrameToPng does NOT paint the comp background colour —
// untouched pixels stay transparent and the comparison composites them
// over white — while the port paints comp.bgColor (black for the
// decomposed-stroke comps). Parity renders pass bg="#ffffff" so both
// sides measure the same effective picture.
const bgColorOverride = (bg: string | undefined): [number, number, number] | undefined => {
  if (!bg) return undefined;
  const m = /^#?([0-9a-fA-F]{6})$/.exec(bg.trim());
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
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
  const base =
    raw && unpatched && compName === "master"
      ? (unpatchedMasterComp() ?? found)
      : found;
  const override = bgColorOverride(bg);
  const comp = base && override ? { ...base, bgColor: override } : base;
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
