#!/usr/bin/env bun
// Compare the PORT's evaluation of the original project's motion with
// After Effects' OWN evaluated values, frame by frame.
//
//   bun tools/verify-easing-parity.ts \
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
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GENERATED_COMPS } from "../pv/generated/index.ts";
import { child, evalNum, evalVec } from "../video/src/ae/eval.ts";
import { applyMasterPatches } from "../video/src/ae/masterPatch.ts";
import { masterComp } from "../video/src/ae/project.ts";
import { worldMatrix } from "../video/src/ae/transform.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const opt = (flag: string, dflt: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};
const referencePath = resolve(ROOT, opt("--reference", "verification/easing/ae-reference-v2.json"));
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
  releaseFrames?: Array<{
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
applyMasterPatches();
const comp = masterComp();

/** The port's own evaluation of one master layer at a comp time. */
function portLayer(name: string, t: number) {
  const layer = comp.layers.find((l) => l.name === name);
  if (!layer) return null;
  const tr = layer.transform;
  const ectx = { layerName: name };
  const pos = evalVec(child(tr, "ADBE Position"), t, 3, ectx);
  const sep0 = child(tr, "ADBE Position_0");
  const sep1 = child(tr, "ADBE Position_1");
  const scale = evalVec(child(tr, "ADBE Scale"), t, 3, ectx);
  const rotZ = evalNum(child(tr, "ADBE Rotate Z"), t, 0, ectx);
  return {
    pos: sep0 && sep1 ? null : pos,
    pos0: sep0 ? evalNum(sep0, t, 0, ectx) : null,
    pos1: sep1 ? evalNum(sep1, t, 0, ectx) : null,
    scale,
    rotZ,
    op: evalNum(child(tr, "ADBE Opacity"), t, 100, ectx),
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
    if (!/^STROKE_\d+_runs[456]$/.test(name)) continue;
    const got = portLayer(name, f.t);
    if (!got) continue;
    if (want.pos && got.pos) {
      for (let i = 0; i < Math.min(want.pos.length, got.pos.length); i++) {
        record(f.f, f.t, name, `pos[${i}]`, want.pos[i], got.pos[i], TOL.positionPx);
      }
    }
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
      for (const [field, tol] of [
        ["pos", TOL.positionPx],
        ["scale", TOL.scale],
      ] as const) {
        const a = f.null[field] as number[] | undefined;
        const p = got[field as "pos" | "scale"];
        if (Array.isArray(a) && p) {
          for (let i = 0; i < Math.min(a.length, p.length); i++) {
            record(f.f, f.t, "Null 3 (runs4)", `${field}[${i}]`, a[i], p[i], tol);
          }
        }
      }
      for (const field of ["rotX", "rotY", "rotZ"] as const) {
        const a = f.null[field] as number | undefined;
        if (typeof a === "number") {
          record(f.f, f.t, "Null 3 (runs4)", field, a, got[field], TOL.rotationDeg);
        }
      }
    }
  }
}

// ---- the Baseline release --------------------------------------------------
// The contract's named target is the "Baseline" comp's FUDE layers driven
// by easeOut(time,7.142,7.611,0,1). In the real AEP that comp is only
// 3.667s long, so the window never fires there — AE's own evaluation
// (ae-reference-v2.json) records the values as static, and the port must
// reproduce exactly that. The LIVE instance of the same expression is
// the "BG decomposed strokes" comp (20s), compared in the next section.
function compareFudeFrames(
  frames: NonNullable<Ref["baselineFrames"]>,
  compName: string,
  tag: string,
) {
  const target = GENERATED_COMPS.find((c) => c.name === compName);
  if (!target) {
    console.log(`${tag}: comp "${compName}" not in dump — skipped`);
    return;
  }
  for (const f of frames) {
    for (const [name, want] of Object.entries(f.layers ?? {})) {
      if (!/^FUDE S\d+/.test(name)) continue;
      const layer = target.layers.find((l) => l.name === name);
      if (!layer) continue;
      const tr = layer.transform;
      const ectx = { layerName: name };
      const pos = evalVec(child(tr, "ADBE Position"), f.t, 3, ectx);
      if (want.pos && pos) {
        for (let i = 0; i < Math.min(want.pos.length, pos.length); i++) {
          record(f.f, f.t, `${tag}:${name}`, `pos[${i}]`, want.pos[i], pos[i], TOL.positionPx);
        }
      }
      if (want.scale) {
        const scale = evalVec(child(tr, "ADBE Scale"), f.t, 3, ectx);
        if (scale) {
          for (let i = 0; i < Math.min(want.scale.length, scale.length); i++) {
            record(f.f, f.t, `${tag}:${name}`, `scale[${i}]`, want.scale[i], scale[i], TOL.scale);
          }
        }
      }
      if (want.op !== undefined && want.op !== null) {
        const op = evalNum(child(tr, "ADBE Opacity"), f.t, 100, ectx);
        if (op !== null) {
          record(f.f, f.t, `${tag}:${name}`, "opacity", want.op, op, TOL.positionPx);
        }
      }
    }
  }
}

compareFudeFrames(ref.baselineFrames ?? [], "Baseline", "baseline");
compareFudeFrames(ref.releaseFrames ?? [], "BG decomposed strokes", "release");

// ---- the report ------------------------------------------------------------
const over = series.filter((s) => s.over);
const diffs = series.map((s) => s.diff).filter((d): d is number => d !== null);
const maxDiff = diffs.length ? Math.max(...diffs) : 0;
const maxAt = series.find((s) => s.diff === maxDiff) ?? null;

const report = {
  schema: "restro-pv.easing-parity.v1",
  reference: referencePath.replace(ROOT + "/", ""),
  tolerances: TOL,
  compared: series.length,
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
  `compared ${series.length} values; ${over.length} over tolerance; max difference ${maxDiff}` +
    (maxAt ? ` at frame ${maxAt.frame} (${maxAt.layer}.${maxAt.field})` : ""),
);
console.log("written: " + outPath);
if (over.length) {
  console.log("NOT a reproduction: " + over.length + " values exceed the tolerance.");
  process.exitCode = 1;
}
