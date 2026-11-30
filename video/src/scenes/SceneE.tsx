import React from "react";
import { COLOR, CTA, TYPE } from "../design/tokens.ts";
import {
  clamp01,
  compStrokes,
  easeInOutCubic,
  easeOutCubic,
  seg,
  StrokeField,
  tintedStrokes,
  type StrokeItem,
} from "./glyph.tsx";
import { deriveFudeRoles } from "../design/strokeSemantics.ts";
import { eEntry } from "../design/world.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

// Scene E [15.458, 20) — the closing (frames 371-479).
//
// Structure (2026-11-28 rework):
//
//   Beat 1 — ARTWORK RETURN (f371..f422). The 筆 comes back framed inside
//     the right stage — the way the original AEP's `PV end` comp shows it
//     (ink x524..1047, y169..786 in beat-037/038) — with one vermilion
//     accent stroke (the central vertical, i.e. the last stroke of the
//     true writing order — the character's spine). While it is held, each
//     stroke breathes a few px on its own phase, the way the AEP's end
//     card does; the strokes are never pulled apart, so none can leave
//     the frame.
//   Beat 2 — PURCHASE PATH (f403..f479). The artwork withdraws and the CTA
//     takes the stage: where to buy, and the URL. Nothing else.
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
// The artwork returns on the track's burst at 15.560s. Its ENTRY is the
// shared world's eEntry: the character arrives at the size and place it
// had inside the real After Effects viewer (the D take's ROI) and the
// camera grows it out of that window into the film's own framing — the
// D->E hand-off is a change of scale in one space, not a cut to a new
// picture. The ink box lands on SHOTS.artwork, which measures within a
// few px of the framing this scene used before.
const HERO_IN: [number, number] = [15.458, 15.72];
const HERO_OUT: [number, number] = [17.34, 17.75];

// --- end card ---
const CARD_IN = 17.8125;
// The confirmed stage column starts at x=546 (grid column 6) — the CTA
// is aligned to it rather than to an arbitrary offset, and the card's
// top edge sits on the confirmed row boundary (row 10 = 468).
const CARD_LEFT = 546;
// The plate is the right column's counterpart to the confirmed left
// lockup: the same top and bottom (the lockup block is y 435..695), so
// the closing frame reads as two composed columns of equal weight rather
// than a heavy lockup and a small label. It stands on the confirmed
// stage column.
const CARD_TOP = 435;
const CARD_W = 502;
const CARD_H = 260;

const INK: [number, number, number] = [0.07, 0.07, 0.08];
// vermilion — the same accent as the seal of scene C's work 01
const ACCENT: [number, number, number] = [0.78, 0.16, 0.12];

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
  return `translate(${(p.origin[0] - STAGE_MIN_X).toFixed(2)}px, ${(p.origin[1] - rise).toFixed(2)}px) scale(${p.scale.toFixed(5)})`;
};
// The held character breathes by a few px — never pulled apart, so the
// strokes can never leave the shot box.
const BREATH_MIN = 4;
const BREATH_MAX = 10;

let cached: {
  comp: ReturnType<typeof compStrokes>["comp"];
  strokes: StrokeItem[];
  inkStrokes: StrokeItem[];
  accentIndex: number;
  rank: number[];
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

  cached = {
    comp,
    strokes,
    inkStrokes: tintedStrokes(strokes, (_s, i) =>
      i === accentIndex ? ACCENT : INK,
    ),
    accentIndex,
    rank,
  };
  return cached;
}

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const { comp, inkStrokes, accentIndex, rank } = buildData();

  // --- hero ---
  const heroIn = easeOutCubic(seg(t, HERO_IN[0], HERO_IN[1]));
  // The exit is a form, not a dissolve: each stroke leaves in the
  // writing order, lifting as it goes, so the character breaks into the
  // independent strokes the film has been claiming. The accent (the last
  // stroke) goes last.
  const exitDur = HERO_OUT[1] - HERO_OUT[0];
  const exitP = (i: number) =>
    clamp01((t - (HERO_OUT[0] + rank[i] * 0.012)) / exitDur);
  const heroP = heroIn;
  // per-stroke entry, staggered along the writing order
  const entryP = (i: number) =>
    clamp01((t - (HERO_IN[0] + 0.04 + rank[i] * 0.01)) / 0.24);

  const strokeTransform = (s: StrokeItem, i: number) => {
    // the AEP's own end-card breath: a slow, small drift so the held
    // character is never frozen, phased by writing order
    const amp = BREATH_MIN + (i % 3) * ((BREATH_MAX - BREATH_MIN) / 2);
    const breath = Math.sin(t * 1.1 + rank[i] * 1.7) * amp;
    const [cx, cy] = s.center;
    // the accent stroke answers the claim: it lifts free of the
    // character and settles back while the rest hold still — the film's
    // last motion before the purchase plate lands
    const free =
      i === accentIndex
        ? Math.sin(Math.PI * clamp01(seg(t, 16.55, 17.3)))
        : 0;
    const lift = exitP(i) * (18 + rank[i] * 2) - 26 * free;
    return (
      `translate(${breath}px,${-breath * 0.6 - lift}px)` +
      ` translate(${cx}px,${cy}px) rotate(${(3 * free).toFixed(2)}deg)` +
      ` translate(${-cx}px,${-cy}px)`
    );
  };
  // The exit fades the strokes OUT as they rise: exitP runs 0 -> 1 over
  // the exit, so the opacity has to fall with it and the lift has to
  // grow with it. (Written the other way round, the strokes blinked out
  // at the exit's start and then faded back in while settling down.)
  const strokeOpacity = (_s: StrokeItem, i: number) =>
    entryP(i) * (1 - exitP(i));

  // --- end card ---
  // The CTA is the only new information in the closing frame, so it is
  // short and weighted: the purchase statement leads, the URL is the
  // reference under it, and the confirmed English line lands last so the
  // tail of the film is a conclusion rather than a timeout.
  const itemP = (delay: number, dur = 0.4) =>
    t >= CARD_IN + delay
      ? easeOutCubic(seg(t, CARD_IN + delay, CARD_IN + delay + dur))
      : 0;
  const ctaP = itemP(0.0, 0.42);
  const urlP = itemP(0.3, 0.34);
  const enP = itemP(0.56, 0.34);
  const cardP = Math.max(ctaP, urlP, enP);

  const cardOn = cardP > 0;
  if (heroP <= 0 && !cardOn) return null;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {/* ---- artwork return: the 筆 at 1:1, bleeding off the right edge ----
          clipped to the right stage so it cannot reach the left column ---- */}
      {heroP > 0 && (
        <div
          style={{
            position: "absolute",
            left: STAGE_MIN_X,
            top: 0,
            width: 600,
            height: 1080,
            opacity: heroP,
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
              strokeOpacity={strokeOpacity}
              strokeTransform={strokeTransform}
            />
          </div>
        </div>
      )}

      {/* ---- purchase path ----
          The composition follows the AEP's own final frame
          (verification/beats/beat-043.png): a bordered plate standing in
          the right column, its type centred, with a rule separating the
          purchase group. The plate is placed on the confirmed stage column
          (x 546..1048) and centred on the left column's lockup optical
          centre (y ≈ 565), so the two columns of the closing frame carry
          their mass at the same height.

          The AEP's plate also carried the brand block (Restro / 筆画復元 /
          After Effects プラグイン). That is NOT repeated here — the left
          column carries it for the whole film, and the duplicated logo was
          the earlier rejection — so the plate holds only the purchase
          path, which is the one thing the frame does not say yet. */}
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
            border: `1px solid ${COLOR.frame}`,
            fontFamily: TYPE.uiFont,
            // the sheet is laid down on the table rather than dissolved
            // in; once landed it keeps a slow breath so the closing hold
            // never freezes
            transform: `translateY(${((1 - cardP) * 34 + Math.sin((t - CARD_IN) * 0.9) * 2.5 * cardP).toFixed(2)}px)`,
            opacity: cardP,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
          }}
        >
          <div
            style={{
              fontSize: TYPE.scale.display,
              fontWeight: TYPE.uiBold,
              color: CTA.primary,
              letterSpacing: 2,
              lineHeight: 1.2,
              opacity: ctaP / Math.max(cardP, 0.001),
              transform: `translateY(${(1 - ctaP) * 12}px)`,
            }}
          >
            BOOTH で販売中
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: TYPE.uiRegular,
              color: CTA.actionable,
              letterSpacing: 0.8,
              lineHeight: 1.3,
              opacity: urlP / Math.max(cardP, 0.001),
              transform: `translateY(${(1 - urlP) * 10}px)`,
            }}
          >
            361do.booth.pm/items/9029239
          </div>

          <div
            style={{
              fontSize: TYPE.scale.meta + 7,
              fontWeight: TYPE.uiRegular,
              color: CTA.secondary,
              letterSpacing: 0.6,
              lineHeight: 1.3,
              opacity: enP / Math.max(cardP, 0.001),
              transform: `translateY(${(1 - enP) * 10}px)`,
            }}
          >
            Stroke Reconstruction for After Effects
          </div>
        </div>
      )}
    </div>
  );
};
