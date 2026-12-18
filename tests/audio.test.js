const test = require("node:test");
const assert = require("node:assert/strict");
const { analyse, compose } = require("../audio");
test("RMS retains relative energy", () =>
  assert.deepEqual([...analyse([[1, 1, 0.5, 0.5]], 2).energy], [1, 0.5]));
test("opposite stereo channels do not cancel", () =>
  assert.equal(analyse([[1], [-1]], 1).energy[0], 1));
test("silent input stays finite", () =>
  assert.ok(analyse([[0]]).energy.every((v) => v === 0)));
test("single frame expands safely", () =>
  assert.ok(analyse([[1]]).energy.every((v) => v === 1)));
test("changes across a bin boundary are included", () =>
  assert.deepEqual([...analyse([[1, 1, -1, -1]], 2).edge], [0, 1]));
test("invalid dimensions and samples fail", () => {
  for (const input of [[], [[]], [[1], [2, 3]], [[NaN]]])
    assert.throws(() => analyse(input));
  for (const n of [0, 2.5, 4097]) assert.throws(() => analyse([[1]], n));
});
test("original loop is bounded and deterministic", () => {
  const a = compose(8000);
  assert.equal(a.length, 192000);
  assert.ok(a.every((v) => Math.abs(v) < 1));
  assert.deepEqual(a, compose(8000));
});
