/**
 * Optional integration test. Supply playwright-core 1.50+ externally.
 * It uses a fresh headless profile, generated keypoints, and a fake video stream.
 * No real camera or microphone is opened.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync, mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { sessionPlan } from '../dist/chart.js';
import { slotsFor } from '../dist/gestures.js';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = fileURLToPath(new URL('../', import.meta.url));
// Edge's built-in fake device can stop without producing a frame. Generate
// a repeatable 640x360 YUV stream entirely in the system temporary directory.
const temp = mkdtempSync(join(tmpdir(), 'air-chords-browser-'));
const cameraFile = join(temp, 'camera.y4m');
const sequence = [Buffer.from('YUV4MPEG2 W640 H360 F24:1 Ip A1:1 C420jpeg\n')];
for (let i = 0; i < 12; i++) {
  const frame = Buffer.alloc((640 * 360 * 3) / 2, 128);
  frame.fill(65 + i, 0, 640 * 360);
  frame.fill(190, 640 * (60 + i * 8), 640 * (70 + i * 8));
  sequence.push(Buffer.from('FRAME\n'), frame);
}
writeFileSync(cameraFile, Buffer.concat(sequence));
const server = spawn(
  process.env.PYTHON || 'python',
  ['-X', 'utf8', 'run.py', '--port', '0', '--no-browser'],
  { cwd: root, stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true },
);
let browser;
function shape(cx, cy, pose, dir) {
  const [thumb, ...f] = pose;
  const x = (t) => cx + t * dir;
  const y = (t) => cy + t;
  const p = [
    { x: cx, y: y(0.09) },
    { x: x(0.034), y: y(0.04) },
    { x: x(0.057), y: y(0.016) },
    { x: x(thumb ? 0.087 : 0.012), y: y(-0.005) },
    { x: x(thumb ? 0.13 : -0.018), y: y(-0.018) },
  ];
  for (let i = 0; i < 4; i++) {
    const xi = x(0.054 - 0.036 * i);
    p.push(
      { x: xi, y: y(-0.03) },
      { x: xi, y: y(-0.091) },
      { x: xi, y: y(f[i] ? -0.127 : -0.06) },
      { x: xi, y: y(f[i] ? -0.16 : -0.016) },
    );
  }
  return p.map((v) => ({ ...v, z: 0 }));
}
const mock =
  String(shape) +
  `
export const FilesetResolver={forVisionTasks:async()=>({})};
export const HandLandmarker={createFromOptions:async()=>({detectForVideo(){
 const {l,r,swap}=window.hands||{};
 return {landmarks:[l?shape(swap?.31:.69,.5,l,swap?1:-1):null,r?shape(swap?.69:.31,.5,r,swap?-1:1):null].filter(Boolean),worldLandmarks:[],handedness:[]};
}})};`;
const faults = [];
async function player(url, offline = false) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, offline });
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => {
    faults.push(e.message.slice(0, 300));
    console.warn('Page', e.message.slice(0, 250));
  });
  p.on('requestfailed', (req) => {
    if (/^https?:/.test(req.url()))
      console.warn('Request', req.url().slice(0, 160), req.failure()?.errorText);
  });
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.warn('Console', msg.text().slice(0, 350));
  });
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && (offline || new URL(r.url()).origin !== new URL(url).origin))
      faults.push('external request ' + r.url());
  });
  await p.goto(url);
  await p.waitForSelector('.tick');
  const click = (id) => p.locator('#' + id).click();
  const key = (k) => p.keyboard.press(k);
  const check = (id, needle) =>
    p.waitForFunction(
      ([id, str]) => document.getElementById(id)?.textContent.includes(str),
      [id, needle],
    );
  for (const width of [320, 390, 768, 1280, 1440]) {
    await p.setViewportSize({ width, height: 840 });
    for (const id of ['chordMode', 'soloMode']) {
      await click(id);
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'page overflow ' + width,
      );
    }
  }
  await click('chordMode');
  for (const [i, keys] of [
    ['q', 'h', 'Space', 'Semicolon'],
    ['q', 'Space', 'j', 'k', 'l', 'm'],
    ['q', 'h', 's', 'y', 'Shift+h', 'Quote'],
    ['0', 'l', 'l', 'q', 'l', 'e', 'l'],
  ].entries()) {
    await click('course');
    await p.locator('[data-lesson="' + i + '"]').click();
    await p.waitForSelector('#lesson:not([hidden])');
    for (const k of keys) await key(k);
    await check('lessonStep', '完成');
    await click('closeLesson');
  }
  await click('listen');
  await check('report', '示范');
  await click('pause');
  await click('faster');
  await click('pause');
  await click('stop');
  await click('convert');
  await p.selectOption('#newPattern', 'down-4');
  await p.fill('#changes', 'C');
  await p.fill('#newBpm', '160');
  await click('build');
  await click('practice');
  await check('report', '高亮');
  for (let n = 0; n < 4; n++) await key('h');
  await check('content', '100%');
  await click('dismiss');
  await p.selectOption('#level', 'score');
  await click('practice');
  await p.waitForSelector('.stats:visible');
  assert.equal(await p.locator('.result strong').innerText(), '0%');
  assert.equal(await p.locator('.stats b').nth(2).innerText(), '4');
  await click('dismiss');
  // No annotated harmony, so the reader must open TAB and never invent an attack at a tie.
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
 <score-partwise><work><work-title>跨小节延音</work-title></work>
 <part-list><score-part id="P1"><part-name>练习</part-name></score-part></part-list>
 <part id="P1"><measure><attributes><divisions>4</divisions><time><beats>6</beats><beat-type>8</beat-type></time></attributes>
 <direction><sound tempo="78"/></direction>
 <note><pitch><step>E</step><octave>4</octave></pitch><duration>12</duration><tie type="start"/><lyric><text>风</text></lyric></note>
 </measure><measure>
 <note><pitch><step>E</step><octave>4</octave></pitch><duration>6</duration><tie type="stop"/></note>
 <note><pitch><step>G</step><octave>4</octave></pitch><duration>5</duration><lyric><text>起</text></lyric></note>
 <note><rest/><duration>1</duration></note></measure></part></score-partwise>`;
  const upload = (source) =>
    p.setInputFiles('#file', {
      name: 'song.musicxml',
      mimeType: 'application/xml',
      buffer: Buffer.from(source),
    });
  await click('library');
  await upload(xml.replace('type="stop"', 'type="start"'));
  await click('readXml');
  await check('xmlError', '延音线');
  await click('xmlBack');
  await upload(xml);
  await click('readXml');
  await check('songName', '跨小节延音');
  assert.equal(await p.inputValue('#part'), 'tab');
  assert.equal(await p.innerText('#bpm'), '52');
  assert.equal(await p.locator('#timeline .tabStrings b').count(), 2);
  assert.equal(await p.locator('#timeline .held').count(), 21);
  assert.equal(await p.locator('#timeline .tick em').last().innerText(), '休');
  await click('practice');
  await check('report', '高亮');
  await key('0');
  await key('l');
  await check('lyric', '起');
  await key('e');
  await key('l');
  await check('content', '100%');
  await click('dismiss');
  await click('library');
  await p.locator('[data-load="0"]').click();
  await check('songName', '晚风来信');
  await click('listen');
  await check('report', '示范');
  await key('Escape');
  await check('report', '已停止');
  await click('record');
  await click('startTake');
  await key('h');
  await p.waitForTimeout(200);
  await key('Semicolon');
  await click('record');
  await p.waitForSelector('#review:visible');
  const bytes = await p
    .locator('#review')
    .evaluate(async (el) =>
      new Uint8Array(await (await fetch(el.src)).arrayBuffer()).slice(0, 4).join(','),
    );
  assert.equal(bytes, '82,73,70,70');
  await click('dismiss');
  await click('library');
  await p.locator('[data-load="0"]').click();
  await check('songName', '晚风来信');
  // Exercise the bundled WASM, model and GPU/CPU fallback before substituting the detector.
  await click('startCamera');
  await p.waitForFunction(
    () =>
      !document.getElementById('calibration').hidden || !document.getElementById('startCamera').hidden,
    null,
    { timeout: 35000 },
  );
  assert.ok(await p.locator('#calibration').isVisible(), await p.innerText('#cameraStatus'));
  await p.waitForTimeout(600);
  assert.ok(await p.locator('#calibration').isVisible());
  await click('stopCamera');
  assert.equal(await p.locator('#webcam').evaluate((v) => v.srcObject), null);
  if (!offline) {
    await p.route('**/assets/vision/vision_bundle.mjs', (r) =>
      r.fulfill({ body: mock, contentType: 'text/javascript' }),
    );
    await p.reload();
    await p.waitForSelector('.tick');
    const open = [1, 1, 1, 1, 1],
      closed = [0, 0, 0, 0, 0],
      one = [0, 1, 0, 0, 0],
      four = [0, 1, 1, 1, 1];
    const pose = async (l, r, swap = false) => p.evaluate((o) => (window.hands = o), { l, r, swap });
    await click('startCamera');
    await p.waitForSelector('#calibration');
    await pose(open, open);
    await p.waitForTimeout(850);
    assert.match(await p.innerText('#stepTitle'), /1\/3/);
    await pose(four, open);
    await check('stepTitle', '2/3');
    await pose(open, open);
    await check('stepTitle', '3/3');
    await pose(open, closed);
    await p.waitForSelector('#feedback:visible');
    await pose(one, open);
    await check('selectInfo', 'C 已锁定');
    await check('playInfo', '快扫');
    await key('w');
    await key('h');
    assert.equal(await p.innerText('#chordName'), 'C');
    await click('practice');
    await check('report', '高亮');
    await pose(one, four);
    await check('report', '1/87');
    await pose(one, open);
    await p.waitForTimeout(300);
    await pose(one, [1, 0, 1, 1, 1]);
    await check('report', '2/87');
    await pose(null, null);
    await check('playInfo', '入镜');
    await pose(one, [1, 1, 0, 1, 1]);
    await p.waitForTimeout(420);
    assert.match(await p.innerText('#report'), /2\/87/);
    await pose(one, open);
    await p.waitForTimeout(450);
    await pose(one, [1, 1, 0, 1, 1]);
    await check('report', '3/87');
    await click('stop');
    await pose([1, 0, 0, 0, 1], open);
    await check('selectInfo', 'Am7 已锁定');
    await click('soloMode');
    await pose(closed, open);
    await check('selectInfo', '0 品');
    await click('practice');
    await check('report', '高亮');
    await pose(closed, [1, 1, 1, 0, 1]);
    await check('report', '1/44');
    await click('stop');
    await click('swap');
    await pose(four, open, true);
    await check('stepTitle', '2/3');
    await p
      .locator('#webcam')
      .evaluate((v) => v.srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended')));
    await check('cameraStatus', '已断开');
    await key('q');
    await key('l');
    assert.ok(await p.locator('#shortcuts').isVisible());
  }
  await p.close();
  assert.deepEqual(faults, []);
  console.log('PASS', url);
}
// Touch the real fretboard during a responsive layout transition. A detached
// button, a lingering overlay or an offscreen target must fail this exercise.
async function touch(url) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  page.setDefaultTimeout(7000);
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 300)));
  try {
    await page.goto(url);
    await page.waitForSelector('.tick');
    const tap = (id) => page.locator('#' + id).tap();
    const start = async () => {
      await tap('practice');
      await page.waitForFunction(() => document.querySelector('#report').textContent.includes('高亮'));
    };
    const tapVisible = async (locator) => {
      const rect = await locator.boundingBox();
      assert.ok(rect && rect.y > 0 && rect.y + rect.height < 844);
      await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
    };
    await start();
    for (const string of [5, 3, 2, 3, 2, 1, 3])
      await tapVisible(page.locator('.wire[data-s="' + string + '"]'));
    assert.match(await page.innerText('#report'), /6\/87/);
    await tap('stop');
    await tap('soloMode');
    await start();
    for (let i = 0; i < 5; i++) await tapVisible(page.locator('.beacons i').first());
    assert.match(await page.innerText('#report'), /5\/44/);
    await tap('stop');
    await page.setViewportSize({ width: 320, height: 660 });
    await page.waitForFunction(() =>
      ['.fingers', '.numbers', '.pads', '.wire'].every((q) => {
        const e = document.querySelector(q);
        return e.scrollWidth <= e.clientWidth + 1;
      }),
    );
    assert.deepEqual(faults, []);
    console.log('PASS touch, multi-string picking and TAB positions');
  } finally {
    await page.close();
  }
}

// Drive real keyboard events through the complete library. This checks input
// routing and phrase transitions in wait mode, not human timing or accuracy.
async function repertoire(url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.setDefaultTimeout(6500);
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 300)));
  try {
    const json = (name) => JSON.parse(readFileSync(join(root, 'dist', 'songbook', name), 'utf8'));
    const click = (id) => page.locator('#' + id).click();
    const key = (k) => page.keyboard.press(k);
    const entries = json('index.json');
    await page.goto(url);
    await page.waitForSelector('.tick');
    let total = 0,
      voices = 0;
    for (const [i, entry] of entries.entries()) {
      const score = json(entry.file);
      await click('library');
      await page.locator('[data-load="' + i + '"]').click();
      await page.waitForFunction(
        (title) => document.querySelector('#songName').textContent === title,
        score.title.split(' · ')[0],
      );
      for (const part of entry.tab ? ['chords', 'tab'] : ['chords']) {
        await page.selectOption('#part', part);
        await click('practice');
        await page.waitForFunction(() => document.getElementById('report').textContent.includes('高亮'));
        const { targets } = sessionPlan(score, { part, level: 'wait', countIn: false });
        let last = null;
        for (const t of targets) {
          if (part === 'chords') {
            if (t.chord !== last) {
              await key('qweasd'[slotsFor(score).indexOf(t.chord)]);
              last = t.chord;
            }
            const keys =
              t.action === 'pluck'
                ? t.strings.map((s) => 'uiojkl'[6 - s])
                : [{ down: 'h', up: 'y', cut: 'Semicolon', body: 'b', chuck: 'Quote' }[t.action]];
            for (const k of keys) await key((t.muted ? 'Shift+' : '') + k);
          } else {
            for (const { string, fret } of t.notes) {
              if (fret !== last) {
                if (fret > 6 || last > 6) await key('zxcv'[Math.max(0, Math.floor((fret - 1) / 6))]);
                await key(fret ? 'qweasd'[(fret - 1) % 6] : '0');
                last = fret;
              }
              await key('uiojkl'[6 - string]);
            }
          }
        }
        await page.waitForSelector('.stats');
        assert.equal(await page.locator('.result strong').innerText(), '100%', entry.file + ' ' + part);
        assert.equal(+(await page.locator('.stats p b').first().innerText()), targets.length);
        total += targets.length;
        voices++;
        await click('dismiss');
      }
    }
    assert.deepEqual(faults, []);
    console.log('PASS', entries.length, 'songs,', voices, 'parts,', total, 'player targets');
  } finally {
    await page.close();
  }
}
try {
  const [line] = await once(server.stdout, 'data');
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
  assert.ok(url, 'local server did not return its URL');
  browser = await chromium.launch({
    headless: true,
    channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
    args: [
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-video-capture=' + cameraFile,
      '--use-fake-ui-for-media-stream',
      '--enable-unsafe-swiftshader',
    ],
  });
  await player(url);
  await touch(url);
  if (process.argv.includes('--all-songs')) await repertoire(url);
  const offline = new URL('../Air-Chords.html', import.meta.url);
  if (existsSync(offline)) await player(offline.href, true);
} finally {
  await browser?.close();
  server.kill();
  unlinkSync(cameraFile);
  rmdirSync(temp);
}
