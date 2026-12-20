"""Render a complete, single-input score with lyrics and explicit beat actions."""

import argparse
import pathlib

from validate_score import (
    DEFAULT_CONTRACT,
    events_in,
    grid_meter,
    load_json,
    playability,
    validate,
)


def text(value):
    return (
        str(value)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\n", " ")
        .replace("|", "／")
        .replace("`", "'")
    )


def chord_at(bar, step):
    chord = bar["chord"]
    for change in bar.get("changes", []):
        if change["step"] <= step:
            chord = change["chord"]
    return chord


def instruction(event, mode, chord, contract):
    kind = event["action"]
    if kind == "body":
        return "四指收拢，拇指在外，短促上击敲板" if mode == "gesture" else "按B，敲板"
    if kind == "rest":
        return "等，不弹，让余音延续"
    muted = event.get("palmMute", False)
    strings = event.get(
        "strings",
        [
            contract["chords"][next(i for i, c in enumerate(contract["chords"]) if c["name"] == chord)][
                "bassString"
            ]
            if event.get("string") == "bass"
            else event.get("string")
        ],
    )
    if mode == "gesture":
        if kind == "cut":
            return "五指全部收紧成拳，停住余音"
        if kind == "chuck":
            return "四指收拢、拇指在外，整掌短促下拍发嚓声"
        prefix = "移到演奏手外侧闷音区，" if muted else ""
        if kind in ["down", "up"]:
            return prefix + ("张掌快下扫，缓慢回位" if kind == "down" else "张掌快上扫")
        bass = next(c["bassString"] for c in contract["chords"] if c["name"] == chord)
        fingers = {bass: "拇指", 3: "食指", 2: "中指", 1: "无名指"}
        if all(s in fingers for s in strings):
            return (
                prefix
                + "、".join(fingers[s] for s in strings)
                + "轻收，拨第"
                + "、".join(map(str, strings))
                + "弦"
            )
        raise ValueError("这份手势谱包含超出当前手指分工的弦号，需先改编，不能临时使用键盘代替。")
    keys = contract["keys"]
    if kind == "cut":
        return "右手小指按 ;，停住余音"
    if kind == "chuck":
        return "右手小指按单引号，拍弦发嚓声"
    prefix = "按住Shift，再" if muted else ""
    if kind in ["down", "up"]:
        return prefix + ("按H，下扫" if kind == "down" else "按Y，上扫")
    keymap = {int(item.split(":")[1]): item.split(":")[0] for item in keys["strings"]}
    if set(strings) == {1, 2, 3}:
        return prefix + "按M，合拨高音3、2、1弦"
    if event.get("string") == "bass":
        return prefix + "按空格，拨当前和弦低音第" + str(strings[0]) + "弦"
    return (
        prefix
        + "按"
        + "+".join(keymap[s] for s in strings)
        + "，拨第"
        + "、".join(map(str, strings))
        + "弦"
    )


def tab_action(note, mode, contract):
    fret, string = note["fret"], note["string"]
    base = max(0, (fret - 1) // 6) * 6
    slot = fret - base
    profile = contract["tab"]
    if mode == "gesture":
        left = f"比{slot}" if fret else "握拳"
        low = {4: "选音掌心靠内，拇指", 5: "掌心居中，拇指", 6: "选音掌心向外，拇指"}
        right = {1: "无名指", 2: "中指", 3: "食指", **low}[string] + "轻收"
    else:
        left = profile["keySlots"][slot]
        right = profile["stringKeys"][str(string)]
    zone = (
        (
            "第" + str(base // 6 + 1) + "区"
            if mode == "gesture"
            else profile["positionKeys"][base // 6] + "区"
        )
        if fret
        else "任意区"
    )
    fx = profile["techniques"][note.get("technique", "normal")]
    if "to" in note:
        fx += "到" + str(note["to"]) + "品"
    return f"{string}弦{fret}品（{zone} {left}，{right}，{fx}，{note.get('duration', 2)}格）"


def render(score, contract, mode="gesture"):
    errors = validate(score, contract)
    if errors:
        raise ValueError("\n".join(errors))
    if "down" not in contract["keys"]:
        raise ValueError("能力清单过旧，请先用当前应用导出score-contract.json。")
    reach, warnings = playability(score, contract)
    if mode == "gesture" and reach:
        raise ValueError("\n".join(reach))
    meter = grid_meter(score, contract)
    lead = any(b.get("tab") for b in score["bars"])
    size, division = len(meter["labels"]), meter["division"]
    slots = score.get("chordSlots", contract["defaultSlots"])
    chords = {c["name"]: c for c in contract["chords"]}
    chord_keys = contract["keys"]["chordKeys"]
    first = score["bars"][0]["chord"]
    first_slot = slots.index(first)
    first_bass = chords[first]["bassString"]
    patterns = {p["id"]: p for p in contract["patterns"]}
    accompaniment = any(
        e["action"] != "rest"
        for b in score["bars"]
        for e in events_in(score, b, patterns.get(b.get("pattern")))
    )
    description = "伴奏与旋律" if lead and accompaniment else "旋律独奏" if lead else "伴奏"
    label = "手势模式" if mode == "gesture" else "键盘模式"
    lines = [
        f"# {text(score['title'])} · {label}谱",
        "",
        f"{score['meter']} · {score['bpm']} BPM · {len(score['bars'])}小节 · {description}",
        "",
        f"**整首使用{label}。**",
        "",
        "左手先选和弦，右手到拍点再发声。"
        if accompaniment
        else "按六线谱选品，在相应弦上发声。空弦可以在任一把位演奏。",
        "",
    ]
    if mode == "gesture" and warnings:
        lines += [
            "**换手准备**　"
            + " ".join(warnings if len(warnings) <= 6 else warnings[:5] + warnings[-1:]),
            "",
        ]
    if lead:
        lines += [
            "## 旋律声部",
            "",
            (
                "在网页选择「旋律 TAB」。合奏可听另一路。"
                if accompaniment
                else "导入后自动打开「旋律 TAB」。"
            )
            + "先练起音品位和弦号，弹对后「谱内技法」添加装饰音。",
            "",
        ]
        lines += [
            contract["tab"]["gesture"]
            if mode == "gesture"
            else "按 Z X C V 选择 1–6、7–12、13–18、19–24 品区。0 是空弦。QWE / ASD 选区内第 1–6 品，UIO / JKL 拨第 6–1 弦。",
            "",
        ]
    if score.get("vocalMode") == "vocal":
        lyric = score["lyrics"]
        lines += [
            "歌词版本："
            + text(lyric["version"])
            + "；语言："
            + text(lyric["language"])
            + "。按句对齐这份练习编配。",
            ("中文译意只辅助理解。" if any(c.get("translation") for c in lyric["cues"]) else "")
            + "可边唱边弹。",
            "",
        ]
    elif score.get("vocalMode") == "instrumental":
        lines += ["纯音乐，无演唱歌词。", ""]
    if accompaniment:
        lines += ["## 先练四步", ""]
        lines += [
            f"本谱六槽：{'；'.join(str(i + 1) + '=' + name for i, name in enumerate(slots))}。",
            "",
            f"全局移调：{score.get('transpose', 0):+d} 半音；槽位和指型不变。",
            "",
        ]
        if mode == "gesture":
            lines += [
                f"1. 左手比{first_slot + 1}，等{first}标签亮起。",
                f"2. 保持{first}，右手张掌短促下挥一次；缓慢回位不弹。",
                f"3. 右手拇指轻收，拨{first}的低音第{first_bass}弦；松开后再拨。",
                "4. 右手五指全部收紧成拳，停止余音。",
                "",
                "开启摄像头后按3步提示自动准备，没有另一个校准按钮。右手手掌略斜向镜头（可从约45°尝试），手腕停稳再拨弦；拇指低音、食指3、中指2、无名指1，小指自然放松。多指等幅轻收可合拨；不用指向画面。外侧着色区弹短音，移回主区恢复自然延音。四指收拢、拇指在外，短促下拍发嚓声，向上击打敲板。全拳安静止音。",
            ]
        else:
            lines += [
                f"1. 左手点按{chord_keys[first_slot]}（或{first_slot + 1}），选{first}后松开，不要长按和弦键。",
                "2. 右手H下扫、Y上扫。",
                f"3. 右拇指空格拨当前和弦低音（{first}为{first_bass}弦）；UIO / JKL分别拨6、5、4 / 3、2、1弦，M合拨3、2、1弦。",
                "4. 右小指 ; 止音，单引号拍弦，B 敲板。左小指按住Shift时发短音，松开恢复。",
                "",
                "右手食指负责Y/H/U/J/M，中指I/K，无名指O/L，小指;与单引号，拇指空格。P暂停/继续滚动跟奏，Esc停止。多键合拨受键盘硬件限制，优先用M合拨高音三弦；和弦键点按锁定可减少冲突。",
            ]
        lines += [
            "",
            "手势6是拇指＋小指，左手握拳保持原和弦。"
            if mode == "gesture"
            else "左手Q W E / A S D按槽位1–6排列，数字1–6为别名。换和弦不自动发声。",
            "",
            f"6弦最低，1弦最高。每拍 {division} 格。等表示保留余音，止音才安静收声。",
            "",
            "## 歌词与逐拍动作",
            "",
        ]
    else:
        lines += [
            f"全局移调 {score.get('transpose', 0):+d} 半音。每拍 {division} 格。",
            "",
            "## 逐拍旋律",
            "",
        ]
    for index, bar in enumerate(score["bars"]):
        lines += [
            f"### 第{index + 1}小节" + (" · " + text(bar["section"]) if bar.get("section") else ""),
            "",
        ]
        for cue in score.get("lyrics", {}).get("cues", []):
            start = cue["bar"] * size + cue.get("step", 0)
            end = cue.get("endBar", cue["bar"]) * size + cue.get("endStep", size)
            if start < (index + 1) * size and end > index * size:
                lines += [
                    "歌词"
                    + ("（接上一句）" if cue["bar"] < index else "")
                    + "：**"
                    + text(cue["text"])
                    + "**",
                    "",
                ]
                if cue.get("translation"):
                    lines += ["译意：" + text(cue["translation"]), ""]
        if accompaniment:
            changes = [{"step": 0, "chord": bar["chord"]}] + bar.get("changes", [])
            for change in changes:
                step, name = change["step"], change["chord"]
                beat, sub = step // division + 1, step % division
                where = f"第{beat}拍" + (
                    "后半拍" if sub and division == 2 else f"第{sub + 1}小格" if sub else "拍头"
                )
                number = slots.index(name) + 1
                left = (
                    f"比{number}，选{name}"
                    if mode == "gesture"
                    else f"点按{chord_keys[number - 1]}（或{number}），选{name}后松开"
                )
                lines += [f"左手：**{left}**（{where}开始）。", ""]
            events = events_in(score, bar, patterns.get(bar.get("pattern")))
            next_bar = score["bars"][index + 1] if index + 1 < len(score["bars"]) else None
            if next_bar and next_bar["chord"] != chord_at(bar, size - 1):
                number = slots.index(next_bar["chord"])
                prepare = "比" + str(number + 1) if mode == "gesture" else "按" + chord_keys[number]
                lines += [f"下一小节预备　**{next_bar['chord']} · {prepare}**", ""]
            for beat in range(meter["beats"]):
                parts = []
                for sub in range(division):
                    step = beat * division + sub
                    event = next((e for e in events if e["step"] == step), {"action": "rest"})
                    when = "拍头" if sub == 0 else "半拍后" if division == 2 else f"第{sub + 1}格"
                    parts.append(when + "：" + instruction(event, mode, chord_at(bar, step), contract))
                lines.append(
                    f"- 第{beat + 1}"
                    + ("大拍" if division == 3 else "拍")
                    + "："
                    + "；".join(parts)
                    + "。"
                )
        if bar.get("tab"):
            lines += ["", "**旋律 TAB**", ""]
            for note in bar["tab"]:
                beat, sub = divmod(note["step"], division)
                lines.append(f"- 第{beat + 1}拍第{sub + 1}格　" + tab_action(note, mode, contract))
        elif lead:
            lines += ["", "本小节没有新起音。上一小节的延音按标记时值保留。"]
        lines += [""]
    lines += [
        "## 在网页练习",
        "",
        f"选择{label}，导入同名JSON。先听示范，再点“开始跟奏”。",
        "",
        "选「等我弹对」逐音练习。原谱跟拍检查时机。提前看高亮右边的格子。正确变绿，错误或漏弹变红。"
        + ("入门下扫保留止音、拍弦和敲板。" if accompaniment else ""),
        "",
    ]
    if score.get("notes"):
        lines += ["## 编配说明", ""] + ["- " + text(n) for n in score["notes"]] + [""]
    if score.get("attribution"):
        lines += [text(score["attribution"]), ""]
    if score.get("sourceUrl"):
        lines += [f"编配资料：[来源]({score['sourceUrl']})。", ""]
    if score.get("lyrics", {}).get("sourceUrl"):
        lines += [f"歌词资料：[来源]({score['lyrics']['sourceUrl']})。", ""]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("score")
    parser.add_argument("--mode", choices=["gesture", "keyboard"], default="gesture")
    parser.add_argument("--output", required=True)
    parser.add_argument("--contract", default=str(DEFAULT_CONTRACT))
    args = parser.parse_args()
    output = pathlib.Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    score, contract = load_json(args.score), load_json(args.contract)
    if output.suffix.lower() == ".html":
        from sheet import make_page

        content = make_page(score, contract, args.mode)
    else:
        content = render(score, contract, args.mode)
    output.write_text(content, encoding="utf-8")
    print(str(output))


if __name__ == "__main__":
    main()
