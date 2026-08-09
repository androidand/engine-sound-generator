# Package as importable module for brick-now

## Why

The repository is reference code, not a dependency: no npm package, no TypeScript, no bundler config, no releases, plus a vendored Three.js copy and an Emscripten/Wasm build alongside the JS worklet. The brick-now Test Drive mode must import this as a normal module against its own (latest) Three.js dependency. The verdict from analysis: fork the idea, own the port — ship an attributed TypeScript module, not a git submodule or runtime dependency on the upstream repo.

## What Changes

- Convert the JS worklet + core + adapters to TypeScript with published type declarations for the public API (`EngineAudio`, `VehicleAudioState`, `EngineAudioController`, `ProceduralEngineAudio`, `ThreeEngineAudioSource`, `EnginePreset`).
- Create an npm package (ESM) with `exports` map, `three` as an optional peer dependency (only needed for the adapter), and a build that emits the worklet file as a separately loadable asset with a documented URL-resolution story for Vite-style bundlers (`new URL(..., import.meta.url)`).
- Retain MIT attribution: keep the upstream copyright/license notice in `LICENSE.engine-sound-generator` and derivative-work headers in DSP source files.
- Remove the vendored `src/three_js/` tree and the Wasm build from the package (JS worklet only for v1; Wasm remains a documented future optimization).
- Verify compatibility with the latest Three.js release and document the supported version range; smoke-test import from brick-now (Test Drive) as the reference consumer.

## Impact

- Affected specs: `module-packaging` (new capability spec)
- Affected code: whole repository layout (src → TS package structure), new `package.json`/`tsconfig`/build config; demo pages moved to an examples folder consuming the built package
- Depends on: `standalone-engine-audio-api` and `add-drivetrain-and-presets` (they define the exported API); `add-engine-sound-test-harness` (tests must pass in the packaged layout)
- License: MIT throughout; upstream Antonio-R1 notice retained
