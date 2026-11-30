// Point-level: which stroke vertices land inside the sliver box at rel .375?
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo } from "../../video/src/design/choreography.ts";

const g = glyphData();
const choreo = createA2Choreo(g.strokes);
// tight sliver box measured from pv-r22 frame 54: x[478,516] y[292,362]
const BOX = { x0: 478, y0: 288, x1: 510, y1: 370 };
for (const rel of [0.2, 0.3, 0.375, 0.45, 0.6, 0.9, 1.4]) {
  const field = choreo.fieldAt(rel);
  const hits: string[] = [];
  for (const s of g.strokes) {
    let n = 0, minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const p of s.points) {
      const q = choreo.strokePoint(s.name, p, rel);
      const sc = choreo.toScreen(q, field);
      if (sc[0] >= BOX.x0 && sc[0] <= BOX.x1 && sc[1] >= BOX.y0 && sc[1] <= BOX.y1) {
        n++;
        if (sc[0]<minX)minX=sc[0]; if (sc[0]>maxX)maxX=sc[0];
        if (sc[1]<minY)minY=sc[1]; if (sc[1]>maxY)maxY=sc[1];
      }
    }
    if (n > 0) hits.push(`${s.name}(${n}pts s[${minX.toFixed(0)},${minY.toFixed(0)}..${maxX.toFixed(0)},${maxY.toFixed(0)}])`);
  }
  console.log(`rel ${rel}:`, hits.join(" | ") || "none");
}
