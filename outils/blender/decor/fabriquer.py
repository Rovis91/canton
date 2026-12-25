# Fabrique le décor du quartier : modèles, volumes simples, lumière précalculée, et l'endroit d'où regarder chaque objet. Blender 5.3.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/decor/fabriquer.py
#   -- --destruction 0.9            de 0 (vieilli) à 1 (ravagé)
#   -- --sans-lumiere               géométrie seule, sans recuire l'image de lumière
#   -- --lumiere 4096 --passes 128 --qualite 60   finesse et compression de l'image de lumière
# matieres.py doit avoir tourné avant (il écrit couches.json). usure, teinte et obscurité ne demandent pas de relancer : la page les règle.
#
# Produit dans src/objets/modeles/ : quartier.glb (chaque modèle une seule fois, sous son nom ; format : glb.py), lumiere.webp (l'image de
# lumière de tout le quartier) et quartier.json (chaque pose et son rectangle de lumière, les volumes simples, les fiches et leurs vues).
import bpy, importlib, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Vector

T0 = time.time()
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.dont_write_bytecode = True
import quartier as Q                                            # noqa: E402
from glb import ecrire                                          # noqa: E402
from kit import bruit, chartes, plier, ranger                   # noqa: E402
from teintes import NOMS_TEINTES, TEINTES, lineaire              # noqa: E402

RACINE = os.path.normpath(os.path.join(ICI, '..', '..', '..', 'src', 'objets'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
option = lambda nom, defaut: type(defaut)(ARGS[ARGS.index(nom) + 1]) if nom in ARGS else defaut
D = option('--destruction', 0.9)
TAILLE, PASSES, QUALITE = option('--lumiere', 4096), option('--passes', 128), option('--qualite', 60)
SORTIE = option('--sortie', os.path.join(RACINE, 'modeles'))
MATIERES = json.load(open(os.path.join(RACINE, 'images', 'couches.json'), encoding='utf8'))
RANGS = {c['nom']: i for i, c in enumerate(MATIERES['couches'])}
MODULES = [importlib.import_module(m) for m in ('objets', 'batiments', 'objets_rue', 'objets_maison')]
FABRIQUES = {nom: f for m in MODULES for nom, f in m.OBJETS.items()}
FICHES = [f for m in MODULES for f in m.FICHES]
# Le ciel couvert, un soleil voilé du sud-est assez bas pour entrer sous l'arcade ; tout est baissé pour ne pas saturer l'image.
CIEL, SOLEIL, EXPOSITION = ((0.72, 0.80, 0.74), 1.0), ((1.0, 0.95, 0.82), 1.5), 0.62
PAS, PAS_UV = 1 / 1024, 1 / 512
# La finesse de lumière de ce qui est loin, haut, mince ou touffu, en part de celle des autres.
SECONDAIRE = {'herbe': 0.35, 'fougere': 0.35, 'mousse-fougeres': 0.35, 'lierre': 0.4, 'bambou': 0.4, 'liane': 0.4, 'arbuste': 0.5, 'banian': 0.5, 'arbre': 0.5, 'figuier': 0.6, 'cable': 0.2, 'fils': 0.3, 'grue': 0.5, 'bord': 0.6,
              'tour-pret': 0.25, 'toit': 0.3, 'toit-latte': 0.4, 'toit-creve': 0.5, 'terrasse': 0.8, 'poutre-bois': 0.5, 'corniche': 0.6, 'caisses': 0.65, 'maison-planches': 0.7, 'maison-porte': 0.7,
              'maison-muree': 0.7, 'maison-eventree': 0.7, 'plancher-a': 0.8, 'plancher-b': 0.8, 'etage-enduit-verres': 0.85, 'jambage': 0.6, 'linteau-a': 0.6, 'linteau-b': 0.6}
BLENDER = np.array(((1, 0, 0), (0, 0, -1), (0, 1, 0)), np.float32)      # (x, y, z) du jeu → (x, -z, y) de Blender


def tableaux(o):
    """Un objet en tableaux, un rang par coin de triangle : positions (jeu), uv, rangs de matière et de teinte, couleurs."""
    P = np.array([[tuple(p) for p in t[1]] for t in o.tris], np.float32).reshape(-1, 3)
    uv = np.array([t[2] for t in o.tris], np.float32).reshape(-1, 2)
    mat = np.repeat(np.array([(RANGS[t[3]], NOMS_TEINTES.index(t[4])) for t in o.tris], np.int32), 3, 0)
    col = np.array([[(*c, s) for c, s in zip(t[6], t[5])] for t in o.tris], np.float32).reshape(-1, 4)
    assert len(P) and np.isfinite(P).all() and np.isfinite(uv).all(), o.nom
    ch, bas, tailles = chartes(o)
    # La matière se répète : une charte loin de l'origine revient près de zéro, d'un nombre entier de répétitions.
    metres = np.array([c['metres'] for c in MATIERES['couches']])[mat[:, 0]][:, None]
    ch3 = np.repeat(np.array(ch), 3)
    base = np.array(bas, np.float32)[ch3]
    return {'P': P, 'uv': uv - np.round(base / metres) * metres, 'uv0': uv - base, 'mat': mat, 'col': col, 'ch': ch3, 'tailles': tailles}


def deplacer(P, p):
    a = math.radians(p.cap)
    R = np.array(((math.cos(a), 0, math.sin(a)), (0, 1, 0), (-math.sin(a), 0, math.cos(a))), np.float32)
    return P * np.array(p.etire, np.float32) @ R.T + np.array((p.x, p.y, p.z), np.float32)


def maillage(nom, P, uv=None):
    """Triangles séparés → maillage Blender, par blocs (un quartier entier fait des millions de coins)."""
    me, n = bpy.data.meshes.new(nom), len(P)
    me.vertices.add(n); me.loops.add(n); me.polygons.add(n // 3)
    me.vertices.foreach_set('co', (P @ BLENDER.T).astype(np.float32).ravel())
    me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
    me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    if uv is not None:
        me.uv_layers.new(name='UVLumiere').data.foreach_set('uv', uv.astype(np.float32).ravel())
    me.update()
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


def cuire(scene, ob, mats, TAILLE=TAILLE, nom='lumiere.webp', creux=False):
    """Tout le quartier en une seule cuisson : lumière du ciel et du soleil, rebonds compris, sans la couleur des matières. `creux` : un jour
    égal de partout, pour ce qui tourne dans la main ; il ne reste que l'ombre des recoins."""
    image = bpy.data.images.new('lumiere', TAILLE, TAILLE, alpha=False, float_buffer=True)
    paires, rang = np.unique(mats, axis=0, return_inverse=True)
    noms = list(RANGS)
    fond = scene.world.node_tree.nodes['Background']
    for a, b in paires:
        h = TEINTES[NOMS_TEINTES[int(b)]]
        ob.data.materials.append(matiere_de_cuisson('%s.%d' % (noms[int(a)], b), lineaire(h) if h else MATIERES['moyennes'][noms[int(a)]], image))
    ob.data.polygons.foreach_set('material_index', rang.ravel().astype(np.int32))
    # Autour : l'eau et le sol au loin renvoient un peu de lumière, sans être dans l'image.
    autour = [('eau', (0.03, 0.05, 0.045), (-60, 180, -100, 1.9, -0.8))] + [('loin', (0.16, 0.17, 0.14), c) for c in ((-60, 4, 2, 180, -0.3), (116, 180, 2, 180, -0.3), (4, 116, 119, 180, -0.3))]
    for sorte, c, (x0, x1, z0, z1, y) in [] if creux else autour:
        q = maillage(sorte, np.array([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z1), (x1, y, z0), (x0, y, z0)], np.float32))
        q.data.materials.append(matiere_de_cuisson(sorte, c, image))
    fond.inputs[0].default_value, fond.inputs[1].default_value = ((1, 1, 1, 1), 0.8) if creux else ((*CIEL[0], 1), CIEL[1] * EXPOSITION)
    s = bpy.data.lights.new('soleil', 'SUN')
    s.color, s.energy, s.angle = SOLEIL[0], 0 if creux else SOLEIL[1] * EXPOSITION, math.radians(9)
    so = bpy.data.objects.new('soleil', s)
    scene.collection.objects.link(so)
    so.rotation_euler = Vector(BLENDER @ np.array((0.62, 0.72, -0.60))).to_track_quat('Z', 'Y').to_euler()
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES', uv_layer='UVLumiere', margin=2, use_clear=True)
    px = np.empty(TAILLE * TAILLE * 4, np.float32)
    image.pixels.foreach_get(px)
    lum = px.reshape(-1, 4)[:, :3].max(1)
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode, scene.render.image_settings.quality = 'WEBP', 'RGB', QUALITE
    chemin = os.path.join(SORTIE, nom)
    image.save_render(chemin, scene=scene)
    if '--brut' in sys.argv:                                 # une copie sans perte, pour essayer d'autres compressions sans recuire
        scene.render.image_settings.file_format = 'PNG'
        image.save_render(chemin[:-5] + '.png', scene=scene)
    print('lumiere : %d %% des pixels, moyenne %.3f, part >= 1 : %.3f %%, %d octets (%.0f s)' % (100 * (lum > 0).mean(), lum[lum > 0].mean(), 100 * (lum >= 1).mean(), os.path.getsize(chemin), time.time() - T0), flush=True)


# Là où le calcul choisit mal : l'œil et ce qu'il regarde, à la main.
VUES = {
    'Boutiques sous arcade': ((58, 1.9, 98), (70, 3.6, 114)), 'Câble': ((66.5, 12, 14), (64, 10.5, -20)), 'Tas de gravats': ((87.6, 1.9, 106.2), (92.2, 0.7, 111)),
    "Panier marqué d'orange": ((65.6, 1.6, 10.2), (63.6, 0.9, 6.7)), 'Crocs et balance': ((48.9, 1.9, 48.6), (48, 2.75, 46)),
    'Cages à oiseau': ((29.2, 1.9, 93.6), (27.75, 2.7, 91.8)), 'Ampoule sous abat-jour': ((19.6, 2.0, 98.6), (18.6, 2.9, 97.4)),
    'Étages': ((22, 2.4, 69), (24, 5.6, 59)), 'Rideau de lianes': ((31.5, 1.65, 90), (20, 3.4, 100)),
}


def regarder(scene, tables, poses, debuts):
    """Pour chaque fiche, l'endroit d'où l'objet se voit le mieux : on essaie des yeux tout autour de ses exemplaires, et on compte par
    lancer de rayons les points de l'objet que rien ne cache."""
    dg = bpy.context.evaluated_depsgraph_get()
    B = lambda p: Vector((p[0], -p[2], p[1]))
    premier = lambda o, v, l: scene.ray_cast(dg, B(o), B(v), distance=l)
    vues = {}
    for f in FICHES:
        if f['nom'] in VUES:
            vues[f['nom']] = [*VUES[f['nom']], 9.0]
            continue
        meilleur = (-9, None, None)
        noms = f['modeles']
        idx = [i for i, p in enumerate(poses) if p.objet == noms[0]]
        for i in idx if len(idx) < 25 else idx[::len(idx) // 14]:
            p, t = poses[i], tables[noms[0]]
            tri = deplacer(t['P'], p).reshape(-1, 3, 3)
            if 'vise' in f:                                  # la fiche ne montre qu'une partie du modèle : (x, y, z, rayon), dans son repère
                *v, r0 = f['vise']
                tri = tri[np.linalg.norm(tri.mean(1) - deplacer(np.array([v], np.float32), p)[0], axis=1) < r0]
            alea = np.random.default_rng(3)
            aire = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
            pts = tri[alea.choice(len(tri), 16, p=aire / aire.sum())].mean(1)
            bas, haut = tri.reshape(-1, 3).min(0), tri.reshape(-1, 3).max(0)
            c, r = (bas + haut) / 2, max(0.35, float(np.linalg.norm(haut - bas)) / 2)
            if haut[1] - p.y > 6 and r > 6:                  # très grand : on regarde d'en bas
                c = np.array((c[0], p.y + (haut[1] - p.y) * 0.45, c[2]))
            sol = p.y if p.y > 3 else 0.0
            for k in range(20):
                a = 2 * math.pi * k / 20
                for e in (1.7, 2.3, 3.0):
                    for h in (1.65, max(0.8, min(6.0, c[1] - sol + 0.45 * r))):
                        d = max(0.9, r * e)
                        oeil = np.array((c[0] + d * math.sin(a), sol + h, c[2] + d * math.cos(a)))
                        if oeil[2] > 118 or not -4 < oeil[0] < 119 or (sol < 1 and oeil[1] > 4 and r < 3):
                            continue
                        vu = 0
                        for q in pts:
                            v = q - oeil
                            l = float(np.linalg.norm(v))
                            ok, _, _, face, *_ = premier(oeil, v / l, l * 0.995)
                            vu += (not ok) or debuts[i] <= face < debuts[i + 1]
                        # L'œil n'est pas dans la matière : rien à moins de 35 cm.
                        if any(premier(oeil, v, 0.35)[0] for v in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0))):
                            continue
                        face_av = math.cos(a - math.radians(p.cap))
                        # L'exemplaire du premier lieu que cite la fiche l'emporte s'il se voit bien.
                        chez = f['lieu'].replace('’', "'").find(p.lieu) if p.lieu else -1
                        note = vu / len(pts) + (0.4 if chez == 0 else 0.15 if chez > 0 else 0) + 0.18 * face_av - 0.10 * abs(e - 2.0) - 0.02 * abs(h - 1.65)
                        if note > meilleur[0]:
                            meilleur = (note, oeil, c)
        assert meilleur[1] is not None, ('aucun point de vue', f['nom'])
        vues[f['nom']] = [[round(float(v), 2) for v in meilleur[k]] for k in (1, 2)] + [round(meilleur[0], 2)]
    return vues


def emplacements(poses, tables, faits):
    """La liste demandée par la carte : chaque objet qui doit arrêter le joueur et n'a pas de bloc, son emprise au sol et sa hauteur. Écrit
    emplacements.json, et signale ce qui mord dans un bloc plein ou dans un autre objet."""
    pleins = [b for b in Q.PLAN['blocs'] if b['kind'] in ('wall', 'crate', 'stall', 'post', 'trunk', 'step', 'rail') and b['size'][1] > 0.4 and 'fleche' not in b['id']]
    liste, vus = [], []
    for p in poses:
        if p.objet not in Q.MEUBLES_NOMS or p.bloc:
            continue
        P = deplacer(tables[p.objet]['P'], p)
        P = P[(P[:, 1] > p.y + 0.12) & (P[:, 1] < p.y + 2.3)]
        if not len(P):
            continue
        a, b = P.min(0), P.max(0)
        for q in pleins:
            c, d = np.array(q['min']), np.array(q['min']) + np.array(q['size'])
            dans = int(((P > c + 0.12) & (P < d - 0.12)).all(1).sum())
            if dans > 0.01 * len(P):
                print('  MORD %s (%.1f ; %.1f) dans %s : %d points' % (p.objet, p.x, p.z, q['id'], dans))
        for o, c, d in vus:
            r = np.minimum(b, d) - np.maximum(a, c)
            if (r > 0.12).all():
                print('  SE TOUCHENT %s (%.1f ; %.1f) et %s : %s' % (p.objet, p.x, p.z, o, np.round(r, 2)))
        vus.append((p.objet, a, b))
        v = [x for x in faits[p.objet].volumes if x['centre'][1] - x['taille'][1] / 2 < 2.4]
        if v:
            C = np.concatenate([deplacer(np.array([[x['centre'][k] + s[k] * x['taille'][k] / 2 for k in range(3)] for s in np.ndindex(2, 2, 2) for s in [np.array(s) * 2 - 1]], np.float32), p) for x in v])
            lo, hi = C.min(0), C.max(0)
            liste.append({'objet': p.objet, 'min': [round(float(t), 2) for t in (lo[0], p.y, lo[2])], 'size': [round(float(t), 2) for t in (hi[0] - lo[0], hi[1] - p.y, hi[2] - lo[2])], 'cap': p.cap})
    with open(os.path.join(ICI, 'emplacements.json'), 'w', encoding='utf8', newline='\n') as f:
        f.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in liste) + '\n]\n')
    print('%d emplacements a demander a la carte' % len(liste), flush=True)


def preparer(passes):
    """Une scène vide, prête à cuire sur la carte graphique si elle est là, sinon sur le processeur : même image au grain près."""
    scene = bpy.context.scene
    for o in list(scene.objects):
        bpy.data.objects.remove(o)
    os.makedirs(SORTIE, exist_ok=True)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.seed = passes, True, 7
    scene.view_settings.view_transform = 'Standard'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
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
    return scene


def finesse(tables, noms_poses, taille, bas, haut):
    """La plus grande finesse (pixels par mètre) qui laisse tenir toutes les poses dans le carré : (plis par modèle, places, finesse)."""
    bon = None
    for _ in range(9):
        dens = (bas + haut) / 2
        plis = {nom: plier(t['tailles'], dens * SECONDAIRE.get(nom, 1.0)) for nom, t in tables.items()}
        tailles = [plis[nom][1] for nom in noms_poses]
        if max(l for l, _ in tailles) <= taille:
            places, h = ranger(tailles, taille)
            if h <= taille:
                bas, bon = dens, (plis, places, dens)
                continue
        haut = dens
    for nom, t in tables.items():
        t['lum'] = np.array(bon[0][nom][0], np.float32)[t['ch']] + 1 + np.where(t['mat'][:, :1] == RANGS['feuille'], 0, t['uv0'] * bon[2] * SECONDAIRE.get(nom, 1.0))
    return bon


def principal():
    scene = preparer(PASSES)
    poses, zones = Q.tout()
    noms = sorted({p.objet for p in poses})
    faits = {nom: FABRIQUES[nom](D) for nom in noms}
    tables = {nom: tableaux(o) for nom, o in faits.items()}
    # La verdure ne sort pas d'un meuble : on ôte celle qui tombe dans l'emprise d'un objet posé au sol.
    emprises = []
    for p in poses:
        if p.objet in Q.MEUBLES_NOMS:
            A = deplacer(tables[p.objet]['P'], p)
            A = A[A[:, 1] < p.y + 1.2]
            if len(A):
                emprises.append((*A.min(0), *A.max(0)))
    marge = lambda p: 0.55 if p.objet in ('mousse-fougeres', 'arbuste', 'bambou') else 0.15
    libre = lambda p: not any(a - marge(p) < p.x < d + marge(p) and c - marge(p) < p.z < f + marge(p) and abs(b - p.y) < 1 for a, b, c, d, _, f in emprises)
    poses = [p for p in poses if p.objet not in Q.PLANTES or libre(p)]
    emplacements(poses, tables, faits)
    print('%d modeles, %d triangles, %d poses, %d triangles poses (%.0f s)' % (len(noms), sum(len(o.tris) for o in faits.values()), len(poses), sum(len(faits[p.objet].tris) for p in poses), time.time() - T0), flush=True)

    plis, places, dens = finesse(tables, [p.objet for p in poses], TAILLE, 1.0, 40.0)
    print('image de lumiere : %.1f pixels par metre (%.0f s)' % (dens, time.time() - T0), flush=True)
    tailles = [plis[p.objet][1] for p in poses]
    part = {nom: sum(l * h for p, (l, h) in zip(poses, tailles) if p.objet == nom) / TAILLE ** 2 for nom in noms}
    print('image remplie a %d %%' % (100 * sum(part.values())))
    print('part de l image : %s' % ', '.join('%s %.1f %%' % (n, 100 * v) for n, v in sorted(part.items(), key=lambda x: -x[1])[:26]))
    P = np.concatenate([deplacer(tables[p.objet]['P'], p) for p in poses])
    L = np.concatenate([(tables[p.objet]['lum'] + r) / TAILLE for p, r in zip(poses, places)])
    debuts = np.concatenate([[0], np.cumsum([len(tables[p.objet]['P']) // 3 for p in poses])])
    ob = maillage('quartier', P, L)
    vues = regarder(scene, tables, poses, debuts)
    print('%d vues, les moins bonnes : %s (%.0f s)' % (len(vues), sorted((v[2], k) for k, v in vues.items())[:8], time.time() - T0), flush=True)
    if '--sans-lumiere' not in ARGS:
        neutre = NOMS_TEINTES.index('peinture')
        mats = np.concatenate([np.where(tables[p.objet]['mat'][::3] == (-1, neutre), NOMS_TEINTES.index(p.peinture or 'peinture'), tables[p.objet]['mat'][::3]) if p.peinture else tables[p.objet]['mat'][::3] for p in poses])
        cuire(scene, ob, mats)

    glb = os.path.join(SORTIE, 'quartier.glb')
    taille = lambda nom: np.array(plis[nom][1], np.float32)
    # Le repère glTF part du haut de l'image : le second nombre de lumière est retourné ici, une fois pour toutes.
    n = ecrire(glb, {nom: {'P': t['P'], 'uv': t['uv'], 'lum': np.array((0, 1)) + t['lum'] / taille(nom) * (1, -1), 'mat': t['mat'], 'col': t['col']} for nom, t in tables.items()}, PAS, PAS_UV)
    rang = {nom: i for i, nom in enumerate(noms)}
    r4 = lambda v: round(float(v), 4)
    donnees = {
        'destruction': D, 'exposition': EXPOSITION, 'pixelsParMetre': round(dens, 1),
        'teintes': [None if h is None else [round(v, 4) for v in lineaire(h)] for h in TEINTES.values()],
        'zones': zones,
        'objets': {nom: {'triangles': len(o.tris), 'volumes': o.volumes} for nom, o in faits.items()},
        # Une pose : rang de l'objet, x, y, z, cap, étirement (3), rang de la teinte de l'enduit, rectangle de lumière (x, y, large, haut ; origine en haut).
        'poses': [[rang[p.objet], r4(p.x), r4(p.y), r4(p.z), round(p.cap, 1), *map(r4, p.etire), NOMS_TEINTES.index(p.peinture or 'peinture'), *(round(v / TAILLE, 6) for v in (rx, TAILLE - ry - plis[p.objet][1][1], *plis[p.objet][1]))]
                  for p, (rx, ry) in zip(poses, places)],
        'fiches': [{**{k: f[k] for k in ('nom', 'modeles', 'lieu', 'temps', 'pourquoi', 'source')}, 'oeil': vues[f['nom']][0], 'cible': vues[f['nom']][1]} for f in FICHES],
    }
    with open(os.path.join(SORTIE, 'quartier.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(donnees, f, ensure_ascii=False, separators=(',', ':'))
    gros = sorted(((len(o.tris) * sum(p.objet == nom for p in poses), len(o.tris), nom) for nom, o in faits.items()), reverse=True)[:14]
    print('les plus lourds, poses comprises : %s' % gros)
    print('quartier.glb : %d octets, %d sommets (%.0f s)' % (os.path.getsize(glb), n, time.time() - T0), flush=True)


if __name__ == '__main__':
    principal()
