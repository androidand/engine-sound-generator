/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 *
 * AudioWorklet processor for procedural engine sound synthesis.
 * This file must remain plain ES5-compatible JS — AudioWorklet does not
 * support ES-module imports.
 */

// ── DSP Primitives ────────────────────────────────────────────────

class LowpassFilter {
   constructor(frequency, lastValue) {
      this.frequency = frequency;
      this.lastValue = lastValue || 0.0;
      this.alpha = 2.0 * Math.PI * (1.0 / sampleRate) * frequency /
                   (2.0 * Math.PI * (1.0 / sampleRate) * frequency + 1.0);
   }
   getFilteredValue(value) {
      const filteredValue = this.lastValue + this.alpha * (value - this.lastValue);
      this.lastValue = filteredValue;
      return filteredValue;
   }
}

class Cylinder {
   constructor(opts) {
      this.index = opts.index;
      this.cylinderWaveguide = new Waveguide(10, 0.75, 0.75);
      this.intakeWaveguide = new Waveguide(opts.intakeWaveguideLength, 0.01, opts.intakeOpenReflectionFactor);
      this.exhaustWaveguide = new Waveguide(opts.exhaustWaveguideLength, opts.exhaustClosedReflectionFactor, 0.01);
      this.extractorWaveguide = new Waveguide(opts.extractorWaveguideLength, 0.01, 0.01);
      this.intakeOpenReflectionFactor = opts.intakeOpenReflectionFactor;
      this.intakeClosedReflectionFactor = opts.intakeClosedReflectionFactor;
      this.exhaustOpenReflectionFactor = opts.exhaustOpenReflectionFactor;
      this.exhaustClosedReflectionFactor = opts.exhaustClosedReflectionFactor;
      this.ignitionTime = opts.ignitionTime;
      this.intakeValve = 0;
      this.exhaustValve = 0;
      this.pistonMotion = 0;
      this.fuelIgnition = 0;
      this.currentCylinderAmplitude = 0;
      this.exhaustOutputLeft = 0;
      this.exhaustOutputRight = 0;
   }

   updateWaveguidesReflectionValues() {
      const iv = this.intakeValve;
      const ev = this.exhaustValve;
      this.intakeWaveguide.reflectionFactorRight = this.intakeOpenReflectionFactor * iv + this.intakeClosedReflectionFactor * (1.0 - iv);
      this.cylinderWaveguide.reflectionFactorLeft = this.intakeOpenReflectionFactor * iv + this.intakeClosedReflectionFactor * (1.0 - iv);
      this.exhaustWaveguide.reflectionFactorLeft = this.exhaustOpenReflectionFactor * ev + this.exhaustClosedReflectionFactor * (1.0 - ev);
      this.cylinderWaveguide.reflectionFactorRight = this.exhaustOpenReflectionFactor * ev + this.exhaustClosedReflectionFactor * (1.0 - ev);
   }

   update(intakeNoise, straightPipeOutputLeft, x, load) {
      this.exhaustValve = this._exhaustValve(x);
      this.intakeValve = this._intakeValve(x);
      this.pistonMotion = this._pistonMotion(x);
      this.fuelIgnition = this._fuelIgnition(x, this.ignitionTime);
      this.updateWaveguidesReflectionValues();

      intakeNoise = intakeNoise * this.intakeValve;
      const currentCylinderAmplitude = this.pistonMotion * 1.5 + this.fuelIgnition * 5.0 * load;

      this.currentCylinderAmplitude = currentCylinderAmplitude;
      this.exhaustOutputLeft = this.exhaustWaveguide.outputLeft;
      this.exhaustOutputRight = this.exhaustWaveguide.outputRight;
      const extractorOutputLeft = this.extractorWaveguide.outputLeft;
      const extractorOutputRight = this.extractorWaveguide.outputRight;
      const cylinderOutputLeft = this.cylinderWaveguide.outputLeft;
      const cylinderOutputRight = this.cylinderWaveguide.outputRight;
      const intakeOutputLeft = this.intakeWaveguide.outputLeft;
      const intakeOutputRight = this.intakeWaveguide.outputRight;

      this.extractorWaveguide.add(this.exhaustWaveguide.outputRight, straightPipeOutputLeft);
      this.exhaustWaveguide.add(cylinderOutputRight * (1.0 - 0 * this.exhaustWaveguide.reflectionFactorLeft), extractorOutputLeft);
      this.cylinderWaveguide.add(currentCylinderAmplitude + intakeOutputRight * (1.0 - this.intakeWaveguide.reflectionFactorRight), extractorOutputLeft * (1.0 - this.exhaustWaveguide.reflectionFactorLeft));
      this.intakeWaveguide.add(intakeNoise, cylinderOutputLeft * (1.0 - this.intakeWaveguide.reflectionFactorRight));
   }

   _exhaustValve(x) { return (x > 0.75 && x < 1.0) ? -Math.sin(4.0 * Math.PI * x) : 0; }
   _intakeValve(x) { return (x > 0 && x < 0.25) ? Math.sin(4.0 * Math.PI * x) : 0; }
   _pistonMotion(x) { return Math.cos(4.0 * Math.PI * x); }
   _fuelIgnition(x, t) { return (x > 0.0 && x < 0.5 * t) ? Math.sin(2.0 * Math.PI * (x / t)) : 0; }
}

class Muffler {
   constructor(opts) {
      this.elements = [];
      this.elementsCount = opts.elementLengths.length;
      this.elementsCountInverse = 1.0 / this.elementsCount;
      for (let i = 0; i < opts.elementLengths.length; i++) {
         this.elements[i] = new Waveguide(opts.elementLengths[i], 0.0, opts.action);
      }
      this.outputLeft = 0.0;
      this.outputRight = 0.0;
   }

   update(mufflerInput, outletValue) {
      mufflerInput = this.elementsCountInverse * mufflerInput;
      outletValue = this.elementsCountInverse * outletValue;
      this.outputLeft = 0.0;
      this.outputRight = 0.0;
      for (let i = 0; i < this.elementsCount; i++) {
         this.outputLeft += this.elements[i].outputLeft;
         this.outputRight += this.elements[i].outputRight;
         this.elements[i].add(mufflerInput, outletValue);
      }
   }
}

class DelayLine {
   constructor(length) {
      if (length < 1) throw new Error("Delay line length must be >= 1");
      this.data = new Float32Array(length);
      this.index = 0;
   }
   updateLeft(value) {
      this.data[this.index] = value;
      this.index++;
      if (this.index >= this.data.length) this.index = 0;
   }
   updateRight(value) {
      this.data[this.index] = value;
      this.index--;
      if (this.index < 0) this.index = this.data.length - 1;
   }
   getAtPosition(offset) {
      let i = this.index + offset;
      while (i < 0) i += this.data.length;
      while (i >= this.data.length) i -= this.data.length;
      return this.data[i];
   }
}

class Waveguide {
   constructor(length, reflectionFactorLeft, reflectionFactorRight) {
      this.upper = new DelayLine(length);
      this.lower = new DelayLine(length);
      this.reflectionFactorLeft = reflectionFactorLeft;
      this.reflectionFactorRight = reflectionFactorRight;
      this.maxIndex = length - 1;
      this.outputLeft = 0.0;
      this.outputRight = 0.0;
   }
   add(valueLeft, valueRight) {
      const reflectedValueLeft = this.lower.getAtPosition(0 * this.maxIndex) * this.reflectionFactorLeft;
      this.outputLeft = this.lower.getAtPosition(0 * this.maxIndex) * (1.0 - this.reflectionFactorLeft);
      const reflectedValueRight = this.upper.getAtPosition(0 * this.maxIndex) * this.reflectionFactorRight;
      this.outputRight = this.upper.getAtPosition(0 * this.maxIndex) * (1.0 - this.reflectionFactorRight);
      this.upper.updateRight(valueLeft + reflectedValueLeft);
      this.lower.updateLeft(valueRight + reflectedValueRight);
   }
}

// ── AudioWorklet Processor ────────────────────────────────────────

const GAIN_KEYS = ['intake', 'engineBlock', 'outlet', 'master'];

class EngineSoundGenerator extends AudioWorkletProcessor {
   constructor(options) {
      super();
      const opts = options.processorOptions || {};
      this.secondsPerSample = 1.0 / sampleRate;
      this.rpm = 0.0;
      this.currentRevolution = 0.0;
      this.intakeNoiseLowPassFilter = new LowpassFilter(11000.0);
      this.crankshaftLowPassFilter = new LowpassFilter(75.0);
      this.engineLowPassFilter = new LowpassFilter(125.0);
      this.sound = null;
      this.intakeSound = null;
      this.outletSound = null;
      this.updateParameters({
         cylinderCount: opts.cylinders,
         intakeWaveguideLength: opts.intakeWaveguideLength,
         exhaustWaveguideLength: opts.exhaustWaveguideLength,
         extractorWaveguideLength: opts.extractorWaveguideLength,
         intakeOpenReflectionFactor: opts.intakeOpenReflectionFactor,
         intakeClosedReflectionFactor: opts.intakeClosedReflectionFactor,
         exhaustOpenReflectionFactor: opts.exhaustOpenReflectionFactor,
         exhaustClosedReflectionFactor: opts.exhaustClosedReflectionFactor,
         ignitionTime: opts.ignitionTime,
         straightPipeWaveguideLength: opts.straightPipeWaveguideLength,
         straightPipeReflectionFactor: opts.straightPipeReflectionFactor,
         mufflerElementsLength: opts.mufflerElementsLength,
         action: opts.action,
         outletWaveguideLength: opts.outletWaveguideLength,
         outletReflectionFactor: opts.outletReflectionFactor,
      });
      this.throttle = 0.0;
      this.port.onmessage = (e) => { this.updateParameters(e.data); };
   }

   /** Partial updates keep the other values. Messages with only gains do not touch the engine. */
   updateParameters(changes) {
      const opts = { ...this.opts };
      let changed = !this.opts;
      for (const key in changes) {
         if (changes[key] === undefined || GAIN_KEYS.includes(key)) continue;
         // Presets say `cylinders`; the processor used to read only `cylinderCount`.
         opts[key === 'cylinders' ? 'cylinderCount' : key] = changes[key];
         changed = true;
      }
      if (!changed) return;
      this.opts = opts;
      const cylinderCount = opts.cylinderCount || 4;
      this.level = Math.sqrt(4 / cylinderCount);
      // The wave coming back up the shared pipe splits between the branches. Feeding
      // all of it into each one makes the loop gain grow with the cylinder count,
      // and from about ten cylinders the output explodes.
      this.returnShare = Math.min(1, 4 / cylinderCount);
      this.cylinders = [];
      this.cylindersCountInverse = 1.0 / cylinderCount;
      for (let i = 0; i < cylinderCount; i++) {
         this.cylinders.push(new Cylinder({
            index: i,
            intakeWaveguideLength: opts.intakeWaveguideLength || 120,
            exhaustWaveguideLength: opts.exhaustWaveguideLength || 130,
            extractorWaveguideLength: opts.extractorWaveguideLength || 100,
            intakeOpenReflectionFactor: opts.intakeOpenReflectionFactor || 0.01,
            intakeClosedReflectionFactor: opts.intakeClosedReflectionFactor || 0.95,
            exhaustOpenReflectionFactor: opts.exhaustOpenReflectionFactor || 0.01,
            exhaustClosedReflectionFactor: opts.exhaustClosedReflectionFactor || 0.90,
            ignitionTime: opts.ignitionTime || 0.016,
         }));
      }
      this.straightPipe = new Waveguide(
         opts.straightPipeWaveguideLength || 128,
         opts.straightPipeReflectionFactor || 0.01,
         opts.straightPipeReflectionFactor || 0.01
      );
      this.muffler = new Muffler({
         elementLengths: opts.mufflerElementsLength || [10, 15, 20, 25],
         action: opts.action || 0.12,
      });
      this.outlet = new Waveguide(
         opts.outletWaveguideLength || 5,
         opts.outletReflectionFactor || 0.01,
         opts.outletReflectionFactor || 0.01
      );
   }

   static get parameterDescriptors() {
      return [
         { name: 'throttle', defaultValue: 0.0, minValue: 0.0, maxValue: 1.0, automationRate: 'a-rate' },
         { name: 'rpm', defaultValue: 0.0, minValue: 0.0, automationRate: 'a-rate' },
      ];
   }

   _updateSample(index) {
      this.sound[index] = 0.0;
      let intakeNoise = this.intakeNoiseLowPassFilter.getFilteredValue(2.0 * Math.random() - 1.0);
      if (this.rpm < 25.0) intakeNoise = 0;
      // Zero mean: an offset here would move every cylinder away from its firing angle.
      const crankshaftValue = this.crankshaftLowPassFilter.getFilteredValue(0.25 * (Math.random() - 0.5));
      const load = 0.3 + 0.7 * this.throttle;
      for (let i = 0; i < this.cylinders.length; i++) {
         const x = this.currentRevolution + i * this.cylindersCountInverse + crankshaftValue + 1;
         this.cylinders[i].update(intakeNoise * load, this.straightPipe.outputLeft * this.returnShare, x % 1, load);
         this.sound[index] += this.cylinders[i].cylinderWaveguide.outputLeft;
      }
      this.currentRevolution += this.secondsPerSample * this.rpm / 120.0;
      if (this.currentRevolution > 1.0) this.currentRevolution -= 1.0;

      this.intakeSound[index] = 0;
      for (let i = 0; i < this.cylinders.length; i++) {
         this.intakeSound[index] += this.cylinders[i].intakeWaveguide.outputLeft;
      }

      let straightPipeInput = 0.0;
      for (let i = 0; i < this.cylinders.length; i++) {
         straightPipeInput += this.cylinders[i].extractorWaveguide.outputRight;
      }
      this.straightPipe.add(straightPipeInput, this.muffler.outputLeft);
      const level = this.level * (0.45 + 0.55 * this.throttle);
      this.sound[index] *= level;
      this.intakeSound[index] *= level;
      this.outlet.add(this.muffler.outputRight, 0.0);
      this.outletSound[index] = this.outlet.outputRight * level;
      this.muffler.update(this.straightPipe.outputRight, this.outlet.outputLeft);
   }

   process(inputList, outputList, parameters) {
      const chunkSize = outputList[0][0].length;
      const channelIntake = outputList[0][0];
      const channelEngineBlockVibrations = outputList[1][0];
      const channelOutlet = outputList[2][0];
      this.sound = channelEngineBlockVibrations;
      this.intakeSound = channelIntake;
      this.outletSound = channelOutlet;
      for (let i = 0; i < chunkSize; i++) {
         this.throttle = parameters["throttle"].length > 1 ? parameters["throttle"][i] : parameters["throttle"][0];
         this.rpm = parameters["rpm"].length > 1 ? parameters["rpm"][i] : parameters["rpm"][0];
         this._updateSample(i);
      }
      for (let i = 0; i < chunkSize; i++) {
         channelEngineBlockVibrations[i] = this.engineLowPassFilter.getFilteredValue(this.sound[i]);
      }
      return true;
   }
}

registerProcessor('engine-sound-processor', EngineSoundGenerator);

;(() => {
/*
 * Automatic gearbox. MIT License, see LICENSE.
 *
 * The sound voices use it, and a game can run the same one to show the gear or
 * to ease the engine while it shifts. The build puts this file in front of
 * `vehicle_sound_core.js` in the worklet bundle, so it has no imports.
 */

/** Share of the redline below which no gear is skipped to. */
const SKIP_TO = 0.42;

/** Speed at the top of every gear. Real gearboxes with many gears have equal steps between them. */
const gearTops = ({ gears, gearStep = 0, topSpeed }) =>
   Array.from({ length: gears }, (_, g) => topSpeed * (gearStep > 1 ? gearStep ** (g + 1 - gears) : ((g + 1) / gears) ** 0.75));

class Gearbox {
   constructor(powertrain) {
      this.p = powertrain;
      this.tops = gearTops(powertrain);
      /** 1-based. */
      this.gear = 1;
      this.shiftLeft = 0;
      this.cooldown = 0;
      this.inGear = 0;
      this.slowThrottle = 0;
   }

   /** The clutch is open. */
   get shifting() { return this.shiftLeft > 0; }

   /** Share of the redline that the wheels turn the engine at, in a gear. */
   share(speed, gear = this.gear) { return Math.abs(speed) / this.tops[gear - 1]; }

   /** The gear it has that comes closest. */
   nearest(gear) { return Math.min(this.tops.length, Math.max(1, Math.round(gear))); }

   /** Puts it in a gear, for a host that decides that itself. */
   shift(gear) {
      this.gear = this.nearest(gear);
      this.shiftLeft = this.p.shiftTime;
      this.cooldown = this.p.shiftTime + 0.35;
      this.inGear = 0;
   }

   /** Lets time pass, for a host that shifts by itself. */
   wait(dt) {
      this.shiftLeft = Math.max(0, this.shiftLeft - dt);
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.inGear += dt;
   }

   /** Call at a steady pace. Returns how many gears it went up, negative for down. */
   step(speed, throttle, dt) {
      const last = this.tops.length, from = this.gear;
      this.wait(dt);
      this.slowThrottle += (Math.min(1, Math.max(0, throttle)) - this.slowThrottle) * (1 - Math.exp(-dt / 0.6));
      if (this.cooldown > 0) return 0;
      const slow = this.slowThrottle, steps = this.p.gearStep > 1;
      const share = this.share(speed);
      let next = from;
      const { shiftAt = 0.95 } = this.p;
      const upAt = 0.5 + (shiftAt - 0.5) * slow;
      if (from < last && share > upAt) {
         // A gear that hardly lasted was too low: skip one, as truck drivers do.
         const most = steps && this.inGear < 2 ? 2 : 1;
         next++;
         while (next < last && next - from < most && this.share(speed, next + 1) >= SKIP_TO) next++;
      } else if (from > 1 && share < 0.22 + (steps ? 0.16 : 0.2) * slow) {
         next--;
         // Not so far down that it has to shift up again.
         while (steps && next > 1 && this.share(speed, next) < 0.5 && this.share(speed, next - 1) < upAt * 0.95) next--;
      }
      if (next !== from) this.shift(next);
      return next - from;
   }
}


/*
 * Vehicle sound synthesis core. MIT License, see LICENSE.
 *
 * One voice is a powertrain (controls to rpm, gear and load) feeding a few
 * layers, each of which adds one physical sound source to the output. A car is
 * combustion + air; a propeller plane is combustion + blades + air; a jet has no
 * combustion at all.
 *
 * This file runs inside an AudioWorklet and in Node tests, so it touches no
 * globals. The build script puts `gearbox.js` in place of the only import,
 * strips the `export` line and appends it to the worklet bundle. Parameters come from `vehicle_settings.ts`.
 */


const CHUNK = 64;
const SINE_SIZE = 2048;
const SINE = new Float32Array(SINE_SIZE + 1);
for (let i = 0; i <= SINE_SIZE; i++) SINE[i] = Math.sin(2 * Math.PI * i / SINE_SIZE);

/** Sine of a phase in turns; `p` must be >= 0. */
const sine = (p) => {
   const x = (p - Math.floor(p)) * SINE_SIZE, i = x | 0;
   return SINE[i] + (x - i) * (SINE[i + 1] - SINE[i]);
};
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (x, lo, hi) => { const t = clamp((x - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };
const softClip = (x) => (x <= -3 ? -1 : x >= 3 ? 1 : x * (27 + x * x) / (27 + 9 * x * x));
/** Linear up to 0.7, then bends towards 0.98: output can never reach full scale. */
const limit = (x) => {
   const a = Math.abs(x);
   if (a <= 0.7) return x;
   const y = 0.7 + 0.28 * softClip((a - 0.7) / 0.28);
   return x < 0 ? -y : y;
};
/** One-pole step for a time constant, both in seconds. */
const approach = (tau, dt) => 1 - Math.exp(-dt / Math.max(1e-4, tau));

class Random {
   constructor(seed) { this.s = (seed | 0) || 1; }
   /** Uniform in -1…1. */
   next() {
      let s = this.s;
      s ^= s << 13; s ^= s >> 17; s ^= s << 5;
      this.s = s;
      return s * 4.656612873077393e-10;
   }
}

/** State-variable filter; `run` returns the band-pass output, `.low` holds the low-pass one. */
class Filter {
   constructor(sampleRate, hz = 500, q = 0.7) { this.sr = sampleRate; this.a = 0; this.b = 0; this.low = 0; this.set(hz, q); }
   set(hz, q) {
      const g = Math.tan(Math.PI * clamp(hz, 5, this.sr * 0.45) / this.sr);
      this.k = 1 / q;
      this.a1 = 1 / (1 + g * (g + this.k));
      this.a2 = g * this.a1;
      this.a3 = g * this.a2;
   }
   run(x) {
      const v3 = x - this.b;
      const v1 = this.a1 * this.a + this.a2 * v3;
      const v2 = this.b + this.a2 * this.a + this.a3 * v3;
      this.a = 2 * v1 - this.a;
      this.b = 2 * v2 - this.b;
      this.low = v2;
      return v1 * this.k;
   }
}

/**
 * Turns controls into rpm, gear and load.
 *  - geared: automatic gearbox (cars, trucks, motorcycles)
 *  - direct: one fixed ratio (electric)
 *  - spool:  rpm follows the throttle with separate spin-up and spin-down lag
 */
class Powertrain {
   constructor(p) {
      this.p = p;
      this.rpm = p.idleRpm;
      this.box = new Gearbox(p);
      this.throttle = 0;
      this.speed = 0; this.airborne = 0; this.climb = 0; this.load = 0; this.brake = 0; this.bend = 1;
      this.lastGear = 0; this.slip = 0; this.blip = 0;
      this.out = {
         rpm0: this.rpm, rpm1: this.rpm, frac: 0, load: 0, throttle: 0, speed: 0, speedFrac: 0,
         airborne: 0, climb: 0, overrun: 0, shift: 0, bend0: 1, bend1: 1, brake: 0, reverse: 0, slip: 0, free: false,
      };
   }

   step(c, dt) {
      const p = this.p, out = this.out;
      const throttleIn = clamp(c.throttle, 0, 1);
      this.throttle += (throttleIn - this.throttle) * approach(0.03, dt);
      this.speed += (Math.abs(c.speed) - this.speed) * approach(0.08, dt);
      this.airborne += (clamp(c.airborne, 0, 1) - this.airborne) * approach(0.06, dt);
      this.climb += (clamp(c.climb, -1, 1) - this.climb) * approach(0.25, dt);
      this.brake += (clamp(c.brake, 0, 1) - this.brake) * approach(0.04, dt);
      this.slip += (clamp(c.slip, 0, 1) - this.slip) * approach(0.05, dt);
      out.bend0 = this.bend;
      this.bend += (clamp(c.doppler, 0.5, 2) - this.bend) * approach(0.05, dt);
      out.bend1 = this.bend;

      const span = p.redlineRpm - p.idleRpm;
      const speedFrac = this.speed / p.topSpeed;
      const thr = this.throttle;
      let target, tau;
      if (c.rpm >= 0) {
         target = Math.min(c.rpm, p.redlineRpm * 1.1);
         tau = 0.03;
         this.box.wait(dt);
         if (c.gear > 0) {
            const own = this.box.nearest(c.gear);
            if (this.lastGear > 0 && c.gear !== this.lastGear) this.shift(own);
            else this.box.gear = own;
         }
      } else if (p.kind === 'geared') {
         target = this.geared(c, dt, span);
         tau = this.box.shifting ? 0.05 : target > this.rpm ? p.spoolUp : p.spoolDown;
      } else if (p.kind === 'direct') {
         target = p.redlineRpm * mix(speedFrac, Math.max(speedFrac, thr), this.airborne);
         tau = 0.05;
      } else {
         const grip = mix(1 - p.slip * (1 - Math.min(1, speedFrac)), 1.05, this.airborne);
         const demand = Math.max(thr, this.airborne * p.hold);
         target = p.idleRpm + span * demand * (p.slip > 0 ? grip : 1);
         target *= 1 - 0.05 * this.climb * thr;
         if (p.slip === 0) target += span * 0.05 * Math.min(1, speedFrac) * (1 - demand);
         tau = target > this.rpm ? p.spoolUp : p.spoolDown;
      }
      this.lastGear = c.gear;
      this.blip = Math.max(0, this.blip - dt);

      out.rpm0 = this.rpm;
      this.rpm += (Math.max(0, target) - this.rpm) * approach(tau, dt);
      out.rpm1 = this.rpm;
      out.frac = clamp((this.rpm - p.idleRpm) / span, 0, 1.1);

      let load = thr * (1 + 0.25 * this.climb);
      if (p.slip > 0) load *= 1 - 0.6 * this.airborne;
      if (c.load >= 0) load = c.load;
      // Shifting up, the clutch cuts the drive. Shifting down, the throttle blips to match the revs.
      if (this.blip > 0) load = Math.max(load, 0.55);
      else if (this.box.shifting) load *= 0.12;
      this.load += (clamp(load, 0, 1) - this.load) * approach(0.012, dt);
      out.load = this.load;
      out.throttle = thr;
      out.speed = this.speed;
      out.speedFrac = Math.min(1.3, speedFrac);
      out.airborne = this.airborne;
      // Only revs that the road does not hold back run into the limiter: flat out in top gear is no reason to stutter.
      out.free = c.rpm >= 0 || this.airborne > 0.5;
      out.climb = this.climb;
      out.overrun = (1 - this.load) * ramp(out.frac, 0.25, 0.5);
      out.shift = this.box.shifting ? 1 : 0;
      out.brake = this.brake;
      out.reverse = c.reverse > 0.5 ? 1 : 0;
      out.slip = this.slip * (1 - this.airborne);
      return out;
   }

   shift(gear) {
      if (this.box.tops.length === 1) return;
      const down = gear < this.box.gear;
      this.box.shift(gear);
      this.blip = down ? Math.min(0.14, this.p.shiftTime) : 0;
   }

   geared(c, dt, span) {
      const { p, box } = this, thr = this.throttle;
      // Driven wheels that spin let the engine run ahead of the road.
      const speed = this.speed * (1 + 0.35 * this.slip * thr);
      const own = c.gear > 0 ? box.nearest(c.gear) : 0;
      if (own > 0) {
         box.wait(dt);
         // The first gear it hears of is no shift.
         if (this.lastGear > 0 && own !== box.gear) this.shift(own);
         else box.gear = own;
      }
      if (this.airborne > 0.5) {
         // A shift that began on the ground ends in the air.
         if (own === 0) box.wait(dt);
         return p.idleRpm + thr * span;
      }
      if (own === 0 && box.step(speed, c.throttle, dt) < 0) this.blip = Math.min(0.14, p.shiftTime);
      return this.launch(box.share(speed) * p.redlineRpm, thr, span);
   }

   /** The clutch slips in first gear, so the engine can rev before the wheels catch up. */
   launch(rolling, thr, span) {
      const slip = this.box.gear === 1 ? this.p.idleRpm + thr * span * 0.4 : this.p.idleRpm;
      return clamp(Math.max(rolling, slip), this.p.idleRpm, this.p.redlineRpm);
   }
}

/** Exhaust pipe: a delay line closed at the engine and open at the tail. */
class Pipe {
   constructor(sampleRate, hz, feedback) {
      this.line = new Float32Array(Math.max(8, Math.round(sampleRate / (2 * hz))));
      this.i = 0;
      this.feedback = feedback;
      this.low = 0;
      this.damp = 1 - Math.exp(-2 * Math.PI * 1800 / sampleRate);
   }
   run(x) {
      this.low += this.damp * (this.line[this.i] - this.low);
      const y = x - this.feedback * this.low;
      this.line[this.i] = y;
      if (++this.i === this.line.length) this.i = 0;
      return y;
   }
}

/**
 * Piston engine. Every cylinder firing is one pressure pulse, placed between
 * samples so it does not alias, in the crank order the engine really has. Pulses
 * go down one pipe per bank; unequal banks are what makes a cross-plane V8 burble.
 */
class Combustion {
   constructor(p, sampleRate, random, lite) {
      this.p = p; this.sr = sampleRate; this.random = random; this.lite = lite;
      this.count = p.times.length;
      this.strength = p.times.map(() => 1 + random.next() * p.unevenness);
      this.phase = 0;
      this.index = 0;
      this.pipes = [new Pipe(sampleRate, p.pipeHz, p.pipeFeedback), new Pipe(sampleRate, p.pipeHz * p.bankPitch, p.pipeFeedback)];
      this.twoBanks = p.banks.some((b) => b === 1);
      this.formants = [new Filter(sampleRate, p.formantHz, 1.6), new Filter(sampleRate, p.formantHz * 2.7, 2)];
      this.intake = new Filter(sampleRate, p.intakeHz, 1.3);
      // Diesel knock is a dull rattle of the whole block. Sharper filters ring like a bell.
      this.clatter = [new Filter(sampleRate, p.clatterHz, 1.8), new Filter(sampleRate, p.clatterHz * 1.83, 2.2)];
      this.rattle = 0;
      this.sub = new Filter(sampleRate, p.bassHz, 0.9);
      this.pulse = new Float64Array(4);
      this.carry = new Float64Array(2);
      this.knockCarry = 0;
      this.low1 = 0; this.low2 = 0; this.dc = 0;
      this.wander = 0; this.cutLeft = 0; this.pop = 0;
      this.g = null;
   }

   add(out, n, c, noise) {
      const p = this.p, random = this.random, dt = n / this.sr;
      const calm = 1 - 0.85 * Math.min(1, c.frac * 2.5);
      this.wander += (random.next() * p.roughness * calm - this.wander) * approach(0.05, dt);
      const perCycle = p.strokes === 2 ? 60 : 120;
      const inc0 = c.rpm0 * c.bend0 * p.pitch * (1 + this.wander) / perCycle / this.sr;
      const inc1 = c.rpm1 * c.bend1 * p.pitch * (1 + this.wander) / perCycle / this.sr;

      if (p.limiter && c.free && c.frac > 0.985 && c.load > 0.7 && this.cutLeft <= -0.05) this.cutLeft = 0.045;
      this.cutLeft -= dt;
      const cut = this.cutLeft > 0 ? 0.15 : 1;
      const breath = 0.75 + 0.25 * Math.min(1, c.frac);
      // With the throttle shut an idling engine still fires properly; a fast one mostly pumps air.
      const closed = mix(p.idle, p.overrun, ramp(c.frac, 0.05, 0.35));
      const fire = cut * breath * (closed + (1 - closed) * Math.pow(c.load, 0.8));
      const popping = p.pops * c.overrun;

      // A pulse lasts a fixed time but never more than a share of the firing gap.
      const gap = 1 / Math.max(1e-6, inc1 * this.sr * this.count);
      // Its front is steep (the valve opens onto high pressure) and its tail is slow.
      const tail = Math.min(p.pulseMs * 0.001, 0.3 * gap);
      const a = 1 - Math.exp(-1 / (this.sr * tail)), front = 1 - Math.exp(-1 / (this.sr * tail * 0.12));
      const unit = 1.35 / a;

      const open = 0.6 * c.load + 0.4 * Math.min(1, c.frac);
      const cutoff = p.dark * Math.pow(p.bright / p.dark, open);
      const lp = 1 - Math.exp(-2 * Math.PI * Math.min(cutoff, this.sr * 0.4) / this.sr);
      // Few firings per second carry little energy; an engine near you still sounds loud at idle.
      const makeup = mix(3.4, 1, Math.sqrt(Math.min(1, c.frac)));
      const goal = [
         lp,
         p.rasp * (0.25 + 0.75 * c.load),
         p.intake * c.throttle * c.throttle * (0.4 + 0.6 * c.frac),
         p.drive * (0.6 + 0.4 * c.load),
      ];
      const g = this.g ?? goal, step = goal.map((v, i) => (v - g[i]) / n);
      let [lpNow, rasp, intake, drive] = g;
      this.g = goal;
      // Knock needs fuel: plenty at idle, hardly any when the engine is driven by the wheels.
      const fuel = 1 - 0.8 * (1 - c.load) * ramp(c.frac, 0.08, 0.35);
      const clatterGain = p.clatter * fuel * (1 - 0.45 * c.load) * 1.5;
      const rattleDecay = Math.exp(-1 / (Math.min(0.004, 0.25 * gap) * this.sr));
      const dcCoef = 2 * Math.PI * 18 / this.sr;
      const popDecay = Math.exp(-1 / (0.012 * this.sr));
      const pulse = this.pulse, carry = this.carry;
      const [pipeA, pipeB] = this.pipes, [form1, form2] = this.formants, [knock1, knock2] = this.clatter;

      for (let i = 0; i < n; i++) {
         const inc = inc0 + (inc1 - inc0) * i / n;
         let hitA = carry[0], hitB = carry[1], knock = this.knockCarry;
         carry[0] = 0; carry[1] = 0; this.knockCarry = 0;
         this.phase += inc;
         while (this.phase >= p.times[this.index]) {
            const late = Math.min(1, (this.phase - p.times[this.index]) / inc);
            let amp = fire * this.strength[this.index] * (1 + random.next() * p.roughness * 6 * calm);
            if (popping > 0 && random.next() * 0.5 + 0.5 < popping * 0.12) { amp += 1.2 + random.next() * 0.6; this.pop = 1; }
            amp *= unit;
            // `late` is how far before this sample the pulse fell: split it over two samples.
            if (p.banks[this.index] === 0) { hitA += amp * late; carry[0] += amp * (1 - late); }
            else { hitB += amp * late; carry[1] += amp * (1 - late); }
            if (clatterGain > 0) {
               const k = clatterGain * (0.7 + 0.3 * random.next());
               knock += k * late; this.knockCarry += k * (1 - late);
            }
            if (++this.index === this.count) { this.index = 0; this.phase -= 1; }
         }
         pulse[0] += a * (hitA - pulse[0]);
         pulse[1] += front * (pulse[0] - pulse[1]);
         const raw = noise[i];
         this.pop *= popDecay;
         const hiss = raw * (rasp + this.pop);
         let mixd = pipeA.run(pulse[1] * (1 + hiss));
         let both = pulse[1];
         if (this.twoBanks) {
            pulse[2] += a * (hitB - pulse[2]);
            pulse[3] += front * (pulse[2] - pulse[3]);
            both += pulse[3];
            mixd += p.bankGain * pipeB.run(pulse[3] * (1 + hiss));
         }
         this.dc += dcCoef * (mixd - this.dc);
         mixd -= this.dc;
         this.low1 += lpNow * (mixd - this.low1);
         this.low2 += lpNow * (this.low1 - this.low2);
         let body = this.low2 + p.formant * form1.run(mixd);
         if (!this.lite) body += 0.5 * p.formant * form2.run(mixd);
         let s = softClip(body * drive);
         // Past the clipping, so that the weight of the engine stays when it works hard.
         if (p.bass > 0) { this.sub.run(mixd); s += p.bass * softClip(this.sub.low); }
         if (intake > 1e-4 && !this.lite) s += intake * this.intake.run(both - 0.4 + raw * (0.15 + 0.5 * both));
         if (clatterGain > 0) {
            this.rattle = this.rattle * rattleDecay + knock;
            const x = this.rattle * (0.35 + raw);
            s += knock1.run(x) + 0.4 * knock2.run(x);
         }
         out[i] += s * makeup;
         lpNow += step[0]; rasp += step[1]; intake += step[2]; drive += step[3];
      }
   }
}

/**
 * Turbocharger: a breathy whistle while the boost builds, and a blow-off when the
 * throttle shuts. At steady boost only a trace is left: a tone that holds its
 * pitch for as long as the pedal is down sounds like a dentist's drill.
 */
class Turbo {
   constructor(p, sampleRate) {
      this.p = p; this.sr = sampleRate;
      this.boost = 0; this.settled = 0; this.phase = 0; this.puff = 0; this.gain = 0; this.puffGain = 0; this.armed = false;
      this.filter = new Filter(sampleRate, 2500, 1.2);
      this.breath = new Filter(sampleRate, 2500, 5);
   }
   add(out, n, c, noise) {
      const p = this.p, dt = n / this.sr;
      const want = c.load * Math.min(1, 0.15 + c.frac * 1.3);
      this.boost += (want - this.boost) * approach(want > this.boost ? p.lag : p.lag * 0.45, dt);
      if (this.boost > 0.45 && c.load > 0.5) this.armed = true;
      if (this.armed && c.load < 0.2) { this.armed = false; this.puff = this.boost; }
      this.puff *= Math.exp(-dt / 0.13);
      this.settled += (this.boost - this.settled) * approach(0.7, dt);
      const building = ramp(this.boost - this.settled, 0.02, 0.3);
      const gain = p.amount * 0.2 * this.boost * mix(0.04, 1, building), puffGain = p.amount * p.blowOff * 0.7 * this.puff;
      const hz = p.hz * (0.35 + 0.65 * this.boost) * c.bend1, inc = hz / this.sr;
      this.breath.set(hz, 5);
      this.filter.set(1400 + 2600 * this.puff, 1.2);
      for (let i = 0; i < n; i++) {
         const t = i / n;
         this.phase += inc;
         if (this.phase >= 1) this.phase -= 1;
         out[i] += mix(this.gain, gain, t) * (0.22 * sine(this.phase) + 1.6 * this.breath.run(noise[i]))
            + mix(this.puffGain, puffGain, t) * this.filter.run(noise[i]);
      }
      this.gain = gain; this.puffGain = puffGain;
   }
}

/**
 * Pure tones tied to shaft speed or road speed: electric motors and gear whine.
 * A tone with `steady` below 1 fades to that share once the speed settles.
 */
class Tones {
   constructor(p, sampleRate, random, lite) {
      this.p = p; this.sr = sampleRate;
      this.list = lite ? p.list.slice(0, 2) : p.list;
      this.phases = this.list.map((_, i) => i * 0.17);
      this.gains = this.list.map(() => 0);
      this.settled = 0;
   }
   add(out, n, c) {
      const { list, phases, gains, sr } = this;
      this.settled += (c.speedFrac - this.settled) * approach(0.8, n / sr);
      const changing = ramp(Math.abs(c.speedFrac - this.settled), 0.01, 0.12);
      for (let k = 0; k < list.length; k++) {
         const tone = list[k];
         const f = (rpm, bend) => (tone.bySpeed ? tone.order * c.speedFrac : tone.order * rpm / 60) * bend * this.p.pitch;
         const f0 = f(c.rpm0, c.bend0), f1 = f(c.rpm1, c.bend1);
         const moving = ramp(tone.bySpeed ? c.speedFrac : c.rpm1 / this.p.fullRpm, 0.005, 0.12);
         const gain = this.p.amount * tone.gain * mix(1 - tone.load, 1, c.load) * mix(tone.steady ?? 1, 1, changing) * moving * (1 - ramp(f1, 7000, 12000));
         let phase = phases[k], g = gains[k], inc = f0 / sr;
         const dInc = (f1 - f0) / sr / n, dg = (gain - g) / n;
         for (let i = 0; i < n; i++) {
            phase += inc; inc += dInc; g += dg;
            if (phase >= 1) phase -= 1;
            out[i] += g * sine(phase);
         }
         phases[k] = phase; gains[k] = gain;
      }
   }
}

/**
 * Bright periodic wave from a closed form: harmonics fall off as r^k, so with
 * r < 0.93 at these low pitches nothing reaches the Nyquist limit.
 */
const brightWave = (phase, r) => {
   const s = sine(phase), c = sine(phase + 0.25);
   return s * (1 - r * r) / (1 - 2 * r * c + r * r);
};
/** Matching pulse, 0…1, peaking at phase 0. */
const bladePulse = (phase, r) => {
   const d = 1 - r;
   return d * d / (1 - 2 * r * sine(phase + 0.25) + r * r);
};

/** Propeller: a tone at blades × shaft speed that sharpens as the tips go faster. */
class Propeller {
   constructor(p, sampleRate) {
      this.p = p; this.sr = sampleRate; this.phase = 0; this.shaft = 0; this.gain = 0;
      this.filter = new Filter(sampleRate, 900, 0.7);
   }
   add(out, n, c, noise) {
      const p = this.p;
      const shaft0 = c.rpm0 * c.bend0 * p.ratio * p.pitch / 60 / this.sr, shaft1 = c.rpm1 * c.bend1 * p.ratio * p.pitch / 60 / this.sr;
      const tip = Math.min(1, c.frac);
      const r = 0.3 + 0.52 * tip * tip * (0.6 + 0.4 * c.load);
      const gain = p.amount * (0.12 + 0.88 * tip * tip) * (0.55 + 0.45 * c.load + 0.15 * Math.max(0, c.climb));
      this.filter.set((500 + 900 * tip) / p.size, 0.7);
      for (let i = 0; i < n; i++) {
         const t = i / n, shaft = mix(shaft0, shaft1, t);
         this.shaft += shaft; if (this.shaft >= 1) this.shaft -= 1;
         this.phase += shaft * p.blades; if (this.phase >= 1) this.phase -= 1;
         const g = mix(this.gain, gain, t) * (1 + 0.1 * sine(this.shaft));
         out[i] += g * (0.8 * brightWave(this.phase, r) + 0.55 * this.filter.run(noise[i]) * (0.35 + bladePulse(this.phase, 0.5)));
      }
      this.gain = gain;
   }
}

/** Helicopter: main-rotor thump and chop, tail-rotor buzz, turbine whine. */
class Rotor {
   constructor(p, sampleRate, random, lite) {
      this.p = p; this.sr = sampleRate; this.lite = lite;
      this.main = 0; this.tail = 0; this.whine = 0;
      this.thump = new Filter(sampleRate, 62 / p.size, 0.9);
      this.chop = new Filter(sampleRate, 420 / p.size, 0.6);
      this.slap = new Filter(sampleRate, 900 / p.size, 0.8);
      this.g = [0, 0, 0, 0];
   }
   add(out, n, c, noise) {
      const p = this.p, sr = this.sr;
      const inc0 = c.rpm0 * c.bend0 * p.pitch / 60 * p.blades / sr, inc1 = c.rpm1 * c.bend1 * p.pitch / 60 * p.blades / sr;
      const spin = Math.min(1, c.rpm1 / p.fullRpm);
      const collective = clamp(0.35 + 0.5 * c.load + 0.25 * c.climb, 0.1, 1.1);
      const speed = Math.min(1, c.speedFrac);
      // Blades slap their own wake in fast flight and when sinking.
      const goal = [
         p.thump * Math.pow(spin, 1.4) * (0.4 + 0.6 * collective) * 4.5,
         p.chop * Math.pow(spin, 1.4) * (0.4 + 0.8 * collective),
         p.slap * spin * (0.15 + 0.5 * speed + 0.6 * Math.max(0, -c.climb)) * 1.6,
         p.tail * spin * spin * 0.3,
      ];
      const whineGain = p.turbine * (0.35 + 0.65 * c.load) * ramp(spin, 0.05, 0.5) * 0.1;
      const whineInc = Math.min(0.4, p.turbineHz * (0.55 + 0.4 * spin + 0.05 * c.load) * c.bend1 / sr);
      const tailRatio = p.tailRatio * p.tailBlades / p.blades;
      const g = this.g;
      for (let i = 0; i < n; i++) {
         const t = i / n, inc = mix(inc0, inc1, t);
         this.main += inc; if (this.main >= 1) this.main -= 1;
         const blade = bladePulse(this.main, 0.72);
         let s = mix(g[0], goal[0], t) * this.thump.run(blade - 0.16) + mix(g[1], goal[1], t) * this.chop.run(noise[i]) * (0.12 + 1.5 * blade);
         if (!this.lite) {
            const sharp = bladePulse(this.main, 0.9);
            s += mix(g[2], goal[2], t) * this.slap.run(sharp * (1 + 0.6 * noise[i]));
            this.tail += inc * tailRatio; if (this.tail >= 1) this.tail -= 1;
            s += mix(g[3], goal[3], t) * brightWave(this.tail, 0.55);
         }
         this.whine += whineInc; if (this.whine >= 1) this.whine -= 1;
         s += whineGain * (sine(this.whine) + 0.4 * sine(this.whine * 2) + 0.5 * noise[i]);
         out[i] += s;
      }
      this.g = goal;
   }
}

/** Jet engine: fan tone, buzz-saw at high power, and broadband exhaust roar. */
class Jet {
   constructor(p, sampleRate, random, lite) {
      this.p = p; this.sr = sampleRate; this.lite = lite; this.random = random;
      this.shaft = 0; this.fan = 0; this.core = 0; this.wobble = 0;
      this.rumble = new Filter(sampleRate, 110, 0.6);
      this.roar = new Filter(sampleRate, 500, 0.5);
      this.hiss = new Filter(sampleRate, 3500, 0.5);
      this.g = null;
   }
   add(out, n, c, noise) {
      const p = this.p, sr = this.sr, power = Math.min(1, c.frac);
      this.wobble += (this.random.next() - this.wobble) * approach(0.08, n / sr);
      const shaft0 = c.rpm0 * c.bend0 * p.pitch * (1 + 0.004 * this.wobble) / 60 / sr, shaft1 = c.rpm1 * c.bend1 * p.pitch * (1 + 0.004 * this.wobble) / 60 / sr;
      const thrust = power * power * (0.45 + 0.55 * c.load);
      const burner = p.afterburner * ramp(c.throttle, 0.82, 0.97) * ramp(power, 0.75, 0.95);
      this.rumble.set((85 + 60 * power) / p.size, 0.6);
      this.roar.set((280 + 900 * power) / p.size, 0.45);
      const fanHz = shaft1 * sr * p.fanBlades, tone = 1 - ramp(fanHz, 5000, 10000);
      const goal = [
         p.roar * (0.3 + 1.25 * thrust + 1.1 * burner),
         p.roar * (0.2 + 0.7 * thrust + 0.7 * burner),
         p.hiss * (0.05 + 0.3 * power),
         p.fan * (0.08 + 0.14 * power) * (1 - 0.35 * burner) * tone,
         p.buzz * ramp(power, 0.6, 0.95) * (0.3 + 0.7 * c.load) * 0.2,
         burner,
      ];
      const g = this.g ?? goal;
      for (let i = 0; i < n; i++) {
         const t = i / n, shaft = mix(shaft0, shaft1, t), x = noise[i];
         this.rumble.run(x);
         let low = this.rumble.low * 1.6;
         // Afterburner crackle: the loud peaks of the exhaust noise steepen.
         const crackle = mix(g[5], goal[5], t);
         if (crackle > 0.001) low += crackle * 2.2 * Math.max(0, low - 0.25);
         let s = mix(g[0], goal[0], t) * low + mix(g[1], goal[1], t) * 0.6 * this.roar.run(x);
         this.fan += shaft * p.fanBlades; if (this.fan >= 1) this.fan -= 1;
         s += mix(g[3], goal[3], t) * (sine(this.fan) + 0.3 * sine(this.fan * 2)) * (1 + 0.25 * this.wobble);
         if (!this.lite) {
            this.shaft += shaft; if (this.shaft >= 1) this.shaft -= 1;
            this.core += shaft * p.fanBlades * 1.618; if (this.core >= 1) this.core -= 1;
            s += mix(g[2], goal[2], t) * this.hiss.run(x) + mix(g[3], goal[3], t) * 0.35 * sine(this.core)
               + mix(g[4], goal[4], t) * brightWave(this.shaft, 0.9);
         }
         out[i] += s;
      }
      this.g = goal;
   }
}

/** Hull and propeller in water: wash, slaps, cavitation, and a splash on landing. */
class Water {
   constructor(p, sampleRate, random) {
      this.p = p; this.sr = sampleRate; this.random = random;
      this.wash = new Filter(sampleRate, 700 / p.size, 0.45);
      this.slap = new Filter(sampleRate, 95 / p.size, 1.1);
      this.churn = new Filter(sampleRate, 260 / p.size, 0.6);
      this.phase = 0; this.hit = 0; this.next = 0.3; this.splash = 0; this.wasUp = false;
      this.g = [0, 0];
   }
   add(out, n, c, noise) {
      const p = this.p, dt = n / this.sr, wet = 1 - c.airborne, speed = Math.min(1.1, c.speedFrac);
      if (c.airborne > 0.6) this.wasUp = true;
      else if (this.wasUp && c.airborne < 0.4) { this.wasUp = false; this.splash = 1; this.hit += 1.5; }
      this.next -= dt * wet * speed * p.slapRate;
      if (this.next <= 0) { this.next = 0.6 + 0.4 * this.random.next(); this.hit += speed * (0.6 + 0.4 * this.random.next()); }
      this.splash *= Math.exp(-dt / 0.35);
      const goal = [p.wash * (wet * (0.04 + 0.9 * speed * speed) + 0.9 * this.splash), p.churn * wet * (0.1 + 0.9 * c.load) * (0.25 + 0.75 * Math.min(1, c.frac))];
      const inc = c.rpm1 * c.bend1 * p.ratio / 60 * p.blades / this.sr, decay = Math.exp(-1 / (0.03 * this.sr));
      for (let i = 0; i < n; i++) {
         const t = i / n, x = noise[i];
         this.phase += inc; if (this.phase >= 1) this.phase -= 1;
         this.hit *= decay;
         out[i] += mix(this.g[0], goal[0], t) * 0.8 * this.wash.run(x)
            + mix(this.g[1], goal[1], t) * this.churn.run(x) * (0.3 + 1.2 * bladePulse(this.phase, 0.45))
            + p.slap * this.slap.run(this.hit * (0.35 + x));
      }
      this.g = goal;
   }
}

/** Spaceship: not physical. Detuned drones, a pulsing field and a sweeping shimmer. */
class SpaceDrive {
   constructor(p, sampleRate) {
      this.p = p; this.sr = sampleRate;
      this.a = 0; this.b = 0.3; this.sub = 0; this.fm = 0; this.pulse = 0; this.lfo = 0;
      this.sweep = new Filter(sampleRate, 600, 2.5);
      this.g = [0, 0, 0];
   }
   add(out, n, c, noise) {
      const p = this.p, sr = this.sr, power = Math.min(1, c.frac);
      const hz0 = c.rpm0 / 60 * c.bend0 * p.pitch / p.size, hz1 = c.rpm1 / 60 * c.bend1 * p.pitch / p.size;
      this.lfo += n / sr * (0.13 + 0.5 * power); if (this.lfo >= 1) this.lfo -= 1;
      this.sweep.set((350 + 1900 * power) * (1 + 0.45 * sine(this.lfo)), 2.2);
      const goal = [0.3 + 0.35 * c.load + 0.1 * power, p.shimmer * (0.04 + 0.16 * power), p.shimmer * (0.08 + 0.4 * c.load + 0.25 * Math.min(1, c.speedFrac))];
      const pulseInc = (2.5 + 7 * power) * p.pulse / sr, depth = 0.35 * Math.min(1, p.pulse), r = 0.35 + 0.35 * c.load;
      for (let i = 0; i < n; i++) {
         const t = i / n, inc = mix(hz0, hz1, t) / sr;
         this.a += inc; if (this.a >= 1) this.a -= 1;
         this.b += inc * 1.0073; if (this.b >= 1) this.b -= 1;
         this.sub += inc * 0.5; if (this.sub >= 1) this.sub -= 1;
         this.fm += inc * 5.02; if (this.fm >= 1) this.fm -= 1;
         this.pulse += pulseInc; if (this.pulse >= 1) this.pulse -= 1;
         const field = 1 - depth * (0.5 + 0.5 * sine(this.pulse));
         out[i] += field * mix(this.g[0], goal[0], t) * (0.42 * (brightWave(this.a, r) + brightWave(this.b, r)) + 0.5 * sine(this.sub))
            + mix(this.g[1], goal[1], t) * sine(this.fm + 2 + 0.6 * sine(this.a))
            + mix(this.g[2], goal[2], t) * this.sweep.run(noise[i]);
      }
      this.g = goal;
   }
}

/** Tyres that slide: two unsteady squeals over a scrub of rubber. */
class Skid {
   constructor(p, sampleRate, random) {
      this.p = p; this.sr = sampleRate; this.random = random;
      this.a = 0; this.b = 0; this.wander = 0; this.squeal = 0; this.scrub = 0;
      this.filter = new Filter(sampleRate, 520, 0.6);
   }
   add(out, n, c, noise) {
      const p = this.p, dt = n / this.sr;
      this.wander += (this.random.next() - this.wander) * approach(0.03, dt);
      const slip = c.slip * Math.min(1, c.speed / 4 + 0.6 * c.load);
      // Rubber first scrubs and starts to sing only once it really slides.
      const squeal = p.amount * 0.3 * ramp(slip, 0.25, 0.8), scrub = p.amount * 0.5 * slip;
      if (squeal + scrub + this.squeal + this.scrub < 1e-5) return;
      const hz = p.hz * (0.86 + 0.2 * slip + 0.1 * this.wander);
      const incA = hz * c.bend1 / this.sr, incB = incA * 1.413;
      for (let i = 0; i < n; i++) {
         const t = i / n, x = noise[i];
         this.a += incA * (1 + 0.25 * x); if (this.a >= 1) this.a -= 1;
         this.b += incB * (1 - 0.25 * x); if (this.b >= 1) this.b -= 1;
         out[i] += mix(this.squeal, squeal, t) * softClip(1.6 * sine(this.a) + 0.8 * sine(this.b)) * (0.75 + 0.25 * x)
            + mix(this.scrub, scrub, t) * this.filter.run(x);
      }
      this.squeal = squeal; this.scrub = scrub;
   }
}

/** Air rushing past, tyre roar, truck air brakes and the reversing beeper. */
class Air {
   constructor(p, sampleRate) {
      this.p = p; this.sr = sampleRate;
      this.wind = new Filter(sampleRate, 500, 0.5);
      this.tyre = new Filter(sampleRate, 180, 0.7);
      this.valve = new Filter(sampleRate, 4200, 0.7);
      this.dull = p.dullHz > 0 ? new Filter(sampleRate, p.dullHz, 0.6) : null;
      this.g = [0, 0, 0, 0];
      this.held = 0; this.puff = 0; this.clock = 0; this.tone = 0;
   }
   add(out, n, c, noise) {
      const p = this.p, dt = n / this.sr, v = Math.min(1.1, c.speedFrac);
      this.wind.set(250 + 1300 * v, 0.5);
      if (c.brake > 0.5) this.held += dt;
      else if (this.held > 0) { if (this.held > 0.25 && c.brake < 0.3) this.puff = 1; if (c.brake < 0.3) this.held = 0; }
      this.puff *= Math.exp(-dt / 0.16);
      this.clock = c.reverse ? (this.clock + dt) % 1 : 0;
      const beep = p.reverseBeep && c.reverse && this.clock < 0.5 ? 0.16 : 0;
      const goal = [p.wind * v * v, p.tyres * v * (1 - c.airborne), p.airBrakes * 0.45 * this.puff, mix(this.g[3], beep, approach(0.004, dt))];
      const inc = 1150 / this.sr;
      const loud = goal[2] > 1e-4 || goal[3] > 1e-4 || this.g[3] > 1e-4;
      for (let i = 0; i < n; i++) {
         const t = i / n, x = noise[i];
         let s = mix(this.g[0], goal[0], t) * this.wind.run(x);
         if (p.tyres > 0) s += mix(this.g[1], goal[1], t) * this.tyre.run(x);
         if (this.dull) { this.dull.run(s); s = this.dull.low; }
         if (loud) {
            this.tone += inc; if (this.tone >= 1) this.tone -= 1;
            s += mix(this.g[2], goal[2], t) * this.valve.run(x) + mix(this.g[3], goal[3], t) * sine(this.tone);
         }
         out[i] += s;
      }
      this.g = goal;
   }
}

const LAYERS = [
   ['combustion', Combustion], ['turbo', Turbo], ['tones', Tones], ['propeller', Propeller],
   ['rotor', Rotor], ['jet', Jet], ['water', Water], ['space', SpaceDrive], ['skid', Skid], ['air', Air],
];
/** Layers a distant traffic voice does without. */
const FULL_ONLY = new Set(['turbo', 'air']);

/** One vehicle. `params` is the output of `resolveVehicleSound`. */
class VehicleVoice {
   constructor(params, { sampleRate, seed = 1, lite = false }) {
      this.params = params; this.sr = sampleRate; this.lite = lite;
      const random = new Random(seed * 7919 + 17);
      this.random = random;
      this.train = new Powertrain(params.powertrain);
      this.layers = LAYERS.filter(([name]) => params[name] && !(lite && FULL_ONLY.has(name)))
         .map(([name, Layer]) => new Layer(params[name], sampleRate, random, lite));
      this.noise = new Float32Array(CHUNK);
      this.buffer = new Float32Array(CHUNK);
   }

   /** Overwrites `n` (at most 64) samples of `out` from `at`. */
   render(out, at, n, controls) {
      const { buffer, noise, random, layers } = this, level = this.params.level;
      const c = this.train.step(controls, n / this.sr);
      for (let i = 0; i < n; i++) { noise[i] = random.next(); buffer[i] = 0; }
      for (let k = 0; k < layers.length; k++) layers[k].add(buffer, n, c, noise);
      for (let i = 0; i < n; i++) out[at + i] = buffer[i] * level;
   }
}

const DEFAULT_CONTROLS = {
   throttle: 0, load: -1, rpm: -1, gear: 0, speed: 0, airborne: 0, climb: 0, brake: 0, reverse: 0, slip: 0, doppler: 1, gain: 1,
};

/**
 * A voice with everything that must not click: fades in, crossfades when the
 * settings change, smooths gain, fades out on stop, and skips all work when silent.
 */
class VehicleSoundEngine {
   constructor(params, options) {
      this.options = options;
      this.sr = options.sampleRate;
      this.voice = new VehicleVoice(params, options);
      this.old = null;
      this.pending = null;
      this.fade = 0;
      this.gain = 0;
      this.stopping = false;
      this.done = false;
      this.faults = 0;
      this.controls = { ...DEFAULT_CONTROLS };
      this.scratch = new Float32Array(CHUNK);
   }

   /** Crossfades to new parameters. During a crossfade only the latest request is kept for afterwards. */
   setParams(params) {
      if (this.old) { this.pending = params; return; }
      const next = new VehicleVoice(params, { ...this.options, seed: (this.options.seed ?? 1) + 1 });
      const from = this.voice.train, to = next.train;
      // Keep the driving state; an engine with another rpm range starts at the same relative rpm.
      const frac = clamp((from.rpm - from.p.idleRpm) / (from.p.redlineRpm - from.p.idleRpm), 0, 1);
      to.rpm = to.p.idleRpm + frac * (to.p.redlineRpm - to.p.idleRpm);
      to.box.gear = Math.min(from.box.gear, to.box.tops.length);
      to.box.slowThrottle = from.box.slowThrottle;
      for (const key of ['throttle', 'speed', 'airborne', 'climb', 'load', 'brake', 'slip', 'bend', 'lastGear']) to[key] = from[key];
      // Nothing to fade from while silent: a reused traffic voice must not start as the previous vehicle.
      this.old = this.gain === 0 ? null : this.voice;
      this.voice = next;
      this.fade = 0;
   }

   stop() { this.stopping = true; }

   get state() {
      const { rpm, box, load } = this.voice.train;
      return { rpm, gear: box.gear, load };
   }

   /** Fills `out`. Returns false once a stop has faded out completely. */
   process(out, controls) {
      const c = this.controls;
      for (const key in DEFAULT_CONTROLS) { const v = controls[key]; if (v === v && v !== undefined && Math.abs(v) < 1e7) c[key] = v; }
      if (this.done) { out.fill(0); return false; }
      const goal = this.stopping ? 0 : clamp(c.gain, 0, 2);
      if (goal === 0 && this.gain < 1e-4) {
         out.fill(0);
         this.gain = 0;
         this.old = null;
         if (this.pending) { const params = this.pending; this.pending = null; this.setParams(params); }
         this.done = this.stopping;
         return !this.done;
      }
      const smooth = approach(0.012, 1 / this.sr);
      for (let at = 0; at < out.length; at += CHUNK) {
         const n = Math.min(CHUNK, out.length - at);
         this.voice.render(out, at, n, c);
         if (this.old) {
            this.old.render(this.scratch, 0, n, c);
            const step = 1 / (0.06 * this.sr);
            for (let i = 0; i < n; i++) {
               this.fade = Math.min(1, this.fade + step);
               out[at + i] = mix(this.scratch[i], out[at + i], ramp(this.fade, 0, 1));
            }
            if (this.fade >= 1) {
               this.old = null;
               if (this.pending) { const params = this.pending; this.pending = null; this.setParams(params); }
            }
         }
         let sum = 0;
         for (let i = 0; i < n; i++) {
            this.gain += (goal - this.gain) * smooth;
            sum += out[at + i] = limit(out[at + i] * this.gain);
         }
         if (sum !== sum) this.recover(out, at, n);
      }
      return true;
   }

   /** Not-a-number would silence the whole audio graph for good: drop the voice and start over. */
   recover(out, at, n) {
      out.fill(0, at, at + n);
      this.faults++;
      this.gain = 0;
      this.old = null;
      this.voice = new VehicleVoice(this.pending ?? this.voice.params, this.options);
      this.pending = null;
   }
}


/*
 * AudioWorklet processor around the vehicle sound core. MIT License, see LICENSE.
 * The build script places this after `vehicle_sound_core.js` in the worklet bundle.
 */

const VEHICLE_PARAMETERS = Object.entries(DEFAULT_CONTROLS)
   .map(([name, defaultValue]) => ({ name, defaultValue, automationRate: 'k-rate' }));

class VehicleSoundProcessor extends AudioWorkletProcessor {
   static get parameterDescriptors() { return VEHICLE_PARAMETERS; }

   constructor(options) {
      super();
      const { params, seed, lite, reportEvery } = options.processorOptions;
      this.engine = new VehicleSoundEngine(params, { sampleRate, seed, lite });
      this.controls = { ...DEFAULT_CONTROLS };
      this.reportEvery = reportEvery || 0;
      this.untilReport = 0;
      this.port.onmessage = ({ data }) => {
         if (data.type === 'params') this.engine.setParams(data.params);
         else if (data.type === 'stop') this.engine.stop();
      };
   }

   process(_inputs, outputs, parameters) {
      const out = outputs[0][0];
      if (!out) return true;
      for (const name in this.controls) this.controls[name] = parameters[name][0];
      const alive = this.engine.process(out, this.controls);
      if (!alive) this.port.postMessage({ type: 'stopped' });
      else if (this.reportEvery > 0 && (this.untilReport -= out.length / sampleRate) <= 0) {
         this.untilReport = this.reportEvery;
         this.port.postMessage({ type: 'state', state: this.engine.state });
      }
      return alive;
   }
}

registerProcessor('vehicle-sound-processor', VehicleSoundProcessor);
})();
