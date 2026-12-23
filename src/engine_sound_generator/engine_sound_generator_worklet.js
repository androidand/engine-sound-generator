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
