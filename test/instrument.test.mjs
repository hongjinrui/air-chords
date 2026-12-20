import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { CHORDS, slotsFor } from '../dist/gestures.js';
import { METERS, meterFor } from '../dist/rhythms.js';
import { validateScore, scorePlan } from '../dist/scores.js';
import { arrange } from '../dist/composer.js';
import { playable, sessionPlan, suggestedTempo, measures } from '../dist/chart.js';
import { RhythmJudge } from '../dist/game-judge.js';
import { lyricAt, lyricsForBar } from '../dist/lyrics.js';
import { encodeWave } from '../dist/take.js';
import { AutoHandSetup } from '../dist/hand-setup.js';
import { position, tabCommand } from '../dist/instrument.js';
import { Guitar } from '../dist/music.js';
import { chooseFrets } from '../dist/musicxml.js';
import { Studio } from '../dist/studio.js';
import { voicesOf } from '../dist/chart.js';
import { HandPerformance } from '../dist/hand-performance.js';

const scripts = 'skills/air-chords-score/scripts/';
const python = (name, args, stdin) =>
  spawnSync('python', ['-X', 'utf8', scripts + name, ...args], { input: stdin, encoding: 'utf8' });
const sample = () =>
  arrange({
    title: '小品',
    pattern: 'arp-8',
    chords: 'C | F G',
    tab: '2/1 - 1/0 - 1/3~ - 1/5 - | 2/3sl5 - - - 1/0h1 - - -',
    bpm: 74,
    lyrics: '迎面吹来 | 一阵晚风',
  });
const validPython = (s, extra = []) => python('validate_score.py', ['-', ...extra], JSON.stringify(s));
const read = (file) => JSON.parse(fs.readFileSync(new URL('../dist/' + file, import.meta.url)));
test('every chord is a unique real voicing with the correct harmonic intervals', () => {
  const roots = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const qualities = {
    '': [0, 4, 7],
    m: [0, 3, 7],
    m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11],
    7: [0, 4, 7, 10],
    6: [0, 4, 7, 9],
    5: [0, 7],
    sus4: [0, 5, 7],
    sus2: [0, 2, 7],
    add9: [0, 2, 4, 7],
  };
  assert.equal(new Set(CHORDS.map((c) => c.name)).size, CHORDS.length);
  assert.ok(CHORDS.length >= 100);
  for (const { name, frets } of CHORDS) {
    const [, letter, sign, q] = /^([A-G])([#b]?)([^/]*)/.exec(name);
    const root = roots[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
    const classes = new Set(
      frets.flatMap((v, i) => (v === -1 ? [] : [([40, 45, 50, 55, 59, 64][i] + v - root) % 12])),
    );
    assert.equal(frets.length, 6);
    assert.ok(frets[5] >= 0 || q === '5');
    // Open C7 intentionally omits its fifth. Am/G adds the minor seventh in the bass.
    const expected = name === 'C7' ? [0, 4, 10] : name === 'Am/G' ? [0, 3, 7, 10] : qualities[q];
    assert.deepEqual(classes, new Set(expected), name);
  }
});
test('all six-string TAB positions round-trip and switch zones only at fret boundaries', () => {
  for (let fret = 0; fret <= 24; fret++)
    for (let string = 1; string <= 6; string++) {
      const { base, slot } = position(fret);
      assert.equal(fret, base + slot);
      assert.ok(slot >= 0 && slot <= 6);
      assert.equal(tabCommand({ fret, string }, 'keyboard').right, 'UIOJKL'[6 - string]);
      assert.match(tabCommand({ fret, string }, 'gesture').right, /指/);
    }
});
test('all distributed solo and duet parts remain independently playable in both modes', () => {
  let count = 0;
  for (const { file } of read('songbook/index.json')) {
    const score = read('songbook/' + file);
    assert.equal(validPython(score, ['--playable']).status, 0, file);
    if (!score.bars.some((b) => b.tab?.length)) continue;
    count++;
    for (const part of ['chords', 'tab']) {
      const { plan, targets } = sessionPlan(score, { part, countIn: false, duet: true });
      assert.ok(plan.steps.some((x) => x.own.length && x.backing.length));
      for (const mode of ['gesture', 'keyboard']) assert.equal(playable(targets, mode), '');
      const j = new RhythmJudge(targets);
      for (const t of targets) {
        const result = j.hit(t.ordinal, {
          action: t.action,
          chord: t.chord,
          strings: t.strings,
          sourceValid: true,
          muted: t.muted,
          fret: t.notes?.[0]?.fret,
        });
        assert.equal(result.kind, 'hit', file);
      }
      assert.equal(j.stats.accuracy, 100);
      assert.equal(j.stats.hits, targets.length);
      assert.ok(sessionPlan(score, { part, duet: false }).plan.steps.every((s) => !s.backing.length));
    }
  }
  assert.ok(count >= 6);
});
test('duet accompaniment cannot grant credit for missed or wrong frets, including a grouped pluck', () => {
  const s = sample();
  s.bars[0].tab = [
    { step: 0, string: 1, fret: 3 },
    { step: 0, string: 2, fret: 3 },
  ];
  const { targets } = sessionPlan(s, { part: 'tab' });
  const n = targets[0].ordinal;
  const key = { action: 'pluck', fret: 3, string: 1 };
  let j = new RhythmJudge(targets);
  j.advance(n + 1);
  assert.equal(j.stats.hits, 0);
  assert.equal(j.stats.misses, 1);
  j = new RhythmJudge(targets);
  assert.equal(j.hit(n, { ...key, fret: 2 }).kind, 'bad');
  j = new RhythmJudge(targets);
  assert.equal(j.hit(n, key).kind, 'partial');
  assert.equal(j.hit(n + 0.2, { ...key, string: 2 }).kind, 'hit');
  assert.equal(j.stats.hits, 1);
  s.bars[0].tab[1].fret = 4;
  assert.match(playable(sessionPlan(s, { part: 'tab' }).targets, 'gesture'), /异品/);
  assert.equal(validPython(s, ['--playable']).status, 1);
});
test('double grid preserves time, half-bar changes, exact lyrics and pattern alignment', () => {
  const s = sample();
  s.grid = 2;
  s.bars[1].changes[0].step = 8;
  s.lyrics.cues[0].endStep = 16;
  s.lyrics.cues[1].endStep = 16;
  const p = scorePlan(s);
  assert.equal(p.division, 4);
  assert.equal(p.steps.length, 32);
  assert.equal(p.steps[24].chord, 'G');
  assert.equal(p.steps[1].events.length, 0);
  assert.equal(p.steps[2].events[0].string, 3);
  assert.equal(lyricAt(s, 15.8).index, 0);
  assert.equal(lyricAt(s, 16).index, 1);
  assert.equal(lyricAt(s, 32), null);
  assert.equal(lyricsForBar(s, 1).length, 1);
  assert.equal(validPython(s).status, 0);
  for (const meter in METERS)
    assert.equal(meterFor({ meter, grid: 2 }).labels.length, METERS[meter].labels.length * 2);
});
test('TAB and velocity constraints agree in the two loaders, including malformed JSON shapes', () => {
  for (const mutation of [
    (s) => (s.grid = 3),
    (s) => (s.bars[0].tab = null),
    (s) => (s.bars[0].tab[0].to = 2),
    (s) => (s.bars[1].tab[0].technique = 'pull'),
    (s) => (s.bars[0].tab[0].string = 7),
    (s) => (s.bars[0].tab[0].fret = 25),
    (s) => (s.bars[0].tab[0].duration = 0),
    (s) => s.bars[0].tab.push(s.bars[0].tab[0]),
    (s) => (s.bars[0].tab[0].technique = ['bend']),
    (s) => (s.bars[0].tab[0].velocity = 1.1),
    (s) => (s.bars[0].events = [{ step: 0, action: 'up', velocity: 0 }]),
    (s) => (s.bars[0].events = [{ step: 0, action: 'pluck', string: 1, spread: 'xxx' }]),
    (s) => (s.bars[0].events = [{ step: 0, action: 'down', string: 1 }]),
    (s) => (s.bars[0].chord = { toString: null }),
  ]) {
    const s = sample();
    mutation(s);
    assert.equal(validateScore(s).valid, false, String(mutation));
    const py = validPython(s);
    assert.equal(py.status, 1, String(mutation));
    assert.doesNotMatch(py.stderr, /Traceback/);
  }
});
test('compact conversion, score escaping and density feedback', () => {
  const s = arrange({
    title: '<img src=x>',
    bpm: 116,
    chords: 'Dm7 | G/B C',
    pattern: 'arp-8',
    tab: '1/0 1/1 1/3 - 2/1 - - - | -',
  });
  assert.ok(slotsFor(s).includes('G/B'));
  assert.equal(s.bars[1].changes[0].step, 4);
  s.bars[0].section = '"><img src=x>';
  const { plan, targets } = sessionPlan(s, { part: 'tab', countIn: false });
  assert.ok(suggestedTempo(targets, s.bpm, plan.division, 'gesture') < 116);
  assert.doesNotMatch(measures(s, plan, 'keyboard', 'tab', true), /<img/);
  assert.throws(() => arrange({ title: 'bad', chords: 'C | X', pattern: 'arp-8', bpm: 78 }), /找不到/);
  assert.throws(
    () => arrange({ title: 'bad', chords: 'C Dm Em F G Am D', pattern: 'arp-8', bpm: 78 }),
    /均分|等分/,
  );
});
test('calibration must start with a folded thumb and reset a stale partial hold', () => {
  const left = { valid: true, thumbMetric: 0.8, longScores: [1, 1, 1, 1] },
    right = { ...left, longOpen: 4, openness: 1 };
  const state = { left, right },
    setup = new AutoHandSetup();
  for (let t = 0; t < 950; t += 40) setup.update(state, t);
  assert.equal(setup.step, 0);
  assert.equal(setup.stages[0].length, 0);
  left.thumbMetric = -0.2;
  for (let t = 1000; t < 1600; t += 40) setup.update(state, t);
  setup.update(state, 2100);
  assert.equal(setup.stages[0].length, 1);
});
test('an upward thumb-out hit produces one body tap, never a pluck or chuck', () => {
  const h = new HandPerformance(),
    hits = [];
  for (let i = 0; i < 23; i++) {
    const closed = i >= 10,
      right = {
        valid: true,
        thumbMetric: 0.86,
        palm: { x: 0.5, y: 0.6 - 0.027 * Math.max(0, i - 17) },
        longScores: Array(4).fill(closed ? 0 : 1),
        imageSpan: 0.2,
      };
    const e = h.update({ right }, i * 32, { mode: 'unified' });
    if (e.action) hits.push(e.action);
  }
  assert.deepEqual(hits, ['body']);
});
test('real-time expression only detunes active manual strings and stays bounded', () => {
  const g = new Guitar(),
    events = [];
  for (const [group, string, start] of [
    ['manual', 1, 0],
    ['partner', 1, 0],
    ['manual', 2, 1],
    ['manual', null, 0],
  ])
    g.voices.add({
      start,
      stop: 2,
      string,
      group,
      source: { detune: { setTargetAtTime: (...e) => events.push(e) } },
    });
  g.express(500, 0.2);
  assert.deepEqual(events, [[300, 0.2, 0.017]]);
});
test('WAV export includes the stereo PCM header and clamps full scale', async () => {
  const clip = encodeWave({
    length: 2,
    sampleRate: 44100,
    numberOfChannels: 2,
    getChannelData: (i) => (i ? [0.5, -0.5] : [2, -2]),
  });
  const data = Buffer.from(await clip.arrayBuffer());
  assert.equal(data.length, 52);
  assert.equal(data.toString('ascii', 0, 4), 'RIFF');
  assert.equal(data.readUInt32LE(24), 44100);
  assert.equal(data.readInt16LE(44), 32767);
  assert.equal(data.readInt16LE(48), -32768);
});
test('compact text and MusicXML can generate independently readable matching sheets', () => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'ac-fixture-'));
  const input = join(dir, 'score.txt'),
    output = join(dir, 'score.json');
  try {
    fs.writeFileSync(input, '[第一段]\nC | F G\n@tab 1/3~ - 1/1 - 1/0 - - - | -\n@lyrics 风起 | 雨落');
    let run = python('convert_score.py', [input, '--title', '测试', '--output', output]);
    assert.equal(run.status, 0, run.stderr);
    let score = JSON.parse(fs.readFileSync(output));
    assert.equal(score.bars[0].tab[0].technique, 'vibrato');
    assert.equal(score.lyrics.cues.length, 2);
    assert.equal(validateScore(score).valid, true);
    const xml =
      '<score-partwise><part><measure><attributes><divisions>4</divisions><time><beats>3</beats><beat-type>4</beat-type></time></attributes><harmony><root><root-step>C</root-step></root><kind>major</kind></harmony><note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration></note><note><pitch><step>F</step><octave>4</octave></pitch><duration>11</duration></note></measure></part></score-partwise>';
    fs.writeFileSync(input, xml);
    const args = [input, '--title', '三拍', '--instrumental', '--output', output];
    assert.equal(python('convert_score.py', args).status, 1);
    run = python('convert_score.py', [...args, '--grid', '2']);
    assert.equal(run.status, 0, run.stderr);
    score = JSON.parse(fs.readFileSync(output));
    assert.equal(score.meter, '3/4');
    assert.equal(score.bars[0].tab[1].step, 1);
    assert.equal(score.bars[0].tab[1].duration, 11);
    assert.equal(validateScore(score).valid, true);
    for (const mode of ['gesture', 'keyboard']) {
      const sheet = join(dir, mode + '.html');
      run = python('render_score.py', [output, '--mode', mode, '--output', sheet]);
      assert.equal(run.status, 0, run.stderr);
      const page = fs.readFileSync(sheet, 'utf8');
      assert.equal(page.match(/class="row"/g).length, 3);
      const json = page.match(/application\/json;base64,([^"]+)/)[1];
      assert.deepEqual(JSON.parse(Buffer.from(json, 'base64')), score);
    }
  } finally {
    for (const name of ['score.txt', 'score.json', 'gesture.html', 'keyboard.html']) {
      const f = join(dir, name);
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    fs.rmdirSync(dir);
  }
});

test('rhythm scheduling sees the new chord at rescheduling time', () => {
  const s = {
    inputMode: 'keyboard',
    solo: false,
    mode: 'rhythm',
    selected: 0,
    sourceAllowed: () => true,
    chordSlots: ['C', 'Dm', 'Em', 'F', 'G', 'Am'],
    refresh() {},
    get chord() {
      return CHORDS[this.selected];
    },
  };
  const scheduled = [];
  s.conductor = { transport: { reschedule: () => scheduled.push(s.chord.name) } };
  for (const slot of [0, 1, 1, 5, 0]) Studio.prototype.select.call(s, slot, 'keyboard');
  assert.deepEqual(scheduled, ['Dm', 'Am', 'C']);
});
test('TAB-only files open on melody and quiet rests do not create an accompaniment', () => {
  const s = sample();
  for (const bar of s.bars) {
    bar.events = [{ step: 0, action: 'rest' }];
    delete bar.pattern;
  }
  assert.deepEqual(voicesOf(s), { tab: true, chords: false, preferred: 'tab' });
  s.bars[0].events = [{ step: 0, action: 'body' }];
  assert.deepEqual(voicesOf(s), { tab: true, chords: true, preferred: 'chords' });
  s.chordSlots = null;
  assert.equal(validateScore(s).valid, false);
  assert.equal(validPython(s).status, 1);
});
test('MusicXML respects explicit tab, tuning, distinct strings, and notes still ringing', () => {
  assert.deepEqual(chooseFrets([{ pitch: 64 }]), [{ string: 1, fret: 0 }]);
  assert.deepEqual(chooseFrets([{ pitch: 64 }], 0, '', new Set([1])), [{ string: 2, fret: 5 }]);
  assert.deepEqual(chooseFrets([{ pitch: 64, string: 3 }]), [{ string: 3, fret: 9 }]);
  assert.deepEqual(chooseFrets([{ pitch: 59 }, { pitch: 64 }]), [
    { string: 2, fret: 0 },
    { string: 1, fret: 0 },
  ]);
  assert.throws(() => chooseFrets([{ pitch: 65, string: 1, fret: 2 }]), /音高/);
  assert.throws(
    () =>
      chooseFrets([
        { pitch: 64, string: 1 },
        { pitch: 67, string: 1 },
      ]),
    /琴弦/,
  );
  assert.throws(() => chooseFrets([{ pitch: 39 }]), /音域/);
});
test('ties in a 6/8 MusicXML part sustain across the barline and keep the exact dotted beat', () => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'ac-legato-'));
  const input = join(dir, 'song.musicxml'),
    output = join(dir, 'song.json');
  const args = [input, '--output', output, '--instrumental', '--title', '连线练习', '--pattern', 'none'];
  const xml =
    '<score-partwise><part><measure><attributes><divisions>4</divisions><time><beats>6</beats><beat-type>8</beat-type></time></attributes><direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>52</per-minute></metronome></direction-type></direction><note><pitch><step>E</step><octave>4</octave></pitch><duration>12</duration><tie type="start"/></note></measure><measure><note><pitch><step>E</step><octave>4</octave></pitch><duration>6</duration><tie type="stop"/></note><note><pitch><step>G</step><octave>4</octave></pitch><duration>6</duration></note></measure></part></score-partwise>';
  try {
    fs.writeFileSync(input, xml);
    const run = python('convert_score.py', args);
    assert.equal(run.status, 0, run.stderr);
    const s = JSON.parse(fs.readFileSync(output));
    assert.equal(s.bpm, 52);
    assert.equal(s.bars[0].tab[0].duration, 9);
    assert.equal(voicesOf(s).preferred, 'tab');
    assert.equal(s.bars[1].tab.length, 1);
    assert.equal(s.bars[1].tab[0].step, 3);
    assert.equal(validateScore(s).valid, true);
    assert.equal(sessionPlan(s, { part: 'tab' }).targets.length, 2);
    fs.writeFileSync(input, xml.replace('type="stop"', 'type="start"'));
    assert.equal(python('convert_score.py', args).status, 1);
  } finally {
    for (const f of [input, output]) if (fs.existsSync(f)) fs.unlinkSync(f);
    fs.rmdirSync(dir);
  }
});

test('held notes, rests and open strings keep the actual guitar position', () => {
  const score = arrange({
    title: '换区练习',
    pattern: 'down-4',
    chords: 'C',
    tab: '1/7 - 2/0 . 1/9 . 1/2 -',
    bpm: 66,
  });
  const { plan, targets } = sessionPlan(score, { part: 'tab', countIn: false });
  const back = plan.steps[6];
  assert.equal(back.changeZone, true);
  assert.deepEqual(plan.steps[1].held, [1]);
  assert.deepEqual(plan.steps[3].held, []);
  assert.equal(plan.steps[4].changeZone, false);
  assert.equal(suggestedTempo(targets.slice(0, 3), score.bpm, 2, 'gesture'), 66);
  assert.ok(suggestedTempo(targets, score.bpm, 2, 'gesture') < 40);
  const view = measures(score, plan, 'keyboard', 'tab');
  assert.match(view, /Z 区/);
  assert.match(view, /休止/);
  assert.match(view, /弦延音/);
});

test('a live slide reuses the last ringing voice, ignores the partner and never scores a pluck', () => {
  const g = new Guitar(),
    changes = [];
  g.ctx = { currentTime: 0.1 };
  for (const [group, string, fret, start] of [
    ['manual', 1, 0, 0],
    ['manual', 1, 3, 0.08],
    ['manual', 2, 1, 0.09],
    ['partner', 1, 5, 0.09],
  ]) {
    const pitch = {
      cancelAndHoldAtTime() {},
      setTargetAtTime: (c, t) => changes.push([group, string, fret, c, t]),
    };
    g.voices.add({ group, string, fret, start, stop: 1, source: { detune: pitch } });
  }
  assert.equal(g.glide(1, 7), true);
  assert.equal(g.glide(1, 2, 0.24), true);
  assert.equal(g.glide(1, 25), false);
  assert.equal(g.glide(1, 0, 1.5), false);
  assert.deepEqual(changes, [
    ['manual', 1, 3, 400, 0.1],
    ['manual', 1, 3, -100, 0.24],
  ]);
  assert.equal(g.voices.size, 4);
});
