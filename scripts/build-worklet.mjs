/**
 * Builds the worklet as one file without imports, because consumers load it as
 * raw text or by URL. It holds both processors: the original
 * `engine-sound-processor` and `vehicle-sound-processor`.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (name) => readFileSync(new URL(`src/engine_sound_generator/${name}`, root), 'utf8');
const strip = (name, imports) => {
   const source = read(name).replace(imports, '');
   const stripped = source.replace(/^export \{[^}]*\};\n/m, '');
   if (stripped === source || /^(import|export) /m.test(stripped)) throw new Error(`${name} must have exactly one export line and no other imports`);
   return stripped;
};
const stripped = `${strip('gearbox.js', '')}\n${strip('vehicle_sound_core.js', "import { Gearbox } from './gearbox.js';\n")}`;

// The core and its processor get their own scope: both sources define helpers freely.
const vehicles = `(() => {\n${stripped}\n${read('vehicle_sound_processor.js')}})();\n`;
const bundle = `${read('engine_sound_generator_worklet.js')}\n;${vehicles}`;
new Function(bundle); // fail the build on a syntax error, not in the browser
mkdirSync(new URL('dist/engine_sound_generator/', root), { recursive: true });
// The copy in the root of dist predates the package exports and is kept for old links.
for (const target of ['dist/engine_sound_generator/engine_sound_generator_worklet.js', 'dist/engine_sound_generator_worklet.js']) writeFileSync(new URL(target, root), bundle);
// Only the vehicle sounds, for hosts that do not use the original engine.
writeFileSync(new URL('dist/engine_sound_generator/vehicle_sound_worklet.js', root), vehicles);
// Plain JavaScript with its own types: the compiler leaves both alone.
for (const name of ['gearbox.js', 'gearbox.d.ts']) copyFileSync(new URL(`src/engine_sound_generator/${name}`, root), new URL(`dist/engine_sound_generator/${name}`, root));
