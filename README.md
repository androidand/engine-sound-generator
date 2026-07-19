# Engine Sound Generator

Physically-informed car engine sound synthesis for virtual and augmented environments, using the Web Audio API.

Derived from [Antonio-R1/engine-sound-generator](https://github.com/Antonio-R1/engine-sound-generator) — see [Attribution](#attribution) below.

Based on the ideas from [this paper](https://www.researchgate.net/publication/280086598_Physically_informed_car_engine_sound_synthesis_for_virtual_and_augmented_environments) [[1]](#1). The Doppler effect is implemented using `DelayNode` with `delayTime` modulation.

## Installation

```bash
npm install engine-sound-generator
```

**Peer dependency:** `three` ≥ 0.150.0, < 1.0.0 (optional — required only for the Three.js adaptor).

## Usage

### With Three.js

```javascript
import {
  ThreeEngineAudioSource,
  EngineAudioListener,
  DEFAULT_PRESET,
  type EnginePreset,
} from "engine-sound-generator/three";

// Create a custom audio listener that tracks world position.
const listener = new EngineAudioListener();

// Load the AudioWorklet module before creating the source.
const workletUrl = new URL("engine-sound-generator/worklet.js", import.meta.url);
await AudioContext.audioWorklet.addModule(workletUrl.href);

// Create the engine audio source with custom parameters.
const audioSource = new ThreeEngineAudioSource({
  listener,
  parameters: { cylinders: 6, ...DEFAULT_PRESET },
});

// Control the engine.
audioSource.setRpm(2000);
audioSource.setThrottle(0.5);

// Attach to a Three.js object and add to scene.
mesh.add(audioSource);
scene.add(mesh);
```

### Standalone (no Three.js)

The core DSP modules can be used without Three.js:

```javascript
import {
  Engine,
  SoundEngine,
  SplineInterpolation,
  Cylinder,
  Muffler,
  Waveguide,
  DelayLine,
  LowpassFilter,
} from "engine-sound-generator";

// Simple engine simulator.
const engine = new Engine();
engine.start();
engine.update(0.016); // 60 Hz tick
console.log(engine.rpm, engine.throttle);
```

### AudioWorklet (low-level)

The worklet file is shipped as a separate asset and can be loaded directly:

```javascript
const workletUrl = new URL("engine-sound-generator/worklet.js", import.meta.url);
await audioContext.audioWorklet.addModule(workletUrl.href);
const node = new AudioWorkletNode(audioContext, "engine-sound-processor", {
  numberOfInputs: 0,
  numberOfOutputs: 3,
  processorOptions: { cylinders: 4, /* ... */ },
});
```

The worklet has three output channels:
1. **Intake noise**
2. **Engine block vibrations**
3. **Outlet / exhaust sound**

## Bundler usage

### Vite

Vite handles the worklet as a standalone asset when using `new URL(..., import.meta.url)`. No special configuration needed.

```bash
npx vite build
```

The worklet is emitted as a separate chunk (e.g., `engine_sound_generator_worklet-*.js`).

### Other bundlers

Ensure the worklet file is copied to the output directory and the URL is resolved at runtime. You may need a plugin or loader to handle `.js` assets.

## API

### Public types

| Type | Description |
|------|-------------|
| `EnginePreset` | Engine configuration: cylinders, waveguide lengths, reflection factors, muffler elements, etc. |
| `VehicleAudioState` | Current vehicle state: `rpm` and `throttle`. |
| `EngineOptions` | Options for the standalone engine simulator. |
| `CylinderConfig` | Configuration for a single cylinder. |
| `MufflerConfig` | Configuration for the muffler. |

### Public classes

| Class | Package | Description |
|-------|---------|-------------|
| `ThreeEngineAudioSource` | `engine-sound-generator/three` | Three.js engine audio source with AudioWorklet. |
| `EngineAudio` | `engine-sound-generator/three` | Base class for worklet-based engine audio in Three.js. |
| `EngineAudioListener` | `engine-sound-generator/three` | AudioListener that tracks world position for Doppler. |
| `Engine` | `engine-sound-generator` | Standalone engine simulator (RPM dynamics). |
| `SoundEngine` | `engine-sound-generator` | Three.js-based audio generator (older approach). |
| `Cylinder` | `engine-sound-generator` | Single cylinder model. |
| `Muffler` | `engine-sound-generator` | Muffler model. |
| `Waveguide` | `engine-sound-generator` | Waveguide model. |
| `DelayLine` | `engine-sound-generator` | Delay line primitive. |
| `LowpassFilter` | `engine-sound-generator` | Lowpass filter primitive. |
| `SplineInterpolation` | `engine-sound-generator` | Cubic spline interpolation. |

## Package structure

```
engine-sound-generator/
├── lib/
│   ├── index.js                    # Root exports (standalone + DSP)
│   ├── index.d.ts
│   ├── engine_sound_generator_worklet.js   # AudioWorklet asset
│   ├── engine_sound_generator/         # DSP modules
│   └── three_adaptor/                # Three.js integration
│       └── engine_audio_source.js
├── LICENSE.engine-sound-generator  # Upstream MIT attribution
└── package.json
```

### Exports map

| Subpath | Types | Import |
|---------|-------|--------|
| `engine-sound-generator` | `lib/index.d.ts` | `lib/index.js` |
| `engine-sound-generator/three` | `lib/three_adaptor/engine_audio_source.d.ts` | `lib/three_adaptor/engine_audio_source.js` |
| `engine-sound-generator/worklet.js` | — | `lib/engine_sound_generator_worklet.js` |

## Future work

- **WebAssembly build:** The original project includes a Wasm build for improved performance and reduced glitches. This is planned for a future release.

## Attribution

This package is derived from [Antonio-R1/engine-sound-generator](https://github.com/Antonio-R1/engine-sound-generator), originally published under the MIT license. See `LICENSE.engine-sound-generator` for the full upstream notice.

The DSP modules (`cylinder.ts`, `engine.ts`, `engine_sound_generator.ts`, `engine_sound_generator_worklet.ts`, `lowpass_filter.ts`, `muffler.ts`, `spline_interpolation.ts`, `waveguide.ts`) retain derivative-work headers.

<a id="1">[1]</a> Baldan, Stefano & Lachambre, Helene & Delle Monache, Stefano & Boussard, Patrick. (2015). Physically informed car engine sound synthesis for virtual and augmented environments. 10.1109/SIVE.2015.7361287.
