# Review — standalone-engine-audio-api — reviewer: reviewer

## Top concerns (max 3)
1. **BLOCKING — `worklet.js` does not exist**: `procedural.ts:39` hardcodes `'./worklet.js'` but no such file exists in `src/` or `dist/`. The WASM worklet lives at `sound_generator_wasm/engine_sound_generator_worklet.js` under a different path. The core cannot load its DSP processor without this file being created and placed at the expected path.
2. **Adapter still reaches into Three.js internals**: Despite the proposal's goal, `three_adapter.ts` uses `(THREE as any)` casts to set `context`, `listener`, `connect()`, `rolloffFactor`, `referenceDistance`, `MathUtils` — the exact brittle pattern the change aimed to eliminate. A Three.js upgrade may break these internal field names.
3. **`GainNode.start()` is a no-op**: `procedural.ts:124-127` calls `(node as any)?.start?.()` on `GainNode` instances. `GainNode` is not an `AudioScheduledSourceNode` and has no `start()` method. The optional-chaining silences this silently, masking a design error that could confuse consumers.

## What looks good
Core `dispose()` idempotently resets all references; `SilentEngineAudio` provides a clean no-op interface for failure-path callers.

## Not covered by tests
No unit tests for the lifecycle cycle (init→start→stop→dispose→init again), the fallback path, or the Three.js adapter's positional math.
