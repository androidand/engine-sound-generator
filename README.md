# Engine Sound Generator

Procedural engine sound synthesis for games and interactive applications, using the Web Audio API.

Derived from [Antonio-R1/engine-sound-generator](https://github.com/Antonio-R1/engine-sound-generator) — see [Attribution](#attribution) below.

Based on the ideas from [this paper](https://www.researchgate.net/publication/280086598_Physically_informed_car_engine_sound_synthesis_for_virtual_and_augmented_environments) [[1]](#1). The Doppler effect is implemented using `DelayNode` with `delayTime` modulation.

## Installation

```bash
npm install engine-sound-generator
```

**Peer dependency:** `three` ≥ 0.158.0 (optional — required only for the Three.js adapter).

## Vehicle sounds

One interface for cars, race cars, trucks, motorcycles, propeller planes, helicopters, jets, airliners, speedboats, ships and spaceships. Everything is synthesised; there are no recordings.

```javascript
import { createVehicleSound } from 'engine-sound-generator/vehicle';

// In a click handler: browsers only allow sound after a gesture.
const context = new AudioContext();
const sound = await createVehicleSound({ context, settings: 'helicopter', volume: 0.5 });

// In the game loop. Send what the vehicle has; the audio thread smooths it.
sound.update({ throttle: 0.8, speed: 20, airborne: 1, climb: 0.3 });

// Per-vehicle settings are plain JSON and can change while playing.
sound.setSettings({ version: 1, preset: 'v8', overrides: { size: 1.2, turbo: 1 } });

sound.dispose();
```

`createVehicleSound` never rejects: without Web Audio it returns a silent stand-in (`available` is false). See [docs/vehicle-sounds.md](docs/vehicle-sounds.md) for controls, presets, settings and measurements, and run the listening bench with `npm run demo`.

## Original engine

The first engine model, kept for existing users. It costs 6 to 20 times more than a vehicle sound.

```javascript
import { ProceduralEngineAudio, loadEngineWorklet } from 'engine-sound-generator';

await audioContext.resume(); // from a user gesture
await loadEngineWorklet(audioContext);
const engine = new ProceduralEngineAudio();
engine.initialize(audioContext);
engine.start();
engine.setRpm(3000, audioContext.currentTime, 0.05);
engine.setThrottle(0.5, audioContext.currentTime, 0.02);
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

```bash
npm run demo   # http://localhost:8787, needs a built dist/ (committed)
```

Pick any vehicle, hold the pedal or the space bar, or play a scripted drive or fly-by. Sliders change the vehicle's own settings and the page shows the resulting JSON. `simulator.htm` in the same folder plays the original engine.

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
| `engine-sound-generator/vehicle` | Vehicle sounds |
| `engine-sound-generator/vehicle-settings` | Presets, limits and the settings parser, without any audio |
| `engine-sound-generator/three` | Three.js adapter |
| `engine-sound-generator/drivetrain` | Drivetrain model + presets |
| `engine-sound-generator/worklet` | AudioWorklet module with both processors, one file without imports |
| `engine-sound-generator/vehicle-worklet` | The same with the vehicle processor only, which is smaller |

## Building

```bash
npm run build    # TypeScript compile + worklet bundle
npm test         # Build, then all tests (offline rendering, no browser)
npm run measure  # Spectrum tables per preset
```

## Attribution

This package is derived from [Antonio-R1/engine-sound-generator](https://github.com/Antonio-R1/engine-sound-generator), originally published under the MIT license. See `LICENSE.engine-sound-generator` for the full upstream notice.

<a id="1">[1]</a> Baldan, Stefano & Lachambre, Helene & Delle Monache, Stefano & Boussard, Patrick. (2015). Physically informed car engine sound synthesis for virtual and augmented environments. 10.1109/SIVE.2015.7361287.
