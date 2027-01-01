/* The original `engine-sound-processor` and drivetrain, as existing hosts use them. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DrivetrainAudioModel, cityInline4, muscleV8, tinyInline2 } from 'engine-sound-generator';
import { distance, fingerprint, loadWorklet, orderShares, powerSpectrum, rms, seededRandom } from '../tools/analysis.mjs';

const SR = 48000, file = new URL('../dist/engine_sound_generator/engine_sound_generator_worklet.js', import.meta.url);
const create = (preset) => {
   const node = new (loadWorklet(file, SR, seededRandom(1))['engine-sound-processor'])({ processorOptions: { cylinders: 4 } });
   node.port.onmessage({ data: preset });
   return node;
};
const render = (preset, rpm, throttle, seconds = 1) => {
   const node = create(preset), n = Math.round(seconds * SR / 128) * 128, x = new Float32Array(n), o = [0, 1, 2].map(() => [new Float32Array(128)]);
   for (let i = 0; i < n; i += 128) {
      node.process([], o, { rpm: [rpm], throttle: [throttle] });
      for (let k = 0; k < 128; k++) x[i + k] = o[0][0][k] * preset.intake + o[1][0][k] * preset.engineBlock + o[2][0][k] * preset.outlet;
   }
   return x.subarray(SR / 4);
};

describe('original engine processor', () => {
   it('gives each preset its own cylinder count', () => {
      assert.deepEqual([tinyInline2, cityInline4, muscleV8].map((p) => create(p).cylinders.length), [2, 4, 8]);
   });
   it('fires an inline-4 on order 2, twice per turn', () => {
      const shares = orderShares(powerSpectrum(render(cityInline4, 3000, 1, 1.5), SR), 3000, 8);
      assert.ok(shares[1.5] < 0.05 && shares[2] + shares[4] > 0.6, JSON.stringify(shares));
   });
   it('stays bounded at any cylinder count', () => {
      for (const cylinders of [1, 3, 6, 10, 12, 16]) {
         const x = render({ ...muscleV8, cylinders, exhaustClosedReflectionFactor: 0.88, action: 0.06 }, 3000, 1, 2);
         assert.ok(x.every((v) => Math.abs(v) < 6), `${cylinders} cylinders`);
      }
   });
   it('answers to the throttle', () => {
      assert.ok(rms(render(cityInline4, 3000, 1)) > 1.3 * rms(render(cityInline4, 3000, 0)));
   });
   it('makes the presets distinct', () => {
      const [a, b, c] = [tinyInline2, cityInline4, muscleV8].map((p) => fingerprint(powerSpectrum(render(p, 3000, 1), SR)));
      assert.ok(distance(a, b) > 4 && distance(b, c) > 4 && distance(a, c) > 4, [distance(a, b), distance(b, c), distance(a, c)].join(' '));
   });
   it('keeps its engine running on a volume message and its other settings on a partial one', () => {
      const node = create(muscleV8), engine = node.cylinders;
      node.port.onmessage({ data: { master: 0.2, intake: 0.5 } });
      assert.equal(node.cylinders, engine);
      node.port.onmessage({ data: { action: 0.2 } });
      assert.equal(node.cylinders.length, 8);
   });
});

describe('original drivetrain', () => {
   const run = (speedAt, seconds, throttle = 1) => {
      const model = new DrivetrainAudioModel(), trace = [];
      for (let t = 0; t < seconds; t += 1 / 60) trace.push({ ...model.update({ speedMps: speedAt(t), throttle, braking: false, airborne: false }, 1 / 60) });
      return trace;
   };
   it('idles at standstill', () => assert.equal(run(() => 0, 1, 0).at(-1).rpm, 750));
   it('revs up with speed and drops at each upshift', () => {
      const trace = run((t) => t * 4, 14), shifts = trace.filter((s, i) => i && s.gear > trace[i - 1].gear).length;
      assert.ok(Math.max(...trace.map((s) => s.rpm)) > 5000);
      assert.ok(shifts >= 3);
      assert.ok(trace.some((s, i) => i > 20 && s.rpm < trace[i - 20].rpm - 500));
   });
   it('holds one gear at a constant speed', () => {
      for (let speed = 1; speed < 60; speed++) {
         const settled = run(() => speed, 3, 0.5).slice(60);
         assert.equal(new Set(settled.map((s) => s.gear)).size, 1, `${speed} m/s`);
      }
   });
});
