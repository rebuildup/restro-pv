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
const { t0: T0, t1: T1, poseT: POSE_T } = SCENE_A2;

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
  // r21: STROKE_014_runs4 never reads as a stroke in this scene — the
  // cluster-framed field parks it almost entirely off the stage's left
  // edge, so the only thing it ever paints is clipped fragments at x=480
  // (originally suspected as the r4 2.25s sliver; r23 bisection showed the
  // real source was STROKE_004_runs4 — see below). It stays in the ghost
  // set (its 元輪郭 contributes where the crossing-zone mask keeps it)
  // but is not painted as ink.
  // r23: STROKE_004_runs4 is the REAL source of the 2.25s sliver — bisected
  // by per-stroke opacity probes (tools/design/probe-a2-sliver*): with only
  // this stroke visible the solid ~25x73px black rectangle at screen
  // x[480,505] y[292,365] is fully present. Its measured anchor bbox sits
  // entirely left of the stage clip (max screen x ~340), so its only
  // on-stage contribution is clipped fragments of its curved outline —
  // the same failure class as STROKE_014_runs4. It stays in the ghost set.
  // r26: STROKE_011_runs4 is the last stroke that breaks the frame: at
  // the hold it lands at screen x 482-711 / y -91-270, a detached curve
  // hanging against the TOP edge (r6 review, 2.0-2.75s). It is excluded
  // from the painted set too.
  // r30: STROKE_010_runs4 is the same failure class at the top edge —
  // probe-a2-s010 shows its only on-screen anchor is a single point
  // grazing y≈3-40 near x≈742-791, so its painted contribution is a
  // ~380px dark sliver clipped by the frame's top edge at 2.0-3.5s
  // (b1 blind review + r29 top-edge probe). Excluded from ink; it stays
  // in the ghost set like the other parked strokes.
  const picked = pickedAll.filter(
    (s) =>
      s.name !== "STROKE_014_runs4" &&
      s.name !== "STROKE_004_runs4" &&
      s.name !== "STROKE_011_runs4" &&
      s.name !== "STROKE_010_runs4",
  );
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

  // ---- accent ramp (SPEC §5 A2 f67〜78: 復元された縦画をアクセント色で
  //      強調). The marking arrives with the settled separation and stays
  //      through the comparison hold and the exit. ----
  const accentIn = easeInOutCubic(seg(rel, 1.0, 1.375));

  const vertItem = byName.get(VERT_NAME);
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
          transform: fieldTransform,
          transformOrigin: "0 0",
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
          }}
        >
          <ContourField
            comp={comp}
            contours={ghostContours}
            color={GHOST_CSS}
            width={3}
            opacity={0.62 * ghostIn}
          />
        </div>
        <StrokeField
          comp={comp}
          strokes={strokes}
          poseT={POSE_T}
          strokeTransform={strokeTransform}
        />
        {/* THE ACCENT: one marking, on one stroke — the restored
            vertical's own contour, drawn ON TOP of the horizontals so it
            crosses them UNBROKEN. That unbroken crossing IS the proof
            (SPEC §5 A2: 交差で見えなかった部分まで連続した一本の縦画).
            Over the stretch that was concealed behind the horizontals
            (hiddenBand, in the vertical's local comp space so it travels
            with the stroke) the same contour is brighter and heavier —
            so "where the hidden part was" is legible at a glance
            without painting a slab of colour over the ink. */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: comp.width,
            height: comp.height,
            transform: vertTransform,
            transformOrigin: "0 0",
            opacity: accentIn,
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
          <g clipPath="url(#a2-hidden-band)">
            {vertContours.map((p, i) => (
              <path
                key={`band-fill-${i}`}
                d={p.d}
                transform={p.matrix}
                fill={ACCENT_CSS}
                fillOpacity={0.78}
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
  );
};
