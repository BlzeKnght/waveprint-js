"use strict";
const $ = (id) => document.getElementById(id);
const palettes = [
  ["Electric citrus", "#2335bf", "#ff6524", "#ffe854", "#f6efd9"],
  ["Mulberry", "#441244", "#ff87ad", "#ff6737", "#ffe8be"],
  ["Lagoon", "#063838", "#56dcab", "#c9fc52", "#fff3d5"],
  ["Carbon", "#1c1b1a", "#f0e8db", "#b4a992", "#ff5634"],
];
const context = new AudioContext();
let buffer,
  profile,
  playback,
  offset = 0,
  ink = 0,
  revision = 0,
  frame;
const tau = Math.PI * 2;
const timestamp = (t) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0");

function printArt() {
  const [name, bg, hot, light, paper] = palettes[ink];
  $("palette").textContent = name;
  $("depth").textContent = $("detail").value;
  [...$("inks").children].forEach((el, i) =>
    el.setAttribute("aria-pressed", String(i === ink)),
  );
  const ctx = $("art").getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1800, 1800);
  ctx.save();
  ctx.translate(900, 900);
  const depth = Number($("detail").value) / 100;
  // One revolution spans the entire track. Rotate each groove slightly to reveal texture.
  for (let k = 0; k < 92; k++) {
    ctx.beginPath();
    const t = k / 91;
    for (let j = 0; j < 720; j++) {
      const a = (j * tau) / 720 - 1.57 + t * 0.76;
      const radius =
        250 +
        t * 470 +
        depth *
          (125 * profile.energy[j] + 65 * profile.edge[j]) *
          Math.sin(t * Math.PI) +
        (45 + 52 * t) * Math.sin(a * 5 - t * 6) +
        46 * Math.sin(a * 3 + t * 7);
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
    ctx.closePath();
    ctx.strokeStyle = k < 27 ? hot : k < 52 ? light : k < 78 ? paper : hot;
    ctx.lineWidth = k % 8 === 0 ? 6 : 2.7;
    ctx.stroke();
  }
  ctx.fillStyle = hot;
  ctx.beginPath();
  ctx.arc(0, 0, 221, 0, tau);
  ctx.fill();
  ctx.fillStyle = bg;
  ctx.textAlign = "center";
  ctx.font = "bold 38px monospace";
  ctx.fillText("SIDE A", 0, -95);
  ctx.fillText(timestamp(buffer.duration), 0, 122);
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, tau);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = paper;
  ctx.font = "italic bold 105px Georgia";
  ctx.fillText("Waveprint", 61, 130);
  ctx.font = "bold 40px monospace";
  ctx.fillText(
    (buffer.numberOfChannels === 1 ? "MONO / " : "STEREO / ") +
      name.toUpperCase(),
    66,
    1730,
  );
  ctx.textAlign = "right";
  ctx.font = "italic bold 82px Georgia";
  ctx.fillText($("title").textContent, 1735, 1730, 900);
  ctx.font = "bold 76px monospace";
  ctx.fillText("✳", 1730, 120);
  ctx.textAlign = "left";
}
function showPosition() {
  const t = playback
    ? Math.min(buffer.duration, context.currentTime - playback.started)
    : offset;
  $("seek").value = t;
  $("elapsed").textContent = timestamp(t);
  const c = $("wave").getContext("2d");
  c.clearRect(0, 0, 900, 130);
  for (let i = 0; i < 120; i++) {
    const h = 4 + 120 * profile.energy[i * 6];
    c.fillStyle = i / 120 < t / buffer.duration ? "#e3451c" : "#201d1a";
    c.fillRect(i * 7.5, 65 - h / 2, 5, h);
  }
  if (playback) frame = requestAnimationFrame(showPosition);
}
function pause() {
  if (!playback) return;
  offset = Math.min(buffer.duration, context.currentTime - playback.started);
  playback.stop();
  playback = null;
  cancelAnimationFrame(frame);
  $("play").textContent = "▶";
  $("play").setAttribute("aria-label", "Play");
}
function play() {
  if (offset >= buffer.duration) offset = 0;
  playback = startMix(context, buffer, offset, $("echo").valueAsNumber, () => {
    pause();
    offset = 0;
    showPosition();
  });
  $("play").textContent = "Ⅱ";
  $("play").setAttribute("aria-label", "Pause");
  showPosition();
}
$("play").onclick = async () => {
  try {
    await context.resume();
    if (playback) pause();
    else play();
  } catch {
    $("status").textContent =
      "Playback unavailable. Check browser audio permissions.";
  }
};
$("seek").oninput = () => {
  const resume = !!playback;
  pause();
  offset = Number($("seek").value);
  if (resume) play();
  else showPosition();
};
function setTrack(audio, title, demo) {
  const next = analyse(
    Array.from({ length: audio.numberOfChannels }, (_, i) =>
      audio.getChannelData(i),
    ),
  );
  pause();
  offset = 0;
  buffer = audio;
  profile = next;
  $("source").textContent = demo ? "Original loop" : "Local audio";
  $("title").textContent = title;
  $("title").title = title;
  $("demo").hidden = demo;
  $("length").textContent = timestamp(audio.duration);
  $("seek").max = audio.duration;
  $("status").textContent = "Drop audio here · Up to 20 MB and 5 minutes";
  printArt();
  showPosition();
}
async function openFile(file) {
  if (!file) return;
  const id = ++revision;
  if (file.size > 20000000) {
    $("status").textContent = "Choose a file smaller than 20 MB.";
    return;
  }
  $("status").textContent = "Decoding audio…";
  try {
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    if (id !== revision) return;
    if (audio.duration > 300 || audio.numberOfChannels > 2) {
      $("status").textContent = "Use mono or stereo audio up to 5 minutes.";
      return;
    }
    setTrack(audio, file.name.replace(/\.[^.]+$/, "").slice(0, 60), false);
  } catch {
    if (id === revision)
      $("status").textContent = "Cannot decode this file. Try a WAV or MP3.";
  }
}
$("import").onclick = () => $("file").click();
$("file").onchange = (event) => {
  openFile(event.target.files[0]);
  event.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  openFile(e.dataTransfer.files[0]);
};
$("detail").oninput = printArt;
$("echo").oninput = () => {
  const value = $("echo").valueAsNumber;
  $("amount").textContent = value ? value + "%" : "Off";
  playback?.setEcho(value);
};

function download(blob, filename) {
  if (!blob) {
    $("status").textContent = "Export failed.";
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
$("save").onclick = () =>
  $("art").toBlob((blob) => download(blob, "waveprint.png"));
$("saveAudio").onclick = async () => {
  const button = $("saveAudio");
  const amount = $("echo").valueAsNumber;
  button.disabled = true;
  button.querySelector("span").textContent = "Mixing…";
  try {
    const mix = await renderMix(buffer, amount);
    download(encodeWav(mix), "waveprint-echo-" + amount + ".wav");
  } catch {
    $("status").textContent = "Audio export failed. Try a shorter recording.";
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "WAV ↓";
  }
};
palettes.forEach(([name, ...colors], i) => {
  const button = document.createElement("button");
  button.title = name;
  button.setAttribute("aria-label", name);
  for (const color of colors) {
    const swatch = document.createElement("span");
    swatch.style.backgroundColor = color;
    button.append(swatch);
  }
  button.onclick = () => {
    ink = i;
    printArt();
  };
  $("inks").append(button);
});
const samples = compose(24000);
const demo = context.createBuffer(1, samples.length, 24000);
demo.copyToChannel(samples, 0);
$("demo").onclick = () => {
  revision++;
  setTrack(demo, "After Hours", true);
};
$("demo").click();
