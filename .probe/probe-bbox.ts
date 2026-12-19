import { applyMasterPatches } from "../video/src/ae/masterPatch.ts";
import { SCENE_A2 } from "../video/src/design/choreography.ts";
import { compStrokes } from "../video/src/scenes/glyph.tsx";
applyMasterPatches();
const { strokes } = compStrokes("master", { indices: SCENE_A2.layerIndexRange, poseT: SCENE_A2.poseT });
for (const s of strokes) {
  const b = s.bbox as [number, number, number, number];
  console.log(`${s.name.padEnd(30)} x ${b[0].toFixed(0)}..${b[2].toFixed(0)}  y ${b[1].toFixed(0)}..${b[3].toFixed(0)}  w ${(b[2]-b[0]).toFixed(0)} h ${(b[3]-b[1]).toFixed(0)}`);
}
