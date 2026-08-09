/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 * 
 * Derived from Antonio-R1/engine-sound-generator.
 * Copyright (c) 2021-2022 Antonio-R1.
 * Licensed under the MIT License.
 */

/**
 * EngineAudioManager — BrickNow integration layer for engine sound.
 * 
 * Usage in brick-now Test Drive:
 * 
 * ```typescript
 * import { EngineAudioManager } from './audio/EngineAudioManager';
 * import { getEnginePresetForVehicle } from './audio/engine-presets';
 * 
 * // In TestDriveScene.tsx, when user clicks "Start Test Drive":
 * const preset = getEnginePresetForVehicle(vehicle.type);
 * engineAudio = new EngineAudioManager({
 *   audioContext: listener.context,
 *   listener,
 *   vehicleObject: vehicle.object3d,
 *   preset,
 * });
 * await engineAudio.initialize();
 * engineAudio.start();
 * 
 * // In the game loop:
 * engineAudio.update({
 *   speedMps: vehicle.speed,
 *   throttle: controls.acceleration,
 *   braking: controls.braking,
 *   airborne: vehicle.airborne,
 * }, delta);
 * 
 * // On exit:
 * engineAudio.dispose();
 * engineAudio = null;
 * ```
 */

import {
    ProceduralEngineAudio,
    SilentEngineAudio,
    EngineAudioController,
    type EnginePreset,
} from 'engine-sound-generator';
import { ThreeEngineAudioSource } from 'engine-sound-generator/three';
import * as THREE from 'three';

export interface VehicleAudioState {
    speedMps: number;
    throttle: number;
    braking: boolean;
    airborne: boolean;
}

export interface EngineAudioManagerOptions {
    audioContext: AudioContext;
    listener: THREE.AudioListener;
    vehicleObject: THREE.Object3D;
    preset: EnginePreset;
    enableDoppler?: boolean;
}

/**
 * EngineAudioManager — orchestrates engine sound lifecycle in Test Drive.
 * 
 * Handles:
 * - AudioWorklet loading with silent fallback
 * - Three.js positional audio integration
 * - Per-frame updates from vehicle state
 * - Cleanup on exit
 */
export class EngineAudioManager {
    private _controller: EngineAudioController | null = null;
    private _threeSource: ThreeEngineAudioSource | null = null;
    private _initialized = false;
    private _playing = false;

    constructor(private _options: EngineAudioManagerOptions) {}

    /**
     * Initialize the engine audio system.
     * Must be called after a user gesture (AudioContext resume).
     */
    async initialize(): Promise<void> {
        if (this._initialized) return;

        const { audioContext, listener, vehicleObject, preset } = this._options;

        try {
            // Create the engine audio core
            const engine = new ProceduralEngineAudio();
            engine.initialize(audioContext);
            engine.start();

            // Create the controller with preset
            this._controller = new EngineAudioController({
                audioContext,
                preset,
            });

            // Apply preset channel gains
            this._controller.setPreset({
                intake: preset.intake,
                engineBlock: preset.engineBlock,
                outlet: preset.outlet,
                master: preset.master,
            });

            // Create Three.js adapter for positional audio
            this._threeSource = new ThreeEngineAudioSource(
                engine,
                listener,
                vehicleObject,
                {
                    enableDoppler: this._options.enableDoppler ?? false,
                    attenuationMin: 1.0,
                    attenuationFactor: 1.0,
                }
            );

            this._initialized = true;
            this._playing = true;
        } catch (error) {
            console.warn('Engine audio initialization failed, using silent fallback', { error });
            // Silent fallback — Test Drive continues without sound
            this._initialized = true;
            this._playing = false;
        }
    }

    /**
     * Start the engine audio (idempotent).
     */
    start(): void {
        if (!this._initialized || this._playing) return;
        this._playing = true;
        this._controller?.engine.start();
    }

    /**
     * Stop the engine audio (idempotent).
     */
    stop(): void {
        if (!this._initialized || !this._playing) return;
        this._playing = false;
        this._controller?.engine.stop();
    }

    /**
     * Update engine sound from vehicle state.
     * Call this every frame in the game loop.
     */
    update(state: VehicleAudioState, delta: number): void {
        if (!this._initialized || !this._controller) return;

        this._controller.update(state, delta);

        // Update Three.js positional audio
        this._threeSource?.update(delta);
    }

    /**
     * Switch to a different engine preset.
     * Call when the player switches vehicles.
     */
    switchPreset(preset: EnginePreset): void {
        if (!this._initialized || !this._controller) return;

        this._controller.setPreset({
            intake: preset.intake,
            engineBlock: preset.engineBlock,
            outlet: preset.outlet,
            master: preset.master,
        });
    }

    /**
     * Dispose all audio resources.
     * Call when exiting Test Drive mode.
     */
    dispose(): void {
        this.stop();
        this._threeSource = null;
        this._controller?.dispose();
        this._controller = null;
        this._initialized = false;
        this._playing = false;
    }

    get isInitialized(): boolean { return this._initialized; }
    get isPlaying(): boolean { return this._playing; }
}
