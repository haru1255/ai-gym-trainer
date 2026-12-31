# Adaptive training insights v0.9

FormLab v0.9 adds three device-local views to the progress page.

## Planned target attainment

When a workout is started from a routine, the app saves a snapshot of the routine targets inside that workout. After the workout is completed, the progress page compares the logged sets against that snapshot. A planned set can earn up to its target repetition count; missing sets receive zero credit. Extra sets and repetitions are intentionally capped so they do not inflate the score.

Workouts started without a routine snapshot are excluded from planned-target scoring. The score is a comparison of recorded sets and reps only. It does not assess technique, range of motion, exertion, fatigue, recovery or injury risk.

## Exercise trends

The exercise trend chart groups completed workout logs by exercise and shows the total number of repetitions recorded in each workout over the latest 90 days. It displays logged data, not movement quality. Optional external load remains a user-entered value; kg-reps is not a physiological training-load measure.

## Progression prompts

A prompt may appear when an exercise meets the same planned set and repetition targets in two recent completed planned sessions. For exercises with an external load target, logged average load must also meet the planned load in both sessions. Bodyweight / zero-load entries may receive a suggestion to consider one additional repetition per set.

These are prompts for user review, not automatic programming. The app never changes routines or increases loads on the user's behalf. Consider technique, effort, discomfort and recovery before making any adjustment.

## Schedule history limitation

The weekly planner stores the current Monday–Sunday schedule, but it does not keep dated historical copies of schedule changes. FormLab therefore does not label past scheduled days as missed workouts. All insights are generated from recorded completed sessions.
