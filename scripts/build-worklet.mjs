/**
 * Builds the worklet as one file without imports, because consumers load it as
 * raw text or by URL. It holds both processors: the original
 * `engine-sound-processor` and `vehicle-sound-processor`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (name) => readFileSync(new URL(`src/engine_sound_generator/${name}`, root), 'utf8');
const core = read('vehicle_sound_core.js');
const stripped = core.replace(/^export \{[^}]*\};\n/m, '');
if (stripped === core || /^(import|export) /m.test(stripped)) throw new Error('vehicle_sound_core.js must have exactly one export line and no imports');

// The core and its processor get their own scope: both sources define helpers freely.
const vehicles = `(() => {\n${stripped}\n${read('vehicle_sound_processor.js')}})();\n`;
const bundle = `${read('engine_sound_generator_worklet.js')}\n;${vehicles}`;
new Function(bundle); // fail the build on a syntax error, not in the browser
mkdirSync(new URL('dist/engine_sound_generator/', root), { recursive: true });
// The copy in the root of dist predates the package exports and is kept for old links.
for (const target of ['dist/engine_sound_generator/engine_sound_generator_worklet.js', 'dist/engine_sound_generator_worklet.js']) writeFileSync(new URL(target, root), bundle);
// Only the vehicle sounds, for hosts that do not use the original engine.
writeFileSync(new URL('dist/engine_sound_generator/vehicle_sound_worklet.js', root), vehicles);
