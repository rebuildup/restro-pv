// The film's time score.
//
// One place that knows when everything happens. The scenes read their
// cues from here; no scene owns an absolute time constant, and no scene
// is a self-contained time box that has to fade in and out.
//
// Three things live in the score:
//
//  1. The beat. The film's grid is the After Effects project's own
//     timeline - the times the master comp's own layers reveal, and the
//     scene boundaries the recovered production already uses. That grid
//     is not a nominal BPM: it is where the music actually is (see
//     tools/check-music-sync.ts for the measurement, and SPEC section 15).
//  2. The beats themselves: the moments something specific happens.
//  3. The handoffs: what each scene inherits from the one before it, so
//     a boundary is a transformation rather than a cut.
//
// The score is the contract between the scenes. A scene that wants to
// change its timing changes the score, and every other scene sees it.

export const FPS = 24;

// ---------------------------------------------------------------------------
// SSOT 43-Beat Timebase (docs/design/11-storyboard-spec.md, 129.2 BPM)
// ---------------------------------------------------------------------------

/** Master tempo (BPM). */
export const BPM = 129.2;
/** Total musical beats across the 480-frame film. */
export const TOTAL_BEATS = 43;
/** Total frames in the 24fps master composition (frames 0..479). */
export const TOTAL_FRAMES = 480;
/** Exact seconds per beat. */
export const SEC_PER_BEAT = 60 / BPM;

/**
 * Single source of truth for beat -> frame conversion.
 * Note: Beat 43 (exclusive end of the film) maps to TOTAL_FRAMES (480)
 * so the 6-cut interval table tiles [0, 480) exactly.
 */
export const beatToFrame = (beat: number): number => {
  if (beat === TOTAL_BEATS) return TOTAL_FRAMES;
  return Math.round(beat * SEC_PER_BEAT * FPS);
};

/** Inverse conversion: frame index -> continuous beat. */
export const frameToBeat = (frame: number): number => frame / (SEC_PER_BEAT * FPS);

/** Seconds -> continuous beat. */
export const secToBeat = (sec: number): number => sec / SEC_PER_BEAT;

/** Beat -> seconds. */
export const beatToSec = (beat: number): number => beat * SEC_PER_BEAT;

/** Canonical 6-cut beat boundaries (SSOT). */
export const CUT_BEATS = {
  A1: [0, 4] as const,
  A2: [4, 10] as const,
  B: [10, 16] as const,
  C: [16, 26] as const,
  D: [26, 34] as const,
  E: [34, 43] as const,
  E1: [34, 40] as const,
  E2: [40, 43] as const,
} as const;

export type CutId = keyof typeof CUT_BEATS;

/** Canonical 6-cut frame boundaries derived strictly via beatToFrame(). */
export const CUT_FRAMES = {
  A1: [beatToFrame(CUT_BEATS.A1[0]), beatToFrame(CUT_BEATS.A1[1])] as const,
  A2: [beatToFrame(CUT_BEATS.A2[0]), beatToFrame(CUT_BEATS.A2[1])] as const,
  B: [beatToFrame(CUT_BEATS.B[0]), beatToFrame(CUT_BEATS.B[1])] as const,
  C: [beatToFrame(CUT_BEATS.C[0]), beatToFrame(CUT_BEATS.C[1])] as const,
  D: [beatToFrame(CUT_BEATS.D[0]), beatToFrame(CUT_BEATS.D[1])] as const,
  E: [beatToFrame(CUT_BEATS.E[0]), beatToFrame(CUT_BEATS.E[1])] as const,
  E1: [beatToFrame(CUT_BEATS.E1[0]), beatToFrame(CUT_BEATS.E1[1])] as const,
  E2: [beatToFrame(CUT_BEATS.E2[0]), beatToFrame(CUT_BEATS.E2[1])] as const,
} as const;

/** All 18 storyboard contact-sheet boards in chronological order. */
export const STORYBOARD_BOARDS = [
  { index: 1, cut: "A1", key: "IN", beat: 0 },
  { index: 2, cut: "A1", key: "PEAK", beat: 2 },
  { index: 3, cut: "A1", key: "OUT", beat: 3.5 },
  { index: 4, cut: "A2", key: "IN", beat: 4 },
  { index: 5, cut: "A2", key: "PEAK", beat: 7 },
  { index: 6, cut: "A2", key: "OUT", beat: 9.5 },
  { index: 7, cut: "B", key: "IN", beat: 10.5 },
  { index: 8, cut: "B", key: "PEAK", beat: 12.8 },
  { index: 9, cut: "B", key: "OUT", beat: 15 },
  { index: 10, cut: "C", key: "IN", beat: 16 },
  { index: 11, cut: "C", key: "PEAK", beat: 21 },
  { index: 12, cut: "C", key: "OUT", beat: 25.5 },
  { index: 13, cut: "D", key: "IN", beat: 27.5 },
  { index: 14, cut: "D", key: "PEAK", beat: 31.2 },
  { index: 15, cut: "D", key: "OUT", beat: 33.2 },
  { index: 16, cut: "E", key: "IN", beat: 34.8 },
  { index: 17, cut: "E", key: "PEAK", beat: 37.5 },
  { index: 18, cut: "E", key: "OUT", beat: 41.5 },
] as const;

/** Left-column 4-composition open/close transition windows in beats. */
export const LEFT_CHROME_BEATS = {
  openStart: 9.0,
  openEnd: 10.0,
  closeStart: 33.0,
  closeEnd: 34.0,
} as const;

/** Exponential ease-out used for left-column open/close and snap landings. */
export const expoOut = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
};

/** The grid's unit. Legacy AEP nominal beat (128 BPM) kept for unmigrated files. */
export const BEAT = 0.46875;

/** A grid position, in beats from the film's start. */
export const at = (beats: number) => beats * BEAT;

/** The film's beat positions, in beats. */
export const BEATS = {
  /** 0 - the title. The character is already in the space. */
  title: 0,
  /** 4 - the camera moves in on the crossing. */
  crossing: 4,
  /** 8.32 - the explanation begins; the character is taken apart. */
  steps: 8.32,
  /** 16.96 - the gallery: the first sheet is already being written. */
  works: 16.96,
  /** 24.98 - the real operation: the windows and the press. */
  operation: 24.98,
  /** 33 - the artwork returns, out of the operation. */
  artwork: 33,
  /** 38 - the purchase path. */
  purchase: 38,
  /** 42.67 - the film ends. */
  end: 42.67,
} as const;

/** The film's absolute times, derived from the beats. */
export const TIME = {
  title: at(BEATS.title),
  crossing: at(BEATS.crossing),
  steps: at(BEATS.steps),
  works: at(BEATS.works),
  operation: at(BEATS.operation),
  artwork: at(BEATS.artwork),
  purchase: at(BEATS.purchase),
  end: at(BEATS.end),
  /** The four steps of the explanation, in seconds (the AEP's own times). */
  stepTimes: [4.25, 5.05, 5.9, 6.8] as const,
  /** The two page turns of the gallery, in seconds (the AEP's grid). */
  pageTurns: [at(BEATS.works) + 3 * BEAT, at(BEATS.works) + 6 * BEAT] as const,
} as const;

/**
 * The closing cue sheet (SPEC §5 E).
 *
 * The closing beats are shared: the stage draws the character, and the
 * chrome draws the purchase information, so both have to read the same
 * clock. The cue sheet lives here — in the film's time score, not in a
 * scene and not in the chrome — because neither of them owns it alone.
 *
 *   15.458  the artwork returns: the restored character comes out of the
 *           application's own viewer and grows into the film's framing
 *   16.50   the character comes apart in its own writing order — the
 *           strokes leave, one after another, in the order a hand makes
 *   17.35   the film's opening image comes back: the giant 解 returns to
 *           the confirmed thumbnail's own projection (SPEC §5 E:
 *           「最終的に samune-v1-master.png の配置・構図に戻る」). It
 *           starts while the last strokes are still leaving (17.65), so
 *           the departure and the return overlap instead of leaving the
 *           ~0.17s empty-stage plateau r58 measured at 17.58-17.71. The
 *           approach offset is short enough that part of the character
 *           is already visible on the stage edge by ~17.7 (r60 review:
 *           the 340px shift left the right stage empty until ~17.8).
 *   17.55   the purchase information starts being set — inside the
 *           return's travel, not after its settle. r64 review sampled
 *           the whole closing slice and never saw the purchase block:
 *           at 18.60 the copy was still arriving when the sampled
 *           frames ended, so the closing beat's promise (「製品名・
 *           確定コピー・購入導線を認識できる時間を確保する」) was
 *           unmet; r65 moved it to 17.95 and the slice still ended
 *           before the first line was readable, so it now starts at
 *           17.55 — every line is fully set by ~18.2, giving the URL
 *           ~1.1s of clean reading time before the 19.3 fade — the
 *           r57/r60 failures were the copy arriving DURING the fade,
 *           which an earlier start fixes without shortening the hold.
 *           r66/r67 reviews sampled the tail and saw NO fade at all:
 *           a sub-0.3s fade lives inside the last few sampled frames,
 *           so it now starts at 19.3 over 0.7s — dimming is visible at
 *           0.25s sampling and the dead hold shrinks to ~0.5s.
 *   19.3    the film fades out on the confirmed frame
 */
export const ECUE = {
  t0: 371 / 24,
  artworkExit: 16.5,
  kaiIn: 17.35,
  kaiSettled: 18.25,
  // r70 review: the purchase callout was already fading in on the first
  // frame showing 解 — there was no standalone payoff beat. The copy now
  // starts as the assembled character finishes seating (~18.25), giving
  // ~0.9s of clean artwork before the end card's type arrives.
  purchaseIn: 18.45,
  endFade: 19.3,
} as const;

/**
 * The handoffs. Each scene inherits something from the one before, so a
 * boundary is a change of state in one continuous space rather than a
 * cut to a new world.
 *
 * The score records what is inherited and what has to be seen at the
 * moment of the handover.
 */
export const HANDOFF = [
  {
    at: TIME.crossing,
    from: "title",
    to: "crossing",
    /** The title's drift continues into the camera move. */
    inherits: "the character's motion and the space's perspective",
    /** What the audience must be able to read at the handover. */
    reads: "the same brush stroke, still in the frame, now crossed",
  },
  {
    at: TIME.steps,
    from: "crossing",
    to: "steps",
    inherits: "the crossed stroke's position in the frame",
    reads: "the outline being analysed where the crossing was",
  },
  {
    at: TIME.works,
    from: "steps",
    to: "works",
    inherits: "the stroke count: thirteen shapes become the works",
    reads: "a brush writing, not a diagram",
  },
  {
    at: TIME.operation,
    from: "works",
    to: "operation",
    inherits: "the same character, now inside the real application",
    reads: "a cursor on the Decompose button",
  },
  {
    at: TIME.artwork,
    from: "operation",
    to: "artwork",
    inherits: "the character in the application's viewer becomes the film's artwork",
    reads: "the same brush character, free of the window",
  },
  {
    at: TIME.purchase,
    from: "artwork",
    to: "purchase",
    inherits: "the space the artwork occupied",
    reads: "where to buy it",
  },
] as const;

// ---------------------------------------------------------------------------
// Motion families
// ---------------------------------------------------------------------------

/**
 * The film's motion vocabulary. Every scene moves through these, and no
 * scene invents its own.
 *
 *  - "strokeAxis"   a stroke is drawn along the direction the brush
 *                   travelled (its own geometry, not an opacity ramp)
 *  - "strokeLift"   a stroke leaves the drawing and rises
 *  - "strokeDrift"  a stroke moves with the space (the camera's motion)
 *  - "strike"       a sudden arrival that settles (the A2 jolt)
 *  - "travel"       a group moves through the space (the accordion, the
 *                   strip, the works' parts)
 *  - "occlude"      one thing passes in front of another
 *  - "dissolve"     the last resort: a fade
 */
export const MOTION = {
  strokeAxis: "strokeAxis",
  strokeLift: "strokeLift",
  strokeDrift: "strokeDrift",
  strike: "strike",
  travel: "travel",
  occlude: "occlude",
  dissolve: "dissolve",
} as const;

export type MotionFamily = (typeof MOTION)[keyof typeof MOTION];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
export const seg = (t: number, a: number, b: number) =>
  clamp01((t - a) / Math.max(1e-6, b - a));
export const easeOutCubic = (u: number) => 1 - Math.pow(1 - clamp01(u), 3);
export const easeInCubic = (u: number) => Math.pow(clamp01(u), 3);
export const easeInOutCubic = (u: number) => {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const smooth = (x: number) => x * x * (3 - 2 * x);
