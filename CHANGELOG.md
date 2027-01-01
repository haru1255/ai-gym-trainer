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

## 0.7.0 — Progress analytics and personal records

- Added weekly activity charts, last-30-day summaries and workout streaks.
- Added adjustable weekly workout and repetition goals.
- Added exercise bests for repetitions and external load.
- Added optional external load per set and estimated kg-reps volume.
- Extended CSV export with load values and added a progress dashboard.

> Training load is external load multiplied by repetitions; it does not represent bodyweight work or physiological effort. Analytics are based only on completed logged sets.

## 0.8.0 — Smart workout planner

- Added reusable routine creation, editing and deletion.
- Added supported exercise targets for sets, reps, rest and external load.
- Added full-body, upper-body and lower-body starter templates.
- Added a Monday–Sunday routine schedule.
- Added routine launch into the squat or multi-exercise tracker and saved plan snapshots in workout history.
- Added planner CRUD, schedule validation and template tests.

> Routines and weekly schedules are stored locally on this browser and are not cloud-synced. Starter targets are editable planning examples, not individualized prescriptions.

## 0.9.0 — Adaptive training intelligence

- Added planned-versus-completed analysis based on the routine snapshot saved with each workout.
- Added target attainment scoring that caps credit at planned reps and ignores extra sets.
- Added 90-day exercise rep trends across completed logged workouts.
- Added conservative, review-only progression prompts after two successful sessions with matching planned targets.
- Expanded unit tests for partial sets, repeated exercises, trends and progression thresholds.

> Scores describe logged target attainment, not exercise form or effort. Suggestions do not change routines and are not coaching or medical advice.

## 1.0.0 — Stability and mobile experience

- Added a shared PWA install flow to all app screens and iOS Add to Home Screen guidance.
- Added manifest and Apple mobile web-app metadata to tracker, planner, history and progress pages.
- Added a versioned app-shell cache containing all primary pages, local modules, styles and install icons.
- Improved offline navigation with query-safe cached page lookup and a dedicated offline fallback.
- Limited old-cache cleanup to FormLab cache versions instead of deleting unrelated origin caches.
- Added camera track-ended recovery to the dashboard, squat and multi-exercise trackers.
- Added automated smoke checks for offline shell files, local imports, app-page PWA metadata and manifest icons.

> Core screens can be available offline after caching, but live pose inference still requires the MediaPipe runtime and model from online CDNs. Camera behaviour must still be field-tested on physical devices.
