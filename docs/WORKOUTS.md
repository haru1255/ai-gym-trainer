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
