import React from "react";
import { COLOR, CTA, TYPE } from "../design/tokens.ts";
import {
  clamp01,
  compStrokes,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  seg,
  StrokeField,
  tintedStrokes,
  type StrokeItem,
} from "./glyph.tsx";
import { deriveFudeRoles, brushRevealMask } from "../design/strokeSemantics.ts";
import { eEntry } from "../design/world.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene E [15.458, 20) — the closing (frames 371-479).
//
// Structure:
//
//   Beat 1 — ARTWORK RETURN (f371..f424). The 筆 comes back framed inside
//     the right stage — the way the original AEP's `PV end` comp shows it
//     — with one vermilion accent stroke (the central vertical, i.e. the
//     last stroke of the true writing order — the character's spine).
//     The artwork is NOT faded in: at the cut it already stands where the
//     character stood inside the real After Effects viewer, at that
//     viewer's size, and the camera carries it out of that window into the
//     film's own framing (world.ts `eEntry`). While it is held, every
//     stroke moves on its own frequency, phase and lifetime: they drift
//     apart from the core in a slow bloom, the spine crouches, lifts free
//     and settles back, and its neighbours answer the lift.
//   Beat 2 — PURCHASE PATH (f421..f479). The strokes leave along the
//     writing order and the plate lands on the confirmed stage column,
//     with the closing frame keeping a last look at the separated strokes
//     above the plate.
//
// Two things were removed on purpose:
//
//   * The 3-tile screenshot recap of B/C/D. It repeated frames the viewer
//     had just seen, and the D tile was a still of an unfinished scene
//     (it carried a development placeholder), so it was a development
//     display in the finished film. The artwork's return is the recall.
//   * The multicolour separated-stroke field. A four-hue flash crossing to
//     black is a colour flash, not a colour design; the ending is ink with
//     a single vermilion accent, matching the seal of work 01 in scene C.
//
// The CTA carries only information the left column does not: the left
// column already holds the Ae badge, "AFTER EFFECTS PLUGIN", the Restro
// 筆画復元 lockup and the tagline, so repeating a product descriptor here
// was duplication. The right stage owns the purchase path.
//
// (t is seconds; PV-Master runs 24fps, scene E = frames 371-479.)

const T0 = 371 / 24; // 15.4583 — first E frame

// --- hero ---
// The artwork's ENTRY is the shared world's eEntry: the character arrives
// at the size and place it had inside the real After Effects viewer (the
// D take's ROI) and the camera grows it out of that window into the
// film's own framing — the D->E hand-off is a change of scale in one
// space, not a cut to a new picture.
//
// It is present from the first frame of the scene. A fade here is what the
// art review caught as "a faint partial 筆 at 15.50s" and a pop at
// 15.75s: the stage dipped toward empty and the glyph then arrived louder
// than the interface it came from. Nothing about the hand-off needs a
// fade — the character was already on screen, inside the viewer.
const HERO_FROM = T0;

// The strokes leave before the purchase plate lands: the plate has the
// frame to itself when it arrives (the art review: "the outgoing artwork
// still has more visual weight than the purchase message").
const EXIT_START = 17.26;
// The ink strokes leave over this window, in writing order. r37: the
// exit read as a "stumble" — the collapse was too fast to parse. The
// spread and each stroke's life are longer so the parting reads as a
// deliberate unravel, not a pop.
const EXIT_SPREAD = 0.3;
// Each stroke has its own lifetime, so they do not fade together.
const EXIT_DUR = 0.26;
const ACCENT_EXIT_DUR = 0.2;

// --- end card ---
// The confirmed stage column starts at x=546 (grid column 6, width 502)
// and the confirmed row boundary is y=468 (row 10): the plate stands on
// both, so the closing frame is composed against the grid rather than
// against an arbitrary offset.
const CARD_IN = 17.8125; // 128 BPM, beat 38
const CARD_LEFT = 546;
const CARD_TOP = 468;
const CARD_W = 502;
const CARD_H = 200;
// The confirmed specimen's panel: white paper with a 1px #d4d4d8 keyline
// (docs/design/assets/individual/scene-c-d-e/e-cta-typography.svg).
const CARD_BORDER = CTA.border;
// The specimen sets the URL at 20px/600 — heavier than the caption under
// it, because the URL is the actionable line. The art review found the
// opposite ("the white card pulls attention toward the sales headline and
// away from the thin purchase URL"), so the URL carries the weight.
const URL_WEIGHT = 600;

// The closing frame's last look: the character returns above the
// purchase plate as a small mark — the same strokes, in the same
// arrangement, eased a little apart from the core. It is the film's
// callback to what the product edits, so it has to be ON SCREEN and big
// enough to read (r6 review: the closing image had no visible callback
// to a restored glyph). It arrives while the last strokes are still
// leaving, so the exit bridges into the plate instead of leaving the
// stage empty for a beat.
const REPRISE_AT = 17.52;
// r36: reviewers read the mark as "snaps down to a tiny glyph" — it is
// the film's callback to the restored character, so it must be big
// enough to recognise as 筆, not a speck above the plate.
const REPRISE_SCALE = 0.54;
/** the mark's centre, on the stage column's axis, above the plate */
const REPRISE_ORIGIN: [number, number] = [797, 250];
/** the strokes are written in the character's own writing order, so the
 *  mark is WRITTEN rather than switched on, and each stroke arrives a
 *  little after the one before it */
const REPRISE_ORDER_STEP = 0.014;
const REPRISE_DUR = 0.32;

const INK: [number, number, number] = COLOR.inkRGB;
// vermilion — the same accent as the seal of scene C's work 01
const ACCENT: [number, number, number] = COLOR.brandRGB;

/**
 * anticipation → action → settle.
 *
 * Every element that arrives in this scene (the plate, its three lines,
 * the closing marks) moves against its travel first, then arrives, then
 * overshoots a hair and comes to rest. A plain ease reads as a value
 * changing; this reads as a thing being set down — which is what the art
 * review asked for instead of "text switching on".
 */
const settle = (u: number): number => {
  if (u <= 0) return 0;
  const ANTICIPATE = 0.16;
  if (u < ANTICIPATE) return -0.14 * (u / ANTICIPATE);
  return easeOutBack((u - ANTICIPATE) / (1 - ANTICIPATE));
};

/** One stroke's own life during the hold. */
interface StrokeMotion {
  /** writing order, 0-based */
  rank: number;
  /** own drift amplitude (comp px) */
  amp: number;
  /** own drift frequency (rad/s) */
  freq: number;
  /** own phase — the lead/lag down the character is folded in here */
  phase: number;
  /** own tilt amplitude (deg) */
  tilt: number;
  /** how far this stroke eases out of the core before it leaves (comp px) */
  bloom: number;
  /** unit vector from the character's core to this stroke */
  dir: [number, number];
  /** how strongly this stroke answers the spine's lift (0..1) */
  near: number;
  /** this stroke's own exit: when it starts, and how long it lives */
  exitStart: number;
  exitDur: number;
}

let cached: {
  comp: ReturnType<typeof compStrokes>["comp"];
  strokes: StrokeItem[];
  inkStrokes: StrokeItem[];
  accentIndex: number;
  rank: number[];
  /** the derived true writing order and the brush's travel per stroke */
  roles: ReturnType<typeof deriveFudeRoles>["roles"];
  /** the character's core (comp space) — the point the strokes leave from */
  core: [number, number];
  motion: StrokeMotion[];
} | null = null;

function buildData() {
  if (cached) return cached;
  const { comp, strokes } = compStrokes("PV glyph", {
    pattern: /^FUDE S\d+/,
    poseT: 2,
  });
  if (!strokes.length) throw new Error("PV glyph FUDE strokes not found");

  // Writing order comes from the same derivation scene C uses (the AEP's
  // own S-numbers are an extraction index, not a writing order).
  const { roles } = deriveFudeRoles(strokes);
  const rank = roles.map((r) => r.order - 1);
  // the accent is the last stroke of the writing order — the character's
  // central vertical, its spine
  let accentIndex = 0;
  roles.forEach((r, i) => {
    if (r.order > roles[accentIndex].order) accentIndex = i;
  });

  // The character's core — the point the strokes ease away from, and the
  // direction each one leaves in.
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const s of strokes) {
    x0 = Math.min(x0, s.bbox[0]);
    y0 = Math.min(y0, s.bbox[1]);
    x1 = Math.max(x1, s.bbox[2]);
    y1 = Math.max(y1, s.bbox[3]);
  }
  const core: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const accentC = strokes[accentIndex].center;

  // Every stroke gets its own drift, its own phase and its own direction
  // out of the core. The phase carries the lead/lag: a stroke lower in the
  // character starts later, so the hold breathes as a wave down the
  // character instead of moving as one block (the art review: "the
  // surrounding strokes give it little anticipation or follow-through").
  const motion: StrokeMotion[] = strokes.map((s, i) => {
    const r = rank[i];
    const dx = s.center[0] - core[0];
    const dy = s.center[1] - core[1];
    const len = Math.hypot(dx, dy);
    const dir: [number, number] = len > 40 ? [dx / len, dy / len] : [0, -1];
    const dist = Math.hypot(
      s.center[0] - accentC[0],
      s.center[1] - accentC[1],
    );
    return {
      rank: r,
      // r28: the hold's own motion was too small to read — the review
      // saw "a full second of near-static composition" and "the motion
      // feels like a wobble" (16.25-17.25s). The strokes now travel
      // further and on their own, faster frequencies, and the bloom
      // opens them further, so the character is visibly alive in the
      // hold rather than merely non-frozen.
      amp: 15 + (r % 5) * 6.5,
      freq: 0.62 + (r % 4) * 0.2,
      phase: r * 1.93 + (s.center[1] - core[1]) * 0.002,
      tilt: 0.7 + (r % 3) * 0.5,
      bloom: 16 + (r % 4) * 7,
      dir,
      near: Math.exp(-dist / 240),
      exitStart: 0,
      exitDur: 0,
    };
  });

  // The exit is a form, not a dissolve: the ink strokes leave along the
  // writing order, each with its own start and its own lifetime, so the
  // character breaks into the independent strokes the film has been
  // claiming instead of fading as one silhouette.
  //
  // The vermilion spine goes FIRST: it is the film's most saturated
  // element and the purchase plate lands under it, so it must be gone
  // before the sales message arrives (the art review: "the lingering red
  // stroke sits behind the faint 「BOOTH で販売中」 text").
  const inkOrder = strokes
    .map((_s, i) => i)
    .filter((i) => i !== accentIndex)
    .sort((a, b) => rank[a] - rank[b]);
  inkOrder.forEach((i, o) => {
    motion[i].exitStart =
      EXIT_START +
      0.04 +
      (o / Math.max(1, inkOrder.length - 1)) * EXIT_SPREAD;
    motion[i].exitDur = EXIT_DUR + (rank[i] % 3) * 0.025;
  });
  motion[accentIndex].exitStart = EXIT_START;
  motion[accentIndex].exitDur = ACCENT_EXIT_DUR;

  // The closing marks: every stroke, in the character's own arrangement,
  // scaled down and eased apart from the core.
  cached = {
    comp,
    strokes,
    inkStrokes: tintedStrokes(strokes, (_s, i) =>
      i === accentIndex ? ACCENT : INK,
    ),
    accentIndex,
    rank,
    roles,
    core,
    motion,
  };
  return cached;
}

// The hero's placement comes from the shared world (eEntry): master-px
// stroke geometry -> screen px. The strokes' comp coordinates ARE the
// master's (verified: PV glyph FUDE bbox == STEP3 FUDE bbox), so the
// placement maps them directly. The stage-local x subtracts the stage's
// own left edge.
const heroTransform = (t: number): string => {
  const p = eEntry(t);
  // once the camera lands, the artwork keeps a slow rise toward the
  // purchase plate — the hold is a move, not a freeze
  const rise = 9 * easeInOutCubic(clamp01(seg(t, 16.4, 17.3)));
  // r36: the hold itself was still a held frame — six independent
  // reviews read 15.5–17.25s as "the same composition, almost
  // unchanged". The artwork now makes a slow push-in toward the stage
  // centre while it is held, so the beat is a camera move the whole
  // time, not a freeze between two events. The push is anchored at the
  // stage centre (inner-div coords 300,540) so the character grows out
  // of the frame's middle instead of sliding.
  const push = 1 + 0.11 * easeInOutCubic(clamp01(seg(t, 15.7, 17.3)));
  const k = p.scale * push;
  const ox = p.origin[0] - STAGE_MIN_X;
  const oy = p.origin[1] - rise;
  return (
    `translate(${(push * ox + (1 - push) * 300).toFixed(2)}px, ` +
    `${(push * oy + (1 - push) * 540).toFixed(2)}px) scale(${k.toFixed(5)})`
  );
};

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const { comp, inkStrokes, accentIndex, core, motion, roles } = buildData();

  // --- hero ---
  const heroLive = t >= HERO_FROM;
  // The bloom: the strokes ease out of the core before they leave. It
  // starts well before the exit, so the separation is the film's last
  // idea rather than a cut to the card.
  const bloom = easeInOutCubic(clamp01(seg(t, 16.15, 17.28)));
  // The arrival gather: the strokes come out of the viewer slightly
  // apart and close into the character.
  const gather = 1 - easeOutCubic(clamp01(seg(t, HERO_FROM, HERO_FROM + 0.62)));
  // The spine's own action: it crouches (the anticipation), lifts free of
  // the character, and settles back (the follow-through) before the exit.
  const accentLift = (tt: number) => {
    const crouch = -6 * Math.sin(Math.PI * clamp01(seg(tt, 16.18, 16.44)));
    const up = 46 * easeOutCubic(seg(tt, 16.44, 16.88));
    const back = -46 * easeInOutCubic(seg(tt, 16.96, 17.26));
    return crouch + up + back;
  };
  const lift = accentLift(t);

  const exitProg = (i: number) =>
    clamp01((t - motion[i].exitStart) / motion[i].exitDur);

  const strokeTransform = (s: StrokeItem, i: number) => {
    const m = motion[i];
    // the hold: every stroke drifts on its own frequency and phase
    const dx = Math.sin(t * m.freq + m.phase) * m.amp;
    const dy = Math.sin(t * m.freq * 1.31 + m.phase * 1.7) * m.amp * 0.8;
    const rot = Math.sin(t * m.freq * 0.79 + m.phase * 0.6) * m.tilt;
    // the bloom: the strokes ease out of the core
    const bx = m.dir[0] * bloom * m.bloom;
    const by = m.dir[1] * bloom * m.bloom;
    // The arrival: the character comes out of the application's viewer
    // still slightly apart, and the strokes GATHER into the character
    // (SPEC §5 E: 「筆画が分離・再集合」). The cut out of the real take
    // therefore lands on strokes that are already moving, not on a
    // different picture (r6 review: the hand-off read as a cut between
    // layouts).
    const gx = -m.dir[0] * (14 + (m.rank % 3) * 6) * gather;
    const gy = -m.dir[1] * (14 + (m.rank % 3) * 6) * gather;
    // the spine lifts and its neighbours answer it
    const isAccent = i === accentIndex;
    const own = isAccent ? lift : -0.22 * lift * m.near;
    const tiltA = isAccent ? (lift / 46) * 9 : 0;
    // the exit: each stroke leaves in its own direction and time — far
    // enough that the departure reads as the strokes parting, not as a
    // dissolve (r4 review: "fade at different rates with little
    // separation in space")
    const p = exitProg(i);
    const ex = m.dir[0] * (34 + m.rank * 4.5) * p;
    const ey = m.dir[1] * (34 + m.rank * 4.5) * p - (52 + m.rank * 5) * p;
    const erot = (3.4 + m.rank * 0.7) * p;
    const [cx, cy] = s.center;
    return (
      `translate(${(dx + bx + ex + gx).toFixed(2)}px,${(dy + by + ey - own + gy).toFixed(2)}px)` +
      ` translate(${cx}px,${cy}px) rotate(${(rot + tiltA + erot).toFixed(3)}deg)` +
      ` translate(${-cx}px,${-cy}px)`
    );
  };
  // The exit travels FIRST and dissolves LAST: the first half of each
  // stroke's exit is pure motion (the parting the film claims), then the
  // ink holds full strength while it is still mostly on screen and only
  // collapses over the last third — a late, steep fade instead of a long
  // gray ghost (r5 review: "opacity does most of the work", "17.50 the
  // remaining strokes read as gray ghosts"). r6 review: the collapse
  // started too early and the upper strokes read as ghosts, so it now
  // begins only in the last third of each stroke's life.
  const strokeOpacity = (_s: StrokeItem, i: number) =>
    1 - clamp01((exitProg(i) - 0.68) / 0.28);

  // --- end card ---
  // The plate is laid down from below with an anticipation and settles
  // with a hair of overshoot; each line inside it arrives the same way.
  const plateU = clamp01((t - CARD_IN) / 0.52);
  const plateS = settle(plateU);
  const plateOpacity = clamp01((t - CARD_IN) / 0.14);
  const cardOn = t >= CARD_IN;

  // The purchase statement leads, the URL follows it (the actionable
  // line), and the confirmed English caption lands LAST behind a rule —
  // so it reads as a caption and not as a third line of the sale, and the
  // tail of the film is a conclusion rather than a timeout.
  const line = (delay: number, dur: number) => {
    const u = clamp01((t - (CARD_IN + delay)) / dur);
    // the line arrives on its settle, with a short opacity ramp — the
    // arrival is a motion, not a dissolve
    return { u, s: settle(u), o: clamp01(u / 0.18) };
  };
  // The purchase message FOLLOWS the character: the mark is written by
  // the brush in the character's own writing order (finishing at ~18.0)
  // and the card's three lines arrive after it, so the two are a
  // lead-lag and not two simultaneous graphics (r8 review, 18.00-18.25s:
  // "there's no visible lead-lag between the stroke reveal and the card
  // finishing, so the purchase message reads as a separate graphic").
  const cta = line(0.2, 0.38);
  const url = line(0.32, 0.26);
  const en = line(0.48, 0.3);

  /**
   * The purchase lines arrive WHOLE.
   *
   * They used to be revealed by a mask that cut the type itself: a hard
   * `inset()` clip sliced the glyphs of the purchase address (r6 review,
   * 18.00s), and even a softened gradient still left the headline and the
   * English caption as bands of sliced glyphs (blind review of r28,
   * 18.00s and 18.25s: "a hard matte edge through the type reads as a
   * render error"). A matte edge across a letter is always a defect, so
   * there is no matte: the line comes in on its settle — anticipation,
   * travel, overshoot — with a short opacity ramp, and nothing is ever
   * cut.
   */

  // The composed end card must not die: after the plate, its lines and
  // the reprise have all settled, the whole closing group keeps a slow
  // drift — the card rises a few px while it breathes out a touch, and
  // the reprise strokes keep a faint per-stroke shimmer. Without this the
  // last ~2s of the film is a pixel-frozen frame (freezedetect counted it;
  // the r5 review read it as "effectively static"). The drift is gated in
  // after the entrance settles so it never fights the settle motion.
  const endAlive = clamp01(seg(t, 18.62, 19.0));

  // The closing reprise arrives with the plate and is still by the time
  // the caption lands, so the film ends on one composed frame.
  const repriseU = (i: number) =>
    clamp01(
      (t - (REPRISE_AT + motion[i].rank * REPRISE_ORDER_STEP)) / REPRISE_DUR,
    );
  // The mark is WRITTEN, not switched on: each stroke is laid down by
  // the brush along the direction the brush actually travelled (the same
  // semantic machinery scene C uses), in the character's own writing
  // order. The closing frame is therefore a picture of the thing the
  // plugin does.
  const repriseBrush = (i: number): number => repriseU(i);
  const repriseTransform = (s: StrokeItem, i: number) => {
    const m = motion[i];
    const [cx, cy] = s.center;
    const u = repriseU(i);
    const st = settle(u);
    // the mark keeps the character's arrangement, scaled down, and each
    // stroke is eased a little apart from the core — the separated
    // strokes, restated. r36: the separation does not freeze at settle —
    // it keeps easing apart through the end card, so the last look is a
    // move (the strokes still parting) rather than a held diagram.
    const sep = 8 + (m.rank % 4) * 6 + 16 * endAlive * (0.5 + (m.rank % 4) * 0.25);
    const tx =
      REPRISE_ORIGIN[0] +
      (cx - core[0]) * REPRISE_SCALE +
      m.dir[0] * sep;
    const ty =
      REPRISE_ORIGIN[1] +
      (cy - core[1]) * REPRISE_SCALE +
      m.dir[1] * sep +
      (1 - st) * 26;
    const rot =
      ((m.rank % 5) - 2) * 2.5 * (0.6 + 0.4 * st) +
      Math.sin(t * 1.4 + m.phase * 0.7) * 0.8 * endAlive;
    const sc = REPRISE_SCALE * (0.92 + 0.08 * st);
    // the closing shimmer: a per-stroke drift once the mark has settled,
    // so the last look keeps breathing instead of freezing
    const ax = Math.sin(t * 1.3 + m.phase) * 3.0 * endAlive;
    const ay = Math.cos(t * 1.1 + m.phase * 1.31) * 2.2 * endAlive;
    // The transform places the stroke's OWN centre at (tx,ty) and scales
    // and turns it about that centre. It must not subtract the centre a
    // second time: doing so put every stroke hundreds of pixels above the
    // frame, so the mark never rendered at all (r6 review: the closing
    // image has no visible callback to a restored glyph).
    return (
      `translate(${(tx + ax).toFixed(2)}px, ${(ty + ay).toFixed(2)}px)` +
      ` rotate(${rot.toFixed(2)}deg)` +
      ` scale(${sc.toFixed(4)})` +
      ` translate(${(-cx).toFixed(2)}px, ${(-cy).toFixed(2)}px)`
    );
  };
  const repriseOpacity = (_s: StrokeItem, i: number) => {
    const o = clamp01(repriseU(i) / 0.32);
    // the ink sits back a little; the vermilion spine comes forward
    return o * (i === accentIndex ? 0.95 : 0.85);
  };
  const repriseLive = t >= REPRISE_AT;

  if (!heroLive && !cardOn) return null;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {/* ---- artwork return: the 筆 at 1:1, clipped to the right stage so
          it cannot reach the left column. It is fully present from the
          first frame of the scene: the cut from D lands on the character
          that was inside the AE viewer, and the camera carries it out. */}
      {heroLive && (
        <div
          style={{
            position: "absolute",
            left: STAGE_MIN_X,
            top: 0,
            width: 600,
            height: 1080,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: comp.width,
              height: comp.height,
              transform: heroTransform(t),
              transformOrigin: "0 0",
            }}
          >
            <StrokeField
              comp={comp}
              strokes={inkStrokes}
              poseT={2}
              // The vermilion spine is the LAST stroke of the writing
              // order and the first element of the array, so without this
              // the twelve black strokes paint over it and the accent
              // reads as a dashed red stripe rather than as one stroke
              // (r6 review: the black bars cover most of it).
              zIndex={(_s, i) => (i === accentIndex ? 1 : 0)}
              strokeOpacity={strokeOpacity}
              strokeTransform={strokeTransform}
            />
          </div>
        </div>
      )}

      {/* ---- the closing reprise: the strokes that left, restated above
          the purchase plate as a small separated mark. The last look at
          what the product edits. ---- */}
      {repriseLive && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: comp.width,
            height: comp.height,
            // the whole mark keeps a slow coherent sway and a faint
            // breathing rotation about its own centre once settled
            transform: `translate(${(8 * Math.sin(t * 1.9) * endAlive).toFixed(2)}px, ${(6 * Math.cos(t * 1.6) * endAlive).toFixed(2)}px) rotate(${(Math.sin(t * 1.4) * 1.3 * endAlive).toFixed(3)}deg)`,
            transformOrigin: `${REPRISE_ORIGIN[0]}px ${REPRISE_ORIGIN[1]}px`,
          }}
        >
          <StrokeField
            comp={comp}
            strokes={inkStrokes}
            poseT={2}
            zIndex={(_s, i) => (i === accentIndex ? 1 : 0)}
            strokeOpacity={repriseOpacity}
            strokeTransform={repriseTransform}
            // The mark is WRITTEN: each stroke is laid down by the brush
            // along the direction the brush travelled, in the character's
            // own writing order. The closing frame is a picture of what
            // the plugin does, not a picture of the character.
            strokeMask={(s, i) => brushRevealMask(s, roles[i].axis, repriseBrush(i))}
          />
        </div>
      )}

      {/* ---- purchase path ----
          The composition follows the confirmed specimen
          (docs/design/assets/individual/scene-c-d-e/e-cta-typography.svg):
          a white plate with a 1px #d4d4d8 keyline, standing on the
          confirmed stage column (x 546..1048) and on the confirmed row
          boundary (y=468), with the purchase group above a rule and the
          English caption below it.

          The plate is lighter than the left column's black lockup on
          purpose: the closing frame is two columns of DIFFERENT weight —
          the brand mass on the left, a quiet purchase slip on the right.
          The URL carries more weight than the caption, so the eye lands
          on the actionable line. */}
      {cardOn && (
        <div
          style={{
            position: "absolute",
            left: CARD_LEFT,
            top: CARD_TOP,
            width: CARD_W,
            height: CARD_H,
            boxSizing: "border-box",
            background: COLOR.card,
            border: `1px solid ${CARD_BORDER}`,
            // the plate lies ON the drafting table: without a shadow it
            // punched a hole in the grid instead of sitting on it
            // (blind review of r28: "it punches a hole in the grid
            // rather than sitting in front of it")
            boxShadow: "0 10px 26px rgba(24,24,28,0.13), 0 1px 3px rgba(24,24,28,0.10)",
            fontFamily: TYPE.uiFont,
            // the sheet is laid down on the table rather than dissolved
            // in, and it settles with a hair of overshoot
            transform: `translateY(${((1 - plateS) * 64 + 4 * Math.sin(t * 1.3) * endAlive).toFixed(2)}px) scale(${(0.94 + 0.06 * plateS).toFixed(4)})`,
            transformOrigin: "50% 50%",
            opacity: plateOpacity,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 40px",
          }}
        >
          <div
            style={{
              fontSize: TYPE.scale.heading,
              fontWeight: TYPE.uiBold,
              color: CTA.primary,
              letterSpacing: 0.5,
              lineHeight: 1.15,
              marginBottom: 12,
              opacity: cta.o,
              transform: `translateY(${((1 - cta.s) * 16).toFixed(2)}px) scale(${(1.03 - 0.03 * cta.s).toFixed(4)})`,
            }}
          >
            BOOTH で販売中
          </div>
          <div
            style={{
              fontSize: TYPE.scale.body,
              fontWeight: URL_WEIGHT,
              color: CTA.actionable,
              letterSpacing: 0.2,
              lineHeight: 1.3,
              marginBottom: 20,
              opacity: url.o,
              transform: `translateY(${((1 - url.s) * 16).toFixed(2)}px) scale(${(1.03 - 0.03 * url.s).toFixed(4)})`,
              // The purchase address is NEVER cut by a hard edge: it is
              // the actionable line, and a hard `inset()` clip sliced the
              // glyphs themselves so the address was briefly unreadable
              // (r6 review, 18.00s). It arrives whole, on its settle.
            }}
          >
            361do.booth.pm/items/9029239
          </div>
          <div
            style={{
              width: 360,
              height: 1,
              background: CARD_BORDER,
              marginBottom: 16,
              opacity: en.o,
            }}
          />
          <div
            style={{
              fontSize: TYPE.scale.body,
              fontWeight: TYPE.uiRegular,
              color: CTA.secondary,
              letterSpacing: 0.2,
              lineHeight: 1.3,
              opacity: en.o,
              transform: `translateY(${((1 - en.s) * 16).toFixed(2)}px) scale(${(1.03 - 0.03 * en.s).toFixed(4)})`,
            }}
          >
            Stroke Reconstruction for After Effects
          </div>
        </div>
      )}
    </div>
  );
};
