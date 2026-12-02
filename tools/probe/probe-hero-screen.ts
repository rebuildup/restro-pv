import { applyMasterPatches } from "../../video/src/ae/masterPatch.ts";
import { masterComp } from "../../video/src/ae/project.ts";
import { cameraMatrices } from "../../video/src/ae/layer.tsx";
import { worldMatrix } from "../../video/src/ae/transform.ts";
import { mMultiply, transformPoint } from "../../video/src/ae/mat4.ts";
import { AE_RENDER_CAMERA } from "../../video/src/design/rig.ts";

applyMasterPatches();
const comp = masterComp();
const { view, proj, screen } = cameraMatrices(comp, AE_RENDER_CAMERA);
const cam = mMultiply(screen, mMultiply(proj, view));
console.log("camera distance", AE_RENDER_CAMERA.distance, "fov", AE_RENDER_CAMERA.fov);
for (const l of comp.layers) {
  if (l.index < 239 || l.index > 254) continue;
  const w = worldMatrix(l, comp.layers, 1.875);
  const z = w.matrix[14];
  const xs: number[] = [];
  const ys: number[] = [];
  for (const x of [w.matrix[12] - 200, w.matrix[12] + 200]) {
    for (const y of [w.matrix[13] - 200, w.matrix[13] + 200]) {
      const p = transformPoint(cam, x, y, z);
      xs.push(p[0]);
      ys.push(p[1]);
    }
  }
  console.log(
    l.index,
    l.name.padEnd(24),
    "screen x",
    Math.min(...xs).toFixed(0),
    Math.max(...xs).toFixed(0),
    " y",
    Math.min(...ys).toFixed(0),
    Math.max(...ys).toFixed(0),
  );
}
