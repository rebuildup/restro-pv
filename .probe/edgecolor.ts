// count saturated (step-hue) pixels in vertical strips where card side rules sit
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const W = 1080;
for (const t of ["4.6", "5.0", "5.5", "6.2", "7.0"]) {
  const buf = execSync(`ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 });
  // scan whole cell for saturated colored pixels, report x-histogram peaks
  const cols = new Array(600).fill(0);
  for (let y = 200; y < 900; y++)
    for (let x = 480; x < 1080; x++) {
      const i = (y * W + x) * 3;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx - mn > 60 && mx < 240) cols[x - 480]++;
    }
  // top 5 columns by count
  const top = cols.map((c, i) => [c, i + 480]).sort((a, b) => b[0] - a[0]).slice(0, 6);
  console.log(`t=${t} topSatCols=`, top.map(([c, x]) => `${x}:${c}`).join(" "));
}
