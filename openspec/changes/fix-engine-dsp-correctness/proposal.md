# Fix engine DSP correctness

## Why

The AudioWorklet engine model has three correctness defects that make the synthesized sound wrong or inconsistent across devices:

1. **Throttle does nothing.** The worklet declares and reads the `throttle` AudioParam every sample (`engine_sound_generator_worklet.js:384`) but never uses it in `_updateSample()`. RPM changes pitch, but engine load has no effect on ignition strength, intake noise, or exhaust amplitude.
2. **Hard-coded 44.1 kHz sample rate.** `LowpassFilter` computes its coefficient from `SAMPLING_RATE = 44100` (`engine_sound_generator_worklet.js:9`), while the rest of the worklet correctly uses the AudioWorklet global `sampleRate`. Browsers commonly run Web Audio at 48 kHz, so filter cutoffs — and therefore the engine timbre — vary incorrectly between devices.
3. **No RPM/throttle smoothing.** The documented usage sets `rpmParam.value = rpm` directly each frame, producing abrupt transitions. The engine has no inertia.

These fixes are prerequisites for every downstream change (presets, drivetrain, packaging) because they define the sound itself.

## What Changes

- Implement throttle as an engine-load model inside `_updateSample()`: throttle scales combustion impulse amplitude, intake noise amplitude, and exhaust amplitude (with non-zero idle floors, e.g. `load = 0.15 + throttle * 0.85`).
- Parameterize `LowpassFilter` with the actual worklet `sampleRate`; remove the `SAMPLING_RATE` constant.
- Add a configurable slew-rate limiter for RPM (and throttle) inside the worklet so the engine has inertia, and document `setTargetAtTime`-based automation as the host-side pattern.

## Impact

- Affected specs: `engine-dsp` (new capability spec)
- Affected code: `src/engine_sound_generator/engine_sound_generator_worklet.js` (LowpassFilter, EngineSoundGenerator.process/_updateSample)
- The C++/Wasm port is intentionally out of scope: per the modernization plan we start from the JavaScript worklet and only port to Wasm if profiling justifies it.
- Behavior change: audible output changes (throttle now matters); anything tuned against the old sound will need re-tuning.
