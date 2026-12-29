import { registerRoot } from "remotion";
import { RemotionRoot } from "../../../video/src/Root.tsx";
import { compByName } from "../../../video/src/ae/project.ts";

// Isolate the same strokes as the AE job without changing their motion.
const name = process.env.NATIVE_SET;
if (name === "position" || name === "ink") {
  const baseline = compByName("Baseline");
  if (!baseline) throw new Error("Missing Baseline");
  baseline.duration = 8;
  for (const layer of baseline.layers) {
    if (!/^FUDE S\d+/.test(layer.name)) {
      layer.enabled = false;
      continue;
    }
    layer.outPoint = 8;
    if (name === "position") layer.masks = undefined;
    const opacity = layer.transform?.properties?.find((p) => p.matchName === "ADBE Opacity");
    if (!opacity) throw new Error(layer.name);
    Object.assign(opacity, { keys: [], expression: "", value: 100 });
  }
}
registerRoot(RemotionRoot);
