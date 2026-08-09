# module-packaging Specification

## Purpose
TBD - created by archiving change package-for-the host app. Update Purpose after archive.
## Requirements
### Requirement: Importable typed ESM package

The engine sound generator SHALL be distributed as an ESM npm package with TypeScript type declarations, importable by a bundler-based application without copying source files.

#### Scenario: Install and import

- **WHEN** a Vite + TypeScript application installs the package and imports `EngineAudioController`
- **THEN** the import resolves with types and the engine audio plays after initialization

### Requirement: Three.js is a peer, not a vendored copy

The package SHALL NOT bundle or vendor Three.js; the Three.js adapter SHALL consume the host application's Three.js as an optional peer dependency, and the core SHALL be importable with Three.js absent.

#### Scenario: Latest Three.js consumer

- **WHEN** the host app imports the adapter against its own current Three.js release
- **THEN** the adapter works using public APIs, with the supported version range declared in `package.json`

#### Scenario: Core without Three.js installed

- **WHEN** a project without Three.js imports only the core entry point
- **THEN** installation and import succeed

### Requirement: Worklet asset loading under bundlers

The AudioWorklet module SHALL be shipped as a self-contained asset whose URL can be resolved with standard bundler mechanisms (`new URL(..., import.meta.url)`).

#### Scenario: Vite production build

- **WHEN** the consuming app is built for production with Vite
- **THEN** `audioWorklet.addModule` loads the emitted worklet asset successfully

### Requirement: Upstream MIT attribution retained

The package SHALL retain the upstream copyright and MIT license notice (Antonio-R1/engine-sound-generator) in a license file and in derivative-work headers of DSP source files.

#### Scenario: License audit

- **WHEN** the published package contents are inspected
- **THEN** `LICENSE.engine-sound-generator` is present and DSP modules carry the derivative-work header

