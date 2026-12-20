import { addMelody, originals } from './melodies.mjs';
import fs from 'node:fs';
import { validateScore } from '../dist/scores.js';
import { attachLyrics } from './score-lyrics.mjs';
const root = new URL('../dist/songbook/', import.meta.url);
fs.mkdirSync(root, { recursive: true });
const bar = (chord, pattern, section, changes = []) => ({
  chord,
  pattern,
  section,
  ...(changes.length ? { changes } : {}),
});
const half = (chord) => [{ step: 4, chord }];
// New six-chord practice arrangement. Instrumental passages are simplified;
// this accompanies a singer and does not reproduce the recorded melody.
const travelBars = [];
const travelSection = (section, chords, pattern = 'arp-8') =>
  chords.forEach((chord) =>
    travelBars.push(
      Array.isArray(chord)
        ? bar(chord[0], pattern, section, half(chord[1]))
        : bar(chord, pattern, section),
    ),
  );
const travelVerse = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'];
const travelChorus = ['Em', 'Am', 'F', 'G', 'Em', 'Am', ['Dm', 'G'], 'C'];
travelSection('前奏 · 分解', ['C', 'C', 'F', 'F', 'Am', 'Am', 'G', 'F']);
travelSection('主歌 1 · 分解', travelVerse);
travelSection('副歌 1 · 扫弦', travelChorus, 'pop-8');
travelSection('过门 · 分解', ['F', 'Am', ['G', 'F']]);
travelSection('主歌 2 · 分解', travelVerse);
travelSection('副歌 2 · 扫弦', [...travelChorus, 'F'], 'pop-8');
travelSection('间奏 · 分解', ['C', 'C', 'F', 'Dm', 'G', 'G']);
travelSection('副歌再现 · 扫弦', travelChorus, 'pop-8');
travelSection('尾段 · 扫弦', ['Em', 'Am', ['Dm', 'G'], ['Em', 'Am'], ['Dm', 'G'], 'C'], 'pop-8');
travelSection('尾奏 · 分解', [['F', 'C'], 'Am', ['G', 'F'], 'C', 'F', ['Am', 'C'], ['G', 'F'], 'C']);
travelBars[travelBars.length - 1] = {
  chord: 'C',
  section: '尾奏 · 最后收音',
  events: [
    { step: 0, action: 'down', accent: true },
    { step: 7, action: 'cut' },
  ],
};
const samples = [
  {
    file: 'travel-is-meaningful.json',
    format: 'air-chords-gesture-score',
    version: 1,
    title: '旅行的意义 · C调手势伴奏',
    song: '旅行的意义 / 陈绮贞',
    key: 'C',
    arrangement: 'simplified-accompaniment',
    attribution:
      '陈绮贞词曲、演唱；Air Chords 新编六和弦练习伴奏。和声、节奏和器乐段均作简化，歌词按用户提供的谱图转录，不含原曲旋律转录或原录音。',
    sourceUrl: 'https://www.jita.com/doc/vblek1bave',
    meter: '4/4',
    bpm: 68,
    notes: [
      '这是72小节的C调简化练习编配，保留主歌、副歌、过门、间奏与尾段；前奏和器乐段另编，按本谱演奏，不与原版录音逐拍对齐。',
      '主歌和间奏：每小节按“拨低、拨3、拨2、拨3、拨1、拨3、拨2、拨3”分解。C/Am的低音是5弦，F/G/Em是6弦，Dm是4弦。',
      '副歌和尾段：每小节念“下、空、下上、空上、下上”。“空”不发新音，缓慢回位不发力扫弦，余音自然延续。',
      '同小节出现两个和弦时，第3拍切换；例如Dm→G用左手2→5。“6”选Am，是拇指加小指。',
      '左手数字：1=C、2=Dm、3=Em、4=F、5=G、6=Am。开始前先在一小节预备拍中准备C。',
      '先选手势模式或键盘模式，整首都保持该方式。手势的张掌挥动、对应手指轻收拨弦、全拳止音各自含义固定；键盘谱直接显示对应按键。',
      '先用40–52 BPM练换和弦，熟悉后回到68 BPM；最后一小节第1拍下扫，第4拍后半拍切音。',
      '本谱只用现有六个三和弦，省略原编曲中的转位、七和弦、借用和弦及装饰低音色彩；实际发声为C调，请在这个调上哼唱。',
      '歌曲版本参考：陈绮贞《旅行的意義》；官方发行页 https://www.team-ear.com/release_detail.php?id=262 。',
    ],
    bars: travelBars,
  },
  {
    file: 'twinkle.json',
    format: 'air-chords-gesture-score',
    version: 1,
    title: '小星星 · 四拍入门伴奏',
    song: '小星星 / Ah! vous dirai-je, maman',
    attribution: '法国传统旋律；此处为新编 C 大调简化伴奏，附公版原词及中文译意，不含旋律转录。',
    sourceUrl: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2236',
    meter: '4/4',
    bpm: 72,
    notes: [
      '可按附带的公版英语原词唱旋律，中文行是译意，双手负责伴奏。',
      '每格是半拍。下扫只在标着“下”的格子发声，“—”让余音自然延续。',
      '同一小节出现两个和弦时，第3拍换和弦；可提前半拍准备数字手势。',
    ],
    bars: [
      bar('C', 'down-4', 'A'),
      bar('F', 'down-4', 'A', half('C')),
      bar('F', 'down-4', 'A', half('C')),
      bar('G', 'down-4', 'A', half('C')),
      bar('C', 'down-4', 'B', half('F')),
      bar('C', 'down-4', 'B', half('G')),
      bar('C', 'down-4', 'B', half('F')),
      bar('C', 'down-4', 'B', half('G')),
      bar('C', 'down-4', 'A 再现'),
      bar('F', 'down-4', 'A 再现', half('C')),
      bar('F', 'down-4', 'A 再现', half('C')),
      bar('G', 'down-4', '收尾', half('C')),
    ],
  },
  {
    file: 'frere-jacques.json',
    format: 'air-chords-gesture-score',
    version: 1,
    title: '两只老虎 · 八分分解伴奏',
    song: '两只老虎 / Frère Jacques',
    attribution: '法国传统轮唱旋律；此处为新编简化伴奏，使用公版法语原词，附中文译意。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Fr%C3%A8re_Jacques',
    meter: '4/4',
    bpm: 64,
    notes: [
      '可唱附带的公版法语原词，右手弹八分分解伴奏；中文行是译意。',
      '“拨低”在 C 和弦弹第5弦，在 G 和弦弹第6弦。',
      '最后两小节：第1拍 C，第2拍 G，第3拍回到 C；先慢速练换和弦。',
    ],
    bars: [
      ...Array.from({ length: 6 }, (_, i) => bar('C', 'arp-8', i < 2 ? 'A' : i < 4 ? 'B' : 'C')),
      bar('C', 'arp-8', '收尾', [
        { step: 2, chord: 'G' },
        { step: 4, chord: 'C' },
      ]),
      bar('C', 'arp-8', '收尾', [
        { step: 2, chord: 'G' },
        { step: 4, chord: 'C' },
      ]),
    ],
  },
  {
    file: 'ode-to-joy.json',
    format: 'air-chords-gesture-score',
    version: 1,
    title: '欢乐颂 · 主题流行扫弦伴奏',
    song: '欢乐颂 / Ode to Joy',
    attribution: '贝多芬《第九交响曲》主题；此处为新编 C 大调16小节简化伴奏。',
    sourceUrl: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=528',
    meter: '4/4',
    bpm: 66,
    notes: [
      '附公版德语原词与中文译意；人声唱旋律，右手弹主题的简化扫弦伴奏。',
      '先把节奏念成“下、空、下上、空上、下上”，再开始换和弦。',
      '可先在上方选择“四拍入门”熟悉和弦，再练本谱的流行八分。',
    ],
    bars: ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'C', 'G', 'C', 'G', 'G', 'C', 'G', 'G', 'C'].map(
      (chord, i) => bar(chord, 'pop-8', i < 4 ? 'A' : i < 8 ? 'A 变化' : i < 12 ? 'B' : '收尾'),
    ),
  },
];
samples.unshift(...originals.slice(0, 1));
samples.push(...originals.slice(1));
for (const sample of samples) {
  const { file, ...score } = sample.vocalMode ? sample : addMelody(attachLyrics(sample)),
    result = validateScore(score);
  if (!result.valid) throw new Error(file + ': ' + result.errors.join(';'));
  fs.writeFileSync(new URL(file, root), JSON.stringify(score, null, 2) + '\n');
}
fs.writeFileSync(
  new URL('index.json', root),
  JSON.stringify(
    samples.map((s) => ({
      file: s.file,
      title: s.title,
      bpm: s.bpm,
      meter: s.meter,
      tab: s.bars.some((b) => b.tab?.length),
      vocalMode: s.vocalMode ?? 'vocal',
    })),
    null,
    2,
  ) + '\n',
);
console.log(`Wrote and validated ${samples.length} accompaniment scores.`);
