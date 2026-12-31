import test from "node:test";
import assert from "node:assert/strict";
import {SquatTracker,SQUAT_PHASE} from "../squat.js";
const m=a=>({leftKnee:a,rightKnee:a});
function ready(options={}){const t=new SquatTracker({samplesRequired:4,...options});let time=0;
 t.beginCapture("standing");for(let i=0;i<4;i++)t.update(m(170),time+=33,.95);
 t.beginCapture("bottom");for(let i=0;i<4;i++)t.update(m(100),time+=33,.95);
 assert.equal(t.finishCalibration().ok,true);return t;}
test("requires both calibration poses",()=>{const t=new SquatTracker();assert.equal(t.finishCalibration().ok,false);assert.equal(t.beginCapture("bottom"),false);});
test("captures standing and bottom references",()=>{const s=ready().snapshot();assert.equal(s.standingAngle,170);assert.equal(s.bottomAngle,100);});
test("rejects insufficient calibration difference",()=>{const t=new SquatTracker({samplesRequired:2});t.beginCapture("standing");t.update(m(165));t.update(m(165));t.beginCapture("bottom");t.update(m(150));t.update(m(150));assert.equal(t.finishCalibration().ok,false);});
test("rejects unstable calibration samples",()=>{const t=new SquatTracker({samplesRequired:4,maxStandingSpread:10});t.beginCapture("standing");[160,180,160,180].forEach((a,i)=>t.update(m(a),i*30,.9));assert.equal(t.snapshot().standingCaptured,false);});
test("counts one full controlled squat",()=>{const t=ready();let n=1000;t.update(m(170),n,.95);t.update(m(150),n+=300,.95);t.update(m(120),n+=180,.95);assert.equal(t.snapshot().phase,SQUAT_PHASE.BOTTOM);t.update(m(105),n+=100,.95);t.update(m(135),n+=150,.95);assert.equal(t.snapshot().phase,SQUAT_PHASE.ASCENDING);t.update(m(165),n+=300,.95);assert.equal(t.snapshot().reps,1);assert.ok(t.snapshot().lastRepDurationMs>=550);});
test("rejects partial squats",()=>{const t=ready();t.update(m(150),1000,.95);t.update(m(165),1400,.95);assert.equal(t.snapshot().reps,0);});
test("tracking loss requires standing re-arm",()=>{const t=ready();t.update(m(150),1000,.95);t.update(null,1100,0);assert.equal(t.snapshot().phase,SQUAT_PHASE.NEED_POSE);t.update(m(110),1400,.95);assert.equal(t.snapshot().reps,0);t.update(m(170),1700,.95);assert.equal(t.snapshot().phase,SQUAT_PHASE.STANDING);});
test("requires both knees",()=>{const t=ready();t.update({leftKnee:150,rightKnee:null},1000,.9);assert.equal(t.snapshot().phase,SQUAT_PHASE.NEED_POSE);});
test("reset reps preserves calibration",()=>{const t=ready();t.reps=4;const s=t.resetReps();assert.equal(s.reps,0);assert.equal(s.calibrated,true);});
test("bottom can be re-captured",()=>{const t=ready();t.beginCapture("bottom");for(let i=0;i<4;i++)t.update(m(90),i*30,.95);assert.equal(t.finishCalibration().bottomAngle,90);});
test("rejects implausibly fast cycle",()=>{const t=ready({minRepDurationMs:700});let n=1000;t.update(m(150),n,.95);t.update(m(120),n+=150,.95);t.update(m(105),n+=100,.95);t.update(m(135),n+=100,.95);t.update(m(165),n+=150,.95);assert.equal(t.snapshot().reps,0);});
