/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */
/**
 * Core DSP classes for the engine sound generator.
 * These are pure JavaScript functions and classes that can be used
 * in both browser and Node.js environments.
 */
const SPEED_OF_SOUND = 343; // speed of sound in m/s
/**
 * A lowpass filter based on the simple IIR filter formula.
 * @param frequency - Filter cutoff frequency in Hz
 * @param sampleRate - Audio sample rate in Hz (must be > 0)
 * @param lastValue - Initial lastValue for smoothing (default: 0)
 */
class LowpassFilter {
    frequency;
    sampleRate;
    lastValue;
    constructor(frequency, sampleRate, lastValue = 0.0) {
        this.frequency = frequency;
        this.sampleRate = sampleRate;
        this.lastValue = lastValue;
        if (sampleRate <= 0) {
            throw new Error("sampleRate must be positive");
        }
        this.alpha = 2.0 * Math.PI / (2.0 * Math.PI * frequency + 1.0 / sampleRate);
    }
    get alpha() { return this._alpha; }
    set alpha(value) { this._alpha = value; }
    _alpha = 0;
    getFilteredValue(value) {
        const filteredValue = this.lastValue + this.alpha * (value - this.lastValue);
        this.lastValue = filteredValue;
        return filteredValue;
    }
}
/**
 * A cylinder waveguide model for engine sound synthesis.
 * @param options - Cylinder configuration options
 */
class Cylinder {
    constructor(options) {
        this.index = options.index;
        this._cylinderWaveguide = new Waveguide(10, 0.75, 0.75);
        this._intakeWaveguide = new Waveguide(options.intakeWaveguideLength, 0.01, options.intakeOpenReflectionFactor);
        this._exhaustWaveguide = new Waveguide(options.exhaustWaveguideLength, options.exhaustClosedReflectionFactor, 0.01);
        this._extractorWaveguide = new Waveguide(options.extractorWaveguideLength, 0.01, 0.01);
        this.intakeOpenReflectionFactor = options.intakeOpenReflectionFactor;
        this.intakeClosedReflectionFactor = options.intakeClosedReflectionFactor;
        this.exhaustOpenReflectionFactor = options.exhaustOpenReflectionFactor;
        this.exhaustClosedReflectionFactor = options.exhaustClosedReflectionFactor;
        this.ignitionTime = options.ignitionTime;
        this.intakeValve = 0;
        this.exhaustValve = 0;
        this.pistonMotion = 0;
        this.fuelIgnition = 0;
    }
    index;
    updateWaveguidesReflectionValues() {
        this.intakeWaveguide.reflectionFactorRight =
            this.intakeOpenReflectionFactor * this.intakeValve +
                this.intakeClosedReflectionFactor * (1.0 - this.intakeValve);
        this.cylinderWaveguide.reflectionFactorLeft =
            this.intakeOpenReflectionFactor * this.intakeValve +
                this.intakeClosedReflectionFactor * (1.0 - this.intakeValve);
        this.exhaustWaveguide.reflectionFactorLeft =
            this.exhaustOpenReflectionFactor * this.exhaustValve +
                this.exhaustClosedReflectionFactor * (1.0 - this.exhaustValve);
        this.cylinderWaveguide.reflectionFactorRight =
            this.exhaustOpenReflectionFactor * this.exhaustValve +
                this.exhaustClosedReflectionFactor * (1.0 - this.exhaustValve);
    }
    /**
     * Update the cylinder model for a given phase.
     * @param intakeNoise - Raw intake noise (0..1)
     * @param straightPipeOutputLeft - Output from the straight pipe
     * @param x - Phase value in [0, 1)
     * @param throttle - Engine throttle (0..1)
     */
    update(intakeNoise, straightPipeOutputLeft, x, throttle) {
        this.exhaustValve = this._exhaustValve(x);
        this.intakeValve = this._intakeValve(x);
        this.pistonMotion = this._pistonMotion(x);
        this.fuelIgnition = this._fuelIgnition(x, this.ignitionTime);
        this.updateWaveguidesReflectionValues();
        // Intake noise scales with throttle: 0.2 + throttle*0.8
        this.intakeNoiseLevel = (0.2 + throttle * 0.8) * this.intakeWaveguide.outputLeft;
        // Exhaust scales with throttle: 0.35 + throttle*0.65
        const exhaustScale = 0.35 + throttle * 0.65;
        this.exhaustOutputLeft = this.exhaustWaveguide.outputLeft * exhaustScale;
        this.exhaustOutputRight = this.exhaustWaveguide.outputRight * exhaustScale;
        const extractorOutputLeft = this.extractorWaveguide.outputLeft;
        const extractorOutputRight = this.extractorWaveguide.outputRight;
        const cylinderOutputLeft = this.cylinderWaveguide.outputLeft;
        const cylinderOutputRight = this.cylinderWaveguide.outputRight;
        const intakeOutputLeft = this.intakeWaveguide.outputLeft;
        const intakeOutputRight = this.intakeWaveguide.outputRight;
        this.extractorWaveguide.add(this.exhaustWaveguide.outputRight, straightPipeOutputLeft);
        this.exhaustWaveguide.add(cylinderOutputRight * (1.0 - 0 * this.exhaustWaveguide.reflectionFactorLeft), extractorOutputLeft);
        this.cylinderWaveguide.add(this.pistonMotion * 1.5 + this.fuelIgnition * 5.0 * this.load, extractorOutputLeft * (1.0 - this.exhaustWaveguide.reflectionFactorLeft));
        this.intakeWaveguide.add(intakeNoise, cylinderOutputLeft * (1.0 - this.intakeWaveguide.reflectionFactorRight));
    }
    _exhaustValve(x) {
        if (0.75 < x && x < 1.0) {
            return -Math.sin(4.0 * Math.PI * x);
        }
        return 0;
    }
    _intakeValve(x) {
        if (0 < x && x < 0.25) {
            return Math.sin(4.0 * Math.PI * x);
        }
        return 0;
    }
    _pistonMotion(x) {
        return Math.cos(4.0 * Math.PI * x);
    }
    _fuelIgnition(x, t) {
        if (0.0 < x && x < 0.5 * t) {
            return Math.sin(2.0 * Math.PI * (x / t));
        }
        return 0;
    }
    /** Engine load factor (idle floor + throttle scaling) */
    get load() {
        return this._load;
    }
    set load(value) {
        this._load = value;
    }
    _load = 0;
    /** Accessors for waveguide outputs */
    get cylinderWaveguide() { return this._cylinderWaveguide; }
    set cylinderWaveguide(value) { this._cylinderWaveguide = value; }
    get intakeWaveguide() { return this._intakeWaveguide; }
    set intakeWaveguide(value) { this._intakeWaveguide = value; }
    get exhaustWaveguide() { return this._exhaustWaveguide; }
    set exhaustWaveguide(value) { this._exhaustWaveguide = value; }
    get extractorWaveguide() { return this._extractorWaveguide; }
    set extractorWaveguide(value) { this._extractorWaveguide = value; }
    get intakeNoiseLevel() { return this._intakeNoiseLevel; }
    set intakeNoiseLevel(value) { this._intakeNoiseLevel = value; }
    get exhaustOutputLeft() { return this._exhaustOutputLeft; }
    set exhaustOutputLeft(value) { this._exhaustOutputLeft = value; }
    get exhaustOutputRight() { return this._exhaustOutputRight; }
    set exhaustOutputRight(value) { this._exhaustOutputRight = value; }
    get currentCylinderAmplitude() { return this._currentCylinderAmplitude; }
    set currentCylinderAmplitude(value) { this._currentCylinderAmplitude = value; }
    _cylinderWaveguide;
    _intakeWaveguide;
    _exhaustWaveguide;
    _extractorWaveguide;
    _intakeNoiseLevel = 0;
    _exhaustOutputLeft = 0;
    _exhaustOutputRight = 0;
    _currentCylinderAmplitude = 0;
    intakeOpenReflectionFactor;
    intakeClosedReflectionFactor;
    exhaustOpenReflectionFactor;
    exhaustClosedReflectionFactor;
    ignitionTime;
    intakeValve;
    exhaustValve;
    pistonMotion;
    fuelIgnition;
}
/**
 * A muffler composed of multiple waveguide elements.
 * @param options - Muffler configuration options
 */
class Muffler {
    _elements;
    _elementsCount;
    _elementsCountInverse;
    _outputLeft;
    _outputRight;
    constructor(options) {
        this._elements = options.elementLengths.map((len) => new Waveguide(len, 0.0, options.action));
        this._elementsCount = options.elementLengths.length;
        this._elementsCountInverse = 1.0 / options.elementLengths.length;
        this._outputLeft = 0.0;
        this._outputRight = 0.0;
    }
    update(mufflerInput, outletValue) {
        mufflerInput = this._elementsCountInverse * mufflerInput;
        outletValue = this._elementsCountInverse * outletValue;
        this._outputLeft = 0.0;
        this._outputRight = 0.0;
        for (let i = 0; i < this._elementsCount; i++) {
            this._outputLeft += this._elements[i].outputLeft;
            this._outputRight += this._elements[i].outputRight;
            this._elements[i].add(mufflerInput, outletValue);
        }
    }
    get elements() { return this._elements; }
    get elementsCount() { return this._elementsCount; }
    get elementsCountInverse() { return this._elementsCountInverse; }
    get outputLeft() { return this._outputLeft; }
    get outputRight() { return this._outputRight; }
    set outputLeft(v) { this._outputLeft = v; }
    set outputRight(v) { this._outputRight = v; }
}
/**
 * A delay line with circular buffer.
 * @param length - Length of the delay line (must be >= 1)
 */
class DelayLine {
    _data;
    _index;
    constructor(length) {
        if (length < 1) {
            throw new Error("The length of the delay line needs to be a positive value.");
        }
        this._data = new Float32Array(length);
        this._index = 0;
    }
    setValues(values, factor) {
        if (this._data.length !== values.length) {
            throw new Error('The "values" array needs to have the same length as the delay line.');
        }
        for (let i = 0; i < values.length; i++) {
            this._data[i] = factor * values[i];
        }
    }
    updateLeft(value) {
        this._data[this._index] = value;
        this._index++;
        if (this._index >= this._data.length) {
            this._index = 0;
        }
    }
    updateRight(value) {
        this._data[this._index] = value;
        this._index--;
        if (this._index < 0) {
            this._index = this._data.length - 1;
        }
    }
    getAtPosition(index) {
        index = this._index + index;
        while (index < 0) {
            index += this._data.length;
        }
        while (index >= this._data.length) {
            index -= this._data.length;
        }
        return this._data[index];
    }
    get data() { return this._data; }
    get index() { return this._index; }
    set index(v) { this._index = v; }
}
/**
 * A waveguide delay line with reflection.
 * @param length - Length of the waveguide (must be >= 1)
 * @param reflectionFactorLeft - Reflection factor for the left side
 * @param reflectionFactorRight - Reflection factor for the right side
 */
class Waveguide {
    _upper;
    _lower;
    _reflectionFactorLeft;
    _reflectionFactorRight;
    _maxIndex;
    _outputLeft;
    _outputRight;
    constructor(length, reflectionFactorLeft, reflectionFactorRight) {
        if (length < 1) {
            throw new Error("The length of the waveguide needs to be a positive value.");
        }
        this._upper = new DelayLine(length);
        this._lower = new DelayLine(length);
        this._reflectionFactorLeft = reflectionFactorLeft;
        this._reflectionFactorRight = reflectionFactorRight;
        this._maxIndex = length - 1;
        this._outputLeft = 0.0;
        this._outputRight = 0.0;
    }
    /**
     * Add values to both delay lines and return outputs.
     * @param valueLeft - Input value for the left side
     * @param valueRight - Input value for the right side
     */
    add(valueLeft, valueRight) {
        const reflectedValueLeft = this._lower.getAtPosition(0 * this._maxIndex) * this._reflectionFactorLeft;
        this._outputLeft =
            this._lower.getAtPosition(0 * this._maxIndex) * (1.0 - this._reflectionFactorLeft);
        const reflectedValueRight = this._upper.getAtPosition(0 * this._maxIndex) * this._reflectionFactorRight;
        this._outputRight =
            this._upper.getAtPosition(0 * this._maxIndex) * (1.0 - this._reflectionFactorRight);
        this._upper.updateRight(valueLeft + reflectedValueLeft);
        this._lower.updateLeft(valueRight + reflectedValueRight);
    }
    get upper() { return this._upper; }
    get lower() { return this._lower; }
    get reflectionFactorLeft() { return this._reflectionFactorLeft; }
    set reflectionFactorLeft(value) { this._reflectionFactorLeft = value; }
    get reflectionFactorRight() { return this._reflectionFactorRight; }
    set reflectionFactorRight(value) { this._reflectionFactorRight = value; }
    get maxIndex() { return this._maxIndex; }
    get outputLeft() { return this._outputLeft; }
    get outputRight() { return this._outputRight; }
    set outputLeft(v) { this._outputLeft = v; }
    set outputRight(v) { this._outputRight = v; }
}
/**
 * Re-export all core DSP classes for convenient imports.
 */
export { LowpassFilter, Cylinder, Muffler, DelayLine, Waveguide, SPEED_OF_SOUND, };
//# sourceMappingURL=dsp.js.map