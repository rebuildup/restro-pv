// Music sync check, without circularity.
//
// The earlier version fitted the onset grid to the film's cut positions
// and then measured the cuts against that grid, which proves nothing.
// Here the grid comes from the MUSIC ALONE: the onset train is detected
// in the rendered audio, and the (period, phase) that best explains
// those onsets is fitted. Only then are the film's cut positions
// measured against it.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const FF = "C:/Program Files (x86)/Common Files/Adobe/CEP/extensions/Aeviewer/bin/Win/ffmpeg.exe";
const mp4 = process.argv[2] ?? "verification/pv-final-faee23b.mp4";
const tmp = "D:/pv-tmp/sync-check.pcm";

execFileSync(FF, ["-hide_banner", "-loglevel", "error", "-i", mp4, "-vn", "-ac", "1", "-ar", "22050", "-f", "s16le", "-y", tmp]);
const raw = readFileSync(tmp);
const sr = 22050;
const hop = Math.round(sr * 0.005);
const n = Math.floor(raw.length / 2 / hop);

// 1. the energy envelope and its positive difference
const env = new Float64Array(n);
for (let i = 0; i < n; i++) {
  let s = 0;
  for (let j = 0; j < hop; j++) { const v = raw.readInt16LE((i * hop + j) * 2) / 32768; s += v * v; }
  env[i] = Math.sqrt(s / hop);
}
const flux = new Float64Array(n);
for (let i = 1; i < n; i++) flux[i] = Math.max(0, env[i] - env[i - 1]);

// 2. onsets: local maxima above a moving threshold, 10ms apart minimum
const onsets: number[] = [];
let last = -1e9;
for (let i = 3; i < n - 3; i++) {
  let isMax = true;
  for (let j = -3; j <= 3; j++) { if (j === 0) continue; if (flux[i + j] > flux[i]) { isMax = false; break; } }
  if (!isMax) continue;
  const win = flux.slice(Math.max(0, i - 120), i + 6);
  const thr = win.reduce((a, b) => a + b, 0) / win.length * 1.7;
  if (flux[i] < thr) continue;
  if (i - last < 10) continue;
  onsets.push(i * 0.005);
  last = i;
}

// 3. the grid, from the MUSIC ALONE. The period is the dominant
//    periodicity of the onset train (a comb score over the onset
//    positions), and the phase is the onset that aligns best with it.
//    Nothing here sees the film's cut positions, so measuring the cuts
//    against the result is not circular.
let bestP = 0;
let bestScore = -1;
for (let P = 0.10; P <= 0.80; P += 0.0005) {
  let score = 0;
  for (const o of onsets) {
    for (let k = 1; k <= 4; k++) {
      const idx = Math.round((o + k * P) / 0.005);
      if (idx >= 0 && idx < n) score += flux[idx];
    }
  }
  if (score > bestScore) { bestScore = score; bestP = P; }
}
const combAt = (phase: number, P: number) => {
  let score = 0;
  for (let k = 0; k <= 400; k++) {
    const idx = Math.round((phase + k * P) / 0.005);
    if (idx >= 0 && idx < n) score += flux[idx];
  }
  return score;
};
let bestPhase = 0;
let bestComb = -1;
for (const o of onsets) {
  const s = combAt(o, bestP);
  if (s > bestComb) { bestComb = s; bestPhase = o; }
}
const TOL = 0.025;
let hits = 0;
for (const o of onsets) {
  let d = ((o - bestPhase) % bestP + bestP) % bestP;
  if (d > bestP / 2) d -= bestP;
  if (Math.abs(d) <= TOL) hits++;
}

// 4. the film's cut positions, measured against that grid
const cuts: [string, number][] = [
  ["A1 -> A2", 45 / 24],
  ["A2 -> B", 101 / 24],
  ["B -> C", 191 / 24],
  ["C page turn 1", 191 / 24 + 1.40625],
  ["C page turn 2", 191 / 24 + 2.8125],
  ["C -> D", 281 / 24],
  ["D -> E", 371 / 24],
  ["E card lands", 17.8125],
  ["end", 19.958],
];
// the same measurement against the track's BEAT (the design's 128 BPM
// grid, 0.46875s), with the phase still taken from the onsets alone
const BEAT = 0.46875;
let beatPhase = 0;
let beatComb = -1;
for (const o of onsets) {
  const s = combAt(o, BEAT);
  if (s > beatComb) { beatComb = s; beatPhase = o; }
}
const P = bestP, phase = bestPhase;
console.log(`onsets detected: ${onsets.length}`);

console.log(`grid from the music alone: period ${P.toFixed(4)}s (${(60 / P).toFixed(1)}/min), phase ${phase.toFixed(4)}s`);
console.log(`  ${hits}/${onsets.length} onsets within ${TOL * 1000}ms of a grid line`);
console.log("cut                t        grid offset");
const errs: number[] = [];
for (const [name, t] of cuts) {
  let d = ((t - phase) % P + P) % P;
  if (d > P / 2) d -= P;
  errs.push(Math.abs(d));
  console.log(`${name.padEnd(18)} ${t.toFixed(3)}  ${(d * 1000).toFixed(0).padStart(5)} ms`);
}
const rms = Math.sqrt(errs.reduce((a, b) => a + b * b, 0) / errs.length);
console.log(`rms ${(rms * 1000).toFixed(1)} ms  (max ${(Math.max(...errs) * 1000).toFixed(0)} ms)`);
console.log("");
console.log("against the 128 BPM beat (0.46875s), phase from the onsets alone:");
console.log("cut                t        beat offset");
const berrs: number[] = [];
for (const [name, t2] of cuts) {
  let d = ((t2 - beatPhase) % BEAT + BEAT) % BEAT;
  if (d > BEAT / 2) d -= BEAT;
  berrs.push(Math.abs(d));
  console.log(`${name.padEnd(18)} ${t2.toFixed(3)}  ${(d * 1000).toFixed(0).padStart(5)} ms`);
}
const brms = Math.sqrt(berrs.reduce((a, b) => a + b * b, 0) / berrs.length);
console.log(`rms ${(brms * 1000).toFixed(1)} ms  (max ${(Math.max(...berrs) * 1000).toFixed(0)} ms)`);
