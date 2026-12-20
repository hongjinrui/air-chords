// Each character occupies an eighth note. Dots prolong the preceding note.
// C4 to A4 stays within the first six frets for an entire camera performance.
const map = {
  g: [3, 0],
  a: [3, 2],
  b: [2, 0],
  C: [2, 1],
  D: [2, 3],
  E: [1, 0],
  F: [1, 1],
  G: [1, 3],
  A: [1, 5],
  B: [1, 7],
  H: [1, 8],
};
function phrase(text, beats = 8) {
  if (text.length !== beats) throw new Error('Unexpected phrase ' + text);
  const notes = [];
  for (const [step, key] of [...text].entries()) {
    if (key === '.') {
      if (notes.length) notes.at(-1).duration++;
      continue;
    }
    const [string, fret] = map[key];
    notes.push({
      step,
      string,
      fret,
      duration: 1,
      velocity: step === 0 ? 0.93 : step % 2 ? 0.71 : 0.83,
    });
  }
  return notes;
}
const odeA = ['E.E.F.G.', 'G.F.E.D.', 'C.C.D.E.'];
const melodies = {
  'twinkle.json': [
    'C.C.G.G.',
    'A.A.G...',
    'F.F.E.E.',
    'D.D.C...',
    'G.G.F.F.',
    'E.E.D...',
    'G.G.F.F.',
    'E.E.D...',
    'C.C.G.G.',
    'A.A.G...',
    'F.F.E.E.',
    'D.D.C...',
  ],
  'frere-jacques.json': [
    'C.D.E.C.',
    'C.D.E.C.',
    'E.F.G...',
    'E.F.G...',
    'GAGFE.C.',
    'GAGFE.C.',
    'C.g.C...',
    'C.g.C...',
  ],
  'ode-to-joy.json': [
    ...odeA,
    'E..DD...',
    ...odeA,
    'D..CC...',
    'D.D.E.C.',
    'D.EFE.C.',
    'D.EFD.C.',
    'D.g.....',
    ...odeA,
    'D..CC...',
  ],
};
export function addMelody(score) {
  const melody = melodies[score.file];
  if (!melody) return score;
  if (score.bars.length !== melody.length) throw new Error('Length mismatch');
  score.bars.forEach((b, i) => (b.tab = phrase(melody[i])));
  score.key = 'C';
  score.attribution = score.attribution.replace('不含旋律转录', '配入门单音旋律');
  score.notes.push(
    '可选旋律 TAB 练主题。数字是品位，0 为空弦。合奏时另一声部由网页演奏，关掉合奏可单独听或练自己的声部。',
  );
  return score;
}
const pick = (step, string, velocity = 0.74) => ({
  action: 'pluck',
  step,
  ...(Array.isArray(string) ? { strings: string } : { string }),
  velocity,
});
const patterns = {
  flow: [
    pick(0, 'bass', 0.96),
    pick(1, 3, 0.61),
    pick(2, 2),
    pick(3, 3, 0.54),
    pick(4, [2, 1], 0.86),
    pick(6, 3, 0.65),
  ],
  answer: [
    pick(0, 'bass', 0.92),
    pick(2, [3, 2, 1]),
    pick(4, 'bass'),
    pick(5, 3, 0.57),
    pick(6, 2),
    pick(7, 3, 0.58),
  ],
  lift: [
    { action: 'down', step: 0, accent: true },
    { action: 'chuck', step: 2 },
    { action: 'up', step: 3, velocity: 0.52 },
    { action: 'down', step: 4, velocity: 0.78 },
    { action: 'up', step: 7, velocity: 0.62 },
  ],
  hush: [
    { action: 'down', palmMute: true, step: 0, accent: true },
    { action: 'down', step: 2, palmMute: true, velocity: 0.56 },
    { action: 'down', step: 4, palmMute: true },
  ],
  tail: [
    { action: 'down', step: 0, velocity: 0.88 },
    { action: 'cut', step: 7 },
  ],
};
const moon = [
  ['C', 'E...G.A.', 'flow'],
  ['G/B', 'G...D...', 'answer'],
  ['Am7', 'C.E.A...', 'flow'],
  ['Em', 'G.E.b...', 'answer'],
  ['Fmaj7', 'A...G.E.', 'flow'],
  ['C', 'G...E.C.', 'answer'],
  ['Dm7', 'D.F.A.F.', 'flow'],
  ['G/B', 'D.......', 'hush'],
  ['Am7', 'A.A.G.E.', 'lift'],
  ['Em', 'G...D.E.', 'pop-8'],
  ['Fmaj7', 'F.E.C...', 'lift'],
  ['C', 'G...E...', 'pop-8'],
  ['Dm7', 'D.F.A...', 'answer'],
  ['G/B', 'G.F.D.b.', 'flow'],
  ['C', 'C...g...', 'flow'],
  ['C', 'C.......', 'tail'],
];
const ribbon = [
  ['Am', 'a.C.E.'],
  ['Em', 'G..Eb.'],
  ['F', 'a.C.F.'],
  ['C', 'E..C..'],
  ['Dm', 'D.F.A.'],
  ['Am', 'E..CA.'],
  ['G', 'G.F.D.'],
  ['C', 'C.....'],
  ['Am', 'A..G.E'],
  ['Em', 'G..E..'],
  ['F', 'F.E.C.'],
  ['C', 'E.....'],
  ['Dm', 'F..DA.'],
  ['G', 'G.D.b.'],
  ['C', 'C..g..'],
  ['C', 'C.....'],
];
function original(file, title, meter, bpm, data, slots, sections, fx) {
  const bars = data.map(([chord, notes, preset = 'sway-6'], i) => ({
    section: sections[Math.floor(i / 4)],
    chord,
    ...(patterns[preset] ? { events: patterns[preset] } : { pattern: preset }),
    tab: phrase(notes, meter === '4/4' ? 8 : 6),
  }));
  if (meter === '6/8') {
    for (const i of [1, 3, 6, 9, 11, 13]) bars[i].pattern = 'sway-bass';
    bars[7] = {
      ...bars[7],
      events: [pick(0, 'bass', 0.92), pick(2, [3, 2, 1]), { step: 4, action: 'body' }],
    };
    delete bars[7].pattern;
  }
  if (meter === '3/4') {
    for (const i of [2, 5, 10, 13]) {
      delete bars[i].pattern;
      bars[i].events = [
        pick(0, 'bass', 0.86),
        pick(1, 3, 0.46),
        pick(2, 2),
        pick(3, 1, 0.55),
        pick(4, [3, 2], 0.67),
      ];
    }
    for (const i of [3, 7, 11]) {
      delete bars[i].pattern;
      bars[i].events = [
        { action: 'down', step: 0, accent: true },
        { action: 'up', step: 2, velocity: 0.53 },
        { action: i === 7 ? 'body' : 'chuck', step: 4 },
      ];
    }
  }
  if (meter !== '4/4') {
    delete bars[15].pattern;
    bars[15].events = [
      { action: 'down', step: 0, velocity: 0.89 },
      { action: 'cut', step: 5 },
    ];
  }
  for (const [bar, num, technique, to] of fx) Object.assign(bars[bar].tab[num], { technique, to });
  return {
    file,
    format: 'air-chords-gesture-score',
    version: 1,
    title,
    meter,
    bpm,
    key: 'C',
    vocalMode: 'instrumental',
    chordSlots: slots,
    attribution: 'Air Chords 原创吉他二重奏，供学习、改编与演奏。',
    notes: [
      '选和弦伴奏或旋律 TAB，合奏可听另一声部。伴奏先看和弦，再看动作和实际弦号。',
      '旋律只用 0–5 品。先弹准音高，再练记号上的装饰音。示范播放完整技法，跟奏只判起始品和弦号。',
    ],
    bars,
  };
}
export const originals = [
  original(
    'sunset-letter.json',
    '晚风来信 · 指弹二重奏',
    '4/4',
    74,
    moon,
    ['C', 'Dm7', 'Em', 'Fmaj7', 'G/B', 'Am7'],
    ['前奏', '问答', '展开', '尾声'],
    [
      [0, 0, 'vibrato'],
      [1, 0, 'slide', 5],
      [2, 0, 'hammer', 3],
      [3, 0, 'pull', 0],
      [5, 0, 'vibrato'],
      [6, 0, 'slide', 5],
      [8, 0, 'bend', 6],
      [10, 0, 'pull', 0],
      [11, 0, 'vibrato'],
      [13, 3, 'hammer', 1],
      [14, 1, 'harmonic'],
      [15, 0, 'vibrato'],
    ],
  ),
  original(
    'tide.json',
    '潮汐 · 六八拍摇摆',
    '6/8',
    52,
    ribbon,
    ['C', 'Dm', 'Em', 'F', 'G', 'Am'],
    ['涨潮', '浪尖', '回旋', '退潮'],
    [
      [1, 0, 'vibrato'],
      [5, 0, 'hammer', 1],
      [7, 0, 'harmonic'],
      [9, 0, 'tap'],
      [11, 0, 'vibrato'],
      [14, 1, 'harmonic'],
    ],
  ),
  original(
    'paper-boat.json',
    '纸船 · 三拍圆舞曲',
    '3/4',
    78,
    [
      'C:E.G.C.',
      'G:D.b.g.',
      'Am:a.C.E.',
      'Em:G..E..',
      'F:F.E.C.',
      'C:G.E.C.',
      'Dm:D.F.A.',
      'G:G.....',
      'C:E..G.A',
      'G:G.D.b.',
      'Am:C.E.A.',
      'Em:G.....',
      'F:A.F.C.',
      'G:D.b.g.',
      'C:C.E.G.',
      'C:C.....',
    ].map((v) => [...v.split(':'), 'waltz-3']),
    ['C', 'Dm', 'Em', 'F', 'G', 'Am'],
    ['起舞', '转身', '变奏', '收束'],
    [
      [0, 0, 'vibrato'],
      [8, 0, 'slide', 3],
      [15, 0, 'harmonic'],
    ],
  ),
];
