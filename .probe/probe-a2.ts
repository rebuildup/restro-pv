import { applyMasterPatches } from "../video/src/ae/masterPatch.ts";
import { SCENE_A2, createA2Choreo } from "../video/src/design/choreography.ts";
import { compStrokes } from "../video/src/scenes/glyph.tsx";

applyMasterPatches();

const { strokes } = compStrokes("master", {
  indices: SCENE_A2.layerIndexRange,
  poseT: SCENE_A2.poseT,
});

const geom = strokes.map((s) => ({
  name: s.name,
  bbox: s.bbox as [number, number, number, number],
  center: s.center as [number, number],
}));

const choreo = createA2Choreo(geom);

const screenBox = (name: string, rel: number) => {
  const g = geom.find((x) => x.name === name)!;
  const [dx, dy] = choreo.strokeDelta(name, rel);
  const rot = choreo.strokeRot(name, rel);
  const f = choreo.fieldAt(rel);
  const rad = (rot * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  const pts: Array<[number, number]> = [
    [g.bbox[0], g.bbox[1]],
    [g.bbox[2], g.bbox[1]],
    [g.bbox[2], g.bbox[3]],
    [g.bbox[0], g.bbox[3]],
  ];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [px, py] of pts) {
    const rx = px - g.center[0];
    const ry = py - g.center[1];
    const cx = g.center[0] + rx * cs - ry * sn + dx;
    const cy = g.center[1] + rx * sn + ry * cs + dy;
    const [sx, sy] = choreo.toScreen([cx, cy], f);
    x0 = Math.min(x0, sx); y0 = Math.min(y0, sy);
    x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
  }
  return { x0, y0, x1, y1, rot };
};

const overlap = (a: number[], b: number[]) =>
  Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 &&
  Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0;

for (const rel of [0, 0.2, 0.3, 0.42, 0.7, 1.0, 1.125, 1.3, 1.6, 1.9]) {
  const f = choreo.fieldAt(rel);
  const v = screenBox("STROKE_016_runs4", rel);
  const h1 = screenBox("STROKE_015_runs4", rel);
  const h2 = screenBox("STROKE_017_runs4", rel);
  const others = geom
    .filter((g) => !SCENE_A2.crossNames.includes(g.name as never))
    .map((g) => {
      const b = screenBox(g.name, rel);
      return { name: g.name, vis: b.x1 > 480 && b.x0 < 1080 && b.y1 > 0 && b.y0 < 1080,
        x0: Math.round(b.x0), y0: Math.round(b.y0), x1: Math.round(b.x1), y1: Math.round(b.y1) };
    })
    .filter((o) => o.vis);
  console.log(`rel ${rel.toFixed(2)} (t ${(SCENE_A2.t0 + rel).toFixed(3)}) zoom ${f.zoom.toFixed(3)} op ${f.opacity.toFixed(2)}`);
  console.log(`   V  x ${v.x0.toFixed(0)}..${v.x1.toFixed(0)} y ${v.y0.toFixed(0)}..${v.y1.toFixed(0)} rot ${v.rot.toFixed(1)}`);
  console.log(`   H1 x ${h1.x0.toFixed(0)}..${h1.x1.toFixed(0)} y ${h1.y0.toFixed(0)}..${h1.y1.toFixed(0)} rot ${h1.rot.toFixed(1)}`);
  console.log(`   H2 x ${h2.x0.toFixed(0)}..${h2.x1.toFixed(0)} y ${h2.y0.toFixed(0)}..${h2.y1.toFixed(0)} rot ${h2.rot.toFixed(1)}`);
  console.log(`   overlap V/H1 ${overlap([v.x0,v.y0,v.x1,v.y1],[h1.x0,h1.y0,h1.x1,h1.y1])} V/H2 ${overlap([v.x0,v.y0,v.x1,v.y1],[h2.x0,h2.y0,h2.x1,h2.y1])}`);
  console.log(`   other strokes on stage: ${others.map((o) => `${o.name}@${o.x0},${o.y0}-${o.x1},${o.y1}`).join(" ") || "(none)"}`);
}
