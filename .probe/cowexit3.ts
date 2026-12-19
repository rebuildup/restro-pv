// dimmed bright-ink tracking: luminance band 120..245 inside cell
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const W = 1080;
const X0 = 480, X1 = 1080, Y0 = 60, Y1 = 940;
for (let t = 9.7; t <= 11.3; t += 0.1) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t.toFixed(2)} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, n = 0;
  for (let y = Y0; y < Y1; y++)
    for (let x = X0; x < X1; x++) {
      const i = (y * W + x) * 3;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // grayish bright ink: high lum, low saturation
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (lum > 110 && lum < 246 && mx - mn < 30) {
        n++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  console.log(`t=${t.toFixed(1)} n=${n} bbox=[${minX},${minY}]-[${maxX},${maxY}]`);
}
