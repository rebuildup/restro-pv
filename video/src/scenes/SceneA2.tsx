import React from "react";
import {
  cleanShapes,
  compStrokes,
  ContourField,
  easeInOutCubic,
  recolorShapes,
  StrokeField,
  strokeContours,
  strokeRings,
  seg,
} from "./glyph.tsx";
import type { ContourPath, StrokeItem } from "./glyph.tsx";
import { COLOR } from "../design/tokens.ts";
import type { CompSpec, PropNode } from "../../../pv/model/types.ts";
import type { LayerSpec } from "../ae/project.ts";
import { compByName } from "../ae/project.ts";
import { worldMatrix } from "../ae/transform.ts";
import { cameraMatrices } from "../ae/layer.tsx";
import { masterComp } from "../ae/project.ts";
import {
  cssMatrix3d,
  mMultiply,
  mRotateZ,
  mScale,
  mTranslation,
  type Mat4,
} from "../ae/mat4.ts";
import { AE_RENDER_CAMERA } from "../design/rig.ts";
import { SCENE_A2, createA2Choreo } from "../design/choreography.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene A2, frames [45,100) = seconds [1.875,4.17) per SPEC §3/§5 A2,
// extended through the A3 bridge window per docs/pv-art-direction.md v13:
// the scene's last visible frames must be the separated stroke group —
// the film's opening question — drifting up into scene B.
//
// r16 rework (A2: ghost outline hierarchy + crossing visibility):
// The scene's SUBJECT is the crossing cluster, not the whole character.
// SPEC §5 A2 stages it as "f45〜55で交差周辺を大きく見せる → f56〜66で
// 縦画を分離 → f67〜78で横画を離し、復元された縦画の全体をアクセント
// 色で強調 → f79〜89で比較状態を保持しBへ接続", and the r15
// implementation framed the whole character instead — which parked the
// crossing in the last 66px of the frame, half cropped by the frame
// edge, with a field of grey contour boxes over it. The field is now
// framed ON the cluster (see SCENE_A2's field constants) and the
// layers are re-ranked into ONE reading order:
//
//   1. ink       — the restored strokes (near-black). The subject.
//   2. accent    — ONE marking: the restored vertical's contour, drawn
//                  ON TOP of the horizontals so it crosses them
//                  unbroken (the continuity proof), brighter over the
//                  stretch that was concealed behind them. Nothing else
//                  in the scene wears the accent — no boxes around the
//                  horizontals, no marker dots.
//   3. ghost     — the 元輪郭 (original outline) around the crossing:
//                  a quiet "before" reference. Lighter, thinner and
//                  confined to the crossing neighbourhood, so the ink
//                  stays the darkest, most present thing in frame.
//
// The 11 non-crossing strokes' guide contours are GONE, and so are the
// crossing horizontals' origin echoes: a per-stroke contour field (grey
// boxes around every stroke) is Scene B's step-by-step analysis, not
// this scene's proof. What is left in the scene is the ink, one accent
// marking, and the ghost.
//
//   hero    = master STROKE_* layers (indices 239-254, "▾ (A) stroke
//             runs4" group: STROKE_*_runs4/5/6 of the giant 解) at
//             their dumped rest pose (poseT 1.46, the pose A1 ends in).
//   ghost   = "PV glyph A2" comp "FUDE outline base" contour line-art,
//             mapped ghost comp -> PV-A2 space (dumped reconstruction
//             matrix) -> master space by the measured similarity REG2
//             (see below), then -> screen by the shared fieldTransform.
//   proof   = SPEC §5 A2 crossing cluster STROKE_016 (vertical) /
//             STROKE_015 / STROKE_017 (horizontals): the accent rail
//             on the restored vertical.
//
// Registration contract (WU-A manualGate):
//  - Same material family: master strokes ARE the A1 hero layers; the
//    ghost is Ae_Restro's own outline export of the same 解 glyph.
//  - REG2 was measured by chamfer distance between ghost contour vertices
//    and hero stroke boundary edges in master space, restricted to the
//    crossing zone (verification/wu-a-r9/probe-chamfer.ts):
//    s=0.864, t=(-13,31) -> mean edge distance ~6px vs ~30px for the
//    whole-char bbox alignment. It is a single similarity for the whole
//    ghost field — the shared-fieldTransform contract is preserved.
//
// Choreography (SPEC §5 A2 beats kept; form per art direction):
//   f45-55  the crossing cluster establishes large; gentle push z
//           1.24->1.38 — the camera closes on the proof
//   f55-66  the three crossing strokes jolt together (the dumped
//           simultaneous attack) — the vertical lifts out from under the
//           horizontals, the horizontals part left/right
//   f57-82  the remaining strokes jolt with them; with the field framed
//           on the cluster they sit off-frame left, clipped at the
//           stage's left edge
//   f68-78  the restored vertical carries the accent marking — the
//           rail along its full length, brighter over the stretch
//           that was hidden behind the horizontals
//   f79-89  comparison hold — the ghost (元輪郭) fades in as the quiet
//           "before" reference and the field holds still
//   f89-100 the group drifts up + fades — the separated strokes ARE
//           the A3 bridge and the scene's final question frame
//
const { t0: T0, t1: T1 } = SCENE_A2;
/**
 * The pose the scene draws the hero at.
 *
 * The hero layers are keyed in their own local time (the master comp
 * time minus the layer's start time). The A1 act's LAST frame (f44, comp
 * 1.8333) is where the character still is — the original project's
 * take-apart has almost, but not quite, settled. The scene therefore
 * draws the hero at THAT pose, so the cut carries the picture over
 * unchanged instead of snapping a half-settled character into a
 * registered one.
 */
const POSE_T = 44 / 24;

// The film's red is one value: the logo's measured brand red, and the
// accent that marks the restored stroke in scene A2, the seal in scene C
// and the spine in scene E are the same red (docs/design/01-theme-tokens.md).
const ACCENT: [number, number, number] = COLOR.brandRGB;
const ACCENT_CSS = `rgb(${ACCENT.map((v) => Math.round(v * 255)).join(",")})`;
const INK: [number, number, number] = [0, 0, 0];
// The crossing's three strokes are not peers. The VERTICAL is the
// subject — it is the stroke Restro restored ACROSS the crossing — and
// the two HORIZONTALS are what it crosses. Painted in one black they
// merged into a single mass and the crossing was unreadable as a
// crossing (r6 review, 2.0-2.75s: "the intersecting strokes share one
// black fill, so the viewer gets no clear visual evidence of how Restro
// resolves the crossing into separate shapes"). The horizontals drop to
// a secondary ink — clearly darker than the ghost, clearly lighter than
// the subject — so the vertical reads as ONE continuous stroke crossing
// over two quieter bars (SPEC §5 A2).
const INK_OCCLUDER: [number, number, number] = [0.38, 0.38, 0.38];
// (kept for reference: an occluder tone was trialled here and reverted in
// r31 because it changed the picture's value across the A1->A2 cut)
// Ghost contour tone: a LIGHT warm grey. The 元輪郭 is a "before"
// whisper; it must never read as a peer of the ink or of the accent.
// the 元輪郭 line-art: present enough to read as the original outline,
// quiet enough that the ink stays the subject
const GHOST_RGB: [number, number, number] = [0.66, 0.64, 0.6];
const GHOST_CSS = `rgb(${GHOST_RGB.map((v) => Math.round(v * 255)).join(",")})`;
// Crossing cluster: SPEC §5 A2 runs4 016/015/017 only (014 removed in r8 —
// do not restore). Master-space bboxes at POSE_T AFTER the masterPatch
// hero column-clearance shift (+130):
//   STROKE_016_runs4 x1031-1097 y487-914 (vertical)
//   STROKE_015_runs4 x928-1207 y543-615 (horizontal, upper)
//   STROKE_017_runs4 x898-1245 y695-760 (horizontal, lower)
// Intersection centers (bbox-overlap centroids): vert∩015 = (1064,579),
// vert∩017 = (1064,727) -> crossing cluster focus (1064,653).
const VERT_NAME = "STROKE_016_runs4";
// Hero clip: the scene's painted area starts at the STAGE's left edge,
// so the confirmed left column (x < LEFT_COLUMN_MAX_X = 460) and the
// 460-480 safety gap can never be touched by the A2 hero. Exported so
// tools/design/verify-local-motion.ts can assert the clip against the
// column instead of trusting a copy of the number.
export const A2_HERO_CLIP_X = STAGE_MIN_X;

// Zoom/pan anchor + hold-fit framing + peel cascade + timing envelopes
// all live in video/src/design/choreography.ts (SCENE_A2 / createA2Choreo)
// — the single source shared by this scene, the verifier, the onion
// figures, and the raster prototype.

// Ghost pose: the dumped "reconstruction" layer transform sampled once at
// PV A2 comp-local t=0.8 (mid-scene), same as the r8 pipeline.
const GHOST_COMP_T = 0.8;

// Measured ghost registration PV-A2 space -> master space (see header),
// +90 in x to follow the hero column-clearance shift.
const REG_S = 0.864;
const REG_TX = 117; // 77 (r11, post-+90) + 40 for the r12 HERO_SHIFT bump
const REG_TY = 31;
const REG_CSS = `matrix(${REG_S},0,0,${REG_S},${REG_TX},${REG_TY})`;

// Local correspondence zone in MASTER comp units: only ghost contour
// paths whose ring bbox intersects this rect survive. The whole-char
// outline rendered as one field read as a gray wash (wu-a-r8 FAIL); the
// proof only needs the 元輪郭 around the two measured crossings.

// Ghost spatial mask: 元輪郭 confined to the crossing neighbourhood, soft
// radial falloff — no panel edge. The zone filter keeps the paths whose
// BBOX touches the zone, but a kept path may run far past it (the
// outline-base strokes are long), so the mask is what actually confines
// the ghost to the crossing. Center/radius in comp (=master) units.
const GHOST_MASK =
  "radial-gradient(130px 190px at 1064px 653px, #000 0px, #000 90px, transparent 195px)";

// The camera's left crop for the A2 hero, in MASTER comp units.
//
// r19: with the field framed on the crossing, the character strokes that
// live to the LEFT of the crossing cluster (解's 角/刀 components) were
// still painted. Most of them sat off-frame, but two of them crossed the
// stage's left edge during the jolt and read as a detached black sliver
// that appeared and vanished inside the frame (r3 independent review,
// 2.25s). Cropping the hero at the cluster's left edge keeps the strokes
// that were actually on stage (the crossing trio and the ノ of 牛) and
// removes the fragments that only ever peeked in.
//
// This is a CAMERA crop, not a content change: the surviving strokes keep
// their comp coordinates and their dumped AEP motion, so the A1 -> A2
// inheritance (same 解, same projection, same motion) still holds.
//
// r26: the crop was never implemented — the constant was declared and
// never used, and the scene's clip has always been the stage's left edge.
// The stroke that actually broke through the frame is STROKE_011_runs4,
// which at the hold still lands on screen at x 482-711 / y -91-270: a
// detached curve hanging against the top edge (r6 review, 2.0-2.75s). It
// is now excluded from the painted set below, which is what the crop was
// meant to achieve.

interface GlyphData {
  comp: CompSpec; // master
  strokes: StrokeItem[]; // hero strokes, cleaned + ink
  byName: Map<string, StrokeItem>;
  vertContours: ContourPath[]; // vertical stroke boundary at rest pose
  vertBbox: [number, number, number, number];
  hiddenBand: { x0: number; y0: number; x1: number; y1: number };
  // the 元輪郭 line-art: the hero strokes' own contours at the rest pose,
  // so it registers with the ink exactly
  ghostContours: ContourPath[][];
}

let cached: GlyphData | null = null;

// exported for verification probes (bbox/transform audits); the component
// path is unchanged.
export function glyphData(): GlyphData {
  if (cached) return cached;

  // ---- hero strokes (master comp space == screen space) ----
  const { comp, strokes: all } = compStrokes("master", {
    indices: [239, 254], // "▾ (A) stroke runs4" group, A1's hero layers
    poseT: POSE_T,
  });
  const pickedAll = all.filter((s) => /^STROKE_\d+_runs[456]$/.test(s.name));
  // r38: the previous revision painted only the crossing cluster and
  // parked every other stroke of the 解 off the stage, because the
  // field was pushed in to zoom 1.38 on the crossing. The frame was
  // therefore a lone 十 on an empty canvas — precisely the reading the
  // current SPEC rejects (SPEC §5 A2: 「単純な十字の分解は…不合格」,
  // 「旧「解」の交差縦画・横画だけを題材として固定しない」).
  //
  // The field is a pan now (SC1 x 930 at 1:1), so the WHOLE character is
  // on stage and bleeds off both the stage edge and the frame edge: a
  // character larger than the frame, which is the confirmed thumbnail's
  // own read. The strokes that were excluded for the old framing
  // (004, 010, 011, 014) are therefore painted again — they are the
  // character's body, and without them the crossing floats.
  //
  // Every stroke is painted: the scene draws the character through the
  // master's camera (below), so the character is the SAME picture A1
  // drew, and a stroke left out would be a hole in it at the cut.
  const picked = pickedAll;
  const cleanStroke = (
    s: (typeof all)[number],
    rgb: [number, number, number] = INK,
  ) => {
    const layer: LayerSpec = {
      ...s.layer,
      shapes: cleanShapes(s.layer.shapes),
    };
    recolorShapes(layer.shapes as PropNode, rgb);
    return { ...s, layer };
  };
  // r31: the hero keeps ONE ink across the A1->A2 cut. A1 draws the
  // master layers in the AEP's black; when scene A2 tinted the crossed
  // horizontals to a lighter grey the cut changed the picture's value
  // (black -> grey) in front of the viewer, which is exactly the
  // "unintended colour difference" G4 forbids and the opposite of the
  // inherited projection P1 asks to be shown. The crossing is read by
  // the accent rail on the vertical and by the 元輪郭 ghost, not by
  // breaking the ink's value.
  const clean = picked.map((s) => cleanStroke(s, INK));
  const cleanAll = pickedAll.map((s) => cleanStroke(s));
  const byName = new Map(clean.map((s) => [s.name, s]));
  const vert = byName.get(VERT_NAME);
  if (!vert) throw new Error("STROKE_016_runs4 missing from master hero");
  const vertContours = strokeContours(comp, vert, POSE_T);
  const vertBbox = vert.bbox as [number, number, number, number];

  // The concealed stretch of the vertical: the vertical's own run from
  // the top of the upper horizontal to the bottom of the lower one — in
  // the vertical's LOCAL (pre-jolt) comp space, so the marking travels
  // with the stroke. This is the band the accent brightens: exactly the
  // part that was behind the horizontals.
  const h015 = byName.get("STROKE_015_runs4");
  const h017 = byName.get("STROKE_017_runs4");
  if (!h015 || !h017) throw new Error("crossing horizontals missing");
  const hiddenBand = {
    x0: vertBbox[0] - 60,
    x1: vertBbox[2] + 60,
    y0: Math.min(h015.bbox[1], h017.bbox[1]),
    y1: Math.max(h015.bbox[3], h017.bbox[3]),
  };

  // ---- ghost (元輪郭) ----
  // The outline the restored strokes came from: the same strokes, at the
  // rest pose, drawn as line-art. Deriving it from the ink's own geometry
  // makes the registration exact by construction.
  //
  // It used to be sourced from the "PV glyph A2" comp's "FUDE outline
  // base" and placed with a hand-measured similarity (REG2). That source
  // is a different rendition of a different character: measured against
  // the master's hero strokes it was 10% too small and offset by
  // (+28, -32) master px, so the outline could not land on the strokes it
  // was supposed to trace (docs/design/07-motion-design.md §3.1).
  const ghostContours = cleanAll.map((s) => strokeContours(comp, s, POSE_T));

  cached = {
    comp,
    strokes: clean,
    byName,
    vertContours,
    vertBbox,
    hiddenBand,
    ghostContours,
  };
  return cached;
}

function compByNameSafe(name: string): CompSpec {
  const c = compByName(name);
  if (!c) throw new Error(`comp not found: ${name}`);
  return c;
}

export const SceneA2: React.FC<{ t: number }> = ({ t }) => {
  if (t < T0 || t >= T1) return null;
  const { comp, strokes, byName, vertContours, vertBbox, hiddenBand, ghostContours } =
    glyphData();
  const rel = t - T0;
  const choreo = createA2Choreo(strokes);
  const field = choreo.fieldAt(rel);
  const { zoom, scx, scy } = field;
  // comp point ZC maps to screen SC: screen = (p - ZC) * z + SC
  const fieldTransform = `translate(${scx - SCENE_A2.ZC[0] * zoom}px,${
    scy - SCENE_A2.ZC[1] * zoom
  }px) scale(${zoom})`;
  const sceneOpacity = field.opacity;

  // ---- the camera (r44) ---------------------------------------------------
  //
  // The hero strokes are 3D children of the master's "Null 3 (runs4)"
  // (a 20-degree Y rotation at z=-96), and the original project DRAWS
  // them through the comp's camera. Drawing them flat keeps the rotation
  // but throws the depth away — and the depth is what the camera's
  // perspective turns into the skew the confirmed thumbnail has. So the
  // A1 frame and the A2 frame were two different drawings of the same
  // character, and the cut between them moved (SPEC §5 A1: 「A1 と A2 に
  // 同じ対象を出す場合、実投影を含む形状・位置・変換・速度を継承する」).
  //
  // The camera chain is folded together with the scene's own field move
  // into ONE matrix, and every element of the scene — the ink, the
  // inference, the accent, the ghost — is drawn through it. The scene is
  // therefore one continuous space, and at the cut the hero is exactly
  // where A1 left it.
  const fieldMat = mMultiply(
    mTranslation(scx - SCENE_A2.ZC[0] * zoom, scy - SCENE_A2.ZC[1] * zoom),
    mScale(zoom, zoom, 1),
  );
  const camBase = (() => {
    const { view, proj, screen } = cameraMatrices(masterComp(), AE_RENDER_CAMERA);
    return mMultiply(screen, mMultiply(proj, view));
  })();
  const cameraMat: Mat4 = mMultiply(camBase, fieldMat);
  const cameraCss = cssMatrix3d(cameraMat);

  // ---- accent ramp (SPEC §5 A2 f67〜78: 復元された縦画をアクセント色で
  //      強調). The marking arrives with the settled separation and stays
  //      through the comparison hold and the exit. ----
  const accentIn = easeInOutCubic(seg(rel, 1.0, 1.375));
  // The RAIL — the vertical's own outline drawn on top of the
  // horizontals — is what makes the overlap readable: three solid black
  // strokes crossing read as one mass (the independent review of r45:
  // 「the overlapping strokes are all solid black; their depth/order is
  // hard to read」). The rail arrives with the pan, so the crossing is
  // legible from the moment the camera settles on it; the BAND (the
  // accent on the concealed stretch) still waits for the separation.
  const railIn = easeInOutCubic(seg(rel, 0.34, 0.7));

  // ---- the INFERENCE beat (r38) -------------------------------------------
  // SPEC §5 A2 asks the scene to show 「接続・重なり・隠れた筆画形状の推定
  // 再構成がなぜ有用なのか」. The inference therefore has to come BEFORE
  // the answer: the vertical's concealed continuation — the stretch that
  // lies under the two horizontals, and that no viewer can see — is
  // proposed as a dashed outline first, and only when the strokes
  // separate does that proposal become solid ink.
  //
  // Without this beat the scene showed a separation and then pointed at
  // it: an explanation after the fact. With it, the frame reads as an
  // argument — something is proposed, then it is found to be true.
  const inferIn = easeInOutCubic(
    seg(rel, SCENE_A2.INFER_BEAT[0], SCENE_A2.INFER_BEAT[1]),
  );
  // The inference fades back once the solid accent band takes over, so
  // the two never compete for the same reading.
  const inferOut = 1 - easeInOutCubic(seg(rel, 1.16, 1.42));

  const vertItem = byName.get(VERT_NAME);
  // ---- the focus (r38) ----------------------------------------------------
  // The whole character is on the stage now, so the frame has to say
  // WHICH part of it the scene is about. The strokes that are not part of
  // the crossing cluster recede to a quiet wash while the cluster stays
  // in full ink — the character's body is still there (the frame is not a
  // plus sign on an empty canvas) but the eye is on the overlap.
  //
  // The recession happens AFTER the A1->A2 cut, never at it: at rel 0 the
  // character is painted in exactly the ink A1 left it in, so the cut
  // inherits the projection instead of changing the picture's value.
  const focusIn = easeInOutCubic(seg(rel, 0.45, 0.95));
  const contextInk = 1 - 0.45 * focusIn;
  const CROSS_SET = new Set<string>(SCENE_A2.crossNames);
  const strokeOpacity = (item: StrokeItem): number =>
    CROSS_SET.has(item.name) ? 1 : contextInk;
  // Ghost (元輪郭) fades in as the "before" reference of the comparison
  // hold (f79〜89), never before.
  //
  // r19: it used to start at rel 1.5 (t 3.375), which is AFTER the
  // accent's arrival and 0.2s before the scene's own fade — the ghost
  // and the accent were never on screen together, so the pairing the
  // scene exists for (元の輪郭 と 隠れていた部分の対応) was never
  // actually shown. The ghost now lands with the accent (rel 1.05) and
  // stays through the comparison hold.
  const ghostIn = easeInOutCubic(seg(rel, 1.05, 1.35));

  const strokeTransform = (item: StrokeItem): string | undefined => {
    const [sx, sy] = choreo.strokeDelta(item.name, rel);
    const rot = choreo.strokeRot(item.name, rel);
    if (sx === 0 && sy === 0 && rot === 0) return undefined;
    // rotate about the stroke's own comp-space centroid (dumped RotZ
    // keys are anchor-ish; centroid is the available stable pivot),
    // then apply the jolt translation.
    const [cx, cy] = item.center;
    return (
      `translate(${sx.toFixed(2)}px,${sy.toFixed(2)}px)` +
      ` translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px)` +
      ` rotate(${rot.toFixed(2)}deg)` +
      ` translate(${-cx.toFixed(2)}px,${-cy.toFixed(2)}px)`
    );
  };
  // The same jolt as a MATRIX, so it can be composed INSIDE the camera
  // chain and therefore happen in the stroke's own space — the space the
  // original project's motion happens in, and the space the projection
  // scales (about 1.4x at the character's depth).
  const strokeMatrix = (item: StrokeItem): Mat4 | undefined => {
    const [sx, sy] = choreo.strokeDelta(item.name, rel);
    const rot = choreo.strokeRot(item.name, rel);
    if (sx === 0 && sy === 0 && rot === 0) return undefined;
    const [cx, cy] = item.center;
    return mMultiply(
      mTranslation(sx, sy),
      mMultiply(
        mTranslation(cx, cy),
        mMultiply(mRotateZ(rot), mTranslation(-cx, -cy)),
      ),
    );
  };
  const vertTransform = vertItem ? strokeTransform(vertItem) : undefined;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: sceneOpacity,
        pointerEvents: "none",
      }}
    >
      {/* hero field in master/screen space, clipped at the STAGE's left
          edge (STAGE_MIN_X = 480) so the reconstructed strokes can never
          reach into the confirmed left column (x<460) nor into the
          460-480 safety gap; the character's own mass bleeds off the
          frame edge, which is the established "the character is bigger
          than the frame" read. */}
      <div
        style={{
          position: "absolute",
          left: A2_HERO_CLIP_X,
          top: 0,
          width: 1080 - A2_HERO_CLIP_X,
          height: 1080,
          overflow: "hidden",
        }}
      >
      <div
        style={{
          position: "absolute",
          left: -A2_HERO_CLIP_X, // keep comp->screen transform in absolute coords
          top: 0,
          width: comp.width,
          height: comp.height,
          // The field move now lives INSIDE the camera matrix (below), so
          // the whole frame stays one space; this container only holds
          // the comp-sized canvas.
        }}
      >
        {/* ghost first (under everything): the 元輪郭 line-art of the
            restored strokes at their rest pose, confined by a soft radial
            mask to the crossing neighbourhood. It is derived from the
            ink's own geometry, so it registers exactly; the mask div is
            comp-sized so the gradient tracks the zoomed crossing. */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: comp.width,
            height: comp.height,
            WebkitMaskImage: GHOST_MASK,
            maskImage: GHOST_MASK,
            transform: cameraCss,
            transformOrigin: "0 0",
          }}
        >
          <ContourField
            comp={comp}
            contours={ghostContours}
            color={GHOST_CSS}
            width={3}
            opacity={0.32 * ghostIn}
          />
        </div>
        <StrokeField
          comp={comp}
          strokes={strokes}
          poseT={POSE_T}
          strokeMatrix={strokeMatrix}
          strokeOpacity={strokeOpacity}
          camera={cameraMat}
        />
        {/* THE INFERENCE (r38). The vertical's concealed continuation,
            proposed BEFORE the strokes separate: the stroke's own
            geometry, filled faintly and outlined with a dash, laid over
            the horizontals that hide it. It lives in its OWN layer —
            inside the accent group it could never arrive before the
            separation, because that group is gated by the accent's own
            ramp, and an inference that arrives after the answer is a
            caption, not an inference.

            It is drawn in the vertical's own space, so it travels with
            the stroke when the jolt moves it. */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: comp.width,
            height: comp.height,
            opacity: inferIn * inferOut,
            transform: cameraCss,
            transformOrigin: "0 0",
          }}
        >
        {/* The inference travels WITH the stroke it describes: it carries
            the vertical's own jolt, in the same space the jolt happens
            in. Without it the mark sat on the stroke's REST pose while
            the stroke had already moved, and the two review passes read
            it as a red box floating beside the crossing (「the red box
            is offset left of the black vertical stroke」). */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: comp.width,
            height: comp.height,
            transform: vertTransform,
            transformOrigin: "0 0",
          }}
        >
          <svg
            width={comp.width}
            height={comp.height}
            viewBox={`0 0 ${comp.width} ${comp.height}`}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              overflow: "visible",
            }}
          >
            {/* NOT clipped to the hidden band: clipping cut the dashes
                into a rectangle and the mark read as a highlight box
                rather than as a stroke (the independent review of r45:
                「the mark reads as a highlight box, not as the inferred
                hidden stroke」). The whole silhouette is drawn, so what
                the viewer sees is a STROKE that continues under the
                horizontals — which is the claim. */}
            <g>
              {vertContours.map((p, i) => (
                <path
                  key={`infer-fill-${i}`}
                  d={p.d}
                  transform={p.matrix}
                  fill={ACCENT_CSS}
                  fillOpacity={0.3}
                  stroke="none"
                />
              ))}
              {vertContours.map((p, i) => (
                <path
                  key={`infer-${i}`}
                  d={p.d}
                  transform={p.matrix}
                  fill="none"
                  stroke={ACCENT_CSS}
                  strokeWidth={5}
                  strokeDasharray="17 12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </g>
          </svg>
        </div>
        </div>
        {/* THE ACCENT: one marking, on one stroke — the restored
            vertical's own contour, drawn ON TOP of the horizontals so it
            crosses them UNBROKEN. That unbroken crossing IS the proof
            (SPEC §5 A2: 交差で見えなかった部分まで連続した一本の縦画).
            Over the stretch that was concealed behind the horizontals
            (hiddenBand, in the vertical's local comp space so it travels
            with the stroke) the same contour is brighter and heavier —
            so "where the hidden part was" is legible at a glance
            without painting a slab of colour over the ink. */}
        {/* The accent is authored in comp space (the vertical's own
            contours), so it is projected through the SAME camera the ink
            is: the marking and the stroke it marks stay registered. Its
            own jolt sits INSIDE the camera, in the stroke's space, so it
            travels with the stroke exactly.

            The RAIL (the vertical's outline crossing the horizontals)
            is gated on its own, earlier ramp: it is what makes the
            overlap legible while the strokes are still black. The BAND
            (the accent on the concealed stretch) waits for the
            separation, because it is the answer, not the question. */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: comp.width,
            height: comp.height,
            transform: cameraCss,
            transformOrigin: "0 0",
            opacity: railIn,
          }}
        >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: comp.width,
            height: comp.height,
            transform: vertTransform,
            transformOrigin: "0 0",
          }}
        >
        <svg
          width={comp.width}
          height={comp.height}
          viewBox={`0 0 ${comp.width} ${comp.height}`}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            overflow: "visible",
          }}
        >
          <defs>
            <clipPath id="a2-hidden-band">
              <rect
                x={hiddenBand.x0}
                y={hiddenBand.y0}
                width={hiddenBand.x1 - hiddenBand.x0}
                height={hiddenBand.y1 - hiddenBand.y0}
              />
            </clipPath>
            {/* the rail runs the vertical's length WITHOUT its end caps:
                a closed outline would read as a box drawn around the
                stroke, which is exactly what the accent must not be. */}
            <clipPath id="a2-rail-span">
              <rect
                x={hiddenBand.x0}
                y={vertBbox[1] + 12}
                width={hiddenBand.x1 - hiddenBand.x0}
                height={vertBbox[3] - vertBbox[1] - 24}
              />
            </clipPath>
          </defs>
          {/* the rail: the restored vertical's own outline, along its whole
              length. It is what proves the stroke is ONE piece — the red
              line crosses the black horizontals without a break. r19: it
              was a 2.5px line at 65% opacity and read as plain black ink
              in the render (r3 independent review: "the crossing itself
              stays solid black, so the viewer can't see which contours
              belong to each recovered stroke"). The proof has to be
              readable at a glance, so the rail is now 4.5px at full
              opacity. */}
          <g clipPath="url(#a2-rail-span)">
            {vertContours.map((p, i) => (
              <path
                key={`rail-${i}`}
                d={p.d}
                transform={p.matrix}
                fill="none"
                stroke={ACCENT_CSS}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>
          {/* the concealed stretch: the vertical's OWN shape, filled in the
              accent and laid over the horizontals it used to hide behind.
              This is the claim the scene has to make — that the part of
              the stroke which was never visible was recovered too — and a
              hairline cannot make it (SPEC §5 A2: 「交差で見えなかった
              部分まで連続した一本の縦画として成立している」).
              The fill is the vertical's real geometry, so it reads as the
              same brush stroke, not as a slab laid on top. */}
          <g clipPath="url(#a2-hidden-band)" opacity={accentIn}>
            {vertContours.map((p, i) => (
              <path
                key={`band-fill-${i}`}
                d={p.d}
                transform={p.matrix}
                fill={ACCENT_CSS}
                fillOpacity={0.55}
                stroke="none"
              />
            ))}
            {vertContours.map((p, i) => (
              <path
                key={`band-${i}`}
                d={p.d}
                transform={p.matrix}
                fill="none"
                stroke={ACCENT_CSS}
                strokeWidth={6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>
        </svg>
        </div>
        </div>
      </div>
      </div>
    </div>
  );
};
