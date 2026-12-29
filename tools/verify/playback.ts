import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(import.meta.dirname, "../../docs/verification/master");
const file = resolve(dir, "preview.mp4");
const sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
const start = performance.now();
const result = spawnSync(
  "ffplay",
  ["-autoexit", "-stats", "-sync", "audio", "-volume", "35", file],
  {
    encoding: "utf8",
    timeout: 35000,
    env: {
      ...process.env,
      SDL_AUDIODRIVER: process.platform === "win32" ? "wasapi" : process.env.SDL_AUDIODRIVER,
    },
  },
);
const elapsedMs = Math.round(performance.now() - start);
const log = result.stderr ?? "";
const stats = [...log.matchAll(/(-?\d+\.\d+)\s+A-V:\s*(-?\d+\.\d+)\s+fd=\s*(\d+)/g)].map((m) => ({
  clock: Number(m[1]),
  av: Number(m[2]),
  dropped: Number(m[3]),
}));
const last = stats.at(-1);
if (
  result.status !== 0 ||
  !last ||
  stats[0].clock > 0.5 ||
  last.clock < 19.9 ||
  elapsedMs < 19500 ||
  elapsedMs > 25000 ||
  /audio open failed|failed to open audio|no audio device/i.test(log)
) {
  console.error(log.slice(0, 1200), log.slice(-600), result.error, elapsedMs);
  throw new Error("No complete real-time playback with a running audio clock");
}
const report = {
  sha256,
  player: log.match(/ffplay version \S+/)?.[0],
  audioDriver: process.platform === "win32" ? "wasapi" : process.env.SDL_AUDIODRIVER,
  sync: "audio",
  volume: 35,
  elapsedMs,
  first: stats[0],
  last,
  samples: stats.length,
  peakAbsAvSeconds: Math.max(...stats.map((s) => Math.abs(s.av))),
  trace: stats.filter((s, i) => !i || Math.floor(s.clock) !== Math.floor(stats[i - 1].clock)),
};
writeFileSync(resolve(dir, "playback.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(report);
