# Les morts du quartier (#108, docs/HISTOIRE.md) : des squelettes dans leurs habits pourris, chacun là où il s'est arrêté. Pâles, à terre ou assis, sans
# rien d'orange : on ne les prend ni pour un ennemi ni pour un lot. Aucun n'arrête le joueur.
import math
from kit import Objet, Rep, V, bruit
from objets import fiche

TAU = 2 * math.pi
OS = dict(mat='enduit', teinte='porcelaine', usure=0.12, mousse=0.0, ton=0.60)


def os_long(r, a, b, e):
    """Un os : mince au milieu, renflé aux deux bouts."""
    a, b = V(a), V(b)
    r.tube([a + (b - a) * t for t in (0, 0.07, 0.2, 0.8, 0.93, 1)], [e * k for k in (1.25, 1.7, 0.95, 0.9, 1.6, 1.2)], 6, bouts=True)


def crane(r):
    """Le crâne, posé sur le haut du cou, la face vers +z, 23 cm de haut."""
    def f(s, t):
        a, b = TAU * s, math.pi * t
        x, y, z = math.sin(b) * math.sin(a), -math.cos(b), math.sin(b) * math.cos(a)
        bas = max(0, -y)
        return 0.074 * x * (1 - 0.30 * bas), 0.150 + 0.080 * y, 0.010 + 0.098 * z * (1 - 0.12 * bas * (z > 0)) - 0.012 * bas
    r.nappe(f, 14, 8, 0.5, 0.25)
    n = r.avec(mat='toile', teinte='charbon', usure=0.0, ton=0.0)
    for s in (-1, 1):                                        # les orbites, le nez, la joue
        n.place(0.031 * s, 0.137, 0.098, rx=84, rz=-12 * s).tour([(0.022, -0.016), (0.020, 0.004), (0, 0.005)], 9)
        r.tube([(0.030 * s, 0.108, 0.090), (0.062 * s, 0.112, 0.060), (0.070 * s, 0.118, 0.010)], 0.009, 5)
    n.poly([(-0.012, 0.094, 0.1005), (0.012, 0.094, 0.1005), (0.0, 0.122, 0.1060)])
    r.bloc(-0.030, 0.030, 0.062, 0.096, 0.050, 0.095, 0.008)  # les dents du haut, puis la mâchoire
    r.tube([(-0.062, 0.100, 0.005), (-0.055, 0.040, 0.030), (-0.030, 0.028, 0.080), (0.030, 0.028, 0.080), (0.055, 0.040, 0.030), (0.062, 0.100, 0.005)], 0.012, 5, bouts=True)
    for k in range(6):
        n.boite(-0.0275 + 0.0105 * k, -0.0260 + 0.0105 * k, 0.064, 0.082, 0.0950, 0.0958, 'f')
    r.avec(ton=0.66).bloc(-0.026, 0.026, 0.036, 0.054, 0.070, 0.092, 0.005)


def corps(o, p, habit='indigo', casque=None):
    """Un squelette d'adulte. p : bassin, cou, tete (cap, penche, roule en degrés), puis g et d : épaule, coude, main, hanche, genou, pied."""
    r = Rep(o, **OS)
    b, c = V(p['bassin']), V(p['cou'])
    haut = (c - b).normalized()
    cote = (V(p['d'][0]) - V(p['g'][0]))
    cote = (cote - haut * cote.dot(haut)).normalized()
    front = cote.cross(haut)                                 # vers l'avant de la poitrine
    dos = lambda t: b + (c - b) * t - front * (0.045 * math.sin(math.pi * t) + 0.055)
    r.tube([dos(i / 26) for i in range(27)], [0.021 if i % 2 else 0.012 for i in range(27)], 6, bouts=True)
    for k in range(8):                                       # huit côtes de chaque côté, jusqu'au sternum
        t = 0.90 - 0.058 * k
        l, q = 0.085 + 0.055 * math.sin(math.pi * (k + 1.4) / 9.5), dos(t)
        for s in (-1, 1):
            if bruit(o.nom, k, s, round(b.x, 2)) > 0.06:     # une ou deux manquent
                r.tube([q + cote * (s * l * 1.12 * math.sin(a)) + front * (0.080 - 0.095 * math.cos(a)) - haut * (0.055 * a / 2.6) for a in (0.1, 0.6, 1.15, 1.7, 2.2, 2.65 if k < 6 else 2.3)], 0.0062, 4)
    r.tube([dos(0.93) + front * 0.155, dos(0.72) + front * 0.180, dos(0.58) + front * 0.175], [0.017, 0.013, 0.008], 5, bouts=True)
    for s, m in ((-1, p['g']), (1, p['d'])):
        epaule, coude, main, hanche, genou, pied = map(V, m)
        r.tube([dos(0.93) + front * 0.155, (epaule + dos(0.95) + front * 0.10) / 2, epaule], 0.0085, 5)      # la clavicule, l'omoplate
        w = dos(0.86) + cote * (0.085 * s) - front * 0.012
        r.poly([w + haut * 0.06 - cote * 0.04 * s, w + haut * 0.055 + cote * 0.05 * s, w - haut * 0.09][::-s]); r.poly([w + haut * 0.06 - cote * 0.04 * s, w + haut * 0.055 + cote * 0.05 * s, w - haut * 0.09][::s])
        for a, z, e in ((epaule, coude, 0.0135), (hanche, genou, 0.0165)):
            os_long(r, a, z, e)
        for a, z, e in ((coude, main, 0.0085), (genou, pied, 0.0125)):      # deux os côte à côte
            u = (z - a).cross(front)
            u = (u.normalized() if u.length > 0.02 else cote) * e * 1.2
            os_long(r, a + u, z + u * 0.8, e); os_long(r, a - u, z - u * 0.8, e * 0.75)
        for bout, avant, n, l in ((main, coude, 5, 0.15), (pied, genou, 4, 0.19)):      # les doigts, les orteils : à plat sous le poignet
            d = p.get('main%d' % s if n == 5 else 'pied%d' % s)
            d = V(d).normalized() if d else (bout - avant).normalized()
            u = d.cross(V((0, 1, 0)))
            u = u.normalized() if u.length > 0.1 else cote
            for k in range(n):
                g = (k - (n - 1) / 2) / n
                r.tube([bout, bout + d * l * 0.5 + u * g * 0.075, bout + d * l * (1 - abs(g) * 0.4) + u * g * 0.11 - V((0, 0.012, 0))], [0.009, 0.0075, 0.005], 4, bouts=True)
        aile = [dos(0.02) + cote * 0.03 * s, dos(0.18) + cote * 0.10 * s, b + haut * 0.10 + cote * 0.135 * s + front * 0.03, b + cote * 0.10 * s + front * 0.055, b - haut * 0.05 + cote * 0.03 * s + front * 0.05]
        r.tube(aile, [0.020, 0.017, 0.018, 0.019, 0.014], 6, bouts=True)
        for sens in (1, -1):
            r.poly([dos(0.02), aile[1], aile[2], hanche][::sens])
    cap, penche, roule = p['tete']
    q = Rep(o, **OS).place(*c, ry=cap, rz=roule, rx=penche)
    crane(q)
    if casque:
        casque(q.place(0, 0.178, 0.004, rx=-4))
    # Ce qui reste de l'habit : une veste ouverte sur les côtes, un pan de pantalon sur chaque cuisse.
    t = Rep(o, mat='toile', teinte=habit, usure=0.55, mousse=0.08, ton=0.40)
    if habit:
        def veste(s, v, e):
            a = 0.75 + (TAU - 1.5) * s
            l = 1.0 - 0.10 * v + 0.05 * math.sin(9 * a + 4 * v)
            q = dos(0.97 - (0.80 + 0.12 * bruit(o.nom, 'v', round(12 * s))) * v)
            return q + front * (0.062 + (0.128 * l + e) * math.cos(a)) + cote * (0.185 * l + e) * math.sin(a)
        t.nappe(lambda s, v: veste(1 - s, v, 0.006), 16, 5, 0.9, 0.5); t.nappe(lambda s, v: veste(s, v, 0.0), 16, 5, 0.9, 0.5)
        for s, m in ((-1, p['g']), (1, p['d'])):
            for a, z, e0, e1, fin in ((V(m[0]), V(m[1]), 0.052, 0.046, 0.85), (V(m[3]), V(m[4]), 0.080, 0.058, 0.95)):
                P = [a + (z - a) * fin * k / 4 - V((0, 0.010 * math.sin(math.pi * k / 4), 0)) for k in range(5)]
                t.avec(ton=0.36).tube(P, [e0 + (e1 - e0) * k / 4 + 0.008 * bruit(o.nom, s, k, e0) for k in range(5)], 8)
                t.avec(ton=0.10).tube(P[::-1], [e1 + (e0 - e1) * k / 4 - 0.004 for k in range(5)], 8)
    return r


# Chaque pose, à l'échelle d'un corps d'un mètre soixante-cinq. g, d : épaule, coude, main, hanche, genou, pied.
def assis(d, x=0.0, penche=24):
    """Assis, le dos à un mur en z = 0, les jambes devant lui, la tête tombée sur la poitrine."""
    m = lambda *P: [(x + a, b, c) for a, b, c in P]
    return dict(bassin=(x, 0.11, 0.17), cou=(x + 0.02, 0.60, 0.16), tete=(8, penche, 10),
                g=m((-0.17, 0.55, 0.16), (-0.25, 0.30, 0.22), (-0.30, 0.05, 0.36), (-0.09, 0.11, 0.22), (-0.16, 0.36, 0.56), (-0.20, 0.06, 0.88)),
                d=m((0.19, 0.55, 0.16), (0.27, 0.31, 0.24), (0.14, 0.17, 0.42), (0.09, 0.11, 0.22), (0.14, 0.09, 0.62), (0.21, 0.07, 1.02)),
                **{'pied-1': (0, 0.75, 0.6), 'pied1': (0.35, 0.8, 0.3)})


ETENDU = dict(bassin=(0.0, 0.10, 0.0), cou=(0.03, 0.12, 0.50), tete=(26, 88, 0),
              d=[(0.20, 0.10, 0.45), (0.33, 0.05, 0.66), (0.26, 0.03, 0.92), (0.09, 0.09, -0.04), (0.20, 0.07, -0.42), (0.13, 0.05, -0.80)],
              g=[(-0.15, 0.10, 0.44), (-0.36, 0.05, 0.34), (-0.42, 0.03, 0.09), (-0.09, 0.09, -0.04), (-0.32, 0.07, -0.30), (-0.22, 0.05, -0.66)], **{'main-1': (0, 0, -1), 'main1': (-0.2, 0, 1)})
COUCHE = dict(bassin=(0.0, 0.10, 0.0), cou=(0.0, 0.10, -0.50), tete=(170, -84, 14),
              g=[(-0.18, 0.10, -0.44), (-0.27, 0.06, -0.17), (-0.05, 0.20, -0.12), (-0.09, 0.09, 0.05), (-0.12, 0.10, 0.46), (-0.10, 0.06, 0.86)],
              d=[(0.18, 0.10, -0.44), (0.28, 0.06, -0.17), (0.06, 0.21, -0.18), (0.09, 0.09, 0.05), (0.15, 0.12, 0.45), (0.16, 0.06, 0.85)], **{'pied-1': (-0.3, 0.9, 0.3), 'pied1': (0.4, 0.9, 0.3)})
ATTABLE = dict(bassin=(0.0, 0.50, 0.0), cou=(0.02, 0.86, 0.26), tete=(20, 74, 0),
               g=[(-0.17, 0.83, 0.21), (-0.33, 0.80, 0.36), (-0.16, 0.80, 0.56), (-0.09, 0.49, 0.05), (-0.13, 0.47, 0.45), (-0.14, 0.07, 0.42)],
               d=[(0.19, 0.83, 0.21), (0.34, 0.80, 0.38), (0.22, 0.80, 0.62), (0.09, 0.49, 0.05), (0.12, 0.47, 0.45), (0.10, 0.07, 0.50)], **{'pied-1': (0, 0, 1), 'pied1': (0.2, 0, 1), 'main-1': (0.5, 0, 0.8), 'main1': (0, 0, 1)})


def objet(nom, *poses):
    def f(d):
        o = Objet(nom, d, 0.3)
        for p, habit, x in poses:
            corps(o, p(d, x) if callable(p) else p, habit)
        return o
    return f


def recroqueville(d):
    """Assis dans un coin, les genoux contre la poitrine et les bras autour : celui-là a attendu."""
    o = Objet('corps-genoux', d, 0.3)
    corps(o, dict(bassin=(0, 0.11, 0.18), cou=(0, 0.58, 0.24), tete=(0, 42, -6),
                  g=[(-0.17, 0.53, 0.23), (-0.24, 0.32, 0.38), (-0.03, 0.30, 0.56), (-0.09, 0.11, 0.22), (-0.10, 0.46, 0.45), (-0.10, 0.07, 0.60)],
                  d=[(0.17, 0.53, 0.23), (0.24, 0.32, 0.38), (0.05, 0.27, 0.57), (0.09, 0.11, 0.22), (0.10, 0.46, 0.45), (0.12, 0.07, 0.62)], **{'main-1': (1, 0, 0.1), 'main1': (-1, 0, 0.1), 'pied-1': (0, 0, 1), 'pied1': (0.1, 0, 1)}), 'drap')
    return o


OBJETS = {'corps-assis': objet('corps-assis', (assis, 'indigo', 0.0)), 'corps-deux': objet('corps-deux', (assis, 'drap', -0.27), (assis, 'cuir', 0.29)),
          'corps-etendu': objet('corps-etendu', (ETENDU, 'charbon', 0)), 'corps-couche': objet('corps-couche', (COUCHE, 'coton-ecru', 0)), 'corps-genoux': recroqueville,
          'corps-attable': objet('corps-attable', (ATTABLE, 'indigo', 0))}
FICHES = [
    fiche('Morts du quai et des rues', ['corps-etendu', 'corps-assis', 'corps-deux'], 'le quai, les rues, la place, la cour, la halle aux poissons, le marché couvert', 'pendant', 'supposé',
          "Le matin des bombes, la foule attendait devant le poste. Certains ont couru vers les murs, d'autres se sont assis. L'eau en a emporté beaucoup ; ceux qui restent étaient à l'abri du courant."),
    fiche('Morts des maisons', ['corps-couche', 'corps-genoux', 'corps-attable'], "les logements, le restaurant, l'auberge, la place", 'pendant, après', 'supposé',
          "Ceux que la maladie a pris chez eux, le premier hiver : un dans son lit, un à table, un dans un coin. Les voisins étaient partis. Personne n'est revenu les enterrer."),
]
