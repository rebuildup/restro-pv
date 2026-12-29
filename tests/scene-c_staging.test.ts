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
const step3 = "STEP3 infer [checkpoint before wipe removal]";

test("all works use complete real extractions, counting the two bookends only once", () => {
  const works = sceneCWorkSources();
  assert.deepEqual(
    works.map((w) => [w.id, w.comp, loadArtwork(w).pieces.length]),
    [
      ["resolve", step3, 13],
      ["rain", "NEWMAT 無 mincho", 12],
      ["canopy", "NEWMAT 森 gothic", 12],
      ["loom", "NEWMAT 織 mincho", 21],
      ["crown", step3, 13],
      ["gust", "NEWMAT 風 gothic", 9],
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
  const partial = sceneCWorkSources((name) => name === step3 || name === "NEWMAT 無 mincho");
  assert.deepEqual(
    partial.map((w) => w.id),
    ["resolve", "rain", "crown"],
  );
  assert.throws(
    () => loadArtwork({ ...WORK_SOURCES[1], pattern: /^STROKE_(00[0-7])_/ }),
    /Incomplete Restro extraction/,
  );
});

test("the scroll continues the STEP3 ride and carries its crown into the D match cut", () => {
  const [resolve, rain, , , crown] = WORK_SOURCES;
  assert.equal(placement(resolve, start).y, 500);
  assert.equal(placement(resolve, start + 12).y, 308);
  assert.equal(placement(rain, start).y, 920);
  assert.deepEqual(placement(crown, last), { x: 770, y: 200, size: 230 });
  const slant = loadArtwork(crown).pieces.find((p) => p.id === 5);
  assert.ok(slant);
  assert.deepEqual(
    slant,
    loadArtwork(resolve).pieces.find((p) => p.id === 5),
  );
});

test("one linear travel through the last frame, with multiple works and live articulation", () => {
  assert.equal(sceneCScroll(start), 0);
  for (let frame = start; frame <= last; frame++) {
    const visible = WORK_SOURCES.filter((work) => {
      const { y } = placement(work, frame);
      assert.equal(placement(work, frame + 1).y - y, -16);
      return y >= 0 && y <= 1080;
    });
    assert.ok(visible.length >= 2, `f${frame}: fewer than two centres on stage`);
    assert.ok(
      visible.some(({ act: [a, b] }) => frame >= start + a && frame <= start + b),
      `f${frame}: only the strip is moving`,
    );
  }
});

test("each feature has a readable finish, not a reveal off the edge", () => {
  for (const work of WORK_SOURCES) {
    const [a, b] = work.act;
    assert.ok(a < b && start + b <= last);
    // The last lifted slant holds while its bar keeps retracting up to the cut.
    const finish = work.id === "crown" ? last - 9 : start + b;
    for (let frame = finish; frame <= finish + 9; frame++) {
      const { x, y, size } = placement(work, frame);
      // B's large bookend rides out through the top, not a second scale-to-fit.
      const height = Math.min(1080, y + size / 2) - Math.max(0, y - size / 2);
      const required = work.id === "resolve" ? 0.85 : 1;
      assert.ok(height >= required * size, `${work.id} clipped at f${frame}`);
      if (work.id !== "gust") {
        assert.ok(x - size / 2 >= 480 && x + size / 2 <= 1080);
      }
    }
  }
});
