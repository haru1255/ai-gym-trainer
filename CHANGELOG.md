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
