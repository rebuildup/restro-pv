// Theme tokens — the implementation's source of truth.
//
// Every value here is measured from the original After Effects project
// and recorded in docs/design/01-theme-tokens.md (colour, typography,
// line and surface). Scenes and layout code import from here instead of
// hardcoding their own values, so the film's colour, type, line and plane
// language cannot drift apart between scenes.
//
// Two kinds of token live here:
//   - core tokens: shared by the whole film, including the confirmed left
//     column and the background (the confirmed layout's pixels are
//     protected and must not change).
//   - local exceptions: values that belong to one scene only (Scene B's
//     four step colours are the AEP's own; Scene D keeps the AE UI's real
//     colours; Scene C's works are free).

// ---------------------------------------------------------------------------
// Core tokens
// ---------------------------------------------------------------------------

export const COLOR = {
  /** bg.canvas — the drafting-table base the whole film sits on. */
  canvas: "#f7f7f7",
  /** bg.grid.line — the 3D drafting grid over the canvas. */
  gridLine: "#c2c2c2",
  /** ink.primary — the mass of the brush strokes and the display type. */
  ink: "#0a0a0a",
  /**
   * ink.primary and brand.accent as 0..1 rgb triples, for the vector
   * painters. The film's ONE red is the thread that runs through every
   * scene — scene A2's continuity rail, scene C's seal, scene E's spine
   * (docs/design/10-time-and-space-score.md §2: 「朱のアクセントは常に
   * その一本の画であり」). They were three separate literals and two
   * different values; now they are one.
   */
  inkRGB: [10 / 255, 10 / 255, 10 / 255] as [number, number, number],
  brandRGB: [229 / 255, 21 / 255, 21 / 255] as [number, number, number],
  /** ink.secondary — the confirmed secondary copy tone. */
  inkSoft: "#666670",
  /** brand.accent — the brand red of the logo, measured from the thumbnail. */
  brand: "#e51515",
  /** surface.card — the white paper/card surface that lifts off the canvas. */
  card: "#ffffff",
  /** stroke.frame — the drawing/UI keylines. */
  frame: "#000000",
  /** The scene D window chrome on the shared canvas. */
  chrome: "#3f3f46",
  /** a hairline rule drawn on the canvas */
  rule: "#9a9aa2",
  /** secondary text that is present but not active */
  muted: "#8d8d8d",
  /** the dark halo that carries a marker over both grounds */
  halo: "#101418",
} as const;

export const TYPE = {
  /** The catch face (Zen Kaku Gothic Antique Bold) and its fallback. */
  catchFont: "'Zen Kaku Gothic Antique', 'Noto Sans JP', 'Hiragino Sans', sans-serif",
  /** The UI face (Kozuka Gothic Pr6N) and its fallback. */
  uiFont: "'Kozuka Gothic Pr6N', 'Noto Sans JP', 'Hiragino Sans', sans-serif",
  /** The UI face's weight axis, kept separate so the two tiers stay apart. */
  uiBold: 700,
  uiRegular: 400,
  /**
   * The confirmed type scale, in the film's pixels. The AEP's own sizes
   * are in points at the AEP's scale; these are the effective screen
   * sizes that the re-implementation must match.
   */
  scale: {
    /** display: the brand lockup and the CTA headline. */
    display: 52,
    /** heading: scene headings and the step headings. */
    heading: 32,
    /** step: Scene B's step labels. */
    step: 25,
    /** body: the confirmed body copy. */
    body: 20,
    /** meta: the micro labels and the work numbers. */
    meta: 13,
    /** number: the work index. */
    number: 22,
  },
  /** Tracking, in the AEP's own units where the design doc gives them. */
  tracking: {
    heading: 0.04,
    step: 0.04,
    body: 0.02,
    meta: 0.2,
  },
} as const;

export const LINE = {
  /** stroke.frame — the 2px card border. */
  card: 2,
  /** stroke.frame — the 1px divider. */
  divider: 1,
  /** stroke.frame — the 1.5px step divider. */
  step: 1.5,
  /** The lens rim. */
  lens: 3,
} as const;

export const PLANE = {
  /** The camera the master comp is rendered through. */
  cameraFovDeg: 39.59725,
  /** The grid's own tilt, measured from the AEP. */
  gridTiltZ: 245,
  gridTiltY: 20,
} as const;

// ---------------------------------------------------------------------------
// Local exceptions — these belong to one scene and do not travel
// ---------------------------------------------------------------------------

/** Scene B's four step colours, measured from the AEP's STEP drafts. */
export const STEP = {
  s1: { outline: "#ff3b30", ink: "#d8271c", fill: "#e99a95" },
  s2: { outline: "#34c759", ink: "#0e7a38", fill: "#8ebfa1" },
  s3: { outline: "#007aff", ink: "#0b5fcb", fill: "#8db3e3" },
  s4: { outline: "#ffcc00", ink: "#7a5600", fill: "#d7bf88" },
} as const;

/** Scene B's inferred-region fill, measured from the AEP. */
export const STEP_INFERRED_FILL = "#4df24d";

/** Scene D keeps the After Effects UI's real colours. */
export const AE_UI = {
  panel: "#1e1e1e",
  panelAlt: "#232323",
  text: "#c8c8c8",
  selection: "#3d7bd6",
  /** the window's own backing, so the window reads as a screen */
  backing: "#0c0c0c",
  /** the placeholder shown before a recording exists */
  placeholder: "#f2f2f4",
} as const;

/** Scene E's CTA hierarchy, measured from 49-PV end. */
export const CTA = {
  primary: "#1a1a1f",
  secondary: "#666670",
  /** the actionable line (the URL): the confirmed secondary tone measures
   *  2.25:1 on white, so it is darkened to stay readable */
  actionable: "#2f2f36",
  /** the plate's hairline keyline (the confirmed specimen) */
  border: "#d4d4d8",
} as const;
