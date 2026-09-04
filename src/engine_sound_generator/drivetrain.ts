/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */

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
class DrivetrainAudioModel {
    private _finalDrive: number;
    private _idleRpm: number;
    private _redline: number;
    private _shiftTime: number;
    private _gearRatios: number[];
    private _wheelRadius: number;
    private _shiftUpThreshold: number;
    private _shiftDownThreshold: number;
    private _shiftHysteresis: number;
    private _shiftRpmFloor: number;
    private _shiftRpmCeil: number;

    private _currentGear: number;
    private _rpmTarget: number;

    constructor(options: {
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
    } = {}) {
        this._finalDrive = options.finalDrive ?? 3.55;
        this._idleRpm = options.idleRpm ?? 750;
        this._redline = options.redline ?? 7200;
        this._shiftTime = options.shiftTime ?? 0.25;
        this._gearRatios = options.gearRatios ?? [
            2.536, // 1st
            1.645, // 2nd
            1.194, // 3rd
            0.973, // 4th
            0.815, // 5th
            0.710, // 6th
        ];
        this._wheelRadius = options.wheelRadius ?? 0.31; // meters
        this._shiftUpThreshold = options.shiftUpThreshold ?? 60; // km/h
        this._shiftDownThreshold = options.shiftDownThreshold ?? 40; // km/h
        this._shiftHysteresis = options.shiftHysteresis ?? 20; // km/h
        this._shiftRpmFloor = options.shiftRpmFloor ?? 1800; // RPM
        this._shiftRpmCeil = options.shiftRpmCeil ?? 2600; // RPM

        this._currentGear = 3;
        this._rpmTarget = this._idleRpm;
    }

    /** Get the current gear index (0-based). */
    getGear(): number { return this._currentGear - 1; }

    /** Get the current RPM target. */
    getRpm(): number { return this._rpmTarget; }

    /**
     * Update the model given driving state.
     * @param state — { speedMps, throttle, braking, airborne }
     * @param delta — seconds elapsed since last call
     */
    update(state: { speedMps: number; throttle: number; braking: boolean; airborne: boolean }, delta: number): { rpm: number; gear: number | null } {
        const { speedMps, throttle, braking, airborne } = state;

        // Brake overrides throttle (engine braking)
        const effectiveThrottle = braking ? 0 : throttle;

        // Airborne: free-revve toward throttle-demanded RPM, no gear
        if (airborne) {
            if (delta) {
                this._rpmTarget += (effectiveThrottle * this._redline - this._rpmTarget) * delta * 5;
                this._rpmTarget = Math.max(this._idleRpm, Math.min(this._rpmTarget, this._redline));
            }
            return { rpm: this._rpmTarget, gear: null };
        }

        // Normal driving
        const speedKmh = speedMps * 3.6;

        // RPM floor during shifts
        const shiftFloor = this._shiftRpmFloor * (1 - effectiveThrottle);
        const shiftCeil = this._shiftRpmCeil * (1 - effectiveThrottle);

        // Wheel RPM: speed / (2π · wheelRadius) · 60
        const wheelRpm = speedMps / (2 * Math.PI * this._wheelRadius) * 60;

        // Find the gear that gives a reasonable engine RPM at current speed
        let bestGear: number | null = null;
        let bestDiff = Infinity;

        for (let i = 0; i < this._gearRatios.length; i++) {
            const rpmAtSpeed = wheelRpm * this._gearRatios[i] * this._finalDrive;
            if (rpmAtSpeed < this._idleRpm || rpmAtSpeed > this._redline) continue;
            const diff = Math.abs(rpmAtSpeed - this._rpmTarget);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestGear = i;
            }
        }

        // If no suitable gear at current speed, shift down
        let gear: number = bestGear !== null ? bestGear : 0;

        // Threshold-based up/down shifts with hysteresis
        const speed = speedKmh;
        if (speed > this._shiftUpThreshold + this._shiftHysteresis) {
            while (gear < this._gearRatios.length - 1 && speed > this._shiftUpThreshold) {
                gear++;
            }
        } else if (speed < this._shiftDownThreshold) {
            while (gear > 0 && speed < this._shiftDownThreshold + this._shiftHysteresis) {
                gear--;
            }
        }

        // Clamp gear to valid range
        gear = Math.max(0, Math.min(gear, this._gearRatios.length - 1));
        this._currentGear = gear + 1;

        // Engine RPM: wheelRPM * gearRatio * finalDrive, clamped
        const engineRpm = Math.max(this._idleRpm, wheelRpm * this._gearRatios[gear] * this._finalDrive);
        this._rpmTarget = Math.min(this._rpmTarget, engineRpm);
        this._rpmTarget = Math.max(this._rpmTarget, shiftFloor);

        if (engineRpm > this._redline) {
            this._rpmTarget = this._redline;
        }

        return { rpm: this._rpmTarget, gear };
    }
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
export const cityInline4: {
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
} = {
    cylinders: 4,
    intakeWaveguideLength: 120,
    exhaustWaveguideLength: 130,
    extractorWaveguideLength: 100,
    intakeOpenReflectionFactor: 0.01,
    intakeClosedReflectionFactor: 0.95,
    exhaustOpenReflectionFactor: 0.01,
    exhaustClosedReflectionFactor: 0.90,
    ignitionTime: 0.016,
    straightPipeWaveguideLength: 128,
    straightPipeReflectionFactor: 0.01,
    mufflerElementsLength: [10, 15, 20, 25],
    action: 0.12,
    outletWaveguideLength: 5,
    outletReflectionFactor: 0.01,
    gearRatios: [2.536, 1.645, 1.194, 0.973, 0.815, 0.710],
    finalDrive: 3.55,
    wheelRadius: 0.31,
    idleRpm: 700,
    redline: 7200,
    shiftTime: 0.25,
    shiftUpThreshold: 60,
    shiftDownThreshold: 40,
    shiftHysteresis: 20,
    shiftRpmFloor: 1800,
    shiftRpmCeil: 2600,
    intake: 0.8,
    engineBlock: 0.4,
    outlet: 0.9,
    master: 1.0,
};

/**
 * tiny-inline-2 — inline-2 (naturally aspirated two-cylinder) tuned for a small city car.
 * Higher idle for a lively idle note, shorter pipes for a buzzy sound,
 * modest muffler action to preserve character.
 */
export const tinyInline2: {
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
} = {
    cylinders: 2,
    intakeWaveguideLength: 140,
    exhaustWaveguideLength: 150,
    extractorWaveguideLength: 120,
    intakeOpenReflectionFactor: 0.01,
    intakeClosedReflectionFactor: 0.95,
    exhaustOpenReflectionFactor: 0.01,
    exhaustClosedReflectionFactor: 0.88,
    ignitionTime: 0.014,
    straightPipeWaveguideLength: 128,
    straightPipeReflectionFactor: 0.01,
    mufflerElementsLength: [10, 15, 20, 25],
    action: 0.10,
    outletWaveguideLength: 5,
    outletReflectionFactor: 0.01,
    gearRatios: [3.048, 1.975, 1.456, 1.219, 1.033, 0.892],
    finalDrive: 3.55,
    wheelRadius: 0.28,
    idleRpm: 900,
    redline: 7200,
    shiftTime: 0.25,
    shiftUpThreshold: 55,
    shiftDownThreshold: 35,
    shiftHysteresis: 20,
    shiftRpmFloor: 1700,
    shiftRpmCeil: 2500,
    intake: 0.8,
    engineBlock: 0.4,
    outlet: 0.9,
    master: 1.0,
};

/**
 * muscle-v8 — 8-cylinder V8 tuned for a muscle car.
 * Low idle for a smooth rumble, longer exhaust pipes for depth,
 * low action muffler for a raw, aggressive exhaust note.
 */
export const muscleV8: {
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
} = {
    cylinders: 8,
    intakeWaveguideLength: 110,
    exhaustWaveguideLength: 140,
    extractorWaveguideLength: 100,
    intakeOpenReflectionFactor: 0.01,
    intakeClosedReflectionFactor: 0.95,
    exhaustOpenReflectionFactor: 0.01,
    exhaustClosedReflectionFactor: 0.85,
    ignitionTime: 0.016,
    straightPipeWaveguideLength: 128,
    straightPipeReflectionFactor: 0.01,
    mufflerElementsLength: [10, 15, 20, 25],
    action: 0.08,
    outletWaveguideLength: 5,
    outletReflectionFactor: 0.01,
    gearRatios: [3.048, 1.975, 1.456, 1.219, 1.033, 0.892],
    finalDrive: 3.55,
    wheelRadius: 0.34,
    idleRpm: 650,
    redline: 6800,
    shiftTime: 0.25,
    shiftUpThreshold: 70,
    shiftDownThreshold: 45,
    shiftHysteresis: 20,
    shiftRpmFloor: 2200,
    shiftRpmCeil: 3000,
    intake: 0.8,
    engineBlock: 0.4,
    outlet: 0.9,
    master: 1.0,
};

/**
 * EngineAudioController — composes a preset, drivetrain model, and ProceduralEngineAudio.
 * @param options.audioContext - the AudioContext to use
 * @param options.drivetrain - DrivetrainAudioModel instance (optional)
 * @param options.preset - preset config object
 */
class EngineAudioController {
    _preset: { intake: number; engineBlock: number; outlet: number; master: number };
    private _drivetrain: DrivetrainAudioModel;
    private _engine: ProceduralEngineAudio;
    private _lastUpdate: number = 0;

    constructor(options: {
        audioContext: AudioContext;
        drivetrain?: DrivetrainAudioModel;
        preset: { intake: number; engineBlock: number; outlet: number; master: number };
    }) {
        this._preset = options.preset;
        this._drivetrain = options.drivetrain ?? new DrivetrainAudioModel();
        this._engine = new ProceduralEngineAudio();
        this._engine.initialize(options.audioContext);
        this._engine.setParameters(options.preset);
        this._engine.start();
        this._lastUpdate = options.audioContext.currentTime;
    }

    get drivetrain(): DrivetrainAudioModel { return this._drivetrain; }
    get engine(): ProceduralEngineAudio { return this._engine; }

    /**
     * Update the controller with driving state.
     * @param state — { speedMps, throttle, braking, airborne }
     * @param delta — seconds since last call
     */
    update(state: { speedMps: number; throttle: number; braking: boolean; airborne: boolean }, delta: number): void {
        const { rpm, gear } = this._drivetrain.update(state, delta);
        this._engine.setRpm(rpm, this._engine.node?.context.currentTime ?? this._lastUpdate, 0.05);
        this._engine.setThrottle(state.throttle, this._engine.node?.context.currentTime ?? this._lastUpdate, 0.02);
        this._lastUpdate = this._engine.node?.context.currentTime ?? this._lastUpdate;
    }

    /** Switch presets at runtime. */
    setPreset(preset: { intake: number; engineBlock: number; outlet: number; master: number }): void {
        this._preset = preset;
        this._engine.setParameters(preset);
    }

    getMasterGain(): GainNode | null { return this._engine.masterGain; }
    getGainIntake(): GainNode | null { return this._engine.gainIntake; }
    getGainEngineBlock(): GainNode | null { return this._engine.gainEngineBlock; }
    getGainOutlet(): GainNode | null { return this._engine.gainOutlet; }

    /** Stop the audio graph. */
    stop(): void {
        this._engine.stop();
    }

    /** Dispose all resources. */
    dispose(): void {
        this._engine.dispose();
    }
}

export { DrivetrainAudioModel, EngineAudioController };
