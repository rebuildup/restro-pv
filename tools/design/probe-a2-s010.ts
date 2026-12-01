// STROKE_010_runs4: where do its visible points land? bbox + cluster check
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo } from "../../video/src/design/choreography.ts";
const g = glyphData();
const choreo = createA2Choreo(g.strokes);
const s = g.strokes.find((x) => x.name === "STROKE_010_runs4")!;
// per-rel screen bbox of visible points
for (let rel = 0; rel <= 2.1; rel += 0.3) {
  const field = choreo.fieldAt(rel);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
  for (const p of s.points) {
    const sc = choreo.toScreen(choreo.strokePoint(s.name, p, rel), field);
    if (sc[0] >= 480 && sc[0] <= 1080 && sc[1] >= 0 && sc[1] <= 1080) {
      n++;
      x0 = Math.min(x0, sc[0]); y0 = Math.min(y0, sc[1]);
      x1 = Math.max(x1, sc[0]); y1 = Math.max(y1, sc[1]);
    }
  }
  console.log(`rel ${rel.toFixed(1)}: visPts=${n} bbox=[${x0 === 1e9 ? "-" : x0.toFixed(0)},${y0 === 1e9 ? "-" : y0.toFixed(0)} .. ${x1 === -1e9 ? "-" : x1.toFixed(0)},${y1 === -1e9 ? "-" : y1.toFixed(0)}]`);
}
