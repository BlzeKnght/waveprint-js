# Waveprint

Turn a sound into a record sleeve. Waveprint takes the changing energy of a recording and draws it into a square, printable piece of artwork. Musicians and podcasters can experiment with a visual identity for a short recording while keeping the audio on their device.

![Waveprint with the original After Hours demo](docs/studio.png)

## Try it in under a minute

Download the source from GitHub, extract the ZIP and double-click **index.html** in Chrome. The browser runs the entire studio locally. The included 24-second composition, *After Hours*, is synthesized in JavaScript.

1. Press Play. Slide **Audio echo** from Off to 100% to hear three fading repeats. Drag across the waveform to seek.
2. Choose an ink set and adjust **Cover groove depth** to change how strongly the recording shapes the artwork.
3. Select Open audio or drop a file on the page. Try a short WAV or MP3. The filename becomes the title, so rename it before importing if you plan to share the artwork.
4. **Save audio** renders the entire track as a 16-bit WAV at the current echo setting. With echo enabled, the file includes a 0.9-second tail. **Save print** downloads the 1800 × 1800 PNG. Both actions create new files.

## Design

```mermaid
flowchart LR
 A[Local file] --> B[Web Audio decoder]
 C[Seeded synthesizer] --> D[AudioBuffer]
 B --> D
 D --> E[Echo mixer]
 E --> P[Playback and seek]
 E --> W[Offline render and WAV export]
 D --> F[RMS and sample differences]
 F --> G[Waveform]
 F --> H[Radial canvas]
 I[Palette and depth] --> H
 H --> J[PNG download]
```

**audio.js** divides the track into 720 time bins. It computes root-mean-square amplitude and the mean absolute difference between consecutive samples. Combining channel power before taking the square root preserves opposite-phase stereo signals. Independent peak normalization maps each series into the range 0–1. Silence takes a zero-safe path.

The mixer schedules copies of the source at 0, 300, 600 and 900 milliseconds. At maximum echo their gains are 50%, 29%, 14% and 7%. Their sum stays at one. Gain changes during playback are smoothed over time. The same mixer runs in an OfflineAudioContext for WAV export.

**studio.js** draws 92 rotated contours with 720 points each. Each angle corresponds to a position in the recording. A sinusoidal envelope fades the audio contribution at the inner and outer edges. The artwork and waveform follow the original recording. Seeking recreates each voice at its corresponding offset. A revision counter prevents older asynchronous decodes from overwriting newer selections.

**index.html** and **style.css** provide native controls, keyboard-accessible sliders and a responsive sleeve layout. The runtime uses browser APIs without a server or third-party packages.

## Verification

Use a recent Node.js installation for the tests. Chrome and Playwright Core are required for the optional browser suite.

```sh
npm test
npm install --no-save --ignore-scripts playwright-core@1.66.0
node tests/browser.cjs
```

Nine Node tests passed on Windows. They exercise stereo cancellation, silence, single frames, bin boundaries, invalid data, relative amplitude, deterministic synthesis, echo gain and stereo PCM encoding. The Chrome suite checks playback, changing echo during rendering, seek alignment, PNG dimensions, WAV repeat levels and duration, invalid file recovery, demo restoration and a 375-pixel viewport. It refreshes the synthetic screenshot in docs. [GitHub Actions](https://github.com/BlzeKnght/waveprint-js/actions) runs both suites.

## Limits and privacy

The file limit is 20 MB. Duration and channel count are checked after decoding. Long compressed files can temporarily consume substantial memory. Choose trusted mono or stereo recordings of at most five minutes in a browser-supported format. Analysis costs O(samples × channels) time. Drawing costs O(contours × bins). Decoding keeps the entire recording in memory. Reloading clears the session.

The content security policy restricts scripts and styles to local resources and blocks network connections. Filenames are drawn as text. An exported image includes the title and duration. The app has no upload endpoint. Future work could move analysis to a worker, add custom titles and support selected excerpts.

[Interview guide](INTERVIEW_GUIDE.md) · [Portfolio material](docs/portfolio.md) · [MIT license](LICENSE)
