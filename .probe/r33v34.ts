// pixel diff between two mp4s at given timestamps inside cell region
const { execSync } = await import("node:child_process");
const [a, b, ...ts] = process.argv.slice(2);
const W = 1080;
const X0 = 480, X1 = 1080, Y0 = 60, Y1 = 940;
for (const t of ts) {
  const fa = execSync(`ffmpeg -v error -ss ${t} -i "${a}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 });
  const fb = execSync(`ffmpeg -v error -ss ${t} -i "${b}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 });
  let sum = 0, n = 0, mx = 0;
  for (let y = Y0; y < Y1; y += 2)
    for (let x = X0; x < X1; x += 2) {
      const i = (y * W + x) * 3;
      const d = Math.abs(fa[i] - fb[i]) + Math.abs(fa[i + 1] - fb[i + 1]) + Math.abs(fa[i + 2] - fb[i + 2]);
      sum += d; n += 3; if (d > mx) mx = d;
    }
  console.log(`t=${t} meanDiff=${(sum / n).toFixed(4)} maxDiff=${mx}`);
}
