/**
 * Measures every preset offline and prints Markdown tables.
 * Usage: node tools/measure.mjs [spectra|distances]   (default: all)
 */
import { render } from './render.mjs';
import { powerSpectrum, orderShares, centroid, fingerprint, distance, modulation, loudness, peak, SR } from './analysis.mjs';
import { VEHICLE_SOUND_PRESETS, resolveVehicleSound } from '../dist/engine_sound_generator/vehicle_settings.js';
const want = process.argv[2], ids = VEHICLE_SOUND_PRESETS.map(({ id }) => id);
const drive = (id, throttle, share) => { const p = resolveVehicleSound(id); return { throttle, speed: p.powertrain.topSpeed * share, airborne: p.propeller || p.rotor || p.jet ? 1 : 0 }; };
const full = Object.fromEntries(ids.map((id) => [id, render(id, drive(id, 1, 0.6), { seconds: 2, skip: 4 })]));

if (!want || want === 'spectra') {
   console.log('| Preset | rpm | strongest crank orders | centroid | flutter | loudness | peak | closed vs open throttle, same rpm |\n|---|---|---|---|---|---|---|---|');
   for (const id of ids) {
      const { x, states } = full[id], rpm = states.at(-1).rpm, s = powerSpectrum(x, SR);
      const orders = Object.entries(orderShares(s, rpm, 24)).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} (${(v * 100).toFixed(0)}%)`).join(', ');
      const shut = render(id, { ...drive(id, 0, 0.6), rpm }, { seconds: 2, skip: 1 }).x, open = render(id, { ...drive(id, 1, 0.6), rpm }, { seconds: 2, skip: 1 }).x;
      console.log(`| ${id} | ${rpm.toFixed(0)} | ${orders} | ${centroid(s).toFixed(0)} Hz | ${modulation(x, SR).toFixed(2)} | ${loudness(x, SR).toFixed(1)} dB | ${peak(x).toFixed(2)} | ${(loudness(open, SR) - loudness(shut, SR)).toFixed(1)} dB louder, spectrum ${distance(fingerprint(powerSpectrum(open, SR)), fingerprint(powerSpectrum(shut, SR))).toFixed(1)} dB |`);
   }
}
if (!want || want === 'distances') {
   const prints = ids.map((id) => fingerprint(powerSpectrum(full[id].x, SR)));
   console.log('\nNearest neighbour by third-octave fingerprint (RMS dB):');
   ids.forEach((id, i) => {
      const near = ids.map((other, k) => [other, distance(prints[i], prints[k])]).filter(([other]) => other !== id).sort((a, b) => a[1] - b[1]);
      console.log(`${id.padEnd(16)} ${near.slice(0, 3).map(([o, d]) => `${o} ${d.toFixed(1)}`).join('  ')}`);
   });
}
