# Aperçu d'un ou plusieurs modèles, sans lumière cuite ni page : une image PNG par modèle, quatre points de vue, un repère d'un mètre.
#   blender.exe --background --factory-startup --python outils/blender/decor/apercu.py -- --module objets --objets etal,grue --sortie <dossier>
#   --destruction 0.9   l'état fabriqué ;   --taille 700   côté de chaque vue, en pixels ;   --zoom 1.6   plus près
# Le module a un dictionnaire OBJETS : nom → fonction(d) qui rend un Objet, ou à défaut une fonction de ce nom.
import bpy, importlib, json, math, os, sys
import numpy as np
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.dont_write_bytecode = True
from teintes import TEINTES, lineaire                           # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
option = lambda nom, defaut: type(defaut)(ARGS[ARGS.index(nom) + 1]) if nom in ARGS else defaut
D, N, ZOOM, SORTIE = option('--destruction', 0.9), option('--taille', 600), option('--zoom', 1.0), os.path.abspath(option('--sortie', '.'))
IMAGES = os.path.normpath(os.path.join(ICI, '..', '..', '..', 'src', 'objets', 'images'))
TABLE = json.load(open(os.path.join(IMAGES, 'couches.json'), encoding='utf8'))
bande = bpy.data.images.load(os.path.join(IMAGES, 'couches.webp'))
PX = np.empty(bande.size[0] * bande.size[1] * 4, np.float32)
bande.pixels.foreach_get(PX)
PX = PX.reshape(bande.size[1], bande.size[0], 4)[::-1]
T = TABLE['taille']
RANG = {c['nom']: i for i, c in enumerate(TABLE['couches'])}
matieres = {}


def matiere(mat, teinte):
    if (mat, teinte) in matieres:
        return matieres[mat, teinte]
    i = RANG[mat]
    im = bpy.data.images.new(mat + teinte, T, T, float_buffer=True)
    c = np.clip(PX[i * T:(i + 1) * T], 0, 1) ** 2.2
    if TEINTES[teinte]:
        c = c / np.array([*TABLE['moyennes'][mat], 1]) * np.array([*lineaire(TEINTES[teinte]), 1])
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(c[::-1].astype(np.float32).ravel())
    m = bpy.data.materials.new(mat + teinte)
    n, l = m.node_tree.nodes, m.node_tree.links
    t, uv, e, k = n.new('ShaderNodeTexImage'), n.new('ShaderNodeUVMap'), n.new('ShaderNodeVectorMath'), n.new('ShaderNodeVertexColor')
    t.image, uv.uv_map, e.operation, k.layer_name = im, 'UVMap', 'SCALE', 'Usure'
    e.inputs['Scale'].default_value = 1 / TABLE['couches'][i]['metres']
    x, s = n.new('ShaderNodeMix'), n.new('ShaderNodeSeparateColor')
    x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
    x.inputs['Factor'].default_value = 1
    r = n.new('ShaderNodeMapRange')
    r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = 0.45, 1.55
    l.new(uv.outputs[0], e.inputs[0]); l.new(e.outputs[0], t.inputs[0]); l.new(k.outputs[0], s.inputs[0]); l.new(s.outputs[2], r.inputs[0])
    l.new(t.outputs[0], x.inputs[6]); l.new(r.outputs[0], x.inputs[7]); l.new(x.outputs[2], n['Principled BSDF'].inputs['Base Color'])
    n['Principled BSDF'].inputs['Roughness'].default_value = 0.45 if mat in ('acier', 'verre', 'faience') else 0.85
    n['Principled BSDF'].inputs['Metallic'].default_value = 0.6 if mat == 'acier' else 0
    matieres[mat, teinte] = m
    return m


def poser(o):
    me = bpy.data.meshes.new(o.nom)
    P = [(p.x, -p.z, p.y) for t in o.tris for p in t[1]]
    me.from_pydata(P, [], np.arange(len(P)).reshape(-1, 3).tolist())
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([t[2] for t in o.tris], np.float32).ravel())
    a = me.color_attributes.new('Usure', 'FLOAT_COLOR', 'CORNER')
    a.data.foreach_set('color', np.array([(*c, 1) for t in o.tris for c in t[6]], np.float32).ravel())
    cles = sorted({(t[3], t[4]) for t in o.tris})
    for c in cles:
        me.materials.append(matiere(*c))
    me.polygons.foreach_set('material_index', np.array([cles.index((t[3], t[4])) for t in o.tris], np.int32))
    ob = bpy.data.objects.new(o.nom, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob, np.array(P)


def principal():
    s = bpy.context.scene
    for o in list(s.objects):
        bpy.data.objects.remove(o)
    s.render.engine, s.cycles.samples, s.cycles.use_denoising = 'CYCLES', 24, True
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'OPTIX'
        prefs.refresh_devices()
        for a in prefs.devices:
            a.use = a.type == 'OPTIX'
        s.cycles.device = 'GPU'
    except TypeError:
        pass
    s.view_settings.view_transform = 'Standard'
    s.render.resolution_x = s.render.resolution_y = N
    f = s.world.node_tree.nodes['Background']
    f.inputs[0].default_value, f.inputs[1].default_value = (0.72, 0.80, 0.74, 1), 0.8
    l = bpy.data.objects.new('soleil', bpy.data.lights.new('soleil', 'SUN'))
    l.data.energy, l.data.angle = 2.2, 0.15
    l.rotation_euler = (math.radians(50), 0, math.radians(35))
    s.collection.objects.link(l)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.lens, cam.data.clip_start = 50, 0.01
    module = importlib.import_module(option('--module', 'objets'))
    tous = getattr(module, 'OBJETS', {})
    for nom in (option('--objets', '').split(',') if '--objets' in ARGS else list(tous)):
        o = (tous.get(nom) or getattr(module, nom.replace('-', '_')))(D)
        ob, P = poser(o)
        bas, haut = P.min(0), P.max(0)
        c, r = Vector((bas + haut) / 2), float(np.linalg.norm(haut - bas)) / 2
        print('%-20s %6d triangles, %6d chartes, boite jeu x %.2f..%.2f  y %.2f..%.2f  z %.2f..%.2f, volumes %s' % (
            nom, len(o.tris), o.chartes, bas[0], haut[0], bas[2], haut[2], -haut[1], -bas[1], o.volumes), flush=True)
        vues = []
        for k, (az, el) in enumerate(((-25, 12), (40, 28), (90, 6), (200, 22))):
            a, e = math.radians(az), math.radians(el)
            d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
            cam.location = c + d * r * 2.9 / ZOOM
            cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
            chemin = os.path.join(SORTIE, '_vue%d_%d.png' % (os.getpid(), k))
            s.render.filepath = chemin
            bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(chemin)
            q = np.empty(N * N * 4, np.float32)
            im.pixels.foreach_get(q)
            vues.append(q.reshape(N, N, 4))
            bpy.data.images.remove(im)
            os.remove(chemin)
        planche = np.concatenate([np.concatenate(vues[2:], 1), np.concatenate(vues[:2], 1)], 0)
        im = bpy.data.images.new('planche', 2 * N, 2 * N)
        im.pixels.foreach_set(planche.ravel())
        im.filepath_raw, im.file_format = os.path.join(SORTIE, nom + '.png'), 'PNG'
        im.save()
        bpy.data.objects.remove(ob)


os.makedirs(SORTIE, exist_ok=True)
principal()
