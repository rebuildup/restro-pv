import React from "react";
import { COLOR, TYPE } from "../design/tokens.ts";
import { aepSettle, clamp01 } from "../design/easing.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import {
  GridRef,
  MASTER_GRID,
  buildLeftChromeRig,
  leftChromeOpenProgress,
} from "../design/rig.ts";

// The left column's per-act explanation — chrome-owned, typeset.
//
// WHY THIS EXISTS. The AEP's own `03-description` comp carries the film's
// per-act copy, and it is rendered from the dump at the AEP's own 13/15
// point sizes. On the 1080x1080 output those land at ~11-13 effective
// pixels: the B act's explanation ("線が交わると、文字の輪郭はひとつに
// つながる。…") was a grey line of unreadable text under the headline,
// and the C act's copy was the same. SPEC §4 (G4) names this exactly —
// 「説明コンポの文字は現状小さすぎる…該当するタイポグラフィトークン
// そのものを再設計する」 — and SPEC §2 puts the left description's size,
// spacing, leading and composition explicitly inside this revision's
// scope.
//
// So the copy is SET HERE, in the shared type scale, in the confirmed
// left column's own aperture — not scaled up in place. A local font-size
// override would leave the measure, the leading and the contrast wrong;
// re-setting the block fixes all four at once.
//
// The copy itself is the confirmed copy: the wording is the AEP's, the
// setting is the film's.
//
// WHERE IT LIVES. In the confirmed description aperture — the rig's
// `descMatteSlot`, the same slot the D act's copy uses — so the opening
// and closing of the column stay the confirmed structure. The AEP's
// copy for the A2 act has no home in that structure (the aperture is
// closed until 3.875s and the act is over by then), so the A2 act
// explains itself on the stage, which is where its proof is.

const grid = new GridRef(MASTER_GRID);

/** The acts that carry an explanation, synced to the 43-beat SSOT. */
const B_START = CUT_FRAMES.B[0] / FPS; // f111 (B10.0) — column already open by f108
const B_ARRIVE = B_START;
const B_END = CUT_FRAMES.B[1] / FPS; // f178 (B16.0)
const C_START = CUT_FRAMES.C[0] / FPS; // f178 (B16.0) — exact frame sync with Scene C
const C_END = CUT_FRAMES.C[1] / FPS; // f290 (B26.0) — crisp hand-off to Scene D

/** The B act's copy (the AEP's `03-description` layers 6 / 4 / 2 / 1). */
const B_COPY = {
  label: "HOW IT WORKS",
  heading: ["つながった輪郭から、", "一画ずつの形を復元する"],
  body:
    "線が交わると、文字の輪郭はひとつにつながる。Restroは輪郭を延長し、隠れた頂点と反対側の辺まで推定して、筆画を分け直す。",
  en: "Hidden vertices and edges are inferred to rebuild each stroke.",
};

/**
 * The C act's copy (the AEP's `03-description` layers 15 / 17 and the
 * four timed sub-captions 18..25). The sub-caption changes as the ribbon
 * carries the works past, exactly as the AEP timed them.
 */
const C_COPY = {
  heading: ["分解した筆画で作れる", "アニメーション"],
  body: "分解した筆画は、それぞれ自由に動かせる",
  variants: [
    {
      from: 0.0,
      to: 1.15, // 墨帖 is being written (active from B16.0 frame 0)
      jp: "書き順に合わせて、一画ずつ文字を描く",
      en: "Animate strokes in writing order",
    },
    {
      from: 1.15,
      to: 2.35, // 夢 / 深解 reveal & structural depth separation
      jp: "筆画ごとに異なる動きを付ける",
      en: "Give each stroke its own motion",
    },
    {
      from: 2.35,
      to: 3.55, // 飛白 strokes in flight
      jp: "一画の形を変えて、文字そのものを変形",
      en: "Reshape individual strokes",
    },
    {
      from: 3.55,
      to: 4.75, // 龍 orbital assembly through B26.0 hard cut
      jp: "動きの違う作品が、同じ筆画データから生まれる",
      en: "Different works, from the same stroke data",
    },
  ],
};

/** The measure of the block: the aperture's own width, minus its inset. */
const INSET = 6;

const Label: React.FC<{ children: string }> = ({ children }) => (
  <div
    style={{
      fontSize: TYPE.scale.meta,
      fontWeight: TYPE.uiBold,
      letterSpacing: TYPE.tracking.meta * 12,
      lineHeight: TYPE.leading.meta,
      color: COLOR.ink,
      marginBottom: 6,
    }}
  >
    {children}
  </div>
);

const Heading: React.FC<{ lines: string[] }> = ({ lines }) => (
  <>
    {lines.map((l) => (
      <div
        key={l}
        style={{
          fontSize: TYPE.scale.heading,
          fontWeight: TYPE.uiBold,
          lineHeight: TYPE.leading.heading,
          letterSpacing: TYPE.tracking.heading,
          color: COLOR.ink,
        }}
      >
        {l}
      </div>
    ))}
  </>
);

export const DescriptionCopy: React.FC<{ t: number }> = ({ t }) => {
  const inB = t >= B_START && t < B_END;
  const inC = t >= C_START && t < C_END;
  if (!inB && !inC) return null;

  // Synced to the exact cut boundary: Scene C copy lands crisp at B16.0 (f178)
  // so left-column copy and Scene C start on the exact same frame (#42).
  const actStart = inB ? B_ARRIVE : C_START;
  const u = inC ? 1 : aepSettle(clamp01((t - actStart) / 0.35));
  const opacity = inC ? 1 : clamp01((t - actStart) / 0.12);

  const { nodes } = buildLeftChromeRig(grid, {
    openProgress: leftChromeOpenProgress(t),
  });
  const matte = nodes.get("descMatteSlot")!.worldRect!;

  const variant = inC
    ? C_COPY.variants.find(
        (v) => t - C_START >= v.from && t - C_START < v.to,
      )
    : undefined;

  return (
    <div
      style={{
        position: "absolute",
        left: matte.x + INSET,
        top: matte.y + 8,
        width: matte.w - INSET * 2,
        height: matte.h - 10,
        overflow: "hidden",
        pointerEvents: "none",
        fontFamily: TYPE.uiFont,
        opacity,
        transform: `translateY(${((1 - u) * 14).toFixed(2)}px)`,
      }}
    >
      {inB ? (
        <>
          <Label>{B_COPY.label}</Label>
          <Heading lines={B_COPY.heading} />
          <div
            style={{
              marginTop: 8,
              fontSize: TYPE.scale.body,
              fontWeight: TYPE.uiRegular,
              color: COLOR.ink,
              opacity: 0.86,
              lineHeight: 1.42,
              letterSpacing: TYPE.tracking.body,
            }}
          >
            {B_COPY.body}
          </div>
          <div
            style={{
              marginTop: 4,
              fontSize: TYPE.scale.meta,
              fontWeight: TYPE.uiRegular,
              color: COLOR.ink,
              opacity: 0.66,
              lineHeight: 1.35,
              letterSpacing: TYPE.tracking.meta * 0.4,
            }}
          >
            {B_COPY.en}
          </div>
        </>
      ) : (
        <>
          <Heading lines={C_COPY.heading} />
          <div
            style={{
              marginTop: 14,
              fontSize: TYPE.scale.body,
              fontWeight: TYPE.uiRegular,
              color: COLOR.ink,
              opacity: 0.86,
              lineHeight: TYPE.leading.body,
              letterSpacing: TYPE.tracking.body,
            }}
          >
            {C_COPY.body}
          </div>
          {variant && (
            <>
              <div
                style={{
                  marginTop: 16,
                  fontSize: TYPE.scale.body,
                  fontWeight: TYPE.uiBold,
                  color: COLOR.ink,
                  lineHeight: TYPE.leading.body,
                  letterSpacing: TYPE.tracking.body,
                }}
              >
                {variant.jp}
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontSize: TYPE.scale.meta,
                  fontWeight: TYPE.uiRegular,
                  color: COLOR.ink,
                  opacity: 0.66,
                  lineHeight: TYPE.leading.meta,
                  letterSpacing: TYPE.tracking.meta * 0.4,
                }}
              >
                {variant.en}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
