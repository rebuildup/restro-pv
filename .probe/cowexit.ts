// locate near-white (partRGB[2] ~0.96) ink in Scene C stage window; report bbox + edge contact
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const W = 1080, H = 1080;
for (let t = 9.5; t <= 11.0; t += 0.1) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t.toFixed(2)} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1, n = 0, edge = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      // near-white bright ink (the 牛 plate is the brightest part)
      if (r > 200 && g > 195 && b > 185) {
        n++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x < 8 || x > 1071 || y < 8 || y > 1071) edge++;
      }
    }
  console.log(`t=${t.toFixed(1)} n=${n} bbox=[${minX},${minY}]-[${maxX},${maxY}] edgePx=${edge}`);
}
