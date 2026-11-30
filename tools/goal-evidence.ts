#!/usr/bin/env bun
// Goal evidence builder (P1 / P4): turn a candidate MP4 into the
// artefacts the Goal index points at.
//
//   bun tools/goal-evidence.ts --mp4 verification/pv-r19.mp4 --tag r19
//
// Produces, under verification/goal/:
//   series-<tag>/f001.png ..   the film's frame series at 0.25s (4 fps)
//   sheets-<tag>/sheet01.png .. 7 contact sheets of 12 cells (3s each)
//   measurements-<tag>.json     blackdetect / freezedetect / stage luma
//   evidence-<tag>.json         the SHA-256 of the candidate and the file list
//
// The contact sheets are what the independent review reads. They are a
// 4x3 tile of 1080px cells, so each cell is a full-resolution frame —
// the reviewer sees the film's own pixels, downscaled only by the tile.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
const goalDir = join(ROOT, "verification", "goal");
if (!existsSync(mp4)) throw new Error(`candidate not found: ${mp4}`);

const seriesDir = join(goalDir, `series-${tag}`);
const sheetsDir = join(goalDir, `sheets-${tag}`);
rmSync(seriesDir, { recursive: true, force: true });
rmSync(sheetsDir, { recursive: true, force: true });
mkdirSync(seriesDir, { recursive: true });
mkdirSync(sheetsDir, { recursive: true });

const rel = (p: string) => p.slice(ROOT.length + 1).split(/[\/]/).join("/");
const ffmpeg = (input: string, args: string[]) =>
  spawnSync("ffmpeg", ["-hide_banner", "-y", "-i", input, ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });

// ---- the frame series (4 fps = one frame every 0.25s) --------------------
const series = ffmpeg(mp4, [
  "-vf",
  "fps=4",
  "-start_number",
  "1",
  join(seriesDir, "f%03d.png"),
]);
if (series.status !== 0) throw new Error(`series extraction failed:\n${series.stderr}`);

// ---- the contact sheets (7 sheets x 12 cells = 21s) ----------------------
for (let k = 1; k <= 7; k++) {
  const start = (k - 1) * 3;
  const out = join(sheetsDir, `sheet${String(k).padStart(2, "0")}.png`);
  const sheet = ffmpeg(mp4, [
    "-ss",
    String(start),
    "-t",
    "3",
    "-vf",
    "fps=4,tile=4x3",
    "-frames:v",
    "1",
    out,
  ]);
  if (sheet.status !== 0) throw new Error(`sheet ${k} failed:\n${sheet.stderr}`);
}

// ---- measurements --------------------------------------------------------
const measure = (filterArgs: string[]) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-i", mp4, ...filterArgs, "-f", "null", "-"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return String(r.stderr ?? "");
};

const blackLog = measure(["-vf", "blackdetect=d=0.05:pic_th=0.98"]);
const freezeLog = measure(["-vf", "freezedetect=n=-50dB:d=0.4"]);
const black = [...blackLog.matchAll(/black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)/g)].map((m) => ({
  start: Number(m[1]),
  end: Number(m[2]),
}));
const freeze = [...freezeLog.matchAll(/freeze_start:\s*([\d.]+)/g)].map((m) => Number(m[1]));

// The stage region (x480..1080) luma over time: an empty-stage beat shows
// up here as a spike, which is how the A2->B seam was caught in r17.
const lumaLog = measure([
  "-vf",
  "crop=600:1080:480:0,signalstats,metadata=print:key=lavfi.signalstats.YAVG",
]);
const luma = [...lumaLog.matchAll(/pts_time:\s*([\d.]+)[\s\S]*?YAVG=([\d.]+)/g)].map((m) => ({
  t: Number(m[1]),
  yavg: Number(m[2]),
}));

const measurements = {
  candidate: rel(mp4),
  tag,
  blackFrames: black,
  freezeStarts: freeze,
  stageLuma: luma,
};
writeFileSync(
  join(goalDir, `measurements-${tag}.json`),
  `${JSON.stringify(measurements, null, 2)}\n`,
);

// ---- the evidence manifest ----------------------------------------------
const manifest = {
  candidate: rel(mp4),
  tag,
  sha256: createHash("sha256")
    .update(readFileSync(mp4))
    .digest("hex"),
  series: readdirSync(seriesDir).sort().map((f) => `verification/goal/series-${tag}/${f}`),
  sheets: readdirSync(sheetsDir).sort().map((f) => `verification/goal/sheets-${tag}/${f}`),
  measurements: `verification/goal/measurements-${tag}.json`,
};
writeFileSync(
  join(goalDir, `evidence-${tag}.json`),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

console.log(
  `series ${manifest.series.length} frames, sheets ${manifest.sheets.length}, ` +
    `black ${black.length}, freeze ${freeze.length}, luma ${luma.length} samples`,
);
console.log(`sha256 ${manifest.sha256}`);
