// Strokes whose ANCHORS never reach x>=470 but might paint past the clip
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo } from "../../video/src/design/choreography.ts";
const g = glyphData();
const choreo = createA2Choreo(g.strokes);
for (const s of g.strokes) {
  let maxX = -1e9;
  for (let rel = 0; rel <= 2.1; rel += 0.1) {
    const field = choreo.fieldAt(rel);
    for (const p of s.points) {
      const sc = choreo.toScreen(choreo.strokePoint(s.name, p, rel), field);
      if (sc[0] > maxX) maxX = sc[0];
    }
  }
  if (maxX < 560) console.log(`${s.name}: maxScreenX ${maxX.toFixed(0)} ${maxX < 480 ? "<-- anchors fully left of clip" : ""}`);
}
