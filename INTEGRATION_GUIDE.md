# Integration guide

For new work use the vehicle sounds: [docs/vehicle-sounds.md](docs/vehicle-sounds.md).

## In a game

```typescript
import { createVehicleSound, type VehicleSoundHandle } from 'engine-sound-generator/vehicle';

let sound: VehicleSoundHandle | null = null;

// 1. Inside the click that starts the game: create and resume the context.
const context = new AudioContext();
void context.resume();

// 2. When the vehicle is known. Never rejects.
sound = await createVehicleSound({
    context,
    settings: vehicle.sound ?? 'inline4',
    volume: 0.5,
    onError: (error) => console.warn('No vehicle sound', error),
});

// 3. Each frame, or every 50 to 100 ms.
sound.update({ throttle, speed, airborne: grounded ? 0 : 1, brake });

// 4. On exit.
sound.dispose();
```

Bundlers that cannot emit the worklet as an asset can load it as text:

```typescript
import source from 'engine-sound-generator/worklet?raw';
const workletUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
await createVehicleSound({ context, settings: 'jet', workletUrl });
```

## Things to get right

- **Top speed.** Presets assume real vehicles. If the game's vehicles are slower,
  set `overrides.topSpeed` to the game's own top speed, or the engine never
  reaches high rpm.
- **Gesture.** Call `resume()` in the click handler itself, before any `await`.
- **Traffic.** Pass `lite: true`, a different `seed` for each vehicle and a
  `PannerNode` as `destination`.
- **Pausing.** `setMuted(true)` stops the synthesis; `context.suspend()` stops
  everything.

## Moving from the original engine

`EngineAudioController`, `DrivetrainAudioModel`, the three presets,
`loadEngineWorklet` and `engine-sound-generator/worklet` still work. Presets now
really use their cylinder count and throttle, so they sound different from
version 1.0.0 and their level has changed: check your gain when updating.

## Licence

MIT. Keep `LICENSE.engine-sound-generator`, the notice of the project this
package is derived from.
