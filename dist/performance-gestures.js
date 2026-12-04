const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
export class PerformanceGestures{
 constructor(){this.reset();}
 reset(){this.pinchReady=false;this.pinchFrames=0;this.lastSeen=-Infinity;this.lastHit=-Infinity;this.vSince=null;this.vLatched=false;this.vReleased=null;this.hover=null;this.hoverSince=0;this.selectedString=null;this.groupOpenFrames=0;this.groupReady=false;this.groupCloseFrames=0;this.pointerActive=false;this.pointSince=null;}
 update(state,now,{mode='grip',landmarks=[],worldLandmarks=[],aspect=1,pickY=null}={}){
  if(mode==='unified')return this.updateUnified(state,now,{landmarks,worldLandmarks,aspect,pickY});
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
 updateUnified(state,now,{landmarks=[],worldLandmarks=[],aspect=1,pickY=null}={}){
  const out={handled:true,action:null,string:this.selectedString,pointer:false,hint:'张掌挥动扫弦；只伸食指可拨单弦'},i=state.roles?.right,r=state.right;
  if(i===null||i===undefined||!r?.valid||!landmarks[i]){if(now-this.lastSeen>200)this.reset();return out;}
  if(now-this.lastSeen>250){this.pinchReady=false;this.groupReady=false;this.groupOpenFrames=0;this.pointerActive=false;this.pointSince=null;this.vSince=null;this.vLatched=false;}this.lastSeen=now;
  const image=landmarks[i],p=worldLandmarks[i]?.length===21?worldLandmarks[i]:image.map(q=>({x:q.x,y:q.y/aspect,z:q.z??0})),span=dist(p[5],p[17]);if(span<1e-5)return out;
  const pinch=dist(p[4],p[8])/span,closed=pinch<.24,scores=r.longScores;
  if(pinch>.43){this.pinchReady=true;this.pinchFrames=0;}
  const ok=closed&&scores.slice(1).every(v=>v>.55),v=scores[0]>.68&&scores[1]>.68&&scores[2]<.35&&scores[3]<.35&&pinch>.35;
  if(ok){this.pointerActive=false;this.groupReady=false;this.groupOpenFrames=0;out.hint='OK 停音；松开后可继续';if(this.pinchReady&&++this.pinchFrames>=2){out.action='cut';this.pinchReady=false;this.pinchFrames=0;}return out;}
  if(v){this.pointerActive=false;this.groupReady=false;this.groupOpenFrames=0;this.vReleased=null;if(this.vSince===null)this.vSince=now;out.hint=this.vLatched?'短音状态已切换，松开V继续':'V 保持半秒，切换闷音';if(!this.vLatched&&now-this.vSince>=500){this.vLatched=true;out.action='mute';}return out;}
  this.vSince=null;if(this.vReleased===null)this.vReleased=now;if(now-this.vReleased>180)this.vLatched=false;
  const open=scores.every(v=>v>.68)&&pinch>.43,point=scores[0]>.65&&scores.slice(1).every(v=>v<.4)&&pinch>.43;
  if(open){this.pointerActive=false;this.pointSince=null;this.groupCloseFrames=0;if(++this.groupOpenFrames>=2)this.groupReady=true;out.handled=false;out.hint='张掌向下/上挥动扫弦；合拳可合拨高音三弦';return out;}
  this.groupOpenFrames=0;
  if(point){if(this.pointSince===null)this.pointSince=now;if(now-this.pointSince>=65){this.pointerActive=true;this.groupReady=false;}}else if(!this.pointerActive)this.pointSince=null;
  if(this.pointerActive){
   const y=pickY??image[8].y,candidate=y>=.18&&y<=.72?6-Math.min(5,Math.floor((y-.18)/.09)):null;
   if(!closed){if(candidate!==this.hover){this.hover=candidate;this.hoverSince=now;}if(candidate!==null&&now-this.hoverSince>=65)this.selectedString=candidate;}
   out.pointer=true;out.string=this.selectedString;out.hint=this.selectedString?`已选第 ${this.selectedString} 弦，捏合拨响，松开再拨`:'食指指尖移到右侧弦线，停稳后捏合';
   if(closed&&this.pinchReady&&this.selectedString!==null&&++this.pinchFrames>=2&&now-this.lastHit>140){out.action='pluck';out.string=this.selectedString;this.pinchReady=false;this.pinchFrames=0;this.lastHit=now;}return out;
  }
  if(scores.every(v=>v<.35)&&this.groupReady){if(++this.groupCloseFrames>=2&&now-this.lastHit>140){out.action='pluck';out.strings=[3,2,1];out.string=null;this.groupReady=false;this.groupCloseFrames=0;this.lastHit=now;}out.hint='合拳合拨3、2、1弦；张开后可再拨';}else this.groupCloseFrames=0;
  return out;
 }
}
