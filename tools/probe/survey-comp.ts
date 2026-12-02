// Draw every dumped character comp as one SVG, stacked, so the real
// decompositions can be compared by eye.
//   bun tools/probe/survey-comp.ts "<tree dir>" "<out dir>"
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const [dir, outDir] = process.argv.slice(2);
if (!dir || !outDir) throw new Error("usage: survey-comp.ts <tree dir> <out dir>");
mkdirSync(outDir, { recursive: true });

const COLOURS = ["#e51515", "#1f77b4", "#2ca02c", "#9467bd", "#ff7f0e", "#8c564b", "#17becf", "#7f7f7f", "#bcbd22", "#e377c2"];

function collect(node: unknown, out: string[]) {
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (o.matchName === "ADBE Vector Shape") {
    const v = (o.value ?? {}) as { vertices?: number[][]; inTangents?: number[][]; outTangents?: number[][] };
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
      out.push(d);
    }
  }
  if (Array.isArray(o.properties)) collect(o.properties, out);
}

for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const d = JSON.parse(readFileSync(join(dir, file), "utf8"));
  const comp = d.comp ?? d;
  const parts: string[] = [];
  let i = 0;
  for (const l of comp.layers ?? []) {
    if (!l.shapes) continue;
    const paths: string[] = [];
    collect(l.shapes, paths);
    if (!paths.length) continue;
    const c = COLOURS[i % COLOURS.length];
    for (const p of paths) {
      parts.push(`<path d="${p}" fill="${c}" fill-opacity="0.5" stroke="${c}" stroke-width="1.5"/>`);
    }
    i++;
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}" viewBox="0 0 ${comp.width} ${comp.height}">` +
    `<rect width="100%" height="100%" fill="#ffffff"/>` + parts.join("") + `</svg>`;
  const name = file.replace(/\.json$/, "").replace(/[^A-Za-z0-9]+/g, "_");
  writeFileSync(join(outDir, name + ".svg"), svg);
  console.log(name);
}
