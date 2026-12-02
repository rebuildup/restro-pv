import { applyMasterPatches } from "../../video/src/ae/masterPatch.ts";
import { masterComp } from "../../video/src/ae/project.ts";
import { cameraMatrices } from "../../video/src/ae/layer.tsx";
import { worldMatrix } from "../../video/src/ae/transform.ts";
import { mMultiply, mTranslation, mScale, transformPoint } from "../../video/src/ae/mat4.ts";
import { AE_RENDER_CAMERA } from "../../video/src/design/rig.ts";
import { SCENE_A2 } from "../../video/src/design/choreography.ts";

applyMasterPatches();
const comp = masterComp();
const { view, proj, screen } = cameraMatrices(comp, AE_RENDER_CAMERA);
const camBase = mMultiply(screen, mMultiply(proj, view));

const layer = comp.layers.find((l) => l.name === "STROKE_016_runs4");
if (!layer) throw new Error("vertical not found");
const w = worldMatrix(layer, comp.layers, 1.79166666666667);
console.log("is3D", w.is3D, "matrix", w.matrix.map((v) => +v.toFixed(2)).join(","));

// the vertical's plane in comp space sits at z = the layer's translation z
const LAYER_Z = w.matrix[14];
console.log("layer comp position", w.matrix[12], w.matrix[13], LAYER_Z);

const ZC = SCENE_A2.ZC;
const screenOf = (scx: number, scy: number, zoom: number, pt: [number, number]) => {
  const field = mMultiply(
    mTranslation(scx - ZC[0] * zoom, scy - ZC[1] * zoom),
    mScale(zoom, zoom, 1),
  );
  const cam = mMultiply(camBase, field);
  return transformPoint(cam, pt[0], pt[1], LAYER_Z);
};

for (const scx of [1064, 1000, 940, 900, 860, 820]) {
  const s = screenOf(scx, ZC[1], 1, [1064, 653]);
  console.log("SC1x", scx, "-> crossing at screen", s.map((v) => +v.toFixed(1)).join(","));
}
