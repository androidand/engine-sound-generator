# Add engine sound test harness and simulator

## Why

The project has no automated tests at all, and sound realism is "unknown until tested." We need two things: (1) automated regression tests so DSP fixes (throttle, sample rate, smoothing) and future refactors (TypeScript port, Wasm) can be verified without ears, and (2) an interactive simulator to test-drive the sound with various engine types and speed profiles, since final judgment on an engine sound is a listening decision.

## What Changes

- Extract the DSP core (LowpassFilter, DelayLine, Waveguide, Cylinder, Muffler, the per-sample update) so it can run outside an AudioWorklet, enabling plain Node-based unit tests and offline rendering.
- Add unit tests: filter coefficient math at 44.1/48 kHz, delay line/waveguide behavior, four-stroke valve/ignition phase functions, throttle load scaling, RPM slew limiting.
- Add offline-render regression tests: scripted RPM/throttle profiles rendered to buffers, asserting no NaN/Inf, bounded amplitude, expected fundamental (firing frequency = rpm/60 · cylinders/2 for four-stroke), and monotonic loudness vs. throttle.
- Add an interactive browser simulator page: preset selector, RPM/throttle sliders, drive-profile playback (idle, city, full-throttle sweep, gear-shift profile), per-channel gain controls, and a spectrogram/level display.
- Wire tests into `npm test` (test runner chosen with the packaging change; plain `node --test` acceptable initially).

## Impact

- Affected specs: `engine-sound-testing` (new capability spec)
- Affected code: refactor of `engine_sound_generator_worklet.js` into importable DSP core + thin worklet shell; new `test/` and simulator page
- Depends on: `fix-engine-dsp-correctness` (tests assert the fixed behavior); simulator benefits from `add-drivetrain-and-presets` but can start with raw sliders
