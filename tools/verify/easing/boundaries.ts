#!/usr/bin/env bun
// Compare left/right values and slopes at the reproduction targets'
// interval boundaries against After Effects' own valueAtTime samples.
//
//   bun tools/verify/easing/boundaries.ts \
//     --ae .tmp/runs/r18-p3/ae-boundaries.json \
//     --out docs/verification/master/boundaries.json
//
// docs/design/01-theme-tokens.md §3.2 requires the left and right limits
// at each interval boundary, not only the 24 fps frame values.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { CompSpec, LayerSpec } from "../../../pv/types.ts";
import { applyMasterPatches, unpatchedMasterComp } from "../../../video/src/ae/masterPatch.ts";
import { compByName } from "../../../video/src/ae/project.ts";
import { layerTransform } from "../../../video/src/ae/transform.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const args = process.argv.slice(2);
const opt = (flag: string, dflt: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};
const aePath = resolve(ROOT, opt("--ae", ".tmp/runs/r18-p3/ae-boundaries.json"));
const outPath = resolve(ROOT, opt("--out", "docs/verification/master/boundaries.json"));

const TOL = {
  positionPx: 0.01,
  rotationDeg: 0.01,
  scale: 0.0001,
  slope: 0.01,
} as const;

const HERO_INDEX_MIN = 239;
const HERO_INDEX_MAX = 254;
const NULL_NAME = "Null 3 (runs4)";

interface Sample {
  t: number;
  null?: {
    pos?: number[] | null;
    scale?: number[] | null;
    rotX?: number | null;
    rotY?: number | null;
    rotZ?: number | null;
  };
  layers?: Record<
    string,
    {
      index?: number;
      pos?: number[] | null;
      pos0?: number | null;
      pos1?: number | null;
      rotZ?: number | null;
      op?: number | null;
    }
  >;
}

interface Boundary {
  t: number;
  samples: Sample[];
}

interface AeBoundaries {
  schema: string;
  eps: number;
  hero: Boundary[];
  baseline: Boundary[];
}

if (!existsSync(aePath)) {
  console.error("AE boundary samples not found: " + aePath);
  process.exit(2);
}

const ae = JSON.parse(readFileSync(aePath, "utf8")) as AeBoundaries;
applyMasterPatches();
function requireComp(comp: CompSpec | null | undefined, name: string): CompSpec {
  if (!comp) throw new Error(name + " missing");
  return comp;
}
const master = requireComp(unpatchedMasterComp(), "unpatched master");
const baseline = requireComp(compByName("Baseline"), "Baseline");

function layerByName(comp: CompSpec, name: string): LayerSpec | undefined {
  return comp.layers.find((layer) => layer.name === name);
}

function heroLayers(): LayerSpec[] {
  return master.layers
    .filter((layer) => layer.index >= HERO_INDEX_MIN && layer.index <= HERO_INDEX_MAX)
    .sort((a, b) => a.index - b.index);
}

function aeY(sample: { pos?: number[] | null; pos1?: number | null }) {
  if (Array.isArray(sample.pos) && typeof sample.pos[1] === "number") return sample.pos[1];
  if (typeof sample.pos1 === "number") return sample.pos1;
  return null;
}

interface Row {
  target: string;
  boundary: number;
  side: "left" | "at" | "right" | "leftSlope" | "rightSlope";
  layer: string;
  field: string;
  ae: number;
  port: number;
  diff: number;
  tolerance: number;
  over: boolean;
}

const rows: Row[] = [];

function record(
  target: string,
  boundary: number,
  side: Row["side"],
  layer: string,
  field: string,
  aeValue: number | null | undefined,
  portValue: number | null | undefined,
  tolerance: number,
) {
  if (typeof aeValue !== "number" || typeof portValue !== "number") return;
  const diff = Math.abs(aeValue - portValue);
  rows.push({
    target,
    boundary,
    side,
    layer,
    field,
    ae: aeValue,
    port: portValue,
    diff,
    tolerance,
    over: diff > tolerance,
  });
}

function slope(a: number, b: number, dt: number) {
  return dt === 0 ? 0 : (b - a) / dt;
}

function compareScalar(
  target: string,
  boundary: Boundary,
  layer: string,
  field: string,
  tolerance: number,
  aeValue: (sample: Sample) => number | null | undefined,
  portValue: (t: number) => number | null | undefined,
) {
  const [left, at, right] = boundary.samples;
  if (!left || !at || !right) throw new Error(target + " boundary needs three samples");
  const lv = aeValue(left);
  const av = aeValue(at);
  const rv = aeValue(right);
  const pl = portValue(left.t);
  const pa = portValue(at.t);
  const pr = portValue(right.t);
  record(target, boundary.t, "left", layer, field, lv, pl, tolerance);
  record(target, boundary.t, "at", layer, field, av, pa, tolerance);
  record(target, boundary.t, "right", layer, field, rv, pr, tolerance);
  if (
    at.t !== left.t &&
    typeof lv === "number" &&
    typeof av === "number" &&
    typeof pl === "number" &&
    typeof pa === "number"
  ) {
    record(
      target,
      boundary.t,
      "leftSlope",
      layer,
      field,
      slope(lv, av, at.t - left.t),
      slope(pl, pa, at.t - left.t),
      TOL.slope,
    );
  }
  if (
    right.t !== at.t &&
    typeof av === "number" &&
    typeof rv === "number" &&
    typeof pa === "number" &&
    typeof pr === "number"
  ) {
    record(
      target,
      boundary.t,
      "rightSlope",
      layer,
      field,
      slope(av, rv, right.t - at.t),
      slope(pa, pr, right.t - at.t),
      TOL.slope,
    );
  }
}

function compareHero(boundary: Boundary) {
  const expected = heroLayers();
  if (expected.length !== HERO_INDEX_MAX - HERO_INDEX_MIN + 1) {
    throw new Error("master layers 239-254 are incomplete");
  }
  for (const layer of expected) {
    const at = boundary.samples[1]?.layers?.[layer.name];
    if (!at) throw new Error("AE sample missing hero layer " + layer.name);
    compareScalar(
      "runs4",
      boundary,
      layer.name,
      "pos[1]",
      TOL.positionPx,
      (sample) => {
        const row = sample.layers?.[layer.name];
        return row ? aeY(row) : null;
      },
      (t) => layerTransform(layer, t).position[1],
    );
  }

  const nullLayer = layerByName(master, NULL_NAME);
  if (!nullLayer) throw new Error(NULL_NAME + " missing");
  const nullFields: Array<{
    field: string;
    tolerance: number;
    ae: (sample: Sample) => number | null | undefined;
    port: (t: number) => number;
  }> = [
    {
      field: "pos[0]",
      tolerance: TOL.positionPx,
      ae: (s) => s.null?.pos?.[0],
      port: (t) => layerTransform(nullLayer, t).position[0],
    },
    {
      field: "pos[1]",
      tolerance: TOL.positionPx,
      ae: (s) => s.null?.pos?.[1],
      port: (t) => layerTransform(nullLayer, t).position[1],
    },
    {
      field: "pos[2]",
      tolerance: TOL.positionPx,
      ae: (s) => s.null?.pos?.[2],
      port: (t) => layerTransform(nullLayer, t).position[2],
    },
    {
      field: "scale[0]",
      tolerance: TOL.scale,
      ae: (s) => (typeof s.null?.scale?.[0] === "number" ? s.null.scale[0] / 100 : null),
      port: (t) => layerTransform(nullLayer, t).scale[0],
    },
    {
      field: "scale[1]",
      tolerance: TOL.scale,
      ae: (s) => (typeof s.null?.scale?.[1] === "number" ? s.null.scale[1] / 100 : null),
      port: (t) => layerTransform(nullLayer, t).scale[1],
    },
    {
      field: "scale[2]",
      tolerance: TOL.scale,
      ae: (s) => (typeof s.null?.scale?.[2] === "number" ? s.null.scale[2] / 100 : null),
      port: (t) => layerTransform(nullLayer, t).scale[2],
    },
    {
      field: "rotX",
      tolerance: TOL.rotationDeg,
      ae: (s) => s.null?.rotX,
      port: (t) => layerTransform(nullLayer, t).rotateX,
    },
    {
      field: "rotY",
      tolerance: TOL.rotationDeg,
      ae: (s) => s.null?.rotY,
      port: (t) => layerTransform(nullLayer, t).rotateY,
    },
    {
      field: "rotZ",
      tolerance: TOL.rotationDeg,
      ae: (s) => s.null?.rotZ,
      port: (t) => layerTransform(nullLayer, t).rotateZ,
    },
  ];
  for (const item of nullFields) {
    compareScalar("runs4", boundary, NULL_NAME, item.field, item.tolerance, item.ae, item.port);
  }
}

function compareBaseline(boundary: Boundary) {
  const names = Object.keys(boundary.samples[1]?.layers ?? {});
  if (!names.length) throw new Error("baseline boundary has no layers");
  for (const name of names) {
    const layer = layerByName(baseline, name);
    if (!layer) throw new Error("Baseline layer missing: " + name);
    for (const axis of [0, 1, 2] as const) {
      compareScalar(
        "Baseline",
        boundary,
        name,
        `pos[${axis}]`,
        TOL.positionPx,
        (sample) => sample.layers?.[name]?.pos?.[axis],
        (t) => layerTransform(layer, t).position[axis],
      );
    }
  }
}

for (const boundary of ae.hero ?? []) compareHero(boundary);
for (const boundary of ae.baseline ?? []) compareBaseline(boundary);

const misses = rows.filter((r) => r.over);
const max = rows.reduce((best, row) => (row.diff > best.diff ? row : best), rows[0] ?? null);
const report = {
  schema: "restro-pv.easing-boundaries.v1",
  source: aePath.replace(ROOT + "/", "").replace(ROOT + "\\", ""),
  eps: ae.eps,
  tolerances: TOL,
  compared: rows.length,
  overTolerance: misses.length,
  maxDifference: max?.diff ?? 0,
  maxDifferenceAt: max,
  misses: misses.slice(0, 200),
  rows,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log(
  `compared ${rows.length} boundary values; ${misses.length} over tolerance; max difference ${report.maxDifference}`,
);
console.log("written: " + outPath);
if (!rows.length || misses.length) process.exitCode = 1;
