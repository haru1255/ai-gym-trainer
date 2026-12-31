import test from "node:test";
import assert from "node:assert/strict";
import {EXERCISES,EXERCISE_PHASE,ExerciseTracker,measureExercise} from "../exercise.js";

const point=(x,y,z=0,visibility=.95)=>({x,y,z,visibility});
function blankPose(){return Array.from({length:33},()=>point(0,0));}
function setAngle(points,a,b,c,degrees){
  const radians=degrees*Math.PI/180;
  points[a]=point(0,1);
  points[b]=point(0,0);
  points[c]=point(Math.sin(radians),Math.cos(radians));
}
function elbowPose(angle=90){
  const p=blankPose();
  setAngle(p,11,13,15,angle);
  setAngle(p,12,14,16,angle);
  return p;
}
function kneePose(left=90,right=90){
  const p=blankPose();
  setAngle(p,23,25,27,left);
  setAngle(p,24,26,28,right);
  return p;
}
function readyTracker(id="pushup",options={}){
  const tracker=new ExerciseTracker(id,{samplesRequired:4,...options});
  tracker.beginCapture("start");
  for(let i=0;i<4;i++)tracker.update({angle:170,confidence:.9},i*33);
  tracker.beginCapture("end");
  for(let i=0;i<4;i++)tracker.update({angle:100,confidence:.9},200+i*33);
  assert.equal(tracker.finishCalibration().ok,true);
  return tracker;
}

test("registers all four exercise definitions",()=>{
  assert.deepEqual(Object.keys(EXERCISES),["pushup","lunge","curl","shoulderPress"]);
});
test("measures bilateral elbow angle for push-ups and curls",()=>{
  const m=measureExercise("pushup",elbowPose(90));
  assert.equal(Math.round(m.angle),90);assert.equal(m.side,"both");
  assert.equal(Math.round(measureExercise("curl",elbowPose(110)).angle),110);
});
test("measures lunge using the more-flexed visible knee",()=>{
  const m=measureExercise("lunge",kneePose(65,115));
  assert.equal(Math.round(m.angle),65);assert.equal(m.side,"left");
});
test("uses one reliable side when the other is occluded",()=>{
  const p=elbowPose(95);p[12].visibility=.1;p[14].visibility=.1;p[16].visibility=.1;
  const m=measureExercise("shoulderPress",p);
  assert.equal(Math.round(m.angle),95);assert.equal(m.side,"left");
});
test("returns null when required landmarks are missing or low confidence",()=>{
  const p=elbowPose(90);p[13].visibility=.05;p[14].visibility=.05;
  assert.equal(measureExercise("curl",p),null);
  assert.equal(measureExercise("unknown",p),null);
});
test("requires both calibration positions",()=>{
  const t=new ExerciseTracker("pushup",{samplesRequired:2});
  assert.equal(t.finishCalibration().ok,false);
  assert.equal(t.beginCapture("end"),false);
});
test("captures stable start and end reference positions",()=>{
  const t=readyTracker("shoulderPress");
  const s=t.snapshot();
  assert.equal(s.calibrated,true);assert.equal(s.startAngle,170);assert.equal(s.endAngle,100);
});
test("rejects calibration when positions are too similar",()=>{
  const t=new ExerciseTracker("curl",{samplesRequired:2,minCalibrationDelta:25});
  t.beginCapture("start");t.update({angle:160,confidence:.9});t.update({angle:160,confidence:.9});
  t.beginCapture("end");t.update({angle:145,confidence:.9});t.update({angle:145,confidence:.9});
  assert.equal(t.finishCalibration().ok,false);
});
test("rejects unstable calibration samples",()=>{
  const t=new ExerciseTracker("lunge",{samplesRequired:4,maxCalibrationSpread:10});
  t.beginCapture("start");[155,180,155,180].forEach((a,i)=>t.update({angle:a,confidence:.9},i*30));
  assert.equal(t.snapshot().startCaptured,false);
});
test("counts a complete controlled exercise cycle",()=>{
  const t=readyTracker();let n=1000;
  t.update({angle:170,confidence:.9},n);
  t.update({angle:150,confidence:.9},n+=300);
  t.update({angle:120,confidence:.9},n+=180);
  assert.equal(t.snapshot().phase,EXERCISE_PHASE.END_POSITION);
  t.update({angle:105,confidence:.9},n+=100);
  t.update({angle:135,confidence:.9},n+=150);
  assert.equal(t.snapshot().phase,EXERCISE_PHASE.RETURNING);
  t.update({angle:165,confidence:.9},n+=300);
  assert.equal(t.snapshot().reps,1);assert.ok(t.snapshot().lastRepDurationMs>=500);
});
test("does not count a partial range cycle",()=>{
  const t=readyTracker();t.update({angle:150,confidence:.9},1000);
  t.update({angle:165,confidence:.9},1400);
  assert.equal(t.snapshot().reps,0);assert.equal(t.snapshot().phase,EXERCISE_PHASE.READY);
});
test("tracking loss requires a return to the calibrated start position",()=>{
  const t=readyTracker();t.update({angle:150,confidence:.9},1000);
  t.update(null,1100);assert.equal(t.snapshot().phase,EXERCISE_PHASE.NEED_POSE);
  t.update({angle:110,confidence:.9},1400);assert.equal(t.snapshot().reps,0);
  t.update({angle:170,confidence:.9},1700);assert.equal(t.snapshot().phase,EXERCISE_PHASE.READY);
});
test("rejects implausibly fast cycles",()=>{
  const t=readyTracker("pushup",{minRepDurationMs:700});let n=1000;
  t.update({angle:150,confidence:.9},n);t.update({angle:120,confidence:.9},n+=150);
  t.update({angle:105,confidence:.9},n+=100);t.update({angle:135,confidence:.9},n+=100);
  t.update({angle:165,confidence:.9},n+=150);
  assert.equal(t.snapshot().reps,0);
});
test("reset reps preserves exercise calibration",()=>{
  const t=readyTracker();t.reps=4;const s=t.resetReps();
  assert.equal(s.reps,0);assert.equal(s.calibrated,true);assert.equal(s.phase,EXERCISE_PHASE.NEED_POSE);
});
