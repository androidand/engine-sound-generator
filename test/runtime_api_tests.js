import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    EngineAudioController,
    ProceduralEngineAudio,
    cityInline4,
    engineWorkletUrl,
    loadEngineWorklet,
} from 'engine-sound-generator';

const originalAudioWorkletNode = globalThis.AudioWorkletNode;

class MockParam {
    cancelScheduledValues() {}
    setTargetAtTime() {}
}

class MockNode {
    constructor() {
        this.connections = [];
        this.gain = new MockParam();
    }
    connect(destination) { this.connections.push(destination); }
    disconnect() { this.connections.length = 0; }
}

class MockAudioWorkletNode extends MockNode {
    static lastName = null;
    constructor(context, name) {
        super();
        this.context = context;
        this.name = name;
        MockAudioWorkletNode.lastName = name;
        this.parameters = new Map([
            ['rpm', new MockParam()],
            ['throttle', new MockParam()],
        ]);
        this.port = { postMessage() {}, start() {}, stop() {} };
    }
}

const createContext = () => {
    const destination = new MockNode();
    const loaded = [];
    return {
        currentTime: 1,
        destination,
        loaded,
        audioWorklet: { addModule: async (url) => loaded.push(url) },
        createGain: () => new MockNode(),
    };
};

afterEach(() => {
    globalThis.AudioWorkletNode = originalAudioWorkletNode;
});

describe('browser runtime API', () => {
    it('exports and loads the packaged worklet URL', async () => {
        const context = createContext();
        await loadEngineWorklet(context);
        assert.equal(context.loaded.length, 1);
        assert.equal(context.loaded[0], engineWorkletUrl);
        assert.match(engineWorkletUrl, /engine_sound_generator_worklet\.js$/);
    });

    it('connects procedural output to the requested destination and disconnects it', () => {
        globalThis.AudioWorkletNode = MockAudioWorkletNode;
        const context = createContext();
        const engine = new ProceduralEngineAudio();
        engine.initialize(context);
        assert.equal(MockAudioWorkletNode.lastName, 'engine-sound-processor');
        assert.deepEqual(engine.masterGain.connections, [context.destination]);
        engine.start();
        engine.dispose();
        assert.equal(engine.masterGain, null);
    });

    it('constructs an audible preset controller after the worklet is loaded', () => {
        globalThis.AudioWorkletNode = MockAudioWorkletNode;
        const context = createContext();
        const controller = new EngineAudioController({
            audioContext: context,
            preset: cityInline4,
        });
        assert.deepEqual(controller.getMasterGain().connections, [context.destination]);
        controller.update({ speedMps: 12, throttle: 0.7, braking: false, airborne: false }, 1 / 60);
        controller.dispose();
    });
});
