// scan top rows of pv for stray ink: report per-frame count of dark/saturated px in y<12, x>480
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const W = 1080, H = 1080;
const times: number[] = [];
for (let t = 0; t <= 20; t += 0.25) times.push(t);
for (const t of times) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t.toFixed(2)} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  let dark = 0, red = 0, xs: number[] = [];
  for (let y = 0; y < 12; y++)
    for (let x = 480; x < W; x++) {
      const i = (y * W + x) * 3;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      if (r < 120 && g < 120 && b < 120) { dark++; xs.push(x); }
      if (r > 150 && g < 110 && b < 110) red++;
    }
  if (dark > 30 || red > 10)
    console.log(`${t.toFixed(2)} dark=${dark} red=${red} xrange=${Math.min(...xs)}-${Math.max(...xs)}`);
}
