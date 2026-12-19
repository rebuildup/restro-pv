// usage: bun .probe/luma.ts <mp4> <t1> <t2> ...  — stage-region luma/dark stats per timestamp
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const times = process.argv.slice(3);
const W = 1080, H = 1080;
for (const t of times) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt gray -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  let sum = 0, n = 0, dark = 0, red = 0;
  // rawvideo gray has no color; do a second pass for red via rgb? keep gray only here.
  for (let y = 0; y < H; y += 4)
    for (let x = 480; x < W; x += 4) {
      const v = buf[y * W + x];
      sum += v; n++;
      if (v < 100) dark++;
    }
  console.log(`${t} mean=${(sum / n).toFixed(1)} dark%=${((100 * dark) / n).toFixed(1)}`);
}
