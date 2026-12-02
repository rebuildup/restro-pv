// Render a dumped comp's shape layers with the FILM'S OWN shape renderer,
// so what the film would draw can be seen.
//   bun tools/probe/render-comp.tsx "<dump.json>" "<out png>"
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { VectorShapes } from "../../video/src/ae/shapes.tsx";

const [file, out] = process.argv.slice(2);
const d = JSON.parse(readFileSync(file, "utf8"));
const comp = d.comp ?? d;

const COLOURS = ["#e51515", "#1f77b4", "#2ca02c", "#9467bd", "#ff7f0e", "#8c564b", "#17becf"];
const parts: string[] = [];
let i = 0;
for (const l of comp.layers ?? []) {
  if (!l.shapes) continue;
  const markup = renderToStaticMarkup(
    React.createElement(
      "g",
      { transform: `translate(${i * 4} ${i * 4})` },
      React.createElement(VectorShapes, { node: l.shapes, t: 0 }),
    ) as never,
  );
  parts.push(`<g fill="${COLOURS[i % COLOURS.length]}" fill-opacity="0.75">${markup}</g>`);
  i++;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}" viewBox="0 0 ${comp.width} ${comp.height}"><rect width="100%" height="100%" fill="#ffffff"/>${parts.join("")}</svg>`;
const r = new Resvg(svg, { fitTo: { mode: "width", value: 900 } });
writeFileSync(out, r.render().asPng());
console.log("wrote " + out);
