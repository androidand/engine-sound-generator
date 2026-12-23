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
| inline4 | 5985 | 2 (72%), 4 (14%), 8 (7%) | 344 Hz | 0.03 | -17.2 dB | 0.39 | 16.0 dB louder, spectrum 7.7 dB |
| hotHatch | 5693 | 2 (85%), 6 (6%), 4 (6%) | 550 Hz | 0.04 | -15.8 dB | 0.42 | 11.1 dB louder, spectrum 13.2 dB |
| twin | 4467 | 8 (18%), 5 (16%), 2 (15%) | 518 Hz | 0.20 | -17.0 dB | 0.81 | 14.8 dB louder, spectrum 6.6 dB |
| v6 | 5530 | 3 (73%), 6 (11%), 4.5 (5%) | 396 Hz | 0.04 | -17.3 dB | 0.37 | 16.9 dB louder, spectrum 7.2 dB |
| v8 | 5457 | 4 (55%), 1.5 (16%), 8 (10%) | 422 Hz | 0.07 | -16.8 dB | 0.39 | 11.9 dB louder, spectrum 9.4 dB |
| v12 | 6831 | 6 (80%), 12 (12%), 18 (3%) | 918 Hz | 0.04 | -19.6 dB | 0.26 | 19.7 dB louder, spectrum 7.7 dB |
| flat6 | 6669 | 3 (71%), 6 (13%), 9 (6%) | 594 Hz | 0.06 | -16.4 dB | 0.46 | 16.8 dB louder, spectrum 4.6 dB |
| dieselCar | 3741 | 4 (65%), 2 (24%), 6 (4%) | 463 Hz | 0.08 | -15.6 dB | 0.56 | 12.4 dB louder, spectrum 8.6 dB |
| electric | 8400 | 2 (47%), 8 (42%), 12 (8%) | 853 Hz | 0.02 | -17.3 dB | 0.28 | 7.6 dB louder, spectrum 6.7 dB |
| raceCar | 11970 | 5 (77%), 10 (13%), 15 (6%) | 1633 Hz | 0.04 | -16.8 dB | 0.28 | 9.5 dB louder, spectrum 12.4 dB |
| stockCar | 6849 | 4 (77%), 8 (5%), 12 (4%) | 640 Hz | 0.06 | -17.3 dB | 0.24 | 7.5 dB louder, spectrum 9.4 dB |
| truck | 1963 | 3 (48%), 9 (27%), 6 (21%) | 482 Hz | 0.05 | -14.6 dB | 0.55 | 12.8 dB louder, spectrum 8.1 dB |
| motorcycleVTwin | 4753 | 2.5 (49%), 1 (32%), 2 (6%) | 212 Hz | 0.14 | -17.2 dB | 0.42 | 7.7 dB louder, spectrum 8.2 dB |
| sportBike | 10979 | 4 (74%), 2 (14%), 6 (7%) | 834 Hz | 0.05 | -15.9 dB | 0.40 | 12.5 dB louder, spectrum 14.7 dB |
| propPlane | 2700 | 6 (35%), 3 (27%), 2 (9%) | 414 Hz | 0.17 | -17.2 dB | 0.61 | 7.8 dB louder, spectrum 4.7 dB |
| helicopter | 389 | 6 (7%), 6.5 (7%), 5.5 (7%) | 194 Hz | 0.77 | -20.9 dB | 0.88 | 3.3 dB louder, spectrum 2.3 dB |
| jet | 9600 | 0.5 (20%), 15 (9%), 1 (6%) | 2727 Hz | 0.11 | -17.8 dB | 0.41 | 5.7 dB louder, spectrum 2.6 dB |
| airliner | 3828 | 21.5 (45%), 22 (23%), 21 (6%) | 1889 Hz | 0.06 | -17.9 dB | 0.35 | 0.6 dB louder, spectrum 4.6 dB |
| speedboat | 5328 | 3 (63%), 6 (23%), 9 (6%) | 510 Hz | 0.07 | -18.2 dB | 0.38 | 14.6 dB louder, spectrum 7.8 dB |
| ship | 489 | 8 (29%), 7.5 (29%), 8.5 (20%) | 87 Hz | 0.18 | -17.2 dB | 0.71 | 11.3 dB louder, spectrum 5.1 dB |
| spaceship | 10500 | 0.5 (48%), 1 (19%), 2 (12%) | 543 Hz | 0.14 | -17.5 dB | 0.49 | 2.7 dB louder, spectrum 4.8 dB |

### Difference between presets

RMS difference of third-octave spectra. The original presets differed by 0.8 to 2.4 dB.

```text
inline4          hotHatch 5.0  v12 9.5  sportBike 10.2
hotHatch         inline4 5.0  v12 9.5  sportBike 10.8
twin             motorcycleVTwin 8.3  flat6 8.7  stockCar 9.2
v6               speedboat 5.4  dieselCar 5.5  v8 7.7
v8               v6 7.7  speedboat 8.5  dieselCar 9.4
v12              flat6 6.6  raceCar 7.6  hotHatch 9.5
flat6            v12 6.6  stockCar 6.7  speedboat 8.2
dieselCar        v6 5.5  speedboat 7.1  v8 9.4
electric         speedboat 10.4  v6 10.5  flat6 11.0
raceCar          v12 7.6  sportBike 8.7  flat6 9.2
stockCar         flat6 6.7  speedboat 7.5  twin 9.2
truck            propPlane 11.1  ship 11.4  motorcycleVTwin 11.5
motorcycleVTwin  twin 8.3  propPlane 10.4  speedboat 10.6
sportBike        raceCar 8.7  v12 9.6  inline4 10.2
propPlane        speedboat 7.7  twin 9.4  motorcycleVTwin 10.4
helicopter       jet 10.3  airliner 10.7  ship 12.2
jet              airliner 6.4  helicopter 10.3  stockCar 13.2
airliner         jet 6.4  stockCar 9.3  speedboat 10.2
speedboat        v6 5.4  dieselCar 7.1  stockCar 7.5
ship             truck 11.4  helicopter 12.2  stockCar 12.6
spaceship        twin 12.9  flat6 13.6  v12 14.3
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
