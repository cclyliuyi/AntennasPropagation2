"""Bake transparent overview views from the same geometry used in the inspector."""
import bpy
import sys
from math import radians
from mathutils import Vector, Quaternion
from pathlib import Path

source, target = map(Path, sys.argv[-2:])
# Blender coordinates after glTF import: X forward, Z up.
views = {
    'truck': (7, -13, 5, 0), 'ship': (7, 14, 5, 0),
    'weather': (7, -11, 4, 0), 'coast': (5, -15, 4, 0),
    'plane': (6, 14, 4, 11), 'survey': (7, -13, 4, -12),
    'relay': (6, -14, 7, 16), 'sar': (6, -15, 6, -15),
    'meteo': (8, -12, 5, 4),
}
for path in source.glob('*.glb'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    world = bpy.data.worlds.new("Skylight")
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.56, 0.72, 1.0, 1)
    bg.inputs['Strength'].default_value = 0.83
    scene = bpy.context.scene
    scene.world = world
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 94
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.2
    bpy.ops.object.light_add(type='SUN', location=(6, -4, 8))
    sun = bpy.context.object
    sun.data.energy = 4.2
    sun.data.angle = radians(6)
    sun.data.color = (1, 0.88, 0.72)
    sun.rotation_euler = sun.location.to_track_quat('Z', 'Y').to_euler()
    x, y, z, roll = views[path.stem]
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    scene.camera = camera
    camera.data.type = 'ORTHO'
    rot = Vector((x,y,z)).to_track_quat('Z','Y') @ Quaternion((0,0,1),radians(roll))
    camera.rotation_euler = rot.to_euler()
    projected = [rot.inverted() @ (obj.matrix_world @ v.co)
                 for obj in scene.objects if obj.type == 'MESH' for v in obj.data.vertices]
    a,b = [(min(v[i] for v in projected), max(v[i] for v in projected)) for i in (0,1)]
    w,h = a[1]-a[0], b[1]-b[0]
    camera.location = rot @ Vector((sum(a)/2, sum(b)/2, 32))
    camera.data.ortho_scale = max(w,h)*1.06
    scene.render.resolution_x = round(w/max(w,h)*580)
    scene.render.resolution_y = round(h/max(w,h)*580)
    scene.render.filepath = str(target / (path.stem + '.webp'))
    bpy.ops.render.render(write_still=True)

