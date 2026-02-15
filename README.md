# Cavalry Tutor Panel (MVP)

Cavalry Tutor Panel is a Script UI based, dockable in-app tutorial assistant for Cavalry. It guides users step-by-step, validates real scene state, and unlocks progress like a puzzle workflow.

## What is included
- Data-driven tutorial runtime (`tutorials/*.json`).
- Strict schema (`tutorials/schema/tutorial.schema.json`).
- Step progression engine with persistence.
- Tolerance-aware validation engine.
- Target relinking and fuzzy matching.
- Local telemetry logger (no cloud).
- Sample tutorial: `bouncy_dot_v1`.

## Folder layout
- `docs/` product and technical docs.
- `src/` runtime code (UI/core/adapter/utils).
- `tutorials/schema/` tutorial schema.
- `tutorials/samples/` sample lessons.
- `tests/unit/` unit tests.

## Quick start (local dev)
1. Provide a host API object with Cavalry scene operations.
2. Load tutorial JSON.
3. Boot app via `src/index.js`.

```js
const { boot } = require('./src/index');
const tutorial = require('./tutorials/samples/bouncy_dot_v1.json');

const app = boot({
  hostApi: myCavalryApiBridge,
  tutorialObject: tutorial
});
```

## Architecture highlights
- `CavalrySceneAdapter` isolates host API differences.
- `TutorialEngine` owns progression and persistence.
- `StepRunner` orchestrates resolve/check/autofix.
- `ValidationEngine` evaluates all checks and returns exact mismatch list.

## Known host mapping TODOs
`src/adapters/CavalrySceneAdapter.js` contains explicit TODO markers where host-specific API names and data shapes must be mapped to actual Cavalry scripting APIs.

## Run unit tests
```bash
node tests/unit/validationEngine.test.js
node tests/unit/targetResolver.test.js
node tests/unit/progressStore.test.js
```

## Windows Pro Setup (Direct Run)
Prepare a self-contained package for Cavalry Scripts folder:

```bash
npm run package:cavalry
```

Then copy all files from:
- `dist/cavalry-package`

into your Windows Cavalry Scripts folder (`Scripts > Open Scripts Folder` in Cavalry), and run:
- `CavalryTutorPanel.bootstrap.js`

Notes:
- The bootstrap now expects `bundle + tutorial + bootstrap` in the same folder.
- If your Cavalry API method names differ, update TODO mappings in:
  - `scripts/CavalryTutorPanel.bootstrap.js` (`createHostApiBridge()`).
- If the bootstrap cannot detect its script directory, define `CavalryTutorPanelBootstrapDir` (e.g., `'C:/path/to/Scripts'`) before rerunning; the bootstrap also probes the most common `Cavalry.script.*` path properties when available.

## Starter License Fallback (No Pro scripting)
If your Cavalry license cannot run Script UI scripts, validate tutorials locally with mock scene snapshots:

```bash
npm run mock:run
```

This runs:
- tutorial: `tutorials/samples/bouncy_dot_v1.json`
- scenes: `mock-scenes/bouncy_dot_v1/step_1.json` to `step_5.json`

Custom usage:
```bash
node tools/mockRunner.js --tutorial tutorials/samples/bouncy_dot_v1.json --scene-dir mock-scenes/bouncy_dot_v1
node tools/mockRunner.js --tutorial tutorials/samples/bouncy_dot_v1.json --scene mock-scenes/bouncy_dot_v1/step_3.json --step step_3_position_animation
```

## MVP limitations
- No click interception overlays.
- Relies on scene-state validation only.
- Interpolation introspection may require fallback manual confirmation depending on Cavalry version.
- Local-only persistence and telemetry.
