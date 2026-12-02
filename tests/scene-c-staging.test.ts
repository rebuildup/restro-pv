// Scene C staging contract.
//
// The three gallery works must be three DIFFERENT pieces — different
// grounds, different compositions, different motion laws — and not three
// versions of one specimen sheet (a character centred on a flat ground with
// a caption underneath). The gallery must also be a CONTINUOUS travel, not
// a row of cards: several works on screen at once, one linear scroll, and
// every finished work readable long enough to be understood.
//
// This file pins the staging decisions, the scroll and the per-work clocks
// so a later change cannot quietly collapse the three works back into one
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
  SCENE_C_HOLDS,
  SCENE_C_SLOTS,
  sceneCScroll,
  sceneCWorkSources,
  WORK_SOURCES,
} from "../video/src/scenes/SceneC.tsx";

const WORKS: SceneCWork[] = [SHEET_WORK, STAGE_WORK, FIELD_WORK];

test("the three works are staged in three different grounds", () => {
  const grounds = WORKS.map((w) => w.ground);
  assert.deepEqual(grounds, ["sheet", "stage", "field"]);
  assert.equal(new Set(grounds).size, 3);
});

test("the three works obey three different motion laws", () => {
  const motions = WORKS.map((w) => w.motion);
  assert.deepEqual(motions, ["write", "separate", "drift"]);
  assert.equal(new Set(motions).size, 3);
});

test("the three works are composed differently, not as one centred character", () => {
  // each work's mass sits at its own anchor ...
  const anchors = WORKS.map((w) => w.anchor);
  assert.equal(new Set(anchors.map((a) => a.join(","))).size, 3);
  // ... and the cell is not symmetric about the vertical centre line
  // (a centred character on a flat ground is the specimen staging).
  for (const w of WORKS) {
    assert.ok(Math.abs(w.anchor[0] - 300) > 20, `${w.ground} is centred horizontally`);
  }
  // the three grounds also read at different values, so the strip is not
  // three copies of one background
  const bases = WORKS.map((w) => w.base);
  assert.equal(new Set(bases).size, 3);
});

test("each work's ground has its own structure and depth", () => {
  // the sheet lies on a desk and is photographed askew
  assert.ok(SHEET_WORK.base !== SHEET_WORK.titleInk);
  assert.equal(SHEET_WORK.titleInk, "#ece7db");
  // the stage is a dark room with a floor
  assert.equal(STAGE_WORK.base, "#0b0d12");
  // the field is an open dusk ground, and it is the one LIGHT work in the
  // ribbon: the strokes are deep ink and must read as silhouettes
  assert.equal(FIELD_WORK.base, "#d8ccb2");
  assert.equal(FIELD_WORK.titleInk, "#3a342c");
});

test("the ribbon is a landscape strip of plates, not a column of cards", () => {
  const { cellH, pitch, cellTops } = SCENE_C_SLOTS;
  // the plate is landscape, and there is a band of canvas between plates
  assert.equal(cellH, 430);
  assert.equal(pitch, 470);
  assert.ok(pitch > cellH, "the plates touch: there is no wall between them");
  assert.deepEqual(cellTops, [0, 470, 940]);
});

test("the ribbon scrolls as one continuous linear travel, not on the beat grid", () => {
  const { sceneLen, scrollFrom, scrollTo } = SCENE_C_SLOTS;
  const total = scrollTo - scrollFrom;
  assert.ok(total > 0, "the ribbon does not travel");
  // the travel starts where the first plate is high in the window and
  // ends where the last plate is whole in it
  assert.equal(sceneCScroll(0), scrollFrom);
  assert.equal(sceneCScroll(sceneLen), scrollTo);
  // the middle of the scene is halfway through the travel
  const mid = sceneCScroll(sceneLen / 2);
  assert.ok(Math.abs(mid - (scrollFrom + total / 2)) < total * 0.05);
  // the travel never reverses
  let prev = -Infinity;
  for (let i = 0; i <= 60; i++) {
    const s = sceneCScroll((sceneLen * i) / 60);
    assert.ok(s >= prev - 1e-9, "the ribbon reversed");
    prev = s;
  }
  // and the middle of the travel is a constant-velocity glide, not an
  // ease-in-out: the two halves of the middle half cover the same ground
  const a = sceneCScroll(sceneLen * 0.3);
  const b = sceneCScroll(sceneLen * 0.5);
  const c = sceneCScroll(sceneLen * 0.7);
  assert.ok(
    Math.abs(b - a - (c - b)) / total < 0.02,
    "the middle of the travel is not a constant glide",
  );
});

test("several works are on screen at the same time", () => {
  const { sceneLen, cellTops, cellH } = SCENE_C_SLOTS;
  for (let i = 0; i <= 24; i++) {
    const rel = (sceneLen * i) / 24;
    const s = sceneCScroll(rel);
    const onStage = cellTops.filter((top) => top - s < 960 && top + cellH - s > 0).length;
    assert.ok(onStage >= 2, `only ${onStage} work(s) on stage at ${rel}s`);
  }
});

test("every work's finished form is held long enough to be read", () => {
  for (const [work, hold] of Object.entries(SCENE_C_HOLDS)) {
    assert.ok(hold >= 0.35, `${work} is only held for ${hold}s`);
  }
});

test("the scene opens on a sheet that is already being written", () => {
  // the writing starts before the cut, so the first frame is not a blank
  // sheet (SPEC §5 C)
  assert.ok(SCENE_C_SLOTS.writeStart < 0);
  // ... and it still finishes before the next work's motion begins
  assert.ok(SCENE_C_SLOTS.writeEnd < SCENE_C_SLOTS.sepStart);
});

test("each work's motion is timed to when that work is on stage", () => {
  const { sepStart, sepEnd, flyStart, flyEnd, flourishFrom, flourishTo } = SCENE_C_SLOTS;
  // the separation is a single event, and it is over before the field's
  // strokes begin to arrive
  assert.ok(sepStart < sepEnd);
  assert.ok(sepEnd < flyStart);
  // the strokes arrive, and only then does a piece leave the character
  assert.ok(flyStart < flyEnd);
  assert.ok(flyEnd < flourishFrom);
  assert.ok(flourishFrom < flourishTo);
  // 飛白's subject only comes fully into the window at the moment its
  // strokes begin to arrive, so the character is never a blank plate
  const sAtArrival = sceneCScroll(flyStart);
  const subjectTop = 940 + FIELD_WORK.anchor[1] - FIELD_WORK.fitW / 2 - sAtArrival;
  const subjectBottom = 940 + FIELD_WORK.anchor[1] + FIELD_WORK.fitW / 2 - sAtArrival;
  assert.ok(subjectTop >= 0, "飛白's subject is not on stage when it arrives");
  assert.ok(subjectBottom <= 960, "飛白's subject is cut off when it arrives");
});

test("the strip falls back to two works and never to the brand Logo comp", () => {
  const withoutNewmat = sceneCWorkSources(
    (name) => name !== "NEWMAT 無 mincho" && name !== "NEWMAT 無",
  );
  assert.equal(withoutNewmat.length, 2);
  assert.deepEqual(
    withoutNewmat.map((w) => w.title),
    ["墨帖", "深解"],
  );
  for (const w of withoutNewmat) {
    assert.notEqual(w.comp, "Logo");
  }
  // the third work's real material is preferred when it is in the dump
  const withNewmat = sceneCWorkSources(
    (name) => name === "PV glyph" || name === "bunkai" || name === "NEWMAT 無 mincho",
  );
  assert.equal(withNewmat.length, 3);
  assert.equal(withNewmat[2].comp, "NEWMAT 無 mincho");
});

test("the work sources keep their real material", () => {
  assert.equal(WORK_SOURCES[0].comp, "PV glyph");
  assert.deepEqual(WORK_SOURCES[1].indices, [21, 36]);
  assert.equal(WORK_SOURCES[2].comp, "NEWMAT 無 mincho");
});
