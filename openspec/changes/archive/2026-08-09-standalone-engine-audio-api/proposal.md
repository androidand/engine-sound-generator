# Standalone engine audio API

## Why

The current integration layer (`sound_generator_worklet.js`) imports a vendored Three.js copy (`import * as THREE from '../three_js/build/three.module.js'`) and reaches into `THREE.PositionalAudio` internals, manually mutating `hasPlaybackControl`, `sourceType`, and `source`. That is brittle across Three.js versions and makes the DSP untestable without Three.js. Worklet loading also handles only the success path, and there is no lifecycle management (context resume from a user gesture, stop/dispose cleanup), so re-entering a game mode can leave duplicate worklets connected.

The consumer (the host app driving mode) must use its own Three.js dependency and needs the engine audio to fail soft — sound must never prevent the game from starting.

## What Changes

- Extract a Three.js-free core: `ProceduralEngineAudio` owning the worklet node and gain graph, exposing `initialize(context)`, `setRpm`, `setThrottle`, `setMasterGain`, `start`, `stop`, `dispose`, and an `input`/output `GainNode` for arbitrary routing.
- Wrap worklet module loading in try/catch; on failure return/act as a `SilentEngineAudio` no-op implementation with the same interface.
- Implement full lifecycle: explicit `initialize` (documented to be called after a user-gesture `audioContext.resume()`), idempotent `start`/`stop`, and `dispose` that disconnects all nodes.
- Add a separate thin adapter `ThreeEngineAudioSource` that connects the core to a `THREE.AudioListener` and tracks a `THREE.Object3D`'s position using only public Three.js APIs (peer dependency, not vendored).
- Make Doppler processing opt-in per source: disabled for chase-camera use (listener moves with the vehicle), available for stationary/cinematic cameras; distance attenuation and panning remain in both modes.
- Remove the vendored `src/three_js/` copy from the module path.

## Impact

- Affected specs: `engine-audio-api` (new capability spec)
- Affected code: `src/engine_sound_generator/sound_generator_worklet.js` (replaced by core + adapter), `src/three_js/` (no longer imported), demo HTML pages (updated imports)
- Depends on: `fix-engine-dsp-correctness` (the worklet being wrapped)
- Downstream: `package-for-the host app` exports these classes
