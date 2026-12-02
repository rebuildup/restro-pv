// Inspect a dumped character's stroke structure with the FILM'S OWN
// renderer.
//
//   bun tools/probe/layer-paint.ts "<dump.json>" "<out png>" [--sheet]
//
// Default: every stroke painted in its own colour, in the AE stack order
// (the first layer of the dump is the topmost, as AE lists it).
//
// With --sheet: each stroke on its own, tiled, so the shape of every
// single stroke can be looked at.

import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VectorShapes } from "../../video/src/ae/shapes.tsx";

const COLOURS = [
  "#e51515",
  "#1f77b4",
  "#2ca02c",
  "#9467bd",
  "#ff7f0e",
  "#8c564b",
  "#17becf",
  "#bcbd22",
  "#e377c2",
  "#7f7f7f",
  "#aec7e8",
  "#ffbb78",
  "#98df8a",
  "#ff9896",
  "#c5b0d5",
  "#c49c94",
  "#f7b6d2",
  "#dbdb8d",
  "#9edae5",
  "#393b79",
  "#5254a3",
  "#8ca252",
  "#6b6ecf",
  "#bd9e39",
  "#ad494a",
  "#8c6d31",
  "#843c39",
  "#7b4173",
  "#3182bd",
  "#31a354",
];

const args = process.argv.slice(2);
const file = args[0];
const out = args[1];
const sheet = args.includes("--sheet");
const d = JSON.parse(readFileSync(file, "utf8"));
const comp = d.comp ?? d;

/** The layer's own markup, with every fill replaced by one colour. */
function markupOf(shapes: unknown, colour: string): string {
  const markup = renderToStaticMarkup(
    React.createElement(VectorShapes, { node: shapes as never, t: 0 }) as never,
  );
  return markup.replace(/fill="[^"]*"/g, `fill="${colour}"`);
}

const layers = (comp.layers ?? []).filter(
  (l: { name: string; shapes?: unknown }) => l.shapes,
) as Array<{ name: string; shapes: unknown }>;
console.log(
  layers
    .map((l: { name: string }, i: number) => `${i}:${l.name}=${COLOURS[i % COLOURS.length]}`)
    .join(" "),
);

const W = comp.width;
const H = comp.height;
let svg: string;
if (sheet) {
  const cols = Math.min(4, layers.length);
  const rows = Math.ceil(layers.length / cols);
  const cellW = Math.round(W / 2);
  const cellH = Math.round(H / 2);
  const cells = layers
    .map((l: { name: string; shapes: unknown }, i: number) => {
      const x = (i % cols) * cellW;
      const y = Math.floor(i / cols) * cellH;
      return `<g transform="translate(${x} ${y}) scale(${cellW / W} ${cellH / H})">${markupOf(l.shapes, COLOURS[i % COLOURS.length])}</g>`;
    })
    .join("");
  svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cellW * cols}" height="${cellH * rows}" viewBox="0 0 ${cellW * cols} ${cellH * rows}"><rect width="100%" height="100%" fill="#ffffff"/>${cells}</svg>`;
} else {
  // AE lists the topmost layer first, so the drawing order is reversed.
  const cells = layers
    .map((l: { name: string; shapes: unknown }, i: number) =>
      markupOf(l.shapes, COLOURS[i % COLOURS.length]),
    )
    .reverse()
    .join("");
  svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#ffffff"/>${cells}</svg>`;
}
const r = new Resvg(svg, { fitTo: { mode: "width", value: 900 } });
writeFileSync(out, r.render().asPng());
console.log("wrote " + out);
