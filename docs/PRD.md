# Cavalry Tutor Panel - Product Requirements Document

## 1. Summary
Cavalry Tutor Panel is a dockable in-app tutorial assistant for Cavalry. It converts tutorial content into interactive steps that users complete directly in their scene, with deterministic checks and immediate, precise feedback.

## 2. Problem
Beginner users struggle to map passive tutorials (video/PDF) to exact actions inside their own scene. They need guided, verifiable progress.

## 3. Vision
Turn onboarding into a puzzle-like flow:
1. Show one clear instruction.
2. Let user act in scene.
3. Validate scene state with tolerance-aware checks.
4. Unlock next step only when requirements pass.

## 4. Target Users
- Beginner motion designers learning Cavalry basics.
- Intermediate users learning procedural setups.
- Studio teams onboarding juniors.

## 5. Success Criteria (MVP)
- User can complete a 5-step tutorial fully inside panel.
- Each failed step returns exact mismatch details.
- Progress resumes after restart for same tutorial + scene.
- Relink flow recovers from rename/delete without restarting.

## 6. Core User Journey
1. User opens panel and loads local tutorial JSON.
2. Panel shows current step + progress.
3. User performs action in scene.
4. User clicks `Check Step`.
5. Validation engine returns pass/fail + mismatch list.
6. On pass, next step unlocks.
7. User completes tutorial and sees completion state.

## 7. Functional Requirements
- FR1 Load local tutorial JSON (schema validated).
- FR2 Render step instruction + progress UI.
- FR3 Validate scene state using check rules.
- FR4 Unlock next step on pass.
- FR5 Show precise mismatch + suggestion on fail.
- FR6 Focus/select target layer.
- FR7 Auto-Apply supported per-step actions.
- FR8 Persist progress by `tutorialId + sceneFingerprint`.
- FR9 Reset step and full reset flow.
- FR10 Handle known failures with recovery actions.

## 8. Non-Functional Requirements
- Deterministic and stable check outcomes.
- Tolerance-based numeric comparisons by default.
- Fast enough for simple scenes (<100ms typical step check in local testing target).
- Local/offline operation (no cloud dependency).
- Modular architecture for future host/API changes.

## 9. Out of Scope (MVP)
- Native C++ overlays and click interception.
- Cloud sync and account-based storage.
- Multiplayer/tutorial sharing backend.
- Universal AI-generated checks for arbitrary scenes.

## 10. MVP Deliverables
- Script UI app scaffold with modular core engine.
- JSON schema + sample tutorial.
- Unit tests for key correctness paths.
- Documentation for architecture, validation, QA, telemetry, security, roadmap.
