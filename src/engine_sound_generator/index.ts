/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */

/**
 * Main entry point for the engine sound generator.
 *
 * Imports:
 *   - `ProceduralEngineAudio`, `SilentEngineAudio` — core audio engine
 *   - `ThreeEngineAudioSource` — Three.js positional adapter
 *   - `DrivetrainAudioModel`, `EngineAudioController` — drivetrain + presets
 *   - `cityInline4`, `tinyInline2`, `muscleV8` — preset configs
 *   - `renderEngine`, `lowpassFilter`, `cylinderExhaustValve` etc. — testable DSP
 */

export {
    ProceduralEngineAudio,
    SilentEngineAudio,
    engineWorkletUrl,
    loadEngineWorklet,
} from './procedural.js';

export { ThreeEngineAudioSource } from './three_adapter.js';

export {
    DrivetrainAudioModel,
    EngineAudioController,
    cityInline4,
    tinyInline2,
    muscleV8,
} from './drivetrain.js';

export { VehicleSound, SilentVehicleSound, createVehicleSound } from './vehicle_sound.js';
export type { VehicleSoundControls, VehicleSoundHandle, VehicleSoundOptions, VehicleSoundState } from './vehicle_sound.js';
export {
    DEFAULT_PRESET,
    OVERRIDE_LIMITS,
    SETTINGS_VERSION,
    VEHICLE_SOUND_PRESETS,
    parseVehicleSoundSettings,
    resolveVehicleSound,
} from './vehicle_settings.js';
export type {
    CylinderLayout,
    SettingsIssue,
    VehicleSoundFamily,
    VehicleSoundOverrides,
    VehicleSoundPreset,
    VehicleSoundSettings,
} from './vehicle_settings.js';

export {
    LowpassFilter,
    Cylinder,
    Muffler,
    DelayLine,
    Waveguide,
} from './dsp.js';

/**
 * The worklet processor itself is a standalone JS file — it can't be
 * transpiled. Load it directly via URL resolution:
 *
 * ```js
 * const workletUrl = new URL('./worklet.js', import.meta.url).href;
 * engine.initialize(context);
 * ```
 */
