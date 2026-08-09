# test-drive-audio Spec Delta

## ADDED Requirements

### Requirement: Engine audio initializes on Test Drive start

When the user starts Test Drive mode, the engine sound system SHALL initialize and begin producing sound.

#### Scenario: Start Test Drive with engine sound

- **WHEN** the user clicks "Start Test Drive" button
- **AND** an AudioContext is created and resumed from the user gesture
- **AND** the EngineAudioManager is initialized with the vehicle's Object3D
- **THEN** the engine sound plays immediately
- **AND** the sound matches the vehicle's engine preset

#### Scenario: AudioContext requires user gesture

- **WHEN** the browser requires a user gesture to resume AudioContext
- **AND** the user clicks "Start Test Drive"
- **THEN** the AudioContext resumes and engine sound starts
- **AND** no error is shown to the user

### Requirement: Engine sound responds to vehicle controls

The engine sound SHALL respond to acceleration, braking, and vehicle speed in real time.

#### Scenario: Acceleration increases RPM and loudness

- **WHEN** the user presses the acceleration pedal
- **AND** vehicle speed increases
- **THEN** engine RPM rises smoothly
- **AND** engine loudness increases proportionally to throttle

#### Scenario: Gear shifts are audible

- **WHEN** the vehicle accelerates through shift points
- **THEN** the engine RPM drops audibly (gear up) or jumps (gear down)
- **AND** the shift is smooth (no clicks or pops)

#### Scenario: Braking produces engine braking sound

- **WHEN** the user presses the brake pedal
- **AND** the vehicle is moving
- **THEN** the engine sound reflects engine braking (throttle cut)

#### Scenario: Airborne free-revving

- **WHEN** the vehicle becomes airborne
- **THEN** the engine free-revs toward throttle-demanded RPM
- **AND** gear constraints are removed

### Requirement: Engine sound is spatially positioned

The engine sound SHALL be positioned at the vehicle's location in 3D space.

#### Scenario: Chase camera positional audio

- **WHEN** the camera follows behind the vehicle (chase camera)
- **THEN** the engine sound is positioned at the vehicle
- **AND** Doppler effect is disabled (listener moves with vehicle)
- **AND** distance attenuation and stereo panning are active

#### Scenario: Stationary camera Doppler effect

- **WHEN** the camera is stationary and the vehicle moves away
- **THEN** the Doppler effect produces a realistic pitch shift
- **AND** the sound becomes quieter as the vehicle moves away

### Requirement: Different vehicles have different engine sounds

Each vehicle type SHALL have a distinct engine character based on its preset.

#### Scenario: Small car has buzzy two-cylinder sound

- **WHEN** the user drives a small car (e.g., Smart Car)
- **THEN** the engine sound has a buzzy, high-RPM character
- **AND** the idle is higher than standard cars

#### Scenario: Standard car has smooth four-cylinder sound

- **WHEN** the user drives a standard car (e.g., Ford Focus)
- **THEN** the engine sound has a smooth, balanced character
- **AND** the idle is moderate (~700 RPM)

#### Scenario: Muscle car has throaty V8 sound

- **WHEN** the user drives a muscle car (e.g., Challenger)
- **THEN** the engine sound has a low, rumbling character
- **AND** the idle is lower than standard cars (~650 RPM)

### Requirement: Engine audio cleans up on exit

When the user exits Test Drive mode, all audio resources SHALL be released.

#### Scenario: Exit Test Drive cleans up audio

- **WHEN** the user clicks "Exit Test Drive" or navigates away
- **THEN** the EngineAudioManager disposes all audio nodes
- **AND** the AudioWorklet is unloaded
- **AND** no memory leaks occur

#### Scenario: Re-entering Test Drive creates fresh audio

- **WHEN** the user exits and then re-enters Test Drive
- **THEN** a new EngineAudioManager is created
- **AND** the previous audio resources are fully cleaned up
- **AND** the context node count remains stable

### Requirement: Engine audio fails silently

If the AudioWorklet fails to load, Test Drive SHALL continue without sound.

#### Scenario: Worklet loading failure

- **WHEN** the AudioWorklet fails to load (network error, MIME type mismatch)
- **AND** the error is caught by the SilentEngineAudio fallback
- **THEN** Test Drive continues normally without engine sound
- **AND** a warning is logged for debugging

#### Scenario: AudioContext creation failure

- **WHEN** the browser does not support AudioContext
- **THEN** Test Drive continues without engine sound
- **AND** no error is shown to the user

### Requirement: Engine presets are configurable

Engine presets SHALL be mappable to vehicle types and configurable per-vehicle.

#### Scenario: Preset mapping by vehicle type

- **WHEN** a vehicle is configured with a type (e.g., "muscle-car")
- **THEN** the corresponding engine preset is selected automatically
- **AND** the preset can be overridden manually if needed

#### Scenario: Custom preset parameters

- **WHEN** a vehicle designer specifies custom engine parameters
- **THEN** the engine sound generator accepts the custom preset
- **AND** the parameters affect cylinders, waveguide lengths, reflection factors, etc.

## IMPACT

- **New files in brick-now**: `src/test-drive/audio/EngineAudioManager.ts`, `src/test-drive/audio/engine-presets.ts`, `src/test-drive/audio/useEngineAudio.ts`
- **Modified files in brick-now**: `src/test-drive/TestDriveScene.tsx`, `src/test-drive/VehicleController.ts`
- **New dependency**: `engine-sound-generator` in brick-now `package.json`
- **Three.js version**: Must be `>=0.158.0` (compatible with engine-sound-generator peer dependency)
