/**
 * Analysis of completed planned workouts and device-local exercise trends.
 * Scores compare logged sets with the routine snapshot captured at workout start.
 * This module does not change plans, prescribe loads, or assess exercise safety.
 */
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const round1=value=>Math.round(value*10)/10;
const validPositiveInteger=value=>Number.isSafeInteger(value)&&value>0;

export function analyzePlannedSession(session){
 if(!session||session.status!=="completed"||!session.routineSnapshot||
    !Array.isArray(session.routineSnapshot.exercises)||!Array.isArray(session.sets))return null;
 const plans=session.routineSnapshot.exercises.filter(item=>
  item&&typeof item.exerciseId==="string"&&validPositiveInteger(item.sets)&&validPositiveInteger(item.reps)
 );
 if(!plans.length)return null;
 const actualByExercise=new Map();
 for(const set of session.sets){
  if(!set||typeof set.exerciseId!=="string"||!Number.isFinite(set.reps)||set.reps<0)continue;
  const list=actualByExercise.get(set.exerciseId)??[];
  list.push(set);actualByExercise.set(set.exerciseId,list);
 }
 for(const list of actualByExercise.values()){
  list.sort((a,b)=>(a.setNumber??0)-(b.setNumber??0)||
   Date.parse(a.completedAt??"")-Date.parse(b.completedAt??""));
 }
 const cursors=new Map(),exerciseMap=new Map();
 let setsPlanned=0,setsCounted=0,targetRepCount=0,attainedRepCount=0;
 for(const plan of plans){
  const cursor=cursors.get(plan.exerciseId)??0;
  const all=actualByExercise.get(plan.exerciseId)??[];
  const assigned=all.slice(cursor,cursor+plan.sets);
  cursors.set(plan.exerciseId,cursor+plan.sets);
  const bucket=exerciseMap.get(plan.exerciseId)??{
   exerciseId:plan.exerciseId,exerciseName:plan.exerciseName??plan.exerciseId,
   setsPlanned:0,setsLogged:0,setsMet:0,targetRepCount:0,attainedRepCount:0,
   targetRepValues:[],plannedLoadValues:[],actualLoads:[]
  };
  bucket.setsPlanned+=plan.sets;
  bucket.setsLogged+=assigned.length;
  bucket.targetRepValues.push(plan.reps);
  bucket.plannedLoadValues.push(Number.isFinite(plan.loadKg)?plan.loadKg:0);
  for(let index=0;index<plan.sets;index++){
   const set=assigned[index];
   bucket.targetRepCount+=plan.reps;
   const achieved=set?Math.min(plan.reps,set.reps):0;
   bucket.attainedRepCount+=achieved;
   if(set&&set.reps>=plan.reps)bucket.setsMet++;
   if(set)bucket.actualLoads.push(Number.isFinite(set.loadKg)?set.loadKg:0);
  }
  exerciseMap.set(plan.exerciseId,bucket);
  setsPlanned+=plan.sets;
  setsCounted+=assigned.length;
  targetRepCount+=plan.sets*plan.reps;
  attainedRepCount+=assigned.reduce((sum,set)=>sum+Math.min(plan.reps,set.reps),0);
 }
 const exerciseResults=[...exerciseMap.values()].map(item=>{
  const uniqueTargets=[...new Set(item.targetRepValues)];
  const uniqueLoads=[...new Set(item.plannedLoadValues.map(value=>round1(value)))];
  return {
   exerciseId:item.exerciseId,exerciseName:item.exerciseName,
   setsPlanned:item.setsPlanned,setsLogged:item.setsLogged,setsMet:item.setsMet,
   targetReps:uniqueTargets.length===1?uniqueTargets[0]:null,
   plannedLoadKg:uniqueLoads.length===1?uniqueLoads[0]:null,
   metTargets:item.setsLogged>=item.setsPlanned&&item.setsMet===item.setsPlanned,
   actualAverageLoadKg:item.actualLoads.length
    ?round1(item.actualLoads.reduce((sum,value)=>sum+value,0)/item.actualLoads.length):null
  };
 });
 return {
  sessionId:session.id??null,routineId:session.routineSnapshot.id??null,
  routineName:String(session.routineSnapshot.name??"Planned workout"),
  startedAt:session.startedAt??null,completedAt:session.completedAt??null,
  score:targetRepCount?Math.round(100*attainedRepCount/targetRepCount):0,
  setsPlanned,setsCounted,setsMet:exerciseResults.reduce((sum,item)=>sum+item.setsMet,0),
  exercisesPlanned:exerciseResults.length,exercisesMet:exerciseResults.filter(item=>item.metTargets).length,
  exerciseResults
 };
}

export function buildTrainingInsights(history,{now=Date.now(),days=90}={}){
 const safeHistory=Array.isArray(history)?history:[];
 const currentTime=Number.isFinite(now)?now:Date.now();
 const windowDays=validPositiveInteger(days)?Math.min(days,3650):90;
 const cutoff=currentTime-windowDays*86400000;
 const planned=safeHistory
  .filter(session=>session?.status==="completed"&&session.completedAt&&Number.isFinite(Date.parse(session.completedAt)))
  .map(session=>analyzePlannedSession(session))
  .filter(Boolean)
  .sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt));
 const plannedScores=planned.map(item=>item.score);
 const averageScore=plannedScores.length
  ?Math.round(plannedScores.reduce((sum,value)=>sum+value,0)/plannedScores.length):null;

 const trendMap=new Map();
 for(const session of safeHistory){
  if(session?.status!=="completed"||!session.completedAt)continue;
  const completedMs=Date.parse(session.completedAt);
  if(!Number.isFinite(completedMs)||completedMs<cutoff||completedMs>currentTime)continue;
  const byExercise=new Map();
  for(const set of Array.isArray(session.sets)?session.sets:[]){
   if(!set||typeof set.exerciseId!=="string"||!Number.isFinite(set.reps)||set.reps<0)continue;
   const item=byExercise.get(set.exerciseId)??{
    exerciseId:set.exerciseId,exerciseName:set.exerciseName??set.exerciseId,
    sets:0,reps:0,loadTotal:0,loadVolumeKg:0
   };
   const load=Number.isFinite(set.loadKg)?Math.max(0,set.loadKg):0;
   item.sets++;item.reps+=set.reps;item.loadTotal+=load;item.loadVolumeKg+=load*set.reps;
   byExercise.set(set.exerciseId,item);
  }
  for(const item of byExercise.values()){
   const points=trendMap.get(item.exerciseId)??{
    exerciseId:item.exerciseId,exerciseName:item.exerciseName,points:[]
   };
   points.points.push({
    date:session.completedAt,totalReps:item.reps,sets:item.sets,
    averageLoadKg:item.sets?round1(item.loadTotal/item.sets):0,
    loadVolumeKg:round1(item.loadVolumeKg)
   });
   trendMap.set(item.exerciseId,points);
  }
 }
 const exerciseTrends=Object.fromEntries([...trendMap.entries()].map(([id,item])=>[
  id,{...item,points:item.points.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))}
 ]));
 const recentByExercise=new Map();
 for(const session of planned){
  for(const result of session.exerciseResults){
   const list=recentByExercise.get(result.exerciseId)??[];
   list.push({...result,completedAt:session.completedAt,routineName:session.routineName});
   recentByExercise.set(result.exerciseId,list);
  }
 }
 const progressionSuggestions=[];
 for(const [exerciseId,entries] of recentByExercise){
  const recent=entries.slice(0,2);
  if(recent.length<2)continue;
  const [latest,previous]=recent;
  const stable=latest.setsPlanned===previous.setsPlanned&&
   latest.targetReps!==null&&latest.targetReps===previous.targetReps&&
   latest.plannedLoadKg!==null&&latest.plannedLoadKg===previous.plannedLoadKg;
  if(!stable||!latest.metTargets||!previous.metTargets)continue;
  let suggestion;
  if(latest.plannedLoadKg>0){
   if(latest.actualAverageLoadKg===null||previous.actualAverageLoadKg===null||
      latest.actualAverageLoadKg<latest.plannedLoadKg||previous.actualAverageLoadKg<previous.plannedLoadKg)continue;
   suggestion="You met the same set, rep and logged-load targets in two recent sessions. Consider a small load increase only if every rep felt controlled and recovery is good.";
  }else{
   suggestion="You met the same set and rep targets in two recent sessions. Consider adding just 1 rep per set next time, provided every rep stays controlled.";
  }
  progressionSuggestions.push({
   exerciseId,exerciseName:latest.exerciseName,sets:latest.setsPlanned,
   reps:latest.targetReps,plannedLoadKg:latest.plannedLoadKg,
   suggestion,sessionDates:[latest.completedAt,previous.completedAt]
  });
 }
 progressionSuggestions.sort((a,b)=>a.exerciseName.localeCompare(b.exerciseName));
 return {
  plannedSessionCount:planned.length,averagePlanScore:averageScore,
  plannedSets:planned.reduce((sum,item)=>sum+item.setsPlanned,0),
  loggedPlannedSets:planned.reduce((sum,item)=>sum+item.setsCounted,0),
  recentPlannedSessions:planned.slice(0,8),
  exerciseTrends,progressionSuggestions:progressionSuggestions.slice(0,6),
  trendWindowDays:windowDays
 };
}
