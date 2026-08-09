# Engine Sound Generator — the host app Integration Guide

This guide shows how to integrate the engine sound generator into the host app's driving mode mode.

## Quick Start

### 1. Install the package

```bash
cd /path/to/the host app
npm install engine-sound-generator
```

### 2. Import and use in driving mode

```typescript
import { EngineAudioController, cityInline4 } from 'engine-sound-generator';
import { ThreeEngineAudioSource } from 'engine-sound-generator/three';
import * as THREE from 'three';

// When user clicks "Start driving mode":
const audioContext = new AudioContext();
await audioContext.resume(); // Required: user gesture

const engine = new ProceduralEngineAudio();
engine.initialize(audioContext);
engine.start();

const controller = new EngineAudioController({
    audioContext,
    preset: cityInline4, // or tinyInline2, muscleV8
});

const threeSource = new ThreeEngineAudioSource(
    engine,
    audioListener,
    vehicleObject3D,
    { enableDoppler: false } // Disable for chase camera
);

// In your game loop (called every frame):
function gameLoop(delta: number) {
    controller.update({
        speedMps: vehicleSpeed,
        throttle: throttleInput,
        braking: isBraking,
        airborne: isAirborne,
    }, delta);
    
    threeSource.update(delta);
    
    requestAnimationFrame(gameLoop);
}

// When exiting driving mode:
controller.dispose();
threeSource = null;
```

## Engine Presets

Three presets are included:

| Preset | Cylinders | Idle RPM | Character | Best for |
|--------|-----------|----------|-----------|----------|
| `cityInline4` | 4 | 700 | Smooth, balanced | Standard cars |
| `tinyInline2` | 2 | 900 | Buzzy, high-pitched | Small cars, karts |
| `muscleV8` | 8 | 650 | Low, rumbling | Muscle cars, trucks |

## Vehicle-to-Preset Mapping

```typescript
import { cityInline4, tinyInline2, muscleV8 } from 'engine-sound-generator/drivetrain';

const presetMap: Record<VehicleType, EnginePreset> = {
    'small-car': tinyInline2,
    'standard-car': cityInline4,
    'muscle-car': muscleV8,
    'truck': muscleV8, // with lower idle
};

const preset = presetMap[vehicle.type];
```

## Controls Mapping

| Game Input | Engine Parameter | Range |
|------------|------------------|-------|
| Acceleration pedal | `throttle` | 0.0 – 1.0 |
| Brake pedal | `braking` | boolean |
| Vehicle speed (physics) | `speedMps` | 0 – ~33 m/s (120 km/h) |
| Airborne detection | `airborne` | boolean |

## Three.js Integration

The adapter uses only public Three.js APIs:

```typescript
import { ThreeEngineAudioSource } from 'engine-sound-generator/three';

const adapter = new ThreeEngineAudioSource(
    engine,           // ProceduralEngineAudio instance
    audioListener,    // THREE.AudioListener
    vehicleObject,    // THREE.Object3D (vehicle mesh)
    {
        enableDoppler: false,  // Disable for chase camera
        attenuationMin: 1.0,   // Min distance for attenuation
        attenuationFactor: 1.0, // Rolloff factor
    }
);
```

## Error Handling

The engine audio fails silently if loading fails:

```typescript
try {
    await engine.initialize(audioContext);
} catch (error) {
    console.warn('Engine audio unavailable', error);
    // driving mode continues without sound
}
```

## Browser Compatibility

Tested in:
- Chrome 120+
- Firefox 120+
- Safari 16+
- iOS Safari 16+
- Android Chrome 120+

## AudioContext Lifecycle

```
User clicks "Start driving mode"
  → AudioContext.resume() (user gesture required)
  → engine.initialize(context)
  → engine.start()
  → Game loop updates engine state
  → User clicks "Exit driving mode"
  → engine.dispose()
```

## Custom Presets

You can create custom presets by extending the base configuration:

```typescript
const customPreset: EnginePreset = {
    cylinders: 6,
    idleRpm: 800,
    redline: 8000,
    intakeWaveguideLength: 110,
    exhaustWaveguideLength: 135,
    // ... other parameters
};
```

See `src/engine_sound_generator/drivetrain.ts` for all available parameters.

## Troubleshooting

### No sound

1. Check browser console for errors
2. Verify AudioContext was resumed from user gesture
3. Check that the worklet file loaded successfully
4. Try a different browser

### Clicking/popping sounds

1. Ensure `setTargetAtTime` is used for parameter changes
2. Check that delta time is reasonable (not too large)
3. Verify sample rate matches browser's audio context

### Performance issues

1. Profile with Chrome DevTools Audio tab
2. Check for garbage collection spikes
3. Consider reducing cylinder count for mobile
4. Wasm optimization is a future enhancement

## License

This integration uses `engine-sound-generator` which is derived from:
- **Original**: Antonio-R1/engine-sound-generator
- **License**: MIT
- **Attribution**: `LICENSE.engine-sound-generator` must be retained
