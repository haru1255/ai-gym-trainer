import {WorkoutHistory} from "./workout.js";
const $=id=>document.getElementById(id);
let store=null;
try{store=new WorkoutHistory();}catch(error){$("goalStatus").textContent="Local storage is unavailable in this browser.";console.error(error);}
const fmt=value=>Number(value??0).toLocaleString();
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function render(){
 if(!store)return;
 const data=store.getProgress();
 const summary=store.getSummary();
 const goals=store.getGoals();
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
  const col=el("div","day-column");
  const barTrack=el("div","day-bar-track");
  const bar=el("div","day-bar");
  bar.style.height=(day.reps?Math.max(5,day.reps/max*100):0)+"%";
  barTrack.append(bar);
  col.append(barTrack,el("strong","",day.reps?fmt(day.reps):"—"),el("span","",day.label));
  chart.append(col);
 }
 const heat=$("heatmap");heat.replaceChildren();
 const sessions=store.getHistory();
 const today=new Date();
 const start=new Date(today.getFullYear(),today.getMonth(),today.getDate()-29);
 const countByDay={};
 for(const session of sessions){
  const d=new Date(session.completedAt);
  const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  countByDay[key]=(countByDay[key]??0)+1;
 }
 for(let i=0;i<30;i++){
  const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);
  const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const count=countByDay[key]??0;
  const cell=el("div","heat-cell");
  cell.dataset.count=String(Math.min(4,count));
  cell.title=key+": "+count+" completed workouts";
  heat.append(cell);
 }
 const records=$("recordList");records.replaceChildren();
 const sorted=Object.entries(data.records).sort((a,b)=>b[1].totalReps-a[1].totalReps);
 if(!sorted.length)records.append(el("div","empty-records","Complete a workout and log sets to begin building your exercise records."));
 for(const [id,record] of sorted){
  const row=el("div","record-row");
  const left=el("strong","",record.exerciseName);
  const right=el("div","record-values");
  right.append(el("div","", "Best set · "+record.bestSetReps+" reps"));
  right.append(el("div","", "Best load · "+record.bestLoadKg+" kg"));
  right.append(el("div","", "Total · "+record.totalSets+" sets / "+fmt(record.totalReps)+" reps"));
  row.append(left,right);records.append(row);
 }
 $("weeklyWorkouts").value=goals.weeklyWorkouts;
 $("weeklyReps").value=goals.weeklyReps;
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
render();
