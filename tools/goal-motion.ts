#!/usr/bin/env bun
// Goal evidence builder (P1 / P4): the candidate's MOTION PROFILE.
//
//   bun tools/goal-motion.ts --mp4 verification/pv-r26.mp4 --tag r26
//
// A contact sheet can show that two frames look alike; it cannot show
// that a scene is alive between them. This tool measures the candidate
// frame by frame: for every consecutive pair it computes the mean
// luminance of the absolute difference, so the film becomes a curve.
//
//   * a cut is a spike (the frame pair where the picture changes scene)
//   * a DEAD BEAT is a trough (a frame pair that is almost identical)
//   * a scene's interior is the band between its spikes
//
// The output is verification/goal/motion-<tag>.json: the full per-frame
// profile plus the derived cut points, the dead intervals and a summary
// per act. It is objective evidence for the Goal's P1 (temporal
// composition) and P4 (integrated review) — it does NOT replace watching
// the film, and the index says so explicitly.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (flag: string, dflt = "") => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};

const mp4 = resolve(ROOT, opt("--mp4", "verification/pv-r18.mp4"));
const tag = opt("--tag", "r18");
const fps = 24;

/** The film's acts, in comp time (SPEC section 3). */
const ACTS: { id: string; from: number; to: number }[] = [
  { id: "A1", from: 0, to: 45 / 24 },
  { id: "A2", from: 45 / 24, to: 101 / 24 },
  { id: "B", from: 101 / 24, to: 191 / 24 },
  { id: "C", from: 191 / 24, to: 281 / 24 },
  { id: "D", from: 281 / 24, to: 371 / 24 },
  { id: "E", from: 371 / 24, to: 20 },
];

// The difference of two frames that differ only by a small camera push
// is well under 0.2 luma levels on the 0..255 scale; a frozen frame is
// exactly 0. Anything under 0.12 is "the picture did not change".
const DEAD = 0.12;
// A frame pair that is pixel-identical (or within a rounding step of it)
// is a FREEZE, which is a different thing from a thin line drawing
// itself: a 3px stroke growing by 8% a frame moves so few pixels that
// its whole-frame difference stays in the thousandths.
const FROZEN = 0.005;
// A scene change moves the whole frame: the difference is many levels.
const CUT = 1.5;

const log = spawnSync(
  "ffmpeg",
  [
    "-hide_banner",
    "-i",
    mp4,
    "-vf",
    "tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG",
    "-f",
    "null",
    "-",
  ],
  { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
);

const samples = [
  ...String(log.stderr ?? "").matchAll(
    /pts_time:\s*([\d.]+)[\s\S]*?YAVG=([\d.]+)/g,
  ),
].map((m) => ({ t: Number(m[1]), yavg: Number(m[2]) }));

if (!samples.length) throw new Error("motion profile extraction failed");

// tblend emits one difference frame per input frame pair; the first
// sample is frame 0 (the difference against black), so pair i is the
// difference between frame i and frame i+1.
const pairs = samples.map((s, i) => ({
  frame: i,
  t: Number(((i + 0.5) / fps).toFixed(3)),
  diff: Number(s.yavg.toFixed(4)),
}));

const cuts = pairs.filter((p) => p.diff >= CUT);
const dead = pairs.filter((p) => p.diff < DEAD);
const frozen = pairs.filter((p) => p.diff < FROZEN);

// Dead intervals: consecutive pairs below the threshold, reported as
// frame ranges so they can be looked up in the candidate directly.
const runs = (sel: typeof pairs) => {
  const out: {
    from: number;
    to: number;
    fromT: number;
    toT: number;
    frames: number;
  }[] = [];
  for (const p of sel) {
    const last = out[out.length - 1];
    if (last && p.frame === last.to + 1) last.to = p.frame;
    else
      out.push({
        from: p.frame,
        to: p.frame,
        fromT: Number((p.frame / fps).toFixed(3)),
        toT: Number(((p.frame + 1) / fps).toFixed(3)),
        frames: 1,
      });
  }
  for (const r of out) r.frames = r.to - r.from + 1;
  return out;
};
const deadRuns = runs(dead);
const frozenRuns = runs(frozen);

const acts = ACTS.map((a) => {
  const inAct = pairs.filter(
    (p) => p.t >= a.from && p.t < a.to,
  );
  const moved = inAct.filter((p) => p.diff >= DEAD);
  return {
    id: a.id,
    from: Number(a.from.toFixed(3)),
    to: Number(a.to.toFixed(3)),
    pairs: inAct.length,
    movingPairs: moved.length,
    motionRatio: inAct.length
      ? Number((moved.length / inAct.length).toFixed(4))
      : 0,
    meanDiff: inAct.length
      ? Number((inAct.reduce((s, p) => s + p.diff, 0) / inAct.length).toFixed(4))
      : 0,
    maxDiff: inAct.length ? Math.max(...inAct.map((p) => p.diff)) : 0,
    deadFrames: inAct.filter((p) => p.diff < DEAD).length,
    frozenFrames: inAct.filter((p) => p.diff < FROZEN).length,
  };
});

const out = {
  candidate: mp4.slice(ROOT.length + 1).split(/[\\/]/).join("/"),
  tag,
  fps,
  thresholds: { dead: DEAD, frozen: FROZEN, cut: CUT },
  pairs,
  cutPoints: cuts.map((p) => ({ frame: p.frame, t: p.t, diff: p.diff })),
  deadIntervals: deadRuns,
  frozenIntervals: frozenRuns,
  acts,
};

const goalDir = join(ROOT, "verification", "goal");
mkdirSync(goalDir, { recursive: true });
writeFileSync(
  join(goalDir, `motion-${tag}.json`),
  `${JSON.stringify(out, null, 2)}\n`,
);

console.log(
  `pairs ${pairs.length}, cuts ${cuts.length}, quiet pairs ${dead.length} ` +
    `in ${deadRuns.length} run(s), frozen pairs ${frozen.length} in ` +
    `${frozenRuns.length} run(s), motion ratio ` +
    acts.map((a) => `${a.id}=${a.motionRatio}`).join(" "),
);
for (const r of frozenRuns) {
  console.log(
    `  frozen f${r.from}..f${r.to} (${r.fromT}s..${r.toT}s) ${r.frames}f`,
  );
}
for (const r of deadRuns) {
  if (r.frames < 4) continue;
  console.log(
    `  quiet  f${r.from}..f${r.to} (${r.fromT}s..${r.toT}s) ${r.frames}f`,
  );
}
