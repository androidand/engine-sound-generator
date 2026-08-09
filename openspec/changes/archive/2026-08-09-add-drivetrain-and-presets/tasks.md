# Tasks

## 1. Drivetrain model

- [x] 1.1 Implement wheel RPM from speed: `speedMps / (2π · wheelRadius) · 60`
- [x] 1.2 Implement engine RPM: `max(idleRpm, wheelRpm · gearRatio[gear] · finalDrive)` clamped to redline
- [x] 1.3 Implement automatic gear selection with shift-up/shift-down thresholds and hysteresis (no oscillation at threshold speeds)
- [x] 1.4 Blend RPM across a shift over a short shift time so shifts are audible but not clicky
- [x] 1.5 Handle special states: brake (throttle cut), airborne (free-revving toward throttle-demanded RPM)

## 2. Presets

- [x] 2.1 Define the preset schema: worklet parameters (cylinders, waveguide lengths, reflection factors, ignition time, muffler) + drivetrain config (gear ratios, final drive, wheel radius, idle/redline) + channel gains
- [x] 2.2 Tune `city-inline-4` as the reference preset
- [x] 2.3 Tune `tiny-inline-2` (high idle, buzzy, short pipes)
- [x] 2.4 Tune `muscle-v8` (8 cylinders, low idle, long exhaust, low action muffler)

## 3. Controller

- [x] 3.1 Implement `EngineAudioController({audioContext, preset, ...})` composing preset, drivetrain model, and `ProceduralEngineAudio`
- [x] 3.2 Implement `update(state, deltaSeconds)` translating `{speedMps, throttle, braking, airborne}` into smoothed rpm/throttle parameter updates
- [x] 3.3 Expose preset switching at runtime via the worklet's existing `updateParameters` message port

## 4. Verification

- [x] 4.1 Scripted acceleration 0→30 m/s: RPM trace shows sawtooth gear shifts, never below idle or above redline
- [x] 4.2 Listen test: the three presets are clearly distinguishable at the same driving profile
