# Fabrique le décor du quartier : modèles, volumes simples, lumière précalculée, et l'endroit d'où regarder chaque objet. Blender 5.3.
# D'ordinaire, tout se lance par `npm run lumiere` (outils/lumiere.mjs). Seul :
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/decor/fabriquer.py
# Puis, dès que le modèle, les poses ou les sols changent : node outils/blender/decor/vues.mjs (ce qui se voit de chaque endroit ; npm test le rappelle).
#   -- --destruction 0.9            de 0 (vieilli) à 1 (ravagé)
#   -- --niveau village          un autre niveau (village.py, temple.py) au lieu du quartier ; ses fichiers : village.*, village-*
#   -- --sans-lumiere --sans-sondes géométrie seule, sans recuire l'image de lumière ni les sondes (sondes : la lumière pour ce qui bouge)
#   -- --partiel                 ne recuit que ce qui a changé depuis le dernier calcul et ce qui l'entoure (partiel.py) ; refuse si un réglage de lumière a changé
#   -- --reprendre               après un arrêt : les bandes déjà cuites pour ce décor-ci. Avec --threads 4 avant --background : 25 minutes, 1,5 Go pris puis 2 à la dernière ; 3 Go libres au départ suffisent si rien de lourd ne tourne à côté
#   -- --lumiere 4096 --passes 64 --qualite 42   finesse et compression de l'image de lumière
# style/matieres.py doit avoir tourné avant (il écrit moyennes.json). Style : src/style/style.json. usure, teinte et obscurité ne demandent pas de relancer : la page les règle.
#
# Produit dans src/objets/modeles/ : quartier.glb (chaque modèle une seule fois, sous son nom ; format : glb.py), lumiere.webp (l'image de
# lumière de tout le quartier), sondes.webp et quartier.json (chaque pose et son rectangle de lumière, les volumes simples, les fiches et leurs vues).
import bpy, glob, importlib, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Vector

T0 = time.time()
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', 'style')]
sys.dont_write_bytecode = True
from reglages import NIVEAU                                     # noqa: E402
Q = importlib.import_module(NIVEAU or 'quartier')
import partiel                                                  # noqa: E402
from cuisson import BLENDER, MOYENNES, allumer, couvrir, cuire_brut, eclairer, finir, maillage, matiere, preparer, sonder  # noqa: E402
from glb import ecrire                                          # noqa: E402
from kit import bruit, chartes, plier, ranger                   # noqa: E402
from mobiles import OBJETS as MOBILES                           # noqa: E402
from objets_atome import GLOBES                                 # noqa: E402
from reglages import ARGS, COUCHES, LUMIERE, NOMS_TEINTES, RANGS, TEINTES, lineaire, option  # noqa: E402

RACINE = os.path.normpath(os.path.join(ICI, '..', '..', '..', 'src', 'objets'))
D = option('--destruction', 0.9)
TAILLE, PASSES = option('--lumiere', LUMIERE['image']['taille']), option('--passes', LUMIERE['image']['passes'])
SORTIE = option('--sortie', os.path.join(RACINE, 'modeles'))
MODULES = [importlib.import_module(m) for m in ('objets', 'batiments', 'objets_rue', 'objets_maison', 'objets_ruine', 'objets_vie', 'objets_atome', 'objets_quai', 'objets_marche', 'trous', 'objets_poste', 'objets_place', 'objets_corps', 'objets_zones', *(['objets_blindee', 'objets_village'] if NIVEAU else []), *(['objets_rivage'] if NIVEAU == 'village' else []), *(['objets_temple', 'objets_hameau', 'objets_fete'] if NIVEAU == 'temple' else []))]
FABRIQUES = {nom: f for m in MODULES for nom, f in m.OBJETS.items()}
FICHES = [f for m in MODULES for f in getattr(m, 'FICHES', []) if not set(f['modeles']) & set(MOBILES) and (not NIVEAU or m.__name__ == 'objets_' + NIVEAU or m.__name__ == 'objets_rivage')]      # ce qui bouge a les siennes : mobiles.py
PAS, PAS_UV = 1 / 1024, 1 / 512
# Les affiches et ce qui est peint au mur (papiers.py) : une matière de plus, après les autres ; son uv est la place dans papiers.webp, fois 8.
PAPIER = len(RANGS)
RANGS['papier'] = PAPIER
# Au milieu des cases d'un mètre : les murs du plan sont sur les mètres ronds, un corps qui les longe ne prend donc pas le jour de l'autre côté.
SONDES = Q.SONDES if NIVEAU else {'debut': [-0.5, -0.5], 'nombre': [122, 118]}
# Les fichiers d'un autre niveau portent son nom.
DECOR, AVANT = (NIVEAU, NIVEAU + '-') if NIVEAU else ('quartier', '')
# La finesse de lumière de ce qui est loin, haut, mince ou touffu, en part de celle des autres.
SECONDAIRE = {'herbe': 0.35, 'fougere': 0.35, 'mousse-fougeres': 0.35, 'lierre': 0.4, 'bambou': 0.4, 'liane': 0.4, 'arbuste': 0.5, 'banian': 0.5, 'arbre': 0.5, 'figuier': 0.6, 'cable': 0.2, 'fils': 0.3, 'grue': 0.5, 'bord': 0.6,
              'toit': 0.3, 'toit-latte': 0.4, 'toit-creve': 0.5, 'terrasse': 0.8, 'poutre-bois': 0.5, 'corniche': 0.6, 'caisses': 0.65, 'maison-boutique': 0.7, 'maison-porte': 0.7,
              **{'corps-' + n: 0.6 for n in ('assis', 'deux', 'etendu', 'couche', 'genoux', 'attable')}, 'maison-muree': 0.7, 'maison-eventree': 0.7, 'plancher-a': 0.8, 'plancher-b': 0.8, 'etage-enduit-verres': 0.85, 'jambage': 0.6, 'linteau-a': 0.6, 'linteau-b': 0.6}


def tableaux(o):
    """Un objet en tableaux, un rang par coin de triangle : positions (jeu), uv, rangs de matière et de teinte, couleurs."""
    P = np.array([[tuple(p) for p in t[1]] for t in o.tris], np.float32).reshape(-1, 3)
    uv = np.array([t[2] for t in o.tris], np.float32).reshape(-1, 2)
    mat = np.repeat(np.array([(RANGS[t[3]], NOMS_TEINTES.index(t[4])) for t in o.tris], np.int32), 3, 0)
    col = np.array([[(*c, s) for c, s in zip(t[6], t[5])] for t in o.tris], np.float32).reshape(-1, 4)
    assert len(P) and np.isfinite(P).all() and np.isfinite(uv).all(), o.nom
    ch, bas, tailles = chartes(o)
    # La matière se répète : une charte loin de l'origine revient près de zéro, d'un nombre entier de répétitions.
    metres = np.array([c['metres'] for c in COUCHES.values()] + [8.0])[mat[:, 0]][:, None]
    ch3 = np.repeat(np.array(ch), 3)
    base = np.array(bas, np.float32)[ch3]
    return {'P': P, 'uv': (uv - np.round(base / metres) * metres) * o.trame, 'uv0': uv - base, 'mat': mat, 'col': col, 'ch': ch3, 'tailles': tailles}


def deplacer(P, p):
    a = math.radians(p.cap)
    R = np.array(((math.cos(a), 0, math.sin(a)), (0, 1, 0), (-math.sin(a), 0, math.cos(a))), np.float32)
    return P * np.array(p.etire, np.float32) @ R.T + np.array((p.x, p.y, p.z), np.float32)


# Là où le calcul choisit mal : l'œil et ce qu'il regarde, à la main.
VUES = {
    'Boutiques sous arcade': ((58, 1.9, 98), (70, 3.6, 114)), 'Câble': ((66.5, 12, 14), (64, 10.5, -20)), 'Tas de gravats': ((87.6, 1.9, 106.2), (92.2, 0.7, 111)),
    'Crocs et balance': ((48.9, 1.9, 48.6), (48, 2.75, 46)),
    'Cages à oiseau': ((29.2, 1.9, 93.6), (27.75, 2.7, 91.8)), 'Ampoule sous abat-jour': ((19.6, 2.0, 98.6), (18.6, 2.9, 97.4)),
    'Bol devant une porte murée': ((10.35, 0.95, 64.55), (9.2, 0.2, 65.3)), 'Murs de brique grise': ((9.8, 1.65, 17.0), (9.8, 2.1, 22)), 'Grandes baies': ((41.5, 1.75, 102.5), (34, 2.2, 98)),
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


def rayons(scene, poses):
    """Par où le soleil entre : les trous des toits, les lucarnes, les bandeaux de verres et les grandes baies qu'il touche vraiment (lancer de
    rayons). Chaque rayon : centre de l'ouverture, ses deux demi-côtés, sa longueur au plus, sa force de 0 à 1, et la hauteur du sol qui l'arrête."""
    dg, soleil = bpy.context.evaluated_depsgraph_get(), np.array(LUMIERE['soleil']['vers'], np.float64)
    soleil /= np.linalg.norm(soleil)
    touche = lambda o, v, l: scene.ray_cast(dg, Vector(BLENDER @ np.float32(o)), Vector(BLENDER @ np.float32(v)), distance=l)
    ouvertures = []
    for p in poses:
        for (x, y, z), u, w, part in {'toit-creve': [((-0.2, 0.1, 0), (1.25, 0, 0), (0, 0, 1.05), 1.0)]}.get(
                p.objet, [((s, 3.17, 0), (0.5, 0, 0), (0, 0.42, 0), 1.0) for s in (-1, 1)] if p.objet.endswith('-jour') else [((0, 1.7, 0), (1.75, 0, 0), (0, 0.8, 0), 0.45)] if p.objet.endswith('-verres') else []):
            c, a, b = deplacer(np.float32([(x, y, z), (x + u[0], y, z), (x, y + w[1], z + w[2])]), p)
            ouvertures.append((c, a - c, b - c, part, Q.sol_sous(p.x, p.z, p.y) if p.objet == 'toit-creve' else Q.ETAGE if p.y > 4 else 0.0))
    for axe, place, a, b, y in Q.BAIES:
        haut = Q.HAUT_BAIE if NIVEAU else (4.18 if y == 0 else 3.4) - 0.88
        c, d = (a + b) / 2, (b - a) / 2 - 0.1
        ouvertures.append((np.array((c, y + haut / 2, place) if axe == 'x' else (place, y + haut / 2, c)), np.array((d, 0, 0) if axe == 'x' else (0, 0, d)), np.array((0, haut / 2, 0)), 1.0, y))
    liste = []
    for c, u, w, part, sol in ouvertures:
        points = [c + u * i + w * j for i in (-0.75, -0.25, 0.25, 0.75) for j in (-0.75, -0.25, 0.25, 0.75)]
        vus = [q for q in points if not touche(q + 0.35 * soleil, soleil, 90)[0]]
        dedans = abs(w[1]) < 0.01 or touche(c - 1.2 * soleil, (0, 1, 0), 20)[0]      # un trou de toit donne toujours dans une salle
        if len(vus) < 4 or not dedans:
            continue
        longs = [(Vector(BLENDER @ np.float32(q)) - t[1]).length for q in vus for t in [touche(q - 0.35 * soleil, -soleil, 30)] if t[0]]
        if longs and max(longs) > 1.5:
            liste.append([round(float(v), 2) for v in (*c, *u, *w, max(longs), part * len(vus) / 16, sol)])
    print('%d rayons de soleil, sur %d ouvertures' % (len(liste), len(ouvertures)), flush=True)
    return liste


PAR_MORCEAUX = ('poteau', 'mailloches', 'banc-ecoute', 'banc-casse', 'soupe', 'poste-munitions', 'poste-popote', 'poste-meubles', 'poste-garde', 'poste-commandement', 'poste-armure', 'poste-muret')                      # penché ou ajouré : un seul bloc arrêterait les balles dans le vide


def emplacements(poses, tables, faits):
    """La liste demandée par la carte : chaque objet qui doit arrêter le joueur et n'a pas de bloc, son emprise au sol et sa hauteur (min et size
    sont déjà tournés ; cap ne sert qu'à l'image). Les cassables et les bidons viennent de la carte : ils n'y sont pas. Écrit emplacements.json, et signale ce qui mord dans un bloc plein ou dans un autre objet."""
    pleins = [b for b in Q.PLAN['blocs'] if b['kind'] in ('wall', 'crate', 'stall', 'post', 'trunk', 'step', 'rail') and b['size'][1] > 0.4 and 'fleche' not in b['id']]
    liste, vus = [], []
    for p in poses:
        if p.objet not in Q.MEUBLES_NOMS or p.bloc:
            continue
        P = deplacer(tables[p.objet]['P'], p)
        P = P[(P[:, 1] > p.y + 0.12) & (P[:, 1] < p.y + 2.3)]
        v = [x for x in faits[p.objet].volumes if x['centre'][1] - x['taille'][1] / 2 < 2.4]
        if v and p.objet not in Q.CASSABLES:
            coins = [deplacer(np.array([[x['centre'][k] + s[k] * x['taille'][k] / 2 for k in range(3)] for s in np.ndindex(2, 2, 2) for s in [np.array(s) * 2 - 1]], np.float32), p) for x in v]
            for C in coins if p.objet in PAR_MORCEAUX else [np.concatenate(coins)]:
                lo, hi = C.min(0), C.max(0)
                bas = lo[1] if p.objet in PAR_MORCEAUX else p.y
                liste.append({'objet': p.objet, 'min': [round(float(t), 2) for t in (lo[0], bas, lo[2])], 'size': [round(float(t), 2) for t in (hi[0] - lo[0], hi[1] - bas, hi[2] - lo[2])], 'cap': p.cap})
        if not len(P):
            continue
        a, b = P.min(0), P.max(0)
        for q in [] if p.objet.startswith('breche') else pleins:      # un tas de briques s'appuie au mur dont il vient
            c, d = np.array(q['min']), np.array(q['min']) + np.array(q['size'])
            dans = int(((P > c + 0.12) & (P < d - 0.12)).all(1).sum())
            if dans > 0.01 * len(P):
                print('  MORD %s (%.1f ; %.1f) dans %s : %d points' % (p.objet, p.x, p.z, q['id'], dans))
        for o, c, d in vus:
            r = np.minimum(b, d) - np.maximum(a, c)
            if (r > 0.12).all():
                print('  SE TOUCHENT %s (%.1f ; %.1f) et %s : %s' % (p.objet, p.x, p.z, o, np.round(r, 2)))
        vus.append((p.objet, a, b))
    with open(os.path.join(ICI, 'emplacements.json'), 'w', encoding='utf8', newline='\n') as f:
        f.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in liste) + '\n]\n')
    print('%d emplacements a demander a la carte' % len(liste), flush=True)


def essayer(tables, noms_poses, taille, dens):
    """Toutes les poses rangées dans le carré à cette finesse : (plis par modèle, places, finesse), ou None si elles n'y tiennent pas."""
    plis = {nom: plier(t['tailles'], dens * SECONDAIRE.get(nom, 1.0)) for nom, t in tables.items()}
    tailles = [plis[nom][1] for nom in noms_poses]
    if max(l for l, _ in tailles) <= taille:
        places, h = ranger(tailles, taille)
        if h <= taille:
            return plis, places, dens
    return None


def finesse(tables, noms_poses, taille, bas, haut, voulue=None, reste=1.0):
    """La plus grande finesse (pixels par mètre) qui laisse tenir toutes les poses dans le carré. reste : la part gardée, pour
    pouvoir ajouter des objets plus tard sans changer la finesse des autres. voulue : celle du dernier calcul, ou rien."""
    if voulue:
        bon = essayer(tables, noms_poses, taille, voulue)
        if not bon:
            return None
    else:
        for _ in range(9):
            dens = (bas + haut) / 2
            tient = essayer(tables, noms_poses, taille, dens)
            if tient:
                bas, bon = dens, tient
            else:
                haut = dens
        bon = essayer(tables, noms_poses, taille, bon[2] * reste) or bon
    for nom, t in tables.items():
        t['lum'] = np.array(bon[0][nom][0], np.float32)[t['ch']] + 1 + np.where(t['mat'][:, :1] == RANGS['feuille'], 0, t['uv0'] * bon[2] * SECONDAIRE.get(nom, 1.0))
    return bon


def principal():
    scene = preparer(PASSES)
    poses, zones = Q.tout()
    if NIVEAU:
        FABRIQUES.update(Q.MODELES)
        SECONDAIRE.update(getattr(Q, 'SECONDAIRE', dict)())
    noms = sorted({p.objet for p in poses})
    faits, tables = {}, {}
    for nom in noms:                                         # un à la fois : tous ensemble, leurs triangles pèsent des centaines de Mo, que Python ne rend plus
        faits[nom] = o = FABRIQUES[nom](D)
        tables[nom] = tableaux(o)
        o.tris = range(len(o.tris))                          # seul leur nombre sert encore
    # La verdure ne sort pas d'un meuble : on ôte celle qui tombe dans l'emprise d'un objet posé au sol.
    emprises = []
    for p in poses:
        if p.objet in Q.MEUBLES_NOMS and p.objet != 'chassis-verriere':      # des fougères poussent dans ses cases
            A = deplacer(tables[p.objet]['P'], p)
            A = A[A[:, 1] < p.y + 1.2]
            if len(A):
                emprises.append((*A.min(0), *A.max(0)))
    marge = lambda p: 0.55 if p.objet in ('mousse-fougeres', 'arbuste', 'bambou') else 0.15
    libre = lambda p: not any(a - marge(p) < p.x < d + marge(p) and c - marge(p) < p.z < f + marge(p) and abs(b - p.y) < 1 for a, b, c, d, _, f in emprises)
    poses = [p for p in poses if p.objet not in Q.PLANTES or libre(p)]
    if not NIVEAU:
        emplacements(poses, tables, faits)
    # Les cassables et les bidons ont servi à garder leur place libre ; ils changent en jeu, donc sortent de la lumière cuite (fabriquer_mobiles.py).
    colle = lambda p: bool((tables[p.objet]['mat'][:, 0] == PAPIER).all())
    poses = sorted((p for p in poses if p.objet not in Q.CASSABLES), key=colle)       # les papiers à la fin : cuits et dessinés à part
    premier = sum(not colle(p) for p in poses)
    noms = [nom for nom in noms if nom not in Q.CASSABLES]
    faits, tables = ({nom: t[nom] for nom in noms} for t in (faits, tables))
    print('%d modeles, %d triangles, %d poses, %d triangles poses (%.0f s)' % (len(noms), sum(len(o.tris) for o in faits.values()), len(poses), sum(len(faits[p.objet].tris) for p in poses), time.time() - T0), flush=True)

    signature, cles = partiel.reglages(MOYENNES, SONDES, {k: list(map(float, v)) for k, v in GLOBES.items()}), partiel.cles(poses, tables)
    garde, base = option('--garde', partiel.dossier(TAILLE, PASSES)), None
    if '--partiel' in ARGS:
        base, raison = partiel.lire(garde, signature)
        if not base:
            print('PARTIEL IMPOSSIBLE : %s' % raison, flush=True)
            sys.exit(3)
    rangees = finesse(tables, [p.objet for p in poses], TAILLE, 1.0, 40.0, base and base['dens'], 0.98)
    if not rangees:
        print("PARTIEL IMPOSSIBLE : plus de place dans l'image de lumière pour ce qui a été ajouté", flush=True)
        sys.exit(3)
    plis, places, dens = rangees
    print('image de lumiere : %.1f pixels par metre (%.0f s)' % (dens, time.time() - T0), flush=True)
    tailles = [plis[p.objet][1] for p in poses]
    part = {nom: sum(l * h for p, (l, h) in zip(poses, tailles) if p.objet == nom) / TAILLE ** 2 for nom in noms}
    print('image remplie a %d %%' % (100 * sum(part.values())))
    print('part de l image : %s' % ', '.join('%s %.1f %%' % (n, 100 * v) for n, v in sorted(part.items(), key=lambda x: -x[1])[:26]))
    soudes = {nom: np.unique(t['P'], axis=0, return_inverse=True) for nom, t in tables.items()}
    boites = [np.concatenate([Q_.min(0), Q_.max(0)]) for p in poses for Q_ in [deplacer(soudes[p.objet][0], p)]]
    refaire, zones_touchees = list(range(len(poses))), ()
    if base:
        refaire, zones_touchees, n = partiel.comparer(base, cles, boites, tailles, GLOBES)
        print('partiel : %d poses changées, %d à recuire sur %d (%.0f s)' % (n, len(refaire), len(poses), time.time() - T0), flush=True)
    def monter(nom, suite, lum):
        ici = [soudes[p.objet] for p in suite]
        rangs = np.concatenate([[0], np.cumsum([len(points) for points, _ in ici])])
        return maillage(nom, np.concatenate([deplacer(points, p) for (points, _), p in zip(ici, suite)]), lum, np.concatenate([coins.ravel() + r for (_, coins), r in zip(ici, rangs)]).astype(np.int32))
    debuts = np.concatenate([[0], np.cumsum([len(tables[p.objet]['P']) // 3 for p in poses])])
    ob = monter('quartier', poses[:premier], None)
    vues = {f['nom']: ((0, 0, 0), (0, 0, 0), 0) for f in FICHES} if NIVEAU else regarder(scene, tables, poses, debuts)
    print('%d vues, les moins bonnes : %s (%.0f s)' % (len(vues), sorted((v[2], k) for k, v in vues.items())[:8], time.time() - T0), flush=True)
    lumieres = rayons(scene, poses)
    eclairer(scene)
    allumer(scene, Q.lampes(poses) if NIVEAU else [(deplacer(np.array([GLOBES[p.objet]], np.float32), p)[0], LUMIERE['braise']['etabli'] if (p.x, p.z) == Q.ETABLI or (p.objet == 'lampe-posee' and p.y < 1) else LUMIERE['braise']['auberge'] if p.objet == 'lampe-posee' else 1) for p in poses if p.objet in GLOBES])
    seuls = []
    def alleger():
        """Chaque modèle une fois, répété à ses places : d'un seul bloc, les millions de triangles du quartier et leur arbre de rayons demandent
        plus d'un Go au calcul. Chaque exemplaire est rétréci de 0,1 mm par côté : deux pièces collées ne tombent plus juste au même endroit une
        fois répétées, et leurs faces cachées l'une contre l'autre prenaient le jour."""
        vieux, formes, serre = ob.data, {}, {}
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(vieux)
        C = Matrix(BLENDER.tolist()).to_4x4()
        for p in poses[:premier]:
            cle = p.objet, p.peinture
            if cle not in formes:
                points, coins = soudes[p.objet]
                o = maillage('.'.join(map(str, cle)), points, None, coins.ravel().astype(np.int32))
                bas, haut = points.min(0), points.max(0)
                centre, moins = Matrix.Translation(((bas + haut) / 2).tolist()), 1 - 0.0002 / np.maximum(haut - bas, 0.004)
                serre[cle] = centre @ Matrix.Diagonal((*moins.tolist(), 1)) @ centre.inverted()
            else:
                o = bpy.data.objects.new(p.objet, formes[cle])
                scene.collection.objects.link(o)
            formes[cle] = o.data
            o.matrix_world = C @ Matrix.Translation((p.x, p.y, p.z)) @ Matrix.Rotation(math.radians(p.cap), 4, 'Y') @ Matrix.Diagonal((*p.etire, 1)) @ serre[cle] @ C.inverted()
            seuls.append(o)
        bpy.context.view_layer.update()
        print('%d formes a leurs places (%.0f s)' % (len(formes), time.time() - T0), flush=True)
    sondes, cle = None, partiel.signer(signature, dens, cles, PASSES) + '.'
    gardees = os.path.join(SORTIE, AVANT + 'sondes.%snpz' % cle)
    if '--reprendre' in ARGS and os.path.exists(gardees):
        with np.load(gardees) as f:
            sondes = f['sondes'], f['dedans']
        alleger()
    elif '--sans-sondes' not in ARGS:
        for vieux in glob.glob(os.path.join(SORTIE, AVANT + 'sondes.*.npz')):          # avant d'écrire l'image : sondes.webp va toujours avec celui qui reste
            os.remove(vieux)
        sondes = sonder(scene, SONDES['debut'], SONDES['nombre'], os.path.join(SORTIE, AVANT + 'sondes.webp'), alleger, base and base['sondes'], zones_touchees)
        if not base:
            np.savez(gardees, sondes=sondes[0], dedans=sondes[1])
    else:
        alleger()
    if '--sans-lumiere' not in ARGS:
        neutre = NOMS_TEINTES.index('peinture')
        def mats(p):
            m = tables[p.objet]['mat'][::3].copy()
            if p.peinture:
                m[m[:, 1] == neutre, 1] = NOMS_TEINTES.index(p.peinture)
            m[m[:, 0] == PAPIER] = RANGS['toile'], NOMS_TEINTES.index('papier')
            return m
        couleurs, sortes, faites, prises, montes = {}, list(RANGS), set(), [], []
        for p, o in zip(poses, seuls):
            if o.data.name in faites:
                continue
            faites.add(o.data.name)
            paires, rang = np.unique(mats(p), axis=0, return_inverse=True)
            for a, b in paires.tolist():
                h = TEINTES[NOMS_TEINTES[b]]
                if (a, b) not in couleurs:
                    couleurs[a, b] = matiere('seul.%d.%d' % (a, b), lineaire(h) if h else MOYENNES[sortes[a]], None)
                o.data.materials.append(couleurs[a, b])
            o.data.polygons.foreach_set('material_index', rang.ravel().astype(np.int32))
        # Un calcul partiel range ce qu'il recuit dans une petite image à part, recopiée ensuite à sa place.
        if base:
            large = max([512, math.ceil(math.sqrt(sum(l * h for l, h in (tailles[i] for i in refaire))) * 1.05), *(tailles[i][0] for i in refaire)])
            rangs, haut = ranger([tailles[i] for i in refaire], large)
            coins, cote = dict(zip(refaire, rangs)), (large, max(1, haut))
        else:
            coins, cote = dict(enumerate(places)), (TAILLE, TAILLE)
        def a_la_bande(y0, y1):
            """Ce qui reçoit sa lumière dans cette bande, d'un bloc et à la place de ses exemplaires répétés."""
            while montes:
                o = montes.pop()
                vieux = o.data
                bpy.data.objects.remove(o)
                bpy.data.meshes.remove(vieux)
            while prises:
                scene.collection.objects.link(prises.pop())
            ici = [i for i, (_, y) in coins.items() if y < y1 and y + tailles[i][1] > y0]
            lots = []
            for nom, suite in ('quartier', [i for i in ici if i < premier]), ('papiers', [i for i in ici if i >= premier]):
                if suite:
                    montes.append(monter(nom, [poses[i] for i in suite], np.concatenate([(tables[poses[i].objet]['lum'] + np.float32(coins[i])) / np.float32(cote) for i in suite])))
                    lots.append((montes[-1], np.concatenate([mats(poses[i]) for i in suite])))
            for i in ici:
                if i < premier:
                    scene.collection.objects.unlink(seuls[i])
                    prises.append(seuls[i])
            return lots
        plein = np.zeros((TAILLE, TAILLE), bool)
        pans = {nom: couvrir(t['lum'].reshape(-1, 3, 2), *plis[nom][1]) for nom, t in tables.items()}
        for p, (x, y), (l, h) in zip(poses, places, tailles):
            plein[y:y + h, x:x + l] |= pans[p.objet]
        chemin = os.path.join(SORTIE, AVANT + 'lumiere.webp')
        tout = cuire_brut(scene, None, None, cote, chemin, a_la_bande=a_la_bande, cle=cle) if refaire else None
        if base:
            neuf, a_refaire = np.zeros((TAILLE, TAILLE, 3), np.float16), set(refaire)
            for i, (c, (x, y), (l, h)) in enumerate(zip(cles, places, tailles)):
                source, (a, b) = (tout, coins[i]) if i in a_refaire else (base['image'], base['poses'][c][1][:2])
                neuf[y:y + h, x:x + l] = source[b:b + h, a:a + l]
            tout = neuf
        if sondes:
            partiel.garder(garde, signature, dens, cles, boites, places, tailles, tout, sondes)
        finir(scene, tout, chemin, lisse=True, plein=plein)

    glb = os.path.join(SORTIE, DECOR + '.glb')
    taille = lambda nom: np.array(plis[nom][1], np.float32)
    # Le repère glTF part du haut de l'image : le second nombre de lumière est retourné ici, une fois pour toutes.
    n = ecrire(glb, {nom: {'P': t['P'], 'uv': t['uv'], 'lum': np.array((0, 1)) + t['lum'] / taille(nom) * (1, -1), 'mat': t['mat'], 'col': t['col']} for nom, t in tables.items()}, PAS, PAS_UV, pas_lum=32, tasse=True)  # un quinzième de point de l'image de lumière
    rang = {nom: i for i, nom in enumerate(noms)}
    r4 = lambda v: round(float(v), 4)
    donnees = {
        'destruction': D, 'pixelsParMetre': round(dens, 1), 'sondes': SONDES,
        'zones': zones, 'rayons': lumieres, 'papiers': premier,
        'objets': {nom: {'triangles': len(o.tris), 'forme': partiel.signer(tables[nom]['P']), 'boite': [r4(v) for v in tables[nom]['P'].max(0) - tables[nom]['P'].min(0)], 'volumes': o.volumes} for nom, o in faits.items()},
        # Une pose : rang de l'objet, x, y, z, cap, étirement (3), rang de la teinte de l'enduit, rectangle de lumière (x, y, large, haut ; origine en haut).
        'poses': [[rang[p.objet], r4(p.x), r4(p.y), r4(p.z), round(p.cap, 1), *map(r4, p.etire), NOMS_TEINTES.index(p.peinture or 'peinture'), *(round(v / TAILLE, 6) for v in (rx, TAILLE - ry - plis[p.objet][1][1], *plis[p.objet][1]))]
                  for p, (rx, ry) in zip(poses, places)],
        'fiches': [{**{k: f[k] for k in ('nom', 'modeles', 'lieu', 'temps', 'pourquoi', 'source')}, 'oeil': vues[f['nom']][0], 'cible': vues[f['nom']][1]} for f in FICHES],
    }
    with open(os.path.join(SORTIE, DECOR + '.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(donnees, f, ensure_ascii=False, separators=(',', ':'))
    gros = sorted(((len(o.tris) * sum(p.objet == nom for p in poses), len(o.tris), nom) for nom, o in faits.items()), reverse=True)[:14]
    print('les plus lourds, poses comprises : %s' % gros)
    print('%s.glb : %d octets, %d sommets (%.0f s)' % (DECOR, os.path.getsize(glb), n, time.time() - T0), flush=True)


if __name__ == '__main__':
    principal()
