// Scene A2 subject survey: dump per-stroke geometry for a NEWMAT2
// decomposition so the A2 redesign can be staged from measured numbers
// instead of guesses.
//
//   bun tools/probe/a2-subject.ts "NEWMAT 東 gothic" [poseT]
//
// Prints JSON: comp size, draw order (dump order = AE stack, first is
// topmost), per-stroke bbox/center/point-count, the whole-character
// bbox, and — when verification/rec-newmat2/occlusion.json is present —
// which strokes the rasterised measurement found fully hidden and under
// which occluder.

import { readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { compStrokes } from "../../video/src/scenes/glyph.tsx";
import { compByName } from "../../video/src/ae/project.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

const compName = process.argv[2] ?? "NEWMAT 東 gothic";
const poseT = Number(process.argv[3] ?? 0.5);

const { comp, strokes } = compStrokes(compName, {
  pattern: /^STROKE_/,
  poseT,
});
if (!strokes.length) throw new Error(`no STROKE_ layers in ${compName}`);

// AE stack order: layer.index ascending is the dump order; index 1 is
// the TOPMOST layer in AE's layer panel.
const byIndex = [...strokes].sort((a, b) => a.layer.index - b.layer.index);

let minX = 1e9,
  minY = 1e9,
  maxX = -1e9,
  maxY = -1e9;
for (const s of strokes)
  for (const [x, y] of s.points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

// Fully-hidden strokes per the rasterised occlusion measurement.
const hidden = new Map<string, string[]>();
try {
  const occ = JSON.parse(
    readFileSync(
      join(ROOT, "verification", "rec-newmat2", "occlusion.json"),
      "utf8",
    ),
  ) as {
    chars?: Array<{
      char?: string;
      face?: string;
      fullyHidden?: Array<{ stroke: string; under: string }>;
    }>;
    results?: unknown;
  };
  // The JSON shape is tool-defined; tolerate a few layouts.
  const results =
    (occ as { results?: Array<{ comp?: string; fullyHidden?: Array<{ stroke: string; under: string }> }> })
      .results ?? [];
  const row = results.find((r) => r.comp === compName);
  for (const h of row?.fullyHidden ?? []) {
    hidden.set(h.stroke, [...(hidden.get(h.stroke) ?? []), h.under]);
  }
} catch {
  // occlusion.json absent or differently shaped — geometry still prints.
}

const out = {
  comp: compName,
  compSize: [comp?.width, comp?.height],
  poseT,
  charBBox: [minX, minY, maxX, maxY],
  charCenter: [(minX + maxX) / 2, (minY + maxY) / 2],
  strokes: byIndex.map((s) => ({
    index: s.layer.index,
    name: s.name,
    bbox: s.bbox.map((v) => Math.round(v * 10) / 10),
    center: s.center.map((v) => Math.round(v * 10) / 10),
    points: s.points.length,
    fullyHiddenUnder: hidden.get(s.name) ?? [],
  })),
};
console.log(JSON.stringify(out, null, 2));
