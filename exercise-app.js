import {FilesetResolver,PoseLandmarker} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs";
import {EXERCISES,ExerciseTracker,measureExercise} from "./exercise.js";
import {analyzeExerciseForm,FormCueStabilizer} from "./form-analysis.js";

const $=id=>document.getElementById(id);
const video=$("video"),canvas=$("overlay"),ctx=canvas.getContext("2d");
let exerciseId=$("exerciseSelect").value;
let tracker=new ExerciseTracker(exerciseId);
const formCues=new FormCueStabilizer();
let landmarker=null,stream=null,raf=0,lastVideoTime=-1,facingMode="environment";
const imageSmoother=new LandmarkSmoother({alpha:.4,threshold:.35,jumpResponse:.75});
const worldSmoother=new LandmarkSmoother({alpha:.4,threshold:.35,jumpResponse:.75});

const CONNECTIONS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
function setStatus(text,type=""){ $("status").textContent=text;$("status").dataset.type=type; }
function visible(p){return p&&(p.visibility??p.presence??0)>=.35;}

function updateUI(state=tracker.snapshot()){
  const definition=EXERCISES[exerciseId];
  $("reps").textContent=state.reps;
  $("phase").textContent=state.phase.replaceAll("_"," ");
  $("tempo").textContent=state.lastRepDurationMs===null?"—":(state.lastRepDurationMs/1000).toFixed(1)+" s";
  $("guidance").textContent=state.message;
  $("startLabel").textContent=definition.startLabel;
  $("endLabel").textContent=definition.endLabel;
  $("startValue").textContent=state.startCaptured?state.startAngle+"°":"Pending";
  $("endValue").textContent=state.endCaptured?state.endAngle+"°":"Pending";
  $("progress").textContent=state.captureStage
    ?state.captureSamples+"/"+state.samplesRequired+" stable frames"
    :state.calibrated?"Calibrated · "+state.calibrationDelta+"° difference"
    :state.samplesRequired+" stable frames per capture";
  $("captureStart").disabled=!stream||Boolean(state.captureStage);
  $("captureEnd").disabled=!stream||!state.startCaptured||Boolean(state.captureStage);
  $("finish").disabled=!stream||!state.startCaptured||!state.endCaptured||Boolean(state.captureStage);
  $("reset").disabled=!state.calibrated;
  $("angle").textContent=state.currentAngle===null?"—":state.currentAngle+"°";
  $("angleBasis").textContent=state.angleBasis??"—";
  $("trackedSide").textContent=state.trackedSide??"—";
  $("exerciseCue").textContent=definition.cue;
  $("cameraGuide").textContent=definition.camera+" · "+definition.setup;
}

function updateFormCue(state){
  $("formStatus").textContent=state.title;
  $("formCue").textContent=state.message;
  $("formPanel").dataset.level=state.level;
  $("formMetric").textContent=state.measurement===null||state.measurement===undefined
    ?"LIVE RULE CHECK":"SIGNAL · "+state.measurement+"°";
}

function draw(points){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(!points)return;
  ctx.lineWidth=Math.max(2,canvas.width*.003);
  ctx.strokeStyle="#c8f169";
  for(const [a,b] of CONNECTIONS){
    if(!visible(points[a])||!visible(points[b]))continue;
    ctx.beginPath();ctx.moveTo(points[a].x*canvas.width,points[a].y*canvas.height);
    ctx.lineTo(points[b].x*canvas.width,points[b].y*canvas.height);ctx.stroke();
  }
  for(const point of points){
    if(!visible(point))continue;
    ctx.beginPath();ctx.arc(point.x*canvas.width,point.y*canvas.height,3,0,Math.PI*2);
    ctx.fillStyle="#efffcf";ctx.fill();
  }
}

function processFrame(){
  if(!stream||!landmarker)return;
  if(video.readyState>=2&&video.currentTime!==lastVideoTime){
    lastVideoTime=video.currentTime;
    try{
      const result=landmarker.detectForVideo(video,performance.now());
      const rawImage=result.landmarks?.[0]??null;
      const rawWorld=result.worldLandmarks?.[0]??null;
      const image=imageSmoother.update(rawImage);
      const world=worldSmoother.update(rawWorld);
      if(image){
        draw(image);
        const measurement=measureExercise(exerciseId,image,world);
        updateUI(tracker.update(measurement,performance.now()));
        updateFormCue(formCues.update(analyzeExerciseForm(exerciseId,image)));
        $("pose").textContent=measurement?Math.round(measurement.confidence*100)+"%":"Low confidence";
      }else{
        draw(null);updateUI(tracker.update(null,performance.now()));
        updateFormCue(formCues.update(analyzeExerciseForm(exerciseId,null)));
        $("pose").textContent="No body detected";
      }
    }catch(error){
      console.error("Exercise tracking error:",error);
      setStatus("Pose tracking failed. Stop and restart the camera.","error");
    }
  }
  raf=requestAnimationFrame(processFrame);
}

async function ensureModel(){
  if(landmarker)return;
  setStatus("Loading on-device pose model. First load requires internet access…");
  const vision=await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm");
  const options={
    baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",delegate:"GPU"},
    runningMode:"VIDEO",numPoses:1,minPoseDetectionConfidence:.5,
    minPosePresenceConfidence:.5,minTrackingConfidence:.5
  };
  try{landmarker=await PoseLandmarker.createFromOptions(vision,options);}
  catch(error){
    console.warn("GPU delegate unavailable; trying CPU.",error);
    landmarker=await PoseLandmarker.createFromOptions(vision,{...options,baseOptions:{...options.baseOptions,delegate:"CPU"}});
  }
}

async function startCamera(){
  if(stream)return;
  try{
    if(!window.isSecureContext)throw new Error("Open this page using its GitHub Pages HTTPS address to access the phone camera.");
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("This browser does not provide camera access.");
    $("start").disabled=true;setStatus("Preparing camera and pose model…");
    await ensureModel();
    imageSmoother.reset();worldSmoother.reset();
  stream=await navigator.mediaDevices.getUserMedia({
      audio:false,
      video:{facingMode:{ideal:facingMode},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}
    });
    video.srcObject=stream;await video.play();
    canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    const actual=stream.getVideoTracks()[0]?.getSettings?.().facingMode;
    const mirrored=actual?actual==="user":facingMode==="user";
    video.classList.toggle("mirrored",mirrored);canvas.classList.toggle("mirrored",mirrored);
    $("placeholder").hidden=true;$("start").disabled=true;$("stop").disabled=false;$("flip").disabled=false;
    lastVideoTime=-1;setStatus("Camera is live. Calibrate this exercise before counting reps.","success");
    updateUI();raf=requestAnimationFrame(processFrame);
  }catch(error){
    console.error(error);
    const messages={
      NotAllowedError:"Camera permission denied. Allow camera access in Chrome site settings.",
      NotFoundError:"No camera was found on this device.",
      NotReadableError:"The camera is being used by another app. Close it and retry."
    };
    setStatus(messages[error.name]||error.message||"Unable to start camera.","error");
    stopCamera(false);$("start").disabled=false;
  }
}

function stopCamera(cancelCapture=true){
  if(raf)cancelAnimationFrame(raf);raf=0;
  if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;
  video.pause();video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);
  video.classList.remove("mirrored");canvas.classList.remove("mirrored");
  $("placeholder").hidden=false;$("start").disabled=false;$("stop").disabled=true;$("flip").disabled=true;
  if(cancelCapture&&tracker.snapshot().captureStage)tracker.cancelCapture();
  updateFormCue(formCues.snapshot());
updateUI();
}

async function flipCamera(){
  if(!stream)return;
  facingMode=facingMode==="environment"?"user":"environment";
  stopCamera(true);
  await startCamera();
}

function chooseExercise(){
  exerciseId=$("exerciseSelect").value;
  tracker=new ExerciseTracker(exerciseId);
  formCues.reset();updateFormCue(formCues.snapshot());
  updateUI();
  setStatus("Exercise changed. Calibrate the new movement before counting.");
}

$("start").addEventListener("click",startCamera);
$("stop").addEventListener("click",()=>{stopCamera();setStatus("Camera stopped. No workout data was saved.");});
$("flip").addEventListener("click",flipCamera);
$("exerciseSelect").addEventListener("change",chooseExercise);
$("captureStart").addEventListener("click",()=>{tracker.beginCapture("start");updateUI();});
$("captureEnd").addEventListener("click",()=>{tracker.beginCapture("end");updateUI();});
$("finish").addEventListener("click",()=>{
  const result=tracker.finishCalibration();updateUI();
  setStatus(result.message,result.ok?"success":"error");
});
$("reset").addEventListener("click",()=>updateUI(tracker.resetReps()));
window.addEventListener("pagehide",()=>stopCamera());
updateFormCue(formCues.snapshot());
updateUI();
