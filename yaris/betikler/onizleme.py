"""Uretilen .glb parcalarini pist.json konumlarina dizip iki onizleme render'i alir."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

KOK = Path(__file__).resolve().parent.parent
PIST = KOK / "parcalar" / "pist"
pist = json.loads((PIST / "pist.json").read_text())

bpy.ops.wm.read_factory_settings(use_empty=True)
sahne = bpy.context.scene
nesneler = []
for p in pist["parcalar"]:
    bpy.ops.import_scene.gltf(filepath=str(PIST / f"{p['dosya']}.glb"))
    n = bpy.context.selected_objects[0]
    n.location = p["konum_blender"]
    nesneler.append(n)

sahne.render.engine = "CYCLES"
sahne.cycles.samples = 24
sahne.view_settings.view_transform = "Standard"
sahne.world = bpy.data.worlds.new("gok")
sahne.world.use_nodes = True
arka = sahne.world.node_tree.nodes["Background"]
arka.inputs["Color"].default_value = (0.55, 0.65, 0.8, 1)
gunes = bpy.data.objects.new("gunes", bpy.data.lights.new("gunes", "SUN"))
gunes.data.energy = 3
gunes.rotation_euler = (math.radians(40), 0, math.radians(30))
sahne.collection.objects.link(gunes)
kam = bpy.data.objects.new("kamera", bpy.data.cameras.new("kamera"))
kam.data.clip_end = 100000
sahne.collection.objects.link(kam)
sahne.camera = kam


def cek(ad, en, boy):
    sahne.render.resolution_x, sahne.render.resolution_y = en, boy
    sahne.render.filepath = str(KOK / "onizleme" / ad)
    bpy.ops.render.render(write_still=True)


def kutu(secim):
    k = [n.matrix_world @ Vector(c) for n in secim for c in n.bound_box]
    return Vector(map(min, zip(*k))), Vector(map(max, zip(*k)))


# 1) Kus bakisi: parcalar sirayla farkli renkte (yalnizca bu goruntude)
bpy.context.view_layer.update()
alt, ust = kutu(nesneler)
orta = (alt + ust) / 2
asil = [n.hide_render for n in nesneler]
egriler = []
renkler = [(0.9, 0.25, 0.1, 1), (0.95, 0.75, 0.1, 1), (0.1, 0.6, 0.9, 1)]
for k, n in enumerate(nesneler):
    n.hide_render = True
    m = bpy.data.materials.new(f"r{k}")
    m.use_nodes = True
    em = m.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = renkler[k % 3]
    m.node_tree.links.new(em.outputs[0], m.node_tree.nodes["Material Output"].inputs[0])
    kopya = n.copy()
    kopya.data = n.data.copy()
    kopya.hide_render = False
    kopya.data.materials.clear()
    kopya.data.materials.append(m)
    for yuz in kopya.data.polygons:
        yuz.material_index = 0
    sahne.collection.objects.link(kopya)
    egriler.append(kopya)
kam.data.type = "ORTHO"
kam.data.ortho_scale = max(ust.x - alt.x, ust.y - alt.y) * 1.08
kam.location = (orta.x, orta.y, ust.z + 5000)
kam.rotation_euler = (0, 0, 0)
arka.inputs["Color"].default_value = (0.02, 0.03, 0.04, 1)
cek("kus-bakisi.png", 1600, 1200)

# 2) Karussell, yakin plan
for n in egriler:
    bpy.data.objects.remove(n)
for n, h in zip(nesneler, asil):
    n.hide_render = h
arka.inputs["Color"].default_value = (0.55, 0.65, 0.8, 1)
kare = next(n for n, p in zip(nesneler, pist["parcalar"]) if p["ad"] == "Caracciola-Karussell")
beton = [kare.matrix_world @ kare.data.vertices[v].co
         for y in kare.data.polygons if kare.data.materials[y.material_index].name.startswith("beton")
         for v in y.vertices]
hedef = sum(beton, Vector()) / len(beton)
giris = min(beton, key=lambda v: (v - (kare.matrix_world @ kare.data.vertices[0].co)).length)
yon = (giris - hedef).normalized()
kam.data.type = "PERSP"
kam.data.lens = 35
kam.location = hedef + yon * 75 + Vector((0, 0, 32))
kam.rotation_euler = (hedef - kam.location).to_track_quat("-Z", "Y").to_euler()
cek("karusel.png", 1600, 900)
