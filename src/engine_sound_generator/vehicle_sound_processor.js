/*
 * AudioWorklet processor around the vehicle sound core. MIT License, see LICENSE.
 * The build script places this after `vehicle_sound_core.js` in the worklet bundle.
 */

const VEHICLE_PARAMETERS = Object.entries(DEFAULT_CONTROLS)
   .map(([name, defaultValue]) => ({ name, defaultValue, automationRate: 'k-rate' }));

class VehicleSoundProcessor extends AudioWorkletProcessor {
   static get parameterDescriptors() { return VEHICLE_PARAMETERS; }

   constructor(options) {
      super();
      const { params, seed, lite, reportEvery } = options.processorOptions;
      this.engine = new VehicleSoundEngine(params, { sampleRate, seed, lite });
      this.controls = { ...DEFAULT_CONTROLS };
      this.reportEvery = reportEvery || 0;
      this.untilReport = 0;
      this.port.onmessage = ({ data }) => {
         if (data.type === 'params') this.engine.setParams(data.params);
         else if (data.type === 'stop') this.engine.stop();
      };
   }

   process(_inputs, outputs, parameters) {
      const out = outputs[0][0];
      if (!out) return true;
      for (const name in this.controls) this.controls[name] = parameters[name][0];
      const alive = this.engine.process(out, this.controls);
      if (!alive) this.port.postMessage({ type: 'stopped' });
      else if (this.reportEvery > 0 && (this.untilReport -= out.length / sampleRate) <= 0) {
         this.untilReport = this.reportEvery;
         this.port.postMessage({ type: 'state', state: this.engine.state });
      }
      return alive;
   }
}

registerProcessor('vehicle-sound-processor', VehicleSoundProcessor);
