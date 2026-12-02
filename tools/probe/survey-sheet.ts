// One contact sheet of every dumped character comp, each drawn with its
// strokes in different colours, so the real decompositions can be
// compared by eye.
//   bun tools/probe/survey-sheet.ts "<tree dir>" "<out png>"
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";

const [dir, out] = process.argv.slice(2);
if (!dir || !out) throw new Error("usage: survey-sheet.ts <tree dir> <out png>");

const COLOURS = ["#e51515", "#1f77b4", "#2ca02c", "#9467bd", "#ff7f0e", "#8c564b", "#17becf", "#7f7f7f", "#bcbd22", "#e377c2", "#8c564b", "#17becf"];

function collect(node: unknown, res: string[]) {
  if (Array.isArray(node)) {
    for (const n of node) collect(n, res);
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
      res.push(d);
    }
  }
  if (Array.isArray(o.properties)) collect(o.properties, res);
}

const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const CW = 320;
const CH = 180;
const cols = 6;
const rows = Math.ceil(files.length / cols);
const parts: string[] = [];
files.forEach((file, idx) => {
  const d = JSON.parse(readFileSync(join(dir, file), "utf8"));
  const comp = d.comp ?? d;
  const name = comp.name ?? file;
  const ox = (idx % cols) * CW;
  const oy = Math.floor(idx / cols) * CH;
  let i = 0;
  const body: string[] = [];
  for (const l of comp.layers ?? []) {
    if (!l.shapes) continue;
    const paths: string[] = [];
    collect(l.shapes, paths);
    if (!paths.length) continue;
    const c = COLOURS[i % COLOURS.length];
    for (const p of paths) body.push(`<path d="${p}" fill="${c}" fill-opacity="0.45" stroke="${c}" stroke-width="1.2"/>`);
    i++;
  }
  parts.push(`<g transform="translate(${ox} ${oy})">`);
  parts.push(`<rect x="0" y="0" width="${CW}" height="${CH}" fill="#ffffff" stroke="#cccccc"/>`);
  parts.push(`<g transform="translate(${CW / 2 - 141} ${CH / 2 - 79}) scale(0.22)">${body.join("")}</g>`);
  parts.push(`<text x="6" y="16" font-size="13" fill="#111">${name} (${(comp.layers ?? []).length - 1} strokes)</text>`);
  parts.push("</g>");
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CW}" height="${rows * CH}"><rect width="100%" height="100%" fill="#eeeeee"/>${parts.join("")}</svg>`;
const r = new Resvg(svg, { fitTo: { mode: "width", value: 1900 } });
writeFileSync(out, r.render().asPng());
console.log("wrote " + out + " (" + files.length + " comps)");
