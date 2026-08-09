# Add drivetrain model and engine presets

## Why

The generator consumes RPM; it does not compute RPM from vehicle motion. A game feeding raw speed into RPM sounds like a continuously variable lawnmower — gear changes are what make it read as an engine. Separately, every consumer today must hand-tune ~14 low-level waveguide parameters; the driving mode use case needs recognizable vehicle characters ("small city car", "muscle V8") selectable by name, exaggerated for fun rather than tuned for realism.

## What Changes

- Add a drivetrain audio model (`drivetrain-audio-model`) that maps `{speedMps, throttle, brake}` to `{rpm, gear}` each frame: wheel RPM from wheel radius, gear ratios + final drive, automatic up/down shifts with hysteresis, idle RPM floor, and RPM interpolation during shifts.
- Add named engine presets mapping to full worklet parameter sets plus drivetrain config (gear ratios, idle/redline): initial set `tiny-inline-2`, `city-inline-4`, `muscle-v8`, with the preset table designed for later additions (`sport-inline-6`, `truck-v8`, `tractor`, `fantasy-racer`).
- Add a high-level `EngineAudioController` that composes preset + drivetrain + `ProceduralEngineAudio`: `update(state, deltaSeconds)` with `state = {speedMps, throttle, braking, airborne}`.

## Impact

- Affected specs: `drivetrain-audio` (new capability spec)
- Affected code: new modules (`drivetrain-audio-model`, `engine-presets`, `EngineAudioController`); no changes to the DSP worklet
- Depends on: `standalone-engine-audio-api` (controller wraps `ProceduralEngineAudio`)
