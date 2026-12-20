import { AudioTransport, METERS, patternPlan } from './rhythms.js';
import { chordIndex, slotsFor } from './gestures.js';
import { RhythmJudge } from './game-judge.js';
import {
  sessionPlan,
  measures,
  sizeOf,
  playable,
  suggestedTempo,
  promptFor,
  voicesOf,
} from './chart.js';
import { lyricAt } from './lyrics.js';
import {
  $,
  icon,
  text,
  html,
  visible,
  toast,
  modal,
  close,
  listen,
  pressed,
  clamp,
  store,
  read,
} from './ui.js';

export class Conductor {
  constructor(s) {
    this.s = s;
    this.token = 0;
    this.backing = clamp(Number(read('backing', 0.8)) || 0, 0, 1);
    this.articulate = read('articulate', true);
    this.clicks = [];
    this.duet = true;
    this.part = 'chords';
    this.level = 'wait';
    this.start = 0;
    this.cursor = 0;
    this.transport = new AudioTransport({
      context: () => s.guitar.ctx,
      onPulse: (t, x) => {
        this.clicks = this.clicks.filter((c) => c.time >= s.guitar.ctx.currentTime - 0.1);
        if (
          (this.click || x.countIn || this.s.mode === 'follow') &&
          x.localStep % this.plan.division === 0
        )
          this.clicks.push(s.guitar.clickAt(t, !x.localStep));
      },
      onEvent: (e, t, x) => {
        if (s.mode === 'follow' && !e.partner) return;
        const chord = x.chord ? chordIndex(x.chord) : s.selected;
        this.play(e, t, chord, s.mode === 'demo' || s.mode === 'rhythm');
      },
      onStep: (x) => this.step(x),
      onCancel: (t, all) => {
        for (const c of this.clicks) if (all || c.time >= t) c.stop();
        this.clicks = this.clicks.filter((c) => !all && c.time < t);
        for (const group of ['score', 'partner']) s.guitar.cancelPending(group, t, all);
      },
      onFinish: () => this.finished(),
    });
  }
  get score() {
    return this.s.score;
  }
  get size() {
    return this.score ? sizeOf(this.score) : 8;
  }
  get bar() {
    return Math.floor(this.cursor / this.size);
  }
  get end() {
    return this.until ?? this.score.bars.length - 1;
  }
  get paused() {
    return this.transport.paused || this.waitPause;
  }
  get active() {
    return ['wait', 'demo', 'follow'].includes(this.s.mode);
  }
  play(e, t, chord, demo) {
    let event =
      e.voice === 'tab'
        ? { ...e, duration: ((e.duration ?? 2) * 60) / this.s.bpm / this.plan.division }
        : e;
    if (['down', 'up'].includes(event.action)) {
      event = {
        ...event,
        spread: Math.min(
          event.action === 'up' ? 0.012 : 0.018,
          (0.15 * 60) / this.s.bpm / this.plan.division,
        ),
      };
    }
    const duet = this.duet && this.hasTab && this.s.mode !== 'rhythm';
    const lead = e.voice === 'tab';
    const pan = duet ? (lead ? 0.16 : -0.16) : 0;
    const volume = lead ? 1 : duet ? 0.62 : 0.87;
    this.s.guitar.actionAt(event, t, {
      chordIndex: chord,
      group: e.partner ? 'partner' : 'score',
      pan,
      level: volume * (e.partner && !demo ? this.backing : 1),
    });
  }
  setScore() {
    this.start = 0;
    this.cursor = 0;
    this.loop = false;
    this.until = null;
    const voices = voicesOf(this.score);
    this.level = $('level').value = 'wait';
    this.hasTab = voices.tab;
    this.duet = voices.tab && voices.chords;
    $('part').options[1].disabled = !this.hasTab;
    visible('duet', this.duet);
    pressed('duet', this.duet);
    this.setBpm(this.score.bpm);
    this.setPart(voices.preferred);
  }
  setBpm(n) {
    if (!Number.isFinite(n)) return;
    this.s.bpm = clamp(n, 40, 160);
    text('bpm', this.s.bpm);
    if (this.transport.running || this.transport.paused) this.transport.reschedule({ bpm: this.s.bpm });
    if (this.s.mode === 'idle' && this.score && this.complete) this.advice();
  }
  setPart(part) {
    this.part = part;
    $('part').value = part;
    $('level').querySelector('[value="easy"]').disabled = part === 'tab';
    if (part === 'tab' && this.level === 'easy') this.level = $('level').value = 'wait';
    this.s.setSolo(part === 'tab');
    this.render();
  }
  render() {
    if (!this.score) return;
    const { plan, targets } = sessionPlan(this.score, {
      part: this.part,
      level: this.level,
      countIn: false,
      duet: this.duet,
    });
    this.complete = plan;
    this.allTargets = targets;
    $('timeline').innerHTML = measures(this.score, plan, this.s.inputMode, this.part);
    this.cells = [...$('timeline').querySelectorAll('.tick')];
    this.bars = [...$('timeline').children];
    this.current = null;
    this.rangeState();
    this.show(this.cursor, true);
    this.buttons();
    if (!this.active) this.advice();
  }
  rangeState() {
    pressed('loop', this.loop);
    this.bars?.forEach((e, i) => e.classList.toggle('outside', i < this.start || i > this.end));
    $('loop').title = (this.loop ? '循环 ' : '选段 ') + (this.start + 1) + ' – ' + (this.end + 1);
  }
  advice() {
    if (!this.allTargets) return;
    const selected = this.allTargets.filter((t) => t.bar >= this.start && t.bar <= this.end);
    const n = suggestedTempo(selected, this.s.bpm, this.complete.division, this.s.inputMode);
    const warning = playable(selected, this.s.inputMode);
    const best = read('best-' + this.score.title + this.part + this.level, 0);
    this.report(
      warning ||
        (n < this.s.bpm
          ? n < 40
            ? '手势较密，建议用「等我弹对」'
            : '手势建议先练 ' + n + ' BPM'
          : best
            ? '最佳 ' + best + '%'
            : this.level === 'wait'
              ? '弹对后自动前进'
              : '先预备一小节，再跟拍'),
    );
  }
  report(msg, kind = '') {
    text('report', msg);
    $('report').className = kind;
  }
  seek(bar) {
    if (!this.score) return;
    this.s.stop();
    this.start = clamp(bar, 0, this.score.bars.length - 1);
    if (this.until < this.start) this.until = null;
    this.rangeState();
    this.show(this.start * this.size, true);
    this.advice();
  }
  show(index, immediate = false) {
    if (!this.complete) return;
    const steps = this.complete.steps;
    index = clamp(index, 0, steps.length - 1);
    this.cursor = index;
    this.current?.classList.remove('current');
    const current = (this.current = this.cells[index]),
      line = $('timeline');
    current.classList.add('current');
    const x = current.getBoundingClientRect().left - line.getBoundingClientRect().left + line.scrollLeft;
    if (immediate || x < line.scrollLeft + 6 || x - line.scrollLeft > line.clientWidth * 0.42) {
      const left = Math.max(0, x - Math.min(line.clientWidth * 0.18, current.offsetWidth * 2));
      if (immediate || matchMedia('(prefers-reduced-motion: reduce)').matches) line.scrollLeft = left;
      else line.scrollTo({ left, behavior: 'smooth' });
    }
    const step = steps[index];
    if (this.active) this.pulse(step);
    text('barNo', `${step.bar + 1} / ${this.score.bars.length} 小节`);
    const say = (x) => promptFor(x, this.score, this.s.inputMode, this.part);
    const next = this.allTargets.find((t) => t.ordinal > index && t.bar <= this.end);
    text('cueNow', say(step));
    text('cueNext', next ? '接着  ' + say(steps[next.ordinal]) : '尾音');
    const upcoming = this.allTargets.find(
      (t) =>
        t.ordinal > index &&
        t.bar <= this.end &&
        (this.part === 'tab' ? t.notes[0].fret !== step.tab?.[0]?.fret : t.chord !== step.chord),
    );
    if (upcoming) {
      const ahead = (upcoming.ordinal - index) / this.complete.division;
      const dest = steps[upcoming.ordinal];
      const move = this.part === 'tab' ? say(dest) : say(dest).split('  /  ')[0];
      text('anticipate', ahead <= 4 ? '再过 ' + Number(ahead.toFixed(2)) + ' 拍　' + move : '');
    } else text('anticipate', '');
    this.target = this.active ? this.allTargets.find((t) => t.ordinal === index) : null;
    this.upcoming =
      this.active && upcoming && upcoming.ordinal - index <= this.complete.division * 2
        ? upcoming
        : null;
    this.guide();
    const vocal = lyricAt(this.score, index);
    visible('vocal', !!vocal);
    if (vocal) {
      text('lyric', vocal.cue.text);
      text('translation', vocal.cue.translation ?? '');
      text('nextLine', vocal.next ? '下一句  ' + vocal.next.text : '');
    }
  }
  guide() {
    const slot = (t) => {
      if (!t) return null;
      if (!t.notes) return this.s.chordSlots.indexOf(t.chord);
      const fret = t.notes[0].fret;
      return fret === 0
        ? -1
        : fret > this.s.base && fret <= this.s.base + 6
          ? fret - this.s.base - 1
          : null;
    };
    const target = this.active ? this.target : null;
    const now = slot(target),
      next = this.active ? slot(this.upcoming) : null;
    for (const btn of $('pads').children) {
      const i = +btn.dataset.slot;
      btn.classList.toggle('wanted', i === now && i !== this.s.activeSlot);
      btn.classList.toggle('soon', i === next && i !== now);
    }
    this.s.neck.hint(target);
  }
  pulse(step) {
    const div = this.complete.division;
    const beat = Math.floor(step.localStep / div);
    [...$('beatLights').children].forEach((el, i) => el.classList.toggle('on', i === beat));
    text(
      'countText',
      step.countIn
        ? '预备 ' + (beat + 1)
        : this.s.mode === 'wait'
          ? '逐音 · ' + (this.waitIndex + 1) + ' / ' + this.targets.length
          : '第 ' + (step.bar + 1) + ' 小节 · ' + (beat + 1) + ' 拍',
    );
    $('pulse').classList.toggle('counting', !!step.countIn);
  }
  buttons() {
    const active = this.active,
      locked = this.s.locked;
    visible('listen', !active);
    visible('practice', !active);
    visible('pause', active);
    visible('stop', active);
    $('pause').innerHTML = this.paused ? icon('play') + '继续' : icon('pause') + '暂停';
    $('listen').disabled = $('practice').disabled = !this.score || locked;
    for (const id of ['level', 'part', 'duet', 'loop', 'choose', 'prev', 'next', 'barNo'])
      $(id).disabled = locked;
    visible('articulate', this.part === 'tab' && active && this.s.mode !== 'demo');
    pressed('articulate', this.articulate);
    const scored = this.part === 'tab' && active && (this.articulate || this.s.mode === 'demo');
    $('technique').closest('label').hidden = scored;
    $('intervalField').hidden =
      scored || !['slide', 'hammer', 'pull', 'bend'].includes($('technique').value);
    text('articulate', this.articulate ? '谱内技法 · 开' : '谱内技法 · 关');
    visible('pulse', active);
    this.s.lockUI();
  }
  async startRun(mode, { pattern, repeat = false } = {}) {
    const s = this.s;
    if (s.locked || (!this.score && !pattern)) return;
    if (mode === 'follow' && s.inputMode === 'gesture' && !s.handState?.calibrated) {
      toast('请先完成双手校准。');
      return;
    }
    if (mode === 'follow' && this.level === 'wait') mode = 'wait';
    if (!pattern) {
      if (s.chordSlots.join() !== slotsFor(s.score).join()) {
        s.chordSlots = [...slotsFor(s.score)];
        s.displayChord(s.score.bars[this.start].chord);
        s.camera.controller.syncChord(-1);
      }
      s.setSolo(this.part === 'tab');
      if (s.guitar.tuning.some((m, i) => m !== [40, 45, 50, 55, 59, 64][i])) {
        s.setTuning('标准 E');
        toast('曲谱按标准调弦演奏，已恢复标准 E。');
      }
    }
    const { plan, targets } = pattern
      ? { plan: patternPlan(pattern), targets: [] }
      : sessionPlan(this.score, {
          part: this.part,
          level: this.level,
          start: this.start,
          end: this.end,
          countIn: mode === 'follow',
          duet: this.duet,
        });
    if (['wait', 'follow'].includes(mode)) {
      const reason = playable(targets, s.inputMode);
      if (reason) {
        this.report(reason, 'bad');
        toast(reason);
        return;
      }
    }
    s.stop();
    s.endLesson();
    this.plan = plan;
    this.targets = targets;
    const token = ++this.token;
    s.mode = mode;
    this.waitIndex = 0;
    this.attempts = 0;
    this.errors = new Set();
    this.judge = null;
    this.completed = false;
    $('beatLights').innerHTML = '<i></i>'.repeat(METERS[plan.meter].beats);
    text('countText', '准备');
    text('anticipate', '');
    this.buttons();
    try {
      await s.guitar.ready();
    } catch (e) {
      if (token === this.token) {
        s.stop();
        toast(e.message);
      }
      return;
    }
    if (token !== this.token) return;
    this.cells?.forEach((c) => c.classList.remove('hit', 'bad', 'miss', 'partial'));
    if (mode === 'rhythm') {
      this.transport.start(plan, { bpm: s.bpm, loop: repeat });
      return;
    }
    this.show(this.start * this.size, true);
    if (matchMedia('(max-width:759px), (max-height:820px)').matches)
      $('score').scrollIntoView({ block: 'end' });
    this.report(mode === 'demo' ? '示范中 · 不计分' : mode === 'wait' ? '请弹高亮的音符' : '准备好双手');
    if (mode === 'follow' || mode === 'wait') {
      this.judge = new RhythmJudge(targets, { window: 0.48, onResult: (r) => this.result(r) });
      if (mode === 'wait') {
        this.waitTarget();
        return;
      }
    }
    this.transport.start(plan, { bpm: s.bpm, loop: false });
    if (mode === 'follow') this.watch();
  }
  waitTarget() {
    const t = this.targets[this.waitIndex];
    if (t) this.show(t.bar * this.size + t.localStep);
  }
  watch() {
    if (this.s.mode !== 'follow' || this.paused) return;
    this.judge.advance(this.position);
    this.frame = requestAnimationFrame(() => this.watch());
  }
  get position() {
    return (
      this.transport.position -
      (this.s.inputMode === 'gesture' ? this.s.latency / 1000 / this.transport.stepSeconds : 0)
    );
  }
  input(input) {
    if (!this.judge || this.paused || this.completed) return;
    if (this.s.mode === 'follow') return this.judge.hit(this.position, input);
    if (this.s.mode !== 'wait') return;
    const target = this.judge.targets[this.waitIndex];
    if (!target) return;
    // Retry the same beat, including the complete group when a chord was wrong.
    const result = this.judge.hit(target.ordinal, input);
    if (result?.kind === 'bad') {
      target.state = 'pending';
      target.received.clear();
    }
    if (result?.kind === 'hit') {
      const step = this.plan.steps[target.ordinal];
      for (const e of step.backing)
        this.play(e, this.s.guitar.ctx.currentTime + 0.006, chordIndex(step.chord), false);
      this.waitIndex++;
      if (this.waitIndex >= this.targets.length) {
        this.completed = true;
        this.endTimer = setTimeout(() => this.finished(), 310);
      } else this.waitTarget();
    }
    return result;
  }
  result({ target, reason, kind, stats, offset }) {
    if (target) {
      const cell = this.cells[target.bar * this.size + target.localStep];
      cell.classList.remove('bad', 'partial');
      cell.classList.add(kind);
      if (kind === 'bad' || kind === 'miss') this.errors.add(target.bar);
    }
    const timing =
      this.s.mode === 'follow' && kind === 'hit'
        ? ` ${Math.round(offset * this.transport.stepSeconds * 1000)} ms`
        : '';
    this.report(
      reason +
        timing +
        ` · ${stats.hits}/${stats.total} ${stats.combo > 1 ? '连中 ' + stats.combo : ''}`,
      kind,
    );
  }
  step(x) {
    const s = this.s;
    if (s.mode === 'rhythm') {
      if ($('rhythmBeat')) text('rhythmBeat', '第 ' + (x.localStep + 1) + ' 格');
      x.events.forEach((e) => s.feedback(e));
      return;
    }
    if (x.countIn) {
      this.pulse(x);
      text(
        'anticipate',
        '准备  ' +
          promptFor(this.plan.steps[this.targets[0].ordinal], this.score, this.s.inputMode, this.part),
      );
      this.report(
        '预备  ' +
          (Math.floor(x.localStep / this.plan.division) + 1) +
          ' / ' +
          METERS[this.score.meter].beats,
      );
      return;
    }
    this.show(x.bar * this.size + x.localStep);
    if (s.mode === 'demo') {
      if (this.part === 'chords') s.displayChord(x.chord);
      if (x.own[0] && x.own[0].action !== 'rest') {
        if (this.part === 'tab') s.displayFret(x.own[0]);
        for (const e of x.own) s.feedback(e);
      }
    }
  }
  async pause() {
    if (!this.active || this.completed) return;
    if (this.s.mode === 'wait') {
      this.waitPause = !this.waitPause;
      this.s.guitar.damp();
    } else if (this.transport.paused) {
      const token = this.token;
      await this.s.guitar.init();
      if (token !== this.token) return;
      this.transport.resume();
      if (this.s.mode === 'follow') this.watch();
    } else if (this.transport.running) {
      this.transport.pause();
      this.s.guitar.damp();
      cancelAnimationFrame(this.frame);
    } else return;
    this.report(this.paused ? '已暂停' : '继续演奏');
    this.buttons();
  }
  cancel() {
    this.token++;
    clearTimeout(this.endTimer);
    cancelAnimationFrame(this.frame);
    this.transport.stop();
    this.waitPause = false;
    this.judge = null;
    this.completed = false;
    this.target = null;
    this.upcoming = null;
    this.guide();
  }
  finished() {
    const s = this.s;
    if (s.mode === 'follow' && !this.completed) {
      if (this.position <= this.targets.at(-1).ordinal + this.judge.window) {
        this.endTimer = setTimeout(() => this.finished(), 20);
        return;
      }
      this.judge.advance(Infinity);
    }
    const stats = this.judge?.stats,
      mode = s.mode;
    if (this.loop && this.active) {
      const start = () => {
        s.stop();
        this.startRun(mode);
      };
      if (mode === 'wait') this.completed = true;
      this.endTimer = setTimeout(start, mode === 'wait' ? 420 : 0);
      return;
    }
    s.stop(false);
    this.show(this.start * this.size, true);
    if (!stats) {
      this.report(mode === 'demo' ? '示范结束' : '节奏试听结束');
      return;
    }
    const key = 'best-' + this.score.title + this.part + this.level;
    if (!this.start && this.end === this.score.bars.length - 1)
      store(key, Math.max(stats.accuracy, read(key, 0)));
    this.report('完成 · 正确率 ' + stats.accuracy + '%', 'hit');
    const misses = [...this.errors].sort((a, b) => a - b);
    modal(
      '练习完成',
      `<div class="result"><strong>${stats.accuracy}%</strong><p>${html(this.score.title)} · ${mode === 'wait' ? '逐音练习' : s.bpm + ' BPM'}</p></div>
   <div class="stats"><p>弹对<b>${stats.hits}</b></p><p>弹错<b>${stats.bad}</b></p><p>漏弹<b>${stats.misses}</b></p><p>多弹<b>${stats.extras}</b></p><p>最长连中<b>${stats.best}</b></p></div>
   <p>${
     misses.length
       ? '优先练第 ' +
         misses
           .slice(0, 8)
           .map((b) => b + 1)
           .join('、') +
         ' 小节。'
       : '这些动作已经掌握了。可以提速或试试另一声部。'
   }</p>
   <div class="line">${misses.length ? '<button class="soft" id="fix">慢练第一处错拍</button>' : ''}<button id="again" class="gold">再练一次</button></div>`,
    );
    if (misses.length)
      listen('fix', () => {
        close();
        this.seek(misses[0]);
        this.until = misses[0];
        this.rangeState();
        $('level').value = this.level = 'wait';
        this.render();
        this.startRun('follow');
      });
    listen('again', () => {
      close();
      this.startRun('follow');
    });
  }
}
