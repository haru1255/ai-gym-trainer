# Changelog

## 0.2.0 — Movement intelligence

- Added confidence-aware exponential landmark smoothing for image and world coordinates.
- Added 3D joint angles where MediaPipe world landmarks are available, with 2D fallback.
- Added hip, knee and elbow angle telemetry.
- Added torso lean and left/right knee-angle difference signals.
- Added session-observed min/max angle spans and a reset control.
- Added synthetic-landmark unit tests using Node.js built-in test runner.

> The observed angle span is not an exercise-specific range-of-motion score.
