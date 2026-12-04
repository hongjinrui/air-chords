import test from 'node:test';import assert from 'node:assert/strict';import {PerformanceGestures} from '../dist/performance-gestures.js';
function frame(pinch,scores){const p=Array.from({length:21},()=>({x:0,y:0,z:0}));p[17].x=1;p[4].x=.2;p[8].x=.2+pinch;return {state:{roles:{right:0},right:{valid:true,geometryValid:true,longScores:scores,thumbMetric:.8}},options:{landmarks:[p],worldLandmarks:[p],pickY:.26}};}
function update(g,shape,time,extra={}){return g.update(shape.state,time,{mode:'grip',...shape.options,...extra});}
const open=()=>frame(.7,[1,1,1,1]),ok=()=>frame(.1,[0,1,1,1]),fist=()=>frame(.1,[0,0,0,0]),v=()=>{const f=frame(.7,[1,1,0,0]);f.state.right.thumbMetric=0;return f;};
test('OK cuts once after open-palm preparation',()=>{const g=new PerformanceGestures();update(g,open(),0);assert.equal(update(g,ok(),50).action,null);assert.equal(update(g,ok(),100).action,'cut');assert.equal(update(g,ok(),150).action,null);});
test('closing a fist does not steal the existing strum gesture',()=>{const g=new PerformanceGestures();update(g,open(),0);const result=update(g,fist(),50);assert.equal(result.action,null);assert.equal(result.handled,false);});
test('V needs a half-second hold and does not repeatedly toggle',()=>{const g=new PerformanceGestures();let count=0;for(let t=0;t<=1500;t+=50)if(update(g,v(),t).action==='mute')count++;assert.equal(count,1);});
test('pinch picking latches the selected string while fingertips close',()=>{const g=new PerformanceGestures();for(const t of [0,50,100])update(g,open(),t,{mode:'pick',pickY:.26});assert.equal(update(g,fist(),150,{mode:'pick',pickY:.72}).action,null);const result=update(g,fist(),200,{mode:'pick',pickY:.72});assert.equal(result.action,'pluck');assert.equal(result.string,6);assert.equal(update(g,fist(),250,{mode:'pick'}).action,null);});
test('pinch entering the camera cannot accidentally pluck',()=>{const g=new PerformanceGestures();for(let t=0;t<500;t+=50)assert.equal(update(g,fist(),t,{mode:'pick'}).action,null);});


const fingerFrame=(values,pinch=.7)=>{const f=frame(pinch,[...values.slice(1),1]);f.state.right.thumbMetric=values[0];return f;};
const prepare=g=>{for(const t of [0,40,80])update(g,fingerFrame([.8,1,1,1]),t,{mode:'unified'});};
function closeFinger(g,values,start=120,extra={}){let hit;for(const t of [start,start+40,start+80,start+120]){const r=update(g,fingerFrame(values),t,{mode:'unified',...extra});if(r.action)hit=r;}return hit;}

test('fingerstyle assigns thumb to current chord bass and fingers to 3, 2 and 1 regardless of screen position',()=>{
 for(const [finger,string]of [5,3,2,1].entries()){const g=new PerformanceGestures();prepare(g);const values=[.8,1,1,1];values[finger]=0;const hit=closeFinger(g,values,120,{pickY:.95});assert.equal(hit.action,'pluck');assert.equal(hit.string,string);for(let t=280;t<=560;t+=40)assert.equal(update(g,fingerFrame(values),t,{mode:'unified',pickY:.01}).action,null);}
 for(const bassString of [4,6]){const g=new PerformanceGestures();prepare(g);assert.equal(closeFinger(g,[0,1,1,1],120,{bassString}).string,bassString);}
});
test('fingerstyle combines concurrent fingers without requiring a fist or closing the thumb',()=>{const g=new PerformanceGestures();prepare(g);const hit=closeFinger(g,[.8,0,0,0]);assert.deepEqual(hit.strings,[3,2,1]);assert.equal(hit.string,null);});
test('natural hand thresholds are used, releasing rearms, and tracking gaps discard pending attacks',()=>{
 const g=new PerformanceGestures(),profile={performance:{open:[.6,.8,.8,.8],close:[.2,.5,.5,.5]}};prepare(g);assert.equal(closeFinger(g,[.8,.4,1,1],120,{calibration:profile}).string,3);
 for(const t of [280,320,360])update(g,fingerFrame([.8,1,1,1]),t,{mode:'unified'});assert.equal(closeFinger(g,[.8,0,1,1],400).string,3);
 assert.equal(update(g,fingerFrame([.8,0,1,1]),1200,{mode:'unified'}).action,null);
});
test('OK and V cancel finger closures before they can play a stray note',()=>{const g=new PerformanceGestures();prepare(g);update(g,ok(),120,{mode:'unified'});assert.equal(update(g,ok(),160,{mode:'unified'}).action,'cut');for(let t=200;t<400;t+=40)assert.equal(update(g,ok(),t,{mode:'unified'}).action,null);let mute=0;for(let t=440;t<=1440;t+=40){const r=update(g,v(),t,{mode:'unified'});if(r.action==='mute')mute++;else assert.equal(r.action,null);}assert.equal(mute,1);});
test('closed hands entering frame cannot pluck and open palms remain available for sweeping',()=>{const g=new PerformanceGestures();for(let t=0;t<500;t+=40)assert.equal(update(g,fingerFrame([0,0,0,0]),t,{mode:'unified'}).action,null);for(const t of [600,640,680])assert.equal(update(g,fingerFrame([.8,1,1,1]),t,{mode:'unified'}).handled,false);});

test('a relaxed pinky during ring-finger picking does not turn a note into a V mute command',()=>{const g=new PerformanceGestures();for(const t of [0,40,80]){const f=fingerFrame([.8,1,1,1]);f.state.right.longScores[3]=0;update(g,f,t,{mode:'unified'});}let plucks=0,mutes=0;for(let t=120;t<=1200;t+=40){const f=fingerFrame([.8,1,1,0]);f.state.right.longScores[3]=0;const r=update(g,f,t,{mode:'unified'});if(r.action==='pluck'){plucks++;assert.equal(r.string,1);}if(r.action==='mute')mutes++;}assert.equal(plucks,1);assert.equal(mutes,0);});

test('the default detector uses fingerstyle rather than the retired screen-pointing interaction',()=>{const g=new PerformanceGestures();for(const t of [0,40,80])g.update(fingerFrame([.8,1,1,1]).state,t,fingerFrame([.8,1,1,1]).options);let hit;for(const t of [120,160,200,240]){const f=fingerFrame([.8,1,0,1]),r=g.update(f.state,t,f.options);if(r.action)hit=r;}assert.equal(hit.action,'pluck');assert.equal(hit.string,2);});
