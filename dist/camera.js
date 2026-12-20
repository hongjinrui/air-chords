import { CONNECTIONS, GestureController } from './gestures.js';
import { AutoHandSetup } from './hand-setup.js';
import { PerformanceGestures } from './performance-gestures.js';
import { assetURL } from './assets.js';
import { handIcon, poster } from './hands.js';
import { $, visible, text, toast } from './ui.js';

let pending;
export function detector() {
  if (!pending)
    pending = (async () => {
      const { FilesetResolver, HandLandmarker } = await import(
        assetURL('assets/vision/vision_bundle.mjs')
      );
      const files = await FilesetResolver.forVisionTasks('assets/vision/wasm');
      for (const key of Object.keys(files))
        if (typeof files[key] === 'string') files[key] = assetURL(files[key]);
      const options = {
        baseOptions: { modelAssetPath: assetURL('assets/vision/hand_landmarker.task'), delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.56,
        minHandPresenceConfidence: 0.52,
        minTrackingConfidence: 0.54,
      };
      try {
        return await HandLandmarker.createFromOptions(files, options);
      } catch {
        options.baseOptions.delegate = 'CPU';
        return await HandLandmarker.createFromOptions(files, options);
      }
    })().catch((error) => {
      pending = null;
      throw error;
    });
  return pending;
}
const messages = {
  NotAllowedError: '摄像头权限未开启。允许访问后重试，或直接使用键盘和触屏。',
  NotFoundError: '未找到摄像头。请连接设备后重试，或用键盘和触屏。',
  NotReadableError: '摄像头可能被占用。请关闭占用它的应用后重试。',
  OverconstrainedError: '当前摄像头不支持该画面尺寸，请换一个设备。',
  AbortError: '摄像头连接被中断，请重新开启。',
};

export class Camera {
  constructor(studio) {
    this.s = studio;
    this.id = 0;
    this.video = $('webcam');
    this.canvas = $('handCanvas');
    this.controller = new GestureController();
    this.player = new PerformanceGestures();
    this.showPoster();
  }
  showPoster() {
    $('poster').innerHTML = poster(this.s.swapped);
    $('swap').querySelector('span').textContent = this.s.swapped ? '已互换' : '左右互换';
  }
  async start() {
    if (this.busy || this.stream || this.s.locked) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      this.message('请用 HTTPS 或本地启动器开启摄像头。键盘和触屏仍可用。');
      return;
    }
    const stamp = ++this.id;
    this.busy = true;
    visible('startCamera', false);
    visible('stopCamera');
    this.message('请在浏览器中允许摄像头访问。');
    this.s.guitar.init().catch((e) => toast(e.message));
    let acquired;
    try {
      acquired = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 960 },
          height: { ideal: 540 },
          frameRate: { ideal: 30 },
        },
      });
      if (stamp !== this.id) {
        acquired.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = acquired;
      acquired.getVideoTracks()[0].addEventListener(
        'ended',
        () => {
          if (this.id === stamp) this.stop('摄像头已断开，请重新连接。');
        },
        { once: true },
      );
      this.message('正在本机加载双手识别模型…');
      this.video.srcObject = acquired;
      const [model] = await Promise.all([detector(), this.video.play()]);
      if (stamp !== this.id) return;
      if (this.s.locked) {
        this.stop('请先停止当前演奏，再切换输入。');
        return;
      }
      this.model = model;
      this.s.setInput('gesture');
      this.busy = false;
      this.lastVideo = -1;
      this.lastFrame = -1;
      visible('poster', false);
      visible('webcam');
      visible('handCanvas');
      visible('cameraStatus', false);
      visible('retry');
      this.reset();
      this.frame = requestAnimationFrame((t) => this.tick(t));
    } catch (e) {
      if (this.id === stamp)
        this.stop(messages[e.name] || '模型未能启动。请检查模型文件或切换浏览器，键盘仍可用。');
    }
  }
  message(s) {
    visible('cameraStatus');
    text('cameraStatus', s);
  }
  stop(message = '画面仅在本机处理') {
    this.lessonRequest = null;
    this.id++;
    this.busy = false;
    cancelAnimationFrame(this.frame);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    if (this.s.inputMode === 'gesture') {
      this.s.stop();
      this.s.setInput('keyboard');
    }
    this.profile = null;
    this.setup = null;
    this.s.handState = null;
    this.s.handMuted = false;
    for (const id of ['calibration', 'feedback', 'stopCamera', 'retry', 'handCanvas', 'webcam'])
      visible(id, false);
    visible('startCamera');
    visible('poster');
    this.message(message);
    this.showPoster();
  }
  reset() {
    this.s.stop();
    this.controller.reset();
    this.player.reset();
    this.s.handState = null;
    this.profile = null;
    this.lastSlot = null;
    this.setup = new AutoHandSetup();
    this.s.handMuted = false;
    this.heldReady = false;
    this.zone = 0;
    this.hold = null;
    this.wasVisible = false;
    this.fistAt = null;
    visible('calibration');
    visible('feedback', false);
    this.setupView();
  }
  setupView() {
    const { swapped } = this.s,
      n = this.setup.step,
      selection = swapped ? '右' : '左',
      play = swapped ? '左' : '右';
    const poses = [4, 5, 5],
      b = [5, 5, 0];
    const icons = [handIcon(poses[n], !swapped, '#ffbf6d'), handIcon(b[n], swapped, '#84dfc3')];
    $('pose').innerHTML = (swapped ? icons.reverse() : icons).join('');
    text(
      'stepTitle',
      n +
        1 +
        '/3 · ' +
        [
          selection + '手收拇指，' + play + '手张开',
          '两手五指全部张开',
          selection + '手保持，' + play + '手握拳',
        ][n],
    );
    text('stepHint', '双手完整入镜，保持片刻。');
    $('progress').value = 0;
  }
  tick(now) {
    if (!this.stream) return;
    if (document.hidden) {
      this.frame = requestAnimationFrame((t) => this.tick(t));
      return;
    }
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this.lastVideo && now - this.lastFrame > 22) {
      this.lastVideo = v.currentTime;
      this.lastFrame = now;
      try {
        const result = this.model.detectForVideo(v, now);
        this.process(result, now, v.videoWidth / v.videoHeight);
      } catch (e) {
        console.error(e);
        this.stop('手势识别中断，请重新开启摄像头。');
        return;
      }
    }
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }
  process(result, now, aspect) {
    const s = this.s,
      calibration = this.profile;
    const suppressed = !!this.setup || s.mode === 'demo' || ($('modal').open && !s.rehearsal?.active);
    const options = {
      swapped: s.swapped,
      mode: 'unified',
      worldLandmarks: result.worldLandmarks,
      aspect,
      sensitivity: s.sensitivity,
      calibration,
      suppress: suppressed,
    };
    const state = this.controller.update(result.landmarks, result.handedness, now, options);
    state.aspect = aspect;
    this.draw(result.landmarks, state.roles);
    if (suppressed) {
      this.player.reset();
      s.handState = null;
      this.heldReady = false;
      this.lastSlot = null;
      this.controller.syncChord(-1);
      if (this.setup && !$('modal').open) {
        const step = this.setup.step,
          res = this.setup.update(state, now);
        if (res.ready) {
          this.profile = res.profile;
          this.setup = null;
          this.controller.reset();
          visible('calibration', false);
          visible('feedback');
          s.refresh();
          if (this.lessonRequest != null) {
            s.lesson.begin(this.lessonRequest);
            this.lessonRequest = null;
          }
          toast('双手已就绪，先选音，再张掌停稳。');
        } else {
          if (this.setup.step !== step) this.setupView();
          else text('stepHint', res.hint);
          $('progress').value = res.progress;
        }
      }
      return;
    }
    const l = state.left,
      r = state.right;
    const hands = !!l?.geometryValid && !!r?.geometryValid;
    if (!hands) {
      if (this.wasVisible) {
        s.guitar.generation++;
        s.guitar.cancelPending('manual');
      }
      this.player.reset();
      this.lastSlot = null;
      this.controller.syncChord(-1);
      this.hold = this.fistAt = null;
    }
    this.wasVisible = hands;
    const locked = hands && state.leftStatus === '已锁定' && Number.isInteger(state.candidate);
    if (locked) this.lastSlot = state.candidate;
    const fist = l?.valid && l.count === 0;
    const thumb = l?.valid && l.count === 1 && l.fingers[0];
    if (!thumb) this.hold = null;
    if (!fist) this.fistAt = null;
    if (s.solo && hands) {
      if (thumb) {
        this.hold ??= now;
        if (now - this.hold > 480) {
          s.setBase((s.base + 6) % 24, true);
          this.hold = Infinity;
          this.lastSlot = null;
          this.controller.syncChord(-1);
        }
      } else if (fist) {
        this.fistAt ??= now;
        if (now - this.fistAt > 105) this.lastSlot = -1;
      }
      // Palm offset controls only the low string in solo mode. Hysteresis
      // prevents jitter near the two boundaries. Finger/tip roles stay fixed.
      const origin = calibration.selectionX,
        offset = (l.palm.x - origin) * (s.swapped ? -1 : 1);
      this.zone =
        offset > (this.zone === 1 ? 0.061 : 0.091)
          ? 1
          : offset < (this.zone === -1 ? -0.061 : -0.091)
            ? -1
            : 0;
      if (s.soloBass !== 5 + this.zone) {
        s.soloBass = 5 + this.zone;
        s.refresh();
      }
    }
    const ready =
      hands && this.lastSlot !== null && (locked || (fist && (!s.solo || this.lastSlot === -1)));
    s.handState = {
      calibrated: true,
      performanceValid: hands,
      selectionReady: ready,
      time: s.guitar.ctx?.currentTime ?? 0,
    };
    if (ready && (s.activeSlot !== this.lastSlot || !this.heldReady)) s.select(this.lastSlot, 'gesture');
    this.heldReady = ready;
    const action = hands ? this.player.update(state, now, { ...options, bassString: s.bass }) : {};
    s.handMuted = !!action.muted;
    if (!ready || !s.solo || $('technique').value !== 'express') this.startY = null;
    if (ready && action.action === 'pluck' && s.solo && $('technique').value === 'express')
      this.startY = l.palm.y;
    if (action.action && ready) s.perform(action, 'gesture');
    if (ready && this.startY != null && s.solo) {
      const delta = (this.startY - l.palm.y) / Math.max(0.04, l.imageSpan);
      s.express(Math.abs(delta) < 0.035 ? 0 : Math.max(-300, Math.min(300, delta * 245)));
    }
    const a = s.swapped ? '右手' : '左手',
      b = s.swapped ? '左手' : '右手';
    const value = s.solo ? `${s.fret} 品 · 拇指 ${s.bass} 弦` : s.chord.name;
    text(
      'selectInfo',
      a +
        ' · ' +
        (ready ? value + ' 已锁定' : s.solo && thumb ? '竖拇指保持半秒换把位' : state.leftStatus),
    );
    text('playInfo', b + ' · ' + (action.hint || r?.reason || '请让双手完整入镜'));
  }
  draw(landmarks, roles) {
    const c = this.canvas,
      d = Math.min(window.devicePixelRatio || 1, 2),
      w = Math.round(c.clientWidth * d),
      h = Math.round(c.clientHeight * d);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    const v = this.video,
      scale = Math.min(w / v.videoWidth, h / v.videoHeight);
    const dx = v.videoWidth * scale,
      dy = v.videoHeight * scale;
    const point = ({ x, y }) => [w / 2 + (0.5 - x) * dx, h / 2 + (y - 0.5) * dy];
    if (this.profile) {
      const b = this.profile.bridge,
        edge = point({ x: b.x + b.direction * b.enter, y: 0 })[0];
      ctx.fillStyle = '#ffb75740';
      ctx.fillRect(edge, 0, b.direction > 0 ? -edge : w - edge, h);
      if (this.s.solo) {
        ctx.fillStyle = '#81e4ce4d';
        for (const off of [-0.09, 0.09])
          ctx.fillRect(point({ x: this.profile.selectionX + off, y: 0 })[0], 0, d, h);
      }
    }
    landmarks.forEach((hand, i) => {
      const pts = hand.map(point);
      ctx.strokeStyle = ctx.fillStyle = roles.left === i ? '#ffbf64' : '#86ffdb';
      ctx.lineWidth = 1.5 * d;
      ctx.beginPath();
      for (const [a, b] of CONNECTIONS) {
        ctx.moveTo(...pts[a]);
        ctx.lineTo(...pts[b]);
      }
      ctx.stroke();
      for (const k of [0, 4, 8, 12, 16, 20]) {
        ctx.beginPath();
        ctx.arc(...pts[k], 2.6 * d, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}
