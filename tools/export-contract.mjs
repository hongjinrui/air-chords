import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {CHORDS} from '../dist/gestures.js';
import {METERS,PATTERNS} from '../dist/rhythms.js';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const contract={format:'air-chords-gesture-score',version:1,appVersion:'0.3.0',bpmRange:[40,160],maxBars:256,chords:CHORDS.map((c,i)=>({name:c.name,gesture:i+1,frets:c.frets,bassString:6-c.frets.findIndex(f=>f>=0)})),meters:METERS,patterns:PATTERNS,actions:['down','up','cut','pluck','rest'],keys:{chords:'1–6',strings:['Q:6','W:5','E:4','R:3','T:2','Y:1'],up:'A',play:'Space',cut:'X',palmMute:'M',stop:'Escape'},gestures:{cut:'扫弦模式：OK 手势',palmMute:'V 手势保持半秒切换',pluck:'逐弦模式：食指定位，拇指食指捏合',hold:'左手握拳保留和弦',dm:'左手拇指与小指，其余收起'}};
const json=JSON.stringify(contract,null,2)+'\n';fs.writeFileSync(path.join(root,'dist/score-contract.json'),json);const skill=path.join(root,'skills/air-chords-score/assets');if(fs.existsSync(skill))fs.writeFileSync(path.join(skill,'score-contract.json'),json);console.log('Exported score contract version 1 for Air Chords 0.3.0');
