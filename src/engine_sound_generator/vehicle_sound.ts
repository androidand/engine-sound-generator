/*
 * Main-thread side of the vehicle sounds. MIT License, see LICENSE.
 *
 * Every vehicle type has the same controls and lifecycle; all synthesis and
 * smoothing happens on the audio thread, so `update` only writes numbers.
 */

import { loadEngineWorklet, engineWorkletUrl } from './procedural.js';
import { resolveVehicleSound } from './vehicle_settings.js';
import type { VehicleSoundPreset, VehicleSoundSettings } from './vehicle_settings.js';

/** What the game tells the sound. Leave out what the vehicle does not have. */
export type VehicleSoundControls = {
    /** 0…1. Collective for helicopters. */
    throttle: number;
    /** Metres per second. */
    speed: number;
    /** 0…1. Wheels off the ground, aircraft flying, or boat propeller out of the water. */
    airborne: number;
    /** -1…1, share of the vehicle's own best climb. */
    climb: number;
    /** 0…1. */
    brake: number;
    /** 0 or 1. */
    reverse: number;
    /** 0…1. How much the tyres slide: a skid, a spin or a burnout. */
    slip: number;
    /** Real rpm if the game simulates it; -1 lets the built-in powertrain decide. */
    rpm: number;
    /** 1-based gear the game is in, with or without `rpm`; 0 lets the built-in gearbox decide. */
    gear: number;
    /** 0…1 engine load; -1 derives it from the throttle. */
    load: number;
    /** Pitch factor for a passing vehicle, 1 for the player's own. */
    doppler: number;
};

export type VehicleSoundState = { rpm: number; gear: number; load: number };

export type VehicleSoundOptions = {
    context: BaseAudioContext;
    settings: VehicleSoundSettings | VehicleSoundPreset;
    /** Where the sound goes, such as a PannerNode for traffic. Default: the context's destination. */
    destination?: AudioNode;
    /** 0…1. */
    volume?: number;
    /** A cheaper voice for distant traffic. */
    lite?: boolean;
    /** Different seeds keep two equal vehicles from sounding like one. */
    seed?: number;
    /** Called about ten times a second with the powertrain state. */
    onState?: (state: VehicleSoundState) => void;
};

export interface VehicleSoundHandle {
    /** False when the browser could not start the sound; every method is then a no-op. */
    readonly available: boolean;
    readonly state: VehicleSoundState;
    update(controls: Partial<VehicleSoundControls>): void;
    setSettings(settings: VehicleSoundSettings | VehicleSoundPreset): void;
    setVolume(volume: number): void;
    setMuted(muted: boolean): void;
    dispose(): void;
}

const IDLE_STATE: VehicleSoundState = { rpm: 0, gear: 0, load: 0 };

/** 0…1. An AudioParam would throw on anything that is no number. */
const asVolume = (volume: number | undefined, otherwise = 1): number =>
    Number.isFinite(volume) ? Math.min(1, Math.max(0, volume as number)) : otherwise;

/** One vehicle's sound. The worklet must be loaded first; `createVehicleSound` does both. */
export class VehicleSound implements VehicleSoundHandle {
    readonly available = true;
    private _node: AudioWorkletNode | null;
    private _state = IDLE_STATE;
    private _volume: number;
    private _muted = false;

    constructor(options: VehicleSoundOptions) {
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
            if (data.type === 'stopped') node.disconnect();
            else if (data.type === 'state') {
                this._state = data.state;
                if (this._node) options.onState?.(data.state);
            }
        };
        this._node = node;
        this._applyGain();
        node.connect(options.destination ?? options.context.destination);
    }

    /** The audio node, for hosts that want to route it themselves; null after dispose. */
    get node(): AudioWorkletNode | null { return this._node; }
    get state(): VehicleSoundState { return this._state; }

    /** Call once per frame, or less often: the audio thread smooths in between. */
    update(controls: Partial<VehicleSoundControls>): void {
        if (!this._node) return;
        for (const [name, value] of Object.entries(controls)) {
            const param = this._node.parameters.get(name);
            if (param && name !== 'gain' && Number.isFinite(value)) param.value = value;
        }
    }

    /** Crossfades to other settings and keeps the driving state. */
    setSettings(settings: VehicleSoundSettings | VehicleSoundPreset): void {
        this._node?.port.postMessage({ type: 'params', params: resolveVehicleSound(settings) });
    }

    setVolume(volume: number): void {
        this._volume = asVolume(volume, this._volume);
        this._applyGain();
    }

    /** A muted voice costs nothing: the audio thread skips it. */
    setMuted(muted: boolean): void {
        this._muted = muted;
        this._applyGain();
    }

    /** Fades out, then frees the node. Safe to call twice. */
    dispose(): void {
        const node = this._node;
        if (!node) return;
        this._node = null;
        node.port.postMessage({ type: 'stop' });
        // A suspended context never answers, so do not wait for it forever.
        setTimeout(() => node.disconnect(), 400);
    }

    private _applyGain(): void {
        const gain = this._node?.parameters.get('gain');
        if (gain) gain.value = this._muted ? 0 : this._volume;
    }
}

/** Stand-in when Web Audio or the worklet is unavailable. */
export class SilentVehicleSound implements VehicleSoundHandle {
    readonly available = false;
    readonly state = IDLE_STATE;
    update(): void {}
    setSettings(): void {}
    setVolume(): void {}
    setMuted(): void {}
    dispose(): void {}
}

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();

/**
 * Loads the worklet once per context and creates a sound. Never rejects: sound
 * must not stop a game from starting, so failures give a `SilentVehicleSound`.
 * Resume the context from a user gesture; until then the sound just waits.
 */
export const createVehicleSound = async (
    options: VehicleSoundOptions & { workletUrl?: string; onError?: (error: unknown) => void },
): Promise<VehicleSoundHandle> => {
    try {
        let loading = loaded.get(options.context);
        if (!loading) {
            loading = loadEngineWorklet(options.context as AudioContext, options.workletUrl ?? engineWorkletUrl);
            loaded.set(options.context, loading);
        }
        await loading;
        return new VehicleSound(options);
    } catch (error) {
        loaded.delete(options.context);
        options.onError?.(error);
        return new SilentVehicleSound();
    }
};
