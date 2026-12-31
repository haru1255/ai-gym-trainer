import test from "node:test";
import assert from "node:assert/strict";
import {analyzeExerciseForm,FormCueStabilizer} from "../form-analysis.js";

const point=(x,y,visibility=.95)=>({x,y,z:0,visibility});
function pose(){
  const p=Array.from({length:33},()=>point(.5,.5));
  p[11]=point(.42,.2);p[12]=point(.58,.2);
  p[23]=point(.42,.55);p[24]=point(.58,.55);
  p[13]=point(.38,.3);p[14]=point(.62,.3);
  p[15]=point(.34,.4);p[16]=point(.66,.4);
  p[25]=point(.42,.78);p[26]=point(.58,.78);
  p[27]=point(.42,.95);p[28]=point(.58,.95);
  return p;
}

test("push-up warns when the shoulder-hip-ankle line is noticeably bent",()=>{
  const p=pose();
  p[11]=point(.2,.3);p[23]=point(.5,.5);p[27]=point(.25,.9);
  const result=analyzeExerciseForm("pushup",p);
  assert.equal(result.code,"pushup-bodyline");
  assert.equal(result.level,"caution");
});

test("push-up returns a non-grading clear state for a relatively straight line",()=>{
  const p=pose();
  p[11]=point(.3,.3);p[23]=point(.5,.5);p[27]=point(.7,.7);
  const result=analyzeExerciseForm("pushup",p);
  assert.equal(result.level,"clear");
  assert.match(result.message,/does not verify/);
});

test("curl gives an observation cue for substantial torso tilt",()=>{
  const p=pose();
  p[11]=point(.3,.1);p[12]=point(.46,.1);
  p[23]=point(.65,.55);p[24]=point(.81,.55);
  const result=analyzeExerciseForm("curl",p);
  assert.equal(result.code,"curl-torso-rock");
});

test("squat asks for a camera check when bilateral knee signals differ",()=>{
  const p=pose();
  p[23]=point(.35,.5);p[25]=point(.35,.7);p[27]=point(.35,.95);
  p[24]=point(.65,.5);p[26]=point(.65,.7);p[28]=point(.9,.95);
  const result=analyzeExerciseForm("squat",p);
  assert.equal(result.code,"squat-knee-asymmetry");
});

test("low visibility produces an observation cue, not a form judgement",()=>{
  const p=pose();p[23].visibility=.1;
  const result=analyzeExerciseForm("squat",p);
  assert.equal(result.level,"observe");
  assert.equal(result.code,"low-visibility");
});

test("stabilizer waits for repeated frames before displaying a cue",()=>{
  const stabilizer=new FormCueStabilizer({confirmFrames:3});
  const candidate={code:"test",level:"observe",title:"Test",message:"Test cue"};
  assert.equal(stabilizer.update(candidate).code,"scanning");
  assert.equal(stabilizer.update(candidate).code,"scanning");
  assert.equal(stabilizer.update(candidate).code,"test");
});

test("stabilizer does not immediately clear an intermittent cue",()=>{
  const stabilizer=new FormCueStabilizer({confirmFrames:1,clearFrames:3});
  const candidate={code:"test",level:"observe",title:"Test",message:"Test cue"};
  const clear={code:"clear",level:"clear",title:"Clear",message:"No active cue"};
  stabilizer.update(candidate);
  assert.equal(stabilizer.update(clear).code,"test");
  assert.equal(stabilizer.update(clear).code,"test");
  assert.equal(stabilizer.update(clear).code,"clear");
});
