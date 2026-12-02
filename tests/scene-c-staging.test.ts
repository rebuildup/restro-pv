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
  SCENE_C_HOLDS,
  SCENE_C_SLOTS,
  sceneCScroll,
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
  assert.equal(sceneCScroll(sceneLen), scrollTo);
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
  assert.equal(Object.keys(SCENE_C_HOLDS).length, WORK_SOURCES.length);
  for (const [work, hold] of Object.entries(SCENE_C_HOLDS)) {
    assert.ok(hold >= 0.35, `${work} is only held for ${hold}s`);
  }
});

test("the scene opens on a sheet that is already being written", () => {
  assert.ok(SCENE_C_SLOTS.writeStart < 0);
  assert.ok(SCENE_C_SLOTS.writeEnd < SCENE_C_SLOTS.sepStart);
});

test("each work's motion is timed to when that work is on stage", () => {
  const {
    revealStart,
    sepStart,
    sepEnd,
    flyStart,
    flyEnd,
    flourishFrom,
    flourishTo,
    orbitStart,
    orbitEnd,
    sceneLen,
  } = SCENE_C_SLOTS;
  assert.ok(revealStart < sepStart);
  assert.ok(sepStart < sepEnd);
  assert.ok(sepEnd < flyStart);
  assert.ok(flyStart < flyEnd);
  assert.ok(flyEnd < flourishFrom);
  assert.ok(flourishFrom < flourishTo);
  assert.ok(orbitStart < orbitEnd);
  assert.ok(orbitEnd <= sceneLen);

  const sAtArrival = sceneCScroll(flyStart);
  const top = SCENE_C_SLOTS.cellTops[3];
  const subjectTop = top + FIELD_WORK.anchor[1] - FIELD_WORK.fitW / 2 - sAtArrival;
  const subjectBottom = top + FIELD_WORK.anchor[1] + FIELD_WORK.fitW / 2 - sAtArrival;
  assert.ok(subjectTop >= 0, "飛白's subject is not on stage when it arrives");
  assert.ok(subjectBottom <= 960, "飛白's subject is cut off when it arrives");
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
