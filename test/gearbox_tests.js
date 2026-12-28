import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Gearbox, gearTops } from '../dist/engine_sound_generator/gearbox.js';
import { resolveVehicleSound } from '../dist/engine_sound_generator/vehicle_settings.js';

const DT = 1 / 60;
const powertrain = (preset) => resolveVehicleSound({ version: 1, preset }).powertrain;

/** Speeds up evenly to the top speed with the pedal down; returns the gears it used and the share at which it left each. */
const accelerate = (p, seconds) => {
   const box = new Gearbox(p), gears = [box.gear], left = [];
   for (let t = 0; t < seconds * 1.3; t += DT) {
      const speed = Math.min(1, t / seconds) * p.topSpeed, before = box.gear, share = box.share(speed);
      if (box.step(speed, 1, DT)) { gears.push(box.gear); left.push({ from: before, share }); }
   }
   return { box, gears, left };
};

describe('gearbox', () => {
   it('has equal steps between many gears, and reaches the top speed in the last', () => {
      const p = powertrain('truck'), tops = gearTops(p);
      assert.equal(tops.length, 12);
      assert.ok(Math.abs(tops.at(-1) - p.topSpeed) < 1e-9);
      for (let g = 1; g < tops.length; g++) assert.ok(Math.abs(tops[g] / tops[g - 1] - p.gearStep) < 1e-9);
   });

   it('takes a truck through its gears, skipping some of the lowest', () => {
      const { gears, left } = accelerate(powertrain('truck'), 14);
      assert.equal(gears.at(-1), 12);
      assert.ok(gears.length >= 7 && gears.length < 12, gears.join(' '));
      gears.slice(1).forEach((gear, i) => assert.ok(gear > gears[i] && gear - gears[i] <= 2, gears.join(' ')));
      // It revs before it shifts, and stays below the redline.
      for (const { share } of left.slice(2)) assert.ok(share > 0.75 && share < 1, String(share));
   });

   it('takes a car through every gear', () => {
      const { gears } = accelerate(powertrain('inline4'), 10);
      assert.deepEqual(gears, gears.map((_, i) => i + 1));
      assert.equal(gears.length, powertrain('inline4').gears);
   });

   it('shifts down on the way to a stop, and does not hunt at a steady speed', () => {
      const p = powertrain('truck'), { box } = accelerate(p, 14);
      let shifts = 0;
      for (let t = 0; t < 10; t += DT) if (box.step(p.topSpeed * 0.8, 0.5, DT)) shifts++;
      assert.ok(shifts <= 1, String(shifts));
      for (let t = 0; t < 12; t += DT) box.step(p.topSpeed * 0.8 * Math.max(0, 1 - t / 5), 0, DT);
      assert.equal(box.gear, 1);
   });

   it('only shifts down while a vehicle rolls out', () => {
      for (const preset of ['bus', 'van', 'truck', 'inline4']) {
         const p = powertrain(preset), { box } = accelerate(p, 14), gears = [];
         for (let t = 0; t < 12; t += DT) if (box.step(p.topSpeed * 0.8 * Math.max(0, 1 - t / 8), 0, DT) > 0) gears.push(box.gear);
         assert.deepEqual(gears, [], `${preset} shifts up to ${gears}`);
      }
   });

   it('is between two gears for the time a shift takes', () => {
      const box = new Gearbox(powertrain('truck'));
      box.shift(4);
      let open = 0;
      while (box.shifting) { box.wait(DT); open += DT; }
      assert.ok(Math.abs(open - box.p.shiftTime) < 2 * DT);
      box.shift(99);
      assert.equal(box.gear, 12);
   });
});
