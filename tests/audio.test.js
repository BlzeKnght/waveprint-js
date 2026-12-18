const test = require("node:test");
const assert = require("node:assert/strict");
const { analyse, compose, echoGains, encodeWav } = require("../audio");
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
test("echo starts dry and every mix preserves unity gain", () => {
  assert.deepEqual(echoGains(0), [1, 0, 0, 0]);
  for (let percent = 1; percent <= 100; percent++) {
    const gains = echoGains(percent);
    assert.ok(Math.abs(gains.reduce((a, b) => a + b, 0) - 1) < 1e-12);
    assert.ok(gains.every((v, i) => v > 0 && (!i || v < gains[i - 1])));
  }
});
test("WAV encodes stereo frames in order and clamps sample peaks", async () => {
  const channels = [
    [2, -0.5],
    [-2, 0.5],
  ];
  const wav = encodeWav({
    numberOfChannels: 2,
    length: 2,
    sampleRate: 48000,
    getChannelData: (i) => channels[i],
  });
  const file = Buffer.from(await wav.arrayBuffer());
  assert.equal(file.toString("ascii", 0, 4), "RIFF");
  assert.equal(file.readUInt32LE(4), file.length - 8);
  assert.equal(file.readUInt16LE(22), 2);
  assert.equal(file.readUInt32LE(28), 192000);
  assert.equal(file.readUInt32LE(40), 8);
  assert.deepEqual(
    [44, 46, 48, 50].map((pos) => file.readInt16LE(pos)),
    [32767, -32768, -16384, 16384],
  );
});
