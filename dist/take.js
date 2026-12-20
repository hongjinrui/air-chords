import { Guitar } from './music.js';
import { listen, modal, close, icon, pressed, text, saveAs, toast, $ } from './ui.js';

export function encodeWave(buffer) {
  const frames = buffer.length,
    channels = buffer.numberOfChannels,
    rate = buffer.sampleRate;
  const bytes = frames * channels * 2,
    raw = new ArrayBuffer(44 + bytes),
    out = new DataView(raw);
  const u32 = (at, n) => out.setUint32(at, n, true);
  const u16 = (at, n) => out.setUint16(at, n, true);
  const ascii = (at, str) => [...str].forEach((s, i) => out.setUint8(at + i, s.charCodeAt(0)));
  ascii(0, 'RIFF');
  u32(4, 36 + bytes);
  ascii(8, 'WAVEfmt ');
  u32(16, 16);
  u16(20, 1);
  u16(22, channels);
  u32(24, rate);
  u32(28, rate * channels * 2);
  u16(32, channels * 2);
  u16(34, 16);
  ascii(36, 'data');
  u32(40, bytes);
  const samples = Array.from({ length: channels }, (_, i) => buffer.getChannelData(i));
  let index = 44;
  for (let i = 0; i < frames; i++)
    for (const channel of samples) {
      const x = Math.min(1, Math.max(-1, channel[i]));
      out.setInt16(index, x * (x < 0 ? 32768 : 32767), true);
      index += 2;
    }
  return new Blob([raw], { type: 'audio/wav' });
}

// Record only player commands. No microphone, camera frames, or system audio.
export class Take {
  constructor(s) {
    this.s = s;
    this.events = [];
    this.active = false;
    listen('record', () => this.open());
    listen(
      'modal',
      () => {
        if (this.url) {
          URL.revokeObjectURL(this.url);
          this.url = null;
        }
      },
      'close',
    );
  }
  open() {
    if (this.active) {
      this.stop();
      return;
    }
    modal(
      '录制演奏',
      `<p>从第一声开始记下琴弦、技法、音色和时间，最长 3 分钟。示范、合奏搭档、节拍器和麦克风不会录入。</p>
    <button id="startTake" class="gold"><span class="recDot"></span>开始录音</button>
    ${this.events.length ? '<button class="soft" id="previousTake">回听上一次演奏</button><small>开始新录音会替换上一次，请先下载。</small>' : ''}`,
    );
    if ($('previousTake')) listen('previousTake', () => this.finish());
    listen('startTake', () => {
      close();
      this.active = true;
      this.events = [];
      this.cached = null;
      this.start = null;
      pressed('record', true);
      text('recText', '等待弹奏');
      this.s.lockUI();
    });
  }
  push(e, chord) {
    if (!this.active) return;
    const g = this.s.guitar;
    if (!this.start) {
      this.start = performance.now();
      this.tick();
      this.timer = setInterval(() => this.tick(), 400);
    }
    this.events.push({
      event: e,
      chord,
      time: (performance.now() - this.start) / 1000,
      transpose: g.transpose,
      tuning: [...g.tuning],
      tone: g.instrument,
      room: g.room,
    });
  }
  tick() {
    const time = Math.floor((performance.now() - this.start) / 1000);
    if (time >= 180) {
      this.stop();
      return;
    }
    text('recText', Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0'));
  }
  stop() {
    clearInterval(this.timer);
    this.active = false;
    text('recText', '录音');
    pressed('record', false);
    this.duration = this.start ? (performance.now() - this.start) / 1000 : 0;
    this.s.lockUI();
    if (!this.events.length) {
      toast('还没有录到演奏动作。');
      return;
    }
    if (this.s.conductor.active && !this.s.conductor.paused) this.s.conductor.pause();
    this.finish();
  }
  async render() {
    const rate = 44100,
      c = new OfflineAudioContext(2, Math.ceil((this.duration + 2.1) * rate), rate);
    const g = new Guitar({ context: c });
    const events = [...this.events];
    await Promise.all(
      [...new Set(events.map((e) => Math.min(2, e.tone)))].map(async (bank) => {
        await (this.s.guitar.loads[bank] ??= this.s.guitar.loadSamples(bank));
      }),
    );
    g.banks = this.s.guitar.banks;
    for (const e of events) {
      g.instrument = e.tone;
      g.tuning = e.tuning;
      g.transpose = e.transpose;
      g.wet.gain.setValueAtTime(e.room, e.time);
      if (e.event.action === 'glide') {
        g.glide(e.event.string, e.event.fret, e.time, 'take');
        continue;
      }
      if (e.event.action === 'express') {
        g.express(e.event.cents, e.time, 'take');
        continue;
      }
      g.actionAt(e.event, e.time, { chordIndex: e.chord, group: 'take' });
    }
    return encodeWave(await c.startRendering());
  }
  async finish() {
    modal(
      '我的录音',
      `<p>${this.events.length} 次动作 · ${this.duration.toFixed(1)} 秒 · 立体声 WAV</p><p id="audioWait">正在本地生成音频…</p><audio id="review" hidden controls style="width:100%"></audio><button class="gold" disabled id="downloadTake">${icon('download')}保存 WAV</button><small>录音只保留到页面关闭。可在「录音」中重新打开。</small>`,
    );
    const review = $('review');
    try {
      const pending = (this.cached ??= this.render());
      const blob = await pending;
      if (!review.isConnected || !$('modal').open) return;
      if (this.url) URL.revokeObjectURL(this.url);
      review.src = this.url = URL.createObjectURL(blob);
      review.hidden = false;
      $('audioWait').hidden = true;
      $('downloadTake').disabled = false;
      listen('downloadTake', () => saveAs(blob, 'Air-Chords-' + Date.now() + '.wav'));
    } catch {
      this.cached = null;
      if ($('audioWait')) text('audioWait', '当前浏览器无法生成音频，请检查可用内存后重试。');
    }
  }
}
