"""Portrait layouts for the course diagrams, sharing the wide figures' data and drawing primitives."""
import math

from svgfigs import L, P, R, T, SS, TT, M, boxes, ctors, cuts, items, lay, layers, rows, st, steps, wf

COMPACT = {}


def save(name, height, body):
    marker = f'arrow-{name}'
    shapes = ''.join(body).replace('url(#ah)', f'url(#{marker})')
    COMPACT[name] = (
        f'<svg class="compact-figure" viewBox="0 0 300 {height}" role="img" aria-labelledby="caption-{name}">'
        f'<defs><marker id="{marker}" viewBox="0 0 10 10" refX="9" refY="5" '
        'markerWidth="6" markerHeight="6" orient="auto-start-reverse">'
        '<path d="M0 0 L10 5 L0 10 z" style="fill:var(--muted)"/></marker></defs>'
        f'{shapes}</svg>'
    )


def center(y, en, zh=None, cls=""):
    return T(150, y, en, zh, cls, "middle")


def dot(x, y, cls="f-hit"):
    return f'<circle cx="{x}" cy="{y}" r="4" class="{cls}"/>'


def stack(name, cards):
    """Connect each step to the next, reserving a separate line for each pair of labels."""
    body = []
    y = 3
    for i, lines in enumerate(cards):
        if i:
            body.append(L(150, y, 150, y + 16, "s-m", arrow=True))
            y += 18
        height = 16 + 21 * len(lines)
        body.append(R(7, y, 286, height, "s-fg", rx=5))
        for j, (en, zh) in enumerate(lines):
            body.append(center(y + 23 + j * 21, en, zh, "m" if j else ""))
        y += height
    save(name, y + 3, body)


# Background. Keep the air-shower heights and relative material thicknesses to scale.
b = [L(40, 15, 40, 255, "s-m"), L(40, 255, 290, 255), T(49, 19, "km")]
for height in (0, 5, 10, 15, 20):
    y = 255 - 12 * height
    b.extend([L(35, y, 40, y, "s-m"), T(31, y + 4, str(height), anchor="end")])
b.extend([L(135, 15, 135, 73, "s-pos", 2, arrow=True), dot(135, 75),
          T(146, 29, "Cosmic proton", "宇宙线质子"), T(146, 70, "First collision", "首次碰撞")])
for x, cls in [(65, "neg"), (145, "pos")]:
    middle = (135 + x) / 2
    b.extend([L(135, 75, middle, 135, "s-" + cls), dot(middle, 135, "f-" + cls),
              L(middle, 135, x, 255, "s-" + cls, 2, arrow=True)])
b.extend([T(165, 140, "π± → μ± + ν"), T(165, 242, "Muons at sea level", "到达海平面的缪子", "m")])
save("shower", 270, b)

b = []
for k, (en, zh, rho, thickness) in enumerate(rows):
    y = 24 + 74 * k
    width = 100 * thickness
    b.extend([T(12, y, en, zh), T(282, y, f"ρ = {rho:.2f} g/cm³", cls="m", anchor="end"),
              R(12, y + 8, width, 29, "s-fg", "f-soft"), T(24, y + 28, f"{thickness:.2f} m")])
b.append(center(239, "265 g/cm² → ≈ 0.5 GeV"))
save("areal", 250, b)

b = [center(20, "Transmission", "透射"), P("M12 147 Q150 15 288 147 Z", "s-fg", 1.4, "f-soft"),
     R(167, 91, 33, 22, "s-neu", dash="3 3"), R(130, 152, 40, 8, "s-hit", "f-hit")]
for x in (32, 78, 224, 268):
    b.append(L(x, 33, 150, 152, "s-pos" if x == 224 else "s-m", dash=None if x == 224 else "4 3"))
b.extend([center(180, "Detector", "探测器", "m"), L(0, 197, 300, 197, "s-rule"),
          center(220, "Scattering", "散射"), R(107, 289, 80, 38, "s-fg", "f-soft"),
          P("M114 232 L142 308 L217 388", "s-neg", 2, arrow=True), L(142, 308, 172, 388, "s-m", dash="3 3")])
for y in (246, 263, 356, 373):
    b.append(L(38, y, 264, y, "s-hit", 2))
save("modes", 399, b)

# Week 1. Both trajectories and both labels stay visible at the same time.
b = [R(32, 39, 170, 8, "s-fg", "f-soft"), R(32, 198, 170, 8, "s-fg", "f-soft"),
     L(18, 43, 18, 202, "s-m", arrow=True), T(6, 125, "d"),
     L(68, 6, 159, 202, "s-pos", 2, arrow=True), L(144, 6, 295, 204, "s-neg", 2, "5 3", arrow=True),
     T(212, 48, "Top · L", "上层 · L"), T(32, 226, "Bottom", "下层"),
     T(35, 171, "Crosses both", "穿过两层", "pos"), T(270, 119, "Miss", "未击中", "neg", "middle"),
     L(85, 43, 85, 117, "s-m", dash="3 3"), P("M85 84 A41 41 0 0 0 102 80", "s-m"),
     T(92, 105, "θ"), center(257, "ε ≈ k/N　　σε ≈ √(ε(1−ε)/N)"),
     center(280, "×100 events → ÷10 error", "事例 ×100 → 误差 ÷10", "m")]
save("telescope", 294, b)

# Week 2. Nest the four levels without sacrificing the complete callback names.
b = []
for i, (en, zh, description, *_) in enumerate(boxes):
    title, hooks = description.split(" · ")
    x, y = 3 + i * 10, 4 + i * 80
    b.extend([R(x, y, 300 - x * 2, 347 - y - i * 10),
              T(x + 10, y + 21, f"{en} · {title}", f"{zh} · {title}")])
    for j, action in enumerate(hooks.split(" / ")):
        b.append(T(x + 10, y + 43 + j * 19, action, cls="m"))
save("hierarchy", 352, b)

stack("geomlayers", [[(cls, None), (en, zh), (example, None)] for cls, en, zh, example in items])

# Week 4. Preserve every table point on the original logarithmic axis.
def bethe_x(bg):
    return 39 + math.log10(bg) * 120


def bethe_y(loss):
    return 226 - (loss - 1.8) * 150


b = [center(20, "−dE/dx [MeV cm²/g]"), R(39, 46, 240, 180, rx=0)]
for val in (1, 2, 5, 10, 20, 50, 100):
    x = bethe_x(val)
    b.extend([L(x, 226, x, 220), T(x, 245, str(val), cls="m", anchor="middle")])
for i in range(7):
    loss = 1.8 + i * 0.2
    y = bethe_y(loss)
    b.extend([L(39, y, 45, y), T(32, y + 5, f"{loss:.1f}", cls="m", anchor="end")])
points = [(bethe_x(math.sqrt((1 + t / M)**2 - 1)), bethe_y(s)) for t, s in zip(TT, SS)]
b.append(P("M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in points), "s-pos", 2))
for energy, label, label_x, label_y in [(100, "100 MeV", 103, 140), (1000, "1 GeV", 162, 161)]:
    x, y = points[TT.index(energy)]
    b.extend([dot(x, y, "f-neg"), T(label_x, label_y, label, cls="neg", anchor="middle")])
b.extend([center(272, "βγ = p/(mc)"), center(299, "Minimum ≈ 1.96 MeV cm²/g", "最小值 ≈ 1.96 MeV cm²/g", "m")])
save("bethe", 312, b)

# Week 5. Group the signal chain by the three transformations.
groups = [("Geant4 truth", "Geant4 真值"), ("Detector response", "探测器响应"), ("Measurement", "测量")]
chain = []
for i, label in enumerate(groups):
    first, second = steps[2 * i:2 * i + 2]
    chain.append([label, (f"{first[0]} → {second[0]}", f"{first[1]} → {second[1]}")])
stack("chain", chain)

# Week 6. Compare the same five materials and constructor list in one column.
b = [T(4, 19, "FTFP_BERT")]
for i, (cls, en, zh) in enumerate(ctors):
    y = i * 47 + 42
    b.extend([T(4, y, cls), T(16, y + 18, en, zh, "m")])
b.extend([L(0, 419, 300, 419, "s-rule"), T(4, 444, "Production cut · 0.7 mm", "产生阈 · 0.7 mm"),
          T(97, 471, "e⁻ [MeV]", cls="m"), T(294, 471, "γ [keV]", cls="m", anchor="end")])
for i, (en, zh, electron, photon) in enumerate(cuts):
    y = 498 + i * 26
    b.extend([T(4, y, en, zh), R(97, y - 11, 75 * electron, 10, "s-neg", "f-neg", 0.5, 1),
              T(218, y, f"{electron:.2f}", anchor="end"), T(294, y, f"{photon:.1f}", anchor="end")])
save("physlist", 618, b)

# Week 7. Keep the magnetic field and both fitted segments in a single view.
b = [center(20, "B ⊥ page · length L", "B 垂直于纸面 · 长度 L", "pos"),
     R(109, 44, 79, 95, "s-pos"), P("M3 96 H109 Q149 96 188 85 L296 55", "s-neg", 2, arrow=True)]
for x in (26, 48, 70, 224, 246, 268):
    y = 96 if x < 100 else 85 - (x - 188) * 30 / 108
    b.extend([L(x, 39, x, 146), dot(x, y)])
for y in (64, 118):
    for x in (130, 166):
        b.extend([f'<circle cx="{x}" cy="{y}" r="6" fill="none" class="s-pos"/>', dot(x, y, "f-pos")])
b.extend([T(48, 167, "Tracker 1", "径迹室 1", "m", "middle"), T(246, 167, "Tracker 2", "径迹室 2", "m", "middle"),
          center(203, "sin θout − sin θin"), center(224, "= 0.3 B[T] L[m] / p[GeV/c]")])
save("spectro", 237, b)

stack("pipeline", [
    [(st[0][0], st[0][1]), (st[1][0], st[1][1])],
    [(st[2][0], st[2][1]), (st[3][0], st[3][1])],
    [(st[4][0], None), ("daq · detector or decoded lab data", "daq · 探测器数据或实验室解码数据"),
     ("truth · simulation only", "truth · 仅存放模拟真值")],
    [(st[5][0], None)],
])
stack("layers", [
    [(lay[0][0], lay[0][1]), ("/gun/momentum 29.8 MeV", None), ("/run/beamOn 2000", None)],
    [(lay[1][0], lay[1][1]), ("Geometry, fields and output", "几何、场与输出")],
    [(lay[2][0], lay[2][1]), ("data/musrSim_&lt;run&gt;.root · t1", None)],
])

# Week 10. Side view, with the original spin and field conventions.
b = [R(63, 24, 177, 15, "s-pos"), R(63, 215, 177, 15, "s-neg"), R(132, 110, 36, 36, "s-fg", "f-soft"),
     T(248, 36, "U (+y)", cls="pos"), T(248, 228, "D (−y)", cls="neg"),
     L(3, 128, 129, 128, "s-pos", 2, arrow=True), T(4, 116, "μ⁺ · spin ← (−z)", "μ⁺ · 自旋 ← (−z)", "pos"),
     P("M104 128 A46 46 0 0 0 150 174", "s-m", arrow=True, dash="4 3"),
     L(150, 128, 119, 159, "s-fg", 2, arrow=True), T(85, 180, "S(t)"),
     T(186, 115, "B ⊗ (+x)"), T(186, 139, "z →, y ↑", cls="m"),
     center(263, "f = (γμ/2π) B = 135.5 MHz/T × B"), center(288, "10 mT → 1.355 MHz", cls="m")]
save("spin", 302, b)

stack("tree", [[(f"{label} · {en}", f"{label} · {zh}")] for label, en, zh in layers])
workflow = [[(f"{en} · {detail}", f"{zh} · {translated}")] for (en, zh, detail), translated in
            zip(wf, ("一句话", "判据", "ms/事例", "种子与版本", "不确定度", "层级与 σ", "10 分钟"))]
workflow[5].append(("Disagreement? Revisit the model.", "不一致？回到模型或问题。"))
stack("workflow", workflow)
