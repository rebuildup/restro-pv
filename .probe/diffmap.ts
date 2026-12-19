const { execSync } = await import("node:child_process");
const [a, b, t] = process.argv.slice(2);
const W = 1080;
const fa = execSync(`ffmpeg -v error -ss ${t} -i "${a}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 });
const fb = execSync(`ffmpeg -v error -ss ${t} -i "${b}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 });
// 6x6 grid of cell-region diffs
for (let gy = 0; gy < 6; gy++) {
  let row = "";
  for (let gx = 0; gx < 6; gx++) {
    const x0 = 480 + gx * 100, x1 = x0 + 100, y0 = 60 + gy * 146, y1 = y0 + 146;
    let sum = 0, n = 0;
    for (let y = y0; y < y1; y += 3)
      for (let x = x0; x < x1; x += 3) {
        const i = (y * W + x) * 3;
        sum += Math.abs(fa[i] - fb[i]) + Math.abs(fa[i + 1] - fb[i + 1]) + Math.abs(fa[i + 2] - fb[i + 2]);
        n += 3;
      }
    row += (sum / n).toFixed(1).padStart(7);
  }
  console.log(row);
}
