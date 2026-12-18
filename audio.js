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

const echoSpacing = 0.3;
const repeatWeights = [0.58, 0.28, 0.14];

// Keep the gains summing to one, even when the original and repeats coincide.
function echoGains(percent) {
  const mix = percent / 200;
  return [1 - mix, ...repeatWeights.map((weight) => weight * mix)];
}

// Live playback and offline export share the same timing and gain settings.
function startMix(ctx, audio, offset, percent, onEnd) {
  const start = ctx.currentTime;
  const voices = echoGains(percent).map((level, index) => {
    const source = ctx.createBufferSource();
    source.buffer = audio;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(gain).connect(ctx.destination);
    // Seeking into a repeat should sound like reaching that time through playback.
    const position = offset - index * echoSpacing;
    source.start(start + Math.max(0, -position), Math.max(0, position));
    return { source, gain };
  });

  if (onEnd) {
    voices[0].source.onended = () => {
      if (percent === 0) onEnd();
    };
    voices.at(-1).source.onended = onEnd;
  }

  return {
    started: start - offset,
    setEcho(value) {
      percent = value;
      const now = ctx.currentTime;
      echoGains(value).forEach((level, index) => {
        voices[index].gain.gain.setTargetAtTime(level, now, 0.012);
      });
    },
    stop() {
      for (const { source, gain } of voices) {
        source.onended = null;
        source.stop();
        source.disconnect();
        gain.disconnect();
      }
    },
  };
}

async function renderMix(audio, percent) {
  if (percent === 0) return audio;
  const tail = Math.round(
    audio.sampleRate * echoSpacing * repeatWeights.length,
  );
  const offline = new OfflineAudioContext(
    audio.numberOfChannels,
    audio.length + tail,
    audio.sampleRate,
  );
  startMix(offline, audio, 0, percent);
  return offline.startRendering();
}

// Interleave channels in little-endian signed PCM, with a standard RIFF header.
function encodeWav(audio) {
  const count = audio.numberOfChannels;
  const channels = Array.from({ length: count }, (_, i) =>
    audio.getChannelData(i),
  );
  const frameBytes = count * 2;
  const size = audio.length * frameBytes;
  const bytes = new Uint8Array(44 + size);
  const view = new DataView(bytes.buffer);
  const ascii = new TextEncoder();
  bytes.set(ascii.encode("RIFF"), 0);
  view.setUint32(4, 36 + size, true);
  bytes.set(ascii.encode("WAVEfmt "), 8);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * frameBytes, true);
  view.setUint16(32, frameBytes, true);
  view.setUint16(34, 16, true);
  bytes.set(ascii.encode("data"), 36);
  view.setUint32(40, size, true);
  let cursor = 44;
  for (let i = 0; i < audio.length; i++) {
    for (const channel of channels) {
      const value = Math.max(-1, Math.min(1, channel[i]));
      view.setInt16(
        cursor,
        Math.round(value * (value < 0 ? 32768 : 32767)),
        true,
      );
      cursor += 2;
    }
  }
  return new Blob([bytes], { type: "audio/wav" });
}

if (typeof module !== "undefined")
  module.exports = { analyse, compose, echoGains, encodeWav };
