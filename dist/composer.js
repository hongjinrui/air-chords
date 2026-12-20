import { CHORDS, DEFAULT_SLOTS } from './gestures.js';
import { PATTERNS, METERS } from './rhythms.js';
import { validateScore } from './scores.js';

export function parseNote(token, step) {
  const match = /^([1-6])\/(\d{1,2})(?:(sl|h|p|b)(\d{1,2})|(~|T|H|M))?$/.exec(token);
  if (!match) throw new Error('未知旋律记号 ' + token + '。例：1/3 表示一弦三品。');
  const [, string, fret, move, to, fx] = match;
  const technique = {
    sl: 'slide',
    h: 'hammer',
    p: 'pull',
    b: 'bend',
    '~': 'vibrato',
    T: 'tap',
    H: 'harmonic',
    M: 'mute',
  }[move ?? fx];
  return {
    step,
    string: Number(string),
    fret: Number(fret),
    duration: 1,
    ...(technique ? { technique } : {}),
    ...(move ? { to: Number(to) } : {}),
  };
}
const groups = (s) =>
  s
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((b) => b.trim());
export function allocateSlots(names) {
  const unique = [...new Set(names)];
  if (unique.length > 6)
    throw new Error('全曲使用了 ' + unique.length + ' 个和弦，请先安排到六个固定手势内。');
  const slots = [...DEFAULT_SLOTS];
  for (const name of unique) {
    if (!CHORDS.some((shape) => shape.name === name))
      throw new Error('找不到和弦 ' + name + '，请用「编辑和弦」中列出的名称。');
    if (!slots.includes(name)) slots[slots.findIndex((x) => !unique.includes(x))] = name;
  }
  return slots;
}
export function arrange({ title, bpm, pattern, chords, tab = '', lyrics = '', section = '主题' }) {
  const preset = PATTERNS.find((p) => p.id === pattern);
  if (!preset) throw new Error('请选择节奏型。');
  const meter = preset.meter,
    size = METERS[meter].labels.length;
  const names = [],
    bars = groups(chords).map((g, i) => {
      if (!g) throw new Error('第 ' + (i + 1) + ' 小节缺少和弦。');
      const split = g.split(/\s+/);
      if (size % split.length !== 0) throw new Error('第 ' + (i + 1) + ' 小节和弦数不能等分拍点。');
      names.push(...split);
      const changes = split
        .slice(1)
        .map((chord, j) => ({ step: ((j + 1) * size) / split.length, chord }));
      return { section, chord: split[0], pattern, ...(changes.length ? { changes } : {}) };
    });
  const chordSlots = allocateSlots(names);
  if (tab.trim()) {
    const lines = groups(tab);
    if (lines.length !== bars.length) throw new Error('旋律和和弦的小节数应相同，空小节写 - 。');
    lines.forEach((line, i) => {
      const notes = [];
      bars[i].tab = notes;
      if (line === '-') return;
      const tokens = line.split(/\s+/);
      if (tokens.length !== size)
        throw new Error('第 ' + (i + 1) + ' 小节需 ' + size + ' 格，延音写 -，休止写 . 。');
      for (const [j, t] of tokens.entries()) {
        if (t === '-') {
          for (const n of notes) if (n.step + n.duration === j) n.duration++;
          continue;
        }
        if (t !== '.') notes.push(...t.split('+').map((n) => parseNote(n, j)));
      }
    });
  }
  const score = {
    title: title.trim(),
    format: 'air-chords-gesture-score',
    version: 1,
    vocalMode: lyrics.trim() ? 'vocal' : 'instrumental',
    bpm,
    meter,
    chordSlots,
    bars,
    attribution: '用户输入和声与谱例，按选定节奏型编配。',
  };
  if (lyrics.trim()) {
    const lines = groups(lyrics);
    if (lines.length !== bars.length) throw new Error('歌词每小节一栏，器乐小节写 - 。');
    const cues = lines.flatMap((text, bar) =>
      text && text !== '-' ? [{ bar, step: 0, endBar: bar, endStep: size, text }] : [],
    );
    score.lyrics = {
      language: 'zh-CN',
      source: 'user-provided',
      version: '用户输入 · 按小节对齐',
      cues,
    };
  }
  const result = validateScore(score);
  if (!result.valid) throw new Error(result.errors.slice(0, 3).join(' '));
  return score;
}
