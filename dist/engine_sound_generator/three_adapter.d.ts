import type { ProceduralEngineAudio, SilentEngineAudio } from './procedural.js';
import * as THREE from 'three';
/**
 * ThreeEngineAudioSource — connects ProceduralEngineAudio to a Three.js AudioListener.
 *
 * Usage:
 *
 * ```typescript
 * import {ProceduralEngineAudio, ThreeEngineAudioSource} from './procedural.js';
 *
 * // Core initialization (Three.js-free)
 * const engine = new ProceduralEngineAudio();
 * engine.initialize(audioContext);
 * engine.start();
 *
 * // Positional adapter: binds to an Object3D (or listener)
 * const source = new ThreeEngineAudioSource(engine, audioListener, carObject3d);
 * ```
 *
 * Positional audio:
 *   - Distance attenuation (linear rolloff, min distance 1m)
 *   - Stereo panning derived from listener-relative Y position
 *
 * Doppler (delay-line):
 *   - Optional, disabled by default (set `enableDoppler: true`)
 *   - Intended for stationary/cinematic cameras; disable for chase-camera modes
 *
 * Note: Three.js is imported by the adapter. The consuming application must
 * import Three.js itself (peer dependency) — this file does not vendor it.
 */
declare const DEFAULT_OPTS: {
    enableDoppler: boolean;
    attenuationMin: number;
    attenuationFactor: number;
    panMin: number;
    panMax: number;
    dopplerDelay: number;
};
/**
 * ThreeEngineAudioSource — binds an engine audio output to a Three.js AudioListener.
 *
 * @param engine - the engine audio core (must be initialized)
 * @param threeListener - a THREE.AudioListener (must have a context)
 * @param object3d - optional THREE.Object3D to track for position updates
 * @param opts - optional override of defaults
 */
declare class ThreeEngineAudioSource {
    private _engine;
    private _bridge;
    private _object3d?;
    private _opts;
    private _pos;
    private _relativePos;
    private _direction;
    private _right;
    private _minDistance;
    private _quaternion;
    private _inverseMatrix;
    private _speed;
    private _delta;
    private _needsUpdate;
    private _enableDoppler;
    private _listener;
    constructor(engine: ProceduralEngineAudio | SilentEngineAudio, threeListener: THREE.AudioListener, object3d?: THREE.Object3D, opts?: Partial<typeof DEFAULT_OPTS>);
    private _updateObject3d;
    /** Update audio each frame. Call this every time the animation loop updates. */
    update(delta: number): void;
    /** Get or set the tracked Object3D (or null to disable tracking). */
    getObject3d(): THREE.Object3D | undefined;
    setObject3d(object3d?: THREE.Object3D): void;
    /** Enable or disable Doppler effect. */
    setEnableDoppler(enabled: boolean): void;
    getEnableDoppler(): boolean;
    /** Enable or disable tracking of the Object3D. */
    setTrackObject3d(enabled: boolean): void;
    /** Get the engine audio core. */
    getEngine(): ProceduralEngineAudio | SilentEngineAudio;
}
export { ThreeEngineAudioSource };
//# sourceMappingURL=three_adapter.d.ts.map