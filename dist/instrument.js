// Standard tuning is low E through high E. The first array item is always string 6.
export const TUNINGS = {
  '标准 E': [40, 45, 50, 55, 59, 64],
  'Drop D': [38, 45, 50, 55, 59, 64],
  'Open G': [38, 43, 50, 55, 59, 62],
  'Open D': [38, 45, 50, 54, 57, 62],
  DADGAD: [38, 45, 50, 55, 57, 62],
  降半音: [39, 44, 49, 54, 58, 63],
};
export const TECHNIQUES = {
  normal: '自然',
  slide: '滑音',
  hammer: '击弦',
  pull: '勾弦',
  bend: '推弦',
  vibrato: '揉弦',
  harmonic: '泛音',
  tap: '点弦',
  mute: '闷音',
};
export const SYMBOLS = {
  normal: '',
  slide: '/',
  hammer: 'h',
  pull: 'p',
  bend: 'b',
  vibrato: '~',
  harmonic: '◇',
  tap: 'T',
  mute: 'PM',
};
export const MOVING = ['slide', 'hammer', 'pull', 'bend'];
export const TONES = ['钢弦木吉他', '暖调指弹', '清亮电琴', '过载电琴'];
export const BASES = [0, 6, 12, 18];
export const BASS_KEYS = { 6: 'U', 5: 'I', 4: 'O', 3: 'J', 2: 'K', 1: 'L' };
export const FRETS = ['0', 'Q', 'W', 'E', 'A', 'S', 'D'];
const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export function noteName(midi, octave = true) {
  return names[midi % 12] + (octave ? Math.floor(midi / 12) - 1 : '');
}
export function position(fret) {
  const base = fret === 0 ? 0 : Math.floor((fret - 1) / 6) * 6;
  return { base, slot: fret - base };
}
export const tabMark = (note) => {
  const tag = SYMBOLS[note.technique] || '';
  return note.fret + tag + (note.to ?? '');
};
export function tabCommand(note, mode, showZone = false) {
  const { slot, base } = position(note.fret);
  if (mode === 'gesture') {
    const finger = { 1: '无名指', 2: '中指', 3: '食指' }[note.string] ?? '拇指' + note.string + '弦';
    return {
      left: (base || (showZone && slot) ? base / 6 + 1 + ' 区 · ' : '') + (slot ? '比 ' + slot : '握拳'),
      right: finger,
    };
  }
  return {
    left: (base || (showZone && slot) ? 'Z X C V'.split(' ')[base / 6] + ' 区 · ' : '') + FRETS[slot],
    right: BASS_KEYS[note.string],
  };
}
export function validateTab(tab, size) {
  if (tab === undefined) return [];
  if (!Array.isArray(tab) || tab.length > size * 6) return ['tab 需要逐音数组，每格至多六音。'];
  const errors = [];
  let previous = -1;
  const used = new Set();
  for (const n of tab) {
    if (
      !n ||
      !Number.isInteger(n.step) ||
      n.step < 0 ||
      n.step >= size ||
      n.step < previous ||
      !Number.isInteger(n.fret) ||
      n.fret < 0 ||
      n.fret > 24 ||
      !Number.isInteger(n.string) ||
      n.string < 1 ||
      n.string > 6 ||
      used.has(n.step + '/' + n.string)
    ) {
      errors.push('TAB 按拍点升序，同格同弦只弹一个音，限 1–6 弦、0–24 品。');
      continue;
    }
    previous = n.step;
    used.add(n.step + '/' + n.string);
    const fx = n.technique === undefined ? 'normal' : n.technique;
    if (typeof fx !== 'string' || !Object.hasOwn(TECHNIQUES, fx)) errors.push('未知 TAB 技法。');
    if (
      MOVING.includes(fx)
        ? !Number.isInteger(n.to) ||
          n.to < 0 ||
          n.to > 24 ||
          n.to === n.fret ||
          (fx === 'hammer' && n.to < n.fret) ||
          (fx === 'pull' && n.to > n.fret) ||
          (fx === 'bend' && (n.to < n.fret || n.to - n.fret > 4))
        : n.to !== undefined
    )
      errors.push('请为滑、击、勾、推设置正确的目标品（推 1–4 品）。');
    if (n.duration !== undefined && (!Number.isInteger(n.duration) || n.duration < 1 || n.duration > 32))
      errors.push('延音应为 1–32 格。');
    if (n.velocity !== undefined && (!Number.isFinite(n.velocity) || n.velocity < 0.1 || n.velocity > 1))
      errors.push('力度应在 0.1–1。');
  }
  return errors;
}

// Familiar open shapes take priority over closed shapes.
const opens = {
  A: 'x02220',
  A7: 'x02020',
  Am7: 'x02010',
  Asus2: 'x02200',
  Asus4: 'x02230',
  Amaj7: 'x02120',
  B7: 'x21202',
  C7: 'x32310',
  Cmaj7: 'x32000',
  Cadd9: 'x32033',
  Csus2: 'x30013',
  Csus4: 'x33011',
  D7: 'xx0212',
  Dsus2: 'xx0230',
  Dmaj7: 'xx0222',
  Dm7: 'xx0211',
  E: '022100',
  Em7: '022030',
  Esus4: '022200',
  Emaj7: '021100',
  Fmaj7: 'xx3210',
  Gsus4: '330013',
  Gmaj7: '320002',
  'C/E': '032010',
  'C/G': '332010',
  'G/B': 'x20033',
  'D/F#': '200232',
  'Am/G': '302210',
  'F/A': 'x03211',
  'Em/B': 'x22000',
};
const families = {
  '': ['大三和弦', '022100', 'x02220'],
  m: ['小三和弦', '022000', 'x02210'],
  7: ['属七和弦', '020100', 'x02020'],
  maj7: ['大七和弦', '021100', 'x02120'],
  m7: ['小七和弦', '020000', 'x02010'],
  sus4: ['挂四和弦', '022200', 'x02230'],
  5: ['强力和弦', '022xxx', 'x022xx'],
  6: ['大六和弦', '022120', 'x02222'],
};
export function extendCatalog(list) {
  const seen = new Set(list.map((c) => c.name));
  function add(name, shape, offset, full) {
    if (seen.has(name)) return;
    seen.add(name);
    const frets = [...shape].map((x) => (x === 'x' ? -1 : Number(x) + offset));
    const notes = new Set(
      frets.flatMap((f, i) => (f < 0 ? [] : [noteName(TUNINGS['标准 E'][i] + f, false)])),
    );
    list.push({ name, full: name + ' ' + full, frets, notes: [...notes].join(' · '), mood: full });
  }
  for (const [name, s] of Object.entries(opens))
    add(
      name,
      s,
      0,
      name.includes('/')
        ? '转位和弦'
        : (families[name.slice(1)]?.[0] ?? (name.includes('sus') ? '挂留和弦' : '加音和弦')),
    );
  ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].forEach((root, i) => {
    const e = (i + 8) % 12,
      a = (i + 3) % 12;
    for (const [suffix, [full, low, middle]] of Object.entries(families))
      add(root + suffix, e <= a ? low : middle, Math.min(a, e), full);
  });
}
