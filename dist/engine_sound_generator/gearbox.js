/*
 * Automatic gearbox. MIT License, see LICENSE.
 *
 * The sound voices use it, and a game can run the same one to show the gear or
 * to ease the engine while it shifts. The build puts this file in front of
 * `vehicle_sound_core.js` in the worklet bundle, so it has no imports.
 */

/** Share of the redline below which no gear is skipped to. */
const SKIP_TO = 0.42;

/** Speed at the top of every gear. Real gearboxes with many gears have equal steps between them. */
const gearTops = ({ gears, gearStep = 0, topSpeed }) =>
   Array.from({ length: gears }, (_, g) => topSpeed * (gearStep > 1 ? gearStep ** (g + 1 - gears) : ((g + 1) / gears) ** 0.75));

class Gearbox {
   constructor(powertrain) {
      this.p = powertrain;
      this.tops = gearTops(powertrain);
      /** 1-based. */
      this.gear = 1;
      this.shiftLeft = 0;
      this.cooldown = 0;
      this.inGear = 0;
      this.slowThrottle = 0;
   }

   /** The clutch is open. */
   get shifting() { return this.shiftLeft > 0; }

   /** Share of the redline that the wheels turn the engine at, in a gear. */
   share(speed, gear = this.gear) { return Math.abs(speed) / this.tops[gear - 1]; }

   /** The gear it has that comes closest. */
   nearest(gear) { return Math.min(this.tops.length, Math.max(1, Math.round(gear))); }

   /** Puts it in a gear, for a host that decides that itself. */
   shift(gear) {
      this.gear = this.nearest(gear);
      this.shiftLeft = this.p.shiftTime;
      this.cooldown = this.p.shiftTime + 0.35;
      this.inGear = 0;
   }

   /** Lets time pass, for a host that shifts by itself. */
   wait(dt) {
      this.shiftLeft = Math.max(0, this.shiftLeft - dt);
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.inGear += dt;
   }

   /** Call at a steady pace. Returns how many gears it went up, negative for down. */
   step(speed, throttle, dt) {
      const last = this.tops.length, from = this.gear;
      this.wait(dt);
      this.slowThrottle += (Math.min(1, Math.max(0, throttle)) - this.slowThrottle) * (1 - Math.exp(-dt / 0.6));
      if (this.cooldown > 0) return 0;
      const slow = this.slowThrottle, steps = this.p.gearStep > 1;
      const share = this.share(speed);
      let next = from;
      const { shiftAt = 0.95 } = this.p;
      const upAt = 0.5 + (shiftAt - 0.5) * slow;
      if (from < last && share > upAt) {
         // A gear that hardly lasted was too low: skip one, as truck drivers do.
         const most = steps && this.inGear < 2 ? 2 : 1;
         next++;
         while (next < last && next - from < most && this.share(speed, next + 1) >= SKIP_TO) next++;
      } else if (from > 1 && share < 0.22 + (steps ? 0.16 : 0.2) * slow) {
         next--;
         // Not so far down that it has to shift up again.
         while (steps && next > 1 && this.share(speed, next) < 0.5 && this.share(speed, next - 1) < upAt * 0.95) next--;
      }
      if (next !== from) this.shift(next);
      return next - from;
   }
}

export { Gearbox, gearTops };
