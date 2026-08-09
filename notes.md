For the neighbouring project brick-now, we are creating a Test Drive mode, which is a game made in three.js where the user/player can drive his build LEGO vehicle in various game world filled with lego elements.

The vehicles demand proper engine sound, and we found a good candidate repository.
However, when we analyzed it, we saw that it was outdated (last updated 4 years ago) and had several flaws. I want you to read all the notes below


* We need to improve and correct the code and its logic according to the suggestions in this note
* We need to create tests/simulators to test drive the sound with various engine types and speeds.
* We need to prepare this module for usage together with the latest three.js and as an imported module for the Test Drive game mode of the neighbouring brick-now repo.



https://github.com/Antonio-R1/engine-sound-generator?utm_source=chatgpt.com, it was last update 4 years ago, but it can still be useful for the test drive mode of Brick Now!
Worked for 48s

Yes—this is genuinely useful for BrickNow. After reading the actual implementation, I would revise my earlier recommendation: for a playful LEGO Test Drive mode, procedural synthesis may be a better fit than recorded engine loops.

It is not production-ready as-is, but it contains a surprisingly substantial engine model that we can extract and modernize.

What it actually does

This is not merely an oscillator whose pitch follows RPM. The processor models parts of an internal-combustion engine acoustically:

Individual cylinders
Four-stroke combustion timing
Intake and exhaust valves
Piston movement
Fuel ignition impulses
Intake noise
Cylinder and exhaust waveguides
Exhaust extractor and straight pipe
A multi-element muffler
Exhaust outlet
Separate intake, engine-block and exhaust outputs
RPM and throttle parameters
Positional sound through Three.js
Doppler effect based on distance changes

The design is based on the 2015 paper “Physically informed car engine sound synthesis for virtual and augmented environments.” The repository provides both JavaScript AudioWorklet and C++/WebAssembly implementations. Repository README

The important audio graph is essentially:

That is considerably more advanced than I expected.

Why it fits BrickNow

BrickNow doesn’t need Gran Turismo-level realism. Test Drive needs:

Immediate engine response
RPM rising when accelerating
Engine pitch and character changing dynamically
No large audio assets
Different sounds for different LEGO vehicles
Spatial sound as the model drives around
Something amusing and satisfying

This generator fits that very well.

Procedural synthesis also gives us vehicle presets without needing recordings:

type EnginePreset =
  | "tiny-inline-2"
  | "city-inline-4"
  | "sport-inline-6"
  | "muscle-v8"
  | "truck-v8"
  | "tractor"
  | "fantasy-racer";

We can exaggerate the parameters. A LEGO muscle car doesn’t need to sound like a precisely identified real engine—it needs to sound recognizably big, throaty and fun.

What is reusable

The core concepts and much of the DSP code are reusable:

Cylinder
DelayLine
Waveguide
Muffler
The four-stroke phase model
Three separate output channels
AudioWorkletProcessor
RPM automation
MIT license

The repository is explicitly MIT licensed, so BrickNow may copy, modify and distribute it, provided the copyright and license notice are retained.

I would preserve the DSP implementation as an attributed derivative:

/**
 * Derived from Antonio-R1/engine-sound-generator.
 * Copyright (c) 2021-2022 Antonio-R1.
 * Licensed under the MIT License.
 */
What should not be copied directly

The Three.js wrapper should be rewritten.

It imports a vendored copy of Three.js directly:

import * as THREE from '../three_js/build/three.module.js';

BrickNow must instead use its existing Three.js dependency. More importantly, the wrapper depends on Three.js audio internals and manually changes fields such as:

this.hasPlaybackControl = false;
this.sourceType = "audioNode";
this.source = this.delayNode;

That is brittle across Three.js versions. The current audio integration should be built with public APIs—or preferably with an independent Web Audio graph connected to the active Three.js listener.

I would keep the procedural engine independent:

class ProceduralEngineAudio {
  readonly input: GainNode;

  async initialize(context: AudioContext): Promise<void>;
  setRpm(rpm: number): void;
  setThrottle(throttle: number): void;
  setMasterGain(gain: number): void;
  dispose(): void;
}

Then add a BrickNow-specific adapter:

class ThreeEngineAudioSource {
  constructor(
    engine: ProceduralEngineAudio,
    listener: THREE.AudioListener,
    vehicle: THREE.Object3D,
  );
}

That separation also makes the DSP testable without Three.js.

Problems in the existing implementation

There are several real issues that need fixing.

1. Throttle currently does nothing

The worklet declares and reads throttle:

this.throttle =
  parameters["throttle"].length > 1
    ? parameters["throttle"][i]
    : parameters["throttle"][0];

But it is never subsequently used in _updateSample().

That is probably the largest functional omission. RPM changes the engine frequency, but throttle/load does not influence ignition strength, intake noise or exhaust amplitude.

For BrickNow, I would use throttle to affect:

Combustion impulse amplitude
Intake noise amplitude
Exhaust amplitude
Low-pass cutoff
A subtle distortion/saturation stage

For example:

const load = 0.15 + throttle * 0.85;

combustionAmplitude *= load;
intakeNoise *= 0.2 + throttle * 0.8;
exhaustAmplitude *= 0.35 + throttle * 0.65;
2. A hard-coded 44.1 kHz sample rate

The low-pass filter uses:

const SAMPLING_RATE = 44100;

But browsers commonly run Web Audio at 48 kHz. Elsewhere the implementation correctly uses the worklet’s global sampleRate.

This should become:

class LowpassFilter {
  constructor(
    frequency: number,
    private readonly sampleRate: number,
  ) {
    this.setFrequency(frequency);
  }
}

Otherwise filter frequencies and therefore the generated timbre vary incorrectly between devices.

3. RPM updates need smoothing

Setting this every render frame:

rpmParam.value = rpm;

can produce abrupt transitions. Use Web Audio parameter automation:

rpm.cancelScheduledValues(context.currentTime);
rpm.setTargetAtTime(targetRpm, context.currentTime, 0.04);

throttle.cancelScheduledValues(context.currentTime);
throttle.setTargetAtTime(targetThrottle, context.currentTime, 0.025);

Better still, let the worklet apply a configurable slew rate so the engine has inertia.

4. No engine/drivetrain model

The generator consumes RPM; it does not calculate RPM from vehicle motion.

BrickNow still needs a small drivetrain state machine:

interface DrivetrainState {
  speedMps: number;
  rpm: number;
  throttle: number;
  brake: number;
  gear: number;
}

A simplified arcade model is sufficient:

const wheelRpm =
  speedMps / (2 * Math.PI * wheelRadiusMeters) * 60;

const targetRpm =
  Math.max(idleRpm, wheelRpm * gearRatios[gear] * finalDriveRatio);

Gear changes are important. Without them, it will sound like a continuously variable lawnmower regardless of how good the synthesizer is.

5. Audio lifecycle is incomplete

Modern browsers require the audio context to be resumed from a user gesture. Test Drive’s start button is the perfect place:

await audioContext.resume();
await engineAudio.initialize(audioContext);
engineAudio.start();

We also need explicit cleanup when leaving Test Drive:

engineAudio.stop();
engineAudio.dispose();

Otherwise revisiting Test Drive can leave duplicate worklets or connected nodes.

6. Error handling is missing

Worklet loading only handles success:

audioWorklet.addModule(path).then(...);

BrickNow needs:

try {
  await context.audioWorklet.addModule(workletUrl);
} catch (error) {
  logger.warn("Procedural engine audio unavailable", { error });
  return new SilentEngineAudio();
}

Sound must never prevent Test Drive from starting.

7. The Doppler implementation is questionable for the player’s car

The repository models Doppler by changing a delay according to listener distance. That is interesting for an externally observed vehicle.

But if the Test Drive camera follows directly behind the player’s car, aggressive Doppler processing may create strange pitch modulation. The engine and listener have nearly the same motion.

I would:

Disable Doppler for close chase cameras.
Enable it for stationary/cinematic cameras.
Keep distance attenuation and stereo positioning in both modes.
8. No packaging or automated tests

The project has:

No npm package
No TypeScript
No bundler configuration
No automated tests
No releases
No compatibility matrix
Vendored Three.js
Generated Wasm build complexity

The repository currently shows only 17 commits, no releases and no published packages. GitHub repository

This is reference/source code, not a dependency BrickNow should install.

JavaScript or Wasm?

Start with the JavaScript AudioWorklet.

Although the repository says the Wasm port reduces glitches, using it immediately introduces:

Emscripten-generated glue
Wasm asset deployment
Vite URL handling
More complicated debugging
Cross-origin and MIME-type considerations
A less convenient TypeScript development loop

The audio work already runs off the main thread inside an AudioWorklet. Test it first.

Recommended progression:

Port the JavaScript worklet.
Profile on desktop and mobile.
Listen for underruns/glitches.
Optimize allocations and per-sample loops.
Port only the DSP core to Wasm if profiling justifies it.

The existing worklet does no obvious per-sample heap allocation, which is good. Four or eight cylinders at one audio stream should probably be manageable on modern devices.

Recommended BrickNow architecture
test-drive/
├── audio/
│   ├── ProceduralEngineAudio.ts
│   ├── EngineAudioController.ts
│   ├── engine-presets.ts
│   ├── engine-sound.worklet.ts
│   ├── drivetrain-audio-model.ts
│   └── LICENSE.engine-sound-generator

Public API:

export interface VehicleAudioState {
  speedMps: number;
  throttle: number;
  braking: boolean;
  airborne: boolean;
}

export interface EngineAudio {
  initialize(): Promise<void>;
  start(): void;
  update(state: VehicleAudioState, deltaSeconds: number): void;
  stop(): void;
  dispose(): void;
}

Usage:

const engineAudio = new EngineAudioController({
  audioContext: listener.context,
  listener,
  vehicleObject,
  preset: "city-inline-4",
});

await engineAudio.initialize();
engineAudio.start();

function updateTestDrive(dt: number) {
  engineAudio.update(
    {
      speedMps: vehicle.speed,
      throttle: controls.acceleration,
      braking: controls.braking,
      airborne: vehicle.airborne,
    },
    dt,
  );
}
Suggested scope for the first implementation

Keep v1 deliberately small:

Port JavaScript worklet to TypeScript-compatible source.
Remove all vendored Three.js dependencies.
Add one four-cylinder preset.
Connect RPM to Test Drive speed and throttle.
Add automatic gears.
Implement throttle/load properly.
Add RPM smoothing.
Add master mute/volume.
Attach sound position to the vehicle.
Clean up audio when exiting Test Drive.
Fall back silently when AudioWorklet is unavailable.
Test Chrome, Safari and Firefox.
Retain the upstream MIT notice.

Then add character:

Tiny two-cylinder engine
Inline-four
V8-like preset
Electric motor/gear whine
Gearshift transient
Tire scrub
Landing impact
Collision sounds
Wind noise
Verdict

Fork the idea, not the project.

I would absolutely use this for BrickNow Test Drive, but as an attributed DSP source incorporated into a new BrickNow-native TypeScript audio module—not as a Git submodule or direct runtime dependency.

For this use case I’d rate it:

Area	Assessment
Core synthesis idea	Excellent
BrickNow suitability	High
Current integration code	Replace
DSP code reuse	Good, after fixes
Sound realism	Unknown until tested
Licensing	Excellent
Maintenance risk	Manageable because we own the port
First-version effort	Moderate

The age of the repository is not the primary concern. AudioWorklet, Web Audio and the underlying acoustic model are still valid. The real concerns are the unfinished throttle model, fixed sample rate, old Three.js coupling, missing drivetrain logic and lack of production packaging. Those are all very fixable.