/**
 * Offline signal analysis for rendered engine sound. Used by the tests and by
 * the measurement scripts; no dependencies and no Web Audio.
 */
import { readFileSync } from 'node:fs';

/**
 * Runs a worklet file with stubbed AudioWorklet globals and returns its processors
 * by name. Pass `random: null` to keep the real `Math`, which is what timing needs.
 */
export const loadWorklet = (path, sampleRate = 48000, random = Math.random) => {
   const processors = {};
   class AudioWorkletProcessor {
      constructor() { this.port = { onmessage: null, sent: [], postMessage(m) { this.sent.push(m); } }; }
   }
   const math = !random ? Math : Object.create(null, { ...Object.getOwnPropertyDescriptors(Math), random: { value: random } });
   new Function('sampleRate', 'AudioWorkletProcessor', 'registerProcessor', 'Math', readFileSync(path, 'utf8'))(
      sampleRate, AudioWorkletProcessor, (name, ctor) => { processors[name] = ctor; }, math);
   return processors;
};

export const seededRandom = (seed = 1) => () => {
   seed = (seed + 0x6d2b79f5) | 0;
   let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
   t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
   return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** In-place radix-2 FFT. */
const fft = (re, im) => {
   const n = re.length;
   for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
   }
   for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len;
      for (let k = 0; k < len / 2; k++) for (let i = 0, c = Math.cos(a * k), s = Math.sin(a * k); i < n; i += len) {
         const p = i + k, q = p + len / 2;
         const xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c;
         re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
      }
   }
};

/** Averaged Hann-window power spectrum. */
export const powerSpectrum = (x, sampleRate, size = 16384) => {
   const power = new Float64Array(size / 2);
   let frames = 0;
   for (let start = 0; start + size <= x.length; start += size / 2, frames++) {
      const re = new Float64Array(size), im = new Float64Array(size);
      for (let i = 0; i < size; i++) re[i] = x[start + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
      fft(re, im);
      for (let i = 0; i < size / 2; i++) power[i] += re[i] ** 2 + im[i] ** 2;
   }
   for (let i = 0; i < power.length; i++) power[i] /= Math.max(1, frames);
   return { power, hz: sampleRate / size };
};

export const bandPower = ({ power, hz }, lo, hi) => {
   let sum = 0;
   for (let i = Math.max(1, Math.ceil(lo / hz)); i < Math.min(power.length, hi / hz); i++) sum += power[i];
   return sum;
};

/** Power at `order` × crank speed, as a share of the power at orders 0.5…`max`. */
export const orderShares = (spectrum, rpm, max = 12) => {
   const crank = rpm / 60, shares = {};
   let total = 0;
   for (let order = 0.5; order <= max; order += 0.5) {
      const p = bandPower(spectrum, order * crank - 2.5 * spectrum.hz, order * crank + 2.5 * spectrum.hz);
      shares[order] = p; total += p;
   }
   for (const key in shares) shares[key] /= total || 1;
   return shares;
};

export const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
export const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
export const db = (ratio) => 20 * Math.log10(Math.max(1e-9, ratio));
export const centroid = ({ power, hz }) => {
   let a = 0, b = 0;
   for (let i = 1; i < power.length; i++) { a += power[i] * i * hz; b += power[i]; }
   return a / (b || 1);
};

/** Third-octave band levels in dB relative to the total: a loudness-independent fingerprint. */
export const fingerprint = (spectrum) => {
   const bands = [];
   for (let f = 31.5; f < 14000; f *= 2 ** (1 / 3)) bands.push(bandPower(spectrum, f / 2 ** (1 / 6), f * 2 ** (1 / 6)));
   const total = bands.reduce((a, b) => a + b, 0) || 1;
   return bands.map((b) => Math.max(-60, 10 * Math.log10(b / total + 1e-12)));
};
/** RMS difference in dB between two fingerprints. */
export const distance = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);

/**
 * Loudness in dB as a small speaker gives it back: K-weighting's treble shelf,
 * with the bass roll-off moved up to 100 Hz.
 */
export const loudness = (x, sampleRate) => {
   const { power, hz } = powerSpectrum(x, sampleRate, 8192);
   let sum = 0;
   for (let i = 1; i < power.length; i++) {
      const f = i * hz, bass = f ** 4 / (f ** 4 + 100 ** 4), treble = 1 + 1.5 * f ** 2 / (f ** 2 + 1500 ** 2);
      sum += power[i] * bass * treble;
   }
   // Hann window: mean square = 2 x sum / (0.375 x N^2).
   return 10 * Math.log10(2 * sum / (0.375 * 8192 ** 2) + 1e-12);
};

/** Slow loudness variation (0 = constant): spread of the 10 ms envelope. */
export const modulation = (x, sampleRate) => {
   const n = Math.round(sampleRate / 100), env = [];
   for (let i = 0; i + n <= x.length; i += n) env.push(rms(x.subarray(i, i + n)));
   const mean = env.reduce((a, b) => a + b, 0) / env.length;
   return Math.sqrt(env.reduce((s, v) => s + (v - mean) ** 2, 0) / env.length) / (mean || 1);
};
export const SR = 48000;
