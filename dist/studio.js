import { CHORDS, DEFAULT_SLOTS, chordIndex, slotsFor, soundingChord } from './gestures.js';
import { CHORD_KEYS, keyboardCommand, eventStrings } from './input-modes.js';
import { TUNINGS, TONES, TECHNIQUES, FRETS, MOVING, position, noteName } from './instrument.js';
import { Guitar, bassString, playableStrings } from './music.js';
import { validateScore } from './scores.js';
import { Neck } from './neck.js';
import { Camera } from './camera.js';
import { Conductor } from './conductor.js';
import { handIcon } from './hands.js';
import { jsonAsset } from './assets.js';
import { $, visible, pressed, toast, text, icon, read, store, options, cover, clamp } from './ui.js';

export class Studio {
  constructor() {
    this.guitar = new Guitar();
    this.mode = 'idle';
    this.inputMode = 'keyboard';
    this.chordSlots = [...DEFAULT_SLOTS];
    this.selected = 0;
    this.solo = false;
    this.soloBass = 5;
    this.fret = 0;
    this.lastString = 1;
    this.base = 0;
    this.bpm = 72;
    this.request = 0;
    this.tuning = '标准 E';
    this.handMuted = false;
    this.shifts = new Set();
    this.swapped = !!read('swap', false);
    this.latency = clamp(Number(read('latency', 80)) || 0, 0, 300);
    this.sensitivity = read('sensitivity', 'standard');
    this.library = [];
    const local = read('imports', []);
    this.imports = Array.isArray(local) ? local.filter((e) => validateScore(e).valid) : [];
    this.conductor = new Conductor(this);
    this.neck = new Neck({
      express: (cents) => this.express(cents),
      pick: (string, fret, prev) => this.pick(string, fret, prev),
      strum: (action, velocity) => this.perform({ action, velocity }, 'keyboard'),
    });
    this.camera = new Camera(this);
    $('tone').innerHTML = options(TONES.map((v, i) => [i, v]));
    $('base').innerHTML = options([0, 6, 12, 18].map((v) => [v, `${v + 1}–${v + 6} 品`]));
    $('technique').innerHTML = options([
      ...Object.entries(TECHNIQUES),
      ['express', '实时推揉'],
      ['legato', '实时滑奏'],
    ]);
    this.resetIntervals();
    this.volume(read('volume', 60));
    this.guitar.setRoom(read('room', 0.085));
    $('meter').innerHTML = '<i></i>'.repeat(10);
    this.setInput('keyboard');
    this.conductor.buttons();
  }
  get chord() {
    return CHORDS[this.selected];
  }
  get bass() {
    return this.solo ? this.soloBass : bassString(this.selected);
  }
  get activeSlot() {
    return this.solo
      ? this.fret === 0
        ? -1
        : this.fret - this.base - 1
      : this.chordSlots.indexOf(this.chord.name);
  }
  get locked() {
    return this.mode !== 'idle' || !!this.rehearsal?.active || !!this.rehearsal?.starting;
  }
  get muted() {
    return this.inputMode === 'gesture' ? this.handMuted : this.shifts.size > 0 || !!this.latch;
  }
  get demonstrating() {
    return this.mode === 'demo';
  }
  sourceAllowed(source, { control = false } = {}) {
    const h = this.handState;
    return (
      source === this.inputMode &&
      (source !== 'gesture' ||
        (!!h?.calibrated &&
          (control ||
            (h.performanceValid &&
              h.selectionReady &&
              Math.abs((this.guitar.ctx?.currentTime ?? 0) - h.time) < 0.3))))
    );
  }
  mapHands(value) {
    return this.inputMode === 'gesture' && this.swapped
      ? value.replace(/左手|右手/g, (s) => (s === '左手' ? '右手' : '左手'))
      : value;
  }
  lockUI() {
    for (const id of [
      'swap',
      'slots',
      'tune',
      'rhythm',
      'soloMode',
      'chordMode',
      'tone',
      'startCamera',
      'retry',
      'course',
      'library',
      'convert',
      'record',
    ])
      $(id).disabled = this.locked;
    if (this.mode === 'rhythm') $('rhythm').disabled = false;
    if (this.take?.active) $('record').disabled = false;
    if (this.camera.busy) $('startCamera').disabled = true;
    $('work').classList.toggle('demo', this.demonstrating);
    document.body.classList.toggle('performing', this.conductor.active);
    $('rhythm').querySelector('span').textContent = this.mode === 'rhythm' ? '停止节奏' : '节奏型';
    pressed('rhythm', this.mode === 'rhythm');
  }
  setInput(mode) {
    if (this.locked) return;
    this.inputMode = mode;
    this.soloBass = 5;
    this.shifts.clear();
    this.latch = false;
    this.endLesson();
    this.guitar.damp();
    const keys = mode === 'keyboard';
    visible('shortcuts', keys);
    visible('allKeys', keys);
    document.body.classList.toggle('gesture', !keys);
    clearTimeout(this.fade);
    $('meter').classList.remove('lit');
    text('actionText', keys ? '点击琴弦拨奏 · 划过琴弦扫奏' : '手势演奏');
    text('status', keys ? '键盘与触控已就绪' : '手势模式 · 本机识别');
    this.padKey = '';
    this.refresh();
    this.conductor.render();
  }
  setTuning(tuning) {
    this.guitar.damp();
    this.tuning = tuning;
    this.guitar.tuning = [...TUNINGS[tuning]];
    this.refresh();
  }
  volume(n) {
    n = clamp(Number(n) || 0, 0, 100);
    this.guitar.setVolume(n / 100);
    $('volume').value = n;
    $('volume').style.setProperty('--pct', n + '%');
    $('volumeToggle').innerHTML = icon(n ? 'volume' : 'silent');
    $('volumeToggle').title = n ? '静音' : '恢复音量';
    $('volumeToggle').setAttribute('aria-label', $('volumeToggle').title);
    if (n) this.previousVolume = n;
    store('volume', n);
  }
  resetIntervals() {
    const t = $('technique').value;
    visible('intervalField', MOVING.includes(t));
    const range =
      t === 'pull'
        ? [-1, -2, -3, -4]
        : t === 'slide'
          ? [1, 2, 3, 4, 5, 7, 12, -1, -2, -3, -4, -5, -7, -12]
          : [1, 2, 3, 4];
    $('interval').innerHTML = options(
      range.map((n) => [n, (n > 0 ? '+' : '') + n + '品']),
      range[1],
    );
  }
  setSolo(on) {
    if (this.solo === on || this.locked) return;
    this.solo = on;
    this.guitar.damp();
    this.camera.controller.syncChord(-1);
    this.camera.lastSlot = null;
    this.handState = null;
    this.padKey = '';
    this.refresh();
  }
  setBase(base, gesture = false) {
    if (this.inputMode === 'gesture' && !gesture && this.locked) {
      $('base').value = this.base;
      return;
    }
    const n = clamp(base, 0, 18);
    this.fret = this.fret === 0 ? 0 : n + this.fret - this.base;
    this.base = n;
    this.refresh();
  }
  displayFret(note) {
    this.lastString = note.string;
    this.fret = note.fret;
    if (this.fret) this.base = position(this.fret).base;
    this.refresh();
  }
  displayChord(name) {
    this.selected = chordIndex(name);
    this.refresh();
  }
  select(slot, source) {
    if (!this.sourceAllowed(source, { control: true }) || this.demonstrating || (!this.solo && slot < 0))
      return;
    if (this.solo) {
      const before = this.fret;
      this.fret = slot < 0 ? 0 : this.base + slot + 1;
      if (before !== this.fret && $('technique').value === 'legato')
        this.glide(this.lastString, this.fret);
    } else {
      const idx = chordIndex(this.chordSlots[slot]);
      if (idx < 0) return;
      const changed = idx !== this.selected;
      this.selected = idx;
      if (changed && this.mode === 'rhythm') this.conductor.transport.reschedule();
    }
    this.refresh();
    this.lesson?.accept({ action: 'select', slot, chord: this.chord.name, fret: this.fret });
  }
  refresh() {
    const keys = this.inputMode === 'keyboard',
      solo = this.solo,
      g = this.guitar,
      c = this.chord;
    const shift = g.transpose;
    const selectedPitch = g.tuning[6 - this.lastString] + this.fret + shift;
    const name = solo ? noteName(selectedPitch) : c.name;
    text('tuneText', this.tuning + (shift ? (shift > 0 ? ' +' : ' ') + shift : ''));
    text('chordName', name);
    $('chordName').classList.toggle('long', name.length > 3);
    text(
      'chordType',
      solo ? this.lastString + ' 弦 · ' + this.fret + ' 品' : c.full.slice(c.name.length).trim(),
    );
    const notes = [
      ...new Set(c.frets.flatMap((f, i) => (f < 0 ? [] : [noteName(g.tuning[i] + f + shift, false)]))),
    ];
    text(
      'chordNotes',
      solo
        ? '第 ' + (this.base / 6 + 1) + ' 把位区'
        : (this.tuning !== '标准 E'
            ? '指型 · '
            : shift
              ? '实音 ' + soundingChord(c.name, shift) + ' · '
              : '') + notes.join('  ·  '),
    );
    pressed('chordMode', !solo);
    pressed('soloMode', solo);
    visible('soloTools', solo);
    visible('activity', !solo);
    visible('chordFoot', !solo);
    visible('soloFoot', solo);
    $('base').value = this.base;
    $('lower').disabled = this.base === 0;
    $('higher').disabled = this.base === 18;
    text('soloHint', keys ? '点弦选品 · 0 空弦 · Z X C V 换区' : '握拳空弦 · 单竖拇指换区');
    text('chooseHint', keys ? '选和弦后按 H 下扫，Y 上扫' : this.mapHands('左手比数字，右手上下挥动'));
    const base = solo ? this.base : Math.max(0, Math.max(...c.frets) - 6);
    this.neck.render({
      base,
      chord: c,
      solo,
      bass: this.bass,
      fret: this.fret,
      tuning: g.tuning,
      transpose: shift,
      keyboard: keys,
    });
    const id = [solo, this.base, keys, ...this.chordSlots, this.swapped].join(',');
    if (id !== this.padKey) {
      this.padKey = id;
      $('pads').innerHTML = Array.from({ length: solo ? 7 : 6 }, (_, i) => {
        const slot = solo ? i - 1 : i;
        const label = solo ? (i === 0 ? '空' : this.base + i) : this.chordSlots[i];
        return `<button data-slot="${slot}" ${keys ? '' : 'disabled'} class="pad ${String(label).length > 3 ? 'long' : ''}"><strong>${label}</strong>${keys ? '<kbd>' + (solo ? FRETS[i] : CHORD_KEYS[i]) + '</kbd>' : handIcon(slot + 1, !this.swapped)}</button>`;
      }).join('');
      $('keypads').innerHTML = [
        ['down', '下扫', 'H'],
        ['up', '上扫', 'Y'],
        ['bass', '低音', '空格'],
        ['group', '合拨', 'M'],
        ['cut', '止音', ';'],
        ['chuck', '拍弦', "'"],
        ['mute', '闷音', '⇧'],
        ['body', '敲板', 'B'],
      ]
        .map(([action, name, key]) => `<button data-act="${action}">${name}<kbd>${key}</kbd></button>`)
        .join('');
    }
    for (const btn of $('pads').children)
      btn.setAttribute('aria-pressed', String(+btn.dataset.slot === this.activeSlot));
    this.muteUI();
    if (this.conductor.active) this.conductor.guide();
  }
  muteUI() {
    $('keypads').querySelector('[data-act="mute"]')?.setAttribute('aria-pressed', String(this.muted));
  }
  express(cents) {
    if (
      !this.solo ||
      $('technique').value !== 'express' ||
      (this.conductor.active && this.conductor.articulate) ||
      this.demonstrating ||
      this.conductor.paused ||
      !this.guitar.ctx
    )
      return;
    if (this.expressAt && Math.abs(this.lastCents - cents) < 2) return;
    this.lastCents = cents;
    this.expressAt = performance.now();
    this.guitar.express(cents);
    this.take?.push({ action: 'express', cents }, this.selected);
  }
  glide(string, fret) {
    if (
      !this.solo ||
      this.demonstrating ||
      this.conductor.paused ||
      (this.conductor.active && this.conductor.articulate)
    )
      return;
    if (this.guitar.glide(string, fret)) {
      this.take?.push({ action: 'glide', string, fret }, this.selected);
      this.neck.flash([string]);
    }
  }
  pick(string, fret, prev) {
    if (this.inputMode !== 'keyboard') {
      toast('手势模式已开启，切回键盘后可点弦。');
      return;
    }
    if (this.demonstrating) return;
    if (this.solo && Number.isInteger(fret)) {
      this.lastString = string;
      this.select(fret === 0 ? -1 : fret - this.base - 1, 'keyboard');
      if (Number.isInteger(prev)) {
        if ($('technique').value !== 'legato') this.glide(string, fret);
        return;
      }
    }
    this.perform({ action: 'pluck', string }, 'keyboard');
  }
  shortcut(action) {
    if (action === 'mute') {
      this.latch = !this.latch;
      this.muteUI();
      return;
    }
    this.perform(
      action === 'group'
        ? { action: 'pluck', strings: [3, 2, 1] }
        : action === 'bass'
          ? { action: 'pluck', string: 'bass' }
          : { action },
      'keyboard',
    );
  }
  perform(action, source) {
    if (
      !this.sourceAllowed(source) ||
      this.demonstrating ||
      this.conductor.paused ||
      ($('modal').open && !this.rehearsal?.active)
    )
      return;
    const e = {
      action: action.action,
      velocity: action.velocity,
      spread: action.spread,
      string: action.string === 'bass' ? this.bass : action.string,
      strings: action.strings,
      palmMute: this.muted,
    };
    if (e.action === 'pluck') {
      const strings = e.strings ?? [e.string];
      if (!this.solo && strings.some((s) => this.chord.frets[6 - s] < 0)) {
        toast(this.chord.name + ' 不弹该弦，按空格拨实际低音。');
        return;
      }
      if (this.solo) {
        this.lastString = strings[0];
        e.fret = action.fret ?? this.fret;
        const scored =
          this.conductor.active && this.conductor.part === 'tab' && this.conductor.articulate;
        e.technique = scored ? 'normal' : (action.technique ?? $('technique').value);
        this.expressAt = null;
        if (['express', 'legato'].includes(e.technique)) e.technique = 'normal';
        if (MOVING.includes(e.technique)) {
          e.to = action.to ?? e.fret + Number($('interval').value);
          if (e.to < 0 || e.to > 24) {
            toast('目标品超过 0–24 品，请调整跨度。');
            return;
          }
        }
        this.refresh();
      }
    } else if (this.solo && ['down', 'up'].includes(e.action)) e.fret = this.fret;
    const g = this.guitar,
      idx = this.selected;
    const input = {
      ...e,
      chord: this.chord.name,
      source,
      muted: e.palmMute,
      at: g.ctx?.currentTime ?? 0,
      sourceValid: true,
    };
    // Judge the actual attack at the audio clock before asynchronous sample decoding.
    const judged = this.conductor.input(input);
    this.rehearsal?.input(input);
    this.lesson?.accept(input);
    // Shape only the notes actually struck. No fret selection, missing
    // finger or timing judgment is inferred from the score.
    const matched =
      this.conductor.articulate && ['hit', 'partial'].includes(judged?.kind) && judged.target.notes;
    const notes = matched
      ? matched
          .filter((n) => (e.strings ?? [e.string]).includes(n.string))
          .map((n) => ({
            action: 'pluck',
            fret: n.fret,
            string: n.string,
            technique: n.technique,
            to: n.to,
            duration: ((n.duration ?? 2) * 60) / this.bpm / this.conductor.plan.division,
            velocity: e.velocity ?? n.velocity,
          }))
      : [e];
    for (const note of notes) this.take?.push(note, idx);
    this.feedback(e);
    if (e.action === 'cut') {
      g.cutAt(undefined, { group: 'manual' });
      return;
    }
    const generation = g.generation;
    const pan = this.conductor.active && this.conductor.duet ? (this.solo ? 0.16 : -0.16) : 0;
    const play = () => {
      if (g.generation === generation)
        for (const note of notes)
          g.actionAt(note, g.ctx.currentTime + 0.005, { chordIndex: idx, group: 'manual', pan });
    };
    if (g.ctx?.state === 'running') play();
    else
      g.init()
        .then(play)
        .catch((err) => toast(err.message));
  }
  feedback(e) {
    const names = { down: '下扫', up: '上扫', cut: '止音', body: '敲板', chuck: '拍弦' };
    const strings =
      e.action === 'pluck'
        ? eventStrings(e, this.chord.name)
        : ['up', 'down'].includes(e.action)
          ? (this.solo ? [1, 2, 3, 4, 5, 6] : playableStrings(this.selected)).filter(
              (s) => e.action === 'down' || s <= 4,
            )
          : [];
    this.neck.flash(strings);
    const name = names[e.action] ?? (strings.length > 1 ? '合拨 ' : '拨 ') + strings.join('·') + ' 弦';
    text('actionText', (e.palmMute ? '闷音 · ' : '') + name);
    clearTimeout(this.fade);
    $('meter').classList.toggle('lit', e.action !== 'cut');
    this.fade = setTimeout(() => {
      $('meter').classList.remove('lit');
      text('actionText', this.inputMode === 'keyboard' ? '点击琴弦拨奏 · 划过琴弦扫奏' : '手势演奏');
    }, 1300);
  }
  key(e) {
    if ($('modal').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') {
      if (this.camera.setup || this.camera.busy) this.camera.stop();
      else {
        this.stop();
        this.endLesson();
      }
      return;
    }
    if (e.target.matches('textarea,select,input:not([type=range])') || e.target.isContentEditable)
      return;
    if (e.code === 'KeyP') {
      if (!e.repeat) this.conductor.pause();
      return;
    }
    if (this.inputMode !== 'keyboard' || this.demonstrating) return;
    if (e.code.startsWith('Shift')) {
      this.shifts.add(e.code);
      this.muteUI();
      return;
    }
    if (e.repeat) {
      if (keyboardCommand({ code: e.code })) e.preventDefault();
      return;
    }
    if (this.solo) {
      if ($('technique').value === 'express' && ['BracketLeft', 'BracketRight'].includes(e.code)) {
        this.express(e.code === 'BracketLeft' ? -100 : 200);
        return;
      }
      if (['Digit0', 'Numpad0'].includes(e.code)) {
        this.select(-1, 'keyboard');
        return;
      }
      const i = ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].indexOf(e.code);
      if (i >= 0) {
        this.setBase(i * 6);
        return;
      }
    }
    if (e.code === 'KeyB') {
      this.shortcut('body');
      return;
    }
    const cmd = keyboardCommand(e);
    if (!cmd) return;
    if (e.target.matches('input[type=range]') && e.code.startsWith('Arrow')) return;
    if (e.code === 'Space' && e.target.matches('button:focus-visible') && this.tabNavigation) return;
    e.preventDefault();
    if (cmd.type === 'chord') this.select(cmd.slot, 'keyboard');
    if (cmd.type === 'action') this.perform(cmd, 'keyboard');
  }
  stop(damp = true) {
    const rewind = this.conductor.active && damp;
    this.rehearsal?.stop();
    this.conductor.cancel();
    if (damp) this.guitar.damp();
    this.mode = 'idle';
    this.conductor.buttons();
    this.latch = false;
    this.muteUI();
    if (rewind) {
      this.conductor.show(this.conductor.start * this.conductor.size, true);
      this.conductor.report('已停止');
    }
    if ($('rhythmBeat')) text('rhythmBeat', '已停止');
  }
  endLesson() {
    if (this.lesson?.active) this.lesson.end();
  }
  async initLibrary() {
    try {
      this.library = await jsonAsset('songbook/index.json');
      if (this.request === 0) await this.load(0);
    } catch (e) {
      this.error(e.message);
    }
  }
  error(message) {
    text('scoreError', message);
    visible('scoreError');
    toast(message);
  }
  async load(index) {
    const request = ++this.request;
    try {
      const entry = this.library[index];
      const score = entry
        ? await jsonAsset('songbook/' + entry.file)
        : this.imports[index - this.library.length];
      if (request !== this.request || this.locked) return false;
      this.loadScore(score, index);
      return true;
    } catch (e) {
      this.error(e.message);
      return false;
    }
  }
  loadScore(score, index = 0) {
    const result = validateScore(score);
    if (!result.valid) throw new Error(result.errors.slice(0, 3).join(' '));
    this.request++;
    this.stop();
    this.endLesson();
    this.score = score;
    this.chordSlots = [...slotsFor(score)];
    this.selected = chordIndex(score.bars[0].chord);
    this.solo = false;
    this.base = 0;
    this.fret = 0;
    this.camera.controller.syncChord(-1);
    this.camera.lastSlot = null;
    this.guitar.setTranspose(score.transpose ?? 0);
    this.setTuning('标准 E');
    visible('scoreError', false);
    $('cover').innerHTML = cover(index);
    text('songName', score.title.split(' · ')[0]);
    $('choose').title = score.title;
    text(
      'meta',
      [
        score.meter,
        score.key ? score.key + '调' : null,
        score.bars.length + ' 小节',
        score.title.split(' · ')[1],
      ]
        .filter(Boolean)
        .join('  ·  '),
    );
    this.conductor.setScore();
  }
  add(score) {
    this.loadScore(score, this.library.length);
    this.imports = [score, ...this.imports.filter((i) => i.title !== score.title)].slice(0, 30);
    if (!store('imports', this.imports)) toast('已载入，浏览器存储空间不足，请下载谱面保存。');
  }
}
