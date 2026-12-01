// For each stroke: visible (on-stage, in-frame) area estimate + whether it touches top edge
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo } from "../../video/src/design/choreography.ts";
const g = glyphData();
const choreo = createA2Choreo(g.strokes);
for (const s of g.strokes) {
  let vis = 0, tot = 0, topTouch = 0;
  for (let rel = 0; rel <= 2.1; rel += 0.1) {
    const field = choreo.fieldAt(rel);
    for (const p of s.points) {
      const sc = choreo.toScreen(choreo.strokePoint(s.name, p, rel), field);
      tot++;
      if (sc[0] >= 480 && sc[0] <= 1080 && sc[1] >= 0 && sc[1] <= 1080) vis++;
      if (sc[1] < 8 && sc[0] >= 480) topTouch++;
    }
  }
  console.log(`${s.name}: visible ${((100 * vis) / tot).toFixed(0)}%  topEdgePts=${topTouch}`);
}
