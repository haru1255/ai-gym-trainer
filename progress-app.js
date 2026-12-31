import {WorkoutHistory} from "./workout.js";
import {buildTrainingInsights} from "./training-intelligence.js";
const $=id=>document.getElementById(id);
let store=null,lastInsights=null;
try{store=new WorkoutHistory();}catch(error){$("goalStatus").textContent="Local storage is unavailable in this browser.";console.error(error);}
const fmt=value=>Number(value??0).toLocaleString();
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function localKey(date){
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
function renderTrend(insights,preferredId){
 const select=$("trendExercise");
 const trends=Object.values(insights.exerciseTrends).sort((a,b)=>a.exerciseName.localeCompare(b.exerciseName));
 const selected=trends.find(item=>item.exerciseId===preferredId)??trends[0]??null;
 select.replaceChildren();
 for(const item of trends){
  const option=el("option","",item.exerciseName);option.value=item.exerciseId;select.append(option);
 }
 if(!selected){
  const option=el("option","","No exercise data");option.value="";select.append(option);
 }
 select.value=selected?.exerciseId??"";
 const chart=$("trendChart");chart.replaceChildren();
 if(!selected||!selected.points.length){
  chart.append(el("div","empty-insight","No logged exercise history in the selected 90-day window."));
  $("trendMeta").textContent="Log completed workouts to build an exercise trend.";return;
 }
 const points=selected.points.slice(-8),max=Math.max(1,...points.map(point=>point.totalReps));
 for(const point of points){
  const date=new Date(point.date);
  const col=el("div","trend-column");
  const track=el("div","trend-track");
  const bar=el("div","trend-bar");
  bar.style.height=(point.totalReps?Math.max(5,point.totalReps/max*100):0)+"%";
  track.append(bar);
  const dateLabel=date.toLocaleDateString(undefined,{month:"numeric",day:"numeric"});
  col.title=date.toLocaleDateString()+" · "+point.totalReps+" reps · "+point.sets+" sets";
  col.append(track,el("strong","",fmt(point.totalReps)),el("span","",dateLabel));
  chart.append(col);
 }
 $("trendMeta").textContent=selected.exerciseName+" · "+selected.points.length+
  " logged workout"+(selected.points.length===1?"":"s")+" in the last 90 days. Bars show total recorded reps per workout.";
}
function renderPlanInsights(insights){
 $("plannedWorkoutsCount").textContent=fmt(insights.plannedSessionCount);
 $("plannedAverage").textContent=insights.averagePlanScore===null?"—":insights.averagePlanScore+"%";
 $("plannedSetCount").textContent=fmt(insights.loggedPlannedSets)+" / "+fmt(insights.plannedSets);
 const list=$("plannedSessionList");list.replaceChildren();
 if(!insights.recentPlannedSessions.length){
  list.append(el("div","empty-insight","No completed planned workouts yet. Start a routine from the planner and finish a logged workout to compare results."));
 }else{
  for(const session of insights.recentPlannedSessions){
   const card=el("article","plan-session");
   const head=el("div","plan-session-head");
   const left=el("div");left.append(el("strong","",session.routineName));
   left.append(el("div","",el("small","",new Date(session.completedAt).toLocaleDateString()).textContent));
   head.append(left,el("strong","",session.score+"%"));
   card.append(head);
   card.append(el("div","plan-session-meta",
    session.setsCounted+" / "+session.setsPlanned+" planned sets logged · "+
    session.setsMet+" sets met rep target · "+session.exercisesMet+"/"+session.exercisesPlanned+" exercises met all targets"));
   const track=el("div","insight-track"),fill=el("div","insight-fill");
   fill.style.width=session.score+"%";track.append(fill);card.append(track);list.append(card);
  }
 }
 const suggestions=$("progressionList");suggestions.replaceChildren();
 if(!insights.progressionSuggestions.length){
  suggestions.append(el("div","empty-insight","No progression prompt yet. The same planned exercise targets must be met in two recent completed sessions."));
 }else{
  for(const item of insights.progressionSuggestions){
   const card=el("article","suggestion");
   card.append(el("strong","",item.exerciseName));
   card.append(el("small","",item.sets+" sets × "+item.reps+" reps"+
    (item.plannedLoadKg>0?" · "+item.plannedLoadKg+" kg planned":" · bodyweight / no external load logged")));
   card.append(el("p","",item.suggestion));suggestions.append(card);
  }
 }
}
function render(){
 if(!store)return;
 const data=store.getProgress(),goals=store.getGoals();
 lastInsights=buildTrainingInsights(store.getHistory(),{now:Date.now(),days:90});
 $("currentStreak").replaceChildren(document.createTextNode(String(data.streak.current)+" "),el("small","","days"));
 $("longestStreak").replaceChildren(document.createTextNode(String(data.streak.longest)+" "),el("small","","days"));
 $("monthWorkouts").replaceChildren(document.createTextNode(String(data.last30Days.workouts)+" "),el("small","","workouts"));
 $("monthVolume").replaceChildren(document.createTextNode(fmt(data.last30Days.loadVolumeKg)+" "),el("small","","kg-reps"));
 $("workoutGoalText").textContent=data.weekly.workouts+" / "+goals.weeklyWorkouts+" workouts";
 $("repGoalText").textContent=fmt(data.weekly.reps)+" / "+fmt(goals.weeklyReps)+" reps";
 $("workoutGoalFill").style.width=Math.min(100,data.weekly.workoutGoalPercent)+"%";
 $("repGoalFill").style.width=Math.min(100,data.weekly.repGoalPercent)+"%";
 const chart=$("weekChart");chart.replaceChildren();
 const max=Math.max(1,...data.weekly.daily.map(day=>day.reps));
 for(const day of data.weekly.daily){
  const col=el("div","day-column"),barTrack=el("div","day-bar-track"),bar=el("div","day-bar");
  bar.style.height=(day.reps?Math.max(5,day.reps/max*100):0)+"%";
  barTrack.append(bar);col.append(barTrack,el("strong","",day.reps?fmt(day.reps):"—"),el("span","",day.label));chart.append(col);
 }
 const heat=$("heatmap");heat.replaceChildren();
 const sessions=store.getHistory(),today=new Date();
 const start=new Date(today.getFullYear(),today.getMonth(),today.getDate()-29),countByDay={};
 for(const session of sessions){
  const d=new Date(session.completedAt),key=localKey(d);
  countByDay[key]=(countByDay[key]??0)+1;
 }
 for(let i=0;i<30;i++){
  const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),key=localKey(d);
  const count=countByDay[key]??0,cell=el("div","heat-cell");
  cell.dataset.count=String(Math.min(4,count));cell.title=key+": "+count+" completed workouts";heat.append(cell);
 }
 const records=$("recordList");records.replaceChildren();
 const sorted=Object.entries(data.records).sort((a,b)=>b[1].totalReps-a[1].totalReps);
 if(!sorted.length)records.append(el("div","empty-records","Complete a workout and log sets to begin building your exercise records."));
 for(const [id,record] of sorted){
  const row=el("div","record-row"),right=el("div","record-values");
  row.append(el("strong","",record.exerciseName));
  right.append(el("div","","Best set · "+record.bestSetReps+" reps"));
  right.append(el("div","","Best load · "+record.bestLoadKg+" kg"));
  right.append(el("div","","Total · "+record.totalSets+" sets / "+fmt(record.totalReps)+" reps"));
  row.append(right);records.append(row);
 }
 $("weeklyWorkouts").value=goals.weeklyWorkouts;$("weeklyReps").value=goals.weeklyReps;
 renderPlanInsights(lastInsights);renderTrend(lastInsights,$("trendExercise").value);
}
$("goalForm").addEventListener("submit",event=>{
 event.preventDefault();if(!store)return;
 try{
  const goals=store.setGoals({
   weeklyWorkouts:Number($("weeklyWorkouts").value),
   weeklyReps:Number($("weeklyReps").value)
  });
  $("goalStatus").textContent="Goals saved: "+goals.weeklyWorkouts+" workouts and "+goals.weeklyReps+" reps per week.";
  render();
 }catch(error){$("goalStatus").textContent=error.message;}
});
$("trendExercise").addEventListener("change",()=>{if(lastInsights)renderTrend(lastInsights,$("trendExercise").value);});
render();
