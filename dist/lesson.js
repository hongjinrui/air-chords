import { html, modal, close, icon, listen, visible, text, $, store, read, toast } from './ui.js';
import { handIcon } from './hands.js';
const select = (slot, chord) => ({ slot, chord, action: 'select' });
const catalog = [
  [
    '第一次发声',
    '锁定 C，扫弦、低音和止音',
    [
      [
        '选 C 和弦',
        '只伸左手食指，等 C 亮起。右手五指张开停稳。',
        '点 C 和弦卡或按 Q，选定后松开。选和弦时琴还不会响。',
        'Q',
        1,
        select(0, 'C'),
      ],
      [
        '扫过琴弦',
        '左手保持，右手张掌短促向下挥，慢慢回位。',
        '按 H 或点「下扫」，也可以从琴颈上方向下划过六根弦。',
        'H',
        5,
        { action: 'down' },
      ],
      [
        '听低音',
        '右手停稳，拇指向掌心收一次。其余四指放松伸开，再松开拇指。',
        '按空格或点「低音」。C 和弦的低音在第 5 弦。',
        '空格',
        [0, 1, 1, 1, 1],
        { action: 'pluck', string: 5 },
      ],
      [
        '收住余音',
        '右手五指全部收拢，拇指也要收进来。',
        '按分号键或点「止音」，让琴弦安静下来。',
        ';',
        0,
        { action: 'cut' },
      ],
    ],
  ],
  [
    '分解与合拨',
    '用四根手指弹出低音和高音',
    [
      ['准备 C', '左手比 1，右手张掌停稳。', '按 Q 或点 C。', 'Q', 1, select(0, 'C')],
      ...[
        [5, '拇指', '空格', 0],
        [3, '食指', 'J', 1],
        [2, '中指', 'K', 2],
        [1, '无名指', 'L', 3],
      ].map(([string, f, key, j]) => [
        '轻拨第 ' + string + ' 弦',
        '右手' + f + '弯向掌心，再伸开。手腕保持稳定。',
        '按 ' + key + ' 或点第 ' + string + ' 弦（从上往下数）。',
        key,
        Array.from({ length: 5 }, (_, i) => (i === j ? 0 : 1)),
        { action: 'pluck', string },
      ]),
      [
        '同时拨三弦',
        '右手食指、中指、无名指一起轻收，小指保持打开。',
        '按 M 或点「合拨」，同时弹响 3、2、1 弦。',
        'M',
        [1, 0, 0, 0, 1],
        { action: 'pluck', strings: [3, 2, 1] },
      ],
    ],
  ],
  [
    '换和弦与节奏',
    'C 到 G，练习上扫、闷音和拍弦',
    [
      ['先选 C', '左手比 1，右手张掌。', '按 Q 选择 C。', 'Q', 1, select(0, 'C')],
      ['下扫一次', '右手张掌短促下挥。', '按 H，听由低到高展开的扫弦。', 'H', 5, { action: 'down' }],
      ['换到 G', '左手五指全部展开，等 G 锁定。', '按 S 或点 G 和弦。', 'S', 5, select(4, 'G')],
      [
        '向上回扫',
        '右手张掌向上快速扫过。',
        '按 Y 或点「上扫」，扫高音四根弦。',
        'Y',
        5,
        { action: 'up', chord: 'G' },
      ],
      [
        '压短延音',
        '右手掌心移到外侧金色区，停稳后下扫。',
        '按住 Shift 再按 H，或先点「闷音」再点「下扫」。',
        '⇧ H',
        5,
        { action: 'down', palmMute: true, chord: 'G' },
      ],
      [
        '打出反拍',
        '右手回主区，四指收拢，拇指留在外侧，短促下拍。',
        '松开 Shift 或再点一次「闷音」退出，按单引号键或点「拍弦」。',
        "'",
        [1, 0, 0, 0, 0],
        { action: 'chuck', chord: 'G' },
      ],
    ],
  ],
  [
    '看六线谱弹旋律',
    '一弦在上，数字是品位。弹出 E E F G。',
    [
      ...[0, 0, 1, 3].map((fret, i) => [
        ['第一个 E', '再弹一次 E', '上一品到 F', '第三品是 G'][i],
        (fret ? '左手比 ' + fret : '左手握拳选空弦') + '，右手无名指轻收拨第 1 弦，再伸开。',
        '按 ' +
          ['0', 'Q', '', 'E'][fret] +
          ' 选' +
          (fret ? fret + ' 品' : '空弦') +
          '，再按 L。也可点第 1 弦的' +
          (fret ? '相应品位。' : '左端空弦。'),
        ['0 L', 'Q L', '', 'E L'][fret],
        fret,
        { action: 'pluck', fret, string: 1 },
      ]),
    ],
  ],
];
export class Lesson {
  constructor(s) {
    this.s = s;
    this.active = false;
    listen('course', () => this.menu());
    listen('closeLesson', () => this.end());
    listen('tryLesson', () => this.preview());
  }
  menu() {
    const completed = read('lessons', []);
    modal(
      '新手教程',
      `<p>${this.s.inputMode === 'gesture' ? '手势课会检查双手动作。' : '现在可直接用键盘或触屏。想学手势，可以先开启摄像头。'} 每一步都等你弹对。</p>
    <div class="stack">${catalog.map(([name, desc, steps], i) => `<button class="item" data-lesson="${i}"><kbd>${completed.includes(i) ? '✓' : '0' + (i + 1)}</kbd><span><b>${name}</b><small>${steps.length} 步 · ${desc}</small></span>${icon('right')}</button>`).join('')}</div>
    <p>读谱时，先看金色和弦，再看对应动作。下方一格代表一次细分拍。「–」让余音继续，「止」才收声。可点小节跳转。</p>
    ${this.s.inputMode === 'keyboard' ? '<button id="cameraClass" class="soft">' + icon('camera') + '用摄像头上课</button>' : ''}`,
    );
    $('content')
      .querySelectorAll('[data-lesson]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            close();
            this.begin(+b.dataset.lesson);
          }),
      );
    if ($('cameraClass'))
      listen('cameraClass', () => {
        close();
        this.s.camera.lessonRequest = 0;
        this.s.camera.start();
      });
  }
  async begin(index) {
    const s = this.s;
    if (s.locked) return;
    this.end();
    const name = index === 3 ? 'ode-to-joy.json' : 'twinkle.json';
    const i = s.library.findIndex((b) => b.file === name);
    if (i < 0 || !(await s.load(i))) {
      toast('请等待曲谱加载后再试。');
      return;
    }
    this.active = true;
    this.index = index;
    this.tasks = catalog[index][2];
    this.num = 0;
    s.latch = false;
    s.muteUI();
    if (index === 3) {
      s.conductor.setPart('tab');
      $('technique').value = 'normal';
      s.resetIntervals();
    }
    s.camera.heldReady = false;
    s.camera.controller.syncChord(-1);
    this.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  render() {
    visible('lesson');
    text('lessonTip', '');
    const s = this.s,
      keys = s.inputMode === 'keyboard',
      task = this.tasks[this.num];
    text(
      'lessonStep',
      task
        ? '第 ' + (this.index + 1) + ' 课  ·  ' + (this.num + 1) + ' / ' + this.tasks.length
        : '本课完成',
    );
    $('lessonPips').innerHTML = this.tasks
      .map((_, i) => '<b class="' + (i < this.num ? 'on' : '') + '"></b>')
      .join('');
    text('lessonTitle', task?.[0] ?? '试着连起来弹一遍');
    text(
      'lessonInfo',
      task
        ? s.mapHands(keys ? task[2] : task[1])
        : '现在可以用「等我弹对」练习整段，也可以接着学下一课。',
    );
    if (task) {
      const left = task[5].action === 'select' || this.index === 3;
      $('lessonArt').innerHTML = keys
        ? '<kbd>' + html(task[3]) + '</kbd>'
        : handIcon(task[4], left !== s.swapped, left ? '#ffc06c' : '#84dfc3');
      $('tryLesson').innerHTML = icon('ear') + '听示范';
      visible('tryLesson', task[5].action !== 'select');
    } else {
      store('lessons', [...new Set([...read('lessons', []), this.index])]);
      $('lessonArt').innerHTML = icon('check');
      $('tryLesson').innerHTML = '开始练歌 ' + icon('right');
      visible('tryLesson');
    }
  }
  accept(input) {
    const task = this.tasks?.[this.num];
    if (!this.active || !task) return;
    const expected = task[5];
    if (input.action === 'select' && expected.action !== 'select') return;
    const match = Object.entries(expected).every(([key, value]) =>
      key === 'strings'
        ? input.strings?.length === value.length && value.every((n) => input.strings.includes(n))
        : input[key] === value,
    );
    const chordOK = this.index === 3 || input.chord === (expected.chord ?? 'C');
    if (
      !match ||
      !chordOK ||
      (!expected.palmMute && input.palmMute && ['down', 'up', 'pluck'].includes(input.action))
    ) {
      text(
        'lessonTip',
        !chordOK
          ? '先选 ' + (expected.chord ?? 'C') + ' 和弦。'
          : input.palmMute && !expected.palmMute
            ? '先退出闷音，试试自然延音。'
            : '再试一下，留意弦号和动作。',
      );
      return;
    }
    this.num++;
    this.render();
  }
  async preview() {
    if (!this.active) return;
    const e = this.tasks[this.num]?.[5];
    if (!e) {
      this.end();
      this.s.conductor.startRun('follow');
      return;
    }
    const g = this.s.guitar;
    await g.ready();
    if (this.active) {
      if (e.action === 'cut')
        g.actionAt({ action: 'down' }, g.ctx.currentTime, { chordIndex: 0, group: 'manual' });
      g.actionAt(e, g.ctx.currentTime + (e.action === 'cut' ? 0.52 : 0.006), {
        chordIndex: e.chord === 'G' ? 4 : 0,
        group: 'manual',
      });
      this.s.feedback(e);
    }
  }
  end() {
    this.active = false;
    visible('lesson', false);
    this.s.latch = false;
    this.s.muteUI();
  }
}
