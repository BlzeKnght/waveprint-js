"use strict";
// Root-mean-square energy and first differences summarize loudness and fast transients.
function analyse(channels, bins = 720) {
  const length = channels[0]?.length;
  if (
    !length ||
    !Number.isInteger(bins) ||
    bins < 1 ||
    bins > 4096 ||
    channels.some((c) => c.length !== length)
  )
    throw Error("Invalid sample dimensions");
  const energy = new Float32Array(bins),
    edge = new Float32Array(bins);
  let peak = 0,
    sharp = 0;
  for (let i = 0; i < bins; i++) {
    const start = Math.floor((i * length) / bins);
    const end = Math.max(start + 1, Math.floor(((i + 1) * length) / bins));
    let power = 0,
      change = 0;
    for (const samples of channels) {
      for (let j = start; j < end; j++) {
        const value = samples[j];
        if (!Number.isFinite(value)) throw Error("Invalid sample");
        power += value * value;
        change += Math.abs(value - samples[Math.max(0, j - 1)]);
      }
    }
    const count = (end - start) * channels.length;
    energy[i] = Math.sqrt(power / count);
    edge[i] = change / count;
    peak = Math.max(peak, energy[i]);
    sharp = Math.max(sharp, edge[i]);
  }
  return {
    energy: energy.map((v) => v / (peak || 1)),
    edge: edge.map((v) => v / (sharp || 1)),
  };
}

function compose(rate) {
  const samples = new Float32Array(rate * 24);
  const chords = [
    [50, 57, 60, 65],
    [46, 53, 57, 62],
    [48, 55, 58, 64],
    [45, 52, 55, 60],
  ];
  const tau = 2 * Math.PI;
  let seed = 17;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      beat = t % 0.5,
      bar = t % 3;
    const chord = chords[Math.floor(t / 3) % 4];
    const tone = (note, x) => Math.sin(tau * 440 * 2 ** ((note - 69) / 12) * x);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const pad =
      chord.reduce((sum, n) => sum + tone(n, bar), 0) *
      Math.sin((Math.PI * bar) / 3);
    const kick =
      Math.sin(tau * (47 * beat + 2 * (1 - Math.exp(-beat * 40)))) *
      Math.exp(-beat * 15);
    const tick = (seed / 2147483648 - 1) * Math.exp(-(t % 0.25) * 70);
    const bell =
      tone(chord[Math.floor(t * 2) % 4] + 12, beat) * Math.exp(-beat * 9);
    samples[i] =
      (0.065 * pad + 0.28 * kick + 0.04 * tick + 0.22 * bell) *
      Math.min(1, t * 10, (24 - t) * 3);
  }
  return samples;
}
if (typeof module !== "undefined") module.exports = { analyse, compose };
