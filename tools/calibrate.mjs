/**
 * Prints the `level` each preset needs so that all are equally loud at full
 * power, and how far below that idle and half throttle sit.
 * Usage: node tools/calibrate.mjs [--write]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { VehicleVoice, DEFAULT_CONTROLS } from '../src/engine_sound_generator/vehicle_sound_core.js';
import { VEHICLE_SOUND_PRESETS, resolveVehicleSound } from '../src/engine_sound_generator/vehicle_settings.ts';
import { loudness, peak, SR } from './analysis.mjs';
const TARGET = -17, file = new URL('../src/engine_sound_generator/vehicle_settings.ts', import.meta.url);
let source = readFileSync(file, 'utf8');
/** The raw voice, before the limiter. */
const raw = (params, controls, skip, seconds = 1.4) => {
   const voice = new VehicleVoice(params, { sampleRate: SR }), n = Math.round((skip + seconds) * SR / 64), out = new Float32Array(n * 64);
   for (let i = 0; i < n; i++) voice.render(out, i * 64, 64, { ...DEFAULT_CONTROLS, ...controls });
   return out.subarray(Math.round(skip * SR));
};
for (const { id } of VEHICLE_SOUND_PRESETS) {
   const params = resolveVehicleSound(id), top = params.powertrain.topSpeed, old = params.level;
   const flying = params.propeller || params.rotor || params.jet ? 1 : 0;
   const full = raw(params, { throttle: 1, speed: top * 0.75, airborne: flying }, 6), level = old * Math.min(10 ** ((TARGET - loudness(full, SR)) / 20), 0.85 / peak(full));
   const rel = (x) => (loudness(x, SR) - loudness(full, SR)).toFixed(1).padStart(6);
   const idle = raw(params, {}, 0.5), mid = raw(params, { throttle: 0.5, speed: top * 0.4, airborne: flying }, 6), off = raw(params, { throttle: 0, speed: top * 0.7, airborne: flying }, 5);
   console.log(id.padEnd(16), `level ${level.toFixed(2).padStart(5)}  peak before limiter ${(peak(full) * level / old).toFixed(2)}  idle ${rel(idle)} (pk ${(peak(idle) * level / old).toFixed(2)})  half ${rel(mid)}  lift-off ${rel(off)} dB`);
   source = source.replace(new RegExp(`(\\n    ${id}: \\{\\n[^\\n]*level: )[\\d.]+`), `$1${level.toFixed(2)}`);
}
if (process.argv.includes('--write')) writeFileSync(file, source);
