# 格式 1：Air Chords 手势伴奏谱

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

例如4/4的 `step:4` 是第3拍；`step:3` 是第2拍后半拍。`changes` 的 step 必须大于0、在小节内，且不能重复。新的和弦从该格起生效，先换和弦再执行本格动作。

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
| chuck | X拍弦 | 四指收拢、拇指留外侧再短促下拍；键盘单引号。收余音并发嚓声。 |
| down/up/pluck + palmMute:true | 闷音 | 右手移到外侧着色区弹奏，移回恢复；键盘按住Shift。 |
| pluck + string:1..6 | 单弦 | 拇指轻收拨实际和弦低音，食指3/中指2/无名指1；键盘UIO/JKL对应6–1弦。其它手势弦号须先改编。 |
| pluck + string:bass | 当前和弦低音 | C/Am为5，Dm/D/Dsus4为4，其它已支持和弦为6；键盘空格。 |
| pluck + strings:[3,2,1] | 合拨 | 三指同幅轻收、小指放松；键盘M或同时JKL。 |
| rest / 无事件 | 等，不弹 | 不发新音，余音延续。 |

手势拨弦时手腕停稳、手掌略斜向摄像头（约45°是姿势建议，不是硬阈值）。普通键盘合按有硬件限制，点按和弦后松开、优先用M合拨。手势不含OK/V控音。

## 六槽与移调

`chordSlots` 可选，必须六个不同的受支持和弦，全曲所有和弦（含changes）都在其中。省略时为C、Dm、Em、F、G、Am。六槽全曲固定，手势1–6和键盘QWE/ASD对应同一顺序；自定义数字是槽位号，不代表级数。新增和弦以能力清单frets为准，不支持任意和弦名。

`transpose` 可选，默认0，范围-12..12的整数半音。所有扫弦和拨弦统一移调，拍弦噪声不移调。谱上仍写指型与槽位，并另列移调半音；+2可说明相当于变调夹2品的实音。不要把曲谱和弦整体改名后又重复transpose。

## 易读谱输出

手势谱和键盘谱分别渲染。每份按小节列歌词与左手动作，再列每拍的拍头、半拍后动作；不要把两种方式的动作挤在同一行，让用户猜什么时候换设备。技能脚本默认生成手势谱，`--mode keyboard`生成键盘谱。JSON仍保留统一的音乐动作，页面按已选输入方式显示说明。

预设及完整和弦弦位以 `assets/score-contract.json` 为准。示例：C/Am 的低音弦为5，G/F/Em为6，Dm为4。
