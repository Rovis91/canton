# Ce qui change pendant la partie, donc hors de la lumière du quartier : barricade et mur en kit, cassables, bidons, boîte de munitions,
# panier du câble. Chaque modèle est autour de son pied, sa largeur le long de x : 3 m pour un kit, 6 m pour une cloison ou une palissade
# (le jeu les étire à la largeur de leur baie).
# Fabrication : fabriquer_mobiles.py.
import math
from kit import NEUF, Objet, Rep, V, bruit
from objets import FICHES as F1, eclat, panier
from objets_maison import paquet
from objets_rue import FICHES as F2, OBJETS as RUE, debout, latte, tas
from objets_atome import AIGUILLES
from objets_zones import AUTRES, FERMETURES, FICHES_MOBILES
from recolte import FICHES as FICHES_RECOLTE, OBJETS as RECOLTE, VUES as VUES_RECOLTE
from vigie import OBJETS as VIGIE

TAU = 2 * math.pi
TON_NEUF = 0.34                                              # du bois frais, déjà mouillé (teinte `sciage`) : plus clair que le quartier, sans jaunir à côté du quai
BRIQUE = dict(teinte='brut', usure=0.5, mousse=0.1, ton=0.42)   # `eclat` choisit la matière


def planche(r, x0, x1, y, z, l, e, cle, dy=0.0):
    """Une planche couchée, un peu de travers, sa teinte à elle ; ses deux bouts francs."""
    latte(r.avec(ton=r.ton + 0.34 * (bruit(cle, 't') - 0.5)), (x0, y - dy, z), (x1, y + dy, z), l, e)


def rompue(r, x0, x1, y, z, l, e, cle, jeu=4):
    """Ce qui reste d'une planche cassée : le moignon part de x0 vers x1, le bois a filé en échardes inégales.
    jeu : ce qu'il penche, en degrés ; 0 là où il mordrait dans le plan de la planche voisine."""
    q = r.place(x0, y, z, rz=jeu * (bruit(cle, 'i') - 0.5) + (-90 if x1 > x0 else 90), ton=r.ton + 0.34 * (bruit(cle, 't') - 0.5))
    L, h, n = abs(x1 - x0), e / 2, 4
    q.boite(-l / 2, l / 2, 0, L, -h, h, 'frgdb', long='y')
    for k in range(n):
        a, c = -l / 2 + l * k / n, -l / 2 + l * (k + 1) / n
        p, m = a + (c - a) * (0.15 + 0.7 * bruit(cle, k, 'p')), L + 0.03 + 0.24 * bruit(cle, k, 'h') ** 2
        q.poly([(a, L, h), (c, L, h), (p, m, 0)])
        q.poly([(c, L, -h), (a, L, -h), (p, m, 0)])


def une_barricade(nom, casse):
    """Un kit : deux poteaux sur leurs semelles, sept rangs de planches neuves, une fois devant, une fois derrière. On tire entre les rangs.
    3 m de large : deux côte à côte ferment une porte."""
    o = Objet(nom, 0, NEUF)
    b = Rep(o, mat='bois', teinte='sciage', mousse=0.0, ton=TON_NEUF)
    f = b.avec(mat='acier', teinte='charbon')
    for s in (-1, 1):
        x = s * 1.02
        b.place(x, 0.09, 0, rz=0.8 * (bruit('po', s) - 0.5), ton=TON_NEUF - 0.05).boite(-0.06, 0.06, 0, 2.86, -0.06, 0.06, 'frgdh', long='y')
        b.place(x).bloc(-0.07, 0.07, 0, 0.10, -0.20, 0.20, 0.01, 'frgdh')
        for w in (-1, 1):                                    # les jambes, de la semelle au poteau
            latte(b, (x + 0.085 * w, 0.10, w * 0.17), (x + 0.085 * w, 0.62, w * 0.02), 0.08, 0.035)
    for j in range(7):
        n = lambda q: bruit('barricade', j, q)
        y, z, l, dy = 0.30 + 0.405 * j, 0.077 * (1 if j % 2 else -1), 0.235 + 0.05 * n('l'), 0.045 * (n('d') - 0.5)
        a, c = -1.495 + 0.05 * n('a'), 1.495 - 0.05 * n('c')
        if casse and j in (2, 5):                            # rompue entre les poteaux
            rompue(b, a, -0.55 + 0.3 * n('m'), y, z, l, 0.032, (j, 'g'))
            rompue(b, c, 0.75 - 0.2 * n('n'), y, z, l, 0.032, (j, 'd'))
        elif casse and j == 3:                               # un clou a lâché : elle pend à l'autre
            latte(b, (c, y + 0.02, z), (c - 2.35, 0.42, z + 0.05), l, 0.032)
        elif casse and j == 6:                               # il n'en reste qu'un bout
            rompue(b, c, 0.30, y, z, l, 0.032, (j, 'd'))
        else:
            planche(b, a, c, y, z, l, 0.032, (nom[:9], j), dy)
        for s in (-1, 1):                                    # deux clous forgés par poteau
            if not (casse and s < 0 and j in (3, 6)):
                for e in (-0.06, 0.06):
                    f.place(1.02 * s + e / 3, y + s * dy * 0.68 + e, z + math.copysign(0.016, z), rx=math.copysign(90, z)).tour([(0.014, 0), (0.010, 0.006), (0, 0.008)], 5)
    if not casse:                                            # l'écharpe, qui tient le tout d'équerre
        planche(b.avec(ton=TON_NEUF - 0.06), -0.98, 0.98, 1.50, -0.112, 0.13, 0.03, 'ech', 1.02)
    else:
        for k in range(4):
            debout(b.place(-1.0 + 0.62 * k, 0.03 + 0.012 * k, 0.11 * (-1) ** k, ry=70 + 40 * bruit('bs', k), rx=-90), -0.11, 0.11, -0.22, 0.25, 0, 0.03, 0.14, 0.10)
    o.volume((0, 1.5, 0), (3, 3, 0.4))
    return o


def fil_barbele(r, pts, cle, pas=0.16):
    """Un fil tendu de point en point, une épine à deux pointes tous les 16 cm."""
    P = [V(p) for p in pts]
    r.tube(P, 0.006, 3)
    for i, (a, c) in enumerate(zip(P, P[1:])):
        n = max(1, round((c - a).length / pas))
        for k in range(n):
            m, g = a + (c - a) * ((k + 0.5) / n), 6.28 * bruit(cle, i, k)
            w = V((0.4, math.cos(g), math.sin(g))) * 0.034
            r.poly([m - w + V((0.006, 0.006, 0)), m + w, m - w - V((0.006, 0.006, 0))])


def des_barbeles(nom, casse):
    """Le kit : deux croisillons de bambou frais, une traverse, et le fil du quai roulé autour, en deux rouleaux croisés.
    3 × 0,9 × 0,9 m : on s'y prend les jambes, on ne s'y cache pas. Usé, le fil a cédé d'un côté et un croisillon s'ouvre."""
    o = Objet(nom, 0, NEUF)
    b = Rep(o, mat='ecorce', teinte='bambou', mousse=0.0, ton=TON_NEUF)
    f = Rep(o, mat='rouille', mousse=0.0)
    h = lambda x: 0.52 - (0.24 * max(0, x + 0.2) if casse else 0)                          # la traverse penche du côté qui a lâché
    b.tube([(-1.42, h(-1.42), 0), (0, h(0), 0), (1.42, h(1.42), 0)], 0.032, 7, bouts=True)
    for x in (-1.15, 1.15):
        ouvert = casse and x > 0
        for s in (-1, 1):
            haut, large = (0.52, 0.44) if ouvert else (0.90, 0.36)
            b.avec(ton=TON_NEUF - 0.05).tube([(x + 0.035 * s, 0, -0.42 * s), (x + 0.035 * s, haut, large * s)], [0.032, 0.026], 7, bouts=True)
        y = h(x)
        for k in range(3):                                   # la ligature de chanvre
            u = x - 0.02 + 0.02 * k
            b.avec(teinte='corde', ton=0.55).tube([(u, y + 0.045 * math.cos(q), 0.045 * math.sin(q)) for q in (0, 1.26, 2.51, 3.77, 5.03, 6.28)], 0.009, 4)
    tours, n = 5, 8
    for sens in (-1, 1):                                     # deux rouleaux croisés autour de la traverse
        pts = []
        for i in range(tours * n + 1):
            t, a = i / (tours * n), 2 * math.pi * i / n * sens + (0 if sens > 0 else 1.1)
            x = -1.40 + 2.80 * t
            r = 0.36 + 0.05 * (bruit(nom[:8], sens, i) - 0.5)
            y = max(0.02, h(x) - 0.06 + r * math.cos(a) * (0.6 if casse and x > 0.3 else 1))
            pts.append((x, y, r * math.sin(a) * 1.05))
        fil_barbele(f, pts[: round(len(pts) * (0.72 if casse and sens > 0 else 1))], (nom, sens))
    if casse:                                                # le bout rompu traîne par terre
        fil_barbele(f, [(0.62, 0.30, 0.34), (0.80, 0.06, 0.40), (1.10, 0.02, 0.36), (1.36, 0.02, 0.41)], (nom, 'bout'))
    o.volume((0, 0.45, 0), (3, 0.9, 0.9))
    return o


def barbeles_detruits(d):
    """Le bambou rompu à plat, le fil en boucles molles au sol."""
    o = Objet('barbeles-detruits', d, NEUF)
    b = Rep(o, mat='ecorce', teinte='bambou', mousse=0.0, ton=TON_NEUF - 0.06)
    f = Rep(o, mat='rouille', mousse=0.0)
    for k in range(6):
        l, a = 0.35 + 0.3 * bruit('bd', k), math.radians(180 * bruit('bd', 'a', k))
        x, z, y = -1.15 + 0.46 * k, 0.26 * (bruit('bd', 'z', k) - 0.5) * 2, 0.034
        b.tube([(x - l * math.cos(a), y, z - l * 0.6 * math.sin(a)), (x + l * math.cos(a), y, z + l * 0.6 * math.sin(a))], 0.028, 6, bouts=True)
    for k in range(3):
        c, R = -0.95 + 0.95 * k, 0.26 + 0.08 * bruit('bd', 'r', k)
        fil_barbele(f, [(c + (R + 0.02 * i) * math.cos(0.8 * i + k), 0.015 + 0.05 * bruit('bd', 'y', k, i), 0.8 * R * math.sin(0.8 * i + k)) for i in range(10)], ('bd', k))
    o.volume((0, 0.05, 0), (3, 0.1, 0.9))
    return o


def barricade_detruite(d):
    """Les planches à plat et les deux semelles, sous la cheville."""
    o = Objet('barricade-detruite', d, NEUF)
    b = Rep(o, mat='bois', teinte='sciage', mousse=0.0, ton=TON_NEUF)
    for s in (-1, 1):
        q = b.place(s * 1.02, 0, 0, ry=14 * s)
        q.bloc(-0.07, 0.07, 0, 0.10, -0.20, 0.20, 0.01, 'frgdh')
    for s in (-1, 1):                                        # les poteaux, couchés l'un sur l'autre
        b.place(-0.75 + 0.5 * s, 0.06 + 0.05 * (s > 0), 0.14 * s, ry=9 * s - 3, ton=TON_NEUF - 0.05).boite(0, 1.5, -0.06, 0.06, -0.06, 0.06, 'frgdhb')
    for k in range(11):
        n = lambda q: bruit('bad', k, q)
        l = 0.35 + 1.3 * n('l') ** 1.4
        q = b.place(-1.0 + 2.0 * n('x'), 0.018 + 0.026 * (k % 4) + 0.0022 * k, 0.5 * (n('z') - 0.5), ry=90 + 50 * (n('r') - 0.5), rx=-90 + 2 * n('i'), ton=TON_NEUF - 0.08 + 0.16 * n('t'))
        debout(q, -0.12, 0.12, -l / 2, l / 2, 0, 0.032, 0.2 * n('h'), 0.14 * n('b'))
    return o


def remblai(r, x0, x1, y0, y1, z, cle):
    """La terre et les briques qu'on voit là où une planche manque ; z : le nu de la terre, signé du côté qu'on regarde."""
    s = math.copysign(1, z)
    t = r.avec(mat='vase', teinte='brun', ton=0.34, usure=0.5)
    n, m = max(2, round((x1 - x0) / 0.16)), max(2, round((y1 - y0) / 0.12))
    bosse = lambda a, c: 0.045 * bruit(cle, round(a * n), round(c * m)) * (0 < a < 1 and 0 < c < 1)
    t.nappe(lambda a, c: ((x0 + (x1 - x0) * a) if s > 0 else (x1 - (x1 - x0) * a), y0 + (y1 - y0) * c, z + s * bosse(a, c)), n, m, x1 - x0, y1 - y0)
    for k in range(round((x1 - x0) * (y1 - y0) * 14)):
        x, y = x0 + (x1 - x0) * (0.08 + 0.84 * bruit(cle, k, 'x')), y0 + (y1 - y0) * (0.1 + 0.7 * bruit(cle, k, 'y'))
        eclat(r.avec(**BRIQUE).place(x, y, z, ry=50 * (bruit(cle, k, 'r') - 0.5), rz=40 * (bruit(cle, k, 'z') - 0.5)), 0.17 + 0.07 * bruit(cle, k, 'l'), 0.07, 0.10, (cle, k))


def un_mur(nom, casse):
    """Un kit : deux panneaux de grosses planches chevillées, l'entre-deux rempli sur place de terre et de briques des gravats."""
    o = Objet(nom, 0, NEUF)
    b = Rep(o, mat='bois', teinte='sciage', mousse=0.0, ton=TON_NEUF - 0.04)
    trous = {1: {(3, -1), (4, -1), (5, -1), (7, 1)}, -1: {(2, 1), (6, -1)}} if casse else {1: set(), -1: set()}    # (rang, côté), par face
    H, N = 2.93, 10
    h = H / N
    for s in (1, -1):
        b.avec(mat='vase', teinte='brun', ton=0.24, usure=0.5).rect(*(((-1.46, 0, 0.085), (1.46, 0, 0.085), (-1.46, H, 0.085)) if s > 0 else ((1.46, 0, -0.085), (-1.46, 0, -0.085), (1.46, H, -0.085))))
        for j in range(N):                                   # la terre se voit entre les planches : elles ne joignent pas
            y, l, e = h * (j + 0.5), h - 0.012 - 0.012 * bruit(nom[:3], s, j, 'l'), 0.05
            cotes = [c for r, c in trous[s] if r == j]
            if not cotes:
                planche(b, -1.5, 1.5, y, s * 0.125, l, e, ('mur', s, j))
            for c in cotes:                                  # elle a cédé d'un côté du montant : un moignon au bout, le reste tient
                rompue(b, -c * 1.5, c * 0.12, y, s * 0.125, l, e, ('mr', s, j), 0)
                rompue(b, c * 1.5, c * 1.12, y, s * 0.125, l, e, ('mm', s, j), 0)
                remblai(b, min(c * 0.10, c * 1.2), max(c * 0.10, c * 1.2), y - h / 2, y + h / 2, s * 0.09, ('re', s, j))
        for x in (-1.24, 0, 1.24):                           # les montants, et leurs chevilles
            b.place(x, 0, s * 0.169, ton=TON_NEUF - 0.10).boite(-0.075, 0.075, 0, 2.97, -0.019, 0.019, 'frgdh', long='y')
            for j in range(N):
                b.place(x + 0.03 * (-1) ** j, h * (j + 0.5), s * 0.188, rx=90 * s, ton=TON_NEUF - 0.16).tour([(0.017, 0), (0.015, 0.012), (0, 0.013)], 6)
    for s in (-1, 1):                                        # les bouts, fermés par des planches debout : deux murs côte à côte se touchent, sans jour
        b.place(s * 1.478, ton=TON_NEUF - 0.07).boite(-0.022, 0.022, 0, 2.92, -0.098, 0.098, 'frgdh', long='y')
    t = b.avec(mat='vase', teinte='brun', ton=0.34, usure=0.5)      # le dessus : la terre tassée, des briques prises dedans
    t.nappe(lambda a, c: (-1.455 + 2.91 * a, 2.87 + 0.07 * bruit('cr', round(a * 14), round(c * 2)) * (0 < a < 1), 0.105 - 0.21 * c), 14, 2, 2.91, 0.21)
    for k in range(9):
        eclat(b.avec(**BRIQUE).place(-1.3 + 0.32 * k, 2.90, 0.05 * (-1) ** k, ry=180 * bruit('cb', k)), 0.2, 0.07, 0.11, ('cb', k))
    if casse:
        for s, c in ((1, -1), (-1, 1)):                      # ce qui a coulé par la brèche
            tas(t.place(c * 0.75, 0, s * 0.17), 1.2, 0.36, 0.17, ('co', s), 12, 3)
            for k in range(4):
                eclat(b.avec(**BRIQUE).place(c * (0.35 + 0.28 * k), 0.05 + 0.05 * (k % 2), s * (0.20 + 0.05 * bruit('cp', s, k)), ry=180 * bruit('cq', s, k)), 0.21, 0.07, 0.11, ('cp', s, k))
    o.volume((0, 1.5, 0), (3, 3, 0.4))
    return o


def mur_detruit(d):
    """La terre étalée, les briques et les planches tombées dessus : on y marche."""
    o = Objet('mur-detruit', d, NEUF)
    b = Rep(o, mat='bois', teinte='sciage', mousse=0.0, ton=TON_NEUF - 0.04)
    tas(b.avec(mat='vase', teinte='brun', ton=0.34, usure=0.5), 3.0, 1.4, 0.17, 'md', 20, 5)
    for k in range(22):
        a, r = TAU * bruit('ma', k), math.sqrt(bruit('mr', k))
        eclat(b.avec(**BRIQUE).place(1.4 * r * math.cos(a), 0.03 + 0.10 * (1 - r), 0.48 * r * math.sin(a), ry=180 * bruit('mb', k), rz=16 * (bruit('mc', k) - 0.5)), 0.15 + 0.09 * bruit('me', k), 0.07, 0.11, ('md', k))
    for k in range(10):
        n = lambda q: bruit('mdp', k, q)
        l = 0.5 + 1.2 * n('l')
        q = b.place(-0.95 + 1.9 * n('x'), 0.07 + 0.019 * (k % 4) + 0.0018 * k, 0.4 * (n('z') - 0.5), ry=90 + 50 * (n('r') - 0.5), rx=-90 + 5 * (n('i') - 0.5), ton=TON_NEUF - 0.12 + 0.16 * n('t'))
        debout(q, -0.13, 0.13, -l / 2, l / 2, 0, 0.05, 0.16 * n('h'), 0.12 * n('b'))
    return o


def debris(d):
    """Ce qui reste d'une cloison ou d'une palissade abattue : planches et nattes à plat, sous la cheville."""
    o = Objet('debris', d, 0.7)
    b, v = Rep(o, mat='bois', teinte='brun', usure=0.65), Rep(o, mat='vannerie', teinte='pourri', usure=0.75, ton=0.48)
    for k in range(16):
        n = lambda q: bruit('deb', k, q)
        l = 0.5 + 1.5 * n('l') ** 1.5
        q = b.place(-2.6 + 5.2 * n('x'), 0.018 + 0.022 * (k % 4), 1.5 * (n('z') - 0.5), ry=180 * n('r'), rx=-90 + 2 * n('i'), ton=0.34 + 0.3 * n('t'), teinte=('brun', 'noyer', 'pourri')[k % 3])
        debout(q, -0.09, 0.09, -l / 2, l / 2, 0, 0.024, 0.2 * n('h'), 0.14 * n('b'))
    for k, x in enumerate((-1.5, 1.2)):
        v.place(x, 0.10, 0.1 - 0.2 * k, ry=25 - 60 * k).nappe(lambda s, t: ((s - 0.5) * 1.3, 0.03 * math.sin(5 * s + 3 * t + k), (0.5 - t) * 0.9), 5, 4, 1.3, 0.9)
    for s in (-1, 1):                                        # les pieds restés plantés
        debout(b.avec(teinte='noyer'), s * 2.94 - 0.05, s * 2.94 + 0.05, 0, 0.35 + 0.2 * (s > 0), -0.10, 0.10, 0.18)
    return o


def debris_caisses(d):
    """Un tas de caisses éventré : lattes, paille, cerclages, dans son carré de 2 m."""
    o = Objet('debris-caisses', d, 0.65)
    b, v = Rep(o, mat='bois', teinte='brun', usure=0.6), Rep(o, mat='vannerie', teinte='pourri', usure=0.8, ton=0.5)
    tas(v.place(0.1, 0, 0.05), 1.7, 1.5, 0.16, 'dc', 12, 4)
    for k in range(15):
        n = lambda q: bruit('dca', k, q)
        l = 0.4 + 0.6 * n('l')
        q = b.place(1.5 * (n('x') - 0.5), 0.05 + 0.13 * n('y'), 1.5 * (n('z') - 0.5), ry=180 * n('r'), rx=-90 + 24 * (n('i') - 0.5), rz=14 * (n('j') - 0.5), ton=0.36 + 0.28 * n('t'))
        debout(q, -0.075, 0.075, -l / 2, l / 2, 0, 0.022, 0.12 * n('h'), 0.10 * n('b'))
    return o


def bidon_creve(d):
    """Le fût après l'explosion : la virole ouverte en pétales, noircie, à ras du sol."""
    o = Objet('bidon-creve', d, 0.6)
    t = Rep(o, mat='tole', teinte='charbon', usure=0.75, ton=0.16)
    t.tour([(0, 0.012), (0.27, 0.012), (0.285, 0.0), (0.29, 0.03)], 14)
    for k in range(9):
        a, h = TAU * k / 9, 0.22 + 0.20 * bruit('bc', k)
        def f(s, u, a=a, h=h, k=k):
            e = a + (s - 0.5) * TAU / 9 * (1 - 0.55 * u)
            r = 0.285 + h * u * u * 0.95
            return r * math.sin(e), 0.02 + h * u * (1 - 0.72 * u), r * math.cos(e)
        t.avec(ton=0.12 + 0.12 * bruit('bt', k), teinte='brun' if k % 3 == 0 else 'charbon').nappe(f, 1, 3, 0.18, h)
    return o


# Le code de peinture de l'armée : rouge, ce qui tire ou explose ; vert, ce qui soigne.
ROUGE = dict(teinte='chair', ton=0.40, usure=0.15, mousse=0.0)
VERT = dict(teinte='jade', ton=0.32, usure=0.1, mousse=0.0)
ORANGE = dict(teinte='orange', ton=0.60, usure=0.15, mousse=0.0)      # ce qui sert au joueur (docs/HISTOIRE.md, règle 6)


def _cartouche(r, h):
    """Une cartouche peinte à plat, haute de h, posée sur y = 0."""
    l = 0.13 * h
    r.poly([(-l, 0, 0), (l, 0, 0), (l, 0.62 * h, 0), (-l, 0.62 * h, 0)])
    r.poly([(-0.7 * l, 0.68 * h, 0), (0.7 * l, 0.68 * h, 0), (0.6 * l, 0.86 * h, 0), (0, h, 0), (-0.6 * l, 0.86 * h, 0)])


def munitions(d):
    """La boîte de cartouches qu'une goule traînait encore : tôle kaki, couvercle rejeté, le laiton brille."""
    o = Objet('munitions', d, 0.1)
    t = Rep(o, mat='tole', teinte='kaki', mousse=0.0, ton=0.56, usure=0.1)
    L, P, H = 0.21, 0.12, 0.20
    t.bloc(-L, L, 0, H, P - 0.012, P, 0.004, 'frh'); t.bloc(-L, L, 0, H, -P, -P + 0.012, 0.004, 'frh')
    t.boite(-L, -L + 0.012, 0, H, -P, P, 'gdh', long='y'); t.boite(L - 0.012, L, 0, H, -P, P, 'gdh', long='y')
    t.boite(-L, L, 0.0, 0.01, -P, P, 'h')
    for s in (-1, 1):                                        # les nervures et les poignées de fil
        t.avec(ton=0.44).boite(s * 0.11 - 0.012, s * 0.11 + 0.012, 0.01, H - 0.01, P, P + 0.006, 'fgdh', long='y')
        t.avec(mat='acier', teinte='charbon').tube([(s * L, 0.13, -0.05), (s * (L + 0.03), 0.10, -0.045), (s * (L + 0.03), 0.10, 0.045), (s * L, 0.13, 0.05)], 0.005, 5)
    for z in (0, 180):                                       # le code de l'armée : couvercle rouge, cartouches blanches
        for k in (-1, 0, 1):
            _cartouche(t.place(ry=z).place(0.055 * k, 0.03, P + 0.007, teinte='ivoire', ton=0.9), 0.14)
    c = t.place(0, H, -P, rx=-112, **ROUGE)                  # le couvercle, ouvert vers l'arrière
    c.bloc(-L - 0.004, L + 0.004, -0.008, 0.006, 0, 2 * P, 0.004)
    b = t.avec(mat='acier', teinte='laiton', usure=0.1, ton=0.72)
    for i in range(9):
        for k in range(5):
            x, z = -0.172 + 0.043 * i, -0.082 + 0.041 * k
            y = 0.150 + 0.018 * bruit('mu', i, k)
            b.place(x, y, z).tour([(0.0155, -0.03), (0.0155, 0.028), (0.007, 0.036), (0.006, 0.050), (0, 0.056)], 7)
    t.avec(mat='toile', teinte='charbon', ton=0.3).boite(-L + 0.012, L - 0.012, 0.115, 0.122, -P + 0.012, P - 0.012, 'h')
    o.volume((0, 0.15, 0), (0.45, 0.3, 0.3))
    return o


# Les caisses scellées des anciens postes (#90, #110) : une silhouette par contenu, toutes dans 1,1 × 0,6 × 0,6 m, l'ouverture vers +z. Chacune a quatre
# modèles dans le même repère, sauf le couvercle, autour de sa charnière (CHARNIERE_CAISSE) : le jeu le lève, ôte les scellés quand elle s'ouvre, et le
# contenu quand on l'a pris. Orange, comme tout ce qui sert (#108) ; ni signe ni texte : la forme dit ce qu'il y a dedans.
CHARNIERE_CAISSE = (0, 0.485, -0.275)
_CX, _CH, _CZ = 0.525, 0.485, 0.275
_CUBES = (-0.29, 0.29)                                       # les deux caisses à grenades, jumelles


def _bois_d_armee(o):
    r = Rep(o, mat='bois', **ORANGE)
    return r, r.avec(mat='acier', teinte='charbon', mousse=0.0, usure=0.25, ton=0.30)


def _cotes(b, l, y0, y1, n, jour=0.004):
    """Les quatre côtés d'une caisse large de 2 l : n planches, `jour` entre deux ; puis le fond."""
    e, h = 0.022, (y1 - y0) / n
    for k in range(n):
        a, c, ton = y0 + k * h + jour / 2, y0 + (k + 1) * h - jour / 2, 0.54 + 0.10 * bruit('cs', k)
        for s in (-1, 1):
            b.avec(ton=ton).boite(-l, l, a, c, *sorted((s * _CZ, s * (_CZ - e))), 'frgdhb')
            b.avec(ton=ton - 0.03).boite(*sorted((s * l, s * (l - e))), a, c, -_CZ + e, _CZ - e, 'gdhb')
    b.avec(teinte='brun', ton=0.30).boite(-l, l, y0, y0 + 0.02, -_CZ, _CZ, 'hb')


def _poignee(b, f, x, y):
    """Une corde à chaque bout, sous son tasseau."""
    for s in (-1, 1):
        f.place(s * x, 0, 0, ry=90 * s).boite(-0.20, 0.20, y - 0.02, y + 0.02, 0, 0.006, 'fgdhb')
        b.avec(mat='ecorce', teinte='corde', ton=0.32).tube([(s * (x + 0.004), y - 0.02, -0.10), (s * (x + 0.020), y - 0.11, -0.06), (s * (x + 0.020), y - 0.11, 0.06), (s * (x + 0.004), y - 0.02, 0.10)], 0.010, 5)


def _paille(o, l, y, x=0):
    v = Rep(o, mat='vannerie', teinte='neuf', usure=0.1, mousse=0.0, ton=0.66).place(x, 0, 0)
    v.boite(-l, l, y - 0.015, y, -_CZ + 0.022, _CZ - 0.022, 'h')
    n = max(1, round(l / 0.17))
    for k in range(n):                                       # creusée là où quelque chose reposait
        tas(v.place((k - (n - 1) / 2) * 0.32, y - 0.001, 0.02 * (-1) ** k, ton=0.60 + 0.08 * (k % 3)), min(0.36, 2 * l), 0.40, 0.03, ('cp', k), 9, 2)


def caisse_munitions(d):
    """Le coffre long et plat : planches, deux cerclages d'acier, deux patins."""
    o = Objet('caisse-munitions', d, 0.25)
    b, f = _bois_d_armee(o)
    _cotes(b, _CX, 0.045, _CH, 3)
    for s in (-1, 1):
        b.avec(ton=0.28).boite(s * 0.42 - 0.045, s * 0.42 + 0.045, 0, 0.044, -_CZ + 0.01, _CZ - 0.01, 'frgd', long='w')
        for z in (-1, 1):
            f.boite(s * 0.30 - 0.024, s * 0.30 + 0.024, 0.043, _CH, *sorted((z * _CZ, z * (_CZ + 0.005))), 'frgdh', long='y')
            for y in (0.10, 0.27, 0.43):
                f.avec(ton=0.5).place(s * 0.30, y, z * (_CZ + 0.005), rx=90 * z).tour([(0.009, 0), (0.007, 0.005), (0, 0.006)], 6)
    _poignee(b, f, _CX, 0.35)
    _paille(o, _CX - 0.022, 0.27)
    o.volume((0, 0.3, 0), (1.1, 0.6, 0.6))
    return o


def munitions_couvercle(d):
    """Trois planches à plat, deux barres rouges, la suite des cerclages."""
    o = Objet('caisse-munitions-couvercle', d, 0.25)
    b, f = _bois_d_armee(o)
    L, w = 2 * _CZ, 2 * _CZ / 3
    for k in range(3):
        b.avec(ton=0.54 + 0.10 * bruit('cc', k)).bloc(-_CX, _CX, 0.0, 0.070, k * w + 0.002, (k + 1) * w - 0.002, 0.006, 'frgdhb')
    for s in (-1, 1):
        b.avec(**ROUGE).bloc(s * 0.44 - 0.035, s * 0.44 + 0.035, 0.070, 0.098, 0.03, L - 0.03, 0.004, 'frgdh')
        f.boite(s * 0.30 - 0.024, s * 0.30 + 0.024, 0.070, 0.075, -0.004, L + 0.005, 'gdh', long='w')
        f.boite(s * 0.30 - 0.024, s * 0.30 + 0.024, 0.004, 0.075, L, L + 0.005, 'fgd', long='y')
        f.place(s * 0.30, 0, -0.004, rz=90).tube([(0, -0.03, 0), (0, 0.03, 0)], 0.010, 6, bouts=True)
    return o


def munitions_contenu(d):
    """Des boîtes de tôle kaki debout, trois ouvertes sur leurs balles, et des bandes de laiton par-dessus la paille."""
    o = Objet('caisse-munitions-contenu', d, 0.12)
    t = Rep(o, mat='tole', teinte='kaki', mousse=0.0, ton=0.50, usure=0.1)
    l = Rep(o, mat='acier', teinte='laiton', usure=0.1, mousse=0.0, ton=0.74)
    for k, x in enumerate((-0.38, -0.19, 0.0, 0.19, 0.38)):
        q = t.place(x, 0.26, -0.09, ry=3 * (-1) ** k, ton=0.44 + 0.05 * (k % 3))
        q.bloc(-0.082, 0.082, 0, 0.15, -0.13, 0.13, 0.006, 'frgdh')
        if k % 2 == 0:
            q.avec(ton=0.12).boite(-0.068, 0.068, 0.1502, 0.151, -0.115, 0.115, 'h')
            for i in range(4):
                for j in range(6):
                    l.place(x - 0.051 + 0.034 * i, 0.405, -0.09 - 0.095 + 0.038 * j).tour([(0.013, 0), (0.013, 0.022), (0.006, 0.040), (0, 0.046)], 6)
        else:
            q.avec(mat='acier', teinte='charbon').tube([(0, 0.15, -0.07), (0, 0.175, -0.05), (0, 0.175, 0.05), (0, 0.15, 0.07)], 0.006, 5)
    for k in range(26):                                      # la bande, déroulée devant
        x = -0.44 + 0.034 * k
        l.place(x, 0.315 + 0.012 * math.sin(k * 0.7), 0.125 + 0.012 * math.sin(k * 0.5), rx=90).tour([(0, -0.05), (0.0135, -0.05), (0.0135, 0.018), (0.006, 0.050), (0, 0.062)], 7)
    return o


def caisse_grenades(d):
    """Deux caisses jumelles à claire-voie, hautes et étroites, une croix de lattes sur chaque face, sur deux mêmes patins."""
    o = Objet('caisse-grenades', d, 0.25)
    b, f = _bois_d_armee(o)
    for x in _CUBES:
        q, l = b.place(x, 0, 0), 0.225
        _cotes(q, l, 0.045, _CH, 4, 0.034)
        q.avec(teinte='brun', ton=0.10).boite(-l + 0.024, l - 0.024, 0.066, 0.20, -_CZ + 0.024, _CZ - 0.024, 'frgdh')      # l'ombre du fond, entre les lattes
        for a in range(4):                                   # les montants et la croix
            z, w = (_CZ, l) if a % 2 == 0 else (l, _CZ)
            r = q.place(ry=90 * a, ton=0.70)
            for s in (-1, 1):
                r.boite(s * w - 0.022, s * w + 0.022, 0.04, _CH, z, z + 0.018, 'fgdhb', long='y')
            if a % 2 == 0:
                r.avec(ton=0.76).barre((-w + 0.02, 0.07, z + 0.012), (w - 0.02, _CH - 0.03, z + 0.012), 0.05, 0.022)
                r.avec(ton=0.66).barre((w - 0.02, 0.07, z + 0.020), (-w + 0.02, _CH - 0.03, z + 0.020), 0.05, 0.022)
    for z in (-0.17, 0.17):
        b.avec(ton=0.28).boite(-0.50, 0.50, 0, 0.044, z - 0.04, z + 0.04, 'frgdh')
    for x in _CUBES:
        _paille(o, 0.20, 0.25, x)
        for k in (-1, 1):                                    # trois logements par caisse, vides sauf un
            b.place(x, 0, 0, ton=0.70).boite(k * 0.068 - 0.008, k * 0.068 + 0.008, 0.22, 0.35, -_CZ + 0.022, _CZ - 0.022, 'frgdh', long='w')
    o.volume((0, 0.3, 0), (1.1, 0.6, 0.6))
    return o


def grenades_couvercle(d):
    """Un couvercle par caisse, chacun son anse de corde dressée."""
    o = Objet('caisse-grenades-couvercle', d, 0.25)
    b, f = _bois_d_armee(o)
    L = 2 * _CZ
    for x in _CUBES:
        q = b.place(x, 0, 0)
        for k in range(3):
            q.avec(ton=0.54 + 0.10 * bruit('cg', k)).bloc(-0.245, 0.245, 0.0, 0.05, k * L / 3 + 0.002, (k + 1) * L / 3 - 0.002, 0.006, 'frgdhb')
        for z in (0.07, L - 0.07):
            q.avec(**ROUGE).bloc(-0.235, 0.235, 0.05, 0.074, z - 0.03, z + 0.03, 0.004, 'frgdh')
        q.avec(mat='ecorce', teinte='corde', ton=0.40).tube([(-0.11, 0.05, L / 2), (-0.09, 0.105, L / 2), (0, 0.125, L / 2), (0.09, 0.105, L / 2), (0.11, 0.05, L / 2)], 0.013, 6)
        f.place(x, 0, -0.004, rz=90).tube([(0, -0.05, 0), (0, 0.05, 0)], 0.010, 6, bouts=True)
    return o


def grenades_contenu(d):
    """La grenade à manche qu'il reste, dans son logement : tête de fonte kaki à bague rouge, manche de bois sombre. Une seule, comme CONTENUS (caisses.ts)."""
    o = Objet('caisse-grenades-contenu', d, 0.1)
    q = Rep(o, mat='bois', teinte='brun', usure=0.2, mousse=0.0, ton=0.36).place(_CUBES[0], 0.300, 0.0, rx=-90).place(rx=8)
    q.tour([(0, -0.17), (0.020, -0.17), (0.021, -0.145), (0.017, -0.14), (0.016, 0.04), (0.019, 0.06)], 9)
    t = q.avec(mat='acier', teinte='kaki', usure=0.15, ton=0.34)
    t.tour([(0.020, 0.055), (0.034, 0.065), (0.036, 0.075), (0.036, 0.16), (0.031, 0.175), (0, 0.178)], 12)
    t.avec(**ROUGE).tour([(0.0365, 0.10), (0.0375, 0.102), (0.0375, 0.122), (0.0365, 0.124)], 12)
    return o


def caisse_soins(d):
    """La malle du poste de secours : planches serrées, coins de fer, une large sangle de coton blanc autour du milieu."""
    o = Objet('caisse-soins', d, 0.25)
    b, f = _bois_d_armee(o)
    _cotes(b, _CX, 0.03, _CH, 3)
    c = Rep(o, mat='toile', teinte='ivoire', usure=0.1, mousse=0.0, ton=0.92)
    for s in (-1, 1):
        c.boite(-0.12, 0.12, 0.03, _CH, *sorted((s * _CZ, s * (_CZ + 0.006))), 'frgdh', long='y')
        for z in (-1, 1):                                    # les coins de fer
            f.boite(*sorted((s * _CX - s * 0.05, s * (_CX + 0.004))), 0.03, _CH, *sorted((z * (_CZ - 0.05), z * (_CZ + 0.004))), 'frgdhb', long='y')
            f.avec(ton=0.4).place(s * (_CX - 0.05), 0, z * (_CZ - 0.05)).tour([(0, 0), (0.035, 0), (0.035, 0.03)], 8)
    _poignee(b, f, _CX + 0.004, 0.36)
    _paille(o, _CX - 0.022, 0.24)
    o.volume((0, 0.3, 0), (1.1, 0.6, 0.6))
    return o


def soins_couvercle(d):
    """Le couvercle bombé : des douves cintrées, deux arceaux verts, la sangle blanche qui continue."""
    o = Objet('caisse-soins-couvercle', d, 0.25)
    b, _ = _bois_d_armee(o)
    L, H, n = 2 * _CZ, 0.140, 7
    arc = lambda t, p=0.0: ((H + p) * math.sin(math.pi * t) ** 0.8 + 0.012, L / 2 - (L / 2 + p) * math.cos(math.pi * t))
    def bande(r, x0, x1, p, t0=0.0, t1=1.0, pas=12):
        r.nappe(lambda s, t: (x0 + (x1 - x0) * s, *arc(t1 + (t0 - t1) * t, p)), 1, pas, x1 - x0, 0.75 * (t1 - t0))
    for k in range(n):                                       # les douves
        bande(b.avec(ton=0.52 + 0.12 * bruit('cd', k)), -_CX, _CX, 0.0, k / n + 0.004, (k + 1) / n - 0.004, 2)
    for s in (-1, 1):                                        # les deux joues, pleines
        pts = [(s * _CX, *arc(t / 14)) for t in range(15)]
        b.avec(ton=0.50).poly(pts if s < 0 else pts[::-1])
        bande(b.avec(**VERT), *sorted((s * 0.36 - 0.035, s * 0.36 + 0.035)), 0.007)
    b.boite(-_CX, _CX, 0.0, 0.014, 0.0, L, 'frgdb')
    bande(Rep(o, mat='toile', teinte='ivoire', usure=0.1, mousse=0.0, ton=0.92), -0.12, 0.12, 0.005)
    return o


def soins_contenu(d):
    """Des rouleaux de bandes, deux bocaux verts de l'apothicaire, une pile de linges pliés."""
    o = Objet('caisse-soins-contenu', d, 0.12)
    c = Rep(o, mat='toile', teinte='ivoire', usure=0.05, mousse=0.0, ton=0.94)
    for k in range(9):                                       # les rouleaux, debout
        i, j = k % 3, k // 3
        c.place(-0.40 + 0.105 * i, 0.26, -0.13 + 0.125 * j, ton=0.86 + 0.04 * (k % 3)).tour([(0.046, 0), (0.050, 0.008), (0.050, 0.122), (0.046, 0.130), (0.014, 0.130), (0.012, 0.118), (0, 0.118)], 14)
    v = Rep(o, mat='verre', teinte='jade', usure=0.1, mousse=0.0, ton=0.42)
    for x, z, h in ((0.0, -0.09, 0.17), (0.01, 0.10, 0.145)):
        q = v.place(x, 0.255, z)
        q.tour([(0, 0), (0.066, 0), (0.070, 0.012), (0.070, h - 0.05), (0.040, h - 0.02), (0.040, h)], 14)
        q.avec(mat='bois', teinte='neuf', ton=0.6).tour([(0.043, h), (0.043, h + 0.025), (0, h + 0.028)], 12)
    for k in range(5):                                       # les linges
        c.place(0.28, 0.255 + 0.034 * k, 0.0, ry=2 * (-1) ** k, ton=0.94 if k % 2 else 0.80).bloc(-0.15, 0.15, 0, 0.031, -0.19, 0.19, 0.010, 'frgdh')
    b = c.avec(**VERT)
    b.place(0.28, 0.426, 0).boite(-0.02, 0.02, 0, 0.003, -0.192, 0.192, 'h', long='w')
    return o


def caisse_mine(d):
    """L'étui plat, porté par deux billots qui le tiennent loin du sol : on y passe la main dessous, on ne le traîne pas."""
    o = Objet('caisse-mine', d, 0.25)
    b, f = _bois_d_armee(o)
    _cotes(b, _CX, 0.27, _CH, 2)
    for s in (-1, 1):
        b.avec(teinte='brun', ton=0.34).bloc(s * 0.36 - 0.07, s * 0.36 + 0.07, 0, 0.268, -0.22, 0.22, 0.012, 'frgdh', pas=1)
        for z in (-1, 1):
            f.boite(*sorted((s * _CX - s * 0.09, s * (_CX + 0.004))), 0.27, _CH, *sorted((z * _CZ, z * (_CZ + 0.005))), 'frgdhb')
    _poignee(b, f, _CX + 0.004, 0.43)
    _paille(o, _CX - 0.022, 0.31)
    o.volume((0, 0.3, 0), (1.1, 0.6, 0.6))
    return o


def mine_couvercle(d):
    """Un couvercle mince que bombe un large disque de tôle : la mine était trop haute pour l'étui."""
    o = Objet('caisse-mine-couvercle', d, 0.25)
    b, f = _bois_d_armee(o)
    L = 2 * _CZ
    for k in range(3):
        b.avec(ton=0.54 + 0.10 * bruit('cm', k)).bloc(-_CX, _CX, 0.0, 0.035, k * L / 3 + 0.002, (k + 1) * L / 3 - 0.002, 0.005, 'frgdhb')
    t = f.avec(mat='tole', teinte='charbon', ton=0.34).place(0, 0.035, L / 2)
    t.tour([(0.262, 0.0), (0.258, 0.012), (0.235, 0.014), (0.215, 0.060), (0.195, 0.072), (0, 0.078)], 28)
    t.avec(**ROUGE).tour([(0.196, 0.0722), (0.190, 0.0755), (0.130, 0.0775), (0.126, 0.0765)], 28)
    for k in range(8):
        t.avec(ton=0.5).place(ry=45 * k + 22).place(0.247, 0.013, 0).tour([(0.010, 0), (0.008, 0.007), (0, 0.008)], 6)
    for s in (-1, 1):
        f.place(s * 0.36, 0, -0.004, rz=90).tube([(0, -0.05, 0), (0, 0.05, 0)], 0.010, 6, bouts=True)
    return o


def mine_contenu(d):
    """La mine même que le joueur posera, couchée dans la paille."""
    o = Objet('caisse-mine-contenu', d, 0.1)
    _mine(o, 0.315)
    return o


def scelles(contenu, x, haut, d):
    """Les scellés : deux bandes de toile pâle en travers du couvercle, à ± x, un plomb large comme la paume sur chacune."""
    o = Objet(f'caisse-{contenu}-scelles', d, 0.15)
    t = Rep(o, mat='toile', teinte='coton-ecru', usure=0.3, mousse=0.0, ton=0.80)
    pb = Rep(o, mat='acier', teinte='acier', usure=0.1, mousse=0.0, ton=0.62)
    z, y = _CZ + (0.034 if contenu == 'grenades' else 0.008), _CH + haut
    for s in (-1, 1):
        q = t.place(s * x, 0, 0)
        q.boite(-0.052, 0.052, 0.30, y + 0.004, z, z + 0.004, 'fgdb', long='y')
        q.boite(-0.052, 0.052, y, y + 0.004, 0.10, z + 0.004, 'gdhr', long='w')
        pb.place(s * x, 0.42, z + 0.004, rx=90).tour([(0.046, 0.0), (0.048, 0.008), (0.040, 0.014), (0.032, 0.010), (0, 0.010)], 14)
    return o


CAISSES = {
    'caisse-munitions': caisse_munitions, 'caisse-munitions-couvercle': munitions_couvercle, 'caisse-munitions-contenu': munitions_contenu, 'caisse-munitions-scelles': lambda d: scelles('munitions', 0.13, 0.072, d),
    'caisse-grenades': caisse_grenades, 'caisse-grenades-couvercle': grenades_couvercle, 'caisse-grenades-contenu': grenades_contenu, 'caisse-grenades-scelles': lambda d: scelles('grenades', 0.29, 0.076, d),
    'caisse-soins': caisse_soins, 'caisse-soins-couvercle': soins_couvercle, 'caisse-soins-contenu': soins_contenu, 'caisse-soins-scelles': lambda d: scelles('soins', 0.22, 0.030, d),
    'caisse-mine': caisse_mine, 'caisse-mine-couvercle': mine_couvercle, 'caisse-mine-contenu': mine_contenu, 'caisse-mine-scelles': lambda d: scelles('mine', 0.38, 0.037, d),
}


def mine(d):
    """La mine, 40 cm sur 12, posée à même le sol : une boîte de tôle ronde, son plateau repeint en rouge pour que le joueur la retrouve."""
    o = Objet('mine', d, 0.1)                                # à peine usée : la rouille du jeu couvrirait le kaki et le rouge
    _mine(o)
    o.volume((0, 0.06, 0), (0.4, 0.12, 0.4))
    return o


def _mine(o, y=0.0):
    t = Rep(o, mat='tole', teinte='kaki', mousse=0.15, ton=0.42).place(0, y, 0)
    n = 24
    t.tour([(0.172, 0.0), (0.186, 0.008), (0.186, 0.030), (0.179, 0.036), (0.179, 0.050), (0.186, 0.056), (0.186, 0.074), (0.176, 0.086), (0.150, 0.088)], n)
    t.avec(ton=0.10, mousse=0.0).tour([(0.150, 0.088), (0.146, 0.074), (0.134, 0.074)], n)                  # la fente où le plateau s'enfonce
    r = t.avec(teinte='chair', ton=0.36, mousse=0.0, usure=0.2)                                              # le seul rouge franc de la palette ; l'orange est aux bidons
    r.tour([(0.134, 0.074), (0.134, 0.098), (0.126, 0.104), (0.050, 0.104)], n)
    for k in range(6):                                       # les nervures du plateau
        r.place(0, 0.103, 0, ry=60 * k, ton=0.46).bloc(-0.008, 0.008, 0, 0.007, 0.056, 0.118, 0.003, 'frgdh')
    f = t.avec(mat='acier', teinte='charbon', mousse=0.0, ton=0.4)
    f.tour([(0.050, 0.104), (0.046, 0.113), (0.034, 0.113)], 12)                                             # le bouchon, et sa fente de tournevis
    f.avec(teinte='laiton', ton=0.6, usure=0.3).tour([(0.034, 0.113), (0.030, 0.118), (0, 0.118)], 12)
    f.avec(ton=0.05).place(0, 0.118, 0, ry=25).boite(-0.024, 0.024, 0, 0.001, -0.003, 0.003, 'h')
    for k in range(4):                                       # les agrafes qui ferment la boîte
        f.place(0, 0, 0, ry=45 + 90 * k).bloc(-0.012, 0.012, 0.022, 0.084, 0.182, 0.192, 0.003, 'frgdh')
    c = Rep(o, mat='ecorce', teinte='pourri', mousse=0.1, ton=0.4).place(0, y, 0)                                           # l'anse de corde, retombée sur le flanc
    c.tube([(-0.060, 0.062, 0.172), (-0.052, 0.040, 0.190), (-0.020, 0.014, 0.193), (0.024, 0.012, 0.193), (0.054, 0.038, 0.190), (0.060, 0.062, 0.172)], 0.006, 5)


def corde(d):
    """La corde du panier, de son crochet à la poulie : le jeu la raccourcit quand il monte."""
    o = Objet('corde-panier', 0, NEUF)
    Rep(o, mat='ecorce', teinte='corde').tube([(0, 0, 0), (0.012, 3.0, 0.01), (0.012, 7.0, 0.01), (0, 10.8, 0)], 0.014, 5)
    return o


def livraison(d):
    """Ce que le panier apporte, visible tant qu'on ne l'a pas pris : des paquets ficelés et des bouts de planches qui dépassent."""
    o = Objet('livraison', 0, NEUF)
    r = Rep(o, mousse=0.0)
    paquet(r.place(-0.10, 0.27, -0.04, ry=12, rz=5), 0.36, 0.17, 0.26)
    paquet(r.place(0.15, 0.30, 0.10, ry=-35, rz=-8, ton=0.42), 0.26, 0.15, 0.20)
    for k in range(3):
        r.place(0.16 - 0.05 * k, 0.12, -0.20 + 0.05 * k, rz=-16 - 5 * k, rx=-9, mat='bois', teinte='neuf', ton=0.45 + 0.08 * k).boite(-0.05, 0.05, 0, 0.92 - 0.08 * k, -0.012, 0.012, 'frgdhb', long='y')
    return o


GONG = 2.92                                                  # la traverse où pend le disque : src/objets/mobiles.ts, SUSPENSION


def gong_portique(d):
    """Le portique du gong, 2,2 × 3,5 × 0,7 m : deux poteaux et deux traverses de bois sombre, la laque rouge partie par écailles ; ce qu'il y a de plus haut
    au milieu de la place. Un sonneur y a compté ses nuits au couteau."""
    o = Objet('gong-portique', d, 0.45)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.5, mousse=0.1, ton=0.30)
    l = b.avec(teinte='laque', usure=0.85, ton=0.42)
    g = Rep(o, mat='dalle', mousse=0.35, ton=0.44)
    for s in (-1, 1):
        x = 0.92 * s
        g.bloc(x - 0.18, x + 0.18, 0, 0.20, -0.35, 0.35, 0.02, 'frgdh')
        b.boite(x - 0.095, x + 0.095, 0.20, 3.30, -0.095, 0.095, 'frgdh', long='y')
        for k in range(16):                                  # la laque : des plaques qui tiennent encore, de moins en moins vers le bas
            y = 0.75 + 2.5 * bruit('lq', s, k)
            if bruit('lp', s, k) < 0.25 + 0.25 * y:
                a, h, w = 90 * int(4 * bruit('la', s, k)), 0.14 + 0.36 * bruit('lh', s, k), 0.03 + 0.05 * bruit('lw', s, k)
                u = (0.09 - w) * (2 * bruit('lu', s, k) - 1)
                l.place(x, y, 0, ry=a).poly([(p, q, 0.0960 + 0.0004 * k) for p, q in ((u - w, -h / 2 + 0.03), (u + w * 0.5, -h / 2), (u + w, 0.0), (u + w * 0.6, h / 2), (u - w * 0.8, h / 2 - 0.04))])
        for e in (-1, 1):                                    # deux jambes de force, prises dans la pierre
            latte(b.avec(ton=0.26), (x, 0.18, 0.30 * e), (x, 0.95, 0.08 * e), 0.09, 0.05)
        b.avec(ton=0.24).place(x, 2.58, 0).bloc(-0.12, 0.12, 0, 0.10, -0.12, 0.12, 0.012, 'frgdhb')
    b.avec(ton=0.26).bloc(-0.84, 0.84, GONG, GONG + 0.14, -0.065, 0.065, 0.014, 'frhb', pas=1)      # deux traverses droites, une claire-voie entre elles
    l.avec(ton=0.36).bloc(-0.84, 0.84, 3.24, 3.33, -0.05, 0.05, 0.012, 'frhb', pas=1)
    for k in range(6):
        u = -0.70 + 0.28 * k
        if k != 4:                                           # un croisillon a sauté
            l.barre((u - 0.12, GONG + 0.14, 0), (u + 0.12, 3.24, 0), 0.026); l.barre((u + 0.12, GONG + 0.14, 0), (u - 0.12, 3.24, 0), 0.026)
    for s in (-1, 1):                                        # les équerres découpées en nuage, sous la traverse
        for a, e, r in ((0.10, 0.10, 0.085), (0.23, 0.07, 0.062), (0.09, 0.25, 0.058)):
            b.avec(ton=0.33).place(s * (0.825 - a), GONG - e, -0.03, rx=90).tour([(0, 0), (r, 0), (r, 0.06), (0, 0.06)], 12)
        b.avec(ton=0.24).place(0.92 * s, 3.30, 0).tour([(0.095, 0), (0.10, 0.03), (0.05, 0.05), (0.085, 0.11), (0.07, 0.17), (0, 0.20)], 12)      # le haut du poteau, tourné
    f = b.avec(mat='rouille', teinte='brut', ton=0.4)
    for u in (-0.36, 0.36):                                  # les deux anneaux de fer où pend le disque
        f.tube([(u + 0.05 * math.sin(a), GONG - 0.02 + 0.05 * math.cos(a), 0) for a in (TAU * i / 10 for i in range(11))], 0.011, 5)
    b.avec(ton=0.24).bloc(-0.83, 0.83, 0.42, 0.53, -0.04, 0.04, 0.012, 'frhb', pas=1)
    for k in range(9):                                       # les entailles d'un sonneur, une par nuit tenue
        b.avec(teinte='neuf', ton=0.42).place(0.92, 1.52 - 0.042 * k, 0.0985, rz=6 * (bruit('en', k) - 0.5)).boite(-0.045, 0.045 - 0.02 * bruit('el', k), -0.005, 0.005, -0.002, 0.002, 'fhb')
    o.volume((0, 1.75, 0), (2.2, 3.5, 0.7))
    return o


def gong_disque(d):
    """Le gong, autour de sa suspension : 1,40 m de bronze battu, terni ; seul le milieu brille encore, poli par les coups. Autour, un cercle orange : c'est là qu'on frappe."""
    o = Objet('gong-disque', d, 0.35)
    R, y = 0.70, -1.02
    g = Rep(o, mat='acier', teinte='laiton', mousse=0.0).place(0, y, 0, rx=90)       # tourné autour de y, puis couché : la face regarde +z
    n = 44
    g.avec(ton=0.58, usure=0.9).tour([(0.150, 0.044), (0.095, 0.058), (0.0, 0.062)], n)           # le mamelon, poli
    g.avec(ton=0.30).tour([(0.33, 0.030), (0.17, 0.031), (0.150, 0.044)], n)
    g.avec(ton=0.20).tour([(0.60, 0.022), (0.57, 0.029), (0.46, 0.023), (0.33, 0.030)], n)     # les cernes du marteau
    g.avec(ton=0.15).tour([(R, -0.075), (R + 0.005, -0.03), (R - 0.016, 0.008), (0.60, 0.022)], n)
    g.avec(ton=0.10).tour([(0.0, 0.046), (0.15, 0.034), (0.33, 0.016), (0.58, 0.009), (R - 0.028, -0.004), (R - 0.016, -0.075), (R, -0.075)], n)
    g.avec(**{**ORANGE, 'usure': 0.04}).tour([(0.300, 0.0310), (0.297, 0.0335), (0.203, 0.0345), (0.200, 0.0315)], n)      # le cercle peint, où frapper
    c = Rep(o, mat='ecorce', teinte='pourri', mousse=0.0, ton=0.4)
    for s in (-1, 1):                                        # les deux cordes : percées dans le bord, nouées
        x = s * 0.36
        haut = y + math.sqrt((R - 0.01) ** 2 - x * x)
        c.tube([(x, -0.05, 0.0), (x * 0.99, (haut - 0.05) / 2, -0.012), (x, haut + 0.01, -0.012), (x * 0.985, haut - 0.045, -0.035)], 0.014, 5)
        c.tube([(x, haut + 0.012, -0.004), (x + 0.012, haut - 0.03, 0.020), (x * 0.985, haut - 0.045, -0.02)], 0.011, 4)
        c.place(x, haut + 0.040, -0.012).tour([(0.015, -0.026), (0.026, 0.0), (0.015, 0.026)], 7)
    return o


OBJETS = {'barbeles': lambda d: des_barbeles('barbeles', False), 'barbeles-abimes': lambda d: des_barbeles('barbeles-abimes', True), 'barbeles-detruits': barbeles_detruits,
          'barricade': lambda d: une_barricade('barricade', False), 'barricade-abimee': lambda d: une_barricade('barricade-abimee', True), 'barricade-detruite': barricade_detruite,
          'mur': lambda d: un_mur('mur', False), 'mur-abime': lambda d: un_mur('mur-abime', True), 'mur-detruit': mur_detruit,
          **{n: RUE[n] for n in ('cloison', 'cloison-abimee', 'palissade', 'palissade-abimee', 'tas-caisses', 'tas-caisses-abime', 'bidon', 'bidon-allume')},
          'debris': debris, 'debris-caisses': debris_caisses, 'bidon-creve': bidon_creve, 'munitions': munitions, 'mine': mine, **CAISSES,
          'panier': panier, 'corde-panier': corde, 'livraison': livraison, 'gong-portique': gong_portique, 'gong-disque': gong_disque, **VIGIE, **AIGUILLES, **RECOLTE, **FERMETURES, **AUTRES}

# Où se met l'œil pour voir chacun à sa place (la page des objets les pose comme le jeu : src/objets/mobiles.ts).
VUES = {
    **VUES_RECOLTE,
    'Porte barrée': ((98, 1.65, 17.5), (98, 1.9, 23)), 'Porte murée': ((17, 1.65, 16), (17, 1.9, 22)), 'Claire-voie de bambou': ((22, 1.65, 36), (22, 1.9, 41)), 'Rue bouchée': ((82.5, 1.65, 26), (82.5, 1.3, 31.2)),
    'Ligne des soldats': ((90, 1.65, 89), (96, 1.3, 89)), 'Trou bouché': ((8, 1.2, 19.6), (8, 0.5, 22)), 'Passage refait': ((60, 6.15, 30.2), (60, 4.4, 36)), 'Cloche du poste': ((84.6, 1.65, 8.9), (85.2, 1.4, 11.75)), 'Arme à prendre': ((99.6, 1.3, 29.0), (99.6, 0.05, 27.4)), 'Réserve de planches': ((12.6, 1.65, 31.2), (11, 0.3, 33)),
    'Cloison fine': ((36.2, 1.65, 33.6), (31, 1.4, 32)), 'Palissade': ((35.6, 1.65, 53.4), (31, 1.45, 51)), 'Tas de caisses': ((33.2, 1.65, 14.6), (30, 0.55, 12)),
    'Bidon': ((63.1, 1.3, 81.5), (61.5, 0.45, 83.5)), "Panier marqué d'orange": ((66.0, 1.75, 9.4), (63.6, 1.35, 6.7)),
    'Barbelés en kit': ((66.0, 1.65, 17.6), (66.0, 0.45, 13)), 'Barricade': ((50.6, 1.65, 18.4), (50.6, 1.3, 13)), 'Mur': ((61.6, 1.65, 18.4), (61.6, 1.3, 13)), "Aiguilles de l'horloge": ((47.9, 1.9, 44.2), (47.5, 2.8, 42.3)), 'Caisse scellée': ((53.4, 2.0, 13.4), (53.4, 0.3, 9.4)), 'Mine': ((59.8, 1.0, 10.1), (60.4, 0.06, 9)), 'Vigie': ((43.3, 1.65, 15.9), (42.9, 0.85, 13)), 'Gong de la place': ((61.6, 1.75, 89.6), (65, 2.2, 96.4)), 'Boîte de munitions': ((60.9, 0.95, 9.9), (61.6, 0.12, 9.0)),
}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
_reprises = [f for f in F1 + F2 if set(f['modeles']) & set(OBJETS)]
_restes = {'Cloison fine': ['debris'], 'Tas de caisses': ['debris-caisses'], 'Bidon': ['bidon-creve'], "Panier marqué d'orange": ['corde-panier', 'livraison']}
FICHES = [{**f, 'modeles': f['modeles'] + _restes.get(f['nom'], [])} for f in _reprises] + [
    fiche('Barricade', ['barricade', 'barricade-abimee', 'barricade-detruite'], 'où le joueur la pose', 'après', 'supposé',
          "Un kit venu d'en face par le panier : des planches fraîches, sciées à la main. On les cloue espacées, pour tirer entre deux rangs. Il en faut deux pour fermer une porte."),
    fiche('Barbelés en kit', ['barbeles', 'barbeles-abimes', 'barbeles-detruits'], 'où le joueur les pose', 'pendant, après', 'supposé',
          "Le fil est celui des soldats, qui fermait le quai à la foule. En face, on l'a déroulé, puis roulé sur du bambou frais. Il n'arrête personne : il retient, le temps de viser."),
    fiche('Mur', ['mur', 'mur-abime', 'mur-detruit'], 'où le joueur le pose', 'après', 'supposé',
          "Le panier n'apporte que les deux panneaux et leurs chevilles. Le sonneur remplit l'entre-deux avec la terre et les briques des façades tombées : le quartier lui sert de rempart."),
    fiche('Vigie', list(VIGIE), 'où le joueur la pose', 'pendant, après', 'supposé',
          "Le bambou est taillé en face. Dedans, des machines d'avant que plus personne ne sait faire : braise, poste de radio, compteurs. Elle sent la radiation des goules, bat son claquoir et tire. Le sonneur boit l'eau de pluie : elle l'ignore."),
    fiche("Aiguilles de l'horloge", list(AIGUILLES), 'le marché couvert', 'avant', 'supposé',
          "La seule chose qui bouge encore dans la salle. Celle des secondes avance d'un trait à la fois, sans un bruit, pour personne."),
    fiche('Gong de la place', ['gong-portique', 'gong-disque'], 'la place du marché', 'avant, après', 'supposé',
          "La place a toujours eu son gong : quand il sonne, on vient. Le matin des bombes quelqu'un y a couru, et les gens sont venus au lieu de fuir. Elles viennent encore. Le cercle orange dit où frapper ; neuf entailles, neuf nuits tenues."),
    fiche('Mine', ['mine'], 'où le joueur la pose', 'après', 'supposé',
          "Les soldats en avaient semé autour de leurs réserves, aux étages. Un sonneur les a sorties une à une et a repeint les plateaux en rouge : il voulait se souvenir de l'endroit où il les remettait."),
    fiche('Caisse scellée', list(CAISSES), "les logements, l'auberge, le toit de l'entrepôt", 'après', 'supposé',
          "Les réserves des soldats, montées à l'étage devant l'eau, repeintes en orange, rangées sous les jours. Coffre long : munitions ; deux caisses à croix : grenades ; malle bombée : soins ; étui sur billots : une mine."),
    fiche('Boîte de munitions', ['munitions'], 'le quai, les rues', 'pendant, après', 'supposé',
          "Prise au poste de l'armée le jour où il a été abandonné. Celui qui la portait a changé ; il ne l'a pas lâchée avant de tomber."),
] + FICHES_RECOLTE + FICHES_MOBILES
assert sorted(m for f in FICHES for m in f['modeles']) == sorted(OBJETS), sorted(set(OBJETS) ^ {m for f in FICHES for m in f['modeles']})
assert all(f['nom'] in VUES and len(f['pourquoi']) <= 240 for f in FICHES)
