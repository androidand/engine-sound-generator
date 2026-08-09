# Tasks

## 1. Sample-rate correctness

- [x] 1.1 Pass the AudioWorklet global `sampleRate` into `LowpassFilter` (constructor parameter) and derive `alpha` from it; delete the `SAMPLING_RATE`/`SAMPLING_RATE_INVERSE` constants
- [x] 1.2 Audit the worklet for any other 44100 assumptions (delay-line lengths are in samples by design — document that in code comments where lengths are consumed)

## 2. Throttle / engine-load model

- [x] 2.1 Map throttle to a load factor with an idle floor (`load = 0.15 + throttle * 0.85`)
- [x] 2.2 Scale combustion impulse amplitude (`fuelIgnition` contribution in `Cylinder.update`) by load
- [x] 2.3 Scale intake noise amplitude by `0.2 + throttle * 0.8`
- [x] 2.4 Scale exhaust/outlet amplitude by `0.35 + throttle * 0.65`
- [x] 2.5 Verify at fixed RPM that throttle 0 → 1 produces an audible loudness/character ramp in all three output channels

## 3. Parameter smoothing

- [x] 3.1 Add an internal slew-rate limiter for RPM in the worklet (configurable via processorOptions, sensible default)
- [x] 3.2 Add the same smoothing for throttle with a faster time constant
- [x] 3.3 Update README usage example to use `setTargetAtTime` instead of direct `.value` assignment

## 4. Verification

- [x] 4.1 Manual listen test in `sounds_worklet.htm` at 44.1 kHz and 48 kHz contexts confirming identical timbre
- [x] 4.2 Offline-render smoke check: RPM sweep 800→6000 with throttle steps produces no NaN/Inf and no discontinuity clicks
