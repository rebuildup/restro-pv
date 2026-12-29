#!/usr/bin/env bun
// Pixel-level consecutive-frame comparison between After Effects' own
// render and the port's CompView render of the SAME dumped comp.
//
//   bun tools/verify/easing/pixels.ts \
//     --ae-dir verification/easing/ae-frames --ae-glob "master-f*.png" \
//     --port-dir verification/easing/port-raw-master --port-glob "f*.png" \
//     --out verification/easing/pixel-parity-master.json
//
// Why pixels. AE 2027's property-evaluation API is broken in this
// environment (valueAtTime arity / divide-by-zero; comp.time+.value
// takes ~30 min per frame set — see verification/easing/probe*.txt),
// but comp RENDERING works. The owner's instruction for this proof:
// compare the rendered output frame by frame — position, contour,
// pose and velocity trajectories under the same conditions — and do
// NOT treat missing evaluated values or zero comparisons as a pass.
//
// Same conditions = same source AEP dump (pv/generated/* was dumped
// from legacy/pv-2dc99e1.aep, the same file AE rendered), same comp
// time per frame index, no layer filters on either side (the port
// side uses CompOnly raw=true; the AE side is the untouched comp).
// Resolution differs (AE saveFrameToPng at 50%, port at 100%), so the
// port frames are box-downscaled to the AE frame size before compare.
//
// Per frame we measure the ink mask (luma < 128) and compare:
//   * centroid position error (px at AE resolution)
//   * bounding-box edge errors (contour extent)
//   * projected contour distance (Hausdorff, drawing pixels)
//   * ink area ratio
//   * raw mask IoU, and IoU after centroid alignment (shape-only)
//   * second-moment orientation (pose)
// Across the sequence we compare per-frame centroid DELTAS (velocity):
// speed error and direction error between consecutive frames.
// Every frame pair is reported; misses are listed, never hidden.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const args = process.argv.slice(2);
const opt = (flag: string, dflt: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};
const aeDir = resolve(ROOT, opt("--ae-dir", "verification/easing/ae-frames"));
const aeGlob = opt("--ae-glob", "master-f*.png");
const portDir = resolve(ROOT, opt("--port-dir", "verification/easing/port-raw-master"));
const portGlob = opt("--port-glob", "f*.png");
const outPath = resolve(ROOT, opt("--out", "verification/easing/pixel-parity.json"));
const INK_LUMA = 128;
const nativeSet = opt("--native-set", "");
const nativeRanges = new Map([
  ["opening", [0, 53]],
  ["hero", [0, 35]],
  ["position", [160, 191]],
  ["ink", [160, 191]],
]);
const nativeRange = nativeRanges.get(nativeSet);
if (nativeSet && !nativeRange) throw new Error(`Unknown native set: ${nativeSet}`);

interface FrameStat {
  frame: number;
  w: number;
  h: number;
  ink: number;
  cx: number;
  cy: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  theta: number; // orientation deg, second moments
  aniso: number;
}

function loadGray(path: string): { data: Float64Array; w: number; h: number } {
  const png = PNG.sync.read(readFileSync(path));
  const { width: w, height: h, data } = png;
  const g = new Float64Array(w * h);
  // Alpha-aware: AE saveFrameToPng writes RGBA where untouched pixels are
  // transparent with RGB=0 — reading RGB alone counts the whole
  // transparent field as ink (the bunkai false-PASS). pngjs always
  // expands to RGBA, so detect real alpha by content: any alpha < 255
  // means the file carries transparency. Composite every pixel over
  // white, the same backing the AE isolates keep (White Solid 1), so
  // both sides measure the same effective picture.
  let hasAlpha = false;
  for (let i = 3; i < w * h * 4; i += 4) {
    if (data[i] !== 255) {
      hasAlpha = true;
      break;
    }
  }
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    let r = data[o],
      gg = data[o + 1],
      b = data[o + 2];
    if (hasAlpha) {
      const a = data[o + 3] / 255;
      r = r * a + 255 * (1 - a);
      gg = gg * a + 255 * (1 - a);
      b = b * a + 255 * (1 - a);
    }
    g[i] = 0.299 * r + 0.587 * gg + 0.114 * b;
  }
  if (nativeRange) {
    if (w !== DRAW_PX || h !== DRAW_PX) throw new Error(`Expected native 1080 square: ${path}`);
    // Check the visible image, not RGB under transparent AE pixels.
    if (!g.some((v) => v < INK_LUMA) || !g.some((v) => v >= 254)) {
      throw new Error(`Expected ink on a white field: ${path}`);
    }
  }
  return { data: g, w, h };
}

// Box-downscale by integer factor (port 1080 -> AE 540 => factor 2).
function downscale(src: Float64Array, w: number, h: number, f: number) {
  const W = Math.floor(w / f);
  const H = Math.floor(h / f);
  const out = new Float64Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let dy = 0; dy < f; dy++)
        for (let dx = 0; dx < f; dx++) s += src[(y * f + dy) * w + x * f + dx];
      out[y * W + x] = s / (f * f);
    }
  }
  return { data: out, w: W, h: H };
}

function inkStats(g: Float64Array, w: number, h: number, frame: number): FrameStat {
  let n = 0,
    sx = 0,
    sy = 0,
    minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  // first pass: centroid + bbox
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (g[y * w + x] < INK_LUMA) {
        n++;
        sx += x + 0.5;
        sy += y + 0.5;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const st: FrameStat = {
    frame,
    w,
    h,
    ink: n,
    cx: n ? sx / n : NaN,
    cy: n ? sy / n : NaN,
    minX: maxX < 0 ? NaN : minX,
    minY: maxY < 0 ? NaN : minY,
    maxX: maxX < 0 ? NaN : maxX,
    maxY: maxY < 0 ? NaN : maxY,
    theta: NaN,
    aniso: NaN,
  };
  if (!n) return st;
  // second pass: central moments -> orientation + anisotropy
  const cx = st.cx,
    cy = st.cy;
  let m20 = 0,
    m02 = 0,
    m11 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (g[y * w + x] < INK_LUMA) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy;
        m20 += dx * dx;
        m02 += dy * dy;
        m11 += dx * dy;
      }
    }
  }
  st.theta = (0.5 * Math.atan2(2 * m11, m20 - m02) * 180) / Math.PI;
  const tr = m20 + m02,
    det = Math.sqrt((m20 - m02) ** 2 + 4 * m11 * m11);
  const l1 = (tr + det) / 2,
    l2 = Math.max(1e-9, (tr - det) / 2);
  st.aniso = l2 / l1; // 0 = line-like, 1 = isotropic
  return st;
}

function sampleBilinear(g: Float64Array, w: number, h: number, x: number, y: number): number {
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(y)));
  const x1 = Math.max(0, Math.min(w - 1, x0 + 1));
  const y1 = Math.max(0, Math.min(h - 1, y0 + 1));
  const tx = Math.max(0, Math.min(1, x - x0));
  const ty = Math.max(0, Math.min(1, y - y0));
  const a = g[y0 * w + x0];
  const b = g[y0 * w + x1];
  const c = g[y1 * w + x0];
  const d = g[y1 * w + x1];
  return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty;
}

function resample(src: Float64Array, w: number, h: number, W: number, H: number): Float64Array {
  if (w === W && h === H) return src;
  const out = new Float64Array(W * H);
  for (let y = 0; y < H; y++) {
    const sy = ((y + 0.5) * h) / H - 0.5;
    for (let x = 0; x < W; x++) {
      const sx = ((x + 0.5) * w) / W - 0.5;
      out[y * W + x] = sampleBilinear(src, w, h, sx, sy);
    }
  }
  return out;
}

function upsample(src: Float64Array, w: number, h: number, factor: number) {
  return {
    data: resample(src, w, h, w * factor, h * factor),
    w: w * factor,
    h: h * factor,
  };
}

function contourMask(g: Float64Array, w: number, h: number): Uint8Array {
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) ink[i] = g[i] < INK_LUMA ? 1 : 0;
  const edge = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!ink[i]) continue;
      const border =
        x === 0 ||
        y === 0 ||
        x === w - 1 ||
        y === h - 1 ||
        !ink[i - 1] ||
        !ink[i + 1] ||
        !ink[i - w] ||
        !ink[i + w];
      if (border) edge[i] = 1;
    }
  }
  return edge;
}

// Exact Euclidean distance transform of a binary contour. Non-contour
// pixels start at +inf; the two-pass Felzenszwalb transform fills the rest.
function distanceTransform(edge: Uint8Array, w: number, h: number): Float64Array {
  const inf = 1e20;
  const f = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) f[i] = edge[i] ? 0 : inf;

  const dt1 = (src: Float64Array, n: number, out: Float64Array) => {
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    let k = 0;
    v[0] = 0;
    z[0] = -inf;
    z[1] = inf;
    for (let q = 1; q < n; q++) {
      let s = (src[q] + q * q - (src[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (src[q] + q * q - (src[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = inf;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      const d = q - v[k];
      out[q] = d * d + src[v[k]];
    }
  };

  const tmp = new Float64Array(Math.max(w, h));
  const col = new Float64Array(Math.max(w, h));
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) col[y] = f[y * w + x];
    dt1(col, h, tmp);
    for (let y = 0; y < h; y++) f[y * w + x] = tmp[y];
  }
  const row = new Float64Array(w);
  const rowOut = new Float64Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) row[x] = f[y * w + x];
    dt1(row, w, rowOut);
    for (let x = 0; x < w; x++) f[y * w + x] = Math.sqrt(rowOut[x]);
  }
  return f;
}

const CONTOUR_UPSAMPLE = 4;
const DRAW_PX = 1080;

function contourDistance(
  ae: Float64Array,
  port: Float64Array,
  w: number,
  h: number,
): {
  maxPx: number;
  p95Px: number;
  aeCount: number;
  portCount: number;
  maxAt: [number, number] | null;
  maxSide: "ae" | "port" | null;
} {
  const aeEdge = contourMask(ae, w, h);
  const portEdge = contourMask(port, w, h);
  // Most edges coincide. Resolve the nearest lattice neighbours exactly
  // and fall back to the full transform for any larger displacement.
  function distanceTo(edge: Uint8Array) {
    let dt: Float64Array | undefined;
    return (i: number) => {
      if (edge[i]) return 0;
      if (dt) return dt[i];
      const left = i % w > 0;
      const right = i % w < w - 1;
      if ((left && edge[i - 1]) || (right && edge[i + 1]) || edge[i - w] || edge[i + w]) return 1;
      if (
        (left && (edge[i - w - 1] || edge[i + w - 1])) ||
        (right && (edge[i - w + 1] || edge[i + w + 1]))
      )
        return Math.SQRT2;
      dt = distanceTransform(edge, w, h);
      return dt[i];
    };
  }
  const toPort = distanceTo(portEdge);
  const toAe = distanceTo(aeEdge);
  const samples: number[] = [];
  let aeCount = 0;
  let portCount = 0;
  let maxPx = 0;
  let maxAt: [number, number] | null = null;
  let maxSide: "ae" | "port" | null = null;
  for (let i = 0; i < w * h; i++) {
    if (aeEdge[i]) {
      aeCount++;
      const d = toPort(i);
      samples.push(d);
      if (d > maxPx) {
        maxPx = d;
        maxAt = [i % w, Math.floor(i / w)];
        maxSide = "ae";
      }
    }
    if (portEdge[i]) {
      portCount++;
      const d = toAe(i);
      samples.push(d);
      if (d > maxPx) {
        maxPx = d;
        maxAt = [i % w, Math.floor(i / w)];
        maxSide = "port";
      }
    }
  }
  samples.sort((a, b) => a - b);
  const p95Px = samples.length
    ? samples[Math.min(samples.length - 1, Math.floor(0.95 * samples.length))]
    : 0;
  return { maxPx, p95Px, aeCount, portCount, maxAt, maxSide };
}

// Contour is judged in 1080 drawing pixels. Binary luma-128 edges sit on
// integer pixels and cannot resolve the 0.5 px contract, so both rasters
// are brought to 1080, bilinear-upsampled 4x, then compared.
function contourDistanceDraw(
  ae: { data: Float64Array; w: number; h: number },
  port: { data: Float64Array; w: number; h: number },
): {
  maxComparePx: number;
  p95ComparePx: number;
  maxDrawPx: number;
  p95DrawPx: number;
  aeCount: number;
  portCount: number;
  drawScale: number;
  upsample: number;
  maxAtDrawPx: [number, number] | null;
  maxSide: "ae" | "port" | null;
} {
  const aeDraw = resample(ae.data, ae.w, ae.h, DRAW_PX, DRAW_PX);
  const portDraw = resample(port.data, port.w, port.h, DRAW_PX, DRAW_PX);
  const aeUp = upsample(aeDraw, DRAW_PX, DRAW_PX, CONTOUR_UPSAMPLE);
  const portUp = upsample(portDraw, DRAW_PX, DRAW_PX, CONTOUR_UPSAMPLE);
  const measured = contourDistance(aeUp.data, portUp.data, aeUp.w, aeUp.h);
  const toDraw = 1 / CONTOUR_UPSAMPLE;
  return {
    maxComparePx: measured.maxPx,
    p95ComparePx: measured.p95Px,
    maxDrawPx: measured.maxPx * toDraw,
    p95DrawPx: measured.p95Px * toDraw,
    aeCount: measured.aeCount,
    portCount: measured.portCount,
    drawScale: DRAW_PX / ae.w,
    upsample: CONTOUR_UPSAMPLE,
    maxAtDrawPx: measured.maxAt
      ? [measured.maxAt[0] / CONTOUR_UPSAMPLE, measured.maxAt[1] / CONTOUR_UPSAMPLE]
      : null,
    maxSide: measured.maxSide,
  };
}

function maskIoU(a: Float64Array, b: Float64Array, w: number, h: number, dx = 0, dy = 0): number {
  // shift b's mask by (dx,dy) px (rounded) before compare
  let inter = 0,
    union = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const av = a[y * w + x] < INK_LUMA;
      const bx = x - Math.round(dx),
        by = y - Math.round(dy);
      const bv = bx >= 0 && by >= 0 && bx < w && by < h && b[by * w + bx] < INK_LUMA;
      if (av && bv) inter++;
      if (av || bv) union++;
    }
  }
  return union ? inter / union : 1;
}

const frameNum = (name: string, re: RegExp) => {
  const m = name.match(re);
  if (m) return parseInt(m[1], 10);
  const tail = name.match(/(\d+)(?=\.png$)/i);
  return tail ? parseInt(tail[1], 10) : NaN;
};

// pair files by frame number
const globRe = (g: string) =>
  new RegExp("^" + g.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
const aeFiles = readdirSync(aeDir).filter((f) => globRe(aeGlob).test(f));
const portFiles = readdirSync(portDir).filter((f) => globRe(portGlob).test(f));
const aeRe = /f(\d+)/;
const portRe = /f(\d+)/;

const aeByFrame = new Map<number, string>();
for (const f of aeFiles) {
  const n = frameNum(f, aeRe);
  if (nativeRange && aeByFrame.has(n)) throw new Error(`Duplicate AE frame ${n}`);
  if (!Number.isNaN(n)) aeByFrame.set(n, join(aeDir, f));
}
const portByFrame = new Map<number, string>();
for (const f of portFiles) {
  const n = frameNum(f, portRe);
  if (nativeRange && portByFrame.has(n)) throw new Error(`Duplicate port frame ${n}`);
  if (!Number.isNaN(n)) portByFrame.set(n, join(portDir, f));
}

let frames = [...aeByFrame.keys()].filter((n) => portByFrame.has(n)).sort((a, b) => a - b);
// Optional frame-window restriction: used when part of the AE reference
// set is known non-comparable (e.g. master frames 36+ contain layer 11,
// whose comp expressions the port cannot evaluate and whose AE-side
// isolate render is blocked — those frames are reported, not compared).
const fMin = Number(opt("--frame-min", "-1"));
const fMax = Number(opt("--frame-max", "999999"));
if (fMin >= 0 || fMax < 999999) frames = frames.filter((n) => n >= fMin && n <= fMax);
if (nativeRange) {
  const [start, end] = nativeRange;
  const expected = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  if (nativeSet === "opening") expected.push(...Array.from({ length: 17 }, (_, i) => 82 + i));
  if (frames.length !== expected.length || frames.some((f, i) => f !== expected[i])) {
    throw new Error(`Expected every ${nativeSet} sample on both sides: ${expected.join(",")}`);
  }
}
if (!frames.length) {
  console.error("no overlapping frame numbers between AE and port sets");
  process.exit(1);
}

const rows: any[] = [];
const velErr: any[] = [];
const consecIoU: number[] = [];
const aeCentroidSteps: number[] = [];
let prevAeData: Float64Array | null = null;
let prevA: FrameStat | null = null,
  prevP: FrameStat | null = null,
  prevFrame = -2,
  prevComparable = false;

for (const fr of frames) {
  const ae = loadGray(aeByFrame.get(fr)!);
  const portRaw = loadGray(portByFrame.get(fr)!);
  const f = ae.w / portRaw.w;
  const port = f === 1 ? portRaw : downscale(portRaw.data, portRaw.w, portRaw.h, Math.round(1 / f));
  if (port.w !== ae.w || port.h !== ae.h) {
    rows.push({
      frame: fr,
      comparable: false,
      reason: "sizeMismatch",
      error: `size mismatch ae ${ae.w}x${ae.h} port ${port.w}x${port.h}`,
    });
    prevA = prevP = null;
    prevFrame = fr;
    prevComparable = false;
    continue;
  }
  const sa = inkStats(ae.data, ae.w, ae.h, fr);
  const sp = inkStats(port.data, port.w, port.h, fr);
  // A frame is comparable only when BOTH sides produced an ink mask.
  // aeInk=0/portInk>0 (or the reverse) is a real rendering mismatch and
  // must not be counted as a position/contour/velocity comparison; two
  // blank frames agree on emptiness but carry no motion to compare.
  const comparable = sa.ink > 0 && sp.ink > 0;
  const reason = comparable ? null : sa.ink === 0 && sp.ink === 0 ? "bothBlank" : "inkMismatch";
  const dCent = comparable ? Math.hypot(sa.cx - sp.cx, sa.cy - sp.cy) : null;
  const iou = maskIoU(ae.data, port.data, ae.w, ae.h);
  const iouAligned = comparable
    ? maskIoU(ae.data, port.data, ae.w, ae.h, sp.cx - sa.cx, sp.cy - sa.cy)
    : null;
  const dTheta = comparable ? Math.abs(((sa.theta - sp.theta + 90) % 180) - 90) : null;
  const contour = comparable ? contourDistanceDraw(ae, portRaw) : null;
  rows.push({
    frame: fr,
    comparable,
    reason,
    aeInk: sa.ink,
    portInk: sp.ink,
    aeCentroid: comparable ? [+sa.cx.toFixed(2), +sa.cy.toFixed(2)] : null,
    areaRatio: sa.ink ? sp.ink / sa.ink : null,
    dCentroidPx: dCent === null ? null : +dCent.toFixed(3),
    dThetaDeg: dTheta === null ? null : +dTheta.toFixed(2),
    bbox: {
      ae: [sa.minX, sa.minY, sa.maxX, sa.maxY],
      port: [sp.minX, sp.minY, sp.maxX, sp.maxY],
      edgeErr: comparable
        ? [
            +(sp.minX - sa.minX).toFixed(1),
            +(sp.minY - sa.minY).toFixed(1),
            +(sp.maxX - sa.maxX).toFixed(1),
            +(sp.maxY - sa.maxY).toFixed(1),
          ]
        : null,
    },
    iou: +iou.toFixed(4),
    iouCentroidAligned: iouAligned === null ? null : +iouAligned.toFixed(4),
    contour: contour
      ? {
          maxComparePx: +contour.maxComparePx.toFixed(3),
          p95ComparePx: +contour.p95ComparePx.toFixed(3),
          maxDrawPx: +contour.maxDrawPx.toFixed(3),
          p95DrawPx: +contour.p95DrawPx.toFixed(3),
          aeCount: contour.aeCount,
          portCount: contour.portCount,
          drawScale: contour.drawScale,
          upsample: contour.upsample,
          maxAtDrawPx: contour.maxAtDrawPx
            ? [+contour.maxAtDrawPx[0].toFixed(2), +contour.maxAtDrawPx[1].toFixed(2)]
            : null,
          maxSide: contour.maxSide,
        }
      : null,
  });
  // velocity: consecutive-frame centroid delta comparison
  if (comparable && prevComparable && prevA && prevP && prevFrame === fr - 1) {
    const va = { x: sa.cx - prevA.cx, y: sa.cy - prevA.cy };
    const vp = { x: sp.cx - prevP.cx, y: sp.cy - prevP.cy };
    const dv = Math.hypot(va.x - vp.x, va.y - vp.y);
    const saVal = Math.hypot(va.x, va.y),
      spVal = Math.hypot(vp.x, vp.y);
    velErr.push({
      frame: fr,
      aeVel: [+va.x.toFixed(2), +va.y.toFixed(2)],
      portVel: [+vp.x.toFixed(2), +vp.y.toFixed(2)],
      speedErr: +(spVal - saVal).toFixed(3),
      vecErrPx: +dv.toFixed(3),
    });
  }
  if (comparable && prevComparable && prevFrame === fr - 1 && prevAeData) {
    consecIoU.push(maskIoU(prevAeData, ae.data, ae.w, ae.h));
  }
  if (comparable && prevA && prevFrame === fr - 1) {
    aeCentroidSteps.push(Math.hypot(sa.cx - prevA.cx, sa.cy - prevA.cy));
  }
  prevAeData = comparable ? ae.data : null;
  prevA = comparable ? sa : null;
  prevP = comparable ? sp : null;
  prevFrame = fr;
  prevComparable = comparable;
}

const finite = rows.filter((r) => r.comparable === true && Number.isFinite(r.dCentroidPx));
const notCompared = rows.filter((r) => r.comparable !== true);
const blankAgreements = rows.filter((r) => r.reason === "bothBlank").length;
const inkMismatches = rows.filter((r) => r.reason === "inkMismatch").length;
const sizeMismatches = rows.filter((r) => r.reason === "sizeMismatch").length;
const quant = (xs: number[], q: number) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const dCents = finite.map((r) => r.dCentroidPx);
const ious = finite.map((r) => r.iou);
const iousA = finite.map((r) => r.iouCentroidAligned);
const vecErrs = velErr.map((v) => v.vecErrPx).filter(Number.isFinite);
const summary = {
  framesCompared: finite.length,
  framesRequested: frames.length,
  framesNotCompared: notCompared.length,
  blankAgreements,
  inkMismatchFrames: inkMismatches,
  sizeMismatchFrames: sizeMismatches,
  notComparedFrames: notCompared.map((r) => ({
    frame: r.frame,
    reason: r.reason ?? r.error ?? null,
    aeInk: r.aeInk ?? null,
    portInk: r.portInk ?? null,
  })),
  aeOnly: [...aeByFrame.keys()].filter((n) => !portByFrame.has(n) && n >= fMin && n <= fMax),
  portOnly: [...portByFrame.keys()].filter((n) => !aeByFrame.has(n) && n >= fMin && n <= fMax),
  centroidErrPx: {
    median: quant(dCents, 0.5),
    p90: quant(dCents, 0.9),
    max: dCents.length ? Math.max(...dCents) : null,
  },
  maskIoU: { median: quant(ious, 0.5), min: ious.length ? Math.min(...ious) : null },
  maskIoUAligned: { median: quant(iousA, 0.5), min: iousA.length ? Math.min(...iousA) : null },
  velocityVecErrPx: {
    pairs: velErr.length,
    median: quant(vecErrs, 0.5),
    p90: quant(vecErrs, 0.9),
    max: vecErrs.length ? Math.max(...vecErrs) : null,
  },
  contourDrawPx: {
    max: (() => {
      const xs = finite
        .map((r) => r.contour?.maxDrawPx)
        .filter((d): d is number => Number.isFinite(d));
      return xs.length ? Math.max(...xs) : null;
    })(),
    p95: (() => {
      const xs = finite
        .map((r) => r.contour?.p95DrawPx)
        .filter((d): d is number => Number.isFinite(d));
      return quant(xs, 0.95);
    })(),
  },
};

// Pass/fail verdict. The owner's rule: missing values and zero compared
// frames are failures, never passes. A set PASSES only when every
// requested frame pair was comparable (no ink/size mismatches, no
// one-sided frames), enough frames were compared, and the measured
// errors stay inside the pixel tolerances below (chosen against the
// AE-50% vs port-100% resolution gap; see verification/easing/README
// notes in verification/goal/README.md §6-E).
const TOL = {
  minFrames: Number(opt("--min-frames", "24")),
  // Aggregate gates (reported for context; the verdict is per-frame).
  maxCentroidMedPx: Number(opt("--max-centroid-med", "1.0")),
  maxCentroidP90Px: Number(opt("--max-centroid-p90", "2.5")),
  minIoUMedian: Number(opt("--min-iou-med", "0.85")),
  maxVelMedPx: Number(opt("--max-vel-med", "0.5")),
  maxVelP90Px: Number(opt("--max-vel-p90", "1.0")),
  // PER-FRAME gates — the owner's rule is a consecutive all-frame match,
  // not a median pass. EVERY comparable frame must satisfy these, and
  // every violation is listed. The values sit just above the measured
  // rasterizer noise floor of the AE-50% vs port-100% comparison
  // (hero isolate worst frame: centroid 1.71px, IoU 0.712, vel 1.42px,
  // areaRatio 0.995..1.005 — see verification/easing/pixel-parity-*.json).
  maxFrameCentroidPx: Number(opt("--max-frame-centroid", "2.5")),
  minFrameIoU: Number(opt("--min-frame-iou", "0.65")),
  minAreaRatio: Number(opt("--min-area-ratio", "0.9")),
  maxAreaRatio: Number(opt("--max-area-ratio", "1.1")),
  maxFrameThetaDeg: Number(opt("--max-frame-theta", "10")),
  maxFrameVelPx: Number(opt("--max-frame-vel", "2.5")),
  maxFrameEdgePx: Number(opt("--max-frame-edge", "25")),
  maxFrameContourDrawPx: Number(opt("--max-frame-contour", "0.5")),
  // A set where the AE side never moves is not easing evidence (e.g. a
  // comp whose stroke groups all end outside the comp's time range).
  // Motion is measured two ways because each misses a different motion
  // type: 1 - median consecutive-frame mask IoU catches rotation/scale/
  // deform motion that barely moves the ink centroid, while the mask is
  // nearly invariant for slow translation of a large glyph; the AE-side
  // consecutive centroid step (draw px) catches that translation. A set
  // passes the motion gate when EITHER measure shows real movement.
  // Pass --allow-static for comps that are legitimately static (the
  // parity claim is then "identical", not "easing reproduced").
  minMotion: Number(opt("--min-motion", "0.005")),
  minCentroidStepPx: Number(opt("--min-centroid-step", "0.5")),
  allowStatic: args.includes("--allow-static"),
};
const failures: string[] = [];
if (frames.length === 0) failures.push("no frame pairs found");
if (summary.framesCompared < TOL.minFrames)
  failures.push(`framesCompared ${summary.framesCompared} < minFrames ${TOL.minFrames}`);
if (inkMismatches > 0) failures.push(`${inkMismatches} inkMismatch frames`);
if (sizeMismatches > 0) failures.push(`${sizeMismatches} sizeMismatch frames`);
if (summary.aeOnly.length || summary.portOnly.length)
  failures.push(
    `one-sided frames aeOnly=${summary.aeOnly.length} portOnly=${summary.portOnly.length}`,
  );
const cMed = summary.centroidErrPx.median,
  cP90 = summary.centroidErrPx.p90;
const vMed = summary.velocityVecErrPx.median,
  vP90 = summary.velocityVecErrPx.p90;
if (cMed === null || cMed > TOL.maxCentroidMedPx)
  failures.push(`centroid median ${cMed} > ${TOL.maxCentroidMedPx}px`);
if (cP90 === null || cP90 > TOL.maxCentroidP90Px)
  failures.push(`centroid p90 ${cP90} > ${TOL.maxCentroidP90Px}px`);
if (summary.maskIoU.median === null || summary.maskIoU.median < TOL.minIoUMedian)
  failures.push(`maskIoU median ${summary.maskIoU.median} < ${TOL.minIoUMedian}`);
if (vMed !== null && vMed > TOL.maxVelMedPx)
  failures.push(`velocity median ${vMed} > ${TOL.maxVelMedPx}px`);
if (vP90 !== null && vP90 > TOL.maxVelP90Px)
  failures.push(`velocity p90 ${vP90} > ${TOL.maxVelP90Px}px`);
const motion = consecIoU.length ? 1 - (quant(consecIoU, 0.5) ?? 1) : 0;
const centroidTravel = {
  steps: aeCentroidSteps.length,
  median: quant(aeCentroidSteps, 0.5),
  p90: quant(aeCentroidSteps, 0.9),
  max: aeCentroidSteps.length ? Math.max(...aeCentroidSteps) : null,
};
const hasMotion = motion >= TOL.minMotion || (centroidTravel.max ?? 0) >= TOL.minCentroidStepPx;
if (!hasMotion && !TOL.allowStatic)
  failures.push(
    `ae frame-to-frame motion ${motion.toFixed(4)} < minMotion ${TOL.minMotion} and centroid travel max ${centroidTravel.max ?? 0}px < minCentroidStepPx ${TOL.minCentroidStepPx} (static set is not easing evidence)`,
  );

// ---- per-frame verdict: EVERY frame must match, never averaged --------
const frameFailures: any[] = [];
for (const r of finite) {
  const bad: string[] = [];
  if (r.dCentroidPx > TOL.maxFrameCentroidPx) bad.push(`centroid ${r.dCentroidPx}px`);
  if (r.iou < TOL.minFrameIoU) bad.push(`iou ${r.iou}`);
  if (r.areaRatio !== null && (r.areaRatio < TOL.minAreaRatio || r.areaRatio > TOL.maxAreaRatio))
    bad.push(`areaRatio ${r.areaRatio}`);
  if (r.dThetaDeg !== null && Math.abs(r.dThetaDeg) > TOL.maxFrameThetaDeg)
    bad.push(`theta ${r.dThetaDeg}deg`);
  if (r.bbox?.edgeErr) {
    const e = Math.max(...r.bbox.edgeErr.map(Math.abs));
    if (e > TOL.maxFrameEdgePx) bad.push(`bboxEdge ${e}px`);
  }
  if (r.contour && r.contour.maxDrawPx > TOL.maxFrameContourDrawPx)
    bad.push(`contour ${r.contour.maxDrawPx}px`);
  if (bad.length) frameFailures.push({ frame: r.frame, reasons: bad });
}
for (const v of velErr) {
  if (Number.isFinite(v.vecErrPx) && v.vecErrPx > TOL.maxFrameVelPx)
    frameFailures.push({ frame: v.frame, reasons: [`velocity ${v.vecErrPx}px`] });
}
frameFailures.sort((a, b) => a.frame - b.frame);
const frameFailureCount = frameFailures.length;
if (frameFailureCount > 0)
  failures.push(
    `${frameFailureCount} frames exceed per-frame tolerances (first: f${frameFailures[0].frame} ${frameFailures[0].reasons.join(",")})`,
  );

const verdict = failures.length ? "FAIL" : "PASS";

mkdirSync(dirname(outPath), { recursive: true });
if (nativeRange) {
  const worst = finite.reduce((a, b) => (a.contour.maxDrawPx >= b.contour.maxDrawPx ? a : b));
  const ae = loadGray(aeByFrame.get(worst.frame)!);
  const port = loadGray(portByFrame.get(worst.frame)!);
  // Full-size triptych: AE on white, port on white, absolute difference (no gain).
  const image = new PNG({ width: ae.w * 3, height: ae.h });
  for (let i = 0; i < ae.data.length; i++) {
    const offset = 4 * (Math.floor(i / ae.w) * image.width + (i % ae.w));
    const a = ae.data[i];
    const b = port.data[i];
    for (const [panel, gray] of [a, b, Math.abs(a - b)].entries()) {
      const p = offset + panel * ae.w * 4;
      image.data.fill(Math.round(gray), p, p + 3);
      image.data[p + 3] = 255;
    }
  }
  writeFileSync(join(dirname(outPath), `${nativeSet}-difference.png`), PNG.sync.write(image));
}
writeFileSync(
  outPath,
  JSON.stringify(
    {
      tolerances: TOL,
      ...(nativeRange && { nativeSet, fps: 24, width: DRAW_PX, height: DRAW_PX, backing: "white" }),
      verdict,
      failures,
      frameFailures: frameFailures.slice(0, 200),
      frameFailureCount,
      aeMotion: motion,
      aeCentroidTravel: centroidTravel,
      hasMotion,
      summary,
      rows,
      velocity: velErr,
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ ...summary, tolerances: TOL, verdict, failures }, null, 2));
console.log("wrote", outPath);
if (verdict === "FAIL") {
  console.log("NOT a reproduction: " + failures.join("; "));
  process.exitCode = 1;
}
