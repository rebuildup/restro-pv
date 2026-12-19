import { compStrokes } from "../../video/src/scenes/glyph.tsx";
import { applyMasterPatches } from "../../video/src/ae/masterPatch.ts";
applyMasterPatches();
const POSE = 1.79166666666667;
const { strokes } = compStrokes("master", { indices: [239, 254], poseT: POSE });
const by = new Map(strokes.map((s) => [s.name, s]));
for (const n of ["STROKE_016_runs4", "STROKE_015_runs4", "STROKE_017_runs4"]) {
  const s = by.get(n)!;
  console.log(n, "bbox", s.bbox.map((v) => v.toFixed(1)).join(","));
}
const v = by.get("STROKE_016_runs4")!.bbox;
const a = by.get("STROKE_015_runs4")!.bbox;
const b = by.get("STROKE_017_runs4")!.bbox;
const cross = (p: number[], q: number[]) => {
  const x0 = Math.max(p[0], q[0]), x1 = Math.min(p[2], q[2]);
  const y0 = Math.max(p[1], q[1]), y1 = Math.min(p[3], q[3]);
  return [(x0 + x1) / 2, (y0 + y1) / 2];
};
console.log("CROSSINGS", JSON.stringify([cross(v, a), cross(v, b)].map((c) => c.map((x) => Math.round(x * 100) / 100))));
const others = strokes.filter((s) => !["STROKE_016_runs4","STROKE_015_runs4","STROKE_017_runs4"].includes(s.name));
let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
for (const s of others) { x0=Math.min(x0,s.bbox[0]); y0=Math.min(y0,s.bbox[1]); x1=Math.max(x1,s.bbox[2]); y1=Math.max(y1,s.bbox[3]); }
console.log("others union", [x0,y0,x1,y1].map((v)=>v.toFixed(1)).join(","));
