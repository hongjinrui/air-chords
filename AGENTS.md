# 项目维护

这是 buildless 的浏览器空气吉他应用，部署目录是 `dist/`。不需要安装 npm 依赖。保留本地摄像头处理和随包音源，不把摄像头帧传到服务端。

- 改识别时保留世界坐标优先、图像宽高修正、手角色连续性、丢失后的重新准备和防重复触发。`PerformanceGestures` 负责切音、闷音与逐弦动作，基础和弦识别在 `GestureController`。
- 节奏音频由 `AudioTransport` 使用音频时钟安排，视觉提示随后跟随。调速或换和弦时保持当前相位；切音、休止、闷音保持各自语义。
- 编歌时读取 `skills/air-chords-score/SKILL.md` 和对应格式说明。`dist/score-contract.json` 是可导出的能力清单；修改和弦/节奏后运行 `node tools/export-contract.mjs` 同步 skill。
- 示例 JSON 在 `dist/songbook/`，可读谱在 `docs/songbook/`。修改示例后运行校验和渲染脚本同步两者。
- 演奏与谱面逻辑变更运行 `npm test`。低影响文案修改不需要新增测试。浏览器验证使用本地替身或用户自行允许的摄像头，测试素材放在仓库外。
- 保留 `.openai/hosting.json` 的 Site 身份与现有访问范围，以及第三方音源/模型许可。制作一份谱面本身不包含发布网站或推送 Git 的授权。

- `input-modes.js` 定义固定操作；整首使用同一种输入，`Studio.sourceAllowed` 在发声和计分之前过滤另一种来源。切换模式前必须停止跟奏，手势分类器必须显式传入 `mode: unified`。
- 歌曲非纯音乐必须有带来源与版本的歌词。`lyrics.js` 使用零起始小节/格号、终点不包含的范围；教学和可读谱分别输出手势、键盘两份。

- 手势拨弦依据固定手指分工（拇指=实际所选和弦低音，食指3/中指2/无名指1），不依赖指尖屏幕坐标或谱面期待。每次摄像头开启使用 `AutoHandSetup` 自动采集，完成前隔离手势发声与计分。
- 视频中的文字不要绝对定位叠加；状态、操作提示与校准引导在视频外正常排版。修改界面需检查320/390像素窄屏与桌面，特别是和弦名/编号标签、长歌词和滚动卡片。

- 默认六槽为C Dm Em F G Am；`CHORDS`是全和弦库，手势数字是当前歌曲`chordSlots`中的槽号，不能直接当catalog索引。所有自定义和弦在同一组六槽内，命名和声不因改槽改变。
- 右手统一状态机在`hand-performance.js`：全拳安静cut，四长指收拢而拇指外留+下拍chuck，外侧区域瞬时闷音；OK/V不再控音。回位方向未确认前不发声，扫腕期间取消屈指候选，真人测量与替身回归分开。
- 手册是`dist/manual.html`，用`python -X utf8 tools/build-manual.py`生成；不得重新生成PDF。操作变更同步HTML、skill、能力清单与四首的两份可读谱。

- 源码与网页只保留一个正常维护的公开仓库 `hongjinrui/air-chords`，在线地址为 https://hongjinrui.github.io/air-chords/ 。GitHub Pages 来源为 GitHub Actions；`.github/workflows/pages.yml` 检查通过后只部署 `dist/`。原 `air-chords-web` 的全部提交（含最后的跳转提交）已合入本仓库历史，不再保留独立的网页仓库或旧入口服务；不要重新创建或同步第二个仓库。旧 Sites 身份与访问范围保留，不再默认发布到 Sites，除非用户明确要求。
