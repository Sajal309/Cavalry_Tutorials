# Security and Packaging Notes

## 1. Security Model (MVP)
- Local-only tutorial and telemetry handling.
- No outbound networking requirement.
- JSON schema validation before execution.
- Limited action set for Auto-Apply.

## 2. Input Safety
- Treat tutorial JSON as untrusted input.
- Reject unknown check/action types in strict mode.
- Surface invalid schema path to user.

## 3. Persistence Safety
- Writes scoped to plugin local storage path.
- Corruption recovery creates backup before reset.
- Avoid executing code from tutorial payload.

## 4. Packaging
- Ship as Script UI package with:
  - `src/` runtime JS
  - `tutorials/schema/` schema
  - optional `tutorials/samples/`
  - `docs/` for maintainers

## 5. Versioning
- SemVer for panel release.
- Tutorial schema has its own version field.
- Adapter capability table tracks tested Cavalry versions.

## 6. Future Hardening
- Add tutorial signature verification.
- Optional allowlist for autofix actions.
- Add structured integrity checks for persisted state.
