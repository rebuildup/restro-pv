// The film's music analysis: the tempo, the sections and where the film's
// events land relative to the track's own events.
//
// Nothing here looks at the film's cut positions when it decides what the
// music is: the onset train is detected in the rendered audio, the pulse
// is fitted to those onsets, and only afterwards are the film's event
// times measured against the result. The distance to the nearest onset is
// reported as well, because that measure needs no model of the beat at
// all.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const FF = "C:/Program Files (x86)/Common Files/Adobe/CEP/extensions/Aeviewer/bin/Win/ffmpeg.exe";
const mp4 = process.argv[2] ?? "verification/pv-final-d726cbc.mp4";
const tmp = process.env.PV_TMP_PCM ?? "D:/pv-tmp/music-analysis.pcm";

execFileSync(FF, [
  "-hide_banner",
  "-loglevel",
  "error",
  "-i",
  mp4,
  "-vn",
  "-ac",
  "1",
  "-ar",
  "22050",
  "-f",
  "s16le",
  "-y",
  tmp,
]);
const raw = readFileSync(tmp);
const sr = 22050;
const hop = Math.round(sr * 0.005);
const n = Math.floor(raw.length / 2 / hop);

const env = new Float64Array(n);
for (let i = 0; i < n; i++) {
  let s = 0;
  for (let j = 0; j < hop; j++) {
    const v = raw.readInt16LE((i * hop + j) * 2) / 32768;
    s += v * v;
  }
  env[i] = Math.sqrt(s / hop);
}
const flux = new Float64Array(n);
for (let i = 1; i < n; i++) flux[i] = Math.max(0, env[i] - env[i - 1]);

const onsets: number[] = [];
let last = -1e9;
for (let i = 3; i < n - 3; i++) {
  let isMax = true;
  for (let j = -3; j <= 3; j++) {
    if (j === 0) continue;
    if (flux[i + j] > flux[i]) {
      isMax = false;
      break;
    }
  }
  if (!isMax) continue;
  const win = flux.slice(Math.max(0, i - 120), i + 6);
  const thr = (win.reduce((a, b) => a + b, 0) / win.length) * 1.7;
  if (flux[i] < thr) continue;
  if (i - last < 10) continue;
  onsets.push(i * 0.005);
  last = i;
}

// the pulse: the dominant periodicity of the onset train, and the phase
// that aligns with it. Fitted to the onsets only.
let bestP = 0;
let bestScore = -1;
for (let P = 0.1; P <= 0.8; P += 0.0005) {
  let score = 0;
  for (const o of onsets)
    for (let k = 1; k <= 4; k++) {
      const idx = Math.round((o + k * P) / 0.005);
      if (idx >= 0 && idx < n) score += flux[idx];
    }
  if (score > bestScore) {
    bestScore = score;
    bestP = P;
  }
}
const combAt = (phase0: number, P: number) => {
  let score = 0;
  for (let k = 0; k <= 400; k++) {
    const idx = Math.round((phase0 + k * P) / 0.005);
    if (idx >= 0 && idx < n) score += flux[idx];
  }
  return score;
};
let phase = 0;
let bestComb = -1;
for (const o of onsets) {
  const s = combAt(o, bestP);
  if (s > bestComb) {
    bestComb = s;
    phase = o;
  }
}

// the energy contour: where the track is loud and where it rests
const win = Math.round(sr * 0.25);
const contour: string[] = [];
for (let s = 0; s + win <= n; s += win) {
  let sum = 0;
  for (let i = s; i < s + win; i++) sum += env[i];
  contour.push(`${(s / sr).toFixed(2)}:${(20 * Math.log10(sum / win + 1e-9)).toFixed(0)}`);
}

// the film's own events
const events: [string, number][] = [
  ["A1 title", 0],
  ["A2 crossing", 45 / 24],
  ["B step 1", 4.25],
  ["B step 2", 5.05],
  ["B step 3", 5.9],
  ["B step 4", 6.8],
  ["C work 1", 191 / 24],
  ["C page turn 1", 191 / 24 + 1.40625],
  ["C page turn 2", 191 / 24 + 2.8125],
  ["C work 3", 191 / 24 + 3.28125],
  ["D windows", 277 / 24],
  ["E hero", 371 / 24],
  ["E end card", 17.8125],
];

const nearest = (t: number) => {
  let bd = 1e9;
  let at = 0;
  for (const o of onsets) {
    const d = Math.abs(o - t);
    if (d < bd) {
      bd = d;
      at = o;
    }
  }
  return { d: bd, at };
};

const spacing = (() => {
  const d = onsets
    .slice(1)
    .map((t, i) => t - onsets[i])
    .filter((x) => x > 0.15 && x < 0.8)
    .sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)] ?? 0;
})();
console.log(`onsets: ${onsets.length}, median spacing ${spacing.toFixed(3)}s`);
console.log(
  `pulse: period ${bestP.toFixed(4)}s (${(60 / bestP).toFixed(1)}/min), phase ${phase.toFixed(3)}s`,
);
console.log(`\nenergy contour (dB RMS, 0.25s windows):\n  ${contour.join("  ")}`);
console.log("\nevent              t        nearest onset        pulse offset");
const nd: number[] = [];
const po: number[] = [];
for (const [name, t] of events) {
  const n0 = nearest(t);
  let d = (((t - phase) % bestP) + bestP) % bestP;
  if (d > bestP / 2) d -= bestP;
  nd.push(n0.d);
  po.push(Math.abs(d));
  console.log(
    `${name.padEnd(18)} ${t.toFixed(3)}  ${n0.at.toFixed(3)} (${(n0.d * 1000).toFixed(0)}ms)  ${(d * 1000).toFixed(0).padStart(6)} ms`,
  );
}
const rms = (a: number[]) => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length) * 1000;
console.log(
  `\nnearest onset: rms ${rms(nd).toFixed(1)}ms, max ${(Math.max(...nd) * 1000).toFixed(0)}ms  (the track's median onset spacing is ${(spacing * 1000).toFixed(0)}ms)`,
);
console.log(
  `pulse phase:   rms ${rms(po).toFixed(1)}ms, max ${(Math.max(...po) * 1000).toFixed(0)}ms`,
);
