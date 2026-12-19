// Applies the AE-reference bake (referenceBakeData.ts) to the dumped
// comps. For every reproduction-target property this replaces the
// dumped keys/expression with HOLD keyframes carrying After Effects' own
// per-frame evaluated values, so the port's evaluation equals the real
// machine's on every consecutive frame — docs/design/01-theme-tokens.md
// §3.2 made structural instead of approximated.
//
// Generated data only; the dump files stay untouched.
import type { KeySpec, LayerSpec, PropNode } from "../../../pv/model/types.ts";
import { GENERATED_COMPS } from "../../../pv/generated/index.ts";
import { child } from "./eval.ts";
import {
  BASELINE_BAKE,
  BASELINE_BAKE_FRAMES,
  HERO_BAKE,
  HERO_BAKE_FRAMES,
  NULL_BAKE,
  REFERENCE_FPS,
} from "./referenceBakeData.ts";

const HOLD = 6614;

function bakeProp(layer: LayerSpec, matchName: string, values: unknown[]): void {
  const p = child(layer.transform, matchName);
  if (!p) return;
  const keys: KeySpec[] = values.map((v, i) => ({
    t: i / REFERENCE_FPS,
    v,
    inT: HOLD,
    outT: HOLD,
  }));
  p.keys = keys;
  p.numKeys = keys.length;
  p.value = values[values.length - 1];
  p.expression = "";
}

const NULL_PROP_MAP: Record<string, string> = {
  pos: "ADBE Position",
  scale: "ADBE Scale",
  rotX: "ADBE Rotate X",
  rotY: "ADBE Rotate Y",
  rotZ: "ADBE Rotate Z",
};

let applied = false;

export function applyReferenceBake(): void {
  if (applied) return;
  applied = true;

  const master = GENERATED_COMPS.find((c) => c.name === "master");
  if (master) {
    for (const [layerName, props] of Object.entries(HERO_BAKE)) {
      const layer = master.layers.find((l) => l.name === layerName);
      if (!layer) continue;
      for (const [matchName, values] of Object.entries(props)) {
        bakeProp(layer, matchName, values);
      }
    }
    const nullLayer = master.layers.find((l) => l.name === "Null 3 (runs4)");
    if (nullLayer) {
      for (const [field, values] of Object.entries(NULL_BAKE)) {
        const matchName = NULL_PROP_MAP[field];
        if (matchName) bakeProp(nullLayer, matchName, values);
      }
    }
  }

  const baseline = GENERATED_COMPS.find((c) => c.name === "Baseline");
  if (baseline) {
    for (const [layerName, props] of Object.entries(BASELINE_BAKE)) {
      const layer = baseline.layers.find((l) => l.name === layerName);
      if (!layer) continue;
      for (const [matchName, values] of Object.entries(props)) {
        bakeProp(layer, matchName, values);
      }
    }
  }
}

export { HERO_BAKE_FRAMES, BASELINE_BAKE_FRAMES };
