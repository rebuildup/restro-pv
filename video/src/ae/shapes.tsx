import React from "react";
import type { PropNode, ShapeSpec } from "../../../pv/types.ts";
import { child, children, evalNum, evalProp, evalVec } from "./eval.ts";
import { transformPoint, type Mat4 } from "./mat4.ts";

// Renders an AE "ADBE Root Vectors Group" tree as SVG.
//
// Dump structure observed in this project:
//   Root Vectors Group
//     Vector Group            (optional transform + opacity)
//       Vectors Group         (paint scope: Fill/Stroke/Trim siblings)
//         Vector Shape - Group  (path + optional own transform)
//         Vector Graphic - Fill / - Stroke / - Trim
//     Vector Graphic - Fill    (root-scope paint)
//
// A Fill/Stroke node paints every path inside its enclosing Vectors Group
// (or Root) that does not carry its own paint. Trim applies to strokes.

const FILL = "ADBE Vector Graphic - Fill";
const STROKE = "ADBE Vector Graphic - Stroke";
const SHAPE_GROUP = "ADBE Vector Shape - Group";
const VECTOR_GROUP = "ADBE Vector Group";
const VECTORS_GROUP = "ADBE Vectors Group";
const TRANSFORM_GROUP = "ADBE Vector Transform Group";
const SHAPE_PATH = "ADBE Vector Shape";
const SHAPE_RECT = "ADBE Vector Shape - Rect";
const SHAPE_ELLIPSE = "ADBE Vector Shape - Ellipse";
const SHAPE_STAR = "ADBE Vector Shape - Star";
const TRIM = "ADBE Vector Filter - Trim";

function num(v: unknown, d = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : d;
}

function colorOf(node: PropNode, key: string, t: number): [number, number, number, number] {
  const v = evalProp(child(node, key), t);
  if (Array.isArray(v)) {
    const c = v.map((x) => Math.min(1, Math.max(0, num(x))));
    return [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, c[3] ?? 1];
  }
  return [0, 0, 0, 1];
}

function cssColor(c: [number, number, number, number]): string {
  return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${c[3]})`;
}

export function shapeToD(s: ShapeSpec): string {
  const v = s.vertices;
  const n = v.length;
  if (n === 0) return "";
  const parts: string[] = [`M${v[0][0]},${v[0][1]}`];
  const count = s.closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % n;
    const outT = s.outTangents[i] ?? [0, 0];
    const inT = s.inTangents[j] ?? [0, 0];
    parts.push(
      `C${v[i][0] + outT[0]},${v[i][1] + (outT[1] ?? 0)} ${v[j][0] + inT[0]},${v[j][1] + (inT[1] ?? 0)} ${v[j][0]},${v[j][1]}`,
    );
  }
  if (s.closed) parts.push("Z");
  return parts.join(" ");
}

type Affine = { a: number; b: number; c: number; d: number; e: number; f: number };

const IDENTITY_AFFINE: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

function multiplyAffine(left: Affine, right: Affine): Affine {
  return {
    a: left.a * right.a + left.c * right.b,
    b: left.b * right.a + left.d * right.b,
    c: left.a * right.c + left.c * right.d,
    d: left.b * right.c + left.d * right.d,
    e: left.a * right.e + left.c * right.f + left.e,
    f: left.b * right.e + left.d * right.f + left.f,
  };
}

function applyAffine(m: Affine, x: number, y: number): [number, number] {
  return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
}

function groupAffine(node: PropNode | undefined, t: number): Affine {
  if (!node) return IDENTITY_AFFINE;
  const anchor = evalVec(child(node, "ADBE Vector Anchor"), t, 2);
  const pos = evalVec(child(node, "ADBE Vector Position"), t, 2);
  const scale = evalVec(child(node, "ADBE Vector Scale"), t, 2);
  const rot = evalNum(child(node, "ADBE Vector Rotation"), t);
  const skew = evalNum(child(node, "ADBE Vector Skew"), t);
  const sx = (scale[0] ?? 100) / 100;
  const sy = (scale[1] ?? 100) / 100;
  const rad = (rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const skewT = Math.tan((skew * Math.PI) / 180);
  let m = IDENTITY_AFFINE;
  m = multiplyAffine(m, { a: 1, b: 0, c: 0, d: 1, e: pos[0] ?? 0, f: pos[1] ?? 0 });
  m = multiplyAffine(m, { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 });
  m = multiplyAffine(m, { a: 1, b: 0, c: skewT, d: 1, e: 0, f: 0 });
  m = multiplyAffine(m, { a: sx, b: 0, c: 0, d: sy, e: 0, f: 0 });
  m = multiplyAffine(m, { a: 1, b: 0, c: 0, d: 1, e: -(anchor[0] ?? 0), f: -(anchor[1] ?? 0) });
  return m;
}

function projectLayerPoint(screen: Mat4, affine: Affine, x: number, y: number): [number, number] {
  const layer = applyAffine(affine, x, y);
  const projected = transformPoint(screen, layer[0], layer[1], 0);
  return [projected[0] ?? 0, projected[1] ?? 0];
}

function sampleArc(
  x0: number,
  y0: number,
  rx: number,
  ry: number,
  phiDeg: number,
  large: number,
  sweep: number,
  x1: number,
  y1: number,
  steps: number,
): Array<[number, number]> {
  const phi = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx = (x0 - x1) / 2;
  const dy = (y0 - y1) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;
  let rxAbs = Math.abs(rx);
  let ryAbs = Math.abs(ry);
  const lambda = (x1p * x1p) / (rxAbs * rxAbs) + (y1p * y1p) / (ryAbs * ryAbs);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rxAbs *= s;
    ryAbs *= s;
  }
  const sign = large === sweep ? -1 : 1;
  const num = rxAbs * rxAbs * ryAbs * ryAbs - rxAbs * rxAbs * y1p * y1p - ryAbs * ryAbs * x1p * x1p;
  const den = rxAbs * rxAbs * y1p * y1p + ryAbs * ryAbs * x1p * x1p;
  const coef = den === 0 ? 0 : sign * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rxAbs * y1p) / ryAbs;
  const cyp = (-coef * ryAbs * x1p) / rxAbs;
  const cx = cosPhi * cxp - sinPhi * cyp + (x0 + x1) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y0 + y1) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const a = Math.acos(Math.min(1, Math.max(-1, dot / (len || 1))));
    return ux * vy - uy * vx < 0 ? -a : a;
  };
  const theta1 = angle(1, 0, (x1p - cxp) / rxAbs, (y1p - cyp) / ryAbs);
  let dtheta = angle((x1p - cxp) / rxAbs, (y1p - cyp) / ryAbs, (-x1p - cxp) / rxAbs, (-y1p - cyp) / ryAbs);
  if (!sweep && dtheta > 0) dtheta -= 2 * Math.PI;
  if (sweep && dtheta < 0) dtheta += 2 * Math.PI;
  const out: Array<[number, number]> = [];
  for (let i = 1; i <= steps; i++) {
    const th = theta1 + (dtheta * i) / steps;
    const xr = rxAbs * Math.cos(th);
    const yr = ryAbs * Math.sin(th);
    out.push([cosPhi * xr - sinPhi * yr + cx, sinPhi * xr + cosPhi * yr + cy]);
  }
  return out;
}

const PROJECT_STEPS = 16;
const PROJECT_FLATNESS = 0.12;
const PROJECT_MAX_DEPTH = 10;

function screenDist(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function distToChord(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return screenDist(p, a);
  return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / len;
}

function flattenLine(
  screen: Mat4,
  affine: Affine,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  emit: (x: number, y: number) => void,
  depth: number,
): void {
  const p0 = projectLayerPoint(screen, affine, x0, y0);
  const p1 = projectLayerPoint(screen, affine, x1, y1);
  const pm = projectLayerPoint(screen, affine, (x0 + x1) / 2, (y0 + y1) / 2);
  const chord: [number, number] = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  if (depth >= PROJECT_MAX_DEPTH || screenDist(pm, chord) <= PROJECT_FLATNESS) {
    emit(x1, y1);
    return;
  }
  flattenLine(screen, affine, x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, emit, depth + 1);
  flattenLine(screen, affine, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, emit, depth + 1);
}

function flattenCubic(
  screen: Mat4,
  affine: Affine,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  emit: (x: number, y: number) => void,
  depth: number,
): void {
  const p0 = projectLayerPoint(screen, affine, x0, y0);
  const p3 = projectLayerPoint(screen, affine, x3, y3);
  // Midpoint-only tests miss S-curves whose projected midpoint sits on the
  // chord while the quarters deviate by more than a pixel. Control-point
  // distance to the chord is the cubic flatness bound.
  const c1 = projectLayerPoint(screen, affine, x1, y1);
  const c2 = projectLayerPoint(screen, affine, x2, y2);
  const flat =
    distToChord(c1, p0, p3) <= PROJECT_FLATNESS && distToChord(c2, p0, p3) <= PROJECT_FLATNESS;
  if (depth >= PROJECT_MAX_DEPTH || flat) {
    emit(x3, y3);
    return;
  }
  const x01 = (x0 + x1) / 2;
  const y01 = (y0 + y1) / 2;
  const x12 = (x1 + x2) / 2;
  const y12 = (y1 + y2) / 2;
  const x23 = (x2 + x3) / 2;
  const y23 = (y2 + y3) / 2;
  const x012 = (x01 + x12) / 2;
  const y012 = (y01 + y12) / 2;
  const x123 = (x12 + x23) / 2;
  const y123 = (y12 + y23) / 2;
  const x0123 = (x012 + x123) / 2;
  const y0123 = (y012 + y123) / 2;
  flattenCubic(screen, affine, x0, y0, x01, y01, x012, y012, x0123, y0123, emit, depth + 1);
  flattenCubic(screen, affine, x0123, y0123, x123, y123, x23, y23, x3, y3, emit, depth + 1);
}

export function projectPathD(d: string, screen: Mat4, affine: Affine = IDENTITY_AFFINE): string {
  const tokens = d.match(/[MmLlHhVvCcAaZz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const parts: string[] = [];
  let i = 0;
  let px = 0;
  let py = 0;
  let sx = 0;
  let sy = 0;
  const num = () => Number(tokens[i++]);
  const emit = (x: number, y: number, cmd: "M" | "L") => {
    const p = projectLayerPoint(screen, affine, x, y);
    parts.push(`${cmd}${p[0]},${p[1]}`);
  };
  const lineTo = (x: number, y: number) => {
    flattenLine(screen, affine, px, py, x, y, (lx, ly) => emit(lx, ly, "L"), 0);
  };
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === "M" || cmd === "m") {
      const x = cmd === "M" ? num() : px + num();
      const y = cmd === "M" ? num() : py + num();
      px = sx = x;
      py = sy = y;
      emit(px, py, "M");
    } else if (cmd === "L" || cmd === "l") {
      const x = cmd === "L" ? num() : px + num();
      const y = cmd === "L" ? num() : py + num();
      lineTo(x, y);
      px = x;
      py = y;
    } else if (cmd === "H" || cmd === "h") {
      const x = cmd === "H" ? num() : px + num();
      lineTo(x, py);
      px = x;
    } else if (cmd === "V" || cmd === "v") {
      const y = cmd === "V" ? num() : py + num();
      lineTo(px, y);
      py = y;
    } else if (cmd === "C" || cmd === "c") {
      const x1 = cmd === "C" ? num() : px + num();
      const y1 = cmd === "C" ? num() : py + num();
      const x2 = cmd === "C" ? num() : px + num();
      const y2 = cmd === "C" ? num() : py + num();
      const x3 = cmd === "C" ? num() : px + num();
      const y3 = cmd === "C" ? num() : py + num();
      flattenCubic(screen, affine, px, py, x1, y1, x2, y2, x3, y3, (cx, cy) => emit(cx, cy, "L"), 0);
      px = x3;
      py = y3;
    } else if (cmd === "A" || cmd === "a") {
      const rx = num();
      const ry = num();
      const rot = num();
      const large = num();
      const sweep = num();
      const x = cmd === "A" ? num() : px + num();
      const y = cmd === "A" ? num() : py + num();
      for (const p of sampleArc(px, py, rx, ry, rot, large, sweep, x, y, PROJECT_STEPS)) {
        lineTo(p[0], p[1]);
      }
      px = x;
      py = y;
    } else if (cmd === "Z" || cmd === "z") {
      if (px !== sx || py !== sy) lineTo(sx, sy);
      parts.push("Z");
      px = sx;
      py = sy;
    }
  }
  return parts.join(" ");
}

function firstPathPoint(d: string): [number, number] {
  const m = /M(-?\d*\.?\d+(?:e-?\d+)?),(-?\d*\.?\d+(?:e-?\d+)?)/.exec(d);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

function projectedStrokeScale(screen: Mat4, affine: Affine, x: number, y: number): number {
  const p = projectLayerPoint(screen, affine, x, y);
  const px = projectLayerPoint(screen, affine, x + 1, y);
  const py = projectLayerPoint(screen, affine, x, y + 1);
  return (Math.hypot(px[0] - p[0], px[1] - p[1]) + Math.hypot(py[0] - p[0], py[1] - p[1])) / 2;
}

function rectToD(size: number[], pos: number[], round: number): string {
  const w = Math.abs(size[0] ?? 0);
  const h = Math.abs(size[1] ?? 0);
  const x = (pos[0] ?? 0) - w / 2;
  const y = (pos[1] ?? 0) - h / 2;
  const r = Math.min(round || 0, w / 2, h / 2);
  if (r <= 0.01) return `M${x},${y}h${w}v${h}h${-w}Z`;
  return `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${-(w - 2 * r)}a${r},${r} 0 0 1 ${-r},${-r}v${-(h - 2 * r)}a${r},${r} 0 0 1 ${r},${-r}Z`;
}

function ellipseToD(size: number[], pos: number[]): string {
  const rx = Math.abs(size[0] ?? 0) / 2;
  const ry = Math.abs(size[1] ?? 0) / 2;
  return `M${(pos[0] ?? 0) - rx},${pos[1] ?? 0}a${rx},${ry} 0 1 0 ${2 * rx},0a${rx},${ry} 0 1 0 ${-2 * rx},0Z`;
}

function starToD(points: number, innerR: number, outerR: number, rot: number, pos: number[]): string {
  const cx = pos[0] ?? 0;
  const cy = pos[1] ?? 0;
  const n = Math.max(2, Math.round(points));
  const parts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rot + (Math.PI * i) / n - Math.PI / 2;
    parts.push(`${i === 0 ? "M" : "L"}${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

// First shape-bearing node inside a group (path/rect/ellipse/star).
// A bare shape node (Rect/Ellipse/Star/Path) appearing directly inside a
// Vectors Group, without an enclosing "ADBE Vector Shape - Group". AE dumps
// contain both layouts; sibling Fill/Stroke/Trim nodes at the group level
// paint these shapes.
function shapePathFromNode(node: PropNode, t: number): { d: string; closed: boolean } | null {
  if (node.matchName === SHAPE_PATH) {
    const s = evalProp(node, t) as ShapeSpec | undefined;
    if (s?.vertices?.length) return { d: shapeToD(s), closed: !!s.closed };
    return null;
  }
  if (node.matchName === SHAPE_RECT) {
    return {
      d: rectToD(
        evalVec(child(node, "ADBE Vector Rect Size"), t, 2),
        evalVec(child(node, "ADBE Vector Rect Position"), t, 2),
        evalNum(child(node, "ADBE Vector Rect Roundness"), t),
      ),
      closed: true,
    };
  }
  if (node.matchName === SHAPE_ELLIPSE) {
    return {
      d: ellipseToD(
        evalVec(child(node, "ADBE Vector Ellipse Size"), t, 2),
        evalVec(child(node, "ADBE Vector Ellipse Position"), t, 2),
      ),
      closed: true,
    };
  }
  if (node.matchName === SHAPE_STAR) {
    return {
      d: starToD(
        evalNum(child(node, "ADBE Vector Star Points"), t, 5),
        evalNum(child(node, "ADBE Vector Star Inner Radius"), t, 0),
        evalNum(child(node, "ADBE Vector Star Outer Radius"), t, 0),
        evalNum(child(node, "ADBE Vector Star Rotation"), t),
        evalVec(child(node, "ADBE Vector Star Position"), t, 2),
      ),
      closed: true,
    };
  }
  return null;
}

function isBareShape(node: PropNode): boolean {
  return (
    node.matchName === SHAPE_PATH ||
    node.matchName === SHAPE_RECT ||
    node.matchName === SHAPE_ELLIPSE ||
    node.matchName === SHAPE_STAR
  );
}

function shapePathOf(group: PropNode, t: number): { d: string; closed: boolean } | null {
  const sub = children(group);
  for (const mn of [SHAPE_PATH, SHAPE_RECT, SHAPE_ELLIPSE, SHAPE_STAR]) {
    const shapeNode = sub.find((c) => c.matchName === mn);
    if (shapeNode) {
      const p = shapePathFromNode(shapeNode, t);
      if (p) return p;
    }
  }
  // Recurse into nested groups (e.g. shape group containing only a group).
  for (const k of sub) {
    if (k.matchName === SHAPE_GROUP || k.matchName === VECTOR_GROUP || k.matchName === VECTORS_GROUP) {
      const found = shapePathOf(k, t);
      if (found) return found;
    }
  }
  return null;
}

interface Paint {
  fill?: string;
  fillRgba?: [number, number, number, number];
  fillRule?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeLinecap?: string;
  strokeLinejoin?: string;
  trim?: { start: number; end: number; offset: number };
}

function paintsOf(nodes: PropNode[], t: number): Paint[] {
  const fills = nodes.filter((n) => n.matchName === FILL);
  const strokes = nodes.filter((n) => n.matchName === STROKE);
  const trims = nodes.filter((n) => n.matchName === TRIM);
  const paints: Paint[] = [];
  for (const f of fills) {
    const op = num(evalProp(child(f, "ADBE Vector Fill Opacity"), t), 100);
    if (op <= 0) continue;
    const fc = colorOf(f, "ADBE Vector Fill Color", t);
    const fo = op / 100;
    const rule = num(evalProp(child(f, "ADBE Vector Fill Rule"), t), 1);
    paints.push({
      fill: cssColor([fc[0], fc[1], fc[2], fc[3] * fo]),
      fillRgba: [fc[0], fc[1], fc[2], fc[3] * fo],
      fillRule: rule === 2 ? "evenodd" : "nonzero",
    });
  }
  for (const s of strokes) {
    const op = num(evalProp(child(s, "ADBE Vector Stroke Opacity"), t), 100);
    if (op <= 0) continue;
    const sc = colorOf(s, "ADBE Vector Stroke Color", t);
    const so = op / 100;
    const trim = trims[0];
    const paint: Paint = {
      stroke: cssColor([sc[0], sc[1], sc[2], sc[3] * so]),
      strokeWidth: num(evalProp(child(s, "ADBE Vector Stroke Width"), t), 1),
      strokeLinecap:
        num(evalProp(child(s, "ADBE Vector Stroke Line Cap"), t), 1) === 2 ? "round" : "butt",
      strokeLinejoin:
        num(evalProp(child(s, "ADBE Vector Stroke Line Join"), t), 1) === 2 ? "round" : "miter",
    };
    if (trim) {
      paint.trim = {
        start: num(evalProp(child(trim, "ADBE Vector Trim Start"), t), 0),
        end: num(evalProp(child(trim, "ADBE Vector Trim End"), t), 100),
        offset: num(evalProp(child(trim, "ADBE Vector Trim Offset"), t), 0),
      };
    }
    paints.push(paint);
  }
  return paints;
}

function groupTransform(node: PropNode | undefined, t: number): string {
  if (!node) return "";
  const anchor = evalVec(child(node, "ADBE Vector Anchor"), t, 2);
  const pos = evalVec(child(node, "ADBE Vector Position"), t, 2);
  const scale = evalVec(child(node, "ADBE Vector Scale"), t, 2);
  const rot = evalNum(child(node, "ADBE Vector Rotation"), t);
  const skew = evalNum(child(node, "ADBE Vector Skew"), t);
  const sx = (scale[0] ?? 100) / 100;
  const sy = (scale[1] ?? 100) / 100;
  const parts: string[] = [];
  if (pos[0] || pos[1]) parts.push(`translate(${pos[0]} ${pos[1]})`);
  if (rot) parts.push(`rotate(${rot})`);
  if (skew) parts.push(`skewX(${skew})`);
  if (sx !== 1 || sy !== 1) parts.push(`scale(${sx} ${sy})`);
  if (anchor[0] || anchor[1]) parts.push(`translate(${-anchor[0]} ${-anchor[1]})`);
  return parts.join(" ");
}

function groupOpacity(node: PropNode | undefined, t: number): number {
  return num(evalProp(child(node, "ADBE Vector Group Opacity"), t), 100) / 100;
}

function pathLength(d: string): number {
  const tokens = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  let len = 0;
  let px = 0;
  let py = 0;
  let sx = 0;
  let sy = 0;
  const numT = (s: string | undefined) => (s === undefined ? 0 : parseFloat(s));
  const cubic = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    let ax = x0;
    let ay = y0;
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const u = 1 - t;
      const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
      const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
      len += Math.hypot(x - ax, y - ay);
      ax = x;
      ay = y;
    }
  };
  for (let i = 0; i < tokens.length; ) {
    const cmd = tokens[i++];
    if (cmd === "M") {
      px = sx = numT(tokens[i++]);
      py = sy = numT(tokens[i++]);
    } else if (cmd === "L") {
      const x = numT(tokens[i++]);
      const y = numT(tokens[i++]);
      len += Math.hypot(x - px, y - py);
      px = x;
      py = y;
    } else if (cmd === "C") {
      const x1 = numT(tokens[i++]);
      const y1 = numT(tokens[i++]);
      const x2 = numT(tokens[i++]);
      const y2 = numT(tokens[i++]);
      const x = numT(tokens[i++]);
      const y = numT(tokens[i++]);
      cubic(px, py, x1, y1, x2, y2, x, y);
      px = x;
      py = y;
    } else if (cmd === "Z") {
      len += Math.hypot(sx - px, sy - py);
      px = sx;
      py = sy;
    }
  }
  return len;
}

// Render every path under `scope` (a Vectors Group or Root) with the paints
// declared at that scope, recursing into nested Vector Groups for transform.
// When `screen` is set, group affines are baked and paths are projected into
// the camera's screen space so 3D layers are not left to CSS perspective.
function Scope({
  node,
  t,
  affine = IDENTITY_AFFINE,
  screen,
  skipFills = false,
}: {
  node: PropNode;
  t: number;
  affine?: Affine;
  screen?: Mat4;
  skipFills?: boolean;
}): React.ReactElement {
  const kids = children(node);
  const paints = paintsOf(kids, t);
  const out: React.ReactNode[] = [];
  let key = 0;
  for (const k of kids) {
    if (k.matchName === SHAPE_GROUP || isBareShape(k)) {
      const sub = children(k);
      const ownTf = sub.find((c) => c.matchName === TRANSFORM_GROUP);
      const tf = groupTransform(ownTf, t);
      const op = groupOpacity(ownTf, t);
      const ownPaints = paintsOf(sub, t);
      const effective = ownPaints.length ? ownPaints : paints;
      const p = isBareShape(k) ? shapePathFromNode(k, t) : shapePathOf(k, t);
      if (!p || !effective.length) continue;
      const next = multiplyAffine(affine, groupAffine(ownTf, t));
      const d = screen ? projectPathD(p.d, screen, next) : p.d;
      const origin = firstPathPoint(p.d);
      const strokeScale = screen ? projectedStrokeScale(screen, next, origin[0], origin[1]) : 1;
      const groupPaths: React.ReactNode[] = [];
      for (const paint of effective) {
        if (skipFills && paint.fill) continue;
        const dash =
          paint.stroke && paint.trim
            ? (() => {
                const len = pathLength(d);
                if (len <= 0) return {};
                const start = (paint.trim.start / 100) * len;
                const end = (paint.trim.end / 100) * len;
                const offset = (paint.trim.offset / 100) * len;
                const visible = Math.max(0, end - start);
                return {
                  strokeDasharray: `${visible} ${len}`,
                  strokeDashoffset: -(start + offset),
                };
              })()
            : {};
        groupPaths.push(
          <path
            key={key++}
            d={d}
            fill={paint.fill ?? "none"}
            fillRule={(paint.fillRule ?? "nonzero") as never}
            stroke={paint.stroke ?? "none"}
            strokeWidth={paint.strokeWidth !== undefined ? paint.strokeWidth * strokeScale : undefined}
            strokeLinecap={(paint.strokeLinecap ?? "butt") as never}
            strokeLinejoin={(paint.strokeLinejoin ?? "miter") as never}
            {...dash}
          />,
        );
      }
      out.push(
        <g key={key++} transform={screen ? undefined : tf || undefined} opacity={op}>
          {groupPaths}
        </g>,
      );
    } else if (k.matchName === VECTOR_GROUP) {
      const sub = children(k);
      const tfNode = sub.find((c) => c.matchName === TRANSFORM_GROUP);
      const tf = groupTransform(tfNode, t);
      const op = groupOpacity(tfNode, t);
      const vgrp = sub.find((c) => c.matchName === VECTORS_GROUP);
      const next = multiplyAffine(affine, groupAffine(tfNode, t));
      out.push(
        <g key={key++} transform={screen ? undefined : tf || undefined} opacity={op}>
          {vgrp ? <Scope node={vgrp} t={t} affine={next} screen={screen} skipFills={skipFills} /> : null}
        </g>,
      );
    } else if (k.matchName === VECTORS_GROUP) {
      out.push(<Scope key={key++} node={k} t={t} affine={affine} screen={screen} skipFills={skipFills} />);
    }
  }
  // Shape groups rendered above lose their own transform; regroup: rebuild
  // with transform support by re-walking (kept simple: most shape groups in
  // this project use identity transforms).
  return <g>{out}</g>;
}

export function VectorShapes({
  node,
  t,
  screen,
  skipFills = false,
}: {
  node: PropNode;
  t: number;
  screen?: Mat4;
  skipFills?: boolean;
}): React.ReactElement {
  return <Scope node={node} t={t} screen={screen} skipFills={skipFills} />;
}

// Collect every fill paint under `node` as a screen-space path plus its
// effective color/alpha, for the cross-layer union-fill pass in CompView.
// Mirrors Scope's paint/group-opacity resolution exactly; `alphaMul` carries
// the layer opacity that the per-layer div would otherwise apply.
export interface UnionFill {
  d: string;
  fill: string;
  fillRule: string;
}

export function collectUnionFills(
  node: PropNode,
  t: number,
  screen: Mat4,
  affine: Affine = IDENTITY_AFFINE,
  alphaMul = 1,
): UnionFill[] {
  const out: UnionFill[] = [];
  const walk = (scope: PropNode, aff: Affine, am: number) => {
    const kids = children(scope);
    const paints = paintsOf(kids, t);
    for (const k of kids) {
      if (k.matchName === SHAPE_GROUP || isBareShape(k)) {
        const sub = children(k);
        const ownTf = sub.find((c) => c.matchName === TRANSFORM_GROUP);
        const ownPaints = paintsOf(sub, t);
        const effective = ownPaints.length ? ownPaints : paints;
        const p = isBareShape(k) ? shapePathFromNode(k, t) : shapePathOf(k, t);
        if (!p || !effective.length) continue;
        const next = multiplyAffine(aff, groupAffine(ownTf, t));
        const d = projectPathD(p.d, screen, next);
        const op = groupOpacity(ownTf, t);
        for (const paint of effective) {
          if (!paint.fillRgba) continue;
          const [r, g, b, a] = paint.fillRgba;
          out.push({
            d,
            fill: cssColor([r, g, b, a * op * am]),
            fillRule: paint.fillRule ?? "nonzero",
          });
        }
      } else if (k.matchName === VECTOR_GROUP) {
        const sub = children(k);
        const tfNode = sub.find((c) => c.matchName === TRANSFORM_GROUP);
        const vgrp = sub.find((c) => c.matchName === VECTORS_GROUP);
        const next = multiplyAffine(aff, groupAffine(tfNode, t));
        const op = groupOpacity(tfNode, t);
        if (vgrp) walk(vgrp, next, am * op);
      } else if (k.matchName === VECTORS_GROUP) {
        walk(k, aff, am);
      }
    }
  };
  walk(node, affine, alphaMul);
  return out;
}

// ---- matte silhouette -------------------------------------------------------
// Serializes the vector tree to an SVG fragment suitable for use inside a
// <mask>/data-URI matte: every painted path emitted in white, preserving
// group transforms, paint alpha and stroke trim. Unlike the on-screen render
// this ignores paint colors entirely (matte uses coverage only).

interface SilPaint {
  hasFill: boolean;
  fillAlpha: number;
  fillRule?: string;
  hasStroke: boolean;
  strokeAlpha: number;
  strokeWidth?: number;
  strokeLinecap?: string;
  strokeLinejoin?: string;
  trim?: { start: number; end: number; offset: number };
}

function silhouettePaintsOf(nodes: PropNode[], t: number): SilPaint[] {
  const fills = nodes.filter((n) => n.matchName === FILL);
  const strokes = nodes.filter((n) => n.matchName === STROKE);
  const trims = nodes.filter((n) => n.matchName === TRIM);
  const out: SilPaint[] = [];
  for (const f of fills) {
    const op = num(evalProp(child(f, "ADBE Vector Fill Opacity"), t), 100);
    if (op <= 0) continue;
    const fc = colorOf(f, "ADBE Vector Fill Color", t);
    const rule = num(evalProp(child(f, "ADBE Vector Fill Rule"), t), 1);
    out.push({
      hasFill: true,
      fillAlpha: (op / 100) * fc[3],
      fillRule: rule === 2 ? "evenodd" : "nonzero",
      hasStroke: false,
      strokeAlpha: 0,
    });
  }
  for (const s of strokes) {
    const op = num(evalProp(child(s, "ADBE Vector Stroke Opacity"), t), 100);
    if (op <= 0) continue;
    const sc = colorOf(s, "ADBE Vector Stroke Color", t);
    const p: SilPaint = {
      hasFill: false,
      fillAlpha: 0,
      hasStroke: true,
      strokeAlpha: (op / 100) * sc[3],
      strokeWidth: num(evalProp(child(s, "ADBE Vector Stroke Width"), t), 1),
      strokeLinecap:
        num(evalProp(child(s, "ADBE Vector Stroke Line Cap"), t), 1) === 2 ? "round" : "butt",
      strokeLinejoin:
        num(evalProp(child(s, "ADBE Vector Stroke Line Join"), t), 1) === 2 ? "round" : "miter",
    };
    const trim = trims[0];
    if (trim) {
      p.trim = {
        start: num(evalProp(child(trim, "ADBE Vector Trim Start"), t), 0),
        end: num(evalProp(child(trim, "ADBE Vector Trim End"), t), 100),
        offset: num(evalProp(child(trim, "ADBE Vector Trim Offset"), t), 0),
      };
    }
    out.push(p);
  }
  return out;
}

function escAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function trimDash(d: string, trim: SilPaint["trim"]): string {
  if (!trim) return "";
  const len = pathLength(d);
  if (len <= 0) return "";
  const start = (trim.start / 100) * len;
  const end = (trim.end / 100) * len;
  const offset = (trim.offset / 100) * len;
  const visible = Math.max(0, end - start);
  return ` stroke-dasharray="${visible} ${len}" stroke-dashoffset="${-(start + offset)}"`;
}

function silhouetteScope(node: PropNode, t: number, affine: Affine = IDENTITY_AFFINE, screen?: Mat4): string {
  const kids = children(node);
  const paints = silhouettePaintsOf(kids, t);
  const out: string[] = [];
  for (const k of kids) {
    if (k.matchName === SHAPE_GROUP || isBareShape(k)) {
      const sub = children(k);
      const ownTf = sub.find((c) => c.matchName === TRANSFORM_GROUP);
      const tf = groupTransform(ownTf, t);
      const op = groupOpacity(ownTf, t);
      const ownPaints = silhouettePaintsOf(sub, t);
      const effective = ownPaints.length ? ownPaints : paints;
      const p = isBareShape(k) ? shapePathFromNode(k, t) : shapePathOf(k, t);
      if (!p || !effective.length) continue;
      const next = multiplyAffine(affine, groupAffine(ownTf, t));
      const d = screen ? projectPathD(p.d, screen, next) : p.d;
      const origin = firstPathPoint(p.d);
      const strokeScale = screen ? projectedStrokeScale(screen, next, origin[0], origin[1]) : 1;
      const paths: string[] = [];
      for (const paint of effective) {
        const attrs = [
          `d="${escAttr(d)}"`,
          paint.hasFill ? `fill="#fff" fill-opacity="${paint.fillAlpha}" fill-rule="${paint.fillRule ?? "nonzero"}"` : `fill="none"`,
          paint.hasStroke
            ? `stroke="#fff" stroke-opacity="${paint.strokeAlpha}" stroke-width="${(paint.strokeWidth ?? 1) * strokeScale}" stroke-linecap="${paint.strokeLinecap ?? "butt"}" stroke-linejoin="${paint.strokeLinejoin ?? "miter"}"${trimDash(d, paint.trim)}`
            : `stroke="none"`,
        ].join(" ");
        paths.push(`<path ${attrs}/>`);
      }
      const gAttrs = [
        !screen && tf ? `transform="${escAttr(tf)}"` : "",
        op !== 1 ? `opacity="${op}"` : "",
      ].filter(Boolean).join(" ");
      out.push(`<g${gAttrs ? ` ${gAttrs}` : ""}>${paths.join("")}</g>`);
    } else if (k.matchName === VECTOR_GROUP) {
      const sub = children(k);
      const tfNode = sub.find((c) => c.matchName === TRANSFORM_GROUP);
      const tf = groupTransform(tfNode, t);
      const op = groupOpacity(tfNode, t);
      const vgrp = sub.find((c) => c.matchName === VECTORS_GROUP);
      const next = multiplyAffine(affine, groupAffine(tfNode, t));
      const inner = vgrp ? silhouetteScope(vgrp, t, next, screen) : "";
      if (!inner) continue;
      const gAttrs = [
        !screen && tf ? `transform="${escAttr(tf)}"` : "",
        op !== 1 ? `opacity="${op}"` : "",
      ].filter(Boolean).join(" ");
      out.push(`<g${gAttrs ? ` ${gAttrs}` : ""}>${inner}</g>`);
    } else if (k.matchName === VECTORS_GROUP) {
      out.push(silhouetteScope(k, t, affine, screen));
    }
  }
  return out.join("");
}

export function vectorSilhouette(node: PropNode, t: number, screen?: Mat4): string {
  return silhouetteScope(node, t, IDENTITY_AFFINE, screen);
}
