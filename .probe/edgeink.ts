// max-x of saturated/dark ink in stage region per timestamp
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const times = process.argv.slice(3);
const W = 1080, H = 1080;
for (const t of times) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  let maxX = -1, cntEdge = 0, cntSat = 0;
  const satX: number[] = [];
  for (let y = 180; y < 980; y++)
    for (let x = 500; x < W; x++) {
      const i = (y * W + x) * 3;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // saturated color OR dark ink
      const sat = mx - mn > 40 && mx < 250;
      const dark = lum < 120;
      if (sat || dark) {
        cntSat++;
        if (x > maxX) maxX = x;
        if (x >= 1060) cntEdge++;
      }
    }
  console.log(`t=${t}  maxInkX=${maxX}  inkPx=${cntSat}  edgePx(x>=1060)=${cntEdge}`);
}
