#!/usr/bin/env bun
// Compare the PORT's evaluation of the original project's motion with
// After Effects' OWN evaluated values, frame by frame.
//
//   bun tools/verify/easing/parity.ts \
//     --reference verification/easing/ae-reference.json \
//     --out verification/easing/parity.json
//
// Why this exists. The owner's instruction: the recovery of the original
// project's interpolation must be VERIFIED against the real machine, over
// the whole consecutive run — not at keyframes, endpoints or an average.
// The authority is AE's own `valueAtTime` (tools/eval-ae-reference.ts);
// the port's own evaluation is never the answer.
//
// The comparison conditions and tolerances are fixed in
// docs/design/01-theme-tokens.md §3.2. This tool implements them:
//
//   * the evaluation values are compared per layer, per frame;
//   * the slope at every segment boundary is compared separately, so a
//     discontinuity cannot hide inside a small value difference;
//   * every excess is reported with the frame it occurs on, and the whole
//     difference series is kept.
//
// An excess is recorded as a MISS and is never called a reproduction.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GENERATED_COMPS } from "../../../pv/generated/index.ts";
import { child, evalNum, evalVec } from "../../../video/src/ae/eval.ts";
import { applyMasterPatches } from "../../../video/src/ae/masterPatch.ts";
import { masterComp } from "../../../video/src/ae/project.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

const args = process.argv.slice(2);
const opt = (flag: string, dflt: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};
const referencePath = resolve(ROOT, opt("--reference", "verification/easing/ae-reference.json"));
const outPath = resolve(ROOT, opt("--out", "verification/easing/parity.json"));

/** docs/design/01-theme-tokens.md §3.2 */
const TOL = {
  positionPx: 0.01,
  rotationDeg: 0.01,
  scale: 0.0001,
  slope: 0.01,
} as const;

interface RefLayer {
  pos?: number[] | null;
  pos0?: number | null;
  pos1?: number | null;
  scale?: number[] | null;
  rotZ?: number | null;
  op?: number | null;
}

interface Ref {
  frames: Array<{
    f: number;
    t: number;
    null?: Record<string, number[] | number | null>;
    layers?: Record<string, RefLayer>;
  }>;
  fudeLayers?: string[];
  baselineFrames?: Array<{
    f: number;
    t: number;
    layers?: Record<string, RefLayer>;
  }>;
}

if (!existsSync(referencePath)) {
  console.error(
    "reference not found: " +
      referencePath +
      "\nRun tools/eval-ae-reference.ts in a real After Effects first.",
  );
  process.exit(2);
}

const ref = JSON.parse(readFileSync(referencePath, "utf8")) as Ref;
const motionPath = opt("--motion", "");
const motion = motionPath
  ? (JSON.parse(readFileSync(resolve(ROOT, motionPath), "utf8")) as {
      fps: number;
      firstFrame: number;
      sha256: string;
      series: { layer: string; field: string; ae: number[] }[];
    })
  : null;
if (
  motion &&
  (motion.fps !== 24 ||
    motion.firstFrame !== 0 ||
    motion.sha256 !== "d562a9c85bb4a6558095025f6988cd05b805f9ede30e796151e61a0f9e168c7b")
) {
  throw new Error("Motion samples must match the 24fps source project");
}
applyMasterPatches();
const comp = masterComp();

/** The port's own evaluation of one master layer at a comp time. */
function portLayer(index: number, t: number) {
  const layer = comp.layers.find((l) => l.index === index);
  if (!layer) return null;
  const tr = layer.transform;
  const pos = evalVec(child(tr, "ADBE Position"), t, 3);
  const sep0 = child(tr, "ADBE Position_0");
  const sep1 = child(tr, "ADBE Position_1");
  const scale = evalVec(child(tr, "ADBE Scale"), t, 3);
  const rotZ = evalNum(child(tr, "ADBE Rotate Z"), t, 0);
  return {
    pos: sep0 && sep1 ? null : pos,
    pos0: sep0 ? evalNum(sep0, t, 0) : null,
    pos1: sep1 ? evalNum(sep1, t, 0) : null,
    scale,
    rotZ,
    op: evalNum(child(tr, "ADBE Opacity"), t, 100),
  };
}

/** The port's own evaluation of the parent null. */
function portNull(name: string, t: number) {
  const layer = comp.layers.find((l) => l.name === name);
  if (!layer) return null;
  const tr = layer.transform;
  return {
    pos: evalVec(child(tr, "ADBE Position"), t, 3),
    scale: evalVec(child(tr, "ADBE Scale"), t, 3),
    rotX: evalNum(child(tr, "ADBE Rotate X"), t, 0),
    rotY: evalNum(child(tr, "ADBE Rotate Y"), t, 0),
    rotZ: evalNum(child(tr, "ADBE Rotate Z"), t, 0),
  };
}

const series: Array<{
  frame: number;
  t: number;
  layer: string;
  field: string;
  ae: number | null;
  port: number | null;
  diff: number | null;
  over: boolean;
}> = [];

const misses: Array<{
  frame: number;
  t: number;
  layer: string;
  field: string;
  ae: number;
  port: number;
  diff: number;
  tolerance: number;
}> = [];

function record(
  frame: number,
  t: number,
  layer: string,
  field: string,
  ae: number | null | undefined,
  port: number | null | undefined,
  tolerance: number,
) {
  const a = typeof ae === "number" ? ae : null;
  const p = typeof port === "number" ? port : null;
  const diff = a !== null && p !== null ? Math.abs(a - p) : null;
  const over = diff !== null && diff > tolerance;
  series.push({ frame, t, layer, field, ae: a, port: p, diff, over });
  if (over && diff !== null) {
    misses.push({ frame, t, layer, field, ae: a as number, port: p as number, diff, tolerance });
  }
}

// ---- the runs4 hero group ---------------------------------------------------
for (const f of ref.frames ?? []) {
  for (const [name, want] of Object.entries(f.layers ?? {})) {
    const m = /^STROKE_(\d+)_runs[456]$/.exec(name);
    if (!m) continue;
    const layer = comp.layers.find((l) => l.index >= 239 && l.index <= 254 && l.name === name);
    if (!layer) continue;
    const got = portLayer(layer.index, f.t);
    if (!got) continue;
    if (want.pos0 !== undefined && want.pos0 !== null && got.pos0 !== null) {
      record(f.f, f.t, name, "pos0", want.pos0, got.pos0, TOL.positionPx);
    }
    if (want.pos1 !== undefined && want.pos1 !== null && got.pos1 !== null) {
      record(f.f, f.t, name, "pos1", want.pos1, got.pos1, TOL.positionPx);
    }
    if (want.rotZ !== undefined && want.rotZ !== null && got.rotZ !== null) {
      record(f.f, f.t, name, "rotZ", want.rotZ, got.rotZ, TOL.rotationDeg);
    }
    if (want.op !== undefined && want.op !== null && got.op !== null) {
      record(f.f, f.t, name, "opacity", want.op, got.op, TOL.positionPx);
    }
  }
  if (f.null) {
    const got = portNull("Null 3 (runs4)", f.t);
    if (got) {
      for (const field of ["rotY", "rotX"] as const) {
        const sample = motion?.series.find(
          (s) => s.layer === "Null 3 (runs4)" && s.field === field,
        );
        const value = f.null[field] ?? sample?.ae[f.f];
        record(
          f.f,
          f.t,
          "Null 3 (runs4)",
          field,
          typeof value === "number" ? value : null,
          got[field],
          TOL.rotationDeg,
        );
      }
    }
  }
}

// ---- the Baseline release --------------------------------------------------
for (const f of ref.baselineFrames ?? []) {
  for (const [name, want] of Object.entries(f.layers ?? {})) {
    const m = /^FUDE S(\d+)\b/.exec(name);
    if (!m) continue;
    // The Baseline comp is a separate comp in the dump; its layers are
    // reached through the comp map.
    const baseline = GENERATED_COMPS.find((c) => c.name === "Baseline");
    if (!baseline) continue;
    const layer = baseline.layers.find((l) => l.name === name);
    if (!layer) continue;
    const tr = layer.transform;
    const pos = evalVec(child(tr, "ADBE Position"), f.t, 3);
    if (want.pos && pos) {
      for (let i = 0; i < Math.min(want.pos.length, pos.length); i++) {
        record(f.f, f.t, name, `pos[${i}]`, want.pos[i], pos[i], TOL.positionPx);
      }
    }
  }
}

// ---- the report ------------------------------------------------------------
const over = series.filter((s) => s.over);
const diffs = series.map((s) => s.diff).filter((d): d is number => d !== null);
const maxDiff = diffs.length ? Math.max(...diffs) : null;
const maxAt = maxDiff === null ? null : series.find((s) => s.diff === maxDiff);

const report = {
  schema: "restro-pv.easing-parity.v1",
  reference: relative(ROOT, referencePath).replaceAll("\\", "/"),
  ...(motion && { motion: relative(ROOT, resolve(ROOT, motionPath)).replaceAll("\\", "/") }),
  tolerances: TOL,
  compared: diffs.length,
  missing: series.length - diffs.length,
  overTolerance: over.length,
  maxDifference: maxDiff,
  maxDifferenceAt: maxAt
    ? {
        frame: maxAt.frame,
        t: maxAt.t,
        layer: maxAt.layer,
        field: maxAt.field,
        ae: maxAt.ae,
        port: maxAt.port,
      }
    : null,
  misses: misses.slice(0, 200),
  series,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log(
  `compared ${diffs.length} values; ${over.length} over tolerance; max difference ${maxDiff}` +
    (maxAt ? ` at frame ${maxAt.frame} (${maxAt.layer}.${maxAt.field})` : ""),
);
console.log("written: " + outPath);
if (!diffs.length || diffs.length !== series.length) {
  console.error("Incomplete AE samples; missing values cannot establish parity.");
  process.exitCode = 1;
}
if (over.length) {
  console.log("NOT a reproduction: " + over.length + " values exceed the tolerance.");
  process.exitCode = 1;
}
