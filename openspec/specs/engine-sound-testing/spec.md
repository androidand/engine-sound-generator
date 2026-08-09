# engine-sound-testing Specification

## Purpose
TBD - created by archiving change add-engine-sound-test-harness. Update Purpose after archive.
## Requirements
### Requirement: DSP core runs outside the AudioWorklet

The DSP core (filters, delay lines, waveguides, cylinders, muffler, per-sample update) SHALL be importable and executable in plain Node.js with an injected sample rate, without AudioWorklet globals.

#### Scenario: Offline render in Node

- **WHEN** the offline renderer runs a scripted rpm/throttle timeline at 48000 Hz in Node.js
- **THEN** it returns intake, engine-block, and outlet buffers without requiring a browser

### Requirement: Automated stability and correctness tests

The test suite SHALL verify numerical stability and acoustic correctness: no NaN/Inf, bounded amplitude, firing-frequency pitch matching rpm and cylinder count, monotonic loudness vs. throttle, and spectral equivalence across sample rates.

#### Scenario: Full-sweep stability

- **WHEN** an RPM sweep from idle to redline at varying throttle is rendered offline
- **THEN** every sample of every channel is finite and within amplitude bounds

#### Scenario: Firing frequency

- **WHEN** a steady 3000 RPM four-cylinder render is analyzed
- **THEN** the dominant low-frequency component is within tolerance of 100 Hz (3000/60 · 4/2)

### Requirement: Interactive drive simulator

A browser simulator SHALL allow test-driving the engine sound: selecting presets/engine configurations, controlling RPM and throttle manually, and playing scripted drive profiles, with level and spectral feedback.

#### Scenario: Comparing engine types

- **WHEN** the tester selects a different preset while a drive profile plays
- **THEN** the sound switches to the new engine configuration and the difference is audible and visible in the spectrogram

#### Scenario: Scripted profiles

- **WHEN** the tester starts the full-throttle sweep profile
- **THEN** rpm and throttle follow the scripted timeline without manual input

