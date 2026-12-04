import {CHORDS} from './gestures.js?v=4';
import {PATTERNS,METERS,getPattern,patternPlan,AudioTransport} from './rhythms.js?v=4';
import {stringMidi,bassString} from './music.js?v=4';
import {validateScore,scorePlan,barEvents,chordAtStep} from './scores.js?v=4';
import {DanceGame} from './dance-game.js?v=4';
import {gamePlan,buildTargets} from './game-judge.js?v=4';
import {lyricsForBar} from './lyrics.js?v=4';
import {STRING_KEYS,leftInstruction,rightInstruction,gestureCompatible} from './input-modes.js?v=4';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const noteName=midi=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][midi%12]+(Math.floor(midi/12)-1);

export class Studio{
 constructor({guitar,getChord,setChord,feedback,toast,onTempo,onInputMode,getHands}){
  Object.assign(this,{guitar,getChord,setChord,feedback,toast,onTempo,onInputMode,getHands});
  this.mode='idle';this.intent=0;this.songRequest=0;this.handState=null;this.score=null;this.pattern='down-4';this.inputMode='gesture';this.handMuted=false;this.keyboardMuted=false;this.selectedString=bassString(getChord());this.lessonStep=null;
  try{const s=JSON.parse(localStorage.getItem('air-chords-studio-v1')||'{}');if(PATTERNS.some(p=>p.id===s.pattern))this.pattern=s.pattern;if(['gesture','keyboard'].includes(s.inputMode))this.inputMode=s.inputMode;}catch{}
  for(const p of PATTERNS){const o=el('option','',p.name+' · '+p.meter);o.value=p.id;$('rhythmSelect').append(o);}$('rhythmSelect').value=this.pattern;
  this.transport=new AudioTransport({
   context:()=>guitar.ctx,
   onEvent:(event,time,info)=>guitar.actionAt(event,time,{chordIndex:info.chord?CHORDS.findIndex(c=>c.name===info.chord):getChord(),palmMute:false,group:'transport'}),
   onPulse:(time,info)=>{if((['practice','game'].includes(this.mode)||info.countIn||$('metronome').checked)&&info.localStep%this.transport.plan.division===0)guitar.clickAt(time,info.localStep===0);},
   onStep:info=>this.step(info),onCancel:(time,all)=>guitar.cancelPending('transport',time,all),onFinish:()=>this.finished()
  });
  $('gestureInputMode').addEventListener('click',()=>this.setInputMode('gesture'));$('keyboardInputMode').addEventListener('click',()=>this.setInputMode('keyboard'));
  $('rhythmSelect').addEventListener('change',()=>{this.pattern=$('rhythmSelect').value;this.persist();this.renderRhythm();if(this.mode==='loop')this.loop();});
  $('previewRhythm').addEventListener('click',()=>this.begin(patternPlan(this.pattern),'preview'));$('autoPlay').addEventListener('change',()=>{$('autoPlay').checked?this.loop():this.stop();});
  $('cutSound').addEventListener('click',()=>this.cut({source:'keyboard'}));$('pluckTreble').addEventListener('click',()=>this.pluckMany([3,2,1],{source:'keyboard'}));
  $('palmMute').addEventListener('pointerdown',()=>{if(this.inputMode==='keyboard')this.setKeyboardMute(true);});
  for(const type of ['pointerup','pointercancel','pointerleave'])$('palmMute').addEventListener(type,()=>{if(this.inputMode==='keyboard')this.setKeyboardMute(false);});
  for(let i=0;i<6;i++){const string=6-i,b=el('button','string-button');b.dataset.string=string;b.append(el('span','string-name',string+' 弦'),el('span','string-line'),el('span','string-note'),el('kbd','',STRING_KEYS[i]));b.addEventListener('click',()=>{this.chooseString(string);this.pluck(string,{source:'keyboard'});});$('stringButtons').append(b);const line=el('div','pick-line');line.dataset.string=string;line.append(el('span','',string+'弦'));$('pickGuide').append(line);}
  $('songSelect').addEventListener('change',()=>this.loadSong($('songSelect').value));$('demoScore').addEventListener('click',()=>this.playScore(false));$('practiceScore').addEventListener('click',()=>this.playScore(true));$('stopScore').addEventListener('click',()=>this.stop());
  $('importScore').addEventListener('click',()=>$('scoreFile').click());$('scoreFile').addEventListener('change',e=>this.importFile(e.target.files[0]));$('downloadScore').addEventListener('click',()=>this.downloadScore());
  $('beginLesson').addEventListener('click',()=>this.startLesson());$('endLesson').addEventListener('click',()=>this.endLesson());$('lessonSong').addEventListener('click',async()=>{this.endLesson();await this.loadSong('twinkle.json');this.game.open();});
  this.game=new DanceGame(this);this.refreshModeUI();this.renderRhythm();this.renderStrings();this.renderMute();this.loadLibrary();
 }
 get muted(){return this.inputMode==='keyboard'?this.keyboardMuted:this.handMuted;}
 get demonstrating(){return this.mode==='demo';}
 mapHands(text){const h=this.getHands?.()??{selection:'左手',performance:'右手'};return this.inputMode==='gesture'?text.replace(/左手|右手/g,hand=>hand==='左手'?h.selection:h.performance):text;}
 leftText(name){return this.mapHands(leftInstruction(name,this.inputMode));}
 rightText(event,options={}){return this.mapHands(rightInstruction(event,this.inputMode,{chord:event.chord??CHORDS[this.getChord()].name,...options}));}
 persist(){try{localStorage.setItem('air-chords-studio-v1',JSON.stringify({pattern:this.pattern,inputMode:this.inputMode}));}catch{}}
 sourceAllowed(source){return source===this.inputMode;}
 setInputMode(mode){
  if(mode===this.inputMode)return;
  if(this.game.active){this.toast('先停止本次跟奏，再选择另一种演奏方式。');return;}
  this.stop();this.endLesson();this.inputMode=mode;this.keyboardMuted=false;this.persist();this.onInputMode?.(mode);this.refreshModeUI();this.renderStrings();this.renderRhythm();this.renderScoreBars();this.renderMute();this.game.preview();
 }
 refreshModeUI(){
  document.body.dataset.inputMode=this.inputMode;
  $('gestureInputMode').setAttribute('aria-pressed',String(this.inputMode==='gesture'));$('keyboardInputMode').setAttribute('aria-pressed',String(this.inputMode==='keyboard'));
  $('gameInputModeLabel').textContent=this.inputMode==='gesture'?'手势模式':'键盘模式';
  $('inputModeSummary').textContent=this.inputMode==='gesture'?'整首只用双手：左手数字选和弦，右手张掌挥动扫弦，单独伸食指捏合拨弦。':'整首只用键盘：1–6选和弦；↓/↑下扫/上扫；U I O J K L拨6–1弦；空格停音；按住Shift发短音。';
  $('pickingHint').textContent=this.inputMode==='gesture'?'右手只伸食指，把指尖移到画面中的弦线，等弦高亮后捏合；松开再拨。':'右手六个弦键分两排：U I O＝6、5、4弦；J K L＝3、2、1弦。回车合拨3、2、1弦。';
  $('scoreReadingGuide').textContent=this.inputMode==='gesture'?'这是手势谱。先按左手提示选和弦，再从左到右看每拍：上格是拍头，下格是半拍后。整首无需键盘。':'这是键盘谱。先按左手和弦键，再从左到右看每拍：上格是拍头，下格是半拍后。整首无需摄像头。';
  $('modeOperationSummary').textContent=this.inputMode==='gesture'?'张掌上下挥动＝扫弦；食指定位后捏合＝单弦；张掌后合拳＝高音三弦合拨。':'↓下扫、↑上扫；U I O / J K L逐弦；回车合拨高音三弦。';
  $('playChord').querySelector('span').textContent=this.inputMode==='gesture'?'张掌下挥，弹下扫':'下扫';$('playChord').querySelector('kbd').textContent='↓';
  $('cutSound').querySelector('kbd').textContent='空格';$('palmMute').querySelector('kbd').textContent='Shift';
  $('stageHint').textContent=this.inputMode==='gesture'?'左手选和弦 · 右手挥动/捏合发声 · OK停音':'键盘模式 · 左手数字选和弦 · 右手按键发声';
  for(const card of $('chordCards').children)card.querySelector('.card-key span').textContent=this.inputMode==='gesture'?this.mapHands('左手手势'):'和弦键';$('chordModeHint').textContent=this.inputMode==='gesture'?this.mapHands('左手比数字选和弦'):'左手按数字选和弦，右手发声才响';$('inputModeSummary').textContent=this.mapHands($('inputModeSummary').textContent);$('pickingHint').textContent=this.mapHands($('pickingHint').textContent);$('scoreReadingGuide').textContent=this.mapHands($('scoreReadingGuide').textContent);this.setControlsLocked(this.game?.active??false);this.renderHelp();this.modeChanged('unified');
 }
 setControlsLocked(locked){
  $('gestureInputMode').disabled=locked;$('keyboardInputMode').disabled=locked;
  for(const id of ['playChord','cutSound','palmMute','pluckTreble'])$(id).disabled=this.inputMode!=='keyboard';
  for(const card of $('chordCards').children)card.disabled=this.inputMode!=='keyboard';
 }
 renderHelp(){
  $('helpModeName').textContent=this.inputMode==='gesture'?'手势模式：双手弹完整首歌':'键盘模式：键盘弹完整首歌';
  const steps=this.inputMode==='gesture'?['开启摄像头，让双手完整入镜。左手举1根食指，等C标签亮起。','右手五指张开，向下挥动，听到一次下扫；向上挥动，听到上扫。','右手只伸食指，指向第5弦，等弦高亮后拇指食指捏合。松开，再捏可再拨。','右手做OK：拇指食指接触，另外三指张开，立即停止余音。']:['左手按1，选中C和弦。按键只换和弦，右手弹奏时才发声。','右手按↓下一扫，按↑上一扫，每按一次只弹一次。','按I拨第5弦。U I O拨6、5、4弦；J K L拨3、2、1弦。','按空格立即停止余音。按住Shift再弹是闷音，松开Shift恢复自然延音。'];
  $('helpSteps').replaceChildren(...steps.map(t=>el('li','',this.mapHands(t))));
  $('helpExtraActions').textContent=this.inputMode==='gesture'?'合拨：张掌后合拳，一次拨响3、2、1弦。闷音：V保持半秒切换短音状态，松开后再做V可切回；可在预备拍中准备。':'合拨：按回车，一次拨响3、2、1弦；也可同时按J、K、L。闷音：按住Shift时弹出的音更短，松开恢复。';
 }
 makeBeatGrid(events,meter,chordForStep){
  const m=METERS[meter],grid=el('div','beat-grid');grid.style.setProperty('--beats',m.beats);
  for(let beat=0;beat<m.beats;beat++){const group=el('div','beat-group');group.append(el('strong','beat-title','第'+(beat+1)+(meter==='6/8'?'大拍':'拍')));
   for(let sub=0;sub<m.division;sub++){const step=beat*m.division+sub,event=events.find(e=>e.step===step)??{action:'rest'},cell=el('div','beat-action');cell.dataset.step=step;cell.append(el('small','subbeat-label',sub===0?'拍头':m.division===2?'半拍后':'第'+(sub+1)+'小格'),el('span','action-instruction',rightInstruction(event,this.inputMode,{chord:chordForStep(step),short:true})));cell.title=this.mapHands(rightInstruction(event,this.inputMode,{chord:chordForStep(step)}));group.append(cell);}grid.append(group);
  }return grid;
 }
 renderRhythm(){const p=getPattern(this.pattern),m=METERS[p.meter];$('rhythmDescription').textContent='每拍先做上格，再做下格。“等，不弹”会保留余音。'+p.description;$('rhythmMeter').textContent=p.meter+' · 每小节 '+m.beats+(p.meter==='6/8'?' 大拍':' 拍');$('rhythmGrid').replaceChildren(this.makeBeatGrid(p.events,p.meter,()=>CHORDS[this.getChord()].name));}
 renderStrings(){const chord=this.getChord();for(const b of $('stringButtons').children){const string=Number(b.dataset.string),midi=stringMidi(chord,string);b.disabled=this.inputMode!=='keyboard'||midi===null;b.classList.toggle('unplayable',midi===null);b.setAttribute('aria-pressed',String(string===this.selectedString));b.setAttribute('aria-label',midi===null?`${string}弦，当前和弦不弹`:`第${string}弦，${noteName(midi)}`);b.querySelector('.string-note').textContent=midi===null?'不弹':noteName(midi);}for(const line of $('pickGuide').children){const s=Number(line.dataset.string);line.classList.toggle('active',s===this.selectedString);line.classList.toggle('unplayed',stringMidi(chord,s)===null);}}
 chooseString(string){if(Number.isInteger(string)&&string>=1&&string<=6){this.selectedString=string;this.renderStrings();}}
 modeChanged(){this.showStringGuide(false);}
 showStringGuide(pointer){$('pickGuide').hidden=!(pointer&&this.inputMode==='gesture'&&$('cameraStage').classList.contains('camera-on'));}
 onChordChange(previous,next,{fromScore=false}={}){this.guitar.generation++;if(this.guitar.ctx){this.guitar.cancelPending('manual',this.guitar.ctx.currentTime+.015);for(const v of this.guitar.voices)if(v.start<=this.guitar.ctx.currentTime&&v.midi!==stringMidi(next,v.string))this.guitar.stopVoice(v,this.guitar.ctx.currentTime,.02);}this.renderStrings();this.renderRhythm();if(this.mode==='loop'&&!fromScore)this.transport.reschedule();this.updateExpected();}
 acceptChord(index,source){if(this.lessonStep===0&&index===0&&source===this.inputMode){this.lessonStep=1;this.renderLesson();}}
 observeHands(state){this.handState=state;if(state.selectionReady&&state.chord==='C')this.acceptChord(0,'gesture');}
 tempoChanged(){$('gameTempo').value=$('tempo').value;if(this.transport.running||this.transport.paused)this.transport.reschedule({bpm:Number($('tempo').value)});}
 registerAction(input){
  if(!this.sourceAllowed(input.source))return false;
  const action={chord:CHORDS[this.getChord()].name,muted:this.muted,at:this.guitar.ctx?.currentTime??0,...input};
  this.game.input(action);this.lessonAction(action);return true;
 }
 async pluck(string=this.selectedString,{source='keyboard'}={}){if(!this.sourceAllowed(source))return;this.registerAction({action:'pluck',string,source});if(stringMidi(this.getChord(),string)===null){this.toast('当前和弦不弹第 '+string+' 弦。');return;}const muted=this.muted;try{if(await this.guitar.pluck(this.getChord(),string,{palmMute:muted}))this.feedback({action:'pluck',string,muted,duration:.5});}catch(e){this.toast(e.message);}}
 async pluckMany(strings,{source='keyboard'}={}){if(!this.sourceAllowed(source))return;this.registerAction({action:'pluck',strings,source});const muted=this.muted;try{if(await this.guitar.pluckGroup(this.getChord(),strings,{palmMute:muted}))this.feedback({action:'pluck',strings,muted,duration:.5});}catch(e){this.toast(e.message);}}
 async strumUp({source='keyboard'}={}){if(!this.sourceAllowed(source))return;this.registerAction({action:'up',source});const muted=this.muted;try{const d=await this.guitar.play(this.getChord(),{direction:'up',palmMute:muted});if(d)this.feedback({action:'play',muted,duration:d});}catch(e){this.toast(e.message);}}
 cut({source='keyboard'}={}){if(!this.sourceAllowed(source))return;this.registerAction({action:'cut',source});this.guitar.cutAt();this.feedback({action:'cut',duration:.25});}
 setMute(value){this.handMuted=!!value;if(this.handMuted)this.guitar.cutAt();this.persist();this.renderMute();}
 setKeyboardMute(value){if(this.inputMode!=='keyboard')return;const changed=this.keyboardMuted!==!!value;this.keyboardMuted=!!value;if(changed&&value)this.guitar.cutAt();this.renderMute();}
 renderMute(){$('palmMute').setAttribute('aria-pressed',String(this.muted));$('palmMute').querySelector('span').textContent=this.inputMode==='keyboard'?'按住发短音':this.muted?'短音已开 · V可关闭':'自然延音 · V开短音';$('cameraStage').classList.toggle('muted-mode',this.muted);}
 async begin(plan,mode,{loop=false}={}){
  if(mode!=='game'&&this.game.isOpen)this.game.close();this.stop();const token=++this.intent;$('captionText').textContent='正在准备音色…';
  try{await this.guitar.ready();if(token!==this.intent)return;if(mode==='game'&&this.inputMode==='gesture'&&!this.handState?.cameraActive){this.toast('请先开启摄像头。');return;}this.mode=mode;$('autoPlay').checked=mode==='loop';$('demoScore').setAttribute('aria-pressed',String(mode==='demo'));$('practiceScore').setAttribute('aria-pressed',String(mode==='practice'));this.transport.start(plan,{bpm:Number($('tempo').value),loop,practice:['practice','game'].includes(mode)});if(mode==='game'){this.game.attach(plan);$('captionText').textContent=this.inputMode==='gesture'?'跟着拍点，用双手弹奏。':'跟着拍点，用键盘弹奏。';this.setControlsLocked(true);$('performanceSurface').focus({preventScroll:true});}}
  catch(e){console.error('Audio transport failed',e);if(token===this.intent){this.stop();this.toast(e.message||'未能开始，请重试。');}}
 }
 loop(){return this.begin(patternPlan(this.pattern),'loop',{loop:true});}
 stop(){this.intent++;this.transport?.stop();this.game?.stop();this.guitar.damp();this.mode='idle';$('autoPlay').checked=false;$('demoScore').setAttribute('aria-pressed','false');$('practiceScore').setAttribute('aria-pressed','false');$('captionText').textContent='左手定和弦，右手按拍发声。';$('scoreProgress').textContent=this.score?'已停止，可选择起始段落重新练。':'选择一首歌开始。';document.querySelectorAll('.beat-action.active,.score-bar.active').forEach(n=>n.classList.remove('active'));this.setControlsLocked(false);}
 finished(){if(this.mode==='game'){this.game.endSoon();return;}const mode=this.mode;this.mode='idle';$('autoPlay').checked=false;$('demoScore').setAttribute('aria-pressed','false');$('practiceScore').setAttribute('aria-pressed','false');$('captionText').textContent='本段结束。';$('scoreProgress').textContent=mode==='practice'?'练习结束，可再放慢一些。':'示范结束，可开始自己弹。';}
 async playGame(){if(!this.score)return;if(this.inputMode==='gesture'&&!this.handState?.cameraActive){$('gameFeedback').textContent='先开启左侧摄像头，让双手入镜，然后开始。';this.toast('手势模式需要先开启摄像头。');return;}this.endLesson();const plan=gamePlan(this.score,this.game.options);if(this.inputMode==='gesture'){const unsupported=buildTargets(plan).find(t=>!gestureCompatible(t));if(unsupported){this.toast('第'+(unsupported.bar+1)+'小节的合拨组合尚无对应手势。请选入门版或先改编该组合，整首仍用手势完成。');return;}}await this.begin(plan,'game');}
 async pauseGame(){if(this.mode!=='game')return;if(this.transport.paused){const token=this.intent;await this.guitar.init();if(token===this.intent&&this.mode==='game'&&this.transport.paused){this.transport.resume();this.game.pause(false);$('performanceSurface').focus({preventScroll:true});}}else if(this.transport.running){this.transport.pause();this.guitar.damp();this.game.pause(true);}}
 gameFinished(){this.mode='idle';this.setControlsLocked(false);$('captionText').textContent='跟奏完成。';$('scoreProgress').textContent='可选择起始段落，再练一遍。';}
 step(info){
  if(['loop','preview'].includes(this.mode)){$('captionText').textContent=getPattern(this.pattern).name+' · 第 '+(Math.floor(info.localStep/this.transport.plan.division)+1)+' 拍';for(const cell of $('rhythmGrid').querySelectorAll('[data-step]'))cell.classList.toggle('active',Number(cell.dataset.step)===info.localStep);}
  if(['demo','practice','game'].includes(this.mode)){
   if(info.countIn){$('scoreProgress').textContent='预备拍 · '+(Math.floor(info.localStep/this.transport.plan.division)+1);$('scoreExpected').textContent=this.leftText(info.chord);}
   else{this.expected=info.chord;if(this.mode==='demo')this.setChord(CHORDS.findIndex(c=>c.name===info.chord),{fromScore:true});$('scoreProgress').textContent=`第 ${info.bar+1} / ${this.score.bars.length} 小节 · 第 ${Math.floor(info.localStep/this.transport.plan.division)+1} 拍`;for(const box of $('scoreBars').children){const active=Number(box.dataset.bar)===info.bar;box.classList.toggle('active',active);if(active){for(const cell of box.querySelectorAll('[data-step]'))cell.classList.toggle('active',Number(cell.dataset.step)===info.localStep);if(info.localStep===0){const list=$('scoreBars'),r=box.getBoundingClientRect(),frame=list.getBoundingClientRect();if(r.top<frame.top||r.bottom>frame.bottom)list.scrollTop+=r.top-frame.top-2;}}}this.updateExpected();}
  }
  if(!info.practice&&!info.countIn&&info.events.length){if(info.events.some(e=>e.action==='cut'))this.feedback({action:'cut',duration:.2});else if(info.events.some(e=>['down','up','pluck'].includes(e.action)))this.feedback({action:'pattern',duration:.22});}
 }
 updateExpected(){if(!this.expected||!['practice','demo'].includes(this.mode))return;const match=CHORDS[this.getChord()].name===this.expected;$('scoreExpected').textContent=this.leftText(this.expected)+(this.mode==='practice'?(match?' · 和弦已准备':' · 等你选和弦'):' · 示范中自动换和弦');$('scoreExpected').classList.toggle('matched',match);}
 async loadLibrary(){try{const r=await fetch(new URL('./songbook/index.json',import.meta.url));if(!r.ok)throw new Error();this.library=await r.json();$('songSelect').replaceChildren(...this.library.map(s=>{const o=el('option','',s.title);o.value=s.file;return o;}));if(this.library.length)await this.loadSong(this.library[0].file);}catch(e){$('scoreTitle').textContent='示例谱暂未加载，可导入JSON';}}
 async loadSong(file){const request=++this.songRequest;try{const entry=this.library?.find(s=>s.file===file);if(!entry)return;const r=await fetch(new URL('./songbook/'+entry.file,import.meta.url));if(!r.ok)throw new Error('未能载入谱面。');const score=await r.json();if(request===this.songRequest)this.loadScore(score);}catch(e){this.toast(e.message);}}
 loadScore(score){const result=validateScore(score);if(!result.valid)throw new Error(result.errors.slice(0,3).join(' '));this.stop();this.songRequest++;this.score=score;this.expected=null;this.onTempo(score.bpm);$('scoreTitle').textContent=score.title;$('scoreMeta').textContent=`${score.meter} · ${score.bpm} BPM · ${score.bars.length} 小节 · 简化伴奏`;$('scoreLyricsInfo').textContent=score.lyrics?'歌词：'+score.lyrics.version+' · 按句对应本谱':score.vocalMode==='instrumental'?'纯音乐':'旧版谱未附歌词';$('scoreNotes').replaceChildren(...(score.notes??[]).map(t=>el('li','',t)));this.renderScoreBars();$('scoreProgress').textContent='先听示范，再选择滚动跟奏。';$('scoreExpected').textContent='左手先选和弦，右手到拍点再弹。';$('scoreError').hidden=true;this.game.setScore(score);}
 renderScoreBars(){
  if(!this.score)return;const score=this.score,m=METERS[score.meter];$('scoreBars').replaceChildren(...score.bars.map((bar,index)=>{
   const box=el('article','score-bar');box.dataset.bar=index;box.append(el('div','score-bar-heading',`第 ${index+1} 小节${bar.section?' · '+bar.section:''}`));
   for(const cue of lyricsForBar(score,index)){box.append(el('p','score-lyric',(cue.bar<index?'（接上一句）':'')+cue.text));if(cue.translation)box.append(el('p','score-lyric-translation',cue.translation));}
   const left=el('div','score-left-actions');for(const change of [{step:0,chord:bar.chord},...(bar.changes??[])])left.append(el('p','',this.leftText(change.chord)+' · 第'+(Math.floor(change.step/m.division)+1)+'拍'+(change.step%m.division?'后半拍':'')));box.append(left,this.makeBeatGrid(barEvents(bar),score.meter,step=>chordAtStep(bar,step)));return box;
  }));
 }
 async importFile(file){if(!file)return;try{if(file.size>120000)throw new Error('谱面超过120 KB，请分段导入。');this.loadScore(JSON.parse(await file.text()));this.toast('已在本机载入谱面。');}catch(e){$('scoreError').textContent=e instanceof SyntaxError?'这不是有效的JSON文件。':e.message;$('scoreError').hidden=false;}finally{$('scoreFile').value='';}}
 playScore(practice){if(this.score)this.begin(scorePlan(this.score,{countIn:true}),practice?'practice':'demo');}
 downloadScore(){if(!this.score)return;const blob=new Blob([JSON.stringify(this.score,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=this.score.title.replace(/[\\/:*?"<>|]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 startLesson(){if(this.game.isOpen)this.game.close();this.stop();this.lessonStep=0;$('lessonPanel').hidden=false;this.renderLesson();$('performanceSurface').scrollIntoView({block:'start',behavior:'smooth'});$('performanceSurface').focus({preventScroll:true});}
 endLesson(){this.lessonStep=null;$('lessonPanel').hidden=true;}
 renderLesson(){const tasks=this.inputMode==='gesture'?['左手只举食指，等 C 标签亮起。右手先不动。','保持左手的 C。右手五指张开，向下挥动一次。','只伸右手食指，指向第5弦，等高亮后捏合一下。','右手做 OK：拇指食指接触，另外三指张开，停住余音。']:['左手按数字 1，选 C 和弦。','右手按 ↓，下扫一次。','右手按 I，拨第5弦。','右手按空格，停住余音。'];$('lessonGoal').textContent=this.lessonStep>=4?'四步完成。你已经能选和弦、扫弦、拨弦和停音。':this.mapHands(tasks[this.lessonStep]);$('lessonProgress').textContent='入门练习 '+Math.min(4,this.lessonStep+1)+' / 4';$('lessonFeedback').textContent=this.lessonStep>=4?'✓ 完成，可开始练歌':'按提示完成后会自动进入下一步';$('lessonFeedback').className=this.lessonStep>=4?'is-good':'';$('lessonSong').hidden=this.lessonStep<4;}
 lessonAction(input){if(this.lessonStep===null||this.lessonStep===0||this.lessonStep>=4)return;const h=this.handState,valid=input.source!=='gesture'||h?.selectionReady&&h.chord===input.chord&&input.at-h.time<.3;const correct=(this.lessonStep===3||valid&&input.chord==='C')&&(this.lessonStep===1?input.action==='down':this.lessonStep===2?input.action==='pluck'&&input.string===5:input.action==='cut');if(correct){this.lessonStep++;this.renderLesson();}else{$('lessonFeedback').className='is-bad';$('lessonFeedback').textContent='还差一点，按上面的提示再试一次。';}}
}
