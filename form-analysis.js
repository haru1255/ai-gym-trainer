/**
 * Conservative, camera-derived exercise reminders.
 * These rules are not validated form grading, biomechanics, or medical advice.
 */
import { angleAt } from "./movement.js";

const MIN_VISIBILITY = 0.45;
const confidence = point => point?.visibility ?? point?.presence ?? 0;
const usable = point => Boolean(point)
  && Number.isFinite(point.x) && Number.isFinite(point.y)
  && confidence(point) >= MIN_VISIBILITY;

function angle(points, a, b, c) {
  if (![a,b,c].every(index => usable(points[index]))) return null;
  return angleAt(points[a], points[b], points[c], { threshold: MIN_VISIBILITY });
}

function torsoLean(points) {
  const ids = [11,12,23,24];
  if (!ids.every(index => usable(points[index]))) return null;
  const shoulder = { x:(points[11].x+points[12].x)/2, y:(points[11].y+points[12].y)/2 };
  const hip = { x:(points[23].x+points[24].x)/2, y:(points[23].y+points[24].y)/2 };
  const dx=hip.x-shoulder.x, dy=hip.y-shoulder.y;
  if (Math.hypot(dx,dy)<1e-6) return null;
  return Math.abs(Math.atan2(dx,dy)*180/Math.PI);
}

function cue(code, level, title, message, measurement=null) {
  return { code, level, title, message, measurement };
}

const clear = () => cue(
  "no-active-reminder", "clear", "No active reminder",
  "No rule-based reminder is active. This camera view does not verify your technique."
);

export function analyzeExerciseForm(exerciseId, points) {
  if (!Array.isArray(points) || points.length < 29) {
    return cue("no-pose","observe","Pose not visible","Move fully into frame and keep the tracked joints visible.");
  }

  if (exerciseId === "pushup") {
    const sides = [
      { side:"left", ids:[11,23,27] },
      { side:"right", ids:[12,24,28] }
    ].filter(side => side.ids.every(index => usable(points[index])));
    if (!sides.length) {
      return cue("low-visibility","observe","Need a clearer view","Keep one shoulder, hip and ankle visible from a side-on camera position.");
    }
    const measured=sides.map(side => ({
      side:side.side,
      value:angle(points,side.ids[0],side.ids[1],side.ids[2])
    })).filter(item => Number.isFinite(item.value));
    if (!measured.length) return cue("low-visibility","observe","Need a clearer view","Adjust the camera until your shoulder, hip and ankle are visible.");
    const selected=measured.reduce((best,item)=>item.value<best.value?item:best);
    if (selected.value < 150) {
      return cue(
        "pushup-bodyline","caution","Check body alignment",
        "A noticeable bend is visible around the hip in this side view. Recheck your camera position and aim for a steady shoulder–hip–ankle line.",
        Math.round(selected.value)
      );
    }
    return clear();
  }

  const lean=torsoLean(points);
  if (lean===null) {
    return cue("low-visibility","observe","Need a clearer view","Keep both shoulders and hips visible so the torso signal can be estimated.");
  }

  if (exerciseId === "lunge") {
    if (lean > 40) {
      return cue(
        "lunge-torso-tilt","observe","Torso tilt detected",
        "Your torso appears noticeably tilted in this view. Check your balance and use a comfortable, controlled range.",
        Math.round(lean)
      );
    }
    return clear();
  }

  if (exerciseId === "curl") {
    if (lean > 28) {
      return cue(
        "curl-torso-rock","observe","Torso movement to watch",
        "Your torso is noticeably tilted. Try keeping your trunk steady rather than rocking through the curl.",
        Math.round(lean)
      );
    }
    return clear();
  }

  if (exerciseId === "shoulderPress") {
    if (lean > 28) {
      return cue(
        "press-torso-tilt","observe","Torso tilt detected",
        "Your torso is noticeably tilted in this view. Keep a stable stance and use a comfortable pressing range.",
        Math.round(lean)
      );
    }
    const left=angle(points,23,11,13);
    const right=angle(points,24,12,14);
    if (Number.isFinite(left) && Number.isFinite(right) && Math.abs(left-right)>30) {
      return cue(
        "press-arm-asymmetry","observe","Arm positions differ",
        "The two upper-arm positions look different in this frame. Check that both arms stay visible and move at a controlled, comfortable pace.",
        Math.round(Math.abs(left-right))
      );
    }
    return clear();
  }

  if (exerciseId === "squat") {
    const left=angle(points,23,25,27);
    const right=angle(points,24,26,28);
    if (!Number.isFinite(left) || !Number.isFinite(right)) {
      return cue("low-visibility","observe","Need both legs visible","Move the camera so both hips, knees and ankles remain in frame.");
    }
    const difference=Math.abs(left-right);
    if (difference>32) {
      return cue(
        "squat-knee-asymmetry","observe","Knee tracking signal differs",
        "The left and right knee measurements differ noticeably. Check that the camera is square to you and both legs are fully visible.",
        Math.round(difference)
      );
    }
    return clear();
  }

  return cue("unsupported-exercise","observe","No form rules available","This exercise does not have a form reminder rule yet.");
}

/**
 * Require a cue to persist across several frames before displaying it.
 * This reduces flicker; it does not make a rule more medically reliable.
 */
export class FormCueStabilizer {
  constructor({ confirmFrames=4, clearFrames=8 }={}) {
    this.confirmFrames=confirmFrames;
    this.clearFrames=clearFrames;
    this.current=null;
    this.pendingCode=null;
    this.pendingFrames=0;
    this.clearCount=0;
  }

  reset() {
    this.current=null;
    this.pendingCode=null;
    this.pendingFrames=0;
    this.clearCount=0;
  }

  update(candidate) {
    if (!candidate) return this.snapshot();
    if (this.current?.code===candidate.code) {
      this.current=candidate;
      this.pendingCode=null;this.pendingFrames=0;this.clearCount=0;
      return this.snapshot();
    }
    if (candidate.level==="clear" && this.current) {
      this.clearCount++;
      if (this.clearCount>=this.clearFrames) {
        this.current=candidate;
        this.pendingCode=null;this.pendingFrames=0;this.clearCount=0;
      }
      return this.snapshot();
    }
    this.clearCount=0;
    if (this.pendingCode===candidate.code) this.pendingFrames++;
    else {this.pendingCode=candidate.code;this.pendingFrames=1;}
    if (this.pendingFrames>=this.confirmFrames) {
      this.current=candidate;
      this.pendingCode=null;this.pendingFrames=0;
    }
    return this.snapshot();
  }

  snapshot() {
    return this.current ?? cue(
      "scanning","observe","Scanning movement",
      "Hold a steady position while FormLab checks the visible movement signals."
    );
  }
}
