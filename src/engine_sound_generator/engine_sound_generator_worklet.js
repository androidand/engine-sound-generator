/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 *
 * AudioWorklet processor for procedural engine sound synthesis.
 * This file must remain plain ES5-compatible JS — AudioWorklet does not
 * support ES-module imports.
 */

// ── DSP Primitives (inline — no imports) ──────────────────────────

class LowpassFilter {
   constructor(frequency, sampleRate, lastValue = 0.0) {
      this.frequency = frequency;
      this.sampleRate = sampleRate;
      this.lastValue = lastValue;
      this.alpha = 2.0 * Math.PI / (2.0 * Math.PI * frequency + 1.0 / sampleRate);
   }
   getFilteredValue(value) {
      const filteredValue = this.lastValue + this.alpha * (value - this.lastValue);
      this.lastValue = filteredValue;
      return filteredValue;
   }
}

class DelayLine {
   constructor(length) {
      if (length < 1) throw new Error("Delay line length must be >= 1");
      this._data = new Float32Array(length);
      this._index = 0;
   }
   updateLeft(value) {
      this._data[this._index] = value;
      this._index = (this._index + 1) >= this._data.length ? 0 : this._index + 1;
   }
   updateRight(value) {
      this._data[this._index] = value;
      this._index = this._index - 1 < 0 ? this._data.length - 1 : this._index - 1;
   }
   getAtPosition(offset) {
      let i = this._index + offset;
      while (i < 0) i += this._data.length;
      while (i >= this._data.length) i -= this._data.length;
      return this._data[i];
   }
}

class Waveguide {
   constructor(length, reflectionFactorLeft, reflectionFactorRight) {
      this._upper = new DelayLine(length);
      this._lower = new DelayLine(length);
      this.reflectionFactorLeft = reflectionFactorLeft;
      this.reflectionFactorRight = reflectionFactorRight;
      this._maxIndex = length - 1;
      this._outputLeft = 0;
      this._outputRight = 0;
   }
   add(valueLeft, valueRight) {
      const reflL = this._lower.getAtPosition(0) * this.reflectionFactorLeft;
      this._outputLeft = this._lower.getAtPosition(0) * (1.0 - this.reflectionFactorLeft);
      const reflR = this._upper.getAtPosition(0) * this.reflectionFactorRight;
      this._outputRight = this._upper.getAtPosition(0) * (1.0 - this.reflectionFactorRight);
      this._upper.updateRight(valueLeft + reflL);
      this._lower.updateLeft(valueRight + reflR);
   }
   get outputLeft() { return this._outputLeft; }
   set outputLeft(v) { this._outputLeft = v; }
   get outputRight() { return this._outputRight; }
   set outputRight(v) { this._outputRight = v; }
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
      this._load = 0;
      this._intakeNoiseLevel = 0;
      this._exhaustOutputLeft = 0;
      this._exhaustOutputRight = 0;
      this._currentCylinderAmplitude = 0;
   }
   get load() { return this._load; }
   set load(v) { this._load = v; }
   get intakeNoiseLevel() { return this._intakeNoiseLevel; }
   set intakeNoiseLevel(v) { this._intakeNoiseLevel = v; }
   get exhaustOutputLeft() { return this._exhaustOutputLeft; }
   set exhaustOutputLeft(v) { this._exhaustOutputLeft = v; }
   get exhaustOutputRight() { return this._exhaustOutputRight; }
   set exhaustOutputRight(v) { this._exhaustOutputRight = v; }
   get currentCylinderAmplitude() { return this._currentCylinderAmplitude; }
   set currentCylinderAmplitude(v) { this._currentCylinderAmplitude = v; }

   updateWaveguidesReflectionValues() {
      const iv = this.intakeValve;
      const ev = this.exhaustValve;
      this.intakeWaveguide.reflectionFactorRight = this.intakeOpenReflectionFactor * iv + this.intakeClosedReflectionFactor * (1.0 - iv);
      this.cylinderWaveguide.reflectionFactorLeft = this.intakeOpenReflectionFactor * iv + this.intakeClosedReflectionFactor * (1.0 - iv);
      this.exhaustWaveguide.reflectionFactorLeft = this.exhaustOpenReflectionFactor * ev + this.exhaustClosedReflectionFactor * (1.0 - ev);
      this.cylinderWaveguide.reflectionFactorRight = this.exhaustOpenReflectionFactor * ev + this.exhaustClosedReflectionFactor * (1.0 - ev);
   }

   update(intakeNoise, straightPipeOutputLeft, x, throttle) {
      this.exhaustValve = this._exhaustValve(x);
      this.intakeValve = this._intakeValve(x);
      this.pistonMotion = this._pistonMotion(x);
      this.fuelIgnition = this._fuelIgnition(x, this.ignitionTime);
      this.updateWaveguidesReflectionValues();

      this.intakeNoiseLevel = (0.2 + throttle * 0.8) * this.intakeWaveguide.outputLeft;
      const exhaustScale = 0.35 + throttle * 0.65;
      this.exhaustOutputLeft = this.exhaustWaveguide.outputLeft * exhaustScale;
      this.exhaustOutputRight = this.exhaustWaveguide.outputRight * exhaustScale;

      const eoL = this.extractorWaveguide.outputLeft;
      const eoR = this.extractorWaveguide.outputRight;
      const coL = this.cylinderWaveguide.outputLeft;
      const coR = this.cylinderWaveguide.outputRight;
      const ioL = this.intakeWaveguide.outputLeft;
      const ioR = this.intakeWaveguide.outputRight;

      this.extractorWaveguide.add(this.exhaustWaveguide.outputRight, straightPipeOutputLeft);
      this.exhaustWaveguide.add(coR * (1.0 - 0 * this.exhaustWaveguide.reflectionFactorLeft), eoL);
      this.cylinderWaveguide.add(this.pistonMotion * 1.5 + this.fuelIgnition * 5.0 * this.load, eoL * (1.0 - this.exhaustWaveguide.reflectionFactorLeft));
      this.intakeWaveguide.add(intakeNoise, coL * (1.0 - this.intakeWaveguide.reflectionFactorRight));
   }

   _exhaustValve(x) { return (x > 0.75 && x < 1.0) ? -Math.sin(4.0 * Math.PI * x) : 0; }
   _intakeValve(x) { return (x > 0 && x < 0.25) ? Math.sin(4.0 * Math.PI * x) : 0; }
   _pistonMotion(x) { return Math.cos(4.0 * Math.PI * x); }
   _fuelIgnition(x, t) { return (x > 0.0 && x < 0.5 * t) ? Math.sin(2.0 * Math.PI * (x / t)) : 0; }
}

class Muffler {
   constructor(opts) {
      this._elements = opts.elementLengths.map(len => new Waveguide(len, 0.0, opts.action));
      this._count = opts.elementLengths.length;
      this._countInv = 1.0 / this._count;
      this._outputLeft = 0;
      this._outputRight = 0;
   }
   update(mufflerInput, outletValue) {
      mufflerInput = this._countInv * mufflerInput;
      outletValue = this._countInv * outletValue;
      this._outputLeft = 0;
      this._outputRight = 0;
      for (let i = 0; i < this._count; i++) {
         this._outputLeft += this._elements[i].outputLeft;
         this._outputRight += this._elements[i].outputRight;
         this._elements[i].add(mufflerInput, outletValue);
      }
   }
   get outputLeft() { return this._outputLeft; }
   set outputLeft(v) { this._outputLeft = v; }
   get outputRight() { return this._outputRight; }
   set outputRight(v) { this._outputRight = v; }
}

// ── AudioWorklet Processor ────────────────────────────────────────

class EngineSoundGenerator extends AudioWorkletProcessor {
   constructor(options) {
      super();
      const opts = options.processorOptions || {};

      this._sampleRate = sampleRate;
      this._secondsPerSample = 1.0 / sampleRate;
      this._rpm = 0;
      this._currentRevolution = 0;
      this._throttle = 0;

      this._intakeNoiseFilter = new LowpassFilter(11000, sampleRate);
      this._crankshaftFilter = new LowpassFilter(75, sampleRate);
      this._engineFilter = new LowpassFilter(125, sampleRate);

      this._sound = null;
      this._intakeSound = null;
      this._outletSound = null;

      this._cylinders = [];
      this._cylindersCount = 0;
      this._cylindersCountInv = 0;
      this._straightPipe = null;
      this._muffler = null;

      this._updateParameters(opts);

      this.port.onmessage = (e) => {
         if (e.data.cylinders !== undefined) {
            this._updateParameters(e.data);
         }
      };
   }

   _updateParameters(opts) {
      const cylinderCount = opts.cylinders || 4;
      this._cylinders = [];
      this._cylindersCount = cylinderCount;
      this._cylindersCountInv = 1.0 / cylinderCount;

      for (let i = 0; i < cylinderCount; i++) {
         this._cylinders.push(new Cylinder({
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

      this._straightPipe = new Waveguide(
         opts.straightPipeWaveguideLength || 128,
         opts.straightPipeReflectionFactor || 0.01,
         opts.straightPipeReflectionFactor || 0.01
      );

      this._muffler = new Muffler({
         elementLengths: opts.mufflerElementsLength || [10, 15, 20, 25],
         action: opts.action || 0.12,
      });
   }

   static get parameterDescriptors() {
      return [
         { name: 'throttle', defaultValue: 0.0, minValue: 0.0, maxValue: 1.0, automationRate: 'a-rate' },
         { name: 'rpm', defaultValue: 0.0, minValue: 0.0, automationRate: 'a-rate' },
      ];
   }

   _updateSample(i) {
      this._sound[i] = 0.0;

      let intakeNoise = this._intakeNoiseFilter.getFilteredValue(2.0 * Math.random() - 1.0);
      if (this._rpm < 25) intakeNoise = 0;

      const crankshaftValue = this._crankshaftFilter.getFilteredValue(0.25 * Math.random());
      for (let c = 0; c < this._cylinders.length; c++) {
         const x = this._currentRevolution + c * (this._cylindersCountInv + crankshaftValue);
         this._cylinders[c].load = 0.1 + this._throttle * 0.9;
         this._cylinders[c].update(intakeNoise, this._straightPipe.outputLeft, x % 1, this._throttle);
         this._sound[i] += this._cylinders[c].cylinderWaveguide.outputLeft;
      }
      this._currentRevolution += this._secondsPerSample * this._rpm / 120.0;
      if (this._currentRevolution > 1.0) this._currentRevolution -= 1.0;

      this._intakeSound[i] = 0;
      for (let c = 0; c < this._cylinders.length; c++) {
         this._intakeSound[i] += this._cylinders[c].intakeWaveguide.outputLeft;
      }

      let straightPipeInput = 0;
      for (let c = 0; c < this._cylinders.length; c++) {
         straightPipeInput += this._cylinders[c].extractorWaveguide.outputRight;
      }
      this._straightPipe.add(straightPipeInput, this._muffler.outputLeft);

      const outlet = new Waveguide(5, 0.01, 0.01);
      outlet.add(this._muffler.outputRight, 0.0);
      this._outletSound[i] = outlet.outputRight;

      this._muffler.update(this._straightPipe.outputRight, outlet.outputLeft);
   }

   process(inputList, outputList, parameters) {
      const chunkSize = outputList[0][0].length;
      const channelIntake = outputList[0][0];
      const channelEngineBlock = outputList[1][0];
      const channelOutlet = outputList[2][0];

      this._sound = channelEngineBlock;
      this._intakeSound = channelIntake;
      this._outletSound = channelOutlet;

      for (let i = 0; i < chunkSize; i++) {
         this._throttle = parameters.throttle.length > 1 ? parameters.throttle[i] : parameters.throttle[0];
         this._rpm = parameters.rpm.length > 1 ? parameters.rpm[i] : parameters.rpm[0];
         this._updateSample(i);
      }

      for (let i = 0; i < chunkSize; i++) {
         channelEngineBlock[i] = this._engineFilter.getFilteredValue(this._sound[i]);
      }

      return true;
   }
}

registerProcessor('engine-sound-processor', EngineSoundGenerator);
