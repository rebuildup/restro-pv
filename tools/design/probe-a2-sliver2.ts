import { SCENE_A2, createA2Choreo } from "C:/Users/rebui/Desktop/restro-pv-23/video/src/design/choreography.ts";
import { compStrokes } from "C:/Users/rebui/Desktop/restro-pv-23/video/src/scenes/glyph.tsx";
const { strokes: raw } = compStrokes(SCENE_A2.compName, { indices: SCENE_A2.layerIndexRange, poseT: SCENE_A2.poseT });
const picked = raw.filter((s) => /^STROKE_\d+_runs[456]$/.test(s.name));
const geoms = picked.map((s) => ({ name: s.name, bbox: s.bbox as any, center: s.center as any, points: s.points as any }));
const a2 = createA2Choreo(geoms);
const byName = new Map(geoms.map((g) => [g.name, g]));
function bb(name: string, rel: number) {
  const f = a2.fieldAt(rel); const g = byName.get(name)!;
  const cs = ([[g.bbox[0],g.bbox[1]],[g.bbox[2],g.bbox[1]],[g.bbox[2],g.bbox[3]],[g.bbox[0],g.bbox[3]]] as any).map((p:any)=>a2.strokePoint(name,p,rel));
  const sp = cs.map((p:any)=>a2.toScreen(p,f));
  return [Math.min(...sp.map((p:any)=>p[0])), Math.max(...sp.map((p:any)=>p[0]))].map(v=>v.toFixed(0)).join("..");
}
for (const rel of [0, 0.9, 1.2, 1.5, 1.75, 2.0]) console.log("rel",rel,"014:",bb("STROKE_014_runs4",rel),"016:",bb("STROKE_016_runs4",rel));
