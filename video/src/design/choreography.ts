// Single Source of Truth for Issue #32 Local Choreography & Rig Evaluations.
// Consumed identically by:
//   1. tools/design/motion-figures.ts (state-based SVG+PNG onion skins)
//   2. tools/design/verify-local-motion.ts (numerical clearance / crossing / rig invariant checks)
//   3. video/src/prototypes/* (Remotion real video prototypes + keyframe verification strips)

export interface StrokeKeyframePose {
  /** Offset in reference space (pixels, added to rest position). */
  dx: number;
  dy: number;
  /** Rotation around stroke's own AE anchor point (degrees). */
  rotDeg: number;
  /** Optional accent blend [0..1] into Restro red (#e51515). */
  accent?: number;
}

const easeOutCubic = (u: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);
const easeInOutCubic = (u: number) =>
  u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const easeInCubic = (u: number) => Math.pow(Math.max(0, Math.min(1, u)), 3);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

// ---------------------------------------------------------------------------
// Scene A2 — PRODUCTION choreography, single source of truth.
//
// This spec was promoted from video/src/scenes/SceneA2.tsx (the r12/v15
// reviewed implementation) so that the Remotion scene, the numeric
// verifier, the onion-skin figures, and the raster prototype all consume
// the SAME motion definition. It replaces the earlier SCENE_A2_DESIGN
// draft, whose per-stroke hold deltas maximized a clearance metric but
// broke composition (lower gate clipped off-frame, spine pinned to the
// right edge, no group reframing).
//
// Motion model v2 (all in master-comp units; comp space == 1080px screen):
//   field   = comp->screen similarity: screen = (p - ZC) * zoom + SC
//   stroke  = rest comp-space polygon + per-stroke jolt translate + rot
//
// v2 replaces the invented uniform right-peel cascade + shrink-fit +
// fade with the ORIGINAL AEP's motion grammar, recovered from the dumps
// (docs/design/07-motion-design.md §1, agent probe of 05-master idx
// 239-254 keys): simultaneous fast attack -> long ease-out settle tail,
// per-stroke ASYMMETRIC signed excursions (pos -79..+49px, rot -38..+27°),
// then a bleed giant-hold (the kai-zoom static-hold reference) and a
// group settle-cut into the B handoff — not shrink/vanish.
//
// JOLT translation vectors are comp-space center deltas measured via
// compStrokes at peak pose (t=0.375, layer keys' influence-0.01% hit)
// vs rest pose (t=1.46). JOLT_ROT values are the dumped peak RotZ keys
// (local space; parent Null3 carries only Y-rotation so they read as
// screen rotations about each stroke's centroid — documented
// approximation, same convention as the raster prototype).
// Crossing trio (SPEC §5 A2 proof) keeps a residual fraction of its
// excursion through the hold so the "hidden stroke revealed" beat
// survives, then releases into the exit.
// Presentation layers (ghost contours, guide echoes, crossing markers,
// accent contour) are SceneA2.tsx rendering concerns and stay there.
// ---------------------------------------------------------------------------
export const SCENE_A2 = {
  /** Comp-local seconds: Scene A2 owns [45/24, 101/24). */
  t0: 45 / 24,
  t1: 101 / 24,
  /**
   * Master stroke layers' rest pose at A1's last frame.
   *
   * r31: this is now the AEP's own REST key time (1.79167), not 1.46.
   * A1's last frame draws the hero at the rest pose and scene A2 must
   * draw the SAME outline at the cut, or the crossing pops 15px when
   * the two scenes meet (P1: "A1->A2 は実投影を含む輪郭・変換・運動の
   * 連続性"). The crossing points and the ghost zone are unchanged by
   * this (measured: 1063.9/579 and 1063.9/727.2).
   */
  poseT: 1.79166666666667,
  /** Dumped settle-peak pose (comp time of the influence-0.01% key). */
  joltPoseT: 0.375,
  compName: "master",
  /** "▾ (A) stroke runs4" group layer-index range in the master dump. */
  layerIndexRange: [239, 254] as [number, number],
  /** Crossing cluster (SPEC §5 A2): vertical + two horizontals. */
  vertName: "STROKE_016_runs4",
  crossNames: ["STROKE_015_runs4", "STROKE_016_runs4", "STROKE_017_runs4"] as const,
  crossOrder: ["STROKE_016_runs4", "STROKE_015_runs4", "STROKE_017_runs4"] as const,
  /** Measured crossing points in comp space (bbox-overlap centroids of
   *  STROKE_016 x STROKE_015 / x STROKE_017, after the masterPatch
   *  hero column shift). */
  crossings: [
    [1064, 579],
    [1064, 727],
  ] as Array<[number, number]>,
  // ---- field transform constants ----
  // r16 (A2 rework): the scene's SUBJECT is the crossing cluster
  // (SPEC §5 A2), so the field is framed ON it, not on the whole
  // character. ZC is the restored vertical's axis at the crossing
  // mid-height — the zoom anchor sits on the proof.
  //
  // Framed extents (comp -> screen, screen = (p-ZC)*zoom + SC), measured
  // by tools/design/verify-local-motion.ts:
  //   rest cluster   (rel 0)  -> screen 540..969
  //   hold cluster   (rel 1.5) -> screen 528..1029
  //   peak cluster   (rel 0.42) -> screen 504..1058  (widest: the
  //                 horizontal strokes' full jolt excursion, which is
  //                 what has to stay inside the frame)
  // The vertical itself lands at screen x 699..790 (91px wide) and the
  // two crossings at x 745 — the rail the accent marks.
  ZC: [1064, 653] as [number, number],
  // SC0 is the pre-drift origin; during the hold scx = SC0+DRIFT_IN[0],
  // scy = SC0+DRIFT_IN[1] (driftUp only engages after the scene fade).
  // r26: the frame is 23px lower, so the cluster — which is the only
  // thing on the stage once the stray curve is gone — sits centred in
  // the stage instead of leaving a dead band at the bottom (r6 review:
  // the bottom of the stage sits empty).
  /**
   * r44: SC0 is the IDENTITY field (SC0 = ZC).
   *
   * The hero strokes are 3D children of the master's rotated null and
   * are now drawn THROUGH the master's camera, exactly as A1 draws them.
   * So at the cut the scene's field must add nothing at all: the hero is
   * then at the master's own projection, and the A1 -> A2 cut carries the
   * shape, the position, the transform and the speed over unchanged
   * (SPEC §5 A1).
   *
   * The previous SC0 (= ZC + 130) was calibrated for the FLAT drawing,
   * where the masterPatch's own +130px column clearance had to be added
   * by hand; the projected drawing already carries it.
   */
  SC0: [1064, 653] as [number, number],
  /**
   * r38 (the current SPEC's A2 clause): the subject must not be the
   * crossing strokes ALONE.
   *
   * The previous framing pushed in to zoom 1.38 on the crossing cluster,
   * which parked every other stroke of the 解 off the stage and left a
   * lone 十 on an empty canvas. That is exactly the reading SPEC §5 A2
   * rejects — 「単純な十字の分解は既存ツールでも可能であり…不合格」 and
   * 「旧「解」の交差縦画・横画だけを題材として固定しない」: a plus sign
   * being pulled apart is what any contour tool does.
   *
   * The framing is now a PAN, not a push. The camera travels right by
   * 264px (SC0 x 1194 -> SC1 x 930) at 1:1, so the 解 is still 690 master
   * px wide and still bleeds off BOTH the stage edge (x 480) and the
   * frame edge (x 1080). A character cut at both edges reads as a
   * character larger than the frame — which is the confirmed thumbnail's
   * own read — instead of as an object cut to a panel's boundary. The
   * vertical stays at 66px wide, the concealed band at 186x213, and the
   * crossing's accent marks stay legible.
   *
   * The vertical placement is unchanged from A1 (scy 653 -> 653), so the
   * character's y projection is inherited across the cut (G1: 「A1 と A2
   * に同じ対象を出す場合、実投影を含む形状・位置・変換・速度を継承する」).
   */
  /**
   * The pan's target, solved through the camera: the crossing lands on
   * screen x=725, so the WHOLE cluster (the vertical and the two
   * horizontals it crosses, ~490px on the output) sits inside the
   * stage instead of running off the frame's right edge (the projection
   * maps comp x to screen x at 1.407x at the character's depth —
   * tools/probe/probe-a2-camera.ts).
   */
  SC1: [800, 653] as [number, number],
  Z0: 1.0,
  Z1: 1.0,
  /**
   * The settle zoom is gone. It used to tighten the frame onto the
   * crossing for the comparison hold — which is what produced the
   * isolated plus sign — and it also contradicted the hold's own rule
   * that the field must be still while the comparison is read. The hold
   * is now carried by the strokes separating (the residual separation
   * keeps creeping), not by the camera.
   */
  ZS: 1.0,
  /** The cluster is the subject, so the settle drift is vertical only:
   *  a horizontal drift would walk the cluster into the frame edge. */
  DRIFT_IN: [0, 18] as [number, number],
  /** How far the group travels as it leaves, so the departure is seen. */
  DRIFT_UP: 260,
  // ---- jolt & settle (replaces peel cascade) ----
  /** Simultaneous attack window (rel s) — the original's instant hit. */
  JOLT_ATTACK: [0.2, 0.42] as [number, number],
  /** Long settle tail end (rel s) — strokes are assembled by then. */
  JOLT_TAIL_END: 1.45,
  /** Crossing trio residual separation held through the proof beat. */
  CROSS_RESID: 0.55,
  /**
   * The separation keeps GROWING through the proof beat instead of
   * being held flat. It used to be a constant for 0.55s, which froze the
   * whole frame for that span: the 3.25s and 3.50s samples were the
   * same picture (SSIM 0.99985) and the panel read as a dead beat
   * (r6 review). The trio now keeps resolving slowly while it is held.
   */
  CROSS_RESID_MAX: 1.45,
  CROSS_RESID_HOLD: [1.05, 2.05] as [number, number],
  /** the release runs past the scene fade, so the strokes do not snap
   *  back together while they are fading out */
  CROSS_RESID_OUT: [1.9, 2.15] as [number, number],
  /** Per-stroke peak excursion, comp-space px (dumped keys, measured). */
  JOLT_D: {
    STROKE_016_runs4: [0.0, 51.4],
    STROKE_017_runs4: [45.6, 0.0],
    STROKE_015_runs4: [-35.4, 2.6],
    STROKE_014_runs4: [-9.6, 20.8],
    STROKE_011_runs4: [0.4, -19.5],
    "Ae_Restro merged shape 3": [-13.2, -2.9],
    STROKE_010_runs4: [46.9, 0.0],
    STROKE_007_runs4: [-67.3, 0.0],
    STROKE_004_runs4: [48.9, 0.0],
    STROKE_005_runs4: [-21.9, -4.3],
    "Ae_Restro merged shape 2": [8.2, -62.4],
    STROKE_003_runs4: [-78.8, 0.0],
    STROKE_006_runs6: [-0.4, 0.7],
    STROKE_002_runs6: [28.6, -15.8],
    STROKE_000_runs4: [0.0, 37.6],
    STROKE_001_runs5: [-25.5, -7.1],
  } as Record<string, [number, number]>,
  /** Per-stroke peak rotation (deg, dumped RotZ keys ~ screen rotZ). */
  JOLT_ROT: {
    STROKE_015_runs4: -8,
    STROKE_014_runs4: 11,
    STROKE_011_runs4: -22,
    "Ae_Restro merged shape 3": 27,
    STROKE_005_runs4: 18,
    "Ae_Restro merged shape 2": 3,
    STROKE_006_runs6: -10,
    STROKE_002_runs6: -38,
    STROKE_001_runs5: -19,
  } as Record<string, number>,
  // r16: the left-column guarantee is STRUCTURAL, not per-stroke.
  // The A2 hero is clipped at the stage's left edge (STAGE_MIN_X=480)
  // by the scene, so nothing can paint into the confirmed left column
  // (x<460). The former per-stroke SAFE_LEFT floor is gone: with the
  // field framed on the crossing cluster, most of the character sits
  // off-frame left, and a floor would drag those strokes back INTO
  // the stage.
  //
  /** 元輪郭 (original outline) correspondence zone in MASTER comp units:
   *  only ghost contour paths whose ring bbox intersects this rect
   *  survive. The whole-char outline rendered as one field read as a
   *  gray wash (wu-a-r8 FAIL); the proof only needs the 元輪郭 around
   *  the two measured crossings — and the tighter zone keeps the ghost
   *  inside the crossing neighbourhood it belongs to. */
  ghostZone: { x0: 990, y0: 520, x1: 1140, y1: 790 } as {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  },
  // ---- envelopes (rel seconds) ----
  SETTLE_IN: [1.8, 2.1] as [number, number],
  ZOOM_PUSH: [0.0, 0.78] as [number, number],
  DRIFT_IN_T: [0.15, 0.5] as [number, number],
  DRIFT_UP_T: [1.68, 2.26] as [number, number],
  /**
   * r38: the INFERENCE beat — the beat the scene actually exists for.
   *
   * SPEC §5 A2: the scene has to show why recovering the HIDDEN shape
   * of a stroke matters, not that a plus sign can be pulled apart. The
   * inference therefore arrives BEFORE the separation: the vertical's
   * concealed continuation — the stretch that lies under the two
   * horizontals and that nobody can see — is drawn as a dashed line
   * first, and only afterwards do the strokes separate and the
   * inference becomes solid ink. An inference that appears after the
   * answer is a caption, not an inference.
   */
  INFER_BEAT: [0.35, 0.85] as [number, number],
  /**
   * The exit fade, at the END of the departure.
   *
   * It used to run 1.85-1.97, which is before the settle (1.92-2.24) and
   * the drift up (1.95-2.29) - so the scene was fully transparent before
   * the movement that was meant to hand over to scene B had moved at all,
   * and the designed hand-off never rendered. The departure is carried by
   * the motion; the fade only closes what is left of it.
   *
   * r17: the fade now ends at rel 2.05 (abs ~3.93s), just before scene
   * B's content ramp begins (3.95s). The old window ran to 2.167, so
   * the outgoing 解 and the incoming 筆 were both partially transparent
   * over the same screen region for ~90ms and read as one muddy
   * silhouette; ending earlier still (1.95) opened a ~0.15s empty-stage
   * beat (stage luma spike measured on pv-r17). The drift-up still
   * carries the departure; its last fraction travels under the fade's
   * tail, which is what a hand-off looks like.
   *
   * r29: the fade now runs 1.92-2.05 (abs 3.795-3.925) — it CLOSES the
   * departure instead of carrying it. The drift-up (1.78-2.12) carries
   * the crossing out of frame; the fade only takes away what is left.
   * The old window carried the fade, which left the stage at ~30% for
   * a beat while nothing else was there — a washed-out, near-empty
   * frame that the blind review of r28 read as "the fade is doing the
   * transition instead of the animation, and it produces a dead frame",
   * and the blind review of r29 saw "the entire right stage is empty"
   * at 3.75s. The A3 bridge now rises through the same window
   * (3.80-4.00) and is gone before the 筆 arrives at 4.02.
   */
  SCENE_FADE: [1.98, 2.18] as [number, number],
} as const;

export interface A2StrokeGeom {
  name: string;
  /** Comp-space bbox [minX,minY,maxX,maxY] at poseT. */
  bbox: [number, number, number, number];
  /** Comp-space centroid. */
  center: [number, number];
  /** Comp-space polygon vertices (rest pose). */
  points: Array<[number, number]>;
}

export interface A2Field {
  zoom: number;
  scx: number;
  scy: number;
  /** Whole-scene opacity (comparison-hold fade into the A3 bridge). */
  opacity: number;
}

export interface A2Choreo {
  /** rel = comp seconds - SCENE_A2.t0 */
  fieldAt: (rel: number) => A2Field;
  /** Ordered stroke names (cross trio first, then L->R). */
  order: string[];
  /** Jolt attack onset (rel s) per stroke name — near-simultaneous. */
  selOf: (name: string) => number;
  /** Jolt envelope p in [0,1] for a stroke at rel (attack->peak->settle). */
  peelP: (name: string, rel: number) => number;
  /** Peak excursion translate (jolt=1) in comp px. */
  peelDelta: (name: string) => [number, number];
  /** Actual per-frame comp-space translate incl. left-column floor. */
  strokeDelta: (name: string, rel: number) => [number, number];
  /** Per-frame rotation about the stroke centroid (deg, dumped RotZ). */
  strokeRot: (name: string, rel: number) => number;
  /** comp-space rest point -> jolt-transformed comp-space point
   *  (rotate about centroid, then translate incl. left-column floor). */
  strokePoint: (name: string, p: [number, number], rel: number) => [number, number];
  /** comp-space point -> screen px under the current field. */
  toScreen: (p: [number, number], field: A2Field) => [number, number];
}

/**
 * Build the A2 choreography context from measured rest-pose stroke
 * geometry (compStrokes("master", { indices: SCENE_A2.layerIndexRange,
 * poseT: SCENE_A2.poseT })). Pure function of geometry + spec — identical
 * results in Remotion, verification, figures, and the raster prototype.
 */
export function createA2Choreo(strokes: A2StrokeGeom[]): A2Choreo {
  const S = SCENE_A2;
  const byName = new Map(strokes.map((s) => [s.name, s]));
  const crossSet = new Set<string>(S.crossNames);

  // Presentation order: crossing trio first (proof beat), then L->R.
  const others = strokes
    .filter((s) => !crossSet.has(s.name))
    .sort((a, b) => a.center[0] - b.center[0]);
  const orderItems = [
    ...S.crossOrder.map((n) => byName.get(n)).filter((s): s is A2StrokeGeom => !!s),
    ...others,
  ];
  const order = orderItems.map((s) => s.name);
  // The take-apart is one event, but not one instant: the rank offset is
  // wide enough to read as a lead-lag across the character (G2) instead of
  // a simultaneous twitch. r31 widened it from +-0.015s to +-0.08s; the whole
  // attack still lands inside JOLT_ATTACK's window.
  const selOfMap = new Map<string, number>();
  orderItems.forEach((item, k) => {
    selOfMap.set(item.name, S.JOLT_ATTACK[0] + (k / Math.max(order.length - 1, 1) - 0.5) * 0.16);
  });

  const geomOf = (name: string): A2StrokeGeom => {
    const g = byName.get(name);
    if (!g) throw new Error(`A2 stroke not in geometry set: ${name}`);
    return g;
  };

  /** Jolt envelope: fast attack -> 1, long ease-out settle -> 0.
   *  Crossing trio additionally holds CROSS_RESID through the proof beat. */
  const joltEnv = (name: string, rel: number): number => {
    const sel = selOfMap.get(name) ?? S.JOLT_ATTACK[0];
    const attack = easeOutCubic(seg(rel, sel, sel + (S.JOLT_ATTACK[1] - S.JOLT_ATTACK[0])));
    const settle = 1 - easeOutCubic(seg(rel, S.JOLT_ATTACK[1], S.JOLT_TAIL_END));
    let env = attack * settle;
    if (crossSet.has(name)) {
      const residIn = seg(rel, S.CROSS_RESID_HOLD[0] - 0.15, S.CROSS_RESID_HOLD[0]);
      const residOut = 1 - easeInOutCubic(seg(rel, S.CROSS_RESID_OUT[0], S.CROSS_RESID_OUT[1]));
      // the separation keeps growing through the hold: the proof beat is
      // a live "resolving" frame, not a frozen one
      const creep = seg(rel, S.CROSS_RESID_HOLD[0], S.CROSS_RESID_OUT[0]);
      const resid =
        S.CROSS_RESID + (S.CROSS_RESID_MAX - S.CROSS_RESID) * creep;
      env = Math.max(env, resid * residIn * residOut);
    }
    return env;
  };

  const fieldAt = (rel: number): A2Field => {
    const driftIn = seg(rel, S.DRIFT_IN_T[0], S.DRIFT_IN_T[1]);
    const driftUp = easeInOutCubic(seg(rel, S.DRIFT_UP_T[0], S.DRIFT_UP_T[1]));
    const settleK = easeInOutCubic(seg(rel, S.SETTLE_IN[0], S.SETTLE_IN[1]));
    const push = easeInOutCubic(seg(rel, S.ZOOM_PUSH[0], S.ZOOM_PUSH[1]));
    const zoom = (S.Z0 + (S.Z1 - S.Z0) * push) * (1 - settleK) + S.ZS * settleK;
    const scx =
      S.SC0[0] + (S.SC1[0] - S.SC0[0]) * push + S.DRIFT_IN[0] * driftIn;
    const scy =
      S.SC0[1] + (S.SC1[1] - S.SC0[1]) * push + S.DRIFT_IN[1] * driftIn -
      S.DRIFT_UP * driftUp;
    const opacity = 1 - easeInOutCubic(seg(rel, S.SCENE_FADE[0], S.SCENE_FADE[1]));
    return { zoom, scx, scy, opacity };
  };

  const peelDelta = (name: string): [number, number] => {
    const d = S.JOLT_D[name];
    if (d) return d;
    return [0, 0];
  };

  const strokeDelta = (name: string, rel: number): [number, number] => {
    const env = joltEnv(name, rel);
    const [fx, fy] = peelDelta(name);
    // No left-column floor here (see SCENE_A2): the scene clips the hero
    // at the stage's left edge, and the cluster framing deliberately
    // parks the rest of the character off-frame left.
    return [fx * env, fy * env];
  };

  const strokeRot = (name: string, rel: number): number => {
    const env = joltEnv(name, rel);
    return (S.JOLT_ROT[name] ?? 0) * env;
  };

  const strokePoint = (name: string, p: [number, number], rel: number): [number, number] => {
    const [dx, dy] = strokeDelta(name, rel);
    const rot = strokeRot(name, rel);
    const { center } = geomOf(name);
    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const rx = p[0] - center[0], ry = p[1] - center[1];
    return [center[0] + rx * cos - ry * sin + dx, center[1] + rx * sin + ry * cos + dy];
  };

  const peelP = (name: string, rel: number): number => joltEnv(name, rel);

  const toScreen = (p: [number, number], field: A2Field): [number, number] => [
    (p[0] - S.ZC[0]) * field.zoom + field.scx,
    (p[1] - S.ZC[1]) * field.zoom + field.scy,
  ];

  return {
    fieldAt,
    order,
    selOf: (name) => selOfMap.get(name) ?? S.JOLT_ATTACK[0],
    peelP,
    peelDelta,
    strokeDelta,
    strokeRot,
    strokePoint,
    toScreen,
  };
}

// ---------------------------------------------------------------------------
// Scene B Accordion & FUDE Step-4 Release Design Spec (f101..f191)
//
// CONSUMER MAP (do not "re-unify" blindly — several fields are
// reference-only by deliberate review decision):
//   - stepTimes        -> PRODUCTION: SceneB.tsx STEP_T (mirrors
//                         05-master.ts STEP_REVEAL & P19..22 keys).
//   - evalSceneBActiveStep -> verification sweep (verify-local-motion
//                         accordion rig). The rig models the ORIGINAL
//                         AEP's accordion tab UI; production replaced it
//                         with an editorial ruled index (wu-b r19/r20 —
//                         boxed tab chrome was rejected as "Web UI").
//   - fudeRelease*/evalFudeStep4ReleaseU -> FIGURES ONLY: the easeOut
//                         window is the 06-PV glyph / Baseline reference
//                         comp's expression, used by motion-fude-onion.
//                         SceneB renders the checkpoint comps' real
//                         layers with its own reviewed staggered
//                         draw-on (blue-lead traceability beats), which
//                         intentionally does NOT copy that window.
//   - lens*            -> REFERENCE: original-AEP lens constants for the
//                         rig/figures. SceneB's lens was redesigned in
//                         wu-b-v20 (content-derived focal on the inferred
//                         bbox, LENS_IR/LENS constants inline).
// ---------------------------------------------------------------------------
export const SCENE_B_DESIGN = {
  fps: 24,
  windowStart: 101 / 24, // 4.2083s
  windowEnd: 191 / 24, // 7.9583s
  /** Comp-time step boundaries matching 05-master.ts STEP_REVEAL & P19..22 keys */
  // The step boundaries answer the track: step 1 lands on the first
  // burst at 4.455s, the later steps run through the thinning texture
  // between it and the gallery's entry at 8.040s.
  stepTimes: [4.455, 5.05, 5.9, 6.8] as const,
  tabTransitionDur: 0.22,
  /** Direct AE expression window from 06-PV glyph / Baseline: easeOut(time, 7.142, 7.611, 0, 1) */
  fudeReleaseStart: 7.142,
  fudeReleaseEnd: 7.611,
  fudeReleaseMilestones: [7.142, 7.2, 7.35, 7.611] as const,
  /** Lens active range: peaks on Step 3 (vertex inference) and docks cleanly through Step 4 */
  lensFadeIn: [4.95, 5.15] as const,
  lensFocalPoint: [757, 422] as [number, number],
  lensDisplayCenter: [660, 810] as [number, number],
  lensSourceDiameter: 140,
  lensZoom: 3.0,
};

/** Evaluate continuous accordion `activeStep ∈ [0..3]` at comp time `t`. */
export function evalSceneBActiveStep(t: number): number {
  const ts = SCENE_B_DESIGN.stepTimes;
  const dur = SCENE_B_DESIGN.tabTransitionDur;
  let s = 0;
  for (let k = 1; k < ts.length; k++) {
    if (t >= ts[k]) {
      const u = Math.min(1, (t - ts[k]) / dur);
      s += easeOutCubic(u);
    }
  }
  return s;
}

/** Exact AE easeOut(u) approximation matching Baseline / 06-PV glyph separation curve. */
export function evalFudeStep4ReleaseU(t: number): number {
  const { fudeReleaseStart: a, fudeReleaseEnd: b } = SCENE_B_DESIGN;
  if (t <= a) return 0;
  if (t >= b) return 1;
  const u = (t - a) / (b - a);
  return 1 - Math.pow(1 - u, 3);
}

// ---------------------------------------------------------------------------
// Scene C 3-Layer Showreel Timing Spec (f191..f281 = 3.75s)
// ---------------------------------------------------------------------------
export const SCENE_C_DESIGN = {
  fps: 24,
  windowStart: 191 / 24, // 7.9583s
  windowEnd: 281 / 24, // 11.7083s
  /** Three works, crisp 4-frame (0.167s) snap scrolls so each cell holds ~1.08s steady */
  snapDur: 4 / 24,
  snap1Time: 191 / 24 + 1.25, // 9.208s: Work 0 -> Work 1
  snap2Time: 191 / 24 + 2.5, // 10.458s: Work 1 -> Work 2
};

export function evalSceneCStrip(t: number): { stripIndex: number; stripVelocity: number; cellPhase: [number, number, number] } {
  const { windowStart, windowEnd, snapDur, snap1Time, snap2Time } = SCENE_C_DESIGN;
  let stripIndex = 0;
  let stripVelocity = 0;
  if (t >= snap1Time && t < snap1Time + snapDur) {
    const u = (t - snap1Time) / snapDur;
    stripIndex = easeInOutCubic(u);
    stripVelocity = Math.sin(Math.PI * u) * 1.5;
  } else if (t >= snap1Time + snapDur && t < snap2Time) {
    stripIndex = 1;
  } else if (t >= snap2Time && t < snap2Time + snapDur) {
    const u = (t - snap2Time) / snapDur;
    stripIndex = 1 + easeInOutCubic(u);
    stripVelocity = Math.sin(Math.PI * u) * 1.5;
  } else if (t >= snap2Time + snapDur) {
    stripIndex = 2;
  }

  const clampP = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / Math.max(0.01, b - a)));
  const cellPhase: [number, number, number] = [
    clampP(windowStart, snap1Time),
    clampP(snap1Time + snapDur, snap2Time),
    clampP(snap2Time + snapDur, windowEnd),
  ];
  return { stripIndex, stripVelocity, cellPhase };
}
