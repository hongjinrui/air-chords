"""Build the standalone HTML manual; no PDF runtime or remote assets."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
hands = json.loads((ROOT / "tools/manual-hands.json").read_text("utf-8"))
chords = "".join("<figure>" + s + "</figure>" for s in hands[:6])
fingers = "".join("<figure>" + s + "</figure>" for s in hands[6:10])


def key(code, label, desc, cls=""):
    return f'<button class="key {cls}" type="button" data-description="{desc}"><kbd>{code}</kbd><span>{label}</span></button>'


left = "".join(
    key(c, n, f"左手点按{c}，选第{i + 1}槽{n}，随后松开；不发声。")
    for i, (c, n) in enumerate(zip("QWEASD", ["C", "Dm", "Em", "F", "G", "Am"]))
)
right = (
    "".join(
        key(*x)
        for x in [
            ("Y", "上扫", "食指按Y上扫。"),
            ("U", "6弦", "食指按U拨第6弦；C等和弦不弹这根弦。"),
            ("I", "5弦", "中指按I拨第5弦。"),
            ("O", "4弦", "无名指按O拨第4弦。"),
            ("P", "暂停", "暂停或继续滚动跟奏。"),
        ]
    )
    + "<span></span>"
)
right += "".join(
    key(*x)
    for x in [
        ("H", "下扫", "食指按H下扫。"),
        ("J", "3弦", "食指按J拨第3弦。"),
        ("K", "2弦", "中指按K拨第2弦。"),
        ("L", "1弦", "无名指按L拨第1弦。"),
        (";", "止音", "小指按分号，安静停止余音。"),
        ("'", "拍弦", "小指按单引号，发嚓声并收掉余音。"),
    ]
)
right += (
    "<span></span>"
    + key("M", "合拨", "食指按M合拨3、2、1弦。")
    + '<span class="four"></span>'
    + key("Space", "当前和弦低音", "右拇指按空格，拨实际所选和弦的最低可弹弦。", "space")
)

rows = [
    (
        "触屏",
        "琴颈上方是最细的 1 弦，最下方是最粗的 6 弦。",
        "开启摄像头后按手势操作。要点弦，先停止跟奏并切回键盘。",
        "和弦模式点琴弦按指型发声。指板模式点品格发声，沿弦横拖滑音。快速竖划扫弦。",
    ),
    (
        "选和弦",
        "实体琴左手按弦，决定哪些音可发声。",
        "左手比1–6，等和弦名锁定；握拳保留当前和弦。",
        "左手点按QWE / ASD后松开；1–6是别名。",
    ),
    (
        "下扫 / 上扫",
        "右手依次扫过多根弦；上下扫顺序不同。",
        "张掌短促下挥 / 上挥。要出声的动作带发力峰值；空拍缓慢回位。",
        "右食指H下扫、Y上扫；↓/↑保留为别名。",
    ),
    (
        "单弦 / 合拨",
        "手指拨一根弦，或数指同时拨数根弦。",
        "手腕停稳，拇指低音、食指3、中指2、无名指1，轻收再松开；多指等幅轻收为合拨，小指放松。",
        "UIO拨6/5/4弦，JKL拨3/2/1弦；空格自动低音；M合拨3+2+1。",
    ),
    (
        "安静止音",
        "手接触琴弦，让已响的余音停下。",
        "五指全部收紧成拳。小指也收起；张开后可再次止音。",
        "右小指按 ;（分号）。",
    ),
    (
        "X 拍弦 / Chuck",
        "带打击声的节奏动作，同时收掉余音。",
        "四根长手指收拢，拇指留在外侧；整掌短促向下拍。只有下拍出嚓声，缓慢回位不响。",
        "右小指按单引号键（分号右侧），发短促嚓声。",
    ),
    (
        "敲板 / Tap",
        "拍击琴箱，产生低沉敲击声。",
        "四指收拢，拇指留外，短促向上击。",
        "按 B 或点「敲板」，不切断延音。",
    ),
    (
        "闷音 / Palm mute",
        "掌侧轻靠琴桥附近，弹出的音更短、更暗。",
        "把右手移到外侧着色区，再扫或拨；移回主区域恢复延音。区边有缓冲，不用V或记住开关。",
        "左小指按住Shift再扫或拨；松开恢复。",
    ),
    (
        "休止 / 等待",
        "谱面这一格不发新音；是否保留余音取决于记号。",
        "不做发力扫弦或屈指拨弦。等待允许余音继续；要立即停才握拳。",
        "不按发声键；要立即停才按分号。",
    ),
    (
        "力度",
        "弹弦触弦速度与力度影响音量和音头。",
        "扫得较快，音量较强、扫过多弦所用时间较短；轻扫较柔。收指的速度和幅度也会改变拨弦力度。",
        "单次按键固定力度；节奏示范按accent标记重音。",
    ),
    (
        "变调夹 / 移调",
        "变调夹改变实音，保留相对指型。",
        "演奏前设置全局移调：-12到+12半音。左手数字不变。",
        "同一移调设置作用于所有扫弦和拨弦；无需另按组合键。",
    ),
]
actions = "".join(
    f'<article class="action"><div><h3>{name}</h3><p class="real">{real}</p></div><p class="mode-copy" data-mode="gesture">{hand}</p><p class="mode-copy" data-mode="keyboard" hidden>{keyboard}</p></article>'
    for name, real, hand, keyboard in rows
)
html = """<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>空气吉他 · 操作手册 1.0</title><style>
:root{--ink:#203e30;--muted:#627467;--line:#ced8c8;--paper:#f4f3ec;--green:#dceab8;--rust:#9d542e}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.85 "Microsoft YaHei",system-ui,sans-serif}main{width:min(1040px,100%);padding:42px 28px 90px;margin:auto}header{padding:12px 0 24px;border-bottom:2px solid var(--ink)}.eyebrow{font-size:12px;letter-spacing:2px;font-weight:700;color:var(--muted)}h1{font-size:clamp(30px,5vw,48px);line-height:1.35;margin:12px 0}h2{font-size:26px;line-height:1.5;margin:0 0 20px}h3{font-size:18px;line-height:1.6;margin:0 0 6px}p{margin:10px 0}a{color:#28644c;text-underline-offset:4px}nav{display:flex;flex-wrap:wrap;gap:10px 22px;margin:20px 0;font-size:14px}section{padding-top:38px;scroll-margin-top:20px}.number{display:inline-grid;place-items:center;background:var(--ink);color:white;width:32px;height:32px;font-size:16px;border-radius:50%;margin-right:10px;vertical-align:3px}.lead{max-width:780px;font-size:18px}.notice{padding:16px 20px;border-left:4px solid #9eaf79;background:#e8eddd;font-size:14px}.note{color:var(--muted);font-size:14px}.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.card,figure{margin:0;background:#fffef9;border:1px solid var(--line);border-radius:10px;padding:16px;min-width:0}.cards p{font-size:14px}.hands{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}.hands figure{padding:4px}.hands svg,.fingers svg{display:block;width:100%;height:auto}.fingers{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.fingers figure{padding:8px}.tabs{display:flex;gap:8px;margin:18px 0}.tabs button,button.read{font:inherit;border:1px solid #acb99b;background:white;color:var(--ink);border-radius:7px;padding:8px 18px;cursor:pointer}.tabs [aria-selected=true]{background:var(--ink);color:white}.action{display:grid;grid-template-columns:minmax(210px,.85fr) minmax(0,1.5fr);gap:28px;padding:20px 0;border-top:1px solid var(--line)}.action p{margin:0}.real{font-size:14px;color:var(--muted)}.mode-copy{align-self:center}.action [hidden]{display:none}.keyboard{display:grid;grid-template-columns:minmax(190px,.65fr) minmax(0,1.35fr);gap:22px}.keyboard-panel{padding:18px;background:#fffef9;border:1px solid var(--line);border-radius:12px;min-width:0}.key-grid{display:grid;gap:6px}.left-keys{grid-template-columns:repeat(3,minmax(0,1fr))}.right-keys{grid-template-columns:repeat(6,minmax(0,1fr))}.key{border:1px solid #bac5ad;border-bottom:3px solid #abb89e;background:#f4f6ed;color:var(--ink);padding:8px 2px;border-radius:6px;min-width:0;min-height:61px;cursor:pointer;font:inherit}.key:hover,.key:focus-visible{background:#e1edc6}.key kbd{font:700 17px/1.4 system-ui;display:block}.key span{display:block;font-size:12px;line-height:1.6}.space{grid-column:1/-1}.four{grid-column:span 4}.left-keys .space{font-size:14px}.key-info{padding:12px 16px;background:#e5ecdb;border-radius:7px;min-height:56px;font-size:14px}.techniques{display:grid;grid-template-columns:1fr 1fr;gap:16px}.techniques .card{display:grid;grid-template-columns:115px 1fr;gap:14px;align-items:center}.techniques svg{width:100%;height:auto}.flow{display:flex;gap:12px;align-items:stretch;flex-wrap:wrap}.flow .card{flex:1;min-width:160px}.flow strong{display:block}.flow .arrow{align-self:center}.timeline{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:16px 0}.beat{padding:14px 8px;border:1px solid var(--line);border-radius:8px;background:#fffef9;line-height:1.6;text-align:center;font-size:14px}.beat b{display:block;font-size:13px;color:var(--muted)}.beat.current{background:#dceab8;border-color:#698b44}.beat small{display:block;font-size:12px}.reading-controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.reading-controls label{display:flex;align-items:center;gap:8px;font-size:14px}.reading-controls select{font:inherit;padding:6px;border:1px solid #aaba99;border-radius:5px;background:white}.checklist{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.checklist .card p{font-size:14px}.checklist h3{font-size:17px}li{margin:8px 0}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px;min-width:540px}td,th{padding:10px 12px;text-align:left;border-bottom:1px solid var(--line)}th{background:#e8eddd}footer{margin-top:36px;padding-top:20px;border-top:1px solid var(--line);color:var(--muted);font-size:13px}kbd.inline{border:1px solid #b8c3ac;border-radius:4px;padding:1px 6px;background:white;font:14px system-ui}button:disabled{opacity:.55}.pill{display:inline-block;margin:6px 6px 0 0;padding:2px 10px;background:#e7eddb;border-radius:15px;font-size:12px}.sources{font-size:13px}svg text{font-family:"Microsoft YaHei",system-ui,sans-serif}
@media(max-width:700px){main{padding:22px 16px 60px}.hands{grid-template-columns:repeat(3,minmax(0,1fr))}.cards,.checklist{grid-template-columns:1fr}.fingers{grid-template-columns:repeat(2,minmax(0,1fr))}.action{grid-template-columns:1fr;gap:8px}.keyboard{grid-template-columns:1fr}.keyboard-panel{padding:12px}.techniques{grid-template-columns:1fr}h2{font-size:23px}.timeline{grid-template-columns:repeat(2,minmax(0,1fr))}.lead{font-size:16px}.left-keys{max-width:220px}.right-keys{gap:4px}.key span{font-size:11px}.key kbd{font-size:15px}.flow .arrow{display:none}.notice{padding:12px 14px}nav{gap:8px 16px}.techniques .card{grid-template-columns:90px 1fr;padding:12px}}
header{background:#1c1c20;color:#fff3df;border-radius:20px;padding:26px;border:0}header a,.eyebrow{color:#ffbd68}header .notice{color:#fff0d3;background:#372f29;border-color:#ffbd68}header .pill{background:#393437;color:#ffe4be}nav{gap:8px 16px}:root{--paper:#f6f1e9;--ink:#2a2927;--muted:#6c6056;--line:#dad0bf;--green:#ffd797}svg text{font-family:system-ui,sans-serif}body{overflow-wrap:anywhere}button:focus-visible{outline:2px solid #b37b35}@media(max-width:600px){header{padding:15px}h1{font-size:27px}.lead{font-size:15px}}
</style></head><body><main><header><p class="eyebrow">AIR CHORDS / OPERATION MANUAL / 1.0</p><h1>从第一声到一整首。</h1><p class="lead">打开演奏台，按 Q 选 C，再按 H。也可以直接点琴弦，或开启摄像头跟着手势学。</p><span class="pill">当前实现 · 1.0</span><span class="pill">HTML · 可离线阅读</span><span class="pill">2026-12-19</span><nav aria-label="手册目录"><a href="#logic">分工</a><a href="#chords">左手</a><a href="#actions">动作对照</a><a href="#picking">右手姿势</a><a href="#keys">键位图</a><a href="#solo">自由指板</a><a href="#score">读谱</a><a href="#make">编配与录音</a><a href="#tests">真人验收</a><a href="#scope">能力边界</a></nav><p class="notice">第一次用，点「新手教程」。想练弹唱，选和弦伴奏。想弹出旋律，选旋律 TAB。练习中先停止再切换输入方式。</p></header>
<section id="logic"><h2><span class="number">1</span>三件事，各司其职</h2><div class="cards"><article class="card"><h3>选音 · 左手</h3><p>决定接下来弹哪一个和弦。手势或和弦键只选音，保持选中后无需持续重复。</p></article><article class="card"><h3>发声 · 右手</h3><p>到拍点才扫、拨或拍弦。每次动作只发一次音。分解伴奏需要逐个拨出音符。</p></article><article class="card"><h3>控音 · 停与短</h3><p>握拳 / 分号安静止音。外侧区 / 按住Shift发短音。拍弦另有嚓声，休止保留余音。</p></article></div><div class="flow" style="margin-top:18px"><div class="card"><strong>1 选择方式</strong>手势 / 键盘二选一</div><span class="arrow">→</span><div class="card"><strong>2 准备演奏</strong>手势开启后按3步提示自动适应；键盘直接点按选和弦</div><span class="arrow">→</span><div class="card"><strong>3 练四步</strong>选C → 下扫 → 低音 → 止音</div></div></section>
<section><h2>开启摄像头</h2><p>让双手完整入镜，手掌朝向镜头，分置画面两侧。校准时保持左右手分工，右手掌心不要紧贴画面外侧，给闷音移动留出空间。画面在本机识别，不请求麦克风。</p>
<div class="cards"><article class="card"><h3>第一步 · 四与五</h3>左手收住拇指，伸开其余四指。右手五指张开。保持到进度条走完。</article><article class="card"><h3>第二步 · 两只手张开</h3>伸出左手拇指，双手五指全开。手腕先别动。</article><article class="card"><h3>第三步 · 准备拨弦</h3>左手保持五指张开。右手五指握拳，拇指收回。完成后双手重新张开停稳，再锁定要弹的音。</article></div>
<p class="note">点「左右互换」可以反转分工。本文用左手选音举例。识别中断或手出画后，先重新选音、张掌停稳，再拨弦。手形长时间无法确认时点「重校」。浏览器拒绝访问时检查摄像头权限，或改用键盘与触屏。</p></section>
<section id="chords"><h2><span class="number">2</span>左手：默认顺阶六槽</h2><p>默认 <strong>1=C，2=Dm，3=Em，4=F，5=G，6=Am</strong>。下图是选和弦的数字手势；实体吉他的按品图只解释发出的音，不需要在空气中按这些品位。</p><div class="hands">__HANDS__</div><p class="note">1：食指；2：食指＋中指；3：食中无三指；4：四指、拇指收回；5：五指张开；6：拇指＋小指。小指跟着无名指抬起时，先放松再重做；左手握拳保持已选和弦。</p><div class="notice">自定义曲目可替换六槽。例如 1=C、2=E7、3=Em、4=F、5=G7、6=Am。此时数字是槽位号，不能当作乐理级数。界面、滚动提示、JSON与可读谱用同一张槽位表；整首不换槽。</div><p>全局移调在演奏前设置：<strong>+2半音</strong>相当于变调夹2品的实音变化。仍比1选C指型，发出D和弦实音。所有扫弦和拨弦一起移调，拍弦嚓声不变调。</p></section>
<section id="actions"><h2><span class="number">3</span>吉他动作 → 我该怎么做</h2><p>选择下面一种方式查看操作；不要在一首歌中交替两种输入。</p><div class="tabs" role="tablist" aria-label="操作方式"><button id="handTab" role="tab" aria-selected="true" data-choice="gesture">手势模式</button><button id="keyTab" role="tab" aria-selected="false" data-choice="keyboard">键盘模式</button></div><div id="actionList" aria-live="polite">__ACTIONS__</div></section>
<section id="picking"><h2><span class="number">4</span>右手：拨弦停腕，扫弦发力</h2><p>摄像头前手掌略斜向镜头，可从约45°尝试，让屈指动作更容易看见，手指不要互相遮挡。角度是姿势建议，不是要求你精确摆到某个度数。</p><div class="fingers">__FINGERS__</div><p>手腕先停稳，再轻收对应手指。松开才可再次拨；无名指不必用力扣到底，小指自然放松。<strong>p+i（拇指＋食指）可以合拨</strong>，不再承担OK止音。三根高音指一起等幅轻收可合拨3、2、1弦。</p><div class="techniques"><article class="card"><svg viewBox="0 0 120 140" role="img" aria-label="五指全收成拳，拇指压在收拢的四指前方，表示安静止音"><path d="M34 124V99C18 88 16 68 22 52Q27 39 39 44Q44 31 57 38Q65 30 77 40Q94 36 98 54L101 85Q102 102 87 111V124" fill="#e7edcf" stroke="#4d6e46" stroke-width="3"/><path d="M31 57Q26 47 34 44M48 52V42M66 51V40M83 54V45M95 76Q79 59 51 69Q36 79 51 90L80 94" fill="none" stroke="#4d6e46" stroke-width="3"/></svg><div><h3>安静止音</h3><p>五指全部收紧成拳，拇指也收起。停住余音，不产生嚓声；保持握拳不会连发。</p></div></article><article class="card"><svg viewBox="0 0 120 140" role="img" aria-label="四指收拢、拇指伸在外侧，整掌向下短拍表示拍弦"><path d="M38 100V87C21 77 23 51 33 40Q40 31 49 39Q56 27 67 37Q77 28 86 42Q100 38 101 55V76L110 51Q116 42 119 52L115 84Q113 96 94 106" fill="#e7edcf" stroke="#4d6e46" stroke-width="3"/><path d="M40 49V40M57 47V38M74 48V38M91 51V44M64 112V135m-9-10 9 10 9-10" fill="none" stroke="#4d6e46" stroke-width="3"/></svg><div><h3>X拍弦 · 嚓</h3><p>四指收拢，拇指留在外侧，再整掌向下短拍。向上缓慢回位不响；下次短拍可再次发声。</p></div></article></div><div class="cards" style="margin-top:16px"><article class="card"><h3>扫弦与回位</h3><p>要响：张掌短促挥动。不要响：缓慢返回。算法结合位移、速度峰值和加速度；快速回抬仍可能被理解为上扫，因此空拍不要甩腕。</p></article><article class="card"><h3>闷音跟着位置走</h3><p>着色带在演奏手外侧，避开上下扫弦路径。移进去弹短音，退回主区恢复；不做V，不记开关。穿过边界本身不发新音。</p></article><article class="card"><h3>双手完整入镜</h3><p>一只手离开画面时不继续发声。重新入镜先张掌停稳，再弹；不把闭手入镜、寻找手的位置当成一次拨弦。</p></article></div></section>
<section id="keys"><h2><span class="number">5</span>键盘：左手选音，右手弹奏</h2><p>和弦键<strong>点按锁定后松开</strong>。右手拇指放空格，中指I/K，无名指O/L，小指负责分号与单引号；食指负责Y/H、U/J和M。键位图可点击查看分工。</p><div class="keyboard"><article class="keyboard-panel"><h3>左手 · 六槽</h3><div class="key-grid left-keys">__LEFT____SHIFT__</div><p class="note">左小指按住Shift闷音。1–6为选槽别名。</p></article><article class="keyboard-panel"><h3>右手 · 发声 / 控音</h3><div class="key-grid right-keys">__RIGHT__</div></article></div><p class="key-info" id="keyInfo" role="status">点击一个键，查看由哪根手指负责、会发什么声音。</p><p class="note">普通键盘同时按多键可能丢键。不要长按和弦键；高音三弦合拨优先用M。P暂停/继续滚动跟奏，Esc停止。按实体键位识别，输入法不改变字母键的作用；在文字输入框中打字不会弹奏。</p></section>
<section id="solo"><h2>自由指板 · 从空弦到 24 品</h2>
<p>换到「自由指板」，先选音高再拨弦。琴颈的圆点表示品位或音名。左端 ○ 表示空弦，× 表示当前指型不弹这一弦。和弦模式下的数字表示按弦品位。</p>
<div class="cards"><article class="card"><h3>手势选品</h3><p>左手握拳选空弦。数字 1–6 选择当前区内的品位。只伸左手拇指，保持半秒换到下一区，放下再伸出可继续换区。四个区依次覆盖 1–6、7–12、13–18、19–24 品，再回第一区。</p></article>
<article class="card"><h3>手势选弦</h3><p>右手食指、中指、无名指拨 3、2、1 弦。左掌心在两条线之间，右拇指拨 5 弦。左掌心向画面中心移，右拇指拨 4 弦。左掌心向外移，右拇指拨 6 弦。先看「拇指」弦号再拨。</p></article>
<article class="card"><h3>键盘与触屏</h3><p>Z X C V 换区，0 选空弦，Q W E A S D 按区内顺序选品。按 U I O J K L 拨 6–1 弦。触屏可以直接点某弦某品。用一弦「0、0、1、3」练《欢乐颂》开头四音，右手每次按 L。</p></article></div>
<p><strong>实音与常用调弦</strong>　点「标准 E」可以选择 Drop D、Open G、Open D、DADGAD 或降半音。改调弦后仍显示指型名称，实际音高会变化。开始曲谱时按标准调弦演奏。移调另算，可用 −12 到 +12 半音。</p>
<div class="notice"><strong>技法</strong>　选滑音 /、击弦 h、勾弦 p、推弦 b 后设目标品跨度，拨一次即可听到过渡。~ 表示揉弦，◇ 是高八度泛音，T 是点弦，PM 是闷音。沿同一弦拖动可以连续滑音。选「实时滑奏」后，先拨一次琴弦，趁余音还在时用数字手势或键位换品。选「实时推揉」时，拨弦后保持选品手形，左掌上抬升高音调，下移降低音调。也可以按 [ 和 ] 或在品格内上下拖动。</div></section>
<section id="score"><h2><span class="number">6</span>读谱：歌词、和弦、每拍动作</h2><p>有演唱的歌必须有歌词；器乐段可以留空，纯音乐才不附歌词。歌词按句对齐本谱，并不保证与任意原唱视频逐字同步。跟奏时从左向右读谱，弹当前金色框内的音，提前读右侧动作。绿色表示命中，红色表示错拍或漏弹。</p><div class="notice"><strong>先看左手提示</strong>，提前锁定和弦；横向每格一个细分拍。六线谱上方是第 1 弦，谱线上的数字是品位。沿弦的金线表示延音，「休」表示休止。“等，不弹”保留余音，“止”才收音，“X拍”还有打击声。</div><h3 style="margin-top:22px">示例一小节 · C · 4/4 · 八分分解</h3><p>弦序是 <strong>5—3—2—3—1—3—2—3</strong>，不是八次换和弦。C最低可弹弦是5；换成Dm时低音改为4，其余高音分工不变。</p><div class="timeline" id="readSteps"><div class="beat"><b>第1拍</b>拍头：拇指5弦<small>半拍后：食指3弦</small></div><div class="beat"><b>第2拍</b>拍头：中指2弦<small>半拍后：食指3弦</small></div><div class="beat"><b>第3拍</b>拍头：无名指1弦<small>半拍后：食指3弦</small></div><div class="beat"><b>第4拍</b>拍头：中指2弦<small>半拍后：食指3弦</small></div></div><div class="reading-controls"><label>跟读方式<select id="readMode"><option value="gesture">手势动作</option><option value="keyboard">键盘按键</option></select></label><button class="read" id="nextStep">下一格</button><button class="read" id="resetStep">重看</button><span id="readingStatus" role="status">第1格：左手先选C，尚未发声。</span></div><p class="note">这是手动跟读演示，不计分、不自动发声。正式网页可先听示范，再进跟奏；示范不会替你得分。</p></section>
<section id="make"><h2>跟谱、编配和录音</h2>
<p>选曲后，点击「听示范」。想单独听自己那一路，关掉「合奏」。点击小节定位，循环按钮可以设定起止小节。点 BPM 调整速度。「等我弹对」会等你完成每个动作，允许重试。原谱跟拍会先响一小节预备拍。入门下扫每拍向下扫，保留止音、拍弦与敲板。</p><p>在「曲谱库」可以导入 JSON、未压缩的 MusicXML，或在「和弦转谱」里输入和弦与旋律弦品。MusicXML 请先展开反复，选择一条固定拍号的实音声部，导入后用「听示范」确认八度与节拍。曲库保存在浏览器内，重要的谱请下载 JSON 备份。</p>
<p>伴奏跟拍检查和弦、动作、弦号、闷音和拍点。旋律跟拍检查起音品位、弦号和拍点。开启「谱内技法」后，只有弹对的旋律音才会自动加上谱面标注的装饰音。想自己掌握装饰音时可关掉。示范与合奏搭档不计分。节拍补偿只影响手势判定。</p>
<div class="cards"><article class="card"><h3>本地曲库</h3><p>「曲谱库」可导入和下载 JSON，超过六个和弦时先改编。导入的谱同名会被替换。重要曲谱请下载另存。独立 HTML 可读谱只做节拍高亮，导入网页后才能弹奏。</p></article>
<article class="card"><h3>和弦转谱</h3><p>在曲库中点「和弦转谱」，输入 C | Am | F G | C。同一小节写 F G 表示各半小节。可加逐小节歌词与旋律。详细转换见项目内 air-chords-score skill。</p></article>
<article class="card"><h3>录音</h3><p>点录音开始，再弹第一声。结束后生成 WAV，可回听下载。只录演奏输入，不录人声、节拍器和搭档。单次最长三分钟，关闭或刷新页面前请下载。</p></article></div></section>
<section id="tests"><h2><span class="number">7</span>先用真人跑通三段练习</h2><p>先载入《小星星》并校准，在「演奏设置」展开“真人验收练习”，以80 BPM给预备拍并记录实际动作。记录只含动作和时间，不含视频；填入你的观察后可导出JSON。</p><div class="checklist"><article class="card"><h3>A · 8次下扫</h3><p>张掌快下扫、缓慢回位。应当只听到8次；观察回位有没有误响。记录多余输入与漏弹，别只看命中数。</p></article><article class="card"><h3>B · 8音分解</h3><p>C低音5-3-2-3-1-3-2-3。观察无名指拨1弦时，2弦是否跟着响；试较轻的屈指和斜侧手掌。</p></article><article class="card"><h3>C · 控音切换</h3><p>主区下扫 → 握拳止音 → 外侧闷扫 → 主区自然扫，两遍。检查是否跟得上拍、是否舒服。</p></article></div><p class="notice">目前可做的是代码回归、录制轨迹回放和摄像头替身验证。它们证明规则能按输入工作，不能证明你在普通摄像头前的识别率。此版本不宣称已经通过真人舒适度验收。</p></section>
<section id="scope"><h2><span class="number">8</span>做到哪里，还缺什么</h2><div class="table-wrap"><table><thead><tr><th>范围</th><th>当前实现</th></tr></thead><tbody><tr><td>民谣伴奏基础</td><td>六槽选和弦、上下扫弦、低音/高音拨奏与合拨、休止、止音、拍弦、闷音、扫弦力度、全局移调。</td></tr><tr><td>和弦库</td><td>107 种指型，每曲固定六槽。歌曲自定的槽位以演奏台为准。</td></tr><tr><td>音色</td><td>钢弦、尼龙和电吉他采样，过载音色由电琴加工。拍弦与敲板为合成打击音。</td></tr><tr><td>未覆盖</td><td>摄像头无法独立分配六根弦上的任意异品和弦。手势旋律同一时刻可选一个品位、至多一根低音弦。吉他技法采用采样与音高、音量、滤波模拟。</td></tr><tr><td>仍待验证</td><td>不同手型、相机、光线下的识别率；长时间演奏舒适度；快速交替闷音与自然音的实用速度。</td></tr></tbody></table></div><p>这些映射是本软件的设计，不是实体吉他标准指法。需要超过六个和弦时先改编，不能在谱中偷偷要求中途换键盘或换槽。</p><div class="sources"><p>音乐动作参考：<a href="https://woodandsteel.taylorguitars.com/issue/2023-issue-3/feature-story/guitar-lesson-strumming-picking-and-palm-muting/">Taylor：扫弦、拨弦与掌侧闷音</a>。摄像头输出依据：<a href="https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web">MediaPipe Hand Landmarker 官方文档</a>。手势、阈值和键位映射是本项目方案；约45°等姿势建议仍需你实际试弹确认。</p></div></section><footer>空气吉他 Air Chords · 操作手册1.0。HTML与应用当前操作同步；旧版OK/V控音、空格止音、回车合拨已停用。</footer></main><script>
const $$=s=>document.querySelectorAll(s);for(const button of $$('.tabs button'))button.addEventListener('click',()=>{for(const b of $$('.tabs button'))b.setAttribute('aria-selected',String(b===button));for(const copy of $$('.mode-copy'))copy.hidden=copy.dataset.mode!==button.dataset.choice;});for(const button of $$('.key'))button.addEventListener('click',()=>document.getElementById('keyInfo').textContent=button.dataset.description);
let step=-1;const strings=[5,3,2,3,1,3,2,3],fingers={5:'拇指',3:'食指',2:'中指',1:'无名指'},keys={5:'Space',3:'J',2:'K',1:'L'};function show(){for(const [i,beat] of [...$$('.beat')].entries())beat.classList.toggle('current',Math.floor(step/2)===i);const mode=document.getElementById('readMode').value;document.getElementById('readingStatus').textContent=step<0?'先选C：手势1或键盘Q；当前尚未发声。':'第'+(step+1)+'格 · 第'+(Math.floor(step/2)+1)+'拍'+(step%2?'后半拍':'拍头')+'：'+(mode==='gesture'?fingers[strings[step]]+'轻收，拨'+strings[step]+'弦': '按'+keys[strings[step]]+'，拨'+strings[step]+'弦');}document.getElementById('nextStep').onclick=()=>{step=(step+1)%8;show();};document.getElementById('resetStep').onclick=()=>{step=-1;show();};document.getElementById('readMode').onchange=show;
</script></body></html>"""
html = (
    html.replace("__HANDS__", chords)
    .replace("__FINGERS__", fingers)
    .replace("__ACTIONS__", actions)
    .replace("__LEFT__", left)
    .replace("__RIGHT__", right)
    .replace("__SHIFT__", key("Shift", "按住闷音", "左小指按住Shift时新音更短，松开恢复。", "space"))
)
(ROOT / "dist/manual.html").write_text(html, "utf-8", newline="\n")
print("Built dist/manual.html (standalone HTML).")
