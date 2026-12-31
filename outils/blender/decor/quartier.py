# Où chaque pièce se pose dans le quartier. Les bâtiments sortent tout seuls des blocs du plan (quartier.json) : un bloc, une rangée de
# modèles à ses cotes. Les objets sont posés à la main plus bas, dans MEUBLES ; la verdure pousse où il y a de l'eau ou du jour.
# Aucune dépendance à Blender : `python outils/blender/decor/quartier.py` vérifie les poses.
import json, math, os, random, re
from collections import namedtuple

ICI = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(ICI, 'quartier.json'), encoding='utf8'))
ETAGE = 4.5
bruit = lambda *cle: random.Random(repr(cle)).random()      # le même tirage que kit.py, qui ne s'importe que dans Blender
# cap en degrés autour de y (0 : la face +z du modèle regarde le sud) ; etire : (x, y, z) du modèle ; peinture : teinte de l'enduit ;
# bloc : le bloc du plan que la pièce habille, ou None.
Pose = namedtuple('Pose', 'objet x y z cap etire peinture bloc lieu', defaults=(None,))

# Chaque bâtiment : son emprise (x, z, large, profond), sa façade, sa peinture.
BATIMENTS = {
    'ateliers': ((6, 22, 25, 19), 'brique', 'ciment'), 'logements': ((6, 41, 25, 18), 'enduit', 'ivoire'), 'entrepot': ((44, 19, 32, 13), 'brique', 'ciment'),
    'marche': ((41, 42, 38, 39), 'enduit', 'jade'), 'halle': ((89, 23, 24, 17), 'halle', 'ivoire'), 'auberge': ((89, 45, 21, 20), 'enduit', 'ocre'),
    'restaurant': ((9, 87, 25, 22), 'enduit', 'argile'), 'terrasse': ((89, 65, 13, 12), 'enduit', 'ocre'),
}
# Les grandes baies : (axe du mur, sa place, début, fin, pied). Rez-de-chaussée puis étage, retouches de la carte comprises.
ETABLI = (20.6, 108.76)                                       # sa lampe, plus forte que les autres : l'œil va à l'établi (#108)
BAIES = [('x', 22, 14, 20, 0), ('z', 31, 29, 35, 0), ('z', 31, 48, 54, 0), ('x', 41, 19, 25, 0), ('x', 59, 20, 26, 0), ('x', 19, 56, 63, 0), ('x', 32, 51, 57, 0), ('x', 23, 95, 101, 0),
         ('x', 40, 102, 107, 0), ('z', 89, 33, 38, 0), ('x', 45, 96, 102, 0), ('x', 65, 94, 100, 0), ('z', 89, 52, 58, 0), ('x', 87, 16, 23, 0), ('z', 34, 95, 101, 0), ('x', 42, 55, 64, 0),
         ('x', 81, 56, 64, 0), ('z', 41, 53, 60, 0), ('z', 41, 69, 75, 0), ('z', 79, 51, 58, 0), ('z', 79, 68, 74, 0),
         ('x', 42, 57, 63, ETAGE), ('z', 79, 69, 75, ETAGE), ('x', 59, 21, 27, ETAGE), ('z', 44, 28, 31, ETAGE), ('x', 45, 97, 100, ETAGE), ('x', 65, 93, 99, ETAGE), ('x', 65, 102, 109.8, ETAGE)]
# Les maisons closes du pourtour : (axe, place du nu, début, fin, cap).
RANGEES = [('z', 5, 2, 24, 90), ('z', 9, 59.2, 86.8, 90), ('z', 34, 109.2, 113, 90), ('z', 96, 97, 121, -90), ('x', 120, 82, 100, 180), ('x', 97, 96, 110, 180), ('z', 110, 65, 97, -90), ('z', 110, 40.2, 44.8, -90), ('z', 115, 2, 23, -90)]

# Les piliers du marché couvert, sous le bord du vide et, au-dessus, dans son garde-corps jusqu'au toit : (x, z, cap de leurs corbeaux).
# Aucun dans un étal, devant une porte à moins de 7 m, ni sur l'axe des portes nord et sud, où passe l'escalier.
COLONNES = (49, 53.2, 57.7, 62.3, 66.8, 71)
PILIERS = [(x, z, 90) for x in (49, 71) for z in (51.3, 56.5, 61.7, 67.3, 73)] + [(x, z, 0) for z in (50, 73) for x in COLONNES[1:-1]]

# Les petits trous (trous.py) : la carte coupe leur mur en trois, `<mur>`, `<mur>_1` et, par-dessus le vide, `<mur>_trou`.
TROUS = [b for b in PLAN['blocs'] if b['id'].endswith('_trou')]
# Les fenêtres d'étage ouvertes aux grimpeurs : `<mur>`, `<mur>_2`, et entre eux `<mur>_allege` et `<mur>_fenetre`, une seule pièce.
FENETRES = [b for b in PLAN['blocs'] if b['id'].endswith(('_allege', '_fenetre'))]
COUPES = {b['id'][:-5] + bout for b in TROUS for bout in ('_trou', '_1')}


# Ce que la partie pose et que le décor laisse net (`scelles`, `atelier` de src/partie/xiguan.ts) : (x, z, rayon).
NETS = [(100, 7, 1.7), (37.5, 29.5, 1.7), (10.2, 81, 1.8), (94.8, 103, 1.8), (20.6, 107.6, 1.7)]


def devant_un_trou(x, z):
    """Le passage reste net : ni déchet, ni plante, ni enduit tombé dedans ou devant."""
    if any(math.hypot(x - a, z - b) < r for a, b, r in NETS):
        return True
    for b in TROUS:
        (bx, _, bz), (l, _, p) = b['min'], b['size']
        a, c = (0.4, 1.3) if l > p else (1.3, 0.4)
        if bx - a < x < bx + l + a and bz - c < z < bz + p + c:
            return True
    return False


SCELLEE = (110, 79)                                         # rue du canal : la pièce où une famille a ouvert une lampe (place du nu, milieu)


def couper(L):
    """Une longueur en pièces de 4, 2 et 1 m, et l'étirement qui les fait tomber juste."""
    p = min(([4] * n + q for n in range(int(L / 4) + 2) for q in ([], [1], [2], [2, 1]) if n or q), key=lambda p: (abs(math.log(L / sum(p))) > 0.13, abs(math.log(L / sum(p))) if L < 3.6 else len(p)))
    return p, L / sum(p)


def rangee(axe, place, a, b, d_une_taille=False):
    """Les pièces d'un mur de a à b : (rang, longueur, x, z, étirement). d_une_taille : des pièces de 4 m seulement, étirées."""
    p, e = couper(b - a)
    if d_une_taille:
        p = [4] * max(1, round((b - a) / 4))
        e = (b - a) / sum(p)
    if bruit('sens', axe, place, a) < 0.5:
        p = p[::-1]
    u = a
    for k, l in enumerate(p):
        c = u + l * e / 2
        u += l * e
        yield (k, l, *((c, place) if axe == 'x' else (place, c)), e)


def batiment(axe, place, a, b, y):
    """Le bâtiment dont ce mur est un bord, et le cap qui tourne sa façade vers le dehors."""
    m, trouve = (a + b) / 2, []
    for nom, ((x, z, l, p), style, peinture) in BATIMENTS.items():
        bords = ((x, 'z', z, p, -90), (x + l, 'z', z, p, 90)) if axe == 'z' else ((z, 'x', x, l, 180), (z + p, 'x', x, l, 0))
        for lieu, _, d, t, cap in bords:
            if abs(lieu - place) < 0.3 and d - 0.3 <= m <= d + t + 0.3 and not (nom == 'ateliers' and y > 1):
                trouve.append((nom, style, peinture, cap))
    assert trouve, ('mur sans bâtiment', axe, place, a, b)
    # Deux bâtiments adossés : le mur est au second (les logements portent leur façade contre les ateliers).
    return trouve[-1]


def bouts(murs, trous):
    """Les bouts de mur que rien ne couvre : (bloc, axe, place, u, sens). Un voisin, un trou ou le montant d'une grande baie les ferme déjà."""
    pleins = [(b['min'], b['size']) for b in murs + trous]
    couvert = lambda x, y, z: any(all(m[i] - 1e-6 < q < m[i] + s[i] + 1e-6 for i, q in enumerate((x, y, z))) for m, s in pleins)
    for b in murs:
        (x, y, z), (l, h, p) = b['min'], b['size']
        axe, place, a, c = ('x', z + p / 2, x, x + l) if l > p else ('z', x + l / 2, z, z + p)
        for u, sens in ((a, -1), (c, 1)):
            if any(axe == e and abs(place - q) < 0.01 and abs(y - v) < 0.4 and abs(u - (i if sens > 0 else j)) < 0.01 for e, q, i, j, v in BAIES):
                continue
            points = [(u + 0.01 * sens, place + w, y + h * k) for w in (-0.19, 0.0, 0.19) for k in (0.4, 0.9)]
            if not all(couvert(*((q, v, w) if axe == 'x' else (w, v, q))) for q, w, v in points):
                yield b, axe, place, u, sens


SOLS = [(b['min'], b['size']) for b in PLAN['blocs'] if b['kind'] in ('open', 'street', 'floor') and b['min'][1] < 1]


def sur_le_vide(x, z, cap, demi):
    """Derrière ce pan, à un mètre, il n'y a pas de sol : une fenêtre y montrerait le vide (#105)."""
    nx, nz = round(math.sin(math.radians(cap))), round(math.cos(math.radians(cap)))
    return any(not any(a <= u <= a + l and c <= w <= c + p for (a, _, c), (l, _, p) in SOLS) for k in (-0.9 * demi, 0, 0.9 * demi) for u, w in ((x + nx + k * nz, z + nz + k * nx),))


def dallage(noms, x, z, l, p, y, tourne=False, cle='', angle=0):
    """Un sol de modules de 4 × 4 m. noms(i, j, n, m) → modèle ; tourne : le +x du modèle suit +z."""
    if tourne:
        n, m = max(1, round(p / 4)), max(1, round(l / 4))
        ex, ez = p / 4 / n, l / 4 / m
        return [Pose(noms(i, j, n, m), x + (j + 0.5) * l / m, y, z + (i + 0.5) * p / n, -90, (ex, 1, ez), None, cle) for i in range(n) for j in range(m)]
    n, m = max(1, round(l / 4)), max(1, round(p / 4))
    return [Pose(noms(i, j, n, m), x + (i + 0.5) * l / n, y, z + (j + 0.5) * p / m, angle, (l / 4 / n, 1, p / 4 / m), None, cle) for i in range(n) for j in range(m)]


# Les volées, vues de dessus : (x, z, x, z).
VOLEES = [(min(b['min'][0] for b in m), min(b['min'][2] for b in m), max(b['min'][0] + b['size'][0] for b in m), max(b['min'][2] + b['size'][2] for b in m))
          for m in ([b for b in PLAN['blocs'] if b['kind'] == 'step' and b['id'].startswith(n + '_') and b['id'][2:].isdigit()] for n in 'ABCD')]


def sur_volee(x, z):
    """Un toit crevé ici laisserait tomber sa charpente sur un escalier."""
    return any(a - 2.4 < x < c + 2.4 and b - 2.4 < z < d + 2.4 for a, b, c, d in VOLEES)


# Un trou du toit, sans charpente ni plante au sol : le soleil, qui entre de biais (`vers`, src/style/style.json), en tombe sur le pistolet du soldat,
# en (99,6 ; 27,4), et sur celui du restaurant, en (16,6 ; 103,6) (`PISTOLETS`, src/partie/xiguan.ts ; porteur, #122).
JOUR = [(103.3, 23.8), (19.6, 100.7)]


def structure():
    """Murs, sols, toits, escaliers, ponts, garde-corps : tout ce que le plan impose."""
    P, creves = [], []
    ajoute = lambda objet, x, y, z, cap=0, etire=(1, 1, 1), peinture=None, bloc=None: P.append(Pose(objet, x, y, z, cap, etire, peinture, bloc))
    P += dallage(lambda i, j, n, m: 'rue-a' if bruit('arc', i) < 0.5 else 'rue-b', 34, 113, 62, 3.4, 0, True, 'arcade')      # le trottoir sous l'arcade
    hauts = [b for b in PLAN['blocs'] if b['kind'] == 'wall' and b['size'][1] > 3 and b not in TROUS and not b['id'].startswith(('eboulement_', 'muraille_'))]
    for b, axe, place, u, sens in bouts(hauts, TROUS + FENETRES):       # avant tout le reste : aucun bout de mur ne reste ouvert
        nom, style, peinture, _ = batiment(axe, place, u - 1.0 * sens, u - 0.5 * sens, b['min'][1])
        ajoute(('bout-brique' if style == 'brique' else 'bout-enduit') + ('-haut' if b['min'][1] > 4 else ''), *((u, b['min'][1], place) if axe == 'x' else (place, b['min'][1], u)), (90 if axe == 'x' else 0) + (0 if sens > 0 else 180), (1, b['size'][1] / 4.18, 1), peinture, b['id'])
    marches = {}
    for b in PLAN['blocs']:
        (x, y, z), (l, h, p), id_, kind = b['min'], b['size'], b['id'], b['kind']
        cx, cz, axe = x + l / 2, z + p / 2, 'x' if l > p else 'z'
        place, a, c = (cz, x, x + l) if axe == 'x' else (cx, z, z + p)
        if b in TROUS:
            _, style, peinture, cap = batiment(axe, place, a, c, 0)
            ajoute('trou-%s-%s' % ('contrebande' if c - a < 1.5 else 'tombe', style), cx, 0, cz, cap, (1, 1, 1), peinture, id_)
        elif b in FENETRES:
            if id_.endswith('_fenetre'):
                _, style, peinture, cap = batiment(axe, place, a, c, y)
                ajoute('fenetre-ouverte-' + style, cx, ETAGE, cz, cap, (1, 1, 1), peinture, id_)
        elif id_.startswith('eboulement_'):                  # une façade couchée dans la rue (objets_zones.py), son long côté sur x
            ajoute(id_.replace('_', '-'), cx, y, cz, 90 if axe == 'z' else 0, (1, 1, 1), None, id_)
        elif id_.startswith('muraille_'):                    # les murs de l'armée (objets_zones.py), par morceaux de quatre mètres
            for k, L, u, w, e in rangee(axe, place, a, c, True):
                ajoute('muraille-haute' if h > 4 else 'muraille', u, y, w, (0 if axe == 'x' else 90) + 180 * (k % 2), (L * e / 4, 1, 1), None, id_)
        elif re.fullmatch(r'(Nord|Ouest|Est)_[01]', id_):    # ce qui reste d'un pont : chaque bout part de son mur vers le vide
            pont, bout = id_.split('_')
            objet = {'Nord': 'moignon-passerelle', 'Ouest': 'moignon-planche', 'Est': 'moignon-pont'}[pont]
            ajoute(objet, *((cx, ETAGE, z if bout == '0' else z + p) if pont == 'Nord' else (x if bout == '0' else x + l, ETAGE, cz)), (0 if pont == 'Nord' else 90) + (180 if bout == '1' else 0), (1, 1, 1), None, id_)
        elif kind == 'wall':
            if id_.startswith('bandeau_rail_A'):
                cap, peinture = 0, 'jade'
            elif id_.startswith('bandeau_rail_24'):
                n = int(id_[-3:])                            # le tour du vide de la mezzanine regarde le vide
                cap, peinture = {240: 0, 241: 0, 242: 90, 243: -90, 244: 180}[n], 'jade'
            else:
                nom, style, peinture, cap = batiment(axe, place, a, c, y)
            mitoyen = abs(place - 41) < 0.3 and axe == 'x' and c <= 31.5
            for k, L, u, w, e in rangee(axe, place, a, c, h < 1 or id_ == 'fronton_halle'):
                t, aveugle = bruit(id_, k), sur_le_vide(u, w, cap, L * e / 2)
                if h < 1:
                    ajoute('corniche', u, y, w, cap, (L * e / 4, h / 0.33, 1), None, id_)
                    continue
                if id_ == 'fronton_halle':
                    ajoute('fronton-halle', u, y, w, cap, (L * e / 4, 1, 1), peinture, id_)
                    continue
                if h > 4:
                    affiches = id_ == 'wall_37' and k == 1   # le seul pan plein de l'entrepôt sur la rue, le trou ayant pris l'autre
                    v = '' if L < 4 or aveugle or mitoyen or affiches else 'jour' if t < 0.42 else 'volets' if t < 0.68 and style != 'halle' else ''
                    objet = 'mur-%s-%s' % (style, v or L)
                else:
                    v = '' if L < 4 or aveugle or mitoyen else 'verres' if t < 0.62 else ''
                    objet = 'etage-%s-%s' % (style, v or L)
                ajoute(objet, u, y, w, cap, (e, 1, 1), peinture, id_)
        elif kind == 'step' and id_ != 'B_landing':
            marches.setdefault(id_[0], []).append(b)
        elif id_ == 'B_landing':
            ajoute('palier-B', cx, 0, cz, 0, (1, 1, 1), None, id_)
        elif kind == 'open' or kind == 'street':
            t = p > l
            P += dallage(lambda i, j, n, m: 'rue-seule' if n == 1 else 'rue-debut' if i == 0 else 'rue-fin' if i == n - 1 else 'rue-a' if bruit('sol', id_, i, j) < 0.5 else 'rue-b', x, z, l, p, 0, t, id_)
        elif kind == 'floor' and y < 0:
            sorte = {'atelier_0': 'sol-terre', 'logis_0': 'sol-terre', 'resto_0': 'sol-terre', 'marche_0': 'sol-carreau', 'poisson_0': 'sol-carreau', 'hotel_0': 'sol-carreau', 'depot_0': None}[id_]
            noms = (lambda i, j, n, m: sorte + ('-a' if bruit('sol', id_, i, j) < 0.5 else '-b')) if sorte else (lambda i, j, n, m: 'rue-debut' if i == 0 else 'rue-fin' if i == n - 1 else 'rue-a')
            P += dallage(noms, x, z, l, p, 0, False, id_)
        elif kind == 'floor':
            P += dallage(lambda i, j, n, m: 'plancher-a' if bruit('pl', id_, i, j) < 0.5 else 'plancher-b', x, z, l, p, y, False, id_)
        elif kind == 'deck':
            P += dallage(lambda i, j, n, m: 'terrasse', x, z, l, p, y, False, id_)
        elif kind == 'roof':
            haut = y > 5
            n, m = round(l / 4), round(p / 4)
            eclaire = lambda i, j, n, m: any(abs(x + (i + 0.5) * l / n - a) <= l / n / 2 and abs(z + (j + 0.5) * p / m - b) <= p / m / 2 for a, b in JOUR)
            for q in dallage(lambda i, j, n, m: 'toit-creve' if y < 5 and eclaire(i, j, n, m) or bruit('cr', id_, i, j) < 0.16 and 0 < i < n - 1 and 0 < j < m - 1 and not sur_volee(x + (i + 0.5) * l / n, z + (j + 0.5) * p / m) else 'toit-latte' if haut and id_ != 'toit_mezz' else 'toit', x, z, l, p, y, False, id_):
                P.append(q)
                if q.objet == 'toit-creve' and not any(abs(q.x - a) < 3 and abs(q.z - b) < 3 for a, b in JOUR):
                    creves.append((q.x, q.z, y))
        elif kind == 'post':
            if id_ == 'grue_fleche':
                continue
            if id_.startswith('post_B'):                     # sous le palier de la terrasse
                ajoute('poteau-toit', cx, 0, cz, 0, (1, 4.18 / 3.4, 1), 'ocre', id_)
            elif id_ == 'grue_mat':
                ajoute('grue', cx, 0, cz, 0, bloc=id_); ajoute('cable', cx, 0, cz, 0, (4, 4, 4))
            else:
                objet = 'pilier-arcade' if 'terrasse' in id_ else 'poteau-toit' if 'mezz' in id_ or 'chambres' in id_ else 'borne-nue' if 50 < cx < 82 else 'borne'
                ajoute(objet, cx, y, cz, 90 * int(4 * bruit(id_)), (1, 1, 1), 'jade' if 'mezz' in id_ else 'ocre', id_)
        elif kind == 'rail':
            if h > 1.1:
                n4 = max(1, round((c - a) / 4))
                cap = 0 if axe == 'x' else 90
                for k in range(n4):
                    m = a + (k + 0.5) * (c - a) / n4
                    ajoute('parapet-4' if c - a > 1.5 else 'parapet-1', *((m, y, place) if axe == 'x' else (place, y, m)), cap, ((c - a) / n4 / (4 if c - a > 1.5 else 1), 1, 1), 'jade' if 40 < x < 80 and z > 40 else 'ciment' if x < 80 else 'ocre', id_)
            else:
                n2 = round((c - a) / 2)
                for k in range(n2):
                    m = a + (k + 0.5) * (c - a) / n2
                    ajoute('rambarde', *((m, y, place) if axe == 'x' else (place, y, m)), 0 if axe == 'x' else 90, ((c - a) / n2 / 2, 1, 1), None, id_)
        elif kind == 'crate':
            ajoute('caisses', cx, 0, cz, 180 * (bruit(id_) < 0.5), bloc=id_)
        elif kind == 'stall':
            ajoute('etal-carrele' if id_ in ('stall_89', 'stall_92') else 'etal', cx, 0, cz, 0 if cx < 60 else 180, bloc=id_)
        elif kind == 'trunk':
            ajoute('banian' if id_ == 'trunk_94' else 'arbre', cx, 0, cz, 360 * bruit(id_), bloc=id_)
        else:
            assert kind in ('canopy', 'water'), b
    for nom, m in marches.items():
        x0, z0 = min(b['min'][0] for b in m), min(b['min'][2] for b in m)
        x1, z1 = max(b['min'][0] + b['size'][0] for b in m), max(b['min'][2] + b['size'][2] for b in m)
        ajoute('escalier-' + nom, (x0 + x1) / 2, 0, (z0 + z1) / 2, bloc=nom)
    chants = [('chevetre-bois', 'mezz_0', 60, 49.99, 0, 2.6), ('chevetre-bois', 'mezz_2', 41.01, 55.2, 270, 1.6)]      # en haut de l'escalier du marché, et au bout de la planche
    for gauche, droite, objet in (('etage_2', 'etage_3', 'chevetre-bois'), ('toit_2', 'toit_3', 'chevetre-beton')):      # l'épaisseur de l'étage, autour des cages d'escalier
        (x0, _, z0), (x1, *_) = (next(b['min'] for b in PLAN['blocs'] if b['id'] == i) for i in (gauche, droite))
        l, _, p = next(b['size'] for b in PLAN['blocs'] if b['id'] == gauche)
        x0 += l
        # un centimètre en retrait du vide : la volée le remplit au ras, deux faces confondues cuisent en noir
        chants += [(objet, gauche, x0 - 0.01, z0 + p / 2, 90, p), (objet, gauche, x1 + 0.01, z0 + p / 2, 270, p),
                   (objet, gauche, (x0 + x1) / 2, z0 - 0.01, 0, x1 - x0), (objet, gauche, (x0 + x1) / 2, z0 + p + 0.01, 180, x1 - x0)]
    for objet, id_, x, z, cap, long in chants:
        n = max(1, round(long / 4))
        for k in range(n):
            m = (k + 0.5) * long / n - long / 2
            ajoute(objet, x + (0 if cap % 180 else m), 4.18, z + (m if cap % 180 else 0), cap, (long / n / 4, 1, 1), None, id_)
    for b in PLAN['blocs']:                                  # sous les toits de tuiles, une planche ferme le jour entre le haut du mur et les voliges
        if b['kind'] == 'roof':
            (x, y, z), (l, _, p) = b['min'], b['size']
            for cx, cz, cap, long in ((x + l / 2, z + 0.21, 0, l - 0.42), (x + l / 2, z + p - 0.21, 0, l - 0.42), (x + 0.21, z + p / 2, 90, p - 0.42), (x + l - 0.21, z + p / 2, 90, p - 0.42)):
                n = round(long / 4)
                for k in range(n):
                    m = (k + 0.5) * long / n - long / 2
                    for dos in (0, 180):                     # une face de chaque côté, un centimètre entre les deux
                        d = 0.005 if dos else -0.005
                        ajoute('chevetre-bois', cx + (-d if cap else m), y, cz + (m if cap else -d), cap + dos, (long / n / 4, 0.62, 1), None, b['id'])
    for objet, x, z in (('pile-a1', 60, 57.4), ('pile-a2', 60, 61.8), ('pile-c', 12.5, 49.6)):
        ajoute(objet, x + 1.1, 0, z); ajoute(objet, x - 1.1, 0, z, 180)
    for axe, place, a, b, y in BAIES:                        # le haut et les montants des grandes baies
        n, haut = round(b - a), 4.18 if y == 0 else 3.4
        for k in range(n):
            m = a + (k + 0.5) * (b - a) / n
            ajoute('linteau-b' if bruit('li', axe, place, a, k) < 0.25 else 'linteau-a', *((m, y + haut - 0.88, place) if axe == 'x' else (place, y + haut - 0.88, m)), 0 if axe == 'x' else 90, ((b - a) / n, 1, 1))
            u = (m, place) if axe == 'x' else (place, m)     # entre l'imposte et le plancher du dessus, seize centimètres laissaient entrer le jour (#101)
            if y == 0 and any(q['kind'] in ('floor', 'deck') and q['min'][1] > 4 and all(q['min'][i] - 0.1 <= v <= q['min'][i] + q['size'][i] + 0.1 for i, v in ((0, u[0]), (2, u[1]))) for q in PLAN['blocs']):
                for s in (-1, 1):
                    ajoute('chevetre-bois', u[0] + (0 if axe == 'x' else 0.195 * s), 4.18, u[1] + (0.195 * s if axe == 'x' else 0), (0 if axe == 'x' else 90) + (0 if s > 0 else 180), ((b - a) / n / 4, 1, 1))
        for m in (a + 0.05, b - 0.05):
            ajoute('jambage', *((m, y, place) if axe == 'x' else (place, y, m)), 0 if axe == 'x' else 90, (1, haut / 4.18, 1))
    for k in range(28):                                      # le bord du quai, sur l'eau
        ajoute('bord', 5 + 110 / 28 * (k + 0.5), 0, 2, 180, (110 / 112, 1, 1))
    # Les poutres maîtresses des toits bas, tous les huit mètres, d'un mur à l'autre, au-dessus de 3,7 m.
    for nom, y in (('ateliers', 0), ('restaurant', 0), ('halle', 0), ('logements', 0), ('logements', ETAGE), ('auberge', 0), ('auberge', ETAGE), ('marche', ETAGE)):
        (x, z, l, p), haut = BATIMENTS[nom][0], 4.18 if y == 0 else 3.4
        n, m = round(l / 6.5), round(p / 4)
        for u in COLONNES if nom == 'marche' else [11.05 if nom == 'logements' and y == 0 and i == 1 else x + l * i / n for i in range(1, n)]:      # au bord de la cage d'escalier, pas en travers
            for j in range(m):
                ajoute('poutre-bois', u, y + haut - 0.36, z + p * (j + 0.5) / m, 90, (p / m / 4, 1, 1))

    # Sous le bord de la mezzanine, les poutres que portent les piliers du marché : deux d'un mur à l'autre dans chaque sens.
    for axe, places, a, b in (('z', (49, 71), 42, 81), ('x', (50, 73), 41, 79)):
        for place in places:
            for k, L, u, w, e in rangee(axe, place, a, b, True):
                ajoute('poutre-bois', u, 3.82 if axe == 'z' else 3.81, w, 0 if axe == 'x' else 90, (L * e / 4, 1, 1))
    # Le pourtour : des maisons closes, et au sud de la place une rangée de boutiques sous arcade.
    sortes = ('maison-boutique', 'maison-porte', 'maison-muree', 'maison-boutique', 'maison-eventree')
    peintures = ('ivoire', 'ocre', 'ciment', 'jade', 'argile')
    for axe, place, a, b, cap in RANGEES:
        n = max(1, round((b - a) / 4))
        dernier = None
        for k in range(n):
            s = next(sortes[int(bruit('rg', axe, place, a, k, e) * 5)] for e in range(99) if sortes[int(bruit('rg', axe, place, a, k, e) * 5)] != dernier)
            m, dernier = a + (k + 0.5) * (b - a) / n, s
            if (place, round(m)) == SCELLEE:
                s = 'maison-scellee'
            ajoute(s, *((m, 0, place) if axe == 'x' else (place, 0, m)), cap, ((b - a) / n / 4, 1, 1), peintures[int(5 * bruit('pe', place, k))], 'pourtour')
    for x, cap in ((113.2, 270), (115, 90)):
        for y in (0, 4.18):
            ajoute('bout-brique-haut' if y else 'bout-brique', x, y, 23, cap, (1, (4.18 if y == 0 else 3.4 * 1.09) / 4.18, 1), 'ciment', 'pourtour')
    ajoute('mur-brique-2', 114.1, 0, 23, 180, (0.9, 1, 1), 'ciment', 'pourtour'); ajoute('etage-brique-2', 114.1, 4.18, 23, 180, (0.9, 1.09, 1), 'ciment', 'pourtour')
    suite = ('planches', 'porte', 'planches', 'planches', 'porte', 'planches', 'planches', 'porte', 'planches', 'planches', 'planches', 'porte', 'planches', 'porte', 'ouverte')
    e = 62 / 15 / 4
    for k, s in enumerate(suite):
        ajoute('travee-' + s, 34 + 4 * e * (k + 0.5), 0, 113, 180, (e, 1, 1), None, 'pourtour')
    # la baie du milieu, face au gong, est murée au nu des piliers : « mur-fusilles », dans MEUBLES
    ajoute('pilier', 34.03, 0, 113, 180, bloc='pourtour')
    # Un mur à baies porte déjà sa tranche : un bouchon au même endroit s'y mêlerait, on l'avance d'un centimètre.
    baies = [p for p in P if p.objet.endswith(('-jour', '-volets', '-verres'))]
    for i, p in enumerate(P):
        if p.objet.startswith('bout-') and any(q.bloc == p.bloc and abs(math.hypot(q.x - p.x, q.z - p.z) - 2 * q.etire[0]) < 0.02 for q in baies):
            P[i] = p._replace(x=round(p.x + 0.01 * math.sin(math.radians(p.cap)), 4), z=round(p.z + 0.01 * math.cos(math.radians(p.cap)), 4))
    return P, creves


# --- Les objets, à la main : lieu, puis (modèle, x, z, cap[, hauteur du sol]). Un objet qui arrête le joueur a son bloc au plan, ou figure
# dans emplacements.json, que la carte lit pour l'ajouter. Restent libres : le pied de la grue (61 ; 8,5), les entrées du quai, les baies.
N, E, S, O = 180, 90, 0, -90                                   # le côté que regarde l'objet
# Cassables et bidons : aux places que la carte leur donne (`FERMETURES`, `TAS`, `BIDONS` de src/partie/xiguan.ts, commit 5e9d30f), nulle part
# ailleurs : un bidon rayé d'orange qui n'exploserait pas tromperait le joueur. Un sur deux est montré abîmé ou allumé.
# Un mort assis à une table ronde, sur son premier tabouret : (x, z, cap) de la table. Lui regarde le milieu.
ASSIS = lambda x, z, cap: (round(x + 0.76 * math.sin(math.radians(cap + 68.4)), 3), round(z + 0.76 * math.cos(math.radians(cap + 68.4)), 3), cap + 248.4)
MEUBLES = {
    'le quai': [
        ('tas-caisses', 30, 12, S), ('bidon', 35.5, 11.5, E),
        ('appui-panier', 63.6, 6.7, S), ('colis', 62.35, 8.0, 25), ('planches-kit', 65.6, 7.6, 70),
        ('sacs-de-sable', 82.2, 13.4, S), ('sacs-de-sable', 85.4, 13.2, 6), ('sacs-de-sable', 79.9, 11.7, -62), ('barbele', 75.8, 15.8, 8), ('barbele', 79.0, 16.9, -6), ('barbele', 88.6, 16.0, -14),
        ('coffre-plomb', 83.9, 12.2, 8), ('support-poste', 81.5, 12.5, S), ('balise', 47.9, 2.75, S), ('haut-parleur-mural', 73, 18.76, N, 3.6),
        ('table-tri', 45.2, 18.36, N), ('table-tri', 103.9, 22.36, N), ('corps-etendu', 86.9, 10.6, 118),
        ('camion', 91.6, 7.6, 172), ('valises', 82.6, 16.6, 8), ('valises', 85.9, 17.2, 130),
        ('charrette', 53.4, 15.4, -28), ('filets', 30.4, 4.6, 20), ('filets', 107.6, 22.35, N), ('baquets', 109.6, 22.3, N),
        ('poteau', 10.5, 16.4, S), ('poteau', 32.5, 17.4, S), ('fils', 10.5, 16.4, S), ('poteau', 91.0, 17.0, S), ('poteau', 113.0, 18.0, S), ('fils', 91.0, 17.0, S), ('dechets-rue-a', 24.4, 18.6, 0), ('dechets-rue-b', 40.6, 17.6, 10), ('dechets-rue-a', 50.6, 17.2, 180), ('dechets-rue-b', 69.0, 16.8, 0), ('dechets-rue-a', 95.4, 19.4, 5), ('dechets-rue-b', 8.0, 9.4, 90), ('epave', 27.0, -3.6, 12, -0.85),
        # les scènes du quai de la grue (objets_quai.py) ; le départ, le panier, l'arrivée du câble et le milieu du quai restent libres
        ('pots-peinture', 48.4, 18.76, N), ('refuge-grue', 63.6, 5.0, S, 7.27), ('file-attente', 72.9, 18.76, N), ('porteurs', 51.35, 18.76, N),
        ('amarre-denouee', 61.4, 2.4, S), ('amarre-denouee', 79.4, 2.4, -14), ('amarre-tranchee', 70.4, 2.4, S), ('epave', 67.4, -3.3, -7, -1.25),
    ],
    'les ateliers': [
        ('table-tri', 22.5, 22.64, S),
        ('dechets-atelier', 11.4, 25.4, 20), ('dechets-atelier', 25.6, 25.2, 200), ('dechets-atelier', 9.4, 32.4, 100),
        ('forge', 6.85, 26.4, E), ('enclume', 9.3, 27.6, 24), ('etabli', 10.4, 22.75, S), ('etabli', 6.75, 32.6, E), ('etabli', 26.6, 22.75, S), ('cuivres', 9.0, 34.9, 30),
        ('cuivres', 29.9, 38.0, O), ('triporteur', 18.6, 33.4, 62), ('racines-mur', 30.72, 36.7, O),
    ],
    'les logements': [
        # les traces des soldats dans leurs trois postes (objets_poste.py) ; la corde, de part et d'autre de l'entrée
        ('poste-sacs', 16.7, 58.76, N, 4.5), ('poste-lit', 9.75, 58.42, S, 4.5), ('poste-corde', 11.24, 45.02, S, 4.5), ('poste-corde', 13.76, 45.02, N, 4.5),
        ('table-tri', 30.36, 46.2, O), ('table-tri', 15.6, 41.64, S, 4.5), ('corps-couche', 29.9, 43.0, 90, 4.94), ('corps-genoux', 6.24, 49.4, E, 4.5),
        ('amas-a', 6.24, 47.0, E), ('cloison-lattes-b', 26.3, 43.3, 90), ('cloison-lattes-a', 8.3, 47.2, 0), ('etagere', 6.22, 56.0, E), ('jouets', 9.0, 44.8, 200), ('dechets-cuisine', 8.8, 56.8, 40), ('dechets-maison-a', 28.4, 44.8, 90), ('dechets-maison-b', 8.8, 50.8, 10),
        ('dechets-maison-a', 17.6, 45.0, 170), ('dechets-maison-b', 28.6, 56.2, 60),
        ('cloison-lattes-a', 23.4, 43.3, 90, 4.5), ('cloison-lattes-b', 8.2, 46.4, 0, 4.5), ('cloison-lattes-b', 28.8, 50.6, 0, 4.5), ('berceau', 27.6, 42.6, 30, 4.5), ('jouets', 20.8, 44.2, 80, 4.5), ('etagere', 6.22, 55.2, E, 4.5),
        ('lit', 29.9, 52.2, O, 4.5), ('dechets-maison-b', 27.6, 45.2, 120, 4.5), ('dechets-maison-a', 20.0, 44.0, 0, 4.5), ('dechets-maison-a', 8.0, 44.2, 80, 4.5), ('dechets-cuisine', 8.8, 57.4, 0, 4.5), ('dechets-maison-b', 19.4, 52.8, 200, 4.5), ('dechets-maison-a', 27.8, 53.4, 20, 4.5),
        ('jarres', 12.5, 46.4, S), ('corbeilles', 12.5, 52.4, 90), ('lit', 29.9, 42.6, O), ('menage', 27.0, 41.6, 10), ('lit', 6.9, 43.0, E), ('menage', 8.6, 43.4, 80), ('lit', 6.9, 50.4, E), ('fourneau-terre', 6.75, 57.7, E), ('buffet', 6.22, 54.3, E),
        ('autel', 17.4, 58.78, N), ('socques', 20.4, 57.7, 170), ('chaises-bambou', 28.9, 57.3, 215), ('palanche', 17.4, 42.0, 5), ('seuil-bol', 0, 0, 0),
        ('couture', 23.6, 57.9, N, 4.5), ('lit', 29.9, 43.0, O, 4.5), ('lit', 18.0, 41.78, S, 4.5), ('lit', 6.9, 43.2, E, 4.5), ('buffet', 30.78, 48.4, O, 4.5), ('menage', 20.2, 41.6, 0, 4.5), ('autel', 26.0, 41.22, S, 4.5),
        ('paravent', 25.2, 47.6, 74, 4.5), ('chaises-bambou', 19.2, 56.9, 160, 4.5), ('fourneau-terre', 6.8, 57.9, E, 4.5), ('socques', 28.9, 53.6, 60, 4.5),
    ],
    'la cour au banian': [
        ('tas-caisses', 22, 70, 90), ('bidon', 27.5, 69.0, N),
        ('corps-etendu', 21.4, 75.3, 205),
        ('puits', 23.4, 73.2, 20), ('table-pierre', 19.9, 78.2, 10), ('ratelier', 12.0, 86.78, N), ('linge', 26.4, 64.6, 12), ('palanche', 25.0, 74.6, 40), ('jarres', 28.9, 59.9, S), ('dechets-rue-b', 20.6, 61.6, 0), ('dechets-rue-a', 11.4, 71.4, 90), ('dechets-rue-b', 28.4, 83.6, 20), ('dechets-rue-a', 18.0, 84.8, 180), ('racines-mur', 13.2, 59.24, S), ('racines-mur', 31.4, 86.77, N),
    ],
    'le restaurant': [
        ('lampe-braise', *ETABLI, N, 2.15), ('corps-attable', *ASSIS(16.6, 103.6, 40)),
        ('table-ronde', 12.6, 91.6, 10), ('table-ronde', 27.75, 91.8, 50), ('table-ronde', 27.75, 105.0, 80), ('table-ronde', 21.5, 103.6, 20), ('table-ronde', 12.2, 100.8, 65), ('table-renversee', 28.6, 98.4, 110), ('table-renversee', 21.6, 91.0, 15),
        ('fourneau-brique', 13.6, 108.0, N), ('buffet', 17.4, 108.78, N), ('comptoir', 25.4, 88.2, S), ('cage-oiseau', 27.75, 91.8, 0), ('cage-oiseau', 21.5, 103.6, 40), ('ampoule', 18.6, 97.4, 0), ('ampoule', 12.6, 91.6, 0), ('ampoule', 30.6, 104.4, 0),
        ('sacs-jute', 32.9, 106.6, O), ('jarres', 10.0, 104.6, E),
        ('amas-b', 33.76, 91.6, O), ('table-ronde', 16.6, 103.6, 40), ('table-ronde', 24.2, 107.0, 5), ('table-ronde', 11.8, 96.2, 120), ('etagere', 9.22, 107.0, E), ('camp-sonneur-a', 31.4, 89.4, 180),
        ('dechets-cuisine', 15.4, 106.4, 0), ('dechets-cuisine', 24.6, 104.6, 130), ('dechets-cuisine', 13.8, 93.8, 80), ('dechets-maison-a', 26.0, 94.2, 200), ('dechets-cuisine', 11.4, 103.0, 220),
    ],
    'la place du marché': [
        ('tas-caisses-abime', 50, 100, S), ('bidon', 61.5, 83.5, N), ('bidon', 85.5, 93.0, S),
        ('table-tri', 34.64, 105.6, E), ('table-tri', 84.5, 112.36, N), ('corps-genoux', 77.4, 112.72, N), ('corps-etendu', 58.0, 104.2, -40),
        ('pompe-puits', 57.4, 96.6, 0), ('haut-parleur', 45.2, 100.2, S), ('tableau-avis', 51.6, 81.22, S), ('consignes-dessins', 53.9, 81.26, S), ('velo', 74.4, 83.2, 6), ('triporteur', 80.8, 96.6, 205), ('corbeilles', 43.4, 82.4, 20), ('corbeilles', 71.0, 111.3, -20),
        ('cyclo', 53.0, 106.8, 12), ('cuisine', 80.6, 108.4, 190), ('charrette', 39.4, 90.4, 74), ('jarres', 49.6, 112.4, N), ('gravats', 92.2, 111.0, 12), ('figuier', 91.87, 113, N), ('valises', 71.6, 101.5, 60),
        ('natte-vendeur-b', 46.4, 88.6, 20), ('estrade', 65, 96, S), ('mur-fusilles', 65.0, 113.04, N), ('mailloches', 66.85, 96.4, N, 0.72), ('banc-ecoute', 41.2, 102.9, 170), ('banc-casse', 45.3, 103.1, N), ('banc-ecoute', 49.4, 103.0, 190), ('clefs', 51.6, 81.22, S), ('natte-vendeur-a', 72.2, 91.8, 200), ('dechets-rue-a', 43.8, 84.6, 10), ('dechets-rue-b', 71.6, 83.6, 0), ('dechets-rue-a', 40.4, 110.0, 0), ('dechets-rue-b', 57.4, 110.4, 180), ('dechets-rue-a', 77.0, 110.6, 5), ('dechets-rue-b', 90.2, 104.2, 90),
        ('auvent', 44.33, 113, N), ('auvent', 60.87, 113, N), ('auvent', 73.27, 113, N), *(('enseigne', 34 + 62 / 15 * k, 113, N) for k in (1, 3, 6, 8, 11, 13)),
    ],
    'le marché couvert': [
        *(('pilier-crues' if (x, z) == (62.3, 73) else 'pilier-marche-b' if (x, z) in ((71, 56.5), (53.2, 73), (49, 67.3)) else 'pilier-marche-a', x, z, cap) for x, z, cap in PILIERS),
        *(('pilier-entailles' if (x, z) == (57.7, 50) else 'pilier-mezzanine', x, z, cap + (180 if (x, z) == (57.7, 50) else 0), ETAGE) for x, z, cap in PILIERS),
        # les huit scènes (objets_marche.py)
        ('banniere', 64.55, 50.36, S), ('soupe', 66.6, 42.21, S), ('balance-cassee', 65.6, 46.9, S), ('jarre-brisee', 66.6, 80.79, N), ('pas-nus', 60.0, 76.4, S), ('chassis-verriere', 52.2, 61.5, 6), ('chaise-petit', 48.5, 59.4, O, 4.5),
        ('paniers-hisses', 46.4, 46.6, 8), ('paniers-hisses', 72.6, 78.6, 172), *(('abat-jour', x, z, 40 * x) for x, z in ((45, 54), (45, 59.2), (45, 70.2), (55.4, 46), (75, 54), (75, 64.4), (75, 70.2), (55.4, 77.2), (64.6, 77.2))), ('abat-jour-tombe', 46.8, 75.4, 20, 0.92),
        ('table-tri', 41.65, 50.4, E), ('table-tri', 78.35, 65.6, O), ('table-tri', 78.35, 51.0, O, 4.5), ('table-tri', 41.65, 52.4, E, 4.5), ('corps-assis', 41.24, 60.6, E, 4.5),
        ('horloge', 47.5, 42.24, S, 3.05), ('radio', 47.5, 42.24, S, 1.45), ('haut-parleur-mural', 46.4, 42.24, S, 3.6),
        ('cages', 52.8, 47.4, 0), ('cages', 42.0, 66.4, E), ('cages', 77.9, 62.2, O), ('billot', 53.2, 64.2, 0), ('billot', 67.2, 49.4, 0), ('crochets', 48.0, 46.0, 0), ('crochets', 72.0, 46.0, 0), ('corbeilles', 75.8, 79.7, 50), ('baquets', 76.4, 72.4, 80),
        ('vente-tissus', 48, 49.5, 0), ('vente-vaisselle', 48, 63.5, 0), ('vente-sechoir', 72, 63.5, 180), ('vente-bazar', 72, 75.5, 180), ('remedes', 41.23, 46.6, E), ('natte-vendeur-a', 61.2, 46.2, 15), ('natte-vendeur-b', 55.4, 71.4, 190), ('natte-vendeur-a', 67.0, 58.4, 100),
        ('dechets-marche-a', 51.8, 53.6, 0), ('dechets-marche-a', 48.6, 67.6, 180), ('dechets-marche-b', 68.4, 60.2, 20),
        ('natte-vendeur-a', 60.0, 52.4, 90), ('corbeilles', 60.0, 60.6, 0), ('sacs-jute', 60.0, 59.2, E), ('dechets-marche-b', 44.6, 77.8, 10),
        ('camp-sonneur-b', 43.0, 57.8, 90, 4.5), ('natte-vendeur-b', 75.4, 52.8, 90, 4.5), ('dechets-marche-a', 74.6, 56.8, 100, 4.5), ('dechets-marche-a', 66.4, 44.8, 190, 4.5),
        ('amas-a', 41.24, 77.2, E), ('amas-b', 50.4, 80.76, N), ('coffre-riz', 41.8, 45.6, E, 4.5), ('coffre-riz', 41.8, 48.0, E, 4.5), ('coffre-riz', 78.2, 60.4, O, 4.5), ('sacs-jute', 42.2, 64.6, E, 4.5), ('cages', 74.6, 42.8, S, 4.5), ('chaises-bambou', 52.4, 79.0, 190, 4.5), ('malles', 77.4, 47.0, O, 4.5),
        ('cages', 45.6, 42.9, S, 4.5), ('valises', 69.6, 78.6, 200, 4.5), ('sacs-jute', 61.6, 79.6, N, 4.5),
    ],
    "l'entrepôt": [
        ('poste-sacs', 73.2, 19.24, S, 4.5), ('poste-lit', 75.38, 22.6, E, 4.5), ('poste-corde', 68.24, 21.02, S, 4.5), ('poste-corde', 70.76, 21.02, N, 4.5),
        ('table-tri', 59.7, 31.36, N), ('table-tri', 57.5, 19.75, S, 4.5),
        ('lampe-braise', 51.0, 19.24, S, 2.80), ('support-arrache', 75.76, 28.9, O, 2.80), ('support-arrache', 52.5, 19.24, S, 2.80),
        ('amas-b', 46.2, 31.76, N), ('sacs-jute', 45.0, 20.8, E), ('sacs-jute', 45.0, 23.2, E), ('sacs-jute', 45.0, 25.6, E), ('sacs-jute', 47.4, 31.0, N), ('diable', 65.0, 19.22, S), ('palan', 70.3, 18.78, N), ('estagnons', 62.6, 31.3, N), ('estagnons', 48.6, 19.7, S),
        ('linge', 48.4, 24.6, 8, 4.5), ('chaises-bambou', 53.0, 21.0, 40, 4.5),
        ('estagnons', 69.5, 22.2, S), ('sacs-jute', 69.5, 25.2, E), ('camp-sonneur-a', 73.4, 28.8, -90), ('dechets-marche-b', 48.4, 28.6, 0), ('dechets-rue-b', 58.4, 28.2, 90), ('dechets-marche-a', 60.8, 22.6, 30),
    ],
    'la halle aux poissons': [
        ('support-arrache', 98.4, 39.76, N, 2.80), ('lampe-posee', 100.35, 27.2, -30), ('support-arrache', 103.6, 23.24, S, 2.80),
        ('corps-assis', 112.76, 29.6, O),
        ('corps-soldat', 99.15, 26.45, 0),                  # au soleil d'un trou du toit ; son pistolet est à sa main (`PISTOLETS`, src/partie/xiguan.ts)
        ('etal-carrele', 92.4, 26.6, S), ('etal-carrele', 105.6, 27.0, S), ('etal-carrele', 109.4, 27.0, S), ('etal-carrele', 105.6, 31.6, N), ('etal-carrele', 109.4, 31.6, N), ('billot', 103.4, 29.2, 0), ('billot', 94.8, 27.4, 0),
        ('baquets', 107.5, 34.6, 8), ('baquets', 90.0, 29.6, E), ('filets', 112.2, 24.0, O), ('crochets', 107.5, 29.3, 0), ('corbeilles', 96.4, 38.4, 30),
        ('dechets-marche-a', 92.4, 31.4, 0), ('dechets-marche-b', 103.4, 32.6, 90), ('dechets-marche-a', 108.0, 37.2, 200),
    ],
    "l'auberge": [
        ('poste-sacs', 102.0, 45.24, S, 4.5), ('poste-corde', 93.1, 64.98, S, 4.5), ('poste-corde', 98.9, 64.98, N, 4.5),
        # l'avant-poste (#90, #108, objets_poste.py) : la garde de biais, entre les deux portes, les fusils et les capotes à droite de la porte, puis les munitions, la lampe posée dessus pour qu'on les voie de l'escalier, et les lits ;
        # au fond à gauche, la table de commandement sous son plan, hors de la vue de l'escalier vers la brèche ; l'atelier de l'armure à gauche, au pied d'un lit. À la porte de la terrasse, un muret de sacs de chaque côté, des munitions derrière l'un d'eux. Du mur manquant aux deux portes, le milieu
        # reste libre pour deux tourelles, et la fenêtre de l'ouest aussi.
        ('poste-tente', 98.5, 45.26, S, 4.5), ('poste-garde', 105.9, 55.4, -35, 4.5), ('poste-ratelier', 109.42, 59.7, O, 4.5), ('poste-vestiaire', 109.77, 62.7, O, 4.5), ('poste-munitions', 109.35, 56.9, O, 4.5),
        ('poste-commandement', 92.8, 52.6, 20, 4.5), ('lampe-posee', 109.35, 57.52, O, 5.295), ('poste-bobine', 91.3, 54.2, 30, 4.5), ('poste-lit-dresse', 109.3, 53.6, 90, 4.5), ('poste-lit-dresse', 109.3, 51.2, 90, 4.5), ('poste-popote', 107.7, 48.3, 200, 4.5),
        ('poste-armure', 91.2, 57.9, 70, 4.5), ('poste-lit-dresse', 89.75, 55.6, 90, 4.5), ('poste-meubles', 89.3, 49.0, E, 4.5), ('poste-muret', 92.8, 61.4, 25, 4.5), ('poste-munitions', 92.9, 60.1, 22, 4.5), ('poste-muret', 99.9, 61.3, -20, 4.5), ('table-tri', 94.5, 45.65, S, 4.5),
        ('amas-a', 109.76, 48.6, O), ('table-tri', 109.35, 57.2, O), ('corps-attable', *ASSIS(95.0, 51.4, 60)),
        ('tableau-clefs', 93.4, 45.22, S), ('comptoir', 93.4, 47.0, S), ('malles', 104.4, 46.4, 14), ('malles', 90.2, 61.8, E), ('table-ronde', 106.0, 60.6, 20), ('table-ronde', 106.4, 50.2, 70), ('ampoule', 98.8, 50.4, 0), ('ampoule', 106.0, 60.6, 0), ('table-renversee', 93.2, 60.0, 200),
        ('table-ronde', 102.4, 59.8, 15), ('table-ronde', 95.0, 51.4, 60), ('dechets-cuisine', 104.4, 62.4, 0), ('dechets-cuisine', 96.6, 49.8, 90), ('dechets-maison-a', 107.0, 53.4, 200), ('dechets-cuisine', 93.4, 62.2, 170),
        ('camp-sonneur-b', 104.0, 46.9, 180, 4.5),
        ('dechets-maison-a', 92.4, 51.4, 40, 4.5), ('dechets-maison-b', 92.2, 60.4, 110, 4.5),
        ('chaises-bambou', 91.6, 67.4, 30, 4.5), ('linge', 97.4, 74.9, 4, 4.5),
    ],
    'les rues': [
        ('table-tri', 88.36, 49.4, O), ('corps-deux', 68.4, 41.76, N), ('corps-assis', 40.76, 61.3, O),
        ('haut-parleur-mural', 88.76, 62, O, 3.6),
        ('tas-caisses-abime', 84, 60, 90), ('bidon', 53, 38.9, S), ('bidon-allume', 82.2, 66.8, E),
        ('berline', 103.4, 86.4, 78), ('echafaudage', 109.96, 86.2, O), ('charrette', 99.4, 92.4, 195), ('velo', 84.4, 62.6, 100), ('valises', 84.8, 47.2, 20), ('corbeilles', 32.2, 57.0, E), ('jarres', 32.0, 44.6, E),
        ('dechets-rue-a', 33.0, 50.4, 90), ('dechets-rue-b', 38.8, 47.0, 80), ('dechets-rue-a', 33.0, 66.8, 100), ('dechets-rue-b', 38.8, 73.4, 90), ('dechets-rue-a', 38.6, 57.2, 270), ('dechets-rue-b', 81.4, 52.8, 90), ('dechets-rue-a', 87.0, 50.2, 80), ('dechets-rue-a', 86.8, 72.0, 95),
        ('dechets-rue-b', 81.4, 78.4, 100), ('dechets-rue-a', 104.8, 81.4, 0), ('dechets-rue-b', 35.8, 103.6, 90), ('dechets-rue-b', 98.4, 90.0, 10), ('dechets-rue-a', 82.6, 36.4, 80), ('dechets-rue-b', 48.0, 37.8, 0), ('dechets-rue-a', 66.0, 35.0, 10), ('dechets-rue-a', 40.6, 29.0, 90), ('dechets-rue-b', 78.6, 28.8, 85),
        ('amas-a', 34.24, 89.6, E), ('amas-b', 40.76, 77.4, O), ('amas-a', 88.76, 61.6, O), ('amas-b', 79.24, 76.6, E), ('amas-b', 69.0, 81.24, S),
        ('velo', 105.2, 69.2, 84), ('jarres', 107.2, 66.6, O), ('valises', 103.6, 67.4, 40), ('dechets-rue-a', 105.0, 66.6, 20), ('baquets', 80.2, 63.4, E), ('planches-kit', 32.0, 47.2, 84), ('planches-kit', 35.0, 92.8, 90), ('cages', 80.4, 45.0, E),
    ],
}
CASSABLES = {'tas-caisses', 'tas-caisses-abime', 'bidon', 'bidon-allume', 'cloison', 'cloison-abimee', 'palissade', 'palissade-abimee'}
MEUBLES_NOMS = {m[0] for l in MEUBLES.values() for m in l} | {'pile-a1', 'pile-a2', 'pile-c', 'breche-a', 'breche-b', 'caisses', 'etal', 'grue', 'borne', 'borne-nue', 'banian', 'arbre'}
PLANTES = {'herbe', 'fougere', 'mousse-fougeres', 'arbuste', 'bambou'}
VIDE = (49, 50, 71, 73)                                         # le vide de la mezzanine


def sol_sous(x, z, toit):
    """Le sol qui reçoit ce qui tombe d'un toit crevé."""
    return 0.0 if toit < 5 or (VIDE[0] < x < VIDE[2] and VIDE[1] < z < VIDE[3]) or (11.2 < x < 13.8 and 45 < z < 56) else ETAGE


def verdure(creves):
    """La verdure suit l'eau et le jour : le bord du canal, la cour, le pied des arbres, l'aplomb des toits crevés, les descentes d'eau. Rend
    les plantes et les zones (x, z, rayon) où la mousse gagne les murs et le sol. Ailleurs, presque rien : un brin sec ici ou là."""
    P, zones = [], []
    pose = lambda objet, x, y, z, cap, e=1.0: P.append(Pose(objet, round(x, 2), y, round(z, 2), cap, (e, e, e), None, None))
    def touffes(x, z, y, r, n, cle):
        for k in range(n):
            a, q = 2 * math.pi * bruit(cle, k, 'a'), r * bruit(cle, k, 'r') ** 0.6
            t = bruit(cle, k, 't')
            pose('herbe' if t < 0.5 else 'fougere' if t < 0.86 else 'mousse-fougeres', x + q * math.cos(a), y, z + q * math.sin(a), int(360 * bruit(cle, k, 'c')), round(0.7 + 0.6 * bruit(cle, k, 'e'), 2))
    for k in range(58):                                      # le bord de l'eau
        x = 5.8 + 1.88 * k + 0.8 * bruit('be', k)
        if abs(x - 63.6) > 3:
            touffes(x, 3.0, 0.0, 0.9, 1 + int(3 * bruit('bn', k)), ('bord', k))
    for x, z, e in ((9.8, 3.6, 1.0), (48.0, 3.5, 0.85), (76.6, 3.4, 0.9), (94.0, 3.4, 1.0), (112.4, 3.8, 0.9)):
        pose('bambou', x, 0.0, z, int(360 * bruit('bc', x)), e)
    for x, z, e in ((20.8, 3.2, 1.2), (38.6, 3.0, 1.0), (57.0, 3.1, 1.1), (84.4, 3.2, 0.9), (102.2, 3.1, 1.25), (33.0, 73.0, 0.9), (27.6, 77.0, 1.2), (12.4, 62.2, 1.1), (112.0, 20.6, 0.9), (94.6, 110.6, 0.8)):
        pose('arbuste', x, 0.0, z, int(360 * bruit('ac', x)), e)
    for k in range(16):
        x = 7.5 + 7 * k + 2.5 * bruit('li', k)
        pose('liane', x, 0.0, 2, 180)
    for x, z, r, n in ((15.5, 75.5, 6.5, 34), (90.5, 93.5, 4.6, 16), (37.5, 25.5, 4.4, 15), (92.6, 111.6, 3.4, 12), (49.0, 112.2, 1.6, 5), (28.9, 60.0, 1.8, 6), (32.0, 44.6, 1.6, 4), (24.6, 72.4, 1.5, 5), (58.6, 95.6, 1.4, 4), (13.2, 60.0, 2.2, 6), (28.6, 86.0, 2.2, 6), (105.0, 79.6, 2.0, 6)):
        zones.append((x, z, r)); touffes(x, z, 0.0, r * 0.85, n, ('zone', x))
    for k, (x, z, toit) in enumerate(creves):                # sous un toit crevé : un rideau de lianes, un carré de vert au sol
        y = sol_sous(x, z, toit)
        zones.append((x, z, 2.7)); touffes(x, z, y, 1.9, 11, ('creve', k))
        a = 90 * int(4 * bruit('cl', k))
        for s in ((1, -1) if bruit('c2', k) < 0.5 else (1,)):
            pose('lierre', x + 1.55 * s * math.sin(math.radians(a)), toit + 0.05, z + 1.55 * s * math.cos(math.radians(a)), a)
    for k, (u, w) in enumerate(((-0.68, -1.12), (0.22, -0.22), (-0.23, 0.68), (0.68, 1.12), (-0.68, 0.23))):      # une fougère par case du châssis tombé
        pose('fougere', 52.2 + u, 0.0, 61.5 + w, 70 * k, 0.6)
    for k in range(46):                                      # ailleurs, des brins secs, contre les murs
        entiers = [b for b in PLAN['blocs'] if b['id'] not in COUPES]
        q = entiers[int(len(entiers) * bruit('sec', k))]
        if q['kind'] == 'wall' and q['min'][1] == 0 and max(q['size'][0], q['size'][2]) > 5:
            long, t = q['size'][0] > q['size'][2], bruit('st', k)
            x, z = q['min'][0] + (t * q['size'][0] if long else 0.62), q['min'][2] + (0.62 if long else t * q['size'][2])
            pose('herbe', x, 0.0, z, int(360 * t), round(0.6 + 0.4 * bruit('se', k), 2))
    return P, zones


# Les grandes baies que le souffle a élargies : leur rang dans BAIES, et le bout (0 : début, 1 : fin) où le mur s'est effondré. Le reste des baies
# sont des portes : un battant arraché gît devant. Jamais aux quatre barricades (OUVERTURES, src/partie/xiguan.ts), qui ont besoin de leur largeur.
# Aucune où se dresse une fermeture (`FERMETURES`, src/partie/xiguan.ts) : elles se traverseraient (#122).
SOUFFLEES = {8: 0, 17: 0, 20: 1}
PORTES = (11, 19, 21, 25, 26)


def decombres(murs, creves, occupe):
    """Rien ne manque sans raison : sous chaque toit crevé sa charpente, dans chaque mur ouvert ses briques, au pied des murs leur enduit.
    occupe(x, z, rayon, y) : un objet est déjà là."""
    P = []
    pose = lambda objet, x, y, z, cap=0, etire=(1, 1, 1), peinture=None: P.append(Pose(objet, round(x, 3), y, round(z, 3), cap, etire, peinture, None, None))
    for k, (x, z, toit) in enumerate(creves):
        pose('chute-toit', x - 0.2, sol_sous(x, z, toit), z, 90 * int(4 * bruit('ct', k)))
    for k, bout in SOUFFLEES.items():
        axe, place, a, b, y = BAIES[k]
        u = (a, b)[bout] + (0.1 if bout == 0 else -0.1)
        # le modèle s'étend vers +x depuis le montant : on le tourne vers l'intérieur de la baie
        cap = (0 if bout == 0 else 180) + (0 if axe == 'x' else -90)
        pose('breche-a' if k % 2 else 'breche-b', *((u, y, place) if axe == 'x' else (place, y, u)), cap)
        if not occupe(*((u, place + 2.2) if axe == 'x' else (place + 2.2, u)), 1.3, y):
            m = (a + b) / 2 + 0.6 * (1 if bout == 0 else -1)
            pose('pan-tombe', *((m, y, place + 2.2) if axe == 'x' else (place + 2.2, y, m)), 360 * bruit('pan', k), (1, 1, 1), 'ciment')
        for e, dist in ((1, 1.9), (-1, 2.3)):                # ce qui a roulé, de part et d'autre du mur
            w, m = place + e * dist, u + (0.9 if bout == 0 else -0.9)
            pose('briques-a' if (k + e) % 4 < 2 else 'briques-b', *((m, y, w) if axe == 'x' else (w, y, m)), 90 * int(4 * bruit('br', k, e)))
    for k in PORTES:
        axe, place, a, b, y = BAIES[k]
        s, m = 1 if bruit('po', k) < 0.5 else -1, a + (b - a) * (0.3 + 0.4 * bruit('pm', k))
        x, z = (m, place + 1.7 * s) if axe == 'x' else (place + 1.7 * s, m)
        # tout entier sur un sol : à une fenêtre d'étage, il flotterait
        if not occupe(x, z, 1.0, y) and (y < 1 or all(sol_sous(x + p, z + q, 9) > 1 and any(u < x + p < u + l and v < z + q < v + m for (u, v, l, m), *_ in BATIMENTS.values()) for p in (-1.3, 0, 1.3) for q in (-1.3, 0, 1.3))):
            pose('vantail', x, y, z, 360 * bruit('pc', k))
    for p in murs:                                           # au pied des murs pleins, dedans surtout ; dehors la pluie et les pas en ont emporté
        if not p.objet.startswith(('mur-', 'etage-')) or not p.objet.endswith(('-4', '-jour', '-volets', '-verres')) or p.bloc == 'pourtour':
            continue
        a = math.radians(p.cap)
        for s, part in ((-1, 0.7), (1, 0.3)):
            if bruit('pi', p.objet, p.x, p.z, s) > part or (s > 0 and p.y > 1):
                continue
            x, z = p.x + 0.24 * s * math.sin(a), p.z + 0.24 * s * math.cos(a)
            pose('pied-mur-a' if bruit('pa', p.x, p.z, s) < 0.5 else 'pied-mur-b', x, p.y, z, p.cap + (0 if s > 0 else 180), (p.etire[0], 1, 1), 'ivoire' if s < 0 else p.peinture)
    for p in murs:                                           # les plafonds des étages, sous leurs lattes, là où le plancher existe
        if p.objet == 'toit-latte' and sol_sous(p.x, p.z, p.y) == ETAGE and bruit('pl', p.x, p.z) < 0.55:
            pose('platras-a' if bruit('pq', p.x, p.z) < 0.5 else 'platras-b', p.x, ETAGE, p.z, 90 * int(4 * bruit('pr', p.x, p.z)))
    return P


# Ce qui est peint ou griffonné au mur : (dessin, x, z, hauteur du milieu, côté[, étage]). Chaque marque va sur le pan plein le plus proche,
# du côté dit, à sa hauteur ; `ecrits` échoue s'il n'y en a pas à moins de quatre mètres.
ECRITS = [
    ('mur-feu', 31, 45.8, 2.3, E), ('mur-eau', 25.2, 87, 1.9, N), ('mur-abri', 41, 66.8, 2.0, O), ('mur-rive', 50, 19, 2.1, N), ('mur-poisson', 89, 26.3, 2.3, O), ('fleche', 41, 50.8, 1.6, O),
    ('enfants', 12.5, 59, 0.95, N), ('enfants', 19.6, 41, 0.95, S, 4.5), ('mains', 31, 24, 1.2, E), ('mains', 89, 39, 1.3, O), ('mains', 34, 107, 1.2, E), ('mains', 33.2, 22, 1.3, N),
    ('comptes-a', 76, 25, 1.5, O), ('gong', 68.2, 32, 1.6, N), ('fleche', 68.2, 32, 0.98, N), ('comptes-b', 32.9, 87, 1.4, S), ('bol', 34, 89, 1.6, O), ('comptes-c', 110, 47.2, 1.5, O, 4.5), ('plan', 95, 45, 1.6, S, 4.5), ('comptes-a', 41, 58.2, 1.4, E, 4.5), ('bol', 14, 87, 1.6, N), ('bol', 65.2, 81, 1.75, N),
    ('menus', 11.3, 109, 1.9, N), ('bonheur', 31, 47.7, 1.8, O, 4.5), ('cadres', 28.7, 41, 1.6, S, 4.5), ('cadres', 6, 51.2, 1.6, E),
]


# Les affiches, par mur : (x, z, côté, étage, [(dessin, décalage le long du mur, hauteur du milieu), …]) ; le décalage va vers +x ou +z.
AFFICHES = [
    (41, 46.4, O, 0, [('affiche-film', -1.75, 1.75), ('affiche-opera', -.92, 1.70), ('affiche-opera', -.11, 1.74), ('affiche-the', .73, 1.80), ('affiche-savon', 1.55, 1.62)]),
    (41, 77, O, 0, [('affiche-abri', -1.50, 1.75), ('affiche-abri', -.62, 1.72), ('affiche-veilleur', .36, 1.80), ('affiche-eau', 1.35, 1.70)]),
    (41, 66.8, O, 0, [('avis-0', .95, 1.88), ('avis-1', 1.36, 1.80), ('avis-2', .98, 1.34), ('avis-3', 1.38, 1.27)]),
    (31, 27, E, 0, [('affiche-the', -.50, 1.75), ('affiche-baume', .42, 1.68)]),
    (76, 25, E, 0, [('affiche-poisson', -1.15, 1.70), ('affiche-vapeur', .0, 1.78), ('avis-1', .80, 1.86), ('avis-3', 1.20, 1.78), ('avis-0', .83, 1.32)]),
    (45.3, 81, S, 0, [('affiche-baume', -1.50, 1.72), ('affiche-petards', -.74, 1.98), ('affiche-petards', -.13, 1.95), ('affiche-petards', -.72, 1.57), ('affiche-savon', .85, 1.72)]),
    (89, 63, O, 0, [('affiche-veilleur', -.46, 1.72), ('affiche-eau', .48, 1.76)]),
    (34, 103, E, 0, [('affiche-the', -1.50, 1.75), ('affiche-opera', -.62, 1.68), ('affiche-film', .28, 1.74)]),
    (79, 76, E, 0, [('affiche-abri', -.48, 1.76), ('affiche-sentinelle', .47, 1.62)]),
    (65.2, 19, N, 0, [('affiche-quai', -1.50, 1.74), ('affiche-quai', -.62, 1.72), ('affiche-sentinelle', .36, 1.72), ('affiche-vapeur', 1.36, 1.80)]),
    (16.8, 41, N, 0, [('affiche-gardien-miroir', 1.75, 1.62)]), (27, 41, N, 0, [('affiche-gardien', -1.60, 1.62)]),
    (11.3, 109, N, 0, [('affiche-coq', 1.32, 1.75)]), (99.8, 40, N, 0, [('affiche-poisson', .2, 1.92)]),
    (10.5, 41, S, 4.5, [('affiche-carpe', .55, 1.70), ('photo-famille', -.45, 1.62)]), (24.2, 41, S, 4.5, [('photo-mariage', -.3, 1.62), ('affiche-coq', .7, 1.66)]),
    (110, 51.7, O, 4.5, [('photo-famille', -.4, 1.66), ('photo-mariage', .1, 1.60)]), (91, 65, N, 4.5, [('affiche-film', -.45, 1.70), ('affiche-carpe', .55, 1.62)]),
]


# Les enseignes en travers des rues : (mot, x, z du mur, côté où elles s'avancent).
SUSPENDUES = [
    ('mur-the', 34, 104.6, E), ('mur-riz', 34, 91.4, E), ('mur-auberge', 89, 51.0, O), ('mur-remedes', 41, 47.6, O), ('mur-tissus', 41, 65.4, O), ('mur-poisson', 89, 31.0, O), ('mur-riz', 79, 48.6, E), ('mur-remedes', 79, 64.6, E), ('mur-the', 31, 43.4, E), ('mur-tissus', 47.0, 81, S),
]


def ecrits(murs):
    P = []
    pans = [p for p in murs if re.fullmatch(r'(mur|etage)-(brique|enduit|halle)-[24]', p.objet) and p.bloc != 'pourtour']
    # Chaque affiche d'un mur passe 4 mm devant la précédente : elles se recouvrent sans se mêler.
    colles = [(nom, x, z, h, cap, y, u, 0.004 * k) for x, z, cap, y, L in AFFICHES for k, (nom, u, h) in enumerate(L)]
    for nom, x, z, h, cap, y, u, devant in [(*e, 0.0, 0, 0) if len(e) == 5 else (*e, 0, 0) for e in ECRITS] + colles:
        a = math.radians(cap)
        nx, nz = round(math.sin(a)), round(math.cos(a))
        # un pan du bon axe, sur ce mur (à 60 cm près), à cet étage
        bons = [p for p in pans if abs(p.y - y) < 0.5 and (p.cap % 180 == 0) == (nz != 0) and abs((p.z - z) if nz else (p.x - x)) < 0.6]
        p = min(bons, key=lambda p: abs(p.x - x) + abs(p.z - z), default=None)
        assert p and abs(p.x - x) + abs(p.z - z) < 4.6, (nom, x, z, p)
        e = devant + (0.25 if (p.cap - cap) % 360 == 0 else 0.222)         # dehors, l'enduit dépasse de la brique
        assert abs(u) < int(p.objet[-1]) / 2, (nom, x, z, p)
        P.append(Pose(nom, round(p.x + e * nx + u * abs(nz), 3), y + h, round(p.z + e * nz + u * abs(nx), 3), cap, (1, 1, 1), None, None, None))
    # Les pans nus du dehors (porteur, #122 : « trop uniformes ») : deux sur trois portent ce qu'on y a collé, une à quatre affiches qui se chevauchent un peu.
    pris = [(x, z) for _, x, z, *_ in ECRITS] + [(x, z) for x, z, *_ in AFFICHES] + [(x, z) for _, x, z, _ in SUSPENDUES]
    noms = ('affiche-the', 'affiche-savon', 'affiche-baume', 'affiche-vapeur', 'affiche-petards', 'affiche-opera', 'affiche-film', 'affiche-veilleur', 'affiche-abri', 'affiche-eau', 'affiche-carpe', 'affiche-gardien', 'affiche-coq', 'affiche-poisson', 'affiche-quai', 'affiche-sentinelle', 'avis-0', 'avis-1', 'avis-2', 'avis-3')
    for p in pans:
        if p.y > 1 or p.objet[-1] != '4' or bruit('af', p.x, p.z) > 0.66 or any(abs(p.x - x) + abs(p.z - z) < 3 for x, z in pris):
            continue
        a = math.radians(p.cap)
        nx, nz = round(math.sin(a)), round(math.cos(a))
        n = 1 + int(4 * bruit('an', p.x, p.z))
        u = -0.42 * (n - 1) + 1.2 * (bruit('au', p.x, p.z) - 0.5)
        for k in range(n):
            nom = noms[int(len(noms) * bruit('ao', p.x, p.z, k))]
            v, h = u + 0.84 * k, 1.70 + 0.22 * (bruit('ah', p.x, p.z, k) - 0.5)
            P.append(Pose(nom, round(p.x + (0.25 + 0.004 * k) * nx + v * abs(nz), 3), h, round(p.z + (0.25 + 0.004 * k) * nz + v * abs(nx), 3), p.cap, (1, 1, 1), None, None, None))
    # Les murs de l'armée, des deux côtés, entre leurs contreforts.
    for p in murs:
        if not p.objet.startswith('muraille'):
            continue
        for k, (cote, u) in enumerate(((c, u) for c in (0, 180) for u in (-0.75, 1.2))):
            if bruit('am', p.x, p.z, k) > 0.8:
                continue
            a = math.radians(p.cap + cote)
            nx, nz = round(math.sin(a)), round(math.cos(a))
            nom = noms[int(len(noms) * bruit('aq', p.x, p.z, k))]
            v = u * p.etire[0]
            P.append(Pose(nom, round(p.x + 0.22 * nx + v * nz, 3), p.y + 1.62 + 0.3 * (bruit('ar', p.x, p.z, k) - 0.5), round(p.z + 0.22 * nz - v * nx, 3), p.cap + cote, (1, 1, 1), None, None, None))
    for nom, x, z, cap in SUSPENDUES:                        # le mur est derrière ; la planche s'avance de ce côté
        a = math.radians(cap)
        nx, nz = round(math.sin(a)), round(math.cos(a))
        haut = nom in ('mur-the', 'mur-auberge', 'mur-poisson')
        P.append(Pose('panneau-haut' if haut else 'panneau-carre', round(x + 0.24 * nx, 3), 0.0, round(z + 0.24 * nz, 3), cap - 90, (1, 1, 1), None, None, None))
        d = 0.24 + 0.22 + (0.475 if haut else 0.36)
        for s in (1, -1):
            # une face puis l'autre, 5 mm devant le bois
            P.append(Pose(nom, round(x + d * nx + 0.030 * s * nz, 3), 2.45 + (0.925 if haut else 0.37), round(z + d * nz - 0.030 * s * nx, 3), cap - 90 + (0 if s < 0 else 180), (0.86, 0.86, 0.86) if haut else (0.98, 0.98, 0.98), None, None, None))
    return P


_ab = lambda s: ('dechets-%s-a' % s, 'dechets-%s-b' % s)
SORTES = {'ateliers': ('dechets-atelier',) * 2, 'logements': _ab('maison'), 'auberge': _ab('maison'), 'restaurant': ('dechets-cuisine',) * 2, 'marche': _ab('marche'), 'halle': _ab('marche'), 'entrepot': _ab('rue'), None: _ab('rue')}


# Ce qui ne laisse place à aucun objet ; une marche ne compte que si l'on ne tient pas debout dessous.
PLEINS = [b for b in PLAN['blocs'] if (b['kind'] in ('wall', 'crate', 'stall', 'post', 'trunk') and b['size'][1] > 0.4) or (b['kind'] == 'step' and b['min'][1] < 1.0)]


def dechets(murs, occupe):
    """L'eau et le vent ont tout poussé contre les murs : dedans ce que la pièce contenait, dehors ce que la rue charrie."""
    P = []
    pleins = PLEINS
    libre = lambda x, z, y: not any(b['min'][0] - .9 < x < b['min'][0] + b['size'][0] + .9 and b['min'][2] - .9 < z < b['min'][2] + b['size'][2] + .9 and b['min'][1] < y + .5 < b['min'][1] + b['size'][1] for b in pleins)
    for p in murs:
        if not p.objet.startswith(('mur-', 'etage-')) or p.etire[1] < 0.9 or p.objet[-2:] not in ('-4', 'ur', 'ts', 'es') or p.bloc == 'pourtour':
            continue
        a = math.radians(p.cap)
        for s in (1, -1):
            x, z, t = p.x + 1.6 * s * math.sin(a), p.z + 1.6 * s * math.cos(a), bruit('de', p.x, p.z, p.y, s)
            lieu = next((n for n, ((u, v, l, q), *_) in BATIMENTS.items() if n != 'terrasse' and u < x < u + l and v < z < v + q), None)
            if t > (0.4 if lieu == 'marche' else 0.8) or not libre(x, z, p.y) or (p.y > 1 and (lieu is None or sol_sous(x, z, 9) == 0)) or occupe(x, z, 1.1, p.y):
                continue
            P.append(Pose(SORTES[lieu][t > (0.2 if lieu == 'marche' else 0.4)], round(x, 2), p.y, round(z, 2), p.cap + (180 if s < 0 else 0) + 24 * (bruit('dc', x, z) - .5), (1, 1, 1), None, None, None))
    P = [p for p in P if p.y < 1 or all(sol_sous(p.x + a, p.z + b, 9) > 1 for a in (-1.3, 0, 1.3) for b in (-1.3, 0, 1.3))]      # à l'étage, rien ne déborde sur le vide
    for i in range(6, 116, 5):                               # et au milieu, plus rare : ce que les pas et le vent ont dispersé
        for j in range(4, 113, 5):
            for y in (0.0, ETAGE):
                x, z, t = i + 3 * bruit('mi', i, j, y), j + 3 * bruit('mj', i, j, y), bruit('mt', i, j, y)
                lieu = next((n for n, ((u, v, l, q), *_) in BATIMENTS.items() if n != 'terrasse' and u + 1.5 < x < u + l - 1.5 and v + 1.5 < z < v + q - 1.5), None)
                if t > (0.2 if lieu == 'marche' else 0.45 if lieu else 0.3) or not libre(x, z, y) or occupe(x, z, 1.0, y) or (y and (lieu not in ('logements', 'auberge', 'marche') or not all(sol_sous(x + a, z + b, 9) > 1 for a in (-1.3, 0, 1.3) for b in (-1.3, 0, 1.3)))):
                    continue
                P.append(Pose(SORTES[lieu][t > (0.1 if lieu == 'marche' else 0.2)], round(x, 2), y, round(z, 2), 360 * bruit('mc', i, j), (1, 1, 1), None, None, None))
    return P


def tout():
    """Toutes les poses du quartier, et les zones de verdure."""
    P, creves = structure()
    e = 62 / 15 / 4
    muree = next(p for p in P if p.objet == 'maison-muree' and p.x == 9)      # le bol est devant une porte murée de la cour
    for lieu, liste in MEUBLES.items():
        for objet, x, z, cap, *y in liste:
            if objet == 'seuil-bol':
                x, z = muree.x + 0.32, muree.z + 0.2
            P.append(Pose(objet, x, y[0] if y else 0.0, z, cap, (e, 1, 1) if objet == 'auvent' else (1, 1, 1), None, 'panier' if objet == 'appui-panier' else None, lieu))
    places = [(p.x, p.z, p.y) for p in P if p.objet in MEUBLES_NOMS]
    # le cœur de la place, du gong aux bancs, reste sans déchets : ses scènes doivent ressortir (#85) ; la file des pas vers l'eau, au marché, aussi
    occupe = lambda x, z, r, y: (y < 1 and (41 < x < 74 and 83 < z < 113 or 58 < x < 62 and 72 < z < 81)) or any(abs(h - y) < 1 and math.hypot(x - a, z - b) < r + 0.7 for a, b, h in places)
    P += [p for p in decombres(P, creves, occupe) + ecrits(P) + dechets(P, occupe) if p.y > 1 or not devant_un_trou(p.x, p.z)]
    V, zones = verdure(creves)
    V = [p for p in V if p.y > 1 or not devant_un_trou(p.x, p.z)]
    # rien ne pousse devant les coups de hache : ce sont eux qu'il faut voir
    scenes = [(p.x - 1.5, p.z + 0.6) for p in P if p.objet == 'amarre-tranchee']
    return P + [p for p in V if not p.objet.startswith(('fougere', 'herbe')) or all(math.hypot(p.x - x, p.z - z) > 1.3 for x, z in scenes)], zones


def controle(P):
    """Aucune pose étirée hors mesure, aucun objet dans un mur, une caisse, un étal ou un escalier."""
    for p in P:
        assert p.objet in ('chevetre-bois', 'terrasse', 'corniche', 'parapet-4', 'cable') or all(0.58 < abs(v) < 1.31 for v in p.etire), p
    pleins = PLEINS
    for lieu, liste in MEUBLES.items():
        for objet, x, z, cap, *y in liste:
            h = (y[0] if y else 0) + 0.5
            for b in pleins:
                (bx, by, bz), (l, t, d) = b['min'], b['size']
                assert objet in ('appui-panier', 'refuge-grue', 'seuil-bol', 'ampoule', 'cage-oiseau', 'crochets') or objet.startswith(('vente-', 'amarre-', 'paniers-', 'abat-jour')) or not (bx < x < bx + l and bz < z < bz + d and by < h < by + t), (lieu, objet, x, z, b['id'])


if __name__ == '__main__':
    P, zones = tout()
    controle(P)
    print(len(P), 'poses,', len({p.objet for p in P}), 'modèles,', len(zones), 'zones de verdure')
