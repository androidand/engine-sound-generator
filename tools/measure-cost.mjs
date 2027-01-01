/**
 * Render cost per voice as a share of one core, for the shipped worklet bundle.
 * Each case runs in its own process, as in a browser where one page plays one
 * vehicle, and reports the best of many 0.1 s stretches so that other load on
 * the machine counts as little as possible.
 * Usage: node tools/measure-cost.mjs [worklet.js]
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadWorklet, SR } from './analysis.mjs';
import { VEHICLE_SOUND_PRESETS, resolveVehicleSound } from '../dist/engine_sound_generator/vehicle_settings.js';

const self = fileURLToPath(import.meta.url), bundle = process.argv[3] ?? process.argv[2] ?? fileURLToPath(new URL('../dist/engine_sound_generator/engine_sound_generator_worklet.js', import.meta.url));
const best = (step) => {
   const blocks = Math.round(SR * 0.1 / 128), deadline = performance.now() + 1500;
   let min = Infinity;
   while (performance.now() < deadline) {
      const t = performance.now();
      for (let i = 0; i < blocks; i++) step();
      min = Math.min(min, performance.now() - t);
   }
   return (min / (blocks * 128 / SR * 1000) * 100).toFixed(2);
};
if (process.argv[2]?.startsWith('case:')) {
   const [, kind, name] = process.argv[2].split(':'), processors = loadWorklet(bundle, SR, null);
   if (kind === 'legacy') {
      const node = new processors['engine-sound-processor']({ processorOptions: { cylinders: Number(name) } }), out = [0, 1, 2].map(() => [new Float32Array(128)]);
      const p = { rpm: new Float32Array([4000]), throttle: new Float32Array([1]) };
      console.log(best(() => node.process([], out, p)));
   } else {
      const Processor = processors['vehicle-sound-processor'], params = resolveVehicleSound(name), out = [[new Float32Array(128)]];
      const node = new Processor({ processorOptions: { params, seed: 1, lite: kind === 'lite' } });
      const c = { throttle: 1, speed: params.powertrain.topSpeed * 0.6, airborne: params.propeller || params.rotor || params.jet ? 1 : 0 };
      const values = Object.fromEntries(Processor.parameterDescriptors.map(({ name: key, defaultValue }) => [key, new Float32Array([c[key] ?? defaultValue])]));
      console.log(best(() => node.process([], out, values)));
   }
} else {
   const run = (key) => execFileSync(process.execPath, [self, `case:${key}`, bundle], { encoding: 'utf8' }).trim();
   console.log('| Voice | full | traffic |\n|---|---|---|');
   if (!process.argv[2]) for (const id of ['inline4', 'v12', 'raceCar', 'propPlane', 'helicopter', 'jet', 'speedboat', 'spaceship']) console.log(`| ${id} | ${run(`full:${id}`)}% | ${run(`lite:${id}`)}% |`);
   for (const n of [4, 8, 12]) console.log(`| original engine, ${n} cylinders | ${run(`legacy:${n}`)}% | |`);
}
