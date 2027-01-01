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
export type VehicleSoundState = {
    rpm: number;
    gear: number;
    load: number;
};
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
/** One vehicle's sound. The worklet must be loaded first; `createVehicleSound` does both. */
export declare class VehicleSound implements VehicleSoundHandle {
    readonly available = true;
    private _node;
    private _state;
    private _volume;
    private _muted;
    constructor(options: VehicleSoundOptions);
    /** The audio node, for hosts that want to route it themselves; null after dispose. */
    get node(): AudioWorkletNode | null;
    get state(): VehicleSoundState;
    /** Call once per frame, or less often: the audio thread smooths in between. */
    update(controls: Partial<VehicleSoundControls>): void;
    /** Crossfades to other settings and keeps the driving state. */
    setSettings(settings: VehicleSoundSettings | VehicleSoundPreset): void;
    setVolume(volume: number): void;
    /** A muted voice costs nothing: the audio thread skips it. */
    setMuted(muted: boolean): void;
    /** Fades out, then frees the node. Safe to call twice. */
    dispose(): void;
    private _applyGain;
}
/** Stand-in when Web Audio or the worklet is unavailable. */
export declare class SilentVehicleSound implements VehicleSoundHandle {
    readonly available = false;
    readonly state: VehicleSoundState;
    update(): void;
    setSettings(): void;
    setVolume(): void;
    setMuted(): void;
    dispose(): void;
}
/**
 * Loads the worklet once per context and creates a sound. Never rejects: sound
 * must not stop a game from starting, so failures give a `SilentVehicleSound`.
 * Resume the context from a user gesture; until then the sound just waits.
 */
export declare const createVehicleSound: (options: VehicleSoundOptions & {
    workletUrl?: string;
    onError?: (error: unknown) => void;
}) => Promise<VehicleSoundHandle>;
//# sourceMappingURL=vehicle_sound.d.ts.map