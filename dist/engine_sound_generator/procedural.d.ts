export declare const engineWorkletUrl: string;
export declare const loadEngineWorklet: (context: AudioContext, workletUrl?: string) => Promise<void>;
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
declare class ProceduralEngineAudio {
    private _context;
    private _node;
    private _gainIntake;
    private _gainEngineBlock;
    private _gainOutlet;
    private _masterGain;
    private _started;
    /** Load the worklet module and construct the AudioWorkletNode + gain graph.
     * @param {AudioContext} context — must be resumed from a user gesture before this.
     */
    initialize(context: AudioContext, destination?: AudioNode): void;
    /** Set RPM using automation.
     * @param {number} target — RPM value (0–8000)
     * @param {number} time — audio time
     * @param {number} [timeConstant] — smoothing time in seconds (default 0.05)
     */
    setRpm(target: number, time: number, timeConstant?: number): void;
    /** Set throttle using automation.
     * @param {number} target — throttle (0–1)
     * @param {number} time — audio time
     * @param {number} [timeConstant] — smoothing time in seconds (default 0.02)
     */
    setThrottle(target: number, time: number, timeConstant?: number): void;
    /** Set master gain (single output).
     * @param {number} gain — linear gain value
     * @param {number} time — audio time
     * @param {number} [timeConstant] — smoothing time in seconds
     */
    setMasterGain(gain: number, time: number, timeConstant?: number): void;
    /** Power on the audio graph. Idempotent (calling again does nothing). */
    start(): void;
    /** Power off the audio graph. Disconnects all nodes and drops references. */
    stop(): void;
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
    }): void;
    /** Dispose: fully clean up. Call on teardown. */
    dispose(): void;
    get node(): AudioWorkletNode | null;
    get gainIntake(): GainNode | null;
    get gainEngineBlock(): GainNode | null;
    get gainOutlet(): GainNode | null;
    get masterGain(): GainNode | null;
    get started(): boolean;
}
/**
 * SilentEngineAudio — no-op fallback used when the worklet fails to load.
 * Implements the same public API so callers don't need to check for nulls.
 */
declare class SilentEngineAudio {
    private _context;
    private _started;
    initialize(context: AudioContext): void;
    setRpm(_rpm: number, _time: number, _tc?: number): void;
    setThrottle(_throttle: number, _time: number, _tc?: number): void;
    setMasterGain(_gain: number, _time: number, _tc?: number): void;
    start(): void;
    stop(): void;
    dispose(): void;
    get node(): AudioWorkletNode | null;
    get gainIntake(): GainNode | null;
    get gainEngineBlock(): GainNode | null;
    get gainOutlet(): GainNode | null;
    get masterGain(): GainNode | null;
    get started(): boolean;
}
export { ProceduralEngineAudio, SilentEngineAudio };
//# sourceMappingURL=procedural.d.ts.map