// Scene C staging contract.
//
// The gallery works must be DIFFERENT pieces — different grounds,
// different compositions, different motion laws — and not copies of one
// specimen sheet (a character centred on a flat ground with a caption
// underneath). The gallery must also be a CONTINUOUS travel, not a row of
// cards: several works on screen at once, one linear scroll, and every
// finished work readable long enough to be understood.
//
// This file pins the staging decisions, the scroll and the per-work clocks
// so a later change cannot quietly collapse the works back into one
// staging idea, turn the ribbon back into a page turn, or squeeze the
// readable hold away again.

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FIELD_WORK,
  type SceneCWork,
  SHEET_WORK,
  STAGE_WORK,
} from "../video/src/design/sceneCworks.ts";
import {
  focusAmount,
  SCENE_C_SLOTS,
  sceneCScroll,
  sceneCStageBoxes,
  sceneCWorkSources,
  WORK_SOURCES,
} from "../video/src/scenes/SceneC.tsx";

const WORKS: SceneCWork[] = WORK_SOURCES.map((s) => s.staging);

test("the works are staged in different grounds", () => {
  const grounds = WORKS.map((w) => w.ground);
  assert.deepEqual(grounds, ["sheet", "reveal", "stage", "field", "orbit"]);
  assert.equal(new Set(grounds).size, WORKS.length);
});

test("the works obey different motion laws", () => {
  const motions = WORKS.map((w) => w.motion);
  assert.deepEqual(motions, ["write", "reveal", "separate", "drift", "orbit"]);
  assert.equal(new Set(motions).size, WORKS.length);
});

test("the works are composed differently, not as one centred character", () => {
  const anchors = WORKS.map((w) => w.anchor);
  assert.equal(new Set(anchors.map((a) => a.join(","))).size, WORKS.length);
  for (const w of WORKS) {
    assert.ok(Math.abs(w.anchor[0] - 300) > 20, `${w.ground} is centred horizontally`);
  }
  const bases = WORKS.map((w) => w.base);
  assert.equal(new Set(bases).size, WORKS.length);
});

test("each work's ground has its own structure and depth", () => {
  assert.equal(SHEET_WORK.base, "#241f1a");
  assert.equal(SHEET_WORK.titleInk, "#ece7db");
  assert.equal(STAGE_WORK.base, "#0b0d12");
  assert.equal(FIELD_WORK.base, "#d8ccb2");
  assert.equal(FIELD_WORK.titleInk, "#3a342c");
});

test("the ribbon is a landscape strip of plates, not a column of cards", () => {
  const { cellH, pitch, cellTops } = SCENE_C_SLOTS;
  assert.equal(cellH, 430);
  assert.equal(pitch, 470);
  assert.ok(pitch > cellH, "the plates touch: there is no wall between them");
  assert.deepEqual(cellTops, [0, 470, 940, 1410, 1880]);
});

test("the ribbon scrolls as one continuous linear travel, not on the beat grid", () => {
  const { sceneLen, scrollFrom, scrollTo } = SCENE_C_SLOTS;
  const total = scrollTo - scrollFrom;
  assert.ok(total > 0, "the ribbon does not travel");
  assert.equal(sceneCScroll(0), scrollFrom);
  assert.ok(Math.abs(sceneCScroll(sceneLen) - scrollTo) < 1e-6);
  const mid = sceneCScroll(sceneLen / 2);
  assert.ok(Math.abs(mid - (scrollFrom + total / 2)) < total * 0.05);
  let prev = -Infinity;
  for (let i = 0; i <= 60; i++) {
    const s = sceneCScroll((sceneLen * i) / 60);
    assert.ok(s >= prev - 1e-9, "the ribbon reversed");
    prev = s;
  }
  const a = sceneCScroll(sceneLen * 0.3);
  const b = sceneCScroll(sceneLen * 0.5);
  const c = sceneCScroll(sceneLen * 0.7);
  assert.ok(
    Math.abs(b - a - (c - b)) / total < 0.02,
    "the middle of the travel is not a constant glide",
  );
});

test("several works are on screen at the same time, and no lane leaves a gap", () => {
  const { sceneLen } = SCENE_C_SLOTS;
  for (let i = 0; i <= 96; i++) {
    const rel = (sceneLen * i) / 96;
    const boxes = sceneCStageBoxes(rel);
    const onStage = boxes.filter((b) => b.top < 1080 && b.bottom > 0);
    assert.ok(onStage.length >= 4, `only ${onStage.length} work(s) on stage at ${rel}s`);
    for (const lane of [0, 1] as const) {
      const tiles = boxes.filter((b) => b.lane === lane).sort((a, b) => a.top - b.top);
      assert.ok(tiles[0].top <= 0, `lane ${lane} starts below the stage top at ${rel}s`);
      let reach = tiles[0].bottom;
      for (const t of tiles.slice(1)) {
        assert.ok(t.top <= reach + 2 + 1e-6, `lane ${lane} has a gap above ${t.id} at ${rel}s`);
        reach = Math.max(reach, t.bottom);
      }
      assert.ok(
        reach >= 1080,
        `lane ${lane} ends at ${reach}px, above the stage bottom at ${rel}s`,
      );
    }
  }
});

test("the last second of the scene still has works moving", () => {
  const { sceneLen } = SCENE_C_SLOTS;
  const before = sceneCStageBoxes(sceneLen - 1 / 24);
  const after = sceneCStageBoxes(sceneLen);
  for (const lane of [0, 1] as const) {
    const a = before.filter((b) => b.lane === lane).map((b) => b.top);
    const b = after.filter((x) => x.lane === lane).map((x) => x.top);
    assert.notDeepEqual(a, b, `lane ${lane} is frozen in the last frame`);
  }
});

test("every work is on stage when its finished form is reached, and stays readable", () => {
  const { sceneLen } = SCENE_C_SLOTS;
  const shareOnStage = (rel: number, id: string): number => {
    const b = sceneCStageBoxes(rel).find((x) => x.id === id);
    assert.ok(b, `${id} is missing from the stage`);
    return (Math.min(1080, b.bottom) - Math.max(0, b.top)) / (b.bottom - b.top);
  };
  for (const { id, act } of sceneCStageBoxes(0)) {
    const done = Math.min(sceneLen, act[1]);
    assert.ok(shareOnStage(done, id) >= 0.5, `${id} is not on stage when it finishes`);
    let heldUntil = done;
    for (let i = 0; i <= 96; i++) {
      const rel = (sceneLen * i) / 96;
      if (rel >= done && shareOnStage(rel, id) >= 0.5) heldUntil = rel;
    }
    const need = Math.min(0.35, sceneLen - done);
    assert.ok(heldUntil - done >= need - 1e-9, `${id} is only held for ${heldUntil - done}s`);
  }
});

test("the scene opens on a sheet that is already being written", () => {
  assert.ok(SCENE_C_SLOTS.writeStart < 0);
  assert.ok(SCENE_C_SLOTS.writeEnd < SCENE_C_SLOTS.sepStart);
});

test("each work's action is timed inside the scene", () => {
  const { sceneLen } = SCENE_C_SLOTS;
  for (const { id, act } of sceneCStageBoxes(0)) {
    assert.ok(act[0] < act[1], `${id} has an empty action window`);
    assert.ok(act[1] <= sceneLen + 1e-9, `${id} acts after the cut`);
  }
});

test("the strip falls back to real material and never to the brand Logo comp", () => {
  const withoutNewmat = sceneCWorkSources((name) => !name.startsWith("NEWMAT"));
  assert.equal(withoutNewmat.length, 2);
  assert.deepEqual(
    withoutNewmat.map((w) => w.title),
    ["墨帖", "深解"],
  );
  for (const w of withoutNewmat) {
    assert.notEqual(w.comp, "Logo");
  }

  const withFieldOnly = sceneCWorkSources(
    (name) => name === "PV glyph" || name === "bunkai" || name === "NEWMAT 無 mincho",
  );
  assert.equal(withFieldOnly.length, 3);
  assert.equal(withFieldOnly[2].comp, "NEWMAT 無 mincho");
  assert.equal(withFieldOnly[2].title, "飛白");
});

test("the work sources keep their real material", () => {
  assert.equal(WORK_SOURCES[0].comp, "PV glyph");
  assert.equal(WORK_SOURCES[1].comp, "NEWMAT 夢 mincho");
  assert.deepEqual(WORK_SOURCES[2].indices, [21, 36]);
  assert.equal(WORK_SOURCES[3].comp, "NEWMAT 無 mincho");
  assert.equal(WORK_SOURCES[4].comp, "NEWMAT 龍 gothic");
});

test("strokes sit on their finished pose in the centre band and drift apart away from it", () => {
  assert.equal(focusAmount(0), 0);
  assert.equal(focusAmount(105), 0);
  assert.equal(focusAmount(-105), 0);
  assert.ok(focusAmount(300) > 0 && focusAmount(300) < 1);
  assert.equal(focusAmount(520), 1);
  assert.equal(focusAmount(-900), 1);
});

test("a work that crosses the stage centre finishes its action just after the crossing", () => {
  const { sceneLen } = SCENE_C_SLOTS;
  const steps = 960;
  for (const { id, act } of sceneCStageBoxes(0)) {
    let cross = -1;
    for (let i = 0; i <= steps; i++) {
      const rel = (sceneLen * i) / steps;
      const b = sceneCStageBoxes(rel).find((x) => x.id === id);
      if (b && (b.top + b.bottom) / 2 <= 540) {
        cross = rel;
        break;
      }
    }
    if (cross <= 0) continue;
    assert.ok(
      act[1] >= cross - 0.05 && act[1] <= cross + 0.6,
      `${id} ends at ${act[1]}s, crosses at ${cross}s`,
    );
  }
});

test("some work is mid-action on stage at every moment of the scene", () => {
  const { sceneLen } = SCENE_C_SLOTS;
  for (let i = 0; i <= 96; i++) {
    const rel = (sceneLen * i) / 96;
    const live = sceneCStageBoxes(rel).filter(
      (b) => b.top < 1080 && b.bottom > 0 && rel >= b.act[0] && rel <= b.act[1],
    );
    assert.ok(live.length >= 1, `nothing is acting on stage at ${rel}s`);
  }
});
