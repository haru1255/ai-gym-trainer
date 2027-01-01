# Product roadmap

## Phase 1 — Full-body pose tracking (implemented)
- [x] Mobile-first camera preview with rear/front camera switching
- [x] MediaPipe Pose Landmarker integration (33 landmarks)
- [x] Live skeleton overlay and landmark visibility indicator
- [x] Basic left/right knee and elbow angle telemetry
- [x] GitHub Pages deployment workflow
- [ ] Validate on target Android and iOS devices

## Phase 2 — Movement primitives (v0.2 implemented in part)
- [x] Landmark smoothing and confidence-aware filtering
- [x] Prefer world-coordinate joint angles with image-plane fallback
- [x] Knee, hip and elbow angle telemetry
- [x] Torso lean and bilateral knee-angle difference
- [x] Session-observed angle spans with reset
- [x] Unit tests for core movement calculations (synthetic landmarks)
- [ ] Rep-state machine with configurable thresholds
- [ ] Squat tracking with explicit calibration and recorded landmark-sequence tests

## Phase 3 — Exercise intelligence
- [x] Push-up, lunge, bicep-curl and shoulder-press calibrated counters
- [x] Exercise-specific joint selection, setup guidance and tempo display
- [x] Exercise-specific setup and camera guidance
- [x] Experimental rule-based form reminders with uncertainty and visibility display
- [ ] Validate exercise-specific rules against real-world video and qualified coaching review

## Phase 4 — Workout product
- [x] Workout sessions with per-exercise set and rep logging
- [x] Rest intervals and live rest countdown
- [x] Local workout history and CSV export
- [x] Weekly activity dashboard, workout streaks and personal records
- [x] Adjustable weekly workout and repetition goals
- [x] Optional external load logging and CSV export
- [x] Reusable workout routines and starter templates
- [x] Weekly calendar scheduling and routine launch into the tracker
- [x] Planned-versus-completed workout analysis, 90-day exercise trends and conservative two-session progression prompts (v0.9; review-only)
- [x] Installable PWA metadata and install flow on all app pages
- [x] Versioned offline app-shell cache, deep-link fallback and offline explanation page
- [ ] Validate install, offline navigation and app updates on target Android and iOS devices

## Phase 5 — Advanced capabilities
- [ ] On-device movement classification
- [ ] More than one camera angle where useful
- [ ] Multiple-person mode (separate model and UX validation)
- [ ] Optional native Android app if browser limits become material
