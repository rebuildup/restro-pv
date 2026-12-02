// Draw a dumped comp's shape layers as an SVG, one colour per layer,
// so the geometry can be inspected without After Effects.
//   bun tools/probe/comp-to-svg.ts "<dump.json>" "<out.svg>"
import { readFileSync, writeFileSync } from "node:fs";

const [file, out] = process.argv.slice(2);
if (!file || !out) throw new Error("usage: comp-to-svg.ts <dump.json> <out.svg>");
const d = JSON.parse(readFileSync(file, "utf8"));
const comp = d.comp ?? d;

const COLOURS = ["#e51515", "#1f77b4", "#2ca02c", "#9467bd", "#ff7f0e", "#8c564b", "#17becf", "#000000"];

function collect(node: unknown, out2: number[][][]) {
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out2);
    return;
  }
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (o.matchName === "ADBE Vector Shape") {
    const v = (o.value ?? {}) as { vertices?: number[][]; inTangents?: number[][]; outTangents?: number[][]; closed?: boolean };
    const vs = v.vertices ?? [];
    const it = v.inTangents ?? [];
    const ot = v.outTangents ?? [];
    if (vs.length) {
      let d = `M ${vs[0][0]} ${vs[0][1]}`;
      for (let i = 0; i < vs.length; i++) {
        const j = (i + 1) % vs.length;
        const o1 = ot[i] ?? [0, 0];
        const i1 = it[j] ?? [0, 0];
        d += ` C ${vs[i][0] + o1[0]} ${vs[i][1] + o1[1]} ${vs[j][0] + i1[0]} ${vs[j][1] + i1[1]} ${vs[j][0]} ${vs[j][1]}`;
      }
      d += " Z";
      out2.push([d] as unknown as number[][]);
    }
  }
  if (Array.isArray(o.properties)) collect(o.properties, out2);
}

const parts: string[] = [];
let i = 0;
for (const l of comp.layers ?? []) {
  if (!l.shapes) continue;
  const paths: number[][][] = [];
  collect(l.shapes, paths);
  if (!paths.length) continue;
  const c = COLOURS[i % COLOURS.length];
  const label = l.name ?? "";
  const first = paths[0][0] as unknown as string;
  const m = /M ([-\d.]+) ([-\d.]+)/.exec(first);
  parts.push(
    `<path d="${first}" fill="${c}" fill-opacity="0.55" stroke="${c}" stroke-width="2"/>` +
      `<text x="${m ? Number(m[1]) + 4 : 10}" y="${m ? Number(m[2]) + 14 : 20}" font-size="22" fill="${c}">${label}</text>`,
  );
  i++;
}
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}" viewBox="0 0 ${comp.width} ${comp.height}">` +
  `<rect width="100%" height="100%" fill="#ffffff"/>` +
  parts.join("") +
  `</svg>`;
writeFileSync(out, svg);
console.log("wrote " + out + " (" + parts.length + " layers)");
