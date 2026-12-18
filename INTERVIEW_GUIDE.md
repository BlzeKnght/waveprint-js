# Waveprint interview guide

“I wanted a way to see how sound changes over a track. Waveprint measures the recording in small slices, maps those numbers around a circle and lets you listen while designing a cover.”

## Demonstrate it

Open index.html and play After Hours. Drag through the waveform. Turn Groove depth to zero and back to 100 to isolate the signal contribution. Load a short file, change the ink set and save a PNG. Explain that the audio stays in the browser.

## Code tour

Start with compose and analyse in audio.js. The demo creates a sample array from oscillators, envelopes and seeded noise. The analyzer treats each channel as a read-only array and returns normalized features. Follow setTrack in studio.js to see how it computes a new profile before replacing the previous track. Next inspect printArt for angular sampling and showPosition for clock synchronization. The browser manages object memory. The app explicitly stops and disconnects audio sources, cancels animation frames and revokes temporary download URLs.

## 25 questions and answers

1. **Why JavaScript?** The browser provides decoding, playback, drawing and file handling in one runtime.
2. **What is a sample?** A numeric measurement of the signal at one instant.
3. **What is sample rate?** The number of frames per second. The demo synthesizes 24,000 frames per second.
4. **Why typed arrays?** They provide compact numeric storage compatible with Web Audio.
5. **Why RMS?** Squaring avoids positive and negative amplitudes cancelling before averaging.
6. **How does stereo work?** The analyzer combines squared samples from both channels before taking the root.
7. **What does the second feature capture?** Mean absolute sample differences highlight rapid changes. They depend on both amplitude and frequency.
8. **Why 720 bins?** A fixed angular resolution bounds drawing work independently of recording length.
9. **How do short inputs work?** Each bin reads at least one frame, repeating frames as necessary.
10. **How does silence behave?** Zero peaks use a divisor of one so the feature values stay zero.
11. **Why normalize?** Quiet and loud recordings both get a usable visual range. Absolute loudness comparisons are lost.
12. **How do points become curves?** Each radius is converted to x and y using cosine and sine, then connected into a closed path.
13. **Why rotate successive contours?** It makes the same changes visible at different radii and creates a twisting shape.
14. **Why Canvas?** A single surface handles tens of thousands of vertices and can export its pixels directly.
15. **Why separate canvases?** Playback updates a small waveform while the large print only needs redraws after design changes.
16. **Why recreate a source after seeking?** Each AudioBufferSourceNode can start only once. The decoded buffer is reusable.
17. **How is time tracked?** Subtract the adjusted starting time from the audio context clock. Animation frames only update the display.
18. **How are races handled?** Each import gets a revision number. A stale completion cannot replace the latest selection.
19. **What happens after a bad import?** The current track remains available and the status text reports the error.
20. **Where is the memory cost?** Decoded floating-point samples need roughly four bytes per sample per channel, plus canvas and browser overhead.
21. **How are filenames handled?** Text content and canvas drawing avoid interpreting a name as HTML.
22. **What is deterministic here?** The seeded noise and note schedule generate reproducible samples in a given runtime. Fonts and rasterization may vary.
23. **What does a browser test prove?** It verifies observable control behavior and the download. Checking a playback clock alone cannot prove speaker output.
24. **How would you diagnose lag?** Record a performance trace while adjusting depth. Compare drawing time with decoding and consider coalescing slider updates.
25. **How would you scale to longer audio?** Process bounded chunks, carry the previous sample between chunks and move expensive computation to a worker.

## Independent practice

Use a local branch. Open Chrome DevTools, set a breakpoint inside analyse and inspect the first bin. Run npm test after changing the signal processing code. Rerun the browser suite after UI changes.

- Add an editable title and test that markup appears as text.
- Add a fifth palette and check that keyboard selection and export use the same colors.
- Calculate peak amplitude per bin and compare it with RMS on a single impulse.
- Add a mock slow decoder and verify that two imports finishing out of order leave the second track selected.
- Implement a selected time range. Test a zero-length selection and the last sample boundary.
