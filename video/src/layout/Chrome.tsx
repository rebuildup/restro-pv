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
  A2_HIDDEN,
  A2_WINDOW,
  A1_TAIL_HIDDEN,
  A1_TAIL_WINDOW,
  A2B_HIDDEN,
  A2B_WINDOW,
  A2T_HIDDEN,
  A2T_WINDOW,
  HERO_GROUP,
} from "../ae/masterPatch.ts";
import { LeftCopy } from "./LeftCopy.tsx";
import { EndCopy } from "./EndCopy.tsx";
import { DescriptionCopy } from "./DescriptionCopy.tsx";
import { LEFT_COLUMN_MAX_X } from "./zones.ts";
import { AE_RENDER_CAMERA } from "../design/rig.ts";
import {
  GRID,
  TOKENS,
  colSpanW,
  colX,
  rowSpanH,
  rowY,
} from "../design/tokens.ts";
import {
  LEFT_CHROME_BEATS,
  clamp01,
  expoOut,
  seg,
} from "../design/timeScore.ts";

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
  [A1_TAIL_HIDDEN, A1_TAIL_WINDOW],
  [B_HIDDEN, B_WINDOW],
  [E_HIDDEN, E_WINDOW],
  [C_HIDDEN, C_WINDOW],
  [D_HIDDEN, D_WINDOW],
  [A2_HIDDEN, A2_WINDOW],
  [A2B_HIDDEN, A2B_WINDOW],
  [A2T_HIDDEN, A2T_WINDOW],
  // The A1 hero group is the confirmed thumbnail's character. It lives
  // on the stage only during the opening; from the A1->A2 cut to the
  // end of the film the base plane must not draw it, because scene E
  // draws it ALONE (at its AEP rest pose) as the closing return — the
  // same layers, the same camera, the same perspective, so the ending
  // is the opening frame coming back rather than a look-alike.
  // three frames of tail: scene A2's own opacity ramp starts at 0 on
  // its first frame, so hiding the hero exactly at the boundary left
  // f45-46 with neither picture on the stage (r68 continuity measured
  // a 2-frame near-blank flash at 1.875s). The hero holds through the
  // ramp's dark head while A2 fades in over it.
  [HERO_GROUP, [48 / 24, 20]],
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
      <CompView comp={comp} ctx={chromeOverlayCtx} t={t} />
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

// ---------------------------------------------------------------------------
// SSOT Left-Column 4-Composition Open/Close Foundation (Issue #39)
//   COMP-AE   : Col 0..4, Row 0..2 fixed
//   COMP-LOGO : Col 0..4, Closed Row 9..13 <-> Open Row 4..8
//   COMP-DESC : Col 0..4, Closed h=0       <-> Open Row 9..17 (body regular)
//   COMP-HEAD : Col 0..4, Closed Row 14..16 <-> Open Row 18..21
// Timing: open B9.0–10.0 (expoOut), close B33.0–34.0 (expoOut).
// Right stage x in [460, 1080] is strictly protected by leftGuardX = 460.
// ---------------------------------------------------------------------------

export const LEFT_COMP_ROWS = {
  ae: { closed: [0, 2] as const, open: [0, 2] as const },
  logo: { closed: [9, 13] as const, open: [4, 8] as const },
  desc: { open: [9, 17] as const },
  head: { closed: [14, 16] as const, open: [18, 21] as const },
} as const;

export interface CompRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface LeftColumnLayout {
  readonly openProgress: number;
  readonly ae: CompRect;
  readonly logo: CompRect;
  readonly desc: CompRect;
  readonly head: CompRect;
}

/** Deterministic 0..1 open progress for the 4 left-column compositions. */
export const leftColumnOpenProgress = (beat: number): number => {
  const { openStart, openEnd, closeStart, closeEnd } = LEFT_CHROME_BEATS;
  if (beat < openStart) return 0;
  if (beat < openEnd) return expoOut(seg(beat, openStart, openEnd));
  if (beat < closeStart) return 1;
  if (beat < closeEnd) return 1 - expoOut(seg(beat, closeStart, closeEnd));
  return 0;
};

const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

/** Exact SSOT pixel rects for all 4 left-column compositions at any beat. */
export const leftColumnLayout = (beat: number): LeftColumnLayout => {
  const u = clamp01(leftColumnOpenProgress(beat));
  const x = colX(0);
  const w = colSpanW(0, 4);

  const aeY = rowY(LEFT_COMP_ROWS.ae.closed[0]);
  const aeH = rowSpanH(LEFT_COMP_ROWS.ae.closed[0], LEFT_COMP_ROWS.ae.closed[1]);

  const logoY = lerp(
    rowY(LEFT_COMP_ROWS.logo.closed[0]),
    rowY(LEFT_COMP_ROWS.logo.open[0]),
    u,
  );
  const logoH = lerp(
    rowSpanH(LEFT_COMP_ROWS.logo.closed[0], LEFT_COMP_ROWS.logo.closed[1]),
    rowSpanH(LEFT_COMP_ROWS.logo.open[0], LEFT_COMP_ROWS.logo.open[1]),
    u,
  );

  const descY = rowY(LEFT_COMP_ROWS.desc.open[0]);
  const descFullH = rowSpanH(LEFT_COMP_ROWS.desc.open[0], LEFT_COMP_ROWS.desc.open[1]);
  const descH = descFullH * u;

  const headY = lerp(
    rowY(LEFT_COMP_ROWS.head.closed[0]),
    rowY(LEFT_COMP_ROWS.head.open[0]),
    u,
  );
  const headH = lerp(
    rowSpanH(LEFT_COMP_ROWS.head.closed[0], LEFT_COMP_ROWS.head.closed[1]),
    rowSpanH(LEFT_COMP_ROWS.head.open[0], LEFT_COMP_ROWS.head.open[1]),
    u,
  );

  return {
    openProgress: u,
    ae: { x, y: aeY, w, h: aeH },
    logo: { x, y: logoY, w, h: logoH },
    desc: { x, y: descY, w, h: descH },
    head: { x, y: headY, w, h: headH },
  };
};

export interface LeftCopySpec {
  readonly kicker?: string;
  readonly descLines?: readonly string[];
  readonly headLines: readonly string[];
}

/** SSOT copy mapping per beat (matches docs/design/storyboard/app.js). */
export const getLeftCopyForBeat = (beat: number): LeftCopySpec => {
  if (beat < 2) {
    return { headLines: ["文字の輪郭から、", "筆画ごとのシェイプへ。"] };
  }
  if (beat < 10) {
    return { headLines: ["こんな文字分解、", "見たことがありますか？"] };
  }
  if (beat < 16) {
    return {
      kicker: "HOW IT WORKS",
      descLines: [
        "つながった文字の輪郭から、",
        "重なって隠れた頂点まで推定。",
        "一画ごとの閉じた塗りシェイプを",
        "自動で復元します。",
      ],
      headLines: ["輪郭の奥にある筆画まで、", "そのままシェイプとして復元。"],
    };
  }
  if (beat < 26) {
    return {
      kicker: "EXPRESSIONS",
      descLines: [
        "一画ずつ独立したシェイプになるため、",
        "筆順・Z深度・回転・飛散など、",
        "テキストレイヤーでは不可能な",
        "モーション表現が自在に組めます。",
      ],
      headLines: ["分かれた筆画で、", "もっと自由な動き・表現。"],
    };
  }
  if (beat < 34) {
    return {
      kicker: "AE WORKFLOW",
      descLines: [
        "After Effectsの専用パネルから",
        "ワンクリックで筆画レイヤーを生成。",
        "アンカー位置やベジェ曲線も、",
        "普段のタイムラインで直接調整できます。",
      ],
      headLines: ["いつものタイムラインで、", "思い通りに動かす。"],
    };
  }
  if (beat < 40) {
    return { headLines: ["筆画復元「Restro」", "After Effects プラグイン"] };
  }
  return { headLines: ["文字の輪郭から、", "筆画ごとのシェイプへ。"] };
};

const FONT_SANS =
  "'Zen Kaku Gothic Antique', 'Noto Sans JP', 'Hiragino Sans', sans-serif";

/**
 * Pure SSOT left-column chrome for the 43-beat storyboard master.
 * Paints the opaque paper guard x in [0, 460) and renders the 4
 * deterministic compositions (COMP-AE / COMP-LOGO / COMP-DESC / COMP-HEAD).
 */
export const StoryboardLeftChrome: React.FC<{ beat: number }> = ({ beat }) => {
  const layout = leftColumnLayout(beat);
  const copy = getLeftCopyForBeat(beat);
  const descOpacity = clamp01((layout.openProgress - 0.15) / 0.85);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: GRID.leftGuardX,
        height: GRID.h,
        backgroundColor: TOKENS.paper,
        overflow: "hidden",
        pointerEvents: "none",
        fontFamily: FONT_SANS,
      }}
    >
      {/* COMP-AE: Row 0..2 fixed */}
      <div
        data-comp="COMP-AE"
        style={{
          position: "absolute",
          left: layout.ae.x,
          top: layout.ae.y,
          width: layout.ae.w,
          height: layout.ae.h,
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <div
          style={{
            marginLeft: 4,
            width: 76,
            height: 76,
            borderRadius: 12,
            backgroundColor: "#00005B",
            color: "#9999FF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 40,
            fontWeight: 800,
            lineHeight: 1,
            flexShrink: 0,
          }}
        >
          Ae
        </div>
        <div
          style={{
            fontSize: 21,
            fontWeight: 800,
            lineHeight: 1.24,
            color: TOKENS.raw,
          }}
        >
          <div>AFTER EFFECTS</div>
          <div>PLUGIN</div>
        </div>
      </div>

      {/* COMP-LOGO: Closed Row 9..13 <-> Open Row 4..8 */}
      <div
        data-comp="COMP-LOGO"
        style={{
          position: "absolute",
          left: layout.logo.x,
          top: layout.logo.y,
          width: layout.logo.w,
          height: layout.logo.h,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            marginLeft: 4,
            fontSize: 96,
            fontWeight: 900,
            letterSpacing: -3,
            lineHeight: 0.96,
            color: TOKENS.raw,
          }}
        >
          <span style={{ color: TOKENS.accent }}>R</span>estro
        </div>
        <div
          style={{
            marginLeft: 6,
            marginTop: 8,
            fontSize: 46,
            fontWeight: 900,
            letterSpacing: 10,
            lineHeight: 1.05,
            color: TOKENS.raw,
          }}
        >
          筆画復元
        </div>
      </div>

      {/* COMP-DESC: Closed h=0 <-> Open Row 9..17 (body regular weight) */}
      {layout.desc.h > 0.5 && copy.descLines && (
        <div
          data-comp="COMP-DESC"
          style={{
            position: "absolute",
            left: layout.desc.x,
            top: layout.desc.y,
            width: layout.desc.w,
            height: layout.desc.h,
            overflow: "hidden",
            opacity: descOpacity,
          }}
        >
          <div style={{ paddingLeft: 6, paddingTop: 22 }}>
            {copy.kicker && (
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: TOKENS.accent,
                  letterSpacing: 2.5,
                  lineHeight: 1.2,
                }}
              >
                {copy.kicker}
              </div>
            )}
            <div
              style={{
                width: 60,
                height: 1.5,
                backgroundColor: TOKENS.raw,
                marginTop: 10,
                marginBottom: 18,
              }}
            />
            {copy.descLines.map((line) => (
              <div
                key={line}
                style={{
                  fontSize: 17.5,
                  fontWeight: 400,
                  lineHeight: 1.77,
                  color: TOKENS.muted,
                }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COMP-HEAD: Closed Row 14..16 <-> Open Row 18..21 */}
      <div
        data-comp="COMP-HEAD"
        style={{
          position: "absolute",
          left: layout.head.x,
          top: layout.head.y,
          width: layout.head.w,
          height: layout.head.h,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingLeft: 6,
        }}
      >
        {copy.headLines.map((line) => (
          <div
            key={line}
            style={{
              fontSize: 21,
              fontWeight: 800,
              lineHeight: 1.62,
              color: TOKENS.raw,
            }}
          >
            {line}
          </div>
        ))}
      </div>
    </div>
  );
};
