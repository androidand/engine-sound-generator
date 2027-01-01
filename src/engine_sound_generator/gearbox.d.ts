/** What a gearbox has to know; `resolveVehicleSound(settings).powertrain` fits. */
export type GearboxSettings = { gears: number; topSpeed: number; shiftTime: number; gearStep?: number; shiftAt?: number };

/** Speed at the top of every gear. */
export declare const gearTops: (settings: GearboxSettings) => number[];

/** The automatic gearbox of the sound voices, for a game that shows the gear or drives by it. */
export declare class Gearbox {
    constructor(settings: GearboxSettings);
    readonly tops: readonly number[];
    /** 1-based. */
    gear: number;
    /** The clutch is open. */
    readonly shifting: boolean;
    /** Share of the redline that the wheels turn the engine at, in a gear. */
    share(speed: number, gear?: number): number;
    /** The gear it has that comes closest. */
    nearest(gear: number): number;
    /** Puts it in a gear. */
    shift(gear: number): void;
    /** Lets time pass, for a host that shifts by itself. */
    wait(dt: number): void;
    /** Call at a steady pace. Returns how many gears it went up, negative for down. */
    step(speed: number, throttle: number, dt: number): number;
}
