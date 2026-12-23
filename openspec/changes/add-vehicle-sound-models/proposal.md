# Add vehicle sound models

## Why

All cars sounded alike and nothing else had a sound. Rendering the shipped
worklet offline the way a game drives it showed why:

| Finding | Effect |
|---|---|
| Presets send `cylinders`, the processor read `cylinderCount` | Two, eight and twelve cylinders all ran as four. Presets differed by 0.8 to 2.4 dB per third-octave band. |
| `throttle` was read and never used | Idle and full throttle at the same rpm were identical samples. |
| The crank jitter had a non-zero mean, multiplied by the cylinder index | Cylinders fired at the wrong angles: an inline-4 peaked at order 1.5 instead of 2. |
| The wave returning from the shared pipe entered every cylinder at full strength | With a real twelve cylinders the output grew without limit (to about 10^8). The first bug hid this one. |
| `DrivetrainAudioModel` took the minimum of the old and new rpm | Its rpm could never rise. |

A waveguide per cylinder is also the wrong model for rotors, jets and motors,
and it costs 1.2 % of a core for four cylinders and 3.4 % for twelve.

## What Changes

- A second processor, `vehicle-sound-processor`, in the same worklet file. A
  voice is a powertrain plus layers: combustion, turbo, tones, propeller, rotor,
  jet, water, space drive and air.
- `VehicleSound` and `createVehicleSound`: the same controls and lifecycle for
  every vehicle.
- `VehicleSoundSettings`: a versioned JSON object with a preset and overrides,
  with a parser that never throws.
- 21 presets.
- The five faults above are fixed in the original engine, whose API is unchanged.
- Offline tests, measurement scripts and a listening bench.

## Impact

Additive for hosts. Hosts that update the package hear the original presets
change: cylinder counts are now real and the throttle works. Level at full
throttle also shifts by preset, so check the gain when updating.
