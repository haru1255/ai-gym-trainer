import {FilesetResolver,PoseLandmarker} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs";
import {angleAt} from "./movement.js";
import {SquatTracker,SQUAT_PHASE} from "./squat.js";
import {analyzeExerciseForm,FormCueStabilizer} from "./form-analysis.js";
import {WorkoutHistory} from "./workout.js";
import {PlanLibrary} from "./planner.js";
const $=id=>document.getElementById(id);
const video=$("video"),canvas=$("overlay"),ctx=canvas.getContext("2d");
const tracker=new SquatTracker();
let activeRoutine=null;
try{
 const routineId=new URLSearchParams(window.location.search).get("routine");
 if(routineId)activeRoutine=new PlanLibrary().getRoutine(routineId);
}catch(error){console.warn("Could not load the selected routine:",error);}
const formCues=new FormCueStabilizer();
let workoutStore=null,restTimerId=null;
try{workoutStore=new WorkoutHistory();}catch(error){console.warn("Local workout history unavailable:",error);}
if(!activeRoutine)activeRoutine=workoutStore?.getActiveSession()?.routineSnapshot??null;
let landmarker=null,stream=null,raf=0,lastTime=-1,face="environment";
const links=[[11,23],[12,24],[11,12],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]];
function message(text,type=""){ $("status").textContent=text; $("status").dataset.type=type;}
function visible(p){return p&&(p.visibility??p.presence??0)>=.35;}
function updateUI(s=tracker.snapshot()){
 $("reps").textContent=s.reps;
 $("phase").textContent=s.phase.replaceAll("_"," ");
 $("tempo").textContent=s.lastRepDurationMs==null?"—":(s.lastRepDurationMs/1000).toFixed(1)+" s";
 $("guidance").textContent=s.message;
 $("standingValue").textContent=s.standingCaptured?s.standingAngle+"°":"Pending";
 $("bottomValue").textContent=s.bottomCaptured?s.bottomAngle+"°":"Pending";
 $("progress").textContent=s.captureStage?s.captureSamples+"/"+s.samplesRequired+" frames":s.calibrated?"Calibrated · "+s.calibrationDelta+"° difference":s.samplesRequired+" stable frames per capture";
 $("captureStanding").disabled=!stream||Boolean(s.captureStage);
 $("captureBottom").disabled=!stream||!s.standingCaptured||Boolean(s.captureStage);
 $("finish").disabled=!stream||!s.standingCaptured||!s.bottomCaptured||Boolean(s.captureStage);
 $("reset").disabled=!s.calibrated;
 $("logSet").disabled=!workoutStore?.getActiveSession()||s.reps<1||Boolean(workoutStore?.getActiveSession()?.currentRest);
}
function updateFormCue(state){
 $("formStatus").textContent=state.title;
 $("formCue").textContent=state.message;
 $("formPanel").dataset.level=state.level;
 $("formMetric").textContent=state.measurement===null||state.measurement===undefined
  ?"LIVE RULE CHECK":"SIGNAL · "+state.measurement+"°";
}
function updateWorkoutUI(){
 const active=workoutStore?.getActiveSession()??null;
 updateRoutineTarget(false);
 const sets=active?.sets??[];
 const setCount=sets.length;
 const reps=sets.reduce((sum,set)=>sum+set.reps,0);
 $("workoutStatus").textContent=active?"WORKOUT ACTIVE":"NO ACTIVE WORKOUT";
 $("workoutTotals").textContent=setCount+" sets · "+reps+" reps · "+sets.reduce((sum,set)=>sum+set.reps*(set.loadKg??0),0).toFixed(1)+" kg-reps";
 $("startWorkout").disabled=!workoutStore||Boolean(active);
 $("logSet").disabled=!active||tracker.snapshot().reps<1||Boolean(active.currentRest);
 $("finishWorkout").disabled=!active||!setCount;
 $("restControl").disabled=!active?.currentRest;
 $("restDuration").disabled=!active||Boolean(active.currentRest);
 if(active?.currentRest){
  const elapsed=(Date.now()-Date.parse(active.currentRest.startedAt))/1000;
  const remaining=Math.max(0,Math.ceil(active.currentRest.targetSeconds-elapsed));
  $("restCountdown").textContent=String(Math.floor(remaining/60)).padStart(2,"0")+":"+String(remaining%60).padStart(2,"0");
  if(remaining===0){
   workoutStore.finishRest();
   $("restCountdown").textContent="00:00";
   $("workoutMessage").textContent="Rest complete. Start your next set when ready.";
  }else $("workoutMessage").textContent="Rest interval in progress.";
 }else{
  $("restCountdown").textContent="—";
  if(active)$("workoutMessage").textContent="Log your completed set to record it and start a rest interval.";
 }
 if(active?.currentRest&&!restTimerId){
  restTimerId=setInterval(()=>{updateWorkoutUI();syncRestTimer();},250);
 }
 syncRestTimer();
}
function syncRestTimer(){
 const active=workoutStore?.getActiveSession();
 if(!active?.currentRest&&restTimerId){clearInterval(restTimerId);restTimerId=null;}
}
function startWorkout(){
 try{
  workoutStore.startSession({routine:activeRoutine});
  $("workoutMessage").textContent="Workout started. Complete a set, then log its rep count.";
  updateWorkoutUI();
 }catch(error){$("workoutMessage").textContent=error.message;}
}
function updateRoutineTarget(applyInputs=false){
 const active=workoutStore?.getActiveSession()??null;
 const routine=active?.routineSnapshot??activeRoutine;
 const target=routine?.exercises?.find(item=>item.exerciseId==="squat")??null;
 if(!target){
  $("routineTarget").textContent=routine
   ?"Squat is not included in "+routine.name+" · you can still log this exercise."
   :"No routine selected · create a plan in Smart Workout Planner.";
  if(applyInputs){$("loadKg").value=0;$("restDuration").value=60;}
  return;
 }
 const done=active?.sets?.filter(set=>set.exerciseId==="squat").length??0;
 $("routineTarget").textContent=routine.name+" · "+target.sets+" sets × "+target.reps+" reps · "+done+"/"+target.sets+" sets logged";
 if(applyInputs){
  $("loadKg").value=target.loadKg??0;
  $("restDuration").value=target.restSeconds??60;
 }
}
function logWorkoutSet(){
 try{
  const reps=tracker.snapshot().reps;
  const loadKg=Number($("loadKg").value);
  workoutStore.logSet({exerciseId:"squat",exerciseName:"Squat",reps,loadKg,targetRestSeconds:Number($("restDuration").value)});
  tracker.resetReps();updateUI();
  const target=Number($("restDuration").value);
  if(target>0)workoutStore.startRest(target);
  $("workoutMessage").textContent="Squat set saved on this device. Rest interval started.";
  updateWorkoutUI();
 }catch(error){$("workoutMessage").textContent=error.message;updateWorkoutUI();}
}
function finishRestEarly(){
 try{
  workoutStore.finishRest({skipped:true});
  $("workoutMessage").textContent="Rest interval ended. Ready for the next set.";
  updateWorkoutUI();
 }catch(error){$("workoutMessage").textContent=error.message;}
}
function finishWorkout(){
 try{
  const session=workoutStore.completeSession();
  $("workoutMessage").textContent="Workout saved: "+session.sets.length+" sets. View it in workout history.";
  updateWorkoutUI();
 }catch(error){$("workoutMessage").textContent=error.message;}
}
function draw(points){
 ctx.clearRect(0,0,canvas.width,canvas.height);if(!points)return;
 ctx.lineWidth=Math.max(2,canvas.width*.003);ctx.strokeStyle="#c8f169";
 for(const [a,b] of links){if(!visible(points[a])||!visible(points[b]))continue;
 ctx.beginPath();ctx.moveTo(points[a].x*canvas.width,points[a].y*canvas.height);
 ctx.lineTo(points[b].x*canvas.width,points[b].y*canvas.height);ctx.stroke();}
 for(const p of points){if(!visible(p))continue;ctx.beginPath();ctx.arc(p.x*canvas.width,p.y*canvas.height,3,0,Math.PI*2);ctx.fillStyle="#efffcf";ctx.fill();}
}
function processFrame(){
 if(!stream||!landmarker)return;
 if(video.readyState>=2&&video.currentTime!==lastTime){
  lastTime=video.currentTime;
  try{
   const result=landmarker.detectForVideo(video,performance.now());
   const image=result.landmarks?.[0],world=result.worldLandmarks?.[0];
   if(image){
    draw(image);
    const source=world?.length>=29?world:image,threeD=source===world;
    const options={threeD,threshold:.35},ang=(a,b,c)=>angleAt(source[a],source[b],source[c],options);
    const metrics={leftKnee:ang(23,25,27),rightKnee:ang(24,26,28)};
    const ids=[23,24,25,26,27,28],conf=ids.map(i=>image[i]?.visibility??image[i]?.presence??0);
    const confidence=conf.every(x=>x>=.35)?conf.reduce((a,b)=>a+b,0)/conf.length:0;
    updateUI(tracker.update(metrics,performance.now(),confidence));
    updateFormCue(formCues.update(analyzeExerciseForm("squat",image)));
    $("pose").textContent=confidence?Math.round(confidence*100)+"%":"Low confidence";
    $("angleBasis").textContent=threeD?"WORLD 3D":"IMAGE 2D";
   }else{
    updateUI(tracker.update(null,performance.now(),0));updateFormCue(formCues.update(analyzeExerciseForm("squat",null)));$("pose").textContent="No body detected";
    draw(null);
   }
  }catch(error){console.error(error);message("Pose inference failed. Stop and restart camera.","error");}
 }
 raf=requestAnimationFrame(processFrame);
}
async function start(){
 if(stream)return;
 try{
  if(!window.isSecureContext)throw new Error("Open the GitHub Pages HTTPS address to use the phone camera.");
  message("Loading pose model…");
  const vision=await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm");
  const opts={baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",delegate:"GPU"},runningMode:"VIDEO",numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5};
  try{landmarker=await PoseLandmarker.createFromOptions(vision,opts);}
  catch{landmarker=await PoseLandmarker.createFromOptions(vision,{...opts,baseOptions:{...opts.baseOptions,delegate:"CPU"}});}
  if(!navigator.mediaDevices?.getUserMedia)throw new Error("Camera access is unavailable. Open FormLab using HTTPS on a supported browser.");
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:face},width:{ideal:1280},height:{ideal:720}}});
  const cameraTrack=stream.getVideoTracks()[0];
  cameraTrack?.addEventListener("ended",()=>{
   if(stream?.getVideoTracks().includes(cameraTrack)){
    stop();message("The camera connection ended. Tap Start camera to reconnect.","error");
   }
  });
  video.srcObject=stream;await video.play();canvas.width=video.videoWidth;canvas.height=video.videoHeight;
  $("placeholder").hidden=true;$("start").disabled=true;$("stop").disabled=false;$("flip").disabled=false;
  message("Camera ready. Capture your standing calibration first.","success");updateUI();raf=requestAnimationFrame(processFrame);
 }catch(error){console.error(error);stop();message(error.message||"Could not start camera. Check permissions and connection.","error");}
}
function stop(){
 if(raf)cancelAnimationFrame(raf);raf=0;
 if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
 video.pause();video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);
 $("placeholder").hidden=false;$("start").disabled=false;$("stop").disabled=true;$("flip").disabled=true;
 tracker.reset();formCues.reset();updateFormCue(formCues.snapshot());updateUI();message("Camera stopped. Session data was not saved.");
}
$("start").addEventListener("click",start);$("stop").addEventListener("click",stop);
$("flip").addEventListener("click",async()=>{if(!stream)return;face=face==="environment"?"user":"environment";stop();await start();});
$("captureStanding").addEventListener("click",()=>{tracker.beginCapture("standing");updateUI();});
$("captureBottom").addEventListener("click",()=>{tracker.beginCapture("bottom");updateUI();});
$("finish").addEventListener("click",()=>{const result=tracker.finishCalibration();updateUI();message(result.message,result.ok?"success":"error");});
$("reset").addEventListener("click",()=>{updateUI(tracker.resetReps());updateWorkoutUI();});
$("startWorkout").addEventListener("click",startWorkout);
$("logSet").addEventListener("click",logWorkoutSet);
$("restControl").addEventListener("click",finishRestEarly);
$("finishWorkout").addEventListener("click",finishWorkout);
window.addEventListener("pagehide",()=>{stop();if(restTimerId)clearInterval(restTimerId);});updateRoutineTarget(true);updateFormCue(formCues.snapshot());updateUI();updateWorkoutUI();
