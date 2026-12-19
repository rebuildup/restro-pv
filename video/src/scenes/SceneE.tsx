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
//   E2  THE STROKES LEAVE (16.5 -> ~17.7). The character comes apart in
//       its own writing order. This is the film's last idea about what
//       the product does, and it is a separation, not a fade. The
//       vermilion spine's own lift-and-settle finishes BEFORE it
//       departs, so the one-stroke action reads as a cause, not as a
//       smear (r72 review: "the red vertical stroke tilts, then is
//       already gone by the next sample").
//
//   E3  THE RETURN (17.35 -> ~18.3). The giant 解 — the film's opening
//       image, the confirmed thumbnail's own arrangement — comes back at
//       the projection it had at the cut into scene A2 (world.ts
//       TITLE_PLACEMENT). Its sixteen stroke layers arrive ONE AT A
//       TIME, each travelling in from the right edge and seating into
//       its own place in the confirmed arrangement — the strokes
//       assemble into the character, which is what the product does.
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

// --- hero (the confirmed thumbnail character) ---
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
//
// THE CHARACTER IS THE CONFIRMED THUMBNAIL'S OWN. r64's review read the
// return as "a different work", and the measurement shows why: the scene
// used to send a 筆 (the "PV glyph" FUDE set, 13 strokes) out of the
// viewer and then assemble a 解 (the master's runs4 group, 16 strokes) —
// two different glyphs (mean nearest-neighbour distance 0.16 in normalized
// character units). The strokes that left were never the strokes that
// arrived, so the return had nothing to return TO. Scene E now works on
// ONE character — the master's runs4 group, i.e. the exact strokes the
// confirmed thumbnail is made of — so the strokes that separate are
// literally the strokes that reassemble. SPEC §5 E requires the ending
// to return to the confirmed composition and forbids faking a different
// character as a deformation of the same strokes
// (「異なる文字を同一筆画の変形と偽らない」); making them literally the
// same character satisfies both.
const HERO_FROM = T0;

// The strokes leave before the closing character arrives, so the frame
// is never two characters at once.
const EXIT_START = ECUE.artworkExit;
// The departure is a form, not a dissolve: the strokes go in the
// character's own writing order, each with its own start and its own
// lifetime.
const EXIT_SPREAD = 0.72;
const EXIT_DUR = 0.4;

// --- the return (the confirmed 解) ---
// The closing character arrives at the confirmed title framing and
// assembles: every stroke travels in from the right, in the order of
// its own place in the character, so the image builds from the frame
// edge inward instead of appearing.
const KAI_IN = ECUE.kaiIn;
// The return assembles stroke by stroke: stroke i seats during
// [KAI_IN + i*STAGGER, KAI_IN + i*STAGGER + TRAVEL]. The last of the
// sixteen lands at ~18.2, so the whole character is formed before the
// purchase copy starts (timeScore), giving the payoff a clean hold.
// r72 review of the banded version: "the lower strokes of the
// oversized glyph show offset fragments, then align — reads as a
// glitch". Slicing the finished image into sliding strips is not an
// assembly; the strokes themselves have to travel.
const KAI_STAGGER = 0.035;
const KAI_TRAVEL = 0.42;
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
  // THE CONFIRMED THUMBNAIL'S OWN STROKES. master layers 239..254 are the
  // runs4 hero group — the very layers the confirmed composition
  // (assets/images/samune-v1-master.png) is made of, drawn through the
  // master's own camera and 3D null. Using them for BOTH the departure and
  // the arrival is what makes the return a return: the strokes that leave
  // are the strokes that come back (SPEC §5 E: the ending returns to the
  // confirmed composition, and the film must not fake one character as a
  // deformation of another's strokes).
  const { comp, strokes } = compStrokes("master", {
    indices: [239, 254],
    poseT: 0,
  });
  if (!strokes.length) throw new Error("master runs4 hero strokes not found");

  // Writing order: the master's layer names carry the AEP's own stroke
  // indices (STROKE_000 .. STROKE_017), which are the extraction order
  // the plugin wrote them in — the same "writing order" scene C derives.
  const byIndex = [...strokes]
    .map((s, i) => ({ s, i, n: Number(/(\d+)/.exec(s.name)?.[1] ?? i) }))
    .sort((a, b) => a.n - b.n);
  const order = new Map(byIndex.map((e, k) => [e.i, k]));
  const rank = strokes.map((_s, i) => order.get(i) ?? i);
  // the accent is the LAST stroke of that order — the character's central
  // vertical, its spine
  const accentIndex = rank.reduce(
    (best, r, i) => (r > rank[best] ? i : best),
    0,
  );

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
  // The vermilion spine's departure waits for its own action to finish:
  // the lift-and-settle runs to ~16.8, so the stroke leaves at 16.85 —
  // cause, then effect, instead of the two motions stacked into one
  // smear (r72 review). It is still gone before the return completes.
  motion[accentIndex].exitStart = EXIT_START + 0.35;
  motion[accentIndex].exitDur = 0.45;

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

// The closing return's render context, narrowed to ONE hero stroke.
//
// The master draws the group through its own camera and the 3D null's
// 20-degree rotation — that is what makes the opening frame identical
// to assets/images/samune-v1-master.png. The closing frame uses the
// same path per stroke, so the character that comes back is the same
// picture — assembled stroke by stroke instead of arriving as a strip-
// sliced image (r72 review).
// One render context per hero stroke: the same master frame-0 projection
// the whole-group return used, narrowed to a single layer so the stroke
// can travel to its seat independently. The hero layers carry no track
// mattes (all 5012 in the dump), so narrowing the filter cannot orphan a
// matte source.
const strokeCtxCache = new Map<number, RenderCtx>();
function strokeCtxFor(index: number): RenderCtx {
  let ctx = strokeCtxCache.get(index);
  if (!ctx) {
    ctx = {
      comps: GENERATED_COMPS,
      footage: GENERATED_FOOTAGE,
      camera: AE_RENDER_CAMERA,
      matteMap: mattePairs(),
      // The context asks the master for ONE frame (t = 0, the frame the
      // confirmed thumbnail is), so the time gate belongs to the scene,
      // not to the filter.
      layerFilter: (c, layer) => c.name === "master" && layer.index === index,
    };
    strokeCtxCache.set(index, ctx);
  }
  return ctx;
}

interface KaiStroke {
  /** the master layer this stroke is drawn from */
  index: number;
  /** arrival order: top-to-bottom, then left-to-right in comp space */
  arriveRank: number;
  /** how far right of its seat the stroke starts, in screen px */
  fromRight: number;
}

let kaiStrokesCache: KaiStroke[] | null = null;

/**
 * The sixteen hero strokes in their arrival order. The rank is a spatial
 * reading order measured on the master comp at the rest pose — the
 * null's yaw preserves the vertical order, so top-to-bottom then
 * left-to-right is also the on-screen reading order. DOM order is the
 * comp's own stacking (index descending = bottom-to-top, matching what
 * a single CompView would emit), kept separate from the arrival rank.
 */
function kaiStrokes(): KaiStroke[] {
  if (kaiStrokesCache) return kaiStrokesCache;
  const comp = masterComp();
  const { strokes } = compStrokes("master", { indices: [239, 254], poseT: 0 });
  const ordered = [...strokes].sort(
    (a, b) => a.center[1] - b.center[1] || a.center[0] - b.center[0],
  );
  const items = ordered.map((s, arriveRank) => ({
    index: s.layer.index,
    arriveRank,
    pos: comp.layers.findIndex((l) => l.index === s.layer.index),
    // The stroke starts beyond the frame's right edge and travels the
    // distance its own seat sits from it — strokes on the right arrive
    // quickly, strokes on the left cross the stage, so the character
    // builds inward from the edge. Comp x ≈ screen x at this pose (the
    // null's yaw only compresses x slightly), which is close enough for
    // a travel distance.
    fromRight: Math.min(720, Math.max(70, (1100 - s.center[0]) * 0.9)),
  }));
  // DOM order = comp stacking order (bottom-to-top = descending array
  // position), so overlaps resolve exactly as they do in one CompView.
  items.sort((a, b) => b.pos - a.pos);
  kaiStrokesCache = items.map(({ index, arriveRank, fromRight }) => ({
    index,
    arriveRank,
    fromRight,
  }));
  return kaiStrokesCache;
}

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const { comp, inkStrokes, accentIndex, core, motion } = buildData();

  // --- hero (the restored 筆) ---
  // The hero container stays mounted until the last stroke's exit has
  // fully dissolved (~17.7); cutting it at the return's start popped the
  // tail of the departure.
  const heroLive = t >= HERO_FROM && t < KAI_IN + 0.45;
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
    // dissolve. The travel is biased upward and kept short of the stage
    // edges: r72 review read the old longer horizontal fling as "black
    // forms clipped at the right and bottom edges" with no silhouette
    // to follow.
    const p = exitProg(i);
    const ex = m.dir[0] * (30 + m.rank * 4) * p;
    const ey = m.dir[1] * (30 + m.rank * 4) * p - (95 + m.rank * 8) * p;
    const erot = (2.6 + m.rank * 0.5) * p;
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
  // It arrives by MOVEMENT: each of the sixteen stroke layers travels in
  // from the right edge and seats into its own place in the confirmed
  // arrangement, one after another. Nothing fades — the character is
  // assembled, not dissolved on. (r72 review: slicing the finished image
  // into sliding bands read as "offset fragments … a glitch"; the
  // strokes themselves have to be the thing that moves.)
  const kaiLive = t >= KAI_IN;
  const strokes = kaiLive ? kaiStrokes() : [];
  const kaiMaster = kaiLive ? masterComp() : null;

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
              Each stroke layer renders that same frame on its own and
              travels to its seat, so the assembly is the character being
              built stroke by stroke — the product's own claim. */}
          {strokes.map(({ index, arriveRank, fromRight }) => {
            const p = aepTravel(
              clamp01(
                seg(
                  t,
                  KAI_IN + arriveRank * KAI_STAGGER,
                  KAI_IN + arriveRank * KAI_STAGGER + KAI_TRAVEL,
                ),
              ),
            );
            // Every stroke comes in from beyond the right edge — the
            // direction the departing 筆 strokes left toward — each
            // travelling its own distance, with a small vertical scatter
            // and a few degrees of tilt, so the arrival reads as strokes
            // finding their places rather than a picture sliding.
            const dx = (fromRight + (arriveRank % 3) * 20) * (1 - p);
            const dy = -(10 + (arriveRank % 4) * 8) * (1 - p);
            const rot = ((arriveRank % 2 === 0 ? -1 : 1) * (2.5 + (arriveRank % 3))) * (1 - p);
            return (
              <div
                key={index}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: 1080,
                  height: 1080,
                  overflow: "visible",
                  transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`,
                  transformOrigin: "540px 540px",
                }}
              >
                <CompView comp={kaiMaster!} ctx={strokeCtxFor(index)} t={0} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
