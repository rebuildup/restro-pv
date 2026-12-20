import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AEP_RUNS4_POSE,
  aepDraw,
  aepImpulse,
  aepRelease,
  aepSettle,
  aepTravel,
  clamp01,
  curveSlope,
  hermite,
  hermiteSlope,
  joinCurve,
  segment,
} from "../video/src/design/easing.ts";

// The easing contract (docs/design/01-theme-tokens.md §3):
//
//   * a template's segments join with MATCHING tangents — no velocity
//     step at a boundary;
//   * a template's endpoints are the ones it claims;
//   * a reproduction reproduces the original project's motion.
//
// r50's templates joined their segments with a velocity step (the
// attack's slope 0 against the tail's slope 1.6). These tests are what
// keeps that from coming back.

const EPS = 1e-6;

/** The slope of a template on both sides of every internal boundary. */
function joinSlopes(fn: (u: number) => number, u: number): [number, number] {
  const h = 1e-5;
  const left = (fn(u) - fn(u - h)) / h;
  const right = (fn(u + h) - fn(u)) / h;
  return [left, right];
}

test("the templates' endpoints are what they claim", () => {
  assert.ok(Math.abs(aepSettle(0)) < EPS, "aepSettle starts at 0");
  assert.ok(Math.abs(aepSettle(1) - 1) < EPS, "aepSettle ends at 1");
  assert.ok(Math.abs(aepTravel(0)) < EPS, "aepTravel starts at 0");
  assert.ok(Math.abs(aepTravel(1) - 1) < EPS, "aepTravel ends at 1");
  assert.ok(Math.abs(aepDraw(0)) < EPS, "aepDraw starts at 0");
  assert.ok(Math.abs(aepDraw(1) - 1) < EPS, "aepDraw ends at 1");
  assert.ok(Math.abs(aepImpulse(0)) < EPS, "aepImpulse starts at 0");
  assert.ok(Math.abs(aepImpulse(1)) < EPS, "aepImpulse ends at the rest pose");
  assert.ok(Math.abs(aepRelease(7.0)) < EPS, "aepRelease starts at 0");
  assert.ok(Math.abs(aepRelease(7.611) - 1) < EPS, "aepRelease ends at 1");
});

test("no template has a velocity step at a join", () => {
  const templates: [string, (u: number) => number, number[]][] = [
    ["aepSettle", aepSettle, [0.18, 0.82]],
    ["aepTravel", aepTravel, [0.34, 0.66]],
    ["aepDraw", aepDraw, [0.12, 0.9]],
  ];
  for (const [name, fn, joins] of templates) {
    for (const j of joins) {
      const [left, right] = joinSlopes(fn, j);
      assert.ok(
        Math.abs(left - right) < 1e-3,
        `${name}: velocity step at ${j} (${left} vs ${right})`,
      );
    }
  }
});

test("aepSettle actually anticipates and overshoots", () => {
  // the anticipation pulls back BELOW the start before the travel
  let min = Infinity;
  for (let u = 0; u <= 0.2; u += 0.002) min = Math.min(min, aepSettle(u));
  assert.ok(min < -0.05, `aepSettle does not anticipate (min ${min})`);
  // and it passes the target before it settles
  let max = -Infinity;
  for (let u = 0; u <= 1; u += 0.002) max = Math.max(max, aepSettle(u));
  assert.ok(max > 1.0, `aepSettle does not overshoot (max ${max})`);
});

test("the templates never move backwards once they have travelled", () => {
  // aepTravel and aepDraw are monotone: a camera move and a brush do
  // not reverse
  for (const [name, fn] of [
    ["aepTravel", aepTravel],
    ["aepDraw", aepDraw],
  ] as [string, (u: number) => number][]) {
    let prev = -Infinity;
    for (let u = 0; u <= 1.0001; u += 0.001) {
      const v = fn(u);
      assert.ok(v >= prev - 1e-9, `${name} reversed at ${u}`);
      prev = v;
    }
  }
});

test("the recovered impulse reproduces the original project's own keys", () => {
  // The AEP's runs4 Y position: the mid-excursion pose at 0, the peak at
  // 0.29167s, the rest pose at 1.79167s. The template is that motion,
  // evaluated through the port's own interpolation, normalised so that
  // 0 is the start pose and 1 is the peak.
  const attack = AEP_RUNS4_POSE.attack;
  assert.ok(Math.abs(aepImpulse(attack) - 1) < 1e-6, "the peak is not at the peak");
  assert.ok(Math.abs(aepImpulse(0)) < 1e-6, "the start is not the start pose");
  assert.ok(Math.abs(aepImpulse(1)) < 1e-6, "the end is not the rest pose");
  // the excursion is positive between the start and the peak — the
  // stroke leaves its place and comes back
  for (let u = 0.02; u < attack; u += 0.005) {
    assert.ok(aepImpulse(u) > 0, `the impulse dips at ${u}`);
  }
});

test("the recovered release is the AEP's ease-out over its beat", () => {
  // the window is the original project's beat (0.469s); the value is
  // pinned at both ends of the window and rises monotonically inside
  assert.ok(aepRelease(7.0) === 0, "the release starts too early");
  assert.ok(aepRelease(7.611) === 1, "the release does not finish");
  let prev = -Infinity;
  for (let t = 7.142; t <= 7.611; t += 0.001) {
    const v = aepRelease(t);
    assert.ok(v >= prev - 1e-9, "the release reversed");
    prev = v;
  }
  // more than half the travel is done before the window's midpoint —
  // that is what "ease out" means, and the old cubic approximated it
  assert.ok(
    aepRelease(7.142 + 0.2345) > 0.5,
    "the release is not an ease-out (AE's easeOut preset is at 0.58 control)",
  );
});

test("joinCurve refuses a discontinuous join", () => {
  assert.throws(
    () =>
      joinCurve([
        { from: 0, to: 0.5, fn: hermite(0, 1, 0, 0), slopeIn: 0, slopeOut: 0, scale: 1 },
        { from: 0.5, to: 1, fn: hermite(0, 1, 0, 0), slopeIn: 3, slopeOut: 0, scale: 1 },
      ]),
    /discontinuity/,
  );
});

test("hermite's slopes are the ones it was built with", () => {
  const _fn = hermite(0, 1, 0.5, -0.25);
  assert.ok(Math.abs(hermiteSlope(0, 1, 0.5, -0.25, 0) - 0.5) < EPS);
  assert.ok(Math.abs(hermiteSlope(0, 1, 0.5, -0.25, 1) + 0.25) < EPS);
});

test("clamp01 clamps", () => {
  assert.equal(clamp01(-1), 0);
  assert.equal(clamp01(2), 1);
  assert.equal(clamp01(0.5), 0.5);
});

test("curveSlope reads the joined curve's slope", () => {
  const segs = [segment(0, 0.5, 0, 1, 0, 1), segment(0.5, 1, 1, 2, 1, 0)];
  const joined = joinCurve(segs);
  assert.ok(Math.abs(curveSlope(segs, 0.5) - 1) < 1e-2);
  assert.ok(Math.abs(joined(0.5) - 1) < EPS);
});
