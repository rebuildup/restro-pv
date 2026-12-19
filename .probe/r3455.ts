// compare r34 vs r35 inside Scene B window; count step-color pixels along card edges
const { execSync } = await import("node:child_process");
const [a, b, ...ts] = process.argv.slice(2);
const W = 1080;
const fr = (mp4: string, t: string) => execSync(`ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 });
for (const t of ts) {
  const fa = fr(a, t), fb = fr(b, t);
  let sum = 0, n = 0;
  for (let y = 60; y < 940; y += 2)
    for (let x = 480; x < 1080; x += 2) {
      const i = (y * W + x) * 3;
      sum += Math.abs(fa[i] - fb[i]) + Math.abs(fa[i + 1] - fb[i + 1]) + Math.abs(fa[i + 2] - fb[i + 2]);
      n += 3;
    }
  console.log(`t=${t} cellMeanDiff=${(sum / n).toFixed(4)}`);
}
