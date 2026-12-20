// Local, dependency-free reader for one expanded MusicXML part. All positions
// are first measured in sixteenth notes, then reduced when eighths suffice.
import { TUNINGS } from './instrument.js';
import { METERS } from './rhythms.js';
import { allocateSlots } from './composer.js';
import { validateScore } from './scores.js';

const pitchClass = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const qualities = {
  major: '',
  minor: 'm',
  dominant: '7',
  'major-seventh': 'maj7',
  'minor-seventh': 'm7',
  'suspended-fourth': 'sus4',
  'suspended-second': 'sus2',
  power: '5',
  'major-sixth': '6',
};
const children = (node, tag) => [...(node?.children ?? [])].filter((c) => c.localName === tag);
const first = (node, path) => path.split('/').reduce((n, tag) => children(n, tag)[0], node);
const field = (node, path, defaultValue = '') => first(node, path)?.textContent.trim() || defaultValue;
const desc = (node, tag) => node.getElementsByTagNameNS('*', tag);
const integer = (s, where) => {
  if (!/^[+-]?\d+$/.test(s) || !Number.isSafeInteger(Number(s))) throw new Error(where + ' 需要整数。');
  return Number(s);
};

export function openMusicXML(source, filename = '我的乐谱') {
  if (/<!ENTITY/i.test(source)) throw new Error('请使用不带实体声明的标准 MusicXML。');
  if (source.length > 8e6) throw new Error('乐谱较大，请按乐章拆分后导入。');
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  const root = doc.documentElement;
  if (root.localName !== 'score-partwise' || desc(doc, 'parsererror').length)
    throw new Error('请导出未压缩的 .musicxml 或 .xml，使用 score-partwise 格式。');
  const names = new Map(
    children(first(root, 'part-list'), 'score-part').map((n) => [
      n.getAttribute('id'),
      field(n, 'part-name'),
    ]),
  );
  const parts = children(root, 'part').map((node, i) => {
    const measures = children(node, 'measure');
    const name = names.get(node.getAttribute('id')) || '声部 ' + (i + 1);
    const time = desc(node, 'time')[0];
    const meter = time ? field(time, 'beats') + '/' + field(time, 'beat-type') : '';
    const harmony = !!desc(node, 'harmony').length;
    const lyrics = !!desc(node, 'lyric').length;
    return { node, measures, name, meter, harmony, lyrics };
  });
  if (!parts.length) throw new Error('未找到可选声部。');
  const title =
    field(root, 'work/work-title') ||
    field(root, 'movement-title') ||
    filename.replace(/\.(musicxml|xml)$/i, '');
  return { title: title.slice(0, 120), parts };
}

function chordName(node, at) {
  const kind = field(node, 'kind');
  if (!Object.hasOwn(qualities, kind) || first(node, 'degree'))
    throw new Error(at + ' 含复杂和弦。请先改编和弦，或单独导入旋律。');
  const root = (tag) => {
    const step = field(node, tag + '/' + tag + '-step');
    const alter = integer(field(node, tag + '/' + tag + '-alter', '0'), at);
    if (!Object.hasOwn(pitchClass, step) || Math.abs(alter) > 1)
      throw new Error(at + ' 无法读取和弦根音。');
    const n = step + ['b', '', '#'][1 + alter];
    return { Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb' }[n] ?? n;
  };
  return root('root') + qualities[kind] + (first(node, 'bass') ? '/' + root('bass') : '');
}

export function chooseFrets(group, previous = 0, at = '', occupied = new Set()) {
  if (group.length > 6) throw new Error(at + ' 同时发声超过六弦。');
  const variants = group.map((note) => {
    const options = [];
    TUNINGS['标准 E'].forEach((midi, i) => {
      const string = 6 - i,
        fret = note.pitch - midi;
      if (
        fret < 0 ||
        fret > 24 ||
        (note.string != null && note.string !== string) ||
        (note.fret != null && note.fret !== fret)
      )
        return;
      options.push({ string, fret });
    });
    if (!options.length)
      throw new Error(at + ' MIDI ' + note.pitch + ' 超出音域，或弦品与音高不符。请检查调弦与八度。');
    return options;
  });
  let best,
    score = Infinity;
  const used = new Set(occupied),
    selected = [];
  const search = (i, lo, hi, cost) => {
    if (cost >= score) return;
    if (i === group.length) {
      const total = cost + 6 * (hi - lo);
      if (total < score) {
        best = selected.slice();
        score = total;
      }
      return;
    }
    for (const pair of variants[i]) {
      const { string, fret } = pair;
      if (used.has(string)) continue;
      used.add(string);
      selected.push(pair);
      search(
        i + 1,
        Math.min(lo, fret),
        Math.max(hi, fret),
        cost +
          fret * 0.38 +
          Math.abs(previous - fret) * 0.35 +
          (string > 3 ? 4 : 0) +
          (fret > 6 ? 10 : 0),
      );
      selected.pop();
      used.delete(string);
    }
  };
  search(0, Infinity, -Infinity, 0);
  if (!best) throw new Error(at + ' 无法在不同琴弦上保留同时发声的音符，请先拆分声部或更改弦品。');
  return best;
}

function pitchInfo(note, octave, at) {
  const letter = field(note, 'pitch/step');
  if (!Object.hasOwn(pitchClass, letter)) throw new Error(at + ' 请使用有音高的谱表。');
  const pitch =
    12 * (integer(field(note, 'pitch/octave'), at) + 1 + octave) +
    pitchClass[letter] +
    integer(field(note, 'pitch/alter', '0'), at);
  const item = { pitch };
  const tech = desc(note, 'technical')[0];
  for (const key of ['string', 'fret']) if (first(tech, key)) item[key] = integer(field(tech, key), at);
  if (desc(note, 'accent').length || desc(note, 'strong-accent').length) item.velocity = 0.98;
  return item;
}

function readTempo(node, meter) {
  const sound = node.localName === 'sound' ? node : first(node, 'sound');
  let bpm = Number(sound?.getAttribute('tempo'));
  if (!bpm) {
    const met = first(node, 'direction-type/metronome');
    const units = { whole: 4, half: 2, quarter: 1, eighth: 0.5 };
    const beat = units[field(met, 'beat-unit')];
    if (!beat || !field(met, 'per-minute')) return;
    bpm = Number(field(met, 'per-minute')) * beat * (first(met, 'beat-unit-dot') ? 1.5 : 1);
  }
  if (bpm > 0 && Number.isFinite(bpm)) return Math.round(bpm * (meter === '6/8' ? 2 / 3 : 1));
}

// A tie sustains a single sound. A slur is a phrasing mark and keeps both attacks.
function addNote(positions, ties, note, entry, start, step, at) {
  const kinds = [...children(note, 'tie'), ...desc(note, 'tied')].map((t) => t.getAttribute('type'));
  const key = [field(note, 'staff', '1'), field(note, 'voice', '1'), entry.pitch].join('/');
  const cont = kinds.includes('continue');
  if (kinds.includes('stop') || cont) {
    const previous = ties.get(key);
    if (!previous || previous.end !== start) throw new Error(at + ' 延音线与前一个音符没有衔接。');
    for (const key of ['string', 'fret']) {
      if (previous.item[key] != null && entry[key] != null && previous.item[key] !== entry[key])
        throw new Error(at + ' 延音线两端的弦品冲突。');
      if (entry[key] != null) previous.item[key] = entry[key];
    }
    previous.item.duration += entry.duration;
    previous.end += entry.duration;
    if (!kinds.includes('start') && !cont) ties.delete(key);
    return;
  }
  if (kinds.includes('start')) {
    if (ties.has(key)) throw new Error(at + ' 重复的延音线起点。');
    ties.set(key, { item: entry, end: start + entry.duration });
  }
  if (!positions.has(step)) positions.set(step, []);
  positions.get(step).push(entry);
}

export function convertMusicXML(
  part,
  { title, pattern = 'none', bpm, opening = '', octave = 0, language = 'zh-CN' } = {},
) {
  const { node, meter, measures } = part;
  const withChords = pattern !== 'none';
  if (!Object.hasOwn(METERS, meter)) throw new Error('需要明确的 4/4、3/4 或 6/8 拍号。');
  if (!measures.length || measures.length > 256) throw new Error('每次导入 1–256 小节，请按乐章拆分。');
  if (desc(node, 'repeat').length || desc(node, 'ending').length)
    throw new Error('请先按演奏顺序展开反复和一、二房子。');
  if (desc(node, 'transpose').length) throw new Error('请先从制谱软件导出实音谱，避免重复移调。');
  const size = METERS[meter].labels.length * 2;
  const raw = [],
    ties = new Map();
  let chord = withChords ? opening.trim() : 'C',
    section = '主题',
    divisions,
    tempo,
    dense = false;
  for (const [index, measure] of measures.entries()) {
    const at = '第 ' + (index + 1) + ' 小节';
    if (measure.getAttribute('implicit') === 'yes')
      throw new Error(at + ' 存在弱起，请补齐开头的休止符。');
    const length = (value) => {
      if (!(divisions > 0)) throw new Error(at + ' 缺少 divisions。');
      const x = (integer(value, at) * 4) / divisions;
      if (!Number.isInteger(x))
        throw new Error(at + ' 含非十六分网格的拍点，请先处理三连音或更短音符。');
      if (x % 2) dense = true;
      return x;
    };
    const positions = new Map(),
      chords = new Map(),
      words = [];
    let point = 0,
      last = null,
      total = 0;
    for (const el of measure.children) {
      const tag = el.localName;
      if (tag === 'attributes') {
        if (first(el, 'divisions')) divisions = integer(field(el, 'divisions'), at);
        const t = first(el, 'time');
        if (t && meter !== field(t, 'beats') + '/' + field(t, 'beat-type'))
          throw new Error(at + ' 拍号变化，请先拆分乐谱。');
      } else if (tag === 'direction' || tag === 'sound') {
        section = field(el, 'direction-type/rehearsal', section);
        const n = readTempo(el, meter);
        if (n) {
          if (!bpm && tempo && tempo !== n)
            throw new Error(at + ' 出现变速，请拆分或在导入框里指定统一速度。');
          tempo = n;
        }
      } else if (tag === 'harmony' && withChords) {
        const step = point + length(field(el, 'offset', '0'));
        if (step < 0 || step >= size || chords.has(step)) throw new Error(at + ' 和声位置冲突。');
        chords.set(step, chordName(el, at));
      } else if (tag === 'backup' || tag === 'forward') {
        const skip = length(field(el, 'duration'));
        if (skip <= 0) throw new Error(at + ' 时间偏移无效。');
        point += skip * (tag === 'backup' ? -1 : 1);
        total = Math.max(total, point);
        last = null;
        if (point < 0) throw new Error(at + ' 时间早于小节起点。');
      } else if (tag === 'note') {
        if (first(el, 'grace')) throw new Error(at + ' 含倚音，请先给出明确时值。');
        const duration = length(field(el, 'duration'));
        if (duration <= 0) throw new Error(at + ' 音符时值无效。');
        if (!first(el, 'chord')) {
          last = point;
          point += duration;
        }
        if (last === null) throw new Error(at + ' 合拨缺少起始音符。');
        total = Math.max(total, last + duration);
        if (first(el, 'rest')) continue;
        addNote(
          positions,
          ties,
          el,
          { ...pitchInfo(el, octave, at), duration },
          index * size + last,
          last,
          at,
        );
        const word = field(el, 'lyric/text');
        if (word) words.push({ step: last, word, syllabic: field(el, 'lyric/syllabic') });
      }
    }
    if (total !== size)
      throw new Error(at + ' 需要 ' + size + ' 个十六分音符，当前时值合计 ' + total + ' 格。');
    chord = chords.get(0) ?? chord;
    chords.delete(0);
    if (!chord) throw new Error('开头未标记和弦，请填写首和弦或选择「只要旋律」。');
    const changes = [...chords].sort((a, b) => a[0] - b[0]);
    raw.push({ chord, section, changes, positions, words });
    if (changes.length) chord = changes.at(-1)[1];
  }
  if (ties.size) throw new Error('乐谱结尾有未闭合的延音线。');
  const factor = dense ? 1 : 2;
  const cues = [],
    names = [],
    busy = new Map();
  let previous = 0,
    count = 0;
  const bars = raw.map(({ chord, changes, section, positions, words }, bar) => {
    const at = '第 ' + (bar + 1) + ' 小节';
    const b = { section, chord, tab: [], ...(withChords ? { pattern } : { events: [] }) };
    names.push(chord);
    if (changes.length)
      b.changes = changes.map(([t, c]) => {
        names.push(c);
        return { step: t / factor, chord: c };
      });
    for (const [t, notes] of [...positions].sort((a, b) => a[0] - b[0])) {
      const time = bar * size + t;
      const occupied = new Set([...busy].filter(([, end]) => end > time).map(([s]) => s));
      const shape = chooseFrets(notes, previous, at, occupied);
      notes.forEach(({ duration, velocity }, i) => {
        const { string, fret } = shape[i];
        if (duration / factor > 32) throw new Error(at + ' 单音持续超过 32 格，请分开记谱。');
        b.tab.push({
          step: t / factor,
          string,
          fret,
          duration: duration / factor,
          ...(velocity ? { velocity } : {}),
        });
        busy.set(string, time + duration);
        previous = fret;
        count++;
      });
    }
    if (words.length) {
      words.sort((a, b) => a.step - b.step);
      const line = words
        .map(({ word, syllabic }, i) =>
          i === 0 || /^(zh|ja)/i.test(language) || ['middle', 'end'].includes(syllabic)
            ? word
            : ' ' + word,
        )
        .join('');
      cues.push({ bar, step: words[0].step / factor, endBar: bar, endStep: size / factor, text: line });
    }
    return b;
  });
  if (!count) throw new Error('这个声部没有可演奏的音符。请选择带旋律的声部。');
  const score = {
    format: 'air-chords-gesture-score',
    version: 1,
    title: title.trim(),
    meter,
    bpm: bpm ?? tempo ?? 72,
    bars,
    grid: dense ? 2 : 1,
    chordSlots: allocateSlots(names),
    vocalMode: cues.length ? 'vocal' : 'instrumental',
    attribution:
      '用户导入的 MusicXML · ' +
      part.name +
      '。' +
      (withChords ? '按和声添加节奏型。' : '只使用旋律，空伴奏的槽位不会发声。'),
    notes: ['按实音和标准调弦安排弦品。请核对八度、歌词与装饰音。仅保留第一段歌词和明确的重音。'],
  };
  if (cues.length)
    score.lyrics = { language, version: 'MusicXML 第一段 · 逐小节对齐', source: 'user-provided', cues };
  const result = validateScore(score);
  if (!result.valid) throw new Error(result.errors.slice(0, 3).join(' '));
  return score;
}
