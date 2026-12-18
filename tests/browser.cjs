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
    await p.click("#play");
    await p.waitForFunction(() => document.querySelector("#seek").value > 0.1);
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
    await p.setInputFiles("#file", {
      name: "test.wav",
      mimeType: "audio/wav",
      buffer: wav,
    });
    await p.waitForSelector("#demo:visible");
    assert.equal(await p.innerText("#length"), "00:01");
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
