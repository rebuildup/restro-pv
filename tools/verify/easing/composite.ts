import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PNG } from "pngjs";

// Compare the actual encoded stage to the original projected ink, not the
// motion of an isolated comp. The authored close-up is not a reproduction.
const root = resolve(import.meta.dirname, "../../..");
const [job, decode] = process.argv.slice(2);
if (!job || !decode) throw Error("Expected AE job and decoded candidate directories");
const read = (file: string) => {
  const png = PNG.sync.read(readFileSync(file));
  if (png.width !== 1080 || png.height !== 1080) throw Error(file);
  return png.data;
};
const values = readFileSync(resolve(job, "result.txt"), "utf8").trim().split(/\r?\n/);
if (values.at(-1) !== "complete") throw Error("Incomplete AE job");
const series = values
  .filter((s) => /^\d+,(scale|pos|rot)/.test(s))
  .map((s) => {
    const [frame, key, ...fields] = s.split(",");
    const v = fields.map(Number);
    const n = key === "scale" ? 3 : key.startsWith("pos") ? 2 : 1;
    const actual = v.slice(0, n);
    const port = v.slice(-n);
    const error = Math.max(...actual.map((a, i) => Math.abs(a - port[i])));
    if (!Number.isFinite(error) || v.length !== (n === 2 ? 5 : 2 * n)) throw Error(s);
    return { frame: Number(frame), key, actual, port, error };
  });
for (let f = 82; f <= 98; f++) {
  const keys = new Set(series.filter((s) => s.frame === f).map((s) => s.key));
  if (!keys.has("scale") || keys.size !== 33) throw Error(`Missing tracks at ${f}`);
}
const frames = [];
for (let f = 0; f <= 98; f++) {
  if (f >= 54 && f < 82) continue;
  const name = `f${f}.png`;
  const source = f < 36 ? ".tmp/runs/r22bake/ae-hero" : resolve(job, "reference");
  const ref = read(resolve(source, name));
  const output = read(resolve(decode, "frames", `f${String(f).padStart(3, "0")}.png`));
  let intersection = 0;
  let union = 0;
  let ink = 0;
  for (let y = 0; y < 1080; y++) {
    for (let x = 480; x < 1080; x++) {
      const i = 4 * (y * 1080 + x);
      const a = (255 - ref[i]) * ref[i + 3] > 127 * 255;
      const b = output[i] < 128;
      if (a) ink++;
      if (a && b) intersection++;
      if (a || b) union++;
    }
  }
  if (!ink || !intersection) throw Error(`Missing stage at ${f}`);
  frames.push({ frame: f, ink, intersection, union, iou: intersection / union });
}
const dir = resolve(root, "docs/verification/master");
const sha256 = createHash("sha256")
  .update(readFileSync(resolve(dir, "preview.mp4")))
  .digest("hex");
const worst = frames.reduce((a, b) => (a.iou <= b.iou ? a : b));
const maxima = ["scale", "pos", "rot"].map((prefix) =>
  series.filter((s) => s.key.startsWith(prefix)).reduce((a, b) => (a.error >= b.error ? a : b)),
);
console.log({ sha256, worst, maxima });
writeFileSync(
  resolve(dir, "opening.json"),
  `${JSON.stringify({ sha256, worst, maxima, frames, series }, null, 2)}\n`,
);
