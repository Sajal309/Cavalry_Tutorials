# Error Handling and Recovery

## 1. Error Categories
- `E_JSON_SCHEMA_INVALID`
- `E_TUTORIAL_LOAD_FAILED`
- `E_TARGET_NOT_FOUND`
- `E_ADAPTER_API_UNAVAILABLE`
- `E_PERSISTENCE_IO_FAILED`

## 2. Error Object Shape
```js
{
  code: string,
  message: string,
  cause?: string,
  recovery: {
    primaryAction: "Retry" | "Relink" | "Reset" | "ContinueFallback",
    detail: string
  },
  meta?: Record<string, any>
}
```

## 3. Recovery Playbooks
### E_JSON_SCHEMA_INVALID
- Cause: tutorial JSON violates schema.
- UI action: show first schema issue and path.
- Recovery: `Retry` with corrected file.

### E_TUTORIAL_LOAD_FAILED
- Cause: file read/parse failure.
- UI action: prompt re-open, keep panel state safe.
- Recovery: `Retry`.

### E_TARGET_NOT_FOUND
- Cause: target layer missing after rename/delete.
- UI action: open relink prompt with fuzzy candidates.
- Recovery: `Relink` or `Reset` step.

### E_ADAPTER_API_UNAVAILABLE
- Cause: host method unsupported in current Cavalry version.
- UI action: show capability downgrade message.
- Recovery: `ContinueFallback` if available, else `Retry` after version change.

### E_PERSISTENCE_IO_FAILED
- Cause: save/load corruption or write failure.
- UI action: keep in-memory session active.
- Recovery: backup bad file and `Reset` persisted state.

## 4. Principles
- Never crash the panel on validation/path errors.
- Preserve recoverable progress when possible.
- Always provide a user action, never dead-end.
