# Fabrique le lot d'objets du décor pour une destruction donnée : modèles, volumes simples, lumière précalculée. Blender 5.3.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/decor/fabriquer.py -- --etat moyen
#   --etat peu|moyen|beaucoup   un des trois états préparés (0,12 ; 0,5 ; 0,9)
#   --destruction 0.7           une autre valeur, sous le même nom d'état
#   --sans-lumiere              géométrie seule, sans recuire l'image de lumière (quelques secondes)
#   --lumiere 2048 --passes 128 finesse de l'image de lumière
# matieres.py doit avoir tourné avant (il écrit couches.json). usure, teinte et obscurité ne demandent pas de relancer : la page les règle.
#
# Produit dans src/objets/modeles/ : objets-<etat>.glb (chaque objet une seule fois, sous son nom), lumiere-<etat>.webp (image de
# lumière de la maquette) et pose-<etat>.json (où chaque objet est posé, son rectangle dans l'image de lumière, ses volumes simples).
import bpy, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Vector

T0 = time.time()
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.dont_write_bytecode = True
import objets as O                                              # noqa: E402
from kit import bruit, deplier, ranger                          # noqa: E402

RACINE = os.path.normpath(os.path.join(ICI, '..', '..', '..', 'src', 'objets'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
option = lambda nom, defaut: type(defaut)(ARGS[ARGS.index(nom) + 1]) if nom in ARGS else defaut
ETATS = {'peu': 0.12, 'moyen': 0.5, 'beaucoup': 0.9}
ETAT = option('--etat', 'moyen')
D = option('--destruction', ETATS.get(ETAT, 0.5))
TAILLE, PASSES = option('--lumiere', 2048), option('--passes', 128)
SORTIE = option('--sortie', os.path.join(RACINE, 'modeles'))
MATIERES = json.load(open(os.path.join(RACINE, 'images', 'couches.json'), encoding='utf8'))
RANGS = {c['nom']: i for i, c in enumerate(MATIERES['couches'])}
# Les teintes, tirées de la planche du porteur (docs/DIRECTION_E3.html, partie 02). None : la matière garde sa couleur.
TEINTES = {
    'brut': None, 'ivoire': '#D0D0B8', 'jade': '#587A6B', 'ocre': '#B79E74', 'charbon': '#39433F', 'rouille': '#7D4A36', 'acier': '#8E9693',
    'brun': '#6B5A47', 'vert': None, 'herbe': '#7F8A4C', 'orange': '#E2671F', 'corde': '#C9B383', 'neuf': '#D9BF86', 'pourri': '#6E6A52',
    # Ce que montrent les photos de Canton (docs/recherche/objets-epoque-canton.md) : enduit de ciment, bois laqué brun-rouge, bambou, terre vernissée, verres.
    'ciment': '#9BA39B', 'laque': '#6B3B2E', 'bambou': '#9A8A5C', 'bambou-vif': '#7F9450', 'terre': '#7A5638', 'argile': '#7F604C',
    'verre-bleu': '#41626F', 'verre-vert': '#4C6E56', 'verre-jaune': '#8F7D48', 'verre-rouge': '#6E382F',
}
NOMS_TEINTES = list(TEINTES)
# Le ciel couvert, un soleil voilé du sud-est assez bas pour entrer sous l'arcade ; tout est baissé pour ne pas saturer l'image.
CIEL, SOLEIL, EXPOSITION = ((0.72, 0.80, 0.74), 1.0), ((1.0, 0.95, 0.82), 1.5), 0.62


def lineaire(h):
    c = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(c(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))


# --- La maquette : (objet, x, z, cap en degrés, échelle). Le nord (-z) est au canal, l'est (+x) au port ---------------------------
# Les zones où la verdure prend le dessus : (x, z, rayon). Le bord du canal en est une à lui seul (la page le sait). Ailleurs, presque rien ne pousse.
ZONES = [(8.6, 4.4, 4.2), (6.5, 9.5, 1.7), (-4.8, 4.4, 2.0), (3.6, 4.6, 1.5)]      # la brèche et le plafond crevé, ouverts au jour ; les jarres et les descentes d'eau


def pose():
    p = [
        # La façade regarde le quai (cap 180 : sa face +z se tourne vers -z). Ses pignons ferment les deux bouts ; l'est est ouvert.
        ('travee-planches', -6, 5, 180), ('travee-porte', -2, 5, 180), ('travee-planches', 2, 5, 180), ('travee-ouverte', 6, 5, 180),
        ('pilier', -8, 5, 180), ('auvent', 2, 5, 180), ('enseigne', -4, 5, 180), ('enseigne', 4, 5, 180),
        ('passerelle', -9.25, 5.6, 0), ('passerelle', -11.25, 5.6, 0),
        ('gravats', 9.6, 5.2, 12), ('figuier', 8, 5, 180), ('jarres', -5.1, 4.2, 180),
        ('etal', -1.6, 0.4, 180), ('caisses', 7.0, -4.2, 0), ('grue', -7, -5.6, 0), ('cable', -7, -5.6, 0), ('panier', -7, -7.1, 0),
        ('cuisine', 4.0, 1.6, 200), ('cyclo', -7.4, 1.7, 28),
        ('borne', -2, -7.45, 0), ('borne', 7, -7.45, 60), ('borne', -11, -7.45, 130),
        ('poteau', 11.2, 2.4, 0), ('poteau', -10.8, 1.4, 0), ('fils', 11.2 - 22, 1.4, 0),
        # La verdure : le bord de l'eau et la brèche.
        ('bambou', 10.6, -6.3, 0), ('bambou', -11.2, -5.6, 120, 0.8), ('bambou', 10.7, 5.0, 210, 0.75),
        ('arbuste', 3.6, -7.2, 0, 1.25), ('arbuste', -9.3, -6.9, 200, 1.1), ('arbuste', 9.0, 2.0, 310, 1.1), ('arbuste', -4.3, -7.3, 140, 0.8), ('arbuste', 11.2, -3.2, 250, 0.9), ('arbuste', 7.4, 3.2, 60, 0.6),
        ('liane', -10.0, -8, 180), ('liane', -3.6, -8, 180), ('liane', 0.6, -8, 180), ('liane', 4.4, -8, 180), ('liane', 9.6, -8, 180),
    ]
    for i in range(6):
        for j in range(4):
            p.append((('dalles-a', 'dalles-b')[int(bruit('sol', i, j) * 2)], -10 + 4 * i, -6 + 4 * j, 0))
        p.append(('bord', -10 + 4 * i, -8, 180))
    # Herbes et fougères, serrées au bord de l'eau et dans les zones, avec des rayons ; un seul brin sec ici ou là ailleurs.
    lieux = [(-9.6 + 1.55 * k, -7.2 + 0.5 * bruit('lb', k), 0.5) for k in range(14) if abs(-9.6 + 1.55 * k + 7) > 0.9]
    lieux += [(8.4, 4.2, .7), (7.2, 4.0, .6), (9.0, 3.0, .8), (10.2, 3.4, .7), (6.9, 7.0, .4), (10.9, 6.4, .7), (8.0, 2.2, .7), (-4.4, 4.6, .4), (-5.9, 4.4, .4), (3.6, 4.5, .35), (6.9, 9.2, .5), (6.0, 9.6, .4), (-7.7, -4.8, .3), (-6.2, -4.9, .3)]
    for k, (x, z, r) in enumerate(lieux):
        for m in range(2 + int(3 * bruit('nb', k))):
            a = 6.28 * bruit('ha', k, m)
            quoi = 'fougere' if bruit('hq', k, m) < 0.45 else 'herbe'
            p.append((quoi, round(x + r * bruit('hr', k, m) * math.cos(a), 2), round(z + r * bruit('hr', k, m) * math.sin(a), 2), int(360 * bruit('hc', k, m)), round(0.65 + 0.6 * bruit('he', k, m), 2)))
    return [(*q, 1.0)[:5] for q in p]


FABRIQUES = {
    'travee-planches': lambda: O.travee('travee-planches', D, 'planches'), 'travee-porte': lambda: O.travee('travee-porte', D, 'porte'),
    'travee-ouverte': lambda: O.travee('travee-ouverte', D, 'ouverte', gauche=True),
    'pilier': lambda: O.pilier(D), 'auvent': lambda: O.auvent(D), 'enseigne': lambda: O.enseigne(D), 'passerelle': lambda: O.passerelle(D), 'etal': lambda: O.etal(D),
    'caisses': lambda: O.caisses(D), 'jarres': lambda: O.jarres(D), 'cuisine': lambda: O.cuisine(D), 'cyclo': lambda: O.cyclo(D),
    'borne': lambda: O.borne(D), 'grue': lambda: O.grue(D), 'cable': lambda: O.cable(D), 'panier': lambda: O.panier(D),
    'poteau': lambda: O.poteau(D), 'fils': lambda: O.fils(D, 22.0, 1.0), 'gravats': lambda: O.gravats(D), 'figuier': lambda: O.figuier(D),
    'arbuste': lambda: O.arbuste(D), 'bambou': lambda: O.bambou(D), 'liane': lambda: O.liane(D),
    'herbe': lambda: O.herbe(D), 'fougere': lambda: O.fougere(D), 'dalles-a': lambda: O.dalles('dalles-a', D, 1), 'dalles-b': lambda: O.dalles('dalles-b', D, 2),
    'bord': lambda: O.bord(D),
}
BLENDER = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))            # (x, y, z) du jeu → (x, -z, y) de Blender


def tableaux(o):
    """Un objet en tableaux : positions (jeu), uv, rang de matière et teinte, couleur."""
    n = len(o.tris)
    P = np.array([[tuple(p) for p in t[1]] for t in o.tris], np.float32).reshape(-1, 3)
    uv = np.array([t[2] for t in o.tris], np.float32).reshape(-1, 2)
    m = np.array([[(RANGS[t[3]], NOMS_TEINTES.index(t[4]) + 0.98 * min(1, max(0, s))) for s in t[5]] for t in o.tris], np.float32).reshape(-1, 2)
    c = np.array([t[6] for t in o.tris], np.float32).reshape(-1, 3)
    assert np.isfinite(P).all() and n
    return P, uv, m, c


def maillage(nom, P, couches, couleur=None, couleurs_faces=None):
    """Triangles séparés → maillage Blender, couches d'uv dans l'ordre donné (v vers le haut : l'export le retourne)."""
    me = bpy.data.meshes.new(nom)
    n = len(P)
    me.from_pydata((P @ np.array(BLENDER.transposed())).tolist(), [], np.arange(n).reshape(-1, 3).tolist())
    for k, v in couches.items():
        me.uv_layers.new(name=k).data.foreach_set('uv', v.ravel())
    if couleur is not None:
        a = me.color_attributes.new('Usure', 'BYTE_COLOR', 'CORNER')
        a.data.foreach_set('color', np.concatenate([couleur, np.ones((n, 1), np.float32)], 1).ravel())
        me.color_attributes.render_color_index = 0
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def matiere_de_cuisson(nom, c, image):
    m = bpy.data.materials.new(nom)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[min(0.8, float(v)) for v in c], 1)
    b.inputs['Roughness'].default_value = 1.0
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = image
    m.node_tree.nodes.active = t
    return m


def cuire(scene, instances, objets, rects):
    """Toute la maquette en un seul maillage, une seule cuisson : lumière du ciel et du soleil, rebonds compris, sans la couleur des matières."""
    P, L, M = [], [], []
    for (nom, x, z, cap, e), (rx, ry) in zip(instances, rects):
        o = objets[nom]
        a = math.radians(cap)
        R = np.array(((math.cos(a), 0, math.sin(a)), (0, 1, 0), (-math.sin(a), 0, math.cos(a))), np.float32) * e
        P.append(o['P'] @ R.T + np.array((x, 0, z), np.float32))
        L.append((o['lum'] + (rx, ry)) / TAILLE)
        M.append(o['m'][::3])
    P, L, M = np.concatenate(P), np.concatenate(L).astype(np.float32), np.concatenate(M)
    image = bpy.data.images.new('lumiere', TAILLE, TAILLE, alpha=False, float_buffer=True)
    ob = maillage('maquette', P, {'UVLumiere': L})
    paires, rang = np.unique(np.stack([M[:, 0], np.floor(M[:, 1] + 0.01)], 1), axis=0, return_inverse=True)
    noms = list(RANGS)
    for a, b in paires:
        mat, h = MATIERES['moyennes'][noms[int(a)]], TEINTES[NOMS_TEINTES[int(b)]]
        ob.data.materials.append(matiere_de_cuisson('%s.%d' % (noms[int(a)], b), lineaire(h) if h else mat, image))
    ob.data.polygons.foreach_set('material_index', rang.ravel().astype(np.int32))
    # Autour : l'eau et le sol au loin renvoient un peu de lumière, sans être dans l'image.
    for nom, c, coins in (('eau', (0.03, 0.05, 0.045), ((-60, -0.8, -8.1), (60, -0.8, -8.1), (60, -0.8, -90), (-60, -0.8, -90))),
                          ('loin', (0.16, 0.17, 0.14), ((-60, -0.2, 60), (60, -0.2, 60), (60, -0.2, 8.1), (-60, -0.2, 8.1)))):
        q = maillage(nom, np.array([coins[i] for i in (0, 1, 2, 0, 2, 3)], np.float32), {})
        q.data.materials.append(matiere_de_cuisson(nom, c, image))
    fond = scene.world.node_tree.nodes['Background']
    fond.inputs[0].default_value, fond.inputs[1].default_value = (*CIEL[0], 1), CIEL[1] * EXPOSITION
    s = bpy.data.lights.new('soleil', 'SUN')
    s.color, s.energy, s.angle = SOLEIL[0], SOLEIL[1] * EXPOSITION, math.radians(9)
    so = bpy.data.objects.new('soleil', s)
    scene.collection.objects.link(so)
    so.rotation_euler = (BLENDER @ Vector((0.62, 0.72, -0.60))).to_track_quat('Z', 'Y').to_euler()
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES', uv_layer='UVLumiere', margin=2, use_clear=True)
    px = np.empty(TAILLE * TAILLE * 4, np.float32)
    image.pixels.foreach_get(px)
    lum = px.reshape(-1, 4)[:, :3].max(1)
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode, scene.render.image_settings.quality = 'WEBP', 'RGB', 84
    chemin = os.path.join(SORTIE, 'lumiere-%s.webp' % ETAT)
    image.save_render(chemin, scene=scene)
    print('lumiere : %d %% des pixels, moyenne %.3f, part >= 1 : %.3f %%, %d octets (%.0f s)' % (100 * (lum > 0).mean(), lum[lum > 0].mean(), 100 * (lum >= 1).mean(), os.path.getsize(chemin), time.time() - T0), flush=True)
    return ob


def principal():
    scene = bpy.context.scene
    for o in list(scene.objects):
        bpy.data.objects.remove(o)
    os.makedirs(SORTIE, exist_ok=True)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.seed = PASSES, True, 7
    scene.view_settings.view_transform = 'Standard'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):       # la carte graphique si elle est là, sinon le processeur : même image au grain près
        try:
            prefs.compute_device_type = t
            prefs.refresh_devices()
            if any(a.type == t for a in prefs.devices):
                for a in prefs.devices:
                    a.use = a.type == t
                scene.cycles.device = 'GPU'
                break
        except TypeError:
            pass

    faits = {nom: f() for nom, f in FABRIQUES.items()}
    instances = pose()
    tables = {nom: tableaux(o) for nom, o in faits.items()}
    print('%d objets, %d triangles (%.0f s)' % (len(faits), sum(len(o.tris) for o in faits.values()), time.time() - T0), flush=True)

    # Finesse de l'image de lumière : la plus grande qui laisse tenir toutes les poses dans le carré.
    secondaire = {'herbe': 0.5, 'fougere': 0.5, 'dalles-a': 0.75, 'dalles-b': 0.75, 'cable': 0.2, 'fils': 0.3, 'grue': 0.6, 'bord': 0.6, 'bambou': 0.4, 'liane': 0.5, 'arbuste': 0.6}
    bas, haut, bon = 4.0, 120.0, None
    for _ in range(9):
        dens = (bas + haut) / 2
        plis = {nom: deplier(o, dens, secondaire.get(nom, 1.0)) for nom, o in faits.items()}
        tailles = [plis[i[0]][1] for i in instances]
        if max(l for l, _ in tailles) <= TAILLE:
            places, h = ranger(tailles, TAILLE)
            if h <= TAILLE:
                bas, bon = dens, (plis, places, dens)
                continue
        haut = dens
    plis, places, dens = bon
    print('image de lumiere : %.1f pixels par metre' % dens, flush=True)
    objets = {nom: {'P': t[0], 'm': t[2], 'lum': np.array(plis[nom][0], np.float32).reshape(-1, 2)} for nom, t in tables.items()}

    if '--sans-lumiere' not in ARGS:
        cuire(scene, instances, objets, places)

    # Export : chaque objet une fois, ses uv de lumière entre 0 et 1 dans son rectangle.
    sortis = []
    for nom, (P, uv, m, c) in tables.items():
        l, h = plis[nom][1]
        sortis.append(maillage(nom, P, {'UVMap': uv, 'UVLumiere': objets[nom]['lum'] / np.array((l, h), np.float32), 'UVMatiere': m}, c))
    bpy.ops.object.select_all(action='DESELECT')
    for o in sortis:
        o.select_set(True)
    glb = os.path.join(SORTIE, 'objets-%s.glb' % ETAT)
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_normals=False, export_materials='NONE', export_animations=False, export_cameras=False, export_lights=False)
    donnees = {
        'etat': ETAT, 'destruction': D, 'exposition': EXPOSITION, 'pixelsParMetre': round(dens, 1),
        'teintes': [None if h is None else [round(v, 4) for v in lineaire(h)] for h in TEINTES.values()],
        'zones': ZONES,
        'objets': {nom: {'triangles': len(o.tris), 'volumes': o.volumes} for nom, o in faits.items()},
        # rect : place dans l'image de lumière, origine en haut à gauche (repère glTF), puis taille.
        'poses': [{'objet': n, 'x': x, 'z': z, 'cap': cap, 'echelle': e, 'rect': [round(v / TAILLE, 6) for v in (rx, TAILLE - ry - plis[n][1][1], *plis[n][1])]}
                  for (n, x, z, cap, e), (rx, ry) in zip(instances, places)],
    }
    with open(os.path.join(SORTIE, 'pose-%s.json' % ETAT), 'w', encoding='utf8') as f:
        json.dump(donnees, f, ensure_ascii=False, separators=(',', ':'))
    for nom, o in faits.items():
        print('  %-16s %6d triangles, %d volume(s)' % (nom, len(o.tris), len(o.volumes)))
    print('%s : %d octets ; maquette : %d poses, %d triangles (%.0f s)' % (os.path.basename(glb), os.path.getsize(glb), len(instances), sum(len(faits[i[0]].tris) for i in instances), time.time() - T0), flush=True)


principal()
