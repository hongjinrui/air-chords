import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {CHORDS,DEFAULT_SLOTS,chordIndex,soundingChord} from '../dist/gestures.js';
import {Guitar,stringMidi} from '../dist/music.js';import {keyboardCommand,leftInstruction} from '../dist/input-modes.js';
import {validateScore,scorePlan} from '../dist/scores.js';import {Studio} from '../dist/studio.js';
import {gamePlan,buildTargets,RhythmJudge} from '../dist/game-judge.js';
const sample=()=>({format:'air-chords-gesture-score',version:1,title:'Extended regression',meter:'4/4',bpm:80,vocalMode:'instrumental',chordSlots:['C','E7','Em','Fm','G7','Dsus4'],transpose:2,bars:[{chord:'E7',events:[{step:0,action:'pluck',string:'bass'},{step:2,action:'chuck'},{step:4,action:'cut'}]}]});
function pythonValidate(s){return spawnSync('python',['-X','utf8','skills/air-chords-score/scripts/validate_score.py','-'],{input:JSON.stringify(s),encoding:'utf8'});}
test('diatonic defaults and physical chord keys share six slots; tap does not play and repeat is ignored',()=>{
 assert.deepEqual(DEFAULT_SLOTS,['C','Dm','Em','F','G','Am']);for(const [i,c]of [...'QWEASD'].entries())assert.deepEqual(keyboardCommand({code:'Key'+c}),{type:'chord',slot:i});
 assert.equal(keyboardCommand({code:'KeyQ',repeat:true}),null);assert.deepEqual(keyboardCommand({code:'Space'}),{type:'action',action:'pluck',string:'bass'});assert.equal(keyboardCommand({code:'Semicolon'}).action,'cut');assert.equal(keyboardCommand({code:'Quote'}).action,'chuck');
 assert.match(leftInstruction('E7','keyboard',sample().chordSlots),/W.*2/);assert.match(leftInstruction('E7','gesture',sample().chordSlots),/2/);
});
test('extended chord slots, percussion and semitone transpose have the same JS and portable validation',()=>{
 const s=sample();assert.equal(validateScore(s).valid,true);assert.equal(pythonValidate(s).status,0);assert.equal(scorePlan(s).steps[0].chord,'E7');
 for(const mutate of [s=>s.chordSlots[1]='C',s=>s.chordSlots.pop(),s=>s.chordSlots[1]='E9',s=>s.bars[0].chord='Am',s=>s.transpose=1.5,s=>s.transpose=13,s=>s.chordSlots=[{},'C','F','G','Am','Dm']]){const bad=sample();mutate(bad);assert.equal(validateScore(bad).valid,false);assert.notEqual(pythonValidate(bad).status,0);}
});
test('transpose changes all string pitches by the same interval and never changes shape or bass selection',()=>{
 const before=CHORDS.map(c=>[...c.frets]);for(let i=0;i<CHORDS.length;i++)for(let string=1;string<=6;string++){const n=stringMidi(i,string);assert.equal(stringMidi(i,string,2),n===null?null:n+2);assert.equal(stringMidi(i,string,-3),n===null?null:n-3);}assert.deepEqual(CHORDS.map(c=>c.frets),before);assert.equal(soundingChord('C',2),'D');assert.equal(soundingChord('E7',-2),'D7');
});
test('audio dispatch keeps silent cut and chuck distinct, and faster strums really shorten the note onset spread',()=>{
 const calls=[],g=Object.create(Guitar.prototype);g.noteAt=(...a)=>calls.push(a);g.cutAt=(...a)=>calls.push(['cut',...a]);g.chuckAt=(...a)=>calls.push(['chuck',...a]);
 g.actionAt({action:'cut'},1,{chordIndex:0});assert.equal(calls[0][0],'cut');calls.length=0;g.actionAt({action:'chuck'},1,{chordIndex:0});assert.equal(calls[0][0],'chuck');calls.length=0;
 g.actionAt({action:'down',velocity:.9,spread:.009},2,{chordIndex:chordIndex('C')});assert.equal(calls.length,5);assert.ok(Math.abs(calls.at(-1)[2]-calls[0][2]-.036)<1e-8);assert.equal(calls[0][3].velocity,.9);
});
test('percussion requires its own action in both easy and full score judging; it is not scored as a cut',()=>{
 for(const difficulty of ['easy','score']){const targets=buildTargets(gamePlan(sample(),{difficulty})),target=targets.find(t=>t.action==='chuck'),j=new RhythmJudge(targets);assert.ok(target);assert.equal(j.hit(target.ordinal,{action:'cut',chord:'E7'}).kind,'bad');}
});
test('both hands must be fresh and prepared before gesture audio; chord selection has an explicit separate gate',()=>{
 const stub={inputMode:'gesture',guitar:{ctx:{currentTime:2}},handState:{calibrated:true,performanceValid:true,selectionReady:true,time:1.9}};
 const allowed=(source,options)=>Studio.prototype.sourceAllowed.call(stub,source,options);assert.equal(allowed('gesture'),true);assert.equal(allowed('keyboard'),false);
 for(const field of ['performanceValid','selectionReady','calibrated']){stub.handState[field]=false;assert.equal(allowed('gesture'),false);stub.handState[field]=true;}
 stub.handState.time=1;assert.equal(allowed('gesture'),false);assert.equal(allowed('gesture',{control:true}),true);
 stub.inputMode='keyboard';assert.equal(allowed('keyboard'),true);assert.equal(allowed('gesture',{control:true}),false);
});
