---
name: air-chords-score
description: 把用户提供的歌词、和弦、图片谱、MusicXML 或吉他 TAB 编成 Air Chords 网页能直接弹的和弦伴奏与旋律谱。生成可导入 JSON、独立手势谱和键盘谱，检查换手时间、弦品、歌词和示范声部。适用于改编歌曲、转谱、修谱和制作跟奏练习。
---

# 为 Air Chords 编谱

目标是让用户从头弹到尾，能提前看到两只手要做什么。先读 [格式与手势](references/score-format.md)，以 [能力清单](assets/score-contract.json) 中实际存在的和弦、节奏型、弦品和键位为准。有目标网页的新清单时给命令加 `--contract 路径`。

## 把素材变成音乐

1. 记录作品、版本、来源、原调、拍号、速度和段落。先展开反复、房子、弱起和间奏。只给曲名时核实来源。看图片逐小节检查弦号、附点、连音和歌词，不要自行补成“精确原版”。对无法读清的拍位写明假设。
2. 保留主旋律走向、标志性低音、节奏重音、音值和句尾。用 `bars[].tab` 写能独立弹的器乐声部，和弦与扫拨动作写在 `events` 或 `pattern`。给出两者时分别练习、可选合奏。只掌握和弦时明确交付伴奏版，用户要求的旋律尚缺谱源就指出缺口。要完整指弹时先检查哪些音能同拨，异品多音可拆到两条声部或错开，明确标明改编。
3. 有唱词的歌曲附带来源、语种和版本，逐句给出起止格。重复段逐次对齐。优先使用用户给出的文字、授权或公版材料。无法获得受保护的完整歌词时先完成器乐、和声与拍点部分，向用户说明还需的歌词素材，不能把歌曲改称纯音乐绕过校验。歌词译意标为译意。
4. 保持六个槽位固定。定下指型后再统一移调，避免双重移调。强弱、扫弦方向、合拨、空拍、闷音、切音、拍弦、技法和不同段落的节奏变化都应有音乐依据。不要让每个段落机械重复同一小节。
5. 为手势留出准备时间。实际声部独立检查，手势不要求演奏中改按键。大跨把优先换同音弦位，密集动作考虑拆分到搭档、降低练习速度或先用「等我弹对」。保留原速和简化说明。每一条触发都由演奏者完成，搭档与示范不能冒充玩家动作。

## 生成和检查

命令从 skill 目录执行，使用 Python 3.10 以上，标准库即可。在 Windows 上用 `python -X utf8`。先将素材整理成 [紧凑文本或 MusicXML](references/conversion.md)，能精确表示时也可直接编写 JSON。

```text
python scripts/convert_score.py input.txt --title "原创新曲" --instrumental --bpm 72 --output song.json
python scripts/validate_score.py song.json --playable
python scripts/render_score.py song.json --mode gesture --output song-gesture.html
python scripts/render_score.py song.json --mode keyboard --output song-keyboard.html
python scripts/render_score.py song.json --mode gesture --output song-gesture.md
python scripts/render_score.py song.json --mode keyboard --output song-keyboard.md
```

逐项处理错误和密集换手提示。在「动作说明」比对开头、中间转段、尾奏和一次换把。确认选音手、演奏手、实际低音弦、旋律品位、装饰音和歌词在两种输入下都一致。若有目标网页，实际导入 JSON，分别查看伴奏和旋律 TAB，听示范并试逐音模式。格式校验只证明数据可读。不要宣称已通过真人演奏或原曲对照，除非确实做过。

## 交付

默认给同一份 JSON、手势和键盘各自的独立 HTML 与 Markdown 链接。HTML 能离线定位、变速高亮、查看逐格动作并下载同谱 JSON。在回复里先给歌曲版本、简化位置、第一小节怎么弹和建议练习速度。需要听音和判定时，用户可在 Air Chords「曲谱库 → 导入 JSON / MusicXML」打开，选声部，听示范，先「等我弹对」再「原谱跟拍」。只交付用户指定的范围。编谱不包含推送仓库或发布网页。
