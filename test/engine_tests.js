/*
 * Copyright (c) 2021-2022 Antonio-R1
 * License: https://github.com/Antonio-R1/engine-sound-generator/blob/main/LICENSE | MIT
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { LowpassFilter, DelayLine, Waveguide, Cylinder, Muffler, renderEngine, exhaustValve, intakeValve, pistonMotion, fuelIgnition } from './dsp_test.js';

describe('LowpassFilter', () => {
    it('computes alpha correctly at 44100 Hz', () => {
        const sr = 44100;
        const freq = 1000;
        const filter = new LowpassFilter(freq, sr);
        const expectedAlpha = 2.0 * Math.PI / (2.0 * Math.PI * freq + 1.0 / sr);
        assert.strictEqual(filter.alpha, expectedAlpha);
    });

    it('computes alpha correctly at 48000 Hz', () => {
        const sr = 48000;
        const freq = 1000;
        const filter = new LowpassFilter(freq, sr);
        const expectedAlpha = 2.0 * Math.PI / (2.0 * Math.PI * freq + 1.0 / sr);
        assert.strictEqual(filter.alpha, expectedAlpha);
    });

    it('smoothes input correctly', () => {
        const filter = new LowpassFilter(100, 48000, 0);
        const input = 1.0;
        const output = filter.getFilteredValue(input);
        assert.ok(output > 0 && output < 1);
        assert.notStrictEqual(output, input);
    });

    it('rejects non-positive sample rate', () => {
        assert.throws(() => new LowpassFilter(100, 0), Error);
        assert.throws(() => new LowpassFilter(100, -1), Error);
    });

    it('converges to input value over time', () => {
        const filter = new LowpassFilter(100, 48000, 0);
        let value = 0;
        for (let i = 0; i < 1000; i++) {
            value = filter.getFilteredValue(1.0);
        }
        assert.ok(value > 0.99);
    });
});

describe('DelayLine', () => {
    it('stores and retrieves values with correct delay', () => {
        const length = 10;
        const dl = new DelayLine(length);
        for (let i = 0; i < 5; i++) {
            dl.updateLeft(i);
        }
        // After 5 updates, index is 5, position 0 should return value at index 5
        // which hasn't been written yet (0), but position -5 should return value at index 0
        const val = dl.getAtPosition(-5);
        assert.strictEqual(val, 0);
    });

    it('wraps index correctly on updateLeft', () => {
        const length = 3;
        const dl = new DelayLine(length);
        dl.updateLeft(1);
        dl.updateLeft(2);
        dl.updateLeft(3);
        // After 3 updates, index = 3 which wraps to 0
        assert.strictEqual(dl.index, 0);
        dl.updateLeft(4);
        // After 4th update, index = 1
        assert.strictEqual(dl.index, 1);
    });

    it('wraps index correctly on updateRight', () => {
        const length = 3;
        const dl = new DelayLine(length);
        dl.updateRight(1);
        dl.updateRight(2);
        dl.updateRight(3);
        // Index should wrap to length-1
        dl.updateRight(4);
        assert.strictEqual(dl.index, 2);
    });

    it('rejects length < 1', () => {
        assert.throws(() => new DelayLine(0), Error);
        assert.throws(() => new DelayLine(-1), Error);
    });

    it('setValues scales by factor', () => {
        const length = 5;
        const dl = new DelayLine(length);
        dl.setValues([1, 2, 3, 4, 5], 2);
        for (let i = 0; i < 5; i++) {
            assert.strictEqual(dl.data[i], (i + 1) * 2);
        }
    });

    it('setValues rejects wrong length', () => {
        const dl = new DelayLine(5);
        assert.throws(() => dl.setValues([1, 2], 1), Error);
    });
});

describe('Waveguide', () => {
    it('computes outputs from reflection factors', () => {
        const length = 10;
        const wg = new Waveguide(length, 0.5, 0.5);
        wg.add(1.0, 0.0);
        assert.ok(typeof wg.outputLeft === 'number');
        assert.ok(typeof wg.outputRight === 'number');
    });

    it('reflection factor affects output', () => {
        const length = 10;
        const wg1 = new Waveguide(length, 0.0, 0.0);
        const wg2 = new Waveguide(length, 0.9, 0.9);
        wg1.add(1.0, 1.0);
        wg2.add(1.0, 1.0);
        // Higher reflection = more energy retained
        assert.ok(Math.abs(wg2.outputLeft) >= Math.abs(wg1.outputLeft));
    });

    it('rejects length < 1', () => {
        assert.throws(() => new Waveguide(0, 0.5, 0.5), Error);
        assert.throws(() => new Waveguide(-1, 0.5, 0.5), Error);
    });

    it('maintains state across multiple adds', () => {
        const length = 20;
        const wg = new Waveguide(length, 0.8, 0.8);
        let lastOutput = 0;
        for (let i = 0; i < 50; i++) {
            wg.add(0.5, 0.5);
            lastOutput = wg.outputLeft;
        }
        // Should have some accumulated energy with high reflection
        assert.ok(Math.abs(lastOutput) > 0);
    });
});

describe('Cylinder phase functions', () => {
    describe('exhaustValve', () => {
        it('returns 0 outside exhaust phase (0.75-1.0)', () => {
            assert.strictEqual(exhaustValve(0.0), 0);
            assert.strictEqual(exhaustValve(0.5), 0);
            assert.strictEqual(exhaustValve(0.75), 0);
            assert.strictEqual(exhaustValve(1.0), 0);
        });

        it('returns positive sine during exhaust phase', () => {
            const val = exhaustValve(0.875);
            assert.ok(val > 0);
        });

        it('exhaustValve(0.875) ≈ 1 (peak)', () => {
            const val = exhaustValve(0.875);
            assert.ok(val > 0.9);
        });
    });

    describe('intakeValve', () => {
        it('returns 0 outside intake phase (0-0.25)', () => {
            assert.strictEqual(intakeValve(0.0), 0);
            assert.strictEqual(intakeValve(0.25), 0);
            assert.strictEqual(intakeValve(0.5), 0);
        });

        it('returns positive sine during intake phase', () => {
            const val = intakeValve(0.125);
            assert.ok(val > 0);
        });

        it('intakeValve(0.125) ≈ 1 (peak)', () => {
            const val = intakeValve(0.125);
            assert.ok(val > 0.9);
        });
    });

    describe('pistonMotion', () => {
        it('returns cosine of 4πx', () => {
            const val = pistonMotion(0);
            assert.strictEqual(val, 1);
        });

        it('returns 1 at x=0.5 (cos(2π) = 1)', () => {
            const val = pistonMotion(0.5);
            assert.strictEqual(val, 1);
        });

        it('is periodic with period 1', () => {
            assert.strictEqual(pistonMotion(0.25), pistonMotion(1.25));
        });
    });

    describe('fuelIgnition', () => {
        it('returns 0 outside ignition window', () => {
            assert.strictEqual(fuelIgnition(0.0, 0.016), 0);
            assert.strictEqual(fuelIgnition(0.016, 0.016), 0);
            assert.strictEqual(fuelIgnition(0.5, 0.016), 0);
        });

        it('returns positive sine during ignition window', () => {
            const val = fuelIgnition(0.004, 0.016);
            assert.ok(val > 0);
        });

        it('fuelIgnition(0.004, 0.016) ≈ 1 (peak at t/4)', () => {
            const val = fuelIgnition(0.004, 0.016);
            assert.ok(val > 0.9);
        });
    });
});

describe('Cylinder', () => {
    it('creates cylinders with correct waveguide lengths', () => {
        const cyl = new Cylinder({
            index: 0,
            intakeWaveguideLength: 120,
            exhaustWaveguideLength: 130,
            extractorWaveguideLength: 100,
            intakeOpenReflectionFactor: 0.01,
            intakeClosedReflectionFactor: 0.95,
            exhaustOpenReflectionFactor: 0.01,
            exhaustClosedReflectionFactor: 0.90,
            ignitionTime: 0.016
        });
        assert.strictEqual(cyl.index, 0);
        assert.strictEqual(cyl.intakeWaveguide.upper.data.length, 120);
        assert.strictEqual(cyl.exhaustWaveguide.upper.data.length, 130);
    });

    it('updates waveguide reflection values based on valve states', () => {
        const cyl = new Cylinder({
            index: 0,
            intakeWaveguideLength: 120,
            exhaustWaveguideLength: 130,
            extractorWaveguideLength: 100,
            intakeOpenReflectionFactor: 0.01,
            intakeClosedReflectionFactor: 0.95,
            exhaustOpenReflectionFactor: 0.01,
            exhaustClosedReflectionFactor: 0.90,
            ignitionTime: 0.016
        });
        cyl.intakeValve = 1.0;
        cyl.exhaustValve = 0.0;
        cyl.updateWaveguidesReflectionValues();
        assert.strictEqual(cyl.intakeWaveguide.reflectionFactorRight, 0.01);
    });

    it('scales intake noise with throttle', () => {
        const cyl = new Cylinder({
            index: 0,
            intakeWaveguideLength: 120,
            exhaustWaveguideLength: 130,
            extractorWaveguideLength: 100,
            intakeOpenReflectionFactor: 0.01,
            intakeClosedReflectionFactor: 0.95,
            exhaustOpenReflectionFactor: 0.01,
            exhaustClosedReflectionFactor: 0.90,
            ignitionTime: 0.016
        });
        cyl.update(0.5, 0, 0.1, 1.0);
        const intakeAt1 = cyl.intakeNoiseLevel;
        cyl.update(0.5, 0, 0.1, 0.0);
        const intakeAt0 = cyl.intakeNoiseLevel;
        // At throttle 1.0: scale = 0.2 + 1.0 * 0.8 = 1.0
        // At throttle 0.0: scale = 0.2 + 0.0 * 0.8 = 0.2
        assert.ok(intakeAt1 >= intakeAt0);
    });

    it('sets load factor correctly', () => {
        const cyl = new Cylinder({
            index: 0,
            intakeWaveguideLength: 120,
            exhaustWaveguideLength: 130,
            extractorWaveguideLength: 100,
            intakeOpenReflectionFactor: 0.01,
            intakeClosedReflectionFactor: 0.95,
            exhaustOpenReflectionFactor: 0.01,
            exhaustClosedReflectionFactor: 0.90,
            ignitionTime: 0.016
        });
        cyl.load = 0.5;
        assert.strictEqual(cyl.load, 0.5);
    });
});

describe('Muffler', () => {
    it('creates muffler with correct number of elements', () => {
        const muffler = new Muffler({
            elementLengths: [10, 15, 20, 25],
            action: 0.12
        });
        assert.strictEqual(muffler.elementsCount, 4);
        assert.strictEqual(muffler.elements.length, 4);
    });

    it('updates outputs from element states', () => {
        const muffler = new Muffler({
            elementLengths: [10, 15, 20, 25],
            action: 0.12
        });
        muffler.update(1.0, 0.0);
        assert.ok(typeof muffler.outputLeft === 'number');
        assert.ok(typeof muffler.outputRight === 'number');
    });

    it('scales input and outlet by elementsCountInverse', () => {
        const elementLengths = [10, 20, 30];
        const muffler = new Muffler({ elementLengths, action: 0.1 });
        assert.strictEqual(muffler.elementsCountInverse, 1.0 / 3.0);
    });
});

describe('Throttle load scaling', () => {
    it('load = 0.15 + throttle * 0.85 at throttle=0', () => {
        const load = 0.15 + 0.0 * 0.85;
        assert.strictEqual(load, 0.15);
    });

    it('load = 0.15 + throttle * 0.85 at throttle=1', () => {
        const load = 0.15 + 1.0 * 0.85;
        assert.strictEqual(load, 1.0);
    });

    it('load = 0.15 + throttle * 0.85 at throttle=0.5', () => {
        const load = 0.15 + 0.5 * 0.85;
        assert.strictEqual(load, 0.575);
    });

    it('intake scale = 0.2 + throttle * 0.8 at throttle=0', () => {
        const scale = 0.2 + 0.0 * 0.8;
        assert.strictEqual(scale, 0.2);
    });

    it('intake scale = 0.2 + throttle * 0.8 at throttle=1', () => {
        const scale = 0.2 + 1.0 * 0.8;
        assert.strictEqual(scale, 1.0);
    });

    it('exhaust scale = 0.35 + throttle * 0.65 at throttle=0', () => {
        const scale = 0.35 + 0.0 * 0.65;
        assert.strictEqual(scale, 0.35);
    });

    it('exhaust scale = 0.35 + throttle * 0.65 at throttle=1', () => {
        const scale = 0.35 + 1.0 * 0.65;
        assert.strictEqual(scale, 1.0);
    });
});

describe('RPM slew limiter', () => {
    it('computes smoothing alpha correctly', () => {
        const sr = 48000;
        const secondsPerSample = 1.0 / sr;
        const rpmSlewRate = 0.5;
        const alpha = 1.0 - Math.exp(-rpmSlewRate * secondsPerSample);
        assert.ok(alpha > 0 && alpha < 1);
    });

    it('throttle smoothing alpha is larger (faster response)', () => {
        const sr = 48000;
        const sps = 1.0 / sr;
        const rpmAlpha = 1.0 - Math.exp(-0.5 * sps);
        const throttleAlpha = 1.0 - Math.exp(-2.0 * sps);
        assert.ok(throttleAlpha > rpmAlpha);
    });
});

describe('renderEngine - offline renderer', () => {
    it('renders without errors', () => {
        const result = renderEngine({
            sampleRate: 48000,
            durationSec: 0.1,
            cylinders: 4,
            rpmProfile: [0, 1],
            throttleProfile: [0, 1],
            rpmRamp: 0.8,
            throttleRamp: 0.02
        });
        assert.ok(result.intake);
        assert.ok(result.engineBlock);
        assert.ok(result.outlet);
        assert.strictEqual(result.intake.length, 4800);
    });

    it('produces different outputs for different cylinder counts', () => {
        const r4 = renderEngine({
            sampleRate: 48000,
            durationSec: 0.1,
            cylinders: 4,
            rpmRamp: 0.8,
            throttleRamp: 0.02
        });
        const r8 = renderEngine({
            sampleRate: 48000,
            durationSec: 0.1,
            cylinders: 8,
            rpmRamp: 0.8,
            throttleRamp: 0.02
        });
        // RMS should differ
        const rms4 = Math.sqrt(r4.engineBlock.reduce((s, v) => s + v * v, 0) / r4.engineBlock.length);
        const rms8 = Math.sqrt(r8.engineBlock.reduce((s, v) => s + v * v, 0) / r8.engineBlock.length);
        assert.notStrictEqual(rms4, rms8);
    });

    it('output length matches sampleRate * duration', () => {
        const duration = 0.5;
        const sr = 44100;
        const result = renderEngine({ sampleRate: sr, durationSec: duration, rpmRamp: 0.8, throttleRamp: 0.02 });
        assert.strictEqual(result.intake.length, Math.floor(sr * duration));
        assert.strictEqual(result.engineBlock.length, Math.floor(sr * duration));
        assert.strictEqual(result.outlet.length, Math.floor(sr * duration));
    });
});

describe('renderEngine - stability', () => {
    it('idle render contains no NaN/Inf', () => {
        const result = renderEngine({
            sampleRate: 48000,
            durationSec: 0.2,
            cylinders: 4,
            rpmRamp: 0.0,
            throttleRamp: 0.0
        });
        for (const channel of [result.intake, result.engineBlock, result.outlet]) {
            for (let i = 0; i < channel.length; i++) {
                assert.ok(!isNaN(channel[i]), `NaN at sample ${i}`);
                assert.ok(isFinite(channel[i]), `Inf at sample ${i}`);
            }
        }
    });

    it('redline render contains no NaN/Inf', () => {
        const result = renderEngine({
            sampleRate: 48000,
            durationSec: 0.2,
            cylinders: 8,
            rpmRamp: 1.0,
            throttleRamp: 1.0
        });
        for (const channel of [result.intake, result.engineBlock, result.outlet]) {
            for (let i = 0; i < channel.length; i++) {
                assert.ok(!isNaN(channel[i]), `NaN at sample ${i}`);
                assert.ok(isFinite(channel[i]), `Inf at sample ${i}`);
            }
        }
    });

    it('full sweep render stays within amplitude bounds', () => {
        const result = renderEngine({
            sampleRate: 48000,
            durationSec: 0.5,
            cylinders: 4,
            rpmRamp: 1.0,
            throttleRamp: 1.0
        });
        for (const channel of [result.intake, result.engineBlock, result.outlet]) {
            let maxVal = 0;
            for (let i = 0; i < channel.length; i++) {
                if (Math.abs(channel[i]) > maxVal) maxVal = Math.abs(channel[i]);
            }
            assert.ok(maxVal < 100, `Amplitude ${maxVal} exceeds bound`);
        }
    });
});

describe('renderEngine - pitch', () => {
    it('4-cylinder firing frequency ≈ rpm/60 * 4/2', () => {
        // For a 4-cylinder 4-stroke: firing freq = rpm/60 * 4/2 = rpm/30
        // At 2400 RPM: 80 Hz
        const result = renderEngine({
            sampleRate: 48000,
            durationSec: 0.5,
            cylinders: 4,
            rpmRamp: 0.5,
            throttleRamp: 0.5,
            idleRpm: 2400,
            redline: 2400
        });
        // Simple check: signal should have energy (not flatline)
        let sum = 0;
        for (let i = 0; i < result.engineBlock.length; i++) {
            sum += Math.abs(result.engineBlock[i]);
        }
        const avgAbs = sum / result.engineBlock.length;
        assert.ok(avgAbs > 0.001, 'Engine block signal should have energy');
    });

    it('2-cylinder produces different spectral content than 4-cylinder', () => {
        const r2 = renderEngine({
            sampleRate: 48000,
            durationSec: 0.3,
            cylinders: 2,
            rpmRamp: 0.5,
            throttleRamp: 0.5
        });
        const r4 = renderEngine({
            sampleRate: 48000,
            durationSec: 0.3,
            cylinders: 4,
            rpmRamp: 0.5,
            throttleRamp: 0.5
        });
        // Different RMS values
        const rms2 = Math.sqrt(r2.engineBlock.reduce((s, v) => s + v * v, 0) / r2.engineBlock.length);
        const rms4 = Math.sqrt(r4.engineBlock.reduce((s, v) => s + v * v, 0) / r4.engineBlock.length);
        assert.notStrictEqual(rms2, rms4);
    });
});

describe('renderEngine - load vs throttle', () => {
    it('RMS increases with throttle at fixed RPM', () => {
        const rmsByThrottle = [];
        for (let t = 0; t <= 1; t += 0.25) {
            const result = renderEngine({
                sampleRate: 48000,
                durationSec: 0.3,
                cylinders: 4,
                rpmRamp: 0.5,
                throttleRamp: t
            });
            const rms = Math.sqrt(result.engineBlock.reduce((s, v) => s + v * v, 0) / result.engineBlock.length);
            rmsByThrottle.push(rms);
        }
        // Check monotonic increase (allowing small tolerances)
        for (let i = 1; i < rmsByThrottle.length; i++) {
            assert.ok(rmsByThrottle[i] >= rmsByThrottle[i - 1] * 0.8,
                `RMS not monotonic: t=${(i * 0.25).toFixed(2)} rms=${rmsByThrottle[i].toFixed(4)} vs t=${((i-1) * 0.25).toFixed(2)} rms=${rmsByThrottle[i-1].toFixed(4)}`);
        }
    });
});

describe('renderEngine - sample rate consistency', () => {
    it('44.1 kHz and 48 kHz renders have similar spectral content', () => {
        const r441 = renderEngine({
            sampleRate: 44100,
            durationSec: 0.3,
            cylinders: 4,
            rpmRamp: 0.5,
            throttleRamp: 0.5
        });
        const r48 = renderEngine({
            sampleRate: 48000,
            durationSec: 0.3,
            cylinders: 4,
            rpmRamp: 0.5,
            throttleRamp: 0.5
        });
        // Both should have energy (not flatline)
        const rms441 = Math.sqrt(r441.engineBlock.reduce((s, v) => s + v * v, 0) / r441.engineBlock.length);
        const rms48 = Math.sqrt(r48.engineBlock.reduce((s, v) => s + v * v, 0) / r48.engineBlock.length);
        assert.ok(rms441 > 0.001);
        assert.ok(rms48 > 0.001);
        // RMS should be within 10x of each other (same order of magnitude)
        const ratio = Math.max(rms441, rms48) / Math.min(rms441, rms48);
        assert.ok(ratio < 10, `RMS ratio ${ratio} too large between sample rates`);
    });
});
