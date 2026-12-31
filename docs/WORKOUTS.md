# Workout sessions and local history v0.6

## Logging a workout

1. Open either the squat tracker or multi-exercise tracker on the device where you want to keep the log.
2. Select the exercise and start the camera. Calibrate the two reference positions as before.
3. Choose Start workout in the Workout Intelligence panel.
4. Complete a set until the rep counter shows the completed repetitions.
5. Choose a rest duration and press Log completed set. The set is stored in browser local storage and a rest countdown starts.
6. Let the rest timer finish or choose End rest early.
7. Continue with the next set. Changing exercises does not end the workout; each exercise gets its own set numbering.
8. Choose Finish workout when all sets are logged.

An active workout is retained if the page is refreshed or closed. Reopen a tracker on the same browser and device to continue it. If the app reloads, the exercise rep counter itself is not restored; recalibrate and continue with the next set.

## History and export

Open history.html to see completed workout totals, recent sessions and each logged set. Choose Export CSV to download a spreadsheet-friendly file. The export includes workout dates, exercise names, set numbers, reps and planned rest duration.

## Local storage and privacy

The workout log uses the browser key formlab.workouts.v1. It stays in the current browser profile on the current device. It is not cloud-synced, and clearing the site's storage/browser data will remove it. Camera frames and pose landmarks are not included in the workout log.

## External load and progress

When logging a set, enter the total external load used for that set in kilograms. Enter 0 for bodyweight-only movements. For two dumbbells, enter their combined weight so the same convention is used over time. The progress page reports external load × reps as kg-reps; it does not include bodyweight resistance or estimate training intensity.

Set a weekly workout target and repetition target on the progress page. The weekly activity chart runs Monday through Sunday. Streaks and personal records are calculated from completed sessions only. A personal record is the best logged repetition count or the highest external load entered for an exercise.

Planned workout history also stores the routine name and a snapshot of its exercise targets with each workout. Exported CSV rows include the routine name so records remain attributable after a routine is edited or deleted.


## Adaptive training insights v0.9

The progress page compares completed workouts that contain a saved routine snapshot with the planned sets and reps. Each planned set contributes at most its target reps; uncompleted sets receive no credit, while extra sets and reps do not increase the score. Free workouts are excluded from this comparison. When a routine repeats an exercise in separate blocks, logged sets are allocated to those blocks in order.

Exercise trends show total logged repetitions per completed workout over the latest 90 days. They are based on logged set data, not camera-derived movement quality. The page may show a progression prompt only after the same exercise meets matching planned set and rep targets in two recent planned sessions. A loaded exercise also requires the logged average load to meet the saved planned load. Prompts are optional review suggestions; they never alter a routine, and users should consider their own effort, recovery and technique before changing training.

The planner does not retain historical versions of the weekly schedule, so the app does not infer that a past scheduled workout was missed. All calculations use workout history saved in the current browser profile.
