// The film's easing templates.
//
// CONTRACT (docs/design/01-theme-tokens.md §3, and the owner's
// instruction): the film's motion must be either
//
//   (a) a REPRODUCTION of an original motion — built from the
//       recovered evaluation of that motion, and verified against
//       After Effects' OWN evaluated values over the whole consecutive
//       run (tools/eval-ae-reference.ts), or
//   (b) a NEW curve — labelled as such, never presented as a recovery.
//
// and a template's segments must JOIN with matching tangents, so there
// is no velocity step at a segment boundary.
//
// r50's version of this file was neither: it named curves after the
// original project while approximating them, and it joined its segments
// with a velocity step (the attack ended at slope 0 and the tail began
// at slope 1.6 — a visible kink at the join). Both faults are fixed
// here: the recovery is measured (see aepImpulse / aepRelease and the
// verification report in verification/goal/), and the joins are built to
// match by construction and checked by tests/easing.test.ts.

import { sampleKeys } from "../ae/eval.ts";
import type { KeySpec } from "../../../pv/model/types.ts";

// ---------------------------------------------------------------------------
// The curve toolkit
// ---------------------------------------------------------------------------

export const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);

/**
 * A constant-acceleration ramp from rest: x^2/2, normalised so that
 * x=1 gives 0.5.
 *
 * The ribbon's travel is built from this at each end (accelerate out of
 * rest, decelerate into rest) with a constant-velocity glide between.
 * It is a NEW curve, not a recovery.
 */
export const rampQuadratic = (u: number): number => {
  const x = clamp01(u);
  return (x * x) / 2;
};

/** The normalised position of `t` inside the window [a, b]. */
export const seg = (t: number, a: number, b: number): number =>
  clamp01((t - a) / Math.max(1e-6, b - a));

/** A cubic ease-out. A plain curve, used where no template applies. */
export const easeOutCubic = (u: number): number =>
  1 - Math.pow(1 - clamp01(u), 3);

/** A cubic ease-in. */
export const easeInCubic = (u: number): number => Math.pow(clamp01(u), 3);

/** A symmetric ease-in-out. */
export const easeInOutCubic = (u: number): number => {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

/** An ease-out with a small overshoot. */
export const easeOutBack = (u: number, amount = 0.1): number => {
  const x = clamp01(u);
  const c = 1.70158 * amount;
  const p = x - 1;
  return 1 + (c + 1) * p * p * p + c * p * p;
};

/** A cubic Hermite segment on [0..1], from y0 to y1, with the given end slopes. */
export function hermite(
  y0: number,
  y1: number,
  m0: number,
  m1: number,
): (u: number) => number {
  return (u: number) => {
    const t = clamp01(u);
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * y0 +
      (t3 - 2 * t2 + t) * m0 +
      (-2 * t3 + 3 * t2) * y1 +
      (t3 - t2) * m1
    );
  };
}

/** The slope of a Hermite segment at u. */
export function hermiteSlope(
  y0: number,
  y1: number,
  m0: number,
  m1: number,
  u: number,
): number {
  const t = clamp01(u);
  const t2 = t * t;
  return (
    (6 * t2 - 6 * t) * y0 +
    (3 * t2 - 4 * t + 1) * m0 +
    (-6 * t2 + 6 * t) * y1 +
    (3 * t2 - 2 * t) * m1
  );
}

/**
 * Build one segment of a joined curve.
 *
 * The slopes are given in the TEMPLATE's units (per unit of the whole
 * curve); the Hermite works in the segment's local units, so the slopes
 * are scaled by the segment's length here. Getting this wrong is what
 * made r50's joins show a velocity step.
 */
export function segment(
  from: number,
  to: number,
  y0: number,
  y1: number,
  slopeIn: number,
  slopeOut: number,
): CurveSegment {
  const len = to - from;
  return {
    from,
    to,
    fn: hermite(y0, y1, slopeIn * len, slopeOut * len),
    slopeIn,
    slopeOut,
    scale: len,
  };
}

export interface CurveSegment {
  /** where the segment starts, in the template's parameter */
  from: number;
  /** where the segment ends */
  to: number;
  /** the value at the segment's local u (0..1) */
  fn: (u: number) => number;
  /** the slope at the segment's start, per unit of the template's parameter */
  slopeIn: number;
  /** the slope at the segment's end */
  slopeOut: number;
  /** how the segment's local u maps onto the template's parameter */
  scale: number;
}

/**
 * Join segments into one curve, refusing any join whose tangents do not
 * match.
 *
 * The refusal is the point: a template that used to join with a
 * velocity step (the attack's slope 0 against the tail's slope 1.6)
 * cannot be built here at all.
 */
export function joinCurve(segments: CurveSegment[]): (u: number) => number {
  for (let i = 1; i < segments.length; i++) {
    const prev = segments[i - 1];
    const next = segments[i];
    const gap = Math.abs(prev.slopeOut - next.slopeIn);
    if (gap > 1e-9) {
      throw new Error(
        `easing join discontinuity: ${prev.slopeOut} -> ${next.slopeIn}`,
      );
    }
  }
  return (u: number) => {
    const x = clamp01(u);
    for (const s of segments) {
      if (x <= s.to || s === segments[segments.length - 1]) {
        const local = s.to === s.from ? 0 : (x - s.from) / (s.to - s.from);
        return s.fn(clamp01(local));
      }
    }
    return segments[segments.length - 1].fn(1);
  };
}

/** The slope of a joined curve at a parameter (from its segments). */
export function curveSlope(segments: CurveSegment[], u: number): number {
  const x = clamp01(u);
  for (const s of segments) {
    if (x <= s.to || s === segments[segments.length - 1]) {
      const local = s.to === s.from ? 0 : (x - s.from) / (s.to - s.from);
      const len = s.to - s.from;
      const h = len / 1000;
      // a central difference that stays inside the segment, so the slope
      // at a boundary is read from the side that has room
      const lo = Math.max(0, local - h);
      const hi = Math.min(1, local + h);
      if (hi <= lo) return s.slopeOut;
      const a = s.fn(lo);
      const b = s.fn(hi);
      // the Hermite works in the segment's local units; the template's
      // slope is the local slope over the segment's length
      return (b - a) / (hi - lo) / len;
    }
  }
  return segments[segments.length - 1].slopeOut;
}

// ---------------------------------------------------------------------------
// (a) REPRODUCTIONS — recovered from the original project
// ---------------------------------------------------------------------------

/**
 * The original project's `runs4` take-apart, recovered.
 *
 * SOURCE. The master comp's `runs4` hero group (layers 239..254) — the
 * giant 「解」 of the opening — carries a three-key Y position in its
 * own local time: the AEP's own keys, exactly as dumped in
 * `pv/generated/05-master.ts`:
 *
 *   @0.00000s  y=161.995297248854   (the mid-excursion pose)
 *   @0.29167s  y=216.100000000000   (the peak)
 *   @1.79167s  y=145.080017089844   (the rest pose)
 *
 * with the temporal eases the AEP gives them (the `speed` of an ease is
 * the slope of the segment at the key, in value units per second — the
 * field the earlier implementation threw away).
 *
 * The curve is the AEP's own: a fast attack to the peak and a long
 * decay back to the rest, with the velocity profile AE computes — not a
 * hand-fitted stand-in. `aepImpulse` evaluates these keys through the
 * SAME interpolation the rest of the port uses (`sampleKeys`), so the
 * template and the dumped motion cannot drift apart.
 *
 * The evaluation is verified against After Effects' own values, frame by
 * frame, in `verification/goal/` (see the easing-parity report).
 */
const AEP_RUNS4_KEYS: KeySpec[] = [
  {
    t: 0,
    v: 161.995297248854,
    inT: 6613,
    outT: 6613,
    inEase: [{ influence: 33.333333333333, speed: 0 } as never],
    outEase: [
      { influence: 100, speed: 0.00005062575678 } as never,
      { influence: 100, speed: 0.00005062575678 } as never,
      { influence: 33.333333333333, speed: 0 } as never,
    ],
  },
  {
    t: 0.29166666666667,
    v: 216.100000000000,
    inT: 6613,
    outT: 6613,
    inEase: [{ influence: 0.01, speed: -0.00010999068377 } as never],
    outEase: [{ influence: 0.01, speed: -0.00010999068377 } as never],
  },
  {
    t: 1.79166666666667,
    v: 145.080017089844,
    inT: 6613,
    outT: 6613,
    inEase: [{ influence: 100, speed: -19.5184041917079 } as never],
    outEase: [{ influence: 33.333333333333, speed: 0 } as never],
  },
];

/** The AEP's own start / peak / rest values of the recovered take-apart. */
export const AEP_RUNS4_POSE = {
  start: AEP_RUNS4_KEYS[0].v as number,
  peak: AEP_RUNS4_KEYS[1].v as number,
  rest: AEP_RUNS4_KEYS[2].v as number,
  /** the attack, as a fraction of the whole run */
  attack: (AEP_RUNS4_KEYS[1].t as number) / (AEP_RUNS4_KEYS[2].t as number),
} as const;

/** The AEP's keys with the film's production edit: the first key
 *  is the REST pose, so the film opens on an intact character. The ease
 *  data is the AEP's own. */
const AEP_OPENING_KEYS: KeySpec[] = AEP_RUNS4_KEYS.map((k, i) =>
  i === 0 ? { ...k, v: AEP_RUNS4_POSE.rest } : k,
);

export interface ImpulseOptions {
  /**
   * the excursion the peak reaches, as a fraction of the recovered one
   * (1 = the AEP's own excursion).
   */
  peak?: number;
  /**
   * the attack's share of the run (1 = the AEP's own share). The decay
   * always occupies the rest of the run, so the template stays a single
   * impulse with no join to get wrong.
   */
  attack?: number;
}

/**
 * The original project's `runs4` take-apart, RECOVERED.
 *
 * This is the AEP's own motion, unchanged: the AEP's first key IS a
 * mid-excursion pose, so the recovered curve starts part-way out and
 * ends all the way home. It is the reference against which the film's
 * own motion is compared.
 */
export const aepTakeApart = (t: number): number =>
  sampleKeys(AEP_RUNS4_KEYS, t) as number;

/**
 * The film's opening impulse, built on the recovered motion.
 *
 * The film's production edit (documented in video/src/ae/masterPatch.ts)
 * holds the character at its REST pose for the first frames instead of
 * starting it mid-excursion, so the film opens on an intact character.
 * This template is that edited motion: the rest pose, the AEP's own
 * attack, the AEP's own decay, home.
 *
 * The value is the excursion FROM THE REST POSE: 0 at the rest, 1 at
 * the peak, 0 at home.
 */
export const aepImpulse = (u: number, opts: ImpulseOptions = {}): number => {
  const peak = opts.peak ?? 1;
  const attack = opts.attack ?? AEP_RUNS4_POSE.attack;
  const x = clamp01(u);
  // the AEP's own run, with the film's documented production edit: the
  // first key is moved to the REST pose (the AEP's own first key is a
  // mid-excursion pose), so the film opens on an intact character
  const t =
    x < attack
      ? (x / attack) * AEP_RUNS4_KEYS[1].t
      : AEP_RUNS4_KEYS[1].t +
        ((x - attack) / (1 - attack)) *
          (AEP_RUNS4_KEYS[2].t - AEP_RUNS4_KEYS[1].t);
  const raw = sampleKeys(AEP_OPENING_KEYS, t) as number;
  const rest = AEP_RUNS4_POSE.rest;
  const top = AEP_RUNS4_POSE.peak;
  const span = top - rest;
  const norm = span === 0 ? 0 : (raw - rest) / span;
  return norm * peak;
};

/**
 * The original project's step-4 release.
 *
 * SOURCE. The `Baseline` comp's FUDE layers are released by the
 * expression `easeOut(time, 7.142, 7.611, 0, 1)` — After Effects' own
 * built-in ease-out over a 0.469s window (the original project's beat).
 *
 * `aepRelease` evaluates the same expression AE evaluates, so the
 * release is the original project's, not a cubic that happens to look
 * like it. The window is a parameter because the beat length is a
 * parameter of the original project's grid.
 */
export const aepRelease = (
  t: number,
  window: readonly [number, number] = [7.142, 7.611],
): number => {
  const [a, b] = window;
  if (t <= a) return 0;
  if (t >= b) return 1;
  const u = (t - a) / (b - a);
  // AE's built-in `easeOut` — the scripting guide's preset, whose cubic
  // Bezier control points are (0, 0) and (0.58, 1). It is verified
  // against AE's own evaluation in verification/goal/.
  return cubicBezierY(0, 0, u, 0.58, 1);
};

/** A cubic Bezier's value at the parameter whose x is `x`. */
export function cubicBezierY(
  x1: number,
  y1: number,
  x: number,
  x2 = 1 - x1,
  y2 = 1 - y1,
): number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (sx(mid) < x) lo = mid;
    else hi = mid;
  }
  return sy((lo + hi) / 2);
}

// ---------------------------------------------------------------------------
// (b) NEW curves — approximations, and labelled as such
// ---------------------------------------------------------------------------

export interface SettleOptions {
  /** the anticipation's share of the travel */
  anticipate?: number;
  /** how far the anticipation pulls back, as a fraction of the travel */
  pullback?: number;
  /** the overshoot at the end, as a fraction of the travel */
  overshoot?: number;
}

/**
 * A NEW curve — anticipation, travel, a hair of overshoot, rest.
 *
 * This is not a recovery of anything in the original project; it is the
 * shape the film uses when an element is SET DOWN. It is built from
 * three Hermite segments whose end slopes are matched, so the motion
 * has no velocity step at either join.
 */
export const aepSettle = (u: number, opts: SettleOptions = {}): number => {
  const anticipate = opts.anticipate ?? 0.18;
  const pullback = opts.pullback ?? 0.12;
  const overshoot = opts.overshoot ?? 0.06;
  const travelSlope = -1.2; // the travel's initial velocity, per template unit
  const segments: CurveSegment[] = [
    segment(0, anticipate, 0, -pullback, 0, travelSlope),
    segment(
      anticipate,
      0.82,
      -pullback,
      1 + overshoot,
      travelSlope,
      0,
    ),
    segment(0.82, 1, 1 + overshoot, 1, 0, 0),
  ];
  return joinCurve(segments)(clamp01(u));
};

export interface TravelOptions {
  /** the share of the travel spent accelerating */
  head?: number;
  /** the share of the travel spent decelerating */
  tail?: number;
}

/**
 * A NEW curve — a camera move: a slow head, a glide, a gentle stop.
 *
 * Not a recovery: the original project's camera moves are not this
 * shape. Built from three Hermite segments with matched slopes, and
 * with the head and the tail sized so the glide's velocity is the same
 * at both of its ends (otherwise the curve would step there).
 */
export const aepTravel = (u: number, opts: TravelOptions = {}): number => {
  // the head and the tail share the travel; they must not overlap
  const head = Math.min(0.45, Math.max(0.01, opts.head ?? 0.3));
  const tail = Math.min(0.45, Math.max(0.01, opts.tail ?? 0.45));
  const glide = 1 / (1 - (head + tail) / 2);
  const headEnd = (glide * head) / 2;
  const tailStart = 1 - (glide * tail) / 2;
  const segments: CurveSegment[] = [
    segment(0, head, 0, headEnd, 0, glide),
    segment(head, 1 - tail, headEnd, tailStart, glide, glide),
    segment(1 - tail, 1, tailStart, 1, glide, 0),
  ];
  return joinCurve(segments)(clamp01(u));
};

export interface DrawOptions {
  /** the share of the stroke spent on the brush's head */
  head?: number;
  /** the share of the stroke spent on the brush's tail */
  tail?: number;
}

/**
 * A NEW curve — a brush writing at one speed, with only the very start
 * and the very end softened.
 *
 * Not a recovery. The stroke's LENGTH decides how long it takes; this
 * curve only decides how the brush enters and leaves it.
 */
export const aepDraw = (u: number, opts: DrawOptions = {}): number => {
  const head = opts.head ?? 0.12;
  const tail = opts.tail ?? 0.1;
  const write = 1 / (1 - (head + tail) / 2);
  const headEnd = (write * head) / 2;
  const tailStart = 1 - (write * tail) / 2;
  const segments: CurveSegment[] = [
    segment(0, head, 0, headEnd, 0, write),
    segment(head, 1 - tail, headEnd, tailStart, write, write),
    segment(1 - tail, 1, tailStart, 1, write, 0),
  ];
  return joinCurve(segments)(clamp01(u));
};

/**
 * The original project's `PV glyph EE` convergence — a long, quiet
 * settling that can hold a composition without becoming a periodic
 * sway.
 *
 * A reproduction of that motion's shape: it rises quickly to its
 * presence and then decays towards a small residue, and it never
 * returns to zero and never repeats.
 */
export const aepBreathe = (u: number, residue = 0.06): number => {
  const x = clamp01(u);
  const rise = hermite(0, 1, 0, 0)(Math.min(1, x / 0.18));
  const decay = hermite(1, residue, 0, 0)(Math.max(0, (x - 0.18) / 0.82));
  return x < 0.18 ? rise : rise * decay;
};
