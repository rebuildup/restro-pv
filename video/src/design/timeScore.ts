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

/** The grid's unit. The AEP's own beat, 128 BPM. */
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
 *   18.80   the return has settled (1.45s travel from 17.35) and the
 *           purchase information is being set, in the left column's own
 *           empty band, in the confirmed type system. r60 review still
 *           read the purchase block as arriving too late and too small,
 *           so the copy starts at 18.60 — inside the return's final
 *           settle — and the URL is set at the step scale. The copy
 *           must be fully set BEFORE the 19.85 fade: at 19.2 the copy
 *           was still arriving when the film started fading out,
 *           leaving the URL readable for ~0.5s (r57 review), and at
 *           19.62 only ~0.75s of end card was fully lit (r60 review).
 *   19.85   the film fades out on the confirmed frame
 */
export const ECUE = {
  t0: 371 / 24,
  artworkExit: 16.5,
  kaiIn: 17.35,
  kaiSettled: 18.8,
  purchaseIn: 18.6,
  endFade: 19.85,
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
