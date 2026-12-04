import {CHORDS} from './gestures.js?v=5';
export const STRING_KEYS=['U','I','O','J','K','L'];
export const KEYBOARD_BINDINGS={chords:'1–6',down:'ArrowDown',up:'ArrowUp',cut:'Space',palmMute:'Shift (hold)',treble:'Enter',strings:['U:6','I:5','O:4','J:3','K:2','L:1'],stop:'Escape'};
export const GESTURE_BINDINGS={chords:'左手比1–5或拇指加小指的6，握拳保持和弦',down:'右手张开，向下挥动',up:'右手张开，向上挥动',pluck:'拇指轻收拨当前和弦低音；食指3弦、中指2弦、无名指1弦；松开再拨，无需瞄准画面',treble:'食指、中指、无名指一起轻收，合拨3、2、1弦',cut:'右手OK：拇指食指接触，另外三指张开',palmMute:'右手V（拇指收起）保持半秒切换短音状态；在乐句前准备'};
export function gestureFinger(string,chord='C'){
 const bass=6-CHORDS.find(c=>c.name===chord).frets.findIndex(f=>f>=0);
 return string===bass?'拇指':({3:'食指',2:'中指',1:'无名指'}[string]??null);
}
export function keyboardCommand(event){
 if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return null;
 const code=event.code;
 if(/^(Digit|Numpad)[1-6]$/.test(code))return {type:'chord',index:Number(code.at(-1))-1};
 if(code==='ArrowDown'||code==='ArrowUp')return {type:'action',action:code==='ArrowDown'?'down':'up'};
 if(code==='Space')return {type:'action',action:'cut'};
 if(code==='Enter')return {type:'action',action:'pluck',strings:[3,2,1]};
 const i=STRING_KEYS.indexOf(code?.replace('Key',''));return i>=0?{type:'action',action:'pluck',string:6-i}:null;
}
export function eventStrings(event,chordName){if(event.strings)return [...event.strings];if(event.action!=='pluck')return [];const chord=CHORDS.find(c=>c.name===chordName);return [event.string==='bass'?6-chord.frets.findIndex(f=>f>=0):event.string];}
export function leftInstruction(name,mode){const number=CHORDS.findIndex(c=>c.name===name)+1;return mode==='gesture'?`左手比 ${number}${number===6?'（拇指＋小指）':''}，选 ${name}`:`左手按 ${number}，选 ${name}`;}
export function rightInstruction(event,mode,{chord='C',short=false}={}){
 const muted=event.palmMute??event.muted,strings=eventStrings(event,chord);
 if(event.action==='rest'||!event.action)return short?'等，不弹':'这一格不弹，让余音自然延续';
 if(mode==='keyboard'){
  let key=event.action==='cut'?'空格':event.action==='down'?'↓':event.action==='up'?'↑':strings.length===3&&[1,2,3].every(s=>strings.includes(s))?'回车':strings.map(s=>STRING_KEYS[6-s]).join('+');
  const label=event.action==='cut'?'止住余音':event.action==='down'?'下扫':event.action==='up'?'上扫':strings.length>1?'合拨'+strings.join('、')+'弦':'拨第'+strings[0]+'弦';
  return short?(muted?'Shift+':'')+key:`${muted?'按住 Shift，':''}按 ${key}，${label}`;
 }
 if(event.action==='cut')return short?'做OK停音':'右手做 OK，立即止住余音';
 if(event.action==='down'||event.action==='up')return (muted?(short?'闷音·':'先用 V 开启闷音，再'):'')+(short?(event.action==='down'?'张掌下挥':'张掌上挥'):(event.action==='down'?'右手张开，向下挥':'右手张开，向上挥'));
 const fingers=strings.map(s=>gestureFinger(s,chord));
 if(fingers.some(f=>!f))return '此弦号需先改编';
 const prefix=muted?(short?'闷音·':'闷音状态下，'):'';
 if(strings.length>1)return prefix+(short?'合拨'+strings.join('+'):`右手${fingers.join('、')}一起轻收，合拨 ${strings.join('、')} 弦`);
 return prefix+(short?fingers[0]+strings[0]+'弦':`右手${fingers[0]}轻收，拨${strings[0]>=4?'低音 ':''}第 ${strings[0]} 弦；松开再拨`);
}
export function gestureCompatible(target){return target.action!=='pluck'||target.strings.length>0&&target.strings.every(s=>gestureFinger(s,target.chord));}
