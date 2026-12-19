// hunt stray slivers: dark pixel column/row concentration in frame borders at given times
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const times = process.argv.slice(3);
const W = 1080, H = 1080;
for (const t of times) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt gray -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  // count dark px in each 20px border band
  const bands: Record<string, number> = {};
  const add = (k: string, v: number) => (bands[k] = (bands[k] ?? 0) + v);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (buf[y * W + x] >= 100) continue;
      if (x < 20) add("L", 1);
      if (x >= W - 20) add("R", 1);
      if (y < 20) add("T", 1);
      if (y >= H - 20) add("B", 1);
    }
  console.log(t, JSON.stringify(bands));
}
