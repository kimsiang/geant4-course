"""Illustrative studies for From Track to Truth, rendered in Cycles CPU.

From the repository root:
    blender -b -t 6 -P tools/blender/covers.py -- /tmp/covers 1600 640 24
    python tools/blender/towebp.py /tmp/covers media/brand

Pass one or more lesson keys after the sample count for individual studies.
Dimensions here are for illustration. Event data live in the interactive figures.
"""
import math
import random
import sys
from pathlib import Path
from types import SimpleNamespace

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import area_light, box, camera, curve_track, cylinder, mat_emit, mat_pbr
from kit import cut, edges, render, reset, rock_mat, sphere, torus

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
out = Path(args[0])
out.mkdir(exist_ok=True, parents=True)
width, height, samples = map(int, args[1:4])
X_AXIS = (0, math.pi / 2, 0)
Y_AXIS = (math.pi / 2, 0, 0)


def softbox(location, power, colour, size):
    light = area_light(location, (0, 0, 0), power, colour, size)
    light.rotation_euler = (-Vector(location)).to_track_quat('-Z', 'Y').to_euler()


def studio(direction, span, centre=(0, 0, 0)):
    """A fixed, horizon-free field keeps the visual scale legible on a phone."""
    scene = reset((width, height), samples)
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.transparent_max_bounces = 18
    scene.cycles.sample_clamp_indirect = 2
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.005, .011, .022, 1)
    softbox((-4, -5, 6), 850, (1, .90, .76), 6)
    softbox((1, 4, 6), 1100, (.55, .85, 1), 4)
    softbox((5, -3, 1), 520, (.64, .80, 1), 4)
    softbox((-4, 1, -2), 440, (.40, .68, .76), 3)
    cam = camera(Vector(direction).normalized() * 18 + Vector(centre), centre)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = span
    cam.data.shift_x = -.043
    return SimpleNamespace(
        frame=mat_pbr('Anodised frame', (.028, .068, .106), .32, .76),
        edge=mat_pbr('Machined edge', (.47, .58, .62), .25, .82),
        dark=mat_pbr('Insulator', (.009, .018, .027), .36, .33),
        copper=mat_pbr('Copper', (.86, .315, .091), .26, .82),
        brass=mat_pbr('Contact', (.93, .56, .18), .30, .70),
        panel=mat_pbr('Polymer', (.022, .245, .268), .29, .23),
        clear=mat_pbr('Clear aperture', (.04, .33, .38), .26, .35, alpha=.19),
        gold=mat_emit('Selected track', (1, .355, .060), 3.5),
        hit=mat_emit('Crossing', (1, .70, .24), 5.5),
        trace=mat_emit('Trace', (.21, .77, .85), 1.55),
        faint=mat_emit('Secondary', (.24, .43, .59), .83),
        red=mat_emit('Negative', (1, .22, .14), 1.65),
    )


def dash(start, end, material, count=10, radius=.011):
    for i in range(count):
        p = Vector(start).lerp(Vector(end), i / count)
        q = Vector(start).lerp(Vector(end), (i + .56) / count)
        curve_track('Neutral path', [p, q], material, radius)


def plate(m, z, centre=(0, 0), size=(2.6, 1.8), strips=12):
    """A strip module with machined rails, bus bar and edge connectors."""
    x, y = centre
    length, depth = size
    pitch = length / strips
    for j in range(strips):
        u = x - length / 2 + (j + .5) * pitch
        box('Strip', (u, y, z), (pitch - .012, depth, .094), m.panel, .016)
        box('Readout', (u, y, z + .049), (.009, depth, .004), m.trace)
        box('Contact', (u, y - depth / 2 - .045, z), (.065, .102, .048), m.brass, .005)
    for side in (-1, 1):
        box('Extrusion', (x + side * (length / 2 + .043), y, z),
            (.09, depth + .18, .16), m.edge, .018)
        box('Header', (x, y + side * (depth / 2 + .04), z),
            (length, .08, .144), m.frame, .012)
    for i in (-1, 1):
        for j in (-1, 1):
            cylinder('Screw', (x + i * (length / 2 + .043), y + j * (depth / 2 - .04), z + .081),
                     .029, .012, m.dark, verts=8)


def primer():
    m = studio((0, -1, 0), 10.8, (0, 0, 1.56))
    sphere('Limb', (0, 0, -20.15), 20.0, rock_mat(tint=(.03, .135, .18)), 192)
    for radius, line, colour in [(20, .021, m.trace), (20.15, .006, m.faint)]:
        torus('Atmosphere', (0, 0, -20.15), radius, line, colour, Y_AXIS)
    rng = random.Random(17)
    vertex = (-.63, 0, 2.88)
    curve_track('Primary', [(-1.18, 0, 4.58), vertex], m.gold, .022)
    sphere('First interaction', vertex, .064, m.hit)
    for k in range(10):
        drift = rng.uniform(-1.6, 2.6)
        split = (vertex[0] + .54 * drift, rng.uniform(-.36, .36), rng.uniform(1.18, 2.0))
        curve_track('Shower', [vertex, split], m.trace, .009)
        for j in range(3):
            x = split[0] + .46 * drift + rng.uniform(-.54, .54)
            end = (x, split[1], -.155 - x ** 2 / 40)
            if j == 1:
                curve_track('Muon', [split, end], m.gold if k % 3 == 0 else m.trace, .011)
                sphere('Surface', end, .029, m.hit)
            else:
                dash(split, end, m.faint, 7, .008)


def setup():
    m = studio((5, -9, 4.2), 9.8)
    for z in (-.72, 0, .72):
        box('Chassis', (0, .1, z), (3.8, 2.3, .672), m.frame, .055)
        box('Front', (0, -1.062, z), (3.68, .095, .56), m.edge, .034)
        box('Intake', (0, -1.12, z), (3.02, .042, .45), m.dark, .016)
        for i in range(31):
            box('Vent', (-1.22 + .088 * i, -1.152, z), (.028, .043, .36), m.frame, .008)
        for x in (-1.65, 1.65):
            cylinder('Thumb screw', (x, -1.137, z), .074, .084, m.dark, Y_AXIS)
            cylinder('Cap', (x, -1.18, z), .05, .01, m.brass, Y_AXIS)
        for j in range(3):
            cylinder('Status', (-1.39, -1.15, z + .105 * (j - 1)), .027, .03, m.trace if j else m.gold, Y_AXIS)
    for i in range(9):
        box('Cooling fin', (-1.27 + i * .27, .1, 1.067), (.20, 1.58, .025), m.dark, .012)


def w01():
    m = studio((4, -9, 3.6), 9.5)
    for z in (-.835, .835):
        plate(m, z)
    for x in (-1.34, 1.34):
        for y in (-.86, .86):
            cylinder('Spacer', (x, y, 0), .035, 1.51, m.edge)
    for i in range(-3, 4):
        def point(z):
            return (.345 * i - (.27 + .059 * i) * z, .14 * i + .18 * z, z)
        curve_track('Muon', [point(2.95), point(-2.95)], m.gold if not i else m.faint, .017 if not i else .007)
        for z in (-.835, .835):
            if abs(point(z)[0]) < 1.3:
                sphere('Hit', point(z + .055), .048 if not i else .027, m.hit)


def w02():
    m = studio((.3, -1, .22), 8.9)
    world = box('World', (0, 0, 0), (5.7, 1.44, 2.34), m.clear)
    edges(world, m.faint, .012)
    for x in (-2.85, 2.85):
        for y in (-.72, .72):
            for z in (-1.17, 1.17):
                p = Vector((x, y, z))
                for axis in range(3):
                    end = p.copy()
                    end[axis] -= math.copysign(.31, p[axis])
                    curve_track('World extent', [p, end], m.edge, .012)
    vertex = (-.48, 0, -.26)
    curve_track('Pion', [(-2.85, 0, -.31), vertex], m.red, .024)
    curve_track('Muon', [vertex, (1.94, -.24, 1.17)], m.gold, .021)
    dash(vertex, (2.85, .72, -.87), m.trace, 15, .014)
    sphere('Decay', vertex, .088, m.hit)
    torus('Vertex', vertex, .177, .009, m.brass, Y_AXIS)


def w03():
    m = studio((4, -10, 3.7), 8.5, (.08, 0, .23))
    lead = mat_pbr('Lead', (.075, .114, .15), .36, .65)
    box('Section through lead', (0, .88, 0), (1.95, 1.74, 1.95), lead, .021)
    for k in range(20):
        x = .0475 * (2 * k - 19)
        box('Scale', (x, -.002, -.89), (.012, .038, .115 if k % 5 == 0 else .047), m.brass)
    curve_track('Muon', [(-3.3, 0, 0), (3.3, 0, 0)], m.gold, .017)
    for i, x in enumerate((-.93, -.54, -.12, .30, .59, .94)):
        sphere('Step', (x, -.013, 0), .041, m.hit)
        if i in (1, 3, 4):
            sign = 1 if i == 1 else -1
            points = [(x + .039 * k, -.04 * k, sign * (.08 * k + .035 * math.sin(k * 2))) for k in range(8)]
            curve_track('Secondary', points, m.trace, .012)


def w04():
    m = studio((3.4, -10, 3.7), 9.6, (0, 0, .22))
    box('Plastic section', (0, .72, -.74), (3.88, 1.4, .52), m.panel, .045)
    for z in (-.99, -.49):
        box('Reflector', (0, .72, z), (3.95, 1.51, .048), m.edge, .012)
    for x in (-1.8, 1.8):
        box('Retainer', (x, .72, -.74), (.108, 1.59, .62), m.frame, .019)
        for y in (.1, 1.36):
            cylinder('Cap', (x, y, -.42), .038, .022, m.brass, verts=8)
    curve_track('Muon', [(-3.67, -.11, -.74), (3.67, -.11, -.74)], m.gold, .02)
    rng = random.Random(4)
    for _ in range(15):
        sphere('Deposit', (rng.uniform(-1.72, 1.72), -.11, -.74), rng.uniform(.015, .043), m.hit)
    # A schematic distribution of energy loss. Bin heights are illustrative.
    spectrum = [.05, .3, 1, .82, .58, .42, .32, .25, .2, .16, .13, .1, .08, .07, .06]
    for i, height in enumerate(spectrum):
        box('Energy bin', (-1.9 + i * .252, 1.31, -.31 + .72 * height),
            (.212, .088, 1.44 * height), m.brass if i == 2 else m.panel, .008)


def w05():
    m = studio((3.4, -9, 4.5), 9.4, (0, 0, .17))
    box('Scintillator', (-1.33, 0, -.25), (3.24, 1.46, .46), m.panel, .031)
    for y in (-.75, .75):
        box('Rail', (-1.33, y, -.25), (3.24, .088, .47), m.edge, .024)
    for x in (-2.95, .29):
        box('Coupling', (x, 0, -.25), (.082, 1.62, .54), m.frame, .016)
    # The polished light guide narrows toward the silicon sensor.
    guide = box('Light guide', (.93, 0, -.25), (1.24, 1.46, .46), m.panel, .021)
    for vertex in guide.data.vertices:
        if vertex.co.x > 0:
            vertex.co.y *= .30
            vertex.co.z *= .72
    for i in range(-2, 3):
        curve_track('Light path', [(-1.37, .03, .001), (-.56, .306 * i, .001),
                                   (.32, .213 * i, .023), (1.54, .077 * i, -.073)], m.trace, .009)
    curve_track('Muon', [(-2.21, 0, 2.15), (-.64, 0, -2.17)], m.gold, .018)
    sphere('Hit', (-1.43, 0, .023), .062, m.hit)
    box('SiPM', (1.62, 0, -.25), (.14, .49, .41), m.copper, .018)
    box('Carrier', (1.78, 0, -.25), (.18, .83, .8), m.frame, .019)
    cylinder('Socket', (2.12, 0, -.25), .284, .51, m.edge, X_AXIS, 12)
    cylinder('Signal output', (2.59, 0, -.25), .171, .49, m.brass, X_AXIS)
    for j in range(6):
        torus('Thread', (2.44 + j * .068, 0, -.25), .17, .02, m.brass, X_AXIS)
    pulse = []
    for i in range(120):
        t = i / 119
        x = .42 + 2.69 * t
        s = max(0, t - .18)
        z = .79 + 1.51 * (math.exp(-s / .14) - math.exp(-s / .022))
        pulse.append((x, 0, z))
    curve_track('Pulse', pulse, m.gold, .017)


def w06():
    m = studio((3, -10, 2.9), 10.5, (.12, 0, .13))
    box('Target section', (-.86, .66, 0), (1.72, 1.3, 2.46), m.frame, .028)
    for x in (-1.63, -.09):
        box('Edge', (x, .66, 0), (.032, 1.34, 2.49), m.edge, .007)
    root = (-1.42, -.057, .04)
    curve_track('Incident particle', [(-3.7, -.057, .04), root], m.gold, .023)
    rng = random.Random(6)

    def branch(p, slope, level=1):
        if level > 4:
            return
        length = 1.4 * .82 ** (level - 1)
        sphere('Vertex', p, .056 / level ** .38, m.hit)
        for sign in (-1, 1):
            a = slope + sign * rng.uniform(.11, .234)
            end = (p[0] + length, p[1] - rng.uniform(.02, .19), p[2] + length * a)
            if level % 2:
                dash(p, end, m.trace, 6, .013)
            else:
                curve_track('Charged secondary', [p, end], m.red if sign < 0 else m.trace, .014)
            branch(end, a, level + 1)

    branch(root, .062)


def chamber(m, x, n, z0=0):
    """A readout plane with a clear active area, rails and gold fingers."""
    box('Active area', (x, 0, z0), (.021, n, n), m.clear)
    for sign in (-1, 1):
        box('Rail', (x, sign * n / 2, z0), (.08, .062, n), m.edge, .009)
        box('Header', (x, 0, z0 + sign * n / 2), (.12, n + .098, .123), m.panel, .012)
    for k in range(9):
        box('Contact', (x, (k - 4) * n / 10, z0 + n / 2 + .058), (.104, .07, .045), m.brass, .006)


def windings(m, x=0, y=0, radius=1, axis=X_AXIS):
    for i in range(-4, 5):
        step = .069 * i
        centre = (x + step, y, 0) if axis == X_AXIS else (x, y + step, 0)
        torus('Winding', centre, radius, .036, m.copper, axis)
    for i in (-1, 1):
        step = .365 * i
        centre = (x + step, y, 0) if axis == X_AXIS else (x, y + step, 0)
        torus('Retainer', centre, radius, .062, m.edge, axis)


def w07():
    m = studio((3.7, -10, 2.3), 10.4)

    def track(x):
        # A circular arc through a transverse field, tangent to both straight legs.
        u = min(2.4, max(0, x + 1.2))
        z = -.45 + 8 - math.sqrt(64 - u * u)
        return (x, 0, z + max(0, x - 1.2) * 2.4 / math.sqrt(64 - 2.4 ** 2))

    curve_track('Bend', [track(i * .05) for i in range(-78, 79)], m.gold, .022)
    for x in (-3.1, -2.59, -2.08, 2.08, 2.59, 3.1):
        chamber(m, x, 1.8)
        sphere('Hit', track(x), .064, m.hit)
    box('Yoke', (0, 1.14, 0), (2.8, .49, 2.74), m.frame, .069)
    for z in (-1.28, 1.28):
        box('Bridge', (0, .145, z), (2.8, 1.63, .19), m.frame, .042)
        box('Lip', (0, -.68, z), (2.54, .069, .09), m.edge, .016)
    windings(m, y=.52, axis=Y_AXIS)
    cylinder('Pole', (0, .58, 0), .94, .73, m.frame, Y_AXIS)


def w08():
    m = studio((6, -10, 3.3), 10.1)
    rng = random.Random(8)
    for i in range(7):
        x = -3.1 + i * .496
        chamber(m, x, 1.96)
        for _ in range(4):
            sphere('Hit', (x, rng.uniform(-.82, .82), rng.uniform(-.82, .82)), .037, m.hit)
    for i in range(-2, 3):
        z = i * .26
        curve_track('Stream', [(0, -.55, z), (.56, -.55, z), (1.08, -.18, z * .79),
                               (1.69, -.18, z * .79)], m.gold if not i else m.trace, .014)
    cylinder('Core', (2.12, 0, 0), .86, 1.98, m.frame, verts=96)
    for i in range(-2, 3):
        z = i * .48
        cylinder('Platter', (2.12, 0, z), .99, .207, m.edge, verts=96)
        torus('Edge', (2.12, 0, z), .984, .022, m.brass)
    cylinder('Hub', (2.12, 0, 1.073), .42, .079, m.dark)
    cylinder('Bearing', (2.12, 0, 1.14), .225, .07, m.brass)


def w09():
    m = studio((-5.9, -10, 2.23), 9.4)
    for x in (-1.38, 1.38):
        windings(m, x, radius=1.15)
        box('Pedestal', (x, 0, -1.254), (.94, 1.6, .18), m.frame, .033)
        for y in (-.66, .66):
            box('Foot', (x, y, -1.129), (.78, .19, .25), m.edge, .028)
    cylinder('Target', (0, 0, 0), .53, .22, m.panel, X_AXIS)
    torus('Housing', (0, 0, 0), .56, .103, m.edge, X_AXIS)
    cylinder('Sample support', (0, 0, -.89), .061, .53, m.edge)
    box('Mount', (0, 0, -1.244), (.67, 1, .198), m.frame, .029)
    event = (-.13, 0, 0)
    curve_track('Beam', [(-3.61, 0, 0), event], m.gold, .023)
    sphere('Stop', event, .066, m.hit)
    curve_track('Decay positron', [event, (2.81, -.64, .81)], m.trace, .018)
    dash(event, (-.74, -.84, 1.39), m.faint)
    dash(event, (-.88, -.29, -1.23), m.faint)


def w10():
    m = studio((5, -10, 2.6), 9.44)
    # The horizontal coordinate represents phase evolution in time.
    curve_track('Precession axis', [(-3.2, 0, 0), (3.2, 0, 0)], m.faint, .014)
    bpy.ops.mesh.primitive_cone_add(radius1=.073, radius2=0, depth=.21,
                                   location=(3.25, 0, 0), rotation=X_AXIS)
    bpy.context.active_object.data.materials.append(m.trace)
    helix = []
    for i in range(241):
        phase = math.tau * i / 120 + math.pi / 12
        x = -2.8 + 5.6 * i / 240
        point = (x, math.cos(phase), math.sin(phase))
        helix.append(point)
        if i % 30 == 0:
            curve_track('Spin vector', [(x, 0, 0), point], m.gold, .016)
            sphere('Spin tip', point, .055, m.hit)
            torus('Plane of rotation', (x, 0, 0), 1, .006, m.faint, X_AXIS)
    curve_track('Spin phase', helix, m.trace, .024)
    for x in (-2.8, 2.8):
        torus('End ring', (x, 0, 0), 1.174, .063, m.edge, X_AXIS)
        torus('Inlay', (x, 0, 0), 1.24, .02, m.copper, X_AXIS)
        for k in range(24):
            a = k * math.tau / 24
            cylinder('Mark', (x + .064, 1.18 * math.cos(a), 1.18 * math.sin(a)),
                     .021 if k % 6 else .045, .016, m.brass, X_AXIS, 12)


def w11():
    m = studio((2, -10, 3.1), 10.65)
    box('Circuit board', (0, 0, 0), (6.8, .24, 3.1), m.frame, .07)
    pcb = mat_pbr('Solder mask', (.013, .091, .089), .39, .43)
    box('Solder mask', (0, -.129, 0), (6.7, .02, 3.0), pcb, .009)
    for sign in (-1, 1):
        for z in (-1.31, 1.31):
            x = 3.11 * sign
            torus('Pad', (x, -.147, z), .098, .024, m.brass, Y_AXIS)
            cylinder('Mount', (x, -.155, z), .073, .043, m.dark, Y_AXIS)
        for i in range(14):
            box('Connector', (3.34 * sign, -.156, (i - 6.5) * .15), (.155, .035, .084), m.brass, .006)
    # A single path through a binary decision tree leads to the fault.
    parent = []
    for depth in range(4):
        level = []
        count = 2 ** depth
        for index in range(count):
            x = (index - (count - 1) / 2) * 5.98 / count
            z = 1.09 - .73 * depth
            p = (x, -.166, z)
            active = index == (0, 1, 2, 5)[depth]
            material = m.gold if active else m.trace
            if depth:
                prev = parent[index // 2]
                via = [(prev[0], p[1], z + .48), (x, p[1], z + .48)]
                curve_track('Trace', [prev, *via, p], material, .022 if active else .012)
            level.append(p)
            cylinder('Pad', (x, -.18, z), .179, .065, m.dark, Y_AXIS)
            torus('Annulus', (x, -.215, z), .142, .021, m.brass, Y_AXIS)
            if active and depth == 3:
                material = m.red
                torus('Fault', (x, -.248, z), .214, .021, m.red, Y_AXIS)
            cylinder('Node', (x, -.236, z), .098, .045, material, Y_AXIS)
        parent = level


def relief(m):
    """Closed relief with a vertical section through the centre of the void."""
    summit = rock_mat('Terrain', (.065, .158, .118))
    strata = rock_mat('Rock section', (.109, .104, .086))
    nx, ny = 96, 36
    points, faces = [], []
    for j in range(ny + 1):
        y = 2.1 * j / ny
        for i in range(nx + 1):
            x = -3.36 + 6.72 * i / nx
            hill = math.exp(-((x - .31) ** 2 / 3.2 + (y - .48) ** 2 / 2.8))
            ridge = .06 * math.sin(5 * x - 2 * y) + .041 * math.cos(9 * y + 7 * x)
            z = -.79 + hill * (2.16 + ridge) + .022 * math.cos(23 * x + 12 * y)
            points.append((x, y, z))
            if j and i:
                k = len(points) - 1
                faces.append((k - nx - 2, k - nx - 1, k, k - 1))
    rim = list(range(nx)) + [j * (nx + 1) + nx for j in range(ny)]
    rim += list(range(len(points) - 1, len(points) - nx - 1, -1))
    rim += [j * (nx + 1) for j in range(ny, 0, -1)]
    floor = len(points)
    points.extend((points[k][0], points[k][1], -1.29) for k in rim)
    for i, k in enumerate(rim):
        j = (i + 1) % len(rim)
        faces.append((floor + i, floor + j, rim[j], k))
    faces.append(tuple(reversed(range(floor, len(points)))))
    mesh = bpy.data.meshes.new('Relief')
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(strata)
    mesh.materials.append(summit)
    for face in mesh.polygons[:nx * ny]:
        face.material_index = 1
    hill = bpy.data.objects.new('Section', mesh)
    bpy.context.collection.objects.link(hill)
    void = sphere('Void', (.41, 0, .24), .422, m.dark, 64)
    cut(hill, void)
    bpy.data.objects.remove(void, do_unlink=True)
    torus('Void rim', (.41, -.013, .24), .423, .013, m.trace, Y_AXIS)


def w12():
    m = studio((3.1, -10, 3.12), 10.35, (.18, 0, .079))
    relief(m)
    for z in (-1.11, -.87):
        plate(m, z, (-.56, -.56), (.83, .54), 5)
    for i in range(-3, 4):
        x = -.56 + .069 * i
        start = (x + .83 * i, -.06, 2.64)
        curve_track('Muon', [start, (x, -.56, -1.11)], m.gold if i == 3 else m.faint, .02 if i == 3 else .009)
        sphere('Hit', (x, -.56, -1.06), .035, m.hit)


SCENES = {fn.__name__: fn for fn in (
    primer, setup, w01, w02, w03, w04, w05, w06, w07, w08, w09, w10, w11, w12,
)}
for key in args[4:] or SCENES:
    SCENES[key]()
    render(str(out / f'{key}.png'))
