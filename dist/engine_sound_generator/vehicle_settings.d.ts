export declare const SETTINGS_VERSION = 1;
export type CylinderLayout = 'single' | 'inline' | 'v' | 'crossplane' | 'flat' | 'vtwin';
/** What one vehicle may change about its preset. All fields are optional. */
export type VehicleSoundOverrides = {
    cylinders?: number;
    layout?: CylinderLayout;
    idleRpm?: number;
    redlineRpm?: number;
    /** Metres per second at the top of the last gear (or full-speed sound). */
    topSpeed?: number;
    gears?: number;
    /** Physical size: larger means longer pipes, lower resonances, slower pulses. */
    size?: number;
    /** Plain pitch multiplier. */
    pitch?: number;
    gain?: number;
    /** Scales: 0 turns the part off, 1 is the preset's own amount (turbo: 1 is clearly heard while the boost builds). */
    turbo?: number;
    brightness?: number;
    roughness?: number;
    pops?: number;
    whine?: number;
    /** Propeller or main-rotor blades. */
    blades?: number;
    airBrakes?: boolean;
    reverseBeep?: boolean;
};
export type VehicleSoundSettings = {
    version: number;
    preset: VehicleSoundPreset;
    overrides?: VehicleSoundOverrides;
};
/** Allowed range per numeric override; values outside are clamped, not rejected. */
export declare const OVERRIDE_LIMITS: {
    readonly cylinders: readonly [1, 16];
    readonly idleRpm: readonly [40, 20000];
    readonly redlineRpm: readonly [80, 25000];
    readonly topSpeed: readonly [1, 400];
    readonly gears: readonly [1, 24];
    readonly size: readonly [0.4, 3];
    readonly pitch: readonly [0.5, 2];
    readonly gain: readonly [0, 2];
    readonly turbo: readonly [0, 2];
    readonly brightness: readonly [0.4, 2.5];
    readonly roughness: readonly [0, 3];
    readonly pops: readonly [0, 3];
    readonly whine: readonly [0, 3];
    readonly blades: readonly [2, 8];
};
/** `steady`: the share left once the speed no longer changes, so that a whine does not drone on. */
type Tone = {
    order: number;
    gain: number;
    load: number;
    bySpeed?: boolean;
    steady?: number;
};
/** Synthesis parameters as the audio thread takes them. */
export type VehicleSoundParams = {
    preset: VehicleSoundPreset;
    level: number;
    powertrain: {
        kind: 'geared' | 'direct' | 'spool';
        idleRpm: number;
        redlineRpm: number;
        topSpeed: number;
        gears: number;
        shiftTime: number;
        /** Each gear reaches this many times the speed of the one below; 0 spaces them like a car's. */
        gearStep: number;
        /** Share of the redline at which it shifts up with the pedal down. */
        shiftAt: number;
        spoolUp: number;
        spoolDown: number;
        slip: number;
        hold: number;
    };
    combustion?: {
        times: number[];
        banks: number[];
        strokes: 2 | 4;
        pitch: number;
        pulseMs: number;
        pipeHz: number;
        bankPitch: number;
        bankGain: number;
        pipeFeedback: number;
        dark: number;
        bright: number;
        formantHz: number;
        formant: number;
        rasp: number;
        drive: number;
        intake: number;
        intakeHz: number;
        clatter: number;
        clatterHz: number;
        /** Extra weight below `bassHz`, for big engines. */
        bass: number;
        bassHz: number;
        roughness: number;
        unevenness: number;
        idle: number;
        overrun: number;
        pops: number;
        limiter: boolean;
    };
    turbo?: {
        amount: number;
        hz: number;
        lag: number;
        blowOff: number;
    };
    tones?: {
        list: Tone[];
        amount: number;
        pitch: number;
        fullRpm: number;
    };
    propeller?: {
        blades: number;
        ratio: number;
        amount: number;
        size: number;
        pitch: number;
    };
    rotor?: {
        blades: number;
        size: number;
        pitch: number;
        fullRpm: number;
        thump: number;
        chop: number;
        slap: number;
        tail: number;
        tailRatio: number;
        tailBlades: number;
        turbine: number;
        turbineHz: number;
    };
    jet?: {
        roar: number;
        hiss: number;
        fan: number;
        fanBlades: number;
        buzz: number;
        afterburner: number;
        size: number;
        pitch: number;
    };
    water?: {
        wash: number;
        slap: number;
        slapRate: number;
        churn: number;
        blades: number;
        ratio: number;
        size: number;
    };
    space?: {
        size: number;
        pitch: number;
        pulse: number;
        shimmer: number;
    };
    /** Squeal of sliding tyres; vehicles with tyres have it. */
    skid?: {
        amount: number;
        hz: number;
    };
    /** `dullHz`: wind and tyres are only heard below it (0: no limit), as from inside a heavy cab. */
    air?: {
        wind: number;
        tyres: number;
        dullHz: number;
        airBrakes: number;
        reverseBeep: boolean;
    };
};
type Engine = Partial<Omit<NonNullable<VehicleSoundParams['combustion']>, 'times' | 'banks'>>;
type PresetDefinition = {
    label: string;
    family: VehicleSoundFamily;
    level: number;
    powertrain: Partial<VehicleSoundParams['powertrain']> & {
        kind: 'geared' | 'direct' | 'spool';
        idleRpm: number;
        redlineRpm: number;
        topSpeed: number;
    };
    cylinders?: number;
    layout?: CylinderLayout;
    combustion?: Engine;
    turbo?: Partial<NonNullable<VehicleSoundParams['turbo']>>;
    tones?: {
        list: Tone[];
        amount?: number;
    };
    propeller?: Omit<NonNullable<VehicleSoundParams['propeller']>, 'size' | 'pitch'>;
    rotor?: Omit<NonNullable<VehicleSoundParams['rotor']>, 'size' | 'pitch' | 'fullRpm'>;
    jet?: Omit<NonNullable<VehicleSoundParams['jet']>, 'size' | 'pitch'>;
    water?: Omit<NonNullable<VehicleSoundParams['water']>, 'size'>;
    space?: Omit<NonNullable<VehicleSoundParams['space']>, 'size' | 'pitch'>;
    skid?: Partial<NonNullable<VehicleSoundParams['skid']>>;
    air?: Partial<NonNullable<VehicleSoundParams['air']>>;
};
export type VehicleSoundFamily = 'car' | 'racing' | 'truck' | 'motorcycle' | 'train' | 'aircraft' | 'helicopter' | 'boat' | 'ship' | 'spaceship';
declare const PRESETS: Record<"inline4" | "truck" | "helicopter" | "ship" | "spaceship" | "hotHatch" | "twin" | "v6" | "v8" | "v12" | "flat6" | "dieselCar" | "van" | "electric" | "raceCar" | "stockCar" | "bus" | "tractor" | "locomotive" | "scooter" | "motorcycleVTwin" | "sportBike" | "propPlane" | "jet" | "airliner" | "speedboat", PresetDefinition>;
export type VehicleSoundPreset = keyof typeof PRESETS;
export declare const VEHICLE_SOUND_PRESETS: readonly {
    id: VehicleSoundPreset;
    label: string;
    family: VehicleSoundFamily;
}[];
export declare const DEFAULT_PRESET: VehicleSoundPreset;
/** Firing times (share of one engine cycle) and the exhaust bank of each firing. */
export declare const firingPattern: (cylinders: number, layout: CylinderLayout) => {
    times: number[];
    banks: number[];
};
export type SettingsIssue = {
    field: string;
    message: string;
};
/**
 * Reads untrusted settings. Never throws: unknown fields are dropped, numbers
 * are clamped, and every correction is reported.
 */
export declare const parseVehicleSoundSettings: (input: unknown) => {
    settings: VehicleSoundSettings;
    issues: SettingsIssue[];
};
/** Settings (trusted or not) to synthesis parameters. Never throws. */
export declare const resolveVehicleSound: (input: unknown) => VehicleSoundParams;
export {};
//# sourceMappingURL=vehicle_settings.d.ts.map