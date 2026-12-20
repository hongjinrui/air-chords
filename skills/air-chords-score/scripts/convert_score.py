"""Convert a compact chord chart or one MusicXML part to a portable score.
Python standard library only. Unsupported input fails with a location.
"""

import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from fractions import Fraction
from itertools import product
from pathlib import Path

from validate_score import DEFAULT_CONTRACT, load_json, playability, validate

FX = {
    "sl": "slide",
    "h": "hammer",
    "p": "pull",
    "b": "bend",
    "~": "vibrato",
    "T": "tap",
    "H": "harmonic",
    "M": "mute",
}


def split(line):
    return [a.strip() for a in line.strip().strip("|").split("|")]


def read_tab(line, size):
    if line == "-":
        return []
    tokens = line.split()
    if len(tokens) != size:
        raise ValueError(f"TAB 需要 {size} 格，延音写 -，休止写 . 。")
    notes = []
    for step, token in enumerate(tokens):
        if token == "-":
            for note in notes:
                if note["step"] + note["duration"] == step:
                    note["duration"] += 1
        elif token != ".":
            for value in token.split("+"):
                m = re.fullmatch(r"([1-6])/(\d{1,2})(?:(sl|h|p|b)(\d{1,2})|(~|T|H|M))?", value)
                if not m:
                    raise ValueError("无法读取 TAB 记号 " + value)
                string, fret, motion, target, deco = m.groups()
                n = dict(step=step, string=int(string), fret=int(fret), duration=1)
                if motion or deco:
                    n["technique"] = FX[motion or deco]
                if motion:
                    n["to"] = int(target)
                notes.append(n)
    return notes


def read_chart(source, size, default):
    bars, cues = [], []
    section, pattern = "主题", default
    groups = []
    for number, line in enumerate(source.splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("//"):
            continue
        if line.startswith("[") and line.endswith("]"):
            section = line[1:-1]
        elif line.startswith("@pattern "):
            pattern = line.split(maxsplit=1)[1]
        elif line.startswith(("@tab ", "@lyrics ")):
            tag, values = line.split(maxsplit=1)
            lines = split(values)
            if not groups or len(lines) != len(groups):
                raise ValueError(f"第 {number} 行与上一行和弦的小节数不符。")
            for idx, part in zip(groups, lines):
                if tag == "@tab":
                    if "tab" in bars[idx]:
                        raise ValueError(f"第 {idx + 1} 小节的 TAB 重复。")
                    bars[idx]["tab"] = read_tab(part, size)
                elif part != "-":
                    cues.append(dict(bar=idx, step=0, endBar=idx, endStep=size, text=part))
        elif line.startswith("@"):
            raise ValueError("未知指令 " + line)
        else:
            groups = []
            for segment in split(line):
                items = segment.split()
                if not items or size % len(items):
                    raise ValueError(f"第 {number} 行和声无法均分。")
                groups.append(len(bars))
                b = dict(chord=items[0], pattern=pattern, section=section)
                if len(items) > 1:
                    b["changes"] = [
                        dict(step=j * size // len(items), chord=c) for j, c in enumerate(items) if j
                    ]
                bars.append(b)
    return bars, cues


def pitch(note):
    p = note.find("pitch")
    if p is None:
        raise ValueError("只接受有音高的旋律音符。")
    step, octave = p.findtext("step"), p.findtext("octave")
    if step not in list("CDEFGAB") or octave is None:
        raise ValueError("音名或八度缺失。")
    return (
        12 * (int(octave) + 1)
        + dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)[step]
        + int(p.findtext("alter", "0"))
    )


def choose_frets(group, previous, tuning, at, occupied=()):
    variants = []
    for n in group:
        mid = n["pitch"]
        candidates = [
            (6 - i, mid - open_note) for i, open_note in enumerate(tuning) if 0 <= mid - open_note <= 24
        ]
        if n.get("string") is not None or n.get("fret") is not None:
            candidates = [
                (s, f) for s, f in candidates if n.get("string", s) == s and n.get("fret", f) == f
            ]
        if not candidates:
            raise ValueError(f"{at} MIDI {mid} 超出音域或弦品与音高不符。确认八度、调弦或 --octave。")
        variants.append([(s, f) for s, f in candidates if s not in occupied])

    def cost(shape):
        span = max(f for s, f in shape) - min(f for s, f in shape)
        return 6 * span + sum(
            f * 0.38 + abs(previous - f) * 0.35 + (4 if s > 3 else 0) + (10 if f > 6 else 0)
            for s, f in shape
        )

    if len(group) > 6:
        raise ValueError(f"{at} 同时发声超过六根弦。")
    best = min(
        (combo for combo in product(*variants) if len(set(s for s, f in combo)) == len(group)),
        key=cost,
        default=None,
    )
    if not best:
        raise ValueError(f"{at} 无法分配不同琴弦。")
    return best


def harmony(node):
    kind = node.findtext("kind")
    suffix = {
        "major": "",
        "minor": "m",
        "dominant": "7",
        "major-seventh": "maj7",
        "minor-seventh": "m7",
        "suspended-fourth": "sus4",
        "suspended-second": "sus2",
        "power": "5",
        "major-sixth": "6",
    }
    if kind not in suffix or node.find("degree") is not None:
        raise ValueError("需人工编配此和弦类型 " + str(kind))

    def root(tag):
        base = node.findtext(f"{tag}/{tag}-step")
        alter = int(node.findtext(f"{tag}/{tag}-alter", "0"))
        if not base or alter not in (-1, 0, 1):
            raise ValueError("无法读取和弦根音。")
        raw = base + {-1: "b", 0: "", 1: "#"}[alter]
        return {"Db": "C#", "D#": "Eb", "Gb": "F#", "G#": "Ab", "A#": "Bb"}.get(raw, raw)

    return root("root") + suffix[kind] + ("/" + root("bass") if node.find("bass") is not None else "")


def add_note(positions, ties, node, entry, start, step, at):
    kinds = {t.get("type") for t in node.findall("tie") + node.findall(".//tied")}
    key = (node.findtext("staff", "1"), node.findtext("voice", "1"), entry["pitch"])
    if kinds.intersection({"stop", "continue"}):
        pending = ties.get(key)
        if not pending or pending["end"] != start:
            raise ValueError(at + " 延音线与前一音符不衔接。")
        origin = pending["item"]
        for tag in ("string", "fret"):
            if tag in entry and tag in origin and entry[tag] != origin[tag]:
                raise ValueError(at + " 延音线两端弦品冲突。")
            if tag in entry:
                origin[tag] = entry[tag]
        origin["duration"] += entry["duration"]
        pending["end"] += entry["duration"]
        if not kinds.intersection({"start", "continue"}):
            del ties[key]
        return
    if "start" in kinds:
        if key in ties:
            raise ValueError(at + " 重复的延音线起点。")
        ties[key] = dict(item=entry, end=start + entry["duration"])
    positions[step].append(entry)


def read_tempo(node, meter):
    sound = node if node.tag == "sound" else node.find("sound")
    bpm = float(sound.get("tempo", 0)) if sound is not None else 0
    if not bpm:
        met = node.find("direction-type/metronome")
        if met is None:
            return None
        beat = {"whole": 4, "half": 2, "quarter": 1, "eighth": 0.5}.get(met.findtext("beat-unit"))
        if not beat or not met.findtext("per-minute"):
            return None
        bpm = (
            float(met.findtext("per-minute"))
            * beat
            * (1.5 if met.find("beat-unit-dot") is not None else 1)
        )
    if bpm > 0:
        return int(bpm * (2 / 3 if meter == "6/8" else 1) + 0.5)
    return None


def parse_xml(source, contract, args):
    if re.search(r"<!ENTITY", source, re.I):
        raise ValueError("不接受 XML 实体声明。")
    root = ET.fromstring(source)
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    if root.tag != "score-partwise":
        raise ValueError("只接受未压缩的 score-partwise MusicXML。")
    parts = root.findall("part")
    if not 1 <= args.part <= len(parts):
        raise ValueError("请选择存在的声部，编号从 1 开始。")
    part = parts[args.part - 1]
    if part.find(".//repeat") is not None or part.find(".//ending") is not None:
        raise ValueError("请先按演奏顺序展开反复与房子。")
    meter, divisions, tempo = None, None, None
    bars, cues = [], []
    chord = "C" if args.pattern == "none" else args.chord
    ties, groups = {}, []
    prev = 0
    section = "主题"
    for index, measure in enumerate(part.findall("measure")):
        at = f"第{index + 1}小节"
        if measure.get("implicit") == "yes":
            raise ValueError(at + " 含弱起小节，请先在开头补足休止。")
        if measure.find(".//transpose") is not None:
            raise ValueError(at + " 请先导出实音乐谱，避免对移调乐器重复换算。")
        beats = measure.findtext("attributes/time/beats")
        if beats:
            sig = beats + "/" + str(measure.findtext("attributes/time/beat-type"))
            if sig not in contract["meters"] or (meter and sig != meter):
                raise ValueError(at + " 不支持此拍号或中途变拍。")
            meter = sig
        if not meter:
            meter = args.meter
        if meter not in contract["meters"]:
            raise ValueError(at + " 需要拍号。")
        size = len(contract["meters"][meter]["labels"]) * args.grid
        positions = defaultdict(list)
        chords, words = {}, []
        point = total = Fraction(0)
        last = None

        def grid(value):
            if value.denominator != 1:
                raise ValueError(at + " 含无法量化的拍点。十六分音符请用 --grid 2，三连音需先改编。")
            return int(value)

        def units(value):
            if not divisions or divisions <= 0:
                raise ValueError(at + " 缺少 divisions。")
            return Fraction(int(value) * 2 * args.grid, divisions)

        for node in measure:
            if node.tag == "attributes" and node.find("divisions") is not None:
                divisions = int(node.findtext("divisions"))
            if node.tag in ["direction", "sound"]:
                section = node.findtext("direction-type/rehearsal", section)
                n = read_tempo(node, meter)
                if n is not None:
                    if tempo is not None and tempo != n and args.bpm is None:
                        raise ValueError(at + " 有速度变化，请先分段或用 --bpm 明确统一速度。")
                    tempo = n
            if node.tag == "harmony" and args.pattern != "none":
                pos = grid(point + units(node.findtext("offset", "0")))
                if not 0 <= pos < size or pos in chords:
                    raise ValueError(at + " 和声位置冲突。")
                chords[pos] = harmony(node)
            if node.tag in ["backup", "forward"]:
                amount = units(node.findtext("duration", "0"))
                if amount <= 0:
                    raise ValueError(at + " 时间偏移无效。")
                last = None
                point += (-1 if node.tag == "backup" else 1) * amount
                total = max(point, total)
                if point < 0:
                    raise ValueError(at + " 负时间位置。")
            if node.tag != "note":
                continue
            if node.find("grace") is not None:
                raise ValueError(at + " 含倚音，请先给出明确时值。")
            duration = units(node.findtext("duration", "0"))
            if duration <= 0:
                raise ValueError(at + " 缺少有效时值。")
            if node.find("chord") is None:
                last = point
                point += duration
            if last is None:
                raise ValueError(at + " 合拨缺少起始音符。")
            total = max(total, last + duration)
            if node.find("rest") is not None:
                continue
            step = grid(last)
            entry = dict(pitch=pitch(node) + args.octave * 12, duration=grid(duration))
            for tag in ["string", "fret"]:
                value = node.findtext(".//technical/" + tag)
                if value:
                    entry[tag] = int(value)
            if node.find(".//accent") is not None or node.find(".//strong-accent") is not None:
                entry["velocity"] = 0.98
            add_note(positions, ties, node, entry, index * size + step, step, at)
            word = node.findtext("lyric/text")
            if word:
                words.append((step, word, node.findtext("lyric/syllabic")))
        if total != size:
            raise ValueError(f"{at} 计入休止符后共 {total} 格，应为 {size} 格。")
        chord = chords.pop(0, chord)
        if not chord:
            raise ValueError(at + " 缺少和声。请给出 --chord 作为起始和弦，或在 MusicXML 中标注。")
        b = dict(section=section, chord=chord, tab=[])
        if args.pattern == "none":
            b["events"] = []
        else:
            b["pattern"] = args.pattern or {"4/4": "arp-8", "3/4": "waltz-3", "6/8": "sway-6"}[meter]
        if chords:
            b["changes"] = [dict(step=k, chord=v) for k, v in sorted(chords.items())]
            chord = b["changes"][-1]["chord"]
        for step, group in sorted(positions.items()):
            groups.append((index * size + step, step, group, b, at))
        if words:
            words.sort(key=lambda item: item[0])
            line = "".join(
                text
                if i == 0 or args.language.startswith(("zh", "ja")) or syllabic in ("middle", "end")
                else " " + text
                for i, (_, text, syllabic) in enumerate(words)
            )
            cues.append(dict(bar=index, step=words[0][0], endBar=index, endStep=size, text=line))
        bars.append(b)
    if ties:
        raise ValueError("乐谱结尾有未闭合的延音线。")
    if args.pattern == "none" and not groups:
        raise ValueError("选择的声部没有旋律音符。")
    busy = {}
    for time, step, group, b, at in groups:
        occupied = {s for s, end in busy.items() if end > time}
        fingering = choose_frets(group, prev, contract["tab"]["standardTuning"], at, occupied)
        for item, (string, fret) in zip(group, fingering):
            n = dict(step=step, duration=item["duration"], string=string, fret=fret)
            if "velocity" in item:
                n["velocity"] = item["velocity"]
            b["tab"].append(n)
            busy[string] = time + item["duration"]
            prev = fret
    args.meter = meter
    if args.bpm is None:
        args.bpm = tempo
    return bars, cues


def convert(source, contract, args):
    if args.xml:
        bars, cues = parse_xml(source, contract, args)
    else:
        if args.pattern == "none":
            raise ValueError("纯旋律模式限 MusicXML。")
        args.meter = args.meter or "4/4"
        args.pattern = args.pattern or {"4/4": "arp-8", "3/4": "waltz-3", "6/8": "sway-6"}[args.meter]
        bars, cues = read_chart(
            source, len(contract["meters"][args.meter]["labels"]) * args.grid, args.pattern
        )
    names = list(
        dict.fromkeys(n for b in bars for n in [b["chord"]] + [e["chord"] for e in b.get("changes", [])])
    )
    if len(names) > 6:
        raise ValueError("超过六个固定和弦，需要人工决定改编方式。")
    slots = contract["defaultSlots"][:]
    for name in names:
        if name not in slots:
            slots[next(i for i, c in enumerate(slots) if c not in names)] = name
    if args.instrumental and cues:
        raise ValueError("已含歌词，不可再声明纯音乐。")
    data = dict(
        format=contract["format"],
        version=1,
        title=args.title,
        attribution=args.credit,
        meter=args.meter,
        bpm=72 if args.bpm is None else args.bpm,
        grid=args.grid,
        bars=bars,
        chordSlots=slots,
        vocalMode="instrumental" if args.instrumental else "vocal",
    )
    if not args.instrumental:
        data["lyrics"] = dict(
            language=args.language, version=args.lyric_version, source=args.source, cues=cues
        )
    errors = validate(data, contract)
    if errors:
        raise ValueError("\n".join(errors))
    return data


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path)
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--title", required=True)
    p.add_argument("--credit", default="用户提供的素材，按固定速度编配。")
    p.add_argument("--contract", type=Path, default=DEFAULT_CONTRACT)
    p.add_argument("--grid", type=int, choices=[1, 2], default=1)
    p.add_argument("--meter", choices=["4/4", "3/4", "6/8"])
    p.add_argument("--bpm", type=int)
    p.add_argument("--pattern")
    p.add_argument("--instrumental", action="store_true")
    p.add_argument("--language", default="zh-CN")
    p.add_argument("--source", default="user-provided")
    p.add_argument("--lyric-version", default="用户提供 · 按小节对齐")
    p.add_argument("--part", type=int, default=1)
    p.add_argument("--octave", type=int, default=0)
    p.add_argument("--chord", help="Explicit initial chord if the XML has no opening harmony")
    args = p.parse_args()
    try:
        if args.input.stat().st_size > 8_000_000:
            raise ValueError("源文件过大，请按乐章拆分。")
        source = args.input.read_text(encoding="utf-8-sig")
        args.xml = source.lstrip().startswith("<")
        contract = load_json(args.contract)
        score = convert(source, contract, args)
        errors, warnings = playability(score, contract)
        for problem in warnings + errors:
            print("提示", problem, file=sys.stderr)
        args.output.parent.mkdir(exist_ok=True, parents=True)
        args.output.write_text(json.dumps(score, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{len(score['bars'])} bars -> {args.output}")
        if errors:
            print("需人工改编，当前只存为草稿。", file=sys.stderr)
            return 2
    except (ValueError, TypeError, KeyError, OSError, ET.ParseError, OverflowError) as err:
        print(str(err), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
