import { createCalibration } from './gestures.js';

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const values = (hand) => [hand.thumbMetric, ...hand.longScores.slice(0, 3)];

export function fingerCalibration(stages) {
  const base = createCalibration(stages);
  const opened = [0, 1, 2, 3].map((i) => median(stages[1].map((s) => s.rightValues[i])));
  const closed = [0, 1, 2, 3].map((i) => median(stages[2].map((s) => s.rightValues[i])));
  if (opened.some((v, i) => v - closed[i] < (i ? 0.25 : 0.12))) {
    throw new Error('把演奏手的拇指也轻轻收回，另外四指弯向掌心。');
  }
  return {
    ...base,
    version: 4,
    selectionX: median(stages[1].map((s) => s.leftPalm?.x ?? 0.7)),
    performance: {
      openValues: opened,
      closedValues: closed,
      open: opened.map((v, i) => closed[i] + (v - closed[i]) * 0.65),
      pinkyOpen:
        median(stages[1].map((s) => s.rightPinky ?? 0.95)) * 0.65 +
        median(stages[2].map((s) => s.rightPinky ?? 0.1)) * 0.35,
      pinkyClose:
        median(stages[1].map((s) => s.rightPinky ?? 0.95)) * 0.32 +
        median(stages[2].map((s) => s.rightPinky ?? 0.1)) * 0.68,
      close: opened.map((v, i) => closed[i] + (v - closed[i]) * 0.32),
    },
    bridge: (() => {
      const samples = stages[1],
        x = median(samples.map((s) => s.rightPalm?.x ?? 0.3)),
        leftX = median(samples.map((s) => s.leftPalm?.x ?? 0.7)),
        span = median(samples.map((s) => s.imageSpan ?? 0.12)),
        aspect = median(samples.map((s) => s.aspect ?? 1));
      const direction = x > leftX ? 1 : -1,
        room = direction > 0 ? 0.94 - x : x - 0.06;
      const enter = Math.min((span / aspect) * 0.8, room);
      return { x, direction, enter: Math.max(0.025, enter), leave: Math.max(0.015, enter * 0.5) };
    })(),
  };
}

// Each camera session prepares itself. No click-to-capture or uncalibrated path.
export class AutoHandSetup {
  constructor() {
    this.step = 0;
    this.stages = [[], [], []];
    this.ready = false;
    this.lastValid = -Infinity;
  }
  update(state, now) {
    if (!this.ready && now - this.lastValid > 220) this.stages[this.step] = [];
    if (this.ready) return { ready: true, profile: this.profile, progress: 1 };
    const l = state.left,
      r = state.right;
    const visible = l?.valid && (r?.geometryValid ?? r?.valid);
    const leftOpen = visible && l.longScores.every((v) => v > 0.48);
    const four = this.stages[0].length ? median(this.stages[0].map((s) => s.thumbMetric)) : null;
    const thumbReady = this.step === 0 ? l?.thumbMetric < 0.38 : l?.thumbMetric > four + 0.12;
    const rightReady =
      visible &&
      (this.step < 2
        ? r.longOpen === 4 && r.openness > 0.65 && r.thumbMetric > 0.12
        : r.longScores.every((v) => v < 0.48) &&
          r.openness < 0.45 &&
          r.thumbMetric < median(this.stages[1].map((s) => s.rightValues[0])) - 0.12);
    let hint = !visible
      ? '让双手完整入镜，手掌朝向摄像头。'
      : !leftOpen
        ? '选和弦的手伸开四根长手指。'
        : !thumbReady
          ? this.step === 0
            ? '选和弦的手收起拇指，只伸开其余四指。'
            : '现在把选和弦的手的拇指也伸开。'
          : !rightReady
            ? this.step < 2
              ? '演奏手放在画面中间附近，自然张开、略斜向镜头。'
              : '演奏的手拇指收回，四指轻轻弯向掌心。'
            : '保持一下，会自动进入下一步。';
    if (!leftOpen || !thumbReady || !rightReady) {
      if (now - this.lastValid > 180) this.stages[this.step] = [];
      return { ready: false, progress: 0, hint };
    }
    this.lastValid = now;
    const samples = this.stages[this.step];
    samples.push({
      thumbMetric: l.thumbMetric,
      longScores: l.longScores,
      openness: r.openness,
      rightValues: values(r),
      rightPinky: r.longScores[3],
      rightPalm: r.palm ?? { x: 0.3, y: 0.5 },
      leftPalm: l.palm ?? { x: 0.7, y: 0.5 },
      imageSpan: r.imageSpan ?? 0.12,
      aspect: state.aspect ?? 1,
      time: now,
    });
    const progress = Math.min(1, samples.length / 12, (now - samples[0].time) / 650);
    if (progress < 1) return { ready: false, progress, hint };
    if (this.step < 2) {
      this.step++;
      return { ready: false, progress: 0, changed: true, hint };
    }
    try {
      this.profile = fingerCalibration(this.stages);
      this.ready = true;
      return { ready: true, profile: this.profile, progress: 1 };
    } catch (error) {
      this.stages = [[], [], []];
      this.step = 0;
      return { ready: false, progress: 0, hint: error.message };
    }
  }
}
