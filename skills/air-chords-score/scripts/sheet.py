"""Standalone, printable two-part practice sheet with a visual count-in."""

import base64
import json
from html import escape

from render_score import chord_at, instruction, tab_action
from validate_score import events_in, grid_meter, playability, validate

PAGE = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,"><title>__TITLE__ · Air Chords</title>
<style>
:root{font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif;color:#252420;background:#f4efe6;--tone:#ad4d1e}
*{box-sizing:border-box;min-width:0}body,h1,p{margin:0}main{max-width:1140px;padding:32px 22px;margin:auto;overflow-wrap:anywhere}
header{padding:26px 28px;border-radius:20px;background:linear-gradient(120deg,#252527,#383634);color:white}
header small{color:#fbc280;letter-spacing:.12em;font-weight:700}h1{font-size:clamp(25px,4vw,41px);margin:8px 0}header p{color:#ded7d0}
nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px;position:sticky;top:0;z-index:5;background:#f4efe6f5;padding:13px 0}
button,input,a{font:inherit;border-radius:8px;padding:8px 12px;background:#fffaf2;color:#3a2e24;border:1px solid #d7cbbb}
button,a{font-weight:600;font-size:13px;cursor:pointer;text-decoration:none}button:first-child{color:#271910;background:#ffc275;border-color:#e6a75a}
input{width:62px;padding:6px 3px 6px 8px}label,nav span{font-size:13px}
section{display:grid;grid-template-columns:1fr 1fr;align-items:start;gap:13px}
article{background:#fffcf7;border:1px solid #ded6cb;border-radius:15px;padding:15px;break-inside:avoid;scroll-margin-top:160px}
article h2{margin:0 0 8px;font-size:14px;display:flex;align-items:center;gap:9px;color:#504637}
h2 b{color:var(--tone);font-size:15px}h2 small{margin-left:auto;text-align:right;font-weight:500;color:#73502f}
.row{display:grid;grid-template-columns:repeat(var(--size),1fr);background:#f9f4eb;border-radius:8px}
.beat{border-radius:7px;display:grid;align-content:start;text-align:center;font-size:12px;position:relative;padding:5px 0 7px;gap:4px}
.beat strong{min-height:23px;font:bold 14px/23px system-ui;color:#973601;justify-self:center}
.beat em{min-height:27px;font:600 17px/27px system-ui;color:#27251f}
.beat span{font-size:11px;color:#715c49;line-height:18px;min-height:18px}
.beat:nth-child(__DIV__n+1){background:#eedeba45}
.beat.active{background:#ffd798;box-shadow:inset 0 0 0 2px #cf762f}
.note{display:grid;grid-template-rows:repeat(6,16px);background:repeating-linear-gradient(transparent 0 8px,#cec6bb 8px 9px,transparent 9px 16px);margin-top:4px}
.note i{justify-self:center;background:#f9f4eb;font:700 13px/16px system-ui;color:#7b4221;padding:0 2px}
.beat.active .note i{background:#ffd798}
.note .sustain{display:block;align-self:center;justify-self:stretch;height:2px;background:#be7c43}
.beat.active .note .sustain{background:#ab4912}
small{font-size:12px;color:#756b60}
article p{margin:10px 0 0;text-align:center;font-weight:600}article p small{display:block;font-weight:400}
details{margin:12px 0}article details{margin:9px 0 0;font-size:13px}
summary{cursor:pointer;font-weight:600;color:#87522c}ol{padding-left:28px}li{margin-bottom:4px}
aside{font-size:14px;background:#fffcf7;border-left:3px solid #df914f;padding:13px 18px;margin:5px 0 18px}
aside p+p{margin-top:6px}footer{margin-top:25px;font-size:13px;color:#6c6359}
@media(max-width:920px){section{grid-template-columns:1fr}main{padding:12px}article{padding:10px}header{padding:18px}}
@media(max-width:600px){nav{gap:6px}nav button,nav a{padding:8px;font-size:12px}.beat strong{font-size:12px}.beat span{font-size:10px}.beat em{font-size:14px}.note i{font-size:11px}.beat{font-size:11px}article h2{font-size:12px}}
@media print{main{padding:0}body,header,article{background:white;color:black}header{padding:0}header p,header small{color:black}nav,summary{display:none}section{display:block}article{margin-bottom:10px}*{print-color-adjust:exact}}
aside{display:grid;gap:7px;border:none;border-radius:13px;background:#eae2d5;padding:13px 16px}
aside>details{margin:0}aside details p{margin-top:7px}aside summary{font-size:13px}.slots{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.slots b{padding:6px 8px;background:#fffaf2;display:flex;align-items:center;justify-content:center;gap:8px;border:1px solid #deceb7;border-radius:8px;font-size:16px}
.slots kbd{border:1px solid #dbb384;border-radius:5px;color:#894815;background:#ffeed6;font:600 12px/19px system-ui;padding:0 6px}
aside .short{font-size:13px;line-height:1.5;color:#554639}
nav{gap:7px}nav a{margin-left:auto}nav #info{color:#80462e}nav label{display:flex;align-items:center;gap:4px}
#now{display:block;width:100%;font-size:14px;font-weight:600;color:#282421}#soon{font-weight:450;color:#885130;font-size:13px}
.note+.fretCmd{color:#8d3f13;font-weight:600;letter-spacing:-.2px}
article{border-top:3px solid #d6c4ae}article:has(.active){border-top-color:#f79337}
article .row+.row{margin-top:5px}.beat{cursor:pointer}.beat:hover{box-shadow:inset 0 0 0 1px #dc8f50}
body.chords .note,body.chords .fretCmd,body.tab .beat em,body.tab .beat .act{display:none}
@media(max-width:660px){.slots b{padding:4px 1px;font-size:12px;flex-direction:column;gap:1px}.slots kbd{font-size:11px;line-height:15px}
aside{padding:10px}nav{padding:8px 0;gap:4px}nav a{margin-left:0}nav input{width:47px;font-size:12px}
nav label{font-size:11px}nav #info{font-size:11px}#now{font-size:12px}#soon{font-size:12px}
.beat strong{font-size:11px}.beat .fretCmd{font-size:10px}.beat span{font-size:11px}
nav a,#part{font-size:11px}nav button{font-size:12px;padding:6px 7px}}
</style></head>
<body class="__INITIAL__"><main>
<header><small>AIR CHORDS　 /　 __MODE__</small><h1>__TITLE__</h1><p>__META__</p></header>
<nav><button id="go">看拍练习</button><button id="back">回到开头</button><label><input id="rate" value="__BPM__" min="40" max="160" type="number"> BPM</label><span id="info">点击任一格定位</span>__PART__<a href="data:application/json;base64,__JSON__" download="air-chords.json">下载 JSON</a><div id="now"></div></nav>
<aside>__GUIDE__</aside><section>__BODY__</section><footer>__FOOT__</footer>
</main><script>
const beats=Array.from(document.querySelectorAll('.beat')), info=document.querySelector('#info'), go=document.querySelector('#go'), rate=document.querySelector('#rate'),division=__DIV__,size=__SIZE__;
let frame=0,current=0,from=0,when=0,running=false;
const part=document.querySelector('#part');
if(part)part.onclick=()=>{
 const currentMode=document.body.className;
 document.body.className=currentMode===''?'chords':currentMode==='chords'?'tab':'';
 part.textContent=({'':'双声部',chords:'只看伴奏',tab:'只看旋律'})[document.body.className];
 focusBeat(current);
};
function focusBeat(n,scroll=true){
 beats[current]?.classList.remove('active');current=n;beats[n].classList.add('active');
 info.textContent='第 '+(1+Math.floor(n/size))+' 小节 · '+(n%size+1)+' / '+size+' 格';
 const describe=el=>el?(document.body.className==='tab'?el.dataset.tab:el.dataset.act):'尾奏结束';
 const now=document.querySelector('#now');
 now.textContent=describe(beats[n]);
 const target=document.body.className==='tab'?'hasTab':'hasAct';
 let k=n+1;
 while(k<beats.length&&beats[k].dataset[target]!=='1')k++;
 const soon=document.createElement('span');soon.id='soon';
 soon.textContent=beats[k]?'　→　'+Number(((k-n)/division).toFixed(2))+' 拍后　'+describe(beats[k]):'　·　收尾';
 now.append(soon);
 const r=beats[n].getBoundingClientRect();
 if(scroll&&(r.bottom>innerHeight-65||r.top<document.querySelector('nav').getBoundingClientRect().bottom+5))beats[n].scrollIntoView({block:'center'});
}
function pause(){
cancelAnimationFrame(frame);running=false;go.textContent='看拍练习';rate.disabled=false;}
function tick(){
 const step=Math.floor((performance.now()-when)*division*Number(rate.value)/60000);
 if(step<0)info.textContent='预备 '+Math.ceil(-step/division);
 else if(from+step>=beats.length){pause();info.textContent='练习完成';return;}
 else if(current!==from+step||info.textContent.startsWith('预备'))focusBeat(from+step);
 frame=requestAnimationFrame(tick);
}
go.onclick=()=>{if(running){pause();return;}if(info.textContent==='练习完成')focusBeat(0);rate.value=Math.max(40,Math.min(160,Number(rate.value)||__BPM__));rate.disabled=running=true;go.textContent='暂停';from=current;when=performance.now()+60000*size/division/Number(rate.value);tick();};
beats.forEach((e,i)=>e.onclick=()=>{pause();focusBeat(i,false);});
document.querySelector('#back').onclick=()=>{pause();focusBeat(0);};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
focusBeat(0,false);
</script></body></html>"""


def compact(event, mode, chord, contract):
    kind = event["action"]
    mute = event.get("palmMute")
    if kind == "rest":
        return "–", ""
    if kind != "pluck":
        symbol, key, finger = {
            "down": ("↓", "H", "下扫"),
            "up": ("↑", "Y", "上扫"),
            "cut": ("止", ";", "握拳"),
            "chuck": ("×", "'", "下拍"),
            "body": ("敲", "B", "上击"),
        }[kind]
    else:
        bottom = next(c["bassString"] for c in contract["chords"] if c["name"] == chord)
        strings = event.get(
            "strings", [bottom if event.get("string") == "bass" else event.get("string")]
        )
        symbol = "·".join(map(str, strings))
        key = (
            "空格"
            if event.get("string") == "bass"
            else "M"
            if set(strings) == {1, 2, 3}
            else "+".join("UIOJKL"[6 - k] for k in strings)
        )
        finger = "".join({bottom: "拇", 1: "无名", 2: "中", 3: "食"}.get(k, "?") for k in strings)
    return symbol, (
        ("闷" if mute else "") + finger if mode == "gesture" else ("⇧" if mute else "") + key
    )


def tab_cmd(note, mode, show_zone=False):
    string, fret = note["string"], note["fret"]
    zone = max(0, (fret - 1) // 6)
    slot = fret - zone * 6
    if mode == "keyboard":
        left = ("ZXCV"[zone] + " " if zone or (slot and show_zone) else "") + "0QWEASD"[slot]
        right = "UIOJKL"[6 - string]
    else:
        left = (str(zone + 1) + "区" if zone or (slot and show_zone) else "") + (
            str(slot) if slot else "拳"
        )
        right = {1: "无名", 2: "中", 3: "食"}.get(string, "拇" + str(string))
    return left + " " + right


def make_page(score, contract, mode="gesture"):
    errors = validate(score, contract)
    if errors:
        raise ValueError("\n".join(errors))
    reach, warnings = playability(score, contract)
    if mode == "gesture" and reach:
        raise ValueError("\n".join(reach))
    m = grid_meter(score, contract)
    size, div = len(m["labels"]), m["division"]
    slots = score.get("chordSlots", contract["defaultSlots"])
    keys = "123456" if mode == "gesture" else "QWEASD"
    lead = any(b.get("tab") for b in score["bars"])
    chips = "".join(f"<b><kbd>{keys[i]}</kbd>{escape(name)}</b>" for i, name in enumerate(slots))
    patterns = {p["id"]: p for p in contract["patterns"]}
    accompaniment = any(
        e["action"] != "rest"
        for b in score["bars"]
        for e in events_in(score, b, patterns.get(b.get("pattern")))
    )
    guide = []
    if mode == "gesture":
        guide += [
            "金色标记换和弦。选音手比数字，6 用拇指和小指。另一手向下或向上快扫，慢慢回位。拇指拨低音，食、中、无名指拨 3、2、1 弦。闷音时进入外侧区。"
        ]
    else:
        guide += [
            "金色标记换和弦。点按和弦键后松开。空格拨低音，UIO / JKL 拨第 6–1 弦，M 合拨高音三弦，⇧ 表示按住 Shift。"
        ]
    guide += [
        "先看下一格，再跟高亮演奏。↓ 下扫，↑ 上扫，数字是拨弦弦号，– 等待，止收声，× 拍弦，敲为四指收拢、拇指在外快速上击。点开每小节的动作说明查看指法。"
    ]
    if lead:
        guide += [
            "六线谱上方是第 1 弦，数字是品位，0 是空弦，金线为延音，「休」为休止。h 击，p 勾，/ 滑，b 推，~ 揉，◇ 泛音，T 点，M 闷。",
            contract["tab"]["gesture"]
            if mode == "gesture"
            else "旋律用 ZXCV 选区，0 弹空弦，QWE / ASD 选区内第 1–6 品，再按弦键。",
        ]
    if mode == "gesture":
        guide += warnings[:5] if len(warnings) > 6 else warnings[:-1]
    tip = warnings[-1] if warnings and mode == "gesture" else "点任一格定位。"
    guide += ["此页只滚动标拍。要发声、识别双手或记分，请把下载的 JSON 导入 Air Chords。"]
    caption = ("上排看动作与弦号。" if accompaniment else "") + (
        "六线谱下方是选品和拨弦提示。" if lead else ""
    )
    intro = (
        ('<div class="slots">' + chips + "</div>" if accompaniment else "")
        + '<p class="short">'
        + escape(tip)
        + "　"
        + caption
        + "</p><details><summary>手指分工、记号和练习建议</summary>"
        + "".join("<p>" + escape(x) + "</p>" for x in guide)
        + "</details>"
    )
    bars = []
    release = {}
    last_zone = 0
    for i, b in enumerate(score["bars"]):
        events = events_in(score, b, patterns.get(b.get("pattern")))
        cells, lines = [], []
        for j, label in enumerate(m["labels"]):
            chord = chord_at(b, j)
            change = not j or chord_at(b, j - 1) != chord
            title = (chord + " " + keys[slots.index(chord)]) if change and accompaniment else ""
            e = next((e for e in events if e["step"] == j), {"action": "rest"})
            act, cmd = compact(e, mode, chord, contract)
            notes = [n for n in b.get("tab", []) if n["step"] == j]
            tab = ""
            target = next(((n["fret"] - 1) // 6 for n in notes if n["fret"]), last_zone)
            change_zone = target != last_zone
            last_zone = target
            t0 = i * size + j
            release = {
                k: end for k, end in release.items() if end > t0 and all(n["string"] != k for n in notes)
            }
            sustain = "延音" if release else "休止"
            if lead:
                positions = [f'<i class="sustain" style="grid-row:{k}"></i>' for k in release]
                for note in notes:
                    release[note["string"]] = t0 + note.get("duration", 2)
                    fx = note.get("technique", "normal")
                    tag = {
                        "normal": "",
                        "slide": "/",
                        "hammer": "h",
                        "pull": "p",
                        "bend": "b",
                        "vibrato": "~",
                        "harmonic": "◇",
                        "tap": "T",
                        "mute": "M",
                    }[fx]
                    mark = str(note["fret"]) + tag + str(note.get("to", ""))
                    positions.append(f'<i style="grid-row:{note["string"]}">{mark}</i>')
                tab = (
                    '<div class="note">'
                    + "".join(positions)
                    + '</div><span class="fretCmd">'
                    + escape(" + ".join(tab_cmd(n, mode, change_zone) for n in notes) or sustain[0])
                    + "</span>"
                )
            detail = instruction(e, mode, chord, contract)
            if notes:
                detail += "　旋律　" + " + ".join(tab_action(n, mode, contract) for n in notes)
            if not accompaniment:
                detail = " + ".join(tab_action(n, mode, contract) for n in notes) or sustain
            lines.append("<li>" + escape((chord + " · " if accompaniment else "") + detail) + "</li>")
            a = escape(chord + " · " + keys[slots.index(chord)] + "　" + act + " " + cmd)
            t = escape(
                " + ".join(
                    tab_cmd(n, mode, change_zone)
                    + " · "
                    + str(n["string"])
                    + "弦"
                    + str(n["fret"])
                    + "品"
                    for n in notes
                )
                or sustain
            )
            has_act = int(e["action"] != "rest")
            has_tab = int(bool(notes))
            cells.append(
                f'<div class="beat" data-has-act="{has_act}" data-has-tab="{has_tab}" data-act="{a}" data-tab="{t}" title="{escape(detail)}"><strong>{escape(title)}</strong>{label}<em>{escape(act)}</em><span class="act">{escape(cmd)}</span>{tab}</div>'
            )
        lyrics = []
        for cue in score.get("lyrics", {}).get("cues", []):
            if (
                cue["bar"] * size + cue.get("step", 0) < (i + 1) * size
                and cue.get("endBar", cue["bar"]) * size + cue.get("endStep", size) > i * size
            ):
                lyrics.append(
                    "<p>"
                    + ("↳ " if cue["bar"] < i else "")
                    + escape(cue["text"])
                    + "<small>"
                    + escape(cue.get("translation", ""))
                    + "</small></p>"
                )
        next_b = score["bars"][i + 1] if i + 1 < len(score["bars"]) else None
        nxt = (
            "收尾" if not next_b else "接 " + next_b["chord"] + " " + keys[slots.index(next_b["chord"])]
        )
        if not accompaniment:
            nxt = "旋律独奏" if next_b else "收尾"
        cells_html = ""
        row_size = (div * 2 if m["beats"] == 4 else div) if size > 8 else size
        for k in range(0, size, row_size):
            cells_html += (
                f'<div class="row" style="--size:{row_size}">'
                + "".join(cells[k : k + row_size])
                + "</div>"
            )
        bars.append(
            f"<article><h2><b>{i + 1:02}</b> {escape(b.get('section', ''))}<small>{escape(nxt)}</small></h2>"
            + cells_html
            + "".join(lyrics)
            + "<details><summary>逐格动作</summary><ol>"
            + "".join(lines)
            + "</ol></details></article>"
        )
    foot = [score.get("attribution", ""), score.get("sourceUrl", "")] + score.get("notes", [])
    if "lyrics" in score:
        foot += [score["lyrics"][k] for k in ["version", "language", "source"]] + [
            score["lyrics"].get("sourceUrl", "")
        ]
    values = dict(
        TITLE=escape(score["title"]),
        MODE="手势谱" if mode == "gesture" else "键盘谱",
        META=f"{score['meter']}　{score['bpm']} BPM　{len(bars)} 小节　移调 {score.get('transpose', 0):+d} 半音",
        PART='<button id="part">双声部</button>' if lead and accompaniment else "",
        GUIDE=intro,
        FOOT="".join("<p>" + escape(x) + "</p>" for x in foot if x),
        BODY="".join(bars),
        INITIAL="tab" if lead and not accompaniment else "",
        BPM=str(score["bpm"]),
        DIV=str(div),
        SIZE=str(size),
        JSON=base64.b64encode(json.dumps(score, ensure_ascii=False).encode()).decode(),
    )
    import re

    return re.sub(r"__([A-Z]+)__", lambda m: values[m[1]], PAGE)
