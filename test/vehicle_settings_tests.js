import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PRESET, OVERRIDE_LIMITS, VEHICLE_SOUND_PRESETS, firingPattern, parseVehicleSoundSettings, resolveVehicleSound } from 'engine-sound-generator/vehicle-settings';

describe('vehicle sound settings', () => {
   it('survive a trip through JSON unchanged', () => {
      const settings = { version: 1, preset: 'truck', overrides: { cylinders: 8, layout: 'v', size: 1.2, turbo: 1.5, reverseBeep: false } };
      assert.deepEqual(parseVehicleSoundSettings(JSON.parse(JSON.stringify(settings))), { settings, issues: [] });
   });

   it('accept a preset name', () => {
      assert.deepEqual(parseVehicleSoundSettings('jet'), { settings: { version: 1, preset: 'jet' }, issues: [] });
   });

   it('clamp, drop and report bad values, and never throw', () => {
      const { settings, issues } = parseVehicleSoundSettings({ version: 1, preset: 'v8', overrides: { cylinders: 99, size: NaN, idleRpm: '700', layout: 'w', colour: 'red', gain: 0.5, turbo: 0.25, airBrakes: 1 } });
      assert.deepEqual(settings.overrides, { cylinders: 16, gain: 0.5, turbo: 0.25 });
      assert.deepEqual(issues.map((i) => i.field).sort(), ['overrides.airBrakes', 'overrides.colour', 'overrides.cylinders', 'overrides.idleRpm', 'overrides.layout', 'overrides.size']);
      for (const input of [null, undefined, 3, [], {}, { preset: 'constructor' }, { preset: '__proto__', overrides: [] }, { version: 9, preset: 'jet', overrides: { later: true } }]) {
         assert.ok(parseVehicleSoundSettings(input).issues.length > 0);
         assert.ok(resolveVehicleSound(input).powertrain.redlineRpm > 0);
      }
      assert.equal(parseVehicleSoundSettings({ preset: 'nope' }).settings.preset, DEFAULT_PRESET);
   });

   it('resolve to finite numbers at every limit of every preset', () => {
      const check = (value, path) => {
         if (typeof value === 'number') assert.ok(Number.isFinite(value), path);
         else if (value && typeof value === 'object') for (const key in value) check(value[key], `${path}.${key}`);
      };
      for (const { id } of VEHICLE_SOUND_PRESETS) for (const end of [0, 1]) {
         const overrides = Object.fromEntries(Object.entries(OVERRIDE_LIMITS).map(([key, limits]) => [key, limits[end]]));
         const params = resolveVehicleSound({ version: 1, preset: id, overrides });
         check(params, id);
         assert.ok(params.powertrain.redlineRpm > params.powertrain.idleRpm);
      }
   });

   it('give every layout one ordered engine cycle', () => {
      for (const layout of ['single', 'inline', 'v', 'crossplane', 'flat', 'vtwin']) for (let n = 1; n <= 16; n++) {
         const { times, banks } = firingPattern(n, layout);
         assert.equal(times.length, banks.length);
         assert.ok(times.every((t, i) => t >= 0 && t < 1 && (i === 0 || t > times[i - 1])));
      }
   });

   it('move the redline above an idle that was set too high', () => {
      const { powertrain } = resolveVehicleSound({ version: 1, preset: 'truck', overrides: { idleRpm: 5000 } });
      assert.ok(powertrain.redlineRpm > 5000);
   });
});
