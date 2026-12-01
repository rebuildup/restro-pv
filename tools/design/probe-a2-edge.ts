// Which A2 ink strokes approach the stage clip (screen x=480) or frame edges?
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo } from "../../video/src/design/choreography.ts";
const g = glyphData();
const choreo = createA2Choreo(g.strokes);
for (const s of g.strokes) {
  let minX = 1e9;
  for (let rel = 0; rel <= 2.1; rel += 0.1) {
    const field = choreo.fieldAt(rel);
    for (const p of s.points) {
      const sc = choreo.toScreen(choreo.strokePoint(s.name, p, rel), field);
      if (sc[0] < minX) minX = sc[0];
    }
  }
  console.log(`${s.name}: minScreenX ${minX.toFixed(0)}`);
}
