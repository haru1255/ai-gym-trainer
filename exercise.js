/**
 * Calibrated multi-exercise repetition tracking.
 * Uses MediaPipe 33-point landmarks and exercise-specific joint angles.
 * This module counts movement cycles; it does not grade technique or safety.
 */
import { angleAt } from "./movement.js";

export const EXERCISES = Object.freeze({
  pushup: Object.freeze({
    id:"pushup", name:"Push-up", joint:"elbow",
    startLabel:"Top position · arms extended", endLabel:"Bottom position · elbows comfortably bent",
    camera:"SIDE VIEW", setup:"Keep your head, shoulders, hips, knees and ankles visible from the side.",
    cue:"Start in a stable plank with arms extended. Capture the top position, then capture a comfortable bottom position.",
    mode:"mean"
  }),
  lunge: Object.freeze({
    id:"lunge", name:"Lunge", joint:"knee",
    startLabel:"Standing · legs extended", endLabel:"Bottom position · comfortable lunge",
    camera:"SIDE / 3-QUARTER VIEW", setup:"Keep both hips, knees and ankles visible. Use a stable, unobstructed side or three-quarter view.",
    cue:"Stand upright first. Capture standing, then capture a comfortable lunge depth without forcing your range.",
    mode:"minimum"
  }),
  curl: Object.freeze({
    id:"curl", name:"Bicep curl", joint:"elbow",
    startLabel:"Start · arms extended", endLabel:"Contracted · comfortable curl",
    camera:"FRONT VIEW", setup:"Face the camera and keep your shoulders, elbows and wrists visible.",
    cue:"Begin with arms comfortably extended. Capture that position, then capture the top of a comfortable curl.",
    mode:"mean"
  }),
  shoulderPress: Object.freeze({
    id:"shoulderPress", name:"Shoulder press", joint:"elbow",
    startLabel:"Top · arms overhead", endLabel:"Bottom · hands near shoulder level",
    camera:"FRONT VIEW", setup:"Face the camera and keep shoulders, elbows and wrists visible throughout the press.",
    cue:"Capture a comfortable overhead lockout first, then capture the bottom position near shoulder level.",
    mode:"mean"
  })
});

const POINTS = Object.freeze({
  leftElbow:[11,13,15], rightElbow:[12,14,16],
  leftKnee:[23,25,27], rightKnee:[24,26,28]
});
const CONFIDENCE_THRESHOLD = 0.35;
const confidence = p => p?.visibility ?? p?.presence ?? 0;

function angleForSide(source, image, indices, threeD) {
  const [a,b,c] = indices;
  const imagePoints = [image[a],image[b],image[c]];
  if (imagePoints.some(p => !p || confidence(p) < CONFIDENCE_THRESHOLD)) return null;
  const value = angleAt(source[a],source[b],source[c],{threeD,threshold:CONFIDENCE_THRESHOLD});
  if (!Number.isFinite(value)) return null;
  return {
    angle:value,
    confidence:imagePoints.reduce((sum,p)=>sum+confidence(p),0)/3
  };
}

/**
 * Return a single exercise signal from the required landmarks.
 * Symmetric exercises average the visible sides; lunges follow the more-flexed knee.
 */
export function measureExercise(exerciseId, imageLandmarks, worldLandmarks=null) {
  const definition=EXERCISES[exerciseId];
  if (!definition || !Array.isArray(imageLandmarks) || imageLandmarks.length<29) return null;
  const useWorld=Array.isArray(worldLandmarks)&&worldLandmarks.length>=29;
  const source=useWorld?worldLandmarks:imageLandmarks;
  const threeD=useWorld;
  const points=definition.joint==="elbow"
    ? [["left",POINTS.leftElbow],["right",POINTS.rightElbow]]
    : [["left",POINTS.leftKnee],["right",POINTS.rightKnee]];
  const valid=points.map(([side,indices])=>({side,...(angleForSide(source,imageLandmarks,indices,threeD)??{})}))
    .filter(item=>Number.isFinite(item.angle));
  if(!valid.length)return null;
  let chosen;
  if(definition.mode==="minimum"){
    chosen=valid.reduce((best,item)=>item.angle<best.angle?item:best);
  }else{
    chosen={
      side:valid.length===2?"both":valid[0].side,
      angle:valid.reduce((sum,item)=>sum+item.angle,0)/valid.length,
      confidence:valid.reduce((sum,item)=>sum+item.confidence,0)/valid.length
    };
  }
  return {
    angle:chosen.angle,
    confidence:chosen.confidence,
    side:chosen.side,
    angleBasis:threeD?"WORLD 3D":"IMAGE 2D",
    joint:definition.joint
  };
}

const median=values=>{
  const sorted=[...values].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
};

export const EXERCISE_PHASE=Object.freeze({
  UNCALIBRATED:"UNCALIBRATED",CAPTURING_START:"CAPTURING_START",
  CAPTURING_END:"CAPTURING_END",READY:"READY",DESCENDING:"DESCENDING",
  END_POSITION:"END_POSITION",RETURNING:"RETURNING",NEED_POSE:"NEED_POSE"
});

export class ExerciseTracker {
  constructor(exerciseId,{samplesRequired=24,minConfidence=.5,minCalibrationDelta=25,
    maxCalibrationSpread=18,minRepDurationMs=500,minTransitionMs=100,
    descentFraction=.22,endFraction=.35,returnFraction=.18,hysteresisDeg=7}={}) {
    if(!EXERCISES[exerciseId])throw new Error("Unsupported exercise: "+exerciseId);
    this.exerciseId=exerciseId;
    this.options={samplesRequired,minConfidence,minCalibrationDelta,maxCalibrationSpread,
      minRepDurationMs,minTransitionMs,descentFraction,endFraction,returnFraction,hysteresisDeg};
    this.reset();
  }

  reset(){
    this.positions={start:null,end:null};
    this.captureStage=null;this.samples=[];
    this.phase=EXERCISE_PHASE.UNCALIBRATED;this.reps=0;this.lastRepDurationMs=null;
    this.startedAt=null;this.thresholds=null;this.message="Start tracking, then capture the start position.";
  }

  get calibrated(){return Boolean(this.positions.start&&this.positions.end&&this.thresholds);}

  beginCapture(stage){
    if(stage!=="start"&&stage!=="end")return false;
    if(stage==="end"&&!this.positions.start){
      this.message="Capture the start position first.";return false;
    }
    if(stage==="start"){
      this.positions={start:null,end:null};this.thresholds=null;this.reps=0;this.lastRepDurationMs=null;
    }else{
      this.positions.end=null;this.thresholds=null;
    }
    this.captureStage=stage;this.samples=[];
    this.phase=stage==="start"?EXERCISE_PHASE.CAPTURING_START:EXERCISE_PHASE.CAPTURING_END;
    const d=EXERCISES[this.exerciseId];
    this.message=stage==="start"?"Hold the "+d.startLabel.toLowerCase()+" still for calibration."
      :"Hold the "+d.endLabel.toLowerCase()+" still for calibration.";
    return true;
  }

  cancelCapture(){
    this.captureStage=null;this.samples=[];
    this.phase=this.calibrated?EXERCISE_PHASE.READY:EXERCISE_PHASE.UNCALIBRATED;
    this.message="Calibration capture cancelled.";return this.snapshot();
  }

  finishCalibration(){
    if(!this.positions.start||!this.positions.end){
      this.message="Capture both reference positions before finishing.";
      return {ok:false,...this.snapshot()};
    }
    const high=this.positions.start.angle,low=this.positions.end.angle,delta=high-low;
    if(delta<this.options.minCalibrationDelta){
      this.thresholds=null;this.phase=EXERCISE_PHASE.UNCALIBRATED;
      this.message="The measured difference is too small. Re-capture two clearly different, comfortable positions.";
      return {ok:false,...this.snapshot()};
    }
    this.thresholds={
      descend:high-delta*this.options.descentFraction,
      end:low+delta*this.options.endFraction,
      returned:high-Math.max(this.options.hysteresisDeg,delta*this.options.returnFraction),
      delta
    };
    this.captureStage=null;this.samples=[];this.phase=EXERCISE_PHASE.READY;
    this.reps=0;this.lastRepDurationMs=null;this.startedAt=null;
    this.message="Calibration complete. Return to the start position, then begin a controlled repetition.";
    return {ok:true,...this.snapshot()};
  }

  resetReps(){
    this.reps=0;this.lastRepDurationMs=null;this.startedAt=null;
    if(this.calibrated)this.phase=EXERCISE_PHASE.NEED_POSE;
    this.message="Repetition counter reset. Return to the calibrated start position to re-arm.";
    return this.snapshot();
  }

  update(measurement,timestamp=0){
    const angle=measurement?.angle,score=measurement?.confidence??0;
    if(!Number.isFinite(angle)||!Number.isFinite(score)||score<this.options.minConfidence){
      if(this.captureStage)this.message="Required landmarks are unclear. Adjust your position and keep the tracked joints visible.";
      else if(this.calibrated){
        this.phase=EXERCISE_PHASE.NEED_POSE;
        this.message="Tracking confidence low. Re-enter the frame and return to your calibrated start position.";
      }
      return this.snapshot();
    }

    if(this.captureStage){
      this.samples.push(angle);
      if(this.samples.length>=this.options.samplesRequired){
        const spread=Math.max(...this.samples)-Math.min(...this.samples);
        if(spread>this.options.maxCalibrationSpread){
          this.samples=[];this.message="Too much movement during calibration. Hold the position steady and try again.";
        }else{
          const stage=this.captureStage;
          this.positions[stage]={angle:median(this.samples),spread,samples:this.samples.length};
          this.captureStage=null;this.samples=[];
          this.phase=EXERCISE_PHASE.UNCALIBRATED;
          this.message=stage==="start"
            ?"Start position captured. Now capture the exercise end position."
            :"End position captured. Finish calibration to enable repetition counting.";
        }
      }else this.message="Hold steady: "+this.samples.length+"/"+this.options.samplesRequired+" stable frames.";
      return this.snapshot(angle,measurement);
    }

    if(!this.calibrated)return this.snapshot(angle,measurement);
    const time=Number.isFinite(timestamp)?timestamp:0;
    const {descend,end,returned}=this.thresholds;

    if(this.phase===EXERCISE_PHASE.NEED_POSE){
      if(angle>=returned){
        this.phase=EXERCISE_PHASE.READY;
        this.message="Pose reacquired. Counter ready.";
      }
      return this.snapshot(angle,measurement);
    }

    if(this.phase===EXERCISE_PHASE.READY){
      if(angle<=descend){
        this.phase=EXERCISE_PHASE.DESCENDING;this.startedAt=time;
        this.message="Moving toward the calibrated end position.";
      }
    }else if(this.phase===EXERCISE_PHASE.DESCENDING){
      if(angle<=end&&time-this.startedAt>=this.options.minTransitionMs){
        this.phase=EXERCISE_PHASE.END_POSITION;
        this.message="End position detected. Return with control.";
      }else if(angle>=descend+this.options.hysteresisDeg){
        this.phase=EXERCISE_PHASE.READY;this.startedAt=null;
        this.message="Partial movement reset. No repetition counted.";
      }
    }else if(this.phase===EXERCISE_PHASE.END_POSITION){
      if(angle>=end+this.options.hysteresisDeg){
        this.phase=EXERCISE_PHASE.RETURNING;
        this.message="Returning to the calibrated start position.";
      }
    }else if(this.phase===EXERCISE_PHASE.RETURNING){
      if(angle<=end){
        this.phase=EXERCISE_PHASE.END_POSITION;
        this.message="End position reacquired. Complete the return when ready.";
      }else if(angle>=returned){
        const duration=time-this.startedAt;
        if(duration>=this.options.minRepDurationMs){
          this.reps++;this.lastRepDurationMs=duration;
          this.message="Repetition "+this.reps+" counted.";
        }else this.message="Movement too fast to count reliably. Slow down and try again.";
        this.phase=EXERCISE_PHASE.READY;this.startedAt=null;
      }
    }
    return this.snapshot(angle,measurement);
  }

  snapshot(currentAngle=null,measurement=null){
    const d=EXERCISES[this.exerciseId];
    return {
      exerciseId:this.exerciseId,exerciseName:d.name,calibrated:this.calibrated,
      phase:this.phase,reps:this.reps,lastRepDurationMs:this.lastRepDurationMs,
      currentAngle:Number.isFinite(currentAngle)?Math.round(currentAngle):null,
      angleBasis:measurement?.angleBasis??null,trackedSide:measurement?.side??null,
      startCaptured:Boolean(this.positions.start),endCaptured:Boolean(this.positions.end),
      startAngle:this.positions.start?Math.round(this.positions.start.angle):null,
      endAngle:this.positions.end?Math.round(this.positions.end.angle):null,
      calibrationDelta:this.calibrated?Math.round(this.thresholds.delta):null,
      captureStage:this.captureStage,captureSamples:this.samples.length,
      samplesRequired:this.options.samplesRequired,message:this.message
    };
  }
}
