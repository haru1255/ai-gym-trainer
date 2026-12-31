# Product roadmap

## Phase 1 — Full-body pose tracking (current)
- [x] Mobile-first camera preview with rear/front camera switching
- [x] MediaPipe Pose Landmarker integration (33 landmarks)
- [x] Live skeleton overlay and landmark visibility indicator
- [x] Basic left/right knee and elbow angle telemetry
- [x] GitHub Pages deployment workflow
- [ ] Validate on target Android and iOS devices

## Phase 2 — Movement primitives
- [ ] Landmark smoothing and confidence-aware filtering
- [ ] 2D and world-coordinate angle comparison
- [ ] Rep-state machine with configurable thresholds
- [ ] Squat tracking with explicit calibration
- [ ] Unit tests using recorded landmark sequences (not camera footage)

## Phase 3 — Exercise intelligence
- [ ] Push-up, lunge, curl and shoulder-press state machines
- [ ] Range-of-motion and tempo measurements
- [ ] Exercise-specific setup and camera guidance
- [ ] Form cues with uncertainty and confidence display

## Phase 4 — Workout product
- [ ] Workout plans, sets, reps and rest intervals
- [ ] Local workout history and export
- [ ] Trends and progress dashboard
- [ ] Optional installable PWA experience

## Phase 5 — Advanced capabilities
- [ ] On-device movement classification
- [ ] More than one camera angle where useful
- [ ] Multiple-person mode (separate model and UX validation)
- [ ] Optional native Android app if browser limits become material
