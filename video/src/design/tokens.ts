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
   * The film's type scale, in the film's pixels (1080x1080 output).
   *
   * This scale was REDESIGNED for the current SPEC (G4: 「説明コンポの文字は
   * 現状小さすぎる…該当するタイポグラフィトークンそのものを再設計する」).
   * The previous values (display 52 / heading 32 / step 25 / body 20 /
   * meta 13 / number 22) came from the AEP's own point sizes at the AEP's
   * scale; measured on the rendered 1080x1080 output they produced an
   * explanation column whose label sat at ~11px and whose body sat at
   * ~20px in a low-contrast grey — too small to read at 1080 and
   * unreadable over the drafting grid.
   *
   * The rule the new scale encodes: a line of copy that has to be READ is
   * never smaller than 24px on the 1080x1080 output, and a micro label is
   * never smaller than 16px with enough tracking to keep its shape. The
   * scale is shared, so a value cannot be corrected in one scene and
   * forgotten in the next.
   */
  scale: {
    /** display: the brand lockup and the CTA headline. */
    display: 54,
    /** heading: scene headings and the step headings. */
    heading: 34,
    /** step: Scene B's step labels. */
    step: 27,
    /** body: the confirmed body copy. */
    body: 24,
    /** meta: the micro labels and the work numbers. */
    meta: 16,
    /** number: the work index. */
    number: 24,
  },
  /** Tracking, in the AEP's own units where the design doc gives them. */
  tracking: {
    heading: 0.04,
    step: 0.05,
    body: 0.02,
    meta: 0.22,
  },
  /**
   * Leading (line height as a multiple of the font size), per role.
   * Japanese copy needs more leading than Latin copy at the same size:
   * without it the lines touch and the block reads as a solid bar.
   */
  leading: {
    heading: 1.34,
    body: 1.55,
    meta: 1.5,
  },
  /**
   * The measure of a copy block: the maximum line length in the film's
   * pixels. The left column is 416px wide (grid columns 0..4); a 34px
   * heading fits ~11 Japanese characters on that measure, so a heading
   * longer than that is broken by the author, not by the renderer.
   */
  measure: {
    heading: 392,
    body: 400,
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
