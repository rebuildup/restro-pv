import assert from "node:assert/strict";
import { test } from "node:test";
import { seg } from "../video/src/design/easing.ts";
import {
  loadArtwork,
  placement,
  ROW_PITCH,
  ROW_SPEED,
  sceneCWorkSources,
  WORK_SOURCES,
} from "../video/src/design/sceneCworks.ts";
import { CUT_FRAMES } from "../video/src/design/timeScore.ts";

const start = CUT_FRAMES.C[0];
const last = CUT_FRAMES.C[1] - 1;
const STAGE: readonly [number, number] = [480, 1080];

const EXPECTED: readonly (readonly [string, string, number])[] = [
  ["rain", "NEWMAT 無 mincho", 12],
  ["canopy", "NEWMAT 森 gothic", 12],
  ["gust", "NEWMAT 風 gothic", 9],
  ["loom", "NEWMAT 織 mincho", 21],
  ["dance", "NEWMAT 舞 gothic", 16],
  ["east", "NEWMAT 東 gothic", 7],
  ["dream", "NEWMAT 夢 mincho", 14],
  ["dew", "NEWMAT 露 gothic", 22],
  ["write", "NEWMAT 書 gothic", 12],
  ["fude", "STEP3 infer [checkpoint before wipe removal]", 13],
];

test("ten distinct finished works use complete Restro extractions", () => {
  const works = sceneCWorkSources();
  assert.deepEqual(
    works.map((w) => [w.id, w.comp, loadArtwork(w).pieces.length]),
    EXPECTED,
  );
  assert.equal(new Set(works.map((w) => w.comp)).size, 10);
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

test("each row travels at its own constant speed on an even pitch", () => {
  assert.notEqual(ROW_SPEED[0], ROW_SPEED[1]);
  for (const row of [0, 1] as const) {
    const rowWorks = WORK_SOURCES.filter((w) => w.row === row);
    assert.equal(rowWorks.length, 5);
    for (const work of rowWorks) {
      for (let frame = start; frame <= last; frame++) {
        assert.equal(
          placement(work, frame + 1).x - placement(work, frame).x,
          -ROW_SPEED[row],
          `${work.id}: row ${row} velocity is not constant at f${frame}`,
        );
      }
    }
    const byColumn = [...rowWorks].sort((a, b) => a.col - b.col);
    for (let i = 1; i < byColumn.length; i++) {
      assert.equal(
        placement(byColumn[i], start).x - placement(byColumn[i - 1], start).x,
        ROW_PITCH[row],
        `row ${row}: pitch between columns ${i - 1} and ${i}`,
      );
    }
  }
});

const fullyVisible = (work: (typeof WORK_SOURCES)[number], frame: number) => {
  const { x, size } = placement(work, frame);
  return x - size / 2 >= STAGE[0] && x + size / 2 <= STAGE[1];
};

test("both second works are mostly visible at the start of Scene C", () => {
  for (const work of WORK_SOURCES.filter((w) => w.col === 1)) {
    const { x, size } = placement(work, start);
    const visibleWidth = Math.max(
      0,
      Math.min(x + size / 2, STAGE[1]) - Math.max(x - size / 2, STAGE[0]),
    );
    assert.ok(visibleWidth >= size * 0.7, `${work.id}: only ${visibleWidth / size} visible`);
  }
});

test("the last fude is positioned for the real-device handoff", () => {
  const work = WORK_SOURCES.find((w) => w.id === "fude");
  assert.ok(work);
  const { x, y, size } = placement(work, 294);
  assert.ok(Math.abs(x - 804) <= 10);
  assert.ok(Math.abs(y - 701) <= 10);
  assert.equal(size, 200);
  assert.deepEqual(work.act, [72, 105]);
  assert.equal(seg(294 - start, work.act[0], work.act[1]), 1);
  assert.equal(seg(295 - start, work.act[0], work.act[1]), 1);
});

test("rain starts in pre-roll and its action clock clamps at both ends", () => {
  const rain = WORK_SOURCES.find((work) => work.id === "rain");
  assert.ok(rain);
  assert.deepEqual(rain.act, [-4, 10]);
  const [begin, end] = rain.act;
  assert.equal(seg(-5, begin, end), 0);
  assert.ok(seg(0, begin, end) > 0);
  assert.equal(seg(10, begin, end), 1);
  assert.equal(seg(11, begin, end), 1);
});

test("every work is fully visible for a stretch that includes a readable landing", () => {
  for (const work of WORK_SOURCES) {
    let longest = 0;
    let run = 0;
    let landed = 0;
    for (let frame = start; frame <= last; frame++) {
      const local = frame - start;
      if (fullyVisible(work, frame)) {
        run++;
        longest = Math.max(longest, run);
        if (local >= work.act[1]) landed++;
      } else {
        run = 0;
      }
    }
    assert.ok(longest >= 12, `${work.id}: fully visible for only ${longest} consecutive frames`);
    assert.ok(landed >= 4, `${work.id}: only ${landed} readable landing frames after its action`);
  }
});

test("the majority of the cut shows multiple internal actions at once", () => {
  let simultaneous = 0;
  const total = last - start + 1;
  for (let frame = start; frame <= last; frame++) {
    const local = frame - start;
    const live = WORK_SOURCES.filter(
      (work) => fullyVisible(work, frame) && local > work.act[0] && local < work.act[1],
    );
    if (live.length >= 2) simultaneous++;
  }
  assert.ok(
    simultaneous > total / 2,
    `only ${simultaneous}/${total} frames have two live internal actions`,
  );
});
