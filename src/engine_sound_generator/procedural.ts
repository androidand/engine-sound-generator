/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */

import { LowpassFilter } from './dsp.js';

export const engineWorkletUrl = new URL('./engine_sound_generator_worklet.js', import.meta.url).href;

export const loadEngineWorklet = async (
    context: AudioContext,
    workletUrl = engineWorkletUrl,
): Promise<void> => {
    await context.audioWorklet.addModule(workletUrl);
};

/**
 * ProceduralEngineAudio — a Three.js-free engine sound core.
 * 
 * Lifecycle:
 *  1. Host must resume the AudioContext from a user gesture first:
 *     await audioContext.resume();
 *  2. Call initialize(context) to load the worklet and build the graph.
 *  3. Call start() to power on the audio graph.
 *  4. Call stop() when done (disconnects all nodes).
 *  5. Call dispose() on teardown to drop references.
 *
 * All parameters use `setTargetAtTime` automation.
 * For smooth updates, call setRpm/setThrottle once per frame with a reasonable
 * time constant (e.g. 0.05s). Direct assignment still works but bypasses smoothing.
 */
class ProceduralEngineAudio {
    private _context: AudioContext | null = null;
    private _node: AudioWorkletNode | null = null;
    private _gainIntake: GainNode | null = null;
    private _gainEngineBlock: GainNode | null = null;
    private _gainOutlet: GainNode | null = null;
    private _masterGain: GainNode | null = null;
    private _started = false;

    /** Load the worklet module and construct the AudioWorkletNode + gain graph.
     * @param {AudioContext} context — must be resumed from a user gesture before this.
     */
    initialize(context: AudioContext, destination: AudioNode = context.destination): void {
        if (this._context) return; // idempotent
        this._context = context;

        const workletPath = './worklet.js';
        this._node = new AudioWorkletNode(
            context,
            workletPath,
            {
                numberOfInputs: 0,
                numberOfOutputs: 3,
                processorOptions: {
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
                },
            }
        );

        // Channel gains (intake, engine block vibrations, outlet)
        this._gainIntake = context.createGain();
        this._gainEngineBlock = context.createGain();
        this._gainOutlet = context.createGain();

        // Master gain — single output node
        this._masterGain = context.createGain();
        this._masterGain.gain.value = 1.0;

        this._node.connect(this._gainIntake, 0);
        this._node.connect(this._gainEngineBlock, 1);
        this._node.connect(this._gainOutlet, 2);

        this._gainIntake.connect(this._masterGain);
        this._gainEngineBlock.connect(this._masterGain);
        this._gainOutlet.connect(this._masterGain);
        this._masterGain.connect(destination);

        this._started = false;
    }

    /** Set RPM using automation.
     * @param {number} target — RPM value (0–8000)
     * @param {number} time — audio time
     * @param {number} [timeConstant] — smoothing time in seconds (default 0.05)
     */
    setRpm(target: number, time: number, timeConstant?: number): void {
        if (!this._node) throw new Error('not initialized');
        this._node.parameters.get('rpm')?.cancelScheduledValues(time);
        this._node.parameters.get('rpm')?.setTargetAtTime(target, time, timeConstant ?? 0.05);
    }

    /** Set throttle using automation.
     * @param {number} target — throttle (0–1)
     * @param {number} time — audio time
     * @param {number} [timeConstant] — smoothing time in seconds (default 0.02)
     */
    setThrottle(target: number, time: number, timeConstant?: number): void {
        if (!this._node) throw new Error('not initialized');
        this._node.parameters.get('throttle')?.cancelScheduledValues(time);
        this._node.parameters.get('throttle')?.setTargetAtTime(target, time, timeConstant ?? 0.02);
    }

    /** Set master gain (single output).
     * @param {number} gain — linear gain value
     * @param {number} time — audio time
     * @param {number} [timeConstant] — smoothing time in seconds
     */
    setMasterGain(gain: number, time: number, timeConstant?: number): void {
        if (!this._masterGain) throw new Error('not initialized');
        this._masterGain.gain.cancelScheduledValues(time);
        this._masterGain.gain.setTargetAtTime(gain, time, timeConstant ?? 0.1);
    }

    /** Power on the audio graph. Idempotent (calling again does nothing). */
    start(): void {
        if (this._started) return;
        this._started = true;
        (this._node?.port as any)?.start?.();
        (this._gainIntake as any)?.start?.();
        (this._gainEngineBlock as any)?.start?.();
        (this._gainOutlet as any)?.start?.();
        (this._masterGain as any)?.start?.();
    }

    /** Power off the audio graph. Disconnects all nodes and drops references. */
    stop(): void {
        if (!this._started) return;
        this._started = false;
        this._masterGain?.disconnect();
        this._gainIntake?.disconnect();
        this._gainEngineBlock?.disconnect();
        this._gainOutlet?.disconnect();
        this._node?.disconnect();
        (this._node?.port as any)?.stop?.();
    }

    /** Set channel gains and worklet parameters. */
    setParameters(params: {
        intake?: number;
        engineBlock?: number;
        outlet?: number;
        master?: number;
        cylinders?: number;
        intakeWaveguideLength?: number;
        exhaustWaveguideLength?: number;
        extractorWaveguideLength?: number;
        intakeOpenReflectionFactor?: number;
        intakeClosedReflectionFactor?: number;
        exhaustOpenReflectionFactor?: number;
        exhaustClosedReflectionFactor?: number;
        ignitionTime?: number;
        straightPipeWaveguideLength?: number;
        straightPipeReflectionFactor?: number;
        mufflerElementsLength?: number[];
        action?: number;
        outletWaveguideLength?: number;
        outletReflectionFactor?: number;
    }): void {
        const time = this._context?.currentTime ?? 0;
        if (params.intake !== undefined && this._gainIntake) {
            this._gainIntake.gain.cancelScheduledValues(time);
            this._gainIntake.gain.setTargetAtTime(params.intake, time, 0.1);
        }
        if (params.engineBlock !== undefined && this._gainEngineBlock) {
            this._gainEngineBlock.gain.cancelScheduledValues(time);
            this._gainEngineBlock.gain.setTargetAtTime(params.engineBlock, time, 0.1);
        }
        if (params.outlet !== undefined && this._gainOutlet) {
            this._gainOutlet.gain.cancelScheduledValues(time);
            this._gainOutlet.gain.setTargetAtTime(params.outlet, time, 0.1);
        }
        if (params.master !== undefined && this._masterGain) {
            this._masterGain.gain.cancelScheduledValues(time);
            this._masterGain.gain.setTargetAtTime(params.master, time, 0.1);
        }
        if (this._node) {
            this._node.port.postMessage(params);
        }
    }

    /** Dispose: fully clean up. Call on teardown. */
    dispose(): void {
        this.stop();
        this._context = null;
        this._node = null;
        this._gainIntake = null;
        this._gainEngineBlock = null;
        this._gainOutlet = null;
        this._masterGain = null;
    }

    get node(): AudioWorkletNode | null { return this._node; }
    get gainIntake(): GainNode | null { return this._gainIntake; }
    get gainEngineBlock(): GainNode | null { return this._gainEngineBlock; }
    get gainOutlet(): GainNode | null { return this._gainOutlet; }
    get masterGain(): GainNode | null { return this._masterGain; }
    get started(): boolean { return this._started; }
}

/**
 * SilentEngineAudio — no-op fallback used when the worklet fails to load.
 * Implements the same public API so callers don't need to check for nulls.
 */
class SilentEngineAudio {
    private _context: AudioContext | null = null;
    private _started = false;

    initialize(context: AudioContext): void {
        this._context = context;
        this._started = false;
    }

    setRpm(_rpm: number, _time: number, _tc?: number): void {}
    setThrottle(_throttle: number, _time: number, _tc?: number): void {}
    setMasterGain(_gain: number, _time: number, _tc?: number): void {}
    start(): void { if (!this._started) { this._started = true; } }
    stop(): void { this._started = false; }
    dispose(): void { this._started = false; this._context = null; }

    get node(): AudioWorkletNode | null { return null; }
    get gainIntake(): GainNode | null { return null; }
    get gainEngineBlock(): GainNode | null { return null; }
    get gainOutlet(): GainNode | null { return null; }
    get masterGain(): GainNode | null { return null; }
    get started(): boolean { return this._started; }
}

export { ProceduralEngineAudio, SilentEngineAudio };
