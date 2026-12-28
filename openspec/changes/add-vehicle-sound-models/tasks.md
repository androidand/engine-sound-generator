# Tasks

- [x] 1. Measure the original presets offline and find why they sound alike. `tools/measure-legacy.mjs`.
- [x] 2. Fix the faults in the original processor and drivetrain. `test/legacy_engine_tests.js`.
- [x] 3. Synthesis core, powertrains and presets. `test/vehicle_sound_tests.js`.
- [x] 4. Settings: presets, overrides, limits, parser. `test/vehicle_settings_tests.js`.
- [x] 5. Main-thread API with silent fallback. `test/vehicle_runtime_tests.js`.
- [x] 6. Listening bench: `npm run demo`.
- [~] 7. The owner listens to every preset. Done instead in the host app: the truck, bus and van were adjusted by ear there. The other presets have only been measured; whoever hears a wrong one reports it.
