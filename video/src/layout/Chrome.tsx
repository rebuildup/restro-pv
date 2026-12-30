import React from "react";
import { CompView, type RenderCtx } from "../ae/layer.tsx";
import {
  GENERATED_COMPS,
  GENERATED_FOOTAGE,
  masterComp,
  mattePairs,
} from "../ae/project.ts";
import {
  applyMasterPatches,
  STEP_REVEAL,
  B_HIDDEN,
  B_WINDOW,
  E_HIDDEN,
  E_WINDOW,
  C_HIDDEN,
  C_WINDOW,
  D_HIDDEN,
  D_WINDOW,
  OPENING_SOURCES,
  HERO_GROUP,
} from "../ae/masterPatch.ts";
import { LeftCopy } from "./LeftPanel.tsx";
import { EndCopy } from "./EndPanel.tsx";
import { DescriptionCopy } from "./DescriptionPanel.tsx";
import { LEFT_COLUMN_MAX_X } from "./zones.ts";
import { AE_RENDER_CAMERA, leftChromeOpenProgress } from "../design/rig.ts";
import { COLOR, TYPE } from "../design/tokens.ts";
import { FPS } from "../design/timeScore.ts";

// The authoritative common composition (Issue #30): background grid,
// brand lockup, left information column (dumped description/Heading plus
// the recovered LeftCopy overlays), dumped stage material that remains
// part of the baseline, and all masterPatch production patches.
//
// Protection model — three compositing planes:
//   PvChromeBase    renders master MINUS the protected chrome layers.
//                   Stage scenes paint above it (bleed preserved).
//   PvLeftGuard     repaints ONLY the confirmed background (grid solid,
//                   white solid, linked quads) clipped to the left
//                   column, so stage content cannot damage the confirmed
//                   backdrop left of the column edge. The 460-480 gap
//                   stays unguarded so intentional bleed is preserved.
//   PvChromeOverlay renders ONLY the protected chrome layers
//                   (brand lockup + description column + their matte
//                   source) plus LeftCopy, composited ABOVE the stage.
// Because the guard and overlay are painted last, scene content cannot
// obscure or alter the confirmed brand/left-column pixels — the
// boundary is compositing order, not clipping, so intentional
// out-of-zone bleed in the stage area is unaffected. The remaining
// layout surface is guarded by tools/verify-layout.ts pixel diffs;
// see docs/issue30-recovery.md.

applyMasterPatches();

// Master layer indices that make up the protected chrome: the left
// information column (description comp, index 10), the persistent brand
// lockup (Heading 15 / AFTER EFFECTS PLUGIN 16 / Ae.png 17 / Logo 18),
// and layer 8 — the alpha-matte source for description (isTrackMatte,
// consumed via mattePairs [10,8]; it is not drawn itself).
export const PROTECTED_MASTER_LAYERS: ReadonlySet<number> = new Set([
  8, 10, 15, 16, 17, 18,
]);

// The layers the chrome RE-TYPES instead of drawing: the AEP's own
// description comp (10) and its matte source (8).
//
// The dumped description is set at the AEP's 13/15 point sizes, which on
// the 1080x1080 output land at ~11-13 effective pixels — unreadable.
// SPEC §4 (G4) requires the explanation to be re-set in the shared type
// scale rather than nudged, and SPEC §2 puts the left description's
// typography inside this revision's scope. The chrome therefore SETS the
// per-act copy itself (layout/DescriptionCopy.tsx) and these two layers
// are not drawn: the confirmed copy, the film's setting.
//
// The layer set is unchanged (the structure is still protected and
// still excluded from the base plane); only the OVERLAY stops drawing
// them, because the chrome now draws the same information at a size
// that can be read.
export const RETYPESET_MASTER_LAYERS: ReadonlySet<number> = new Set([8, 10]);

// Confirmed background layers (bottom of the master stack): the grid
// solid, the white solid, and the linked-quad perspective planes.
// Disabled siblings (bunkai 255, base folder 256, Linked Quad 7 259,
// GRID guide 187) are excluded; matte-only layers 263-267 belong to
// stage content and stay in the base plane.
export const BACKGROUND_MASTER_LAYERS: ReadonlySet<number> = new Set([
  257, 258, 260, 261, 262,
]);

const sceneWindowFilter =
  (hide: [Set<number>, [number, number]][]) =>
  (comp: { name: string }, layer: { index: number }, t: number): boolean => {
    if (comp.name !== "master") return true;
    // The hide windows are checked FIRST. The reveal table used to
    // short-circuit them, so master layers 301-304 — the AEP's own tab
    // backgrounds, which masterPatch.ts explicitly hides during scene B
    // because scene B re-draws them — leaked in as blank white strips
    // that travelled up the panel on the AEP's timing (r6 review: a blank
    // white strip under step 01).
    for (const [set, [a, b]] of hide) {
      if (set.has(layer.index) && t >= a && t < b) return false;
    }
    const reveal = STEP_REVEAL[layer.index];
    if (reveal !== undefined) return t >= reveal;
    return true;
  };

const HIDE_WINDOWS: [Set<number>, [number, number]][] = [
  [OPENING_SOURCES, [0, 20]],
  [B_HIDDEN, B_WINDOW],
  [E_HIDDEN, E_WINDOW],
  [C_HIDDEN, C_WINDOW],
  [D_HIDDEN, D_WINDOW],
  // Frame zero belongs to the base; later poses are owned by the stage.
  [HERO_GROUP, [1 / 24, 20]],
];

const windowFilter = sceneWindowFilter(HIDE_WINDOWS);

export const chromeBaseCtx: RenderCtx = {
  comps: GENERATED_COMPS,
  footage: GENERATED_FOOTAGE,
  camera: AE_RENDER_CAMERA,
  matteMap: mattePairs(),
  layerFilter: (comp, layer, t) => {
    if (comp.name === "master" && PROTECTED_MASTER_LAYERS.has(layer.index))
      return false;
    return windowFilter(comp, layer, t);
  },
};

export const chromeOverlayCtx: RenderCtx = {
  comps: GENERATED_COMPS,
  footage: GENERATED_FOOTAGE,
  camera: AE_RENDER_CAMERA,
  matteMap: mattePairs(),
  layerFilter: (comp, layer) => {
    if (comp.name !== "master") return true;
    if (RETYPESET_MASTER_LAYERS.has(layer.index)) return false;
    return PROTECTED_MASTER_LAYERS.has(layer.index);
  },
};

// The closed lockup does not sit where the open state left it: against
// samune-master.png each protected layer carries its own small offset.
// Each layer is painted on its own registration plane that eases back to
// the confirmed closed position as the left chrome closes.
// During Scene A2's interlude (f23..f91) the Heading layer is replaced by
// the authored two-line question copy; the lockup plane for index 15 is
// filtered off for that window so the re-typeset text is the only heading.
const HEADING_LAYER = 15;
const showQuestion = (t: number) => t * FPS >= 23 && t * FPS < 92;

const closedRegistration = [
  [18, -6, -6],
  [17, -6, -18],
  [16, -18, -1],
  [15, -6, -3],
] as const;
const lockup = closedRegistration.map(([index, x, y]) => ({
  index,
  x,
  y,
  ctx: {
    ...chromeOverlayCtx,
    layerFilter: (comp, layer, t) =>
      (comp.name !== "master" ||
        (layer.index === index &&
          !(index === HEADING_LAYER && showQuestion(t)))) &&
      chromeOverlayCtx.layerFilter!(comp, layer, t),
  } satisfies RenderCtx,
}));

// Background-only context for the left-column guard: keeps just the
// confirmed backdrop layers so they can be repainted over stage paint
// inside the left column. Everything else (including stage mattes) is
// filtered out; the backdrop layers have no mattes of their own.
export const chromeBgCtx: RenderCtx = {
  comps: GENERATED_COMPS,
  footage: GENERATED_FOOTAGE,
  camera: AE_RENDER_CAMERA,
  matteMap: mattePairs(),
  layerFilter: (comp, layer) => {
    if (comp.name !== "master") return true;
    return BACKGROUND_MASTER_LAYERS.has(layer.index);
  },
};

// Backward-compatible alias: full chrome context for single-comp debug
// viewers that render one dumped comp (non-master comps are unaffected
// by the master-only filters).
export const chromeCtx: RenderCtx = chromeBaseCtx;

export const PvChromeBase: React.FC<{ t: number }> = ({ t }) => {
  const comp = masterComp();
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: comp.width, height: comp.height }}>
      <CompView comp={comp} ctx={chromeBaseCtx} t={t} isRoot />
    </div>
  );
};

export const PvChromeOverlay: React.FC<{ t: number }> = ({ t }) => {
  const comp = masterComp();
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: comp.width, height: comp.height }}>
      {/* not isRoot: this plane must stay transparent outside the
          protected layers — an opaque comp background would cover the
          stage below it */}
      {lockup.map(({ index, x, y, ctx }) => {
        const closed = 1 - leftChromeOpenProgress(t);
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              inset: 0,
              transform: `translate(${x * closed}px, ${y * closed}px)`,
            }}
          >
            <CompView comp={comp} ctx={ctx} t={t} />
          </div>
        );
      })}
      {showQuestion(t) && (
        <div
          style={{
            position: "absolute",
            left: 33,
            top: 736,
            fontFamily: TYPE.uiFont,
            fontSize: TYPE.scale.heading,
            fontWeight: TYPE.uiBold,
            lineHeight: TYPE.leading.heading,
            letterSpacing: TYPE.tracking.heading,
            color: COLOR.ink,
            pointerEvents: "none",
          }}
        >
          <div>重なった先は、</div>
          <div>どんな形？</div>
        </div>
      )}
      {/* The per-act explanation, set in the shared type scale
          (SPEC §4 G4). The AEP's own description comp is not drawn: it
          is set at 13/15pt, which is ~11px on the 1080 output. */}
      <DescriptionCopy t={t} />
      <LeftCopy t={t} />
      {/* The closing purchase information (SPEC §5 E). It is chrome's
          because the left information column is chrome's: the returning
          character is stage content, but the purchase path is product
          information, and it has to be set in the confirmed composition's
          own empty band so the closing frame is the confirmed frame. */}
      <EndCopy t={t} />
    </div>
  );
};

// Repaints the confirmed background inside the left column only, over
// any stage paint that reached x < LEFT_COLUMN_MAX_X. Clipped, not
// scaled — pixels are identical to the base plane's backdrop.
export const PvLeftGuard: React.FC<{ t: number }> = ({ t }) => {
  const comp = masterComp();
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: LEFT_COLUMN_MAX_X,
        height: comp.height,
        overflow: "hidden",
      }}
    >
      {/* not isRoot: transparent outside the background layers */}
      <CompView comp={comp} ctx={chromeBgCtx} t={t} />
    </div>
  );
};

// Chrome-only composition content (no stage): base + left guard + overlay.
export const PvChrome: React.FC<{ t: number }> = ({ t }) => (
  <>
    <PvChromeBase t={t} />
    <PvLeftGuard t={t} />
    <PvChromeOverlay t={t} />
  </>
);
