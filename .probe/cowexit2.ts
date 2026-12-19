// near-white ink inside Scene C artwork cell (x 480..1080, y 60..940)
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const W = 1080, H = 1080;
const X0 = 480, X1 = 1080, Y0 = 60, Y1 = 940;
for (let t = 9.4; t <= 11.2; t += 0.1) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t.toFixed(2)} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, n = 0, edge = 0;
  for (let y = Y0; y < Y1; y++)
    for (let x = X0; x < X1; x++) {
      const i = (y * W + x) * 3;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      if (r > 215 && g > 208 && b > 195) {
        n++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x < X0 + 6 || x > X1 - 6 || y < Y0 + 6 || y > Y1 - 6) edge++;
      }
    }
  console.log(`t=${t.toFixed(1)} n=${n} bbox=[${minX},${minY}]-[${maxX},${maxY}] edgePx=${edge}`);
}
