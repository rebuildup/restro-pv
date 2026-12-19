// usage: bun .probe/regiondiff.ts <mp4> <x0> <y0> <x1> <y1> <t1> <t2> ...
// prints mean abs diff of region between consecutive timestamps
const { execSync } = await import("node:child_process");
const [mp4, x0, y0, x1, y1, ...times] = process.argv.slice(2);
const X0 = +x0, Y0 = +y0, X1 = +x1, Y1 = +y1;
const frames: Buffer[] = [];
for (const t of times) {
  frames.push(execSync(
    `ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt gray -`,
    { maxBuffer: 64 * 1024 * 1024 },
  ));
}
const W = 1080, H = 1080;
for (let i = 1; i < frames.length; i++) {
  let sum = 0, n = 0, moved = 0;
  for (let y = Y0; y < Y1; y += 2)
    for (let x = X0; x < X1; x += 2) {
      const d = Math.abs(frames[i][y * W + x] - frames[i - 1][y * W + x]);
      sum += d; n++;
      if (d > 12) moved++;
    }
  console.log(`${times[i - 1]}->${times[i]} meanDiff=${(sum / n).toFixed(2)} moved%=${((100 * moved) / n).toFixed(1)}`);
}
