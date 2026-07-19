# Tasks

## 1. Testable DSP core

- [x] 1.1 Split the DSP classes and per-sample update out of the AudioWorkletProcessor into a module with no worklet globals (sample rate injected)
- [x] 1.2 Keep the worklet file as a thin shell registering the processor around the core
- [x] 1.3 Add an offline renderer utility: run the core over a scripted `{rpm, throttle}` timeline at a given sample rate, returning the three channel buffers

## 2. Unit tests

- [x] 2.1 LowpassFilter: cutoff/alpha math correct at 44100 and 48000
- [x] 2.2 DelayLine and Waveguide: delay length, reflection factors, index wrap-around
- [x] 2.3 Cylinder phase functions: intake/exhaust valve windows, piston motion, ignition impulse timing over x ∈ [0,1)
- [x] 2.4 Throttle load scaling and RPM slew limiter behavior

## 3. Offline regression tests

- [x] 3.1 Stability: idle, redline, and full sweep renders contain no NaN/Inf and stay within amplitude bounds
- [x] 3.2 Pitch: FFT of steady-state render shows dominant firing frequency ≈ rpm/60 · cylinders/2 for 2, 4, and 8 cylinders
- [x] 3.3 Load: RMS of each channel increases monotonically with throttle at fixed RPM
- [x] 3.4 Sample-rate: 44.1 kHz and 48 kHz renders of the same profile match spectrally within tolerance

## 4. Interactive simulator

- [x] 4.1 Build a simulator page: preset selector, RPM + throttle sliders, master/per-channel gains
- [ ] 4.2 Add scripted drive profiles (idle, city driving, full-throttle sweep, shift pattern) with play/stop
- [ ] 4.3 Add live level meters and a simple spectrogram for the combined output
- [ ] 4.4 Verify the simulator runs in Chrome, Firefox, and Safari

## 5. CI wiring

- [x] 5.1 Add `npm test` running unit + offline regression tests headlessly
