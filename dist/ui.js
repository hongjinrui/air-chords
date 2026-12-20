export const $ = (id) => document.getElementById(id);
export const html = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export const options = (items, value) =>
  items
    .map((v) => {
      let [key, name] = Array.isArray(v) ? v : [v, v];
      return `<option value="${html(key)}" ${value === key ? 'selected' : ''}>${html(name)}</option>`;
    })
    .join('');
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const paths = {
  wave: 'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',
  book: 'M12 6c-3-2-7-2-10-2v15q6-1 10 1 4-2 10-1V4q-6 0-10 2v14',
  sheet: 'M6 4h15v17H6zM3 8h5M3 13h5M3 17h5M12 9h5m-5 4h5m-5 4h3',
  hat: 'M2 9 12 4l10 5-10 5zm4 3v5q6 5 12 0v-5m4-3v7',
  volume: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  silent: 'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  gear: 'M10 2h4l.6 2.3 2.2 1.3 2.2-.8 2 3.4-1.8 1.7v3.9l1.8 1.8-2 3.4-2.4-.7-2.1 1.2L14 22h-4l-.6-2.5-2.1-1.2L5 19l-2-3.4 1.8-1.8V10L3 8.2l2-3.4 2.3.8 2.1-1.3zM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  chevron: 'm6 9 6 6 6-6',
  close: 'M6 6l12 12M6 18 18 6',
  ear: 'M3 16v-4a9 9 0 0 1 18 0v4M3 14q0-3 4-1v7q-4 1-4-2zm18 0q0-3-4-1v7q4 1 4-2z',
  guitar:
    'm14 12 7-7-2-2-7 7q-5-1-5 3-6 1-4 6t8 0q5 0 3-7zm-4 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2M5 16l3 3m8-14 3 3',
  tune: 'M4 7h10m4 0h2M4 17h3m4 0h9M14 5h4v4h-4zM7 15h4v4H7z',
  rhythm:
    'M9 18V5l12-2v13M9 9l12-2M9 18a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0M21 16a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0',
  edit: 'm4 16 12-12q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
  camera: 'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2zM16 10l6-4v12l-6-4',
  swap: 'M3 8h17l-4-4m5 12H4l4 4',
  refresh: 'M3 12a9 9 0 1 1 2.5 6M3 5v7h7',
  keyboard: 'M2 5h20v14H2zM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  metro: 'M5 21 10 3h4l5 18zM7 16h10m-5 0 9-11M18 7l2 2',
  repeat: 'M3 11V9q0-3 3-3h13l-3-3m5 10v2q0 3-3 3H5l3 3M16 9l3-3M5 18l3-3',
  play: 'M6 4l13 8-13 8z',
  start: 'M5 13v7M10 10v10m5-14v14m5-17v17',
  stop: 'M5 5h14v14H5z',
  pause: 'M8 5v14m8-14v14',
  duet: 'M2 9v5m4-9v14m4-12v10m4-8v5m4-8v12m4-8v4',
  external: 'M6 18 18 6H7m11 0v11',
  down: 'M12 3v18m-7-7 7 7 7-7',
  up: 'M12 21V3m-7 7 7-7 7 7',
  upload: 'M4 15v5h16v-5M12 16V3l-5 5m5-5 5 5',
  download: 'M4 15v5h16v-5M12 3v12l-5-5m5 5 5-5',
  check: 'm4 12 5 5L20 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  dot: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
};
export const icon = (name) =>
  `<svg class="ic ${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export function initIcons() {
  document.querySelectorAll('[data-ic]').forEach((i) => (i.outerHTML = icon(i.dataset.ic)));
}
export const listen = (id, fn, type = 'click') => $(id).addEventListener(type, fn);
export const text = (id, value) => {
  if ($(id).textContent !== String(value)) $(id).textContent = value;
};
export const visible = (id, show = true) => {
  $(id).hidden = !show;
};
export const pressed = (id, on) => $(id).setAttribute('aria-pressed', String(!!on));
export function modal(title, body, wide = false) {
  text('heading', title);
  $('content').innerHTML = body;
  $('modal').classList.toggle('wide', wide);
  if (!$('modal').open) $('modal').showModal();
  $('content').scrollTop = 0;
}
export function close() {
  $('modal').close();
}
let timer;
export function toast(s) {
  clearTimeout(timer);
  text('toast', s);
  visible('toast');
  timer = setTimeout(() => visible('toast', false), 3500);
}
export function saveAs(blob, file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export function store(key, value) {
  try {
    localStorage.setItem('ac1-' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('ac1-' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function cover(index) {
  const [sky, light, back, near] = [
    ['#483655', '#ffb573', '#bb695b', '#402b3a'],
    ['#202754', '#f2c899', '#59598a', '#1a1c35'],
    ['#155456', '#cef0cd', '#478f83', '#203742'],
    ['#39345d', '#ee9983', '#714a74', '#29233d'],
    ['#29304a', '#efca8a', '#c17246', '#382a32'],
    ['#194162', '#edeeb9', '#458491', '#172931'],
  ][index % 6];
  const key = `art${index}x${++artId}`;
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="${key}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".68" stop-color="${light}"/></linearGradient></defs><path fill="url(#${key})" d="M0 0H80V80H0Z"/><circle cx="${index % 2 ? 27 : 51}" cy="30" r="${index % 3 ? 10 : 14}" fill="#ffe3ac"/><path fill="${back}" d="M-1 48 13 39 24 45 31 42 44 49 67 34 81 41V80H0"/><path fill="${sky}" opacity=".62" d="M0 48 10 52 28 46 47 56 80 43V80H0"/><path fill="${light}" opacity=".6" d="M0 54H80V80H0z"/><path stroke="#fff3b1" stroke-width=".9" d="M39 56h17m-10 2h15m-20 2h12m-5 2h17M38 64h15"/><path fill="${near}" d="M0 42 13 52 19 54 31 63 42 65 10 66 22 69 47 72 80 58V80H0"/><path fill="none" stroke="${near}" d="M12 24q3 0 4 3 2-3 5-4m-3-5q2 0 3 2 2-2 4-3"/></svg>`;
}
let artId = 0;
