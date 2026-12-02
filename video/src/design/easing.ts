// The film's easing templates.
//
// SPEC §4 (G4) is explicit about what this module is for:
//
//   「元 AEP のイージングが現行映像で再現されていない。時間・空間補間、
//   速度・影響度、式、親子変換を回収し、役割に応じ再利用できるイージング
//   テンプレートにする。元 AEP の運動を再現すべき箇所は実評価結果で一致を
//   確かめ、新規演出にも適切な曲線を使用する。単なる easeInOut 等への
//   置換や曲線名の列挙は不可。」
//
// So every template here has THREE things: the recovered source it comes
// from, the role it plays, and the parameters a caller may adjust. A
// template is not a curve NAME — it is the curve plus where it came from
// and what it is allowed to vary.
//
// The recovered sources are:
//
//   A. `runs4` (the giant 解 of scene A1/A2). Its layers carry THREE
//      keys — @0.000s, @0.375s, @1.875s — with a sharp initial rise
//      (out-speed ≈ 19.5) that snaps to a stop at the peak, followed by
//      a decay that runs FOUR TIMES as long (1.500s) back to the rest
//      pose (docs/design/07-motion-design.md §1.1, and the key dumps in
//      pv/generated/05-master.ts idx 239..254). This asymmetry — a
//      short hard attack and a long settling tail — is the original
//      project's own motion grammar, and it is what `aepImpulse`
//      reproduces.
//
//   B. `Baseline` / `06-PV glyph` step-4 release. The AEP drives the 13
//      strokes apart with the expression
//      `easeOut(time, 7.142, 7.611, 0, 1)` — an AE ease-out over a
//      0.469s window, i.e. the grid's own beat (docs/design/07-motion-
//      design.md §2). `aepRelease` is that curve, with the window as a
//      parameter.
//
//   C. The AEP's `PV glyph EE` breathing (±5..20px, decaying) — a
//      long, quiet convergence that has to be able to HOLD without ever
//      becoming a periodic wobble. `aepBreathe` is that curve.
//
// The rule the templates also encode: a periodic sway is not a motion.
// Every template here is MONOTONIC or has a single, bounded excursion —
// nothing loops forever. Where the film needs life, it comes from
// several elements each moving ONCE along a different curve, not from
// one element oscillating.

export const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);

/** The normalised position of `t` inside the window [a, b]. */
export const seg = (t: number, a: number, b: number): number =>
  clamp01((t - a) / Math.max(1e-6, b - a));

/** Cubic ease-out: fast start, long tail. The shape of an AE `easeOut`. */
export const easeOutCubic = (u: number): number =>
  1 - Math.pow(1 - clamp01(u), 3);

/** Cubic ease-in: slow start, accelerating exit. */
export const easeInCubic = (u: number): number => Math.pow(clamp01(u), 3);

/** Symmetric ease-in-out. Used only where the motion really is a
 *  there-and-back (a camera settling), never as a default. */
export const easeInOutCubic = (u: number): number => {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

/** A soft overshoot. `amount` is the overshoot as a fraction of the
 *  travel (0.1 = 10% past the target before settling back). */
export const easeOutBack = (u: number, amount = 0.1): number => {
  const x = clamp01(u);
  const c = 1.70158 * amount;
  const p = x - 1;
  return 1 + (c + 1) * p * p * p + c * p * p;
};

export interface ImpulseParams {
  /**
   * The attack, as a fraction of the whole. The AEP's own ratio is
   * 0.375s : 1.500s = 1 : 4, i.e. 0.2.
   */
  attack?: number;
  /**
   * The peak, as a fraction of the travel. 1 = the full excursion is
   * reached at the peak; lower values leave the stroke part-way out
   * (the AEP's cross cluster holds a residual separation).
   */
  peak?: number;
}

/**
 * A. The original project's motion grammar: a short, hard attack and a
 * long, slow settle back to rest.
 *
 * The attack is an ease-out (high initial speed, decelerating into the
 * peak) and the tail is a slow decay — the stroke leaves fast, reaches
 * its extreme, and then comes home slowly. This is the motion the AEP's
 * own `runs4` layers use, and it is what scene A2's stroke jolt has to
 * reproduce rather than approximate.
 */
export const aepImpulse = (u: number, p: ImpulseParams = {}): number => {
  const attack = p.attack ?? 0.2;
  const peak = p.peak ?? 1;
  const x = clamp01(u);
  if (x <= 0) return 0;
  if (x < attack) return peak * easeOutCubic(x / attack);
  // the tail: a long decay from the peak back to rest. The power is 1.6
  // (not 3) because the AEP's tail is slower than a cubic ease-out: at
  // the halfway point of the tail the stroke is still ~60% out.
  const s = (x - attack) / Math.max(1e-6, 1 - attack);
  return peak * (1 - Math.pow(1 - s, 1.6));
};

/**
 * B. The AE `easeOut(t, start, end, 0, 1)` expression the AEP uses to
 * release the 13 recovered strokes (docs/design/07-motion-design.md §2).
 *
 * `window` is [start, end] in the caller's own time base, and the
 * result is the released amount (0..1). The curve itself is the AE
 * ease-out: the motion is nearly complete two thirds of the way through
 * the window and then settles.
 */
export const aepRelease = (t: number, window: readonly [number, number]): number =>
  easeOutCubic(seg(t, window[0], window[1]));

/**
 * C. The AEP's `PV glyph EE` convergence: a long, quiet settling that
 * can hold a composition without turning into a periodic sway.
 *
 * The value rises quickly to 1 and then decays towards a small residue
 * — the motion is over, and what is left is a barely-there presence that
 * keeps the frame from freezing. It never returns to 0 and never
 * repeats, so it can be held for seconds without reading as a wobble.
 */
export const aepBreathe = (u: number, residue = 0.06): number => {
  const x = clamp01(u);
  const rise = easeOutCubic(Math.min(1, x / 0.18));
  const decay = 1 - (1 - residue) * easeOutCubic(Math.max(0, (x - 0.18) / 0.82));
  return rise * decay;
};

export interface SettleParams {
  /** the anticipation, as a fraction of the whole travel (0.16 = 16%). */
  anticipate?: number;
  /** the fraction of the travel the anticipation pulls back. */
  pullback?: number;
  /** the overshoot at the end, as a fraction of the travel. */
  overshoot?: number;
}

/**
 * Anticipation → action → settle.
 *
 * An element that simply eases into place reads as a VALUE changing.
 * An element that pulls back a little, travels, and then overshoots by
 * a hair before coming to rest reads as a thing being SET DOWN. The
 * film uses this for everything that arrives on the screen: the end
 * card, a written stroke, a plate laid on the table.
 */
export const aepSettle = (u: number, p: SettleParams = {}): number => {
  const anticipate = p.anticipate ?? 0.16;
  const pullback = p.pullback ?? 0.14;
  const overshoot = p.overshoot ?? 0.1;
  const x = clamp01(u);
  if (x <= 0) return 0;
  if (x < anticipate) return -pullback * (x / anticipate);
  return easeOutBack((x - anticipate) / (1 - anticipate), overshoot);
};

export interface TravelParams {
  /** the fraction of the window spent accelerating (0.34 = 1:2). */
  head?: number;
  /** the fraction of the window spent decelerating. */
  tail?: number;
}

/**
 * A camera travel: a slow head, a long glide, a gentle stop.
 *
 * Unlike `easeInOutCubic` (which is symmetric and reads as a generic
 * interpolation) the head and the tail are separate parameters, so the
 * film can make a camera ARRIVE (a long tail — the move settles into
 * the new framing) or DEPART (a short head — the move leaves quickly
 * and drifts out). The default is the AEP's own camera proportion.
 */
export const aepTravel = (u: number, p: TravelParams = {}): number => {
  const head = p.head ?? 0.34;
  const tail = p.tail ?? 0.66;
  const x = clamp01(u);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x < head) {
    // accelerate into the glide: a quadratic rise, which reads as mass
    return Math.pow(x / head, 2) * (head / (head + tail));
  }
  const s = (x - head) / Math.max(1e-6, 1 - head);
  return head / (head + tail) + (1 - head / (head + tail)) * (1 - Math.pow(1 - s, 1.7));
};

export interface DrawParams {
  /** the fraction of the travel spent on the brush's head. */
  head?: number;
  /** the fraction of the travel spent on the brush's tail. */
  tail?: number;
}

/**
 * A brush writing: a soft head, a CONSTANT middle, a soft tail.
 *
 * The writing speed is the character's own, not the clock's: a long
 * stroke takes longer to write than a short one. The curve is constant
 * through the middle so the stroke reads as being laid down at one
 * speed, with only the very start and the very end softened.
 */
export const aepDraw = (u: number, p: DrawParams = {}): number => {
  const head = p.head ?? 0.12;
  const tail = p.tail ?? 0.1;
  const x = clamp01(u);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x < head) return easeOutCubic(x / head) * head;
  if (x > 1 - tail) return 1 - (1 - easeOutCubic((1 - x) / tail)) * tail;
  return (x - head * 0.5) / (1 - head - tail);
};
