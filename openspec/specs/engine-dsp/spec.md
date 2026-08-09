# engine-dsp Specification

## Purpose
TBD - created by archiving change fix-engine-dsp-correctness. Update Purpose after archive.
## Requirements
### Requirement: Sample-rate independent filtering

All filters in the engine sound worklet SHALL derive their coefficients from the audio context's actual sample rate (the AudioWorklet global `sampleRate`), not from a hard-coded constant.

#### Scenario: 48 kHz context produces the same timbre as 44.1 kHz

- **WHEN** the worklet runs in an AudioContext at 48000 Hz
- **THEN** low-pass cutoff frequencies match those of a 44100 Hz context within filter-design tolerance
- **AND** the rendered spectrum of a fixed RPM/throttle input is perceptually equivalent across the two rates

### Requirement: Throttle models engine load

The `throttle` AudioParam SHALL influence the synthesized sound: combustion impulse amplitude, intake noise amplitude, and exhaust amplitude SHALL each scale with throttle, retaining a non-zero idle floor at throttle 0.

#### Scenario: Throttle ramp at fixed RPM

- **WHEN** RPM is held constant and throttle ramps from 0.0 to 1.0
- **THEN** the engine-block, intake, and outlet output channels increase in amplitude monotonically
- **AND** at throttle 0.0 the engine still produces an audible idle sound

#### Scenario: Throttle at idle floor

- **WHEN** throttle is 0.0 and RPM is at idle
- **THEN** combustion amplitude is scaled by the configured idle floor (not silenced)

### Requirement: Parameter smoothing

The worklet SHALL apply slew-rate limiting to RPM (and throttle) changes so that stepwise host updates do not produce audible discontinuities.

#### Scenario: Step RPM change

- **WHEN** the host sets the rpm parameter from 1000 to 4000 in a single update
- **THEN** the internal RPM used for synthesis approaches 4000 over the configured slew time instead of jumping within one sample
- **AND** the rendered output contains no click/discontinuity artifact at the update boundary

