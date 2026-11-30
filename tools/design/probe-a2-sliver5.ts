// Which SceneA2 ink stroke paints screen box x[460,560] y[270,430] at rel .375 (t=2.25)?
import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
import { createA2Choreo, SCENE_A2 } from "../../video/src/design/choreography.ts";

const g = glyphData();
const choreo = createA2Choreo(g.strokes);
for (const rel of [0.3, 0.375, 0.45, 0.6]) {
  const field = choreo.fieldAt(rel);
  const hits: string[] = [];
  for (const s of g.strokes) {
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, n = 0;
    for (const p of s.points) {
      const q = choreo.strokePoint(s.name, p, rel);
      const sc = choreo.toScreen(q, field);
      if (sc[0] < minX) minX = sc[0];
      if (sc[0] > maxX) maxX = sc[0];
      if (sc[1] < minY) minY = sc[1];
      if (sc[1] > maxY) maxY = sc[1];
      n++;
    }
    // intersects sliver zone x[460,560] y[270,430]?
    if (maxX >= 460 && minX <= 560 && maxY >= 270 && minY <= 430) {
      hits.push(`${s.name} bbox s[${minX.toFixed(0)},${minY.toFixed(0)}..${maxX.toFixed(0)},${maxY.toFixed(0)}]`);
    }
    void n;
  }
  console.log(`rel ${rel}:`, hits.length ? hits.join(" | ") : "none");
}
