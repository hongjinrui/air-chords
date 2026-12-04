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
| down | 下扫 | 手势谱：张掌下挥。键盘谱：按↓。 |
| up | 上扫 | 手势谱：张掌上挥。键盘谱：按↑。 |
| cut | 停音 | 手势谱：做OK，另外三指张开。键盘谱：按空格。 |
| down/up/pluck + palmMute:true | 短音 | 手势谱：先用V（拇指收起）保持半秒打开闷音状态，再弹。键盘谱：按住Shift再弹。 |
| pluck + string:1..6 | 单弦 | 手势谱：拇指轻收拨当前和弦低音，食指3弦、中指2弦、无名指1弦；其它弦号先改编。键盘谱：U I O J K L依次对应6–1弦。 |
| pluck + string:bass | 低音弦 | 先按当前和弦解析具体弦号，再写动作/按键；C/Am为5，G/F/Em为6，Dm为4。 |
| pluck + strings:[3,2,1] | 高音三弦合拨 | 手势谱：食指、中指、无名指一起轻收。键盘谱：按回车，或同时按J、K、L。 |
| rest / 无事件 | 等，不弹 | 保留余音；与立即停音不同。 |

右手动作含义固定：OK（另外三指张开）停音，拇指/食指/中指/无名指轻收拨低音/3/2/1弦，张掌挥动扫弦，多指一起轻收合拨。整首不切换识别子模式，也不按谱子当前期待的动作重新解释手势。

V切换闷音需在预备拍或乐句间准备；快速交替短音/延音要先改编成手势可执行版本，不能要求中途按键代替。键盘中的Shift是按住生效、松开恢复。手势可以合拨上述四指分工内的任意组合，其它弦号可以用于键盘谱；面向两种方式的新谱应先改编为共同支持的组合，或分别交付明确命名的编配。

## 易读谱输出

手势谱和键盘谱分别渲染。每份按小节列歌词与左手动作，再列每拍的拍头、半拍后动作；不要把两种方式的动作挤在同一行，让用户猜什么时候换设备。技能脚本默认生成手势谱，`--mode keyboard`生成键盘谱。JSON仍保留统一的音乐动作，页面按已选输入方式显示说明。

预设及完整和弦弦位以 `assets/score-contract.json` 为准。示例：C/Am 的低音弦为5，G/F/Em为6，Dm为4。
