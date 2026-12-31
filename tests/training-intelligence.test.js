import test from "node:test";
import assert from "node:assert/strict";
import {analyzePlannedSession,buildTrainingInsights} from "../training-intelligence.js";

function session(id,day,sets,{exerciseId="squat",targetSets=3,targetReps=10,loadKg=0,name="Leg routine"}={}){
 return {
  id,status:"completed",startedAt:day+"T09:00:00.000Z",completedAt:day+"T09:30:00.000Z",
  routineSnapshot:{id:"routine-1",name,exercises:[{
   exerciseId,exerciseName:exerciseId,sets:targetSets,reps:targetReps,loadKg
  }]},
  sets:sets.map((reps,index)=>({
   exerciseId,exerciseName:exerciseId,setNumber:index+1,reps,loadKg,completedAt:day+"T09:"+String(index+1).padStart(2,"0")+":00.000Z"
  }))
 };
}

test("scores incomplete planned sessions using only the planned sets",()=>{
 const result=analyzePlannedSession(session("a","2026-01-01",[8,12],{targetSets:3,targetReps:10}));
 assert.equal(result.score,60);
 assert.equal(result.setsPlanned,3);
 assert.equal(result.setsCounted,2);
 assert.equal(result.setsMet,1);
 assert.equal(result.exercisesMet,0);
});

test("caps extra sets and repetitions at the saved routine target",()=>{
 const result=analyzePlannedSession(session("a","2026-01-01",[5,12,20],{targetSets:2,targetReps:5}));
 assert.equal(result.score,100);
 assert.equal(result.setsCounted,2);
 assert.equal(result.setsPlanned,2);
 assert.equal(result.setsMet,2);
 assert.equal(result.exercisesMet,1);
});

test("does not score free workouts, active sessions or malformed plans",()=>{
 assert.equal(analyzePlannedSession({status:"completed",sets:[]}),null);
 const active=session("a","2026-01-01",[10]);active.status="active";
 assert.equal(analyzePlannedSession(active),null);
 const malformed=session("b","2026-01-01",[10]);malformed.routineSnapshot.exercises[0].sets=0;
 assert.equal(analyzePlannedSession(malformed),null);
});

test("allocates sets correctly when a routine contains the same exercise twice",()=>{
 const item=session("a","2026-01-01",[10,8,6],{targetSets:3,targetReps:10});
 item.routineSnapshot.exercises=[
  {exerciseId:"squat",exerciseName:"Squat block A",sets:2,reps:10,loadKg:0},
  {exerciseId:"squat",exerciseName:"Squat block B",sets:2,reps:6,loadKg:0}
 ];
 const result=analyzePlannedSession(item);
 assert.equal(result.setsPlanned,4);
 assert.equal(result.setsCounted,3);
 assert.equal(result.score,75);
 assert.equal(result.exercisesPlanned,1);
 assert.equal(result.exerciseResults[0].setsMet,2);
});

test("builds exercise trends from completed workouts inside the selected window",()=>{
 const older=session("old","2025-09-01",[10]);
 const first=session("one","2026-01-01",[12,10]);
 const second=session("two","2026-01-03",[15]);
 const active=session("active","2026-01-04",[99]);active.status="active";
 const insights=buildTrainingInsights([older,first,second,active],{
  now:Date.parse("2026-01-05T00:00:00.000Z"),days:30
 });
 assert.equal(insights.exerciseTrends.squat.points.length,2);
 assert.deepEqual(insights.exerciseTrends.squat.points.map(point=>point.totalReps),[22,15]);
 assert.equal(insights.plannedSessionCount,3);
});

test("suggests a cautious rep progression only after two matching successful sessions",()=>{
 const first=session("one","2026-01-01",[10,10,10]);
 const second=session("two","2026-01-03",[11,10,12]);
 const insights=buildTrainingInsights([first,second],{now:Date.parse("2026-01-04T00:00:00.000Z")});
 assert.equal(insights.progressionSuggestions.length,1);
 assert.match(insights.progressionSuggestions[0].suggestion,/adding just 1 rep/);
 assert.equal(insights.progressionSuggestions[0].sets,3);
 assert.equal(insights.progressionSuggestions[0].reps,10);
});

test("does not suggest progression after only one success or a missed target",()=>{
 const first=session("one","2026-01-01",[10,10,10]);
 const failed=session("two","2026-01-03",[10,10,8]);
 assert.equal(buildTrainingInsights([first],{now:Date.parse("2026-01-04T00:00:00.000Z")}).progressionSuggestions.length,0);
 assert.equal(buildTrainingInsights([first,failed],{now:Date.parse("2026-01-04T00:00:00.000Z")}).progressionSuggestions.length,0);
});

test("loaded exercise progression requires logged load to meet the planned load",()=>{
 const first=session("one","2026-01-01",[10,10,10],{loadKg:20});
 const second=session("two","2026-01-03",[10,10,10],{loadKg:20});
 const insights=buildTrainingInsights([first,second],{now:Date.parse("2026-01-04T00:00:00.000Z")});
 assert.equal(insights.progressionSuggestions.length,1);
 assert.match(insights.progressionSuggestions[0].suggestion,/small load increase/);
 const low=session("three","2026-01-04",[10,10,10],{loadKg:15});
 assert.equal(buildTrainingInsights([first,low],{now:Date.parse("2026-01-05T00:00:00.000Z")}).progressionSuggestions.length,0);
});

test("returns empty insights without completed workout history",()=>{
 const insights=buildTrainingInsights([],{now:Date.parse("2026-01-01T00:00:00.000Z")});
 assert.equal(insights.plannedSessionCount,0);
 assert.equal(insights.averagePlanScore,null);
 assert.deepEqual(insights.progressionSuggestions,[]);
 assert.deepEqual(insights.exerciseTrends,{});
});
