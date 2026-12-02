// Rank the dumped characters by the most substantial HIDDEN STRETCH:
// the largest stroke whose ink lies under another stroke's ink.
//
//   bun tools/probe/overlap-rank.ts "<tree dir>"
//
// The fill rule is AE's (nonzero winding), so a shape with a hole is
// measured as the ink it actually has.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

type Pt = [number, number];

function contours(node: unknown, out: Pt[][]) {
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (o.matchName === "ADBE Vector Shape") {
    const v = (o.value ?? {}) as {
      vertices?: number[][];
      inTangents?: number[][];
      outTangents?: number[][];
      closed?: boolean;
    };
    const vs = v.vertices ?? [];
    const it = v.inTangents ?? [];
    const ot = v.outTangents ?? [];
    if (vs.length) {
      const pts: Pt[] = [];
      for (let i = 0; i < vs.length; i++) {
        const j = (i + 1) % vs.length;
        const p0 = vs[i];
        const p1 = vs[j];
        const o1 = ot[i] ?? [0, 0];
        const i1 = it[j] ?? [0, 0];
        // flatten the cubic into a polyline
        const c1: Pt = [p0[0] + o1[0], p0[1] + o1[1]];
        const c2: Pt = [p1[0] + i1[0], p1[1] + i1[1]];
        for (let s = 1; s <= 8; s++) {
          const t = s / 8;
          const mt = 1 - t;
          pts.push([
            mt ** 3 * p0[0] + 3 * mt ** 2 * t * c1[0] + 3 * mt * t ** 2 * c2[0] + t ** 3 * p1[0],
            mt ** 3 * p0[1] + 3 * mt ** 2 * t * c1[1] + 3 * mt * t ** 2 * c2[1] + t ** 3 * p1[1],
          ]);
        }
      }
      out.push(pts);
    }
  }
  if (Array.isArray(o.properties)) collect(o.properties, out);
}
function collect(node: unknown, out: Pt[][]) {
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (o.matchName === "ADBE Vector Shape") {
    const v = (o.value ?? {}) as {
      vertices?: number[][];
      inTangents?: number[][];
      outTangents?: number[][];
    };
    const vs = v.vertices ?? [];
    const it = v.inTangents ?? [];
    const ot = v.outTangents ?? [];
    if (vs.length) {
      const pts: Pt[] = [];
      for (let i = 0; i < vs.length; i++) {
        const j = (i + 1) % vs.length;
        const p0 = vs[i];
        const p1 = vs[j];
        const o1 = ot[i] ?? [0, 0];
        const i1 = it[j] ?? [0, 0];
        const c1: Pt = [p0[0] + o1[0], p0[1] + o1[1]];
        const c2: Pt = [p1[0] + i1[0], p1[1] + i1[1]];
        for (let s = 1; s <= 8; s++) {
          const t = s / 8;
          const mt = 1 - t;
          pts.push([
            mt ** 3 * p0[0] + 3 * mt ** 2 * t * c1[0] + 3 * mt * t ** 2 * c2[0] + t ** 3 * p1[0],
            mt ** 3 * p0[1] + 3 * mt ** 2 * t * c1[1] + 3 * mt * t ** 2 * c2[1] + t ** 3 * p1[1],
          ]);
        }
      }
      out.push(pts);
    }
  }
  if (Array.isArray(o.properties)) collect(o.properties, out);
}

const W = 1280;
const H = 720;

function mask(contours0: Pt[][]): Uint8Array {
  const m = new Uint8Array(W * H);
  const edges: number[][] = [];
  for (const c of contours0) {
    for (let i = 0; i < c.length; i++) {
      const a = c[i];
      const b = c[(i + 1) % c.length];
      if (a[1] === b[1]) continue;
      edges.push([a[0], a[1], b[0], b[1]]);
    }
  }
  for (let y = 0; y < H; y++) {
    const sy = y + 0.5;
    const xs: number[] = [];
    const dirs: number[] = [];
    for (const e of edges) {
      const [ax, ay, bx, by] = e;
      if (sy < Math.min(ay, by) || sy >= Math.max(ay, by)) continue;
      xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
      dirs.push(by > ay ? 1 : -1);
    }
    if (xs.length < 2) continue;
    const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
    let winding = 0;
    for (let k = 0; k < order.length - 1; k++) {
      winding += dirs[order[k]];
      if (winding === 0) continue;
      const xa = xs[order[k]];
      const xb = xs[order[k + 1]];
      for (let x = Math.max(0, Math.ceil(xa - 0.5)); x <= Math.min(W - 1, Math.floor(xb - 0.5)); x++) {
        m[y * W + x] = 1;
      }
    }
  }
  return m;
}

const dir = process.argv[2] ?? ".";
const rows: string[] = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_"))) {
  const d = JSON.parse(readFileSync(join(dir, file), "utf8"));
  const comp = d.comp ?? d;
  const strokes: { name: string; m: Uint8Array; area: number }[] = [];
  for (const l of comp.layers ?? []) {
    if (!l.shapes) continue;
    const cs: Pt[][] = [];
    collect(l.shapes, cs);
    if (!cs.length) continue;
    const m = mask(cs);
    let area = 0;
    for (let i = 0; i < m.length; i++) area += m[i];
    if (!area) continue;
    strokes.push({ name: l.name, m, area });
  }
  if (strokes.length < 2) continue;
  // for each stroke, the share of its ink that lies under another stroke's ink
  let best = { name: "", under: "", frac: 0, area: 0 };
  for (const s of strokes) {
    const cover = new Uint8Array(W * H);
    for (const o of strokes) {
      if (o.name === s.name) continue;
      for (let i = 0; i < cover.length; i++) if (o.m[i]) cover[i] = 1;
    }
    let hidden = 0;
    for (let i = 0; i < s.m.length; i++) if (s.m[i] && cover[i]) hidden++;
    const frac = hidden / s.area;
    if (frac > best.frac) {
      // which stroke covers the most of it
      let bestUnder = "";
      let bestCover = 0;
      for (const o of strokes) {
        if (o.name === s.name) continue;
        let c = 0;
        for (let i = 0; i < s.m.length; i++) if (s.m[i] && o.m[i]) c++;
        if (c > bestCover) {
          bestCover = c;
          bestUnder = o.name;
        }
      }
      best = { name: s.name, under: bestUnder, frac, area: s.area };
    }
  }
  rows.push(
    `${comp.name}\tstrokes=${strokes.length}\tbest hidden ${best.name} (${(best.frac * 100).toFixed(0)}%, area ${best.area}) under ${best.under}`,
  );
}
rows.sort((a, b) => {
  const pa = Number(/(\d+)%/.exec(a)?.[1] ?? 0);
  const pb = Number(/(\d+)%/.exec(b)?.[1] ?? 0);
  return pb - pa;
});
console.log(rows.join("\n"));
