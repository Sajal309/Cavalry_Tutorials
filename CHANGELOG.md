# Changelog

## 0.1.0 - 2026-02-13
- Initial production-ready MVP scaffold for Cavalry Tutor Panel.
- Added full docs set (PRD, tech spec, validation, errors, QA, telemetry, security, roadmap).
- Added strict tutorial JSON schema and 5-step `bouncy_dot_v1` sample.
- Implemented modular runtime:
  - Script UI panel scaffolding
  - Tutorial state machine
  - Validation engine with 9 check types
  - Target resolver with relink + fuzzy matching
  - Step runner with optional autofix actions
  - Cavalry adapter with capability checks and TODO host mappings
  - Persistence with corruption backup recovery
  - Local telemetry logger
- Added unit tests for validation engine, target resolver, and progress store.
- Added Starter-license fallback harness:
  - `tools/mockRunner.js` for local tutorial validation without Cavalry scripting.
  - `mock-scenes/bouncy_dot_v1/` sample scene snapshots for each tutorial step.
  - `npm run mock:run` convenience command.
- Added Windows-ready packaging flow:
  - `tools/packageForCavalry.js` to build and assemble a self-contained package.
  - `npm run package:cavalry` to generate `dist/cavalry-package`.
  - Bootstrap script now resolves bundle/tutorial relative to its own folder (no hardcoded Mac paths).
