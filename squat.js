/**
 * Calibrated squat repetition state machine.
 * Uses bilateral knee-angle estimates; experimental training aid only.
 */
const median = values => {
  const sorted=[...values].sort((a,b)=>a-b), mid=Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
};
export const SQUAT_PHASE=Object.freeze({
  UNCALIBRATED:"UNCALIBRATED", CAPTURING_STANDING:"CAPTURING_STANDING",
  CAPTURING_BOTTOM:"CAPTURING_BOTTOM", STANDING:"STANDING",
  DESCENDING:"DESCENDING", BOTTOM:"BOTTOM", ASCENDING:"ASCENDING", NEED_POSE:"NEED_POSE"
});
export class SquatTracker {
  constructor({samplesRequired=24,minConfidence=.55,minCalibrationDelta=25,maxStandingSpread=14,
    maxBottomSpread=20,minRepDurationMs=550,minDescentDurationMs=100,descentFraction=.22,
    bottomFraction=.35,returnFraction=.18,returnToleranceDeg=7}={}) {
    this.o={samplesRequired,minConfidence,minCalibrationDelta,maxStandingSpread,maxBottomSpread,
      minRepDurationMs,minDescentDurationMs,descentFraction,bottomFraction,returnFraction,returnToleranceDeg};
    this.reset();
  }
  reset(){
    this.calibration={standing:null,bottom:null};this.captureStage=null;this.samples=[];
    this.phase=SQUAT_PHASE.UNCALIBRATED;this.reps=0;this.lastRepDurationMs=null;
    this.descentStartedAt=null;this.bottomReachedAt=null;this.thresholds=null;
    this.message="Capture a stable standing position first.";
  }
  get calibrated(){return Boolean(this.calibration.standing&&this.calibration.bottom&&this.thresholds);}
  beginCapture(stage){
    if(!["standing","bottom"].includes(stage))return false;
    if(stage==="bottom"&&!this.calibration.standing){this.message="Capture standing first.";return false;}
    if(stage==="standing"){this.calibration={standing:null,bottom:null};this.thresholds=null;this.reps=0;}
    else{this.calibration.bottom=null;this.thresholds=null;}
    this.captureStage=stage;this.samples=[];
    this.phase=stage==="standing"?SQUAT_PHASE.CAPTURING_STANDING:SQUAT_PHASE.CAPTURING_BOTTOM;
    this.message=stage==="standing"?"Stand upright and hold still.":"Hold a comfortable squat depth and stay still.";
    return true;
  }
  finishCalibration(){
    if(!this.calibration.standing||!this.calibration.bottom)return {ok:false,...this.snapshot()};
    const standing=this.calibration.standing.angle,bottom=this.calibration.bottom.angle,delta=standing-bottom;
    if(delta<this.o.minCalibrationDelta){this.thresholds=null;this.phase=SQUAT_PHASE.UNCALIBRATED;
      this.message="The angle difference is too small. Re-capture both positions.";return {ok:false,...this.snapshot()};}
    this.thresholds={
      descent:standing-delta*this.o.descentFraction,
      bottom:bottom+delta*this.o.bottomFraction,
      returned:standing-Math.max(this.o.returnToleranceDeg,delta*this.o.returnFraction)
    };
    this.captureStage=null;this.samples=[];this.phase=SQUAT_PHASE.STANDING;this.reps=0;
    this.lastRepDurationMs=null;this.descentStartedAt=null;this.bottomReachedAt=null;
    this.message="Calibration complete. Stand tall, then begin a controlled squat.";
    return {ok:true,...this.snapshot()};
  }
  resetReps(){this.reps=0;this.lastRepDurationMs=null;this.descentStartedAt=null;
    this.bottomReachedAt=null;if(this.calibrated)this.phase=SQUAT_PHASE.NEED_POSE;
    this.message="Counter reset. Stand tall to re-arm.";return this.snapshot();}
  update(metrics,time=0,confidence=1){
    const l=metrics?.leftKnee,r=metrics?.rightKnee;
    const angle=Number.isFinite(l)&&Number.isFinite(r)?(l+r)/2:null;
    if(!Number.isFinite(angle)||!Number.isFinite(confidence)||confidence<this.o.minConfidence){
      if(this.captureStage)this.message="Landmarks unclear. Keep both hips, knees and ankles visible.";
      else if(this.calibrated){this.phase=SQUAT_PHASE.NEED_POSE;this.message="Tracking lost. Re-enter frame and stand tall to re-arm.";}
      return this.snapshot();
    }
    if(this.captureStage){
      this.samples.push(angle);
      if(this.samples.length>=this.o.samplesRequired){
        const spread=Math.max(...this.samples)-Math.min(...this.samples);
        const max=this.captureStage==="standing"?this.o.maxStandingSpread:this.o.maxBottomSpread;
        if(spread>max){this.samples=[];this.message="Hold still during calibration and try again.";}
        else{
          this.calibration[this.captureStage]={angle:median(this.samples),spread};
          const stage=this.captureStage;this.captureStage=null;this.samples=[];
          this.phase=SQUAT_PHASE.UNCALIBRATED;
          this.message=stage==="standing"?"Standing captured. Now capture a comfortable squat bottom.":"Bottom captured. Finish calibration to enable counting.";
        }
      }else this.message="Hold still: "+this.samples.length+"/"+this.o.samplesRequired+" samples.";
      return this.snapshot();
    }
    if(!this.calibrated)return this.snapshot();
    const {descent,bottom,returned}=this.thresholds;
    if(this.phase===SQUAT_PHASE.NEED_POSE){
      if(angle>=returned){this.phase=SQUAT_PHASE.STANDING;this.message="Pose reacquired. Counter ready.";}
      return this.snapshot(angle);
    }
    if(this.phase===SQUAT_PHASE.STANDING){
      if(angle<=descent){this.phase=SQUAT_PHASE.DESCENDING;this.descentStartedAt=time;this.message="Descending.";}
    }else if(this.phase===SQUAT_PHASE.DESCENDING){
      if(angle<=bottom&&time-this.descentStartedAt>=this.o.minDescentDurationMs){
        this.phase=SQUAT_PHASE.BOTTOM;this.bottomReachedAt=time;this.message="Bottom reached. Drive upward with control.";
      }else if(angle>=descent+this.o.returnToleranceDeg){
        this.phase=SQUAT_PHASE.STANDING;this.descentStartedAt=null;this.message="Partial movement. No rep counted.";
      }
    }else if(this.phase===SQUAT_PHASE.BOTTOM){
      if(angle>=bottom+this.o.returnToleranceDeg){this.phase=SQUAT_PHASE.ASCENDING;this.message="Ascending. Return to standing.";}
    }else if(this.phase===SQUAT_PHASE.ASCENDING){
      if(angle<=bottom){this.phase=SQUAT_PHASE.BOTTOM;this.message="Bottom position reacquired.";}
      else if(angle>=returned){
        const duration=time-this.descentStartedAt;
        if(duration>=this.o.minRepDurationMs){this.reps++;this.lastRepDurationMs=duration;this.message="Rep "+this.reps+" counted.";}
        else this.message="Movement too fast to count reliably.";
        this.phase=SQUAT_PHASE.STANDING;this.descentStartedAt=null;this.bottomReachedAt=null;
      }
    }
    return this.snapshot(angle);
  }
  snapshot(angle=null){return{
    calibrated:this.calibrated,phase:this.phase,reps:this.reps,lastRepDurationMs:this.lastRepDurationMs,
    currentKneeAngle:Number.isFinite(angle)?Math.round(angle):null,
    standingCaptured:Boolean(this.calibration.standing),bottomCaptured:Boolean(this.calibration.bottom),
    standingAngle:this.calibration.standing?Math.round(this.calibration.standing.angle):null,
    bottomAngle:this.calibration.bottom?Math.round(this.calibration.bottom.angle):null,
    calibrationDelta:this.calibrated?Math.round(this.calibration.standing.angle-this.calibration.bottom.angle):null,
    captureStage:this.captureStage,captureSamples:this.samples.length,samplesRequired:this.o.samplesRequired,
    message:this.message
  };}
}
