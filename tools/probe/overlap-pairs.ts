// The PAIRS of strokes that overlap most, per dumped character, measured
// on the FILM'S OWN rendering (video/src/ae/shapes.tsx rasterised by
// resvg), so a compound path keeps its holes.
//
//   bun tools/probe/overlap-pairs.ts "<tree dir>"
//
// The metric is deliberately plain: for every pair, the share of the
// SMALLER stroke's ink that lies under the larger one's ink. A pair that
// shares a long stretch is a case where a naive cut of the silhouette
// cannot tell where one stroke ends and the other begins.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { PropNode } from "../../pv/model/types.ts";
import { VectorShapes } from "../../video/src/ae/shapes.tsx";

const dir = process.argv[2] ?? ".";
const rows: string[] = [];

for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_"))) {
  const raw = JSON.parse(readFileSync(join(dir, file), "utf8")) as {
    comp?: {
      name: string;
      width: number;
      height: number;
      layers?: Array<{ name: string; shapes?: PropNode }>;
    };
  };
  const comp = raw.comp;
  if (!comp) continue;
  const strokes: Array<{ name: string; m: Uint8Array; area: number; w: number; h: number }> = [];
  for (const l of comp.layers ?? []) {
    if (!l.shapes) continue;
    const markup = renderToStaticMarkup(
      React.createElement(VectorShapes, { node: l.shapes, t: 0 }) as never,
    );
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}" viewBox="0 0 ${comp.width} ${comp.height}">${markup}</svg>`;
    const pix = new Resvg(svg, { fitTo: { mode: "width", value: comp.width } }).render();
    const m = new Uint8Array(pix.width * pix.height);
    for (let i = 0; i < m.length; i++) m[i] = pix.pixels[i * 4 + 3] > 127 ? 1 : 0;
    let area = 0;
    for (let i = 0; i < m.length; i++) area += m[i];
    if (!area) continue;
    strokes.push({ name: l.name, m, area, w: pix.width, h: pix.height });
  }
  if (strokes.length < 2) continue;
  let best = { a: "", b: "", frac: 0, px: 0 };
  for (let i = 0; i < strokes.length; i++) {
    for (let j = i + 1; j < strokes.length; j++) {
      const s = strokes[i];
      const o = strokes[j];
      let c = 0;
      for (let k = 0; k < s.m.length; k++) if (s.m[k] && o.m[k]) c++;
      const frac = c / Math.min(s.area, o.area);
      if (frac > best.frac) best = { a: s.name, b: o.name, frac, px: c };
    }
  }
  if (best.frac <= 0) continue;
  rows.push(
    `${comp.name}\tstrokes=${strokes.length}\ttop overlap: ${best.a} x ${best.b} ${(best.frac * 100).toFixed(0)}% of the smaller (${best.px}px)`,
  );
}
rows.sort((a, b) => {
  const pa = Number(/(\d+)% of the smaller/.exec(a)?.[1] ?? 0);
  const pb = Number(/(\d+)% of the smaller/.exec(b)?.[1] ?? 0);
  return pb - pa;
});
console.log(rows.join("\n"));
