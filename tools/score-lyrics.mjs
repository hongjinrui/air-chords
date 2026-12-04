// Lyric positions refer to this practice arrangement, not a commercial recording.
const line=(bar,endBar,text,translation,step=0,endStep=8)=>({bar,step,endBar,endStep,text,...(translation?{translation}: {})});
const travelVerse1=[
 line(8,8,'你看过了许多美景'),line(9,9,'你看过了许多美女'),
 line(10,11,'你迷失在地图上每一道短暂的光阴'),
 line(12,12,'你品尝了夜的巴黎'),line(13,13,'你踏过下雪的北京'),
 line(14,15,'你熟记书本里每一句你最爱的真理')
];
const travelVerse2=[
 line(27,27,'你累积了许多飞行'),line(28,28,'你用心挑选纪念品'),
 line(29,30,'你收集了地图上每一次的风和日丽'),
 line(31,31,'你拥抱热情的岛屿'),line(32,32,'你埋葬记忆的土耳其'),
 line(33,34,'你留恋电影里美丽的不真实的场景')
];
const chorus=(start,last,third='却说不出在什么场合我曾让你动心',first='却说不出你爱我的原因',second='却说不出你欣赏我哪一种表情')=>[
 line(start,start+1,first),line(start+2,start+3,second),line(start+4,start+5,third),line(start+6,start+7,last)
];
const travel={language:'zh-CN',version:'用户提供谱图 · 中文歌词',source:'user-provided',cues:[
 ...travelVerse1,...chorus(16,'说不出离开的原因'),...travelVerse2,
 ...chorus(35,'说不出旅行的意义','却说不出在什么场合我曾让你分心'),
 ...chorus(50,'说不出旅行的意义','你却说不出在什么场合我曾让你动心','你勉强说出你爱我的原因'),
 line(58,59,'勉强说出你为我寄出的每一封信'),line(60,60,'都是你离开的原因'),
 line(61,61,'你离开我'),line(62,63,'就是旅行的意义')
]};
const twinkle={language:'en',version:'Jane Taylor 公版英语原词 · 常唱首节',source:'public-domain',sourceUrl:'https://www.gutenberg.org/ebooks/77549',cues:[
 line(0,1,'Twinkle, twinkle, little star,','小星在夜空轻轻闪耀'),
 line(2,3,'How I wonder what you are!','我好奇你究竟是什么'),
 line(4,5,'Up above the world so high,','高高挂在大地的上方'),
 line(6,7,'Like a diamond in the sky.','像天空中一颗明亮的钻石'),
 line(8,9,'Twinkle, twinkle, little star,','小星在夜空轻轻闪耀'),
 line(10,11,'How I wonder what you are!','我好奇你究竟是什么')
]};
const frere={language:'fr',version:'法国传统儿歌 · 公版法语原词',source:'public-domain',sourceUrl:'https://doi.org/10.3288/book2',cues:[
 line(0,0,'Frère Jacques,','雅克弟兄'),line(1,1,'Frère Jacques,','雅克弟兄'),
 line(2,2,'Dormez-vous ?','你还在睡吗？'),line(3,3,'Dormez-vous ?','你还在睡吗？'),
 line(4,4,'Sonnez les matines !','快敲响晨祷的钟'),line(5,5,'Sonnez les matines !','快敲响晨祷的钟'),
 line(6,6,'Ding, dang, dong.','叮，当，咚'),line(7,7,'Ding, dang, dong.','叮，当，咚')
]};
const ode={language:'de',version:'Schiller 公版德语原词 · 主题首节',source:'public-domain',sourceUrl:'https://de.wikisource.org/wiki/An_die_Freude_(Schiller)',cues:[
 line(0,1,'Freude, schöner Götterfunken,','欢乐如神圣而明亮的火光'),
 line(2,3,'Tochter aus Elysium,','来自乐土的女儿'),
 line(4,5,'Wir betreten feuertrunken,','我们怀着炽热的心走来'),
 line(6,7,'Himmlische, dein Heiligtum!','走进你光明的殿堂'),
 line(8,9,'Deine Zauber binden wieder,','你的力量让人重新相连'),
 line(10,11,'Was die Mode streng geteilt;','抚平习俗造成的分隔'),
 line(12,13,'Alle Menschen werden Brüder,','让所有人彼此如兄弟'),
 line(14,15,'Wo dein sanfter Flügel weilt.','在你温柔双翼的守护下')
]};
const lyrics={'travel-is-meaningful.json':travel,'twinkle.json':twinkle,'frere-jacques.json':frere,'ode-to-joy.json':ode};
export function attachLyrics(score){const result=lyrics[score.file];if(!result)throw new Error('Missing lyrics for '+score.file);return {...score,vocalMode:'vocal',lyrics:result};}
