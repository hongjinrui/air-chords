import {CHORDS,CONNECTIONS,GestureController} from './gestures.js';
import {Guitar} from './music.js';

const $=id=>document.getElementById(id);
const guitar=new Guitar(),gesture=new GestureController();
let selected=2,playMode='strum',autoTimer=null,playTimer=null,toastTimer=null,soundTimer=null;
let stream=null,detector=null,detectorPromise=null,cameraFrame=null,cameraActive=false,startingCamera=false,cameraGeneration=0,lastVideoTime=-1,lastDetectAt=0;
let swapped=false;
const video=$('webcam'),canvas=$('handCanvas'),ctx=canvas.getContext('2d');
const settings={tempo:84,volume:43,mode:'grip',swapped:false};
try{const saved=JSON.parse(localStorage.getItem('air-chords-v1')||'{}');if(Number.isFinite(saved.tempo))settings.tempo=Math.max(40,Math.min(160,saved.tempo));if(Number.isFinite(saved.volume))settings.volume=Math.max(0,Math.min(100,saved.volume));if(['grip','swipe'].includes(saved.mode))settings.mode=saved.mode;settings.swapped=!!saved.swapped;}catch{}
$('tempo').value=settings.tempo;$('volume').value=settings.volume;$('gestureMode').value=settings.mode;swapped=settings.swapped;guitar.setVolume(settings.volume/100);
function saveSettings(){try{localStorage.setItem('air-chords-v1',JSON.stringify({tempo:Number($('tempo').value),volume:Number($('volume').value),mode:$('gestureMode').value,swapped}));}catch{}}
function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3200);}
function diagram(chord){
  const x=i=>12+i*14,y=f=>23+(f-.5)*19;let svg='<svg viewBox="0 0 94 112" role="img" aria-label="'+chord.name+' 指法，六弦至一弦：'+chord.frets.map(f=>f<0?'不弹':f===0?'空弦':f+'品').join('、')+'">';
  for(let i=0;i<6;i++){svg+=`<path d="M${x(i)} 23V99" stroke="#aab39a" stroke-width=".7"/>`;if(chord.frets[i]===0)svg+=`<circle cx="${x(i)}" cy="13" r="2.5" stroke="#899777" stroke-width=".8"/>`;if(chord.frets[i]<0)svg+=`<path d="m${x(i)-2} 11 4 4m-4 0 4-4" stroke="#a4ad96" stroke-width=".8"/>`;}
  for(let i=0;i<5;i++)svg+=`<path d="M12 ${23+i*19}H82" stroke="${i===0?'#748663':'#aab39a'}" stroke-width="${i===0?'2.6':'.7'}"/>`;
  if(chord.barre)svg+=`<path d="M12 ${y(chord.barre)}H82" stroke="#6a8850" stroke-width="7"/>`;
  chord.frets.forEach((f,i)=>{if(f>0 && !(chord.barre===f))svg+=`<circle cx="${x(i)}" cy="${y(f)}" r="4.2" fill="#6a8850" stroke="none"/>`;});
  return svg+'</svg>';
}
CHORDS.forEach((chord,index)=>{
  const card=document.createElement('button');card.className='chord-card';card.dataset.chord=index;card.setAttribute('aria-pressed',String(index===selected));card.setAttribute('aria-label',`${chord.name} ${chord.full}，数字键 ${index+1}`);card.innerHTML=`<span><span class="card-name">${chord.name}</span><span class="card-mood">${chord.mood}</span></span><span class="card-key"><span>快捷键</span><kbd>${index+1}</kbd></span><span class="card-active" aria-hidden="true"></span>`;card.addEventListener('click',()=>{selectChord(index);if(!$('autoPlay').checked)perform();});$('chordCards').append(card);
  const item=document.createElement('div');item.className='ladder-item';item.dataset.chord=index;item.innerHTML=`<small>${index+1}</small><span>${chord.name}</span><span class="ladder-check">✓</span>`;$('chordLadder').append(item);
});
function selectChord(index){
  const changed=selected!==index;selected=index;const chord=CHORDS[index];$('chordName').textContent=chord.name;$('chordFullName').textContent=chord.full;$('chordNotes').textContent=chord.notes;$('stageCurrent').textContent=chord.name;$('chordDiagram').innerHTML=diagram(chord);$('chordDiagram').setAttribute('aria-label',chord.name+' 吉他指法图');
  document.querySelectorAll('.chord-card').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.chord)===index)));document.querySelectorAll('.ladder-item').forEach(el=>el.classList.toggle('active',Number(el.dataset.chord)===index));
  if(changed){guitar.damp();if($('autoPlay').checked)restartAuto();}
}
function animatePlay(duration=.6){
  clearTimeout(playTimer);$('cameraStage').classList.remove('playing');void $('cameraStage').offsetWidth;$('cameraStage').classList.add('playing');$('soundMeter').classList.add('active');$('audioStatus').textContent='正在弹奏 · '+CHORDS[selected].name;
  playTimer=setTimeout(()=>{$('cameraStage').classList.remove('playing');$('soundMeter').classList.remove('active');$('audioStatus').textContent='木吉他音色';},Math.max(.6,duration)*1000);
}
async function perform({automatic=false,direction='down'}={}){
  try{const duration=await guitar.play(selected,{mode:automatic?'arpeggio':playMode,bpm:Number($('tempo').value),direction});if(duration)animatePlay(duration);}catch(error){toast(error.message||'声音未能启动，请再点一次弹奏。');}
}
function stopAuto(){clearTimeout(autoTimer);autoTimer=null;$('autoPlay').checked=false;guitar.damp();clearTimeout(playTimer);$('soundMeter').classList.remove('active');$('audioStatus').textContent='木吉他音色';$('captionText').textContent='一把看不见的吉他，一段听得见的心情。';}
function restartAuto(){
  clearTimeout(autoTimer);if(!$('autoPlay').checked)return;
  perform({automatic:true});$('captionText').textContent='自动伴奏中 · 换个和弦，继续唱。';
  autoTimer=setTimeout(restartAuto,60/Number($('tempo').value)*4*1000);
}
$('autoPlay').addEventListener('change',async()=>{if($('autoPlay').checked){try{await guitar.init();restartAuto();}catch(e){stopAuto();toast(e.message);}}else stopAuto();});
$('playChord').addEventListener('click',()=>perform());
function setMode(mode){playMode=mode;$('modeStrum').setAttribute('aria-pressed',String(mode==='strum'));$('modeArp').setAttribute('aria-pressed',String(mode==='arpeggio'));}
$('modeStrum').addEventListener('click',()=>setMode('strum'));$('modeArp').addEventListener('click',()=>setMode('arpeggio'));
function updateSliders(){for(const id of ['tempo','volume']){const el=$(id),progress=(Number(el.value)-Number(el.min))/(Number(el.max)-Number(el.min))*100;el.style.setProperty('--progress',progress+'%');} $('tempoValue').innerHTML=$('tempo').value+' <small>BPM</small>';$('volumeValue').innerHTML=$('volume').value+'<small>%</small>';}
$('tempo').addEventListener('input',()=>{updateSliders();saveSettings();if($('autoPlay').checked){guitar.damp();restartAuto();}});$('volume').addEventListener('input',()=>{updateSliders();guitar.setVolume(Number($('volume').value)/100);saveSettings();});
$('gestureMode').addEventListener('change',()=>{gesture.reset();saveSettings();toast($('gestureMode').value==='grip'?'张开右手，再握拳弹奏':'右手上下挥动，即可扫弦');});
$('swapHands').addEventListener('click',()=>{swapped=!swapped;gesture.reset();saveSettings();$('swapHands').textContent=swapped?'左右手已互换':'左右手互换';toast(swapped?'右手选和弦，左手弹奏':'左手选和弦，右手弹奏');});
document.addEventListener('keydown',event=>{
  if($('helpDialog').open)return;
  if(event.key==='Escape'){stopAuto();return;}
  const target=event.target;if(target.matches('input,select,textarea')||target.isContentEditable)return;if(event.ctrlKey||event.metaKey||event.altKey)return;
  if(/^[1-6]$/.test(event.key)&&!event.repeat){event.preventDefault();selectChord(Number(event.key)-1);}
  if(event.code==='Space'){if(target.closest('button')&&!target.matches('#playChord,.chord-card'))return;event.preventDefault();if(!event.repeat)perform();}
});
$('helpButton').addEventListener('click',()=>$('helpDialog').showModal());$('closeHelp').addEventListener('click',()=>$('helpDialog').close());$('helpDialog').addEventListener('click',e=>{if(e.target===$('helpDialog')){const rect=$('helpDialog').getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)$('helpDialog').close();}});

async function getDetector(){
  if(detector)return detector;
  if(!detectorPromise)detectorPromise=(async()=>{
    const {FilesetResolver,HandLandmarker}=await import('./assets/vision/vision_bundle.mjs');
    const vision=await FilesetResolver.forVisionTasks(new URL('./assets/vision/wasm/',import.meta.url).href);
    const options={baseOptions:{modelAssetPath:new URL('./assets/vision/hand_landmarker.task',import.meta.url).href,delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.6,minHandPresenceConfidence:.55,minTrackingConfidence:.55};
    try{detector=await HandLandmarker.createFromOptions(vision,options);}catch{options.baseOptions.delegate='CPU';detector=await HandLandmarker.createFromOptions(vision,options);}
    return detector;
  })().catch(e=>{detectorPromise=null;throw e;});
  return detectorPromise;
}
function resizeCanvas(){const ratio=Math.min(window.devicePixelRatio||1,2);const rect=canvas.getBoundingClientRect();if(canvas.width!==Math.round(rect.width*ratio)||canvas.height!==Math.round(rect.height*ratio)){canvas.width=Math.round(rect.width*ratio);canvas.height=Math.round(rect.height*ratio);}}
function canvasPoint(point){const w=canvas.width,h=canvas.height,vw=video.videoWidth||w,vh=video.videoHeight||h;const scale=Math.max(w/vw,h/vh),dx=(w-vw*scale)/2,dy=(h-vh*scale)/2;return {x:w-(point.x*vw*scale+dx),y:point.y*vh*scale+dy};}
function drawHands(result){
  resizeCanvas();ctx.clearRect(0,0,canvas.width,canvas.height);const ratio=Math.min(window.devicePixelRatio||1,2);
  result.landmarks.forEach((points,i)=>{const label=result.handedness[i]?.[0]?.categoryName;const choosing=label===(swapped?'Right':'Left');const coords=points.map(canvasPoint);ctx.strokeStyle=choosing?'#d8ee9e':'#eef3dd';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=1.3*ratio;ctx.globalAlpha=.85;for(const [a,b]of CONNECTIONS){ctx.beginPath();ctx.moveTo(coords[a].x,coords[a].y);ctx.lineTo(coords[b].x,coords[b].y);ctx.stroke();}for(const index of [0,4,8,12,16,20]){ctx.beginPath();ctx.arc(coords[index].x,coords[index].y,(index===0?3.2:2.3)*ratio,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;});
}
function cameraLoop(now){
  if(!cameraActive)return;
  if(video.readyState>=2 && video.currentTime!==lastVideoTime && now-lastDetectAt>=50){
    lastVideoTime=video.currentTime;lastDetectAt=now;
    try{
      const result=detector.detectForVideo(video,now);drawHands(result);const state=gesture.update(result.landmarks,result.handedness,now,{swapped,mode:$('gestureMode').value});
      if(state.chord!==null)selectChord(state.chord);
      if(state.trigger && !$('autoPlay').checked)perform({direction:state.direction});
      const selectionHand=swapped?'右手':'左手',playHand=swapped?'左手':'右手';
      $('leftFeedback').textContent=state.leftCount===null?selectionHand+'：等待手势':`${selectionHand}：${CHORDS[selected].name} 已锁定`;
      $('rightFeedback').textContent=state.rightCount===null?playHand+'：请进入画面':$('gestureMode').value==='swipe'?playHand+'：上下挥动扫弦':state.armed?playHand+'：握拳弹奏':playHand+'：张开手掌准备';
    }catch(e){console.error('Hand detection failed',e);stopCamera();showCameraMessage('手势识别暂时中断，请重新开启摄像头。仍可使用数字键和空格弹奏。');return;}
  }
  cameraFrame=requestAnimationFrame(cameraLoop);
}
function showCameraMessage(message){$('cameraMessage').textContent=message;$('cameraMessage').hidden=false;}
async function startCamera(){
  if(startingCamera||cameraActive)return;
  if(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia){showCameraMessage('摄像头需要在 HTTPS 或 localhost 中打开。你仍可用数字键和空格弹奏。');return;}
  startingCamera=true;const generation=++cameraGeneration;$('startCamera').disabled=true;$('startCamera').querySelector('span').textContent='正在准备摄像头…';$('cameraMessage').hidden=true;
  let acquired=null;
  try{
    await guitar.init();
    const detectorReady=getDetector();detectorReady.catch(()=>{});
    acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:540}},audio:false});
    stream=acquired;video.srcObject=stream;await video.play();$('startCamera').querySelector('span').textContent='正在加载手势识别…';await detectorReady;
    if(generation!==cameraGeneration){acquired.getTracks().forEach(t=>t.stop());return;}
    cameraActive=true;lastVideoTime=-1;lastDetectAt=0;gesture.reset();$('cameraStage').classList.add('camera-on');$('cameraIntro').hidden=true;$('stopCamera').hidden=false;$('gestureFeedback').hidden=false;$('cameraStatus').textContent='CAMERA ON';$('stageHint').textContent='左手数字选和弦，右手张开后握拳弹奏';
    stream.getVideoTracks()[0].addEventListener('ended',()=>{if(cameraActive){stopCamera();showCameraMessage('摄像头已断开。重新连接后可再次开启。');}},{once:true});cameraFrame=requestAnimationFrame(cameraLoop);
  }catch(error){
    if(acquired)acquired.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
    const messages={NotAllowedError:'摄像头权限未开启。请在浏览器地址栏允许摄像头后重试；也可直接用数字键和空格弹奏。',NotFoundError:'没有找到摄像头。连接摄像头后重试，或先用数字键和空格弹奏。',NotReadableError:'摄像头可能正被其他应用占用，请关闭占用的应用后重试。',OverconstrainedError:'当前摄像头无法使用，请换一个摄像头后重试。'};
    showCameraMessage(messages[error.name]||'手势识别未能加载，请检查连接后重试。数字键、空格和自动伴奏仍可使用。');console.error('Camera start failed',error);
  }finally{startingCamera=false;$('startCamera').disabled=false;$('startCamera').querySelector('span').textContent='开启摄像头';}
}
function stopCamera(){
  cameraActive=false;cameraGeneration++;if(cameraFrame)cancelAnimationFrame(cameraFrame);cameraFrame=null;
  if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);gesture.reset();$('cameraStage').classList.remove('camera-on');$('cameraIntro').hidden=false;$('stopCamera').hidden=true;$('gestureFeedback').hidden=true;$('cameraStatus').textContent='CAMERA OFF';$('stageHint').textContent='也可以按数字键 1–6 选和弦，空格弹奏';
}
$('startCamera').addEventListener('click',startCamera);$('stopCamera').addEventListener('click',stopCamera);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAuto();});
window.addEventListener('pagehide',()=>{stopCamera();stopAuto();});
new ResizeObserver(()=>{if(cameraActive)resizeCanvas();}).observe($('cameraStage'));
selectChord(selected);updateSliders();if(swapped)$('swapHands').textContent='左右手已互换';
// Prime small audio samples only; camera assets are loaded after the camera button is pressed.
document.addEventListener('pointerdown',()=>{guitar.init().then(()=>guitar.loading).then(tone=>{if(tone==='synth')toast('采样暂未加载，已使用本地拨弦音色。');}).catch(()=>{});},{once:true});
