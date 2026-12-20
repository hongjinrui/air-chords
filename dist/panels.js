import { CHORDS, DEFAULT_SLOTS, chordIndex, slotsFor } from './gestures.js';
import { TUNINGS } from './instrument.js';
import { Rehearsal } from './rehearsal.js';
import { CHORD_KEYS, rightInstruction } from './input-modes.js';
import { validateScore } from './scores.js';
import { PATTERNS, METERS } from './rhythms.js';
import { assetURL } from './assets.js';
import { measures, voicesOf } from './chart.js';
import { arrange } from './composer.js';
import { openMusicXML, convertMusicXML } from './musicxml.js';
import {
  $,
  icon,
  html,
  options,
  visible,
  modal,
  listen,
  text,
  close,
  toast,
  store,
  saveAs,
  cover,
  read,
} from './ui.js';

const cleanName = (title) => title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 70);
const download = (score) =>
  saveAs(
    new Blob([JSON.stringify(score, null, 2)], { type: 'application/json' }),
    cleanName(score.title) + '.json',
  );
const button = (id, title, ic, cls = 'soft') =>
  `<button id="${id}" class="${cls}">${ic ? icon(ic) : ''}${title}</button>`;
const select = (id, label, items, value) =>
  `<label>${label}<select id="${id}">${options(items, value)}</select></label>`;
export function panels(s) {
  const p = s.conductor;
  function library() {
    if (s.locked) {
      toast('请先停止当前练习。');
      return;
    }
    modal(
      '曲谱库',
      `<div class="line"><input id="query" type="search" class="grow" placeholder="搜索曲名或拍号" aria-label="搜索曲谱">${button('importScore', '导入 JSON / MusicXML', 'upload')}</div>
   <div id="shelf" class="stack"></div><div class="line">${button('compose', '和弦转谱', 'edit', 'gold')}${s.score ? button('exportScore', '下载当前谱', 'download') : ''}</div>
   <small>导入内容只保存在当前浏览器。请另存重要作品，清理站点数据会删除本地曲谱。</small>`,
    );
    const draw = () => {
      const q = $('query').value.trim().toLowerCase();
      const list = [...s.library, ...s.imports];
      $('shelf').innerHTML =
        list
          .map((e, i) => {
            const local = i >= s.library.length;
            const voices = local ? voicesOf(e) : { tab: e.tab, chords: true };
            if (![e.title, e.meter, e.key, e.song].join(' ').toLowerCase().includes(q)) return '';
            return `<div class="line"><button data-load="${i}" class="item grow" aria-pressed="${s.score?.title === e.title}"><span class="cover">${cover(i)}</span><span><b>${html(e.title)}</b><small>${[local ? '本地' : null, e.meter, e.bpm + ' BPM', voices.tab ? (voices.chords ? '伴奏 + 旋律' : '旋律独奏') : '伴奏', e.vocalMode === 'vocal' ? '歌词' : null].filter(Boolean).map(html).join(' · ')}</small></span>${icon('right')}</button>${local ? '<button data-remove="' + (i - s.library.length) + '" class="icon" aria-label="删除本地谱">' + icon('close') + '</button>' : ''}</div>`;
          })
          .join('') || '<p>没有匹配的曲谱，试试别的关键词。</p>';
    };
    draw();
    listen('query', draw, 'input');
    listen('shelf', async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.load != null) {
        close();
        await s.load(+btn.dataset.load);
        return;
      }
      if (btn.dataset.remove != null) {
        const i = +btn.dataset.remove;
        if (btn.dataset.confirm !== 'yes') {
          btn.dataset.confirm = 'yes';
          btn.textContent = '确认删除';
          return;
        }
        s.imports.splice(i, 1);
        store('imports', s.imports);
        draw();
      }
    });
    if ($('exportScore')) listen('exportScore', () => download(s.score));
    listen('importScore', () => $('file').click());
    listen('compose', compose);
  }
  listen('library', library);
  listen('choose', library);
  listen(
    'file',
    async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      e.target.value = '';
      try {
        if (file.size > 8000000) throw new Error('谱面超过 8 MB，请按乐章分开导入。');
        if (/\.mxl$/i.test(file.name))
          throw new Error('请将压缩的 MXL 重新导出为未压缩的 MusicXML 文件。');
        const source = (await file.text()).replace(/^\uFEFF/, '');
        if (s.locked || !$('modal').open) return;
        if (source.trimStart().startsWith('<') || /\.(musicxml|xml)$/i.test(file.name)) {
          xmlOptions(openMusicXML(source, file.name));
          return;
        }
        if (file.size > 2000000) throw new Error('JSON 谱面超过 2 MB，请按乐章分开导入。');
        const score = JSON.parse(source);
        const valid = validateScore(score);
        if (!valid.valid) throw new Error(valid.errors.slice(0, 4).join(' '));
        if (s.locked) return;
        close();
        s.add(score);
        toast('已加入本地曲库。');
      } catch (err) {
        modal(
          '未能导入',
          `<p class="bad">${html(err.message)}</p>${button('back', '回曲谱库', 'back')}`,
        );
        listen('back', library);
      }
    },
    'change',
  );
  function xmlOptions({ parts, title }) {
    modal(
      '导入 MusicXML',
      `<label>曲名<input id="xmlTitle" value="${html(title)}" maxlength="120"></label>
   ${select(
     'xmlPart',
     '旋律声部',
     parts.map((part, i) => [i, i + 1 + ' · ' + part.name]),
     0,
   )}
   <small id="xmlInfo"></small>
   <label>伴奏<select id="xmlPattern"></select></label>
   <label id="xmlOpeningField">首和弦<input id="xmlOpening" maxlength="12" placeholder="首拍有和声时留空，否则请填和弦"></label>
   ${select(
     'xmlOctave',
     '八度',
     [
       [0, '原谱实音'],
       [-1, '降一个八度'],
       [1, '升一个八度'],
     ],
     0,
   )}
   <label>统一速度<input id="xmlTempo" type="number" min="40" max="160" placeholder="按原谱，未标速度时使用 72 BPM"></label>
   ${select(
     'xmlLanguage',
     '歌词语言',
     [
       ['zh-CN', '中文'],
       ['en', '英语'],
       ['fr', '法语'],
       ['de', '德语'],
       ['ja', '日语'],
       ['und', '其他语种'],
     ],
     'zh-CN',
   )}
   <p>按标准调弦分配弦品，自动选择八分或十六分音符。只读取第一段歌词。请先展开反复，导出固定拍号的实音谱。原谱未注明的技法需要另行编配。</p>
   <div id="xmlError" class="bad" role="alert" hidden></div>
   <div class="line">${button('readXml', '转谱并打开', 'sheet', 'gold')}${button('xmlBack', '返回', 'back')}</div>`,
    );
    const showHarmony = () => visible('xmlOpeningField', $('xmlPattern').value !== 'none');
    function showPart() {
      const part = parts[+$('xmlPart').value];
      text(
        'xmlInfo',
        [
          part.meter || '未标拍号',
          part.measures.length + ' 小节',
          part.harmony ? '有和弦标记' : '未标和弦',
          part.lyrics ? '含歌词' : '未带歌词',
        ].join(' · '),
      );
      const choices = PATTERNS.filter((x) => x.meter === part.meter).map((x) => [x.id, x.name]);
      const suggested = { '4/4': 'arp-8', '3/4': 'waltz-3', '6/8': 'sway-6' }[part.meter];
      $('xmlPattern').innerHTML = options(
        [['none', '只要旋律'], ...choices],
        part.harmony ? suggested : 'none',
      );
      $('xmlLanguage').closest('label').hidden = !part.lyrics;
      const lang = part.node
        .getElementsByTagNameNS('*', 'lyric')[0]
        ?.getAttribute('xml:lang')
        ?.slice(0, 2);
      const words = part.node.getElementsByTagNameNS('*', 'lyric')[0]?.textContent ?? '';
      $('xmlLanguage').value = ['en', 'fr', 'de', 'ja'].includes(lang)
        ? lang
        : lang === 'zh' || /[\u3400-\u9fff]/.test(words)
          ? 'zh-CN'
          : 'und';
      showHarmony();
    }
    showPart();
    listen('xmlPart', showPart, 'change');
    listen('xmlPattern', showHarmony, 'change');
    listen('xmlBack', library);
    listen('readXml', () => {
      try {
        const part = parts[+$('xmlPart').value];
        const score = convertMusicXML(part, {
          title: $('xmlTitle').value,
          pattern: $('xmlPattern').value,
          bpm: $('xmlTempo').value ? +$('xmlTempo').value : undefined,
          octave: +$('xmlOctave').value,
          language: $('xmlLanguage').value,
          opening: $('xmlOpening').value,
        });
        s.add(score);
        p.setPart('tab');
        close();
        toast('已加入本地曲库。先听示范，核对旋律和八度。');
      } catch (err) {
        text('xmlError', err.message);
        visible('xmlError');
      }
    });
  }
  function compose() {
    modal(
      '和弦转谱',
      `<p>输入和弦，每小节用 | 分隔。同小节用空格分开多个和弦，自动均分节拍。</p>
    <label>曲名<input id="newTitle" value="我的练习" maxlength="120"></label>
    ${select(
      'newPattern',
      '拍号与节奏型',
      PATTERNS.map((p) => [p.id, p.meter + ' · ' + p.name]),
      'arp-8',
    )}
    <label>速度 BPM<input id="newBpm" type="number" value="70" min="40" max="160"></label>
    <textarea id="changes" aria-label="和弦" rows="2">C | Am | F G | C</textarea>
    <details><summary>添加旋律和歌词</summary>
    <p>每小节写满 8 格，三拍或六八拍写 6 格。1/3 是一弦三品，- 延音，. 休止。小节之间写 |，整小节无旋律写 -。</p>
    <textarea id="newTab" aria-label="旋律" rows="4" placeholder="2/1 - 1/0 - 1/3 - 1/0 - | - | - | -"></textarea>
    <p>可选中文歌词。每小节一句，空段写 -。</p>
    <textarea id="words" aria-label="歌词" rows="2" placeholder="第一句 | 第二句 | - | 尾句"></textarea></details>
    <div class="bad" id="formError" role="alert" hidden></div>
    <div class="line">${button('build', '加入曲库并打开', 'sheet', 'gold')} ${button('saveJson', '下载 JSON', 'download')}</div>
    <small>新曲保存在此浏览器。相同曲名会替换本地版本。曲谱库可直接导入 MusicXML。复杂编配和独立可读谱可用项目附带的 air-chords-score skill。</small>`,
    );
    for (const id of ['build', 'saveJson'])
      listen(id, () => {
        try {
          const score = arrange({
            title: $('newTitle').value,
            bpm: +$('newBpm').value,
            pattern: $('newPattern').value,
            chords: $('changes').value,
            tab: $('newTab').value,
            lyrics: $('words').value,
          });
          if (id === 'build') {
            s.add(score);
            close();
            p.report('已保存到本地曲库', 'hit');
          } else download(score);
          if ($('formError')) visible('formError', false);
        } catch (err) {
          text('formError', err.message);
          visible('formError');
        }
      });
  }
  listen('convert', compose);
  function full() {
    if (!s.score) return;
    if (p.active && !p.paused) p.pause();
    const song = s.score,
      mode = s.inputMode;
    const tab = p.part === 'tab';
    const slots = slotsFor(song);
    const guide = tab
      ? '最上面是 1 弦，数字表示品位，0 是空弦。琴颈上的青色圆圈指示该弹的位置。金线表示该弦延音，「休」表示旋律休止。h 击弦，p 勾弦，/ 滑音，b 推弦，~ 揉弦，◇ 泛音，T 点弦，PM 闷音。跟奏只判起音的品位、弦号和节拍。'
      : '金色名称提示换和弦。↑ 上扫，↓ 下扫，数字拨弦，× 拍弦，敲为敲板，止为安静收声，– 延续余音。紫色表示闷音。和弦卡上的青色短线提示两拍内要换的和弦。';
    modal(
      song.title,
      `<div class="line"><strong class="grow">${song.meter}&emsp;${s.bpm} BPM&emsp;${song.bars.length} 小节&emsp;${tab ? '旋律 TAB' : '和弦伴奏'}</strong>${button('exportScore', '下载 JSON', 'download')}</div>
   <p>${guide} 点击任一小节，从那里开始。${p.active ? '点击会结束这一次练习。' : ''}</p>
   <div class="fine">${tab ? (mode === 'gesture' ? '左手比数字选品，握拳空弦。右手轻收对应手指。' : '0 空弦，QWE / ASD 选品，UIO / JKL 拨弦，ZXCV 换区。') : slots.map((n, i) => (mode === 'gesture' ? i + 1 : CHORD_KEYS[i]) + ' = ' + n).join('&emsp;')}&emsp;移调 ${s.guitar.transpose} 半音</div>
   <details><summary>编配与歌词来源</summary><p>${html(song.attribution || '本地谱')}</p>${song.lyrics ? '<p>' + html(song.lyrics.version) + ' · ' + html(song.lyrics.source) + '</p>' : ''}${(song.notes ?? []).map((n) => '<p>' + html(n) + '</p>').join('')}${[
     song.sourceUrl,
     song.lyrics?.sourceUrl,
   ]
     .filter(Boolean)
     .map(
       (url) =>
         '<a class="inline" href="' +
         html(url) +
         '" rel="noopener noreferrer" target="_blank">查看来源 ↗</a>',
     )
     .join('&emsp;')}</details>
   <div class="sheetGrid" id="sheet">${measures(song, p.complete, mode, p.part, true)}</div>`,
      true,
    );
    listen('exportScore', () => download(song));
    listen('sheet', (e) => {
      const btn = e.target.closest('button');
      if (btn) {
        close();
        p.seek(+btn.dataset.bar);
      }
    });
    $('sheet').children[p.bar]?.classList.add('chosen');
  }
  listen('full', full);
  function range() {
    if (!s.score) return;
    const bars = s.score.bars.map((b, i) => [i, `${i + 1}  ·  ${b.section ?? b.chord}`]);
    modal(
      '选段与循环',
      `<p>选择练习区间。预备拍会在跟拍开始时响起。</p>
    ${select('from', '起始小节', bars, p.start)}${select('until', '结束小节', bars, p.end)}
    <label><input id="repeat" type="checkbox" ${p.loop ? 'checked' : ''}>循环这段</label>
    <p id="badRange" class="bad" hidden>结束小节不能早于起始小节。</p>
    <div class="line">${button('setRange', '应用', 'check', 'gold')}${button('allBars', '恢复整首', 'refresh')}</div>`,
    );
    listen('setRange', () => {
      if (+$('from').value > +$('until').value) {
        visible('badRange');
        return;
      }
      p.until = +$('until').value;
      p.loop = $('repeat').checked;
      p.seek(+$('from').value);
      close();
      p.report((p.loop ? '循环' : '练习') + `第 ${p.start + 1}–${p.end + 1} 小节`);
    });
    listen('allBars', () => {
      p.loop = false;
      p.until = null;
      p.seek(0);
      close();
    });
  }
  listen('barNo', range);
  listen('loop', range);
  function tempo() {
    const bpm = s.score?.bpm ?? 84;
    modal(
      '演奏速度',
      `<label>速度 BPM<input type="number" id="tempoValue" min="40" max="160" value="${s.bpm}"></label><input type="range" aria-label="速度" min="40" max="160" value="${s.bpm}" id="tempoSlider">
   <div id="rates" class="line">${[0.5, 0.75, 1, 1.25].map((r) => '<button class="soft" data-rate="' + r + '">' + (r === 1 ? '原速' : r + '×') + '</button>').join('')}</div>
   <p>原速 ${bpm} BPM。调速范围 40–160。六八拍按附点四分音符计算。</p>${button('tempoDone', '完成', 'check', 'gold')}`,
    );
    const apply = (n) => {
      p.setBpm(n);
      $('tempoValue').value = $('tempoSlider').value = s.bpm;
    };
    listen('rates', (e) => {
      if (e.target.dataset.rate) apply(Math.round(bpm * e.target.dataset.rate));
    });
    listen('tempoValue', (e) => apply(+e.target.value), 'change');
    listen('tempoSlider', (e) => apply(+e.target.value), 'input');
    listen('tempoDone', close);
  }
  listen('tempoBtn', () => {
    if (p.active && !p.paused) p.pause();
    tempo();
  });
  listen('slots', () => {
    const sorted = CHORDS.map((c) => c.name).sort((a, b) => a.localeCompare(b));
    modal(
      '编辑六个和弦',
      `<p>为自由演奏设置六个固定槽位。开始练歌或示范时恢复歌曲原来的六槽。</p>
   ${s.chordSlots.map((c, i) => select('slot' + i, '手势 ' + (i + 1) + '  按键 ' + CHORD_KEYS[i], sorted, c)).join('')}
   <p class="bad" id="collision" hidden>请选六个不同的和弦。</p>
   <div class="line">${button('apply', '开始弹奏', 'check', 'gold')}${button('reset', '默认顺阶', 'refresh')}</div>`,
    );
    listen('reset', () => DEFAULT_SLOTS.forEach((c, i) => ($('slot' + i).value = c)));
    listen('apply', () => {
      const names = CHORD_KEYS.map((_, i) => $('slot' + i).value);
      if (new Set(names).size !== 6) {
        visible('collision');
        return;
      }
      s.endLesson();
      s.chordSlots = names;
      s.selected = chordIndex(names[0]);
      s.camera.controller.syncChord(-1);
      s.guitar.damp();
      s.refresh();
      close();
    });
  });
  listen('tune', () => {
    modal(
      '调弦与移调',
      `${select('tuning', '调弦', Object.keys(TUNINGS), s.tuning)}
   <label>移调半音 <output id="semi"></output><input type="range" id="transpose" value="${s.guitar.transpose}" min="-12" max="12"></label>
   <p>+2 的音高相当于夹二品。开放调弦会逐弦改变音高，此时和弦名表示标准指型。曲谱演奏会恢复标准调弦。</p>
   <div class="line">${button('tuneDone', '完成', 'check', 'gold')}${button('normal', '恢复原音', 'refresh')}</div>`,
    );
    const update = () => {
      const n = +$('transpose').value;
      text('semi', (n > 0 ? '+' : '') + n);
      s.guitar.setTranspose(n);
      s.setTuning($('tuning').value);
    };
    listen('tuning', update, 'change');
    listen('transpose', update, 'input');
    update();
    listen('normal', () => {
      $('tuning').value = '标准 E';
      $('transpose').value = 0;
      update();
    });
    listen('tuneDone', close);
  });
  listen('rhythm', () => {
    if (s.mode === 'rhythm') {
      s.stop();
      return;
    }
    const choices = PATTERNS.map((e) => [e.id, e.meter + ' · ' + e.name]);
    modal(
      '节奏型',
      `${select('pattern', '节奏', choices, read('pattern', 'pop-8'))}
   <p id="patternInfo"></p><div id="patternActions" class="stack"></div>
   <label>速度 BPM<input type="number" id="patternBpm" min="40" max="160" value="${s.bpm}"></label>
   <div class="line">${button('once', '试听一小节', 'play', 'gold')}${button('groove', '循环伴奏', 'repeat')}</div>
   <p>播放时点和弦可以切换。再次点节奏型或按 Esc 停止。</p>`,
    );
    const update = () => {
      const e = PATTERNS.find((e) => e.id === $('pattern').value);
      text('patternInfo', e.description);
      store('pattern', e.id);
      $('patternActions').innerHTML = METERS[e.meter].labels
        .map((label, i) => {
          const event = e.events.find((x) => x.step === i);
          return (
            '<p><kbd>' +
            label +
            '</kbd>&emsp;' +
            html(
              s.mapHands(
                rightInstruction(event ?? { action: 'rest' }, s.inputMode, { chord: s.chord.name }),
              ),
            ) +
            '</p>'
          );
        })
        .join('');
    };
    update();
    listen('pattern', update, 'change');
    for (const id of ['once', 'groove'])
      listen(id, () => {
        const pattern = $('pattern').value;
        p.setBpm(+$('patternBpm').value);
        close();
        p.setPart('chords');
        p.startRun('rhythm', { pattern, repeat: id === 'groove' });
      });
  });
  listen('allKeys', () => {
    if (p.active && !p.paused) p.pause();
    modal(
      '键盘与触控',
      `<p>按实体键位演奏，无需切换输入法。手势开启后，演奏按键暂时停用。</p>
  <div class="stack">${[
    ['Q W E / A S D', '选槽位 1–6，数字键也可以'],
    ['H / Y', '下扫 / 上扫，也可快速划过琴弦'],
    ['空格', '低音，随和弦变化'],
    ['U I O / J K L', '6 5 4 / 3 2 1 弦，1 弦在最上面'],
    ['M', '合拨 3、2、1 弦'],
    ['; / \u0027 / B', '止音 / 拍弦 / 敲板'],
    ['Shift', '按住闷音，触屏点一次锁定'],
    ['0 / Z X C V', '指板模式空弦 / 选 4 个把位区'],
    ['P / Esc', '暂停继续 / 停止'],
  ]
    .map(([k, v]) => '<p><kbd>' + k + '</kbd>&emsp;' + v + '</p>')
    .join('')}</div>
  <p>点琴颈按品，沿弦拖动可滑音。选「实时滑奏」后，拨一次弦再换品，余音会连续改变。指板模式中先选品位，再按弦键或点击音孔区域发声。「实时推揉」模式按住 [ 或 ] 变音，松开恢复。用技法下拉菜单设定滑音方向、击勾弦、推弦、揉弦和泛音。</p>`,
    );
  });
  listen('settings', () => settings(s));
}
function settings(s) {
  const p = s.conductor;
  if (p.active && !p.paused) p.pause();
  modal(
    '演奏设置',
    `<label>主音量<input type="range" id="master" min="0" max="100" value="${Math.round(s.guitar.volume * 100)}"></label>
   <label>跟奏搭档音量<input type="range" id="backing" min="0" max="100" value="${Math.round(p.backing * 100)}"></label>
   <label>房间混响<input type="range" id="room" min="0" max="40" value="${Math.round(s.guitar.room * 100)}"></label>
   ${select(
     'sensitivity',
     '扫弦灵敏度',
     [
       ['sensitive', '灵敏'],
       ['standard', '标准'],
       ['steady', '稳健'],
     ],
     s.sensitivity,
   )}
   <label>判定补偿 <output id="delayText">${s.latency} ms</output><input id="latency" type="range" value="${s.latency}" min="0" max="300" step="10"></label>
   <p>手势总被判晚时调高补偿。只调整判定，声音仍在动作发生时响起。</p>
   <details><summary>手势动作与换把位</summary>
   <p>${s.mapHands('左手比 1–5 或拇指加小指的 6。右手张掌短促上下挥动。停稳后轻收拇、食、中、无名指，依次拨低音、3、2、1 弦。全拳止音，留拇指在外，下拍发嚓声，上击敲板。外侧金色区域内发闷音。')}</p>
   <p>旋律模式比数字选品，握拳选空弦，单竖拇指半秒循环换区。选音手掌心在两线中间时拇指拨 5 弦，靠屏幕中心 4 弦，往外 6 弦。跟奏的「谱内技法」只在弹对后添加装饰。自由指板选「实时滑奏」，拨弦后直接换品。也可选「实时推揉」，拨弦后上下移动选音手。</p></details>
   <details><summary>真人验收练习 · 80 BPM</summary>
   <p>先加载《小星星》并完成校准。只记录实际动作与时间，不保存画面。</p>
   ${select(
     'rehearsalType',
     '练习',
     [
       ['down', '8 次下扫'],
       ['arp', '8 音分解'],
       ['control', '控音练习'],
     ],
     'down',
   )}
   <div class="line">${button('startRehearsal', '开始记录')}${button('stopRehearsal', '停止')}${button('exportRehearsal', '导出记录')}</div>
   <p id="rehearsalStatus"></p><label>观察<input id="rehearsalNote" maxlength="300"></label></details>
   <div class="line">${button('done', '完成', 'check', 'gold')}<a class="inline" href="${html(assetURL('THIRD_PARTY.md'))}" target="_blank" rel="noopener">音色和模型许可 ↗</a></div>`,
  );
  listen('master', (e) => s.volume(e.target.value), 'input');
  listen(
    'backing',
    (e) => {
      p.backing = +e.target.value / 100;
      store('backing', p.backing);
    },
    'input',
  );
  listen(
    'room',
    (e) => {
      s.guitar.setRoom(+e.target.value / 100);
      store('room', s.guitar.room);
    },
    'input',
  );
  listen(
    'sensitivity',
    (e) => {
      s.sensitivity = e.target.value;
      store('sensitivity', s.sensitivity);
    },
    'change',
  );
  listen(
    'latency',
    (e) => {
      s.latency = +e.target.value;
      store('latency', s.latency);
      text('delayText', s.latency + ' ms');
    },
    'input',
  );
  listen('done', close);
  const old = s.lastTrial;
  s.rehearsal = new Rehearsal(s);
  s.rehearsal.report = old;
  $('exportRehearsal').disabled = !old;
  $('startRehearsal').disabled = s.locked || s.solo || !s.camera.profile;
  $('modal').addEventListener(
    'close',
    () => {
      s.rehearsal.stop();
      s.lastTrial = s.rehearsal.report;
      s.rehearsal = null;
    },
    { once: true },
  );
}
