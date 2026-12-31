# Smart workout planner v0.8

## Create a routine

Open `planner.html`. You can create a routine from scratch or add one of the starter templates:

- **Full Body Basics:** squat, push-up, lunge and curl.
- **Upper Body:** push-up, bicep curl and shoulder press.
- **Lower Body:** squat and lunge.

Each routine exercise stores a target number of sets, target repetitions, rest duration and optional external load in kg. You can edit and delete saved routines. The supported movement list matches the current FormLab trackers.

## Schedule the week

Assign one routine to each day from Monday to Sunday. Leave a day as Rest / Unassigned when you do not want a scheduled session. The planner highlights today's scheduled routine and provides a one-tap start link.

## Start a planned workout

Starting a routine opens the appropriate tracker based on its first exercise. The routine snapshot is carried into the active workout. The tracker shows the selected exercise's target sets and reps, and pre-fills its planned load and rest duration. You still calibrate the movement and complete repetitions as usual. You can move between the squat and multi-exercise trackers during the same active session; the workout log is shared through local browser storage.

A plan is a target, not an automatic rep counter setting. FormLab does not force the target rep count or automatically stop a set. Log the actual repetitions detected by the tracker.

## Data and limitations

Routines and the weekly schedule use the browser key `formlab.planner.v1`. They remain on this browser profile and device and are not cloud-synced. Deleting a routine removes its weekly schedule assignments, but it does not delete historical workout logs. Workout sessions save a snapshot of the selected routine so old history remains meaningful even after a routine is edited or deleted.

Starter routines are editable examples, not individualized training or medical prescriptions. Choose comfortable loads and targets appropriate to your ability. The movement counters and form reminders remain experimental.
