import test from 'node:test';
import assert from 'node:assert/strict';
import {AutoHandSetup} from '../dist/hand-setup.js';

const frame=(thumb=0,closed=false)=>({left:{valid:true,thumbMetric:thumb,longScores:[.95,.95,.95,.95]},right:{valid:true,geometryValid:true,longScores:closed?[.1,.1,.1,.1]:[.95,.95,.95,.95],longOpen:closed?0:4,openness:closed?.1:.95,thumbMetric:closed?-.1:.8}});
function stage(setup,shape,start){let result;for(let t=start;t<=start+700;t+=50)result=setup.update(shape,t);return result;}

test('opening a camera runs all three poses automatically and only then supplies a personal finger profile',()=>{
 const setup=new AutoHandSetup();assert.equal(setup.ready,false);
 stage(setup,frame(0),0);assert.equal(setup.step,1);assert.equal(setup.ready,false);
 stage(setup,frame(0),750);assert.equal(setup.step,1,'four fingers cannot masquerade as five');
 stage(setup,frame(.8),1500);assert.equal(setup.step,2);assert.equal(setup.ready,false);
 const done=stage(setup,frame(.8,true),2250);assert.equal(done.ready,true);assert.equal(done.profile.version,4);
 assert.ok(done.profile.thumbThreshold>0&&done.profile.thumbThreshold<.8);
 done.profile.performance.open.forEach((v,i)=>assert.ok(v>done.profile.performance.close[i]));
 assert.equal(new AutoHandSetup().ready,false,'a new camera session cannot reuse an unchecked ready state');
});

test('lost or cropped hands clear partial collection instead of silently completing preparation',()=>{
 const setup=new AutoHandSetup();for(let t=0;t<=300;t+=50)setup.update(frame(),t);
 for(let t=350;t<=1200;t+=50)setup.update({left:null,right:null},t);
 assert.equal(setup.stages[0].length,0);assert.equal(setup.step,0);assert.equal(setup.ready,false);
 const shape=frame();shape.right.geometryValid=false;stage(setup,shape,1300);
 assert.equal(setup.ready,false);assert.equal(setup.stages[0].length,0);
 stage(setup,frame(),2200);assert.equal(setup.step,1);
});
