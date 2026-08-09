# drivetrain-audio Specification

## Purpose
TBD - created by archiving change add-drivetrain-and-presets. Update Purpose after archive.
## Requirements
### Requirement: RPM derived from vehicle motion

The drivetrain model SHALL compute engine RPM from vehicle speed via wheel radius, per-gear ratios, and a final drive ratio, clamped between idle RPM and redline.

#### Scenario: Constant speed maps to stable RPM

- **WHEN** the vehicle holds a constant speed in a fixed gear
- **THEN** the computed RPM is `wheelRpm · gearRatio · finalDrive`, at least idle RPM and at most redline

#### Scenario: Standstill idles

- **WHEN** vehicle speed is 0
- **THEN** the engine RPM equals the preset's idle RPM

### Requirement: Automatic gear shifts with hysteresis

The drivetrain SHALL shift gears automatically as speed changes, using hysteresis so RPM traces show distinct shift events and gears do not oscillate at a threshold speed.

#### Scenario: Acceleration produces shift pattern

- **WHEN** the vehicle accelerates steadily from 0 to top speed
- **THEN** the RPM trace rises and drops at each upshift (sawtooth), never monotonically tracking speed across the whole range

#### Scenario: No hunting at threshold

- **WHEN** the vehicle holds a speed exactly at a shift threshold
- **THEN** the selected gear remains stable

### Requirement: Named engine presets

The module SHALL provide named presets that fully determine worklet parameters and drivetrain configuration, including at least `tiny-inline-2`, `city-inline-4`, and `muscle-v8`.

#### Scenario: Preset selection

- **WHEN** a controller is created with `preset: "muscle-v8"`
- **THEN** the worklet is configured with that preset's cylinder count and exhaust parameters without the host supplying low-level values

#### Scenario: Presets are audibly distinct

- **WHEN** the same driving profile is played through two different presets
- **THEN** the rendered outputs differ in firing frequency and spectral character

### Requirement: Frame-driven controller API

`EngineAudioController.update(state, deltaSeconds)` SHALL accept `{speedMps, throttle, braking, airborne}` and drive the synthesis parameters, applying smoothing so per-frame updates produce no discontinuities.

#### Scenario: Game loop integration

- **WHEN** the host calls `update` once per render frame with current vehicle state
- **THEN** rpm and throttle parameters follow the state with the configured inertia and no audible stepping

