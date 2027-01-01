# FormLab — AI Gym Trainer

**A mobile-first, browser-based AI fitness tracking project.** FormLab uses the phone camera and MediaPipe Pose Landmarker to map 33 full-body landmarks in real time. Version 1.0 focuses on a reliable installable mobile web app, shared install flow, offline app-shell caching and improved camera-stream recovery.

> Status: Preview 1.0.0 · Stability and mobile experience release. This is a development prototype, not a validated fitness or medical product.

## v0.8 capabilities

- Mobile browser camera access (rear/front camera switch)
- Full-body pose estimation with 33 landmarks and live skeleton overlay
- Confidence-aware smoothing for image and world landmarks
- World-coordinate 3D joint angles when available, with 2D fallback
- Left/right knee, hip and elbow angle readouts
- Torso lean estimate and bilateral knee-angle difference
- Session-observed minimum, maximum and angular span for knees, with reset control
- Responsive interface, installable PWA shell and GitHub Pages deployment workflow
- Calibrated squat counter with standing and comfortable-bottom capture
- Live standing, descending, bottom, ascending and tracking-recovery phases
- Last-repetition tempo and confidence-based pause/re-arm behaviour
- Dedicated mobile screen at `squat.html`
- Multi-exercise tracker for push-ups, lunges, bicep curls and shoulder presses
- Exercise-specific joint selection, camera guidance and start/end calibration
- Separate multi-exercise screen at `exercise.html`
- Confidence-aware cycle counting, partial-movement rejection and rep tempo
- Experimental, rule-based movement reminders for squat, push-up, lunge, curl and shoulder press
- Frame-stabilized cue display to reduce flicker
- Pose visibility prompts when a rule cannot be evaluated reliably
- Workout sessions with per-exercise set numbering and rep logging
- Configurable 30–120 second rest intervals with a live countdown
- Device-local workout history, totals and downloadable CSV export
- Optional external load (kg) recorded per set
- Weekly repetitions and workout activity charts
- Current and longest workout streaks
- Exercise-specific personal records and estimated external-load volume
- Adjustable weekly workout and repetition goals
- Reusable workout routines with supported exercises, set/rep/rest and load targets
- Starter templates for full-body, upper-body and lower-body sessions
- Monday–Sunday routine schedule with one-tap launch into the right tracker
- Planned routine targets carried into a workout session and saved with its history
- Planned-versus-completed scoring from saved routine snapshots, capped at planned set targets
- Exercise-specific rep trends over the latest 90 days of logged workouts
- Review-only progression prompts after two recent successful sessions with matching targets
- Install prompt available from all app screens, with iOS Add to Home Screen guidance
- Versioned offline app-shell cache for core pages, styles, modules and install icons
- Offline fallback page with a clear explanation of camera-model connectivity requirements
- Camera stream-ended recovery on dashboard, squat and multi-exercise trackers

## Architecture

This first version is a static web application. Pose inference runs in the browser using MediaPipe Tasks Vision; there is no Python backend and no video upload endpoint. The browser downloads the MediaPipe JavaScript/WASM runtime and pose model from the configured CDNs. MediaPipe's documentation states that input media is processed on-device; it also notes that the SDK sends performance and usage metrics. Review the [MediaPipe privacy notice](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/README.md#privacy-notice) before distributing the app.

```text
Phone camera
    ↓ getUserMedia (HTTPS)
HTML video stream
    ↓ MediaPipe Pose Landmarker (WebAssembly / GPU with CPU fallback)
33 body landmarks
    ├── skeleton renderer (Canvas)
    ├── confidence-aware landmark smoothing
    ├── 3D joint-angle estimates / 2D fallback
    ├── torso lean and bilateral difference signals
    ├── session-observed angle spans (not exercise-specific ROM)
    ├── calibrated squat state machine and repetition counter
    ├── exercise-specific joint signals and calibrated multi-exercise counters
    └── conservative form-cue rules with confidence and visibility prompts
```

## Run movement unit tests

Node.js 20 or newer is used only for the built-in test runner; the deployed web app has no Node runtime requirement.

```bash
npm test
```

## Run locally on a computer

Python 3 is enough to serve the static files. No pip packages are required.

```bash
cd ai-gym-trainer
python -m http.server 8000
```

Open `http://localhost:8000` in Chrome. Camera access is available on localhost in modern browsers.

## Install and offline behaviour

- Open any FormLab page in a supported browser over HTTPS and use the **Install FormLab** prompt when the browser offers installation. On iPhone/iPad, open the page in Safari, tap Share, then choose **Add to Home Screen**.
- The service worker caches the app shell and primary screens after the first successful online visit. Previously cached planner, history and progress screens can open offline.
- Live camera pose tracking still requires the MediaPipe JavaScript/WASM runtime and pose model from their CDNs. This release does not cache those external assets for offline inference. The first model load requires an internet connection.
- Workout history, routines and settings remain in local browser storage on this device. Installing the PWA does not sync data across browsers or devices.

## Run on your phone

For phone camera access, deploy the repository to GitHub Pages and open its **HTTPS** URL on the phone. A plain local-network HTTP URL (for example, `http://192.168.1.10:8000`) is not a secure context and normally cannot access the camera.

1. Push the project to a GitHub repository named `ai-gym-trainer`.
2. In **Settings → Pages**, select **GitHub Actions** as the deployment source.
3. Push to `main`; the included workflow deploys the site.
4. Open the Pages URL on your phone and allow camera access.

See [Mobile testing guide](docs/MOBILE_TESTING.md).

## Important camera guidance

- Use the rear camera to start, with the phone secured on a tripod or stable support.
- Start around 2–3 metres away and keep the entire body, hands and feet visible.
- Position the camera around hip height and use even lighting.
- Never balance a phone in an unsafe position while exercising.

## Project structure

```text
ai-gym-trainer/
├── .github/workflows/deploy.yml
├── app.js
├── pwa.js
├── offline.html
├── movement.js
├── squat.js
├── squat-app.js
├── squat.html
├── exercise.js
├── exercise-app.js
├── exercise.html
├── form-analysis.js
├── workout.js
├── training-intelligence.js
├── history.html
├── history-app.js
├── progress.html
├── progress-app.js
├── planner.js
├── planner.html
├── planner-app.js
├── package.json
├── tests/
│   ├── planner.test.js
│   ├── pwa.test.js
│   ├── training-intelligence.test.js
│   ├── movement.test.js
│   ├── squat.test.js
│   ├── exercise.test.js
│   ├── form-analysis.test.js
│   └── workout.test.js
├── assets/favicon.svg
├── docs/
│   ├── FORM_CUES.md
│   ├── MOBILE_TESTING.md
│   ├── PLANNER.md
│   ├── ROADMAP.md
│   └── WORKOUTS.md
├── index.html
├── manifest.webmanifest
├── service-worker.js
└── styles.css
```

## Roadmap

1. Full-body pose tracking and camera validation (implemented)
2. Confidence-aware smoothing, joint-angle signals and observed angle spans (implemented)
3. Calibrated squat rep counting and phase tracking (implemented)
4. Push-up, lunge, curl and press tracking with exercise-specific calibration (implemented)
5. Experimental camera-derived reminders with visibility checks (implemented, unvalidated)
6. Workout sessions, local history and CSV export (implemented)
7. Weekly progress analytics, goals, streaks and personal records (implemented)
8. Smart routine builder, starter templates and weekly schedule (implemented)
9. Adaptive program progression and long-term comparisons (v0.9 planned-target analysis and exercise trends implemented)

## Safety and limitations

- Joint angles prefer MediaPipe world landmarks when available; otherwise they fall back to 2D image-plane estimates. Neither output is a calibrated biomechanical measurement. The displayed session angle span is only the minimum-to-maximum observed value during the current camera session; it is not an exercise-specific range-of-motion score.
- Occlusion, loose clothing, camera angle, lighting and body position can reduce tracking accuracy.
- Squat and multi-exercise counters use personalized joint-angle references and are experimental. They count movement cycles but do not grade form, detect injury risk or guarantee safe joint ranges.
- The v0.5 reminders are simple geometric heuristics, not a trained or validated form model. They are camera-angle dependent and may be wrong or incomplete. A clear/no-reminder state is not a form pass. Do not use them as safety guarantees or medical advice.
- Workout sets, repetitions, optional external load, weekly goals, progress metrics, routines and schedules are stored in this browser's local storage. They are not synced to another device or uploaded to an application backend. Clearing site data removes this history.
- Planned workout scores compare logged repetitions with the saved routine snapshot. They do not evaluate movement quality, exertion, recovery or safety. Progression prompts require two consecutive successful planned sessions with matching targets and are optional review prompts; they never change a routine automatically.
- Camera frames are not recorded or sent to an application backend by this version. The app does fetch code, WASM files and model assets from CDNs; MediaPipe documents SDK usage/performance metrics collection.

## License

No license has been selected yet. Add a license before granting others permission to reuse, modify or distribute the project.
