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
  SEC_PER_BEAT,
  TOTAL_BEATS,
  TOTAL_FRAMES,
} from "../video/src/design/timeScore.ts";
import { GRID, TOKENS } from "../video/src/design/tokens.ts";

const ROOT = join(import.meta.dirname, "..");

test("PV-Master unified 43-beat timebase constants and beatToFrame boundaries", () => {
  assert.equal(BPM, 129.2);
  assert.equal(FPS, 24);
  assert.equal(TOTAL_BEATS, 43);
  assert.equal(TOTAL_FRAMES, 480);
  assert.ok(Math.abs(SEC_PER_BEAT - 60 / 129.2) < 1e-12);

  assert.equal(beatToFrame(0), 0);
  assert.equal(beatToFrame(4), 45);
  assert.equal(beatToFrame(10), 111);
  assert.equal(beatToFrame(16), 178);
  assert.equal(beatToFrame(26), 290);
  assert.equal(beatToFrame(34), 379);
  assert.equal(beatToFrame(40), 446);
  assert.equal(beatToFrame(43), 480);

  assert.deepEqual(CUT_FRAMES.A1, [0, 45]);
  assert.deepEqual(CUT_FRAMES.A2, [45, 111]);
  assert.deepEqual(CUT_FRAMES.B, [111, 178]);
  assert.deepEqual(CUT_FRAMES.C, [178, 290]);
  assert.deepEqual(CUT_FRAMES.D, [290, 379]);
  assert.deepEqual(CUT_FRAMES.E, [379, 480]);
  assert.deepEqual(CUT_FRAMES.E1, [379, 446]);
  assert.deepEqual(CUT_FRAMES.E2, [446, 480]);

  assert.equal(CUT_BEATS.A1[0], 0);
  assert.equal(CUT_BEATS.E[1], TOTAL_BEATS);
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
