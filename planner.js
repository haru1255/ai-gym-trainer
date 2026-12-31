/**
 * Device-local workout routines and weekly schedule.
 * A routine stores exercise targets, not prescribed medical or coaching advice.
 */
export const PLANNER_STORAGE_KEY = "formlab.planner.v1";
export const WEEKDAYS = Object.freeze([
  "monday","tuesday","wednesday","thursday","friday","saturday","sunday"
]);
export const EXERCISE_CATALOG = Object.freeze([
  {id:"squat",name:"Squat",tracker:"squat"},
  {id:"pushup",name:"Push-up",tracker:"exercise"},
  {id:"lunge",name:"Lunge",tracker:"exercise"},
  {id:"curl",name:"Bicep curl",tracker:"exercise"},
  {id:"shoulderPress",name:"Shoulder press",tracker:"exercise"}
]);
export const ROUTINE_TEMPLATES = Object.freeze([
  {
    id:"full-body-basics",name:"Full Body Basics",
    description:"A balanced starter routine using the movements currently tracked by FormLab.",
    exercises:[
      {exerciseId:"squat",sets:3,reps:10,restSeconds:90,loadKg:0},
      {exerciseId:"pushup",sets:3,reps:8,restSeconds:60,loadKg:0},
      {exerciseId:"lunge",sets:2,reps:10,restSeconds:60,loadKg:0},
      {exerciseId:"curl",sets:2,reps:12,restSeconds:60,loadKg:0}
    ]
  },
  {
    id:"upper-body",name:"Upper Body",
    description:"Push, curl and shoulder-press movement targets.",
    exercises:[
      {exerciseId:"pushup",sets:3,reps:10,restSeconds:75,loadKg:0},
      {exerciseId:"curl",sets:3,reps:12,restSeconds:60,loadKg:0},
      {exerciseId:"shoulderPress",sets:3,reps:10,restSeconds:90,loadKg:0}
    ]
  },
  {
    id:"lower-body",name:"Lower Body",
    description:"Squat and lunge movement targets.",
    exercises:[
      {exerciseId:"squat",sets:3,reps:10,restSeconds:90,loadKg:0},
      {exerciseId:"lunge",sets:3,reps:10,restSeconds:75,loadKg:0}
    ]
  }
]);

const clone=value=>value===null?null:JSON.parse(JSON.stringify(value));
const validInteger=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const normalizeExercise=(item,index)=>{
  if(!item||!EXERCISE_CATALOG.some(exercise=>exercise.id===item.exerciseId)){
    throw new TypeError("Choose a supported exercise for item "+(index+1)+".");
  }
  if(!validInteger(item.sets,1,10))throw new RangeError("Sets must be from 1 to 10.");
  if(!validInteger(item.reps,1,100))throw new RangeError("Target reps must be from 1 to 100.");
  if(!validInteger(item.restSeconds,0,600))throw new RangeError("Rest must be from 0 to 600 seconds.");
  if(typeof item.loadKg!=="number"||!Number.isFinite(item.loadKg)||item.loadKg<0||item.loadKg>500){
    throw new RangeError("Planned load must be between 0 and 500 kg.");
  }
  const name=EXERCISE_CATALOG.find(exercise=>exercise.id===item.exerciseId).name;
  return {
    id:typeof item.id==="string"&&item.id?item.id:"exercise-"+(index+1),
    exerciseId:item.exerciseId,exerciseName:name,
    sets:item.sets,reps:item.reps,restSeconds:item.restSeconds,
    loadKg:Math.round(item.loadKg*100)/100
  };
};
const normalizeRoutine=(routine,{idFactory=()=> "routine-"+Date.now().toString(36)}={})=>{
  if(!routine||typeof routine.name!=="string"||!routine.name.trim())throw new TypeError("Routine name is required.");
  if(routine.name.trim().length>60)throw new RangeError("Routine name must be 60 characters or fewer.");
  if(!Array.isArray(routine.exercises)||routine.exercises.length<1||routine.exercises.length>20){
    throw new RangeError("A routine must contain between 1 and 20 exercises.");
  }
  return {
    id:typeof routine.id==="string"&&routine.id?routine.id:idFactory(),
    name:routine.name.trim(),
    notes:typeof routine.notes==="string"?routine.notes.trim().slice(0,500):"",
    createdAt:routine.createdAt??new Date().toISOString(),
    updatedAt:new Date().toISOString(),
    exercises:routine.exercises.map(normalizeExercise)
  };
};

export class PlanLibrary{
  constructor({
    storage=globalThis.localStorage,
    now=()=>Date.now(),
    idFactory=()=>globalThis.crypto?.randomUUID?.()??"routine-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)
  }={}){
    if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function"){
      throw new Error("Local storage is unavailable in this browser.");
    }
    this.storage=storage;this.now=now;this.idFactory=idFactory;
    this.data=this.read();
  }
  read(){
    try{
      const parsed=JSON.parse(this.storage.getItem(PLANNER_STORAGE_KEY)??"null");
      if(parsed?.schemaVersion===1&&Array.isArray(parsed.routines)){
        const routines=parsed.routines.filter(r=>r&&typeof r.id==="string"&&typeof r.name==="string"&&Array.isArray(r.exercises));
        const schedule=Object.fromEntries(WEEKDAYS.map(day=>[
          day,typeof parsed.schedule?.[day]==="string"&&routines.some(r=>r.id===parsed.schedule[day])
            ?parsed.schedule[day]:null
        ]));
        return {schemaVersion:1,routines,schedule};
      }
    }catch(error){console.warn("Planner data could not be read; using an empty planner.",error);}
    return {schemaVersion:1,routines:[],schedule:Object.fromEntries(WEEKDAYS.map(day=>[day,null]))};
  }
  persist(){this.storage.setItem(PLANNER_STORAGE_KEY,JSON.stringify(this.data));}
  getRoutines(){return clone(this.data.routines.sort((a,b)=>a.name.localeCompare(b.name)));}
  getRoutine(id){return clone(this.data.routines.find(routine=>routine.id===id)??null);}
  getSchedule(){return clone(this.data.schedule);}
  createRoutine(input){
    const routine=normalizeRoutine({...input,id:this.idFactory(),createdAt:new Date(this.now()).toISOString()},
      {idFactory:this.idFactory});
    if(this.data.routines.some(item=>item.name.toLowerCase()===routine.name.toLowerCase())){
      throw new Error("A routine with this name already exists.");
    }
    this.data.routines.push(routine);this.persist();return clone(routine);
  }
  createFromTemplate(templateId,name=null){
    const template=ROUTINE_TEMPLATES.find(item=>item.id===templateId);
    if(!template)throw new Error("Unknown routine template.");
    return this.createRoutine({
      name:name??template.name,
      notes:template.description,
      exercises:template.exercises.map((item,index)=>({...item,id:"exercise-"+(index+1)}))
    });
  }
  updateRoutine(id,changes){
    const index=this.data.routines.findIndex(routine=>routine.id===id);
    if(index<0)throw new Error("Routine not found.");
    const current=this.data.routines[index];
    const next=normalizeRoutine({...current,...changes,id,createdAt:current.createdAt},{idFactory:this.idFactory});
    if(this.data.routines.some((item,i)=>i!==index&&item.name.toLowerCase()===next.name.toLowerCase())){
      throw new Error("A routine with this name already exists.");
    }
    this.data.routines[index]=next;this.persist();return clone(next);
  }
  deleteRoutine(id){
    const before=this.data.routines.length;
    this.data.routines=this.data.routines.filter(routine=>routine.id!==id);
    if(this.data.routines.length===before)return false;
    for(const day of WEEKDAYS)if(this.data.schedule[day]===id)this.data.schedule[day]=null;
    this.persist();return true;
  }
  setDayRoutine(day,routineId=null){
    if(!WEEKDAYS.includes(day))throw new TypeError("Choose a valid weekday.");
    if(routineId!==null&&!this.data.routines.some(routine=>routine.id===routineId)){
      throw new Error("Choose a routine that exists in your library.");
    }
    this.data.schedule[day]=routineId;this.persist();return this.getSchedule();
  }
  setSchedule(schedule){
    if(!schedule||typeof schedule!=="object")throw new TypeError("A weekly schedule is required.");
    for(const day of WEEKDAYS){
      const routineId=schedule[day]??null;
      if(routineId!==null&&!this.data.routines.some(routine=>routine.id===routineId)){
        throw new Error("Invalid routine assigned to "+day+".");
      }
    }
    this.data.schedule=Object.fromEntries(WEEKDAYS.map(day=>[day,schedule[day]??null]));
    this.persist();return this.getSchedule();
  }
  getRoutineForDate(date=new Date()){
    const dayIndex=(date.getDay()+6)%7;
    return this.getRoutine(this.data.schedule[WEEKDAYS[dayIndex]]);
  }
  snapshot(){return {routines:this.getRoutines(),schedule:this.getSchedule()};}
}
