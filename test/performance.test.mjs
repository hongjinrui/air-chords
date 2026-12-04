import test from 'node:test';import assert from 'node:assert/strict';import {PerformanceGestures} from '../dist/performance-gestures.js';
// The traces below are synthetic regressions, not webcam accuracy measurements.
const shape=(v=[.8,1,1,1],{x=.5,y=.4,pinky=1}={})=>({roles:{right:0},aspect:1,right:{valid:true,geometryValid:true,thumbMetric:v[0],longScores:[...v.slice(1),pinky],palm:{x,y},imageSpan:.2}});
const opts={mode:'unified'};
const warm=g=>{for(let t=0;t<=200;t+=40)g.update(shape(),t,opts);};
const run=(g,v,start=240,extra={},pos={})=>{let hits=[];for(let t=start;t<=start+160;t+=40){const r=g.update(shape(v,pos),t,{...opts,...extra});if(r.action)hits.push(r);}return hits;};

test('fixed finger roles and actual chord bass never depend on fingertip screen targeting',()=>{
 for(const [i,string]of [5,3,2,1].entries()){const g=new PerformanceGestures();warm(g);const v=[.8,1,1,1];v[i]=0;const hits=run(g,v,240,{bassString:5});assert.equal(hits.length,1);assert.equal(hits[0].string,string);assert.equal(run(g,v,440).length,0);}
 for(const bassString of [4,6]){const g=new PerformanceGestures();warm(g);assert.equal(run(g,[0,1,1,1],240,{bassString})[0].string,bassString);}
});
test('thumb+index is a group pluck, whole fist is silent cut, and there is no OK/V command',()=>{
 let g=new PerformanceGestures();warm(g);assert.deepEqual(run(g,[0,0,1,1])[0].strings,[5,3]);
 g=new PerformanceGestures();warm(g);const hits=run(g,[0,0,0,0],240,{}, {pinky:0});assert.deepEqual(hits.map(h=>h.action),['cut']);assert.equal(run(g,[0,0,0,0],440,{}, {pinky:0}).length,0);
 g=new PerformanceGestures();warm(g);const all=run(g,[0,1,1,0],240,{}, {pinky:0});assert.ok(all.every(h=>h.action==='pluck'));assert.ok(all.every(h=>h.action!=='mute'));
});
test('intentional equal-strength groups survive; ring-dominant motion suppresses only much weaker middle coactivation',()=>{
 const g=new PerformanceGestures();warm(g);assert.deepEqual(run(g,[.8,0,0,0])[0].strings,[3,2,1]);
 const c={performance:{open:[.5,.65,.65,.65],close:[.2,.28,.28,.28],openValues:[.8,1,1,1],closedValues:[0,0,0,0]}};
 const h=new PerformanceGestures();warm(h);let hits=[];for(const [t,middle,ring]of [[240,.7,0],[280,.4,0],[320,.2,0],[360,.2,0],[400,.2,0],[440,.2,0]]){const a=h.update(shape([.8,1,middle,ring]),t,{...opts,calibration:c});if(a.action)hits.push(a);}assert.equal(hits.length,1);assert.equal(hits[0].string,1);
});
test('reentry with closed fingers is silent until a stable open preparation; gaps discard pending notes',()=>{
 const g=new PerformanceGestures();for(let t=0;t<600;t+=40)assert.equal(g.update(shape([0,0,0,0]),t,opts).action,null);
 for(let t=640;t<=880;t+=40)g.update(shape(),t,opts);assert.equal(run(g,[.8,0,1,1],920)[0].string,3);
 g.update(shape(),1120,opts);g.update(shape(),1160,opts);g.update(shape([.8,0,1,1]),1200,opts);g.update(shape([.8,0,1,1]),1240,opts);assert.equal(g.update(shape([.8,0,1,1]),1600,opts).action,null);
});
test('eight fast downstrokes and slow returns emit exactly eight downs, forceful upward strokes remain available',()=>{
 const g=new PerformanceGestures();warm(g);let now=240,hits=[],y=.4;
 for(let n=0;n<8;n++){
  for(let j=0;j<4;j++){y+=.025;const a=g.update(shape(undefined,{y}),now,opts);now+=32;if(a.action)hits.push(a);}
  for(let j=0;j<25;j++){y-=.004;const a=g.update(shape(undefined,{y}),now,opts);now+=32;if(a.action)hits.push(a);}
 }
 assert.deepEqual(hits.map(h=>h.action),Array(8).fill('down'));
 for(let j=0;j<5;j++){y-=.027;const a=g.update(shape(undefined,{y}),now,opts);now+=32;if(a.action)hits.push(a);}assert.equal(hits.at(-1).action,'up');
});
test('sweeping with finger closures cannot emit delayed plucks when the wrist stops',()=>{
 const g=new PerformanceGestures();warm(g);let hits=[];for(let j=0;j<5;j++){const a=g.update(shape([.8,0,1,1],{y:.4+j*.03}),240+j*32,opts);if(a.action)hits.push(a);}for(let j=0;j<8;j++){const a=g.update(shape([.8,0,1,1],{y:.52}),420+j*32,opts);if(a.action)hits.push(a);}assert.deepEqual(hits,[]);
});
test('bridge zone is momentary with hysteresis and crossing alone never plucks',()=>{
 const g=new PerformanceGestures();warm(g);const calibration={bridge:{x:.5,direction:1,enter:.08,leave:.04}};let a=g.update(shape(undefined,{x:.59}),240,{...opts,calibration});assert.equal(a.muted,true);assert.equal(a.muteChanged,true);assert.equal(a.action,null);a=g.update(shape(undefined,{x:.56}),280,{...opts,calibration});assert.equal(a.muted,true);a=g.update(shape(undefined,{x:.52}),320,{...opts,calibration});assert.equal(a.muted,false);assert.equal(a.muteChanged,true);assert.equal(a.action,null);
});
test('chuck requires closed long fingers, thumb outside and a downward attack; stationary pose is silent',()=>{
 const g=new PerformanceGestures();warm(g);assert.equal(run(g,[.8,0,0,0],240,{}, {pinky:0}).length,0);let hits=[];for(let j=0;j<5;j++){const a=g.update(shape([.8,0,0,0],{pinky:0,y:.4+j*.028}),440+j*32,opts);if(a.action)hits.push(a);}assert.deepEqual(hits.map(h=>h.action),['chuck']);
});
test('faster sweep traces produce higher velocity and shorter spread without another gesture',()=>{
 const play=delta=>{const g=new PerformanceGestures();warm(g);let hit;for(let j=0;j<6;j++){const a=g.update(shape(undefined,{y:.4+j*delta}),240+j*32,opts);if(a.action)hit=a;}return hit;};const slow=play(.02),fast=play(.04);assert.ok(fast.velocity>slow.velocity);assert.ok(fast.spread<slow.spread);
});
