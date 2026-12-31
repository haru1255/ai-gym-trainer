import test from "node:test";
import assert from "node:assert/strict";
import {PlanLibrary,PLANNER_STORAGE_KEY,WEEKDAYS,ROUTINE_TEMPLATES} from "../planner.js";

class MemoryStorage{
 values=new Map();
 getItem(key){return this.values.get(key)??null;}
 setItem(key,value){this.values.set(key,String(value));}
}
function fixture(){
 const storage=new MemoryStorage();let now=Date.UTC(2026,0,5),id=0;
 const planner=new PlanLibrary({storage,now:()=>now,idFactory:()=>"plan-"+(++id)});
 return {storage,planner,advance:days=>{now+=days*86400000;},setDate:value=>{now=value;}};
}
const exercise=(exerciseId="squat",overrides={})=>({
 exerciseId,sets:3,reps:10,restSeconds:60,loadKg:0,...overrides
});

test("creates, reads and persists routines",()=>{
 const {storage,planner}=fixture();
 const routine=planner.createRoutine({name:"Leg day",notes:"Controlled pace",exercises:[exercise()]});
 assert.equal(planner.getRoutine(routine.id).name,"Leg day");
 assert.equal(planner.getRoutine(routine.id).exercises[0].exerciseName,"Squat");
 assert.ok(storage.getItem(PLANNER_STORAGE_KEY));
});
test("rejects duplicate names, invalid exercise IDs and invalid target values",()=>{
 const {planner}=fixture();
 planner.createRoutine({name:"Leg day",exercises:[exercise()]});
 assert.throws(()=>planner.createRoutine({name:"leg DAY",exercises:[exercise()]}),/already exists/);
 assert.throws(()=>planner.createRoutine({name:"Bad",exercises:[exercise("deadlift")]}),/supported exercise/);
 assert.throws(()=>planner.createRoutine({name:"Bad",exercises:[exercise("squat",{sets:0})]}),/Sets/);
 assert.throws(()=>planner.createRoutine({name:"Bad",exercises:[exercise("squat",{reps:101})]}),/Target reps/);
 assert.throws(()=>planner.createRoutine({name:"Bad",exercises:[exercise("squat",{loadKg:-1})]}),/load/);
});
test("updates a routine but keeps its ID",()=>{
 const {planner}=fixture();
 const routine=planner.createRoutine({name:"Day A",exercises:[exercise()]});
 const updated=planner.updateRoutine(routine.id,{name:"Day B",exercises:[exercise("lunge",{sets:4})]});
 assert.equal(updated.id,routine.id);assert.equal(updated.name,"Day B");
 assert.equal(updated.exercises[0].sets,4);
});
test("creates routines from supported templates",()=>{
 const {planner}=fixture();
 const routine=planner.createFromTemplate("upper-body");
 assert.equal(routine.name,"Upper Body");
 assert.ok(routine.exercises.some(item=>item.exerciseId==="shoulderPress"));
 assert.equal(ROUTINE_TEMPLATES.length,3);
});
test("assigns weekly days and resolves today's routine",()=>{
 const {planner}=fixture();
 const a=planner.createRoutine({name:"Monday",exercises:[exercise()]});
 const b=planner.createRoutine({name:"Tuesday",exercises:[exercise("curl")]});
 planner.setDayRoutine("monday",a.id);planner.setDayRoutine("tuesday",b.id);
 assert.equal(planner.getRoutineForDate(new Date(2026,0,5)).id,a.id);
 assert.equal(planner.getRoutineForDate(new Date(2026,0,6)).id,b.id);
 assert.equal(planner.getRoutineForDate(new Date(2026,0,7)),null);
});
test("deleting a routine clears its weekly schedule entries",()=>{
 const {planner}=fixture();
 const a=planner.createRoutine({name:"Day A",exercises:[exercise()]});
 planner.setDayRoutine("monday",a.id);
 assert.equal(planner.deleteRoutine(a.id),true);
 assert.equal(planner.getSchedule().monday,null);
 assert.equal(planner.deleteRoutine(a.id),false);
});
test("restores saved routines and schedule from storage",()=>{
 const {planner,storage}=fixture();
 const routine=planner.createFromTemplate("lower-body");
 planner.setDayRoutine("friday",routine.id);
 const restored=new PlanLibrary({storage});
 assert.equal(restored.getRoutineForDate(new Date(2026,0,9)).name,"Lower Body");
 assert.equal(restored.getRoutines().length,1);
});
test("validates schedule assignments and weekday names",()=>{
 const {planner}=fixture();
 assert.throws(()=>planner.setDayRoutine("funday",null),/weekday/);
 assert.throws(()=>planner.setDayRoutine("monday","missing"),/exists/);
 assert.throws(()=>planner.setSchedule({monday:"missing"}),/Invalid routine/);
 assert.deepEqual(WEEKDAYS.length,7);
});
