/*
 * Main-thread side of the vehicle sounds. MIT License, see LICENSE.
 *
 * Every vehicle type has the same controls and lifecycle; all synthesis and
 * smoothing happens on the audio thread, so `update` only writes numbers.
 */
import { loadEngineWorklet, engineWorkletUrl } from './procedural.js';
import { resolveVehicleSound } from './vehicle_settings.js';
const IDLE_STATE = { rpm: 0, gear: 0, load: 0 };
/** 0…1. An AudioParam would throw on anything that is no number. */
const asVolume = (volume, otherwise = 1) => Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : otherwise;
/** One vehicle's sound. The worklet must be loaded first; `createVehicleSound` does both. */
export class VehicleSound {
    available = true;
    _node;
    _state = IDLE_STATE;
    _volume;
    _muted = false;
    constructor(options) {
        this._volume = asVolume(options.volume);
        const node = new AudioWorkletNode(options.context, 'vehicle-sound-processor', {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [1],
            processorOptions: {
                params: resolveVehicleSound(options.settings),
                seed: options.seed ?? 1,
                lite: options.lite ?? false,
                reportEvery: options.onState ? 0.1 : 0.25,
            },
        });
        node.port.onmessage = ({ data }) => {
            if (data.type === 'stopped')
                node.disconnect();
            else if (data.type === 'state') {
                this._state = data.state;
                if (this._node)
                    options.onState?.(data.state);
            }
        };
        this._node = node;
        this._applyGain();
        node.connect(options.destination ?? options.context.destination);
    }
    /** The audio node, for hosts that want to route it themselves; null after dispose. */
    get node() { return this._node; }
    get state() { return this._state; }
    /** Call once per frame, or less often: the audio thread smooths in between. */
    update(controls) {
        if (!this._node)
            return;
        for (const [name, value] of Object.entries(controls)) {
            const param = this._node.parameters.get(name);
            if (param && name !== 'gain' && Number.isFinite(value))
                param.value = value;
        }
    }
    /** Crossfades to other settings and keeps the driving state. */
    setSettings(settings) {
        this._node?.port.postMessage({ type: 'params', params: resolveVehicleSound(settings) });
    }
    setVolume(volume) {
        this._volume = asVolume(volume, this._volume);
        this._applyGain();
    }
    /** A muted voice costs nothing: the audio thread skips it. */
    setMuted(muted) {
        this._muted = muted;
        this._applyGain();
    }
    /** Fades out, then frees the node. Safe to call twice. */
    dispose() {
        const node = this._node;
        if (!node)
            return;
        this._node = null;
        node.port.postMessage({ type: 'stop' });
        // A suspended context never answers, so do not wait for it forever.
        setTimeout(() => node.disconnect(), 400);
    }
    _applyGain() {
        const gain = this._node?.parameters.get('gain');
        if (gain)
            gain.value = this._muted ? 0 : this._volume;
    }
}
/** Stand-in when Web Audio or the worklet is unavailable. */
export class SilentVehicleSound {
    available = false;
    state = IDLE_STATE;
    update() { }
    setSettings() { }
    setVolume() { }
    setMuted() { }
    dispose() { }
}
const loaded = new WeakMap();
/**
 * Loads the worklet once per context and creates a sound. Never rejects: sound
 * must not stop a game from starting, so failures give a `SilentVehicleSound`.
 * Resume the context from a user gesture; until then the sound just waits.
 */
export const createVehicleSound = async (options) => {
    try {
        let loading = loaded.get(options.context);
        if (!loading) {
            loading = loadEngineWorklet(options.context, options.workletUrl ?? engineWorkletUrl);
            loaded.set(options.context, loading);
        }
        await loading;
        return new VehicleSound(options);
    }
    catch (error) {
        loaded.delete(options.context);
        options.onError?.(error);
        return new SilentVehicleSound();
    }
};
//# sourceMappingURL=vehicle_sound.js.map