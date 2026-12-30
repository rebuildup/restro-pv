import type { CompSpec, LayerSpec, PropNode } from "../../../pv/types.ts";
import { GENERATED_COMPS } from "../../../pv/generated/index.ts";
import { masterComp } from "./project.ts";
import { child, children } from "./eval.ts";
import { SCENE_B_DESIGN } from "../design/choreography.ts";

// Production patches applied to the dumped master CompSpec at module load.
// The dumps stay untouched; these transforms express direction decisions
// that the AEP structure cannot (ADR-0005).
//
// Currently:
//  - split "tab backgrounds" (one shape layer holding four named Vector
//    Groups "tab 1".."tab 4") into four sibling layers so scene-B step
//    progression can reveal each tab at its own time via layerFilter.
//  - re-point the PV ops footage windows at dialog-free operation segments.

const TAB_LAYER_INDEX = 170;
// cloned layers get synthetic indices above the dump range (max 267)
const TAB_CLONE_BASE = 300;

function cloneTabLayer(layer: LayerSpec, tabName: string, index: number): LayerSpec {
  const groups = children(layer.shapes).filter(
    (c) => c.matchName === "ADBE Vector Group" && c.name === tabName,
  );
  if (groups.length !== 1) {
    throw new Error(`tab group not found or ambiguous: ${tabName}`);
  }
  return {
    ...layer,
    index,
    name: `${layer.name} [${tabName}]`,
    shapes: {
      ...layer.shapes!,
      properties: [groups[0]],
    } as PropNode,
  };
}

let applied = false;

// Pristine copy of the master CompSpec taken BEFORE any production patch
// mutates it. The AE-vs-port pixel comparison (verification/easing) must
// render the port under the SAME conditions as the untouched AEP, so it
// renders this clone instead of the patched spec. Production code paths
// never read it.
let pristineMaster: CompSpec | null = null;

export function unpatchedMasterComp(): CompSpec | null {
  return pristineMaster;
}

// The dump captured post-expression positions at f178. AE expressions read
// the unmodified input instead. Values from Position.valueAtTime(0, true)
// on the 13 unkeyed Baseline layers in legacy/pv-2dc99e1.aep.
const baselinePositions: Record<string, [number, number, number]> = {
  "FUDE S13 (Ae_Restro merged shape)": [950.385192871094, 725.337036132812, 0],
  "FUDE S04 (Ae_Restro part 1)": [1004.62176513672, 386.317230224609, 0],
  "FUDE S10 (Ae_Restro part 4)": [958.077270507812, 701.119750976562, 0],
  "FUDE S07 (Ae_Restro part 3)": [958.78125, 526.222351074219, 0],
  "FUDE S03 (Ae_Restro part 1)": [816.614196777344, 386.820922851562, 0],
  "FUDE S08 (Ae_Restro part 5)": [1170.6650390625, 613.496032714844, 0],
  "FUDE S06 (Ae_Restro part 1)": [1136.19372558594, 386.462036132812, 0],
  "FUDE S12 (STROKE_008_runs2)": [953.811157226562, 878.734741210938, 0],
  "FUDE S11 (STROKE_007_runs2)": [954.561218261719, 788.876953125, 0],
  "FUDE S09 (STROKE_004_runs6)": [953.254028320312, 614.045288085938, 0],
  "FUDE S05 (STROKE_002_runs2)": [1120.18676757812, 418.055999755859, 0],
  "FUDE S02 (STROKE_001_runs2)": [819.507446289062, 417.082305908203, 0],
  "FUDE S01 (STROKE_000_runs5)": [699.242614746094, 403.287231445312, 0],
};

function restoreBaselinePositions(): void {
  const baseline = GENERATED_COMPS.find((c) => c.name === "Baseline");
  for (const [name, position] of Object.entries(baselinePositions)) {
    const layer = baseline?.layers.find((l) => l.name === name);
    const node = child(layer?.transform, "ADBE Position");
    if (!node?.expression || node.keys?.length) {
      throw new Error(`Expected an unkeyed Baseline position expression on ${name}`);
    }
    node.value = [...position];
  }
}

export function applyMasterPatches(): void {
  if (applied) return;
  restoreBaselinePositions();
  applied = true;
  const m = masterComp();
  pristineMaster = structuredClone(m);
  const pos = m.layers.findIndex((l) => l.index === TAB_LAYER_INDEX);
  if (pos < 0) return;
  const src = m.layers[pos];
  const clones = [1, 2, 3, 4].map((k) =>
    cloneTabLayer(src, `tab ${k}`, TAB_CLONE_BASE + k),
  );
  m.layers.splice(pos, 1, ...clones);

  // Left-column captions (description comp): the dumped C-section copy
  // overlaps the D-section copy that starts at 11.708, so both texts are
  // visible together for ~2 frames at the C->D boundary (f281+). Clamp
  // every caption that starts inside scene C to end at the boundary.
  // Threshold is 11.70, NOT 11.71 — the D captions themselves start at
  // 11.7083 and must not be clamped (r15: they were being killed).
  const desc = GENERATED_COMPS.find((c) => c.name === "description");
  if (desc) {
    for (const l of desc.layers) {
      if (l.inPoint === undefined || l.outPoint === undefined) continue;
      // WU-A r2/r4: the "2"-suffixed A-scene variants ("HOW IT WORKS 2" /
      // "Rebuild strokes from a connected outline" + JP headline 「…筆画を
      // 復元する」, in 0.5-4.15) collide with the surrounding copy through
      // the WHOLE A scene — r4 showed the same text-on-text overlap at
      // f30/f44 (A1) that r2 showed at f45-95 (A2/A3). They are
      // B-headline early-teasers duplicating the B-section copy that
      // starts at 4.25; the A-scene authored copy is the question set
      // (master texts 189-191) plus the giant Heading. Disable them
      // entirely (zero-length window) rather than moving shared layout.
      if (
        l.inPoint >= 0.4 &&
        l.inPoint < 1.0 &&
        l.name.endsWith(" 2")
      ) {
        l.outPoint = l.inPoint;
        continue;
      }
      // B-section EN body sub ("Hidden vertices and edges are inferred..."):
      // the v13 left column carries the JP headline + body only; this fs13
      // English sub is unreadable over the grid and reads as ghost text
      // (wu-b-r19/r20 reviews). Disable cleanly for the B window.
      if (
        l.inPoint !== undefined &&
        l.inPoint >= 4.2 &&
        l.inPoint < 4.3 &&
        l.name.startsWith("Hidden vertices")
      ) {
        l.outPoint = l.inPoint;
        continue;
      }
      if (
        l.inPoint >= 7.9 &&
        l.inPoint < 11.7 &&
        l.outPoint > 11.71
      ) {
        l.outPoint = 11.7;
      } else if (
        // D-section dumped copy ("After Effectsでの操作と機能" block,
        // in 11.71-15.46) overflows the 416px description column and
        // collides with the authored windows. SceneD authors the left
        // column instead, so the dumped layers end at the D cut. The E
        // block starts at 15.46+ and is untouched.
        l.inPoint >= 11.7 &&
        l.inPoint < 15.46 &&
        l.outPoint > 11.708
      ) {
        l.outPoint = 11.708;
      }
      // WU-INT r2: the six B-section captions carry dumped expressions
      // that our expression subset cannot parse (`var`/`thisLayer.name`/
      // `indexOf`), so they silently fell back to static full opacity and
      // popped in at f102 — the bottom caption's last line then collided
      // with the persistent tagline 「文字の輪郭から、筆画ごとのシェイプへ。」
      // through f102-f104. The real AE behavior is a staggered fade+rise:
      //   i = HOW->0, つなが->1, 線が->2, else->3 ; t0 = 4.35 + i*0.12
      //   opacity: ease(time,t0,t0+0.35,0,100)
      //   position: value + [0, ease(time,t0,t0+0.45,12,0)]  (slides up 12px)
      // Bake those envelopes into plain keys so the captions arrive
      // gradually exactly like the dumped intent.
      if (l.inPoint !== undefined && l.inPoint >= 4.2 && l.inPoint < 4.3) {
        // WU-B r20 (v13 art direction: left column = headline + 1-2 body
        // lines max): the dumped B-section stack was kicker + JP headline
        // + 3-line JP body + EN body + persistent tagline — five text
        // elements, several unreadable over the grid (r20 review FAIL).
        // Disable the EN body layer outright and tighten the JP body to
        // two lines; the fit pass below re-measures the edited text.
        const bdoc = l.text?.properties?.find(
          (p) => p.matchName === "ADBE Text Document",
        )?.value as { text?: string } | undefined;
        if (typeof bdoc?.text === "string") {
          if (bdoc.text.startsWith("Hidden vertices and edges")) {
            l.outPoint = l.inPoint;
            continue;
          }
          if (bdoc.text.startsWith("線が交わると")) {
            bdoc.text =
              "線が交わると、文字の輪郭はひとつにつながる。\rRestroは輪郭を延長し、隠れた頂点まで推定して筆画を分け直す。";
          }
        }
        const op = child(l.transform, "ADBE Opacity");
        const pos = child(l.transform, "ADBE Position");
        if (op?.expression?.includes("t0=4.35")) {
          const nm = l.name;
          const i = nm.startsWith("HOW") ? 0 : nm.startsWith("つなが") ? 1 : nm.startsWith("線が") ? 2 : 3;
          // r20: the dumped stagger (t0=4.35+i*0.12, 0.35s fade, 12px rise)
          // left captions mid-fade at f110, where the half-visible lines
          // read as残像 over the grid (two consecutive review FAILs).
          // Compress: earlier start, tighter stagger, shorter envelopes —
          // the group still arrives in reading order but is decisive by
          // ~f112 instead of smearing across f104-f116.
          const t0 = 4.3 + i * 0.06;
          const k = (t: number, v: number) => ({ t, v, inT: 6612, outT: 6612 });
          op.keys = [k(t0, 0), k(t0 + 0.34, 100)];
          op.numKeys = 2;
          op.value = 0;
          op.expression = "";
          if (pos?.expression?.includes("t0=4.35") && Array.isArray(pos.value)) {
            const [x, y, z] = pos.value as number[];
            const kp = (t: number, yy: number) => ({ t, v: [x, yy, z ?? 0], inT: 6612, outT: 6612 });
            pos.keys = [kp(t0, y + 10), kp(t0 + 0.42, y)];
            pos.numKeys = 2;
            pos.expression = "";
          }
        }
      }
      // Dumped E-block captions (in >=15.44): SceneE authors the product
      // card/lockup itself, so these leftovers double the product name and
      // sales info (v11 rejection: 製品名の重複 / 販売表示の階層不足).
      // i30/i31 are already disabled in the dump; zero the rest.
      if (l.inPoint !== undefined && l.inPoint >= 15.44) {
        l.outPoint = l.inPoint;
        continue;
      }
    }

    // Caption fit pass (v11 rejection: 説明文の切断). Several dumped
    // point-text captions were authored against a wider canvas: center-
    // justified anchors parked near the comp's right edge (x≈332-409 in a
    // 416px comp) with fontSize 35-40 clip mid-sentence at the comp
    // boundary. Shrink fontSize (floor 12px) until the longest line fits
    // the available width; when the anchor itself leaves no room, recenter
    // it on the comp first. Width estimate: CJK/full-width = 1em,
    // ASCII = 0.55em, space = 0.3em, with a 16px safety margin.
    const DW = desc.width ?? 416;
    const MARGIN = 16;
    const emOf = (ch: string): number => {
      const c = ch.codePointAt(0) ?? 0;
      if (ch === " ") return 0.3;
      if (c < 0x80) return 0.55;
      return 1;
    };
    for (const l of desc.layers) {
      if (l.enabled === false) continue;
      if (
        l.inPoint === undefined ||
        l.outPoint === undefined ||
        l.outPoint <= l.inPoint
      ) {
        continue;
      }
      const tdoc = l.text?.properties?.find(
        (p) => p.matchName === "ADBE Text Document",
      );
      const doc = tdoc?.value as
        | {
            fontSize?: number;
            text?: string;
            justification?: number;
            boxText?: boolean;
          }
        | undefined;
      if (
        !doc ||
        doc.boxText ||
        typeof doc.fontSize !== "number" ||
        typeof doc.text !== "string"
      ) {
        continue;
      }
      const em = Math.max(
        ...doc.text
          .split(/\r\n|\r|\n/)
          .map((s) => [...s].reduce((a, ch) => a + emOf(ch), 0)),
        0,
      );
      if (em <= 0) continue;
      const pos = child(l.transform, "ADBE Position");
      const ax = Array.isArray(pos?.value) ? (pos.value[0] as number) : 0;
      const availFor = (x: number) =>
        doc.justification === 7415
          ? 2 * Math.min(x, DW - x)
          : doc.justification === 7414
            ? x
            : DW - x;
      let avail = availFor(ax) - MARGIN;
      let need = avail / em;
      if (need >= doc.fontSize) continue;
      if (need < 12 && doc.justification === 7415 && pos && pos.numKeys === 0 && Array.isArray(pos.value)) {
        // Center-anchored caption whose anchor sits at the comp edge:
        // recenter on the comp, then re-fit.
        pos.value = [DW / 2, pos.value[1], pos.value[2] ?? 0];
        avail = DW - MARGIN;
        need = avail / em;
      }
      doc.fontSize = Math.max(12, Math.min(doc.fontSize, need));
    }
  }

  // Confirmed common layout restoration (Issue #32 + Round 2 QA):
  // Original AEP (05-master.ts) keeps persistent Heading (`43-Heading.ts`)
  // and brand lockup [15..18] visible across 0..20s, and keeps `grid-solid`
  // [257] continuous without global window dimming or 17.35s fade-out.
  // In the open state (t=4.5..15.5), P 5 (layer 136, parent of Logo 18)
  // originally rose to y=268 -> Logo top y=280, touching Ae.png bottom (280)
  // with 0px gap. Lowering ONLY the open-state keys 268 -> 292 gives Ae.png
  // and Restro a clean 24px gap during B..D while leaving t=0 and t>=16.17
  // (y=423) untouched so f000 and f479 keep the thumbnail's reference geometry.
  {
    const p5 = m.layers.find((l) => l.index === 136);
    const posY = p5 ? child(p5.transform, "ADBE Position_1") : undefined;
    if (posY && Array.isArray(posY.keys)) {
      for (const key of posY.keys) {
        if (typeof key.v === "number" && Math.abs(key.v - 268) < 1) {
          key.v = 292;
        }
      }
      if (typeof posY.value === "number" && Math.abs(posY.value - 268) < 1) {
        posY.value = 292;
      }
    }
    // Pull AFTER EFFECTS PLUGIN (layer 16) slightly inward during the open
    // state (t=4.5..15.5) so its trailing 'S' keeps generous clearance from
    // the right stage seam (x=460/480) in Cuts B, C, and D, while keeping
    // f000 and f479 at samune-master.png's reference geometry.
    const l16 = m.layers.find((l) => l.index === 16);
    const l16Scale = l16 ? child(l16.transform, "ADBE Scale") : undefined;
    if (l16Scale && Array.isArray(l16Scale.value)) {
      const [sx, sy, sz] = l16Scale.value as number[];
      const k = (t: number, f: number) => ({
        t,
        v: [sx * f, sy * f, sz ?? 100],
        inT: 6612,
        outT: 6612,
      });
      l16Scale.keys = [
        k(3.875, 1.0),
        k(4.5, 0.86),
        k(15.5, 0.86),
        k(16.1666666666667, 1.0),
      ];
      l16Scale.numKeys = 4;
    }
  }

}

// SceneA2 and the closing pose share the actual opening stroke rig.
export const HERO_GROUP = new Set<number>([
  238,
  ...Array.from({ length: 16 }, (_, i) => 239 + i),
]);

export const D_HIDDEN = new Set([13]); // PV ops
export const D_WINDOW: [number, number] = [11.7, 15.8];

// Replace a layer's opacity keys with a short fade-in at `inP` and a
// fade-out ending at `outP`, keeping full opacity between.
function _fadeOpacity(layer: LayerSpec, inP: number, outP: number): void {
  const opacity = child(layer.transform, "ADBE Opacity");
  if (!opacity) return;
  const fin = Math.min(inP + 0.08, outP - 0.2);
  const fout = outP - 0.1;
  const k = (t: number, v: number) => ({ t, v, inT: 6612, outT: 6612 });
  opacity.keys = [k(inP, 0), k(fin, 100), k(fout, 100), k(outP, 0)];
  opacity.numKeys = 4;
  opacity.value = 0;
}

// Scene-B tab reveal schedule (comp seconds): the four tab backgrounds
// (clones 301-304) highlight progressively as each step becomes active.
// Everything else in the B window that the dump cannot render — step
// labels (static "した" text), STEP drafts, Baseline, STEP cards, the
// Lens magnifier comp — is hidden by B_HIDDEN and re-authored by SceneB.
// Step times are single-sourced from SCENE_B_DESIGN.stepTimes (the same
// spec SceneB.tsx consumes); the dumped tab clones reveal at those times.
const [STEP1_T, STEP2_T, STEP3_T, STEP4_T] = SCENE_B_DESIGN.stepTimes;
export const STEP_REVEAL: Record<number, number> = {
  301: STEP1_T,
  302: STEP2_T,
  303: STEP3_T,
  304: STEP4_T,
};

// Master layers hidden only inside the scene-B window [3.9, 7.96):
//   166-169 step labels (dumped text is final-state "した"; SceneB authors
//     the 中->した progression), 172-179 STEP drafts + Baseline (FUDE rigs
//     evaluate to opacity 0 — invisible), 264-267 STEP cards, 23 Lens
//     magnifier comp (children are the same invisible drafts), 9 LENS
//     frame. The tab bars (borders 171/173/175/177 + tab clones 301-304)
//     are hidden too: they are master layers that would render UNDER the
//     authored glyph, so SceneB re-draws them above the glyph to keep the
//     step strip readable (white bars + black keylines, same geometry).
export const B_HIDDEN = new Set([
  9, 23, 166, 167, 168, 169, 171, 172, 173, 174, 175, 176, 177, 178, 179,
  264, 265, 266, 267, 301, 302, 303, 304,
]);
export const B_WINDOW: [number, number] = [3.9, 8.0];

// Scene-E: the dumped PV end comp lays its product copy out at x≈124 in the
// left column with no card frame, colliding with the persistent brand
// titles; the beats show a bordered card on the right. Hide the whole comp
// layer and let SceneE author the card. Its "restored character" child is
// a FUDE rig that evaluates to opacity 0 anyway.
export const E_HIDDEN = new Set([12]); // PV end
// Window starts at 15.44 (not the dumped inPoint 15.4583): the authored E
// tiles begin fading in at the same moment, and the dumped PV end comp must
// already be hidden on the first E frame (f371) — WU-INT r1.
export const E_WINDOW: [number, number] = [15.44, 20.0];
export const C_HIDDEN = new Set([14]); // PV reel C
export const C_WINDOW: [number, number] = [7.4, 12.1];

// Already composited by the stage with the original matte and camera.
export const OPENING_SOURCES = new Set([11, 192, 193, 232, 235, 236]);
