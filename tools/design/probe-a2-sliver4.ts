import { compStrokes } from "../../video/src/scenes/glyph.tsx";
import { SCENE_A2 } from "../../video/src/design/choreography.ts";
const { strokes } = compStrokes(SCENE_A2.compName, { indices: SCENE_A2.layerIndexRange, poseT: SCENE_A2.poseT });
for (const s of strokes) console.log(s.layer.index, s.name);
