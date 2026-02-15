# Cavalry Tutor Panel - Technical Specification

## 1. Architecture
### 1.1 Modules
- UI Layer (`src/ui/*`): panel rendering, user actions.
- Tutorial Engine (`src/core/TutorialEngine.js`): app state machine and progression.
- Step Runner (`src/core/StepRunner.js`): target resolution + validation + autofix orchestration.
- Validation Engine (`src/core/ValidationEngine.js`): deterministic check evaluation.
- Target Resolver (`src/core/TargetResolver.js`): relink + fuzzy resolution.
- Scene Adapter (`src/adapters/CavalrySceneAdapter.js`): host API compatibility layer.
- Persistence (`src/persistence/ProgressStore.js`): local resume data with corruption recovery.
- Utilities (`src/utils/*`): guardrails, logging, fuzzy matching, fingerprinting.

### 1.2 Data Flow
1. Tutorial JSON loaded and schema-validated.
2. Scene fingerprint generated from adapter.
3. State initialized or restored from persistence.
4. User checks step.
5. StepRunner resolves target, ValidationEngine runs checks.
6. TutorialEngine updates progression and stores state.
7. UI re-renders from current state and result.

## 2. State Model
```js
AppState {
  tutorialId: string,
  sceneFingerprint: string,
  currentStepIndex: number,
  completedSteps: string[],
  relinkMap: Record<string, string>,
  attemptsPerStep: Record<string, number>,
  startedAt: number,
  lastUpdatedAt: number
}
```

## 3. Adapter Contract
Adapter methods are intentionally host-agnostic.
- `getLayers()`
- `findLayerById(id)`
- `findLayersByNameFuzzy(name)`
- `findLayersByType(type)`
- `getAttribute(layerId, attrPath)`
- `setAttribute(layerId, attrPath, value)`
- `createLayer(type, options)`
- `connect(fromEndpoint, toEndpoint)`
- `getConnections(layerId?)`
- `getKeyframes(layerId, attrPath)`
- `selectLayer(layerId)`
- `renameLayer(layerId, name)`

## 4. Capability Detection
`CavalrySceneAdapter` exposes a capability map for graceful fallback.
Examples:
- No interpolation introspection => downgrade to manual confirm.
- No keyframe API => keyframe checks fail with actionable adapter warning.
- Missing selection API => `Focus Layer` action shows fallback message.

## 5. Performance Strategy
- Validate only current step.
- Resolve only target-relevant layers.
- Avoid full-scene deep scans unless required.
- Keep fuzzy matching bounded and deterministic.
- Debounce repeated check clicks in UI layer.

## 6. Extensibility
- New check types: add evaluator in `ValidationEngine` map.
- New tutorial: JSON only, no code changes.
- New host API version: adapter-only change path.

## 7. Determinism Rules
- Stable sort for candidates and checks.
- Tolerance defaults standardized.
- Fully explicit validation results (no silent pass/fail).
