import test from "node:test";
import assert from "node:assert/strict";
import {WorkoutHistory,WORKOUT_STORAGE_KEY} from "../workout.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key,value) { this.values.set(key,String(value)); }
}
function fixture() {
  const storage=new MemoryStorage();
  let time=Date.UTC(2026,0,1,10,0,0), id=0;
  const history=new WorkoutHistory({
    storage,
    now:()=>time,
    idFactory:()=> "id-"+(++id)
  });
  return {storage,history,advance:seconds=>{time+=seconds*1000;}};
}

test("starts one active session and persists it",()=>{
  const {storage,history}=fixture();
  const first=history.startSession();
  const second=history.startSession();
  assert.equal(first.id,second.id);
  assert.equal(history.getActiveSession().status,"active");
  assert.ok(storage.getItem(WORKOUT_STORAGE_KEY));
});

test("logs sets with per-exercise set numbering and session totals",()=>{
  const {history}=fixture();
  history.startSession();
  history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:12});
  history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:10});
  history.logSet({exerciseId:"curl",exerciseName:"Bicep curl",reps:8});
  const active=history.getActiveSession();
  assert.deepEqual(active.sets.map(set=>set.setNumber),[1,2,1]);
  assert.equal(active.sets.reduce((sum,set)=>sum+set.reps,0),30);
});

test("requires a session and validates reps and exercise names",()=>{
  const {history}=fixture();
  assert.throws(()=>history.logSet({exerciseId:"squat",exerciseName:"Squat",reps:5}),/Start a workout/);
  history.startSession();
  assert.throws(()=>history.logSet({exerciseId:"squat",exerciseName:"Squat",reps:0}),/Reps/);
  assert.throws(()=>history.logSet({exerciseId:"",exerciseName:"Squat",reps:5}),/exercise ID/);
});

test("records elapsed rest interval and target duration",()=>{
  const {history,advance}=fixture();
  history.startSession();
  history.logSet({exerciseId:"squat",exerciseName:"Squat",reps:10});
  history.startRest(90);
  advance(65);
  const rest=history.finishRest();
  assert.equal(rest.actualSeconds,65);
  assert.equal(rest.targetSeconds,90);
  assert.equal(rest.skipped,false);
  assert.equal(history.getActiveSession().rests.length,1);
});

test("prevents another set during rest and can skip rest",()=>{
  const {history,advance}=fixture();
  history.startSession();
  history.logSet({exerciseId:"curl",exerciseName:"Curl",reps:8});
  history.startRest(60);
  assert.throws(()=>history.logSet({exerciseId:"curl",exerciseName:"Curl",reps:8}),/rest interval/);
  advance(15);
  const rest=history.finishRest({skipped:true});
  assert.equal(rest.skipped,true);
  assert.equal(rest.actualSeconds,15);
});

test("completes a workout and aggregates history",()=>{
  const {history,advance}=fixture();
  history.startSession();
  history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:12});
  history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:9});
  advance(75);
  const done=history.completeSession();
  assert.equal(done.status,"completed");
  assert.equal(history.getActiveSession(),null);
  assert.deepEqual(history.getSummary(),{
    workouts:1,totalSets:2,totalReps:21,
    exercises:{pushup:{exerciseName:"Push-up",sets:2,reps:21}},
    lastWorkoutAt:done.completedAt
  });
});

test("resumes sessions from storage and exports escaped CSV",()=>{
  const {history,storage}=fixture();
  history.startSession();
  history.logSet({exerciseId:"curl",exerciseName:'Curl, "strict"',reps:7});
  const restored=new WorkoutHistory({storage,now:()=>Date.UTC(2026,0,1,10,1,0),idFactory:()=>"new"});
  assert.equal(restored.getActiveSession().sets.length,1);
  const csv=restored.exportCSV();
  assert.match(csv,/"Curl, ""strict"""/);
  assert.match(csv,/"workout_id","workout_started_at"/);
});

test("does not complete an empty session or create an invalid rest interval",()=>{
  const {history}=fixture();
  history.startSession();
  assert.throws(()=>history.completeSession(),/at least one set/);
  assert.throws(()=>history.startRest(0),/Rest duration/);
});
