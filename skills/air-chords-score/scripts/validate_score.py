"""Validate portable Air Chords gesture scores without third-party packages."""
import argparse
import json
import math
import pathlib
import sys
from urllib.parse import urlparse

DEFAULT_CONTRACT = pathlib.Path(__file__).resolve().parents[1] / 'assets' / 'score-contract.json'
def load_json(path):
    return json.loads(sys.stdin.read() if str(path) == '-' else pathlib.Path(path).read_text(encoding='utf-8-sig'))

def validate(data, contract):
    errors = []
    if not isinstance(data, dict):
        return ['谱面必须是 JSON 对象。']
    if data.get('format') != contract['format'] or type(data.get('version')) is not int or data.get('version') != 1:
        errors.append('格式或版本不受支持。')
    title = data.get('title')
    if not isinstance(title, str) or not title.strip() or len(title) > 120:
        errors.append('标题需为1–120字。')
    meter = contract['meters'].get(data.get('meter')) if isinstance(data.get('meter'), str) else None
    if not meter:
        errors.append('拍号需为4/4、3/4或6/8。')
    bpm = data.get('bpm')
    if type(bpm) not in [int, float] or not math.isfinite(bpm) or not 40 <= bpm <= 160:
        errors.append('BPM需为40–160。')
    bars = data.get('bars')
    if not isinstance(bars, list) or not 1 <= len(bars) <= 256:
        errors.append('小节数需为1–256。')
        bars = []
    notes = data.get('notes', [])
    if not isinstance(notes, list) or len(notes) > 12 or any(not isinstance(n, str) or len(n) > 300 for n in notes):
        errors.append('说明需为最多12项的文字数组，每项不超过300字。')
    if 'sourceUrl' in data and (not isinstance(data['sourceUrl'], str) or urlparse(data['sourceUrl']).scheme not in ['http', 'https']):
        errors.append('sourceUrl需为http/https地址。')
    if not meter:
        return errors
    chords = {c['name']: c for c in contract['chords']}
    patterns = {p['id']: p for p in contract['patterns']}
    size = len(meter['labels'])
    for index, bar in enumerate(bars):
        at = f'第{index + 1}小节：'
        if not isinstance(bar, dict):
            errors.append(at + '内容无效。')
            continue
        chord = bar.get('chord')
        if not isinstance(chord, str) or chord not in chords:
            errors.append(at + '和弦不受支持。')
        section = bar.get('section', '')
        if not isinstance(section, str) or len(section) > 40:
            errors.append(at + '段落名无效。')
        pattern = patterns.get(bar.get('pattern')) if isinstance(bar.get('pattern'), str) else None
        if 'pattern' in bar and (not pattern or pattern['meter'] != data['meter']):
            errors.append(at + '节奏型未知或拍号不一致。')
        if not pattern and 'events' not in bar:
            errors.append(at + '需要pattern或events。')
        changes = bar.get('changes', [])
        if not isinstance(changes, list) or len(changes) > 8:
            errors.append(at + '换和弦标记无效。')
            changes = []
        previous = 0
        clean_changes = []
        for change in changes:
            if not isinstance(change, dict) or type(change.get('step')) is not int or not previous < change['step'] < size or not isinstance(change.get('chord'), str) or change['chord'] not in chords:
                errors.append(at + '换和弦需在小节内按升序填写，且不能重复。')
            else:
                previous = change['step']
                clean_changes.append(change)
        events = bar.get('events', pattern['events'] if pattern else [])
        if not isinstance(events, list) or len(events) > 48:
            errors.append(at + '事件需为不超过48项的数组。')
            continue
        previous = -1
        for event in events:
            if not isinstance(event, dict) or type(event.get('step')) is not int or not previous < event['step'] < size or event.get('action') not in contract['actions']:
                errors.append(at + '事件需按拍点升序排列，同格只放一个动作。')
                continue
            previous = event['step']
            for flag in ['accent', 'palmMute']:
                if flag in event and type(event[flag]) is not bool:
                    errors.append(at + flag + '需为布尔值。')
            if event['action'] != 'pluck':
                continue
            strings = event.get('strings', [event.get('string')])
            if not isinstance(strings, list) or not 1 <= len(strings) <= 6 or any(s != 'bass' and (type(s) is not int or not 1 <= s <= 6) for s in strings) or len({str(s) for s in strings}) != len(strings) or ('strings' in event and any(s == 'bass' for s in strings)):
                errors.append(at + '拨弦需填写有效string或strings。')
                continue
            current = chord
            for change in clean_changes:
                if change['step'] <= event['step']:
                    current = change['chord']
            if isinstance(current, str) and current in chords:
                for string in strings:
                    if string != 'bass' and chords[current]['frets'][6-string] < 0:
                        errors.append(at + f'{current}和弦不弹第{string}弦。')
    return errors

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('score')
    parser.add_argument('--contract', default=str(DEFAULT_CONTRACT))
    args = parser.parse_args()
    try:
        data, contract = load_json(args.score), load_json(args.contract)
        errors = validate(data, contract)
    except (OSError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    if errors:
        for error in errors:
            print(error, file=sys.stderr)
        return 1
    print(f"PASS: {data['title']} | {len(data['bars'])} bars | {data['meter']} | {data['bpm']} BPM")
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
