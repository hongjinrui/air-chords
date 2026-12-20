import { gamePlan, buildTargets } from './game-judge.js';
import {
  eventStrings,
  gestureCompatible,
  gestureFinger,
  CHORD_KEYS,
  rightInstruction,
} from './input-modes.js';
import { meterFor } from './rhythms.js';
import { barEvents } from './scores.js';
import { slotsFor } from './gestures.js';
import { tabCommand, tabMark, TECHNIQUES, position } from './instrument.js';
import { lyricsForBar } from './lyrics.js';
import { html, icon } from './ui.js';

export const hasMelody = (score) => score.bars.some((b) => b.tab?.length);
export function voicesOf(score) {
  const tab = hasMelody(score);
  const chords = score.bars.some((b) => barEvents(b, score.grid).some((e) => e.action !== 'rest'));
  return { tab, chords, preferred: tab && !chords ? 'tab' : 'chords' };
}
export const sizeOf = (score) => meterFor(score).labels.length;
export const primary = (step) => step.events.find((e) => e.action !== 'rest');
export function sessionPlan(
  score,
  {
    part = 'chords',
    level = 'score',
    start = 0,
    end = score.bars.length - 1,
    countIn = true,
    duet = true,
  } = {},
) {
  const full = gamePlan(score, {
    difficulty: level === 'easy' && part === 'chords' ? 'easy' : 'score',
    startBar: start,
  });
  const steps = full.steps.filter((s) => (s.countIn ? countIn : s.bar <= end));
  const plan = { ...full, steps };
  const lead = part === 'tab';
  const targets = lead ? [] : buildTargets(plan);
  const release = new Map();
  let lastBase = 0;
  steps.forEach((s, ordinal) => {
    // Keep the line visible only on a string whose previous note is still sounding.
    for (const [string, until] of release) if (until <= ordinal) release.delete(string);
    for (const note of s.tab ?? []) release.delete(note.string);
    s.held = [...release.keys()];
    for (const note of s.tab ?? []) release.set(note.string, ordinal + (note.duration ?? 2));
    const stopped = s.tab?.find((n) => n.fret > 0);
    if (stopped) {
      const base = position(stopped.fret).base;
      s.changeZone = base !== lastBase;
      lastBase = base;
    }
    s.raw = s.events;
    const melody = (s.tab ?? []).map((n) => ({ ...n, action: 'pluck', voice: 'tab' }));
    if (lead && melody.length)
      targets.push({
        id: targets.length,
        ordinal,
        bar: s.bar,
        localStep: s.localStep,
        action: 'pluck',
        muted: false,
        strings: melody.map((n) => n.string),
        notes: melody,
        state: 'pending',
      });
    s.own = lead ? melody : s.raw;
    s.backing = duet ? (lead ? s.raw : melody) : [];
    s.events = [...s.own, ...s.backing.map((e) => ({ ...e, partner: true }))];
  });
  return { plan, targets };
}
export function playable(targets, mode) {
  if (!targets.length) return '本段没有选中声部的音符，请换一个声部或小节。';
  for (const t of targets) {
    if (t.notes) {
      if (
        mode === 'gesture' &&
        (new Set(t.notes.map((n) => n.fret)).size > 1 || t.strings.filter((s) => s > 3).length > 1)
      )
        return '第 ' + (t.bar + 1) + ' 小节含异品或多低音合拨，手势不能同时选取。可选伴奏或分解该组音。';
    } else if (mode === 'gesture' && !gestureCompatible(t))
      return '第 ' + (t.bar + 1) + ' 小节含手势无法拨到的弦，请选入门档或改编。';
  }
  return '';
}
export function suggestedTempo(targets, bpm, division, mode) {
  let limit = bpm;
  if (mode !== 'gesture') return bpm;
  let base = position(targets[0]?.notes?.[0]?.fret ?? 0).base;
  for (let i = 1; i < targets.length; i++) {
    const a = targets[i - 1],
      b = targets[i],
      delta = b.ordinal - a.ordinal;
    const nextBase = b.notes?.[0].fret ? position(b.notes[0].fret).base : base;
    const baseChange = ((nextBase - base + 24) % 24) / 6;
    base = nextBase;
    const ms = baseChange
      ? baseChange * 700 + 340
      : a.chord !== b.chord || a.muted !== b.muted
        ? 420
        : a.action === 'pluck' || b.action === 'pluck'
          ? 345
          : 245;
    limit = Math.min(limit, Math.floor((60000 * delta) / (division * ms)));
  }
  return limit;
}
function shortFinger(s, chord) {
  return gestureFinger(s, chord)?.replace('指', '') ?? '×';
}
export function promptFor(step, score, mode, part) {
  if (!step) return '';
  if (part === 'tab') {
    const names = step.tab?.map((n) => {
      const { left, right } = tabCommand(n, mode, step.changeZone);
      return (
        left +
        ' + ' +
        right +
        ' · ' +
        n.string +
        '弦 ' +
        n.fret +
        '品' +
        (n.technique && n.technique !== 'normal' ? ' ' + TECHNIQUES[n.technique] + (n.to ?? '') : '')
      );
    });
    return names?.join(' / ') || (step.held?.length ? step.held.join('·') + ' 弦延音' : '休止');
  }
  const idx = slotsFor(score).indexOf(step.chord),
    e = primary(step);
  const left = (mode === 'gesture' ? '比 ' + (idx + 1) : CHORD_KEYS[idx]) + ' ' + step.chord;
  if (!e) return left + ' · 延音';
  const label = rightInstruction(e, mode, { chord: step.chord, short: true }).replace('Space', '空格');
  return (
    left +
    '  /  ' +
    label +
    (mode === 'keyboard'
      ? ' ' +
        { down: '下扫', up: '上扫', chuck: '拍弦', body: '敲板', cut: '止音', pluck: '拨弦' }[e.action]
      : '')
  );
}

function tabGrid(notes, mode, held = [], showZone = false) {
  const first = notes[0],
    cmd = first ? tabCommand(first, mode, showZone) : null;
  const left = (cmd) => cmd.left.replace(' 区 · ', '/').replace('比 ', '');
  const right = (cmd) => cmd.right.replace('指', '').replace('弦', '');
  const mixed = notes.some((n) => n.fret !== first.fret);
  const fingers = notes.map((n) => tabCommand(n, mode, showZone));
  return `<span class="tabStrings">${Array.from({ length: 6 }, (_, i) => {
    const note = notes.find((n) => n.string === i + 1);
    return `<span>${note ? '<b>' + tabMark(note) + '</b>' : held.includes(i + 1) ? '<i class="held"></i>' : ''}</span>`;
  }).join(
    '',
  )}</span><em>${first ? html(mixed ? fingers.map((c) => left(c) + right(c)).join('+') : left(cmd) + ' ' + fingers.map(right).join('+')) : held.length ? '延' : '休'}</em>`;
}
export function cell(step, score, mode, part, index, division) {
  const event = primary(step);
  const first = step.localStep === 0,
    beat = step.localStep % division === 0;
  const prev = score.bars[step.bar]?.changes?.some((c) => c.step === step.localStep);
  const number = slotsFor(score).indexOf(step.chord);
  const chord =
    part === 'chords' && (first || prev)
      ? `<strong>${html(step.chord)} <kbd>${mode === 'gesture' ? number + 1 : CHORD_KEYS[number]}</kbd></strong>`
      : '';
  let glyph = '',
    caption = '';
  if (event) {
    const strings = eventStrings(event, step.chord);
    glyph = {
      down: icon('down'),
      up: icon('up'),
      cut: '止',
      chuck: '×',
      body: '敲',
      pluck: strings.join('·'),
    }[event.action];
    caption =
      mode === 'gesture'
        ? (event.palmMute ? '闷' : '') +
          (event.action === 'pluck'
            ? strings.map((s) => shortFinger(s, step.chord)).join('')
            : { up: '上扫', down: '下扫', cut: '握拳', chuck: '拍弦', body: '敲板' }[event.action])
        : rightInstruction(event, mode, { chord: step.chord, short: true })
            .replace('Space', '空格')
            .replace('Shift+', '⇧')
            .replace('J+K+L', 'M');
  }
  const label = promptFor(step, score, mode, part);
  const action = `<span class="glyph ${event?.accent ? 'accent' : ''} ${event?.palmMute ? 'muted' : ''}">${glyph || '–'}</span><em>${html(caption || '')}</em>`;
  return `<span class="tick ${beat ? 'beat' : ''} ${event || part === 'tab' ? '' : 'empty'}" data-index="${index}" title="${html(label)}">
  <span class="tickTop">${chord}</span><span class="beatNum">${step.label}</span>${part === 'tab' && beat ? '<span class="continuation">1<br>2<br>3<br>4<br>5<br>6</span>' : ''}${part === 'tab' ? tabGrid(step.tab, mode, step.held, step.changeZone) : action}</span>`;
}
export function measures(score, plan, mode, part, withLyrics = false) {
  const size = sizeOf(score),
    bars = [];
  for (let i = 0; i < score.bars.length; i++) {
    const bar = score.bars[i];
    const steps = plan.steps.slice(i * size, (i + 1) * size);
    const section = bar.section ?? '';
    const lyric = withLyrics
      ? lyricsForBar(score, i)
          .map(
            (c) => `<p>${c.bar < i ? '↳ ' : ''}${html(c.text)}<small>${html(c.translation)}</small></p>`,
          )
          .join('')
      : '';
    bars.push(`<button class="measure ${size > 8 ? 'dense' : ''} ${part === 'tab' ? 'tablature' : ''}" data-bar="${i}" style="--steps:${size};--div:${plan.division};--rows:${size > 8 ? size / plan.division : 1}" aria-label="跳到第 ${i + 1} 小节 ${html(section)}">
    <span class="measureNo">${String(i + 1).padStart(2, '0')} ${html(section)}</span>
    ${part === 'tab' ? '<span class="tabLegend">1<br>2<br>3<br>4<br>5<br>6</span>' : ''}
    <span class="cells">${steps.map((s, j) => cell(s, score, mode, part, i * size + j, plan.division)).join('')}</span>${lyric}</button>`);
  }
  return bars.join('');
}
