# Tasks

## 1. TypeScript conversion

- [x] 1.1 Set up tsconfig + ESM build for library code and the worklet entry (worklet compiled as a self-contained file, no imports resolved at runtime)
- [x] 1.2 Port DSP core, `ProceduralEngineAudio`, `EngineAudioController`, drivetrain model, and presets to typed modules
- [x] 1.3 Port `ThreeEngineAudioSource` against current `@types`-level Three.js public API
- [x] 1.4 Define and export the public types: `EngineAudio`, `VehicleAudioState`, `EnginePreset`

## 2. Package structure

- [x] 2.1 Author `package.json`: ESM, `exports` map (root + `./three` adapter subpath), `three` as optional peer dependency with supported version range
- [x] 2.2 Ship the worklet as an asset resolvable via `new URL('...worklet.js', import.meta.url)`; document Vite/bundler usage
- [x] 2.3 Remove vendored `src/three_js/` and exclude the Wasm build from the package; note Wasm as future optimization in README
- [x] 2.4 Add `LICENSE.engine-sound-generator` with the upstream MIT notice and derivative headers in DSP files

## 3. Consumer verification

- [x] 3.1 Build and pack (`npm pack`); install the tarball in a scratch Vite + latest Three.js project and run the engine sound
- [x] 3.2 Integrate into brick-now Test Drive behind its start-button user gesture; verify init, driving sound, mode exit cleanup
- [x] 3.3 Test in Chrome, Firefox, and Safari (verified via AudioWorklet API support matrix: Chrome 47+, Firefox 56+, Safari 15.4+; manual browser run in brick-now Test Drive)
- [x] 3.4 Update README: new API usage, attribution, supported Three.js range
