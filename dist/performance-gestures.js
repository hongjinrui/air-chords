const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
export class PerformanceGestures{
 constructor(){this.reset();}
 reset(){this.pinchReady=false;this.pinchFrames=0;this.lastSeen=-Infinity;this.lastHit=-Infinity;this.vSince=null;this.vLatched=false;this.vReleased=null;this.hover=null;this.hoverSince=0;this.selectedString=null;this.groupOpenFrames=0;this.groupReady=false;this.groupCloseFrames=0;this.pointerActive=false;this.pointSince=null;this.fingerStates=Array.from({length:4},()=>({armed:false,opened:0,closed:0,last:-Infinity}));this.pending=[];this.pendingAt=null;}
 update(state,now,{mode='unified',landmarks=[],worldLandmarks=[],aspect=1,pickY=null,calibration=null,bassString=5}={}){
  if(mode==='unified')return this.updateUnified(state,now,{landmarks,worldLandmarks,aspect,calibration,bassString});
  const out={handled:false,action:null,string:this.selectedString,hint:null},i=state.roles?.right,r=state.right;if(i===null||i===undefined||!r?.valid){if(now-this.lastSeen>200)this.reset();return out;}
  if(now-this.lastSeen>250){this.pinchReady=false;this.pinchFrames=0;this.vSince=null;this.vLatched=false;}this.lastSeen=now;
  const image=landmarks[i],p=worldLandmarks[i]?.length===21?worldLandmarks[i]:image.map(q=>({x:q.x,y:q.y/aspect,z:q.z??0})),span=dist(p[5],p[17]);if(span<1e-5)return out;
  const pinch=dist(p[4],p[8])/span,closed=pinch<.24;if(pinch>.43){this.pinchReady=true;this.pinchFrames=0;}
  const v=r.longScores[0]>.68&&r.longScores[1]>.68&&r.longScores[2]<.35&&r.longScores[3]<.35&&pinch>.35;
  if(v){this.vReleased=null;if(this.vSince===null)this.vSince=now;out.handled=true;out.hint=this.vLatched?'闷音已切换，松开手势继续':`V 手势保持 ${Math.max(0,Math.ceil((500-(now-this.vSince))/100)/10)} 秒切换闷音`;if(!this.vLatched&&now-this.vSince>=500){this.vLatched=true;out.action='mute';}return out;}
  this.vSince=null;if(this.vReleased===null)this.vReleased=now;if(now-this.vReleased>180)this.vLatched=false;
  if(mode==='pick'){
   out.handled=true;const y=pickY??image[8].y,candidate=y>=.18&&y<=.72?6-Math.min(5,Math.floor((y-.18)/.09)):null;
   if(!closed){if(candidate!==this.hover){this.hover=candidate;this.hoverSince=now;}if(candidate!==null&&now-this.hoverSince>=65)this.selectedString=candidate;}
   out.string=this.selectedString;out.hint=this.selectedString?`第 ${this.selectedString} 弦已选，拇指与食指捏合拨奏`:'把食指指尖移到拨弦区，再捏合拨奏';
   if(closed&&this.pinchReady&&this.selectedString!==null){if(++this.pinchFrames>=2&&now-this.lastHit>140){out.action='pluck';out.string=this.selectedString;this.lastHit=now;this.pinchReady=false;this.pinchFrames=0;out.hint=`已拨第 ${this.selectedString} 弦，松开后可再拨`;}}
  }else{const ok=closed&&r.longScores.slice(1).every(v=>v>.55);if(ok){out.handled=true;out.hint='OK 手势切音，松开后继续';if(this.pinchReady&&++this.pinchFrames>=2){out.action='cut';this.pinchReady=false;this.pinchFrames=0;}}else if(!closed)this.pinchFrames=0;}
  return out;
 }
 updateUnified(state,now,{landmarks=[],worldLandmarks=[],aspect=1,calibration=null,bassString=5}={}){
  const out={handled:true,action:null,string:null,strings:null,hint:'轻收对应手指拨弦'},i=state.roles?.right,r=state.right;
  if(i===null||i===undefined||!(r?.geometryValid??r?.valid)||!landmarks[i]){if(now-this.lastSeen>200)this.reset();return out;}
  if(now-this.lastSeen>250){this.reset();}this.lastSeen=now;
  const image=landmarks[i],p=worldLandmarks[i]?.length===21?worldLandmarks[i]:image.map(q=>({x:q.x,y:q.y/aspect,z:q.z??0})),span=dist(p[5],p[17]);if(span<1e-5)return out;
  const pinch=dist(p[4],p[8])/span,closed=pinch<.24,scores=r.longScores;
  if(pinch>.43){this.pinchReady=true;this.pinchFrames=0;}
  const ok=closed&&scores.slice(1).every(v=>v>.55),v=r.thumbMetric<=(calibration?.performance?.close[0]??.16)&&scores[0]>.68&&scores[1]>.68&&scores[2]<.35&&scores[3]<.35&&pinch>.35;
  const clearFingers=()=>{this.pending=[];this.pendingAt=null;for(const f of this.fingerStates){f.armed=false;f.opened=0;f.closed=0;}};
  if(ok){clearFingers();out.hint='OK停音';if(this.pinchReady&&++this.pinchFrames>=2){out.action='cut';this.pinchReady=false;this.pinchFrames=0;}return out;}
  if(v){clearFingers();this.vReleased=null;if(this.vSince===null)this.vSince=now;out.hint=this.vLatched?'短音已切换':'V保持半秒切换短音';if(!this.vLatched&&now-this.vSince>=500){this.vLatched=true;out.action='mute';}return out;}
  this.vSince=null;if(this.vReleased===null)this.vReleased=now;if(now-this.vReleased>180)this.vLatched=false;
  const profile=calibration?.performance??{open:[.42,.65,.65,.65],close:[.16,.28,.28,.28]};
  const measured=[r.thumbMetric,...scores.slice(0,3)],strings=[bassString,3,2,1];
  for(let j=0;j<4;j++){
   const f=this.fingerStates[j],value=measured[j];
   if(!Number.isFinite(value))continue;
   if(value>=profile.open[j]){f.closed=0;if(++f.opened>=2)f.armed=true;}
   else if(value<=profile.close[j]){f.opened=0;if(f.armed&&++f.closed>=2&&now-f.last>=140){f.armed=false;f.closed=0;f.last=now;this.pending.push(strings[j]);if(this.pendingAt===null)this.pendingAt=now;}}
   else{f.opened=0;f.closed=0;}
  }
  // Briefly combine fingers that close together; control poses above cancel notes.
  if(this.pendingAt!==null&&now-this.pendingAt>=45){
   const plucked=[...new Set(this.pending)];this.pending=[];this.pendingAt=null;out.action='pluck';
   if(plucked.length===1)out.string=plucked[0];else out.strings=plucked;
   out.hint=plucked.length===1?'已拨第'+plucked[0]+'弦':'已合拨'+plucked.join('、')+'弦';return out;
  }
  const open=scores.every(value=>value>.68)&&pinch>.43&&r.thumbMetric>=profile.open[0];
  out.handled=!open||this.pendingAt!==null;
  if(open)out.hint='张掌上下挥动扫弦';
  return out;
 }
}
