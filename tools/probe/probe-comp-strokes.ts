// Read a dumped comp JSON and report each shape layer's path geometry.
//   bun tools/probe/probe-comp-strokes.ts "<dump.json>"
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) throw new Error("usage: probe-comp-strokes.ts <dump.json>");
const d = JSON.parse(readFileSync(file, "utf8"));
const comp = d.comp ?? d;

interface Poly {
  xs: number[];
  ys: number[];
}

function collect(node: unknown, out: Poly[]) {
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (o.matchName === "ADBE Vector Shape") {
    const v = (o.value ?? {}) as { vertices?: number[][] };
    const vs = v.vertices ?? [];
    if (vs.length) {
      out.push({ xs: vs.map((p) => p[0]), ys: vs.map((p) => p[1]) });
    }
  }
  if (Array.isArray(o.properties)) collect(o.properties, out);
  if (Array.isArray(o.items)) collect(o.items, out);
}

for (const l of comp.layers ?? []) {
  if (!l.shapes) continue;
  const polys: Poly[] = [];
  collect(l.shapes, polys);
  if (!polys.length) continue;
  const xs = polys.flatMap((p) => p.xs);
  const ys = polys.flatMap((p) => p.ys);
  // a rough area (the shoelace over each ring)
  let area = 0;
  for (const p of polys) {
    let a = 0;
    for (let i = 0; i < p.xs.length; i++) {
      const j = (i + 1) % p.xs.length;
      a += p.xs[i] * p.ys[j] - p.xs[j] * p.ys[i];
    }
    area += Math.abs(a) / 2;
  }
  console.log(
    `${l.name}\tpaths=${polys.length}\tverts=${xs.length}` +
      `\tbbox=${Math.min(...xs).toFixed(1)},${Math.min(...ys).toFixed(1)},${Math.max(...xs).toFixed(1)},${Math.max(...ys).toFixed(1)}` +
      `\tarea=${Math.round(area)}`,
  );
}
