import {CHORDS,chordMidi} from './gestures.js?v=2';

export class Guitar {
  constructor(){this.ctx=null;this.volume=.43;this.buffers=new Map();this.voices=new Set();this.loading=null;this.tone='sample';this.generation=0;}
  async init(){
    if(!this.ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw new Error('当前浏览器不支持音频，请换用 Chrome 或 Edge。');
      this.ctx=new Audio({latencyHint:'interactive'});
      this.master=this.ctx.createGain();this.master.gain.value=this.volume*.65;
      const compressor=this.ctx.createDynamicsCompressor();compressor.threshold.value=-12;compressor.knee.value=18;compressor.ratio.value=3;this.master.connect(compressor);compressor.connect(this.ctx.destination);
      const convolver=this.ctx.createConvolver();const impulse=this.ctx.createBuffer(2,this.ctx.sampleRate*.7,this.ctx.sampleRate);
      for(let c=0;c<2;c++){const a=impulse.getChannelData(c);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/a.length,4)*.22;}
      convolver.buffer=impulse;const wet=this.ctx.createGain();wet.gain.value=.13;this.master.connect(convolver);convolver.connect(wet);wet.connect(compressor);
    }
    if(this.ctx.state==='suspended')await this.ctx.resume();
    if(!this.loading)this.loading=this.loadSamples();
    return this.ctx;
  }
  async loadSamples(){
    const notes=[...new Set(CHORDS.flatMap(chordMidi))];
    const results=await Promise.allSettled(notes.map(async note=>{const response=await fetch(new URL(`./assets/guitar/${note}.mp3`,import.meta.url));if(!response.ok)throw new Error(`Missing note ${note}`);this.buffers.set(note,await this.ctx.decodeAudioData(await response.arrayBuffer()));}));
    this.tone=results.every(r=>r.status==='fulfilled')?'sample':'synth';return this.tone;
  }
  setVolume(value){this.volume=value;if(this.master)this.master.gain.setTargetAtTime(value*.65,this.ctx.currentTime,.03);}
  syntheticBuffer(midi){
    const sr=this.ctx.sampleRate,frequency=440*Math.pow(2,(midi-69)/12),period=Math.round(sr/frequency),length=Math.floor(sr*3.5),data=new Float32Array(length),ring=new Float32Array(period);let previous=0;
    for(let i=0;i<period;i++){const noise=Math.random()*2-1;previous=.45*noise+.55*previous;ring[i]=previous;}
    for(let i=0;i<length;i++){const j=i%period,value=ring[j];ring[j]=.497*(value+ring[(j+1)%period]);data[i]=value*Math.min(1,i/(sr*.002))*1.4;}
    const buffer=this.ctx.createBuffer(1,length,sr);buffer.copyToChannel(data,0);return buffer;
  }
  note(midi,time,velocity=.8){
    const source=this.ctx.createBufferSource();source.buffer=this.buffers.get(midi)||this.syntheticBuffer(midi);
    const gain=this.ctx.createGain();gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(velocity*.6,time+.004);gain.gain.exponentialRampToValueAtTime(Math.max(.001,velocity*.18),time+1.6);gain.gain.exponentialRampToValueAtTime(.001,time+3.7);
    const filter=this.ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=7500;source.connect(filter);filter.connect(gain);gain.connect(this.master);
    const voice={source,gain};this.voices.add(voice);source.onended=()=>{this.voices.delete(voice);source.disconnect();filter.disconnect();gain.disconnect();};source.start(time);source.stop(time+Math.min(source.buffer.duration,4));
  }
  damp(){this.generation++;if(!this.ctx)return;const now=this.ctx.currentTime;for(const {source,gain}of this.voices){gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(.1,now);gain.gain.exponentialRampToValueAtTime(.001,now+.07);try{source.stop(now+.09);}catch{}}}
  async play(chordIndex,{mode='strum',bpm=84,direction='down'}={}){
    const generation=this.generation;await this.init();await Promise.race([this.loading,new Promise(resolve=>setTimeout(resolve,700))]);if(generation!==this.generation)return 0;const notes=chordMidi(CHORDS[chordIndex]);const t=this.ctx.currentTime+.015;
    if(mode==='strum'){
      if(direction==='up')notes.reverse();notes.forEach((n,i)=>this.note(n,t+i*.023,.78+(i===0?.08:0)-i*.025));
    }else{
      const pattern=[0,2,3,notes.length-1,2,3,1,3];const step=60/bpm/2;
      pattern.forEach((n,i)=>this.note(notes[Math.min(n,notes.length-1)],t+i*step,i===0?.88:.65));
    }
    return mode==='strum'?.5:60/bpm*4;
  }
}
