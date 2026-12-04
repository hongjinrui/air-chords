"""Render a complete, single-input score with lyrics and explicit beat actions."""
import argparse
import pathlib
from validate_score import DEFAULT_CONTRACT, load_json, validate

def text(value):
    return str(value).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('\n', ' ').replace('|', '／').replace('`', "'")

def chord_at(bar, step):
    chord = bar['chord']
    for change in bar.get('changes', []):
        if change['step'] <= step:
            chord = change['chord']
    return chord

def instruction(event, mode, chord, contract):
    kind = event['action']
    if kind == 'rest':
        return '等，不弹，让余音延续'
    muted = event.get('palmMute', False)
    strings = event.get('strings', [contract['chords'][next(i for i, c in enumerate(contract['chords']) if c['name'] == chord)]['bassString'] if event.get('string') == 'bass' else event.get('string')])
    if mode == 'gesture':
        if kind == 'cut': return '做OK，停住余音'
        prefix = '闷音状态下，' if muted else ''
        if kind in ['down', 'up']: return prefix + ('张掌下挥' if kind == 'down' else '张掌上挥')
        bass = next(c['bassString'] for c in contract['chords'] if c['name'] == chord)
        fingers = {bass: '拇指', 3: '食指', 2: '中指', 1: '无名指'}
        if all(s in fingers for s in strings):
            return prefix + '、'.join(fingers[s] for s in strings) + '轻收，拨第' + '、'.join(map(str, strings)) + '弦'
        raise ValueError('这份手势谱包含超出当前手指分工的弦号，需先改编，不能临时使用键盘代替。')
    keys = contract['keys']
    if kind == 'cut': return '按空格，停住余音'
    prefix = '按住Shift，再' if muted else ''
    if kind in ['down', 'up']: return prefix + ('按↓，下扫' if kind == 'down' else '按↑，上扫')
    keymap = {int(item.split(':')[1]): item.split(':')[0] for item in keys['strings']}
    if set(strings) == {1, 2, 3}: return prefix + '按回车，合拨高音3、2、1弦'
    return prefix + '按' + '+'.join(keymap[s] for s in strings) + '，拨第' + '、'.join(map(str, strings)) + '弦'

def render(score, contract, mode='gesture'):
    errors = validate(score, contract)
    if errors: raise ValueError('\n'.join(errors))
    if 'down' not in contract['keys']:
        raise ValueError('能力清单过旧，请先用当前应用导出score-contract.json。')
    meter = contract['meters'][score['meter']]
    size, division = len(meter['labels']), meter['division']
    chords = {c['name']: c for c in contract['chords']}
    patterns = {p['id']: p for p in contract['patterns']}
    label = '手势模式' if mode == 'gesture' else '键盘模式'
    lines = [f"# {text(score['title'])} · {label}谱", '', f"{score['meter']} · {score['bpm']} BPM · {len(score['bars'])}小节 · 简化伴奏", '', f'**整首使用{label}。**', '', '本谱的左手先选和弦，右手到拍点再发声。换和弦本身不会自动弹奏。', '']
    if score['vocalMode'] == 'vocal':
        lyric = score['lyrics']
        lines += ['歌词版本：' + text(lyric['version']) + '；语言：' + text(lyric['language']) + '。按句对齐这份练习编配。', '人声唱旋律，双手弹下方伴奏；中文译意只辅助理解，不冒充另一版本的原词。', '']
    else:
        lines += ['纯音乐，无演唱歌词。', '']
    lines += ['## 先练四步', '']
    if mode == 'gesture':
        lines += ['1. 左手举1根食指，等C标签亮起。', '2. 保持C，右手张掌向下挥一次，听到下扫。', '3. 右手拇指向掌心轻收，拨C的低音第5弦；松开后可再拨。', '4. 做OK：拇指食指接触，另外三指张开，停住余音。', '', '开启摄像头后按提示做3个动作，应用自动采集适应双手，完成后才能弹奏。向上挥是上扫。右手拇指拨当前和弦低音；食指、中指、无名指分别拨3、2、1弦，一起轻收就是合拨。无需对准屏幕位置。V（拇指收起）保持半秒切换闷音状态，先在预备拍或乐句间准备；闷音状态下后续音短促，再做一次V恢复自然延音。']
    else:
        lines += ['1. 左手按1，选中C。', '2. 右手按↓下扫；↑是上扫。', '3. 按I拨第5弦。U I O分别拨6、5、4弦，J K L分别拨3、2、1弦；回车合拨3、2、1弦。', '4. 按空格停住余音；按住Shift再弹发短音，松开Shift恢复自然延音。']
    lines += ['', '和弦表：' + '；'.join(f"{c['gesture']}＝{c['name']}" for c in contract['chords']) + '。' + ('手势6是拇指＋小指，握拳保持原和弦。' if mode == 'gesture' else '数字键只选和弦，右手发声键才会弹响。'), '', '6弦最低、1弦最高。每拍先做“拍头”，再做“半拍后”；写着“等”时不弹，余音自然保留。' if division == 2 else '6弦最低、1弦最高。每大拍三格，从拍头依次做第2、第3小格；BPM按大拍计算。', '', '## 歌词与逐拍动作', '']
    for index, bar in enumerate(score['bars']):
        lines += [f"### 第{index+1}小节" + (' · ' + text(bar['section']) if bar.get('section') else ''), '']
        for cue in score.get('lyrics', {}).get('cues', []):
            start = cue['bar']*size+cue.get('step', 0)
            end = cue.get('endBar', cue['bar'])*size+cue.get('endStep', size)
            if start < (index+1)*size and end > index*size:
                lines += ['歌词' + ('（接上一句）' if cue['bar'] < index else '') + '：**' + text(cue['text']) + '**', '']
                if cue.get('translation'): lines += ['译意：' + text(cue['translation']), '']
        changes = [{'step': 0, 'chord': bar['chord']}] + bar.get('changes', [])
        for change in changes:
            step, name = change['step'], change['chord']
            beat, sub = step//division+1, step%division
            where = f'第{beat}拍' + ('后半拍' if sub and division == 2 else f'第{sub+1}小格' if sub else '拍头')
            number = chords[name]['gesture']
            left = f'比{number}，选{name}' if mode == 'gesture' else f'按{number}，选{name}'
            lines += [f'左手：**{left}**（{where}开始）。', '']
        events = bar.get('events', patterns[bar['pattern']]['events'] if bar.get('pattern') in patterns else [])
        for beat in range(meter['beats']):
            parts = []
            for sub in range(division):
                step = beat*division+sub
                event = next((e for e in events if e['step'] == step), {'action': 'rest'})
                when = '拍头' if sub == 0 else '半拍后' if division == 2 else f'第{sub+1}小格'
                parts.append(when + '：' + instruction(event, mode, chord_at(bar, step), contract))
            lines.append(f'- 第{beat+1}' + ('大拍' if division == 3 else '拍') + '：' + '；'.join(parts) + '。')
        lines += ['']
    lines += ['## 在网页练习', '', f'选择{label}，导入同名JSON。先听示范，再点“滚动跟奏”。', '', '入门档把发声音符简化为每拍下扫、保留停音；原谱档使用本谱完整动作。提示向右到判定线时演奏，和弦、动作、拍点都正确才变绿，错误或漏弹变红。练习期间保持当前演奏方式。', '']
    if score.get('notes'): lines += ['## 编配说明', ''] + ['- ' + text(n) for n in score['notes']] + ['']
    if score.get('attribution'): lines += [text(score['attribution']), '']
    if score.get('sourceUrl'): lines += [f"编配资料：[来源]({score['sourceUrl']})。", '']
    if score.get('lyrics', {}).get('sourceUrl'): lines += [f"歌词资料：[来源]({score['lyrics']['sourceUrl']})。", '']
    return '\n'.join(lines)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('score')
    parser.add_argument('--mode', choices=['gesture', 'keyboard'], default='gesture')
    parser.add_argument('--output', required=True)
    parser.add_argument('--contract', default=str(DEFAULT_CONTRACT))
    args = parser.parse_args()
    output = pathlib.Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(render(load_json(args.score), load_json(args.contract), args.mode), encoding='utf-8')
    print(str(output))

if __name__ == '__main__': main()
