# 空气吉他 · Air Chords

[打开演奏网页 · GitHub Pages](https://hongjinrui.github.io/air-chords-web/) · [HTML操作手册](https://hongjinrui.github.io/air-chords-web/manual.html) · [开发源码（私有）](https://github.com/hongjinrui/air-chords) · [网页发布仓库（公开）](https://github.com/hongjinrui/air-chords-web)

用手势或键盘弹和弦伴奏。先选一种演奏方式，整首保持该方式。左手选择和弦，右手到拍点再发声；换和弦本身不会自动出声。

## 第一次怎么弹

1. 选择「手势模式」或「键盘模式」。
2. 点「先练4步」，实际完成：选C、下扫、拨第5弦、停音。每一步做对后才进入下一步。
3. 选择一首歌，先听示范，再进入「滚动跟奏」。新手先选「入门」，熟悉后选「原谱」。

完整图解见[HTML操作手册](dist/manual.html)，可离线打开。

## 两种独立操作

| 要做什么 | 手势模式 | 键盘模式 |
|---|---|---|
| 选择C、Dm、Em、F、G、Am | 左手比1、2、3、4、5、6；6为拇指＋小指；握拳保持和弦 | 左手点按Q W E / A S D后松开，数字1–6为别名 |
| 下扫 / 上扫 | 右手张掌短促下 / 上挥动；缓慢回位不弹 | H / Y（↓/↑别名） |
| 拨一根弦 | 拇指轻收拨当前和弦低音；食指3弦、中指2弦、无名指1弦；松开再拨，无需瞄准画面 | U I O拨6、5、4弦；J K L拨3、2、1弦 |
| 合拨高音三弦 | 食指、中指、无名指一起轻收，一次拨3、2、1弦 | M；或同时按J、K、L |
| 停住余音 | 五指全部收紧成拳 | 右小指 ; |
| 闷音 / 短音 | 移到演奏手外侧着色区弹奏，移回主区恢复自然延音 | 按住Shift再弹，松开恢复自然延音 |
| 拍弦嚓声 | 四指收拢、拇指在外，整掌短促下拍 | 右小指单引号键 |
| 当前和弦低音 | 拇指轻收 | 右拇指空格 |
| 空拍 | 保持，不做发声动作，余音自然延续 | 不按发声键 |

输入在入口隔离。手势模式的演奏按键不会发声或计分；键盘模式不接收摄像头的演奏动作。跟奏进行中锁定输入方式，停止后才能切换。手势的含义固定，不根据谱面期待的动作自动切换识别子模式。左右手互换后，页面提示随之改变。

6弦最低、1弦最高。逐弦发出当前预设和弦的指法音，未提供自由品位输入。手势分工是当前和弦低音、3、2、1弦，可同时轻收对应手指合拨；导入其他组合的谱面时先检查可执行性，不能在一首歌中要求改用按键代替。

## 滚动跟奏

摄像头区域和滚动提示放在一起。卡片从左向右移动，到竖直判定线时做动作；上方直接写当前方式的左右手操作，下方显示当前歌词、译意及下一句。

- 入门：每个正拍自然下扫，保留停音，先练和弦与节拍。
- 原谱：按谱面检查下扫、上扫、具体弦号、合拨和短音。
- 同时检查拍点、实际和弦、动作和弦号；正确绿色，错误或漏弹红色，并显示原因。手势还检查双手是否入镜、和弦是否稳定。
- 示范音频不计为玩家动作，持续收指或长按不能反复刷分。
- 可从指定段落开始、调速、暂停和继续。手势识别总偏晚时，可调整延迟补偿；默认80 ms，只影响判定对齐。

跟奏时只提供节拍器，歌曲由玩家自己弹。自动示范和自动节奏试听是独立功能。

## 歌词与两份易读谱

页面按当前演奏方式显示动作，拍头和后半拍分开；歌词放在对应小节，跨小节的句子标为接续。

| 歌曲 | 手势谱 | 键盘谱 | 可导入数据 |
|---|---|---|---|
| 旅行的意义 · C调，72小节 | [双手动作](docs/songbook/travel-is-meaningful.md) | [按键动作](docs/songbook/travel-is-meaningful-keyboard.md) | [JSON](dist/songbook/travel-is-meaningful.json) |
| 小星星 · 四拍入门 | [双手动作](docs/songbook/twinkle.md) | [按键动作](docs/songbook/twinkle-keyboard.md) | [JSON](dist/songbook/twinkle.json) |
| 两只老虎 · 八分分解 | [双手动作](docs/songbook/frere-jacques.md) | [按键动作](docs/songbook/frere-jacques-keyboard.md) | [JSON](dist/songbook/frere-jacques.json) |
| 欢乐颂 · 主题扫弦 | [双手动作](docs/songbook/ode-to-joy.md) | [按键动作](docs/songbook/ode-to-joy-keyboard.md) | [JSON](dist/songbook/ode-to-joy.json) |

《旅行的意义》歌词从用户提供的谱图转录，按本C调简化编配逐句对齐。前奏和器乐段有简化，不宣称与原录音逐字同步。另三首使用公版英语、法语、德语原词，附中文译意并标明版本；译意不冒充常见的现代中文填词。

## 编谱 skill

[air-chords-score](skills/air-chords-score/SKILL.md) 包含歌词格式、两种操作约束、校验器和易读谱生成器。调用示例：

```text
用 $air-chords-score 根据我提供的歌词与和弦编写这首歌的伴奏谱。
分别给我能独立弹完整首的手势谱、键盘谱，以及可导入JSON。
```

新谱必须声明歌曲或纯音乐。歌曲必须含带起止拍点的歌词、版本和来源；纯音乐可省略歌词。旧JSON仍可导入，但新谱校验默认不会放过遗漏的歌词标记。

```text
python -X utf8 skills/air-chords-score/scripts/validate_score.py path/to/song.json
python -X utf8 skills/air-chords-score/scripts/render_score.py path/to/song.json --mode gesture --output path/to/song-gesture.md
python -X utf8 skills/air-chords-score/scripts/render_score.py path/to/song.json --mode keyboard --output path/to/song-keyboard.md
```

## 能力范围与识别调节

真实吉他还包括自由按品、击勾弦、滑音、揉弦、推弦、泛音等。本应用目前覆盖六槽和弦的基础伴奏、拍弦和全局移调，详见[真实奏法与应用操作对应](docs/guitar-operations.md)。数字手势选择和弦，不识别实体吉他的按弦指法；闷音使用包络与滤波模拟。

开启摄像头后自动进入三步准备：选和弦手四指→五指，演奏手张开→拇指收回、四指轻收。应用自动采集，完成前不发声、不开始跟奏；每次重新开启和左右手互换都会自动准备，不提供“跳过校准”的入口。扫弦响应可按个人习惯调整。保证手部完整入镜、光线充足，避免两手重叠。摄像头和歌词导入在浏览器本机处理，不录制或上传画面，不请求麦克风权限。输入方式和校准设置存于本机；正在演奏的短音状态不会跨页面重启保留。

## 0.6的槽位、移调与验收

默认按顺阶1=C、2=Dm、3=Em、4=F、5=G、6=Am。JSON可选`chordSlots`（六个不同的支持和弦），并确保所有小节与changes的和弦都已分配。库中另有D、E7、Fm、G7、Dsus4；一首歌内固定六槽。可在页面替换未使用槽位，改编谱也可直接指定自己的六槽。

`transpose`为-12..12整数半音，所有拨弦/扫弦统一改变实音，槽位和指型不变。+2相当于变调夹2品；示范、自由演奏与跟奏均使用同一设置。右手扫速映射音量与扫弦展开时间。拍弦使用短噪声合成，和静音cut是不同动作；旧谱cut语义保持不变。

右手统一状态机要求张掌停稳后准备，结合位移、速度和加速度识别扫弦；手腕移动时取消屈指候选，避免延迟误拨。无名指明显主导时抑制较弱的中指连带动作，同幅合拨保留。空间闷音有进入/退出缓冲；丢手或超过220ms跟踪间隔重新准备。此类阈值仍需真实手型验证。

底部“真人验收练习”含80BPM的8次下扫、8音分解与止音/闷音切换，实际记录动作与时间，可附人工观察导出JSON。自动化用合成轨迹与摄像头替身，不能当作真人识别率或舒适度证明。

## GitHub Pages 发布

当前在线版由GitHub Pages提供HTTPS访问，不需要GPT账号、OpenAI API或密钥。识别模型、WASM、吉他采样及谱库全部随站点托管，摄像头画面在浏览器本地处理。

发布仓库是`hongjinrui/air-chords-web`，Pages来源为`main`分支根目录。更新时将本项目的`dist/`内容同步到发布仓库根目录，保留`.nojekyll`、第三方许可和发布README，再提交推送。只发布网页运行文件；本仓库的Git历史、`.openai`配置及本地素材不放进网页发布仓库。源码仓库保持私有。

## 本地运行与开发

需要Python 3。双击「启动空气吉他.cmd」，或运行 `python run.py`。也可运行：

```text
python -m http.server 8765 --directory dist --bind 127.0.0.1
```

打开 `http://127.0.0.1:8765`。纯HTML/CSS/JavaScript，无npm运行依赖；模型、WASM和采样均随包附带。摄像头需HTTPS或localhost，勿以file://直接打开。

Node.js 18+和Python 3下运行 `npm test`，验证节拍调度、暂停继续、谱面与歌词边界、两种方式的操作能力和防重复触发。改操作或谱面能力后运行 `node tools/export-contract.mjs` 同步skill清单；示例由 `node tools/make-examples.mjs` 生成，歌词素材在 `tools/score-lyrics.mjs`。

木吉他采样与MediaPipe许可见[第三方说明](dist/THIRD_PARTY.md)。最初交互参考用户指定的[Bilibili视频](https://www.bilibili.com/video/BV17nnr6YEjZ/)，本项目为独立实现。
