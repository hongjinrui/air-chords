"""Render validated gesture scores as beginner-readable Chinese Markdown."""
import argparse
import pathlib
from validate_score import DEFAULT_CONTRACT, load_json, validate

def text(value):
    return str(value).replace('\n', ' ').replace('|', '／').replace('`', "'")

def action(event):
    kind = event['action']
    if kind == 'rest': return '—'
    if kind == 'cut': return '切'
    prefix = '闷' if event.get('palmMute') else ''
    if kind in ['down', 'up']: return prefix + ('下' if kind == 'down' else '上')
    strings = event.get('strings', [event.get('string')])
    return prefix + '拨' + '+'.join('低' if s == 'bass' else str(s) for s in strings)

def render(score, contract):
    errors = validate(score, contract)
    if errors: raise ValueError('\n'.join(errors))
    meter = contract['meters'][score['meter']]
    chords = {c['name']: c for c in contract['chords']}
    patterns = {p['id']: p for p in contract['patterns']}
    lines = [f"# {text(score['title'])}", '', f"{score['meter']} · {score['bpm']} BPM · {len(score['bars'])}小节 · 简化伴奏谱", '', '人声或哼唱演奏旋律，手势负责伴奏。此文件不把伴奏谱称为逐音旋律谱。', '', '## 怎么读', '', '左手：' + '；'.join(f"{c['gesture']}＝{c['name']}" for c in contract['chords']) + '。6用拇指＋小指，握拳保持原和弦。', '', '右手：下＝下扫；上＝上扫；切＝停止余音；闷＝短促发声；拨低＝当前和弦最低可弹弦；拨1～拨6＝指定弦。', '', '**— 表示不发新音、余音延续，不等于切音。**', '', '每小节数拍：`' + ' '.join(meter['labels']) + '`。' + ('6/8的BPM按每小节两大拍计算。' if score['meter'] == '6/8' else '每格半拍。'), '', '## 逐小节手势谱', '', '| 小节 | 段落 | 左手：数字 · 和弦 | 右手：按格子顺序 |', '|---:|---|---|---|']
    for number, bar in enumerate(score['bars'], 1):
        changes = [{'step': 0, 'chord': bar['chord']}] + bar.get('changes', [])
        left = []
        for change in changes:
            step, name = change['step'], change['chord']
            beat, sub = step // meter['division'] + 1, step % meter['division']
            where = '开始' if not step else f'第{beat}拍' + ('后半拍' if sub and meter['division'] == 2 else f'第{sub+1}分拍' if sub else '')
            left.append(f"{chords[name]['gesture']}·{name}（{where}）")
        events = bar.get('events', patterns[bar['pattern']]['events'] if bar.get('pattern') in patterns else [])
        right = [next((action(e) for e in events if e['step'] == step), '—') for step in range(len(meter['labels']))]
        lines.append(f"| {number} | {text(bar.get('section', ''))} | {'；'.join(left)} | `{' '.join(right)}` |")
    lines += ['', '## 练习顺序', '', '1. 在网页导入同名JSON，点击“听示范”，先听预备拍。', '2. 先练左手换和弦，再练右手动作；同小节换和弦按表中拍点执行。', '3. 点击“跟拍练习”，跟着节拍器自己弹奏；可把速度降到40–60 BPM。', '4. 切音用X键或扫弦模式OK手势；闷音用M键或V手势；逐弦拨奏用食指定位并捏合，键盘QWERTY对应6～1弦。', '']
    if score.get('notes'): lines += ['## 编配说明', ''] + [f'- {text(n)}' for n in score['notes']] + ['']
    if score.get('attribution'): lines += [text(score['attribution']), '']
    if score.get('sourceUrl'): lines += [f"旋律/版本参考：[来源]({score['sourceUrl']})。伴奏是本谱新编的简化版本。", '']
    return '\n'.join(lines)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('score')
    parser.add_argument('--output', required=True)
    parser.add_argument('--contract', default=str(DEFAULT_CONTRACT))
    args = parser.parse_args()
    output = pathlib.Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(render(load_json(args.score), load_json(args.contract)), encoding='utf-8')
    print(str(output))

if __name__ == '__main__': main()
