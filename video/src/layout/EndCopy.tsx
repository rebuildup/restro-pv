import React from "react";
import { CTA, COLOR, TYPE } from "../design/tokens.ts";
import { aepSettle } from "../design/easing.ts";
import { ECUE } from "../design/timeScore.ts";

// The closing purchase information — chrome-owned.
//
// SPEC §5 E asks for two things at once that the confirmed composition
// never had to hold together:
//
//   「製品名・確定コピー・購入導線を認識できる時間を確保する。購入情報
//   とサムネ帰還の両立方法は制作判断に委ねる。」
//   「不要な独自要素（新設マーク、プレート、重複ロゴ、過剰な回顧等）を
//   削減し、確定済みのブランド意匠・文字・筆画素材・共通レイアウトを使う。」
//
// r37 solved this with a white plate dropped onto the stage. A plate is
// a new element of its own, and the confirmed layout has none, so the
// plate is gone.
//
// What replaces it is the confirmed composition's own empty band: the
// left column below the confirmed tagline (which ends at y=812) is empty
// in assets/images/samune-v1-master.png, and the purchase path belongs
// there. The block is set in the confirmed type system — the same scale
// tokens every other line in the film uses — so the closing frame reads
// as ONE composition rather than as a picture with a label attached.
//
// The block is owned by the chrome layer, not by a scene: the left
// information column is chrome's (Issue #30), and the closing copy is
// information about the product, not stage content. It is drawn in the
// overlay plane, so the returning character can never cover it.

/** The left column's left edge (the rig's own safe edge, 38px). */
const LEFT = 38;
/** The top of the purchase block, below the confirmed tagline. */
const TOP = 846;
/** The measure of the block — the left column's own width. */
const WIDTH = 404;

const ramp = (t: number, a: number, b: number) =>
  Math.min(1, Math.max(0, (t - a) / (b - a)));

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const EndCopy: React.FC<{ t: number }> = ({ t }) => {
  const u = clamp(ramp(t, ECUE.purchaseIn, ECUE.purchaseIn + 0.52));
  if (u <= 0) return null;
  // The lines are set down one after another, each with its own settle —
  // the same anticipation/travel/overshoot the rest of the film uses for
  // anything that arrives.
  const settleOf = (delay: number) =>
    aepSettle(clamp(ramp(t, ECUE.purchaseIn + delay, ECUE.purchaseIn + delay + 0.5)));
  const head = settleOf(0);
  const url = settleOf(0.1);
  const rule = clamp(ramp(t, ECUE.purchaseIn + 0.22, ECUE.purchaseIn + 0.62));
  const caption = settleOf(0.26);

  const lineStyle = (s: number, o: number): React.CSSProperties => ({
    opacity: o,
    transform: `translateY(${((1 - s) * 12).toFixed(2)}px)`,
  });

  return (
    <div
      style={{
        position: "absolute",
        left: LEFT,
        top: TOP,
        width: WIDTH,
        fontFamily: TYPE.uiFont,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontSize: TYPE.scale.heading,
          fontWeight: TYPE.uiBold,
          color: CTA.primary,
          letterSpacing: TYPE.tracking.heading,
          lineHeight: TYPE.leading.heading,
          marginBottom: 8,
          ...lineStyle(head, clamp(ramp(t, ECUE.purchaseIn, ECUE.purchaseIn + 0.2))),
        }}
      >
        BOOTH で販売中
      </div>
      <div
        style={{
          fontSize: TYPE.scale.step,
          fontWeight: 700,
          color: COLOR.brand,
          letterSpacing: TYPE.tracking.body,
          lineHeight: TYPE.leading.body,
          ...lineStyle(url, clamp(ramp(t, ECUE.purchaseIn + 0.1, ECUE.purchaseIn + 0.3))),
        }}
      >
        361do.booth.pm/items/9029239
      </div>
      <div
        style={{
          width: WIDTH,
          height: 1,
          background: CTA.border,
          margin: "12px 0 10px",
          opacity: rule,
          transform: `scaleX(${rule.toFixed(3)})`,
          transformOrigin: "0 50%",
        }}
      />
      <div
        style={{
          fontSize: TYPE.scale.meta,
          fontWeight: TYPE.uiRegular,
          color: CTA.secondary,
          letterSpacing: TYPE.tracking.meta,
          lineHeight: TYPE.leading.meta,
          ...lineStyle(
            caption,
            clamp(ramp(t, ECUE.purchaseIn + 0.26, ECUE.purchaseIn + 0.46)),
          ),
        }}
      >
        Stroke Reconstruction for After Effects
      </div>
    </div>
  );
};
