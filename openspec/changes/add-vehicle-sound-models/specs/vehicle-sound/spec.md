## ADDED Requirements

### Requirement: One control interface for every vehicle

The module SHALL drive every vehicle sound with the same optional controls (throttle, speed, airborne, climb, brake, reverse, rpm, gear, load, doppler) and SHALL derive rpm, gear and load itself when the host does not give them.

#### Scenario: Host without an engine simulation

- **WHEN** the host only sends throttle and speed
- **THEN** a car shifts through its gears, an electric car follows its speed and a jet spools up and down with lag

#### Scenario: Host with an engine simulation

- **WHEN** the host sends rpm and gear
- **THEN** the pitch follows that rpm and a gear change is heard as a short load dip

### Requirement: Distinct synthesis per kind of vehicle

Each preset SHALL be measurably distinct from every other preset, and its pitch SHALL follow the shaft speed at the order its source has: firings, blades, fan blades or motor poles.

#### Scenario: Presets compared at full power

- **WHEN** any two presets are rendered at full power
- **THEN** their third-octave spectra differ by more than 4 dB RMS

### Requirement: Safe output

The output SHALL stay finite and below full scale for any input, and SHALL not click when controls jump, settings change, the sound is muted or it is disposed.

#### Scenario: Nonsense input

- **WHEN** controls hold NaN, infinities or values far out of range
- **THEN** the output stays finite and below full scale

### Requirement: Serialisable settings

Settings SHALL be a versioned JSON object holding a preset and optional overrides. Parsing SHALL never throw; it SHALL clamp numbers, drop unknown fields and report each correction.

#### Scenario: Unknown preset

- **WHEN** settings name a preset this version does not know
- **THEN** parsing returns the default preset and an issue for the field `preset`

### Requirement: Cheap voices

Synthesis SHALL run on the audio thread only, a muted voice SHALL do no synthesis, and a reduced voice SHALL be available for distant vehicles.

#### Scenario: Muted

- **WHEN** a sound is muted and has faded out
- **THEN** the processor renders silence without running its layers
