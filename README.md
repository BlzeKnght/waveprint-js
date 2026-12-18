# Waveprint

Turn a sound into a record sleeve. Waveprint takes the changing energy of a recording and draws it into a square, printable piece of artwork. Musicians and podcasters can experiment with a visual identity for a short recording while keeping the audio on their device.

![Waveprint with the original After Hours demo](docs/studio.png)

## Try it in under a minute

Download the source from GitHub, extract the ZIP and double-click **index.html** in Chrome. The browser runs the entire studio locally. The included 24-second composition, *After Hours*, is synthesized in JavaScript.

1. Press Play and drag across the waveform to seek.
2. Choose an ink set and adjust Groove depth. At zero the base curves are visible. Higher settings bring out changes in the recording.
3. Select Open audio or drop a file on the page. Try a short WAV or MP3. The filename becomes the title, so rename it before importing if you plan to share the artwork.
4. Click Save print to download a 1800 × 1800 PNG. Restore demo returns to the original composition.

## Design

```mermaid
flowchart LR
 A[Local file] --> B[Web Audio decoder]
 C[Seeded synthesizer] --> D[AudioBuffer]
 B --> D
 D --> E[Playback and seek]
 D --> F[RMS and sample differences]
 F --> G[Waveform]
 F --> H[Radial canvas]
 I[Palette and depth] --> H
 H --> J[PNG download]
```

**audio.js** divides the track into 720 time bins. It computes root-mean-square amplitude and the mean absolute difference between consecutive samples. Combining channel power before taking the square root preserves opposite-phase stereo signals. Independent peak normalization maps each series into the range 0–1. Silence takes a zero-safe path.

**studio.js** draws 92 rotated contours with 720 points each. Each angle corresponds to a position in the recording. A sinusoidal envelope fades the audio contribution at the inner and outer edges. The artwork is an interpretation of the signal. The smaller player canvas displays energy over time. Seeking creates a new buffer source at the selected offset. A revision counter prevents older asynchronous decodes from overwriting newer selections.

**index.html** and **style.css** provide native controls, keyboard-accessible sliders and a responsive sleeve layout. The runtime uses browser APIs without a server or third-party packages.

## Verification

Use a recent Node.js installation for the tests. Chrome and Playwright Core are required for the optional browser suite.

```sh
npm test
npm install --no-save --ignore-scripts playwright-core@1.66.0
node tests/browser.cjs
```

Seven Node tests passed on Windows with Node 26.13.1. They exercise stereo cancellation, silence, single frames, bin boundaries, invalid data, relative amplitude and deterministic synthesis. The Chrome test passed playback clock progression, seeking, palette and depth changes, PNG dimensions, a generated WAV, invalid file recovery, demo restoration and a 375-pixel viewport. It refreshes the synthetic screenshot in docs. [GitHub Actions](https://github.com/BlzeKnght/waveprint-js/actions) runs both suites.

## Limits and privacy

The file limit is 20 MB. Duration and channel count are checked after decoding. Long compressed files can temporarily consume substantial memory. Choose trusted mono or stereo recordings of at most five minutes in a browser-supported format. Analysis costs O(samples × channels) time. Drawing costs O(contours × bins). Decoding keeps the entire recording in memory. Reloading clears the session.

The content security policy restricts scripts and styles to local resources and blocks network connections. Filenames are drawn as text. An exported image includes the title and duration. The app has no upload endpoint. Future work could move analysis to a worker, add custom titles and support selected excerpts.

[Interview guide](INTERVIEW_GUIDE.md) · [Portfolio material](docs/portfolio.md) · [MIT license](LICENSE)
