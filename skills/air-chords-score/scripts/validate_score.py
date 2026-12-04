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

def validate_lyrics(data, meter, allow_legacy=False):
    errors = []
    mode, lyrics = data.get('vocalMode'), data.get('lyrics')
    if mode not in ['vocal', 'instrumental'] and not (allow_legacy and mode is None):
        errors.append('新谱必须标明vocalMode：vocal（歌曲）或instrumental（纯音乐）。')
    if mode == 'vocal' and not lyrics:
        errors.append('歌曲谱必须包含带拍点的歌词，不能省略歌词。')
    if 'lyrics' not in data:
        return errors
    if not isinstance(lyrics, dict):
        return errors + ['lyrics需为对象。']
    if mode == 'instrumental':
        errors.append('纯音乐不应包含演唱歌词。')
    for field in ['language', 'version']:
        value = lyrics.get(field)
        if not isinstance(value, str) or not value.strip() or len(value) > 160:
            errors.append('歌词' + field + '需为1–160字。')
    if lyrics.get('source') not in ['user-provided', 'public-domain', 'licensed', 'original']:
        errors.append('歌词需标明素材来源。')
    if 'sourceUrl' in lyrics and (not isinstance(lyrics['sourceUrl'], str) or urlparse(lyrics['sourceUrl']).scheme not in ['http', 'https']):
        errors.append('歌词来源需为http/https地址。')
    cues = lyrics.get('cues')
    if not isinstance(cues, list) or not 1 <= len(cues) <= 512:
        return errors + ['歌词cues需为1–512项数组。']
    bars = data.get('bars')
    if not meter or not isinstance(bars, list):
        return errors
    size, previous = len(meter['labels']), 0
    for index, cue in enumerate(cues):
        at = f'第{index+1}句歌词：'
        if not isinstance(cue, dict):
            errors.append(at + '内容无效。')
            continue
        bar, step = cue.get('bar'), cue.get('step', 0)
        end_bar, end_step = cue.get('endBar', bar), cue.get('endStep', size)
        if any(type(v) is not int for v in [bar, step, end_bar, end_step]) or not 0 <= bar < len(bars) or not 0 <= end_bar < len(bars) or not 0 <= step < size or not 0 <= end_step <= size:
            errors.append(at + '起止小节或拍点无效。')
            continue
        start, end = bar*size+step, end_bar*size+end_step
        if start < previous or end <= start or end > len(bars)*size:
            errors.append(at + '歌词需按时间排序，不重叠，且不能越过全曲。')
        previous = end
        text = cue.get('text')
        if not isinstance(text, str) or not text.strip() or len(text) > 300:
            errors.append(at + '文字需为1–300字。')
        if 'translation' in cue and (not isinstance(cue['translation'], str) or len(cue['translation']) > 300):
            errors.append(at + '译文最多300字。')
    return errors

def validate(data, contract, allow_legacy=False):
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
    errors.extend(validate_lyrics(data, meter, allow_legacy))
    chords = {c['name']: c for c in contract['chords']}
    slots = data.get('chordSlots', contract.get('defaultSlots', ['C','Dm','Em','F','G','Am']))
    if not isinstance(slots, list) or len(slots) != 6 or any(not isinstance(n, str) or n not in chords for n in slots) or len(set(slots)) != 6:
        errors.append('chordSlots需为六个不同的受支持和弦。')
        slots = []
    if 'transpose' in data and (type(data['transpose']) is not int or not -12 <= data['transpose'] <= 12):
        errors.append('transpose需为-12到+12的整数半音。')
    patterns = {p['id']: p for p in contract['patterns']}
    size = len(meter['labels'])
    for index, bar in enumerate(bars):
        at = f'第{index + 1}小节：'
        if not isinstance(bar, dict):
            errors.append(at + '内容无效。')
            continue
        chord = bar.get('chord')
        if not isinstance(chord, str) or chord not in chords or chord not in slots:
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
            if not isinstance(change, dict) or type(change.get('step')) is not int or not previous < change['step'] < size or not isinstance(change.get('chord'), str) or change['chord'] not in chords or change['chord'] not in slots:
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
    parser.add_argument('--allow-legacy', action='store_true', help='Only for migrating older scores without vocalMode.')
    args = parser.parse_args()
    try:
        data, contract = load_json(args.score), load_json(args.contract)
        errors = validate(data, contract, args.allow_legacy)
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
