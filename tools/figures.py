"""Insert (or refresh) the 3D event displays and static SVG figures on the course pages.

Every inserted block is wrapped in <!-- fig:NAME --> ... <!-- /fig:NAME --> markers, so running
this script again replaces the blocks instead of duplicating them. Event-display scenes live in
assets/evd-scenes.js (engine assets/evdisplay.js, real Geant4 data in assets/evd-data.js); SVG
figures live in tools/svgfigs.py.

Usage: python3 tools/figures.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from svgfigs import SVG  # noqa: E402
from compact_figures import COMPACT  # noqa: E402


def bi(en, zh):
    return f'<span lang="en">{en}</span><span lang="zh-Hans">{zh}</span>'


# scene -> (section title en/zh, aria label, caption en/zh)
EVD = {
    "muography": (
        ("How a hill filters cosmic muons", "山体如何过滤宇宙线缪子"),
        "Muon paths through a hill with a tunnel and a hidden void",
        ("Send each muon through the same hill twice, first with solid rock and then with a 14 m void. Look for extra arrivals at the telescope.",
         "让每个缪子两次穿过同一座山，第一次穿过实心岩石，第二次山中有一个直径 14 m 的空洞。找出到达望远镜的缪子增加的方向。"),
    ),
    "shower": (
        ("Where your muons were born.", "你的缪子诞生在哪里。"),
        "3D animation: a cosmic proton hits the atmosphere at about 15 km, produces pions that decay into muons which reach the ground",
        ("<b>TOY MODEL.</b> The first collision occurs at 13–15 km. The height scale stays fixed. Switch from the ≈10× horizontal spread to true scale and compare the same shower. A real shower contains far more particles. Charged pions (blue π⁺, red π⁻) decay into muons and neutrinos (green dashed); neutral pions decay at once into two photons that start a short electromagnetic cascade, drawn schematically. Most muons are produced around 15 km and reach the ground with a mean energy of about 4 GeV (PDG).",
         "<b>玩具模型。</b>首次碰撞发生在 13–15 km 高度。高度比例固定，横向默认放大约 10 倍。切换到真实比例，对比同一次簇射。真实簇射中的粒子远比图中多。带电 π 介子（蓝色 π⁺、红色 π⁻）衰变为缪子和中微子（绿色虚线）；中性 π 介子立即衰变为两个光子，引发一段短暂的电磁级联，仅作示意。大多数缪子产生于约 15 km 高度，到达地面时平均能量约 4 GeV（PDG）。"),
    ),
    "w01": (
        ("Your Monte Carlo, drawn ray by ray.", "把你的蒙特卡罗一条一条画出来。"),
        "Two-layer telescope simulation. Conditional transmission probability is the fraction of tracks crossing the upper layer that also reach the lower layer.",
        ("<b>TOY MODEL. Conditional transmission probability.</b> Each batch adds eight rays. Yellow flashes mark crossings. A short line means a miss continues outside the view. “Show a hit” suspends the sample until you choose “Back to sample”. The two 30 × 30 cm layers are 50 cm apart. Entry points on the upper layer and downward cos θ are uniform. The readout gives ε = k/N with binomial standard uncertainty or a one-sided 95% confidence limit at either extreme.",
         "<b>玩具模型。双层望远镜的条件透射概率。</b>每批增加 8 条径迹。黄色闪光表示穿过探测层。未击中下层的短径迹会在视野外继续延伸。点击“查看击中示例”会暂停抽样，选择“返回抽样”即可恢复。两层 30 × 30 cm 的探测层相距 50 cm。上层入射点及向下半球的 cos θ 均匀抽样。显示 ε = k/N 及二项分布标准不确定度，全部穿过或全部未穿过时显示 95% 单侧置信界限。"),
    ),
    "w02": (
        ("Replay your own Geant4 events.", "回放你自己的 Geant4 事例。"),
        "3D replay of Geant4 events: 100 MeV negative pions from a gun at z equals minus 1 metre, some decaying into a muon and a muon antineutrino",
        ("<b>GEANT4 11.4 DATA.</b> Sixteen events from our run of pion.mac (100 MeV π⁻, gun at z = −1 m, empty 3 m world): only the track end points Geant4 printed are drawn. Red tracks carry negative charge. The dashed green track shows the muon antineutrino leaving this empty simulated world without producing a hit. We picked 12 decays and 4 pions that leave the world. In the full run of 1000, 198 pions decayed (19.8%), close to the 20.5% expected from a mean decay length of 10.9 m over 2.5 m.",
         "<b>GEANT4 11.4 数据。</b>取自我们运行 pion.mac（100 MeV π⁻，粒子枪位于 z = −1 m，3 m 空 world）的 16 个事例：只画出 Geant4 打印的径迹端点。红色径迹表示带负电粒子。绿色虚线表示缪子反中微子飞出这个空的模拟世界，未产生击中。我们挑了 12 个衰变事例和 4 个飞出 world 的事例。在完整的 1000 个事例中，有 198 个 π 介子衰变（19.8%），与平均衰变长度 10.9 m、飞行 2.5 m 时预期的 20.5% 接近。"),
    ),
    "w03": (
        ("Which steps belong to the lead?", "哪些步发生在铅块内？"),
        "Muon step endpoints in a 10 cm lead block, projected onto the x–z plane",
        ("<b>GEANT4 11.4 DATA.</b> Follow the 1 GeV μ⁻ through 10 cm of lead. The step ending at the entrance starts in air. Count the primary steps after entry through the exit, inclusive. The first 20 events show recorded x–z points within ±14 cm in z. The line joins primary points. Gold dots reveal secondary endpoints together because this archive omits their particle types, vertices and times.",
         "<b>GEANT4 11.4 数据。</b>跟随 1 GeV 的 μ⁻ 穿过 10 cm 厚的铅块。到达入射面的那一步始于空气。请从进入铅块后的第一步开始计数，直到离开铅块的那一步。这里展示前 20 个事例在 z 为 ±14 cm 范围内的 x–z 投影。连线连接缪子步的终点。原始记录缺少次级粒子的种类、产生位置和时间，因此用金色点同时标出它们的步终点。"),
    ),
    "w05": (
        ("From a passing muon to a trigger decision.", "从一个穿过的缪子到一次触发判定。"),
        "3D animation: a muon crosses two scintillator counters, light travels to a SiPM, pulses appear and the coincidence decides the trigger",
        ("<b>TOY MODEL.</b> Selected examples try to send a muon through A in 80% of events. Random sample accepts every draw. Switching modes resets the counts. Replay the same seed to repeat the sequence. Both modes use a 30 × 30 cm source, a cos²θ flux and two 10 × 10 × 1 cm counters 20 cm apart. Pulse height scales with path length inside the plastic. Light paths, pulse shapes and noise are illustrative. The shaded gate opens at the first threshold crossing. The sample uses a 20 ns window. Freeze the pulses and change the gate to test a different decision without changing the sample.",
         "<b>玩具模型。</b>精选示例在 80% 的事例中尝试让缪子穿过 A，随机抽样则保留每次抽取的结果。切换模式会清零计数。使用相同种子可重现事例序列。两种模式均采用 30 × 30 cm 的源平面、cos²θ 角分布和相距 20 cm 的两个 10 × 10 × 1 cm 计数器。脉冲高度与粒子在塑料中的路径长度成正比。光路、脉冲形状及噪声均为示意。阴影表示首次越过阈值后开启的时间窗。样本使用 20 ns 的符合窗。冻结脉冲后可调整时间窗，比较触发判据，原样本计数保持不变。"),
    ),
    "w07": (
        ("Six points, one bend, one momentum.", "六个点、一次弯折、一个动量。"),
        "3D replay of Geant4 spectrometer events: a muon crosses three silicon planes, bends in a 1.5 tesla magnet, crosses three more planes; the momentum is reconstructed from the six crossing points",
        ("<b>GEANT4 11.4 DATA.</b> The gun sets the kinetic energy T to 1, 2, 5, 10 or 20 GeV. The first run starts at p = 1.101 GeV/c. Six gold points mark measured crossings. The dashed curve between them is interpolated. Choose the x–z projection to see the bend through the magnet. Select a gold point or its table row to see the residual and how the momentum changes when you omit that plane. Replay keeps the same six crossings. Each 300 µm silicon plane is shown 20× thicker for visibility. Use the two-line fit in Eq. (7.1) to reconstruct momentum.",
         "<b>GEANT4 11.4 数据。</b>粒子枪设置的动能 T 为 1、2、5、10 或 20 GeV。第一组的初始动量 p 为 1.101 GeV/c。六个金色点是记录的穿越点，点之间的虚线由插值得到。切换到 x–z 投影视图，即可透过磁铁观察弯曲的径迹。选择金色穿越点或对应的表格行，查看残差以及去掉该探测面后重建动量的变化。回放时仍显示同一组穿越点。每层硅实际厚 300 µm，图中厚度放大 20 倍。用式 (7.1) 的两直线法重建动量。"),
    ),
    "w10": (
        ("Watch the spin turn, then see where the positron goes.", "看自旋转动，再看正电子飞向哪里。"),
        "Muon spin in copper and the path of the decay positron",
        ("<b>TOY MODEL.</b> Step to just before decay to read the time and spin angle. The white arrow holds its direction as the positron leaves. A gold line marks the time bin for a hit. Replaying the same event adds no counts. The tf_musr.mac geometry places counters 45 mm above and below the copper target, with B = 10 mT along x. Each microsecond takes 1.1 s on screen. The display samples decays within the first 6.0 µs. The positron direction is drawn from 1 + (1/3) S·n with no energy threshold and no material, on a straight path (in 10 mT a 30 MeV positron curves with a radius of about 10 m). Each 0.1 µs bin with hits shows A(t) = (D − U)/(D + U). Empty bins have no measured asymmetry. The dashes show the expected asymmetry for two 80 mm square counters. The model integrates the 1.3554 MHz spin signal over each counter and time bin, with exponential decay weighting. Compare this reference with the Geant4 run below.",
         "<b>玩具模型。</b>跳至衰变前一刻，读取时间和自旋转角。正电子飞出时，白色箭头标出衰变前的自旋方向。金线标出击中对应的时间区间。回放同一事例不会重复计数。按 tf_musr.mac 的设置，铜靶上下 45 mm 处各有一块计数器，B = 10 mT 沿 x 方向。缪子时间的 1 微秒在动画中持续 1.1 秒。演示只抽取前 6.0 µs 内的衰变。正电子方向按 1 + (1/3) S·n 抽样，无能量阈、无材料，沿直线飞行（10 mT 中 30 MeV 正电子的曲率半径约 10 m）。以 0.1 µs 为一组，有计数时显示 A(t) = (D − U)/(D + U)，空组的不对称度未定义。虚线表示两块边长 80 mm 的方形计数器所预期的不对称度。模型将 1.3554 MHz 自旋信号按指数衰变规律加权，在各计数器和每个时间区间内积分。可与下方的 Geant4 运行结果比较。"),
    ),
}

DATA_SCENES = {"w02", "w03", "w07"}


def hill_question():
    prompt = bi("Which angles give the most extra arrivals?", "哪个角度区间新增的到达数最多？")
    axis = bi("Measure from vertical. Positive angles point toward the void.", "以竖直方向为 0°，朝空洞一侧为正。")
    button = bi("Compare 20,000 pairs", "比较 20,000 对")
    edges = ["−90", "0", "25", "45", "65", "90"]
    choices = "".join(f'<option value="{i}">{lo}° – {hi}°</option>'
                      for i, (lo, hi) in enumerate(zip(edges, edges[1:])))
    return ('<div class="hill-question">'
            f'<div><label for="hill-choice">{prompt}</label><small id="hill-axis">{axis}</small></div>'
            f'<select id="hill-choice" aria-describedby="hill-axis"><option value="">—</option>{choices}</select>'
            f'<button type="button" aria-controls="hill-study" class="hill-compare">{button}</button>'
            '</div>')


def hill_experiment():
    compare = bi("Fixed sample · 20,000 pairs by angle", "固定样本 · 按角度比较 20,000 对缪子")
    control = bi("Fill the void in the table only", "仅在表格中填满空洞")
    angle = bi("Angles run from vertical toward the void (+x) in the hill cross-section. Gain is extra arrivals divided by pairs in each angle range. This fixed sample starts with the same rays as the animation.",
               "在山体截面内，从竖直方向向空洞侧（+x）量角。增益等于各角度区间新增的到达数除以该区间的配对数。该固定样本与动画从同一组缪子开始。")
    method = bi("Model and uncertainty", "模型与不确定度")
    assumptions = bi(
        "This toy model uses standard rock (2.65 g/cm³), the PDG range table and a 1 GeV minimum kinetic energy. The E<sup>−2.7</sup> spectrum overestimates transmission through very thick rock. We sample cos²θ directions, compress the zenith angle by 5% and scale the out-of-plane component by 0.35. The telescope is enlarged.",
        "本示意模型采用标准岩石（2.65 g/cm³）、PDG 射程表及 1 GeV 的最低动能。E<sup>−2.7</sup> 能谱会高估很厚岩层的透射率。按 cos²θ 抽取方向后，将天顶角压缩 5%，垂直于截面的分量缩至 0.35 倍。图中望远镜已放大。")
    interval = bi(
        "Each pair shares a starting energy, direction and target point (seed 7). Removing rock can only increase transmission in this model. A pair adds one if only the void lets the muon through, otherwise zero. The 95% Wilson interval covers sampling uncertainty in this fraction. Two identical hills give exactly zero gain.",
        "每对缪子的初始动能、方向和目标点相同（种子 7）。在此模型中，移除岩石只会使透射率增加或保持不变。仅在有空洞时到达的配对计 1，其余计 0。95% Wilson 区间反映这一比例的抽样不确定度。两座完全相同的山体给出的增益恒为零。")
    return (f'<details class="hill-study" id="hill-study"><summary>{compare}</summary>'
            f'<label><input type="checkbox"><span>{control}</span></label>'
            '<strong role="status" aria-atomic="true"></strong><div class="hill-results"></div>'
            f'<div>{angle}</div></details>'
            f'<details class="hill-method"><summary>{method}</summary><div>{assumptions}</div><div>{interval}</div></details>')


def evd_figure(scene):
    title, label, cap = EVD[scene]
    extra = hill_experiment() if scene == "muography" else ""
    question = hill_question() if scene == "muography" else ""
    return (f'{question}<figure class="evd-fig"><div data-scene="{scene}" data-poster="media/evd-{scene}.gif" data-label="{label}"></div>'
            f'<figcaption class="evd-cap">{bi(*cap)}{extra}</figcaption></figure>')


def evd_section(scene):
    title = EVD[scene][0]
    link = ('      <p class="cap"><span lang="en">The <a href="index.html#model-caption">four-plane telescope</a> records two coordinates at each end. Here we keep only the upper and lower squares to isolate the effect of their separation on acceptance.</span><span lang="zh-Hans"><a href="index.html#model-caption">四层望远镜</a>在两端各记录两个坐标。这里仅保留上下两个方形探测面，单独考察间距对接受度的影响。</span></p>' + '\n') if scene == 'w01' else ''
    command = ""
    if scene != "muography":
        command = f'    <p class="cmd">/vis/open TSG{bi("event display", "事例显示")}</p>\n'
    return ('  <section class="run" aria-labelledby="h-evd">\n'
            f'{command}'
            '    <div>\n'
            f'      <h2 id="h-evd" class="bi">{bi(*title)}</h2>\n'
            f'      {evd_figure(scene)}\n{link}'
            '    </div>\n'
            '  </section>\n')


def svg_figure(name):
    svg, cap = SVG[name]
    # Name each layout with the caption in the current reading language.
    svg = re.sub(r'aria-label="[^"]+"', f'aria-labelledby="caption-{name}"', svg, count=1)
    return (f'<figure class="fig-svg"><div class="fig-scroll" id="diagram-{name}">'
            f'{svg}{COMPACT[name]}</div>'
            f'<figcaption id="caption-{name}">{bi(*cap)}</figcaption></figure>')


# page -> list of (block name, html, where); where = ("after", regex) | ("before", regex)
PLAN = {
    "index.html": [("evd-muography", evd_section("muography"), ("before", r'  <section class="h-sec" aria-labelledby="h-learn">'))],
    "primer.html": [
        ("svg-shower", svg_figure("shower"), ("before", r'      <div class="box">\n        <p class="box-label"><span lang="en">Why muons reach')),
        ("evd-shower", evd_figure("shower"), ("before", r'      <p lang="en">What arrives at sea level')),
        ("svg-areal", svg_figure("areal"), ("before", r'      <p lang="en">In rock a muon loses roughly')),
        ("svg-modes", svg_figure("modes"), ("before", r'      <p lang="en">The price of a free probe is time')),
        ("evd-muography", evd_figure("muography"), ("before", r'      <p lang="en">The price of a free probe is time')),
    ],
}
WEEK_EVD = {1: "w01", 2: "w02", 3: "w03", 5: "w05", 7: "w07", 10: "w10"}
WEEK_SVG = {
    1: [("svg-w01", "telescope", "lesson")], 2: [("svg-w02", "hierarchy", "lesson")], 3: [("svg-w03", "geomlayers", "lesson")],
    4: [("svg-w04", "bethe", "lesson")], 5: [("svg-w05", "chain", "lesson")], 6: [("svg-w06", "physlist", "lesson")],
    7: [("svg-w07", "spectro", "lesson")], 8: [("svg-w08", "pipeline", "lesson")], 9: [("svg-w09", "layers", "lesson")],
    10: [("svg-w10", "spin", "lesson")], 11: [("svg-w11", "tree", "lesson")], 12: [("svg-w12", "workflow", "lesson")],
}

BLOCK = re.compile(r'<!-- fig:(?P<n>[\w-]+) -->.*?<!-- /fig:(?P=n) -->\n?', re.S)


def first_lesson_anchor(s):
    """Insert lesson figures before the first G4Exception, box or code block of the first lesson section after the background."""
    start = s.index('id="background"')
    sec = s.index('<section class="run', s.index('</section>', start))
    while 'aria-labelledby="h-evd"' in s[sec:sec + 200]:
        sec = s.index('<section class="run', s.index('</section>', sec))
    m = re.compile(r'\n\s*<(div class="(?:g4ex|code|box|aside)"|pre>|h3 )').search(s, sec)
    return m.start() + 1


def insert(s, name, html, where):
    block = f'<!-- fig:{name} -->\n{html}\n<!-- /fig:{name} -->\n'
    if where == "lesson":
        i = first_lesson_anchor(s)
        return s[:i] + block + s[i:]
    mode, pat = where
    m = re.search(pat, s)
    assert m, (name, pat)
    i = m.start() if mode == "before" else m.end()
    return s[:i] + block + s[i:]


def scripts(s, need_data):
    s = re.sub(r'<script src="assets/(evd-data|evdisplay|evd-scenes)\.js"></script>\n?', '', s)
    tags = ('<script src="assets/evd-data.js"></script>\n' if need_data else '') + \
        '<script src="assets/evdisplay.js"></script>\n<script src="assets/evd-scenes.js"></script>\n'
    anchor = "notebook" if '<script src="assets/notebook.js">' in s else "course"
    marker = f'<script src="assets/{anchor}.js"></script>\n'
    i = s.index(marker) + len(marker)
    return s[:i] + tags + s[i:]


def main():
    plan = {k: list(v) for k, v in PLAN.items()}
    for n in range(1, 13):
        page = f"week{n:02d}.html"
        items = []
        if n in WEEK_EVD:
            items.append((f"evd-w{n:02d}", evd_section(WEEK_EVD[n]), ("after", r'(?s)<section class="run[^"]*" id="background".*?</section>\n')))
        for name, fig, where in WEEK_SVG.get(n, []):
            items.append((name, svg_figure(fig), where))
        plan[page] = items
    for page, items in plan.items():
        p = ROOT / page
        s = BLOCK.sub("", p.read_text(encoding="utf-8"))
        for name, html, where in items:
            s = insert(s, name, html, where)
        if any(name.startswith("evd") for name, _, _ in items):
            scenes = re.findall(r'data-scene="(\w+)"', s)
            s = scripts(s, any(x in DATA_SCENES for x in scenes))
        p.write_text(s, encoding="utf-8")
        print(page, [name for name, _, _ in items])


if __name__ == "__main__":
    main()
