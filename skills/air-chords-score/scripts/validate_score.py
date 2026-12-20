"""Validate portable Air Chords gesture scores without third-party packages."""

import argparse
import json
import pathlib
import sys
from urllib.parse import urlparse

DEFAULT_CONTRACT = pathlib.Path(__file__).resolve().parents[1] / "assets" / "score-contract.json"


def load_json(path):
    return json.loads(
        sys.stdin.read() if str(path) == "-" else pathlib.Path(path).read_text(encoding="utf-8-sig")
    )


def validate_lyrics(data, meter, allow_legacy=False):
    errors = []
    mode, lyrics = data.get("vocalMode"), data.get("lyrics")
    if mode not in ["vocal", "instrumental"] and not (allow_legacy and mode is None):
        errors.append("新谱必须标明vocalMode：vocal（歌曲）或instrumental（纯音乐）。")
    if mode == "vocal" and not lyrics:
        errors.append("歌曲谱必须包含带拍点的歌词，不能省略歌词。")
    if "lyrics" not in data:
        return errors
    if not isinstance(lyrics, dict):
        return errors + ["lyrics需为对象。"]
    if mode == "instrumental":
        errors.append("纯音乐不应包含演唱歌词。")
    for field in ["language", "version"]:
        value = lyrics.get(field)
        if not isinstance(value, str) or not value.strip() or len(value) > 160:
            errors.append("歌词" + field + "需为1–160字。")
    if lyrics.get("source") not in ["user-provided", "public-domain", "licensed", "original"]:
        errors.append("歌词需标明素材来源。")
    if "sourceUrl" in lyrics and (
        not isinstance(lyrics["sourceUrl"], str)
        or urlparse(lyrics["sourceUrl"]).scheme not in ["http", "https"]
    ):
        errors.append("歌词来源需为http/https地址。")
    cues = lyrics.get("cues")
    if not isinstance(cues, list) or not 1 <= len(cues) <= 512:
        return errors + ["歌词cues需为1–512项数组。"]
    bars = data.get("bars")
    if not meter or not isinstance(bars, list):
        return errors
    size, previous = len(meter["labels"]), 0
    for index, cue in enumerate(cues):
        at = f"第{index + 1}句歌词："
        if not isinstance(cue, dict):
            errors.append(at + "内容无效。")
            continue
        bar, step = cue.get("bar"), cue.get("step", 0)
        end_bar, end_step = cue.get("endBar", bar), cue.get("endStep", size)
        if (
            any(type(v) is not int for v in [bar, step, end_bar, end_step])
            or not 0 <= bar < len(bars)
            or not 0 <= end_bar < len(bars)
            or not 0 <= step < size
            or not 0 <= end_step <= size
        ):
            errors.append(at + "起止小节或拍点无效。")
            continue
        start, end = bar * size + step, end_bar * size + end_step
        if start < previous or end <= start or end > len(bars) * size:
            errors.append(at + "歌词需按时间排序，不重叠，且不能越过全曲。")
        previous = end
        text = cue.get("text")
        if not isinstance(text, str) or not text.strip() or len(text) > 300:
            errors.append(at + "文字需为1–300字。")
        if "translation" in cue and (
            not isinstance(cue["translation"], str) or len(cue["translation"]) > 300
        ):
            errors.append(at + "译文最多300字。")
    return errors


def numeral(value, low, high):
    return type(value) in (int, float) and low <= value <= high


def integer(value, low, high):
    return type(value) is int and low <= value <= high


def validate_tab(notes, size, contract):
    if not isinstance(notes, list) or len(notes) > size * 6:
        return ["tab 必须是逐音数组，每格至多六个音。"]
    if "tab" not in contract:
        return ["请先同步新版含 TAB 的能力清单。"]
    previous, seen, errors = -1, set(), []
    for n in notes:
        if (
            not isinstance(n, dict)
            or not integer(n.get("step"), 0, size - 1)
            or not integer(n.get("string"), 1, 6)
            or not integer(n.get("fret"), 0, 24)
        ):
            errors.append("TAB 限小节内的整数拍点、1–6 弦和 0–24 品。")
            continue
        key = n["step"], n["string"]
        if n["step"] < previous or key in seen:
            errors.append("TAB 按拍点升序，同格同弦只放一个音。")
        previous = n["step"]
        seen.add(key)
        fx, target, fret = n.get("technique", "normal"), n.get("to"), n["fret"]
        if not isinstance(fx, str) or fx not in contract["tab"]["techniques"]:
            errors.append("未知 TAB 技法。")
        if fx in contract["tab"]["requiresTo"]:
            if (
                not integer(target, 0, 24)
                or target == fret
                or (fx == "hammer" and target < fret)
                or (fx == "pull" and target > fret)
                or (fx == "bend" and not 1 <= target - fret <= 4)
            ):
                errors.append("目标品错误。击弦向上，勾弦向下，推弦上行 1–4 品。")
        elif "to" in n:
            errors.append("该技法不需要目标品。")
        if "duration" in n and not integer(n["duration"], 1, 32):
            errors.append("TAB 时值必须是 1–32 格。")
        if "velocity" in n and not numeral(n["velocity"], 0.1, 1):
            errors.append("TAB 力度必须为 0.1–1。")
    return errors


def grid_meter(data, contract):
    base = contract["meters"].get(data.get("meter")) if isinstance(data.get("meter"), str) else None
    if not base or data.get("grid") != 2:
        return base
    parts = ["", "e", "与", "a"] if base["division"] == 2 else ["", "+", "la", "+", "li", "+"]
    return {
        **base,
        "division": len(parts),
        "labels": [
            str(beat + 1) if not part else part for beat in range(base["beats"]) for part in parts
        ],
    }


def events_in(data, bar, pattern):
    if "events" in bar:
        return bar["events"]
    factor = 2 if data.get("grid") == 2 else 1
    return [{**e, "step": e["step"] * factor} for e in pattern["events"]] if pattern else []


def validate(data, contract, allow_legacy=False):
    errors = []
    if not isinstance(data, dict):
        return ["谱面必须是 JSON 对象。"]
    if (
        data.get("format") != contract["format"]
        or type(data.get("version")) is not int
        or data.get("version") != 1
    ):
        errors.append("格式或版本不受支持。")
    title = data.get("title")
    if not isinstance(title, str) or not title.strip() or len(title) > 120:
        errors.append("标题需为1–120字。")
    meter = grid_meter(data, contract)
    if not integer(data.get("grid", 1), 1, 2):
        errors.append("grid 必须是 1 或 2。")
    if not meter:
        errors.append("拍号需为4/4、3/4或6/8。")
    bpm = data.get("bpm")
    if type(bpm) not in [int, float] or not 40 <= bpm <= 160:
        errors.append("BPM需为40–160。")
    bars = data.get("bars")
    if not isinstance(bars, list) or not 1 <= len(bars) <= 256:
        errors.append("小节数需为1–256。")
        bars = []
    notes = data.get("notes", [])
    if (
        not isinstance(notes, list)
        or len(notes) > 12
        or any(not isinstance(n, str) or len(n) > 300 for n in notes)
    ):
        errors.append("说明需为最多12项的文字数组，每项不超过300字。")
    if "sourceUrl" in data and (
        not isinstance(data["sourceUrl"], str)
        or urlparse(data["sourceUrl"]).scheme not in ["http", "https"]
    ):
        errors.append("sourceUrl需为http/https地址。")
    for field in ["song", "attribution", "key"]:
        if field in data and (not isinstance(data[field], str) or len(data[field]) > 800):
            errors.append("作品信息必须是最多 800 字的文本。")
    if not meter:
        return errors
    errors.extend(validate_lyrics(data, meter, allow_legacy))
    chords = {c["name"]: c for c in contract["chords"]}
    slots = data.get("chordSlots", contract.get("defaultSlots", ["C", "Dm", "Em", "F", "G", "Am"]))
    if (
        not isinstance(slots, list)
        or len(slots) != 6
        or any(not isinstance(n, str) or n not in chords for n in slots)
        or len(set(slots)) != 6
    ):
        errors.append("chordSlots需为六个不同的受支持和弦。")
        slots = []
    if "transpose" in data and (
        type(data["transpose"]) is not int or not -12 <= data["transpose"] <= 12
    ):
        errors.append("transpose需为-12到+12的整数半音。")
    patterns = {p["id"]: p for p in contract["patterns"]}
    size = len(meter["labels"])
    for index, bar in enumerate(bars):
        at = f"第{index + 1}小节："
        if not isinstance(bar, dict):
            errors.append(at + "内容无效。")
            continue
        if "tab" in bar:
            errors.extend(at + e for e in validate_tab(bar["tab"], size, contract))
        chord = bar.get("chord")
        if not isinstance(chord, str) or chord not in chords or chord not in slots:
            errors.append(at + "和弦不受支持。")
        section = bar.get("section", "")
        if not isinstance(section, str) or len(section) > 40:
            errors.append(at + "段落名无效。")
        pattern = patterns.get(bar.get("pattern")) if isinstance(bar.get("pattern"), str) else None
        if "pattern" in bar and (not pattern or pattern["meter"] != data["meter"]):
            errors.append(at + "节奏型未知或拍号不一致。")
        if not pattern and "events" not in bar:
            errors.append(at + "需要pattern或events。")
        changes = bar.get("changes", [])
        if not isinstance(changes, list) or len(changes) > 8:
            errors.append(at + "换和弦标记无效。")
            changes = []
        previous = 0
        clean_changes = []
        for change in changes:
            if (
                not isinstance(change, dict)
                or type(change.get("step")) is not int
                or not previous < change["step"] < size
                or not isinstance(change.get("chord"), str)
                or change["chord"] not in chords
                or change["chord"] not in slots
            ):
                errors.append(at + "换和弦需在小节内按升序填写，且不能重复。")
            else:
                previous = change["step"]
                clean_changes.append(change)
        events = events_in(data, bar, pattern)
        if not isinstance(events, list) or len(events) > 48:
            errors.append(at + "事件需为不超过48项的数组。")
            continue
        previous = -1
        for event in events:
            if (
                not isinstance(event, dict)
                or type(event.get("step")) is not int
                or not previous < event["step"] < size
                or event.get("action") not in contract["actions"]
            ):
                errors.append(at + "事件需按拍点升序排列，同格只放一个动作。")
                continue
            previous = event["step"]
            for flag in ["accent", "palmMute"]:
                if flag in event and type(event[flag]) is not bool:
                    errors.append(at + flag + "需为布尔值。")
            if any(
                k in event for k in ["spread", "fret", "to", "technique", "duration", "partner", "voice"]
            ):
                errors.append(at + "请把旋律品位和技法写入 tab。")
            if event["action"] != "pluck" and ("string" in event or "strings" in event):
                errors.append(at + "只有 pluck 需要弦号。")
            if "velocity" in event and not numeral(event["velocity"], 0.1, 1):
                errors.append(at + "力度必须为 0.1–1。")
            if "strings" in event and "string" in event:
                errors.append(at + "请在 string 和 strings 中二选一。")
            if event["action"] != "pluck":
                continue
            strings = event.get("strings", [event.get("string")])
            if (
                not isinstance(strings, list)
                or not 1 <= len(strings) <= 6
                or any(s != "bass" and (type(s) is not int or not 1 <= s <= 6) for s in strings)
                or len({str(s) for s in strings}) != len(strings)
                or ("strings" in event and any(s == "bass" for s in strings))
            ):
                errors.append(at + "拨弦需填写有效string或strings。")
                continue
            current = chord
            for change in clean_changes:
                if change["step"] <= event["step"]:
                    current = change["chord"]
            if isinstance(current, str) and current in chords:
                for string in strings:
                    if string != "bass" and chords[current]["frets"][6 - string] < 0:
                        errors.append(at + f"{current}和弦不弹第{string}弦。")
    return errors


def playability(data, contract):
    """Assess both parts independently. A tempo suggestion is a heuristic."""
    m = grid_meter(data, contract)
    size, division = len(m["labels"]), m["division"]
    patterns = {p["id"]: p for p in contract["patterns"]}
    bass = {c["name"]: c["bassString"] for c in contract["chords"]}
    errors, warnings = [], []
    limit = data["bpm"]
    for part in ["伴奏", "旋律"]:
        prev = None
        for i, bar in enumerate(data["bars"]):
            chord = bar["chord"]
            changes = {c["step"]: c["chord"] for c in bar.get("changes", [])}
            events = events_in(data, bar, patterns.get(bar.get("pattern")))
            for j in range(size):
                chord = changes.get(j, chord)
                at = f"{part} {i + 1} 小节 {j + 1} 格"
                if part == "伴奏":
                    e = next((e for e in events if e["step"] == j and e["action"] != "rest"), None)
                    if not e:
                        continue
                    strings = e.get("strings", [e.get("string")])
                    if e["action"] == "pluck" and not all(
                        k in [1, 2, 3, "bass", bass[chord]] for k in strings
                    ):
                        errors.append(f"{at} 手势不能拨 {chord} 的这组弦。")
                    base, action, mute = 0, e["action"], e.get("palmMute", False)
                else:
                    notes = [n for n in bar.get("tab", []) if n["step"] == j]
                    if not notes:
                        continue
                    if len({n["fret"] for n in notes}) > 1 or sum(n["string"] > 3 for n in notes) > 1:
                        errors.append(f"{at} 手势不能同时选多个品位或拨两根低音弦。")
                    fret = notes[0]["fret"]
                    base, action, mute = (
                        ((fret - 1) // 6 if fret else prev[4] if prev else 0),
                        "pluck",
                        False,
                    )
                absolute = i * size + j
                if prev:
                    delta = absolute - prev[0]
                    moves = (base - prev[4]) % 4
                    gap = (
                        700 * moves + 340
                        if moves
                        else 420
                        if (part == "伴奏" and chord != prev[1]) or mute != prev[3]
                        else 345
                        if "pluck" in [prev[2], action]
                        else 245
                    )
                    candidate = 60000 * delta // (gap * division)
                    if candidate < data["bpm"]:
                        limit = min(limit, candidate)
                        warnings.append(
                            f"{at} 前仅有 {round(60000 * delta / (division * data['bpm']))} ms 准备。"
                        )
                prev = absolute, chord, action, mute, base
    if warnings:
        warnings.append(
            f"建议从 {limit} BPM 试起。"
            if limit >= 40
            else "建议先用「等我弹对」或疏开密集的换把和动作。"
        )
    return errors, warnings


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("score")
    parser.add_argument("--contract", default=str(DEFAULT_CONTRACT))
    parser.add_argument(
        "--allow-legacy", action="store_true", help="Only for migrating older scores without vocalMode."
    )
    parser.add_argument(
        "--playable",
        action="store_true",
        help="Check gesture reach in both parts and report dense changes.",
    )
    args = parser.parse_args()
    try:
        data, contract = load_json(args.score), load_json(args.contract)
        errors = validate(data, contract, args.allow_legacy)
        if args.playable and not errors:
            errors, warnings = playability(data, contract)
            for warning in warnings:
                print("提示", warning, file=sys.stderr)
    except (OSError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    if errors:
        for error in errors:
            print(error, file=sys.stderr)
        return 1
    print(f"PASS: {data['title']} | {len(data['bars'])} bars | {data['meter']} | {data['bpm']} BPM")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
