const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 860 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(pathToFileURL("index.html").href);
    assert.equal(await p.innerText("#length"), "00:24");
    await p.screenshot({ path: "docs/studio.png", fullPage: true });
    // Change the live mixer mid-render and compare it with a seek into the same echo.
    const levels = await p.evaluate(async () => {
      const rate = 24000;
      const ctx = new OfflineAudioContext(1, rate, rate);
      const pulse = ctx.createBuffer(1, rate, rate);
      pulse.getChannelData(0)[1200] = 1;
      const mix = startMix(ctx, pulse, 0, 0);
      const stopped = ctx.suspend(0.15);
      const result = ctx.startRendering();
      await stopped;
      mix.setEcho(100);
      await ctx.resume();
      const samples = (await result).getChannelData(0);
      const seek = new OfflineAudioContext(1, rate, rate);
      startMix(seek, pulse, 0.3, 100);
      const resumed = (await seek.startRendering()).getChannelData(0);
      return [samples[1200], samples[8400], resumed[1200]];
    });
    assert.equal(levels[0], 1);
    assert.ok(Math.abs(levels[1] - 0.29) < 0.001);
    assert.ok(Math.abs(levels[2] - levels[1]) < 0.001);
    await p.click("#play");
    await p.waitForFunction(() => document.querySelector("#seek").value > 0.1);
    await p.fill("#echo", "75");
    assert.equal(await p.innerText("#amount"), "75%");
    await p.waitForFunction(() => document.querySelector("#seek").value > 0.35);
    assert.equal(await p.getAttribute("#play", "aria-label"), "Pause");
    await p.click("#play");
    await p.fill("#seek", "10");
    assert.equal(await p.innerText("#elapsed"), "00:10");
    await p.click("[aria-label=Lagoon]");
    await p.fill("#detail", "22");
    const pending = p.waitForEvent("download");
    await p.click("#save");
    const file = fs.readFileSync(await (await pending).path());
    assert.equal(file.readUInt32BE(16), 1800);
    assert.equal(file.readUInt32BE(20), 1800);
    const wav = Buffer.alloc(16044);
    wav.write("RIFF");
    wav.writeUInt32LE(16036, 4);
    wav.write("WAVEfmt ", 8);
    for (const [index, val] of [
      [16, 16],
      [20, 1],
      [22, 1],
      [24, 8000],
      [28, 16000],
      [32, 2],
      [34, 16],
      [40, 16000],
    ])
      wav.writeUInt16LE(val, index);
    wav.write("data", 36);
    // A pulse at 50 ms makes the delayed copies measurable in the exported audio.
    wav.writeInt16LE(24000, 44 + 400 * 2);
    await p.setInputFiles("#file", {
      name: "test.wav",
      mimeType: "audio/wav",
      buffer: wav,
    });
    await p.waitForSelector("#demo:visible");
    assert.equal(await p.innerText("#length"), "00:01");
    async function exportAudio(amount) {
      await p.fill("#echo", String(amount));
      const saving = p.waitForEvent("download");
      await p.click("#saveAudio");
      const download = await saving;
      assert.equal(
        download.suggestedFilename(),
        "waveprint-echo-" + amount + ".wav",
      );
      return fs.readFileSync(await download.path());
    }
    const dry = await exportAudio(0);
    const wet = await exportAudio(100);
    const rate = dry.readUInt32LE(24);
    assert.equal(dry.length, 44 + rate * 2);
    assert.equal(wet.length, 44 + Math.round(1.9 * rate) * 2);
    function peak(bytes, seconds) {
      let max = 0;
      const center = Math.round(seconds * rate);
      for (let i = center - 32; i <= center + 32; i++)
        max = Math.max(max, Math.abs(bytes.readInt16LE(44 + 2 * i)));
      return max;
    }
    const direct = peak(dry, 0.05);
    assert.ok(direct > 10000);
    assert.equal(peak(dry, 0.35), 0);
    for (const [time, gain] of [
      [0.05, 0.5],
      [0.35, 0.29],
      [0.65, 0.14],
      [0.95, 0.07],
    ]) {
      assert.ok(Math.abs(peak(wet, time) / direct - gain) < 0.01);
    }
    await p.click("#play");
    await p.waitForFunction(() => document.querySelector("#seek").value >= 1);
    assert.equal(await p.getAttribute("#play", "aria-label"), "Pause");
    await p.waitForSelector('#play[aria-label="Play"]');
    await p.setInputFiles("#file", {
      name: "bad.wav",
      mimeType: "audio/wav",
      buffer: Buffer.from("oops"),
    });
    await p.waitForFunction(() =>
      document.querySelector("#status").textContent.includes("Cannot decode"),
    );
    assert.equal(await p.innerText("#title"), "test");
    await p.click("#demo");
    await p.setViewportSize({ width: 375, height: 812 });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
})();
