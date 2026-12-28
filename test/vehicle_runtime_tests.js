import { afterEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { VehicleSound, createVehicleSound } from 'engine-sound-generator/vehicle';

const original = globalThis.AudioWorkletNode;
let nodes = [];
class MockWorkletNode {
   constructor(context, name, options) {
      Object.assign(this, { context, name, options, connections: [], sent: [] });
      this.parameters = new Map(['throttle', 'speed', 'rpm', 'airborne', 'gain'].map((key) => [key, { value: 0 }]));
      this.port = { onmessage: null, postMessage: (m) => this.sent.push(m) };
      nodes.push(this);
   }
   connect(to) { this.connections.push(to); }
   disconnect() { this.connections.length = 0; }
}
const createContext = (addModule = async () => {}) => ({ destination: {}, audioWorklet: { addModule: mock.fn(addModule) } });

afterEach(() => { globalThis.AudioWorkletNode = original; nodes = []; mock.timers.reset(); });

describe('VehicleSound', () => {
   it('loads the worklet once per context and starts at the given volume', async () => {
      globalThis.AudioWorkletNode = MockWorkletNode;
      const context = createContext(), panner = {};
      const [player] = await Promise.all([createVehicleSound({ context, settings: 'v8', volume: 0.4 }), createVehicleSound({ context, settings: 'jet', lite: true, destination: panner })]);
      assert.equal(context.audioWorklet.addModule.mock.callCount(), 1);
      assert.equal(player.available, true);
      assert.equal(nodes[0].name, 'vehicle-sound-processor');
      assert.equal(nodes[0].options.processorOptions.params.preset, 'v8');
      assert.equal(nodes[0].parameters.get('gain').value, 0.4);
      assert.deepEqual([nodes[1].connections, nodes[1].options.processorOptions.lite], [[panner], true]);
   });

   it('passes finite controls on and leaves the gain to volume and mute', () => {
      globalThis.AudioWorkletNode = MockWorkletNode;
      const sound = new VehicleSound({ context: createContext(), settings: 'inline4' }), value = (name) => nodes[0].parameters.get(name).value;
      sound.update({ throttle: 0.5, speed: NaN, rpm: 3000, gain: 9 });
      assert.deepEqual([value('throttle'), value('speed'), value('rpm'), value('gain')], [0.5, 0, 3000, 1]);
      sound.setMuted(true);
      sound.setVolume(0.3);
      assert.equal(value('gain'), 0);
      sound.setMuted(false);
      assert.equal(value('gain'), 0.3);
   });

   it('takes no volume that would leave a sound playing out of reach', async () => {
      globalThis.AudioWorkletNode = MockWorkletNode;
      const sound = await createVehicleSound({ context: createContext(), settings: 'inline4', volume: NaN }), gain = () => nodes[0].parameters.get('gain').value;
      assert.equal(gain(), 1);
      sound.setVolume(Infinity);
      assert.equal(gain(), 1);
      sound.setVolume(-1);
      assert.equal(gain(), 0);
      new VehicleSound({ context: createContext(), settings: 'inline4', volume: 2 });
      assert.equal(nodes[1].parameters.get('gain').value, 1);
   });

   it('reports powertrain state', () => {
      globalThis.AudioWorkletNode = MockWorkletNode;
      const onState = mock.fn(), sound = new VehicleSound({ context: createContext(), settings: 'inline4', onState });
      nodes[0].port.onmessage({ data: { type: 'state', state: { rpm: 900, gear: 1, load: 0 } } });
      assert.equal(sound.state.rpm, 900);
      assert.equal(onState.mock.callCount(), 1);
   });

   it('fades out, disconnects even if the context is suspended, and ignores later calls', () => {
      mock.timers.enable({ apis: ['setTimeout'] });
      globalThis.AudioWorkletNode = MockWorkletNode;
      const sound = new VehicleSound({ context: createContext(), settings: 'inline4' });
      sound.dispose();
      sound.dispose();
      sound.update({ throttle: 1 });
      sound.setSettings('v8');
      assert.deepEqual(nodes[0].sent, [{ type: 'stop' }]);
      assert.equal(nodes[0].connections.length, 1);
      mock.timers.tick(500);
      assert.equal(nodes[0].connections.length, 0);
   });

   it('falls back to silence when the worklet cannot load, and can try again', async () => {
      globalThis.AudioWorkletNode = MockWorkletNode;
      const onError = mock.fn();
      let fail = true;
      const context = createContext(async () => { if (fail) throw new Error('blocked'); });
      const silent = await createVehicleSound({ context, settings: 'v8', onError });
      assert.equal(silent.available, false);
      silent.update({ throttle: 1 });
      silent.dispose();
      assert.equal(onError.mock.callCount(), 1);
      fail = false;
      assert.equal((await createVehicleSound({ context, settings: 'v8' })).available, true);
   });
});
