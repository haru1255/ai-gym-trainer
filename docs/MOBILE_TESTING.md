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
