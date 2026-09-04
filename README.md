# Engine Sound Generator

Procedural engine sound synthesis for games and interactive applications, using the Web Audio API.

Derived from [Antonio-R1/engine-sound-generator](https://github.com/Antonio-R1/engine-sound-generator) — see [Attribution](#attribution) below.

Based on the ideas from [this paper](https://www.researchgate.net/publication/280086598_Physically_informed_car_engine_sound_synthesis_for_virtual_and_augmented_environments) [[1]](#1). The Doppler effect is implemented using `DelayNode` with `delayTime` modulation.

## Installation

```bash
npm install engine-sound-generator
```

**Peer dependency:** `three` ≥ 0.158.0 (optional — required only for the Three.js adapter).

## Quick Start

```javascript
import { ProceduralEngineAudio, SilentEngineAudio, loadEngineWorklet } from 'engine-sound-generator';

// 1. Resume AudioContext from a user gesture
await audioContext.resume();

// 2. Load the worklet once, then initialize the engine
await loadEngineWorklet(audioContext);
const engine = new ProceduralEngineAudio();
engine.initialize(audioContext);
engine.start();

// 3. Drive the engine
engine.setRpm(3000, audioContext.currentTime, 0.05);
engine.setThrottle(0.5, audioContext.currentTime, 0.02);

// 4. Clean up when done
engine.dispose();
```

### Three.js Integration

```javascript
import { ThreeEngineAudioSource } from 'engine-sound-generator/three';

const listener = new THREE.AudioListener();
camera.add(listener);

const engine = new ProceduralEngineAudio();
engine.initialize(audioContext);
engine.start();

const car = new THREE.Object3D();
const source = new ThreeEngineAudioSource(engine, listener, car);
source.setEnableDoppler(true); // optional

// In your game loop:
source.update(dt);
```

### Drivetrain + Presets

```javascript
import { EngineAudioController, cityInline4, tinyInline2, muscleV8 } from 'engine-sound-generator';

const drivetrain = new DrivetrainAudioModel({ idleRpm: 700, redline: 7200 });
await loadEngineWorklet(audioContext);
const controller = new EngineAudioController({ audioContext, drivetrain, preset: cityInline4 });

// In your game loop:
controller.update({ speedMps: 20, throttle: 0.5, braking: false, airborne: false }, dt);
```

**Presets:** `cityInline4` (inline-4), `tinyInline2` (buzzy 2-cyl), `muscleV8` (throaty V8). Switch at runtime with `controller.setPreset()`.

### Silent Fallback

```javascript
import { SilentEngineAudio } from 'engine-sound-generator';

const engine = new SilentEngineAudio(); // no-op, same API
engine.initialize(audioContext);
engine.start(); // safe even if worklet failed to load
```

## Demo

Open `src/engine_sound_generator/demo.htm` in a browser to hear the engine sounds interactively. Features:

- Three engine presets (Inline-2, Inline-4, V8)
- RPM and throttle controls
- Scripted drive profiles (idle, city driving, full-throttle sweep, gear shifts)
- Per-channel gain controls (intake, engine block, outlet)
- Live level meters and waveform display

> **Note:** Must be served via HTTP (not `file://`) due to AudioWorklet restrictions.

```bash
npx serve src/engine_sound_generator
# or
npx http-server src/engine_sound_generator
```

## Package Structure

```
engine-sound-generator/
├── dist/
│   ├── index.js                  # Root exports
│   ├── index.d.ts
│   ├── engine_sound_generator_worklet.js  # AudioWorklet asset
│   └── engine_sound_generator/
│       ├── dsp.js                # DSP primitives
│       ├── procedural.js         # ProceduralEngineAudio
│       ├── three_adapter.js      # Three.js integration
│       └── drivetrain.js         # Drivetrain + presets
├── LICENSE.engine-sound-generator # Upstream MIT attribution
└── package.json
```

### Exports

| Subpath | Description |
|---------|-------------|
| `engine-sound-generator` | Core + DSP (no Three.js needed) |
| `engine-sound-generator/three` | Three.js adapter |
| `engine-sound-generator/drivetrain` | Drivetrain model + presets |
| `engine-sound-generator/worklet` | AudioWorklet module URL |

## Building

```bash
npm run build    # TypeScript compile + copy worklet
npm test         # Run unit + regression tests
```

## Attribution

This package is derived from [Antonio-R1/engine-sound-generator](https://github.com/Antonio-R1/engine-sound-generator), originally published under the MIT license. See `LICENSE.engine-sound-generator` for the full upstream notice.

<a id="1">[1]</a> Baldan, Stefano & Lachambre, Helene & Delle Monache, Stefano & Boussard, Patrick. (2015). Physically informed car engine sound synthesis for virtual and augmented environments. 10.1109/SIVE.2015.7361287.
