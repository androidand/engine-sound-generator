import { ProceduralEngineAudio } from './procedural.js';
/**
 * DrivetrainAudioModel — maps driving state to engine RPM and gear.
 *
 * State input:
 *   { speedMps, throttle, braking, airborne }
 *
 * Output:
 *   { rpm, gear }
 *
 * The model computes wheel RPM from speed, then derives engine RPM using
 * the selected gear's ratio and the final drive. Gear selection uses
 * threshold-based up/down shifts with hysteresis to prevent oscillation
 * near shift points. RPM is blended across a shift to keep the sound smooth.
 *
 * Special states:
 *   - braking: throttle is cut to zero (engine braking)
 *   - airborne: engine free-revves toward throttle-demanded RPM without
 *     gear constraints (no load, no gear)
 */
declare class DrivetrainAudioModel {
    private _finalDrive;
    private _idleRpm;
    private _redline;
    private _shiftTime;
    private _gearRatios;
    private _wheelRadius;
    private _shiftUpThreshold;
    private _shiftDownThreshold;
    private _shiftHysteresis;
    private _shiftRpmFloor;
    private _shiftRpmCeil;
    private _currentGear;
    private _rpmTarget;
    constructor(options?: {
        finalDrive?: number;
        idleRpm?: number;
        redline?: number;
        shiftTime?: number;
        gearRatios?: number[];
        wheelRadius?: number;
        shiftUpThreshold?: number;
        shiftDownThreshold?: number;
        shiftHysteresis?: number;
        shiftRpmFloor?: number;
        shiftRpmCeil?: number;
    });
    /** Get the current gear index (0-based). */
    getGear(): number;
    /** Get the current RPM target. */
    getRpm(): number;
    /**
     * Update the model given driving state.
     * @param state — { speedMps, throttle, braking, airborne }
     * @param delta — seconds elapsed since last call
     */
    update(state: {
        speedMps: number;
        throttle: number;
        braking: boolean;
        airborne: boolean;
    }, delta: number): {
        rpm: number;
        gear: number | null;
    };
}
/**
 * EnginePreset — a named configuration of drivetrain and worklet parameters.
 *
 * Fields:
 *   - cylinders: integer
 *   - intakeWaveguideLength: samples
 *   - exhaustWaveguideLength: samples
 *   - extractorWaveguideLength: samples
 *   - intakeOpenReflectionFactor: number
 *   - intakeClosedReflectionFactor: number
 *   - exhaustOpenReflectionFactor: number
 *   - exhaustClosedReflectionFactor: number
 *   - ignitionTime: seconds
 *   - straightPipeWaveguideLength: samples
 *   - straightPipeReflectionFactor: number
 *   - mufflerElementsLength: number[]
 *   - action: number (muffler damping)
 *   - outletWaveguideLength: samples
 *   - outletReflectionFactor: number
 *   - gearRatios: number[] (e.g. [2.536, 1.645, 1.194, 0.973, 0.815, 0.710])
 *   - finalDrive: number
 *   - wheelRadius: number (meters)
 *   - idleRpm: number
 *   - redline: number
 *   - shiftTime: number (seconds)
 *   - shiftUpThreshold: number (km/h)
 *   - shiftDownThreshold: number (km/h)
 *   - shiftHysteresis: number (km/h)
 *   - shiftRpmFloor: number
 *   - shiftRpmCeil: number
 *
 * Channel gains:
 *   - intake: 0.8
 *   - engineBlock: 0.4
 *   - outlet: 0.9
 *   - master: 1.0
 */
/**
 * city-inline-4 — inline-4 tuned for city driving.
 * Lower idle for relaxed cruising, moderate intake/exhaust pipes,
 * slightly more aggressive muffler action for a crisp exhaust note.
 */
export declare const cityInline4: {
    cylinders: number;
    intakeWaveguideLength: number;
    exhaustWaveguideLength: number;
    extractorWaveguideLength: number;
    intakeOpenReflectionFactor: number;
    intakeClosedReflectionFactor: number;
    exhaustOpenReflectionFactor: number;
    exhaustClosedReflectionFactor: number;
    ignitionTime: number;
    straightPipeWaveguideLength: number;
    straightPipeReflectionFactor: number;
    mufflerElementsLength: number[];
    action: number;
    outletWaveguideLength: number;
    outletReflectionFactor: number;
    gearRatios: number[];
    finalDrive: number;
    wheelRadius: number;
    idleRpm: number;
    redline: number;
    shiftTime: number;
    shiftUpThreshold: number;
    shiftDownThreshold: number;
    shiftHysteresis: number;
    shiftRpmFloor: number;
    shiftRpmCeil: number;
    intake: number;
    engineBlock: number;
    outlet: number;
    master: number;
};
/**
 * tiny-inline-2 — inline-2 (naturally aspirated two-cylinder) tuned for a small city car.
 * Higher idle for a lively idle note, shorter pipes for a buzzy sound,
 * modest muffler action to preserve character.
 */
export declare const tinyInline2: {
    cylinders: number;
    intakeWaveguideLength: number;
    exhaustWaveguideLength: number;
    extractorWaveguideLength: number;
    intakeOpenReflectionFactor: number;
    intakeClosedReflectionFactor: number;
    exhaustOpenReflectionFactor: number;
    exhaustClosedReflectionFactor: number;
    ignitionTime: number;
    straightPipeWaveguideLength: number;
    straightPipeReflectionFactor: number;
    mufflerElementsLength: number[];
    action: number;
    outletWaveguideLength: number;
    outletReflectionFactor: number;
    gearRatios: number[];
    finalDrive: number;
    wheelRadius: number;
    idleRpm: number;
    redline: number;
    shiftTime: number;
    shiftUpThreshold: number;
    shiftDownThreshold: number;
    shiftHysteresis: number;
    shiftRpmFloor: number;
    shiftRpmCeil: number;
    intake: number;
    engineBlock: number;
    outlet: number;
    master: number;
};
/**
 * muscle-v8 — 8-cylinder V8 tuned for a muscle car.
 * Low idle for a smooth rumble, longer exhaust pipes for depth,
 * low action muffler for a raw, aggressive exhaust note.
 */
export declare const muscleV8: {
    cylinders: number;
    intakeWaveguideLength: number;
    exhaustWaveguideLength: number;
    extractorWaveguideLength: number;
    intakeOpenReflectionFactor: number;
    intakeClosedReflectionFactor: number;
    exhaustOpenReflectionFactor: number;
    exhaustClosedReflectionFactor: number;
    ignitionTime: number;
    straightPipeWaveguideLength: number;
    straightPipeReflectionFactor: number;
    mufflerElementsLength: number[];
    action: number;
    outletWaveguideLength: number;
    outletReflectionFactor: number;
    gearRatios: number[];
    finalDrive: number;
    wheelRadius: number;
    idleRpm: number;
    redline: number;
    shiftTime: number;
    shiftUpThreshold: number;
    shiftDownThreshold: number;
    shiftHysteresis: number;
    shiftRpmFloor: number;
    shiftRpmCeil: number;
    intake: number;
    engineBlock: number;
    outlet: number;
    master: number;
};
/**
 * EngineAudioController — composes a preset, drivetrain model, and ProceduralEngineAudio.
 * @param options.audioContext - the AudioContext to use
 * @param options.drivetrain - DrivetrainAudioModel instance (optional)
 * @param options.preset - preset config object
 */
declare class EngineAudioController {
    _preset: {
        intake: number;
        engineBlock: number;
        outlet: number;
        master: number;
    };
    private _drivetrain;
    private _engine;
    private _lastUpdate;
    constructor(options: {
        audioContext: AudioContext;
        drivetrain?: DrivetrainAudioModel;
        preset: {
            intake: number;
            engineBlock: number;
            outlet: number;
            master: number;
        };
    });
    get drivetrain(): DrivetrainAudioModel;
    get engine(): ProceduralEngineAudio;
    /**
     * Update the controller with driving state.
     * @param state — { speedMps, throttle, braking, airborne }
     * @param delta — seconds since last call
     */
    update(state: {
        speedMps: number;
        throttle: number;
        braking: boolean;
        airborne: boolean;
    }, delta: number): void;
    /** Switch presets at runtime. */
    setPreset(preset: {
        intake: number;
        engineBlock: number;
        outlet: number;
        master: number;
    }): void;
    getMasterGain(): GainNode | null;
    getGainIntake(): GainNode | null;
    getGainEngineBlock(): GainNode | null;
    getGainOutlet(): GainNode | null;
    /** Stop the audio graph. */
    stop(): void;
    /** Dispose all resources. */
    dispose(): void;
}
export { DrivetrainAudioModel, EngineAudioController };
//# sourceMappingURL=drivetrain.d.ts.map