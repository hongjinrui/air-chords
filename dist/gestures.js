export const CHORDS = [
  {name:'C', full:'C 大三和弦', mood:'明亮', notes:'C · E · G', frets:[-1,3,2,0,1,0], fingers:[0,3,2,0,1,0]},
  {name:'G', full:'G 大三和弦', mood:'开阔', notes:'G · B · D', frets:[3,2,0,0,0,3], fingers:[2,1,0,0,0,3]},
  {name:'Am', full:'A 小三和弦', mood:'温柔', notes:'A · C · E', frets:[-1,0,2,2,1,0], fingers:[0,0,2,3,1,0]},
  {name:'F', full:'F 大三和弦', mood:'温暖', notes:'F · A · C', frets:[1,3,3,2,1,1], fingers:[1,3,4,2,1,1], barre:1},
  {name:'Em', full:'E 小三和弦', mood:'沉静', notes:'E · G · B', frets:[0,2,2,0,0,0], fingers:[0,2,3,0,0,0]},
  {name:'Dm', full:'D 小三和弦', mood:'细腻', notes:'D · F · A', frets:[-1,-1,0,2,3,1], fingers:[0,0,0,2,3,1]}
];
export const OPEN_STRINGS = [40,45,50,55,59,64];
export const CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
export function chordMidi(chord) { return chord.frets.flatMap((f,i)=>f<0?[]:[OPEN_STRINGS[i]+f]); }
const distance = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
function angle(a,b,c) { const u=[a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0)],v=[c.x-b.x,c.y-b.y,(c.z??0)-(b.z??0)];return Math.acos(Math.max(-1,Math.min(1,u.reduce((s,n,i)=>s+n*v[i],0)/(Math.hypot(...u)*Math.hypot(...v)||1))))*180/Math.PI; }
export function fingerState(points) {
  const wrist=points[0];
  const fingers = [[5,6,8],[9,10,12],[13,14,16],[17,18,20]].map(([base,pip,tip])=>angle(points[base],points[pip],points[tip])>147 && distance(points[tip],wrist)>distance(points[pip],wrist)*1.12);
  const thumb=angle(points[1],points[2],points[4])>145 && distance(points[4],points[17])>distance(points[3],points[17])*1.12 && distance(points[4],points[5])>distance(points[2],points[5])*.9;
  return [thumb,...fingers];
}
export function chordFromFingers(fingers) {
  const count=fingers.filter(Boolean).length;
  if(count===0 || (fingers[0]&&fingers[4]&&count===2)) return 5;
  return count-1;
}
export class GestureController {
  constructor(){this.reset();}
  reset(){this.candidate=-1;this.candidateAt=0;this.locked=-1;this.armed=false;this.closedAt=0;this.lastHit=-Infinity;this.previousPalm=null;this.rightSeen=-Infinity;this.leftSeen=-Infinity;}
  update(landmarks,handedness,now,{swapped=false,mode='grip'}={}){
    const result={chord:null,trigger:false,direction:'down',leftCount:null,rightCount:null,armed:this.armed};
    let left=null,right=null;
    landmarks.forEach((points,i)=>{
      // Input pixels are unmirrored; MediaPipe labels anatomical hands. CSS mirrors display only.
      const label=handedness[i]?.[0]?.categoryName;
      if(label===(swapped?'Right':'Left')) left=points;
      else if(label===(swapped?'Left':'Right')) right=points;
    });
    if(left){
      this.leftSeen=now;const f=fingerState(left);result.leftCount=f.filter(Boolean).length;const next=chordFromFingers(f);
      if(next!==this.candidate){this.candidate=next;this.candidateAt=now;}
      if(now-this.candidateAt>=200 && next!==this.locked){this.locked=next;result.chord=next;}
    }else if(now-this.leftSeen>400){this.candidate=-1;this.candidateAt=now;}
    if(right){
      const gap=now-this.rightSeen;this.rightSeen=now;const f=fingerState(right);const count=f.filter(Boolean).length;result.rightCount=count;
      if(mode==='grip'){
        if(count>=4){this.armed=true;this.closedAt=0;}
        else if(count<=1 && this.armed){
          if(!this.closedAt)this.closedAt=now;
          if(now-this.closedAt>=55 && now-this.lastHit>270){result.trigger=true;this.lastHit=now;this.armed=false;this.closedAt=0;}
        }else{this.closedAt=0;}
      }else{
        const palm={x:(right[0].x+right[9].x)/2,y:(right[0].y+right[9].y)/2,time:now};
        if(this.previousPalm && gap<180){const dt=now-this.previousPalm.time,dy=palm.y-this.previousPalm.y;const v=dy/(dt||1);if(Math.abs(v)>.0014 && Math.abs(dy)>.025 && now-this.lastHit>280){result.trigger=true;result.direction=dy>0?'down':'up';this.lastHit=now;}}
        this.previousPalm=palm;
      }
    }else if(now-this.rightSeen>400){this.armed=false;this.closedAt=0;this.previousPalm=null;}
    result.armed=this.armed;return result;
  }
}
