# Où chaque pièce se pose dans le village flottant (niveau 2, #121). Les blocs, leurs habits et les objets viennent de la carte du jeu (village.json, écrit par `npm run village`) ;
# ici, chaque bloc devient un modèle à sa taille (objets_village.py), et s'ajoute ce que la partie ne connaît pas : flancs des pontons, pieux, lanternes, maisons du fond.
# Même contrat que quartier.py pour fabriquer.py (`--niveau village`).
import json, math, os

import objets_village as O
from quartier import Pose, bruit

ICI = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(ICI, 'village.json'), encoding='utf8'))
ETAGE = 4.0
SONDES = {'debut': [3.5, 2.5], 'nombre': [165, 119]}
MODELES = {}
# Les listes de quartier.py qui n'ont pas d'objet ici.
MEUBLES_NOMS, PLANTES, CASSABLES, ETABLI = set(), set(), set(), None
# Les portes où entre le soleil bas : (axe du mur, sa place, début, fin, pied).
HAUT_BAIE = 2.5
BAIES = [('z', 60, 19.5, 23, 0), ('z', 98, 19.5, 23, 0), ('x', 29, 70.5, 73.5, 0), ('x', 29, 84, 87, 0), ('z', 33.6, 16.6, 18.8, 0), ('x', 20, 36, 38.4, 0), ('z', 72.1, 21, 24, ETAGE), ('x', 25.5, 75, 78, ETAGE), ('x', 25.5, 81, 84, ETAGE),
         ('x', 54.5, 17.6, 20, 0), ('z', 35.1, 50, 52.4, 0), ('x', 54.5, 40.6, 43, 0), ('z', 35.1, 64, 66.4, 0), ('z', 107.5, 105, 107.6, 0), ('x', 105.7, 24.4, 26.8, 0)]
# Les lampions allumés : (x, z, hauteur du clou, fois la lampe commune). Un par pièce fermée ; la salle du restaurant en a cinq.
LAMPIONS = [(66, 22.4, 3.38, 4), (74, 24.4, 3.38, 4), (80, 20.6, 3.38, 4), (86.6, 24.6, 3.38, 4), (93.8, 21.4, 3.38, 5), (76, 23.4, 7.2, 4), (82, 21.8, 7.2, 4), (92, 22.5, 6.6, 0), (37, 17.8, 3.2, 3),
            (20.5, 51.4, 3.2, 3), (39.7, 51.4, 3.2, 3), (20.5, 66, 3.2, 3), (39.7, 66, 3.2, 3), (18.2, 58.7, 3.2, 3), (23.5, 103.7, 3.2, 3), (111, 106.4, 3.6, 3), (116.6, 106.4, 3.6, 3), (150, 22.5, 4.05, 3)]
# Les cordes de lanternes en travers des pontons : (x, z, longueur, cap). Leurs perches sont dans l'eau.
GUIRLANDES = [(46, 20.5, 5.5, 90), (53.5, 20.5, 5.5, 90), (105.5, 20.5, 5.5, 90), (113, 20.5, 5.5, 90), (120, 20.5, 5.5, 90), (29.5, 31, 5.5, 0), (29.5, 41, 5.5, 0), (29.5, 74.5, 5.5, 0), (29.5, 84, 5.5, 0),
              (72.5, 37, 5.5, 0), (72.5, 47, 5.5, 0), (72.5, 65, 5.5, 0), (72.5, 75, 5.5, 0), (72.5, 85, 5.5, 0), (140, 41, 6.5, 0), (127, 91, 6.5, 90), (66, 100.5, 5.5, 90), (76, 100.5, 5.5, 90), (56, 58.5, 5.5, 90)]
# Au-delà du mur invisible : des maisons, leurs barques. L'est reste ouvert, le bateau en vient.
LOIN = [(28, -16, 12), (52, -24, -8), (86, -18, 5), (118, -26, -14), (-16, 34, 84), (-22, 60, 96), (-15, 92, 80), (34, 140, 176), (70, 146, 190), (104, 139, 171), (140, 148, 184), (186, 24, -86), (190, 104, -98)]
BARQUES = [(38, -9, 20), (70, -12, -30), (-8, 48, 70), (-9, 76, 110), (52, 131, 10), (88, 130, -15), (122, 131, 24), (176, 40, 80), (178, 92, 64), (155, 10, 34), (160, 112, -40), (120, 40, 130), (113, 74, 40), (58, 70, 14), (62, 82, 100), (126, 112, 60),
           (34, 28.3, 92), (47, 24.4, 88), (54, 16.6, 95), (76, 10.6, 86), (99, 33.6, 93), (107, 16.6, 84), (69, 41, 2), (76.4, 55, -4), (68.7, 82, 6), (76.4, 70, 178), (12.7, 48, 3), (12.6, 63.5, -5), (47.4, 53, 4), (36, 72.4, 88), (20, 72.5, 95), (26, 79, 2), (33.4, 76, -6), (12.7, 100, 4), (20, 111.4, 92), (56, 111.5, 86), (77, 104.5, 93), (92, 111.4, 88), (114, 111.5, 94), (129, 95.4, 85), (144.4, 90, 3), (152, 38.4, 90), (158.4, 31, 5), (135.6, 47, 2), (56, 62.4, 93), (40, 86.6, 88)]
# L'enseigne du bateau-restaurant, au-dessus de ses quatre portes : (x, z, cap).
ENSEIGNES = [(59.86, 21.25, -90), (98.14, 21.25, 90), (79, 15.86, 180), (72, 29.14, 0), (85.5, 29.14, 0)]


def faire(nom, f, *a, **k):
    MODELES.setdefault(nom, lambda d: f(nom, *a, d, **k))
    return nom


cote = lambda v: ('%.2f' % v).rstrip('0').rstrip('.').replace('.', '_')      # three ôte les points des noms


def couper_bord(p):
    """Les morceaux du tour d'un ponton qui donnent sur l'eau : (x, z, longueur, cap du dehors)."""
    autres = [(q['x'], q['z']) for q in PLAN['pontons'] if q is not p] + [([t['centre'][0] - t['taille'][0] / 2, t['centre'][0] + t['taille'][0] / 2], [97, 101]) for t in PLAN['travees'].values()]
    for axe, place, s, cap in (('x', p['z'][0], -1, 180), ('x', p['z'][1], 1, 0), ('z', p['x'][0], -1, -90), ('z', p['x'][1], 1, 90)):
        (a, b) = p[axe]
        colles = sorted((q[0 if axe == 'x' else 1]) for q in autres for t in [q[1 if axe == 'x' else 0]] if t[0] - 0.01 < place < t[1] + 0.01 and t[0] - 0.01 <= place + s * 0.1 <= t[1] + 0.01)
        u, libres = a, []
        for c, d in colles:
            if d <= u or c >= b:
                continue
            if c > u + 0.05:
                libres.append((u, c))
            u = max(u, d)
        if u < b - 0.05:
            libres.append((u, b))
        for c, d in libres:
            n = max(1, math.ceil((d - c) / 4.05))
            for k in range(n):
                m, l = c + (d - c) * (k + 0.5) / n, (d - c) / n
                yield (m, place, l, cap) if axe == 'x' else (place, m, l, cap)


def structure():
    P = []
    pose = lambda nom, x, y, z, cap=0, peinture=None: P.append(Pose(nom, round(x, 3), round(y, 3), round(z, 3), cap, (1, 1, 1), peinture, None))
    dedans = lambda x, z: next((p for p in PLAN['pontons'] if p['x'][0] <= x <= p['x'][1] and p['z'][0] <= z <= p['z'][1]), None)
    toits = [b for b in PLAN['blocs'] if b['habit'] in ('toit-tole', 'toit-tuiles')] + [{'centre': [150, 4.2, 22.5], 'taille': [8.7, 0.25, 9.7], 'habit': 'chateau'}]
    dernier = None
    for i, b in enumerate(PLAN['blocs']):
        h, (x, y, z), (l, t, p) = b['habit'], b['centre'], b['taille']
        bas, haut, couche = y - t / 2, y + t / 2, l >= p
        L, cap = (l, 0) if couche else (p, 90)               # la longueur le long de x, un quart de tour si elle court du nord au sud
        toit = next((k for k, q in enumerate(toits) if abs(x - q['centre'][0]) < q['taille'][0] / 2 and abs(z - q['centre'][2]) < q['taille'][2] / 2 and q['centre'][1] > y), None)
        couleur = O.FACADES[(toit or 0) * 2 % len(O.FACADES)]
        if toit is not None:                                 # le côté peint d'un mur est celui du dehors
            c = toits[toit]['centre']
            if (z < c[2] if couche else x < c[0]):
                cap += 180
        if h == 'ponton':
            q = dedans(x, z)
            sud = q['z'][1] - q['z'][0] > q['x'][1] - q['x'][0]      # les planches sont en travers de la marche
            a, c = (p, l) if sud else (l, p)
            pose(faire('ponton-%sx%s-%d' % (cote(a), cote(c), int(3 * bruit(i, 'v'))), O.ponton, a, c), x, 0, z, (90 if sud else 0) + 180 * (bruit(i) < 0.5))
        elif h in ('mur-planches', 'cloison'):
            dernier = h
            pose(faire('mur-planches-%sx%s-%d' % (cote(L), cote(t), i % 2), O.mur_planches, L, t), x, bas, z, cap, 'ivoire' if h == 'cloison' else couleur)
        elif h == 'mur-laque':
            dernier = h
            pose(faire('mur-laque-%sx%s' % (cote(L), cote(t)), O.mur_laque, L, t), x, bas, z, cap)
        elif h == 'linteau':
            laque = dernier == 'mur-laque'
            pose(faire('linteau-%s-%sx%s' % ('laque' if laque else 'planches', cote(L), cote(t)), O.linteau_laque if laque else O.linteau_planches, L, t), x, bas, z, cap, None if laque else couleur)
            if not laque and L < 3 and bas < 3:              # un auvent de toile au-dessus de chaque porte des maisons
                a = math.radians(cap)
                teinte = ('chair', 'indigo', 'ocre', 'jade')[i % 4]
                pose(faire('auvent-%s-%s' % (cote(L + 0.6), teinte), O.auvent, L + 0.6, teinte=teinte), x + 0.12 * math.sin(a), bas + 0.02, z + 0.12 * math.cos(a), cap)
        elif h == 'palissade':
            dernier = h
            pose(faire('palissade-%s' % cote(L), O.palissade, L, t), x, bas, z, cap)
        elif h == 'toit-tole':
            pose(faire('toit-tole-%sx%s' % (cote(l), cote(p)), O.toit_tole, l, p), x, bas, z)
        elif h == 'toit-tuiles':
            pose(faire('toit-tuiles', O.toit_tuiles, l, p), x, bas, z)
        elif h == 'rambarde':
            laque = 59 < x < 99 and 15 < z < 30
            pose(faire('rambarde-%s%s' % ('laque-' if laque else '', cote(L)), O.rambarde, L, laque=laque), x, bas, z, 90 if not couche else 0)
        elif h in ('rambarde-pente', 'arche', 'passerelle', 'escalier') and ('pente' in b or 'penteNord' in b):
            a = b.get('pente') or b['penteNord']
            sens = (0 if a > 0 else 180) if 'pente' in b else (90 if a > 0 else -90)      # vers où elle monte
            a, long, large = abs(a), (l, p)[couche ^ ('pente' in b)] if h != 'rambarde-pente' else p, min(l, p) if h != 'escalier' and h != 'passerelle' else None
            if h in ('escalier', 'passerelle', 'arche'):
                long, large = (l, p) if 'pente' in b else (p, l)
            sol, monte = long * math.cos(a), long * math.sin(a)
            # Le milieu du dessus : le bloc est épais, on remonte d'une demi-épaisseur le long de sa normale.
            ux, uz = math.cos(math.radians(sens)), -math.sin(math.radians(sens))
            mx, mz, my = x - ux * math.sin(a) * t / 2, z - uz * math.sin(a) * t / 2, y + math.cos(a) * t / 2
            if h == 'rambarde-pente':
                pose(faire('rambarde-pente-%s' % cote(sol), O.rambarde, sol, monte=monte), x, y - 0.5 - monte / 2, z, sens)
            elif h == 'escalier':
                pose(faire('escalier-%sx%s' % (cote(sol), cote(monte)), O.escalier, sol, monte, large), mx, my - monte / 2, mz, sens)
            else:
                pose(faire('%s-%sx%sx%s' % (h, cote(sol), cote(monte), cote(large)), O.passerelle, sol, monte, large, arche=h == 'arche'), mx, my - monte / 2, mz, sens)
        elif h == 'arche':
            pose(faire('tablier-%sx%s' % (cote(p), cote(l)), O.tablier, p, l), x, haut, z, 90)
        elif h == 'pieu':
            pose(faire('pieu-haut-%s' % cote(t), O.pieu, t, corde=False, fond=-bas), x, 0, z, 360 * bruit(i))
        elif h == 'poteau':
            pose(faire('colonne', O.colonne, t), x, bas, z)
        elif h in ('plancher', 'pont-jonque'):
            pose(faire('%s-%sx%sx%s' % (h, cote(l), cote(p), cote(t)), O.plancher, l, p, dessous=t), x, haut, z)
        elif h == 'coque-jonque':
            pose(faire(h, O.coque_jonque, l, t, p), x, bas, z)
        elif h == 'mat':
            pose(faire(h, O.mat, t), x, bas, z, 20)
        elif h in ('coque-cale', 'coque-retournee'):
            pose(faire(h, O.coque_cale if h == 'coque-cale' else O.coque_retournee, l, t, p), x, bas, z)
        elif h == 'echafaudage':
            pieds = [(sx * (l / 2 - 0.1), sz * (p / 2 - 0.1)) for sx in (-1, 1) for sz in (-1, 1) if abs(z + sz * p / 2 - 93) < 0.1 or abs(z + sz * p / 2 - 100.6) < 0.1]
            pose(faire('echafaudage-%d' % (z > 96.8), O.echafaudage, l, p, pieds=pieds, haut=haut), x, haut, z)
        else:
            raise ValueError('habit inconnu : %s' % h)
    return P


def tout():
    """Toutes les poses du village ; aucune zone de verdure."""
    P = structure()
    poser = lambda nom, x, y, z, cap=0, peinture=None: P.append(Pose(nom, round(x, 3), round(y, 3), round(z, 3), round(cap, 1), (1, 1, 1), peinture, None))
    echelles = [(e['x'], e['z']) for e in PLAN['echelles']]
    pieux, n = [], 0
    dans = lambda x, z: any(p['x'][0] - 0.2 < x < p['x'][1] + 0.2 and p['z'][0] - 0.2 < z < p['z'][1] + 0.2 for p in PLAN['pontons'])
    for p in PLAN['pontons']:
        for x, z, l, cap in couper_bord(p):
            n += 1
            poser(faire('bord-%s-%d' % (cote(l), n % 3), O.bord, l), x, 0, z, cap)
            a = math.radians(cap)
            for s in (-1, 1):                                # un pieu tous les sept mètres au moins, au bout d'un morceau
                px, pz = x + s * l / 2 * math.cos(a) + 0.26 * math.sin(a), z - s * l / 2 * math.sin(a) + 0.26 * math.cos(a)
                if all(math.hypot(px - q, pz - r) > 6.5 for q, r in pieux) and all(math.hypot(px - q, pz - r) > 0.9 for q, r in echelles) and not dans(px, pz):
                    pieux.append((px, pz))
                    k = int(3 * bruit(px, pz))
                    poser(faire('pieu-%d' % k, O.pieu, (3.1, 3.4, 2.9)[k], fond=2.2), px, 0, pz, 360 * bruit(pz))
    for e in PLAN['echelles']:
        poser('echelle-eau', e['x'], 0, e['z'], math.degrees(math.atan2(-e['dx'], -e['dz'])))
    for objet, x, z, cap, *reste in PLAN['objets']:
        y = reste[1] if len(reste) > 1 else 0
        poser(objet, x, PLAN['eau'] if objet == 'barque' else y, z, cap)
    for x, z, l, cap in GUIRLANDES:
        poser(faire('guirlande-%s-%d' % (cote(l), int(x + z) % 2), O.guirlande, l), x, 0, z, cap)
    for x, z, y, fois in LAMPIONS:
        if fois:
            poser('lampion', x, y, z)
    for x, z, cap in ENSEIGNES:
        poser('enseigne', x, 2.72, z, cap)
    for v in PLAN['vigies']:
        poser('vigie', v['x'], 0, v['z'], 30 * bruit(v['x']))
    for i, (x, z, cap) in enumerate(LOIN):
        poser(faire('maison-loin-%d' % (i % 5), O.maison_loin), x, 0, z, cap, O.FACADES[i % 5])
    for x, z, cap in BARQUES:
        poser('barque', x, PLAN['eau'], z, cap)
    return P, []


def lampes(poses):
    """Les lampes allumées, pour cuisson.allumer : le milieu du verre, combien de fois la lampe commune, à quelle distance du milieu part la lumière."""
    fois = {(x, z): 17 * f for x, z, _, f in LAMPIONS}
    return [((p.x, p.y - 0.33, p.z), fois[p.x, p.z], 0.24) for p in poses if p.objet == 'lampion']


def controle(P):
    noms = {p.objet for p in P}
    print(len(P), 'poses,', len(noms), 'modèles')
