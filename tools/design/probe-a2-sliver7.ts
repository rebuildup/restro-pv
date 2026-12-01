// STROKE_004_runs4 screen bbox across the whole A2 scene
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo } from "../../video/src/design/choreography.ts";
const g = glyphData();
const choreo = createA2Choreo(g.strokes);
const s = g.strokes.find((x) => x.name === "STROKE_004_runs4")!;
for (let rel = 0; rel <= 2.1; rel += 0.15) {
  const field = choreo.fieldAt(rel);
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of s.points) {
    const sc = choreo.toScreen(choreo.strokePoint(s.name, p, rel), field);
    minX = Math.min(minX, sc[0]); maxX = Math.max(maxX, sc[0]);
    minY = Math.min(minY, sc[1]); maxY = Math.max(maxY, sc[1]);
  }
  console.log(`rel ${rel.toFixed(2)}: s[${minX.toFixed(0)},${minY.toFixed(0)} .. ${maxX.toFixed(0)},${maxY.toFixed(0)}]`);
}
