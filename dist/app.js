import { $, pressed, listen, close, toast, store, initIcons } from './ui.js';
import { Studio } from './studio.js';
import { assetURL } from './assets.js';

import { panels } from './panels.js';
import { Take } from './take.js';
import { Lesson } from './lesson.js';
initIcons();
const s = new Studio(),
  p = s.conductor;
panels(s);
s.take = new Take(s);
s.lesson = new Lesson(s);
$('manualLink').href = assetURL('manual.html');
listen('startCamera', () => s.camera.start());
listen('stopCamera', () => s.camera.stop());
listen('retry', () => s.camera.reset());
listen('swap', () => {
  s.swapped = !s.swapped;
  store('swap', s.swapped);
  s.camera.showPoster();
  if (s.inputMode === 'gesture') s.camera.reset();
  s.refresh();
  toast(
    s.mapHands(s.swapped && s.inputMode === 'keyboard' ? '右手选音，左手演奏' : '左手选音，右手演奏'),
  );
});
listen('home', () => {
  s.endLesson();
  window.scrollTo({ top: 0 });
});
listen('dismiss', close);
listen('modal', (e) => {
  const r = $('modal').getBoundingClientRect();
  if (
    e.target === $('modal') &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    close();
});
listen('volume', (e) => s.volume(e.target.value), 'input');
listen('volumeToggle', () => s.volume(s.guitar.volume ? 0 : s.previousVolume || 60));
listen('expand', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast('浏览器未允许全屏，可以使用 F11。');
  }
});
listen('pads', (e) => {
  const btn = e.target.closest('button');
  if (btn) s.select(+btn.dataset.slot, 'keyboard');
});
listen('keypads', (e) => {
  const btn = e.target.closest('button');
  if (btn) s.shortcut(btn.dataset.act);
});
listen(
  'tone',
  async (e) => {
    s.guitar.damp();
    s.guitar.instrument = +e.target.value;
    try {
      await s.guitar.init();
      if ((await s.guitar.loading) === 'synth') toast('部分音色缺失，已使用本机合成。');
    } catch (err) {
      toast(err.message);
    }
  },
  'change',
);
listen(
  'technique',
  () => {
    s.resetIntervals();
    s.guitar.damp();
    if ($('technique').value === 'legato') toast('先拨一次弦，趁余音还在时换品，音高会顺着选品移动。');
    if ($('technique').value === 'express')
      toast(
        s.inputMode === 'gesture'
          ? s.mapHands('拨弦后上下移动左掌推揉，保持选品手形。')
          : '按住品位上下拖动，或按 [ 和 ] 推揉。',
      );
  },
  'change',
);
listen('articulate', () => {
  p.articulate = !p.articulate;
  store('articulate', p.articulate);
  p.buttons();
  toast(p.articulate ? '命中起音后按原谱添加装饰音' : '自行选择技法，仍按起音判定');
});
listen('base', (e) => s.setBase(+e.target.value), 'change');
listen('higher', () => s.setBase(s.base + 6));
listen('lower', () => s.setBase(s.base - 6));
listen('chordMode', () => {
  s.endLesson();
  s.setSolo(false);
  if (p.part === 'tab') p.setPart('chords');
});
listen('soloMode', () => {
  s.endLesson();
  s.setSolo(true);
  if (p.hasTab) p.setPart('tab');
});
listen('slower', () => p.setBpm(s.bpm - 4));
listen('faster', () => p.setBpm(s.bpm + 4));
listen('click', () => {
  p.click = !p.click;
  pressed('click', p.click);
  toast(p.click ? '播放时加入节拍器' : '已关闭示范节拍器，跟拍练习仍有节拍提示');
});
listen(
  'part',
  (e) => {
    s.endLesson();
    p.setPart(e.target.value);
  },
  'change',
);
listen(
  'level',
  (e) => {
    p.level = e.target.value;
    p.render();
  },
  'change',
);
listen('duet', () => {
  p.duet = !p.duet;
  pressed('duet', p.duet);
  toast(p.duet ? '合奏开启，另一个声部由吉他伴奏' : '仅演奏所选声部');
  p.render();
});
listen('prev', () => p.seek(p.bar - 1));
listen('next', () => p.seek(p.bar + 1));
listen('listen', () => p.startRun('demo'));
listen('practice', () => p.startRun('follow'));
listen('pause', () => p.pause());
listen('stop', () => s.stop());
listen('timeline', (e) => {
  const btn = e.target.closest('[data-bar]');
  if (btn && !s.locked) p.seek(+btn.dataset.bar);
});
document.addEventListener('keydown', (e) => {
  if (e.code === 'Tab') s.tabNavigation = true;
  s.key(e);
});
document.addEventListener('pointerdown', () => {
  s.tabNavigation = false;
});
document.addEventListener('pointerdown', () => s.guitar.init().catch(() => {}), { once: true });
document.addEventListener('keyup', (e) => {
  if (s.inputMode === 'keyboard' && ['BracketLeft', 'BracketRight'].includes(e.code)) s.express(0);
  s.shifts.delete(e.code);
  s.muteUI();
});
window.addEventListener('blur', () => {
  s.shifts.clear();
  s.muteUI();
});
document.addEventListener('change', (e) => {
  if (!e.target.closest('dialog') && e.target.matches('select')) e.target.blur();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (p.active && !p.paused) p.pause();
  else if (!p.active) s.stop();
  s.guitar.damp();
});
window.addEventListener('pagehide', () => {
  s.camera.stop();
  s.stop();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && s.take.active && !$('modal').open) s.take.stop();
});
s.initLibrary();
s.guitar.prime();
