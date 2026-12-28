/*
 * Vehicle sound settings: presets, the overrides a vehicle may carry, and the
 * resolver that turns both into synthesis parameters. MIT License, see LICENSE.
 *
 * `VehicleSoundSettings` is the stored form: small, flat, versioned JSON. The
 * resolved parameters are internal and may change between releases.
 */

export const SETTINGS_VERSION = 1;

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
export const OVERRIDE_LIMITS = {
    cylinders: [1, 16], idleRpm: [40, 20000], redlineRpm: [80, 25000], topSpeed: [1, 400], gears: [1, 24],
    size: [0.4, 3], pitch: [0.5, 2], gain: [0, 2], turbo: [0, 2], brightness: [0.4, 2.5], roughness: [0, 3],
    pops: [0, 3], whine: [0, 3], blades: [2, 8],
} as const satisfies Partial<Record<keyof VehicleSoundOverrides, readonly [number, number]>>;

const INTEGERS = new Set(['cylinders', 'gears', 'blades']);
const LAYOUTS: readonly CylinderLayout[] = ['single', 'inline', 'v', 'crossplane', 'flat', 'vtwin'];

/** `steady`: the share left once the speed no longer changes, so that a whine does not drone on. */
type Tone = { order: number; gain: number; load: number; bySpeed?: boolean; steady?: number };

/** Synthesis parameters as the audio thread takes them. */
export type VehicleSoundParams = {
    preset: VehicleSoundPreset;
    level: number;
    powertrain: {
        kind: 'geared' | 'direct' | 'spool';
        idleRpm: number; redlineRpm: number; topSpeed: number; gears: number; shiftTime: number;
        /** Each gear reaches this many times the speed of the one below; 0 spaces them like a car's. */
        gearStep: number;
        /** Share of the redline at which it shifts up with the pedal down. */
        shiftAt: number;
        spoolUp: number; spoolDown: number; slip: number; hold: number;
    };
    combustion?: {
        times: number[]; banks: number[]; strokes: 2 | 4; pitch: number; pulseMs: number;
        pipeHz: number; bankPitch: number; bankGain: number; pipeFeedback: number;
        dark: number; bright: number; formantHz: number; formant: number;
        rasp: number; drive: number; intake: number; intakeHz: number;
        clatter: number; clatterHz: number;
        /** Extra weight below `bassHz`, for big engines. */
        bass: number; bassHz: number;
        roughness: number; unevenness: number;
        idle: number; overrun: number; pops: number; limiter: boolean;
    };
    turbo?: { amount: number; hz: number; lag: number; blowOff: number };
    tones?: { list: Tone[]; amount: number; pitch: number; fullRpm: number };
    propeller?: { blades: number; ratio: number; amount: number; size: number; pitch: number };
    rotor?: {
        blades: number; size: number; pitch: number; fullRpm: number; thump: number; chop: number; slap: number;
        tail: number; tailRatio: number; tailBlades: number; turbine: number; turbineHz: number;
    };
    jet?: { roar: number; hiss: number; fan: number; fanBlades: number; buzz: number; afterburner: number; size: number; pitch: number };
    water?: { wash: number; slap: number; slapRate: number; churn: number; blades: number; ratio: number; size: number };
    space?: { size: number; pitch: number; pulse: number; shimmer: number };
    /** Squeal of sliding tyres; vehicles with tyres have it. */
    skid?: { amount: number; hz: number };
    /** `dullHz`: wind and tyres are only heard below it (0: no limit), as from inside a heavy cab. */
    air?: { wind: number; tyres: number; dullHz: number; airBrakes: number; reverseBeep: boolean };
};

type Engine = Partial<Omit<NonNullable<VehicleSoundParams['combustion']>, 'times' | 'banks'>>;
type PresetDefinition = {
    label: string;
    family: VehicleSoundFamily;
    level: number;
    powertrain: Partial<VehicleSoundParams['powertrain']> & { kind: 'geared' | 'direct' | 'spool'; idleRpm: number; redlineRpm: number; topSpeed: number };
    cylinders?: number;
    layout?: CylinderLayout;
    combustion?: Engine;
    turbo?: Partial<NonNullable<VehicleSoundParams['turbo']>>;
    tones?: { list: Tone[]; amount?: number };
    propeller?: Omit<NonNullable<VehicleSoundParams['propeller']>, 'size' | 'pitch'>;
    rotor?: Omit<NonNullable<VehicleSoundParams['rotor']>, 'size' | 'pitch' | 'fullRpm'>;
    jet?: Omit<NonNullable<VehicleSoundParams['jet']>, 'size' | 'pitch'>;
    water?: Omit<NonNullable<VehicleSoundParams['water']>, 'size'>;
    space?: Omit<NonNullable<VehicleSoundParams['space']>, 'size' | 'pitch'>;
    skid?: Partial<NonNullable<VehicleSoundParams['skid']>>;
    air?: Partial<NonNullable<VehicleSoundParams['air']>>;
};

export type VehicleSoundFamily = 'car' | 'racing' | 'truck' | 'motorcycle' | 'train' | 'aircraft' | 'helicopter' | 'boat' | 'ship' | 'spaceship';

const ENGINE: Required<Engine> = {
    strokes: 4, pitch: 1, pulseMs: 0.9, pipeHz: 60, bankPitch: 1.12, bankGain: 0.8, pipeFeedback: 0.55,
    dark: 420, bright: 2600, formantHz: 240, formant: 0.5, rasp: 0.5, drive: 0.8, intake: 0.5, intakeHz: 420,
    clatter: 0, clatterHz: 1700, bass: 0, bassHz: 90, roughness: 0.02, unevenness: 0.05, idle: 0.7, overrun: 0.32, pops: 0, limiter: true,
};

const definePresets = <K extends string>(presets: Record<K, PresetDefinition>) => presets;

const PRESETS = definePresets({
    // --- Cars -------------------------------------------------------------
    inline4: {
        label: 'Inline-4 car', family: 'car', level: 0.29, cylinders: 4, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 800, redlineRpm: 6800, topSpeed: 52, gears: 5, shiftTime: 0.2 },
        combustion: { pipeHz: 72, pulseMs: 0.8, bright: 2990, formantHz: 290, intake: 0.6 },
        air: { wind: 0.25, tyres: 0.22 },
    },
    hotHatch: {
        label: 'Turbo inline-4', family: 'car', level: 0.2, cylinders: 4, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 900, redlineRpm: 7000, topSpeed: 62, gears: 6, shiftTime: 0.13 },
        combustion: { pipeHz: 46, pulseMs: 1, dark: 480, bright: 3300, formantHz: 155, formant: 0.95, rasp: 1.1, pops: 1.1, drive: 1.6, intake: 0.9, intakeHz: 820, unevenness: 0.08 },
        turbo: { amount: 1 },
        air: { wind: 0.25, tyres: 0.22 },
    },
    twin: {
        label: 'Two-cylinder microcar', family: 'car', level: 0.53, cylinders: 2, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 950, redlineRpm: 6000, topSpeed: 36, gears: 4, shiftTime: 0.25 },
        combustion: { pipeHz: 120, pulseMs: 0.6, dark: 670, bright: 3380, formantHz: 520, roughness: 0.035, intakeHz: 700 },
        air: { wind: 0.2, tyres: 0.2 },
    },
    v6: {
        label: 'V6', family: 'car', level: 0.28, cylinders: 6, layout: 'v',
        powertrain: { kind: 'geared', idleRpm: 720, redlineRpm: 6800, topSpeed: 62, gears: 6, shiftTime: 0.17 },
        combustion: { pipeHz: 54, pulseMs: 0.85, bright: 3120, formantHz: 340, bankGain: 0.72, rasp: 0.55, intakeHz: 360 },
        air: { wind: 0.25, tyres: 0.22 },
    },
    v8: {
        label: 'Cross-plane V8', family: 'car', level: 0.29, cylinders: 8, layout: 'crossplane',
        powertrain: { kind: 'geared', idleRpm: 620, redlineRpm: 6200, topSpeed: 62, gears: 5, shiftTime: 0.2 },
        combustion: { pipeHz: 38, pulseMs: 1.4, dark: 320, bright: 2210, formantHz: 135, formant: 0.8, bankGain: 0.62, bankPitch: 1.2, rasp: 0.6, roughness: 0.04, unevenness: 0.12, drive: 1.1, pops: 0.35, intakeHz: 260 },
        air: { wind: 0.25, tyres: 0.25 },
    },
    v12: {
        label: 'V12', family: 'car', level: 0.18, cylinders: 12, layout: 'v',
        powertrain: { kind: 'geared', idleRpm: 850, redlineRpm: 8400, topSpeed: 85, gears: 6, shiftTime: 0.12 },
        combustion: { pipeHz: 82, pulseMs: 0.5, dark: 670, bright: 5460, formantHz: 620, bankGain: 0.9, bankPitch: 1.05, unevenness: 0.03, roughness: 0.012, rasp: 0.45, intake: 0.8, intakeHz: 620 },
        air: { wind: 0.25, tyres: 0.2 },
    },
    flat6: {
        label: 'Flat-6', family: 'car', level: 0.31, cylinders: 6, layout: 'flat',
        powertrain: { kind: 'geared', idleRpm: 850, redlineRpm: 8200, topSpeed: 80, gears: 6, shiftTime: 0.12 },
        combustion: { pipeHz: 88, pulseMs: 0.6, dark: 540, bright: 4680, formantHz: 460, formant: 0.75, bankGain: 0.7, bankPitch: 1.3, rasp: 0.9, unevenness: 0.09, intakeHz: 540, clatter: 0.05, clatterHz: 2600 },
        air: { wind: 0.25, tyres: 0.2 },
    },
    dieselCar: {
        label: 'Diesel car', family: 'car', level: 0.40, cylinders: 4, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 780, redlineRpm: 4600, topSpeed: 50, gears: 6, shiftTime: 0.24 },
        combustion: { pipeHz: 50, pulseMs: 1.2, dark: 340, bright: 1560, formantHz: 180, bass: 0.25, bassHz: 85, clatter: 0.35, clatterHz: 1000, intake: 0.2, limiter: false, unevenness: 0.09 },
        turbo: { amount: 0.55, hz: 3600, blowOff: 0.2 },
        air: { wind: 0.2, tyres: 0.24, dullHz: 900 },
    },
    van: {
        // An old diesel without a turbo, in no hurry.
        label: 'Diesel van', family: 'car', level: 0.25, cylinders: 4, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 700, redlineRpm: 3700, topSpeed: 40, gears: 5, gearStep: 1.45, shiftAt: 0.78, shiftTime: 0.3, spoolUp: 0.16, spoolDown: 0.24 },
        combustion: { pipeHz: 48, pulseMs: 1.3, dark: 330, bright: 1700, formantHz: 170, formant: 0.8, rasp: 0.35, drive: 1, idle: 0.65, bass: 0.7, bassHz: 85, clatter: 0.2, clatterHz: 1000, intake: 0.35, intakeHz: 340, unevenness: 0.07, limiter: false },
        air: { wind: 0.16, tyres: 0.3, dullHz: 560 },
        skid: { amount: 1.2 },
    },
    electric: {
        label: 'Electric car', family: 'car', level: 0.42,
        powertrain: { kind: 'direct', idleRpm: 0, redlineRpm: 14000, topSpeed: 60 },
        tones: { list: [{ order: 8, gain: 0.1, load: 0.8 }, { order: 2, gain: 0.4, load: 0.5 }, { order: 12, gain: 0.04, load: 0.85 }, { order: 24, gain: 0.02, load: 0.6 }, { order: 1340, gain: 0.06, load: 0.2, bySpeed: true, steady: 0.4 }] },
        air: { wind: 0.4, tyres: 0.4 },
    },
    // --- Racing -----------------------------------------------------------
    raceCar: {
        label: 'Race car', family: 'racing', level: 0.14, cylinders: 10, layout: 'v',
        powertrain: { kind: 'geared', idleRpm: 2800, redlineRpm: 15500, topSpeed: 90, gears: 7, shiftTime: 0.05, spoolUp: 0.045, spoolDown: 0.08 },
        combustion: { pipeHz: 130, pulseMs: 0.32, dark: 1440, bright: 8450, formantHz: 1150, formant: 0.8, rasp: 0.8, drive: 1.5, bankGain: 0.92, bankPitch: 1.02, pops: 1.2, intakeHz: 950, intake: 0.7, roughness: 0.03 },
        tones: { list: [{ order: 2300, gain: 0.1, load: 0.4, bySpeed: true, steady: 0.12 }, { order: 3450, gain: 0.04, load: 0.4, bySpeed: true, steady: 0.12 }] },
        air: { wind: 0.35, tyres: 0.25 },
    },
    stockCar: {
        label: 'Stock car', family: 'racing', level: 0.14, cylinders: 8, layout: 'crossplane',
        powertrain: { kind: 'geared', idleRpm: 1300, redlineRpm: 9200, topSpeed: 88, gears: 4, shiftTime: 0.1, spoolUp: 0.06, spoolDown: 0.1 },
        combustion: { pipeHz: 74, pulseMs: 0.7, dark: 770, bright: 4680, formantHz: 330, formant: 0.8, rasp: 1.1, drive: 1.8, bankGain: 0.6, bankPitch: 1.25, pops: 1.5, roughness: 0.07, unevenness: 0.13 },
        air: { wind: 0.3, tyres: 0.3 },
    },
    // --- Trucks and motorcycles --------------------------------------------
    truck: {
        // Two exhaust manifolds of three cylinders each: they beat at half the firing rate, an octave down.
        label: 'Diesel truck', family: 'truck', level: 0.32, cylinders: 6, layout: 'v',
        powertrain: { kind: 'geared', idleRpm: 420, redlineRpm: 1350, topSpeed: 30, gears: 12, gearStep: 1.24, shiftAt: 0.82, shiftTime: 0.45, spoolUp: 0.22, spoolDown: 0.3 },
        combustion: { pipeHz: 25, pulseMs: 1.2, bankPitch: 1.16, bankGain: 0.4, dark: 320, bright: 1900, formantHz: 88, formant: 0.8, rasp: 1.1, drive: 3, idle: 0.5, bass: 3.4, bassHz: 62, clatter: 0.35, clatterHz: 500, intake: 0.8, intakeHz: 250, unevenness: 0.14, roughness: 0.03, limiter: false },
        turbo: { amount: 1.4, hz: 2900, lag: 0.7, blowOff: 0.5 },
        air: { wind: 0.09, tyres: 0.27, dullHz: 380, airBrakes: 1.25, reverseBeep: true },
        skid: { amount: 1.25 },
    },
    bus: {
        label: 'City bus', family: 'truck', level: 0.21, cylinders: 6, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 520, redlineRpm: 1900, topSpeed: 24, gears: 6, gearStep: 1.4, shiftAt: 0.78, shiftTime: 0.5, spoolUp: 0.3, spoolDown: 0.4 },
        combustion: { pipeHz: 33, pipeFeedback: 0.3, pulseMs: 1.3, dark: 340, bright: 2200, formantHz: 130, formant: 1.2, rasp: 0.8, drive: 2.4, idle: 0.55, bass: 1.4, bassHz: 75, clatter: 0.25, clatterHz: 800, intake: 0.7, intakeHz: 380, unevenness: 0.05, limiter: false },
        tones: { list: [{ order: 520, gain: 0.1, load: 0.5, bySpeed: true, steady: 0.3 }, { order: 1040, gain: 0.045, load: 0.5, bySpeed: true, steady: 0.3 }] },
        air: { wind: 0.12, tyres: 0.35, dullHz: 480, airBrakes: 1.75, reverseBeep: true },
        skid: { amount: 1.5 },
    },
    tractor: {
        label: 'Farm tractor', family: 'truck', level: 0.33, cylinders: 3, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 480, redlineRpm: 1900, topSpeed: 12, gears: 3, shiftTime: 0.45, spoolUp: 0.35, spoolDown: 0.45 },
        combustion: { pipeHz: 58, pulseMs: 2.2, dark: 280, bright: 2100, formantHz: 150, formant: 1.1, rasp: 0.9, bass: 0.4, bassHz: 70, clatter: 0.5, clatterHz: 620, intake: 0.1, drive: 1.4, roughness: 0.05, unevenness: 0.16, limiter: false },
        air: { wind: 0.05, tyres: 0.45, dullHz: 420 },
        skid: { amount: 0.35, hz: 420 },
    },
    // --- Trains ---------------------------------------------------------------
    locomotive: {
        label: 'Diesel locomotive', family: 'train', level: 0.29, cylinders: 12, layout: 'v',
        powertrain: { kind: 'spool', idleRpm: 300, redlineRpm: 1000, topSpeed: 35, spoolUp: 1.3, spoolDown: 1.6 },
        combustion: { pipeHz: 30, pulseMs: 3, dark: 260, bright: 1500, formantHz: 72, formant: 1.1, rasp: 0.6, bass: 0.5, bassHz: 60, clatter: 0.25, clatterHz: 520, intake: 0.4, intakeHz: 260, drive: 1.2, unevenness: 0.12, bankPitch: 1.15, limiter: false },
        turbo: { amount: 0.9, hz: 2400, lag: 1.1, blowOff: 0 },
        tones: { list: [{ order: 700, gain: 0.08, load: 0.7, bySpeed: true, steady: 0.3 }] },
        air: { wind: 0.2, tyres: 0.6, dullHz: 420, airBrakes: 1 },
        skid: { amount: 0.5, hz: 1900 },
    },
    scooter: {
        label: 'Scooter (two-stroke)', family: 'motorcycle', level: 0.54, cylinders: 1, layout: 'single',
        powertrain: { kind: 'spool', idleRpm: 1700, redlineRpm: 8200, topSpeed: 16, spoolUp: 0.16, spoolDown: 0.28 },
        combustion: { strokes: 2, pipeHz: 210, pulseMs: 0.5, dark: 900, bright: 4300, formantHz: 760, formant: 0.9, rasp: 0.9, intake: 0.4, intakeHz: 900, roughness: 0.07, unevenness: 0, drive: 1.2 },
        air: { wind: 0.25, tyres: 0.08 },
    },
    motorcycleVTwin: {
        label: 'V-twin cruiser', family: 'motorcycle', level: 0.27, cylinders: 2, layout: 'vtwin',
        powertrain: { kind: 'geared', idleRpm: 780, redlineRpm: 5400, topSpeed: 50, gears: 5, shiftTime: 0.2 },
        combustion: { pipeHz: 66, pulseMs: 1.5, dark: 420, bright: 2730, formantHz: 165, formant: 0.9, rasp: 0.8, drive: 1.5, bankGain: 0.85, bankPitch: 1.08, roughness: 0.05, pops: 0.8 },
        air: { wind: 0.35, tyres: 0.12 },
    },
    sportBike: {
        label: 'Sport motorcycle', family: 'motorcycle', level: 0.20, cylinders: 4, layout: 'inline',
        powertrain: { kind: 'geared', idleRpm: 1300, redlineRpm: 13500, topSpeed: 78, gears: 6, shiftTime: 0.07, spoolUp: 0.05, spoolDown: 0.09 },
        combustion: { pipeHz: 150, pulseMs: 0.4, dark: 1040, bright: 6760, formantHz: 820, formant: 0.7, rasp: 0.7, intake: 0.9, intakeHz: 880, drive: 1.1, pops: 0.5 },
        air: { wind: 0.4, tyres: 0.1 },
    },
    // --- Aircraft -----------------------------------------------------------
    propPlane: {
        label: 'Propeller plane', family: 'aircraft', level: 0.37, cylinders: 6, layout: 'flat',
        powertrain: { kind: 'spool', idleRpm: 650, redlineRpm: 2700, topSpeed: 45, spoolUp: 0.45, spoolDown: 0.7, hold: 0.3 },
        combustion: { pipeHz: 95, pulseMs: 1.3, dark: 510, bright: 2210, formantHz: 210, bankPitch: 1.25, bankGain: 0.75, unevenness: 0.1, roughness: 0.04, intake: 0.2, limiter: false, drive: 0.7 },
        propeller: { blades: 2, ratio: 1, amount: 0.55 },
        air: { wind: 0.5 },
    },
    helicopter: {
        label: 'Turbine helicopter', family: 'helicopter', level: 0.39,
        powertrain: { kind: 'spool', idleRpm: 130, redlineRpm: 390, topSpeed: 40, spoolUp: 1.1, spoolDown: 1.8, hold: 0.9 },
        rotor: { blades: 3, thump: 0.75, chop: 0.95, slap: 0.8, tail: 0.6, tailRatio: 5.6, tailBlades: 2, turbine: 0.8, turbineHz: 2900 },
        air: { wind: 0.4 },
    },
    jet: {
        label: 'Fighter jet', family: 'aircraft', level: 0.25,
        powertrain: { kind: 'spool', idleRpm: 3800, redlineRpm: 9600, topSpeed: 80, spoolUp: 0.55, spoolDown: 0.8, hold: 0.25 },
        jet: { roar: 1.3, hiss: 0.45, fan: 0.4, fanBlades: 15, buzz: 0.25, afterburner: 1 },
        air: { wind: 0.7 },
    },
    airliner: {
        label: 'Airliner', family: 'aircraft', level: 0.38,
        powertrain: { kind: 'spool', idleRpm: 900, redlineRpm: 3900, topSpeed: 65, spoolUp: 1.6, spoolDown: 2, hold: 0.3 },
        jet: { roar: 0.55, hiss: 0.2, fan: 1.3, fanBlades: 22, buzz: 1, afterburner: 0 },
        air: { wind: 0.6 },
    },
    // --- Water ---------------------------------------------------------------
    speedboat: {
        label: 'Speedboat (outboard)', family: 'boat', level: 0.26, cylinders: 6, layout: 'v',
        powertrain: { kind: 'spool', idleRpm: 750, redlineRpm: 6200, topSpeed: 28, spoolUp: 0.22, spoolDown: 0.35, slip: 0.4 },
        combustion: { pipeHz: 105, pulseMs: 0.9, dark: 370, bright: 1950, formantHz: 300, formant: 0.8, rasp: 0.9, roughness: 0.06, bankGain: 0.75 },
        water: { wash: 0.6, slap: 1.3, slapRate: 4.5, churn: 0.45, blades: 3, ratio: 0.5 },
        air: { wind: 0.25 },
    },
    ship: {
        label: 'Ship (slow diesel)', family: 'ship', level: 0.52, cylinders: 8, layout: 'inline',
        powertrain: { kind: 'spool', idleRpm: 190, redlineRpm: 520, topSpeed: 14, spoolUp: 1.8, spoolDown: 2.4, slip: 0.15 },
        combustion: { pipeHz: 21, pulseMs: 4.5, dark: 160, bright: 800, formantHz: 58, formant: 1.2, rasp: 0.35, clatter: 0.22, clatterHz: 480, intake: 0.6, intakeHz: 230, drive: 1.2, unevenness: 0.14, limiter: false },
        water: { wash: 0.5, slap: 0.4, slapRate: 0.7, churn: 0.7, blades: 4, ratio: 0.35 },
    },
    // --- Space -----------------------------------------------------------------
    spaceship: {
        label: 'Spaceship', family: 'spaceship', level: 0.43,
        powertrain: { kind: 'spool', idleRpm: 3000, redlineRpm: 10500, topSpeed: 80, spoolUp: 0.35, spoolDown: 0.6 },
        space: { pulse: 1, shimmer: 1 },
    },
});

export type VehicleSoundPreset = keyof typeof PRESETS;

export const VEHICLE_SOUND_PRESETS: readonly { id: VehicleSoundPreset; label: string; family: VehicleSoundFamily }[] =
    (Object.keys(PRESETS) as VehicleSoundPreset[]).map((id) => ({ id, label: PRESETS[id].label, family: PRESETS[id].family }));

export const DEFAULT_PRESET: VehicleSoundPreset = 'inline4';

/** Firing times (share of one engine cycle) and the exhaust bank of each firing. */
export const firingPattern = (cylinders: number, layout: CylinderLayout): { times: number[]; banks: number[] } => {
    const even = Array.from({ length: cylinders }, (_, i) => i / cylinders);
    // 45° V-twin: 315° and 405° between firings.
    if (layout === 'vtwin') return { times: [0, 315 / 720], banks: [0, 1] };
    // 1-8-4-3-6-5-7-2: even overall, uneven on each bank.
    if (layout === 'crossplane' && cylinders === 8) return { times: even, banks: [0, 1, 1, 0, 1, 0, 0, 1] };
    // Boxer-4: both cylinders of a side fire in succession.
    if (layout === 'flat' && cylinders === 4) return { times: even, banks: [0, 0, 1, 1] };
    if (layout === 'inline' || layout === 'single' || cylinders === 1) return { times: even, banks: even.map(() => 0) };
    return { times: even, banks: even.map((_, i) => i % 2) };
};

export type SettingsIssue = { field: string; message: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** `Object.hasOwn` is missing in Safari before 15.4. */
const has = (object: object, key: string): boolean => Object.prototype.hasOwnProperty.call(object, key);

/**
 * Reads untrusted settings. Never throws: unknown fields are dropped, numbers
 * are clamped, and every correction is reported.
 */
export const parseVehicleSoundSettings = (input: unknown): { settings: VehicleSoundSettings; issues: SettingsIssue[] } => {
    const issues: SettingsIssue[] = [];
    const report = (field: string, message: string) => { issues.push({ field, message }); };
    const settings: VehicleSoundSettings = { version: SETTINGS_VERSION, preset: DEFAULT_PRESET };
    if (typeof input === 'string') input = { version: SETTINGS_VERSION, preset: input };
    if (!isRecord(input)) {
        report('', 'settings must be an object');
        return { settings, issues };
    }
    if (typeof input.version !== 'number') report('version', 'missing version, read as 1');
    else if (input.version > SETTINGS_VERSION) report('version', `version ${input.version} is newer than ${SETTINGS_VERSION}; unknown fields are ignored`);
    if (typeof input.preset === 'string' && has(PRESETS, input.preset)) settings.preset = input.preset as VehicleSoundPreset;
    else report('preset', `unknown preset, using ${DEFAULT_PRESET}`);

    if (input.overrides === undefined) return { settings, issues };
    if (!isRecord(input.overrides)) {
        report('overrides', 'overrides must be an object');
        return { settings, issues };
    }
    const overrides: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input.overrides)) {
        const field = `overrides.${key}`;
        if (has(OVERRIDE_LIMITS, key)) {
            if (typeof value !== 'number' || !Number.isFinite(value)) { report(field, 'must be a finite number'); continue; }
            const [lo, hi] = OVERRIDE_LIMITS[key as keyof typeof OVERRIDE_LIMITS];
            const rounded = INTEGERS.has(key) ? Math.round(value) : value;
            const clamped = Math.min(hi, Math.max(lo, rounded));
            if (clamped !== value) report(field, `changed to ${clamped}`);
            overrides[key] = clamped;
        } else if (key === 'layout') {
            if (LAYOUTS.includes(value as CylinderLayout)) overrides[key] = value;
            else report(field, 'unknown layout');
        } else if (key === 'airBrakes' || key === 'reverseBeep') {
            if (typeof value === 'boolean') overrides[key] = value;
            else report(field, 'must be true or false');
        } else report(field, 'unknown field');
    }
    if (Object.keys(overrides).length > 0) settings.overrides = overrides;
    return { settings, issues };
};

/** Settings (trusted or not) to synthesis parameters. Never throws. */
export const resolveVehicleSound = (input: unknown): VehicleSoundParams => {
    const { settings } = parseVehicleSoundSettings(input);
    const base: PresetDefinition = PRESETS[settings.preset];
    const o = settings.overrides ?? {};
    const size = o.size ?? 1, pitch = o.pitch ?? 1, brightness = o.brightness ?? 1;

    const idleRpm = o.idleRpm ?? base.powertrain.idleRpm;
    const powertrain = {
        gears: 1, gearStep: 0, shiftAt: 0.95, shiftTime: 0.2, spoolUp: 0.09, spoolDown: 0.16, slip: 0, hold: 0,
        ...base.powertrain,
        idleRpm,
        redlineRpm: Math.max(o.redlineRpm ?? base.powertrain.redlineRpm, idleRpm * 1.2 + 1),
        topSpeed: o.topSpeed ?? base.powertrain.topSpeed,
    };
    if (o.gears && powertrain.kind === 'geared') powertrain.gears = o.gears;
    const params: VehicleSoundParams = { preset: settings.preset, level: base.level * (o.gain ?? 1), powertrain };

    if (base.combustion) {
        const engine = { ...ENGINE, ...base.combustion };
        const layout = o.layout ?? base.layout ?? 'inline';
        params.combustion = {
            ...engine,
            // A V-twin always has two cylinders, whatever the count says.
            ...firingPattern(o.cylinders ?? base.cylinders ?? 4, layout),
            pitch,
            pulseMs: engine.pulseMs * size,
            pipeHz: engine.pipeHz / size,
            formantHz: engine.formantHz / size,
            intakeHz: engine.intakeHz / size,
            clatterHz: engine.clatterHz / Math.sqrt(size),
            bassHz: engine.bassHz / Math.sqrt(size),
            dark: engine.dark * brightness / Math.sqrt(size),
            bright: engine.bright * brightness / Math.sqrt(size),
            roughness: engine.roughness * (o.roughness ?? 1),
            unevenness: engine.unevenness * (o.roughness ?? 1),
            pops: engine.pops * (o.pops ?? 1),
        };
        // `pops: 1` on an engine without pops of its own asks for a normal amount.
        if (o.pops && engine.pops === 0) params.combustion.pops = o.pops * 0.7;
        const turbo = o.turbo ?? base.turbo?.amount ?? 0;
        if (turbo > 0) params.turbo = { hz: 4200, lag: 0.35, blowOff: 1, ...base.turbo, amount: turbo };
    }
    const whine = (base.tones?.amount ?? 1) * (o.whine ?? 1);
    if (base.tones && whine > 0) params.tones = { list: base.tones.list, amount: whine, pitch, fullRpm: powertrain.redlineRpm };
    if (base.propeller) params.propeller = { ...base.propeller, blades: o.blades ?? base.propeller.blades, size, pitch };
    if (base.rotor) params.rotor = { ...base.rotor, blades: o.blades ?? base.rotor.blades, turbine: base.rotor.turbine * (o.whine ?? 1), size, pitch, fullRpm: powertrain.redlineRpm };
    if (base.jet) params.jet = { ...base.jet, fan: base.jet.fan * (o.whine ?? 1), hiss: base.jet.hiss * brightness, size, pitch };
    if (base.water) params.water = { ...base.water, size };
    if (base.space) params.space = { ...base.space, shimmer: base.space.shimmer * brightness, size, pitch };
    // Whatever rolls on tyres can also slide on them; heavier vehicles squeal lower.
    if (base.air?.tyres) params.skid = { amount: 1, hz: 880, ...base.skid };
    if (params.skid) params.skid.hz /= Math.sqrt(size);
    params.air = {
        wind: 0, tyres: 0, dullHz: 0, ...base.air,
        airBrakes: o.airBrakes === false ? 0 : base.air?.airBrakes || Number(o.airBrakes ?? 0),
        reverseBeep: o.reverseBeep ?? base.air?.reverseBeep ?? false,
    };
    return params;
};
