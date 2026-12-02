// Measure the CONCEALED stretch of every stroke of every dumped character,
// using the FILM'S OWN renderer (video/src/ae/shapes.tsx) rasterised by
// resvg, so compound paths keep their holes exactly as the film draws them.
//
//   bun tools/probe/overlap-real.ts "<tree dir>" [--png <out dir>]
//
// Why this tool exists. The earlier ranking (tools/probe/overlap-rank.ts)
// filled a shape group's contours separately, so a hole was counted as ink
// and every stroke that passed through a hole looked fully hidden. The
// film's own renderer does not do that: it emits ONE path per group with the
// group's fill rule, so a ring is a ring. Any claim about a "hidden stroke"
// must therefore be measured on the film's own pixels, not on a
// re-implementation of the fill rule.
//
// What is reported, per stroke:
//   * the share of the stroke's ink that lies under another stroke's ink;
//   * the longest contiguous concealed run, in pixels, along the stroke's
//     own principal axis — the part a viewer cannot see;
//   * the character-level maximum of the above.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { VectorShapes } from "../../video/src/ae/shapes.tsx";

interface Dump {
  comp?: {
    name: string;
    width: number;
    height: number;
    layers?: Array<{ name: string; shapes?: unknown }>;
  };
  name?: string;
  width?: number;
  height?: number;
  layers?: Array<{ name: string; shapes?: unknown }>;
}

/** One layer's ink, as the film draws it. */
function layerMask(
  comp: { width: number; height: number },
  shapes: unknown,
): { w: number; h: number; mask: Uint8Array } | null {
  const markup = renderToStaticMarkup(
    React.createElement(VectorShapes, { node: shapes as never, t: 0 }) as never,
  );
  // A transparent background: the alpha channel is the ink. An opaque
  // background would make every pixel "ink".
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}" viewBox="0 0 ${comp.width} ${comp.height}">${markup}</svg>`;
  const r = new Resvg(svg, { fitTo: { mode: "width", value: comp.width } });
  const pix = r.render();
  const w = pix.width;
  const h = pix.height;
  const px = pix.pixels;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  return { w, h, mask };
}

/**
 * The longest contiguous concealed stretch of one stroke, measured along
 * the stroke's own principal axis: the stroke's ink is projected onto the
 * axis of its covariance, and the longest run of covered pixels on that
 * axis is the part no viewer can see.
 */
function concealedRun(
  mask: Uint8Array,
  cover: Uint8Array,
  w: number,
  h: number,
): { run: number; axis: [number, number]; from: [number, number]; to: [number, number] } {
  // the stroke's ink pixels
  const pts: Array<[number, number]> = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) pts.push([x, y]);
    }
  }
  if (pts.length < 4) return { run: 0, axis: [1, 0], from: [0, 0], to: [0, 0] };
  const n = pts.length;
  let mx = 0;
  let my = 0;
  for (const p of pts) {
    mx += p[0];
    my += p[1];
  }
  mx /= n;
  my /= n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of pts) {
    const dx = p[0] - mx;
    const dy = p[1] - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  // the principal axis
  const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ax = Math.cos(theta);
  const ay = Math.sin(theta);
  // project every pixel of the bounding box onto the axis
  let min = Infinity;
  let max = -Infinity;
  const proj: number[] = [];
  for (const p of pts) {
    const t = (p[0] - mx) * ax + (p[1] - my) * ay;
    proj.push(t);
    if (t < min) min = t;
    if (t > max) max = t;
  }
  // for each axis position, is the whole stroke covered there?
  const span = Math.max(1, Math.ceil(max - min) + 1);
  const covered = new Uint32Array(span);
  const total = new Uint32Array(span);
  for (const p of pts) {
    const t = Math.round((p[0] - mx) * ax + (p[1] - my) * ay) - Math.floor(min);
    if (t < 0 || t >= span) continue;
    total[t] += 1;
    if (cover[p[1] * w + p[0]]) covered[t] += 1;
  }
  // The longest run of positions where the stroke's WHOLE cross-section
  // is covered — a stretch no viewer can see. A position that is only
  // partly covered is still visible, and counting it would inflate the
  // result (the earlier version of this tool did exactly that).
  let best = 0;
  let bestAt = -1;
  let run = 0;
  for (let i = 0; i < span; i++) {
    if (total[i] > 0 && covered[i] === total[i]) {
      run++;
      if (run > best) {
        best = run;
        bestAt = i - run + 1;
      }
    } else run = 0;
  }
  const at = (t: number): [number, number] => [mx + t * ax, my + t * ay];
  return {
    run: best,
    axis: [ax, ay],
    from: at(min + bestAt),
    to: at(min + bestAt + best),
  };
}

const dir = process.argv[2] ?? ".";
const pngIndex = process.argv.indexOf("--png");
const pngDir = pngIndex >= 0 ? process.argv[pngIndex + 1] : null;
if (pngDir) mkdirSync(pngDir, { recursive: true });

const rows: string[] = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_"))) {
  const raw = JSON.parse(readFileSync(join(dir, file), "utf8")) as Dump;
  const comp = raw.comp ?? (raw as Dump["comp"]);
  if (!comp) continue;
  const layers = (comp.layers ?? []).filter((l) => l.shapes);
  if (layers.length < 2) continue;
  const masks: Array<{ name: string; m: Uint8Array; area: number; w: number; h: number }> = [];
  for (const l of layers) {
    const r = layerMask(comp, l.shapes);
    if (!r) continue;
    let area = 0;
    for (let i = 0; i < r.mask.length; i++) area += r.mask[i];
    if (!area) continue;
    masks.push({ name: l.name, m: r.mask, area, w: r.w, h: r.h });
  }
  if (masks.length < 2) continue;
  const w = masks[0].w;
  const h = masks[0].h;
  let best = { name: "", under: "", hidden: 0, run: 0, area: 0 };
  for (const s of masks) {
    const cover = new Uint8Array(w * h);
    for (const o of masks) {
      if (o.name === s.name) continue;
      for (let i = 0; i < cover.length; i++) if (o.m[i]) cover[i] = 1;
    }
    let hidden = 0;
    for (let i = 0; i < s.m.length; i++) if (s.m[i] && cover[i]) hidden++;
    const c = concealedRun(s.m, cover, w, h);
    if (c.run > best.run || (c.run === best.run && hidden > best.hidden)) {
      let under = "";
      let uc = 0;
      for (const o of masks) {
        if (o.name === s.name) continue;
        let cc = 0;
        for (let i = 0; i < s.m.length; i++) if (s.m[i] && o.m[i]) cc++;
        if (cc > uc) {
          uc = cc;
          under = o.name;
        }
      }
      best = { name: s.name, under, hidden, run: c.run, area: s.area };
    }
  }
  rows.push(
    `${comp.name}\tstrokes=${masks.length}\tconcealed: ${best.name} run=${best.run}px hidden=${((best.hidden / best.area) * 100).toFixed(0)}% under ${best.under}`,
  );
  if (pngDir) {
    // an image of the character with the best stroke singled out
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#ffffff"/>` +
      masks
        .map((s) => `<g fill="${s.name === best.name ? "#e51515" : "#1f1f1f"}">${renderToStaticMarkup(
          React.createElement(VectorShapes, { node: (layers.find((l) => l.name === s.name)?.shapes ?? {}) as never, t: 0 }) as never,
        )}</g>`)
        .join("") +
      `</svg>`;
    const r = new Resvg(svg, { fitTo: { mode: "width", value: 900 } });
    writeFileSync(join(pngDir, file.replace(/[^A-Za-z0-9]+/g, "_") + ".png"), r.render().asPng());
  }
}
rows.sort((a, b) => {
  const pa = Number(/run=(\d+)px/.exec(a)?.[1] ?? 0);
  const pb = Number(/run=(\d+)px/.exec(b)?.[1] ?? 0);
  return pb - pa;
});
console.log(rows.join("\n"));
