// The film's world: one clock, one space, one camera.
//
// A scene is not a separate drawing of a character. It is a camera setup
// in a single space, and an element that appears in more than one scene
// inherits where it is, how big it is, and how it is moving from here.
//
// This is what makes a boundary a change of setup rather than a reset:
// when scene B opens, its character arrives exactly where scene A2's
// crossing was, at the crossing's size, and the camera then travels to
// the analysis framing. When scene E opens, the character arrives at the
// size and place it had inside the application's viewer and grows out of
// it.
//
// Coordinates: every subject is expressed in the master's coordinate
// space (the dumped comps' own pixels), and a shot says where that
// subject sits on the 1080x1080 screen.

import { clamp01, easeInOutCubic, easeOutCubic } from "./timeScore.ts";

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Shot {
  /** when the camera is on this setup (seconds) */
  at: number;
  /** the subject's box on the screen */
  screen: Box;
}

/** The subjects' own boxes in master coordinates. */
export const SUBJECT_BOX = {
  /** the giant 解 of the title and scene A2 (the master's runs4 group) */
  runs4: { x0: 419.8, y0: 172.6, x1: 1122.8, y1: 914.1 },
  /** the 筆 that scene B analyses (the Baseline FUDE geometry) */
  fude: { x0: 602, y0: 297.1, x1: 1290.5, y1: 994.1 },
  /** the 筆 inside the real After Effects viewer (the recorded take) */
  aeViewer: { x0: 568, y0: 78, x1: 977, y1: 490 },
} as const;

/**
 * The confirmed title framing.
 *
 * The giant 解 of the opening is the film's opening IMAGE, and the
 * closing frame returns to it (SPEC §5 E: 「最終的には
 * assets/images/samune-v1-master.png の配置・構図に戻る。…共通要素の
 * 状態が元の構造へ回帰すること」). The placement is a 1:1 mapping of the
 * master's own hero strokes with the recovered column clearance applied
 * in x — the same projection scene A2 inherits at its cut — so the
 * closing frame is the opening frame, not a new picture of it.
 *
 * The character runs off the frame's right edge, exactly as the
 * confirmed thumbnail does: the closing frame is the thumbnail's
 * ARRANGEMENT, cropped by the frame and not fitted inside it.
 */
export const TITLE_PLACEMENT = {
  scale: 1,
  origin: [130, 0] as [number, number],
  /** master px -> screen px */
  map: (p: [number, number]): [number, number] => [p[0] + 130, p[1]],
} as const;

/** The film's shots, in order. A shot is a subject's box on the screen. */
export const SHOTS = {
  /** the title: the 解 fills the stage and is cropped by it */
  title: { at: 0, screen: { x0: 543, y0: 150, x1: 1079, y1: 915 } },  /** scene A2's proof: the crossing, close, centred on the stage */
  crossing: { at: 1.875, screen: { x0: 528, y0: 276, x1: 1029, y1: 860 } },
  /**
   * scene B: the whole character, framed INSIDE the accordion panel.
   * The panel's stage band is screen x 546..1048; the previous box ran to
   * x=1152, cropping the glyph at the frame edge and across the panel's
   * right rule, so the region under inspection never contained its
   * subject. The box now keeps the whole 筆 inside the panel with margin:
   * the tab chrome occupies screen y 196..341 (top stack) and y 856..962
   * (pending bottom stack), so the glyph's y-span lands ~359..843.
   */
  analysis: { at: 4.042, screen: { x0: 556, y0: 359, x1: 1036, y1: 844 } },
  /** scene E: the artwork returned to the film, at 1:1 */
  artwork: { at: 15.458, screen: { x0: 523, y0: 214, x1: 1046, y1: 742 } },
} as const;

/** The scale that fits a master-space box into a screen box. */
export const scaleToFit = (subject: Box, screen: Box) =>
  Math.min((screen.x1 - screen.x0) / (subject.x1 - subject.x0), (screen.y1 - screen.y0) / (subject.y1 - subject.y0));

/**
 * The placement of a subject between two shots: the scale that fits it
 * and the offset that centres it, interpolated.
 */
export interface Placement {
  scale: number;
  origin: [number, number];
  /** master px -> screen px */
  map: (p: [number, number]) => [number, number];
}

export const placementOf = (subject: Box, screen: Box): Placement => {
  const scale = scaleToFit(subject, screen);
  const cx = (subject.x0 + subject.x1) / 2;
  const cy = (subject.y0 + subject.y1) / 2;
  const sx = (screen.x0 + screen.x1) / 2;
  const sy = (screen.y0 + screen.y1) / 2;
  const origin: [number, number] = [sx - scale * cx, sy - scale * cy];
  return {
    scale,
    origin,
    map: (p) => [origin[0] + scale * p[0], origin[1] + scale * p[1]],
  };
};

export const lerpPlacement = (a: Placement, b: Placement, u: number): Placement => {
  const scale = a.scale + (b.scale - a.scale) * u;
  const origin: [number, number] = [
    a.origin[0] + (b.origin[0] - a.origin[0]) * u,
    a.origin[1] + (b.origin[1] - a.origin[1]) * u,
  ];
  return {
    scale,
    origin,
    map: (p) => [origin[0] + scale * p[0], origin[1] + scale * p[1]],
  };
};

/**
 * The camera's travel between two shots over a window.
 *
 * `from` is where the previous scene left the subject on screen and
 * `to` is the setup this scene wants; the subject therefore arrives
 * exactly where it was and the camera moves from there.
 */
export const travel = (
  subject: Box,
  from: Box,
  to: Box,
  t: number,
  start: number,
  dur: number,
  easing: (u: number) => number = easeInOutCubic,
): Placement => {
  const a = placementOf(subject, from);
  const b = placementOf(subject, to);
  const u = easing(clamp01((t - start) / Math.max(1e-6, dur)));
  return lerpPlacement(a, b, u);
};

/** The scene B character's entry: it arrives on the crossing and the camera travels back. */
export const bEntry = (t: number): Placement =>
  travel(
    SUBJECT_BOX.fude,
    SHOTS.crossing.screen,
    SHOTS.analysis.screen,
    t,
    SHOTS.analysis.at,
    0.72,
    easeOutCubic,
  );

/**
 * The scene E artwork's entry: it arrives at the size and place it had
 * inside the application's viewer, and grows out of it.
 */
export const eEntry = (t: number): Placement =>
  travel(
    SUBJECT_BOX.fude,
    SUBJECT_BOX.aeViewer,
    SHOTS.artwork.screen,
    t,
    SHOTS.artwork.at,
    // r64 review read the 0.9s grow as dead air between the interface
    // hand-off and the hero size; 0.62s lands the artwork at its film
    // framing while the bench is still receding, so the two beats
    // overlap instead of leaving a held gap.
    0.62,
    easeOutCubic,
  );
