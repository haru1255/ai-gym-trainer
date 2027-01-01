# Mobile testing guide

## Recommended first test

1. Push this repository to GitHub.
2. In GitHub, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source.
3. Push to the `main` branch (or run the workflow manually under **Actions**).
4. Wait for the **Deploy FormLab to GitHub Pages** workflow to complete.
5. Open the generated `https://<owner>.github.io/<repository>/` URL on the phone.
6. Use Chrome on Android or Safari on iOS and grant camera permission.

Camera APIs require a secure context. A GitHub Pages HTTPS URL is suitable. A plain LAN address such as `http://192.168.x.x:8000` is not a secure context on a phone.

## Camera placement

- Use the rear camera first; it is usually easier to position the phone at a distance and frame the whole body.
- Place the phone securely around hip height, approximately 2–3 metres away as a starting point.
- Keep the complete body in frame, including hands and feet.
- Use even front/side lighting and avoid strong backlighting.
- Tap **Flip camera** to switch to the front camera.

## Desktop-only local preview

From the repository root, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` on the same computer. `localhost` is treated as a secure context by modern browsers. For testing the phone camera, use the deployed HTTPS GitHub Pages URL instead.

## Troubleshooting

- **Camera button does nothing / permission error:** verify the page uses HTTPS, then allow camera access in browser site settings.
- **No full body detected:** move farther away, improve lighting, and check that head and feet are fully visible.
- **Black preview:** close any other app using the camera and reload the page.
- **Model load failure:** keep an internet connection available for the first load; the app fetches the MediaPipe runtime and model from their CDNs.
- **Low frame rate:** close other browser tabs, use a modern phone, and test in a cool environment. The first version uses a lightweight model and may fall back from GPU to CPU.


## v0.2 movement-intelligence checks

After pose tracking starts:

1. Confirm the angle-basis badge reports `WORLD 3D` when the model supplies world landmarks. It should report `IMAGE 2D` if the app falls back to image coordinates.
2. Move one knee slowly through a comfortable bend and straighten it. Confirm the knee angle changes smoothly rather than jumping excessively.
3. Confirm hip and elbow angles appear when the corresponding joints are visible.
4. Check the torso-lean estimate while standing upright, then gently inclining the torso. This signal is an image-plane estimate and depends on camera orientation.
5. Use **Reset ranges** to clear the session-observed knee angle spans. Move again and confirm new values are collected.

These checks validate the app display and tracking behaviour only. They do not establish exercise technique, safe joint limits or a clinically valid range-of-motion assessment.


## v0.4 multi-exercise checks

Open `exercise.html` on the phone and select an exercise before starting the camera.

- **Push-up:** use a side view. Capture arms-extended top, then a comfortable bent-elbow bottom.
- **Lunge:** use a side or three-quarter view. Capture standing, then a comfortable lunge bottom. The counter follows the more-flexed visible knee.
- **Bicep curl:** use a front view. Capture arms extended, then a comfortable curl contraction.
- **Shoulder press:** use a front view. Capture a comfortable overhead position, then hands near shoulder level.

For each mode, wait for the 24 stable calibration samples at both positions, finish calibration, return to the start position and complete a slow movement cycle. A repetition is counted after the counter sees the end position and return to the calibrated start.

If tracked joints are occluded or confidence is low, the counter pauses and requires re-entry to the start position. These checks validate software behaviour only, not exercise form or safety.


## v1.0 PWA and reliability checks

1. Open the dashboard, planner, history, progress, squat and exercise pages once while online so the service worker can install and cache the app shell.
2. From each screen, check that **Install FormLab** is available when the browser supports an install prompt. On iPhone/iPad, use Safari → Share → Add to Home Screen.
3. Launch the installed app from the home screen and confirm the start URL opens FormLab in standalone display mode.
4. While online, start and stop the camera on the dashboard, squat and exercise tracker. Switch front/rear camera where available.
5. While camera tracking is active, revoke camera permission or disconnect the active camera where the device supports it. Confirm the screen reports that the camera ended and enables a new start attempt.
6. Visit each main screen once, then enable airplane mode. Confirm cached planner, history and progress screens still open and stored routines/workouts remain visible.
7. Open a route with a query string such as squat.html?routine=... while offline after caching its base page. Confirm the cached page shell is served.
8. Request an uncached page while offline. Confirm FormLab shows the offline page rather than returning dashboard HTML as a script or style response.
9. Restore connectivity, reload, and confirm the new app-shell cache is active after the deployment update.

**Offline boundary:** the app shell and previously cached local screens may work offline. Live pose inference is not offline-capable in v1.0 because MediaPipe runtime/WASM and the pose model are loaded from external CDNs. Complete camera and install checks on the actual device; CI smoke tests cannot validate browser permissions, hardware switching or PWA prompts.
