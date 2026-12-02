import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CompView } from "../../video/src/ae/layer.tsx";
import { GENERATED_COMPS } from "../../video/src/ae/project.ts";
import { AE_RENDER_CAMERA } from "../../video/src/design/rig.ts";

const comp = GENERATED_COMPS.find((c) => c.name === "bunkai");
if (!comp) throw new Error("no bunkai comp");
console.log("layers:", comp.layers.length);
for (const l of comp.layers) {
  console.log(" ", l.index, l.name, l.kind, "in", l.inPoint, "out", l.outPoint, "parent", l.parentIndex ?? "-", "shapes", l.shapes ? "yes" : "no");
}
const ctx = {
  comps: GENERATED_COMPS,
  footage: [],
  camera: AE_RENDER_CAMERA,
  matteMap: [],
};
for (const t of [0.1, 0.5, 1.0]) {
  const html = renderToStaticMarkup(React.createElement(CompView, { comp, ctx, t, isRoot: true }) as never);
  console.log("t", t, "markup length", html.length, "paths", (html.match(/<path/g) || []).length);
}
