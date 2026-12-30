import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  BPM,
  beatToFrame,
  CUT_BEATS,
  CUT_FRAMES,
  FPS,
  frameToBeat,
  SEC_PER_BEAT,
  TOTAL_BEATS,
  TOTAL_FRAMES,
} from "../video/src/design/timeScore.ts";
import { GRID, TOKENS } from "../video/src/design/tokens.ts";

const ROOT = join(import.meta.dirname, "..");

test("the soundtrack grid covers 20 seconds once and in narrative order", () => {
  assert.equal(FPS, 24);
  assert.equal(TOTAL_FRAMES, 480);
  assert.equal(beatToFrame(TOTAL_BEATS), TOTAL_FRAMES);
  assert.equal(SEC_PER_BEAT * BPM, 60);
  for (let frame = 0; frame <= TOTAL_FRAMES; frame++) {
    assert.equal(beatToFrame(frameToBeat(frame)), frame);
  }
  let cursor = 0;
  for (const id of ["A1", "A2", "B", "C", "D", "E1", "E2"] as const) {
    const [from, to] = CUT_FRAMES[id];
    assert.equal(from, cursor, id);
    assert.ok(to > from);
    assert.deepEqual(CUT_BEATS[id].map(beatToFrame), [from, to]);
    cursor = to;
  }
  assert.equal(cursor, TOTAL_FRAMES);
  assert.deepEqual(CUT_FRAMES.E, [CUT_FRAMES.E1[0], CUT_FRAMES.E2[1]]);
  assert.equal(CUT_FRAMES.D[0], CUT_FRAMES.C[1]);
  assert.equal(CUT_FRAMES.E[0], CUT_FRAMES.D[1]);
});

test("PV-Master tokens and grid constants", () => {
  assert.equal(TOKENS.raw, "#0A0A0A");
  assert.equal(TOKENS.accent, "#E51515");
  assert.equal(TOKENS.secondary, "#1D4ED8");
  assert.equal(TOKENS.muted, "#52525B");
  assert.equal(TOKENS.paper, "#F5F5F5");

  assert.equal(GRID.w, 1080);
  assert.equal(GRID.h, 1080);
  assert.equal(GRID.cols, 12);
  assert.equal(GRID.rows, 24);
  assert.equal(GRID.marginX, 32);
  assert.equal(GRID.marginY, 80);
  assert.equal(GRID.gutter, 12);
  assert.equal(GRID.leftGuardX, 460);
});

test("PV-Master is the sole production composition (no PV-Storyboard)", () => {
  const rootSrc = readFileSync(join(ROOT, "video/src/Root.tsx"), "utf8");
  const pvSrc = readFileSync(join(ROOT, "video/src/PvVideo.tsx"), "utf8");
  assert.ok(rootSrc.includes('id="PV-Master"'));
  assert.ok(!rootSrc.includes("PV-Storyboard"));
  assert.ok(!pvSrc.includes("PvStoryboard"));
  assert.ok(!pvSrc.includes("StoryboardLeftChrome"));
});
