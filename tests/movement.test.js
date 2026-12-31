import test from "node:test";
import assert from "node:assert/strict";
import { angleAt, LandmarkSmoother, RangeOfMotionTracker, analysePose } from "../movement.js";

const p = (x, y, z = 0, visibility = 1) => ({ x, y, z, visibility });

test("angleAt returns a right angle in 2D", () => {
  assert.equal(Math.round(angleAt(p(1, 0), p(0, 0), p(0, 1))), 90);
});

test("angleAt returns a right angle in 3D", () => {
  assert.equal(Math.round(angleAt(p(1, 0, 0), p(0, 0, 0), p(0, 0, 1), { threeD: true })), 90);
});

test("angleAt rejects low-confidence landmarks", () => {
  assert.equal(angleAt(p(1, 0), p(0, 0, 0, 0.1), p(0, 1)), null);
});

test("smoother reduces small coordinate noise", () => {
  const smoother = new LandmarkSmoother({ alpha: 0.25 });
  smoother.update([p(0, 0)]);
  const next = smoother.update([p(0.04, 0)]);
  assert.ok(next[0].x > 0 && next[0].x < 0.04);
});

test("smoother follows a large movement quickly", () => {
  const smoother = new LandmarkSmoother({ alpha: 0.25, jumpResponse: 0.8 });
  smoother.update([p(0, 0)]);
  const next = smoother.update([p(0.2, 0)]);
  assert.ok(next[0].x >= 0.15);
});

test("low-confidence samples do not overwrite the last reliable coordinate", () => {
  const smoother = new LandmarkSmoother({ alpha: 0.25 });
  smoother.update([p(0.2, 0.3, 0, 0.95)]);
  const occluded = smoother.update([p(0.9, 0.9, 0, 0.1)]);
  assert.equal(occluded[0].x, 0.2);
  assert.equal(occluded[0].y, 0.3);
  const recovered = smoother.update([p(0.24, 0.3, 0, 0.95)]);
  assert.ok(recovered[0].x < 0.24);
});

test("range tracker stores min, max and excursion", () => {
  const tracker = new RangeOfMotionTracker(["leftKnee"]);
  tracker.update({ leftKnee: 170 });
  tracker.update({ leftKnee: 95 });
  tracker.update({ leftKnee: 130 });
  assert.deepEqual(tracker.snapshot().leftKnee, { min: 95, max: 170, excursion: 75, samples: 3 });
});

test("analysePose prefers world coordinates and computes bilateral metrics", () => {
  const image = Array.from({ length: 33 }, () => p(0, 0));
  const world = Array.from({ length: 33 }, () => p(0, 0, 0));
  world[23] = p(0, 0, 0); world[25] = p(0, 1, 0); world[27] = p(0, 2, 0);
  world[24] = p(1, 0, 0); world[26] = p(1, 1, 0); world[28] = p(1, 2, 0);
  world[11] = p(0, -1, 0); world[12] = p(1, -1, 0);
  world[13] = p(-1, -1, 0); world[15] = p(-2, -1, 0);
  world[14] = p(2, -1, 0); world[16] = p(3, -1, 0);
  const metrics = analysePose(image, world);
  assert.equal(metrics.angleBasis, "WORLD 3D");
  assert.equal(Math.round(metrics.leftKnee), 180);
  assert.equal(Math.round(metrics.rightKnee), 180);
  assert.equal(Math.round(metrics.kneeAsymmetry), 0);
});
