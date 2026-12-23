/** Renders the pre-existing `engine-sound-processor` the way the host app drives it. Usage: node tools/measure-legacy.mjs <worklet.js> */
import { loadWorklet, seededRandom, powerSpectrum, orderShares, rms, peak, db, centroid, fingerprint, distance } from './analysis.mjs';
import { cityInline4, tinyInline2, muscleV8 } from '../dist/engine_sound_generator/drivetrain.js';
const SR = 48000, file = process.argv[2] ?? 'dist/engine_sound_generator/engine_sound_generator_worklet.js';
export const renderLegacy = (preset, { rpm = 3000, throttle = 1, seconds = 1.5 } = {}) => {
   const P = loadWorklet(file, SR, seededRandom(1))['engine-sound-processor'];
   const node = new P({ processorOptions: { cylinders: 4, mufflerElementsLength: [10, 15, 20, 25] } });
   node.port.onmessage({ data: preset });
   const n = Math.round(seconds * SR / 128) * 128, out = new Float32Array(n);
   const o = [[new Float32Array(128)], [new Float32Array(128)], [new Float32Array(128)]];
      for (let i = 0; i < n; i += 128) {
      node.process([], o, { rpm: [rpm], throttle: [throttle] });
      for (let k = 0; k < 128; k++) out[i + k] = o[0][0][k] * preset.intake + o[1][0][k] * preset.engineBlock + o[2][0][k] * preset.outlet;
   }
   return { x: out.subarray(SR / 2), cylinders: node.cylinders.length };
};
const presets = { tinyInline2, cityInline4, muscleV8, flat12: { ...muscleV8, cylinders: 12, intakeWaveguideLength: 90, exhaustWaveguideLength: 105, extractorWaveguideLength: 80 } };
const prints = {};
for (const [name, preset] of Object.entries(presets)) {
   for (const rpm of [900, 3000, 6000]) {
      const { x, cylinders } = renderLegacy(preset, { rpm });
      const s = powerSpectrum(x, SR), o = orderShares(s, rpm);
      const top = Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}:${(v * 100).toFixed(0)}%`).join(' ');
      const idle = renderLegacy(preset, { rpm, throttle: 0 });
      console.log(name.padEnd(12), rpm, `cyl=${cylinders}`, `rms=${db(rms(x)).toFixed(1)}dB peak=${peak(x).toFixed(1)}`, `centroid=${centroid(s).toFixed(0)}Hz`, `orders ${top}`,
         `throttle 0→1: ${(db(rms(x)) - db(rms(idle.x))).toFixed(2)}dB, spectrum Δ${distance(fingerprint(s), fingerprint(powerSpectrum(idle.x, SR))).toFixed(2)}dB`);
      (prints[rpm] ??= {})[name] = fingerprint(s);
   }
}
for (const rpm in prints) console.log(rpm, 'distance to cityInline4:', Object.entries(prints[rpm]).map(([k, v]) => `${k}=${distance(v, prints[rpm].cityInline4).toFixed(1)}dB`).join(' '));
