/**
 * Core DSP classes for the engine sound generator.
 * These are pure JavaScript functions and classes that can be used
 * in both browser and Node.js environments.
 */
declare const SPEED_OF_SOUND = 343;
/**
 * A lowpass filter based on the simple IIR filter formula.
 * @param frequency - Filter cutoff frequency in Hz
 * @param sampleRate - Audio sample rate in Hz (must be > 0)
 * @param lastValue - Initial lastValue for smoothing (default: 0)
 */
declare class LowpassFilter {
    frequency: number;
    sampleRate: number;
    lastValue: number;
    constructor(frequency: number, sampleRate: number, lastValue?: number);
    get alpha(): number;
    set alpha(value: number);
    private _alpha;
    getFilteredValue(value: number): number;
}
/**
 * A cylinder waveguide model for engine sound synthesis.
 * @param options - Cylinder configuration options
 */
declare class Cylinder {
    constructor(options: {
        index: number;
        intakeWaveguideLength: number;
        exhaustWaveguideLength: number;
        extractorWaveguideLength: number;
        intakeOpenReflectionFactor: number;
        intakeClosedReflectionFactor: number;
        exhaustOpenReflectionFactor: number;
        exhaustClosedReflectionFactor: number;
        ignitionTime: number;
    });
    readonly index: number;
    updateWaveguidesReflectionValues(): void;
    /**
     * Update the cylinder model for a given phase.
     * @param intakeNoise - Raw intake noise (0..1)
     * @param straightPipeOutputLeft - Output from the straight pipe
     * @param x - Phase value in [0, 1)
     * @param throttle - Engine throttle (0..1)
     */
    update(intakeNoise: number, straightPipeOutputLeft: number, x: number, throttle: number): void;
    _exhaustValve(x: number): number;
    _intakeValve(x: number): number;
    _pistonMotion(x: number): number;
    _fuelIgnition(x: number, t: number): number;
    /** Engine load factor (idle floor + throttle scaling) */
    get load(): number;
    set load(value: number);
    private _load;
    /** Accessors for waveguide outputs */
    get cylinderWaveguide(): Waveguide;
    set cylinderWaveguide(value: Waveguide);
    get intakeWaveguide(): Waveguide;
    set intakeWaveguide(value: Waveguide);
    get exhaustWaveguide(): Waveguide;
    set exhaustWaveguide(value: Waveguide);
    get extractorWaveguide(): Waveguide;
    set extractorWaveguide(value: Waveguide);
    get intakeNoiseLevel(): number;
    set intakeNoiseLevel(value: number);
    get exhaustOutputLeft(): number;
    set exhaustOutputLeft(value: number);
    get exhaustOutputRight(): number;
    set exhaustOutputRight(value: number);
    get currentCylinderAmplitude(): number;
    set currentCylinderAmplitude(value: number);
    private _cylinderWaveguide;
    private _intakeWaveguide;
    private _exhaustWaveguide;
    private _extractorWaveguide;
    private _intakeNoiseLevel;
    private _exhaustOutputLeft;
    private _exhaustOutputRight;
    private _currentCylinderAmplitude;
    readonly intakeOpenReflectionFactor: number;
    readonly intakeClosedReflectionFactor: number;
    readonly exhaustOpenReflectionFactor: number;
    readonly exhaustClosedReflectionFactor: number;
    readonly ignitionTime: number;
    intakeValve: number;
    exhaustValve: number;
    pistonMotion: number;
    fuelIgnition: number;
}
/**
 * A muffler composed of multiple waveguide elements.
 * @param options - Muffler configuration options
 */
declare class Muffler {
    private _elements;
    private _elementsCount;
    private _elementsCountInverse;
    _outputLeft: number;
    _outputRight: number;
    constructor(options: {
        elementLengths: number[];
        action: number;
    });
    update(mufflerInput: number, outletValue: number): void;
    get elements(): Waveguide[];
    get elementsCount(): number;
    get elementsCountInverse(): number;
    get outputLeft(): number;
    get outputRight(): number;
    set outputLeft(v: number);
    set outputRight(v: number);
}
/**
 * A delay line with circular buffer.
 * @param length - Length of the delay line (must be >= 1)
 */
declare class DelayLine {
    _data: Float32Array;
    _index: number;
    constructor(length: number);
    setValues(values: number[], factor: number): void;
    updateLeft(value: number): void;
    updateRight(value: number): void;
    getAtPosition(index: number): number;
    get data(): Float32Array;
    get index(): number;
    set index(v: number);
}
/**
 * A waveguide delay line with reflection.
 * @param length - Length of the waveguide (must be >= 1)
 * @param reflectionFactorLeft - Reflection factor for the left side
 * @param reflectionFactorRight - Reflection factor for the right side
 */
declare class Waveguide {
    _upper: DelayLine;
    _lower: DelayLine;
    _reflectionFactorLeft: number;
    _reflectionFactorRight: number;
    _maxIndex: number;
    _outputLeft: number;
    _outputRight: number;
    constructor(length: number, reflectionFactorLeft: number, reflectionFactorRight: number);
    /**
     * Add values to both delay lines and return outputs.
     * @param valueLeft - Input value for the left side
     * @param valueRight - Input value for the right side
     */
    add(valueLeft: number, valueRight: number): void;
    get upper(): DelayLine;
    get lower(): DelayLine;
    get reflectionFactorLeft(): number;
    set reflectionFactorLeft(value: number);
    get reflectionFactorRight(): number;
    set reflectionFactorRight(value: number);
    get maxIndex(): number;
    get outputLeft(): number;
    get outputRight(): number;
    set outputLeft(v: number);
    set outputRight(v: number);
}
/**
 * Re-export all core DSP classes for convenient imports.
 */
export { LowpassFilter, Cylinder, Muffler, DelayLine, Waveguide, SPEED_OF_SOUND, };
//# sourceMappingURL=dsp.d.ts.map