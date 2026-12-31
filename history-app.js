import {WorkoutHistory} from "./workout.js";

const $=id=>document.getElementById(id);
let store=null;
try{
  store=new WorkoutHistory();
}catch(error){
  $("historyStatus").textContent="Local workout storage is unavailable in this browser. Check site storage permissions.";
  $("exportCsv").disabled=true;
}

const dateTime=value=>new Date(value).toLocaleString(undefined,{
  year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"
});
function element(tag,className,text){
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
}
function render(){
  if(!store)return;
  const snapshot=store.snapshot();
  const {summary,history,activeSession}=snapshot;
  $("totalWorkouts").textContent=summary.workouts;
  $("totalSets").textContent=summary.totalSets;
  $("totalReps").textContent=summary.totalReps;
  $("exportCsv").disabled=summary.totalSets===0 && !(activeSession?.sets?.length);
  $("historyStatus").textContent=activeSession
    ? "An active workout is saved on this device ("+activeSession.sets.length+" sets logged). Finish it in the tracker to add it to completed history."
    : "Showing "+history.length+" completed workout"+(history.length===1?"":"s")+".";
  const list=$("sessionList");
  list.replaceChildren();
  if(!history.length){
    list.append(element("div","empty-state","No completed workouts yet. Start a workout in the exercise or squat tracker, then log your sets."));
    return;
  }
  for(const session of history){
    const card=element("article","session-card");
    const head=element("div","session-card-head");
    const heading=element("div");
    heading.append(element("h3","",dateTime(session.startedAt)));
    const mins=Math.max(0,Math.round((Date.parse(session.completedAt)-Date.parse(session.startedAt))/60000));
    heading.append(element("div","session-meta",mins+" min · "+session.rests.length+" rest intervals"+(session.routineSnapshot?.name?" · "+session.routineSnapshot.name:" · Free workout")));
    head.append(heading);
    const reps=session.sets.reduce((sum,set)=>sum+set.reps,0);
    const loadVolume=session.sets.reduce((sum,set)=>sum+set.reps*(set.loadKg??0),0);
    head.append(element("strong","session-total",session.sets.length+" sets · "+reps+" reps · "+loadVolume.toFixed(1)+" kg-reps"));
    card.append(head);
    const rows=element("div","set-list");
    for(const set of session.sets){
      const row=element("div","set-row");
      row.append(element("span","",set.exerciseName+" · Set "+set.setNumber));
      row.append(element("span","",set.reps+" reps"));
      rows.append(row);
    }
    card.append(rows);
    list.append(card);
  }
}
$("exportCsv").addEventListener("click",()=>{
  if(!store)return;
  const csv=store.exportCSV();
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement("a");
  anchor.href=url;
  anchor.download="formlab-workouts-"+new Date().toISOString().slice(0,10)+".csv";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
});
render();
