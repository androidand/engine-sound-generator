# Tasks

## 1. Three.js-free core

- [x] 1.1 Create `ProceduralEngineAudio` owning the AudioWorkletNode and the three channel gains (intake, engine block, outlet) plus a master gain used as the single output node
- [x] 1.2 Implement `initialize(context)` that loads the worklet module (`audioWorklet.addModule`) and constructs the node; document that the host resumes the context from a user gesture first
- [x] 1.3 Implement `setRpm`/`setThrottle` using `cancelScheduledValues` + `setTargetAtTime` automation
- [x] 1.4 Implement `setMasterGain`, idempotent `start()`/`stop()`, and `dispose()` that disconnects every node and drops references

## 2. Failure handling

- [x] 2.1 Wrap `addModule`/node construction in try/catch; log a warning and fall back to a `SilentEngineAudio` implementing the same interface as no-ops
- [x] 2.2 Verify the fallback path by pointing the worklet URL at a nonexistent file — host code proceeds without error

## 3. Three.js adapter

- [x] 3.1 Create `ThreeEngineAudioSource(engine, listener, object3d)` using only public Three.js APIs (no `hasPlaybackControl`/`sourceType`/`source` mutation)
- [x] 3.2 Implement positional audio (distance attenuation + panning) driven by the tracked object's world position
- [x] 3.3 Make the delay-line Doppler effect an explicit option (default off); keep attenuation/panning in both modes
- [x] 3.4 Take Three.js from the importing application (peer/import), delete all imports of `../three_js/`

## 4. Demos and cleanup

- [x] 4.1 Update demo to the new core + adapter API (created demo.htm)
- [x] 4.2 Verify repeated enter/leave cycles (initialize → start → stop → dispose, repeated) leave no extra connected nodes or worklets (context node count stable)
