# Multi-exercise tracker v0.6

Open `https://<owner>.github.io/<repository>/exercise.html` after GitHub Pages deployment.

## Supported exercise modes

- **Push-up:** average of visible elbow angles. Start with arms extended; capture a comfortable bent-elbow bottom. Side profile is recommended.
- **Lunge:** tracks the more-flexed visible knee. Capture standing, then a comfortable lunge bottom. A side or three-quarter view is recommended.
- **Bicep curl:** average of visible elbow angles. Capture arms extended, then a comfortable curl contraction. Front view is recommended.
- **Shoulder press:** average of visible elbow angles. Capture overhead extension, then the hands-near-shoulder bottom position. Front view is recommended.

## Setup

1. Open the HTTPS GitHub Pages page on your phone.
2. Choose an exercise before starting the camera.
3. Secure the phone and use the camera view shown in the setup guide.
4. Start the camera and wait for pose detection.
5. Capture the exercise-specific start position. Hold steady for 24 frames.
6. Capture the end position. Hold steady for 24 frames.
7. Finish calibration, return to the start position, and perform controlled repetitions.
8. Change the exercise to clear its calibration and begin a new exercise session.

Symmetric arm exercises use the average of available left/right elbow measurements. Lunges use the more-flexed visible knee so the nearer/front leg can drive the signal. If key landmarks disappear, the counter pauses and requires a return to the calibrated start position.

## Experimental live reminders

The page now shows limited, rule-based movement reminders for visible torso tilt and selected joint-alignment signals. The cue engine requires stable landmarks and waits several frames before changing its message. These are geometric prompts, not validated form grading. A clear/no-reminder state does not mean the repetition is correct. See [Form cue scope](FORM_CUES.md).

## Workout logging

Start a workout in the Workout Intelligence panel. After the rep counter detects a complete set, select a rest duration and choose Log completed set. The set is stored in this browser and the rest countdown begins. When finished, choose Finish workout. Open history.html to review completed sessions or export the data to CSV. Workout history is not synced between devices.

## Limitations

The angle values are single-camera MediaPipe estimates, not calibrated biomechanics. Camera perspective, occlusion, clothing, lighting and confidence influence results. These counters identify a movement cycle only; they do not grade form, verify exercise safety or replace a qualified trainer. The experimental reminders can be wrong or incomplete. Video frames are not recorded or uploaded by this page.
