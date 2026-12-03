#!/usr/bin/env bun
// Goal evidence builder (P1): the candidate's boundary continuity.
//
//   bun tools/goal-continuity.ts --mp4 verification/pv-r31.mp4 --tag r31
//
// The Goal's P1 asks for the CONTINUITY of the candidate at its scene
// boundaries, and specifically for the A1->A2 hand-off to inherit the
// same character's projection, position and motion. A contact sheet can
// show that two frames look alike; it cannot show that the picture
// travels across a cut.
//
// This tool measures it. For every frame in a boundary's range it takes
// the bounding box of the DARK ink inside the right stage, and reports
// how far that box moves from frame to frame. A hard cut shows up as a
// single large jump; a camera move shows up as a sequence of small
// steps. The A2 boundary is the reference case: scene A2 starts on the
// hero's own projection and the camera pushes into the crossing, so the
// ink must travel, not jump.
//
// The output is verification/goal/continuity-<tag>.json: the per-frame
// boxes, the largest single-frame step in each boundary, and the frame
// range in which the boundary is travelled.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (flag: string, dflt = "") => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};

const mp4 = resolve(ROOT, opt("--mp4", "verification/pv-r31.mp4"));
const tag = opt("--tag", "r31");
const fps = 24;

/** The right stage: x 480..1080, y 60..1020 (the confirmed stage window). */
const STAGE = { x: 480, y: 60, w: 600, h: 960 };

/**
 * The boundaries, with the frames each one is measured over. The A2
 * boundary is the one the Goal names explicitly ("A1->A2 は実投影を
 * 含む輪郭・変換・運動の連続性"); the others are measured so the
 * index can state, from the candidate itself, which boundaries travel
 * and which change picture.
 */
const BOUNDARIES: { id: string; from: number; to: number; note: string }[] = [
  { id: "A1->A2", from: 36, to: 62, note: "the crossing is approached by a camera push on one character" },
  { id: "A2->B", from: 86, to: 106, note: "the A3 bridge rises as the crossing leaves" },
  { id: "B->C", from: 182, to: 198, note: "the finished split character gives way to the gallery" },
  { id: "C-in-1", from: 222, to: 240, note: "page turn 1: the sheet is taken, the room rises" },
  { id: "C-in-2", from: 256, to: 272, note: "page turn 2: the room is taken, the field rises" },
  { id: "C->D", from: 276, to: 292, note: "the gallery dissolves into the real take" },
  { id: "D->E", from: 362, to: 380, note: "the artwork returns from inside the viewer" },
  { id: "E-in", from: 414, to: 436, note: "the strokes leave in writing order and the mark is written" },
];

/**
 * The dark ink of the stage, as a bounding box per frame. The threshold
 * is below the ink and above the paper/grid, so what is measured is the
 * drawn material and not the backdrop.
 */
function inkBoxes(from: number, count: number): { frame: number; t: number; minX: number; minY: number; maxX: number; maxY: number; cx: number; cy: number }[] {
  const r = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-v",
      "error",
      "-i",
      mp4,
      // passthrough: without it the rawvideo muxer vsync-duplicates
      // frames and `select`'s n no longer lines up with the mp4's frame
      // indices (observed: eq(n,192) emitted 193 frames).
      "-vsync",
      "0",
      "-vf",
      `select='between(n\\,${from}\\,${from + count - 1})',crop=${STAGE.w}:${STAGE.h}:${STAGE.x}:${STAGE.y},format=gray`,
      "-f",
      "rawvideo",
      "-",
    ],
    { encoding: "buffer", maxBuffer: 256 * 1024 * 1024 },
  );
  const buf = r.stdout as Buffer;
  const frameBytes = STAGE.w * STAGE.h;
  const out: ReturnType<typeof inkBoxes> = [];
  for (let i = 0; i + frameBytes <= buf.length; i += frameBytes) {
    const frameIdx = from + i / frameBytes;
    const px = buf.subarray(i, i + frameBytes);
    // Dark-ink mask with a despeckle pass: an isolated single dark pixel
    // (h264 noise near the threshold — observed flipping the bbox by
    // >100px at f192 between two encodes of identical content) is not
    // ink. A pixel survives only if at least 3 of its 8 neighbours are
    // also dark, which keeps every real stroke (several px wide) and
    // drops lone codec specks.
    const dark = new Uint8Array(frameBytes);
    for (let p = 0; p < frameBytes; p++) dark[p] = px[p] < 110 ? 1 : 0;
    let minX = STAGE.w, minY = STAGE.h, maxX = -1, maxY = -1;
    for (let y = 1; y < STAGE.h - 1; y++) {
      for (let x = 1; x < STAGE.w - 1; x++) {
        const idx = y * STAGE.w + x;
        if (!dark[idx]) continue;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if (dx || dy) n += dark[idx + dy * STAGE.w + dx];
        if (n < 3) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < 0) continue;
    const x1 = STAGE.x + minX, x2 = STAGE.x + maxX;
    const y1 = STAGE.y + minY, y2 = STAGE.y + maxY;
    out.push({
      frame: frameIdx,
      t: Number((frameIdx / fps).toFixed(3)),
      minX: x1, minY: y1, maxX: x2, maxY: y2,
      cx: (x1 + x2) / 2, cy: (y1 + y2) / 2,
    });
  }
  return out;
}

const boundaries = BOUNDARIES.map((b) => {
  const boxes = inkBoxes(b.from, b.to - b.from + 1);
  let maxStep = 0;
  let maxStepFrame = b.from;
  const steps: { frame: number; dcx: number; dcy: number }[] = [];
  for (let i = 1; i < boxes.length; i++) {
    const dcx = Math.round(boxes[i].cx - boxes[i - 1].cx);
    const dcy = Math.round(boxes[i].cy - boxes[i - 1].cy);
    steps.push({ frame: boxes[i].frame, dcx, dcy });
    const step = Math.hypot(dcx, dcy);
    if (step > maxStep) {
      maxStep = step;
      maxStepFrame = boxes[i].frame;
    }
  }
  return {
    id: b.id,
    note: b.note,
    frames: [b.from, b.to],
    boxes,
    steps,
    maxStepPx: Math.round(maxStep),
    maxStepFrame,
    // a boundary that is travelled has many small steps; one that cuts
    // has a single large one
    travelled: maxStep < 120,
  };
});

const goalDir = join(ROOT, "verification", "goal");
mkdirSync(goalDir, { recursive: true });
const out = { candidate: mp4.slice(ROOT.length + 1).split(/[\\/]/).join("/"), tag, fps, stage: STAGE, boundaries };
writeFileSync(join(goalDir, `continuity-${tag}.json`), `${JSON.stringify(out, null, 2)}\n`);

for (const b of boundaries) {
  console.log(
    `${b.id.padEnd(7)} f${b.frames[0]}-${b.frames[1]}  max step ${String(b.maxStepPx).padStart(4)}px at f${b.maxStepFrame}  ${b.travelled ? "travelled" : "CUT"}`,
  );
}
