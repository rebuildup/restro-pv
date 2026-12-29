import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { applyMasterPatches, unpatchedMasterComp } from "../../video/src/ae/masterPatch.ts";
import { compByName } from "../../video/src/ae/project.ts";
import { layerTransform } from "../../video/src/ae/transform.ts";

test("inherited motion matches AE at every measured frame", () => {
  const path = new URL("../../docs/verification/master/motion.json", import.meta.url);
  const { series } = JSON.parse(readFileSync(path, "utf8")) as {
    series: { layer: string; field: string; ae: number[] }[];
  };
  applyMasterPatches();
  const seen = new Set<string>();
  let count = 0;
  for (const { layer, field, ae } of series) {
    const baseline = layer.startsWith("FUDE ");
    const comp = baseline ? compByName("Baseline") : unpatchedMasterComp();
    const target = comp?.layers.find((item) => item.name === layer);
    if (!target) throw new Error(layer);
    seen.add(layer + "/" + field);
    expect(ae.length).toBe(baseline ? 264 : 72);
    ae.forEach((value, frame) => {
      const t = layerTransform(target, frame / 24);
      const fields: Record<string, number> = {
        pos0: t.position[0],
        pos1: t.position[1],
        "pos[0]": t.position[0],
        "pos[1]": t.position[1],
        "pos[2]": t.position[2],
        rotX: t.rotateX,
        rotY: t.rotateY,
        rotZ: t.rotateZ,
        opacity: t.opacity * 100,
      };
      if (!Number.isFinite(value) || !(Math.abs(fields[field] - value) <= 0.01)) {
        throw new Error(`${layer} ${field} f${frame}: ${fields[field]} vs AE ${value}`);
      }
      count++;
    });
  }
  expect(seen.size).toBe(157);
  expect(count).toBe(18792);
});

test("off-grid AE valueAtTime samples match after 24576 Hz quantization", () => {
  applyMasterPatches();
  const stroke = unpatchedMasterComp()?.layers.find((layer) => layer.name === "STROKE_016_runs4");
  const baseline = compByName("Baseline")?.layers.find((layer) =>
    layer.name.startsWith("FUDE S13"),
  );
  if (!stroke || !baseline) throw new Error("reproduction layers missing");
  expect(
    Math.abs(layerTransform(stroke, 7 / 24 - 0.0001).position[1]! - 215.463445966063),
  ).toBeLessThanOrEqual(0.01);
  expect(
    Math.abs(layerTransform(stroke, 7 / 24 + 0.0001).position[1]! - 215.945453119247),
  ).toBeLessThanOrEqual(0.01);
  expect(
    Math.abs(layerTransform(stroke, 0.282).position[1]! - 202.935260213151),
  ).toBeLessThanOrEqual(0.01);
  expect(
    Math.abs(layerTransform(baseline, 7.142).position[0]! - 950.385914721362),
  ).toBeLessThanOrEqual(0.01);
});
