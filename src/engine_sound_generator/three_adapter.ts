/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */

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

// Default options
const DEFAULT_OPTS = {
    enableDoppler: false,
    attenuationMin: 1.0,
    attenuationFactor: 1.0,
    panMin: -1.0,
    panMax: 1.0,
    dopplerDelay: 50,
};

/**
 * Create a Three.js AudioListener that wraps the given engine audio output.
 * @param engine - ProceduralEngineAudio or SilentEngineAudio
 * @param threeListener - an existing THREE.AudioListener
 */
function createAudioListener(engine: ProceduralEngineAudio | SilentEngineAudio, threeListener: THREE.AudioListener) {
    const listenerGain = (engine as any).masterGain;
    if (!listenerGain) {
        throw new Error('engine.masterGain is null — did you call initialize()?');
    }

    const bridge = new (THREE as any).AudioListener();
    (bridge as any).setListenerPosition(0, 0, 0);
    (bridge as any).setListenerOrientation(0, 0, 0, 0, (THREE as any).MathUtils.degToRad(90), 0);

    (bridge as any).context = (engine as any)._context ?? (threeListener as any).context;
    (bridge as any).listener = (threeListener as any).listener;
    (bridge as any).rolloffFactor = (bridge as any).linearRolloffFactor = DEFAULT_OPTS.attenuationFactor;
    (bridge as any).referenceDistance = DEFAULT_OPTS.attenuationMin;

    (bridge as any).connect(listenerGain);
    (bridge as any)._engine = engine;
    (bridge as any)._needsUpdate = true;
    (bridge as any)._enableDoppler = DEFAULT_OPTS.enableDoppler;

    return bridge as any;
}

/**
 * Doppler update: linearly ramps delayTime towards the target based on speed.
 * Uses the same technique as https://github.com/WebAudio/web-audio-api/issues/372#issuecomment-250024610
 */
function _updateDoppler(bridge: any, listener: THREE.Object3D, delta: number) {
    const speed = bridge._speed;
    if (!speed || speed < 1) return;

    const listenerPos = new THREE.Vector3();
    listener.getWorldPosition(listenerPos);
    const maxSpeed = DEFAULT_OPTS.dopplerDelay * 60;
    const doppler = Math.min(speed / maxSpeed, 0.1);
    const target = doppler * delta;
    const current = bridge.delayNode.delayTime;

    if (Math.abs(target - current) > 0.001) {
        bridge.delayNode.delayTime.linearRampToValueAtTime(target, bridge.context.currentTime + delta);
    }
}

/**
 * Position update: attenuation + stereo panning.
 * Uses public Three.js APIs only: AudioListener, Matrix4, Quaternion, Vector3, Euler.
 */
function _updatePosition(bridge: any, listener: THREE.Object3D, delta: number) {
    const pos = new (THREE as any).Vector3();
    const mat = new (THREE as any).Matrix4();
    const quat = new (THREE as any).Quaternion();
    const euler = new (THREE as any).Euler();
    const right = new (THREE as any).Vector3(1, 0, 0);
    const up = new (THREE as any).Vector3(0, 1, 0);
    const forward = new (THREE as any).Vector3();
    const vec = new (THREE as any).Vector3();

    listener.getWorldPosition(pos);
    listener.getWorldQuaternion(quat);
    quat.multiplyScalar(delta);
    euler.setFromQuaternion(quat, 'YXZ');

    vec.set(0, 0, -1).applyQuaternion(quat);
    right.set(1, 0, 0).applyQuaternion(quat);
    forward.copy(vec);
    bridge._direction.set(forward.x, forward.y, forward.z);
    bridge._right.set(right.x, right.y, right.z);

    mat.compose(euler, quat, new (THREE as any).Vector3());
    bridge._matrixWorld.multiplyMatrices(mat, listener.matrixWorld);

    // Relative position to listener
    const rel = new (THREE as any).Vector3().subVectors(pos, bridge._pos);
    bridge._pos.copy(pos);
    bridge._relativePos.copy(rel);

    // Distance attenuation
    const distance = Math.max(rel.length(), bridge._minDistance);
    const attenuation = bridge.referenceDistance / distance;
    bridge._gain.value = 1 / (1 + attenuation * (distance - bridge.referenceDistance) * bridge.linearRolloffFactor);

    // Stereo panning: project relative Y into left-right axis
    vec.copy(bridge._relativePos).applyQuaternion(bridge._inverseMatrix);
    vec.y *= Math.sin(euler.y);
    vec.applyQuaternion(bridge._quaternion);
    bridge._pannedY = vec.length();
    bridge._pan = Math.atan2(vec.y, bridge._relativePos.x);

    // Clamp pan to the configured range
    (bridge as any).pan.value = (THREE as any).MathUtils.clamp(
        bridge.pan.value * (THREE as any).MathUtils.lerp(bridge.panMax, bridge.panMin, delta),
        bridge.panMin,
        bridge.panMax
    );
}

/**
 * Update audio listener each frame.
 */
function _updateAudioListener(bridge: any, delta: number) {
    bridge._needsUpdate = false;
    bridge._delta = delta;

    if (bridge._enableDoppler) {
        _updateDoppler(bridge, bridge._listener, delta);
    }
    _updatePosition(bridge, bridge._listener, delta);
}

/**
 * ThreeEngineAudioSource — binds an engine audio output to a Three.js AudioListener.
 *
 * @param engine - the engine audio core (must be initialized)
 * @param threeListener - a THREE.AudioListener (must have a context)
 * @param object3d - optional THREE.Object3D to track for position updates
 * @param opts - optional override of defaults
 */
class ThreeEngineAudioSource {
    private _engine: ProceduralEngineAudio | SilentEngineAudio;
    private _bridge: any;
    private _object3d?: THREE.Object3D;
    private _opts: typeof DEFAULT_OPTS;

    private _pos = new (THREE as any).Vector3();
    private _relativePos = new (THREE as any).Vector3();
    private _direction = new (THREE as any).Vector3();
    private _right = new (THREE as any).Vector3();
    private _minDistance: number;
    private _quaternion = new (THREE as any).Quaternion();
    private _inverseMatrix = new (THREE as any).Matrix4();

    private _speed = 0;
    private _delta = 0;
    private _needsUpdate = true;
    private _enableDoppler: boolean;
    private _listener: any;

    constructor(
        engine: ProceduralEngineAudio | SilentEngineAudio,
        threeListener: THREE.AudioListener,
        object3d?: THREE.Object3D,
        opts: Partial<typeof DEFAULT_OPTS> = {}
    ) {
        if (!threeListener || !(threeListener as any).context) {
            throw new Error('threeListener is required and must have a valid AudioContext');
        }

        this._engine = engine;
        this._bridge = createAudioListener(engine, threeListener) as any;
        this._object3d = object3d;
        this._opts = { ...DEFAULT_OPTS, ...opts };

        this._minDistance = this._opts.attenuationMin;
        this._quaternion = new (THREE as any).Quaternion();
        this._inverseMatrix = new (THREE as any).Matrix4().invert(this._quaternion);

        this._speed = 0;
        this._delta = 0;
        this._needsUpdate = true;
        this._enableDoppler = this._opts.enableDoppler;

        // Cache listeners for performance
        this._listener = (threeListener as any).listener;
        this._bridge._listener = this._listener;
        this._bridge._speed = this._speed;

        // Set initial pan
        this._bridge.pan.value = (THREE as any).MathUtils.lerp(this._bridge.panMax, this._bridge.panMin, this._delta);

        if (this._object3d) {
            (this._object3d as any).addEventListener('update', () => { this._needsUpdate = true; });
            this._updateObject3d();
        }
    }

    private _updateObject3d(): void {
        if (!this._object3d) return;
        const pos = new (THREE as any).Vector3();
        const mat = new (THREE as any).Matrix4();
        this._object3d.getWorldPosition(pos);
        this._object3d.getWorldQuaternion(this._quaternion);
        this._object3d.matrixWorld.decompose(pos, this._quaternion, new (THREE as any).Vector3());
        this._bridge._pos.copy(pos);
        this._bridge._speed = pos.distanceTo(this._bridge._pos);
        this._bridge._pos.copy(this._bridge._pos);
    }

    /** Update audio each frame. Call this every time the animation loop updates. */
    update(delta: number): void {
        if (!delta) return;
        this._delta = delta;
        this._bridge._delta = delta;
        this._bridge._minDistance = this._opts.attenuationMin;
        this._bridge._panMax = this._opts.panMax;
        this._bridge._panMin = this._opts.panMin;
        this._bridge._enableDoppler = this._opts.enableDoppler;
        this._bridge._speed = this._speed;

        if (this._needsUpdate || this._object3d) {
            this._updateObject3d();
            this._needsUpdate = false;
        }

        _updateAudioListener(this._bridge, delta);
    }

    /** Get or set the tracked Object3D (or null to disable tracking). */
    getObject3d(): THREE.Object3D | undefined { return this._object3d; }
    setObject3d(object3d?: THREE.Object3D): void {
        this._object3d = object3d;
        if (object3d) {
            (object3d as any).addEventListener('update', () => { this._needsUpdate = true; });
            this._updateObject3d();
        }
    }

    /** Enable or disable Doppler effect. */
    setEnableDoppler(enabled: boolean): void { this._opts.enableDoppler = enabled; this._bridge._enableDoppler = enabled; }
    getEnableDoppler(): boolean { return this._bridge._enableDoppler; }

    /** Enable or disable tracking of the Object3D. */
    setTrackObject3d(enabled: boolean): void {
        if (enabled && !this._object3d) {
            throw new Error('setTrackObject3d(true) requires an Object3D to be set first');
        }
        (this._opts as any).trackObject3d = enabled;
        this._bridge._trackObject3d = enabled;
    }

    /** Get the engine audio core. */
    getEngine(): ProceduralEngineAudio | SilentEngineAudio { return this._engine; }
}

export { ThreeEngineAudioSource };
