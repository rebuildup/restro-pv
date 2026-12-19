// detailed top-band probe: for given times, histogram luma in y<14, x>480 and find bounding box of non-white
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const times = process.argv.slice(3);
const W = 1080, H = 1080;
for (const t of times) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt gray -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  // count pixels by luma band in top 14 rows, stage x>480
  const bands: Record<string, number> = { lt100: 0, g100_160: 0, g160_220: 0, gt220: 0 };
  let minx = 9999, maxx = -1, miny = 9999, maxy = -1;
  for (let y = 0; y < 14; y++)
    for (let x = 480; x < W; x++) {
      const v = buf[y * W + x];
      if (v < 100) bands.lt100++;
      else if (v < 160) bands.g100_160++;
      else if (v < 220) bands.g160_220++;
      else bands.gt220++;
      if (v < 235) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    }
  console.log(`${t} lt100=${bands.lt100} 100-160=${bands.g100_160} 160-220=${bands.g160_220} bbox=(${minx},${miny})-(${maxx},${maxy})`);
}
