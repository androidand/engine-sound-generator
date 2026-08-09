/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 * 
 * Derived from Antonio-R1/engine-sound-generator.
 * Copyright (c) 2021-2022 Antonio-R1.
 * Licensed under the MIT License.
 */

/**
 * Engine preset mappings for BrickNow vehicle types.
 * 
 * Maps vehicle categories to engine sound presets from engine-sound-generator.
 * Each preset defines the character of the engine sound.
 */

import {
    cityInline4,
    tinyInline2,
    muscleV8,
    type EnginePreset,
} from 'engine-sound-generator/drivetrain';

/**
 * Vehicle types in BrickNow Test Drive.
 * Each type maps to a characteristic engine sound.
 */
export enum VehicleType {
    /** Small city cars (Smart Car, Mini Cooper, Fiat 500) */
    SmallCar = 'small-car',
    
    /** Standard cars (Ford Focus, VW Golf, Toyota Corolla) */
    StandardCar = 'standard-car',
    
    /** Muscle/sports cars (Dodge Challenger, Ford Mustang, Chevrolet Camaro) */
    MuscleCar = 'muscle-car',
    
    /** Trucks and buses (heavy, low-RPM engines) */
    Truck = 'truck',
    
    /** High-performance sports cars (Porsche 911, Lamborghini) */
    SportsCar = 'sports-car',
    
    /** Off-road vehicles (Jeep, Land Rover) */
    OffRoad = 'off-road',
    
    /** Go-karts and small motorcycles */
    Kart = 'kart',
}

/**
 * Extended preset type with vehicle-specific tuning.
 * Extends the base EnginePreset with BrickNow-specific fields.
 */
export interface VehicleEnginePreset extends EnginePreset {
    /** Vehicle type this preset is designed for */
    vehicleType: VehicleType;
    
    /** Human-readable name for the preset */
    displayName: string;
    
    /** Description of the engine character */
    description: string;
}

/**
 * Default preset mappings for each vehicle type.
 * 
 * These presets are tuned for LEGO vehicle proportions and the Test Drive experience.
 * They can be overridden per-vehicle in the editor.
 */
export const defaultPresetMap: Record<VehicleType, VehicleEnginePreset> = {
    [VehicleType.SmallCar]: {
        ...tinyInline2,
        vehicleType: VehicleType.SmallCar,
        displayName: 'Tiny Inline-2',
        description: 'Buzzy, high-RPM two-cylinder engine. Perfect for small city cars.',
    },
    [VehicleType.StandardCar]: {
        ...cityInline4,
        vehicleType: VehicleType.StandardCar,
        displayName: 'City Inline-4',
        description: 'Smooth, balanced four-cylinder engine. The default car sound.',
    },
    [VehicleType.MuscleCar]: {
        ...muscleV8,
        vehicleType: VehicleType.MuscleCar,
        displayName: 'Muscle V8',
        description: 'Throaty, low-RPM V8 engine. Big and rumbling.',
    },
    [VehicleType.Truck]: {
        // Reuse muscle V8 but with lower idle and different gear ratios
        ...muscleV8,
        idleRpm: 550,
        redline: 5500,
        gearRatios: [4.0, 2.5, 1.8, 1.3, 1.0, 0.8],
        finalDrive: 4.1,
        wheelRadius: 0.35,
        vehicleType: VehicleType.Truck,
        displayName: 'Truck V8',
        description: 'Heavy, low-RPM truck engine. Slow to rev but powerful.',
    },
    [VehicleType.SportsCar]: {
        // High-revving inline-6 character (tuned inline-4 as approximation)
        ...cityInline4,
        cylinders: 6,
        idleRpm: 800,
        redline: 8000,
        gearRatios: [3.5, 2.3, 1.7, 1.3, 1.0, 0.8],
        finalDrive: 3.9,
        ignitionTime: 0.012,
        vehicleType: VehicleType.SportsCar,
        displayName: 'Sport Inline-6',
        description: 'High-revving, smooth inline-six engine. Crisp and responsive.',
    },
    [VehicleType.OffRoad]: {
        // Low-RPM V8 with aggressive gearing
        ...muscleV8,
        idleRpm: 600,
        redline: 5000,
        gearRatios: [4.5, 3.0, 2.0, 1.5, 1.2, 1.0],
        finalDrive: 4.5,
        wheelRadius: 0.38,
        vehicleType: VehicleType.OffRoad,
        displayName: 'Off-Road V8',
        description: 'Low-RPM, high-torque engine for off-road crawling.',
    },
    [VehicleType.Kart]: {
        // Very high idle, buzzy, minimal muffling
        ...tinyInline2,
        cylinders: 1,
        idleRpm: 1200,
        redline: 9000,
        gearRatios: [3.0], // Single speed
        finalDrive: 3.0,
        wheelRadius: 0.15,
        action: 0.05, // Less muffling = more aggressive sound
        vehicleType: VehicleType.Kart,
        displayName: 'Kart Single-Cylinder',
        description: 'High-pitched, buzzy single-cylinder engine. Fast and reactive.',
    },
};

/**
 * Get the engine preset for a given vehicle type.
 * 
 * @param vehicleType - The type of vehicle
 * @returns The engine preset configuration
 */
export function getEnginePresetForVehicle(vehicleType: VehicleType): VehicleEnginePreset {
    return defaultPresetMap[vehicleType];
}

/**
 * Get all available vehicle types and their preset names.
 * Useful for UI dropdowns in the vehicle editor.
 */
export function getAllVehiclePresets(): { type: VehicleType; name: string }[] {
    return Object.values(VehicleType).map(type => ({
        type,
        name: defaultPresetMap[type].displayName,
    }));
}
