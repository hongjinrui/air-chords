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

## 动作与手势

| JSON | 易读记号 | 操作 |
|---|---|---|
| down | 下 | 下扫；摄像头用挥手模式，或按空格单次弹奏 |
| up | 上 | 上扫；挥手模式向上扫，或A键 |
| cut | 切 | 立即止住余音；X键或扫弦模式下的OK手势 |
| down/up + palmMute:true | 闷下/闷上 | 短促扫弦；M键或V手势停留半秒切换闷音 |
| pluck + string:1..6 | 拨1..拨6 | 指定弦；逐弦模式食指定位、捏合拨弦，或QWERTY对应6..1弦 |
| pluck + string:bass | 拨低 | 当前和弦的最低可弹弦 |
| pluck + strings:[3,2,1] | 拨3+2+1 | 同时轻拨这些弦；网页示范可播放，手势逐弦模式需拆练 |
| rest / 无事件 | — | 不发新音，保留余音 |

扫弦模式的捏合OK用于切音，逐弦模式的捏合用于拨弦。不要在逐弦谱里要求同一次捏合同时完成两种操作。多弦同拨可以作为示范事件；若用户要纯手势逐音练习，拆成连续单弦事件或注明需要鼠标/键盘辅助。

V手势切换闷音需停留约半秒，应在预备拍或乐句间设置；不要要求在快速半拍内反复切换。需要快速交替时用M键或分段练习。混合扫弦/拨弦的键盘练习可固定在扫弦方式：空格下扫、A上扫、QWERTY拨弦、X切音。

预设及完整和弦弦位以 `assets/score-contract.json` 为准。示例：C/Am 的低音弦为5，G/F/Em为6，Dm为4。
