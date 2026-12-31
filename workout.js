/**
 * Device-local workout sessions, sets, rest intervals and CSV export.
 * No camera frames, pose landmarks or personal profile data are stored here.
 */
export const WORKOUT_STORAGE_KEY = "formlab.workouts.v1";

const iso = milliseconds => new Date(milliseconds).toISOString();
const clone = value => value === null ? null : JSON.parse(JSON.stringify(value));

function csvCell(value) {
  const text = String(value ?? "");
  return '"' + text.replaceAll('"', '""') + '"';
}

export class WorkoutHistory {
  constructor({
    storage = globalThis.localStorage,
    now = () => Date.now(),
    idFactory = () => globalThis.crypto?.randomUUID?.()
      ?? "session-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2)
  } = {}) {
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
      throw new Error("Local storage is unavailable in this browser.");
    }
    this.storage = storage;
    this.now = now;
    this.idFactory = idFactory;
    this.data = this.read();
  }

  read() {
    try {
      const parsed = JSON.parse(this.storage.getItem(WORKOUT_STORAGE_KEY) ?? "null");
      if (parsed?.schemaVersion === 1 && Array.isArray(parsed.sessions)) {
        return {
          schemaVersion: 1,
          activeSessionId: parsed.activeSessionId ?? null,
          sessions: parsed.sessions
        };
      }
    } catch (error) {
      console.warn("Workout history could not be read; starting with an empty history.", error);
    }
    return { schemaVersion: 1, activeSessionId: null, sessions: [] };
  }

  persist() {
    this.storage.setItem(WORKOUT_STORAGE_KEY, JSON.stringify(this.data));
  }

  findActive() {
    return this.data.sessions.find(session =>
      session.id === this.data.activeSessionId && session.status === "active"
    ) ?? null;
  }

  getActiveSession() {
    return clone(this.findActive());
  }

  startSession() {
    const existing = this.findActive();
    if (existing) return clone(existing);
    const startedAt = iso(this.now());
    const session = {
      id: this.idFactory(),
      startedAt,
      completedAt: null,
      status: "active",
      sets: [],
      rests: [],
      currentRest: null
    };
    this.data.sessions.push(session);
    this.data.activeSessionId = session.id;
    this.persist();
    return clone(session);
  }

  logSet({ exerciseId, exerciseName, reps, targetRestSeconds = 60 } = {}) {
    const session = this.findActive();
    if (!session) throw new Error("Start a workout before logging a set.");
    if (session.currentRest) throw new Error("Finish the current rest interval before logging another set.");
    if (typeof exerciseId !== "string" || !exerciseId.trim()) throw new TypeError("An exercise ID is required.");
    if (typeof exerciseName !== "string" || !exerciseName.trim()) throw new TypeError("An exercise name is required.");
    if (!Number.isSafeInteger(reps) || reps < 1 || reps > 1000) throw new RangeError("Reps must be a whole number from 1 to 1000.");
    if (!Number.isSafeInteger(targetRestSeconds) || targetRestSeconds < 0 || targetRestSeconds > 600) {
      throw new RangeError("Rest duration must be between 0 and 600 seconds.");
    }

    const setNumber = session.sets.filter(set => set.exerciseId === exerciseId).length + 1;
    const set = {
      id: this.idFactory(),
      exerciseId,
      exerciseName: exerciseName.trim(),
      setNumber,
      reps,
      completedAt: iso(this.now()),
      targetRestSeconds
    };
    session.sets.push(set);
    this.persist();
    return clone(set);
  }

  startRest(targetSeconds = 60) {
    const session = this.findActive();
    if (!session) throw new Error("Start a workout before starting rest.");
    if (session.currentRest) throw new Error("A rest interval is already running.");
    if (!session.sets.length) throw new Error("Log a set before starting rest.");
    if (!Number.isSafeInteger(targetSeconds) || targetSeconds < 1 || targetSeconds > 600) {
      throw new RangeError("Rest duration must be between 1 and 600 seconds.");
    }
    session.currentRest = { startedAt: iso(this.now()), targetSeconds };
    this.persist();
    return clone(session.currentRest);
  }

  finishRest({ skipped = false } = {}) {
    const session = this.findActive();
    if (!session?.currentRest) return null;
    const now = this.now();
    const startedMs = Date.parse(session.currentRest.startedAt);
    const rest = {
      startedAt: session.currentRest.startedAt,
      completedAt: iso(now),
      actualSeconds: Math.max(0, Math.round((now - startedMs) / 1000)),
      targetSeconds: session.currentRest.targetSeconds,
      skipped: Boolean(skipped)
    };
    session.rests.push(rest);
    session.currentRest = null;
    this.persist();
    return clone(rest);
  }

  completeSession() {
    const session = this.findActive();
    if (!session) throw new Error("There is no active workout to finish.");
    if (!session.sets.length) throw new Error("Log at least one set before finishing the workout.");
    if (session.currentRest) this.finishRest({ skipped: true });
    session.status = "completed";
    session.completedAt = iso(this.now());
    this.data.activeSessionId = null;
    this.persist();
    return clone(session);
  }

  getHistory() {
    return clone(this.data.sessions
      .filter(session => session.status === "completed")
      .sort((a,b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)));
  }

  getSummary() {
    const history = this.getHistory();
    const sets = history.flatMap(session => session.sets);
    const exerciseBreakdown = {};
    for (const set of sets) {
      const item = exerciseBreakdown[set.exerciseId] ?? {
        exerciseName: set.exerciseName, sets: 0, reps: 0
      };
      item.sets += 1;
      item.reps += set.reps;
      exerciseBreakdown[set.exerciseId] = item;
    }
    return {
      workouts: history.length,
      totalSets: sets.length,
      totalReps: sets.reduce((sum,set) => sum + set.reps,0),
      exercises: exerciseBreakdown,
      lastWorkoutAt: history[0]?.completedAt ?? null
    };
  }

  exportCSV() {
    const rows = [[
      "workout_id","workout_started_at","workout_completed_at",
      "exercise_id","exercise_name","set_number","reps","set_completed_at",
      "target_rest_seconds"
    ]];
    for (const session of this.data.sessions) {
      for (const set of session.sets) {
        rows.push([
          session.id,session.startedAt,session.completedAt ?? "",
          set.exerciseId,set.exerciseName,set.setNumber,set.reps,set.completedAt,
          set.targetRestSeconds
        ]);
      }
    }
    return rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }

  snapshot() {
    return {
      activeSession: this.getActiveSession(),
      history: this.getHistory(),
      summary: this.getSummary()
    };
  }
}
