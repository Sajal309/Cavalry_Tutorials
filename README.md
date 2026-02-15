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

## Windows Setup (Direct `.js` + Optional `.jsc` Export)
Prepare a self-contained package for Cavalry Scripts folder:

```bash
npm run package:cavalry
```

Then copy all files from:
- `dist/cavalry-package`

into your Windows Cavalry Scripts folder (`Scripts > Open Scripts Folder` in Cavalry), and run:
- `CavalryTutorPanel.bootstrap.js`

To generate an encrypted distributable for Starter/Basic runtime:
1. Open Cavalry JavaScript Editor.
2. Run `dist/cavalry-package/CavalryTutorPanel.export-jsc.js`.
3. It encrypts every `*.bootstrap.js` entry script in that folder to `*.bootstrap.jsc`.
4. Use/distribute the generated `*.bootstrap.jsc` file(s).
5. If it says source files are missing, run `CavalryTutorPanelExportDir = 'C:/path/to/your/Scripts'` first, then run the exporter again.

Notes:
- The bootstrap now expects `bundle + tutorial + bootstrap` in the same folder.
- If your Cavalry API method names differ, update TODO mappings in:
  - `scripts/CavalryTutorPanel.bootstrap.js` (`createHostApiBridge()`).
- If the bootstrap cannot detect its script directory, define `CavalryTutorPanelBootstrapDir` (e.g., `'C:/path/to/Scripts'`) before rerunning; the bootstrap also probes the most common `Cavalry.script.*` path properties when available.

## Starter/Basic Fallback (No Access To Encryption)
If you cannot access `api.encryptFile` (for example, no Pro/Try Pro session available to generate `.jsc`), validate tutorials locally with mock scene snapshots:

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

## Scenery Ingestion Pipeline (.cv + video links)
Use the built-in crawler to collect `.cv` scene files from `scenery.io`, pair them with likely animation video links, and save a local catalog.

Default run (crawl + download):
```bash
npm run scenery:ingest
```

Dry run (crawl only, no downloads):
```bash
npm run scenery:ingest -- --download false
```

Useful options:
```bash
npm run scenery:ingest -- --start-url https://scenery.io/ --max-pages 300 --max-depth 5 --out-dir tutorials/scenery
```

Outputs:
- `tutorials/scenery/index.json` catalog (`cvUrl`, `bestVideoUrl`, all discovered `videoUrls`, source pages, download status).
- `tutorials/scenery/files/` downloaded `.cv` files (when `--download true`).

## LangChain Agent API Integration
The repo now includes API clients to generate tutorial JSON through your LangChain agent using `.cv` + video URL input.

Environment setup:
1. Edit `.env` and set:
   - `LANGCHAIN_AGENT_API_URL`
   - `LANGSMITH_API_KEY` (preferred for LangGraph PAT auth)
   - `LANGCHAIN_API_KEY` (optional fallback)
   - `LANGCHAIN_API_KEY_HEADER` (`X-API-Key` for Agent Builder/LangGraph)
   - `LANGCHAIN_AUTH_SCHEME` (`langsmith-api-key` for Agent Builder/LangGraph)
   - `LANGGRAPH_ASSISTANT_ID` (assistant UUID or registered graph name)
2. Keep `.env` private (`.gitignore` already excludes it).
3. Do not use placeholder values like `your-langchain-agent-endpoint.example.com` or `<your-video-link>`.

Endpoint mode:
- `LANGCHAIN_REQUEST_MODE=auto` works for both:
  - LangServe endpoints (auto-uses `/invoke` when needed)
  - LangGraph Cloud deployment URLs (auto-uses `/runs/wait` when needed)
- For LangGraph/Agent Builder, keep `LANGCHAIN_API_KEY_HEADER=X-API-Key` and `LANGCHAIN_AUTH_SCHEME=langsmith-api-key`.
- Only set `LANGCHAIN_PASSTHROUGH_HEADERS_JSON` when your trigger explicitly requires extra headers; do not keep placeholder template values.

Generate one tutorial from one `.cv` file:
```bash
npm run langchain:generate -- --cv-file "/absolute/path/to/file.cv" --video-url "https://example.com/video"
```

If the agent returns plain step text instead of tutorial JSON, the tool auto-converts that text into a valid tutorial schema (guidance-first `manual_confirm` steps).
Use `--strict-json true` to disable this fallback, and `--raw-response-out /tmp/agent-response.json` to inspect raw API output.

If your deployment has multiple assistants/graphs, override per run:
```bash
npm run langchain:generate -- --assistant-id deep_agent --cv-file "/absolute/path/to/file.cv" --video-url "https://example.com/video"
```

Generate tutorials in batch from the scenery catalog:
```bash
npm run langchain:generate:catalog -- --catalog tutorials/scenery/index.json --out-dir tutorials/generated
```

Useful batch options:
```bash
npm run langchain:generate:catalog -- --limit 10 --only-downloaded true --require-video true
```

Outputs:
- `tutorials/generated/*.json` generated tutorial files.
- `tutorials/generated/index.json` generation manifest for success/failure tracking.

## MVP limitations
- No click interception overlays.
- Relies on scene-state validation only.
- Interpolation introspection may require fallback manual confirmation depending on Cavalry version.
- Local-only persistence and telemetry.
