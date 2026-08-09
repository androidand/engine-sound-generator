# Integrate Engine Sound into Test Drive

## Why

The brick-now Test Drive mode needs engine sound for the LEGO vehicles the player drives. We have built and tested an engine sound generator (`engine-sound-generator` npm package) that provides:

- Procedural engine synthesis via AudioWorklet (no large audio assets)
- Multiple engine presets (inline-2, inline-4, V8)
- Automatic gear shifting and drivetrain model
- Three.js positional audio adapter
- Full lifecycle management (initialize, start, stop, dispose)

Test Drive needs this sound to make the driving experience feel alive and satisfying. Different LEGO vehicles should have distinct engine characters.

## What Changes

### In brick-now repository

1. **Install dependency**: Add `engine-sound-generator` as a dependency (or reference the built tarball during development)

2. **Create audio module**: Add `src/test-drive/audio/` directory with:
   - `EngineAudioManager.ts` — orchestrates the engine sound lifecycle
   - `engine-presets.ts` — BrickNow-specific engine presets mapped to vehicle types
   - `useEngineAudio.ts` — React hook for integrating with the game loop

3. **Wire into Test Drive**:
   - Initialize engine audio when Test Drive starts (after user gesture)
   - Update engine state each frame based on vehicle speed, throttle, braking, airborne state
   - Clean up when exiting Test Drive mode
   - Attach audio to the vehicle Object3D for spatial positioning

4. **Vehicle preset mapping**:
   - Small cars (Smart Car, Mini Cooper) → `tinyInline2` preset
   - Standard cars (Ford Focus, VW Golf) → `cityInline4` preset
   - Muscle/ Sports cars (Challenger, Mustang) → `muscleV8` preset
   - Trucks/ Buses → custom low-RPM preset
   - Aircraft/ Boats → no engine sound (or propeller/water sounds as future work)

5. **Controls mapping**:
   - Acceleration pedal → throttle (0–1)
   - Brake pedal → braking boolean
   - Vehicle speed → derived from physics simulation
   - Airborne detection → from collision/physics state

### In engine-sound-generator repository (this repo)

- [x] Package is ready (npm package, TypeScript, tests, docs)
- [x] Integration example added (examples/brick-now-integration/)
- [ ] Verify integration with brick-now's actual Three.js version (blocked on brick-now)
- [ ] Test in brick-now's Vite build pipeline (blocked on brick-now)

## Impact

- **Affected code**: brick-now `src/test-drive/` directory (new)
- **Dependencies**: `engine-sound-generator` (new dependency in brick-now)
- **Three.js version**: Must be compatible with `>=0.158.0`
- **AudioContext**: Must be resumed from user gesture (Test Drive start button)

## Architecture

```
brick-now/
├── src/
│   └── test-drive/
│       ├── audio/
│       │   ├── EngineAudioManager.ts    # Lifecycle + Three.js adapter
│       │   ├── engine-presets.ts        # Vehicle-to-preset mapping
│       │   └── useEngineAudio.ts        # React hook for game loop
│       ├── TestDriveScene.tsx           # Existing — add audio init/cleanup
│       └── VehicleController.ts         # Existing — expose speed/throttle/airborne
```

## Open Questions

1. Should engine presets be configurable per-vehicle in the brick-now editor, or hardcoded?
2. Do we need wind noise and tire sounds in v1, or just engine sound?
3. Should we support electric vehicle mode (gear whine instead of engine sound)?
4. How do we handle audio when the player switches vehicles mid-drive?
