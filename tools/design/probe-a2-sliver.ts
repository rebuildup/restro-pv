// Scratch probe: which A2 hero strokes are visible near the stage's left
// edge (screen x ~480-620) during the jolt, and how much of each shows.
import { SCENE_A2, createA2Choreo } from "../../video/src/design/choreography.ts";
import { compStrokes } from "../../video/src/scenes/glyph.tsx";

const { strokes: raw } = compStrokes(SCENE_A2.compName, {
  indices: SCENE_A2.layerIndexRange,
  poseT: SCENE_A2.poseT,
});
const picked = raw.filter((s) => /^STROKE_\d+_runs[456]$/.test(s.name));
const geoms = picked.map((s) => ({
  name: s.name,
  bbox: s.bbox as [number, number, number, number],
  center: s.center as [number, number],
  points: s.points as Array<[number, number]>,
}));
const a2 = createA2Choreo(geoms);
const byName = new Map(geoms.map((g) => [g.name, g]));

function screenBBox(name: string, rel: number) {
  const field = a2.fieldAt(rel);
  const g = byName.get(name)!;
  const corners = (
    [
      [g.bbox[0], g.bbox[1]],
      [g.bbox[2], g.bbox[1]],
      [g.bbox[2], g.bbox[3]],
      [g.bbox[0], g.bbox[3]],
    ] as Array<[number, number]>
  ).map((p) => a2.strokePoint(name, p, rel));
  const sp = corners.map((p) => a2.toScreen(p, field));
  return {
    minX: Math.min(...sp.map((p) => p[0])),
    maxX: Math.max(...sp.map((p) => p[0])),
    minY: Math.min(...sp.map((p) => p[1])),
    maxY: Math.max(...sp.map((p) => p[1])),
  };
}

for (const rel of [0.3, 0.375, 0.42, 0.5, 0.7]) {
  console.log(`--- rel ${rel} (t ${(SCENE_A2.t0 + rel).toFixed(3)})`);
  for (const g of geoms) {
    const b = screenBBox(g.name, rel);
    // strokes intersecting the left-edge band x in [480, 640]
    if (b.maxX > 480 && b.minX < 640) {
      console.log(
        `${g.name.padEnd(24)} screen x ${b.minX.toFixed(0)}..${b.maxX.toFixed(0)}  y ${b.minY.toFixed(0)}..${b.maxY.toFixed(0)}  w ${(b.maxX - b.minX).toFixed(0)}`,
      );
    }
  }
}
