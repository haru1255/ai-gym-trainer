/**
 * Device-local workout sessions, load logging, goals and progress analytics.
 * Camera frames and pose landmarks are never stored in this module.
 */
export const WORKOUT_STORAGE_KEY = "formlab.workouts.v1";
export const GOALS_STORAGE_KEY = "formlab.goals.v1";
export const DEFAULT_GOALS = Object.freeze({ weeklyWorkouts: 3, weeklyReps: 150 });

const iso = milliseconds => new Date(milliseconds).toISOString();
const clone = value => value === null ? null : JSON.parse(JSON.stringify(value));
const csvCell = value => '"' + String(value ?? "").replaceAll('"', '""') + '"';
const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
const localDateKey = date => [
  date.getFullYear(),
  String(date.getMonth()+1).padStart(2,"0"),
  String(date.getDate()).padStart(2,"0")
].join("-");
const fromDateKey = key => {
  const [year,month,day]=key.split("-").map(Number);
  return new Date(year,month-1,day);
};
const shiftDate = (date,days) => {
  const copy=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  copy.setDate(copy.getDate()+days);
  return copy;
};
const dayDistance = (earlier,later) => Math.round(
  (Date.UTC(later.getFullYear(),later.getMonth(),later.getDate())
   -Date.UTC(earlier.getFullYear(),earlier.getMonth(),earlier.getDate()))/86400000
);
const mondayOf = date => shiftDate(date,-((date.getDay()+6)%7));
const round2 = value => Math.round(value*100)/100;

function streakStats(dateKeys,today) {
  if(!dateKeys.length)return {current:0,longest:0,lastWorkoutDate:null};
  const sorted=[...dateKeys].sort();
  const unique=[...new Set(sorted)];
  let longest=1,run=1;
  for(let i=1;i<unique.length;i++){
    const gap=dayDistance(fromDateKey(unique[i-1]),fromDateKey(unique[i]));
    run=gap===1?run+1:1;
    longest=Math.max(longest,run);
  }
  const todayKey=localDateKey(today);
  const yesterdayKey=localDateKey(shiftDate(today,-1));
  const latest=unique.at(-1);
  let current=0;
  if(latest===todayKey||latest===yesterdayKey){
    current=1;
    let cursor=fromDateKey(latest);
    while(unique.includes(localDateKey(shiftDate(cursor,-1)))){
      cursor=shiftDate(cursor,-1);current++;
    }
  }
  return {current,longest,lastWorkoutDate:latest};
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
    this.storage=storage;
    this.now=now;
    this.idFactory=idFactory;
    this.data=this.read();
    this.goals=this.readGoals();
  }

  read() {
    try {
      const parsed=JSON.parse(this.storage.getItem(WORKOUT_STORAGE_KEY)??"null");
      if(parsed?.schemaVersion===1&&Array.isArray(parsed.sessions)){
        return {schemaVersion:1,activeSessionId:parsed.activeSessionId??null,sessions:parsed.sessions};
      }
    } catch(error) {
      console.warn("Workout history could not be read; starting with an empty history.",error);
    }
    return {schemaVersion:1,activeSessionId:null,sessions:[]};
  }

  readGoals() {
    try {
      const parsed=JSON.parse(this.storage.getItem(GOALS_STORAGE_KEY)??"null");
      return {
        weeklyWorkouts:Number.isSafeInteger(parsed?.weeklyWorkouts)
          ?clamp(parsed.weeklyWorkouts,1,14):DEFAULT_GOALS.weeklyWorkouts,
        weeklyReps:Number.isSafeInteger(parsed?.weeklyReps)
          ?clamp(parsed.weeklyReps,1,2000):DEFAULT_GOALS.weeklyReps
      };
    } catch {
      return {...DEFAULT_GOALS};
    }
  }

  persist() { this.storage.setItem(WORKOUT_STORAGE_KEY,JSON.stringify(this.data)); }
  persistGoals() { this.storage.setItem(GOALS_STORAGE_KEY,JSON.stringify(this.goals)); }

  findActive() {
    return this.data.sessions.find(session=>
      session.id===this.data.activeSessionId&&session.status==="active"
    )??null;
  }

  getActiveSession() { return clone(this.findActive()); }

  startSession({routine=null}={}) {
    const existing=this.findActive();
    if(existing){
      if(!existing.routineSnapshot&&routine&&typeof routine.id==="string"&&Array.isArray(routine.exercises)){
        existing.routineSnapshot={
          id:routine.id,name:String(routine.name??"Planned workout").slice(0,60),
          exercises:routine.exercises.map(item=>({
            exerciseId:item.exerciseId,exerciseName:item.exerciseName,sets:item.sets,
            reps:item.reps,restSeconds:item.restSeconds,loadKg:item.loadKg??0
          }))
        };
        this.persist();
      }
      return clone(existing);
    }
    const startedAt=iso(this.now());
    const routineSnapshot=routine&&typeof routine.id==="string"&&Array.isArray(routine.exercises)
      ?{
        id:routine.id,
        name:String(routine.name??"Planned workout").slice(0,60),
        exercises:routine.exercises.map(item=>({
          exerciseId:item.exerciseId,
          exerciseName:item.exerciseName,
          sets:item.sets,
          reps:item.reps,
          restSeconds:item.restSeconds,
          loadKg:item.loadKg??0
        }))
      }:null;
    const session={
      id:this.idFactory(),startedAt,completedAt:null,status:"active",
      routineSnapshot,
      sets:[],rests:[],currentRest:null
    };
    this.data.sessions.push(session);
    this.data.activeSessionId=session.id;
    this.persist();
    return clone(session);
  }

  logSet({exerciseId,exerciseName,reps,loadKg=0,targetRestSeconds=60}={}) {
    const session=this.findActive();
    if(!session)throw new Error("Start a workout before logging a set.");
    if(session.currentRest)throw new Error("Finish the current rest interval before logging another set.");
    if(typeof exerciseId!=="string"||!exerciseId.trim())throw new TypeError("An exercise ID is required.");
    if(typeof exerciseName!=="string"||!exerciseName.trim())throw new TypeError("An exercise name is required.");
    if(!Number.isSafeInteger(reps)||reps<1||reps>1000)throw new RangeError("Reps must be a whole number from 1 to 1000.");
    if(typeof loadKg!=="number"||!Number.isFinite(loadKg)||loadKg<0||loadKg>500) {
      throw new RangeError("Load must be between 0 and 500 kg.");
    }
    if(!Number.isSafeInteger(targetRestSeconds)||targetRestSeconds<0||targetRestSeconds>600) {
      throw new RangeError("Rest duration must be between 0 and 600 seconds.");
    }
    const setNumber=session.sets.filter(set=>set.exerciseId===exerciseId).length+1;
    const set={
      id:this.idFactory(),exerciseId,exerciseName:exerciseName.trim(),
      setNumber,reps,loadKg:round2(loadKg),completedAt:iso(this.now()),targetRestSeconds
    };
    session.sets.push(set);
    this.persist();
    return clone(set);
  }

  startRest(targetSeconds=60) {
    const session=this.findActive();
    if(!session)throw new Error("Start a workout before starting rest.");
    if(session.currentRest)throw new Error("A rest interval is already running.");
    if(!Number.isSafeInteger(targetSeconds)||targetSeconds<1||targetSeconds>600) {
      throw new RangeError("Rest duration must be between 1 and 600 seconds.");
    }
    if(!session.sets.length)throw new Error("Log a set before starting rest.");
    session.currentRest={startedAt:iso(this.now()),targetSeconds};
    this.persist();
    return clone(session.currentRest);
  }

  finishRest({skipped=false}={}) {
    const session=this.findActive();
    if(!session?.currentRest)return null;
    const now=this.now(),startedMs=Date.parse(session.currentRest.startedAt);
    const rest={
      startedAt:session.currentRest.startedAt,completedAt:iso(now),
      actualSeconds:Math.max(0,Math.round((now-startedMs)/1000)),
      targetSeconds:session.currentRest.targetSeconds,skipped:Boolean(skipped)
    };
    session.rests.push(rest);session.currentRest=null;this.persist();
    return clone(rest);
  }

  completeSession() {
    const session=this.findActive();
    if(!session)throw new Error("There is no active workout to finish.");
    if(!session.sets.length)throw new Error("Log at least one set before finishing the workout.");
    if(session.currentRest)this.finishRest({skipped:true});
    session.status="completed";session.completedAt=iso(this.now());
    this.data.activeSessionId=null;this.persist();
    return clone(session);
  }

  getHistory() {
    return clone(this.data.sessions
      .filter(session=>session.status==="completed")
      .sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt)));
  }

  getGoals() { return clone(this.goals); }

  setGoals({weeklyWorkouts=this.goals.weeklyWorkouts,weeklyReps=this.goals.weeklyReps}={}) {
    if(!Number.isSafeInteger(weeklyWorkouts)||weeklyWorkouts<1||weeklyWorkouts>14) {
      throw new RangeError("Weekly workout goal must be from 1 to 14.");
    }
    if(!Number.isSafeInteger(weeklyReps)||weeklyReps<1||weeklyReps>2000) {
      throw new RangeError("Weekly repetition goal must be from 1 to 2000.");
    }
    this.goals={weeklyWorkouts,weeklyReps};
    this.persistGoals();
    return this.getGoals();
  }

  getSummary() {
    const history=this.getHistory();
    const sets=history.flatMap(session=>session.sets);
    const exerciseBreakdown={};
    for(const set of sets){
      const item=exerciseBreakdown[set.exerciseId]??{exerciseName:set.exerciseName,sets:0,reps:0};
      item.sets++;item.reps+=set.reps;exerciseBreakdown[set.exerciseId]=item;
    }
    return {
      workouts:history.length,totalSets:sets.length,
      totalReps:sets.reduce((sum,set)=>sum+set.reps,0),
      exercises:exerciseBreakdown,lastWorkoutAt:history[0]?.completedAt??null
    };
  }

  getProgress({now=this.now()}={}) {
    const today=new Date(now);
    const history=this.getHistory();
    const dated=history.map(session=>({
      session,date:new Date(session.completedAt),
      key:localDateKey(new Date(session.completedAt))
    }));
    const todayKey=localDateKey(today);
    const weekStart=mondayOf(today);
    const weekKeys=Array.from({length:7},(_,i)=>localDateKey(shiftDate(weekStart,i)));
    const weekSet=new Set(weekKeys);
    const weekSessions=dated.filter(item=>weekSet.has(item.key));
    const weekSets=weekSessions.flatMap(item=>item.session.sets);
    const daily=weekKeys.map(key=>{
      const sets=weekSessions.filter(item=>item.key===key).flatMap(item=>item.session.sets);
      const date=fromDateKey(key);
      return {
        date:key,label:date.toLocaleDateString(undefined,{weekday:"short"}),
        workouts:weekSessions.filter(item=>item.key===key).length,
        sets:sets.length,reps:sets.reduce((sum,set)=>sum+set.reps,0)
      };
    });
    const monthStart=shiftDate(today,-29);
    const last30=dated.filter(item=>dayDistance(monthStart,item.date)>=0&&dayDistance(item.date,today)>=0);
    const monthSets=last30.flatMap(item=>item.session.sets);
    const records={};
    for(const set of dated.flatMap(item=>item.session.sets)){
      const record=records[set.exerciseId]??{
        exerciseName:set.exerciseName,bestSetReps:0,bestLoadKg:0,
        bestLoadReps:0,bestVolumeKg:0,totalSets:0,totalReps:0
      };
      record.totalSets++;record.totalReps+=set.reps;
      if(set.reps>record.bestSetReps)record.bestSetReps=set.reps;
      const load=Number.isFinite(set.loadKg)?set.loadKg:0;
      if(load>record.bestLoadKg){record.bestLoadKg=load;record.bestLoadReps=set.reps;}
      const volume=load*set.reps;
      if(volume>record.bestVolumeKg)record.bestVolumeKg=volume;
      records[set.exerciseId]=record;
    }
    const weeklyWorkoutCount=weekSessions.length;
    const weeklyRepCount=weekSets.reduce((sum,set)=>sum+set.reps,0);
    const weeklyLoadVolume=weekSets.reduce((sum,set)=>sum+set.reps*(set.loadKg??0),0);
    const days=dated.map(item=>item.key);
    const streak=streakStats(days,today);
    return {
      today:todayKey,
      weekly:{
        start:weekKeys[0],end:weekKeys[6],workouts:weeklyWorkoutCount,
        sets:weekSets.length,reps:weeklyRepCount,
        loadVolumeKg:round2(weeklyLoadVolume),daily,
        workoutGoal:this.goals.weeklyWorkouts,repGoal:this.goals.weeklyReps,
        workoutGoalPercent:Math.round(100*weeklyWorkoutCount/this.goals.weeklyWorkouts),
        repGoalPercent:Math.round(100*weeklyRepCount/this.goals.weeklyReps)
      },
      last30Days:{
        workouts:last30.length,sets:monthSets.length,
        reps:monthSets.reduce((sum,set)=>sum+set.reps,0),
        loadVolumeKg:round2(monthSets.reduce((sum,set)=>sum+set.reps*(set.loadKg??0),0))
      },
      streak,records
    };
  }

  exportCSV() {
    const rows=[[
      "workout_id","workout_started_at","workout_completed_at",
      "routine_name","exercise_id","exercise_name","set_number","reps","load_kg",
      "set_completed_at","target_rest_seconds"
    ]];
    for(const session of this.data.sessions){
      for(const set of session.sets){
        rows.push([
          session.id,session.startedAt,session.completedAt??"",
          session.routineSnapshot?.name??"",
          set.exerciseId,set.exerciseName,set.setNumber,set.reps,set.loadKg??0,
          set.completedAt,set.targetRestSeconds
        ]);
      }
    }
    return rows.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";
  }

  snapshot() {
    return {
      activeSession:this.getActiveSession(),history:this.getHistory(),
      summary:this.getSummary(),progress:this.getProgress(),goals:this.getGoals()
    };
  }
}
