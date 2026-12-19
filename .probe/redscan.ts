// red-pixel components in stage region at given times: count, bbox, detachment heuristic
const { execSync } = await import("node:child_process");
const mp4 = process.argv[2];
const times = process.argv.slice(3);
const W = 1080, H = 1080;
for (const t of times) {
  const buf = execSync(
    `ffmpeg -v error -ss ${t} -i "${mp4}" -frames:v 1 -f rawvideo -pix_fmt rgb24 -`,
    { maxBuffer: 64 * 1024 * 1024 },
  );
  // red mask in stage x>480
  const mask = new Uint8Array(W * H);
  let n = 0;
  for (let y = 0; y < H; y += 2)
    for (let x = 480; x < W; x += 2) {
      const i = (y * W + x) * 3;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      if (r > 140 && r > g + 50 && r > b + 50) { mask[y * W + x] = 1; n++; }
    }
  // rough component count via flood fill on downsampled mask
  const seen = new Uint8Array(W * H);
  const comps: { n: number; x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let y = 0; y < H; y += 2)
    for (let x = 480; x < W; x += 2) {
      const id = y * W + x;
      if (!mask[id] || seen[id]) continue;
      // BFS
      const q = [id]; seen[id] = 1;
      let cn = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      while (q.length) {
        const c = q.pop()!; const cy = (c / W) | 0, cx = c % W;
        cn++; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
        for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
          const nx = cx + dx, ny = cy + dy, nid = ny * W + nx;
          if (nx >= 480 && nx < W && ny >= 0 && ny < H && mask[nid] && !seen[nid]) { seen[nid] = 1; q.push(nid); }
        }
      }
      comps.push({ n: cn, x0, y0, x1, y1 });
    }
  comps.sort((a, b) => b.n - a.n);
  console.log(`t=${t} redPx=${n} comps=${comps.length} top:`,
    comps.slice(0, 6).map(c => `n${c.n}@(${c.x0},${c.y0})-(${c.x1},${c.y1})`).join(" "));
}
