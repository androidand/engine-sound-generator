/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */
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
function createAudioListener(engine, threeListener) {
    const listenerGain = engine.masterGain;
    if (!listenerGain) {
        throw new Error('engine.masterGain is null — did you call initialize()?');
    }
    const bridge = new THREE.AudioListener();
    bridge.setListenerPosition(0, 0, 0);
    bridge.setListenerOrientation(0, 0, 0, 0, THREE.MathUtils.degToRad(90), 0);
    bridge.context = engine._context ?? threeListener.context;
    bridge.listener = threeListener.listener;
    bridge.rolloffFactor = bridge.linearRolloffFactor = DEFAULT_OPTS.attenuationFactor;
    bridge.referenceDistance = DEFAULT_OPTS.attenuationMin;
    bridge.connect(listenerGain);
    bridge._engine = engine;
    bridge._needsUpdate = true;
    bridge._enableDoppler = DEFAULT_OPTS.enableDoppler;
    return bridge;
}
/**
 * Doppler update: linearly ramps delayTime towards the target based on speed.
 * Uses the same technique as https://github.com/WebAudio/web-audio-api/issues/372#issuecomment-250024610
 */
function _updateDoppler(bridge, listener, delta) {
    const speed = bridge._speed;
    if (!speed || speed < 1)
        return;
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
function _updatePosition(bridge, listener, delta) {
    const pos = new THREE.Vector3();
    const mat = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const right = new THREE.Vector3(1, 0, 0);
    const up = new THREE.Vector3(0, 1, 0);
    const forward = new THREE.Vector3();
    const vec = new THREE.Vector3();
    listener.getWorldPosition(pos);
    listener.getWorldQuaternion(quat);
    quat.multiplyScalar(delta);
    euler.setFromQuaternion(quat, 'YXZ');
    vec.set(0, 0, -1).applyQuaternion(quat);
    right.set(1, 0, 0).applyQuaternion(quat);
    forward.copy(vec);
    bridge._direction.set(forward.x, forward.y, forward.z);
    bridge._right.set(right.x, right.y, right.z);
    mat.compose(euler, quat, new THREE.Vector3());
    bridge._matrixWorld.multiplyMatrices(mat, listener.matrixWorld);
    // Relative position to listener
    const rel = new THREE.Vector3().subVectors(pos, bridge._pos);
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
    bridge.pan.value = THREE.MathUtils.clamp(bridge.pan.value * THREE.MathUtils.lerp(bridge.panMax, bridge.panMin, delta), bridge.panMin, bridge.panMax);
}
/**
 * Update audio listener each frame.
 */
function _updateAudioListener(bridge, delta) {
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
    _engine;
    _bridge;
    _object3d;
    _opts;
    _pos = new THREE.Vector3();
    _relativePos = new THREE.Vector3();
    _direction = new THREE.Vector3();
    _right = new THREE.Vector3();
    _minDistance;
    _quaternion = new THREE.Quaternion();
    _inverseMatrix = new THREE.Matrix4();
    _speed = 0;
    _delta = 0;
    _needsUpdate = true;
    _enableDoppler;
    _listener;
    constructor(engine, threeListener, object3d, opts = {}) {
        if (!threeListener || !threeListener.context) {
            throw new Error('threeListener is required and must have a valid AudioContext');
        }
        this._engine = engine;
        this._bridge = createAudioListener(engine, threeListener);
        this._object3d = object3d;
        this._opts = { ...DEFAULT_OPTS, ...opts };
        this._minDistance = this._opts.attenuationMin;
        this._quaternion = new THREE.Quaternion();
        this._inverseMatrix = new THREE.Matrix4().invert(this._quaternion);
        this._speed = 0;
        this._delta = 0;
        this._needsUpdate = true;
        this._enableDoppler = this._opts.enableDoppler;
        // Cache listeners for performance
        this._listener = threeListener.listener;
        this._bridge._listener = this._listener;
        this._bridge._speed = this._speed;
        // Set initial pan
        this._bridge.pan.value = THREE.MathUtils.lerp(this._bridge.panMax, this._bridge.panMin, this._delta);
        if (this._object3d) {
            this._object3d.addEventListener('update', () => { this._needsUpdate = true; });
            this._updateObject3d();
        }
    }
    _updateObject3d() {
        if (!this._object3d)
            return;
        const pos = new THREE.Vector3();
        const mat = new THREE.Matrix4();
        this._object3d.getWorldPosition(pos);
        this._object3d.getWorldQuaternion(this._quaternion);
        this._object3d.matrixWorld.decompose(pos, this._quaternion, new THREE.Vector3());
        this._bridge._pos.copy(pos);
        this._bridge._speed = pos.distanceTo(this._bridge._pos);
        this._bridge._pos.copy(this._bridge._pos);
    }
    /** Update audio each frame. Call this every time the animation loop updates. */
    update(delta) {
        if (!delta)
            return;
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
    getObject3d() { return this._object3d; }
    setObject3d(object3d) {
        this._object3d = object3d;
        if (object3d) {
            object3d.addEventListener('update', () => { this._needsUpdate = true; });
            this._updateObject3d();
        }
    }
    /** Enable or disable Doppler effect. */
    setEnableDoppler(enabled) { this._opts.enableDoppler = enabled; this._bridge._enableDoppler = enabled; }
    getEnableDoppler() { return this._bridge._enableDoppler; }
    /** Enable or disable tracking of the Object3D. */
    setTrackObject3d(enabled) {
        if (enabled && !this._object3d) {
            throw new Error('setTrackObject3d(true) requires an Object3D to be set first');
        }
        this._opts.trackObject3d = enabled;
        this._bridge._trackObject3d = enabled;
    }
    /** Get the engine audio core. */
    getEngine() { return this._engine; }
}
export { ThreeEngineAudioSource };
//# sourceMappingURL=three_adapter.js.map