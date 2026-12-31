# FormLab — AI Gym Trainer

**A mobile-first, browser-based AI fitness tracking project.** FormLab uses the phone camera and MediaPipe Pose Landmarker to map 33 full-body landmarks in real time. The first working milestone is a live skeleton overlay with confidence and basic joint-angle telemetry.

> Status: Preview 0.1.0 · Phase 1 — full-body pose tracking. This is a development prototype, not a validated fitness or medical product.

## First-version capabilities

- Mobile browser camera access (rear/front camera switch)
- Full-body pose estimation with 33 landmarks
- Live skeleton overlay
- Landmark visibility indicator and approximate FPS
- Left/right knee and elbow angle readouts
- Responsive interface and installable PWA shell
- GitHub Pages deployment workflow

## Architecture

This first version is a static web application. Pose inference runs in the browser using MediaPipe Tasks Vision; there is no Python backend and no video upload endpoint. The browser downloads the MediaPipe JavaScript/WASM runtime and pose model from the configured CDNs. MediaPipe's documentation states that input media is processed on-device; it also notes that the SDK sends performance and usage metrics. Review the [MediaPipe privacy notice](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/README.md#privacy-notice) before distributing the app.

```text
Phone camera
    ↓ getUserMedia (HTTPS)
HTML video stream
    ↓ MediaPipe Pose Landmarker (WebAssembly / GPU with CPU fallback)
33 body landmarks
    ├── skeleton renderer (Canvas)
    ├── landmark visibility / confidence display
    └── basic joint-angle telemetry
```

## Run locally on a computer

Python 3 is enough to serve the static files. No pip packages are required.

```bash
cd ai-gym-trainer
python -m http.server 8000
```

Open `http://localhost:8000` in Chrome. Camera access is available on localhost in modern browsers.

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
├── assets/favicon.svg
├── docs/
│   ├── MOBILE_TESTING.md
│   └── ROADMAP.md
├── index.html
├── manifest.webmanifest
├── service-worker.js
└── styles.css
```

## Roadmap

1. Full-body pose tracking (current)
2. Confidence-aware smoothing and movement primitives
3. Squat rep counting with calibration
4. Additional exercises, ROM and tempo
5. Workout sessions, local history and progress dashboard
6. Advanced on-device movement intelligence and coaching cues

## Safety and limitations

- Joint angles shown in this preview are 2D image-plane estimates. They are not calibrated biomechanical measurements and should not be used alone to judge technique or injury risk.
- Occlusion, loose clothing, camera angle, lighting and body position can reduce tracking accuracy.
- Do not use early form cues as safety guarantees or medical advice. Validate each exercise-specific rule before relying on it.
- Camera frames are not recorded or sent to an application backend by this version. The app does fetch code, WASM files and model assets from CDNs; MediaPipe documents SDK usage/performance metrics collection.

## License

No license has been selected yet. Add a license before granting others permission to reuse, modify or distribute the project.
