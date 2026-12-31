# Changelog

## 0.2.0 — Movement intelligence

- Added confidence-aware exponential landmark smoothing for image and world coordinates.
- Added 3D joint angles where MediaPipe world landmarks are available, with 2D fallback.
- Added hip, knee and elbow angle telemetry.
- Added torso lean and left/right knee-angle difference signals.
- Added session-observed min/max angle spans and a reset control.
- Added synthetic-landmark unit tests using Node.js built-in test runner.

> The observed angle span is not an exercise-specific range-of-motion score.

## 0.3.0 — Calibrated squat tracking

- Added standing and bottom-position calibration for squat repetitions.
- Added descending, bottom, ascending and tracking-recovery phases.
- Added repetition count, tempo and confidence checks.

## 0.4.0 — Multi-exercise tracking

- Added push-up, lunge, bicep-curl and shoulder-press tracking.
- Added exercise-specific joint selection and camera-position guidance.
- Added start/end position calibration and repetition tempo.
- Added confidence-aware pause/re-arm behaviour and automated tests.

> Exercise counters are experimental movement-cycle trackers, not form or safety assessments.

## 0.5.0 — Experimental live form cues

- Added conservative, rule-based reminders for squat, push-up, lunge, curl and shoulder press.
- Added visibility/pose-quality prompts when required landmarks cannot be evaluated.
- Added frame-stabilized cue display to reduce flicker.
- Added synthetic landmark tests for supported rules and cue stabilization.

> These geometric reminders are not validated form grading, biomechanics, medical advice or injury-risk detection. A clear state does not certify technique.

## 0.6.0 — Workout intelligence

- Added device-local workout sessions and per-exercise set logging.
- Added configurable rest intervals with a live countdown and early skip.
- Added workout history summaries and CSV export.
- Added squat and multi-exercise tracker integration.
- Added automated storage, validation, rest-timing and CSV tests.

> Workout history stays in the browser local storage on the device. It is not cloud-synced.
