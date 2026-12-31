import {PlanLibrary,EXERCISE_CATALOG,ROUTINE_TEMPLATES,WEEKDAYS} from "./planner.js";
const $=id=>document.getElementById(id);
const store=new PlanLibrary();
let editingId=null;
function node(tag,className,text){
 const item=document.createElement(tag);if(className)item.className=className;
 if(text!==undefined)item.textContent=text;return item;
}
function addExerciseRow(values={}){
 const row=node("div","exercise-row");
 const exerciseLabel=node("label","","EXERCISE");
 const select=node("select","exercise-input");
 for(const exercise of EXERCISE_CATALOG){
  const option=node("option","",exercise.name);option.value=exercise.id;select.append(option);
 }
 select.value=values.exerciseId??"squat";
 exerciseLabel.append(select);
 const field=(title,key,defaultValue,min,max,step=1,extra="")=>{
  const label=node("label",extra,title);
  const input=node("input","exercise-input");input.type="number";input.min=min;input.max=max;input.step=step;input.value=values[key]??defaultValue;input.required=true;
  label.append(input);return {label,input};
 };
 const sets=field("SETS","sets",3,1,10,1);
 const reps=field("REPS","reps",10,1,100,1);
 const rest=field("REST S","restSeconds",60,0,600,5,"field-rest");
 const load=field("LOAD KG","loadKg",0,0,500,.5,"field-load");
 row.append(exerciseLabel,sets.label,reps.label,rest.label,load.label);
 const remove=node("button","remove-exercise","×");remove.type="button";remove.title="Remove exercise";remove.setAttribute("aria-label","Remove exercise");
 remove.addEventListener("click",()=>{row.remove();if(!$("exerciseRows").children.length)addExerciseRow();});
 row.append(remove);
 row.getValues=()=>({
  exerciseId:select.value,sets:Number(sets.input.value),reps:Number(reps.input.value),
  restSeconds:Number(rest.input.value),loadKg:Number(load.input.value)
 });
 $("exerciseRows").append(row);
}
function readForm(){
 const exercises=[...$("exerciseRows").children].map(row=>row.getValues());
 return {name:$("routineName").value,notes:$("routineNotes").value,exercises};
}
function clearForm(){
 editingId=null;$("routineForm").reset();$("routineName").value="";$("routineNotes").value="";
 $("exerciseRows").replaceChildren();addExerciseRow();
 $("editorTitle").textContent="Create a routine";$("saveRoutine").textContent="Save routine";
 $("formStatus").textContent="";
}
function editRoutine(id){
 const routine=store.getRoutine(id);if(!routine)return;
 editingId=id;$("routineName").value=routine.name;$("routineNotes").value=routine.notes??"";
 $("exerciseRows").replaceChildren();routine.exercises.forEach(addExerciseRow);
 $("editorTitle").textContent="Edit routine";$("saveRoutine").textContent="Update routine";
 $("formStatus").textContent="Editing "+routine.name+".";
 window.scrollTo({top:0,behavior:"smooth"});
}
function startRoutine(routine){
 if(!routine?.exercises?.length)return;
 const first=routine.exercises[0];
 const page=first.exerciseId==="squat"?"squat.html":"exercise.html";
 window.location.href="./"+page+"?routine="+encodeURIComponent(routine.id);
}
function renderRoutines(){
 const list=$("routineList");list.replaceChildren();
 const routines=store.getRoutines();
 if(!routines.length){list.append(node("div","empty-planner","No routines yet. Create one above or add a starter template."));return;}
 for(const routine of routines){
  const card=node("article","routine-card");
  const head=node("div","routine-card-head");
  const text=node("div");text.append(node("h3","",routine.name));
  const setTotal=routine.exercises.reduce((sum,item)=>sum+item.sets,0);
  text.append(node("div","routine-meta",routine.exercises.length+" exercises · "+setTotal+" planned sets"));
  head.append(text);card.append(head);
  const chips=node("div","routine-exercises");
  for(const exercise of routine.exercises){
   chips.append(node("span","exercise-chip",exercise.exerciseName+" · "+exercise.sets+"×"+exercise.reps));
  }
  card.append(chips);
  if(routine.notes)card.append(node("p","routine-meta",routine.notes));
  const actions=node("div","routine-actions");
  const start=node("button","start","Start workout");start.type="button";start.addEventListener("click",()=>startRoutine(routine));
  const edit=node("button","","Edit");edit.type="button";edit.addEventListener("click",()=>editRoutine(routine.id));
  const del=node("button","delete","Delete");del.type="button";del.addEventListener("click",()=>{
   if(!window.confirm("Delete the routine '"+routine.name+"' and remove it from the weekly schedule?"))return;
   store.deleteRoutine(routine.id);renderAll();if(editingId===routine.id)clearForm();
  });
  actions.append(start,edit,del);card.append(actions);list.append(card);
 }
}
function renderTemplates(){
 const list=$("templateList");list.replaceChildren();
 for(const template of ROUTINE_TEMPLATES){
  const card=node("div","template-card");
  card.append(node("strong","",template.name),node("p","",template.description));
  const btn=node("button","","Add template");btn.type="button";
  btn.addEventListener("click",()=>{
   try{const routine=store.createFromTemplate(template.id);renderAll();editRoutine(routine.id);$("formStatus").textContent="Template added. Save any changes when ready.";}
   catch(error){$("formStatus").textContent=error.message;}
  });
  card.append(btn);list.append(card);
 }
}
function renderSchedule(){
 const grid=$("scheduleGrid");grid.replaceChildren();
 const schedule=store.getSchedule(),routines=store.getRoutines();
 for(const day of WEEKDAYS){
  const row=node("div","schedule-row");row.append(node("strong","",day));
  const select=node("select","planner-select");
  const none=node("option","","Rest / Unassigned");none.value="";select.append(none);
  for(const routine of routines){
   const option=node("option","",routine.name);option.value=routine.id;select.append(option);
  }
  select.value=schedule[day]??"";
  select.addEventListener("change",()=>{
   try{store.setDayRoutine(day,select.value||null);$("scheduleStatus").textContent="Schedule updated for "+day+".";renderToday();}
   catch(error){$("scheduleStatus").textContent=error.message;}
  });
  row.append(select);grid.append(row);
 }
}
function renderToday(){
 const routine=store.getRoutineForDate(new Date());
 $("todayTitle").textContent=routine?"Today's plan · "+routine.name:"Today's plan · Rest day";
 $("todayDetails").textContent=routine
  ?routine.exercises.length+" exercises · "+routine.exercises.reduce((sum,item)=>sum+item.sets,0)+" planned sets"
  :"No routine scheduled for today. You can use a rest day or choose another routine.";
 const start=$("todayStart");
 start.hidden=!routine;
 if(routine){
  const first=routine.exercises[0];
  start.href="./"+(first.exerciseId==="squat"?"squat.html":"exercise.html")+"?routine="+encodeURIComponent(routine.id);
 }
}
function renderAll(){renderRoutines();renderSchedule();renderToday();}
$("addExercise").addEventListener("click",()=>addExerciseRow());
$("cancelEdit").addEventListener("click",clearForm);
$("routineForm").addEventListener("submit",event=>{
 event.preventDefault();
 try{
  const values=readForm();
  if(editingId)store.updateRoutine(editingId,values);
  else store.createRoutine(values);
  clearForm();renderAll();$("formStatus").textContent="Routine saved on this device.";
 }catch(error){$("formStatus").textContent=error.message;}
});
addExerciseRow();renderTemplates();renderAll();
