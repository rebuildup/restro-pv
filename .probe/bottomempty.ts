const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const times = process.argv.slice(3);
const W = 1080, H = 1080;
for (const t of times) {
  const buf = execSync(`ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`, { maxBuffer: 64 * 1024 * 1024 });
  // bottom 40% of stage x 480..1080: fraction of near-white pixels
  let tot = 0, white = 0;
  for (let y = 648; y < 980; y += 3)
    for (let x = 480; x < W; x += 3) {
      const i = (y * W + x) * 3;
      const lum = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
      tot++; if (lum > 235) white++;
    }
  console.log(`t=${t} bottomWhite=${(white / tot * 100).toFixed(1)}%`);
}
