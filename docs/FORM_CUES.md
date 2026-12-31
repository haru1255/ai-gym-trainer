# Experimental form reminders v0.5

FormLab v0.5 adds a small set of camera-derived geometric reminders to the existing squat and multi-exercise trackers. The rules run in the browser using the current MediaPipe landmarks; there is no additional model or backend.

## Current rules

- **Squat:** asks for a camera/visibility check when left and right knee-angle signals differ substantially.
- **Push-up:** flags a noticeable bend in the shoulder–hip–ankle line from a side view.
- **Lunge:** provides an observation reminder when the torso appears strongly tilted in the camera view.
- **Bicep curl:** provides an observation reminder when the torso appears strongly tilted, suggesting the user check for rocking.
- **Shoulder press:** provides an observation reminder for substantial torso tilt or noticeably different upper-arm positions.

Rules use fixed geometric thresholds and visible landmarks. Cue persistence is stabilized over multiple frames to reduce flicker. Low visibility returns a request to improve the view instead of a form judgement.

## Important limits

These rules have not been validated against expert-labelled exercise videos or evaluated across different bodies, camera positions, clothing, mobility, or equipment. They can produce false positives and false negatives. They do not detect injury risk, establish safe range of motion, assess load selection, or confirm correct technique. A clear/no-reminder state is not a form pass. The cues are training-interface experiments, not medical advice or a substitute for qualified coaching.
