import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BPM,
  CUT_BEATS,
  CUT_FRAMES,
  FPS,
  SEC_PER_BEAT,
  STORYBOARD_BOARDS,
  TOTAL_BEATS,
  TOTAL_FRAMES,
  beatToFrame,
} from "../video/src/design/timeScore.ts";
import {
  GRID,
  TOKENS,
  colSpanW,
  colX,
  rowSpanH,
  rowY,
} from "../video/src/design/tokens.ts";
import {
  LEFT_COMP_ROWS,
  leftColumnLayout,
  leftColumnOpenProgress,
} from "../video/src/layout/Chrome.tsx";

test("SSOT 43-beat timebase constants and beatToFrame boundaries", () => {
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
  assert.equal(STORYBOARD_BOARDS.length, 18);
});

test("SSOT 5-token palette and grid constants", () => {
  assert.equal(TOKENS.raw, "#0A0A0A");
  assert.equal(TOKENS.accent, "#E51515");
  assert.equal(TOKENS.secondary, "#1D4ED8");
  assert.equal(TOKENS.muted, "#52525B");
  assert.equal(TOKENS.paper, "#F5F5F5");
  assert.equal(TOKENS.aeBack, "#24262E");
  assert.equal(TOKENS.aeMid, "#181A20");
  assert.equal(TOKENS.aeFront, "#111217");

  assert.equal(GRID.w, 1080);
  assert.equal(GRID.h, 1080);
  assert.equal(GRID.cols, 12);
  assert.equal(GRID.rows, 24);
  assert.equal(GRID.marginX, 32);
  assert.equal(GRID.marginY, 80);
  assert.equal(GRID.gutter, 12);
  assert.equal(GRID.leftGuardX, 460);
});

test("left-column 4-comp open/close matches SSOT at B0, B9, B10, B33, B34", () => {
  assert.equal(leftColumnOpenProgress(0), 0);
  assert.equal(leftColumnOpenProgress(9.0), 0);
  assert.equal(leftColumnOpenProgress(10.0), 1);
  assert.equal(leftColumnOpenProgress(33.0), 1);
  assert.equal(leftColumnOpenProgress(34.0), 0);

  const midOpen = leftColumnOpenProgress(9.5);
  assert.ok(midOpen > 0.9 && midOpen < 1, `expoOut at 9.5 should be > 0.9, got ${midOpen}`);

  const lx = colX(0);
  const lw = colSpanW(0, 4);
  assert.ok(lx + lw <= GRID.leftGuardX, "left column must stay strictly inside leftGuardX=460");

  const closed = leftColumnLayout(0);
  assert.equal(closed.ae.y, rowY(LEFT_COMP_ROWS.ae.closed[0]));
  assert.equal(closed.ae.h, rowSpanH(0, 2));
  assert.equal(closed.logo.y, rowY(9));
  assert.equal(closed.logo.h, rowSpanH(9, 13));
  assert.equal(closed.desc.h, 0);
  assert.equal(closed.head.y, rowY(14));
  assert.equal(closed.head.h, rowSpanH(14, 16));

  const open = leftColumnLayout(10.0);
  assert.equal(open.ae.y, rowY(0));
  assert.equal(open.logo.y, rowY(4));
  assert.equal(open.logo.h, rowSpanH(4, 8));
  assert.equal(open.desc.y, rowY(9));
  assert.equal(open.desc.h, rowSpanH(9, 17));
  assert.equal(open.head.y, rowY(18));
  assert.equal(open.head.h, rowSpanH(18, 21));

  // Verify B33.0 is still open and B34.0 is completely closed
  const b33 = leftColumnLayout(33.0);
  assert.equal(b33.openProgress, 1);
  assert.equal(b33.logo.y, rowY(4));

  const b34 = leftColumnLayout(34.0);
  assert.equal(b34.openProgress, 0);
  assert.equal(b34.desc.h, 0);
  assert.equal(b34.logo.y, rowY(9));
  assert.equal(b34.head.y, rowY(14));
});
