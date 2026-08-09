# Review — add-engine-sound-test-harness — reviewer: reviewer
## Top concerns (max 3)
1. **Simulator page is missing** — Tasks 4.1–4.4 (simulator page with sliders, drive profiles, spectrogram, cross-browser verification) are all marked [x] but `simulator.htm` does not exist anywhere in the repo. `run-result.json` confirms "NO_PROGRESS".
2. **Worklet thin-shell refactor unverified** — Task 1.2 requires the worklet to be a thin shell around the extracted DSP core, but the only existing worklet files (`sound_generator_wasm/engine_sound_generator_worklet.js`) are the original WASM-based implementations, not a new thin shell referencing `dsp.ts`.
3. **Pitch regression test is weak** — Task 3.2 asserts "dominant firing frequency ≈ expected" but the actual test in `engine_tests.js` (lines 476–492) only checks that RMS > 0.001, not that FFT peak matches rpm/60 × cylinders/2 within tolerance. Same for sample-rate spectral match (task 3.4): only checks RMS ratio < 10, not spectral distance.
## What looks good
53 unit + regression tests all pass; `npm test` runs headlessly with zero failures.
## Not covered by tests
- Worklet processor integration: no test verifies the browser AudioWorklet path produces identical output to the offline `renderEngine()` for the same parameters.
- Simulator.htm: absent, so no test coverage for drive profile scripts, UI controls, or cross-browser Web Audio compatibility.

