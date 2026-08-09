/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */

/**
 * Standalone DSP module for testing.
 * Contains the same classes as the AudioWorklet but without AudioWorkletProcessor.
 */

const SPEED_OF_SOUND = 343;

class LowpassFilter {
    constructor(frequency, sampleRate, lastValue = 0.0) {
        if (sampleRate <= 0) {
            throw new Error("sampleRate must be positive");
        }
        this.frequency = frequency;
        this.sampleRate = sampleRate;
        this.alpha = 2.0 * Math.PI / (2.0 * Math.PI * frequency + 1.0 / sampleRate);
        this.lastValue = lastValue;
    }

    getFilteredValue(value) {
        const filteredValue = this.lastValue + this.alpha * (value - this.lastValue);
        this.lastValue = filteredValue;
        return filteredValue;
    }
}

class DelayLine {
    constructor(length) {
        if (length < 1) {
            throw new Error("The length of the delay line needs to be a positive value.");
        }
        this.data = new Float32Array(length);
        this.index = 0;
    }

    setValues(values, factor) {
        if (this.data.length !== values.length) {
            throw Error("The \"values\" array needs to have the same length as the delay line.");
        }
        for (let i = 0; i < values.length; i++) {
            this.data[i] = factor * values[i];
        }
    }

    updateLeft(value) {
        this.data[this.index] = value;
        this.index++;
        if (this.index >= this.data.length) {
            this.index = 0;
        }
    }

    updateRight(value) {
        this.data[this.index] = value;
        this.index--;
        if (this.index < 0) {
            this.index = this.data.length - 1;
        }
    }

    getAtPosition(index) {
        index = this.index + index;
        while (index < 0) {
            index += this.data.length;
        }
        while (index >= this.data.length) {
            index -= this.data.length;
        }
        return this.data[index];
    }
}

class Waveguide {
    constructor(length, reflectionFactorLeft, reflectionFactorRight) {
        if (length < 1) {
            throw new Error("The length of the waveguide needs to be a positive value.");
        }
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

class Cylinder {
    constructor({ index, intakeWaveguideLength, exhaustWaveguideLength, extractorWaveguideLength, intakeOpenReflectionFactor, intakeClosedReflectionFactor, exhaustOpenReflectionFactor, exhaustClosedReflectionFactor, ignitionTime }) {
        this.index = index;
        this._cylinderWaveguide = new Waveguide(10, 0.75, 0.75);
        this._intakeWaveguide = new Waveguide(intakeWaveguideLength, 0.01, intakeOpenReflectionFactor);
        this._exhaustWaveguide = new Waveguide(exhaustWaveguideLength, exhaustClosedReflectionFactor, 0.01);
        this._extractorWaveguide = new Waveguide(extractorWaveguideLength, 0.01, 0.01);
        this.intakeOpenReflectionFactor = intakeOpenReflectionFactor;
        this.intakeClosedReflectionFactor = intakeClosedReflectionFactor;
        this.exhaustOpenReflectionFactor = exhaustOpenReflectionFactor;
        this.exhaustClosedReflectionFactor = exhaustClosedReflectionFactor;
        this.ignitionTime = ignitionTime;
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

    get cylinderWaveguide() { return this._cylinderWaveguide; }
    get intakeWaveguide() { return this._intakeWaveguide; }
    get exhaustWaveguide() { return this._exhaustWaveguide; }
    get extractorWaveguide() { return this._extractorWaveguide; }
    get intakeNoiseLevel() { return this._intakeNoiseLevel; }
    set intakeNoiseLevel(v) { this._intakeNoiseLevel = v; }
    get exhaustOutputLeft() { return this._exhaustOutputLeft; }
    set exhaustOutputLeft(v) { this._exhaustOutputLeft = v; }
    get exhaustOutputRight() { return this._exhaustOutputRight; }
    set exhaustOutputRight(v) { this._exhaustOutputRight = v; }
    get load() { return this._load; }
    set load(v) { this._load = v; }

    updateWaveguidesReflectionValues() {
        this.intakeWaveguide.reflectionFactorRight = this.intakeOpenReflectionFactor * this.intakeValve + this.intakeClosedReflectionFactor * (1.0 - this.intakeValve);
        this.cylinderWaveguide.reflectionFactorLeft = this.intakeOpenReflectionFactor * this.intakeValve + this.intakeClosedReflectionFactor * (1.0 - this.intakeValve);
        this.exhaustWaveguide.reflectionFactorLeft = this.exhaustOpenReflectionFactor * this.exhaustValve + this.exhaustClosedReflectionFactor * (1.0 - this.exhaustValve);
        this.cylinderWaveguide.reflectionFactorRight = this.exhaustOpenReflectionFactor * this.exhaustValve + this.exhaustClosedReflectionFactor * (1.0 - this.exhaustValve);
    }

    update(intakeNoise, straightPipeOutputLeft, x, throttle) {
        this.exhaustValve = exhaustValve(x);
        this.intakeValve = intakeValve(x);
        this.pistonMotion = pistonMotion(x);
        this.fuelIgnition = fuelIgnition(x, this.ignitionTime);
        this.updateWaveguidesReflectionValues();

        this.intakeNoiseLevel = (0.2 + throttle * 0.8) * this.intakeWaveguide.outputLeft;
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
}

class Muffler {
    constructor({ elementLengths, action }) {
        this.elements = elementLengths.map(len => new Waveguide(len, 0.0, action));
        this.elementsCount = elementLengths.length;
        this.elementsCountInverse = 1.0 / elementLengths.length;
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

function exhaustValve(x) {
    if (0.75 < x && x < 1.0) return -Math.sin(4.0 * Math.PI * x);
    return 0;
}

function intakeValve(x) {
    if (0 < x && x < 0.25) return Math.sin(4.0 * Math.PI * x);
    return 0;
}

function pistonMotion(x) {
    return Math.cos(4.0 * Math.PI * x);
}

function fuelIgnition(x, t) {
    if (0.0 < x && x < 0.5 * t) return Math.sin(2.0 * Math.PI * (x / t));
    return 0;
}

function lowpassFilter(frequency, sampleRate) {
    return {
        frequency,
        sampleRate,
        alpha: 2.0 * Math.PI / (2.0 * Math.PI * frequency + 1.0 / sampleRate),
        lastValue: 0.0
    };
}

function lowpassStep(filter, value) {
    filter.lastValue = filter.lastValue + filter.alpha * (value - filter.lastValue);
    return filter.lastValue;
}

function renderEngine({
    sampleRate = 48000,
    durationSec = 0.5,
    cylinders = 4,
    intakeWaveguideLength = 120,
    exhaustWaveguideLength = 130,
    extractorWaveguideLength = 100,
    intakeOpenReflectionFactor = 0.01,
    intakeClosedReflectionFactor = 0.95,
    exhaustOpenReflectionFactor = 0.01,
    exhaustClosedReflectionFactor = 0.90,
    ignitionTime = 0.016,
    straightPipeWaveguideLength = 128,
    straightPipeReflectionFactor = 0.01,
    mufflerElementsLength = [10, 15, 20, 25],
    action = 0.12,
    outletWaveguideLength = 5,
    outletReflectionFactor = 0.01,
    rpmProfile = [0],
    throttleProfile = [0],
    throttleRamp = 0.02,
    rpmRamp = 0.8,
    idleRpm = 700,
    redline = 7200
}) {
    const numSamples = Math.floor(sampleRate * durationSec);
    const buffers = {
        intake: new Float32Array(numSamples),
        engineBlock: new Float32Array(numSamples),
        outlet: new Float32Array(numSamples)
    };

    const numProfilePoints = Math.max(rpmProfile.length, throttleProfile.length);
    const profileDelta = numProfilePoints > 1 ? durationSec / (numProfilePoints - 1) : durationSec;

    const cylConfigs = [];
    for (let i = 0; i < cylinders; i++) {
        cylConfigs.push(new Cylinder({
            index: i,
            intakeWaveguideLength,
            exhaustWaveguideLength,
            extractorWaveguideLength,
            intakeOpenReflectionFactor,
            intakeClosedReflectionFactor,
            exhaustOpenReflectionFactor,
            exhaustClosedReflectionFactor,
            ignitionTime
        }));
    }

    const straightPipe = new Waveguide(straightPipeWaveguideLength, straightPipeReflectionFactor, straightPipeReflectionFactor);
    const muffler = new Muffler({ elementLengths: mufflerElementsLength, action });
    const outlet = new Waveguide(outletWaveguideLength, outletReflectionFactor, outletReflectionFactor);

    const intakeNoiseFilter = new LowpassFilter(11000.0, sampleRate);
    const crankshaftFilter = new LowpassFilter(75.0, sampleRate);
    const engineFilter = new LowpassFilter(125.0, sampleRate);

    let currentRevolution = 0.0;
    let rpmSmoothed = 0.0;
    let throttleSmoothed = 0.0;
    const RPM_SLEW_RATE = 0.5;
    const THROTTLE_SLEW_RATE = 2.0;
    const secondsPerSample = 1.0 / sampleRate;
    const rpmSmoothingAlpha = 1.0 - Math.exp(-RPM_SLEW_RATE * secondsPerSample);
    const throttleSmoothingAlpha = 1.0 - Math.exp(-THROTTLE_SLEW_RATE * secondsPerSample);
    const cylindersCountInverse = 1.0 / cylinders;

    for (let s = 0; s < numSamples; s++) {
        const t = s * secondsPerSample;
        const profileIdx = Math.min(Math.floor(t / profileDelta), numProfilePoints - 1);
        const p = (profileIdx + 1) / numProfilePoints;
        const targetThrottle = throttleRamp * Math.min(1.0, p);
        const targetRpm = idleRpm + (rpmRamp * (redline - idleRpm)) * Math.min(1.0, p);

        throttleSmoothed = throttleSmoothed + throttleSmoothingAlpha * (targetThrottle - throttleSmoothed);
        rpmSmoothed = rpmSmoothed + rpmSmoothingAlpha * (targetRpm - rpmSmoothed);

        let intakeNoise = intakeNoiseFilter.getFilteredValue(2.0 * Math.random() - 1.0);
        if (rpmSmoothed < 25.0) intakeNoise = 0;

        const crankshaftValue = crankshaftFilter.getFilteredValue(0.25 * Math.random());

        let soundSum = 0.0;
        let intakeSum = 0.0;
        let straightPipeInput = 0.0;

        for (let i = 0; i < cylinders; i++) {
            const cyl = cylConfigs[i];
            const x = currentRevolution + i * (cylindersCountInverse + crankshaftValue);
            cyl.update(intakeNoise, straightPipe.outputLeft, x % 1, throttleSmoothed);

            soundSum += cyl.cylinderWaveguide.outputLeft;
            intakeSum += cyl.intakeWaveguide.outputLeft;
            straightPipeInput += cyl.extractorWaveguide.outputRight;
        }

        currentRevolution += secondsPerSample * rpmSmoothed / 120.0;
        if (currentRevolution > 1.0) currentRevolution -= 1.0;

        straightPipe.add(straightPipeInput, muffler.outputLeft);
        outlet.add(muffler.outputRight, 0.0);
        muffler.update(straightPipe.outputRight, outlet.outputLeft);

        buffers.engineBlock[s] = engineFilter.getFilteredValue(soundSum);
        buffers.intake[s] = intakeSum;
        buffers.outlet[s] = outlet.outputRight;
    }

    return buffers;
}

export {
    LowpassFilter,
    DelayLine,
    Waveguide,
    Cylinder,
    Muffler,
    lowpassFilter,
    lowpassStep,
    renderEngine,
    exhaustValve,
    intakeValve,
    pistonMotion,
    fuelIgnition,
    SPEED_OF_SOUND
};
