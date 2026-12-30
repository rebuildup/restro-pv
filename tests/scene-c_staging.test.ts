import assert from "node:assert/strict";
import { test } from "node:test";
import {
  loadArtwork,
  placement,
  sceneCScroll,
  sceneCWorkSources,
  WORK_SOURCES,
} from "../video/src/design/sceneCworks.ts";
import { CUT_FRAMES } from "../video/src/design/timeScore.ts";

const start = CUT_FRAMES.C[0];
const last = CUT_FRAMES.C[1] - 1;

test("four distinct finished works use complete Restro extractions", () => {
  const works = sceneCWorkSources();
  assert.deepEqual(
    works.map((w) => [w.id, w.comp, loadArtwork(w).pieces.length]),
    [
      ["rain", "NEWMAT 無 mincho", 12],
      ["canopy", "NEWMAT 森 gothic", 12],
      ["gust", "NEWMAT 風 gothic", 9],
      ["loom", "NEWMAT 織 mincho", 21],
    ],
  );
  assert.ok(new Set(works.map((w) => w.comp)).size > 3);
  for (const work of works) {
    const { pieces, scale } = loadArtwork(work);
    assert.ok(Number.isFinite(scale) && scale > 0);
    for (const { paths } of pieces) {
      assert.ok(paths.length && paths.every((p) => p.d.length > 0 && p.matrix.length > 0));
    }
  }
});

test("missing data never substitutes a logo, another face or a differently numbered extraction", () => {
  assert.deepEqual(
    sceneCWorkSources(() => false),
    [],
  );
  assert.deepEqual(
    sceneCWorkSources((name) => name === "Logo" || name === "NEWMAT 無 gothic"),
    [],
  );
  const partial = sceneCWorkSources((name) => name === "NEWMAT 無 mincho");
  assert.deepEqual(
    partial.map((w) => w.id),
    ["rain"],
  );
  assert.throws(
    () => loadArtwork({ ...WORK_SOURCES[1], pattern: /^STROKE_(00[0-7])_/ }),
    /Incomplete Restro extraction/,
  );
});

test("neighboring works have room between their complete silhouettes", () => {
  for (const [i, work] of WORK_SOURCES.entries()) {
    if (!i) continue;
    const above = WORK_SOURCES[i - 1];
    assert.ok(work.y - above.y - (work.size + above.size) / 2 >= 32);
  }
});

test("one linear travel through the last frame, with multiple works and live articulation", () => {
  assert.equal(sceneCScroll(start), 0);
  const step = sceneCScroll(start + 1);
  assert.ok(step > 0);
  for (let frame = start; frame <= last; frame++) {
    const visible = WORK_SOURCES.filter((work) => {
      const { y } = placement(work, frame);
      assert.equal(placement(work, frame + 1).y - y, -step);
      return y >= 0 && y <= 1080;
    });
    assert.ok(visible.length >= 2, `f${frame}: fewer than two centres on stage`);
    assert.ok(visible.some(({ act: [a, b] }) => frame >= start + a && frame <= start + b + 10));
  }
});

test("each feature has a readable finish, not a reveal off the edge", () => {
  for (const work of WORK_SOURCES) {
    const [a, b] = work.act;
    assert.ok(a < b && start + b <= last);
    const finish = start + b;
    assert.ok(finish + 9 <= last);
    for (let frame = start + a; frame <= finish + 9; frame++) {
      const { x, y, size } = placement(work, frame);
      assert.ok(y >= size / 2 && y + size / 2 <= 1080, `${work.id} clipped at f${frame}`);
      assert.ok(x - size / 2 >= 480 && x + size / 2 <= 1080);
    }
  }
});
