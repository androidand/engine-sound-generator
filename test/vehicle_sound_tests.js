/*
 * Offline tests of the vehicle sounds. Everything is rendered with fixed seeds,
 * so a failure is a change in the code and never bad luck.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_SOUND_PRESETS, resolveVehicleSound } from 'engine-sound-generator/vehicle-settings';
import { VehicleSoundEngine } from '../src/engine_sound_generator/vehicle_sound_core.js';
import { render, SAMPLE_RATE as SR } from '../tools/render.mjs';
import { bandPower, centroid, distance, fingerprint, loadWorklet, loudness, orderShares, peak, powerSpectrum, rms } from '../tools/analysis.mjs';

const ids = VEHICLE_SOUND_PRESETS.map(({ id }) => id);
const params = (id) => resolveVehicleSound(id);
const flies = (id) => { const p = params(id); return p.propeller || p.rotor || p.jet ? 1 : 0; };
const drive = (id, throttle, share) => ({ throttle, speed: params(id).powertrain.topSpeed * share, airborne: flies(id) });
/** Same vehicle without the parts that are random or meant to be sudden. */
const steady = (id) => ({ version: 1, preset: id, overrides: { roughness: 0, pops: 0, turbo: 0 } });
const spectrum = (x) => powerSpectrum(x, SR);
const jump = (x) => { let m = 0; for (let i = 2; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2])); return m; };

/** The frequency that should carry the pitch, in turns of the shaft. */
const pitchOrder = (id) => {
   const p = params(id);
   if (p.propeller) return p.propeller.blades;
   if (p.rotor) return p.rotor.blades * 3;
   if (p.jet) return p.jet.fanBlades;
   if (p.space) return 0.5;
   if (p.tones && !p.combustion) return 8;
   // A two-stroke fires once per turn, a four-stroke every other turn.
   return id === 'motorcycleVTwin' ? 1 : p.combustion.times.length / (p.combustion.strokes === 2 ? 1 : 2);
};

describe('every vehicle sound', () => {
   for (const id of ids) {
      it(`${id}: pitch follows rpm`, () => {
         const { idleRpm, redlineRpm } = params(id).powertrain;
         for (const share of [0.45, 0.9]) {
            const rpm = idleRpm + (redlineRpm - idleRpm) * share;
            const hz = pitchOrder(id) * rpm / 60;
            const s = powerSpectrum(render(steady(id), { ...drive(id, 1, 0.5), rpm }, { seconds: 2.8, skip: 1 }).x, SR, 65536);
            const width = Math.max(3 * s.hz, hz * 0.012);
            const on = bandPower(s, hz - width, hz + width);
            const beside = (bandPower(s, hz - 3 * width, hz - width) + bandPower(s, hz + width, hz + 3 * width)) / 2;
            assert.ok(on > 2.5 * beside, `${hz.toFixed(0)} Hz at ${rpm.toFixed(0)} rpm stands out ${(on / beside).toFixed(1)}x`);
         }
      });

      it(`${id}: stays finite, below full scale and at a common loudness`, () => {
         for (const [throttle, share] of [[0, 0], [0.5, 0.3], [1, 1], [0, 0.9]]) {
            const { x, engine } = render(id, drive(id, throttle, share), { seconds: 1, skip: 2 });
            assert.equal(engine.faults, 0);
            assert.ok(x.every(Number.isFinite));
            assert.ok(peak(x) < 0.985, `peak ${peak(x)}`);
         }
         const level = loudness(render(id, drive(id, 1, 0.75), { seconds: 1, skip: 5 }).x, SR);
         assert.ok(level > -23 && level < -14, `loudness ${level.toFixed(1)} dB`);
      });

      it(`${id}: no clicks on sudden controls, new settings, mute and stop`, () => {
         const low = drive(id, 0.2, 0.3), high = drive(id, 1, 0.6);
         const normal = Math.max(...[low, high].map((c) => jump(render(steady(id), c, { seconds: 1.5, skip: 3 }).x)));
         const changing = render(steady(id), (t) => ({ ...(Math.floor(t / 0.5) % 2 ? high : low), gain: t > 2.2 && t < 2.6 ? 0 : 1 }), {
            seconds: 4, skip: 3,
            onBlock: (engine, t) => {
               if (Math.abs(t - 3) < 0.0013) engine.setParams(resolveVehicleSound({ version: 1, preset: id, overrides: { size: 1.3, roughness: 0, pops: 0, turbo: 0 } }));
               if (Math.abs(t - 3.6) < 0.0013) engine.stop();
            },
         });
         assert.ok(jump(changing.x) < 2.2 * normal + 0.01, `largest step ${jump(changing.x).toFixed(4)}, steady ${normal.toFixed(4)}`);
         assert.ok(changing.engine.done);
         assert.equal(peak(changing.x.subarray(-SR / 10)), 0);
      });
   }

   it('are all measurably different from each other', () => {
      const prints = ids.map((id) => fingerprint(spectrum(render(id, drive(id, 1, 0.6), { seconds: 1.5, skip: 4 }).x)));
      for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
         const d = distance(prints[a], prints[b]);
         assert.ok(d > 4, `${ids[a]} and ${ids[b]} differ by only ${d.toFixed(1)} dB`);
      }
   });

   it('give a truck deep bass and growl, without hiss', () => {
      for (const share of [0.45, 0.72]) {
         const s = spectrum(render({ version: 1, preset: 'truck', overrides: { turbo: 0 } }, drive('truck', 1, share), { seconds: 2, skip: 3 }).x);
         assert.ok(10 * Math.log10(bandPower(s, 20, 60) / bandPower(s, 20, 20000)) > -9, 'nothing below 60 Hz');
         const all = bandPower(s, 20, 20000), part = (lo, hi) => 10 * Math.log10(bandPower(s, lo, hi) / all);
         assert.ok(part(20, 120) > -6, `bass ${part(20, 120).toFixed(1)} dB`);
         assert.ok(part(250, 1000) > -11, `growl ${part(250, 1000).toFixed(1)} dB`);
         assert.ok(part(2000, 20000) < -20, `hiss ${part(2000, 20000).toFixed(1)} dB`);
      }
   });

   it('survive nonsense controls', () => {
      for (const id of ids) {
         const bad = [NaN, Infinity, -Infinity, -5, 1e30, undefined, 0];
         const { x, engine } = render(id, (t) => {
            const v = bad[Math.floor((t + 1) * 40) % bad.length];
            return { throttle: v, speed: v, rpm: v, load: v, airborne: v, climb: v, brake: v, doppler: v, gear: v, reverse: v, gain: 1 };
         }, { seconds: 1 });
         assert.ok(x.every(Number.isFinite) && peak(x) < 0.985, id);
         assert.equal(engine.faults, 0, id);
      }
   });

   it('render the same samples for the same seed, and others for another seed', () => {
      const run = (seed) => render('v8', drive('v8', 0.7, 0.4), { seconds: 0.5, seed }).x;
      assert.deepEqual(run(3), run(3));
      assert.notDeepEqual(run(3), run(4));
   });

   it('sound alike at 44.1 and 48 kHz', () => {
      for (const id of ['inline4', 'jet', 'helicopter', 'electric']) {
         // From 80 Hz: below that a band holds one rotor line, which may fall on either side of its edge.
         // Half speed keeps the electric tones clear of band edges too.
         const at = (sampleRate) => fingerprint(powerSpectrum(render(id, drive(id, 1, 0.5), { seconds: 2, skip: 4, sampleRate }).x, sampleRate)).slice(5);
         const [a, b] = [at(44100), at(48000)], heard = a.map((v, i) => i).filter((i) => Math.max(a[i], b[i]) > -40);
         assert.ok(distance(heard.map((i) => a[i]), heard.map((i) => b[i])) < 2, id);
      }
   });

   it('do not click while a settings slider is dragged, and end on the last value', () => {
      const at = (size) => ({ version: 1, preset: 'v8', overrides: { size, roughness: 0, pops: 0 } });
      const c = { throttle: 0.8, rpm: 3000 }, normal = Math.max(...[1, 1.5].map((size) => jump(render(at(size), c, { seconds: 1, skip: 1 }).x)));
      let n = 0;
      const { x, engine } = render(at(1), c, { seconds: 1.5, skip: 1, onBlock: (e, t) => { if (t > 0 && t < 0.8 && n++ % 6 === 0) e.setParams(resolveVehicleSound(at(1 + 0.5 * Math.min(1, t / 0.78)))); } });
      assert.ok(jump(x) < 1.3 * normal, `${jump(x)} against ${normal}`);
      assert.ok(Math.abs(engine.voice.params.combustion.pipeHz - resolveVehicleSound(at(1.5)).combustion.pipeHz) < 0.1);
   });

   it('switch vehicle at once while muted', () => {
      const engine = new VehicleSoundEngine(params('truck'), { sampleRate: SR }), out = new Float32Array(128);
      for (let i = 0; i < 50; i++) engine.process(out, { gain: 1 });
      engine.setParams(params('v8'));
      engine.setParams(params('jet')); // arrives during the crossfade
      for (let i = 0; i < 100; i++) engine.process(out, { gain: 0 });
      assert.deepEqual([engine.voice.params.preset, engine.old, engine.pending], ['jet', null, null]);
      engine.setParams(params('ship'));
      assert.deepEqual([engine.voice.params.preset, engine.old], ['ship', null]);
   });

   it('cost nothing while muted', () => {
      const engine = new VehicleSoundEngine(params('v8'), { sampleRate: SR });
      engine.process(new Float32Array(128), { gain: 0 });
      engine.voice.render = () => assert.fail('rendered while muted');
      assert.equal(engine.process(new Float32Array(128), { gain: 0 }), true);
   });
});

describe('combustion engines', () => {
   it('put their energy on multiples of half the cylinder count', () => {
      for (const [id, order] of [['inline4', 2], ['v6', 3], ['v12', 6], ['bus', 3], ['raceCar', 5]]) {
         const rpm = params(id).powertrain.redlineRpm * 0.6;
         const shares = orderShares(spectrum(render(steady(id), { throttle: 1, rpm }, { seconds: 2, skip: 1 }).x), rpm, order * 4);
         const held = shares[order] + shares[order * 2] + shares[order * 3] + shares[order * 4];
         assert.ok(held > 0.75, `${id}: multiples of order ${order} hold ${(held * 100).toFixed(0)}%`);
      }
   });

   it('beat at half the firing rate in a truck, whose manifolds take three cylinders each', () => {
      // As it cruises: at lower revs half the firing rate is too low to hear.
      const rpm = params('truck').powertrain.redlineRpm * 0.85;
      const s = orderShares(spectrum(render(steady('truck'), { throttle: 1, rpm }, { seconds: 2, skip: 1 }).x), rpm, 12);
      const between = s[1.5] + s[4.5] + s[7.5] + s[10.5], firing = s[3] + s[6] + s[9] + s[12];
      assert.ok(between > 0.2, `half rate holds ${(between * 100).toFixed(0)}%`);
      assert.ok(between + firing > 0.75, `together ${((between + firing) * 100).toFixed(0)}%`);
   });

   it('burble on half orders only with a cross-plane V8', () => {
      const halves = (overrides) => {
         const s = orderShares(spectrum(render({ version: 1, preset: 'v8', overrides: { roughness: 0, ...overrides } }, { throttle: 1, rpm: 2500 }, { seconds: 2, skip: 1 }).x), 2500, 8);
         return s[0.5] + s[1.5] + s[2.5] + s[3.5];
      };
      assert.ok(halves({}) > 0.1);
      assert.ok(halves({ layout: 'inline' }) < 0.001);
   });

   it('get louder and brighter with load at the same rpm', () => {
      for (const id of ids.filter((name) => params(name).combustion)) {
         const { idleRpm, redlineRpm } = params(id).powertrain, rpm = (idleRpm + redlineRpm) / 2;
         const at = (throttle) => render(steady(id), { throttle, rpm }, { seconds: 1.5, skip: 1 }).x;
         const shut = at(0), open = at(1);
         assert.ok(loudness(open, SR) - loudness(shut, SR) > 5, id);
         assert.ok(distance(fingerprint(spectrum(open)), fingerprint(spectrum(shut))) > 3, id);
      }
   });

   it('idle less evenly than they run', () => {
      const spread = (rpm, throttle) => {
         const { x } = render('v8', { rpm, throttle }, { seconds: 4, skip: 1 }), cycle = Math.round(120 / rpm * SR), levels = [];
         for (let i = 0; i + cycle < x.length; i += cycle) levels.push(rms(x.subarray(i, i + cycle)));
         const mean = levels.reduce((a, b) => a + b) / levels.length;
         return Math.sqrt(levels.reduce((s, v) => s + (v - mean) ** 2, 0) / levels.length) / mean;
      };
      assert.ok(spread(650, 0) > 1.5 * spread(4000, 1), `${spread(650, 0)} ${spread(4000, 1)}`);
   });

   it('do not alias at high rpm', () => {
      // 13500 rpm is 112.5 cycles a second: anything off that grid is an alias.
      const p = resolveVehicleSound({ version: 1, preset: 'sportBike', overrides: { roughness: 0, pops: 0 } });
      Object.assign(p.combustion, { rasp: 0, intake: 0, limiter: false });
      delete p.air;
      const { power, hz } = spectrum(render(null, { throttle: 1, rpm: 13500 }, { params: p, seconds: 3, skip: 1 }).x);
      let on = 0, off = 0;
      for (let i = 10; i < power.length; i++) {
         const beside = Math.abs(i * hz / 112.5 - Math.round(i * hz / 112.5)) * 112.5;
         if (beside > 4 * hz) off += power[i]; else on += power[i];
      }
      assert.ok(10 * Math.log10(off / on) < -45, `${(10 * Math.log10(off / on)).toFixed(0)} dB`);
   });
});

describe('powertrains', () => {
   it('shift up through the gears with an rpm drop each time, and never hunt', () => {
      const top = params('inline4').powertrain.topSpeed;
      const { states } = render('inline4', (t) => ({ throttle: 1, speed: Math.min(1, Math.max(0, t) / 10) * top }), { seconds: 11 });
      const shifts = states.filter((s, i) => i && s.gear !== states[i - 1].gear);
      assert.deepEqual(shifts.map((s) => s.gear), [2, 3, 4, 5]);
      for (const { t } of shifts) {
         const before = states.find((s) => s.t >= t - 0.01).rpm, after = states.find((s) => s.t >= t + 0.25).rpm;
         assert.ok(after < before - 400);
      }
      for (const speed of [6, 11, 17, 24, 33]) {
         const held = render('inline4', (t) => ({ throttle: Math.floor(t * 2) % 2, speed }), { seconds: 8, skip: 3 }).states;
         assert.ok(held.filter((s, i) => i && s.gear !== held[i - 1].gear).length <= 2, `hunts at ${speed} m/s`);
      }
   });

   it('take rpm and gear from the game, with a load dip on each shift', () => {
      const { states } = render('v12', (t) => ({ throttle: 1, rpm: t < 1 ? 7000 : 5000, gear: t < 1 ? 2 : 3 }), { seconds: 2 });
      assert.ok(Math.abs(states.find((s) => s.t > 0.9).rpm - 7000) < 20);
      assert.ok(Math.abs(states.at(-1).rpm - 5000) < 20);
      assert.ok(Math.min(...states.filter((s) => s.t > 1 && s.t < 1.2).map((s) => s.load)) < 0.3);
      assert.ok(states.at(-1).load > 0.95);
   });

   it('pull steadily at top speed, and hit the limiter only when nothing holds the revs back', () => {
      const unevenness = (preset, controls) => {
         const { x } = render(steady(preset), { throttle: 1, speed: params(preset).powertrain.topSpeed, ...controls }, { seconds: 1.5, skip: 6 });
         const n = Math.round(SR * 0.02), levels = Array.from({ length: Math.floor(x.length / n) }, (_, i) => rms(x.subarray(i * n, (i + 1) * n)));
         return Math.min(...levels) / Math.max(...levels);
      };
      for (const preset of ['inline4', 'v12', 'scooter']) assert.ok(unevenness(preset) > 0.6, `${preset} ${unevenness(preset)}`);
      assert.ok(unevenness('inline4', { airborne: 1 }) < 0.6, String(unevenness('inline4', { airborne: 1 })));
   });

   it('do not get stuck in a shift without a gearbox', () => {
      const { states } = render('scooter', (t) => ({ throttle: 1, speed: 5, ...(t < 0.5 ? { rpm: 5000, gear: t < 0.45 ? 1 : 2 } : { rpm: -1, gear: 0 }) }), { seconds: 2 });
      assert.ok(states.at(-1).load > 0.9, String(states.at(-1).load));
   });

   it('stay in a gear they have, whatever the game says', () => {
      const { topSpeed } = params('stockCar').powertrain;
      const { engine } = render('stockCar', (t) => ({ throttle: 1, speed: topSpeed * 0.6, ...(t < 1 ? { rpm: 6000, gear: 6 } : { rpm: -1, gear: 0 }) }), { seconds: 2 });
      assert.equal(engine.faults, 0);
   });

   it('follow the gear of the game, and work the revs out from the speed', () => {
      const { powertrain: p } = params('truck'), speed = p.topSpeed * 0.5;
      const at = (gear) => render('truck', { throttle: 1, speed, gear }, { seconds: 2 }).states.at(-1);
      assert.equal(at(10).gear, 10);
      const ratio = at(10).rpm / at(12).rpm;
      assert.ok(Math.abs(ratio - p.gearStep ** 2) < 0.15, String(ratio));
   });

   it('spool an airliner more slowly than a fighter, and both more slowly than a car revs', () => {
      const rise = (id) => {
         const { idleRpm, redlineRpm } = params(id).powertrain;
         return render(id, { throttle: 1, airborne: 1 }, { seconds: 8 }).states.find((s) => s.rpm > idleRpm + 0.7 * (redlineRpm - idleRpm)).t;
      };
      assert.ok(rise('airliner') > 1.8 * rise('jet'));
      assert.ok(rise('jet') > 2 * rise('inline4'));
   });

   it('rev a boat when its propeller leaves the water, and quieten the water', () => {
      const { states } = render('speedboat', (t) => ({ throttle: 0.8, speed: 14, airborne: t > 2 && t < 3 ? 1 : 0 }), { seconds: 4, skip: 2 });
      const rpm = (t) => states.find((s) => s.t >= t).rpm;
      assert.ok(rpm(2.9) > 1.15 * rpm(1.9));
      assert.ok(rpm(3.9) < rpm(2.9));
   });

   it('keep a flying helicopter at rotor speed without throttle', () => {
      const { redlineRpm } = params('helicopter').powertrain;
      const rpm = (airborne) => render('helicopter', { throttle: 0, airborne }, { seconds: 1, skip: 8 }).states.at(-1).rpm;
      assert.ok(rpm(1) > 0.85 * redlineRpm && rpm(0) < 0.5 * redlineRpm);
   });

   it('keep the driving state when the settings change', () => {
      const { states } = render('inline4', { throttle: 1, speed: 30 }, { seconds: 2, skip: 2, onBlock: (e, t) => { if (Math.abs(t - 1) < 0.0013) e.setParams(params('v8')); } });
      const near = states.filter((s) => Math.abs(s.t - 1) < 0.02).map((s) => s.gear);
      assert.ok(Math.min(...near) > 1);
   });
});

describe('details', () => {
   const share = (x, lo, hi) => bandPower(spectrum(x), lo, hi) / bandPower(spectrum(x), 20, 20000);

   it('squeal when the tyres slide, only on the ground, and only on vehicles with tyres', () => {
      const level = (id, extra) => {
         const s = spectrum(render(steady(id), { throttle: 0.3, speed: 12, rpm: 1500, ...extra }, { seconds: 1, skip: 1 }).x);
         return 10 * Math.log10(bandPower(s, 600, 1600));
      };
      const rolling = level('truck', { slip: 0 });
      assert.ok(level('truck', { slip: 1 }) > rolling + 8, `${level('truck', { slip: 1 }).toFixed(1)} against ${rolling.toFixed(1)} dB`);
      assert.ok(level('truck', { slip: 1, airborne: 1 }) < rolling + 2);
      assert.equal(params('speedboat').skid, undefined);
      assert.ok(params('sportBike').skid.hz > params('tractor').skid.hz);
   });

   it('blip the throttle shifting down and cut it shifting up', () => {
      const loads = (from, to) => render('v8', (t) => ({ throttle: 0.3, speed: 20, gear: t < 0.5 ? from : to, rpm: 3500 }), { seconds: 1, skip: 1 })
         .states.filter(({ t }) => t > 0.55 && t < 0.62).map(({ load }) => load);
      assert.ok(Math.min(...loads(3, 2)) > 0.45);
      assert.ok(Math.max(...loads(2, 3)) < 0.15);
   });

   it('rev a truck and a tractor more slowly than a car, and a race car fastest', () => {
      const seconds = (id) => {
         const { idleRpm, redlineRpm } = params(id).powertrain;
         const { states } = render(id, (t) => ({ throttle: t < 0 ? 0 : 1, airborne: 1 }), { seconds: 3, skip: 1 });
         return states.find(({ rpm }) => rpm > idleRpm + 0.8 * (redlineRpm - idleRpm)).t;
      };
      const [race, car, truck, tractor] = ['raceCar', 'inline4', 'truck', 'tractor'].map(seconds);
      assert.ok(race < car && car * 1.8 < truck && truck < tractor, [race, car, truck, tractor].map((s) => s.toFixed(2)).join(' '));
   });

   it('beep only when a truck reverses', () => {
      const at = (reverse) => share(render('truck', { reverse, speed: 1 }, { seconds: 2, skip: 1 }).x, 1130, 1170);
      assert.ok(at(1) > 10 * at(0));
   });

   it('hiss when a truck lets go of its brakes', () => {
      const { x } = render('truck', (t) => ({ speed: 0, brake: t < 1 ? 1 : 0 }), { seconds: 2, skip: 1 });
      const high = (from) => bandPower(powerSpectrum(x.subarray(from * SR, from * SR + 9000), SR, 8192), 3000, 9000);
      assert.ok(high(1.03) > 5 * high(0.7));
   });

   it('whistle while a turbo builds boost, and blow off when the throttle shuts', () => {
      const run = (turbo) => render({ version: 1, preset: 'inline4', overrides: { turbo, pops: 0 } }, (t) => ({ throttle: t > 0 && t < 3 ? 1 : 0, rpm: 5000 }), { seconds: 4, skip: 2 }).x;
      const treble = (x, from) => bandPower(powerSpectrum(x.subarray(from * SR, from * SR + 9000), SR, 8192), 2000, 9000);
      const on = run(1), off = run(0);
      assert.ok(treble(on, 0.3) > 1.5 * treble(off, 0.3));
      assert.ok(treble(on, 3.05) > 5 * treble(off, 3.05));
   });

   it('leave no whistle on for as long as the pedal is down', () => {
      for (const id of ids.filter((id) => params(id).turbo)) {
         const at = (turbo) => {
            const settings = { version: 1, preset: id, overrides: { turbo, roughness: 0, pops: 0, whine: 0 } };
            return powerSpectrum(render(settings, drive(id, 1, 1), { seconds: 2, skip: 7 }).x, SR, 8192);
         };
         const on = at(params(id).turbo.amount), off = at(0), hz = params(id).turbo.hz;
         const total = bandPower(on, 20, 20000), whistle = bandPower(on, hz * 0.8, hz * 1.2) - bandPower(off, hz * 0.8, hz * 1.2);
         assert.ok(whistle < 0.004 * total, `${id}: ${(10 * Math.log10(whistle / total)).toFixed(1)} dB`);
      }
   });

   it('drop in pitch and brightness with size', () => {
      const at = (size) => centroid(spectrum(render({ version: 1, preset: 'inline4', overrides: { size } }, { throttle: 1, rpm: 3000 }, { seconds: 1.5, skip: 1 }).x));
      assert.ok(at(0.6) > at(1) && at(1) > at(1.8));
   });

   it('bend with doppler', () => {
      const { x } = render(steady('v12'), { throttle: 1, rpm: 6000, doppler: 1.1 }, { seconds: 2, skip: 1 });
      const s = spectrum(x);
      assert.ok(bandPower(s, 650, 670) > 20 * bandPower(s, 590, 610));
   });

   it('keep the character in the cheaper traffic voice', () => {
      for (const id of ids) {
         const [full, lite] = [false, true].map((flag) => fingerprint(spectrum(render(id, drive(id, 0.7, 0.5), { seconds: 1.5, skip: 4, lite: flag }).x)));
         const others = ids.filter((other) => other !== id && params(other).powertrain.kind !== params(id).powertrain.kind);
         const far = Math.min(...others.map((other) => distance(lite, fingerprint(spectrum(render(other, drive(other, 0.7, 0.5), { seconds: 1.5, skip: 4 }).x)))));
         assert.ok(distance(full, lite) < Math.max(far, 6), `${id}: ${distance(full, lite).toFixed(1)} dB from its full voice, ${far.toFixed(1)} from another kind`);
      }
   });
});

describe('shipped worklet', () => {
   const file = new URL('../dist/engine_sound_generator/engine_sound_generator_worklet.js', import.meta.url);

   it('holds both processors in one file without imports', () => {
      const processors = loadWorklet(file, SR);
      assert.deepEqual(Object.keys(processors).sort(), ['engine-sound-processor', 'vehicle-sound-processor']);
   });

   it('renders exactly what the source renders, reports state, and ends after stop', () => {
      const Processor = loadWorklet(file, SR)['vehicle-sound-processor'];
      const node = new Processor({ processorOptions: { params: params('propPlane'), seed: 1, lite: false, reportEvery: 0.1 } });
      const controls = { ...drive('propPlane', 0.8, 0.5) };
      const values = Object.fromEntries(Processor.parameterDescriptors.map(({ name, defaultValue }) => [name, new Float32Array([controls[name] ?? defaultValue])]));
      const out = new Float32Array(SR / 2 - (SR / 2) % 128);
      for (let i = 0; i < out.length; i += 128) node.process([], [[out.subarray(i, i + 128)]], values);
      const expected = render('propPlane', Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v[0]])), { seconds: 0.5 }).x;
      assert.deepEqual(out, expected.subarray(0, out.length));
      assert.ok(node.port.sent.filter((m) => m.type === 'state').length >= 4);
      node.port.onmessage({ data: { type: 'stop' } });
      let alive = true, blocks = 0;
      while (alive && blocks++ < 200) alive = node.process([], [[new Float32Array(128)]], values);
      assert.equal(alive, false);
      assert.equal(node.port.sent.at(-1).type, 'stopped');
   });
});
