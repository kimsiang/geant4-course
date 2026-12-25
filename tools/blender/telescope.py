"""Produce the course's illustrative four-station cosmic muon telescope.

From the repository root, Blender 4.3 and ImageMagick:
    blender -b -t 6 -P tools/blender/telescope.py -- 1680 12
    magick media/brand/telescope.webp -resize 840x700 -quality 87 media/brand/telescope-840.webp

The GLB shares the same world-space geometry as the Cycles poster. For a quick
framing check pass 720 4 instead. No imported meshes, fonts or external textures.
"""
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import mat_pbr, mat_emit, reset

size, samples = map(int, sys.argv[sys.argv.index('--') + 1:])
dest = Path(__file__).resolve().parents[2] / 'media/brand'
scene = reset((size, round(size * 5 / 6)), samples)
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = False
scene.cycles.transparent_max_bounces = 24
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.035
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 94
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)

# Dimensions are illustrative. The axes of the readout strips alternate by layer.
levels = (-1.68, -0.72, 0.72, 1.68)
frame = mat_pbr('Carbon finish', (.025, .047, .092), .29, .86)
steel = mat_pbr('Titanium', (.22, .30, .44), .27, .86)
silver = mat_pbr('Machined bevel', (.57, .67, .8), .23, .93)
board = mat_pbr('Readout board', (.008, .065, .072), .34, .6)
dark = mat_pbr('Recess', (.004, .007, .013), .47, .12)
brass = mat_pbr('Contacts', (.95, .399, .095), .26, .86)
teal = (.014, .85, .87)
edge = mat_pbr('Light guide', (.003, .21, .33), .18, .4, emit=teal, emit_s=2.3)
trace = mat_pbr('Fibre', (.01, .12, .23), .25, .42, emit=(.008, .5, .8), emit_s=.87)
scint = mat_pbr('Scintillator', (.002, .083, .17), .23, .45, emit=(.002, .094, .16), emit_s=.28)
gold = mat_pbr('Channel', (.78, .21, .02), .18, .56, emit=(1, .25, .023), emit_s=1.7)

# Mesh batches keep the viewer's draw calls down. One mesh per finish per plane.
class Parts:
    def __init__(self):
        self.batches = {}

    def prism(self, mat, loc, outline, depth, bevel=0):
        points, faces = self.batches.setdefault((mat, bevel), ([], []))
        x, y, z = loc
        i, n = len(points), len(outline)
        for h in (-depth / 2, depth / 2):
            points.extend((x + a, y + b, z + h) for a, b in outline)
        faces.append(tuple(range(i, i + n))[::-1])
        faces.append(tuple(range(i + n, i + 2 * n)))
        for a in range(n):
            b = (a + 1) % n
            faces.append((i + a, i + b, i + b + n, i + a + n))

    def box(self, mat, x, y, z, width, length, depth, bevel=0):
        a, b = width / 2, length / 2
        self.prism(mat, (x, y, z), [(-a, -b), (a, -b), (a, b), (-a, b)], depth, bevel)

    def disk(self, mat, x, y, z, radius, height, sides=12):
        ang = [i * math.tau / sides for i in range(sides)]
        self.prism(mat, (x, y, z), [(radius * math.cos(a), radius * math.sin(a)) for a in ang], height)

    def make(self, group):
        for (mat, bevel), (points, faces) in self.batches.items():
            mesh = bpy.data.meshes.new(mat.name)
            mesh.from_pydata(points, [], faces)
            mesh.materials.append(mat)
            obj = bpy.data.objects.new(mat.name, mesh)
            scene.collection.objects.link(obj)
            obj.parent = group
            if bevel:
                mod = obj.modifiers.new('Milled edges', 'BEVEL')
                mod.width = bevel
                mod.segments = 2
                mod.harden_normals = True
                obj.modifiers.new('Flat panels', 'WEIGHTED_NORMAL')


def station(p, even):
    # Outer ring and optical couplers, with an open aperture through the middle.
    for sign in (-1, 1):
        x, y = sign * 2.32, sign * 1.66
        p.box(frame, 0, y, 0, 4.8, .22, .19, .029)
        p.box(steel, x, 0, 0, .16, 3.15, .19, .022)
        p.box(silver, 0, sign * 1.747, .074, 4.65, .046, .028, .008)
        p.box(steel, 0, sign * 1.75, -.076, 4.65, .05, .029, .006)
        p.box(edge, 0, sign * 1.55, .039, 4.43, .019, .045)
        p.box(edge, sign * 2.233, 0, .039, .026, 3.11, .045)
        p.box(dark, 0, sign * 1.77, 0, 4.52, .01, .083)
        p.box(board, x, 0, .105, .153, 2.78, .028)
        p.box(brass, sign * 2.38, 0, .125, .012, 2.78, .012)
        for n in range(32):
            xx = (n - 15.5) * .136
            p.box(edge if n % 8 == 0 else trace, xx, sign * 1.779, 0, .10, .012, .028)
            p.box(steel, xx, sign * 1.64, .098, .085, .114, .009)
            p.box(dark, xx, sign * 1.64, .104, .054, .084, .009)
        for n in range(24):
            yy = (n - 11.5) * .112
            p.box(dark, x, yy, .135, .091, .066, .032)
            p.box(brass, sign * 2.28, yy, .133, .061, .026, .012)
        # The two connector banks are spaced to leave the corner fasteners exposed.
        for y0 in (-.85, .85):
            p.box(frame, sign * 2.494, y0, -.006, .22, .75, .188, .018)
            p.box(steel, sign * 2.55, y0, .085, .12, .71, .025, .005)
            p.box(dark, sign * 2.607, y0, -.006, .014, .64, .124)
            for j in range(12):
                p.box(brass, sign * 2.619, y0 + (j - 5.5) * .048, -.006, .03, .023, .074)
        p.box(frame, sign * 2.46, 0, 0, .154, .59, .183, .012)
        p.box(gold, sign * 2.54, 0, 0, .008, .38, .022)
        for side in (-1, 1):
            xx, yy = sign * 2.29, side * 1.618
            p.box(steel, xx, yy, 0, .42, .41, .246, .046)
            p.box(frame, xx, yy, .13, .30, .29, .024, .009)
            p.disk(silver, xx, yy, .152, .101, .028, 20)
            p.disk(dark, xx, yy, .168, .066, .009, 16)
            p.disk(brass, xx, yy, .18, .047, .026, 6)
            p.disk(dark, xx, yy, .196, .024, .008, 6)
            p.box(brass, xx, side * 1.825, 0, .18, .009, .078)
            # Short index marks along the rails.
            for n in range(3):
                p.box(gold, sign * (1.94 - n * .06), side * 1.788, 0, .026, .026, .092)

    count = 24 if even else 18
    pitch = (4.45 if even else 3.09) / count
    for i in range(count):
        offset = (i - count / 2 + .5) * pitch
        def strip(mat, width, h, depth, delta=0, bevel=0):
            if even:
                p.box(mat, offset + delta, 0, h, width, 3.09, depth, bevel)
            else:
                p.box(mat, 0, offset + delta, h, 4.45, width, depth, bevel)
        strip(scint, pitch - .006, 0, .106, bevel=.008)
        strip(trace, .007, .054, .003, .5 * pitch - .005)
        if i % 6 == 0:
            strip(edge, .009, -.022, .01)


for index, z in enumerate(levels):
    group = bpy.data.objects.new(f'P{index}', None)
    group.location.z = z
    scene.collection.objects.link(group)
    if index < 2:
        parts = Parts()
        station(parts, index == 1)
        parts.make(group)
    else:
        for source in bpy.data.objects[f'P{index - 2}'].children:
            instance = source.copy()
            instance.parent = group
            scene.collection.objects.link(instance)

# Apply once to each shared mesh, so the glTF writer can reuse indexed geometry.
for source in scene.objects:
    if source.type == 'MESH' and source.modifiers:
        evaluated = source.evaluated_get(bpy.context.evaluated_depsgraph_get())
        data = bpy.data.meshes.new_from_object(evaluated)
        for instance in scene.objects:
            if instance.data is source.data and instance != source:
                instance.modifiers.clear()
                instance.data = data
        source.modifiers.clear()
        source.data = data

# A web material is cheaper than modelling repeated refraction at glancing angles.
scint.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .54
scint.surface_render_method = 'BLENDED'
bpy.ops.export_scene.gltf(filepath=str(dest / 'telescope.glb'), export_format='GLB',
                          export_cameras=False, export_lights=False)

scint.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 1
nt = scint.node_tree
mix = nt.nodes.new('ShaderNodeMixShader')
mix.inputs[0].default_value = .73
nt.links.new(nt.nodes['Principled BSDF'].outputs[0], mix.inputs[1])
nt.links.new(nt.nodes.new('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[2])
nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])


def softbox(location, color, power, width, height):
    data = bpy.data.lights.new('Softbox', 'AREA')
    data.shape = 'RECTANGLE'
    data.size, data.size_y, data.energy = width, height, power
    data.color = color
    lamp = bpy.data.objects.new('Softbox', data)
    scene.collection.objects.link(lamp)
    lamp.location = location
    lamp.rotation_euler = (-Vector(location)).to_track_quat('-Z', 'Y').to_euler()


# Broad neutral softboxes resolve the machined edges. A warm side light
# picks out the contacts independently of the muon and readout channels.
softbox((2, -4, 6), (1, .96, .87), 570, 5.5, 1.4)
softbox((-5, -2, 2.2), (.54, .8, .82), 660, 2, 5)
softbox((2, 5, 2), (.70, .88, .95), 680, 3, 2)
softbox((-1, 2, -4), (.38, .62, .68), 340, 4, 4)
softbox((5, -1, .5), (1, .69, .40), 340, .7, 5)
softbox((0, -7, 0), (1, .85, .66), 150, 3, 3)

bpy.ops.object.camera_add(location=(7, -10, 4.5))
cam = scene.camera = bpy.context.object
cam.rotation_euler = (-cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.rotation_euler.rotate_axis('Z', math.radians(6))
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 7.65
bpy.context.view_layer.update()


def trajectory(z):
    return (.38 * z, -.07 * z, z)


def coordinate(point):
    c = world_to_camera_view(scene, cam, Vector(point))
    return round(c.x, 5), round(1 - c.y, 5)


# The same projected ray is used for the animated hit positions.
beam = mat_emit('Muon', (1, .21, .014), 12)
core = mat_emit('Ionisation', (1, .47, .045), 68)
for index, z in enumerate(levels):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=.068, location=trajectory(z))
    bpy.context.object.data.materials.append(core)
    # Reproduce the projected strips in assets/telescope.js after a geometry change.
    x, y, _ = trajectory(z)
    row = [coordinate(trajectory(z))[1]]
    for side in (1, -1):
        tip = (x, side * 1.545, z) if index % 2 else (side * 2.225, y, z)
        u, v = coordinate(tip)
        row.extend([round((u - .5) * 1.2, 5), round(.5 - v, 5)])
    print('Strip', index, row)
direction = Vector(trajectory(1))
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.012, depth=14)
bpy.context.object.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
bpy.context.object.data.materials.append(beam)
scene.use_nodes = True
tree = scene.node_tree
tree.nodes.clear()
source = tree.nodes.new('CompositorNodeRLayers')
glare = tree.nodes.new('CompositorNodeGlare')
glare.glare_type = 'FOG_GLOW'
glare.quality = 'HIGH'
glare.threshold = 3.8
glare.mix = -.62
glare.size = 8 if size > 1000 else 7
tree.links.new(source.outputs['Image'], glare.inputs['Image'])
tree.links.new(glare.outputs['Image'], tree.nodes.new('CompositorNodeComposite').inputs['Image'])
scene.render.filepath = str(dest / 'telescope.webp')
bpy.ops.render.render(write_still=True)
