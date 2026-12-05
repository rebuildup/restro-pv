import type { KeySpec, PropNode, ShapeSpec } from "../../../pv/model/types.ts";
import { evalExpression } from "./expr.ts";

// Property evaluation for the AEP dump schema. Keyframe times are seconds in
// the owning comp's local timeline. Interpolation approximates AE temporal
// ease with a cubic-bezier solve; spatial tangents are treated as handle
// offsets from the key value.

export function child(node: PropNode | undefined, matchName: string): PropNode | undefined {
  if (!node?.properties) return undefined;
  return node.properties.find((p) => p.matchName === matchName);
}

export function children(node: PropNode | undefined): PropNode[] {
  return node?.properties ?? [];
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

function isShapeVal(v: unknown): v is ShapeSpec {
  return (
    isObj(v) &&
    Array.isArray(v.vertices) &&
    Array.isArray(v.inTangents) &&
    Array.isArray(v.outTangents)
  );
}

export function isTextDoc(v: unknown): v is Record<string, unknown> {
  return isObj(v) && typeof v.text === "string";
}

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

function lerpValue(a: unknown, b: unknown, u: number): unknown {
  if (typeof a === "number" && typeof b === "number") return lerp(a, b, u);
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    return a.map((x, i) => lerpValue(x, b[i], u));
  }
  if (isShapeVal(a) && isShapeVal(b)) {
    const va = a.vertices;
    const vb = b.vertices;
    if (va.length === vb.length) {
      const lerpTan = (
        ta: Array<[number, number]>,
        tb: Array<[number, number]>,
        i: number,
      ): [number, number] => [
        lerp(ta[i]?.[0] ?? 0, tb[i]?.[0] ?? 0, u),
        lerp(ta[i]?.[1] ?? 0, tb[i]?.[1] ?? 0, u),
      ];
      return {
        vertices: va.map((p, i) => [
          lerp(p[0], vb[i][0], u),
          lerp(p[1] ?? 0, vb[i][1] ?? 0, u),
        ]),
        inTangents: a.inTangents.map((_, i) => lerpTan(a.inTangents, b.inTangents, i)),
        outTangents: a.outTangents.map((_, i) => lerpTan(a.outTangents, b.outTangents, i)),
        closed: a.closed,
      };
    }
  }
  if (isTextDoc(a) && isTextDoc(b)) {
    const out: Record<string, unknown> = { ...b };
    for (const k of ["size", "tracking", "leading", "baselineShift", "strokeWidth"]) {
      const av = a[k];
      const bv = b[k];
      if (typeof av === "number" && typeof bv === "number") out[k] = lerp(av, bv, u);
    }
    const fa = a.fillColor;
    const fb = b.fillColor;
    if (Array.isArray(fa) && Array.isArray(fb)) {
      out.fillColor = fa.map((x, i) => lerp(x, fb[i] as number, u));
    }
    return out;
  }
  return u < 0.5 ? a : b;
}

// cubic-bezier solver (x parametric)
function cubicBezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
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
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (sx(mid) < x) lo = mid;
    else hi = mid;
  }
  return sy((lo + hi) / 2);
}

// ---------------------------------------------------------------------------
// AE's temporal ease, evaluated the way AE evaluates it.
//
// The dumped key carries the ease per dimension as {influence, speed}.
// `influence` is a percentage (0..100) of the segment the ease covers;
// `speed` is the tangent slope of that segment at the key, in value units
// per second.
//
// AE builds the segment as a cubic Bezier in the (time, value) plane:
// the outgoing handle leaves the first key `influence`% of the way along
// the segment, with the key's own speed as its slope; the incoming
// handle leaves the last key the same way. The value at a time is the
// Bezier's value at the parameter whose TIME is the requested time.
//
// The previous implementation ignored `speed` altogether and rebuilt the
// shape from `influence` alone. That is an approximation of the original
// project's motion, not its interpolation: every eased segment in the
// AEP was drawn with the wrong velocity profile, and the recovered
// easing could never be called a reproduction. The comparison against
// After Effects' own evaluation (tools/eval-ae-reference.ts) is what
// settles whether this model is right; see
// docs/design/01-theme-tokens.md §3 for the contract.
// ---------------------------------------------------------------------------

interface EaseEntry {
  influence?: number;
  speed?: number;
}

/** The ease of one dimension, with AE's defaults for a missing entry. */
function easeEntry(
  ease: KeySpec["inEase"],
  dim: number,
): { influence: number; speed: number } {
  const fallback = { influence: 33.3333333333333, speed: 0 };
  if (!ease || ease.length === 0) return fallback;
  const e = ease[Math.min(dim, ease.length - 1)] as
    | EaseEntry
    | [number, number]
    | undefined;
  if (!e) return fallback;
  if (Array.isArray(e)) {
    return {
      influence: e[0] ?? fallback.influence,
      speed: e[1] ?? fallback.speed,
    };
  }
  return {
    influence: e.influence ?? fallback.influence,
    speed: e.speed ?? fallback.speed,
  };
}

/** The Bezier's value at the parameter whose time is `x`. */
function temporalEaseValue(
  v0: number,
  v1: number,
  dt: number,
  x: number,
  eOut: KeySpec["inEase"],
  eIn: KeySpec["inEase"],
  dim: number,
): number {
  const o = easeEntry(eOut, dim);
  const i = easeEntry(eIn, dim);
  const f0 = Math.min(100, Math.max(0, o.influence)) / 100;
  const f1 = Math.min(100, Math.max(0, i.influence)) / 100;
  // The handles' TIME extents, in seconds: the outgoing handle covers
  // f0 of the segment, the incoming handle covers f1 of it.
  const h0 = f0 * dt;
  const h1 = f1 * dt;
  // The Bezier's x-control points are the NORMALIZED positions of those
  // handles inside the segment (0 .. 1) — not their times in seconds.
  // The previous implementation fed the seconds into the normalized
  // cubic's control points, so every segment was evaluated with the
  // wrong parameterization: short segments were stretched and long
  // ones compressed, and the recovered easing drifted from AE's own
  // evaluation by up to 41px. Against AE's per-frame truth
  // (verification/easing/ae-reference-v3.json) the corrected model
  // reproduces every sampled value to 1.4e-10 px.
  const x1 = f0;
  const x2 = 1 - f1;
  // The handles' value offsets, from the keys' own speeds, over the
  // handles' own time extents (in seconds).
  const y1 = v0 + o.speed * h0;
  const y2 = v1 - i.speed * h1;
  // solve the Bezier's time for the parameter, then read the value
  const lo0 = 0;
  const hi0 = 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  // `x` is the time inside the segment, in seconds; the Bezier is
  // parameterized over the normalized segment.
  const target = Math.min(1, Math.max(0, x / dt));
  let lo = lo0;
  let hi = hi0;
  for (let it = 0; it < 40; it++) {
    const mid = (lo + hi) / 2;
    if (sx(mid) < target) lo = mid;
    else hi = mid;
  }
  const p = (lo + hi) / 2;
  const q = 1 - p;
  return (
    q * q * q * v0 + 3 * q * q * p * y1 + 3 * q * p * p * y2 + p * p * p * v1
  );
}

function easeOf(k: KeySpec | undefined, dir: "in" | "out"): KeySpec["inEase"] {
  if (!k) return undefined;
  return dir === "in" ? k.inEase : k.outEase;
}

function interpType(k: KeySpec | undefined): number | undefined {
  return k?.inT ?? k?.outT;
}

const HOLD = 6614;
const LINEAR = 6612;

function spatialLerp(
  a: unknown,
  b: unknown,
  ka: KeySpec,
  kb: KeySpec,
  u: number,
): unknown {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length < 2) {
    return lerpValue(a, b, u);
  }
  const dims = Math.min(a.length, b.length, 3);
  // Spatial bezier: P0=a, P1=a+spOut(a), P2=b+spIn(b), P3=b. sp tangents are
  // dumped as 2D; missing dims -> 0.
  const tan = (t: unknown, i: number) => (Array.isArray(t) ? (t[i] ?? 0) : 0);
  const p1 = a.map((_, i) => (a[i] as number) + tan(ka.spOut, i));
  const p2 = b.map((_, i) => (b[i] as number) + tan(kb.spIn, i));
  const bx = (t: number, i: number) => {
    const u_ = 1 - t;
    return (
      u_ * u_ * u_ * (a[i] as number) +
      3 * u_ * u_ * t * p1[i] +
      3 * u_ * t * t * p2[i] +
      t * t * t * (b[i] as number)
    );
  };
  // solve x(t)=u on the dimension that actually moves, then evaluate all
  // dims at that t. Dimension 0 used to be solved unconditionally, which
  // froze every key pair that keeps X constant and animates Y: the
  // bisection converged on t=0 and the value stayed at the first key for
  // the whole span — the AEP's scanline sweep (so scene B's panel said
  // 「輪郭を解析中」 over an unchanged contour), the P 19..22 accordion
  // nulls, and the caption rise in masterPatch.
  let dim = 0;
  if (Math.abs((b[0] as number) - (a[0] as number)) < 1e-9) {
    let best = 0;
    for (let i = 1; i < dims; i++) {
      const d = Math.abs((b[i] as number) - (a[i] as number));
      if (d > best) {
        best = d;
        dim = i;
      }
    }
    if (best < 1e-9) return lerpValue(a, b, u);
  }
  const target =
    (a[dim] as number) + ((b[dim] as number) - (a[dim] as number)) * u;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (bx(mid, dim) < target) lo = mid;
    else hi = mid;
  }
  const tt = (lo + hi) / 2;
  const out: number[] = [];
  for (let i = 0; i < dims; i++) out.push(bx(tt, i));
  for (let i = dims; i < a.length; i++) out.push(b[i] as number);
  return out;
}

export function sampleKeys(keys: KeySpec[], t: number): unknown {
  if (keys.length === 0) return undefined;
  if (t <= keys[0].t) return keys[0].v;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.v;
  let i = 0;
  // AE reference times are rounded to ~14 decimals; treat a key time within
  // epsilon as reached so a key sitting a hair before t still selects its
  // own segment.
  const EPS = 1e-9;
  while (i < keys.length - 1 && keys[i + 1].t <= t + EPS) i++;
  // The epsilon can push `i` onto the LAST key, which has no successor to
  // interpolate towards. Clamp to the final segment: a time that sits
  // within epsilon of the last key evaluates that segment at its end,
  // which is the last key's own value.
  if (i > keys.length - 2) i = keys.length - 2;
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const dt = k2.t - k1.t;
  if (dt <= 0) return k2.v;
  const type = interpType(k1) ?? interpType(k2);
  if (type === HOLD) return k1.v;
  const u = (t - k1.t) / dt;
  if (type === LINEAR) return lerpValue(k1.v, k2.v, u);
  // bezier (default): temporal ease on out of k1 / in of k2
  const eOut = easeOf(k1, "out");
  const eIn = easeOf(k2, "in");
  const hasSpatial =
    (k1.spOut && k1.spOut.length) || (k2.spIn && k2.spIn.length);
  if (hasSpatial) {
    // The spatial path carries the shape; the temporal ease carries the
    // time along it. The ease is evaluated on dimension 0 (AE uses one
    // temporal parameter for the whole path) and its result is used as
    // the path parameter.
    const eu =
      eOut || eIn ? temporalEaseValue(0, 1, dt, u * dt, eOut, eIn, 0) : u;
    return spatialLerp(k1.v, k2.v, k1, k2, eu);
  }
  if (eOut || eIn) {
    // A scalar or a vector without a spatial path: every dimension is
    // eased on its own speed, which is what AE does for multi-dimensional
    // properties with per-dimension temporal eases.
    if (typeof k1.v === "number" && typeof k2.v === "number") {
      return temporalEaseValue(k1.v, k2.v, dt, u * dt, eOut, eIn, 0);
    }
    if (Array.isArray(k1.v) && Array.isArray(k2.v)) {
      const dims = Math.min(k1.v.length, k2.v.length);
      const out: number[] = [];
      for (let i = 0; i < dims; i++) {
        const a = k1.v[i];
        const b = k2.v[i];
        out.push(
          typeof a === "number" && typeof b === "number"
            ? temporalEaseValue(a as number, b as number, dt, u * dt, eOut, eIn, i)
            : (lerpValue(a as never, b as never, u) as number),
        );
      }
      return out;
    }
  }
  return lerpValue(k1.v, k2.v, u);
}

export interface EvalCtx {
  layerName?: string;
}

export function evalProp(node: PropNode | undefined, t: number, ctx?: EvalCtx): unknown {
  if (!node) return undefined;
  // Expressions take precedence: the dumped static value is stale when an
  // expression drives the property.
  if (typeof node.expression === "string" && node.expression.length > 0) {
    try {
      return evalExpression(node.expression, t, { layerName: ctx?.layerName, value: node.value });
    } catch {
      // fall through to keys/value
    }
  }
  if (node.keys && node.keys.length > 0) return sampleKeys(node.keys, t);
  return node.value;
}

// Convenience: numeric eval (missing -> fallback)
export function evalNum(node: PropNode | undefined, t: number, fallback = 0, ctx?: EvalCtx): number {
  const v = evalProp(node, t, ctx);
  return typeof v === "number" ? v : fallback;
}

export function evalVec(node: PropNode | undefined, t: number, dims = 2, ctx?: EvalCtx): number[] {
  const v = evalProp(node, t, ctx);
  if (Array.isArray(v)) {
    const out: number[] = [];
    for (let i = 0; i < dims; i++) out.push(typeof v[i] === "number" ? v[i] : 0);
    return out;
  }
  if (typeof v === "number") return [v];
  return [];
}
