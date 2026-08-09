# engine-audio-api Specification

## Purpose
TBD - created by archiving change standalone-engine-audio-api. Update Purpose after archive.
## Requirements
### Requirement: Three.js-free procedural engine core

The engine sound core SHALL be usable with only the Web Audio API — constructing, controlling, and disposing it SHALL NOT require Three.js or any Three.js audio internals.

#### Scenario: Core runs without Three.js

- **WHEN** `ProceduralEngineAudio` is initialized with a plain `AudioContext` in an environment without Three.js
- **THEN** it produces engine sound on its output node and responds to `setRpm`/`setThrottle`/`setMasterGain`

### Requirement: Explicit audio lifecycle

The engine audio SHALL expose `initialize`, `start`, `stop`, and `dispose`; `dispose` SHALL disconnect all created nodes so repeated create/dispose cycles do not accumulate worklets or connections.

#### Scenario: Re-entering the game mode

- **WHEN** a host initializes, starts, stops, and disposes the engine audio, then repeats the cycle
- **THEN** only the nodes of the current instance are connected to the destination
- **AND** no audio from the previous instance is audible

### Requirement: Silent fallback on worklet failure

If AudioWorklet module loading or node construction fails, the API SHALL return a silent implementation with the same interface instead of throwing to the host.

#### Scenario: Worklet unavailable

- **WHEN** `audioWorklet.addModule` rejects (missing file, unsupported browser)
- **THEN** the host receives a no-op engine audio object and continues without an exception
- **AND** a warning is logged

### Requirement: Three.js adapter uses public APIs

The Three.js integration SHALL be a separate adapter that consumes the host application's Three.js instance and uses only public APIs — it SHALL NOT vendor Three.js or mutate `PositionalAudio` internals (`hasPlaybackControl`, `sourceType`, `source`).

#### Scenario: Host-supplied Three.js

- **WHEN** an application using its own Three.js dependency constructs `ThreeEngineAudioSource` with its listener and a vehicle `Object3D`
- **THEN** engine sound is spatialized at the vehicle's world position with distance attenuation

### Requirement: Doppler is opt-in per source

Delay-line Doppler processing SHALL be configurable per audio source and disabled by default, while distance attenuation and stereo positioning remain active in both modes.

#### Scenario: Chase camera

- **WHEN** the listener follows directly behind the tracked vehicle with Doppler disabled
- **THEN** no delay-based pitch modulation is applied to the engine sound

#### Scenario: Stationary camera

- **WHEN** Doppler is enabled and the vehicle passes a stationary listener
- **THEN** the perceived pitch shifts according to the changing listener distance

