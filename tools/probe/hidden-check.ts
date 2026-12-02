// Render one comp with a chosen stroke filled solid on top of the rest,
// to see directly whether that stroke is hidden by the others' ink.
//   bun tools/probe/hidden-check.ts "<dump.json>" <stroke name>
import { readFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const [file, cover] = process.argv.slice(2);
const d = JSON.parse(readFileSync(file, "utf8"));
const comp = d.comp ?? d;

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
      let dd = `M ${vs[0][0]} ${vs[0][1]}`;
      for (let i = 0; i < vs.length; i++) {
        const j = (i + 1) % vs.length;
        const o1 = ot[i] ?? [0, 0];
        const i1 = it[j] ?? [0, 0];
        dd += ` C ${vs[i][0] + o1[0]} ${vs[i][1] + o1[1]} ${vs[j][0] + i1[0]} ${vs[j][1] + i1[1]} ${vs[j][0]} ${vs[j][1]}`;
      }
      dd += " Z";
      out.push(dd);
    }
  }
  if (Array.isArray(o.properties)) collect(o.properties, out);
}

const parts: string[] = [];
const coverParts: string[] = [];
for (const l of comp.layers ?? []) {
  if (!l.shapes) continue;
  const paths: string[] = [];
  collect(l.shapes, paths);
  if (!paths.length) continue;
  const isCover = l.name === cover;
  for (const p of paths) {
    if (isCover) coverParts.push(`<path d="${p}" fill="#111111" fill-opacity="0.85"/>`);
    else parts.push(`<path d="${p}" fill="#d62728" fill-opacity="0.55" stroke="#d62728" stroke-width="1.5"/>`);
  }
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}"><rect width="100%" height="100%" fill="#ffffff"/>${parts.join("")}${coverParts.join("")}</svg>`;
const r = new Resvg(svg, { fitTo: { mode: "width", value: 900 } });
process.stdout.write(r.render().asPng());
