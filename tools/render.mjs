/** Offline rendering of the vehicle sound engine, shared by the tests and the measurement script. */
import { VehicleSoundEngine } from '../src/engine_sound_generator/vehicle_sound_core.js';
import { resolveVehicleSound } from '../dist/engine_sound_generator/vehicle_settings.js';

export const SAMPLE_RATE = 48000;

/**
 * Renders `seconds` of a sound. `controls` is an object, or a function of time
 * for a changing drive; `onBlock(engine, t)` may act on the engine in between.
 */
export const render = (settings, controls, { seconds = 2, skip = 0, sampleRate = SAMPLE_RATE, seed = 1, lite = false, params, onBlock } = {}) => {
   const engine = new VehicleSoundEngine(params ?? resolveVehicleSound(settings), { sampleRate, seed, lite });
   const blocks = Math.round((seconds + skip) * sampleRate / 128), out = new Float32Array(blocks * 128), states = [];
   for (let b = 0; b < blocks; b++) {
      const t = b * 128 / sampleRate - skip;
      onBlock?.(engine, t);
      engine.process(out.subarray(b * 128, b * 128 + 128), typeof controls === 'function' ? controls(t) : controls);
      if (t >= 0) states.push({ t, ...engine.state });
   }
   return { x: out.subarray(blocks * 128 - Math.round(seconds * sampleRate / 128) * 128), engine, states };
};
