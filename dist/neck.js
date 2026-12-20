import { noteName } from './instrument.js';
import { STRING_KEYS } from './input-modes.js';
import { $, clamp } from './ui.js';

function gradient(ctx, x, y, x2, y2, colors) {
  const g = ctx.createLinearGradient(x, y, x2, y2);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
// Grain follows each piece of wood. It is regenerated only when the instrument resizes.
function wood(ctx, x, y, w, h, body) {
  let seed = 1584;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = gradient(
    ctx,
    x,
    y,
    x,
    y + h,
    body
      ? ['#8d4325', '#d28a49', '#e5a25b', '#b56831', '#844121']
      : ['#77462e', '#462718', '#60351e', '#48291b', '#653821', '#321c14'],
  );
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let k = 0; k < h * 4; k++) {
    const y0 = y + h * rand(),
      x0 = x + w * rand(),
      slope = rand() * 3 - 1.5;
    ctx.lineWidth = 0.15 + rand() ** 5 * 2.4;
    ctx.strokeStyle = rand() > 0.45 ? '#220802' : '#ffce88';
    ctx.globalAlpha = 0.02 + rand() * 0.15;
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.6, y0);
    ctx.bezierCurveTo(x0 - w * 0.4, y0 + slope * 2, x0, y0 - slope, x0 + w * 0.55, y0 + slope);
    ctx.stroke();
  }
  ctx.restore();
}
function body(ctx, w, h, end) {
  ctx.save();
  const x = end + (w - end) * 0.47,
    y = h / 2,
    r = Math.min(h * 0.56, (w - end) * 0.395);
  const left = end - (w - end) * 0.42;
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(w + 10, -20);
  ctx.lineTo(left + w * 0.125, -20);
  ctx.bezierCurveTo(left - w * 0.012, -h * 0.08, left - w * 0.075, h * 1.05, left + w * 0.13, h + 20);
  ctx.lineTo(w + 10, h + 20);
  ctx.closePath();
  for (const [line, color] of [
    [10, '#130904'],
    [8, '#835532'],
    [5, '#f6dfaf'],
    [2, '#3c2013'],
  ]) {
    ctx.lineWidth = line;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.clip();
  wood(ctx, left - 6, 0, w - left + 6, h, true);
  const edge = ctx.createRadialGradient(x, y, r, x, y, r * 2.5);
  edge.addColorStop(0, '#ffda9607');
  edge.addColorStop(1, '#311004cc');
  ctx.fillStyle = edge;
  ctx.fillRect(left - 6, 0, w - left + 6, h);
  for (const [scale, color] of [
    [1.19, '#291608'],
    [1.18, '#f5d297'],
    [1.16, '#522a13'],
    [1.146, '#d49254'],
    [1.12, '#31190d'],
    [1.109, '#ffe4a4'],
    [1.1, '#532613'],
    [1.045, '#f8d79a'],
    [1.034, '#482411'],
    [1.02, '#cb8a44'],
    [1, '#0d0805'],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r * scale, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.lineWidth = r * 0.034;
  ctx.strokeStyle = '#cfa974';
  ctx.setLineDash([1.4, 2.3]);
  ctx.beginPath();
  ctx.arc(x, y, r * 1.073, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);
  const shade = ctx.createRadialGradient(x - r * 0.05, y + r * 0.45, 0, x, y, r);
  shade.addColorStop(0, '#3a2112');
  shade.addColorStop(0.65, '#1c110b');
  shade.addColorStop(1, '#0a0604');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function drawWood(canvas, geo, base) {
  const { w, h, start, end, p, positions } = geo,
    scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  body(ctx, w, h, end);
  const y = h / 2 - p * 3.12,
    d = p * 6.24;
  ctx.shadowColor = '#100805c7';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#1a0c08';
  ctx.fillRect(-5, y - 3, end + 6, d + 7);
  ctx.shadowBlur = ctx.shadowOffsetY = 0;
  wood(ctx, 0, y, end, d, false);
  ctx.fillStyle = gradient(ctx, 0, y, 0, y + d, ['#27140566', '#120d0b55', '#24120d33', '#120b0977']);
  ctx.fillRect(0, y, end, d);
  ctx.fillStyle = gradient(ctx, 0, y, 0, y + d, ['#d49764', '#f1d7ad', '#71482e']);
  ctx.fillRect(0, y - 2, end, 2);
  ctx.fillRect(0, y + d, end, 2);
  for (let i = 0; i < positions.length; i++) {
    const x = positions[i],
      width = i === 0 && !base ? 9 : 4;
    ctx.fillStyle = gradient(
      ctx,
      x - width / 2,
      0,
      x + width / 2,
      0,
      i === 0 && !base
        ? ['#9e7956', '#fff3cc', '#cab38b']
        : ['#6a5744', '#e4ded2', '#a4927f', '#f1d8be', '#493624'],
    );
    ctx.shadowColor = '#100b08';
    ctx.shadowOffsetX = 1.5;
    ctx.shadowBlur = 3;
    ctx.fillRect(x - width / 2, y, width, d);
    ctx.shadowBlur = ctx.shadowOffsetX = 0;
    if (i > 0 && [0, 3, 5, 7, 9].includes((i + base) % 12)) {
      const cx = (positions[i - 1] + x) / 2;
      for (const off of (i + base) % 12 ? [0] : [-1, 1]) {
        ctx.fillStyle = '#ddcbb1c4';
        ctx.beginPath();
        ctx.arc(cx, h / 2 + p * off, Math.min(p * 0.21, 5.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = gradient(ctx, 0, 0, start, 0, ['#170f0c', '#23160ec9', '#23160e88']);
  ctx.fillRect(0, y, start - 5, d);
  const fade = gradient(ctx, 0, 0, 0, h, ['#0c0b0a70', '#0c0b0a00', '#0c0b0a00', '#0c0b0a7a']);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
}
export class Neck {
  constructor({ pick, strum, express }) {
    this.el = $('neck');
    this.el.innerHTML =
      '<canvas aria-hidden="true"></canvas><div class="wires"></div><div class="fingers"></div><div class="numbers"></div><div class="beacons" aria-hidden="true"></div>';
    this.canvas = this.el.querySelector('canvas');
    this.wires = this.el.querySelector('.wires');
    this.dots = this.el.querySelector('.fingers');
    this.numbers = this.el.querySelector('.numbers');
    this.beacons = this.el.querySelector('.beacons');
    this.express = express;
    this.pick = pick;
    this.strum = strum;
    this.holds = new Map();
    this.lit = [];
    new ResizeObserver(() => this.draw(true)).observe(this.el);
    this.el.addEventListener('pointerdown', (e) => this.down(e));
    this.el.addEventListener('pointermove', (e) => this.move(e));
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
      this.el.addEventListener(end, (e) => this.up(e));
    this.el.addEventListener('click', (e) => {
      if (e.detail === 0 && e.target.closest('button')) this.pick(+e.target.closest('button').dataset.s);
    });
  }
  render(state) {
    const old = this.state;
    this.state = state;
    this.draw(old?.base !== state.base || !old);
  }
  draw(force) {
    if (!this.state) return;
    const { chord, base, solo, fret, tuning, transpose, keyboard } = this.state;
    const el = this.el,
      w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const start = w < 480 ? 43 : 63,
      end = w * (w < 480 ? 0.76 : 0.725),
      p = (h - 28) / 6.28;
    const positions = Array.from(
      { length: 7 },
      (_, i) => start + ((end - start) * (1 - 2 ** (-i / 12))) / (1 - 2 ** -0.5),
    );
    this.geo = { w, h, start, end, p, positions };
    if (force) drawWood(this.canvas, this.geo, base);
    const center = (i) => (i === 0 ? (start + 20) / 2 : (positions[i - 1] + positions[i]) / 2);
    // Retain accessible string buttons while switching layouts, zooming or rotating.
    if (this.wires.childElementCount !== 6) {
      this.wires.innerHTML = Array.from(
        { length: 6 },
        (_, i) =>
          `<button class="wire" data-s="${i + 1}" style="--size:${(1.2 + i * 0.41).toFixed(2)}px"><span></span><b></b></button>`,
      ).join('');
    }
    if (force) {
      this.numbers.innerHTML = Array.from(
        { length: 6 },
        (_, i) => `<small style="left:${center(i + 1)}px">${base + i + 1}</small>`,
      ).join('');
    }
    let dots = '';
    for (let j = 0; j < 6; j++) {
      const string = j + 1,
        f = solo ? fret : chord.frets[5 - j];
      const y = h / 2 + (j - 2.5) * p,
        btn = this.wires.children[j];
      const n = noteName(tuning[5 - j] + Math.max(0, f) + transpose);
      btn.style.top = y + 'px';
      btn.style.height = p + 'px';
      btn.setAttribute('aria-label', string + '弦 ' + (f < 0 ? '不弹' : f + '品 ' + n));
      btn.classList.toggle('dead', f < 0);
      btn.querySelector('span').textContent = string;
      btn.querySelector('b').textContent = keyboard
        ? STRING_KEYS[5 - j]
        : ({ 1: '无名', 2: '中', 3: '食' }[string] ?? (string === this.state.bass ? '拇' : ''));
      if (f < 0 || f === 0) {
        dots += `<span class="open" style="top:${y}px;left:${center(0)}px">${f < 0 ? '×' : '○'}</span>`;
      } else if (f > base && f <= base + 6) {
        dots += `<span class="node ${solo ? 'ghost' : ''}" style="top:${y}px;left:${center(f - base)}px">${solo ? noteName(tuning[5 - j] + f + transpose, false) : f}</span>`;
      }
    }
    this.dots.innerHTML = dots;
    this.hint(this.target);
  }
  hint(target) {
    this.target = target;
    if (!this.geo) return;
    const strings = target?.strings ?? [];
    for (const btn of this.wires.children)
      btn.classList.toggle('wanted', strings.includes(+btn.dataset.s));
    const { h, p, start, positions } = this.geo;
    const base = this.state.base;
    this.beacons.innerHTML = (target?.notes ?? [])
      .map((n) => {
        if (n.fret && !(n.fret > base && n.fret <= base + 6)) return '';
        const x = n.fret
          ? (positions[n.fret - base - 1] + positions[n.fret - base]) / 2
          : (start + 20) / 2;
        const y = h / 2 + (n.string - 3.5) * p;
        return `<i style="left:${x}px;top:${y}px;width:${p * 0.98}px"></i>`;
      })
      .join('');
  }
  locate(e) {
    const rect = this.el.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    const { h, p, positions } = this.geo;
    const index = positions.findIndex((pt) => pt >= x);
    return {
      string: clamp(Math.round((y - h / 2) / p + 3.5), 1, 6),
      x,
      y,
      fret: index < 0 ? this.state.fret : index === 0 ? 0 : this.state.base + index,
    };
  }
  down(e) {
    if (e.button !== 0 || !this.geo) return;
    const loc = this.locate(e);
    this.el.setPointerCapture(e.pointerId);
    const isSolo = this.state.solo && loc.x <= this.geo.end;
    const hold = { ...loc, isSolo, done: false, at: e.timeStamp };
    this.holds.set(e.pointerId, hold);
    if (isSolo) {
      this.pick(loc.string, loc.fret);
      hold.done = true;
    } else
      hold.timer = setTimeout(() => {
        if (!hold.done) this.pick(loc.string);
        hold.done = true;
      }, 64);
  }
  move(e) {
    const hold = this.holds.get(e.pointerId);
    if (!hold) return;
    const loc = this.locate(e);
    if (hold.isSolo) {
      if ($('technique').value === 'express') {
        this.express(clamp(((hold.y - loc.y) / this.geo.p) * 115, -300, 300));
        return;
      }
      if (loc.fret !== hold.fret && loc.x <= this.geo.end && loc.string === hold.string) {
        this.pick(hold.string, loc.fret, hold.fret);
        hold.fret = loc.fret;
      }
      return;
    }
    if (!hold.done && Math.abs(loc.y - hold.y) > this.geo.p * 0.8) {
      hold.done = true;
      hold.swept = true;
      const speed = Math.abs(loc.y - hold.y) / Math.max(10, e.timeStamp - hold.at);
      this.strum(loc.y > hold.y ? 'down' : 'up', clamp(0.56 + speed * 0.29, 0.56, 0.98));
    } else if (hold.done && !hold.swept && hold.string !== loc.string) {
      const dir = Math.sign(loc.string - hold.string);
      for (let i = hold.string + dir; i !== loc.string + dir; i += dir) this.pick(i);
      hold.string = loc.string;
    }
  }
  up(e) {
    const hold = this.holds.get(e.pointerId);
    if (!hold) return;
    if (hold.isSolo) this.express(0);
    this.holds.delete(e.pointerId);
    clearTimeout(hold.timer);
    if (!hold.done && e.type === 'pointerup') this.pick(hold.string);
  }
  flash(strings) {
    for (const s of strings) {
      const btn = this.wires.children[s - 1];
      if (!btn) continue;
      clearTimeout(this.lit[s]);
      btn.classList.add('vibrate');
      this.lit[s] = setTimeout(() => btn.classList.remove('vibrate'), 380);
    }
  }
}
