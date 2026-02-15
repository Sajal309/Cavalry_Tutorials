# Validation Engine Design

## 1. Goals
- Deterministic pass/fail for each step.
- Return full mismatch list (not first-failure only).
- Human-readable expected vs actual.
- Tolerant numeric checks by default.

## 2. Contracts
### ValidationResult
```js
{
  stepId: string,
  passed: boolean,
  summary: string,
  checks: CheckResult[]
}
```

### CheckResult
```js
{
  checkId: string,
  passed: boolean,
  expected: string,
  actual: string,
  severity: "error" | "warning",
  suggestion?: string
}
```

## 3. Supported Check Types (MVP)
1. `layer_exists`
2. `layer_type_is`
3. `name_matches`
4. `attr_range`
5. `attr_equals_tolerant`
6. `keyframe_exists`
7. `keyframe_value_tolerant`
8. `connection_exists`
9. `manual_confirm`

## 4. Required vs Non-Blocking Checks
- `required: true` (default) participates in gate.
- `required: false` allows informational checks.
- `manual_confirm` can be configured with `nonBlocking: true` to avoid blocking progression when capability is missing.

## 5. Tolerance Rules
- Numeric comparisons support `tolerance` per check.
- If omitted, engine uses default tolerance.
- Ranges (`min`, `max`) are inclusive.

## 6. Failure Messaging Strategy
Every failed check includes:
- exact expected condition,
- actual observed value,
- one concrete suggestion.

## 7. Capability Downgrade Behavior
When host capability is unavailable:
- check fails with clear adapter message if required,
- or downgrades to warning/manual confirmation if step config marks fallback as non-blocking.

## 8. Deterministic Ordering
- Checks evaluated in JSON order.
- Results returned in same order.
- Summary counts computed from returned list.
