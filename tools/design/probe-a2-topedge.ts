// Strokes whose screen bbox touches the top frame edge (minY < 8) during A2
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo } from "../../video/src/design/choreography.ts";
const g = glyphData();
const choreo = createA2Choreo(g.strokes);
for (const s of g.strokes) {
  let minY = 1e9, maxXat = -1, minXat = 1e9;
  for (let rel = 0; rel <= 2.1; rel += 0.1) {
    const field = choreo.fieldAt(rel);
    for (const p of s.points) {
      const sc = choreo.toScreen(choreo.strokePoint(s.name, p, rel), field);
      if (sc[1] < minY) { minY = sc[1]; minXat = sc[0]; maxXat = sc[0]; }
    }
  }
  // also track x range at the moment of minY
  let x0 = 1e9, x1 = -1e9;
  for (let rel = 0; rel <= 2.1; rel += 0.1) {
    const field = choreo.fieldAt(rel);
    for (const p of s.points) {
      const sc = choreo.toScreen(choreo.strokePoint(s.name, p, rel), field);
      if (sc[1] < 8) { x0 = Math.min(x0, sc[0]); x1 = Math.max(x1, sc[0]); }
    }
  }
  if (minY < 30)
    console.log(`${s.name}: minScreenY ${minY.toFixed(0)}  xRange@top[${x0 === 1e9 ? "-" : x0.toFixed(0)}..${x1 === -1e9 ? "-" : x1.toFixed(0)}]`);
}
