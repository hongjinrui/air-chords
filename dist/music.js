import { CHORDS, OPEN_STRINGS } from './gestures.js';
import { assetURL } from './assets.js';
export function bassString(chordIndex) {
  return 6 - CHORDS[chordIndex].frets.findIndex((f) => f >= 0);
}
export function stringMidi(chordIndex, string, transpose = 0) {
  if (!Number.isInteger(string) || string < 1 || string > 6) return null;
  const i = 6 - string,
    f = CHORDS[chordIndex]?.frets[i];
  return f === undefined || f < 0 ? null : OPEN_STRINGS[i] + f + transpose;
}
export function playableStrings(chordIndex) {
  return [6, 5, 4, 3, 2, 1].filter((s) => stringMidi(chordIndex, s) !== null);
}
const libraries = ['guitar', 'nylon', 'electric'];
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const attackOrder = [48, 52, 55, 60, 64, 40, 43, 45, 50, 57, 59, 62, 65, 67];
const semitones = (n) => 2 ** (n / 12);

// Manual guitar and duet partner own different strings. Neither a finger release
// nor a scheduled percussion stroke can silence the other player's part.
export class Guitar {
  constructor({ context = null } = {}) {
    this.ctx = context;
    this.volume = 0.6;
    this.transpose = 0;
    this.banks = libraries.map(() => new Map());
    this.loads = [];
    this.instrument = 0;
    this.tuning = [...OPEN_STRINGS];
    this.room = 0.085;
    this.voices = new Set();
    this.tone = 'sample';
    this.generation = 0;
    this.graphReady = false;
    if (context) this.buildGraph();
  }
  get buffers() {
    return this.banks[Math.min(2, this.instrument)];
  }
  get loading() {
    return this.loads[Math.min(2, this.instrument)];
  }
  buildGraph() {
    if (this.graphReady) return;
    this.graphReady = true;
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    this.compressor = c.createDynamicsCompressor();
    Object.assign(this.compressor.threshold, { value: -13 });
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.2;
    this.master.connect(this.compressor);
    this.compressor.connect(c.destination);
    this.drive = c.createWaveShaper();
    this.drive.curve = Float32Array.from(
      { length: 2049 },
      (_, i) => Math.tanh((i / 1024 - 1) * 7.2) * 0.24,
    );
    this.drive.oversample = '2x';
    this.drive.connect(this.master);
    this.reverb = c.createConvolver();
    const impulse = c.createBuffer(2, Math.round(c.sampleRate * 0.82), c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = impulse.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
    }
    this.reverb.buffer = impulse;
    this.wet = c.createGain();
    this.wet.gain.value = this.room;
    this.master.connect(this.reverb);
    this.reverb.connect(this.wet);
    this.wet.connect(this.compressor);
  }
  // Decode the steel samples before the first gesture without opening a live audio
  // device. Browsers can share AudioBuffers across contexts and sample rates.
  prime() {
    if (typeof OfflineAudioContext === 'undefined' || this.loads[0]) return;
    try {
      const decoder = new OfflineAudioContext(1, 1, 44100);
      this.loads[0] = this.loadSamples(0, decoder).then((result) => {
        if (!this.banks[0].size) this.loads[0] = null;
        return result;
      });
    } catch {
      /* A first user action will start normal decoding instead. */
    }
  }
  async init() {
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('当前浏览器不支持网页音频。');
      this.ctx = new Audio({ latencyHint: 'interactive' });
      this.buildGraph();
    }
    if (this.ctx.state !== 'running' && !this.ctx.startRendering) await this.ctx.resume();
    const bank = Math.min(2, this.instrument);
    this.loads[bank] ??= this.loadSamples(bank);
    return this.ctx;
  }
  async ready() {
    await this.init();
    if (this.buffers.size < 6)
      await Promise.race([this.loading, new Promise((resolve) => setTimeout(resolve, 450))]);
    return this.ctx;
  }
  async loadSamples(bank, decoder = this.ctx) {
    const notes = [...new Set([...attackOrder, ...Array.from({ length: 55 }, (_, i) => 36 + i)])];
    const sounds = this.banks[bank];
    const worker = async () => {
      while (notes.length) {
        const n = notes.shift();
        try {
          const response = await fetch(assetURL(`assets/${libraries[bank]}/${n}.mp3`));
          if (!response.ok) continue;
          const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
          let peak = 0;
          const d = buffer.getChannelData(0);
          for (let i = 0; i < Math.min(d.length, 22050); i++) peak = Math.max(peak, Math.abs(d[i]));
          sounds.set(n, { buffer, level: clamp(0.56 / Math.max(0.01, peak), 0.58, 6) });
        } catch {
          /* Individual notes fall back to neighbouring samples or the string model. */
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    this.tone = sounds.size === 55 ? 'sample' : 'synth';
    return this.tone;
  }
  setTranspose(n) {
    if (!Number.isInteger(n) || n < -12 || n > 12) throw new Error('移调范围为 -12 到 +12 个半音。');
    if (n !== this.transpose) {
      this.damp();
      this.transpose = n;
    }
  }
  setVolume(n) {
    this.volume = clamp(n, 0, 1);
    this.master?.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.012);
  }
  setRoom(n) {
    this.room = clamp(n, 0, 0.5);
    this.wet?.gain.setTargetAtTime(this.room, this.ctx.currentTime, 0.02);
  }
  syntheticBuffer(midi) {
    const sr = this.ctx.sampleRate,
      period = Math.round(sr / (440 * semitones(midi - 69)));
    const b = this.ctx.createBuffer(1, Math.floor(sr * 2), sr),
      d = b.getChannelData(0),
      ring = new Float32Array(period);
    let prev = 0;
    for (let i = 0; i < period; i++) {
      prev = 0.45 * (Math.random() * 2 - 1) + 0.55 * prev;
      ring[i] = prev;
    }
    for (let i = 0; i < d.length; i++) {
      const j = i % period,
        v = ring[j];
      ring[j] = 0.497 * (v + ring[(j + 1) % period]);
      d[i] = v;
    }
    return b;
  }
  express(cents, time = this.ctx?.currentTime, group = 'manual') {
    for (const v of this.voices) {
      if (v.group === group && v.string && v.start <= time + 0.012 && v.stop > time) {
        v.source.detune.setTargetAtTime(clamp(cents, -300, 300), Math.max(v.start, time), 0.017);
      }
    }
  }
  // Retarget a ringing string. One continuous slide never retriggers its attack
  // and never changes any other sounding string or the accompaniment.
  glide(string, fret, time = this.ctx?.currentTime, group = 'manual') {
    if (!Number.isInteger(fret) || fret < 0 || fret > 24 || !this.ctx) return false;
    const v = [...this.voices]
      .reverse()
      .find((v) => v.group === group && v.string === string && v.start <= time + 0.015 && v.stop > time);
    if (!v || !Number.isInteger(v.fret)) return false;
    const at = Math.max(v.start, time),
      pitch = v.source.detune;
    if (pitch.cancelAndHoldAtTime) pitch.cancelAndHoldAtTime(at);
    else pitch.cancelScheduledValues(at);
    pitch.setTargetAtTime((fret - v.fret) * 100, at, 0.024);
    return true;
  }
  stopVoice(v, time, release = 0.008) {
    const at = Math.max(time, this.ctx.currentTime);
    if (at >= v.stop) return;
    const g = v.gain.gain;
    if (v.start >= at) {
      g.cancelScheduledValues(at);
      g.setValueAtTime(0, at);
      v.stop = at;
    } else {
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(at);
      else {
        g.cancelScheduledValues(at);
        g.setTargetAtTime(0.0001, at, release / 4);
      }
      g.linearRampToValueAtTime(0, at + release);
      v.stop = at + release + 0.002;
    }
    v.source.stop(v.stop);
    v.lfo?.stop(v.stop);
  }
  noteAt(chordIndex, string, time, options = {}) {
    const fret = options.fret ?? CHORDS[chordIndex]?.frets[6 - string];
    if (!Number.isInteger(fret) || fret < 0 || fret > 24 || !(string >= 1 && string <= 6)) return false;
    const { velocity = 0.8, group = 'manual', technique = 'normal', to, duration } = options;
    const palmMute = options.palmMute || technique === 'mute';
    const midi = this.tuning[6 - string] + fret + this.transpose + (technique === 'harmonic' ? 12 : 0);
    const c = this.ctx,
      t = Math.max(c.currentTime, time);
    for (const v of this.voices)
      if (v.string === string && v.group === group && v.start <= t) this.stopVoice(v, t, 0.012);
    const source = c.createBufferSource();
    let sample,
      dist = Infinity;
    for (const n of this.buffers.keys())
      if (Math.abs(midi - n) < dist) {
        dist = Math.abs(midi - n);
        sample = n;
      }
    const sound = dist <= 12 ? this.buffers.get(sample) : null;
    source.buffer = sound?.buffer ?? this.syntheticBuffer(midi);
    source.playbackRate.value = sound ? semitones(midi - sample) : 1;
    const gain = c.createGain(),
      filter = c.createBiquadFilter(),
      g = gain.gain;
    const waveOffset = technique === 'tap' ? 0.011 : 0;
    const vel = clamp(velocity, 0.04, 1);
    const peak =
      vel * (sound?.level ?? 0.8) * (palmMute ? 0.51 : technique === 'harmonic' ? 0.65 : 0.78);
    const length = palmMute ? 0.14 : clamp(duration ?? 3.4, 0.08, 6);
    filter.type = 'lowpass';
    filter.frequency.value = palmMute ? 1050 : this.instrument === 3 ? 3600 : 2600 + vel * 7400;
    if (technique === 'harmonic') {
      filter.type = 'bandpass';
      filter.frequency.value = 440 * semitones(midi - 69);
      filter.Q.value = 2;
    }
    const v = {
      source,
      gain,
      filter,
      peak,
      string,
      midi,
      fret,
      start: t,
      stop: t + length,
      group,
      palmMute,
      waveOffset,
    };
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak, t + (technique === 'tap' ? 0.001 : 0.003));
    if (technique === 'vibrato') {
      const osc = c.createOscillator(),
        depth = c.createGain();
      osc.frequency.value = 5.65;
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(33, t + 0.17);
      osc.connect(depth);
      depth.connect(source.detune);
      osc.start(t);
      osc.stop(v.stop);
      v.lfo = osc;
    }
    let decay = 0.007;
    if (Number.isInteger(to) && to !== fret) {
      const change = Math.min(
        length * 0.42,
        technique === 'slide' ? 0.245 : technique === 'bend' ? 0.31 : 0.135,
      );
      const slur = technique === 'hammer' || technique === 'pull';
      source.detune.setValueAtTime(0, t + (slur ? change - 0.008 : change * 0.17));
      source.detune.linearRampToValueAtTime(100 * (to - fret), t + change);
      if (slur) {
        g.linearRampToValueAtTime(peak * 0.54, t + change - 0.012);
        g.linearRampToValueAtTime(peak * (technique === 'hammer' ? 0.93 : 0.76), t + change + 0.005);
        decay = change + 0.008;
      }
    }
    if (!palmMute)
      g.exponentialRampToValueAtTime(
        peak * (technique === 'tap' ? 0.21 : 0.62),
        t + Math.max(decay, length * 0.68),
      );
    g.exponentialRampToValueAtTime(0.00005, v.stop);
    source.connect(filter);
    filter.connect(gain);
    const destination = this.instrument === 3 ? this.drive : this.master;
    if (c.createStereoPanner) {
      v.pan = c.createStereoPanner();
      v.pan.pan.value = clamp((options.pan ?? 0) + (3.5 - string) * 0.018, -1, 1);
      gain.connect(v.pan);
      v.pan.connect(destination);
    } else gain.connect(destination);
    this.startVoice(v);
    return true;
  }
  startVoice(v) {
    this.voices.add(v);
    v.source.onended = () => {
      this.voices.delete(v);
      for (const node of [v.source, v.filter, v.gain, v.lfo, v.pan]) node?.disconnect();
      if (v.lfo && v.stop > this.ctx.currentTime) v.lfo.stop();
    };
    v.source.start(v.start, v.waveOffset ?? 0);
    v.source.stop(v.stop);
  }
  cutAt(time = this.ctx?.currentTime ?? 0, { cancelManual = true, group } = {}) {
    if (cancelManual) this.generation++;
    if (!this.ctx) return;
    const at = Math.max(time, this.ctx.currentTime);
    for (const v of this.voices)
      if ((!group || v.group === group) && (v.start <= at || (cancelManual && v.group === 'manual')))
        this.stopVoice(v, at, 0.006);
    if (!group) {
      this.wet.gain.cancelScheduledValues(at);
      this.wet.gain.setTargetAtTime(0, at, 0.003);
      this.wet.gain.setTargetAtTime(this.room, at + 0.08, 0.04);
    }
  }
  damp() {
    this.cutAt();
    for (const v of this.voices) this.stopVoice(v, this.ctx.currentTime);
  }
  cancelPending(group, time = this.ctx?.currentTime ?? 0, includePlaying = false) {
    for (const v of this.voices)
      if (v.group === group && (includePlaying || v.start >= time)) this.stopVoice(v, time);
  }
  actionAt(event, time, { chordIndex, palmMute = false, group = 'transport', level = 1, pan = 0 } = {}) {
    const { action } = event;
    if (action === 'cut') {
      this.cutAt(time, { cancelManual: group === 'manual', group });
      return;
    }
    if (action === 'chuck' || action === 'body') {
      this.chuckAt(time, { group, body: action === 'body', velocity: (event.velocity ?? 0.8) * level });
      return;
    }
    if (action === 'rest') return;
    const muted = palmMute || !!event.palmMute,
      velocity = (event.velocity ?? (event.accent ? 0.94 : 0.74)) * level;
    if (action === 'down' || action === 'up') {
      let strings = event.fret == null ? playableStrings(chordIndex) : [6, 5, 4, 3, 2, 1];
      if (action === 'up') strings = strings.filter((s) => s <= 4).reverse();
      strings.forEach((s, i) =>
        this.noteAt(chordIndex, s, time + i * (event.spread ?? (action === 'up' ? 0.012 : 0.018)), {
          velocity: velocity - i * 0.025,
          palmMute: muted,
          group,
          fret: event.fret,
          pan,
        }),
      );
    } else if (action === 'pluck') {
      const strings = event.strings ?? [event.string === 'bass' ? bassString(chordIndex) : event.string];
      strings.forEach((s, i) =>
        this.noteAt(chordIndex, s, time + i * 0.003, {
          ...event,
          velocity,
          palmMute: muted,
          group,
          pan,
        }),
      );
    }
  }
  clickAt(time, strong = false) {
    if (!this.ctx) return;
    const c = this.ctx,
      osc = c.createOscillator(),
      gain = c.createGain();
    osc.frequency.value = strong ? 1300 : 975;
    gain.gain.setValueAtTime(strong ? 0.15 : 0.095, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.043);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + 0.045);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    return {
      time,
      stop: () => {
        gain.gain.cancelScheduledValues(c.currentTime);
        gain.gain.setValueAtTime(0, c.currentTime);
        osc.stop(c.currentTime);
      },
    };
  }
  chuckAt(time, { velocity = 0.8, group = 'manual', body = false } = {}) {
    if (!body) this.cutAt(time, { cancelManual: group === 'manual', group });
    const c = this.ctx,
      t = Math.max(time, c.currentTime),
      source = c.createBufferSource(),
      gain = c.createGain(),
      filter = c.createBiquadFilter();
    const length = body ? 0.22 : 0.092,
      b = c.createBuffer(1, Math.round(c.sampleRate * length), c.sampleRate),
      data = b.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const x = i / c.sampleRate;
      data[i] =
        (Math.random() * 2 - 1) * Math.exp(-x / 0.021) +
        (body ? Math.sin(x * 2 * Math.PI * (101 + 28 * Math.exp(-x * 30))) * Math.exp(-x / 0.05) : 0);
    }
    source.buffer = b;
    filter.type = body ? 'lowpass' : 'bandpass';
    filter.frequency.value = body ? 540 : 1500;
    filter.Q.value = 0.65;
    const peak = clamp(velocity, 0.1, 1) * 0.69;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    this.startVoice({ source, gain, filter, peak, string: null, start: t, stop: t + length, group });
  }
}
