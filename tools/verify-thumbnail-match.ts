#!/usr/bin/env bun
// Compare the film's opening and closing frames with the CONFIRMED
// thumbnail, as real images.
//
//   bun tools/verify-thumbnail-match.ts [--frames 0,470] [--out verification/goal/thumbnail-match.json]
//
// Why this exists. SPEC §5 E requires the closing frame to return to
// `assets/images/samune-v1-master.png` — the confirmed composition, not
// something that resembles it — and P2 requires the comparison to be
// shown against the thumbnail's ACTUAL image: placement, pose, scale,
// crop and background projection.
//
// The confirmed thumbnail is the master comp's own frame 0. This tool
// measures the film's frames against it and records:
//
//   * the ink box (the dark character's extent) of each image, so the
//     placement and the scale are comparable as numbers;
//   * the per-pixel difference series, with the maximum difference and
//     the frame it occurs on;
//   * the ink box of the regions that differ, so a difference in the
//     artwork can be told apart from the purchase information the film
//     sets in the confirmed column's empty band.
//
// It renders with the same Remotion entry the candidate uses, so the
// comparison is against the film itself and not against a re-description
// of it.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FF = "C:/Program Files (x86)/Common Files/Adobe/CEP/extensions/Aeviewer/bin/Win/ffmpeg.exe";
const THUMB = join(ROOT, "assets", "images", "samune-v1-master.png");
const W = 1080;
const H = 1080;

const args = process.argv.slice(2);
const opt = (flag: string, dflt: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};
const frames = opt("--frames", "0,470")
  .split(",")
  .map((s) => Number(s.trim()));
const outPath = resolve(ROOT, opt("--out", "verification/goal/thumbnail-match.json"));

/**
 * The image as 8-bit grey, flattened onto the canvas colour.
 *
 * The confirmed thumbnail carries an alpha channel; read directly, its
 * transparent background reads as black and every comparison against it
 * is meaningless. The canvas colour is the film's own (COLOR.canvas).
 */
function gray(file: string): Buffer {
  const r = spawnSync(
    FF,
    ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    { maxBuffer: 128 * 1024 * 1024 },
  );
  if (r.status !== 0) throw new Error("ffmpeg failed on " + file);
  const rgba = r.stdout as Buffer;
  // The confirmed thumbnail carries an alpha channel. Read directly, its
  // transparent background reads as black and every comparison against it
  // is meaningless, so it is composited onto the film's canvas colour
  // (COLOR.canvas) first.
  const out = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) {
    const a = rgba[i * 4 + 3] / 255;
    const lum =
      0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2];
    out[i] = Math.round(lum * a + 247 * (1 - a));
  }
  return out;
}

/**
 * The box of the dark ink IN THE RIGHT STAGE (x >= 460), with a
 * run-length rule so the background grid is not counted. The left column
 * (the badge, the wordmark, the copy) is compared by the pixel
 * difference instead, because it is text and not the character.
 */
const STAGE_MIN_X = 460;

function inkBox(b: Buffer, run: number) {
  // 60/255 is the solid ink (the character is #0a0a0a). The
  // background grid is #c2c2c2 and never reaches it, so the box is the
  // character's, not the grid's.
  const INK = 40;
  let minX = W;
  let minY = H;
  let maxX = -1;
  let maxY = -1;
  for (let x = STAGE_MIN_X; x < W; x++) {
    let r = 0;
    for (let y = 0; y < H; y++) {
      if (b[y * W + x] < INK) {
        r++;
        if (r >= run) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          break;
        }
      } else r = 0;
    }
  }
  return { minX, minY, maxX, maxY };
}

/** The per-pixel difference, and where it is. */
function difference(a: Buffer, b: Buffer) {
  let max = 0;
  let maxAt = -1;
  let differing = 0;
  let dMinX = W;
  let dMinY = H;
  let dMaxX = -1;
  let dMaxY = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.abs(a[y * W + x] - b[y * W + x]);
      if (d > 0) differing++;
      if (d > max) {
        max = d;
        maxAt = y * W + x;
      }
      if (d > 24) {
        if (x < dMinX) dMinX = x;
        if (x > dMaxX) dMaxX = x;
        if (y < dMinY) dMinY = y;
        if (y > dMaxY) dMaxY = y;
      }
    }
  }
  return {
    maxDifference: max,
    maxDifferenceAt: maxAt >= 0 ? { x: maxAt % W, y: Math.floor(maxAt / W) } : null,
    differingPixels: differing,
    differingRatio: differing / (W * H),
    strongDifferenceBox:
      dMaxX >= 0 ? { minX: dMinX, minY: dMinY, maxX: dMaxX, maxY: dMaxY } : null,
  };
}

const work = join(ROOT, ".tmp", "thumbnail-match");
mkdirSync(work, { recursive: true });

const thumbGray = gray(THUMB);
const thumbBox = inkBox(thumbGray, 24);

const results: unknown[] = [];
for (const f of frames) {
  const png = join(work, `frame-${f}.png`);
  const render = spawnSync(
    "bunx",
    ["remotion", "still", "src/index.ts", "PV-Master", png, `--frame=${f}`],
    { cwd: join(ROOT, "video"), stdio: "ignore" },
  );
  if (render.status !== 0) throw new Error("render failed for frame " + f);
  const g = gray(png);
  const box = inkBox(g, 24);
  results.push({
    frame: f,
    inkBox: box,
    thumbInkBox: thumbBox,
    placementMatches: box.minX === thumbBox.minX && box.maxX === thumbBox.maxX,
    difference: difference(g, thumbGray),
  });
  console.log(
    `frame ${f}: ink box ${box.minX}..${box.maxX} x ${box.minY}..${box.maxY} ` +
      `(thumbnail ${thumbBox.minX}..${thumbBox.maxX} x ${thumbBox.minY}..${thumbBox.maxY}) ` +
      `max diff ${results[results.length - 1] && (results[results.length - 1] as { difference: { maxDifference: number } }).difference.maxDifference}`,
  );
}

const report = {
  schema: "restro-pv.thumbnail-match.v1",
  thumbnail: "assets/images/samune-v1-master.png",
  thumbnailInkBox: thumbBox,
  frames: results,
};
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log("written: " + outPath);
