import test from "node:test";
import assert from "node:assert/strict";
import {WorkoutHistory,WORKOUT_STORAGE_KEY,GOALS_STORAGE_KEY,DEFAULT_GOALS} from "../workout.js";

class MemoryStorage {
  values=new Map();
  getItem(key){return this.values.get(key)??null;}
  setItem(key,value){this.values.set(key,String(value));}
}
function fixture(start=Date.UTC(2026,0,5,10,0,0)){
  const storage=new MemoryStorage();let time=start,id=0;
  const history=new WorkoutHistory({storage,now:()=>time,idFactory:()=>"id-"+(++id)});
  return {storage,history,advance:seconds=>{time+=seconds*1000;},setTime:value=>{time=value;}};
}
function addCompleted(history,advance,exerciseId,reps,loadKg=0){
  history.startSession();
  history.logSet({exerciseId,exerciseName:exerciseId,reps,loadKg});
  advance(600);
  return history.completeSession();
}

test("starts one active session and persists it",()=>{
 const {storage,history}=fixture();const first=history.startSession(),second=history.startSession();
 assert.equal(first.id,second.id);assert.equal(history.getActiveSession().status,"active");
 assert.ok(storage.getItem(WORKOUT_STORAGE_KEY));
});
test("logs sets with per-exercise numbering and session totals",()=>{
 const {history}=fixture();history.startSession();
 history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:12});
 history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:10});
 history.logSet({exerciseId:"curl",exerciseName:"Bicep curl",reps:8});
 assert.deepEqual(history.getActiveSession().sets.map(set=>set.setNumber),[1,2,1]);
 assert.equal(history.getActiveSession().sets.reduce((sum,set)=>sum+set.reps,0),30);
});
test("requires a session and validates reps and exercise names",()=>{
 const {history}=fixture();
 assert.throws(()=>history.logSet({exerciseId:"squat",exerciseName:"Squat",reps:5}),/Start a workout/);
 history.startSession();
 assert.throws(()=>history.logSet({exerciseId:"squat",exerciseName:"Squat",reps:0}),/Reps/);
 assert.throws(()=>history.logSet({exerciseId:"",exerciseName:"Squat",reps:5}),/exercise ID/);
});
test("records elapsed rest interval and target duration",()=>{
 const {history,advance}=fixture();history.startSession();
 history.logSet({exerciseId:"squat",exerciseName:"Squat",reps:10});
 history.startRest(90);advance(65);
 const rest=history.finishRest();
 assert.equal(rest.actualSeconds,65);assert.equal(rest.targetSeconds,90);
 assert.equal(rest.skipped,false);assert.equal(history.getActiveSession().rests.length,1);
});
test("prevents another set during rest and can skip rest",()=>{
 const {history,advance}=fixture();history.startSession();
 history.logSet({exerciseId:"curl",exerciseName:"Curl",reps:8});history.startRest(60);
 assert.throws(()=>history.logSet({exerciseId:"curl",exerciseName:"Curl",reps:8}),/rest interval/);
 advance(15);const rest=history.finishRest({skipped:true});
 assert.equal(rest.skipped,true);assert.equal(rest.actualSeconds,15);
});
test("completes a workout and aggregates history",()=>{
 const {history,advance}=fixture();history.startSession();
 history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:12});
 history.logSet({exerciseId:"pushup",exerciseName:"Push-up",reps:9});
 advance(75);const done=history.completeSession();
 assert.equal(done.status,"completed");assert.equal(history.getActiveSession(),null);
 assert.deepEqual(history.getSummary(),{
  workouts:1,totalSets:2,totalReps:21,
  exercises:{pushup:{exerciseName:"Push-up",sets:2,reps:21}},
  lastWorkoutAt:done.completedAt
 });
});
test("resumes sessions from storage and exports escaped CSV including load",()=>{
 const {history,storage}=fixture();history.startSession();
 history.logSet({exerciseId:"curl",exerciseName:'Curl, "strict"',reps:7,loadKg:12.5});
 const restored=new WorkoutHistory({storage,idFactory:()=>"new"});
 assert.equal(restored.getActiveSession().sets.length,1);
 assert.equal(restored.getActiveSession().sets[0].loadKg,12.5);
 const csv=restored.exportCSV();assert.match(csv,/"Curl, ""strict"""/);
 assert.match(csv,/"workout_id","workout_started_at"/);assert.match(csv,/"load_kg"/);
});
test("rejects invalid load and does not complete an empty session",()=>{
 const {history}=fixture();history.startSession();
 assert.throws(()=>history.logSet({exerciseId:"curl",exerciseName:"Curl",reps:8,loadKg:-1}),/Load/);
 assert.throws(()=>history.completeSession(),/at least one set/);
 assert.throws(()=>history.startRest(0),/Rest duration/);
});
test("validates and persists weekly goals",()=>{
 const {history,storage}=fixture();
 assert.deepEqual(history.getGoals(),DEFAULT_GOALS);
 assert.deepEqual(history.setGoals({weeklyWorkouts:4,weeklyReps:220}),{weeklyWorkouts:4,weeklyReps:220});
 const restored=new WorkoutHistory({storage});
 assert.deepEqual(restored.getGoals(),{weeklyWorkouts:4,weeklyReps:220});
 assert.ok(storage.getItem(GOALS_STORAGE_KEY));
 assert.throws(()=>history.setGoals({weeklyWorkouts:0,weeklyReps:100}),/Weekly workout goal/);
});
test("calculates weekly goal progress, daily reps and load volume",()=>{
 const {history,advance}=fixture(Date.UTC(2026,0,5,8,0,0)); // Monday
 addCompleted(history,advance,"squat",10,40);
 advance(86400);
 addCompleted(history,advance,"curl",12,8);
 const progress=history.getProgress({now:Date.UTC(2026,0,6,18,0,0)});
 assert.equal(progress.weekly.workouts,2);
 assert.equal(progress.weekly.reps,22);
 assert.equal(progress.weekly.loadVolumeKg,496);
 assert.equal(progress.weekly.daily[0].reps,10);
 assert.equal(progress.weekly.daily[1].reps,12);
 assert.equal(progress.weekly.workoutGoalPercent,67);
});
test("calculates exercise personal records and workout streaks",()=>{
 const {history,advance}=fixture(Date.UTC(2026,0,5,8,0,0));
 addCompleted(history,advance,"pushup",15);
 advance(86400);addCompleted(history,advance,"pushup",20,5);
 advance(86400);addCompleted(history,advance,"curl",12,10);
 const progress=history.getProgress({now:Date.UTC(2026,0,7,20,0,0)});
 assert.equal(progress.records.pushup.bestSetReps,20);
 assert.equal(progress.records.pushup.bestLoadKg,5);
 assert.equal(progress.records.curl.bestVolumeKg,120);
 assert.equal(progress.streak.current,3);
 assert.equal(progress.streak.longest,3);
});
test("streak is zero after missing both today and yesterday",()=>{
 const {history,advance}=fixture(Date.UTC(2026,0,5,8,0,0));
 addCompleted(history,advance,"squat",10);
 const progress=history.getProgress({now:Date.UTC(2026,0,10,18,0,0)});
 assert.equal(progress.streak.current,0);
 assert.equal(progress.streak.longest,1);
});

test("stores a planned routine snapshot with an active workout",()=>{
 const {history}=fixture();
 const routine={
  id:"routine-a",name:"Full Body",
  exercises:[{exerciseId:"squat",exerciseName:"Squat",sets:3,reps:10,restSeconds:90,loadKg:20}]
 };
 const session=history.startSession({routine});
 assert.equal(session.routineSnapshot.id,"routine-a");
 assert.equal(session.routineSnapshot.exercises[0].reps,10);
 routine.name="Changed later";
 assert.equal(history.getActiveSession().routineSnapshot.name,"Full Body");
});

test("attaches a planned routine to an existing active session when it has none",()=>{
 const {history}=fixture();
 const session=history.startSession();
 const attached=history.startSession({
  routine:{id:"routine-1",name:"Upper Body",exercises:[{
   exerciseId:"pushup",exerciseName:"Push-up",sets:3,reps:12,restSeconds:60,loadKg:0
  }]}
 });
 assert.equal(attached.id,session.id);
 assert.equal(attached.routineSnapshot.name,"Upper Body");
});

test("exports the routine name with a planned workout's set history",()=>{
 const {history}=fixture();
 history.startSession({
  routine:{id:"plan-1",name:"Leg Routine",exercises:[{
   exerciseId:"squat",exerciseName:"Squat",sets:3,reps:10,restSeconds:90,loadKg:0
  }]}
 });
 history.logSet({exerciseId:"squat",exerciseName:"Squat",reps:9});
 const csv=history.exportCSV();
 assert.match(csv,/"routine_name"/);
 assert.match(csv,/"Leg Routine"/);
});
