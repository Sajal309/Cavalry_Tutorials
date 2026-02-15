# Local Telemetry Plan (No Cloud)

## 1. Goals
- Understand where learners fail.
- Improve tutorial quality and hint accuracy.
- Keep all data local by default.

## 2. Event Catalog
- `tutorial_started`
- `step_checked`
- `step_passed`
- `step_failed`
- `hint_opened`
- `autofix_used`
- `tutorial_completed`
- `tutorial_abandoned`

## 3. Event Shape
```js
{
  event: string,
  ts: number,
  tutorialId?: string,
  stepId?: string,
  sceneFingerprint?: string,
  payload?: Record<string, any>
}
```

## 4. Storage Strategy
- In-memory ring buffer (default).
- Optional export to JSON file from panel.
- No network transmission.

## 5. Privacy
- No personal identifiers.
- Scene fingerprint is hashed and local-only.
- User controls export action.

## 6. Metrics Derived Locally
- Step failure rate.
- Avg attempts per step.
- Hint usage frequency.
- Completion rate per tutorial.
