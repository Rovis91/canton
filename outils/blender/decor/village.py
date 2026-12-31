# Où chaque pièce se pose dans le village flottant (niveau 2, #121). Les blocs, leurs habits et les objets viennent de la carte du jeu (village.json, écrit par `npm run village`) ;
# ici, chaque bloc devient un modèle à sa taille (objets_village.py), et s'ajoute ce que la partie ne connaît pas : flancs des pontons, pieux, lanternes, maisons du fond.
# Même contrat que quartier.py pour fabriquer.py (`--niveau village`).
import json, math, os

import objets_village as O
from quartier import Pose, bruit, dallage

ICI = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(ICI, 'village.json'), encoding='utf8'))
ETAGE = 4.0
SONDES = {'debut': [-20.5, 2.5], 'nombre': [189, 119]}
MODELES = {}
# Les listes de quartier.py qui n'ont pas d'objet ici.
MEUBLES_NOMS, PLANTES, CASSABLES, ETABLI = set(), set(), set(), None
# Les portes où entre le soleil bas : (axe du mur, sa place, début, fin, pied).
HAUT_BAIE = 2.5
BAIES = [('z', 24.9, 50, 52.4, 0), ('z', 24.9, 66, 68.4, 0), ('z', 23.3, 57.4, 59.8, 0), ('z', 120.5, 105, 107.6, 0), ('z', 85.9, 21, 24, ETAGE), ('z', 60, 19.5, 23, 0), ('z', 98, 19.5, 23, 0), ('x', 29, 70.5, 73.5, 0), ('x', 29, 84, 87, 0), ('z', 33.6, 16.6, 18.8, 0), ('x', 20, 36, 38.4, 0), ('z', 72.1, 21, 24, ETAGE), ('x', 25.5, 75, 78, ETAGE), ('x', 25.5, 81, 84, ETAGE),
         ('x', 54.5, 17.6, 20, 0), ('z', 35.1, 50, 52.4, 0), ('x', 54.5, 40.6, 43, 0), ('z', 35.1, 64, 66.4, 0), ('z', 107.5, 105, 107.6, 0), ('x', 105.7, 24.4, 26.8, 0)]
# Les lampions allumés : (x, z, hauteur du clou, fois la lampe commune). Un par pièce fermée ; la salle du restaurant en a cinq.
LAMPIONS = [(66, 22.4, 3.38, 4), (74, 24.4, 3.38, 4), (80, 20.6, 3.38, 4), (86.6, 24.6, 3.38, 4), (93.8, 21.4, 3.38, 5), (76, 23.4, 7.2, 4), (82, 21.8, 7.2, 4), (92, 22.5, 6.6, 0), (37, 17.8, 3.2, 3),
            (20.5, 51.4, 3.2, 3), (39.7, 51.4, 3.2, 3), (20.5, 66, 3.2, 3), (39.7, 66, 3.2, 3), (20.2, 58.7, 3.2, 3), (23.5, 103.7, 3.2, 3), (111, 106.4, 3.6, 3), (116.6, 106.4, 3.6, 3), (150, 22.5, 4.05, 3)]
# Les cordes de lanternes en travers des pontons : (x, z, longueur, cap). Leurs perches sont dans l'eau.
GUIRLANDES = [*((x, 14.5, 7.6, 0) for x in (19.4, 27.4, 40)), *((x, 27.5, 7.6, 0) for x in (19.4, 38)), *((x, 32.6, 7.6, 0) for x in (62, 97)), *((x, 11.4, 7.6, 0) for x in (62, 70, 88, 96)), *((x, 110.6, 7.6, 0) for x in (84, 92, 104, 112)),
              *((x, 87.4, 7.6, 0) for x in (84, 118)), *((x, 37.6, 7.6, 0) for x in (128, 148)), (46, 20.5, 5.5, 90), (53.5, 20.5, 5.5, 90), (105.5, 20.5, 5.5, 90), (113, 20.5, 5.5, 90), (120, 20.5, 5.5, 90), (29.5, 31, 5.5, 0), (29.5, 41, 5.5, 0), (29.5, 74.5, 5.5, 0), (29.5, 84, 5.5, 0),
              (72.5, 37, 5.5, 0), (72.5, 47, 5.5, 0), (72.5, 65, 5.5, 0), (72.5, 75, 5.5, 0), (72.5, 85, 5.5, 0), (140, 41, 6.5, 0), (127, 91, 6.5, 90), (66, 100.5, 5.5, 90), (76, 100.5, 5.5, 90), (56, 58.5, 5.5, 90)]
# Au-delà du mur invisible : des maisons. L'est reste ouvert, le bateau en vient.
LOIN = [(28, -16, 12), (52, -24, -8), (86, -18, 5), (118, -26, -14), (34, 140, 176), (70, 146, 190), (104, 139, 171), (140, 148, 184), (186, 24, -86), (190, 104, -98)]
# Les rives (objets_rivage.py) : modèle, x, z, cap, étirement. Le dernier plan est grandi : on ne le voit que de loin.
RIVES = [('pilotis-%d' % (k % 6), x, z, c, 1) for k, (x, z, c) in enumerate([(14, -18, 4), (40, -20, -7), (64, -17, 9), (75, -29, -4), (99, -16, 3), (107, -30, 12), (131, -17, -9), (143, -26, 5), (155, -15, -12), (170, -24, -20),
                                                                             (17, 138, 184), (52, 144, 172), (87, 139, 186), (121, 143, 176), (156, 139, 190), (62, 158, 180), (96, 161, 174), (30, 157, 188), (131, 160, 183), (171, 150, 196)])]
RIVES += [('pilotis-%d' % (k * 5 % 6), 2 + 19 * k, -44 - 7 * (k % 3), 20 * bruit('r1', k) - 10, 1.35) for k in range(10)] + [('pilotis-%d' % (k * 5 % 6), 9 + 19 * k, 176 + 7 * (k % 3), 170 + 20 * bruit('r2', k), 1.35) for k in range(9)]
RIVES += [('arbre-rive-%d' % (k % 3), 9.2 * k - 6, -57 - 9 * bruit('a1', k), 360 * bruit('a', k), 1.3 + 0.7 * bruit('a3', k)) for k in range(23)] + [('arbre-rive-%d' % (k % 3), 9.2 * k - 6, 190 + 9 * bruit('a2', k), 360 * bruit('b', k), 1.3 + 0.7 * bruit('a4', k)) for k in range(22)]
RIVES += [('carrelet-0', 47, -13, 8, 1), ('carrelet-1', 116, -13, -10, 1), ('carrelet-0', 164, -5, -40, 1), ('carrelet-1', 40, 134, 172, 1), ('carrelet-0', 110, 134, 186, 1), ('carrelet-1', 178, 126, 215, 1)]
# Côté mer : du métal seulement, coulé ou couché par les bombes (porteur, 2026-12-31). Le grand cargo se découpe sur le soleil.
RIVES += [('cargo', 246, 96, 200, 1.6), ('vedette', 192, 46, 24, 1), ('chaland', 208, 80, -28, 1), ('vedette', 206, -24, 220, 1.1), ('chaland', 66, -62, 12, 1), ('vedette', 130, -58, -16, 1), ('chaland', 224, 142, 30, 1.2), ('cargo', 300, 40, 20, 1.5)]
RIVES += [('filets-loin-0', 88, -6, 4, 1), ('filets-loin-1', 22, -8, -6, 1), ('filets-loin-1', 66, 130, 5, 1), ('filets-loin-0', 92, 126, -4, 1), ('filets-loin-0', 24, 128, 8, 1), ('filets-loin-1', 176, 20, 80, 1), ('filets-loin-0', 176, 106, 100, 1), ('filets-loin-1', 140, -6, -8, 1), ('filets-loin-0', 146, 128, 3, 1)]
RIVES += [('pont-fer-casse' if k == 6 else 'pont-fer', -44 + 24 * k, -98, 0, 1) for k in range(14) if k != 7]
RIVES += [('cargo', 196, 122, 158, 1), ('ilot', 232, 6, 20, 1), ('arbre-rive-0', 224, 3, 0, 1), ('arbre-rive-1', 240, 9, 90, 1.1), ('arbre-rive-2', 231, 12.6, 40, 0.8), ('cheminee', -50, 34, 0, 1), ('cheminee', -58, 112, 0, 1.1)]
# De vieilles échelles, pour l'œil seulement : on sort de l'eau partout.
ECHELLES = [(36, 27, 0), (62, 32, 0), (90, 12, 180), (157, 33, 90), (46, 50, 90), (75, 60, 90), (106, 88, 180), (24, 110, 0), (4, 74, 90), (4, 40, 90)]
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
        if h in ('immeuble', 'blindee', 'quai'):             # les façades, la porte et le dallage se posent d'un tenant : `ville`
            continue
        if h == 'mur-quai':
            n = round(p / 4)
            for k in range(-8, n + 8):
                pose(faire('mur-quai-%d' % (k % 3), O.mur_quai, p / n), x + l / 2, 0, z - p / 2 + (k + 0.5) * p / n, 90)
        elif h == 'ponton':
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


def ville():
    """Le bout de la ville : dallage, maisons closes, porte blindée. Au-delà des palissades le quai continue, on le voit de l'eau et par-dessus."""
    P, sortes, peintures = [], ('maison-boutique', 'maison-porte', 'maison-muree', 'maison-boutique', 'maison-eventree'), ('ivoire', 'ocre', 'ciment', 'jade', 'argile')
    noms = lambda i, j, n, m: 'rue-seule' if n == 1 else 'rue-debut' if i == 0 else 'rue-fin' if i == n - 1 else 'rue-a' if bruit('sol', i, j) < 0.5 else 'rue-b'
    for b in PLAN['blocs']:
        if b['habit'] == 'quai':
            (x, _, z), (l, _, p) = b['centre'], b['taille']
            # Un rang sur deux déborde sur la dalle voisine ; sans voisine, il s'arrête au mur, sinon l'eau se voyait au pied des façades (porteur, 2026-12-31).
            nord = x < -8 and p >= l
            voisine = lambda s: any(q['habit'] == 'quai' and abs(q['centre'][0] - x - (0 if nord else s * l)) < 1 and abs(q['centre'][2] - z + (s * p if nord else 0)) < 1 for q in PLAN['blocs'])
            avant, apres = voisine(-1), voisine(1)
            P.append(Pose(('rue-a' if bruit(x, z) < 0.5 else 'rue-b') if avant and apres else 'rue-fin' if avant else 'rue-debut' if apres else 'rue-seule', x, 0, z, 90 if nord else 0, (l / 4, 1, p / 4), None, None))
            P.append(Pose(faire('sous-dalle', O.sous_dalle), x, 0, z, 0, (l / 4 + 0.05, 1, p / 4 + 0.05), None, None))
    (x0, x1), (z0, z1) = PLAN['quai']
    for u, v in ((z0 - 32, z0), (z1, z1 + 32)):
        P += dallage(noms, x0, u, x1 - x0, v - u, 0, True, 'loin')
    for axe, place, a, b, cap in PLAN['facades'] + [['z', x0, z0 - 32, z0, 90], ['z', x0, z1, z1 + 32, 90]]:
        n, dernier = max(1, round((b - a) / 4)), None
        for k in range(n):
            s = next(t for e in range(99) for t in [sortes[int(bruit('rg', axe, place, a, k, e) * 5)]] if t != dernier)
            m, dernier = a + (k + 0.5) * (b - a) / n, s
            P.append(Pose(s, *((m, 0, place) if axe == 'x' else (place, 0, m)), cap, ((b - a) / n / 4, 1, 1), peintures[int(5 * bruit('pe', axe, place, a, k))], None))
    P.append(Pose('blindee-cadre', x0 - 0.3, 0, PLAN['porte'], 90, (1, 1, 1), None, None))
    # Les immeubles, trois rangs de plus en plus hauts, chacun de sa couleur.
    for rang, recul, monte, loin in ((0, 15, 1.0, 44), (1, 29, 1.45, 90), (2, 44, 1.9, 90)):     # les deux derniers rangs ferment l'horizon de la ville
        z, k = z0 - loin + 5 * rang, 0
        while z < z1 + loin:
            n = int(6 * bruit('im', rang, k))
            large = (9, 11, 8, 12, 10, 9)[n]
            P.append(Pose('immeuble-%d' % n, x0 - recul - 2.5 * bruit('ir', rang, k), -0.9, z + large / 2, 90, (1, monte * (0.9 + 0.25 * bruit('ih', rang, k)), 1), ('ivoire', 'ocre', 'ciment', 'jade', 'argile', 'porcelaine')[int(6 * bruit('ip', rang, k))], None))
            z, k = z + large + 0.4 + 1.6 * bruit('ie', rang, k), k + 1
    for nom, x, z, cap in (('grue', 1.6, z0 - 15, -90), ('grue', 1.6, z1 + 14, -90), ('camion', -4, z0 - 10, 80), ('charrette', -3, z1 + 8, 100), ('caisses', 0.4, z0 - 22, 90), ('caisses', 0.4, z1 + 22, 90), ('triporteur', -5, z1 + 17, 70), ('tonneaux', 1.6, z1 + 6, 90),
                           ('pile-planches', -1, z0 - 28, 90), ('sacs-jute', 1, z1 + 27, 90)):
        P.append(Pose(nom, x, 0, z, cap, (1, 1, 1), None, None))
    return P


def sur_l_eau():
    """Jacinthes, roseaux, flotteurs : au hasard, mais jamais sous une planche, contre une coque ni sur la route du bateau."""
    routes = [(a, b) for r in PLAN['routes'] for a, b in zip(r, r[1:])]
    def loin(x, z):
        def seg(a, b):
            t = max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / max(1e-6, (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)))
            return math.hypot(x - a[0] - t * (b[0] - a[0]), z - a[1] - t * (b[1] - a[1]))
        return min(seg(a, b) for a, b in routes) > 4.5 and all(math.hypot(x - q[0], z - q[1]) > 4.6 for q in PLAN['barques']) and all(math.hypot(x - v['x'], z - v['z']) > 5 for v in PLAN['vigies'])
    bord = lambda x, z: min(math.hypot(max(p['x'][0] - x, 0, x - p['x'][1]), max(p['z'][0] - z, 0, z - p['z'][1])) for p in PLAN['pontons'])
    masses = [b for b in PLAN['blocs'] if b['centre'][1] - b['taille'][1] / 2 < 3]
    libre = lambda x, z, m: all(math.hypot(max(abs(x - b['centre'][0]) - b['taille'][0] / 2, 0), max(abs(z - b['centre'][2]) - b['taille'][2] / 2, 0)) > m for b in masses)
    pris, sortie = [], []
    for genre, combien, pres, au_plus, ecart in (('roseaux', 26, 2.9, 7, 9), ('bouees', 12, 6.5, 30, 14), ('jacinthes', 60, 2.4, 14, 4.6)):
        n = 0
        for k in range(4000):
            x, z = 7 + 157 * bruit(genre, k, 'x'), 0 + 124 * bruit(genre, k, 'z')
            if n < combien and pres < bord(x, z) < au_plus and loin(x, z) and libre(x, z, 2.2) and all(math.hypot(x - a, z - b) > ecart for a, b in pris):
                pris.append((x, z)); n += 1
                sortie.append((genre if genre == 'bouees' else '%s-%d' % (genre, k % 2), x, z, 360 * bruit(genre, k)))
    return sortie


def tout():
    """Toutes les poses du village ; aucune zone de verdure."""
    P = structure() + ville()
    poser = lambda nom, x, y, z, cap=0, peinture=None: P.append(Pose(nom, round(x, 3), round(y, 3), round(z, 3), round(cap, 1), (1, 1, 1), peinture, None))
    pieux, n = [], 0
    # Ni dans un ponton, ni au pied d'un pont, d'une passerelle ou d'un escalier : on y passe (porteur, 2026-12-31).
    sols = PLAN['pontons'] + [{'x': [b['centre'][0] - b['taille'][0] / 2, b['centre'][0] + b['taille'][0] / 2], 'z': [b['centre'][2] - b['taille'][2] / 2, b['centre'][2] + b['taille'][2] / 2]} for b in PLAN['blocs'] if b['habit'] in ('arche', 'passerelle', 'escalier')]
    dans = lambda x, z: any(p['x'][0] - 0.2 < x < p['x'][1] + 0.2 and p['z'][0] - 0.2 < z < p['z'][1] + 0.2 for p in sols)
    for p in PLAN['pontons']:
        if p['nom'] == 'quai':                               # il a son mur
            continue
        for x, z, l, cap in couper_bord(p):
            n += 1
            poser(faire('bord-%s-%d' % (cote(l), n % 3), O.bord, l), x, 0, z, cap)
            a = math.radians(cap)
            for s in (-1, 1):                                # un pieu tous les sept mètres au moins, au bout d'un morceau
                px, pz = x + s * l / 2 * math.cos(a) + 0.26 * math.sin(a), z - s * l / 2 * math.sin(a) + 0.26 * math.cos(a)
                if all(math.hypot(px - q, pz - r) > 6.5 for q, r in pieux) and all(math.hypot(px - q, pz - r) > 0.9 for q, r, _ in ECHELLES) and not dans(px, pz):
                    pieux.append((px, pz))
                    k = int(3 * bruit(px, pz))
                    poser(faire('pieu-%d' % k, O.pieu, (3.1, 3.4, 2.9)[k], fond=2.2), px, 0, pz, 360 * bruit(pz))
    # Ce qui traîne au bord et ce qui pend au flanc : jamais là où l'on passe d'un ponton à l'autre, ni dans une maison ou sur un meuble.
    debout = [b for b in PLAN['blocs'] if b['centre'][1] + b['taille'][1] / 2 > 0.1 and b['centre'][1] - b['taille'][1] / 2 < 1.5]
    degage = lambda x, z: all(max(abs(x - b['centre'][0]) - b['taille'][0] / 2, abs(z - b['centre'][2]) - b['taille'][2] / 2) > 0.75 for b in debout) and all(math.hypot(x - q[1], z - q[2]) > 2.4 for q in PLAN['objets']) and all(math.hypot(x - q, z - r) > 1.5 for q, r, _ in ECHELLES)
    for p in PLAN['pontons']:
        for x, z, l, cap in couper_bord(p) if p['nom'] != 'quai' else ():
            a, t = math.radians(cap), (bruit('cb', x, z) - 0.5) * max(0, l - 2)
            x, z = x + t * math.cos(a), z - t * math.sin(a)
            au = lambda dehors, long=0: (x + dehors * math.sin(a) + long * math.cos(a), z + dehors * math.cos(a) - long * math.sin(a))
            if any(dans(*au(0.5, u)) for u in (-0.9, 0, 0.9)):
                continue
            if bruit('ab', x, z) < 0.62 and degage(x, z) and all(math.hypot(x - q, z - r) > 0.9 for q, r in pieux):
                poser('au-bord-%d' % int(6 * bruit('ac', x, z)), *au(-0.32)[:1], 0, au(-0.32)[1], cap + 16 * bruit('ad', x, z) - 8)
            if bruit('fl', x, z) < 0.7:
                poser('flanc-%d' % int(3 * bruit('fk', x, z)), au(0.02)[0], 0, au(0.02)[1], cap)
    for x, z, cap in ECHELLES:
        poser('echelle-eau', x, 0, z, cap)
    for objet, x, z, cap, *reste in PLAN['objets']:
        y = reste[1] if len(reste) > 1 else 0
        poser(objet, x, y or 0, z, cap)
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
    for x, z, cap in PLAN['barques']:
        poser('pirogue', x, PLAN['eau'], z, cap)
    for nom, x, y, z, cap in PLAN['musique']:
        poser(nom, x, y, z, cap)
    for i, (nom, x, z, cap, k) in enumerate(RIVES):
        y = PLAN['eau'] if nom in ('vedette', 'chaland', 'cargo') else 2.6 if (x, z) in ((224, 3), (240, 9), (231, 12.6)) else -0.6 if nom[:5] == 'arbre' or nom == 'cheminee' else 0
        P.append(Pose(nom, round(x, 2), y, round(z, 2), round(cap, 1), (k, k, k), O.FACADES[int(5 * bruit('rv', i))], None))
        if nom[:7] == 'pilotis' and k == 1 and i % 3 == 0:   # une pirogue, au pied de l'échelle
            a = math.radians(cap)
            poser('pirogue', x + 7 * math.sin(a) + 1.5 * math.cos(a), PLAN['eau'], z + 7 * math.cos(a) - 1.5 * math.sin(a), cap + 20 * bruit('bp', i) - 10)
    P.append(Pose('pagode', 234, 3.0, 5, 0, (1.15, 1.15, 1.15), None, None))
    for nom, x, z, cap in sur_l_eau():
        poser(nom, x, PLAN['eau'] + (0 if nom[:7] != 'roseaux' else 0.1), z, cap)
    return P, []


def SECONDAIRE():
    """Ce qu'on ne voit que de loin prend moins de place dans l'image de lumière."""
    parts = {'immeuble': 0.3, 'cheminee': 0.15, 'pilotis': 0.24, 'carrelet': 0.3, 'vedette': 0.3, 'chaland': 0.3, 'sous-dalle': 0.1, 'filets-loin': 0.25, 'pont-fer': 0.12, 'cargo': 0.2, 'ilot': 0.12, 'pagode': 0.2, 'arbre-rive': 0.12, 'roseaux': 0.25, 'jacinthes': 0.4, 'bouees': 0.4, 'flanc': 0.4, 'maison-loin': 0.35}
    noms = {p.objet for p in tout()[0]}
    return {nom: part for nom in noms for debut, part in parts.items() if nom.startswith(debut)}


def lampes(poses):
    """Les lampes allumées, pour cuisson.allumer : le milieu du verre, combien de fois la lampe commune, à quelle distance du milieu part la lumière."""
    fois = {(x, z): 17 * f for x, z, _, f in LAMPIONS}
    return [((p.x, p.y - 0.33, p.z), fois[p.x, p.z], 0.24) for p in poses if p.objet == 'lampion']


def controle(P):
    noms = {p.objet for p in P}
    print(len(P), 'poses,', len(noms), 'modèles')
