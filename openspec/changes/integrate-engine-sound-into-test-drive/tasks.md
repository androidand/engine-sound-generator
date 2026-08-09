# Tasks

> **Note:** All 40 tasks below belong in the brick-now repository.
> The engine-sound-generator side is complete (package, TypeScript, tests, docs, examples).
> This change is tracked here for planning purposes but implementation happens in brick-now.

## Engine-sound-generator side (DONE)

- [x] Package published as npm module (ESM, TypeScript, type declarations)
- [x] Integration example created (examples/brick-now-integration/)
- [ ] Verify integration with brick-now's Three.js version (blocked on brick-now)
- [ ] Test in brick-now's Vite build pipeline (blocked on brick-now)

## 1. Dependency setup

- [ ] 1.1 Add `engine-sound-generator` to brick-now package.json (dev dependency during development, regular dependency for production)
- [ ] 1.2 Verify `npm install` succeeds and TypeScript can resolve imports
- [ ] 1.3 Test that the worklet asset loads correctly in brick-now's Vite build

## 2. Audio module creation

- [ ] 2.1 Create `src/test-drive/audio/EngineAudioManager.ts` with:
  - [ ] Constructor taking `AudioContext`, `THREE.AudioListener`, `THREE.Object3D` (vehicle)
  - [ ] `initialize()` — loads worklet, creates audio graph, starts
  - [ ] `update(state, delta)` — calls through to EngineAudioController
  - [ ] `dispose()` — cleans up all nodes and references
  - [ ] Silent fallback when worklet fails to load
- [ ] 2.2 Create `src/test-drive/audio/engine-presets.ts`:
  - [ ] Import presets from `engine-sound-generator/drivetrain`
  - [ ] Define vehicle type enum: `SmallCar`, `StandardCar`, `MuscleCar`, `Truck`, `SportsCar`
  - [ ] Map vehicle types to engine presets
  - [ ] Add getter for preset by vehicle type
- [ ] 2.3 Create `src/test-drive/audio/useEngineAudio.ts`:
  - [ ] React hook that manages EngineAudioManager lifecycle
  - [ ] Integrates with requestAnimationFrame for per-frame updates
  - [ ] Exposes `isInitialized`, `isPlaying` state

## 3. Test Drive integration

- [ ] 3.1 Wire audio initialization into Test Drive start flow:
  - [ ] After user clicks "Start Test Drive" button
  - [ ] Resume AudioContext from user gesture
  - [ ] Create EngineAudioManager with current vehicle's Object3D
  - [ ] Call `initialize()` and `start()`
- [ ] 3.2 Wire audio updates into game loop:
  - [ ] Each frame, read vehicle state (speed, throttle, braking, airborne)
  - [ ] Call `engineAudio.update(state, delta)`
  - [ ] Update throttle from acceleration pedal input
  - [ ] Update braking from brake pedal input
- [ ] 3.3 Wire audio cleanup into Test Drive exit flow:
  - [ ] On "Exit Test Drive" button click or navigation away
  - [ ] Call `engineAudio.dispose()`
  - [ ] Nullify reference to prevent memory leaks
- [ ] 3.4 Handle vehicle switching mid-drive:
  - [ ] Dispose old engine audio
  - [ ] Create new EngineAudioManager with new vehicle's Object3D
  - [ ] Re-initialize with new vehicle's preset

## 4. Vehicle preset configuration

- [ ] 4.1 Map existing vehicle types to engine presets:
  - [ ] Small cars → `tinyInline2` (buzzy, high idle)
  - [ ] Standard cars → `cityInline4` (smooth, moderate)
  - [ ] Muscle/Sports cars → `muscleV8` (throaty, low idle)
  - [ ] Trucks → new `truck-v8` preset (low RPM, heavy)
- [ ] 4.2 Store preset mapping in vehicle configuration data
- [ ] 4.3 Allow editor to override preset per-vehicle (future)

## 5. Controls and state mapping

- [ ] 5.1 Map acceleration pedal input to throttle (0–1 range)
- [ ] 5.2 Map brake pedal input to braking boolean
- [ ] 5.3 Read vehicle speed from physics simulation (m/s)
- [ ] 5.4 Detect airborne state from collision/physics system
- [ ] 5.5 Smooth input values to avoid abrupt audio changes

## 6. Spatial audio configuration

- [ ] 6.1 Configure Three.js AudioListener position (camera position)
- [ ] 6.2 Attach engine audio to vehicle Object3D for positional audio
- [ ] 6.3 Enable/disable Doppler effect based on camera mode:
  - [ ] Chase camera → Doppler off (listener moves with vehicle)
  - [ ] Stationary/cinematic camera → Doppler on
- [ ] 6.4 Configure attenuation distance (min distance, rolloff factor)

## 7. Testing and verification

- [ ] 7.1 Test engine sound in Chrome, Firefox, Safari
- [ ] 7.2 Test on mobile devices (iOS Safari, Android Chrome)
- [ ] 7.3 Verify audio cleanup: start → stop → start again leaves no duplicate nodes
- [ ] 7.4 Verify sound works with different vehicle types
- [ ] 7.5 Verify gear shifts are audible during acceleration
- [ ] 7.6 Verify throttle response (idle → full throttle)
- [ ] 7.7 Verify braking/engine braking sound
- [ ] 7.8 Verify airborne free-revving sound

## 8. Polish and edge cases

- [ ] 8.1 Handle AudioContext suspended state (browser tab switch)
- [ ] 8.2 Handle multiple AudioContext instances (multiple Test Drive tabs)
- [ ] 8.3 Add master volume control (separate from engine sound)
- [ ] 8.4 Add per-channel gain controls (intake, engine block, outlet) — future
- [ ] 8.5 Log warnings when worklet fails to load (for debugging)
- [ ] 8.6 Add accessibility: option to disable engine sound in settings

## 9. Documentation

- [ ] 9.1 Document API usage in brick-now README
- [ ] 9.2 Document engine preset configuration
- [ ] 9.3 Document controls mapping for vehicle designers
- [ ] 9.4 Add troubleshooting guide for audio issues
