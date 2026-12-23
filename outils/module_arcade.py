# Module d'arcade : produit src/jeu/arcade.glb depuis la description src/partie/module-arcade.json,
# la même que lit la partie pour ses pavés de collision. Origine au sol, au centre ; façade ouverte vers +z.
# Relancer, sans interface :
#   blender --background --factory-startup --python-exit-code 1 --python outils/module_arcade.py
# Export glTF : https://docs.blender.org/manual/en/5.3/addons/import_export/scene_gltf2.html
import json
import pathlib
import bpy

racine = pathlib.Path(__file__).resolve().parent.parent
description = json.loads((racine / "src/partie/module-arcade.json").read_text(encoding="utf-8"))
sortie = racine / "src/jeu/arcade.glb"

bpy.ops.wm.read_factory_settings(use_empty=True)
blocs = []
for b in description["blocs"]:
    (cx, cy, cz), (tx, ty, tz) = b["centre"], b["taille"]
    # La description est en repère du jeu (y vers le haut, z vers le sud) ; Blender a z vers le haut.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, -cz, cy))
    o = bpy.context.active_object
    o.name = b["nom"]
    o.scale = (tx, tz, ty)
    blocs.append(o)

bpy.ops.object.select_all(action="DESELECT")
for o in blocs:
    o.select_set(True)
bpy.context.view_layer.objects.active = blocs[0]
bpy.ops.object.join()
module = bpy.context.active_object
module.name = description["nom"]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bpy.ops.export_scene.gltf(filepath=str(sortie), export_format="GLB", use_selection=True, export_yup=True, export_apply=True)
x, y, z = (round(v, 3) for v in module.dimensions)
print(f"module exporté : {sortie.name}, largeur {x} m, profondeur {y} m, hauteur {z} m")
