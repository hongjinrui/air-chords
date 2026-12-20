# 格式 1 · Air Chords 和弦与旋律谱

## 文件结构

```json
{
  "format": "air-chords-gesture-score",
  "version": 1,
  "title": "我的歌曲 · 简化伴奏",
  "song": "曲名与版本",
  "attribution": "资料来源；简化/转调说明",
  "meter": "4/4",
  "bpm": 72,
  "chordSlots": ["C", "Dm", "Em", "F", "G", "Am"],
  "transpose": 0,
  "vocalMode": "vocal",
  "lyrics": {
    "language": "zh-CN",
    "version": "格式示例用原创练唱词",
    "source": "original",
    "cues": [
      {"bar": 0, "step": 0, "endBar": 1, "endStep": 8, "text": "迎着清风轻轻唱"}
    ]
  },
  "notes": ["人声唱旋律，手势负责伴奏。"],
  "bars": [
    {"section": "A", "chord": "C", "pattern": "down-4"},
    {"section": "A", "chord": "F", "pattern": "down-4", "changes": [{"step": 4, "chord": "G"}]},
    {"section": "收尾", "chord": "C", "events": [
      {"step": 0, "action": "pluck", "string": "bass", "accent": true},
      {"step": 2, "action": "pluck", "strings": [3, 2, 1]},
      {"step": 4, "action": "down", "palmMute": true},
      {"step": 6, "action": "cut"}
    ]}
  ]
}
```

`sourceUrl` 可选，只写核实过的 http/https 来源。标题最多120字，说明最多12条、每条300字，最多256小节，BPM 为40–160。需要更长的编配时分成有名称的部分，不截断用户要求的内容。

`pattern` 与 `events` 至少有一个；`events` 存在时替代该小节的预设事件。小节中的事件按 `step` 升序排列，每格只放一个动作；同时拨数根弦用 `strings`。

## 拍点

| 拍号 | 格子数 | 从 step=0 开始的数拍 | BPM 基准 |
|---|---:|---|---|
| 4/4 | 8 | 1 与 2 与 3 与 4 与 | 四分音符 |
| 3/4 | 6 | 1 与 2 与 3 与 | 四分音符 |
| 6/8 | 6 | 1 la li 2 la li | 附点四分音符，每小节2大拍 |

可选 `grid: 2` 将格数加倍。4/4 为 16 格，3/4 与 6/8 为 12 格。预设 pattern 自动拉伸到偶数格。events、tab、changes、歌词起止均使用新格号。音高和 BPM 不变。

使用默认格数时，例如4/4的 `step:4` 是第3拍；`step:3` 是第2拍后半拍。`changes` 的 step 必须大于0、在小节内，且不能重复。新的和弦从该格起生效，先换和弦再执行本格动作。

## 歌词对齐

所有新谱必须声明 `vocalMode: vocal` 或 `instrumental`。歌曲必须有 `lyrics`，纯音乐不附歌词；旧版应用导入可兼容没有此标记的谱，但新谱校验不允许省略。

`lyrics.language`、`version`说明语种和版本，`source`为`user-provided`、`public-domain`、`licensed`或`original`，可附`sourceUrl`。每句文字1–300字，最多512句，可附`translation`译意。

歌词`bar`、`endBar`都是从0开始的小节索引，页面显示小节号时加1；`step`和`endStep`是该小节内的格子。结束位置不包含在句子时间内，`endStep`可等于整小节格子数。例如4/4的`bar:0, endBar:1, endStep:8`表示跨第1、2小节，唱到第2小节末。各句按时间排序，不重叠、不越界；重复段的歌词需在每次演唱的位置重复填入。器乐段不用填假歌词。

## 两种独立演奏方式

| JSON | 易读记号 | 操作 |
|---|---|---|
| down | 下扫 | 张掌短促下挥，缓慢回位；键盘H（↓别名）。 |
| up | 上扫 | 张掌短促上挥；键盘Y（↑别名）。 |
| cut | 安静止音 | 右手五指全收成拳；键盘右小指 ; 。不发新音。 |
| body | 敲板 | 演奏手四指收拢，拇指留在外侧，短促上击。键盘 B。发低沉敲击声，保留余音。 |
| chuck | X拍弦 | 四指收拢、拇指留外侧再短促下拍；键盘单引号。收余音并发嚓声。 |
| down/up/pluck + palmMute:true | 闷音 | 右手移到外侧着色区弹奏，移回恢复；键盘按住Shift。 |
| pluck + string:1..6 | 单弦 | 拇指轻收拨实际和弦低音，食指3/中指2/无名指1；键盘UIO/JKL对应6–1弦。其它手势弦号须先改编。 |
| pluck + string:bass | 当前和弦低音 | 由能力清单的 bassString 查找；键盘空格。 |
| pluck + strings:[3,2,1] | 合拨 | 三指同幅轻收、小指放松；键盘M或同时JKL。 |
| rest / 无事件 | 等，不弹 | 不发新音，余音延续。 |

手势拨弦时手腕停稳、手掌略斜向摄像头（约45°是姿势建议，不是硬阈值）。普通键盘合按有硬件限制，点按和弦后松开、优先用M合拨。手势不含OK/V控音。

## 六槽与移调

`chordSlots` 可选，必须六个不同的受支持和弦，全曲所有和弦（含changes）都在其中。省略时为C、Dm、Em、F、G、Am。六槽全曲固定，手势1–6和键盘QWE/ASD对应同一顺序；自定义数字是槽位号，不代表级数。新增和弦以能力清单frets为准，不支持任意和弦名。

`transpose` 可选，默认0，范围-12..12的整数半音。所有扫弦和拨弦统一移调，拍弦噪声不移调。谱上仍写指型与槽位，并另列移调半音；+2可说明相当于变调夹2品的实音。不要把曲谱和弦整体改名后又重复transpose。

## 旋律与技法

每个小节可有独立的 `tab` 音符数组。下面是一个 4/4 小节，默认八分音符网格。

```json
{"chord":"C","pattern":"arp-8","tab":[
  {"step":0,"string":2,"fret":1,"duration":2,"velocity":0.9},
  {"step":2,"string":1,"fret":0,"technique":"hammer","to":1,"duration":2},
  {"step":4,"string":1,"fret":3,"technique":"vibrato","duration":4}
]}
```

- 按 step 升序。string 为 1–6，fret 为 0–24，0 是空弦。duration 是 1–32 个细分格，省略时 2 格。velocity 为 0.1–1，伴奏动作也可用它指定力度。声部内重拨同弦会结束前音。
- `technique` 支持 normal、slide、hammer、pull、bend、vibrato、harmonic、tap、mute。前四个带目标的动作为 slide/hammer/pull/bend，必须给 `to` 目标品 0–24。击向上，勾向下，推向上 1–4 品。其余不填 to。泛音以指定音高上方一个八度模拟。
- 键盘 Z/X/C/V 选择 1–6、7–12、13–18、19–24 品。QWE/ASD 相对选品，0 选空弦，UIO/JKL 拨 6–1 弦。手势单竖选音手拇指约半秒循环换区，数字 1–6 选区内品位，握拳空弦。演奏手食、中、无名指拨 3、2、1 弦。选音手掌心在校准两线中间时拇指拨 5 弦，靠屏幕中间拨 4，外侧拨 6。和弦模式的握拳仍是保持原和弦。
- 同格异弦可合拨。手势谱仅能在同一品位同时拨 1–3 弦子集及至多一根低音弦。手势不自动猜目标。勾选「谱内技法」后，匹配起音才会给实际弹中的弦加上对应装饰音。关掉后可在指板菜单自行选择技法，包括实时推揉。旋律跟奏只判断起音品位、弦号与时机。合奏搭档不会代替玩家命中。
- 旋律与伴奏不共享弦的发声状态。仅有旋律的编配可写 `events: []`，仍需给小节一个有效和弦槽，并注明选择旋律 TAB。
- 默认 `grid: 1`。估算一格毫秒数为 60000 / BPM / division。示例检查器估算扫弦需 245 ms，指拨 345 ms，换和弦或进出闷音区 420 ms，每次循环换区另计 700 ms。密集段可保留原版与降速提示，无法实际执行的组合必须改编。

## 易读谱输出

手势谱和键盘谱分别渲染。每份按小节列歌词与左手动作，再列每拍的拍头、半拍后动作；不要把两种方式的动作挤在同一行，让用户猜什么时候换设备。技能脚本默认生成手势谱，`--mode keyboard`生成键盘谱。JSON仍保留统一的音乐动作，页面按已选输入方式显示说明。

预设及完整和弦弦位以 `assets/score-contract.json` 为准。示例：C/Am 的低音弦为5，G/F/Em为6，Dm为4。
