# Vehicle sounds

## Controls

All optional; values outside the range are clamped.

| Control | Range | Meaning |
|---|---|---|
| `throttle` | 0…1 | Pedal, thrust lever, or a helicopter's collective |
| `speed` | m/s | Drives gears, wind, tyres and water |
| `airborne` | 0…1 | Off the ground, flying, or a boat propeller out of the water |
| `climb` | -1…1 | Share of the best climb; negative while sinking |
| `brake` | 0…1 | Truck air brakes hiss when released |
| `reverse` | 0 or 1 | Reversing beeper, if the vehicle has one |
| `slip` | 0…1 | Sliding tyres squeal; under power the wheels spin and the rpm rises |
| `rpm`, `gear` | real rpm, gear from 1 | Only if the game simulates them; -1 and 0 leave it to the sound |
| `load` | 0…1 | Only if the game simulates it; -1 derives it from the throttle |
| `doppler` | 0.5…2 | Pitch factor for a passing vehicle |

## Settings

`{ version: 1, preset, overrides? }`. `parseVehicleSoundSettings` accepts anything,
returns usable settings and lists what it corrected. `OVERRIDE_LIMITS` holds the
ranges.

| Override | Effect |
|---|---|
| `cylinders`, `layout` | Firing order: `inline`, `v`, `crossplane` (V8 burble), `flat`, `vtwin`, `single` |
| `idleRpm`, `redlineRpm`, `topSpeed`, `gears` | Powertrain |
| `size` | Longer pipes and slower pulses: deeper without changing the rpm |
| `pitch`, `gain`, `brightness` | Plain adjustments |
| `turbo`, `roughness`, `pops`, `whine` | Amounts; 0 turns the part off |
| `blades` | Propeller or main rotor |
| `airBrakes`, `reverseBeep` | On or off |

## How each sound is made

| Vehicle | Sources |
|---|---|
| Piston engines | One pressure pulse per firing at its true crank angle, two exhaust banks with their own pipes, muffler, intake, optional diesel knock, turbo, afterfire and rev limiter |
| Electric | Tones at multiples of motor speed, gear whine |
| Propeller plane | Flat-six plus blade tone that sharpens with tip speed |
| Helicopter | Rotor thump and chop at blade rate, blade slap, tail rotor, turbine whine |
| Jet, airliner | Fan tone, buzz-saw at high power, exhaust roar; the fighter has an afterburner above 85 % throttle |
| Speedboat, ship | Piston engine plus wash, hull slaps, propeller churn |
| Spaceship | Invented: detuned drones, pulsing field, sweeping noise |

## Measurements

Reproduce with `npm run measure` and `node tools/measure-cost.mjs`. These say that
pitch, level, load response and differences are as intended. They do not say that
a sound is good; that takes ears.

Full throttle at 60 % of top speed. "Order" is the multiple of shaft speed.
"Flutter" is how much the level varies between 10 ms stretches.

| Preset | rpm | strongest crank orders | centroid | flutter | loudness | peak | closed vs open throttle, same rpm |
|---|---|---|---|---|---|---|---|
| inline4 | 5985 | 2 (72%), 4 (14%), 8 (7%) | 342 Hz | 0.03 | -17.3 dB | 0.40 | 16.1 dB louder, spectrum 7.5 dB |
| hotHatch | 5693 | 2 (85%), 6 (6%), 4 (6%) | 506 Hz | 0.04 | -15.7 dB | 0.42 | 11.4 dB louder, spectrum 12.9 dB |
| twin | 4467 | 8 (18%), 5 (17%), 2 (15%) | 514 Hz | 0.21 | -17.1 dB | 0.78 | 15.1 dB louder, spectrum 6.4 dB |
| v6 | 5530 | 3 (73%), 6 (11%), 4.5 (5%) | 396 Hz | 0.05 | -16.8 dB | 0.36 | 17.0 dB louder, spectrum 6.8 dB |
| v8 | 5457 | 4 (55%), 1.5 (16%), 8 (10%) | 426 Hz | 0.06 | -16.9 dB | 0.37 | 12.9 dB louder, spectrum 9.2 dB |
| v12 | 6831 | 6 (80%), 12 (12%), 18 (3%) | 913 Hz | 0.04 | -19.2 dB | 0.29 | 19.9 dB louder, spectrum 7.3 dB |
| flat6 | 6669 | 3 (71%), 6 (13%), 9 (6%) | 590 Hz | 0.06 | -16.2 dB | 0.48 | 17.0 dB louder, spectrum 4.2 dB |
| dieselCar | 3741 | 4 (65%), 2 (24%), 6 (4%) | 431 Hz | 0.08 | -15.5 dB | 0.54 | 12.4 dB louder, spectrum 8.7 dB |
| electric | 8400 | 2 (47%), 8 (42%), 12 (8%) | 854 Hz | 0.02 | -17.3 dB | 0.28 | 7.6 dB louder, spectrum 6.7 dB |
| raceCar | 11970 | 5 (77%), 10 (13%), 15 (6%) | 1625 Hz | 0.04 | -16.4 dB | 0.29 | 9.6 dB louder, spectrum 12.9 dB |
| stockCar | 6849 | 4 (77%), 8 (5%), 12 (4%) | 639 Hz | 0.06 | -16.8 dB | 0.25 | 7.6 dB louder, spectrum 9.3 dB |
| truck | 1963 | 3 (48%), 9 (27%), 6 (21%) | 437 Hz | 0.05 | -14.2 dB | 0.59 | 12.8 dB louder, spectrum 8.2 dB |
| bus | 1861 | 3 (50%), 6 (33%), 15 (6%) | 403 Hz | 0.05 | -16.8 dB | 0.48 | 13.5 dB louder, spectrum 8.4 dB |
| tractor | 1545 | 6 (27%), 1.5 (25%), 3 (20%) | 144 Hz | 0.30 | -18.9 dB | 0.51 | 11.3 dB louder, spectrum 8.2 dB |
| locomotive | 993 | 6 (51%), 5.5 (24%), 9 (5%) | 273 Hz | 0.09 | -17.1 dB | 0.42 | 12.1 dB louder, spectrum 6.3 dB |
| scooter | 8200 | 1 (24%), 4 (16%), 2 (15%) | 715 Hz | 0.58 | -17.3 dB | 0.70 | 11.7 dB louder, spectrum 5.8 dB |
| motorcycleVTwin | 4753 | 2.5 (50%), 1 (32%), 2 (6%) | 210 Hz | 0.14 | -17.2 dB | 0.42 | 7.6 dB louder, spectrum 8.1 dB |
| sportBike | 10979 | 4 (74%), 2 (14%), 6 (7%) | 832 Hz | 0.05 | -16.0 dB | 0.39 | 13.1 dB louder, spectrum 14.6 dB |
| propPlane | 2700 | 6 (35%), 3 (27%), 2 (9%) | 414 Hz | 0.17 | -17.2 dB | 0.61 | 7.8 dB louder, spectrum 4.7 dB |
| helicopter | 389 | 6 (7%), 6.5 (7%), 5.5 (7%) | 194 Hz | 0.77 | -20.9 dB | 0.88 | 3.3 dB louder, spectrum 2.3 dB |
| jet | 9600 | 0.5 (20%), 15 (9%), 1 (6%) | 2727 Hz | 0.11 | -17.8 dB | 0.41 | 5.7 dB louder, spectrum 2.6 dB |
| airliner | 3828 | 21.5 (45%), 22 (23%), 21 (6%) | 1889 Hz | 0.06 | -17.9 dB | 0.35 | 0.6 dB louder, spectrum 4.6 dB |
| speedboat | 5328 | 3 (63%), 6 (23%), 9 (6%) | 501 Hz | 0.07 | -17.9 dB | 0.39 | 14.9 dB louder, spectrum 7.8 dB |
| ship | 489 | 8 (29%), 7.5 (29%), 8.5 (19%) | 85 Hz | 0.19 | -16.9 dB | 0.73 | 11.4 dB louder, spectrum 5.1 dB |
| spaceship | 10500 | 0.5 (48%), 1 (19%), 2 (12%) | 543 Hz | 0.14 | -17.5 dB | 0.49 | 2.7 dB louder, spectrum 4.8 dB |

### Difference between presets

RMS difference of third-octave spectra. The original presets differed by 0.8 to 2.4 dB.

```text
inline4          hotHatch 4.9  v12 9.7  sportBike 10.4
hotHatch         inline4 4.9  v12 9.6  sportBike 10.9
twin             motorcycleVTwin 8.4  flat6 9.0  scooter 9.4
v6               speedboat 5.4  dieselCar 5.7  v8 7.6
v8               v6 7.6  speedboat 8.4  scooter 9.2
v12              flat6 6.7  raceCar 7.7  hotHatch 9.6
flat6            stockCar 6.6  v12 6.7  speedboat 8.3
dieselCar        v6 5.7  speedboat 7.2  scooter 9.3
electric         speedboat 10.2  v6 10.5  flat6 11.1
raceCar          v12 7.7  sportBike 8.7  flat6 9.3
stockCar         flat6 6.6  speedboat 7.6  scooter 8.6
truck            bus 7.5  locomotive 9.3  propPlane 11.2
bus              truck 7.5  locomotive 9.2  speedboat 10.1
tractor          motorcycleVTwin 8.3  helicopter 11.2  locomotive 11.6
locomotive       bus 9.2  truck 9.3  motorcycleVTwin 11.2
scooter          speedboat 6.3  propPlane 7.8  stockCar 8.6
motorcycleVTwin  tractor 8.3  twin 8.4  propPlane 10.2
sportBike        raceCar 8.7  v12 9.8  inline4 10.4
propPlane        scooter 7.8  speedboat 7.8  twin 9.6
helicopter       jet 10.3  airliner 10.7  tractor 11.2
jet              airliner 6.4  helicopter 10.3  scooter 12.4
airliner         jet 6.4  scooter 9.3  stockCar 9.4
speedboat        v6 5.4  scooter 6.3  dieselCar 7.2
ship             locomotive 11.2  truck 11.5  bus 12.0
spaceship        twin 12.9  flat6 13.7  v12 14.6
```

### Cost

Share of one core, Node 24 on an Apple silicon Mac, best of many 0.1 s stretches.

| Voice | full | traffic |
|---|---|---|
| inline4 | 0.14% | 0.10% |
| v12 | 0.16% | 0.12% |
| raceCar | 0.18% | 0.14% |
| propPlane | 0.19% | 0.16% |
| helicopter | 0.14% | 0.07% |
| jet | 0.14% | 0.06% |
| speedboat | 0.19% | 0.15% |
| spaceship | 0.13% | 0.11% |
| original engine, 4 cylinders | 1.27% | |
| original engine, 8 cylinders | 2.31% | |
| original engine, 12 cylinders | 3.38% | |
