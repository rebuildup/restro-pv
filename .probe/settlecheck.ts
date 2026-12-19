// mean abs diff between consecutive sampled frames inside the stage cell
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const W = 1080;
const X0 = 480, X1 = 1080, Y0 = 60, Y1 = 940;
const times: number[] = [];
for (let t = 10.0; t <= 10.9; t += 0.1) times.push(t);
const frames: Buffer[] = [];
for (const t of times) {
  frames.push(execSync(`ffmpeg -v error -ss ${t.toFixed(2)} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 }));
}
for (let k = 1; k < frames.length; k++) {
  const a = frames[k - 1], b = frames[k];
  let sum = 0, n = 0;
  for (let y = Y0; y < Y1; y += 2)
    for (let x = X0; x < X1; x += 2) {
      const i = (y * W + x) * 3;
      sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      n += 3;
    }
  console.log(`t=${times[k].toFixed(1)} meanDiff=${(sum / n).toFixed(3)}`);
}
