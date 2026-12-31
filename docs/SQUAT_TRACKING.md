# Squat tracker v0.3

Open `https://<owner>.github.io/<repository>/squat.html` after the GitHub Pages workflow finishes.

## Setup and calibration
1. Mount the phone securely around hip height, far enough away to frame the full body.
2. Use a front three-quarter view with both hips, knees and ankles visible.
3. Start the camera and wait for pose detection.
4. Stand upright and press **Capture standing**. Hold still for 24 stable frames.
5. Move to a comfortable squat bottom position and press **Capture bottom**. Hold still for 24 stable frames.
6. Press **Finish calibration**. Stand tall to arm the counter.
7. Perform controlled bodyweight squats. A rep increments after descent, a detected bottom and return to the personalized standing threshold.

The app requires both knee angles and sufficient confidence. On tracking loss, it pauses and requires a standing re-arm rather than guessing through missing frames.

## Limitations
This is an experimental single-view counter based on MediaPipe pose landmarks, not a biomechanical assessment. Camera angle, occlusion, lighting, clothing and landmark confidence affect results. Calibration does not establish a safe depth or validate exercise form. Do not force a movement to satisfy the app. The browser session does not record or upload camera video.
