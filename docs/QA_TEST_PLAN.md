# QA Test Plan

## 1. Scope
Validate MVP behavior for tutorial flow, state validation, persistence, relinking, and API fallbacks.

## 2. Test Matrix
### 2.1 Happy Path
- Load `bouncy_dot_v1.json`.
- Complete all five steps with valid scene actions.
- Verify completion screen and `tutorial_completed` log.

### 2.2 Per-Step Failure Cases
- Intentionally break each step condition.
- Verify exact mismatch text and actionable suggestion.
- Confirm `Next Step` remains disabled on blocking failure.

### 2.3 Relink Flow
- Rename `Dot` after step 1.
- Run check and verify target-not-found path.
- Relink candidate and verify subsequent checks pass.

### 2.4 Delete Recovery
- Delete target layer mid-tutorial.
- Confirm relink options shown.
- Confirm reset-step path recovers flow.

### 2.5 Persistence/Resume
- Complete steps 1-2, restart panel/app.
- Verify resume at step 3 for same tutorial + scene fingerprint.

### 2.6 Reset
- Reset current step and verify attempts increment behavior stays correct.
- Reset full tutorial and verify fresh state.

### 2.7 Capability Fallback
- Simulate missing interpolation API.
- Step 5 should show manual confirmation fallback and remain non-blocking.

### 2.8 Corruption Recovery
- Corrupt progress JSON file manually.
- Verify backup file is created and state resets safely.

## 3. Regression Risks
- Fuzzy match false positives in dense scenes.
- Host API changes that alter layer/keyframe shape.
- Non-deterministic ordering from adapter layer retrieval.

## 4. Exit Criteria
- All unit tests pass.
- Manual matrix above passes once on target Cavalry version.
- No crash on malformed tutorial and missing capabilities.
