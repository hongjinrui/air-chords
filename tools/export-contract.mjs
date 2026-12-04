import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {CHORDS} from '../dist/gestures.js';
import {METERS,PATTERNS} from '../dist/rhythms.js';
import {KEYBOARD_BINDINGS,GESTURE_BINDINGS} from '../dist/input-modes.js';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const contract={format:'air-chords-gesture-score',version:1,appVersion:'0.5.0',bpmRange:[40,160],maxBars:256,chords:CHORDS.map((c,i)=>({name:c.name,gesture:i+1,frets:c.frets,bassString:6-c.frets.findIndex(f=>f>=0)})),meters:METERS,patterns:PATTERNS,actions:['down','up','cut','pluck','rest'],keys:KEYBOARD_BINDINGS,gestures:GESTURE_BINDINGS,inputModes:['gesture','keyboard'],gesturePluck:{thumb:"current chord bass",index:3,middle:2,ring:1,simultaneous:true,screenPositionIndependent:true,automaticPreparation:true},lyrics:{vocalMode:['vocal','instrumental'],sources:['user-provided','public-domain','licensed','original'],alignment:'phrase',maxCues:512,maxTextLength:300,cueIndices:'zero-based bar and step; end excluded'},gameplay:{direction:'left-to-right',difficulties:['easy','score'],judges:['timing','chord','action','string','palmMute'],inputModeLockedDuringRun:true}};
const json=JSON.stringify(contract,null,2)+'\n';fs.writeFileSync(path.join(root,'dist/score-contract.json'),json);const skill=path.join(root,'skills/air-chords-score/assets');if(fs.existsSync(skill))fs.writeFileSync(path.join(skill,'score-contract.json'),json);console.log('Exported score contract version 1 for Air Chords 0.5.0');
