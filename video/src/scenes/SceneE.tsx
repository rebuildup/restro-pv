import React from "react";
import { COLOR, TYPE } from "../design/tokens.ts";
import {
  clamp01,
  compStrokes,
  easeOutCubic,
  seg,
  StrokeField,
  tintedStrokes,
} from "./glyph.tsx";
import type { StrokeItem } from "./glyph.tsx";
import { deriveFudeRoles } from "../design/strokeSemantics.ts";
import { eEntry } from "../design/world.ts";
import { aepTravel } from "../design/easing.ts";
import { ECUE } from "../design/timeScore.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";
import { CompView, type RenderCtx } from "../ae/layer.tsx";
import {
  GENERATED_COMPS,
  GENERATED_FOOTAGE,
  masterComp,
  mattePairs,
} from "../ae/project.ts";
import { HERO_GROUP } from "../ae/masterPatch.ts";
import { AE_RENDER_CAMERA } from "../design/rig.ts";

// Scene E [15.458, 20) — the closing (frames 371-479).
//
// SPEC §5 E is the contract this scene is built against:
//
//   「不要な独自要素（新設マーク、プレート、重複ロゴ、過剰な回顧等）を
//   削減し、確定済みのブランド意匠・文字・筆画素材・共通レイアウトを使う。
//   …最終的には assets/images/samune-v1-master.png の配置・構図に戻る。
//   似た新デザインを作るのではなく、共通要素の状態が元の構造へ回帰する
//   こと。製品名・確定コピー・購入導線を認識できる時間を確保する。
//   購入情報とサムネ帰還の両立方法は制作判断に委ねる。最終構図の回帰が
//   認識される前に暗転しない。旧白プレート・「筆」の帰着・書き順退場・
//   定時刻のCTAは必須でない。」
//
// and SPEC §4 forbids what r37 did:
//
//   「周期的な揺れ・微振動・漂いを演出の既定にしない。特に r37 の
//   揺らす表現は採用しない。」
//
// So the closing is three beats, and nothing else:
//
//   E1  ARTWORK RETURN (15.458 -> 17.02). The restored 筆 comes back out
//       of the application's own viewer and grows into the film's
//       framing. The camera travels; the character is carried by it.
//       ONE stroke acts on its own — the spine lifts free of the
//       character and settles back — and everything else moves as one
//       body. There is no per-stroke sine drift: r37's wobble is gone.
//
//   E2  THE STROKES LEAVE (17.02 -> 17.65). The character comes apart in
//       its own writing order. This is the film's last idea about what
//       the product does, and it is a separation, not a fade.
//
//   E3  THE RETURN (17.35 -> 18.80). The giant 解 — the film's opening
//       image, the confirmed thumbnail's own arrangement — comes back at
//       the projection it had at the cut into scene A2 (world.ts
//       TITLE_PLACEMENT). It arrives as a body of strokes that travel
//       in from the right and assemble, not as a picture that fades on.
//       The purchase information is set in the chrome, in the left
//       column's own empty band, in the confirmed type system
//       (layout/EndCopy.tsx).
//
// What was removed from r37, and why:
//
//   * the white purchase plate. It was a new element of its own — SPEC
//     §5 E asks for the UNNECESSARY own elements to be cut, and the
//     confirmed layout has no plate. The purchase information now sits
//     in the confirmed composition's own empty lower-left band, in the
//     confirmed type system.
//   * the small "reprise" mark above the plate. It was a second, newly
//     invented mark of the character, competing with the returning 解,
//     and it existed only to be a callback — but the callback IS the
//     解 coming back.
//   * the per-stroke sine drift. r37's hold was a wobble; the spec
//     names it and rejects it.
//
// (t is seconds; PV-Master runs 24fps, scene E = frames 371-479.)

const T0 = ECUE.t0; // 15.4583 — first E frame

// --- hero (the restored 筆) ---
// The artwork's ENTRY is the shared world's eEntry: the character arrives
// at the size and place it had inside the real After Effects viewer (the
// D take's ROI) and the camera grows it out of that window into the
// film's own framing — the D->E hand-off is a change of scale in one
// space, not a cut to a new picture.
//
// It is present from the first frame of the scene. A fade here is what
// the art review caught as "a faint partial 筆 at 15.50s" and a pop at
// 15.75s: the stage dipped toward empty and the glyph then arrived louder
// than the interface it came from. Nothing about the hand-off needs a
// fade — the character was already on screen, inside the viewer.
const HERO_FROM = T0;

// The strokes leave before the closing character arrives, so the frame
// is never two characters at once.
const EXIT_START = ECUE.artworkExit;
// The departure is a form, not a dissolve: the strokes go in the
// character's own writing order, each with its own start and its own
// lifetime.
const EXIT_SPREAD = 0.72;
const EXIT_DUR = 0.34;
const ACCENT_EXIT_DUR = 0.22;

// --- the return (the confirmed 解) ---
// The closing character arrives at the confirmed title framing and
// assembles: every stroke travels in from the right, in the order of
// its own place in the character, so the image builds from the frame
// edge inward instead of appearing.
const KAI_IN = ECUE.kaiIn;
// The return starts while the last strokes are still leaving, so the
// departure and the return are one hand-off instead of the ~0.17s empty
// plateau r58 measured at 17.58-17.71. r69 review read the still-moving
// character under the purchase copy as "the end card layered onto the
// animation": the assembly now completes at ~18.25 and the copy does
// not start until 18.45 (timeScore), so the payoff holds as a finished
// artwork before the end card's type arrives.
/** The return assembles in horizontal bands, not as one sliding
    picture: band i seats during [KAI_IN + i*BAND_STAGGER,
    KAI_IN + i*BAND_STAGGER + BAND_SEAT]. The last band lands at
    ~18.25, so the whole character is formed before the purchase copy
    starts (r70 review: "little sense that those strokes assemble into
    it" — the bands make the formation itself the motion). */
const KAI_BANDS = 6;
const BAND_STAGGER = 0.08;
const BAND_SEAT = 0.5;
/** how far the return rises from below the frame, in screen px. r64
    review read the horizontal sweep as "a hard cut into a new visual
    world": the character crossed the whole stage and collided with the
    Restro logotype's territory mid-travel. A vertical rise keeps the
    confirmed horizontal arrangement fixed — nothing crosses the logo —
    while still reading as a travel, not a cut. */
const KAI_OFFSET = 120;
const INK: [number, number, number] = COLOR.inkRGB;
// vermilion — the same accent as the seal of scene C's work 01
const ACCENT: [number, number, number] = COLOR.brandRGB;

interface StrokeMotion {
  /** writing order, 0-based */
  rank: number;
  /** unit vector from the character's core to this stroke */
  dir: [number, number];
  /** how far this stroke eases out of the core before it leaves (comp px) */
  bloom: number;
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

  const motion: StrokeMotion[] = strokes.map((s, i) => {
    const r = rank[i];
    const dx = s.center[0] - core[0];
    const dy = s.center[1] - core[1];
    const len = Math.hypot(dx, dy);
    const dir: [number, number] = len > 40 ? [dx / len, dy / len] : [0, -1];
    return {
      rank: r,
      dir,
      bloom: 20 + (r % 4) * 8,
      near: Math.exp(
        -Math.hypot(s.center[0] - accentC[0], s.center[1] - accentC[1]) / 240,
      ),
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
  // element and the closing character arrives behind it, so it must be
  // gone before the return begins (r37 review: "the lingering red stroke
  // sits behind the purchase text").
  const inkOrder = strokes
    .map((_s, i) => i)
    .filter((i) => i !== accentIndex)
    .sort((a, b) => rank[a] - rank[b]);
  inkOrder.forEach((i, o) => {
    motion[i].exitStart =
      EXIT_START + 0.04 + (o / Math.max(1, inkOrder.length - 1)) * EXIT_SPREAD;
    motion[i].exitDur = EXIT_DUR + (rank[i] % 3) * 0.025;
  });
  motion[accentIndex].exitStart = EXIT_START;
  motion[accentIndex].exitDur = ACCENT_EXIT_DUR;

  cached = {
    comp,
    strokes,
    inkStrokes: tintedStrokes(strokes, (_s, i) =>
      i === accentIndex ? ACCENT : INK,
    ),
    accentIndex,
    rank,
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
  // closing character — the hold is a move, not a freeze
  const rise = 9 * easeOutCubic(clamp01(seg(t, 16.4, 17.02)));
  // The hold itself is a camera move: the artwork pushes in toward the
  // stage centre while it is held, so the beat is a move the whole time,
  // not a freeze between two events. The push is anchored at the stage
  // centre (inner-div coords 300,540) so the character grows out of the
  // frame's middle instead of sliding.
  const push = 1 + 0.16 * easeOutCubic(clamp01(seg(t, 15.7, 17.02)));
  const k = p.scale * push;
  const ox = p.origin[0] - STAGE_MIN_X;
  const oy = p.origin[1] - rise;
  return (
    `translate(${(push * ox + (1 - push) * 300).toFixed(2)}px, ` +
    `${(push * oy + (1 - push) * 540).toFixed(2)}px) scale(${k.toFixed(5)})`
  );
};

/**
 * The closing return's render context: the A1 hero group alone.
 *
 * The master draws the group through its own camera and the 3D null's
 * 20-degree rotation — that is what makes the opening frame identical
 * to assets/images/samune-v1-master.png. The closing frame uses the
 * same path, so the character that comes back is the same picture.
 */
const heroReturnCtx: RenderCtx = {
  comps: GENERATED_COMPS,
  footage: GENERATED_FOOTAGE,
  camera: AE_RENDER_CAMERA,
  matteMap: mattePairs(),
  // The context asks the master for ONE frame (t = 0, the frame the
  // confirmed thumbnail is), so the time gate belongs to the scene, not
  // to the filter.
  layerFilter: (c, layer) =>
    c.name === "master" && HERO_GROUP.has(layer.index),
};

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const { comp, inkStrokes, accentIndex, core, motion } = buildData();

  // --- hero (the restored 筆) ---
  const heroLive = t >= HERO_FROM && t < KAI_IN + 0.1;
  // The bloom: the strokes ease out of the core before they leave. It
  // starts well before the exit, so the separation is the film's last
  // idea rather than a cut to the card.
  const bloom = easeOutCubic(clamp01(seg(t, 15.5, 17.0)));
  // The arrival gather: the strokes come out of the viewer slightly
  // apart and close into the character.
  const gather = 1 - easeOutCubic(clamp01(seg(t, HERO_FROM, HERO_FROM + 0.62)));
  // The spine's own action: it crouches (the anticipation), lifts free of
  // the character, and settles back (the follow-through) before the exit.
  // It is the ONLY stroke that acts alone; everything else travels with
  // the camera as one body.
  const accentLift = (tt: number) => {
    const crouch = -8 * Math.sin(Math.PI * clamp01(seg(tt, 15.62, 15.9)));
    const up = 60 * easeOutCubic(seg(tt, 15.95, 16.45));
    const back = -60 * easeOutCubic(seg(tt, 16.6, 16.8));
    return crouch + up + back;
  };
  const lift = accentLift(t);

  const exitProg = (i: number) =>
    clamp01((t - motion[i].exitStart) / motion[i].exitDur);

  const strokeTransform = (s: StrokeItem, i: number) => {
    const m = motion[i];
    // the bloom: the strokes ease out of the core
    const bx = m.dir[0] * bloom * m.bloom;
    const by = m.dir[1] * bloom * m.bloom;
    // The arrival: the character comes out of the application's viewer
    // still slightly apart, and the strokes GATHER into the character
    // (SPEC §5 E: 「筆画が分離・再集合」).
    const gx = -m.dir[0] * (14 + (m.rank % 3) * 6) * gather;
    const gy = -m.dir[1] * (14 + (m.rank % 3) * 6) * gather;
    // the spine lifts and its neighbours answer it
    const isAccent = i === accentIndex;
    const own = isAccent ? lift : -0.22 * lift * m.near;
    const tiltA = isAccent ? (lift / 60) * 4 : 0;
    // the exit: each stroke leaves in its own direction and time — far
    // enough that the departure reads as the strokes parting, not as a
    // dissolve
    const p = exitProg(i);
    const ex = m.dir[0] * (46 + m.rank * 6) * p;
    const ey = m.dir[1] * (46 + m.rank * 6) * p - (70 + m.rank * 7) * p;
    const erot = (3.4 + m.rank * 0.7) * p;
    const [cx, cy] = s.center;
    return (
      `translate(${(bx + ex + gx).toFixed(2)}px,${(by + ey - own + gy).toFixed(2)}px)` +
      ` translate(${cx}px,${cy}px) rotate(${(tiltA + erot).toFixed(3)}deg)` +
      ` translate(${-cx}px,${-cy}px)`
    );
  };
  // The exit travels FIRST and dissolves LAST: the first half of each
  // stroke's exit is pure motion (the parting the film claims), then the
  // ink holds full strength while it is still mostly on screen and only
  // collapses over the last third — a late, steep fade instead of a long
  // gray ghost.
  const strokeOpacity = (_s: StrokeItem, i: number) =>
    1 - clamp01((exitProg(i) - 0.78) / 0.22);

  // --- the return (the confirmed 解) ---
  //
  // The closing character is the film's OPENING character: the same
  // master layers (239..254) under the same 3D null, drawn through the
  // master's own camera, at the AEP's rest pose. That is the only way
  // the ending can be the confirmed thumbnail's own arrangement — a
  // character re-drawn by the scene would be a look-alike, and SPEC §5 E
  // asks for a return, not for a reproduction
  // (「共通要素の状態が元の構造へ回帰すること」).
  //
  // It arrives by MOVEMENT: the return rises from below the frame into
  // the opening framing, so the character travels instead of cutting.
  // Nothing fades.
  const kaiLive = t >= KAI_IN;
  // Per-band seat progress: each band rises from below and slides in
  // from alternating sides, easing to its place in the confirmed
  // arrangement. Nothing fades — the character is assembled, not
  // dissolved on.
  const bandP = (i: number) =>
    aepTravel(
      clamp01(seg(t, KAI_IN + i * BAND_STAGGER, KAI_IN + i * BAND_STAGGER + BAND_SEAT)),
    );

  if (!heroLive && !kaiLive) return null;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {/* ---- artwork return: the 筆 at 1:1, clipped to the right stage so
          it cannot reach the left column. It is fully present from the
          first frame of the scene: the cut from D lands on the character
          that was inside the AE viewer, and the camera carries it out. ---- */}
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
              // reads as a dashed red stripe rather than as one stroke.
              zIndex={(_s, i) => (i === accentIndex ? 1 : 0)}
              strokeOpacity={strokeOpacity}
              strokeTransform={strokeTransform}
            />
          </div>
        </div>
      )}

      {/* ---- the return: the giant 解 at the confirmed title framing.
          This is the film's opening image coming back — the arrangement
          of assets/images/samune-v1-master.png, cropped by the frame
          exactly as the thumbnail crops it (SPEC §5 E). ---- */}
      {kaiLive && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1080,
            height: 1080,
            overflow: "hidden",
          }}
        >
          {/* The closing frame asks the master for ITS OWN frame 0 —
              the frame the confirmed thumbnail is. The measurement in
              verification/goal/ shows that frame is pixel-identical to
              assets/images/samune-v1-master.png, so the ending does not
              merely resemble the confirmed composition: it IS it, down
              to the character's pose and the background's projection.
              Each band renders that same frame clipped to its strip and
              seats independently, so the assembly reads as the image
              being built, not as a picture sliding in. */}
          {Array.from({ length: KAI_BANDS }, (_, i) => {
            const bandH = 1080 / KAI_BANDS;
            const p = bandP(i);
            const dx = (i % 2 === 0 ? -1 : 1) * 52 * (1 - p);
            const dy = (KAI_OFFSET + i * 10) * (1 - p);
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: 0,
                  top: i * bandH,
                  width: 1080,
                  height: bandH,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: -i * bandH,
                    width: 1080,
                    height: 1080,
                    transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`,
                  }}
                >
                  <CompView comp={masterComp()} ctx={heroReturnCtx} t={0} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
