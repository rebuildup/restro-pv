// Which A2 hero stroke paints inside screen box x[470,540] y[280,400] at rel .375?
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

const rel = 0.375;
const field = a2.fieldAt(rel);
const X0 = 470, X1 = 540, Y0 = 280, Y1 = 400;
for (const g of geoms) {
  const sp = g.points.map((p) =>
    a2.toScreen(a2.strokePoint(g.name, p, rel), field),
  );
  const inside = sp.filter(
    (p) => p[0] >= X0 && p[0] <= X1 && p[1] >= Y0 && p[1] <= Y1,
  );
  if (!inside.length) continue;
  const xs = inside.map((p) => p[0]);
  const ys = inside.map((p) => p[1]);
  console.log(
    `${g.name}: ${inside.length} pts in box, x ${Math.min(...xs).toFixed(0)}..${Math.max(...xs).toFixed(0)} y ${Math.min(...ys).toFixed(0)}..${Math.max(...ys).toFixed(0)}  (comp bbox ${g.bbox.map((v) => v.toFixed(0))})`,
  );
}
