# Où chaque pièce se pose au temple (niveau 3, #123). Les blocs, leurs habits et les objets viennent de la carte du jeu (temple.json, écrit par `npm run village`) ;
# ici, chaque bloc devient un modèle à sa taille (objets_temple.py), et s'ajoute ce que la partie ne connaît pas : toit, charpente, flancs des terrasses, lanternes, colline.
# Même contrat que quartier.py et village.py pour fabriquer.py (`--niveau temple`).
import json, math, os

import objets_temple as O
import objets_village as Vi
from quartier import Pose, bruit

ICI = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(ICI, 'temple.json'), encoding='utf8'))
ETAGE = 5.0
COUR, TERRASSE = PLAN['cour'], PLAN['terrasse']
PLAFOND = TERRASSE + 4.6
SONDES = {'debut': [3.5, 11.5], 'nombre': [93, 107]}
MODELES = {}
MEUBLES_NOMS, PLANTES, CASSABLES, ETABLI = set(), set(), set(), None
HAUT_BAIE = 2.5
BAIES = []                                                   # la nuit, aucun rayon de soleil
# Les lanternes : (x, hauteur du clou, z, fois la lampe commune).
LAMPIONS = [(x, 10.1, z, 26) for x in (43.4, 56.6) for z in (51.2, 57.8)] + [(50, 10.0, 48.4, 30), (50, 10.0, 60.4, 30)] + [(x, 9.6, 66.8, 26) for x in (41, 50, 59)] + [(x, 9.6, 43.3, 22) for x in (41, 59)] \
    + [(35.2, 9.4, 54, 22), (64.8, 9.4, 54, 22)] + [(30, 8.1, 79.6, 16), (70, 8.1, 79.6, 16), (29, 8.1, 33.2, 16), (71, 8.1, 33.2, 16), (25, 2.95, 101.4, 14), (75, 2.95, 101.4, 14)] \
    + [(46.4, 7.9, 88.6, 22), (53.6, 7.9, 88.6, 22), (78.6, 7.9, 54.4, 20), (78.6, 7.9, 60.6, 20), (21.4, 7.9, 54.4, 20), (21.4, 7.9, 60.6, 20), (46.9, 7.9, 27.4, 20), (53.1, 7.9, 27.4, 20)]
PIERRES = [(44.6, COUR, 74), (55.4, COUR, 74), (44.6, COUR, 84.6), (55.4, COUR, 84.6), (30.4, COUR, 48.6), (30.4, COUR, 59.4), (69.6, COUR, 48.6), (69.6, COUR, 59.4), (42.4, COUR, 38), (24, COUR, 36.8), (76, COUR, 36.8), (24, COUR, 74.4), (76, COUR, 74.4),
           (43, 0, 107), (57, 0, 107), (30, 0, 95), (70, 0, 95), (10, 0, 108), (90, 0, 108), (19.4, COUR, 50.8), (19.4, COUR, 64.2), (6.6, COUR, 34), (6.6, COUR, 82), (93, COUR, 57), (81, COUR, 48), (81, COUR, 68), (92, COUR, 88), (44, COUR, 22.6), (56, COUR, 24.6), (22.6, COUR, 21), (78, COUR, 21), (92, COUR, 20)]
BANNIERES = [(x, PLAFOND - 0.5, 64.24, 0) for x in (38, 45.5, 54.5, 62)] + [(x, 9.9, 45.24, 0) for x in (46.6, 53.4)]
SPIRALES = [(47, 11.7, 52), (53, 11.7, 52), (50, 11.9, 55), (46.4, 11.7, 57.6), (53.6, 11.7, 57.6)]


def faire(nom, f, *a, **k):
    MODELES.setdefault(nom, lambda d: f(nom, *a, d, **k))
    return nom


cote = lambda v: ('%.2f' % v).rstrip('0').rstrip('.').replace('.', '_')      # three ôte les points des noms


def structure():
    P, vus, avant = [], set(), None
    pose = lambda nom, x, y, z, cap=0, peinture=None: P.append(Pose(nom, round(x, 3), round(y, 3), round(z, 3), cap, (1, 1, 1), peinture, None))
    une_fois = lambda cle: cle not in vus and not vus.add(cle)
    for i, b in enumerate(PLAN['blocs']):
        h, (x, y, z), (l, t, p) = b['habit'], b['centre'], b['taille']
        bas, haut, couche = y - t / 2, y + t / 2, l >= p
        L, ep, cap = (l, p, 0) if couche else (p, l, 90)
        v = int(3 * bruit(i, 'v'))
        if h == 'terre':
            pose(faire('terre-%sx%s-%d' % (cote(l), cote(p), v), O.terre, l, p), x, haut, z)
        elif h in ('dalles', 'terrasse'):
            pose(faire('dalles-%s%sx%s-%d' % ('t-' if h == 'terrasse' else '', cote(l), cote(p), v), O.dalles, l, p, grand=1.3 if h == 'terrasse' else 1.0, ton=0.6 if h == 'terrasse' else 0.5), x, haut, z)
        elif h in ('marches', 'escalier', 'chemin') or (h == 'echafaudage' and b['type'] == 'rampe'):
            a = b.get('pente') or b['penteNord']
            sens = (0 if a > 0 else 180) if 'pente' in b else (90 if a > 0 else -90)
            a, long, large = abs(a), *((l, p) if 'pente' in b else (p, l))
            sol, monte = round(long * math.cos(a), 3), round(long * math.sin(a), 3)
            ux, uz = math.cos(math.radians(sens)), -math.sin(math.radians(sens))
            mx, mz, my = x - ux * math.sin(a) * t / 2, z - uz * math.sin(a) * t / 2, y + math.cos(a) * t / 2 - monte / 2
            if h == 'echafaudage':
                pose(faire('echafaudage-rampe-%d' % (my > 6), O.rampe_bambou, sol, monte, large, pied=round(my - COUR, 3)), mx, my, mz, sens)
            else:
                pose(faire('marches-%s%sx%sx%s-%d' % ('terre-' if h == 'chemin' else '', cote(sol), cote(monte), cote(large), v % 2), O.marches, sol, monte, large, rondins=h == 'chemin'), mx, my, mz, sens)
        elif h == 'echafaudage':
            pose(faire('plateforme-%sx%s' % (cote(l), cote(p)), O.plateforme, l, p, round(haut - COUR, 3)), x, haut, z)
        elif h in ('balustrade', 'margelle'):
            pose(faire('%s-%s' % (h, cote(L)), O.balustrade, L, simple=h == 'margelle'), x, bas, z, cap)
        elif h == 'garde-bambou':
            pose(faire('garde-bambou-%s' % cote(L), O.garde_bambou, L), x, bas, z, cap)
        elif h == 'mur-brique':
            pose(faire('mur-brique-%sx%sx%s' % (cote(L), cote(t), cote(ep)), O.mur_brique, L, t, ep), x, bas, z, cap)
        elif h == 'linteau':
            if avant == 'mur-planches':
                pose(faire('linteau-planches-%sx%s' % (cote(L), cote(t)), Vi.linteau_planches, L, t), x, bas, z, cap, 'argile')
            elif avant == 'enceinte':
                pose(faire('linteau-enceinte-%sx%s' % (cote(L), cote(t)), O.enceinte, L, t, ep, troue=False), x, bas, z, cap) if t > 1.2 else pose(faire('linteau-temple-e-%sx%s' % (cote(L), cote(t)), O.linteau, L, t, ep), x, bas, z, cap)
            else:
                pose(faire('linteau-temple-%sx%sx%s' % (cote(L), cote(t), cote(ep)), O.linteau, L, t, ep, riche=t > 1), x, bas, z, cap)
        elif h == 'colonne':
            pose(faire('colonne-temple', O.colonne, t), x, bas, z)
        elif h == 'enceinte':
            n = max(1, math.ceil(L / 7))                     # en morceaux : une pièce trop longue prend sa lumière d'un seul tenant
            for k in range(n):
                d = -L / 2 + L * (k + 0.5) / n
                pose(faire('enceinte-%s-%d' % (cote(L / n), k % 2), O.enceinte, L / n, t, ep), x + (d if couche else 0), bas, z + (0 if couche else d), cap)
        elif h == 'breche':
            pose(faire('breche', O.enceinte, L, t, ep, troue=True), x, bas, z, cap)
            pose('eboulis-temple', x, COUR, z, 0)
        elif h == 'toit-pavillon':
            pose(faire('toit-pavillon-%sx%s' % (cote(l), cote(p)), Vi.toit_tuiles, l - 1.2, p - 1.2), x, bas, z)
        elif h == 'rocher':
            pose(faire('rocher-%d' % i, O.rocher, l, t, p), x, bas, z)
        elif h == 'limon':
            pose(faire('limon-%s%sx%s' % ('large-' if ep > 0.4 else '', cote(L), cote(t)), O.limon, L, t), x, bas, z, cap)
        elif h == 'mur-planches':
            pose(faire('mur-planches-%sx%s' % (cote(L), cote(t)), Vi.mur_planches, L, t), x, bas, z, cap + (180 if (z < 101 if couche else x in (20, 70)) else 0), 'argile')
        elif h == 'toit-hangar':
            pose(faire('toit-tole-%sx%s' % (cote(l), cote(p)), Vi.toit_tole, l, p), x, bas, z)
        elif h not in ('toit', 'pignon', 'falaise', 'soutenement'):      # ceux-là sont posés d'un bloc par `tout`
            raise ValueError('habit inconnu : %s' % h)
        if h != 'linteau':
            avant = h
    return P


def tout():
    P = structure()
    poser = lambda nom, x, y, z, cap=0, peinture=None: P.append(Pose(nom, round(x, 3), round(y, 3), round(z, 3), round(cap, 1), (1, 1, 1), peinture, None))
    # La grande salle, d'une pièce : le toit, sa charpente, ses pignons.
    for z, cap in ((48.2, -90), (61.8, 90)):
        poser('toit-pan', 50, PLAFOND, z, cap)
    poser('faitage', 50, PLAFOND + 3.2, 55)
    poser('charpente', 50, PLAFOND, 55)
    for x, cap in ((33.45, -90), (66.55, 90)):
        poser('pignon-oreille', x, PLAFOND, 55, cap)
    for x, cap in ((37, -90), (63, 90)):
        poser('pignon', x, PLAFOND, 54.8, cap)
    # Le portail du sud : du quai, c'est lui qu'on voit, la grande salle est cachée par le mur.
    poser('portail', 50, COUR, 88)
    poser(faire('toit-portail-bas', Vi.toit_tuiles, 8.6, 2.2), 50, COUR + 4.25, 88)
    poser(faire('toit-portail-haut', Vi.toit_tuiles, 6.6, 1.8), 50, COUR + 8.4, 88)
    # Les flancs : la terrasse, le mur de soutènement, le quai.
    for a, b, z, cap in ((32, 44, 70, 0), (56, 68, 70, 0), (32, 43, 40, 180), (57, 68, 40, 180)):
        poser(faire('socle-%sx1' % cote(b - a), O.socle, b - a, 1.0), (a + b) / 2, TERRASSE, z, cap)
    for a, b, x, cap in ((40, 50, 32, -90), (58, 70, 32, -90), (40, 50, 68, 90), (58, 70, 68, 90)):
        poser(faire('socle-%sx1' % cote(b - a), O.socle, b - a, 1.0), x, TERRASSE, (a + b) / 2, cap)
    for x, z, cap in ((44, 71.2, -90), (56, 71.2, 90), (43, 38.8, -90), (57, 38.8, 90)):
        # le triangle de pierre au flanc des volées
        nord = z < 55
        poser(faire('cote-marches-%d' % (nord != (cap > 0)), O.cote_marches, 2.4, 1.0) if nord == (cap < 0) else faire('cote-marches-r', cote_retourne), x, COUR, z, cap)
    for z, cap in ((50, 180), (58, 0)):
        for x in (30.8, 69.2):
            gauche = x < 50
            poser(faire('cote-marches-1', O.cote_marches, 2.4, 1.0) if gauche == (cap == 0) else faire('cote-marches-r', cote_retourne), x, COUR, z, cap)
    for a, b in ((-24, -10), (-10, 4), (4, 8), (14, 24), (24, 34), (34, 44), (56, 66), (66, 76), (76, 86), (92, 96), (96, 110), (110, 124)):
        poser(faire('socle-%sx5' % cote(b - a), O.socle, b - a, 5.0), (a + b) / 2, COUR, 92.5, 0)
    for k in range(-3, 15):
        poser(faire('socle-8x1_6', O.socle, 8, 1.6), 8 * k + 4 - 0.0, 0, 114, 0)
    # Au-delà des murs invisibles : la même terre, le même quai, des arbres.
    for x in (-10, 110):
        for z in (32, 72):
            poser(faire('terre-loin', O.terre, 28, 40), x, COUR, z)
        poser(faire('dalles-loin', O.dalles, 28, 21.4, grand=2.8), x, 0, 103.3)
    for k in (-1, 0, 1):
        poser(faire('falaise-%d' % (k + 1), O.falaise, k), 50 + 50 * k, COUR, 12.4)
    for k in range(46):
        ouest = k % 2 == 0
        x, z = (2.2 - 17 * bruit(k, 'ax')) if ouest else (97.8 + 17 * bruit(k, 'ax')), 14 + 76 * ((k // 2) + 0.5 * bruit(k, 'az')) / 23
        poser(faire('arbre-loin-%d' % (k % 4), O.arbre_loin), x, COUR, z, 360 * bruit(k))
    for x, z in ((7, 40), (6.6, 52), (6.4, 66), (6.8, 76), (20, 70), (7, 24), (18, 16), (88, 34), (94, 40), (94.4, 74), (82, 86), (30, 25), (63, 25.6)):
        poser('bambou', x, COUR, z, 360 * bruit(x, z))
    for objet, x, z, cap, *reste in PLAN['objets']:
        y = reste[1] if len(reste) > 1 and reste[1] else 0
        if objet == 'bambous':
            for k in range(2):
                poser('bambou', x + (0.45 if k else -0.45), y, z + (0.4 if k else -0.4), 360 * bruit(x, z, k))
        else:
            poser({'autel': 'autel-temple'}.get(objet, objet), x, PLAN['riviere'] if objet == 'barque' else y, z, cap)
    for k in range(16):                                      # l'étang
        poser(faire('lotus-%d' % (k % 3), O.lotus), 9.6 + 6.8 * bruit(k, 'lx'), PLAN['etang'], 38 + 40 * (k + bruit(k, 'lz')) / 16, 360 * bruit(k, 'lc'))
    for a, b in ((36, 80),):
        for x, cap in ((8, 90), (18, -90)):
            for k in range(4):
                poser(faire('socle-11x1', O.socle, 11, 1.0), x, COUR, 41.5 + 11 * k, cap)
        for z, cap in ((36, 0), (80, 180)):
            poser(faire('socle-10x1', O.socle, 10, 1.0), 13, COUR, z, cap)
    for k in range(11):
        poser(faire('fond-etang', O.terre, 10, 4), 13, COUR - 0.6, 38 + 4 * k)
    for x, y, z, _ in LAMPIONS:
        poser('lampion-temple', x, y, z)
    for x, y, z in PIERRES:
        poser('lanterne-pierre', x, y, z)
    for x, y, z in SPIRALES:
        poser('spirale', x, y, z)
    for k, (x, y, z, cap) in enumerate(BANNIERES):
        poser(faire('banniere-%d' % (k % 2), O.banniere, teinte='indigo' if k % 2 else 'chair'), x, y, z, cap)
    for x, z, cap in ((50, 88.3, 0), (50, 27.7, 0), (78.3, 57.5, 90), (21.7, 57.5, 90)):
        poser('clochettes', x, COUR + 3.05, z, cap)
    return P, []


def cote_retourne(nom, d):
    """Le même triangle, vu quand la volée monte de l'autre côté."""
    o = O.Objet(nom, d)
    O.Rep(o, mat='dalle', teinte='brut', usure=0.5, mousse=0.5, ton=0.44).poly([(-1.2, -0.05, 0), (1.2, -0.05, 0), (1.2, 0.02, 0), (-1.2, 1.0, 0)])
    return o


def lampes(poses):
    """Les lampes allumées, pour cuisson.allumer : le milieu du verre, combien de fois la lampe commune, à quelle distance du milieu part la lumière."""
    fois = {(round(x, 3), round(z, 3)): f for x, _, z, f in LAMPIONS}
    return [((p.x, p.y - 0.36, p.z), fois[p.x, p.z], 0.38) for p in poses if p.objet == 'lampion-temple'] + [((p.x, p.y + 1.21, p.z), 9, 0.2) for p in poses if p.objet == 'lanterne-pierre']


def SECONDAIRE():
    """Ce qu'on ne voit jamais de près prend moins de place dans l'image de lumière."""
    parts = {'terre-loin': 0.15, 'dalles-loin': 0.15, 'falaise': 0.25, 'arbre-loin': 0.25, 'pignon-oreille': 0.5, 'toit-pan': 0.4, 'faitage': 0.5, 'lotus': 0.4, 'margelle': 0.6, 'charpente': 0.6, 'toit-pavillon': 0.6,
             'socle-14x5': 0.3, 'socle-8x1_6': 0.35, 'socle-11x1': 0.5, 'fond-etang': 0.3, 'marches-terre': 0.7, 'garde-bambou': 0.5, 'echafaudage': 0.6, 'plateforme': 0.6, 'toit-tole': 0.5, 'spirale': 0.5, 'rocher': 0.6, 'eboulis': 0.7}
    noms = [*MODELES, *O.OBJETS]
    return {nom: part for nom in noms for debut, part in parts.items() if nom.startswith(debut)}


def controle(P):
    print(len(P), 'poses,', len({p.objet for p in P}), 'modèles')
