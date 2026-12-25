# Le décor des maisons, de la cour au banian, des ateliers du cuivre, de la maison de thé et de l'auberge, plus ce qui vient d'en face et les
# plantes d'intérieur. Même règle du jeu que objets.py : une fonction par objet, dessinée autour de son pied, pour une destruction d de 0 à 1.
# Objets muraux : dos à z = 0, le reste vers +z, y = 0 au sol. Objets pendus : y = 0 au sol sous l'objet (sauf « lierre », pendu à y = 0).
import math
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import baquet, bol, eclat, feuillage, ficelle, perche, racine

TAU = 2 * math.pi


# --- Pièces communes --------------------------------------------------------------------------------------------------------------------
def rond(R, n, y=0.0, a0=0.0, tours=1.0):
    """Les points d'un cercle couché, pour un tube."""
    return [(R * math.cos(a0 + TAU * tours * k / n), y, R * math.sin(a0 + TAU * tours * k / n)) for k in range(n + 1)]


def pied(r, x, z, h, e=0.05, y=0.0):
    r.boite(x - e / 2, x + e / 2, y, h, z - e / 2, z + e / 2, 'frgdb', long='y')


def planche(r, L, l, e=0.022):
    r.boite(-L / 2, L / 2, 0, e, -l / 2, l / 2, 'frgdhb')


def loque(r, a, b, l, cle, nv=4, effile=0.55, plis=0.035):
    """Un lambeau de toile pendu par son bord a-b, long de l : il se déchire en pointes inégales."""
    a, b = V(a), V(b)
    u, L = b - a, (b - a).length
    w = V((-u.z, 0, u.x)).normalized()
    nu = max(2, min(5, round(L / 0.12)))
    def f(s, t):
        q = 0.5 + (s - 0.5) * (1 - effile * t * t) + 0.12 * (bruit(cle, 'q') - 0.5) * t
        return a + u * q - V((0, l * t * (0.65 + 0.35 * bruit(cle, round(s * nu))), 0)) + w * (plis * math.sin(TAU * s * L / 0.33 + 9 * bruit(cle)) * (0.3 + 0.7 * t))
    r.nappe(f, nu, nv, L, l, dec=(3 * bruit(cle, 'd'), 0), souple=lambda s, t: 0.8 * t)


def chiffon(r, L, P, cle, h=0.05, n=6):
    """Un tas d'étoffe : une nappe froissée, bords à terre."""
    def f(s, t):
        x, z = (s - 0.5) * 2, (0.5 - t) * 2
        q = max(0, 1 - max(abs(x), abs(z)) ** 3)
        e = 1 - 0.25 * bruit(cle, round(math.atan2(z, x) * 2))
        return x * L / 2 * e, 0.012 + h * q * (0.35 + bruit(cle, round(s * n), round(t * n), 'h')), z * P / 2 * e
    r.nappe(f, n, n, L * 1.2, P * 1.2, dec=(3 * bruit(cle, 'd'), 0))


def extrude(r, pts, e):
    """Une planche découpée : le contour convexe pts (x, y), sens direct vu de devant, épaisse de e autour de z = 0."""
    r.poly([(x, y, e / 2) for x, y in pts]); r.poly([(x, y, -e / 2) for x, y in pts[::-1]])
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        r.poly([(x0, y0, e / 2), (x0, y0, -e / 2), (x1, y1, -e / 2), (x1, y1, e / 2)])


def assiette(r, R=0.10, n=10):
    r.tour([(R * 0.5, 0), (R, R * 0.22), (R * 0.96, R * 0.25), (R * 0.45, 0.012), (0, 0.012)], n)


def tesson(r, R, cle):
    """Un quartier de bol, posé sur son dos."""
    r.place(0, R * 0.12, 0, ry=360 * bruit(cle, 'a'), rx=-70 + 30 * bruit(cle, 'b')).tour([(R * 0.5, 0), (R * 0.85, R * 0.5), (R, R * 0.8), (R * 0.9, R * 0.8), (R * 0.4, 0.02)], 3, 0.22 + 0.16 * bruit(cle, 'c'))


def encens(r, a, b):
    """Un bâton d'encens éteint : la tige, le bout charbonné."""
    a, b = V(a), V(b)
    r.avec(mat='ecorce', teinte='laque', usure=0.5).tube([a, a + (b - a) * 0.7], 0.0045, 4)
    r.avec(mat='ecorce', teinte='charbon', usure=0.5).tube([a + (b - a) * 0.7, b], 0.006, 4, bouts=True)


def porcelaine(o, **k):
    return Rep(o, mat='verre', teinte='porcelaine', usure=0.4, **k)


def email(o, **k):
    return Rep(o, mat='tole', teinte='email', usure=0.3, **k)


# --- Les logements ----------------------------------------------------------------------------------------------------------------------
def lit(d):
    """Lit de planches sur deux tréteaux, la natte, et la moustiquaire en lambeaux sur ses quatre bambous. On traverse le voile, pas le lit."""
    o = Objet('lit', d)
    b, m = Rep(o, mat='bois', teinte='brun', usure=0.6), Rep(o, mat='ecorce', teinte='bambou', usure=0.55)
    for x in (-0.68, 0.68):
        b.boite(x - 0.04, x + 0.04, 0.34, 0.42, -0.5, 0.5, 'frgdhb', long='w')
        for s in (-1, 1):
            for z in (-0.42, 0.42):
                b.barre((x + 0.13 * s, 0, z * 1.08), (x + 0.02 * s, 0.36, z * 0.94), 0.05)
            b.barre((x + 0.10 * s, 0.13, -0.44), (x + 0.10 * s, 0.13, 0.44), 0.03, 0.045)
    for k in range(5):
        w, t = -0.42 + 0.21 * k, 0.40 + 0.2 * bruit('li', k)
        if k == 3 and d > 0.5:                               # une planche a cassé : ses deux bouts piquent vers le sol
            b.place(-0.98, 0.42, w, rz=-17, ton=t).boite(0, 0.86, 0, 0.028, -0.1, 0.1, 'frgdhb')
            b.place(0.98, 0.42, w, rz=16, ton=t).boite(-0.74, 0, 0, 0.028, -0.1, 0.1, 'frgdhb')
        else:
            b.place(0, 0.42, w, ry=1.6 * (bruit('lj', k) - 0.5), ton=t).boite(-0.98, 0.98, 0, 0.028, -0.1, 0.1, 'frgdhb')
    n = Rep(o, mat='vannerie', teinte='papier', usure=0.6, mousse=0.6)     # la natte, pourrie d'un côté, un coin roulé
    n.nappe(lambda s, t: (-0.92 + 1.62 * s, 0.456 + 0.09 * max(0, s - 0.8) / 0.2 * t + 0.012 * bruit('na', round(s * 6), round(t * 4)), 0.40 - (0.86 - 0.3 * s * s) * t), 6, 4, 1.62, 0.8)
    b.avec(mat='ecorce', teinte='pourri').place(-0.78, 0.455, 0.0, rz=0).bloc(-0.09, 0.09, 0, 0.10, -0.2, 0.2, 0.025)      # l'oreiller de rotin
    coins = {(x, z): V((x * 0.96 + (0.10 * d if x > 0 else 0) * -1, 1.96 - (0.16 * d if (x, z) == (1, 1) else 0), z * 0.5)) for x in (-1, 1) for z in (-1, 1)}
    for (x, z), h in coins.items():
        perche(m, (x * 0.96, 0, z * 0.5), h, 0.018, 5)
        ficelle(m, (x * 0.96, 0.40, z * 0.5), 0.028)
    B = lambda x, z: coins[x, z] - V((0, 0.05, 0))
    v = Rep(o, mat='toile', teinte='papier', usure=0.75, mousse=0.45)
    for c, (p, q) in enumerate((((-1, 1), (1, 1)), ((1, -1), (-1, -1)), ((-1, -1), (-1, 1)), ((1, 1), (1, -1)))):
        A, Z = B(*p), B(*q)
        m.tube([A, Z], 0.011, 5)
        n = 8 if c < 2 else 4
        for k in range(n):
            if bruit('mo', c, k) < 0.42 * d:
                continue
            l = 1.45 * (1 - d * (0.2 + 0.65 * bruit('ml', c, k)))
            loque(v.avec(ton=0.5 + 0.15 * bruit('mt', c, k)), A + (Z - A) * (k / n), A + (Z - A) * ((k + 1) / n), l, ('mo', c, k), 4)
    def ciel(s, t):                                          # le ciel du voile, crevé au milieu
        p = B(-1, -1) + (B(1, -1) - B(-1, -1)) * s * 0.58
        q = B(-1, 1) + (B(1, 1) - B(-1, 1)) * s * 0.5
        return p + (q - p) * t - V((0, 0.02 + 0.42 * s * math.sin(math.pi * t) + 0.1 * s * bruit('ci', round(t * 6)), 0))
    v.nappe(ciel, 4, 6, 1.0, 1.0, souple=lambda s, t: 0.4 * s)
    o.volume((0, 0.25, 0), (2, 0.5, 1.1))
    return o


def fagot(r, L, R, cle, n=12):
    """Un fagot de branches lié de deux tours de paille, couché le long de z."""
    e = r.avec(mat='ecorce')
    for k in range(n):
        a, q = TAU * bruit(cle, k), R * (0.86 if k > 4 else 0.45)
        a = TAU * k / (n - 5) if k > 4 else a
        x, y, l = q * math.cos(a), R + q * math.sin(a), L / 2 * (0.8 + 0.4 * bruit(cle, k, 'l'))
        g = 0.05 * (bruit(cle, k, 'g') - 0.5)
        e.avec(ton=0.35 + 0.3 * bruit(cle, k, 't')).tube([(x + g, y, -l), (x - g, y + g, l * 0.95)], [0.021, 0.015], 4, bouts=True)
    for z in (-L * 0.2, L * 0.2):
        r.avec(mat='ecorce', teinte='pourri', ton=0.7).tube([(R * 1.06 * math.cos(a), R + R * 1.06 * math.sin(a), z) for a in (TAU * k / 9 for k in range(10))], 0.011, 3)


def fourneau_terre(d):
    """Le fourneau de terre cuite d'une cuisine de fond de maison : gueule devant, marmite dessus, fagots et charbon de bois à côté."""
    o = Objet('fourneau-terre', d, 0.45)
    t = Rep(o, mat='tuile', teinte='argile', usure=0.4)
    f = t.place(-0.30, 0, 0)
    f.tour([(0.21, 0), (0.23, 0.02), (0.235, 0.10)], 14)
    f.place(0, 0, 0, ry=33).tour([(0.235, 0.10), (0.245, 0.25), (0.215, 0.25), (0.205, 0.10), (0.235, 0.10)], 12, 0.82)      # la gueule est devant
    f.tour([(0.245, 0.25), (0.262, 0.44), (0.27, 0.47), (0.225, 0.47), (0.19, 0.30), (0.215, 0.25)], 14)
    f.avec(mat='beton', teinte='ciment').place(0, 0.09, 0).tour([(0.21, 0), (0.1, 0.05), (0, 0.06)], 10)      # la cendre
    for k in range(3):
        a = TAU * k / 3 + 0.5
        f.place(0.245 * math.sin(a), 0.47, 0.245 * math.cos(a), ry=math.degrees(a)).boite(-0.03, 0.03, -0.02, 0.05, -0.03, 0.025, 'frgdh')
    m = Rep(o, mat='tole', teinte='charbon', usure=0.5).place(-0.30, 0.45, 0, rz=7 * d, ry=30)      # la marmite de fonte, posée de travers
    m.tour([(0.06, 0), (0.17, 0.05), (0.205, 0.14), (0.185, 0.22), (0.205, 0.235), (0.19, 0.24), (0.17, 0.21), (0.18, 0.13), (0, 0.03)], 12)
    for s in (-1, 1):
        m.tube([(0.19 * s, 0.17, -0.05), (0.255 * s, 0.20, -0.03), (0.255 * s, 0.20, 0.03), (0.19 * s, 0.17, 0.05)], 0.011, 4)
    c = Rep(o, mat='bois', teinte='brun', usure=0.6)
    c.place(-0.29, 0.685, 0.02, rz=12 * d, rx=5).tour([(0, 0), (0.2, 0), (0.2, 0.022), (0, 0.022)], 12)      # le couvercle de bois
    c.place(-0.29, 0.705, 0.02, rz=12 * d, rx=5).boite(-0.09, 0.09, 0, 0.03, -0.015, 0.015, 'frgdh')
    fagot(Rep(o, usure=0.5, mousse=0.6).place(0.25, 0, -0.03, ry=4), 0.5, 0.095, 'fa')
    fagot(Rep(o, usure=0.5, mousse=0.6).place(0.46, 0, -0.02, ry=-6), 0.46, 0.09, 'fb', 11)
    if d < 0.95:
        fagot(Rep(o, usure=0.5).place(0.36, 0.165, -0.06, ry=9), 0.42, 0.08, 'fc', 10)
    k_ = Rep(o, mat='bois', teinte='charbon', usure=0.2)
    for k in range(11):                                      # le charbon de bois, roulé devant
        a, q = TAU * bruit('ca', k), 0.10 * bruit('cq', k) ** 0.6
        eclat(k_.place(0.06 + 1.1 * q * math.cos(a), 0.025 + 0.03 * (k % 3 == 0), 0.20 + 0.7 * q * math.sin(a), ry=360 * bruit('cr', k), ton=0.3 + 0.3 * bruit('ct', k)), 0.08, 0.05, 0.05, ('cb', k), 'bois')
    o.volume((-0.30, 0.38, 0), (0.56, 0.76, 0.56)); o.volume((0.33, 0.16, -0.02), (0.54, 0.32, 0.56))
    return o


def autel(d):
    """L'autel des ancêtres : une table haute et étroite, la tablette vierge, le brûle-parfum. Un pied a cédé, tout a glissé."""
    o = Objet('autel', d)
    p = 5.0 if d > 0.5 else 0.0
    b = Rep(o, mat='bois', teinte='noyer', usure=0.6).place(-0.6, 0, 0, rz=-p)      # le repère tourne autour du pied gauche
    y0 = 0.105 if p else 0.0                                 # à droite, les pieds sont cassés court
    for z in (0.06, 0.37):
        pied(b, 0.05, z, 0.94, 0.055)
        pied(b, 1.15, z, 0.94, 0.055, y0)
    b.bloc(-0.03, 1.23, 0.94, 0.985, 0.012, 0.42, 0.01)
    for z in (0.05, 0.385):                                  # le bandeau et ses deux consoles
        b.boite(0.08, 1.12, 0.84, 0.935, z - 0.012, z + 0.012, 'frhb')
        for x, c in ((0.08, 1), (1.12, -1)):
            extrude(b.place(0, 0, z), [(x, 0.68), (x + 0.045 * c, 0.78), (x + 0.045 * c, 0.84), (x, 0.84)][::c], 0.022)
            extrude(b.place(0, 0, z), [(x + 0.045 * c, 0.78), (x + 0.16 * c, 0.84), (x + 0.045 * c, 0.84)][::c], 0.022)
    b.boite(0.05, 1.15, 0.20, 0.245, 0.045, 0.07, 'frhb')
    for x in (0.05, 1.15):
        b.boite(x - 0.015, x + 0.015, 0.20, 0.245, 0.08, 0.35, 'gdhb', long='w')
    n = b.avec(teinte='laque', usure=0.6, ton=0.35)
    if d < 0.95:                                             # la tablette, sur son socle, appuyée de travers contre le mur
        q = n.place(0.52, 0.985, 0.16, rx=-9, rz=8 * d, ry=7 * d)
        q.bloc(-0.10, 0.10, 0, 0.045, -0.055, 0.055, 0.012); q.bloc(-0.075, 0.075, 0.045, 0.27, -0.014, 0.014, 0.01)
        q.poly([(-0.095, 0.27, 0.016), (0.095, 0.27, 0.016), (0.06, 0.325, 0.016), (-0.06, 0.325, 0.016)]); q.poly([(0.095, 0.27, -0.016), (-0.095, 0.27, -0.016), (-0.06, 0.325, -0.016), (0.06, 0.325, -0.016)])
        q.boite(-0.095, 0.095, 0.255, 0.27, -0.016, 0.016, 'frgdb')
        q.avec(mat='verre', teinte='papier', usure=0.5, ton=0.45).rect((-0.05, 0.07, 0.016), (0.05, 0.07, 0.016), (-0.05, 0.24, 0.016))
    c = Rep(o, mat='tole', teinte='laiton', usure=0.5)       # le brûle-parfum, couché, sa cendre répandue
    vase = [(0.05, 0.035), (0.085, 0.055), (0.098, 0.10), (0.08, 0.135), (0.095, 0.15), (0.08, 0.15), (0.068, 0.13), (0.08, 0.10), (0, 0.06)]
    q = c.place(*((0.26, 0.955, 0.24) if p else (0, 0.985, 0.24)), rz=-100 if p else 0, ry=25)
    q.tour(vase, 12)
    for k in range(3):
        a = TAU * k / 3
        q.tube([(0.055 * math.cos(a), 0.05, 0.055 * math.sin(a)), (0.075 * math.cos(a), 0, 0.075 * math.sin(a))], [0.018, 0.010], 5, bouts=True)
    if p:
        b.avec(mat='beton', teinte='ciment', ton=0.6).place(1.08, 0.987, 0.24, ry=20).tour([(0.13, 0), (0.05, 0.022), (0, 0.026)], 9)
    for k in range(6):                                       # les bâtons : sur la table et par terre
        if k < 3:
            encens(b, (0.72 + 0.03 * k, 0.992, 0.33 - 0.05 * k), (1.0 + 0.02 * k, 0.992, 0.30 + 0.03 * k))
        else:
            encens(Rep(o), (0.15 + 0.07 * k, 0.007, 0.30 - 0.04 * k), (0.38 + 0.05 * k, 0.007, 0.16 + 0.05 * k))
    bol(b.place(0.16, 0.985, 0.17), 0.05)
    tesson(porcelaine(o).place(0.35, 0, 0.28), 0.055, 'at'); tesson(porcelaine(o).place(0.48, 0, 0.33), 0.055, 'au')
    o.volume((0, 0.6, 0.225), (1.3, 1.2, 0.45))
    return o


def couture(d):
    """Machine à coudre à pédale : le bâti de fonte ajouré, la roue, le plateau de bois et la tête noire. Sans marque."""
    o = Objet('couture', d, 0.6)
    f = Rep(o, mat='rouille', teinte='charbon', usure=0.6)
    for x in (-0.33, 0.33):                                  # les deux flancs : deux pieds cambrés, des volutes entre eux
        for s in (-1, 1):
            f.tube([(x, 0.02, 0.21 * s), (x, 0.10, 0.17 * s), (x, 0.34, 0.09 * s), (x, 0.56, 0.12 * s), (x, 0.70, 0.18 * s)], [0.02, 0.016, 0.015, 0.015, 0.018], 5, bouts=True)
            f.tube([(x, 0.62 + 0.055 * math.sin(a) * 1.1, 0.055 * s + 0.045 * math.cos(a)) for a in (TAU * k / 8 for k in range(9))], 0.008, 4)
            f.tube([(x, 0.16, 0.13 * s), (x, 0.24, 0.02 * s), (x, 0.34, 0.09 * s)], 0.009, 4)
        f.tube([(x, 0.69, -0.19), (x, 0.69, 0.19)], 0.014, 5); f.tube([(x, 0.13, -0.16), (x, 0.13, 0.16)], 0.012, 5)
        f.tube([(x, 0.45 + 0.07 * math.sin(a), 0.07 * math.cos(a)) for a in (TAU * k / 10 for k in range(11))], 0.009, 4)
    f.barre((-0.33, 0.60, -0.10), (0.33, 0.24, -0.09), 0.016, 0.03); f.barre((-0.33, 0.24, -0.09), (0.33, 0.60, -0.10), 0.016, 0.03)
    q = f.place(-0.03, 0.12, 0.02, rx=13)                    # la pédale à barreaux
    for z in (-0.13, 0.13):
        q.boite(-0.19, 0.19, -0.008, 0.012, z - 0.014, z + 0.014, 'frgdhb')
    for k in range(6):
        q.boite(-0.19 + 0.0715 * k, -0.166 + 0.0715 * k, -0.006, 0.008, -0.12, 0.12, 'gdhb', long='w')
    f.tube([(-0.33, 0.12, 0.02), (0.33, 0.12, 0.02)], 0.009, 4)
    r = f.place(0.27, 0.34, 0.02, rz=90)                     # la grande roue et sa bielle
    r.tube(rond(0.15, 16), 0.014, 5)
    for k in range(5):
        a = TAU * k / 5
        r.barre((0, 0, 0), (0.145 * math.cos(a), 0, 0.145 * math.sin(a)), 0.018, 0.012)
    r.tube([(0, -0.07, 0), (0, 0.05, 0)], 0.022, 6, bouts=True)
    f.tube([(0.235, 0.36, 0.08), (0.17, 0.12, 0.13)], 0.008, 4)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.6)
    b.bloc(-0.47, 0.44, 0.71, 0.745, -0.215, 0.215, 0.01)
    if d < 0.6:
        b.boite(-0.45, -0.31, 0.56, 0.70, -0.17, 0.19, 'frgdb')
    else:                                                    # un tiroir a disparu, l'autre pend
        b.boite(0.36, 0.45, 0.57, 0.70, -0.17, 0.17, 'rgdb'); b.place(0.405, 0.57, 0.19, rx=14).boite(-0.045, 0.045, 0, 0.12, -0.02, 0.02, 'frgdhb')
    n = Rep(o, mat='tole', teinte='bleui', usure=0.5)        # la tête : semelle, colonne, bras, aiguille, volant
    n.bloc(-0.20, 0.21, 0.745, 0.775, -0.085, 0.085, 0.01)
    n.tube([(0.14, 0.77, 0), (0.14, 0.82, 0), (0.135, 0.89, 0), (0.10, 0.935, 0), (0.03, 0.945, 0), (-0.09, 0.935, 0), (-0.14, 0.92, 0)], [0.062, 0.043, 0.04, 0.046, 0.036, 0.034, 0.038], 8, bouts=True)
    n.bloc(-0.175, -0.115, 0.83, 0.968, -0.032, 0.032, 0.012)
    a_ = Rep(o, mat='tole', teinte='acier', usure=0.5)
    a_.tube([(-0.145, 0.835, 0), (-0.145, 0.782, 0)], 0.008, 4); a_.boite(-0.17, -0.12, 0.776, 0.783, -0.02, 0.03, 'frgdh')
    a_.tube([(0.02, 0.94, 0), (0.02, 1.0, 0)], 0.006, 4)
    v = n.place(0.215, 0.905, 0, rz=90)
    v.tour([(0.02, -0.012), (0.062, -0.012), (0.066, 0), (0.062, 0.014), (0.02, 0.014)], 12)
    n.tube([(0.12, 0.905, 0), (0.225, 0.905, 0)], 0.018, 6, bouts=True)
    if d < 0.7:
        for s in (-1, 1):
            Rep(o, mat='ecorce', teinte='cuir').tube([(0.262, 0.36, 0.14 * s), (0.225, 0.9, 0.05 * s)], 0.006, 4)
    loque(Rep(o, mat='toile', teinte='indigo', usure=0.75), (-0.33, 0.752, 0.222), (-0.05, 0.752, 0.222), 0.30, 'cou', 4)      # l'ouvrage en cours
    Rep(o, mat='toile', teinte='indigo', usure=0.75).nappe(lambda s, t: (-0.33 + 0.28 * s, 0.752 + 0.028 * math.sin(math.pi * t) * bruit('ct', round(s * 3)), 0.222 - 0.2 * t), 3, 3, 0.28, 0.2)
    o.volume((0, 0.5, 0), (0.95, 1.0, 0.45))
    return o


def menage(d):
    """Ce qui reste d'un ménage, au pied d'un mur : bassine et gobelet d'émail, thermos couché, lampe à pétrole, crachoir."""
    o = Objet('menage', d, 0.4)
    e = email(o)
    r = e.place(-0.38, 0.025, -0.03, rz=9, rx=5)              # la bassine, posée sur un de ses bords
    r.tour([(0.13, 0), (0.185, 0.075), (0.205, 0.08), (0.18, 0.075), (0.125, 0.012), (0, 0.012)], 16)
    e.avec(teinte='indigo').place(-0.38, 0.025, -0.03, rz=9, rx=5).tour([(0.184, 0.073), (0.208, 0.079), (0.204, 0.085), (0.184, 0.081)], 16)
    for k in range(3 if d > 0.5 else 0):                     # l'émail a sauté en étoiles de rouille
        a = 1.2 + 1.5 * k
        r.avec(mat='rouille', teinte='brun').place(0.155 * math.cos(a), 0.052, 0.155 * math.sin(a), ry=-math.degrees(a), rz=54).tour([(0.022, 0), (0, 0.006)], 6)
    g = e.place(0.0, 0.043, 0.15, rx=90, ry=35)              # le gobelet, couché
    g.tour([(0, 0), (0.04, 0.002), (0.044, 0.085), (0.04, 0.085), (0.036, 0.01), (0, 0.01)], 10)
    g.tube([(0.042, 0.07, 0), (0.07, 0.065, 0), (0.07, 0.03, 0), (0.042, 0.02, 0)], 0.007, 4)
    t = Rep(o, mat='vannerie', teinte='bambou', usure=0.6)   # le thermos : enveloppe de bambou, col et gobelet de fer
    q = t.place(-0.14, 0.078, -0.13, rz=-90, ry=-9)
    q.tour([(0, 0.01), (0.06, 0), (0.074, 0.005), (0.076, 0.21), (0.05, 0.27)], 12)
    q.avec(mat='tole', teinte='acier').tour([(0.05, 0.268), (0.043, 0.29), (0.043, 0.335), (0.033, 0.345), (0, 0.345)], 10)
    q.avec(mat='rouille').tour([(0.077, 0), (0.079, 0.02), (0.076, 0.022)], 12)
    q.avec(mat='tole', teinte='acier').tube([(-0.03, 0.07, 0.068), (-0.05, 0.085, 0.105), (-0.05, 0.18, 0.105), (-0.03, 0.195, 0.068)], 0.007, 4)
    l = Rep(o, mat='tole', teinte='laiton', usure=0.5).place(0.32, 0, -0.06)      # la lampe
    l.avec(mat='verre', teinte='verre-vert').tour([(0.062, 0), (0.066, 0.012), (0.028, 0.03), (0.026, 0.05), (0.058, 0.075), (0.056, 0.105), (0.026, 0.122)], 10)
    l.tour([(0.028, 0.12), (0.032, 0.135), (0.045, 0.142), (0.045, 0.155), (0.034, 0.158), (0, 0.158)], 10)
    l.tube([(0.03, 0.142, 0), (0.065, 0.142, 0)], 0.005, 4); l.place(0.065, 0.142, 0, rz=90).tour([(0, -0.004), (0.014, -0.004), (0.014, 0.004), (0, 0.004)], 7)
    l.avec(mat='verre', teinte='porcelaine').tour([(0.031, 0.156), (0.045, 0.19), (0.036, 0.225)] + ([] if d > 0.5 else [(0.024, 0.255), (0.024, 0.29)]), 10, 1.0 if d < 0.5 else 0.72)
    c = e.place(0.51, 0, 0.09, ton=0.45)                     # le crachoir, évasé
    c.tour([(0.055, 0), (0.085, 0.035), (0.082, 0.07), (0.05, 0.095), (0.088, 0.13), (0.084, 0.133), (0.044, 0.095), (0.05, 0.03), (0, 0.02)], 12)
    p = porcelaine(o)
    for k, (x, z) in enumerate(((0.16, 0.05), (0.22, 0.17), (0.12, 0.2))):
        tesson(p.place(x, 0, z), 0.05, ('me', k))
    return o


def socque(r, L=0.23, pied_=1, bride=True):
    """Socque de bois : une semelle épaisse évidée dessous, un talon, une bride clouée."""
    g = 0.012 * pied_
    c = [(-0.5, -0.026), (-0.44, -0.034), (-0.1, -0.041), (0.25, -0.044 - g), (0.42, -0.034 - g), (0.5, -0.004), (0.44, 0.032 - g), (0.25, 0.044 - g), (-0.1, 0.034), (-0.44, 0.034), (-0.5, 0.026)]
    e_ = L / 0.23
    c = [(x * L, -z * e_) for x, z in c]
    r.poly([(x, 0.05, -z) for x, z in c][::-1], ton=0.08); r.poly([(x, 0.026, -z) for x, z in c], ton=-0.1)
    ch = r.charte()
    for k in range(len(c)):
        (x0, z0), (x1, z1) = c[k], c[(k + 1) % len(c)]
        a, b, e, f = (x0, 0.026, -z0), (x1, 0.026, -z1), (x1, 0.05, -z1), (x0, 0.05, -z0)
        r.tri(ch, (b, a, f), ((x1, 0), (x0, 0), (x0, 0.024))); r.tri(ch, (b, f, e), ((x1, 0), (x0, 0.024), (x1, 0.024)))
    r.boite(-0.47 * L, -0.2 * L, 0, 0.027, -0.03 * e_, 0.03 * e_, 'frgdb'); r.boite(0.12 * L, 0.36 * L, 0, 0.027, -0.038 * e_ - g, 0.038 * e_ - g, 'frgdb')
    if bride:
        r.avec(mat='toile', teinte='cuir', usure=0.6).nappe(lambda s, t: (0.10 * L + 0.05 * t + 0.03 * (s - 0.5), 0.036 + 0.046 * math.sin(math.pi * s), -g + 0.047 * e_ * math.cos(math.pi * s)), 6, 1, 0.14, 0.05)


def socques(d):
    """Les socques d'une famille, en désordre sur le seuil : trois paires dépareillées."""
    o = Objet('socques', d, 0.55)
    for k, (x, z, ry, rx, L, t, c) in enumerate(((-0.27, 0.04, 80, 0, 0.24, 'laque', 1), (-0.14, 0.08, 104, 0, 0.24, 'laque', 1), (0.04, -0.12, 20, 0, 0.21, 'brun', 1), (0.12, 0.10, -35, 180, 0.21, 'brun', 0),
                                                 (0.33, -0.05, 60, 0, 0.17, 'charbon', 1), (0.31, 0.15, 165, 90, 0.17, 'charbon', d < 0.5))):
        y = {0: 0, 180: 0.052, 90: 0.044}[rx]
        socque(Rep(o, mat='bois', teinte=t, usure=0.6, ton=0.45 + 0.1 * bruit('so', k)).place(x, y, z, ry=ry, rx=rx), L, (-1) ** k, c)
    return o


def tabouret_bambou(m, h=0.34, l=0.16, manque=()):
    """Tabouret bas de bambou : quatre pieds, deux rangs de traverses, une assise de lattes."""
    c = [(-l, -l), (l, -l), (l, l), (-l, l)]
    for k, (x, z) in enumerate(c):
        if k not in manque:
            perche(m, (x * 1.08, 0, z * 1.08), (x, h, z), 0.018, 5)
        x2, z2 = c[(k + 1) % 4]
        for y in (0.11, h - 0.035):
            if (k, y) != (0, 0.11):
                m.tube([(x * 1.1, y, z * 1.1), (x2 * 1.1, y, z2 * 1.1)], 0.012, 5)
    for k in range(7):
        x = -l * 1.05 + l * 2.1 * k / 6
        m.avec(ton=0.42 + 0.2 * bruit('ta', k, h)).place(x, h, 0).boite(-0.021, 0.021, 0, 0.012, -l * 1.25, l * 1.25, 'frgdhb', long='w')


def chaises_bambou(d):
    """Une chaise et deux tabourets de bambou : le bambou sèche, les liens de rotin lâchent, l'un s'est effondré."""
    o = Objet('chaises-bambou', d, 0.55)
    m = Rep(o, mat='ecorce', teinte='bambou', usure=0.55)
    c = m.place(-0.36, 0, -0.08, ry=18)
    for s in (-1, 1):
        perche(c, (0.20 * s, 0, 0.19), (0.20 * s, 0.40, 0.19), 0.019, 5)
        perche(c, (0.20 * s, 0, -0.17), (0.20 * s, 0.80, -0.23), 0.019, 5)
        for y in (0.13, 0.36):
            c.tube([(0.2 * s, y, 0.2), (0.2 * s, y, -0.2)], 0.012, 5)
    for y, z in ((0.13, 0.2), (0.36, 0.2), (0.36, -0.18), (0.52, -0.2), (0.77, -0.23)):
        c.tube([(-0.22, y, z), (0.22, y, z)], 0.013, 5)
    for k in range(8):                                       # l'assise, crevée au milieu
        x = -0.19 + 0.054 * k
        if k in (3, 4) and d > 0.5:
            c.place(x, 0.375, 0.2, rx=-52 + 9 * k).boite(-0.022, 0.022, 0, 0.012, -0.3 + 0.06 * k, 0, 'frgdhb', long='w')
        else:
            c.avec(ton=0.42 + 0.2 * bruit('ch', k)).boite(x - 0.023, x + 0.023, 0.375, 0.388, -0.2, 0.215, 'frgdhb', long='w')
    for k in range(5):                                       # le dossier
        if not (k == 3 and d > 0.5):
            x = -0.13 + 0.065 * k
            c.barre((x, 0.52, -0.205), (x, 0.77, -0.235), 0.034, 0.01)
    tabouret_bambou(m.place(0.18, 0, 0.17, ry=-12))
    if d > 0.4:                                              # l'effondré : l'assise à terre, les pieds en travers
        q = m.place(0.52, 0.055, -0.14, ry=24, rz=-9, rx=4)
        for k in range(7):
            q.place(-0.17 + 0.056 * k, 0, 0, ry=(bruit('ef', k) - 0.5) * 14, ton=0.42 + 0.2 * bruit('eg', k)).boite(-0.021, 0.021, 0, 0.012, -0.19, 0.19, 'frgdhb', long='w')
        for z in (-0.16, 0.16):
            q.tube([(-0.19, -0.012, z), (0.19, -0.012, z)], 0.013, 5)
        for a, b in (((0.33, 0.02, 0.04), (0.60, 0.10, 0.10)), ((0.40, 0.02, -0.36), (0.62, 0.13, -0.18)), ((0.66, 0.02, -0.34), (0.50, 0.02, 0.0)), ((0.34, 0.02, -0.30), (0.40, 0.03, 0.03))):
            perche(m, a, b, 0.018, 5)
    else:
        tabouret_bambou(m.place(0.52, 0, -0.17, ry=24))
    o.volume((-0.36, 0.40, -0.08), (0.52, 0.8, 0.54)); o.volume((0.18, 0.18, 0.17), (0.4, 0.36, 0.4))
    if d <= 0.4:
        o.volume((0.52, 0.18, -0.17), (0.4, 0.36, 0.4))
    else:
        o.volume((0.51, 0.09, -0.17), (0.38, 0.18, 0.44))
    return o


def buffet(d):
    """Le buffet à vaisselle d'une cuisine : portes pleines en bas, portes à claire-voie en haut pour l'air, la vaisselle cassée dedans et dessous."""
    o = Objet('buffet', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6)
    L, H, P = 0.58, 1.57, 0.41
    for x in (-L, L):
        for z in (0.025, P):
            b.boite(x - 0.025, x + 0.025, 0, H, z - 0.022, z + 0.022, 'frgdhb', long='y')
        b.boite(x - 0.01, x + 0.01, 0.14, H, 0.04, P - 0.02, 'gd', long='w')
    b.boite(-L, L, 0.14, H, 0.012, 0.024, 'frhb')
    for y in (0.15, 0.72, 0.80, 1.17):
        if y == 1.17 and d > 0.6:                            # l'étagère du haut a lâché d'un côté
            b.place(-L, y, 0, rz=-13).boite(0.02, 1.13, 0, 0.02, 0.03, P - 0.04, 'fhb')
        else:
            b.boite(-L, L, y, y + 0.02, 0.025, P - 0.01, 'fhb')
    for y in (0.13, 0.74, H - 0.05):
        b.boite(-L + 0.02, L - 0.02, y, y + 0.055, P - 0.02, P + 0.018, 'frhb')
    b.bloc(-0.60, 0.60, H - 0.01, H + 0.022, 0, 0.445, 0.008)
    def battant(r, h, jour):                                 # se dessine de x = 0 (gonds) à 0.54
        l = 0.54
        for x in (0, l - 0.05):
            r.boite(x, x + 0.05, 0, h, -0.012, 0.012, 'frgd', long='y')
        for y in (0, h - 0.05):
            r.boite(0.05, l - 0.05, y, y + 0.05, -0.012, 0.012, 'frhb')
        if jour:
            for k in range(7):
                if bruit('bj', jour, k) > 0.35 * d:
                    x = 0.05 + (l - 0.1) * (k + 0.5) / 7
                    r.barre((x, 0.04, 0), (x, h - 0.04, 0), 0.018, 0.014)
            r.boite(0.05, l - 0.05, h * 0.48, h * 0.48 + 0.025, -0.012, 0.012, 'frhb')
        else:
            r.rect((0.05, 0.05, -0.002), (l - 0.05, 0.05, -0.002), (0.05, h - 0.05, -0.002)); r.rect((l - 0.05, 0.05, -0.006), (0.05, 0.05, -0.006), (l - 0.05, h - 0.05, -0.006))
    z = P + 0.012
    battant(b.place(-0.55, 0.19, z), 0.54, 0)
    if d < 0.6:
        battant(b.place(0.01, 0.19, z), 0.54, 0); battant(b.place(-0.55, 0.80, z), 0.70, 1)
    else:                                                    # en bas à droite, plus de porte ; en haut, un battant pend à un seul gond
        battant(b.place(-0.60, 0.73, z + 0.02, rz=-5, rx=1), 0.70, 1)
    battant(b.place(0.01, 0.80, z, ry=0), 0.70, 2)
    p = porcelaine(o)
    for k, (x, y, w) in enumerate(((-0.40, 0.82, 0.2), (-0.23, 0.82, 0.22), (0.25, 0.82, 0.18), (0.42, 0.82, 0.24), (0.2, 0.17, 0.22))):
        (bol if k % 2 else assiette)(p.place(x, y, w, rz=4), 0.065)
    for k in range(3):
        assiette(p.place(-0.38 + 0.012 * k, 1.12 + 0.016 * k, 0.2), 0.09)
    for k in range(7 if d > 0.4 else 2):
        tesson(p.place(-0.1 + 0.62 * bruit('bx', k), 0.17 if k > 3 else 0.0, 0.15 + 0.25 * bruit('bz', k)), 0.062, ('bt', k))
    Rep(o, mat='tuile', teinte='terre', usure=0.35).place(0.42, 0.17, 0.2).tour([(0.075, 0), (0.12, 0.09), (0.11, 0.19), (0.07, 0.22), (0.08, 0.24), (0.06, 0.24), (0.06, 0.2), (0, 0.1)], 12)
    o.volume((0, 0.8, 0.225), (1.2, 1.6, 0.45))
    return o


def seuil_bol(d):
    """Le bol de faïence posé devant une porte murée, trois bâtons d'encens éteints plantés dans la terre qui l'a rempli."""
    o = Objet('seuil-bol', d, 0.35)
    p = porcelaine(o)
    R = 0.095
    p.tour([(R * 0.45, 0), (R * 0.48, 0.014), (R * 0.85, R * 0.48), (R, R * 0.82), (R * 0.94, R * 0.82), (R * 0.8, R * 0.52)], 16)
    p.avec(teinte='verre-bleu').tour([(R * 0.965, R * 0.70), (R * 1.012, R * 0.80), (R * 1.0, R * 0.835), (R * 0.95, R * 0.835)], 16)      # un filet bleu au bord
    Rep(o, mat='vase', teinte='brun', mousse=0.7).place(0, R * 0.55, 0).tour([(R * 0.88, 0), (R * 0.4, 0.012), (0, 0.016)], 12)
    encens(p, (-0.02, 0.05, 0), (-0.055, 0.27, 0.02)); encens(p, (0.0, 0.05, -0.012), (0.008, 0.29, -0.03)); encens(p, (0.02, 0.05, 0.008), (0.085, 0.24, 0.03))
    f = Rep(o, mat='feuille', teinte='brun')
    for k in range(4):                                       # les feuilles du banian que le vent a mises là
        a = 1.4 * k + 0.5
        f.feuille((0.10 * math.cos(a), 0.008, 0.10 * math.sin(a)), (math.cos(a + 1), 0.02, math.sin(a + 1)), 0.04, 0.075, pli=0.2, souple=0)
    return o


# --- La cour au banian ------------------------------------------------------------------------------------------------------------------
def volume_rond(o, x, z, R, y0, y1):
    """Un rond en trois boîtes : on ne bute pas sur des coins qui n'existent pas."""
    for a, b in ((0.95, 0.45), (0.45, 0.95), (0.74, 0.74)):
        o.volume((x, (y0 + y1) / 2, z), (2 * R * a, y1 - y0, 2 * R * b))


def masse(r, c, R, cle, nu=8, nv=5):
    """Une boule de feuillage sombre, bosselée ; les feuilles se posent dessus."""
    c = V(c)
    def f(s, t):
        a, b = TAU * (s % 1), math.pi * t
        k = 0.78 + 0.42 * bruit(cle, round((s % 1) * nu), round(t * nv) if 0 < t < 1 else t)
        return c + V((R[0] * math.cos(a) * math.sin(b), -R[1] * math.cos(b), -R[2] * math.sin(a) * math.sin(b))) * k
    r.nappe(f, nu, nv, 3 * R[0], 2 * R[1], souple=lambda s, t: 0.25)


def banian(d):
    """Le grand banian de la cour : un tronc fait de racines soudées, des racines qui pendent des branches, une couronne large et basse."""
    o = Objet('banian', d)
    e = Rep(o, mat='ecorce', teinte='brut', usure=0.5, mousse=0.65)
    e.avec(ton=0.35).tube([(0.02 * k, 0.65 * k - 0.05, 0.05 * math.sin(k)) for k in range(8)], [0.36, 0.30, 0.27, 0.26, 0.27, 0.32, 0.36, 0.28], 7)
    for k in range(8):                                       # les racines devenues tronc : elles s'enroulent d'un huitième de tour
        a = TAU * k / 8 + 0.3 * bruit('ba', k)
        pts = []
        for j in range(8):
            t = j / 7
            b, q = a + (0.9 if k % 2 else -0.6) * t, 0.45 - 0.15 * math.sin(math.pi * min(1, t * 1.15)) + 0.09 * bruit('bb', k, j)
            pts.append((q * math.cos(b), 4.55 * t - 0.05, q * math.sin(b)))
        g = 0.08 + 0.07 * bruit('bg', k)
        e.avec(ton=0.42 + 0.2 * bruit('bc', k)).tube(pts, [g * 1.25, g, g * 0.85, g * 0.8, g * 0.9, g, g * 1.1, g * 0.8], 5)
    for k in range(8):                                       # les racines du sol, basses : on les enjambe
        a, l = TAU * k / 8 + 0.5 * bruit('sa', k), 1.05 + 0.5 * bruit('sl', k)
        tour = 0.7 * (bruit('st', k) - 0.5)
        P = lambda q, y, t: (q * math.cos(a + tour * t), y, q * math.sin(a + tour * t))
        e.avec(ton=0.45 + 0.15 * bruit('sc', k)).tube([P(0.36, 0.20, 0), P(0.58, 0.10, 0.2), P(0.45 + 0.4 * l, 0.055, 0.6), P(l, -0.03, 1)], [0.12, 0.10, 0.07, 0.03], 5)
    bouts = []
    for k in range(8):                                       # les branches maîtresses
        a = TAU * k / 8 + 0.4 * bruit('ra', k)
        l, h = 2.1 + 0.8 * bruit('rl', k), 5.2 + 1.3 * (k % 2) + 0.4 * bruit('rh', k)
        P = [V((0.22 * math.cos(a), 4.2, 0.22 * math.sin(a))), V((0.40 * l * math.cos(a), (4.45 + h) / 2, 0.40 * l * math.sin(a))), V((l * math.cos(a + 0.2), h, l * math.sin(a + 0.2)))]
        e.tube(P, [0.21, 0.13, 0.045], 6)
        bouts.append(P[2])
        for j in range(2):                                   # les racines aériennes : elles s'arrêtent au-dessus des têtes
            s = P[1] + (P[2] - P[1]) * (0.15 + 0.55 * j + 0.2 * bruit('rj', k, j))
            y = 2.55 + 1.2 * bruit('ry', k, j)
            g = 0.10 * (bruit('rx', k, j) - 0.5)
            e.avec(ton=0.5).tube([s, (s.x + g, (s.y + y) / 2, s.z - g), (s.x - g, y, s.z + g)], [0.045, 0.030, 0.012], 3)
    m, f = Rep(o, mat='feuille', teinte='vert', usure=0.4, ton=0.06), Rep(o, mat='feuille', teinte='vert', usure=0.5)
    boules = [(b + V((0, 0.3, 0)), (1.25 + 0.4 * bruit('mr', k), 0.62 + 0.25 * bruit('ms', k), 1.25 + 0.4 * bruit('mt', k))) for k, b in enumerate(bouts)] + [(V((0.1, 7.0, 0.1)), (1.8, 0.95, 1.7))]
    centre = V((0, 5.4, 0))
    for k, (c, R) in enumerate(boules):
        masse(m, c, [0.62 * x for x in R], ('ma', k), 7, 3)
    for k in range(1900):                                     # le feuillage : des feuilles pliées en deux triangles, sur le pourtour des boules
        c, R = boules[k % len(boules)]
        a, v = TAU * bruit('fa', k), 2 * bruit('fv', k) - 1
        w = math.sqrt(1 - v * v)
        q = V((w * math.cos(a), v, w * math.sin(a)))
        p = c + V((R[0] * q.x, R[1] * q.y, R[2] * q.z)) * (0.62 + 0.46 * bruit('fr', k))
        if any(V(((p - c2).x / R2[0], (p - c2).y / R2[1], (p - c2).z / R2[2])).length < 0.62 for c2, R2 in boules):
            p = c + V((R[0] * q.x, R[1] * (0.7 + 0.4 * abs(q.y)), R[2] * q.z))
        t = 0.26 + 0.24 * bruit('ft', k)
        ext = V(((p - centre).x, 0, (p - centre).z)).normalized()
        dire = (q * 0.5 + ext * 0.6 + V((bruit('fx', k) - 0.5, -0.45 - 0.4 * bruit('fy', k), bruit('fz', k) - 0.5))).normalized()
        n = V((-dire.x * 0.5, 1, -dire.z * 0.5)).normalized()
        g = dire.cross(n).normalized() * t * 0.36
        n = g.cross(dire).normalized() * t * 0.10
        r = f.avec(ton=min(0.72, 0.20 + 0.10 * max(0, p.y - 4.4) + 0.20 * bruit('fc', k)), souple=0.6)
        ch, A, M, B = r.charte(), p - dire * t * 0.3, p + dire * t * 0.1, p + dire * t * 0.7
        r.tri(ch, (A, M + g + n, B), ((0.5, 0), (1, 0.45), (0.5, 1))); r.tri(ch, (A, B, M - g + n), ((0.5, 0), (0.5, 1), (0, 0.45)))
    o.volume((0, 2.5, 0), (1, 5, 1))
    return o


def puits(d):
    """Le puits de la cour : margelle de granit à huit pans, un petit treuil de bois sur deux bornes, le seau posé au bord."""
    o = Objet('puits', d)
    g = Rep(o, mat='dalle', usure=0.55, mousse=0.35)
    q = g.place(0, 0, 0, ry=22.5)
    q.tour([(0.70, 0), (0.70, 0.09), (0.60, 0.09)], 8)
    q.avec(ton=0.58).tour([(0.60, 0.09), (0.585, 0.44), (0.565, 0.46), (0.42, 0.46), (0.40, 0.44), (0.40, 0.03)], 8)
    Rep(o, mat='vase', teinte='charbon', usure=0.2, mousse=0.9, ton=0.12).place(0, 0.035, 0, ry=22.5).tour([(0.41, 0), (0, 0.001)], 8)
    casse = d > 0.5
    for s in (-1, 1):                                        # les deux bornes entaillées qui portent le treuil
        h = 0.78
        g.avec(ton=0.45).bloc(0.50 * s - 0.055, 0.50 * s + 0.055, 0.05, h, -0.10, 0.10, 0.015)
    b = Rep(o, mat='bois', teinte='brun', usure=0.7)
    t = b.place(0, 0.70, 0, mat='ecorce')
    t.tube([(-0.55, 0, 0), (-0.40, 0, 0), (-0.38, 0, 0), (0.36, 0, 0), (0.38, 0, 0), (0.57, 0, 0)], [0.028, 0.028, 0.058, 0.055, 0.028, 0.026], 8, bouts=True)
    c = Rep(o, mat='ecorce', teinte='pourri', usure=0.6, ton=0.6)
    c.tube([(-0.16 + 0.30 * k / 24, 0.70 + 0.07 * math.sin(TAU * k / 8), 0.07 * math.cos(TAU * k / 8)) for k in range(25)], 0.015, 4)
    c.tube([(0.14, 0.70, 0.07), (0.145, 0.45, 0.08), (0.13, 0.22 if casse else 0.05, 0.075)], [0.014, 0.014, 0.008], 4)      # la corde a cassé dans le trou
    f = Rep(o, mat='rouille', usure=0.6)
    f.tube([(0.56, 0.70, 0), (0.62, 0.70, 0), (0.62, 0.57, 0.12), (0.69, 0.57, 0.12)], 0.013, 5, bouts=True)
    if casse:
        s = b.place(0.13, 0.592, 0.49, rz=90, ry=8); baquet(s, 0.13, 0.22)
        s.avec(mat='rouille').tube([(0.13 * math.cos(a), 0.20 + 0.05 * math.sin(a), 0.13 * math.sin(a)) for a in (math.pi * k / 6 for k in range(7))], 0.008, 4)
    else:
        baquet(b.place(0.0, 0.46, 0.50), 0.12, 0.2, True)
    volume_rond(o, 0, 0, 0.62, 0, 0.47); o.volume((0, 0.62, 0), (1.14, 0.32, 0.2)); o.volume((0.02, 0.6, 0.49), (0.26, 0.28, 0.26))
    return o


def table_pierre(d):
    """La table de pierre où l'on jouait aux échecs sous l'arbre, ses quatre tabourets ; des pions sans marque sont restés dessus."""
    o = Objet('table-pierre', d)
    g = Rep(o, mat='dalle', usure=0.6, mousse=0.72)
    g.tour([(0.26, 0), (0.27, 0.06), (0.17, 0.12), (0.15, 0.45), (0.24, 0.62), (0.26, 0.655)], 10)
    g.avec(ton=0.58).tour([(0.24, 0.65), (0.54, 0.655), (0.56, 0.675), (0.56, 0.725), (0.54, 0.745), (0, 0.75)], 16)
    for k in range(4):                                       # le damier, gravé : quatre traits
        x = -0.24 + 0.16 * k
        for a, b in (((x - 0.006, 0.752, 0.24), (x + 0.006, 0.752, 0.24)), ):
            g.avec(ton=0.18).rect(a, b, (x - 0.006, 0.752, -0.24)); g.avec(ton=0.18).rect((-0.24, 0.752, x + 0.006), (0.24, 0.752, x + 0.006), (-0.24, 0.752, x - 0.006))
    p = Rep(o, mat='bois', usure=0.6)
    for k in range(8):
        r = p.avec(teinte='brun' if k % 2 else 'papier')
        x, z, y = -0.22 + 0.44 * bruit('px', k), -0.2 + 0.4 * bruit('pz', k), 0.751
        if k > 5:
            x, z, y = 0.62 - 0.1 * k + 0.3, 0.45, 0.0
        r.place(x, y, z).tour([(0.024, 0), (0.024, 0.015), (0, 0.015)], 7)
    f = Rep(o, mat='feuille', teinte='brun')
    for k in range(7):
        a = TAU * bruit('va', k); q = 0.15 + 0.3 * bruit('vq', k)
        f.avec(ton=0.4 + 0.2 * bruit('vt', k)).feuille((q * math.cos(a), 0.757, q * math.sin(a)), (math.cos(3 * a), 0.05, math.sin(3 * a)), 0.06, 0.10, pli=0.15, souple=0)
    prof = [(0.14, 0), (0.185, 0.12), (0.19, 0.24), (0.15, 0.40), (0.14, 0.425), (0, 0.43)]      # tabourets en tambour
    for k in range(4):
        a = TAU * k / 4 + 0.6
        x, z = 0.96 * math.cos(a), 0.96 * math.sin(a)
        if k == 1 and d > 0.5:                               # celui-ci a roulé
            g.place(x * 0.92, 0.175, z * 0.92, ry=50, rz=90, ton=0.45).place(0, -0.2, 0).tour([(0, 0)] + prof, 10)
            o.volume((x * 0.92 , 0.18, z * 0.92), (0.40, 0.36, 0.42))
        else:
            g.place(x, -0.02 * bruit('en', k), z, rz=5 * d * (bruit('ep', k) - 0.5), ton=0.45 + 0.12 * bruit('et', k)).tour(prof, 10)
            o.volume((x, 0.215, z), (0.33, 0.43, 0.33))
    volume_rond(o, 0, 0, 0.56, 0, 0.75)
    return o


def fusil_bois(r, casse=False):
    """Un fusil d'exercice : une planche taillée en forme de fusil, un manche rond pour canon. Debout, crosse en bas, 1,12 m."""
    b = r.place(0, 0, 0, rz=90, mat='bois')                  # dessiné couché : le fil du bois court le long de l'arme
    def bout(*pts, e=0.036):
        extrude(b, [(y, -x) for x, y in pts], e)
    bout((-0.085, 0), (0.045, 0), (0.035, 0.24), (-0.025, 0.24))
    bout((-0.025, 0.24), (0.035, 0.24), (0.05, 0.35), (0.005, 0.35))
    bout((0.005, 0.35), (0.05, 0.35), (0.05, 0.50), (-0.02, 0.50))
    if casse:
        bout((-0.02, 0.50), (0.05, 0.50), (0.03, 0.63), (0.008, 0.57))
        return
    bout((-0.02, 0.50), (0.05, 0.50), (0.04, 0.84), (0.0, 0.84))
    b.avec(mat='ecorce', ton=r.ton - 0.08).tube([(0.40, -0.032, 0), (1.12, -0.030, 0)], [0.017, 0.014], 6, bouts=True)
    b.boite(1.06, 1.09, -0.056, -0.03, -0.007, 0.007, 'frgdhb')                                   # le guidon, le pontet, la culasse
    b.boite(0.37, 0.385, 0.0, 0.045, -0.008, 0.008, 'frgd'); b.boite(0.37, 0.46, 0.035, 0.048, -0.008, 0.008, 'frhb'); b.boite(0.445, 0.46, 0.015, 0.045, -0.008, 0.008, 'frgd')
    b.barre((0.47, -0.04, 0.0), (0.45, -0.035, 0.06), 0.018)


def ratelier(d):
    """Le râtelier de la milice du quartier : des fusils de bois taillé pour l'exercice, et une lance à pompon passé."""
    o = Objet('ratelier', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6)
    for x in (-0.76, 0.76):                                  # deux montants, leurs patins, deux barres entaillées
        b.boite(x - 0.03, x + 0.03, 0, 1.28, 0.03, 0.09, 'frgdh', long='y')
        b.boite(x - 0.035, x + 0.035, 0, 0.06, 0.02, 0.34, 'frgdh', long='w')
        b.barre((x, 0.05, 0.31), (x, 0.42, 0.07), 0.035, 0.03)
    b.boite(-0.80, 0.80, 0.09, 0.13, 0.05, 0.27, 'frgdhb'); b.boite(-0.80, 0.80, 0.13, 0.17, 0.25, 0.275, 'frgdh')
    b.place(-0.8, 0.88, 0.0, rz=-3 * d).boite(0, 1.60, 0, 0.07, 0.07, 0.10, 'frgdhb')
    for k in range(8):
        x = -0.66 + 0.19 * k
        b.barre((x, 0.915 - 0.052 * d * (x + 0.8), 0.09), (x, 0.935 - 0.052 * d * (x + 0.8), 0.20), 0.022)
    absent = {2, 5} if d > 0.5 else set()
    for k in range(7):
        if k in absent:
            continue
        x = -0.565 + 0.19 * k
        r = b.avec(teinte=('brun', 'noyer', 'brun')[k % 3], ton=0.48 + 0.2 * bruit('fu', k))
        fusil_bois(r.place(x, 0.13, 0.20, rx=-5.5, ry=14 if k % 2 else -9), casse=(k == 3 and d > 0.5))
    if d > 0.5:                                              # un fusil tombé, à plat au pied
        fusil_bois(b.avec(teinte='brun', ton=0.68).place(-0.45, 0.045, 0.27, rz=-90).place(0, 0, 0, ry=90))
    l = Rep(o, mat='ecorce', teinte='brun', usure=0.6)       # la lance : hampe, fer en feuille, pompon
    A, B = V((0.60, 0.0, 0.30)), V((0.735, 1.27, 0.115))
    l.tube([A, B], [0.017, 0.013], 6, bouts=True)
    u = (B - A).normalized()
    f = Rep(o, mat='tole', teinte='charbon', usure=0.7)
    w = V((u.y, -u.x, 0)).normalized()
    n = u.cross(w).normalized()
    P = lambda t, s, e: B + u * t + w * s + n * e
    f.tube([P(-0.05, 0, 0), P(0.02, 0, 0)], [0.018, 0.012], 6)
    for s in (-1, 1):
        for e in (-1, 1):
            t = [P(0.0, 0, 0.007 * e), P(0.07, 0.030 * s, 0), P(0.225, 0, 0), P(0.09, 0, 0.007 * e)]
            f.poly(t if s * e < 0 else t[::-1])
    p = Rep(o, mat='toile', teinte='laque', usure=0.8, ton=0.35)
    for k in range(9):
        a = TAU * k / 9
        c = w * math.cos(a) + n * math.sin(a)
        c2 = w * math.cos(a + 0.7) + n * math.sin(a + 0.7)
        base, bas = B - u * 0.02, B - V((0, 0.13 + 0.07 * bruit('po', k), 0))
        p.poly([base + c * 0.016, base + c2 * 0.016, bas + c2 * 0.045, bas + c * 0.055])
    o.volume((0, 0.7, 0.175), (1.6, 1.4, 0.35))
    return o


def chemise(r, l, h, cle, d):
    """Une chemise enfilée sur la perche par les manches (la perche est l'axe u), et ce qui en reste."""
    for s in (-1, 1):                                        # les manches enveloppent la perche
        r.nappe(lambda a, t, s=s: (s * (l * 0.5 + 0.36 * a), 0.03 * math.cos(TAU * t) - (0.05 + 0.11 * a) * max(0, -math.cos(TAU * t)) * (0.7 + 0.5 * bruit(cle, s, round(a * 3))), 0.032 * math.sin(TAU * t)), 3, 6, 0.36, 0.34, souple=lambda a, t: 0.2)
    for z in (0.034, -0.034):
        if z < 0 and d > 0.5 and bruit(cle, 'dos') < 0.4:
            continue
        loque(r, (-l / 2, 0.025, z), (l / 2, 0.025, z), h * (1 - 0.35 * d * bruit(cle, z)), (cle, z), 5, 0.12 + 0.2 * d, 0.03)


def linge(d):
    """Deux perches de bambou à linge, posées sur des fourches de bambou croisé ; la lessive du matin des bombes y a pourri."""
    o = Objet('linge', d)
    m = Rep(o, mat='ecorce', teinte='bambou', usure=0.55)
    for s in (-1, 1):                                        # à chaque bout, deux bambous croisés et une jambe de force
        for z in (-1, 1):
            perche(m, (1.58 * s, 0, 0.24 * z), (1.58 * s, 2.18, -0.10 * z), 0.026, 4)
        perche(m, (1.70 * s, 0, 0.0), (1.55 * s, 1.55, 0.0), 0.022, 4)
        ficelle(m, (1.58 * s, 1.54, 0), 0.05)
        m.tube([(1.58 * s, 0.7, 0.15), (1.58 * s, 0.7, -0.15)], 0.014, 5)
    bas = 0.22 * d                                           # une perche a glissé d'un côté jusqu'au croisement
    H1, H2 = (V((-1.74, 1.93, -0.02)), V((1.74, 1.93 - bas, -0.02))), (V((-1.72, 1.645, 0.02)), V((1.74, 1.645, 0.02)))
    perche(m, *H1, 0.022, 4); perche(m, *H2, 0.022, 4)
    t = Rep(o, mat='toile', usure=0.8, mousse=0.6)
    y = lambda x: H1[0].y + (H1[1].y - H1[0].y) * (x + 1.74) / 3.48
    pente = math.degrees(math.atan2(H1[1].y - H1[0].y, 3.48))
    chemise(t.avec(teinte='indigo').place(-0.78, y(-0.78), -0.02, rz=pente), 0.46, 0.80, 'ch1', d)
    chemise(t.avec(teinte='drap', ton=0.45).place(0.86, y(0.86), -0.02, rz=pente), 0.44, 0.74, 'ch2', d)
    r = t.avec(teinte='papier', ton=0.42)
    for k in range(4):                                       # un drap en bandes, sur la perche basse
        if bruit('dr', k) > 0.25 * d:
            x = -0.32 + 0.21 * k
            loque(r, (x, 1.665, 0.045), (x + 0.21, 1.665, 0.045), 0.75 * (1 - 0.35 * d * bruit('ds', k)), ('dr', k), 5, 0.35 * d); loque(r, (x + 0.21, 1.665, -0.005), (x, 1.665, -0.005), 0.45 * (1 - 0.6 * d * bruit('dt', k)), ('du', k), 3, 0.4 * d)
            r.rect((x, 1.667, 0.047), (x + 0.21, 1.667, 0.047), (x, 1.667, -0.007))
    p = t.avec(teinte='charbon', ton=0.55)
    for s in (0, 1):                                         # un pantalon, plié sur la perche, une jambe plus courte que l'autre
        loque(p, (-1.32 + 0.19 * s, 1.67, 0.045), (-1.13 + 0.19 * s, 1.67, 0.045), 0.7 - 0.25 * s * d, ('pa', s), 5, 0.25)
    p.rect((-1.32, 1.668, 0.047), (-0.94, 1.668, 0.047), (-1.32, 1.668, -0.007)); loque(p, (-0.94, 1.668, -0.007), (-1.32, 1.668, -0.007), 0.22, 'pb', 2, 0.1)
    loque(t.avec(teinte='brun'), (0.95, 1.665, 0.045), (1.25, 1.665, 0.045), 0.42, 'se', 4, 0.5)
    chiffon(t.avec(teinte='pourri').place(0.45, 0, 0.05, ry=25), 0.5, 0.36, 'sol', 0.05)
    for s in (-1, 1):
        o.volume((1.62 * s, 1.1, 0), (0.24, 2.2, 0.5))
    return o


# --- Les ateliers du cuivre ---------------------------------------------------------------------------------------------------------------
def cuivre(o, vert=False, **k):
    return Rep(o, mat='tole', teinte='vert-de-gris' if vert else 'cuivre', usure=0.45, **{'ton': 0.34 if vert else 0.38, **k})


def cabosse(o, i0, c, R, creux):
    """Enfonce d'un coup de marteau tout ce qui a été dessiné depuis le triangle i0 autour du point c."""
    c, creux = V(c), V(creux)
    for t in o.tris[i0:]:
        t[1][:] = [p + creux * max(0, 1 - (p - c).length / R) for p in t[1]]


def roule(r, L, R, tours=1.6, n=12, plat=0.6):
    """Une feuille de métal roulée sur elle-même, couchée le long de u, le bord encore ouvert."""
    r.nappe(lambda s, t: (L * (s - 0.5), R + R * (0.45 + 0.55 * t) * math.sin(TAU * tours * t - 1.6), R * (0.45 + 0.55 * t) * math.cos(TAU * tours * t - 1.6) + (0.0 if t < 0.92 else plat * R)), 1, n, L, TAU * R * tours * 0.7)


def marteau(r, L=0.3, bois=False, gros=0.028):
    """Marteau ou maillet, couché, manche le long de u."""
    r.avec(mat='ecorce', teinte='brun', ton=0.65 if bois else 0.5, usure=0.6).tube([(0, gros, 0), (L, gros * 0.8, 0)], [0.013, 0.015], 5, bouts=True)
    h = r.avec(mat='bois', teinte='brun', usure=0.6) if bois else r.avec(mat='tole', teinte='charbon', usure=0.6)
    h.place(0, gros, 0).tube([(0, 0, -gros * 2.1), (0, 0, -gros * 1.6), (0, 0, gros * 1.6), (0, 0, gros * 2.1)], [gros * 0.85, gros, gros, gros * 0.85], 8 if bois else 6, bouts=True)


def etabli(d):
    """L'établi d'un batteur de cuivre : plateau épais, étau de fer, outils laissés, chutes de cuivre verdies que les pillards ont ratées."""
    o = Objet('etabli', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.7)
    for x in (-0.86, 0.86):
        for z in (-0.30, 0.30):
            pied(b, x, z, 0.76, 0.09)
        b.boite(x - 0.025, x + 0.025, 0.14, 0.22, -0.27, 0.27, 'gdhb', long='w'); b.boite(x - 0.03, x + 0.03, 0.66, 0.76, -0.27, 0.27, 'gdhb', long='w')
    b.boite(-0.84, 0.84, 0.14, 0.21, -0.325, -0.285, 'frhb'); b.boite(-0.84, 0.84, 0.66, 0.76, 0.28, 0.32, 'frhb')
    for k in range(3):
        w = -0.265 + 0.265 * k
        if k == 1 and d > 0.5:
            b.place(0, 0.76, w, rx=3, ton=0.42).boite(-1.0, 0.45, -0.02, 0.05, -0.128, 0.128, 'frgdhb')
        else:
            b.place(0, 0.76, w, ton=0.46 + 0.1 * bruit('eb', k)).boite(-1.0, 1.0, 0, 0.065, -0.13, 0.13, 'frgdhb')
    for k in range(3):                                       # la tablette du bas, à moitié tombée
        b.place(-0.86, 0.215, -0.17 + 0.19 * k, rz=-13 if k == 2 and d > 0.5 else 0, ton=0.4).boite(0, 0.85 if k == 2 and d > 0.5 else 1.72, 0, 0.02, -0.085, 0.085, 'frgdhb')
    f = Rep(o, mat='tole', teinte='charbon', usure=0.65)     # l'étau, pincé au bord
    e = f.place(-0.64, 0.826, 0.16)
    e.bloc(-0.11, 0.11, 0, 0.03, -0.13, 0.13, 0.008); e.bloc(-0.06, 0.06, 0.03, 0.10, -0.12, 0.06, 0.012)
    e.bloc(-0.10, 0.10, 0.08, 0.17, -0.03, 0.02, 0.008); e.bloc(-0.10, 0.10, 0.08, 0.17, 0.07, 0.125, 0.008); e.bloc(-0.05, 0.05, 0.02, 0.10, 0.075, 0.125, 0.008)
    e.tube([(0, 0.06, 0), (0, 0.06, 0.20)], 0.022, 7, bouts=True); e.tube([(-0.11, 0.10, 0.185), (0.11, 0.02, 0.185)], 0.010, 5, bouts=True)
    h = 0.826
    marteau(b.place(-0.25, h, 0.22, ry=25), 0.30, False, 0.024); marteau(b.place(0.30, h, 0.26, ry=-160), 0.26, True, 0.036)
    for k, (x, z, a) in enumerate(((0.02, -0.28, 10), (0.08, -0.20, 24), (0.62, 0.30, -40))):      # ciselets, lime
        f.place(x, h + 0.009, z, ry=a).tube([(0, 0, 0), (0.17 + 0.05 * k, 0, 0)], [0.010, 0.006], 5, bouts=True)
    t = f.place(-0.32, h + 0.008, -0.20, ry=-30)              # les cisailles
    for s in (-1, 1):
        t.barre((0, 0, 0), (0.14, 0, 0.022 * s), 0.02, 0.008); t.tube([(0, 0, 0), (-0.08, 0, -0.03 * s), (-0.20, 0, -0.045 * s)], 0.008, 4)
    c = cuivre(o, True)
    roule(c.place(0.66, h, -0.16, ry=18), 0.42, 0.06)
    if d > 0.5:
        roule(cuivre(o).place(0.45, 0.0, 0.30, ry=-14), 0.36, 0.045, 1.4)
    for k in range(7):                                       # des chutes, découpées en croissants
        sol = k > 3
        r = cuivre(o, k % 3 > 0).place(-0.1 + 0.9 * bruit('cx', k) if not sol else -0.7 + 1.3 * bruit('cx', k), 0.0 if sol else h, 0.02 + 0.1 * bruit('cz', k) if not sol else 0.1 + 0.2 * bruit('cz', k), ry=360 * bruit('cr', k))
        r.nappe(lambda s, v: ((0.05 + 0.05 * v) * math.cos(2.4 * s), 0.004 + 0.035 * abs(s - 0.4) * (1 + v), -(0.05 + 0.05 * v * math.sin(3.1 * s)) * math.sin(2.4 * s)), 5, 1, 0.2, 0.05)
    o.volume((0, 0.41, 0), (2.0, 0.83, 0.8)); o.volume((-0.64, 0.91, 0.18), (0.24, 0.18, 0.32))
    return o


def tour_pedale(d):
    """Un tour à pédale : bâti de bois, volant de fonte entraîné au pied, une bassine de cuivre restée montée sur le nez de l'arbre."""
    o = Objet('tour-pedale', d)
    b, f = Rep(o, mat='bois', teinte='brun', usure=0.65), Rep(o, mat='rouille', teinte='charbon', usure=0.6)
    for x in (-0.62, 0.62):                                  # les deux chevalets et le banc à deux jumelles
        for s in (-1, 1):
            b.barre((x, 0, 0.26 * s), (x, 0.80, 0.10 * s), 0.075)
        b.boite(x - 0.035, x + 0.035, 0.10, 0.17, -0.25, 0.25, 'gdhb', long='w')
    for z in (-0.075, 0.075):
        b.bloc(-0.74, 0.74, 0.78, 0.90, z - 0.035, z + 0.035, 0.01)
    y = 1.08                                                 # l'axe de l'arbre
    for x in (-0.60, -0.24):
        b.bloc(x - 0.045, x + 0.045, 0.72, 1.17, -0.075, 0.075, 0.015)
    f.tube([(-0.70, y, 0), (-0.14, y, 0)], 0.022, 7, bouts=True)
    b.place(-0.42, y, 0, rz=90).tour([(0.03, -0.055), (0.085, -0.055), (0.07, -0.01), (0.07, 0.01), (0.055, 0.055), (0.03, 0.055)], 12)      # la poulie à gradins
    b.place(-0.15, y, 0, rz=-90, ton=0.6).tour([(0.075, 0), (0.09, 0.03), (0.06, 0.12), (0, 0.125)], 10)     # la forme de bois
    i0 = len(o.tris)
    c = cuivre(o, d > 0.5).place(-0.04, y, 0, rz=90)
    c.tour([(0, -0.02), (0.09, -0.02), (0.165, 0.05), (0.205, 0.13), (0.215, 0.13), (0.172, 0.045), (0.095, -0.03), (0, -0.03)], 14)
    cabosse(o, i0, (-0.15, y + 0.17, 0.10), 0.15, (0.02, -0.075 * d, -0.04 * d))
    if d > 0.5:                                              # la contre-pointe a glissé et basculé sur le banc
        q = b.place(0.45, 0.905, 0.0, rz=-12)
    else:
        q = b.place(0.30, 0.90, 0)
    q.bloc(-0.06, 0.06, -0.10 if d <= 0.5 else 0, 0.25, -0.07, 0.07, 0.015)
    f.place(*((0.45, 0.905, 0) if d > 0.5 else (0.30, 0.90, 0)), rz=-12 if d > 0.5 else 0).tube([(-0.16, 0.18, 0), (-0.11, 0.18, 0), (0.12, 0.18, 0)], [0.003, 0.018, 0.018], 6, bouts=True)
    b.boite(-0.14, 0.24, 0.98, 1.01, 0.20, 0.25, 'frgdhb'); b.barre((0.05, 0.86, 0.09), (0.05, 0.99, 0.22), 0.045)      # l'appui de l'outil
    v = f.place(-0.42, 0.44, 0.0, rx=90)                      # le volant
    R = 0.31
    v.tube(rond(R, 18), 0.024, 5)
    for k in range(6):
        a = TAU * k / 6
        v.barre((0, 0, 0), ((R - 0.01) * math.cos(a), 0, (R - 0.01) * math.sin(a)), 0.03, 0.018)
    v.place(0, 0, 0).tube([(0, -0.16, 0), (0, 0.16, 0)], 0.02, 6, bouts=True)
    for z in (-0.17, 0.17):                                  # ses deux paliers
        b.boite(-0.62, 0.62, 0.40, 0.46, z - 0.02, z + 0.02, 'frhb')
    if d < 0.7:
        for s in (-1, 1):
            Rep(o, mat='ecorce', teinte='cuir').tube([(-0.42 + 0.075 * s, y, 0), (-0.42 + (R + 0.02) * s, 0.46, 0)], 0.008, 4)
    else:                                                    # la corde a lâché
        Rep(o, mat='ecorce', teinte='pourri').tube([(-0.36, y + 0.05, 0.01), (-0.33, 0.92, 0.10), (-0.30, 0.74, 0.14), (-0.32, 0.60, 0.13)], 0.009, 4)
    f.tube([(-0.42, 0.44, 0.16), (-0.42, 0.40, 0.21), (-0.36, 0.07, 0.24)], 0.011, 5)
    b.place(0.60, 0.05, 0.22, rz=-2).boite(-1.16, 0.02, -0.012, 0.018, -0.055, 0.055, 'frgdhb')      # la pédale, une longue planche
    for k in range(3):                                       # copeaux et une bassine ratée au sol
        roule(cuivre(o, True).place(0.05 + 0.2 * k, 0, 0.02 - 0.09 * k, ry=50 * k), 0.09, 0.022, 1.2, 7)
    o.volume((0, 0.46, 0), (1.5, 0.92, 0.55)); o.volume((-0.33, 1.1, 0), (0.75, 0.40, 0.42)); o.volume((0.42, 1.03, 0), (0.36, 0.26, 0.2))
    return o


def enclume(d):
    """L'enclume du batteur de cuivre sur son billot, et ses maillets de bois."""
    o = Objet('enclume', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.65, mousse=0.6)
    b.avec(mat='ecorce', teinte='brut').tour([(0.29, 0), (0.265, 0.10), (0.255, 0.46), (0.24, 0.485)], 12); b.place(0, 0.485, 0, ton=0.62).tour([(0.24, 0), (0, 0.005)], 12)
    for y in (0.13, 0.40):
        b.avec(mat='rouille').tour([(0.272 - 0.02 * y, y), (0.277 - 0.02 * y, y + 0.045), (0.26, y + 0.05)], 12)
    f = Rep(o, mat='tole', teinte='charbon', usure=0.6).place(-0.03, 0.49, 0, ry=-14, rz=0)
    f.bloc(-0.14, 0.14, 0, 0.055, -0.095, 0.095, 0.012)      # le pied, la taille, la table, la bigorne
    ch = [(-0.10, 0.055), (0.10, 0.055), (0.075, 0.13), (-0.075, 0.13)]
    for s in (1, -1):
        f.poly([(x, y, s * (0.07 - 0.25 * (y - 0.055))) for x, y in ch[::s]])
    for x in (1, -1):
        f.poly([(0.10 * x, 0.055, 0.07 * x), (0.10 * x, 0.055, -0.07 * x), (0.075 * x, 0.13, -0.051 * x), (0.075 * x, 0.13, 0.051 * x)])
    for s in (1, -1):
        f.poly([(-0.075, 0.13, 0.051), (0.075, 0.13, 0.051), (0.15, 0.22, 0.065), (-0.17, 0.22, 0.065)] if s > 0 else [(0.075, 0.13, -0.051), (-0.075, 0.13, -0.051), (-0.17, 0.22, -0.065), (0.15, 0.22, -0.065)])
    f.poly([(0.075, 0.13, 0.051), (0.075, 0.13, -0.051), (0.15, 0.22, -0.065), (0.15, 0.22, 0.065)]); f.poly([(-0.075, 0.13, -0.051), (-0.075, 0.13, 0.051), (-0.17, 0.22, 0.065), (-0.17, 0.22, -0.065)])
    f.avec(ton=0.6).bloc(-0.19, 0.16, 0.22, 0.32, -0.067, 0.067, 0.008)
    f.tube([(0.155, 0.262, 0), (0.24, 0.272, 0), (0.32, 0.29, 0), (0.37, 0.305, 0)], [0.056, 0.047, 0.026, 0.008], 8, bouts=True)
    marteau(b.place(-0.10, 0.815, 0.01, ry=205), 0.24, True, 0.036)
    marteau(b.place(0.20, 0, 0.255, ry=-172), 0.32, True, 0.045); marteau(b.place(-0.33, 0, 0.16, ry=62), 0.28, False, 0.026)
    if d > 0.4:
        i0 = len(o.tris)
        cuivre(o, True).place(0.32, 0.04, -0.16, rx=-14, rz=8).tour([(0, 0), (0.06, 0.005), (0.10, 0.05), (0.105, 0.05), (0.06, 0), (0, -0.005)], 10)
        cabosse(o, i0, (0.38, 0.09, -0.10), 0.1, (-0.04, -0.03, -0.03))
    o.volume((-0.01, 0.41, 0), (0.54, 0.82, 0.54))
    return o


def forge(d):
    """La forge froide : foyer de brique, hotte de tôle cassée sur ses fers, le soufflet dans son coffre de bois, à droite."""
    o = Objet('forge', d)
    b = Rep(o, mat='brique', usure=0.6, mousse=0.45)
    x0, x1, z0, z1, h = -0.98, 0.32, -0.53, 0.40, 0.78
    m = 0.22                                                 # l'épaisseur des bords, autour de la cuvette à feu
    b.boite(x0, x1, 0, h - 0.14, z0, z1, 'frgd', pas=1.2)
    for a, c, e, g in ((x0, x1, z1 - m, z1), (x0, x1, z0, z0 + m), (x0, x0 + m, z0 + m, z1 - m), (x1 - m, x1, z0 + m, z1 - m)):
        b.bloc(a, c, h - 0.14, h, e, g, 0.012)
    b.avec(mat='beton', teinte='ciment', ton=0.3, usure=0.7).nappe(lambda s, t: (x0 + m + (x1 - x0 - 2 * m) * s, h - 0.12 + 0.05 * bruit('fo', round(s * 4), round(t * 4)), z1 - m - (z1 - z0 - 2 * m) * t), 4, 4, 0.8, 0.6)
    k_ = Rep(o, mat='bois', teinte='charbon', usure=0.2)
    for k in range(12):                                      # le charbon éteint
        a, q = TAU * bruit('ka', k), 0.2 * bruit('kq', k)
        eclat(k_.place(-0.33 + 1.3 * q * math.cos(a), h - 0.05, q * math.sin(a), ry=360 * bruit('kr', k), rx=40 * bruit('ks', k), ton=0.3 + 0.3 * bruit('kt', k)), 0.10, 0.07, 0.07, ('kb', k), 'bois')
    b.avec(mat='beton', teinte='charbon', ton=0.12).boite(-0.50, -0.16, 0.08, 0.36, z1 + 0.001, z1 + 0.004, 'f')      # la bouche du cendrier
    b.avec(mat='dalle').bloc(-0.58, -0.08, 0.36, 0.44, z1 - 0.02, z1 + 0.03, 0.01)
    f = Rep(o, mat='rouille', teinte='brun', usure=0.6)
    y0 = 1.42                                       # la hotte : un tronc de pyramide, un pan arraché
    A = [(-0.95, 0.36), (0.29, 0.36), (0.29, -0.49), (-0.95, -0.49)]
    B = [(-0.48, 0.02), (-0.18, 0.02), (-0.18, -0.30), (-0.48, -0.30)]
    for k, (x, z) in enumerate(A):
        if not (k == 1 and d > 0.6):
            f.barre((x, h, z), (x, y0 + 0.02, z), 0.04)
        else:                                                # un fer a plié
            f.tube([(x, h, z), (x + 0.02, 1.0, z + 0.02), (x - 0.10, 1.25, z - 0.06)], 0.02, 4)
    t = Rep(o, mat='tole', teinte='brun', usure=0.8, ton=0.4)
    bas = lambda k: V((A[k][0], y0 - (0.16 * d if k == 1 else 0), A[k][1]))
    for k in range(4):
        l = (k + 1) % 4
        P, Q, R_, S = bas(k), bas(l), V((B[l][0], 1.92, B[l][1])), V((B[k][0], 1.92, B[k][1]))
        n = 5
        for i in range(n):
            troue = {0: (3,), 1: (0, 1, 2), 2: (), 3: (2,)}[k] if d > 0.5 else ()
            a, c = i / n, (i + 1) / n
            p, q, r, s = P + (Q - P) * a, P + (Q - P) * c, S + (R_ - S) * c, S + (R_ - S) * a
            if i in troue:                                   # il ne reste que le haut, au bord déchiré
                u, w = 0.45 + 0.3 * bruit('ho', k, i), 0.45 + 0.3 * bruit('ho', k, i + 1)
                p, q = p + (s - p) * u, q + (r - q) * w
            t.avec(ton=0.45 + 0.08 * bruit('hp', k)).poly([p, q, r, s])
        f.barre(P, Q, 0.035)
    for k in range(4):                                       # le départ du conduit
        l = (k + 1) % 4
        t.poly([(B[k][0], 1.92, B[k][1]), (B[l][0], 1.92, B[l][1]), (B[l][0], 2.2 - 0.12 * (l in (1, 2)) * d, B[l][1]), (B[k][0], 2.2 - 0.12 * (k in (1, 2)) * d, B[k][1])])
    w = Rep(o, mat='bois', teinte='brun', usure=0.65)        # le soufflet : un coffre long, la tige du piston devant
    s = w.place(0.70, 0, -0.11)
    for z in (-0.32, 0.32):
        s.boite(-0.20, 0.20, 0, 0.10, z - 0.04, z + 0.04, 'frgdh')
    s.bloc(-0.225, 0.225, 0.10, 0.56, -0.42, 0.42, 0.012)
    s.boite(-0.25, 0.25, 0.56, 0.59, -0.45, 0.45, 'frgdhb', long='w')
    for z in (-0.36, 0.0, 0.36):
        s.boite(-0.238, 0.238, 0.10, 0.56, z - 0.03, z + 0.03, 'frgd', long='y')
    s.tube([(0, 0.40, 0.42), (0, 0.40, 0.62)], 0.018, 6); s.tube([(0, 0.26, 0.62), (0, 0.54, 0.62)], 0.018, 6, bouts=True)
    s.avec(ton=0.12).boite(-0.05, 0.05, 0.16, 0.24, 0.421, 0.424, 'f')      # le clapet
    Rep(o, mat='tuile', teinte='argile').tube([(0.48, 0.22, -0.10), (0.38, 0.30, -0.10), (0.30, 0.34, -0.10)], 0.05, 7)
    for k in range(4 + round(6 * d)):                        # des briques tombées
        r = b.place(-1.0 + 0.24 * (k - 3) + 0.05 * bruit('bx', k), 0.035, z1 + 0.06 + 0.03 * bruit('bz', k), ry=70 * (bruit('by', k) - 0.5), ton=0.4 + 0.2 * bruit('bt', k)) if k > 3 else b.place(-0.72 + 0.27 * k, h + 0.031, 0.29, ry=30 * bruit('by', k))
        r.boite(-0.11, 0.11, -0.03, 0.03, -0.052, 0.052, 'frgdhb')
    o.volume(((x0 + x1) / 2, h / 2, (z0 + z1) / 2), (x1 - x0, h, z1 - z0)); o.volume((0.70, 0.3, -0.05), (0.5, 0.6, 1.02))
    o.volume((-0.33, 1.49, -0.065), (1.3, 0.36, 0.9)); o.volume((-0.33, 1.93, -0.12), (0.7, 0.54, 0.62))      # la hotte ; dessous, le vide reste vide
    return o


def bouilloire(r, R=0.13, bec=1.0, anse=True, trou=0.0):
    """Bouilloire de cuivre à long bec. trou : la part de flanc arrachée."""
    r.tour([(0, 0.004), (R * 0.80, 0), (R * 0.98, R * 0.35), (R, R * 0.75)], 12)
    r.tour([(R, R * 0.75), (R * 0.88, R * 1.25), (R * 0.50, R * 1.58), (R * 0.46, R * 1.72)], 12, 1 - trou)
    if trou:
        r.avec(ton=0.12).place(0, 0.01, 0).tour([(R * 0.97, R * 0.7), (R * 0.75, R * 0.1), (0, R * 0.1)][::-1], 12)
    else:
        r.tour([(R * 0.50, R * 1.70), (R * 0.44, R * 1.80), (R * 0.10, R * 1.92), (R * 0.12, R * 2.08), (0, R * 2.12)], 10)
    l = R * bec
    r.tube([(R * 0.85, R * 0.55, 0), (R * 1.25, R * 0.75, 0), (R * 1.35 + l * 0.35, R * 1.25, 0), (R * 1.5 + l * 0.8, R * 1.9 + 0.1 * l, 0)], [R * 0.24, R * 0.17, R * 0.11, R * 0.07], 7)
    if anse:
        r.tube([(R * 0.62 * math.cos(a), R * 1.42 + R * 1.15 * math.sin(a), 0) for a in (math.pi * k / 7 for k in range(8))], R * 0.055, 5)


def louche(r, L=0.32, R=0.05):
    r.tour([(0, 0), (R * 0.7, R * 0.2), (R, R * 0.7), (R * 0.93, R * 0.7), (R * 0.6, R * 0.25), (0, R * 0.08)], 9)
    r.barre((R * 0.95, R * 0.68, 0), (L, R * 1.9, 0), 0.018, 0.006)


def bassine(r, R, h):
    r.tour([(0, 0.004), (R * 0.62, 0), (R * 0.92, h * 0.9), (R, h), (R * 0.98, h * 1.05), (R * 0.88, h * 0.9), (R * 0.58, 0.012), (0, 0.014)], 14)


def cuivres(d):
    """Le tas que les pillards n'ont pas voulu : bouilloires écrasées, bassines crevées, louches, feuilles de cuivre roulées."""
    o = Objet('cuivres', d)
    def pose(vert, f, x, y, z, coups=(), **k):
        i0 = len(o.tris)
        f(cuivre(o, vert, ton=0.30 + 0.2 * bruit('cv', x, z)).place(x, y, z, **k))
        for c, R, creux in coups:
            cabosse(o, i0, c, R, creux)
    pose(True, lambda r: bassine(r, 0.22, 0.11), -0.20, 0.0, -0.05, [((-0.34, 0.12, 0.09), 0.17, (0.08, -0.03, -0.06))])
    pose(False, lambda r: bassine(r, 0.18, 0.10), 0.16, 0.075, 0.05, [((0.27, 0.2, 0.10), 0.14, (-0.08, -0.02, -0.03))], rx=38, rz=-14)
    pose(False, lambda r: bouilloire(r, 0.105, 0.9, True, 0.0), -0.10, 0.075, -0.06, [((-0.20, 0.27, 0.05), 0.16, (0.0, -0.08, -0.05))], rz=80, ry=25)
    pose(True, lambda r: bouilloire(r, 0.115, 0.7, False, 0.3), 0.42, 0.0, 0.02, [((0.50, 0.12, 0.10), 0.12, (-0.05, -0.02, -0.05))], ry=-50)
    pose(True, lambda r: bassine(r, 0.15, 0.07), -0.52, 0.055, 0.12, [((-0.60, 0.1, 0.20), 0.12, (0.06, 0, -0.05))], rx=-24, rz=20)
    pose(True, lambda r: roule(r, 0.46, 0.05, 1.5), 0.10, 0, -0.22, ry=6)
    pose(False, lambda r: roule(r, 0.38, 0.04, 1.4), 0.0, 0, 0.235, ry=-12)
    pose(False, louche, -0.20, 0.006, 0.20, ry=195); pose(True, louche, 0.58, 0.006, 0.20, ry=160)
    pose(True, lambda r: r.nappe(lambda s, t: (0.34 * (s - 0.5), 0.006 + 0.05 * abs(math.sin(3 * s + t)) * t, 0.2 * (0.5 - t)), 4, 3, 0.34, 0.2), -0.42, 0, -0.18, ry=30)
    return o


# --- La maison de thé ---------------------------------------------------------------------------------------------------------------------
RT, HT, PT = 0.56, 0.76, 0.40      # table ronde : rayon du plateau, hauteur, écart des pieds


def table_bois(r, manque=()):
    """La table ronde de la salle : plateau cerclé, bandeau, quatre pieds."""
    r.tour([(RT - 0.02, HT - 0.035), (RT, HT - 0.03), (RT, HT - 0.005), (RT - 0.02, HT)], 16)
    r.poly([(RT * 0.965 * math.sin(TAU * k / 16), HT, RT * 0.965 * math.cos(TAU * k / 16)) for k in range(16)], ton=0.06)
    r.poly([(RT * 0.965 * math.sin(-TAU * k / 16), HT - 0.035, RT * 0.965 * math.cos(-TAU * k / 16)) for k in range(16)], ton=-0.06)
    q = PT / math.sqrt(2)
    c = [(q, q), (-q, q), (-q, -q), (q, -q)]
    for k, (x, z) in enumerate(c):
        x2, z2 = c[(k + 1) % 4]
        r.barre((x, HT - 0.075, z), (x2, HT - 0.075, z2), 0.022, 0.08)
        if k in manque:
            r.barre((x, HT - 0.24, z), (x, HT - 0.035, z), 0.05)
            continue
        r.barre((x, 0, z), (x, HT - 0.035, z), 0.05)
        if (k + 1) % 4 not in manque:
            r.barre((x, 0.17, z), (x2, 0.17, z2), 0.025, 0.035)


def tabouret(r):
    """Tabouret rond de la salle : une assise épaisse, quatre pieds écartés."""
    r.tour([(0.15, 0.405), (0.165, 0.415), (0.165, 0.435), (0.15, 0.45), (0, 0.45)], 12)
    r.poly([(0.15 * math.sin(-TAU * k / 8), 0.405, 0.15 * math.cos(-TAU * k / 8)) for k in range(8)], ton=-0.06)
    c = [(0.10, 0.10), (-0.10, 0.10), (-0.10, -0.10), (0.10, -0.10)]
    for k, (x, z) in enumerate(c):
        r.barre((x * 1.35, 0, z * 1.35), (x, 0.41, z), 0.036)
        x2, z2 = c[(k + 1) % 4]
        r.barre((x * 1.26, 0.13, z * 1.26), (x2 * 1.26, 0.13, z2 * 1.26), 0.02, 0.026)


def panier_vapeur(r, R=0.15, etages=2, couvercle=True):
    """Paniers à vapeur de bambou, empilés."""
    n = 14 if R > 0.2 else 10
    for k in range(etages):
        y = 0.075 * k
        q = r.place(0.008 * (-1) ** k, y, 0.006 * k, ry=40 * k)
        q.tour([(R, 0), (R, 0.068), (R * 0.93, 0.068), (R * 0.93, 0.02), (0, 0.02)], n)
        q.avec(mat='ecorce', teinte='bambou').tour([(R * 1.0, 0.044), (R * 1.035, 0.05), (R * 0.99, 0.070)], n)
    if couvercle:
        r.place(0, 0.075 * etages, 0).tour([(R * 1.02, -0.005), (R * 1.03, 0.022), (R * 0.75, 0.045), (0, 0.055)], n)
        r.avec(mat='ecorce', teinte='bambou').tube([(-0.03, 0.075 * etages + 0.05, 0), (0, 0.075 * etages + 0.075, 0), (0.03, 0.075 * etages + 0.05, 0)], 0.008, 4)


def theiere(r, R=0.075):
    r.tour([(R * 0.6, 0), (R, R * 0.6), (R * 0.95, R * 1.1), (R * 0.45, R * 1.55), (R * 0.42, R * 1.62), (R * 0.12, R * 1.75), (0, R * 1.95)], 8)
    r.tube([(R * 0.85, R * 0.6, 0), (R * 1.35, R * 0.85, 0), (R * 1.65, R * 1.4, 0)], [R * 0.22, R * 0.15, R * 0.1], 5)
    r.tube([(-R * 0.8, R * 1.25, 0), (-R * 1.45, R * 1.2, 0), (-R * 1.4, R * 0.6, 0), (-R * 0.9, R * 0.45, 0)], R * 0.09, 4)


def salle(o, renverses, eparpille):
    """Les quatre tabourets d'une table, ceux de `renverses` couchés, et leurs volumes."""
    b = Rep(o, mat='bois', teinte='brun', usure=0.6)
    for k in range(4):
        a = TAU * k / 4 + 0.5 + eparpille * (bruit(o.nom, 'ta', k) - 0.5)
        x, z = 0.76 * math.cos(a), 0.76 * math.sin(a)
        r = b.avec(ton=0.44 + 0.15 * bruit(o.nom, 'tt', k))
        if k in renverses:
            t = 360 * bruit(o.nom, 'tr', k)
            tabouret(r.place(x, 0.158, z, ry=t).place(0, 0, -0.22, rx=84))
            o.volume((x, 0.17, z), (0.44, 0.34, 0.44))
        else:
            tabouret(r.place(x, 0, z, ry=90 * bruit(o.nom, 'tr', k)))
            o.volume((x, 0.225, z), (0.33, 0.45, 0.33))


def table_ronde(d):
    """Une table de la maison de thé, encore dressée : on s'est levé d'un coup, les bols y sont."""
    o = Objet('table-ronde', d)
    table_bois(Rep(o, mat='bois', teinte='noyer', usure=0.6))
    p = porcelaine(o)
    theiere(Rep(o, mat='tuile', teinte='terre', usure=0.3).place(0.05, HT, -0.06, ry=130))
    for k in range(4):
        a = TAU * k / 4 + 0.5
        x, z = 0.38 * math.cos(a), 0.38 * math.sin(a)
        if k == 1:
            bol(p.place(x, HT + 0.045, z, rx=90, ry=60), 0.05)
        elif k == 3 and d > 0.5:
            tesson(p.place(x, HT, z), 0.055, 'ra'); tesson(p.place(x + 0.07, HT, z + 0.05), 0.055, 'rb')
        else:
            assiette(p.place(x, HT, z), 0.075); bol(p.place(x * 0.72, HT, z * 0.72, ry=20), 0.045)
        b = Rep(o, mat='ecorce', teinte='brun', usure=0.5).place(x, HT + 0.006, z, ry=-math.degrees(a) + 70 + 50 * bruit('bg', k))
        for s in (-1, 1):
            b.tube([(-0.11, 0, 0.012 * s + 0.09), (0.11, 0, 0.02 * s * bruit('bh', k, s) + 0.09)], 0.005, 3)
    panier_vapeur(Rep(o, mat='vannerie', teinte='pourri', usure=0.6).place(-0.17, HT, 0.04), 0.10, 2, False)
    for k in range(5 if d > 0.4 else 0):
        tesson(p.place(0.62 * math.cos(1.3 * k), 0, 0.62 * math.sin(1.3 * k)), 0.055, ('rs', k))
    salle(o, (1,) if d > 0.4 else (), 0.4)
    volume_rond(o, 0, 0, RT, 0, HT + 0.06)
    return o


def table_renversee(d):
    """La même, renversée par ceux qui couraient : le plateau sur la tranche, la vaisselle en miettes devant."""
    o = Objet('table-renversee', d)
    q = PT / math.sqrt(2) + 0.025
    t = math.atan2(HT, RT - q)                               # couchée, elle porte sur le bord du plateau et sur deux pieds
    table_bois(Rep(o, mat='bois', teinte='noyer', usure=0.6).place(0, q * math.sin(t), -0.42, rx=math.degrees(t)), (2,) if d > 0.5 else ())
    p = porcelaine(o)
    for k in range(13):                                      # la vaisselle a glissé devant le plateau
        x, z = 0.95 * (bruit('mx', k) - 0.5), 0.47 + 0.36 * bruit('mz', k)
        tesson(p.place(x, 0, z), 0.05 + 0.02 * bruit('mt', k), ('ms', k))
    assiette(p.place(-0.28, 0.004, 0.62, rx=3), 0.08); bol(p.place(0.12, 0.05, 0.72, rx=100, ry=40), 0.05)
    theiere(Rep(o, mat='tuile', teinte='terre', usure=0.3).place(0.27, 0.075, 0.55, rx=80, ry=30))
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.6)
    panier_vapeur(v.place(-0.02, 0, 0.60), 0.11, 1, False); v.place(-0.42, 0.105, 0.50, rx=70).tour([(0.10, 0), (0.104, 0.05), (0.095, 0.05), (0.094, 0.015), (0, 0.015)], 12)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6)
    for k, (x, z, r_) in enumerate(((-0.74, 0.28, 20), (0.76, 0.22, -50), (-0.70, -0.52, 100), (0.72, -0.56, 200))):
        c = b.avec(ton=0.44 + 0.15 * bruit('rt', k))
        if k == 3:
            tabouret(c.place(x, 0, z, ry=r_)); o.volume((x, 0.225, z), (0.33, 0.45, 0.33))
        else:
            tabouret(c.place(x, 0.158, z, ry=r_).place(0, 0, -0.22, rx=84)); o.volume((x, 0.17, z), (0.44, 0.34, 0.44))
    o.volume((0, 0.54, 0.31), (0.64, 1.08, 0.34)); o.volume((0, 0.53, 0.31), (1.08, 0.62, 0.34)); o.volume((0, 0.36, -0.14), (0.66, 0.72, 0.60))
    return o


def dessus_perce(r, x0, x1, z0, z1, y, trous, n=16):
    """Un dessus de maçonnerie percé de ronds : trous = [(x, z, rayon)], de gauche à droite, chacun dans sa part de la largeur."""
    ch = r.charte()
    bords = [x0] + [(a[0] + b[0]) / 2 for a, b in zip(trous, trous[1:])] + [x1]
    for (cx, cz, R), a, b in zip(trous, bords, bords[1:]):
        P = []
        for k in range(n):
            u, v = math.cos(TAU * k / n), math.sin(TAU * k / n)
            m = min((b - cx if u > 0 else cx - a) / max(1e-6, abs(u)), (z1 - cz if v > 0 else cz - z0) / max(1e-6, abs(v)))
            P.append(((cx + R * u, cz + R * v), (cx + m * u, cz + m * v), m))
        coins = {(1, 1): (b, z1), (-1, 1): (a, z1), (-1, -1): (a, z0), (1, -1): (b, z0)}
        for k in range(n):
            (i0, e0, _), (i1, e1, _) = P[k], P[(k + 1) % n]
            t = lambda *q: r.tri(ch, [(x, y, z) for x, z in q], [(x, -z) for x, z in q], ton=0.05)
            t(i0, i1, e1); t(i0, e1, e0)
            if abs(e0[0] - e1[0]) > 1e-4 and abs(e0[1] - e1[1]) > 1e-4:      # le coin du carré
                am = TAU * (k + 0.5) / n
                t(e0, e1, coins[(1 if math.cos(am) > 0 else -1, 1 if math.sin(am) > 0 else -1)])


def fourneau_brique(d):
    """Le grand fourneau de la maison de thé : brique, trois trous à poêles, trois bouches à feu ; un wok, des paniers à vapeur empilés."""
    o = Objet('fourneau-brique', d)
    b = Rep(o, mat='brique', usure=0.6, mousse=0.45)
    H, z0, z1 = 0.72, -0.50, 0.47
    b.boite(-1.5, 1.5, 0, H, z0, z1, 'frgd', pas=1.5)
    e = Rep(o, mat='enduit', teinte='ciment', usure=0.8)
    trous = [(-0.98, -0.03, 0.28), (0.0, -0.03, 0.30), (0.98, -0.03, 0.28)]
    dessus_perce(e, -1.5, 1.5, z0, z1, H, trous)
    noir = b.avec(ton=0.10, usure=0.3)
    for k, (x, z, R) in enumerate(trous):
        noir.place(x, H - 0.34, z).tour([(0, 0), (R * 0.9, 0.05), (R, 0.34)], 16)
        if not (k == 2 and d > 0.5):                         # la lèvre de terre ; une a éclaté
            Rep(o, mat='tuile', teinte='argile', usure=0.5).place(x, H, z).tour([(R + 0.05, 0), (R + 0.04, 0.035), (R + 0.005, 0.04), (R, -0.01)], 16)
        else:
            Rep(o, mat='tuile', teinte='argile', usure=0.5).place(x, H, z, ry=60).tour([(R + 0.05, 0), (R + 0.04, 0.035), (R + 0.005, 0.04), (R, -0.01)], 9, 0.55)
        b.avec(mat='beton', teinte='charbon', ton=0.10).rect((x - 0.16, 0.14, z1 + 0.002), (x + 0.16, 0.14, z1 + 0.002), (x - 0.16, 0.40, z1 + 0.002))
        b.avec(mat='dalle').bloc(x - 0.23, x + 0.23, 0.40, 0.49, z1 - 0.02, z1 + 0.03, 0.01)
        c = Rep(o, mat='beton', teinte='ciment', ton=0.6)    # la cendre qui a coulé de la bouche
        if k != 1:
            c.place(x + 0.02, 0, z1 + 0.0).nappe(lambda s, t: (0.17 * (2 * s - 1) * (0.5 + 0.5 * t), 0.14 * (1 - t) ** 1.4 * math.sin(math.pi * (0.15 + 0.7 * s)), 0.03 * t + 0.002), 4, 3, 0.3, 0.2)
    b.bloc(-1.5, 1.5, H - 0.005, H + 0.12, z0, z0 + 0.10, 0.01, 'frgdh')      # le petit muret du fond
    w = Rep(o, mat='tole', teinte='charbon', usure=0.55).place(-0.98, H - 0.09, -0.03, rz=6 * d, rx=5 * d)      # le wok
    w.tour([(0, 0), (0.16, 0.03), (0.28, 0.115), (0.335, 0.18), (0.32, 0.18), (0.265, 0.115), (0.15, 0.04), (0, 0.012)], 16)
    for s in (-1, 1):
        w.tube([(0.31 * s, 0.17, -0.05), (0.375 * s, 0.20, -0.03), (0.375 * s, 0.20, 0.03), (0.31 * s, 0.17, 0.05)], 0.010, 4)
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.6)
    b.avec(mat='bois', teinte='brun').boite(-0.42, 0.42, H + 0.04, H + 0.062, -0.10, -0.04, 'frgdhb'); b.avec(mat='bois', teinte='brun').boite(-0.42, 0.42, H + 0.04, H + 0.062, 0.07, 0.13, 'frgdhb')
    panier_vapeur(v.place(0.02, H + 0.062, 0.0), 0.24, 2, d < 0.5)
    panier_vapeur(v.place(0.49, H, 0.30, ton=0.42), 0.12, 2, True)
    if d > 0.5:                                              # un panier a roulé, son couvercle est tombé dans le trou
        v.place(1.0, H - 0.12, 0.02, rx=24, rz=-20).tour([(0.25, -0.005), (0.255, 0.022), (0.18, 0.05), (0, 0.06)], 14)
        for k in range(4):
            b.place(1.38 - 0.16 * k, 0.035, z1 + 0.075, ry=50 * (bruit('fb', k) - 0.5), ton=0.4 + 0.2 * bruit('fc', k)).boite(-0.07, 0.07, -0.03, 0.03, -0.05, 0.05, 'frgdhb')
    louche(Rep(o, mat='tole', teinte='acier', usure=0.6).place(-0.52, H + 0.004, 0.27, ry=20), 0.4, 0.06)
    o.volume((0, 0.39, 0), (3, 0.78, 1)); o.volume((0.02, 0.86, 0), (0.5, 0.16, 0.5)); o.volume((0.49, 0.85, 0.30), (0.24, 0.16, 0.24))
    return o


def boulier(r, L=0.40, l=0.20):
    """Un boulier : cadre, barre du milieu, sept tiges ; les boules d'une tige se lisent comme un chapelet."""
    for z in (-l / 2, l / 2, -l * 0.17):
        r.boite(-L / 2, L / 2, 0, 0.024, z - 0.008, z + 0.008, 'frhb')
    for x in (-L / 2, L / 2):
        r.boite(x - 0.009, x + 0.009, 0, 0.026, -l / 2, l / 2, 'frgdhb', long='w')
    for k in range(7):
        x = -L / 2 + L * (k + 0.5) / 7
        r.barre((x, 0.013, -l / 2), (x, 0.013, l / 2), 0.005)
        for z, n in ((-l * 0.44 + 0.012 * (k % 2), 1), (l * (0.02 if k % 3 else 0.09), 3)):
            pts, rs = [], []
            for j in range(n):
                a = z + 0.026 * j
                pts += [(x, 0.014, a), (x, 0.014, a + 0.013)]; rs += [0.005, 0.0165]
            r.avec(ton=0.36).tube(pts + [(x, 0.014, z + 0.026 * n)], rs + [0.005], 4)


def comptoir(d):
    """Le comptoir de la maison de thé, son boulier et la dernière grande bouilloire de cuivre : crevée, les pillards l'ont laissée."""
    o = Objet('comptoir', d)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.6)
    H, z0, z1 = 0.80, -0.24, 0.28
    for k in range(5):                                       # la face : cinq panneaux entre des montants
        x = -1.18 + 0.472 * k
        if k == 3 and d > 0.5:                               # un panneau arraché, laissé contre la face
            b.place(x + 0.05, 0.02, z1 + 0.035, rx=-5, rz=3).boite(0, 0.41, 0, 0.62, 0, 0.012, 'frgdh')
        else:
            b.boite(x + 0.03, x + 0.442, 0.10, H - 0.04, z1 - 0.035, z1 - 0.03, 'f'); b.boite(x + 0.08, x + 0.392, 0.18, H - 0.13, z1 - 0.03, z1 - 0.018, 'fgdh')
        b.boite(x - 0.03, x + 0.03, 0, H, z1 - 0.045, z1, 'frgd', long='y')
    b.boite(1.15, 1.21, 0, H, z1 - 0.045, z1, 'frgd', long='y')
    for y, h in ((0.02, 0.09), (H - 0.07, 0.07)):
        b.boite(-1.18, 1.18, y, y + h, z1 - 0.04, z1 + 0.008, 'frhb')
    for x in (-1.20, 1.19):
        b.boite(x - 0.012, x + 0.022, 0, H, z0, z1 - 0.04, 'frgd', long='y')
    b.boite(-1.19, 1.19, 0.36, 0.38, z0, z1 - 0.045, 'frhb'); b.boite(-1.19, 1.19, 0.05, 0.07, z0, z1 - 0.045, 'frhb')
    b.bloc(-1.25, 1.25, H, H + 0.05, -0.31, 0.345, 0.012)
    y = H + 0.05
    boulier(b.avec(teinte='laque', ton=0.4).place(-0.15, y, 0.10, ry=-14))
    i0 = len(o.tris)
    c = cuivre(o, False, ton=0.45).place(-0.82, y, 0.0, ry=18)
    bouilloire(c, 0.125, 1.5, d < 0.7, 0.28)
    cabosse(o, i0, (-0.84, y + 0.12, 0.13), 0.13, (0.0, 0.0, -0.06 * d))
    p = porcelaine(o)
    for k in range(3):                                       # une pile de bols, un renversé
        bol(p.place(0.42 + 0.004 * k, y + 0.022 * k, -0.12, rz=3 * k), 0.06)
    bol(p.place(0.62, y + 0.055, 0.12, rx=80, ry=-40), 0.06); tesson(p.place(0.80, y, 0.05), 0.06, 'cp')
    Rep(o, mat='tole', teinte='rouille', usure=0.6).place(0.98, y, -0.06).tour([(0.075, 0), (0.075, 0.14), (0.08, 0.145), (0.07, 0.145), (0.068, 0.01), (0, 0.01)], 12)      # une boîte à thé, ouverte
    for k in range(3):
        assiette(p.place(-0.75 + 0.02 * k, 0.38 + 0.018 * k, -0.05), 0.10)
    o.volume((0, 0.45, 0.015), (2.5, 0.9, 0.66)); o.volume((-0.80, 0.97, 0.0), (0.34, 0.26, 0.28))
    return o


def cage(r, R, H, d, cle):
    """Une cage à oiseau de bambou, pendue par son crochet : y = 0 au fond de la cage."""
    m = r.avec(mat='ecorce', teinte='bambou')
    r.avec(mat='bois', teinte='brun').tour([(0, 0), (R * 0.98, 0), (R * 1.03, 0.012), (R * 1.03, 0.035), (R * 0.97, 0.04), (0, 0.025)], 14)
    n = 15
    for y in (H * 0.33, H * 0.66):
        m.tube(rond(R, 12, y), 0.008, 3)
    for k in range(n):
        a = TAU * k / n
        c, s = math.cos(a), math.sin(a)
        if k in (3, 4) and cle == 0:                         # la porte est restée ouverte
            m.tube([(R * c, H * 0.33, R * s), (R * c, H * 0.66, R * s), (R * 0.62 * c, H * 0.90, R * 0.62 * s), (0.02 * c, H, 0.02 * s)], 0.005, 3); continue
        if bruit('cage', cle, k) < 0.30 * d:                 # une tige cassée se rabat vers le dehors
            m.tube([(R * c, 0.03, R * s), (R * 1.04 * c, H * 0.22, R * 1.04 * s), (R * 1.22 * c, H * 0.36, R * 1.22 * s)], 0.005, 3); continue
        m.tube([(R * c, 0.03, R * s), (R * c, H * 0.66, R * s), (R * 0.62 * c, H * 0.90, R * 0.62 * s), (0.02 * c, H, 0.02 * s)], 0.005, 3)
    r.avec(mat='bois', teinte='brun').tour([(0, H - 0.015), (0.035, H - 0.01), (0.03, H + 0.02), (0, H + 0.035)], 8)
    m.tube([(-R, H * 0.36, 0), (R, H * 0.36, 0)], 0.008, 4)      # le perchoir
    r.avec(mat='verre', teinte='porcelaine').place(R * 0.72, 0.03, R * 0.3).tour([(0.018, 0), (0.028, 0.02), (0.026, 0.038), (0.02, 0.02), (0, 0.01)], 7)


def cage_oiseau(d):
    """Deux cages pendues au plafond de la salle, chacune à son crochet, les portes ouvertes. Pied de l'objet au sol, à l'aplomb."""
    o = Objet('cage-oiseau', d)
    r = Rep(o, usure=0.6)
    for k, (x, z, y, R, H, rz) in enumerate(((-0.30, 0.05, 2.62, 0.17, 0.40, 3), (0.28, -0.06, 2.47, 0.15, 0.34, -13 * d))):
        haut = V((x, 3.8, z))
        q = r.place(x, y + H + 0.10, z, rz=rz).place(0, -H - 0.10, 0)
        cage(q, R, H, d, k)
        f = r.avec(mat='rouille')
        q.avec(mat='rouille').tube([(0, H + 0.02, 0), (0, H + 0.07, 0), (0.022, H + 0.095, 0), (0, H + 0.12, 0), (-0.018, H + 0.10, 0)], 0.007, 4)
        f.tube([(x, y + H + 0.11, z), haut], 0.007, 3)
        f.tube([haut, haut + V((0, -0.04, 0))], 0.02, 5)
    return o


def ampoule(d):
    """Une ampoule nue au bout d'un fil torsadé, sous un petit abat-jour d'émail. Éteinte. Pied de l'objet au sol, à l'aplomb."""
    o = Objet('ampoule', d, 0.5)
    y1, y0 = 4.18, 2.86
    p = porcelaine(o)
    p.place(0, y1 - 0.045, 0).tour([(0, 0), (0.02, 0.002), (0.035, 0.018), (0.045, 0.045)], 9)      # la rosace de porcelaine
    f = Rep(o, mat='toile', teinte='brun', usure=0.6)        # deux fils gainés de coton, tordus ensemble
    n = 22
    for s in (0, math.pi):
        f.tube([(0.007 * math.cos(s + 1.5 * k), y1 - 0.04 + (y0 - y1 + 0.04) * k / n, 0.007 * math.sin(s + 1.5 * k)) for k in range(n + 1)], 0.0065, 3)
    q = Rep(o).place(0, y0, 0, rz=9 * d)
    a = q.avec(mat='tole', teinte='email', usure=0.45)
    a.place(0, -0.13, 0).tour([(0.145, 0), (0.15, 0.008), (0.055, 0.085), (0.035, 0.10), (0.03, 0.125), (0, 0.13)], 16)
    a.avec(ton=0.42).place(0, -0.13, 0).tour([(0, 0.08), (0.05, 0.079), (0.142, 0.002)], 16)
    a.avec(teinte='charbon').place(0, -0.13, 0).tour([(0.143, -0.003), (0.152, 0.002), (0.150, 0.010)], 16)
    q.avec(mat='tole', teinte='laiton', usure=0.5).tour([(0.02, -0.105), (0.02, -0.055), (0.016, -0.05)], 8)
    q.avec(mat='verre', teinte='porcelaine', usure=0.55, ton=0.42).place(0, -0.215, 0).tour([(0, 0), (0.02, 0.006), (0.033, 0.03), (0.032, 0.05), (0.018, 0.085), (0.017, 0.112)], 10)
    return o


# --- L'auberge ------------------------------------------------------------------------------------------------------------------------------
def tableau_clefs(d):
    """Le tableau de clefs de l'auberge : une planche encadrée, ses crochets, presque tous vides. Le bas est à 1,1 m du sol."""
    o = Objet('tableau-clefs', d)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.6).place(-0.6, 1.1, 0, rz=-2.0 * d)
    b.boite(0.03, 1.17, 0.03, 0.87, 0.01, 0.025, 'f')
    for y in (0, 0.85):
        b.bloc(0, 1.2, y, y + 0.05, 0.0, 0.05, 0.008)
    for x in (0, 1.15):
        b.bloc(x, x + 0.05, 0.05, 0.85, 0.0, 0.045, 0.008)
    f, l = b.avec(mat='rouille'), b.avec(mat='tole', teinte='laiton', usure=0.6)
    reste = {(1, 0), (6, 1), (3, 2), (4, 2), (0, 3)} if d > 0.3 else {(i, j) for i in range(8) for j in range(4) if bruit('clef', i, j) < 0.3}
    for j in range(4):
        y = 0.70 - 0.195 * j
        b.avec(ton=0.40).boite(0.05, 1.15, y + 0.045, y + 0.06, 0.025, 0.036, 'fhb')      # une baguette par rang
        for i in range(8):
            x = 0.13 + 0.134 * i
            if bruit('cr', i, j) < 0.18 * d:
                continue
            f.barre((x, y + 0.03, 0.02), (x, y + 0.025, 0.055), 0.009); f.barre((x, y + 0.02, 0.055), (x, y + 0.05, 0.058), 0.009)
            if (i, j) in reste:                              # une clef et sa plaquette de bois vierge
                c = l.place(x, y + 0.03, 0.050, rz=12 * (bruit('cz', i, j) - 0.5))
                c.tube([(0.014 * math.sin(TAU * k / 6), -0.014 + 0.014 * math.cos(TAU * k / 6), 0) for k in range(7)], 0.004, 3)
                c.barre((0, -0.028, 0), (0, -0.095, 0), 0.008); c.boite(0, 0.018, -0.092, -0.072, -0.003, 0.003, 'frdhb')
                b.avec(mat='verre', teinte='papier', ton=0.45).place(x - 0.012, y + 0.012, 0.042, rz=-8).boite(-0.016, 0.012, -0.085, 0, -0.003, 0.003, 'frgdhb')
    return o


def malle(r, L, H, P, ouvre=None, cuir=False):
    """Une malle : cuve, coins et cerclages de fer, couvercle rabattu en arrière de `ouvre` degrés (None : fermé)."""
    e = 0.02
    c = r.avec(mat='toile' if cuir else 'bois', teinte='cuir' if cuir else 'brun')
    c.boite(-L / 2, L / 2, 0, H, P / 2 - e, P / 2, 'frhb'); c.boite(-L / 2, L / 2, 0, H, -P / 2, -P / 2 + e, 'frhb')
    c.boite(-L / 2, -L / 2 + e, 0, H, -P / 2 + e, P / 2 - e, 'gdh', long='w'); c.boite(L / 2 - e, L / 2, 0, H, -P / 2 + e, P / 2 - e, 'gdh', long='w')
    c.boite(-L / 2 + e, L / 2 - e, 0.01, 0.025, -P / 2 + e, P / 2 - e, 'hb')
    f = r.avec(mat='ecorce', teinte='cuir') if cuir else r.avec(mat='rouille', teinte='brun')
    b = r.avec(mat='bois', teinte='brun', ton=0.4)
    for x in (-L * 0.28, L * 0.28):
        (b if cuir else f).boite(x - 0.022, x + 0.022, 0, H, P / 2, P / 2 + 0.010, 'fgdh', long='y')
    for x in (-L / 2, L / 2):
        for z in (-P / 2, P / 2):
            for y in (0.0, H - 0.05):
                f.boite(x - 0.012, x + 0.012, y, y + 0.05, z - 0.012, z + 0.012, 'frgdhb')
        s = 1 if x > 0 else -1
        f.tube([(x, H * 0.62, -0.06), (x + 0.028 * s, H * 0.52, -0.05), (x + 0.028 * s, H * 0.52, 0.05), (x, H * 0.62, 0.06)], 0.009, 4)
    t = r.place(0, H, -P / 2, rx=-(ouvre or 0))              # le couvercle tourne sur l'arête du fond
    h = 0.10
    q = t.avec(mat=c.mat, teinte=c.teinte)
    q.boite(-L / 2, L / 2, h - e, h, 0, P, 'frgdhb'); q.boite(-L / 2, L / 2, 0, h - e, P - e, P, 'frb'); q.boite(-L / 2, L / 2, 0, h - e, 0, e, 'frb')
    for x in (-L / 2, L / 2 - e):
        q.boite(x, x + e, 0, h - e, e, P - e, 'gdb', long='w')
    for x in (-L * 0.28, L * 0.28):
        (t.avec(mat='bois', teinte='brun', ton=0.4) if cuir else t.avec(mat='rouille', teinte='brun')).boite(x - 0.022, x + 0.022, h, h + 0.010, 0, P, 'frgdh', long='w')


def malles(d):
    """Trois malles de voyageurs, ouvertes par les pillards, le linge tiré dehors et pourri sur place."""
    o = Objet('malles', d)
    r = Rep(o, usure=0.6)
    malle(r.place(-0.36, 0, -0.12, ry=3), 0.82, 0.42, 0.48, 93)
    malle(r.place(0.46, 0, -0.15, ry=-5), 0.62, 0.34, 0.42, 95, True)
    if d < 0.5:
        malle(r.place(0.42, 0, 0.27, ry=4), 0.56, 0.24, 0.33, None, True)
    else:                                                    # la troisième est basculée sur le dos, le couvercle bâille
        malle(r.place(0.46, 0.165, 0.12, ry=4, rx=90), 0.56, 0.20, 0.33, 14, True)
    t = Rep(o, mat='toile', usure=0.8, mousse=0.6)
    chiffon(t.avec(teinte='indigo').place(-0.42, 0.26, -0.10, ry=8), 0.62, 0.40, 'mi', 0.16, 5)
    chiffon(t.avec(teinte='papier').place(0.46, 0.20, -0.15, ry=-7), 0.5, 0.34, 'mp', 0.12, 5)
    q = t.avec(teinte='drap')                                # une veste qui pend du bord jusqu'à terre
    q.nappe(lambda s, v: (-0.52 + 0.30 * s + 0.05 * math.sin(5 * v + s), (0.44 if v < 0.25 else 0.44 - 0.42 * (v - 0.25) / 0.5 if v < 0.75 else 0.02) + 0.012 * bruit('ve', round(s * 4), round(v * 7)), 0.04 + (0.10 * v / 0.25 if v < 0.25 else 0.10 + 0.03 * (v - 0.25) if v < 0.75 else 0.11 + 0.9 * (v - 0.75)) + 0.018 * math.sin(8 * s)), 4, 8, 0.3, 0.9)
    chiffon(t.avec(teinte='brun', ton=0.6).place(-0.10, 0, 0.29, ry=30), 0.42, 0.26, 'mb', 0.07, 5)
    if d > 0.5:
        chiffon(t.avec(teinte='indigo').place(0.06, 0.0, 0.40, ry=70), 0.3, 0.22, 'mc', 0.06, 4)
    o.volume((-0.36, 0.24, -0.13), (0.86, 0.48, 0.54)); o.volume((-0.36, 0.66, -0.41), (0.84, 0.48, 0.14))
    o.volume((0.46, 0.19, -0.16), (0.68, 0.38, 0.50)); o.volume((0.45, 0.17, 0.28), (0.62, 0.34, 0.36))
    o.volume((0.44, 0.56, -0.42), (0.66, 0.40, 0.14))
    return o


def armoire(d):
    """Une armoire de bois sombre sculpté, meuble de négociant ; une porte arrachée est restée appuyée contre elle."""
    o = Objet('armoire', d)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.5)
    L, P = 0.60, 0.46
    for x in (-L, L):
        b.boite(x - 0.03, x + 0.03, 0, 1.82, P - 0.06, P, 'frgd', long='y'); b.boite(x - 0.03, x + 0.03, 0, 1.82, 0.005, 0.05, 'frgd', long='y')
        b.boite(x - 0.012, x + 0.012, 0.16, 1.82, 0.05, P - 0.06, 'gd', long='w')
    b.boite(-L, L, 0.16, 1.82, 0.012, 0.024, 'fr')
    for y in (0.16, 0.78, 1.28):
        if y == 1.28 and d > 0.5:
            b.place(L, y, 0, rz=16).boite(-1.16, -0.02, 0, 0.022, 0.03, P - 0.08, 'fhb')
        else:
            b.boite(-L, L, y, y + 0.022, 0.024, P - 0.05, 'fhb')
    b.boite(-L + 0.03, L - 0.03, 0.11, 0.19, P - 0.045, P - 0.005, 'frhb'); b.boite(-L + 0.03, L - 0.03, 1.72, 1.82, P - 0.045, P - 0.005, 'frhb')
    for s in (-1, 1):                                        # le tablier découpé entre les pieds
        extrude(b.place(0, 0, P - 0.025), [(s * 0.57, 0.02), (s * 0.50, 0.08), (s * 0.40, 0.11), (s * 0.57, 0.11)][::-s], 0.03)
    b.bloc(-0.645, 0.645, 1.82, 1.87, 0, 0.52, 0.012); b.bloc(-0.625, 0.625, 1.87, 1.915, 0, 0.50, 0.012)
    for s in (-1, 1):                                        # le fronton : deux vagues et un disque nu
        extrude(b.place(0, 0, 0.47), [(s * 0.60, 1.915), (s * 0.60, 1.945), (s * 0.36, 1.955), (s * 0.12, 1.99), (s * 0.10, 1.915)][::s], 0.03)
    b.place(0, 1.945, 0.455, rx=90).tour([(0.075, 0), (0.075, 0.03), (0.05, 0.036), (0, 0.036)], 12)
    def porte(r, casse):                                     # de x = 0 (gonds) à 0,56 ; trois panneaux, celui du haut sculpté
        l, h = 0.56, 1.50
        for x in (0, l - 0.06):
            r.boite(x, x + 0.06, 0, h, -0.014, 0.014, 'frgd', long='y')
        for y in (0, 0.50, 0.66, h - 0.06):
            r.boite(0.06, l - 0.06, y, y + 0.06, -0.014, 0.014, 'frhb')
        for y0, y1 in ((0.06, 0.50), (0.56, 0.66)):
            r.boite(0.06, l - 0.06, y0, y1, -0.006, 0.006, 'fr'); r.bloc(0.10, l - 0.10, y0 + 0.025, y1 - 0.025, 0.0, 0.015, 0.012, 'fgdhb')
        c = V((l / 2, 1.08, 0))                              # la claire-voie : un losange dans un cercle, des rayons
        r.tube([c + V((0.155 * math.cos(TAU * k / 14), 0.155 * math.sin(TAU * k / 14), 0)) for k in range(15)], 0.012, 4)
        for k in range(8):
            if casse and k in (1, 2, 5):
                continue
            a = TAU * k / 8
            u = V((math.cos(a), math.sin(a), 0))
            r.barre(c + u * 0.155, c + V((max(-0.22, min(0.22, u.x * 0.5)), max(-0.36, min(0.36, u.y * 0.5)), 0)), 0.018, 0.016)
            v = V((math.cos(a + TAU / 4), math.sin(a + TAU / 4), 0))
            if k % 2 == 0:
                r.barre(c + u * 0.15, c + v * 0.15, 0.018, 0.016)
        r.place(l - 0.03, 0.80, 0.014, rx=90, mat='tole', teinte='laiton').tour([(0.035, 0), (0.035, 0.006), (0.012, 0.012), (0, 0.022)], 9)
    porte(b.place(-0.565, 0.20, P + 0.002), False)
    if d > 0.35:
        porte(b.place(0.60, 0.045, 0.575, rx=-2.5, rz=4, ry=0).place(-0.56, 0, 0), True)
    else:
        porte(b.place(0.005, 0.20, P + 0.002), False)
    t = Rep(o, mat='toile', usure=0.8, mousse=0.6)
    chiffon(t.avec(teinte='indigo').place(0.24, 0.80, 0.22), 0.6, 0.30, 'av', 0.10, 5); chiffon(t.avec(teinte='papier').place(0.10, 0.18, 0.22), 0.7, 0.32, 'aw', 0.14, 5)
    o.volume((0, 1.0, 0.27), (1.3, 2.0, 0.54))
    return o


def paravent(d):
    """Un paravent de quatre feuilles, bois et papier : le papier a crevé, une feuille a perdu son panneau du bas."""
    o = Objet('paravent', d)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.55)
    l, a = 0.54, math.radians(24)
    x, z = -2 * l * math.cos(a), -l * math.sin(a) / 2
    for k in range(4):
        s = 1 if k % 2 == 0 else -1
        r = b.place(x, 0, z, ry=-24 * s, rz=0)
        q = r.avec(mat='enduit', teinte='papier', ton=0.55)
        x, z = x + l * math.cos(a), z + s * l * math.sin(a)
        for u in (0.004, l - 0.044):
            r.boite(u, u + 0.04, 0, 1.79, -0.014, 0.014, 'frgdh', long='y')
        for y in (0.09, 0.62, 1.74):
            r.boite(0.044, l - 0.044, y, y + 0.045, -0.012, 0.012, 'frhb')
        if not (k == 2 and d > 0.5):
            r.boite(0.044, l - 0.044, 0.135, 0.62, -0.005, 0.005, 'fr'); r.bloc(0.09, l - 0.09, 0.18, 0.575, 0, 0.012, 0.012, 'fgdhb')
        nx, ny = 3, 6                                        # la grille et son papier
        X, Y = [0.044 + (l - 0.088) * i / nx for i in range(nx + 1)], [0.665 + 1.075 * j / ny for j in range(ny + 1)]
        for i in range(1, nx):
            r.barre((X[i], Y[0], 0), (X[i], Y[-1], 0), 0.014, 0.012)
        for j in range(1, ny):
            if bruit('gr', k, j) > 0.18 * d:
                r.barre((X[0], Y[j], 0), (X[-1], Y[j], 0), 0.014, 0.012)
        for i in range(nx):
            for j in range(ny):
                t = bruit('pp', k, i, j)
                if t < 0.45 * d:
                    continue
                A, B, C, D = (X[i], Y[j], -0.008), (X[i + 1], Y[j], -0.008), (X[i + 1], Y[j + 1], -0.008), (X[i], Y[j + 1], -0.008)
                f = q.avec(ton=0.48 + 0.16 * bruit('pt', k, i, j))
                if t < 0.45 * d + 0.25:                      # à moitié déchiré : un coin manque
                    m = 0.25 + 0.5 * bruit('pm', k, i, j)
                    f.poly([A, (X[i] + (X[i + 1] - X[i]) * m, Y[j], -0.008), (X[i + 1], Y[j] + 0.6 * (Y[j + 1] - Y[j]), -0.008), C, D] if j % 2 else [A, B, (X[i + 1], Y[j] + (Y[j + 1] - Y[j]) * m, -0.008), (X[i] + 0.4 * (X[i + 1] - X[i]), Y[j + 1], -0.008), D])
                else:
                    f.poly([A, B, C, D])
    o.volume((0, 0.9, 0), (2, 1.8, 0.2))
    return o


# --- Venu d'en face, ou laissé par les sonneurs --------------------------------------------------------------------------------------------
def planches_kit(d):
    """Les planches d'une barricade : six planches neuves liées de corde, un marteau glissé sous le nœud. La destruction n'y touche pas."""
    o = Objet('planches-kit', 0, NEUF)
    b = Rep(o, mat='bois', teinte='neuf', mousse=0.0)
    for k in range(6):
        y, x = 0.055 * (k // 2) + 0.03, 0.05 * (bruit('pk', k) - 0.5)
        b.place(x, y, -0.105 + 0.21 * (k % 2), ry=1.6 * (bruit('pl', k) - 0.5), ton=0.42 + 0.18 * bruit('pm', k)).boite(-0.88, 0.88, 0, 0.05, -0.10, 0.10, 'frgdhb')
    c = Rep(o, mat='ecorce', teinte='corde')
    for x in (-0.52, 0.50):
        for e in (0, 0.032):
            c.tube([(x + e, 0.205, -0.20), (x + e, 0.208, 0.20), (x + e, 0.18, 0.232), (x + e, 0.05, 0.232), (x + e, 0.014, 0.20), (x + e, 0.014, -0.20), (x + e, 0.05, -0.232), (x + e, 0.18, -0.232), (x + e, 0.205, -0.20)], 0.014, 5)
        c.tube([(x + 0.016 + 0.03 * math.cos(a), 0.225 + 0.012 * math.sin(2 * a), 0.03 * math.sin(a)) for a in (TAU * k / 8 for k in range(9))], 0.014, 4)
        c.tube([(x + 0.03, 0.225, 0.02), (x + 0.09, 0.215, 0.06), (x + 0.12, 0.208, 0.13)], [0.013, 0.013, 0.010], 4, bouts=True)
    b.boite(-0.75, -0.70, 0, 0.03, -0.18, 0.18, 'frgd', long='w'); b.boite(0.66, 0.71, 0, 0.03, -0.18, 0.18, 'frgd', long='w')      # deux tasseaux dessous
    m = b.avec(mat='ecorce', teinte='brun').place(0.02, 0.222, 0.02, ry=-24)
    m.tube([(-0.19, 0, 0), (0.13, 0, 0)], [0.017, 0.013], 6, bouts=True)
    m.avec(mat='acier', teinte='charbon').bloc(0.115, 0.15, -0.018, 0.022, -0.05, 0.055, 0.006)
    m.avec(mat='acier', teinte='charbon').tube([(0.132, 0.002, 0.05), (0.132, 0.002, 0.075)], 0.022, 7, bouts=True)
    return o


def paquet(r, L, H, P):
    """Un paquet de papier brun, plié et ficelé en croix."""
    p = r.avec(mat='verre', teinte='papier')      # la seule matière assez lisse pour du papier
    p.bloc(-L / 2, L / 2, 0, H, -P / 2, P / 2, 0.012)
    p.avec(ton=r.ton - 0.14).boite(-L / 2 + 0.01, L / 2 - 0.01, H, H + 0.0025, -0.004, 0.022, 'fh')      # le pli du dessus
    for s in (-1, 1):                                        # les bouts repliés en pointe
        t = [(s * (L / 2 + 0.002), H - 0.012, -P / 2 + 0.014), (s * (L / 2 + 0.002), H - 0.012, P / 2 - 0.014), (s * (L / 2 + 0.002), H * 0.35, 0)]
        p.avec(ton=r.ton - 0.10).poly(t if s < 0 else t[::-1])
    c = r.avec(mat='ecorce', teinte='corde')
    e = 0.006
    c.tube([(0.02, H + e, -P / 2 - e), (0.02, H + e, P / 2 + e), (0.02, 0.002, P / 2 + e), (0.02, 0.002, -P / 2 - e), (0.02, H + e, -P / 2 - e)], 0.005, 4)
    c.tube([(-L / 2 - e, H + e, 0), (L / 2 + e, H + e, 0), (L / 2 + e, 0.002, 0), (-L / 2 - e, 0.002, 0), (-L / 2 - e, H + e, 0)], 0.005, 4)
    for s in (-1, 1):
        c.tube([(0.02, H + 0.008, 0), (0.02 + 0.03 * s, H + 0.022, 0.02), (0.02 + 0.045 * s, H + 0.010, 0.035), (0.02, H + 0.008, 0.004)], 0.005, 3)


def colis(d):
    """La livraison du panier : des paquets de papier brun ficelés, une bande de toile bouillie, un flacon bouché de liège."""
    o = Objet('colis', 0, NEUF)
    r = Rep(o, mousse=0.0)
    paquet(r.place(-0.10, 0, -0.07, ry=4), 0.36, 0.15, 0.26)
    paquet(r.place(-0.11, 0.158, -0.075, ry=-9, ton=0.56), 0.26, 0.10, 0.19)
    paquet(r.place(0.19, 0, -0.05, ry=-16, ton=0.44), 0.17, 0.11, 0.24)
    paquet(r.place(-0.08, 0, 0.17, ry=10, ton=0.55), 0.20, 0.065, 0.13)
    t = r.avec(mat='toile', teinte='ivoire')                 # la bande, roulée, un bout défait
    q = t.place(0.12, 0.034, 0.17, ry=-25)
    q.place(-0.045, 0, 0, rz=-90).tour([(0, 0), (0.034, 0), (0.034, 0.09), (0, 0.09)], 12)
    q.nappe(lambda s, v: (-0.045 + 0.09 * s, -0.031 + 0.010 * math.sin(6 * v), 0.13 * v), 1, 5, 0.09, 0.14)
    f = r.avec(mat='verre', teinte='verre-vert').place(0.235, 0, 0.15)      # le flacon
    f.tour([(0, 0.002), (0.034, 0), (0.037, 0.008), (0.037, 0.085), (0.030, 0.105), (0.015, 0.118), (0.015, 0.142), (0.019, 0.145), (0.019, 0.152), (0.012, 0.153)], 12)
    r.avec(mat='ecorce', teinte='brun', ton=0.62).place(0.235, 0.146, 0.15).tour([(0.012, 0), (0.0145, 0.026), (0, 0.027)], 8)
    r.avec(mat='ecorce', teinte='corde').place(0.235, 0.122, 0.15).tour([(0.017, 0), (0.020, 0.005), (0.017, 0.010)], 8)
    return o


# --- Les plantes des murs, des plafonds et des dalles ----------------------------------------------------------------------------------------
def feuille_pliee(r, p, dire, l, L, souple=0.6):
    """La plus légère des feuilles : deux triangles de part et d'autre de la nervure."""
    p, dire = V(p), V(dire).normalized()
    g = dire.cross(V((0, 1, 0)) if abs(dire.y) < 0.95 else V((0, 0, 1))).normalized()
    n = g.cross(dire).normalized() * l * 0.22
    ch, M, B = r.charte(), p + dire * L * 0.42, p + dire * L
    so = (souple * 0.4, souple, souple)
    r.tri(ch, (p, M + g * l / 2 + n, B), ((0.5, 0), (1, 0.45), (0.5, 1)), souples=so); r.tri(ch, (p, B, M - g * l / 2 + n), ((0.5, 0), (0.5, 1), (0, 0.45)), souples=so)


def racines_mur(d):
    """Les racines d'un figuier descendues sur un mur, 3 × 4 m : elles se croisent, se soudent, et finissent dans le joint du bas."""
    o = Objet('racines-mur', d)
    e = Rep(o, mat='ecorce', teinte='brut', usure=0.5, mousse=0.6)
    lignes = []
    for k, (x0, y0, x1, y1, g) in enumerate(((-0.15, 4.0, -0.35, -0.03, 0.10), (0.20, 4.0, 0.55, -0.03, 0.085), (-0.45, 4.0, -1.05, -0.03, 0.065), (0.50, 4.0, 1.15, -0.03, 0.06), (0.05, 4.0, 0.12, 0.0, 0.05),
                                             (-0.80, 4.0, -1.32, 0.7, 0.035), (0.85, 4.0, 1.34, 1.1, 0.035))):
        lignes.append(racine(e.avec(ton=0.42 + 0.2 * bruit('rm', k)), (x0, y0, 0.03), (x1, y1, 0.05), 80 + k, g, g * 0.42, 11, 0.30, 0.0))
    for k in range(11):                                      # les racines fines qui passent de l'une à l'autre
        a, b = lignes[k % 5], lignes[(k * 2 + 1) % 7]
        i = 1 + round(5 * bruit('ri', k))
        p, q = a[i], b[min(10, i + 2)]
        if abs(p.x - q.x) < 0.95:
            e.avec(ton=0.5).tube([p, (p + q) / 2 + V((0, -0.10, 0.02)), q], [0.024, 0.017, 0.013], 4)
    for k in range(9):                                       # les radicelles, libres
        a = lignes[k % 7][2 + k % 5]
        s = 1 if bruit('rs', k) > 0.5 else -1
        x = max(-1.46, min(1.46, a.x + s * (0.25 + 0.3 * bruit('rx', k))))
        e.tube([a, ((a.x + x) / 2 + 0.03, a.y - 0.30, 0.03), (x, a.y - 0.75 - 0.4 * bruit('ry', k), 0.02)], [0.018, 0.012, 0.005], 3)
    f = Rep(o, mat='feuille', teinte='vert')
    for k in range(130):                                     # quelques bouquets, là où un rameau a percé
        c = lignes[(k % 5 * 3) % 7][(1, 4, 2, 6, 3)[k % 5]]
        a = TAU * bruit('rf', k)
        t = 0.10 + 0.09 * bruit('rt', k)
        p = (max(-1.4, min(1.4, c.x + 0.24 * bruit('rq', k) * math.cos(a))), min(3.9, c.y + 0.2 * bruit('rq', k) * math.sin(a)), 0.05 + 0.10 * bruit('rz', k))
        feuille_pliee(f.avec(ton=0.35 + 0.3 * bruit('rn', k)), p, (0.6 * math.cos(a), -0.55 + 0.3 * math.sin(a), 0.25), t * 0.7, t)
    return o


def lierre(d):
    """Un rideau de lianes qui tombe d'un bord crevé : y = 0 au bord, le bas vers -2,2 m, plus long d'un côté."""
    o = Objet('lierre', d)
    e, f = Rep(o, mat='ecorce', mousse=0.8), Rep(o, mat='feuille', teinte='vert')
    for k in range(15):
        u, l = -1.16 + 2.32 * k / 14, 0.6 + 1.55 * onde(k * 0.62, 0.5, 23)
        l = min(2.12, l * (1.15 if k % 3 == 0 else 0.85))
        z = 0.10 * (bruit('iz', k) - 0.5)
        P = lambda t: V((u + 0.12 * math.sin(3.1 * t + k) * t, 0.02 - l * t, z + 0.05 * math.sin(4 * t + 2 * k)))
        e.tube([(u + 0.08 * (bruit('iu', k) - 0.5), 0.05, z - 0.14), P(0.0), P(0.33), P(0.66), P(1)], [0.016, 0.018, 0.013, 0.009, 0.004], 4)
        n = round(9 + 15 * l)
        for j in range(n):
            t = (j + bruit('ij', k, j)) / n
            a = TAU * bruit('ia', k, j)
            s = (0.085 + 0.085 * bruit('is', k, j)) * (1.15 - 0.45 * t)
            p = P(t) + V((0.07 * math.cos(a), 0, 0.05 * math.sin(a)))
            feuille_pliee(f.avec(ton=0.30 + 0.35 * bruit('in', k, j)), p, (0.7 * math.cos(a), -0.75, 0.6 * math.sin(a)), s * 0.85, s, 0.3 + 0.6 * t)
    for k in range(60):                                      # le paquet de feuilles qui passe le bord
        t = 0.13 + 0.09 * bruit('it', k)
        feuille_pliee(f.avec(ton=0.40 + 0.3 * bruit('io', k)), (-1.2 + 2.4 * bruit('ix', k), 0.07 - 0.16 * bruit('iy', k), 0.12 * (bruit('iw', k) - 0.5)), (bruit('ip', k) - 0.5, -0.35, 0.9 * (bruit('iq', k) - 0.4)), t * 0.8, t, 0.3)
    return o


def mousse_fougeres(d):
    """Des fougères et de jeunes pousses sorties des joints, sur des coussins de mousse alignés comme les dalles."""
    o = Objet('mousse-fougeres', d)
    m, f = Rep(o, mat='mousse', usure=0.4, ton=0.42), Rep(o, mat='feuille', teinte='vert')
    for k, (x, z, L, P, ry) in enumerate(((-0.38, 0.02, 0.62, 0.17, 3), (0.34, -0.03, 0.72, 0.15, -4), (-0.05, 0.26, 0.17, 0.46, 2), (0.02, -0.28, 0.14, 0.40, -3))):
        m.place(x, 0, z, ry=ry).nappe(lambda s, t, k=k: (L * (s - 0.5) * (1 - 0.3 * bruit('mm', k, round(t * 3), s > 0.5) * (abs(s - 0.5) > 0.4)), 0.055 * math.sin(math.pi * s) ** 0.6 * math.sin(math.pi * t) * (0.6 + 0.6 * bruit('mh', k, round(s * 6), round(t * 3))) - 0.004, P * (0.5 - t) * (0.75 + 0.4 * bruit('mw', k, round(s * 6)))), 6 if L > 0.3 else 3, 3 if L > 0.3 else 6, L, P)
    for k, (x, z, T) in enumerate(((-0.50, 0.05, 1.0), (-0.12, -0.06, 0.72), (0.38, -0.02, 1.12), (0.02, 0.30, 0.62), (0.60, -0.10, 0.6))):
        n = 8 if T > 0.7 else 6
        for i in range(n):                                   # une fronde : une tige arquée, des folioles de part et d'autre
            a = TAU * (i + 0.6 * bruit('fa', k, i)) / n
            L, H = T * (0.27 + 0.09 * bruit('fl', k, i)), T * (0.20 + 0.15 * bruit('fh', k, i))
            c, s = V((math.cos(a), 0, 0.85 * math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
            P = lambda t: V((x, 0.01, z)) + c * L * t + V((0, H * math.sin(min(1, t * 1.15) * 2.3), 0))
            q = f.avec(ton=0.40 + 0.25 * bruit('fc', k, i))
            n_ = 8
            for j in range(n_):                              # les folioles se touchent à la tige : rien ne flotte
                p0, p1 = P(j / n_), P((j + 1) / n_)
                t, av = (j + 1) / n_, (p1 - p0).normalized()
                w = T * 0.075 * math.sin(math.pi * min(1, 0.10 + t * 0.82)) if j else 0.01
                for g in (-1, 1):
                    e = p0 + s * g * w + av * w * 0.55 - V((0, w * 0.3, 0))
                    q.tri(q.charte(), (p0, e, p1) if g < 0 else (p1, e, p0), ((0.3, 0), (0.7, 0.4), (0.6, 0)), souples=(t * 0.6, t * 0.6 + 0.1, t * 0.6))
    e = Rep(o, mat='ecorce', teinte='bambou-vif', mousse=0.7)
    for k in range(6):                                       # les jeunes pousses de figuier : une tige, cinq feuilles
        x, z, h = -0.66 + 0.26 * k, 0.08 * (-1) ** k + 0.03, 0.12 + 0.15 * bruit('jh', k)
        e.tube([(x, -0.01, z), (x + 0.015, h * 0.6, z), (x + 0.03, h, z + 0.01)], [0.007, 0.006, 0.004], 3)
        for j in range(5):
            a, t = 2.4 * j + k, 0.06 + 0.04 * bruit('jt', k, j)
            feuille_pliee(f.avec(ton=0.48 + 0.2 * bruit('jn', k, j)), (x + 0.02, h * (0.5 + 0.125 * j), z), (math.cos(a), 0.35, math.sin(a)), t * 0.65, t, 0.4)
    return o


OBJETS = {
    'lit': lit, 'fourneau-terre': fourneau_terre, 'autel': autel, 'couture': couture, 'menage': menage, 'socques': socques, 'chaises-bambou': chaises_bambou,
    'buffet': buffet, 'seuil-bol': seuil_bol, 'banian': banian, 'puits': puits, 'table-pierre': table_pierre, 'ratelier': ratelier, 'linge': linge,
    'etabli': etabli, 'tour-pedale': tour_pedale, 'enclume': enclume, 'forge': forge, 'cuivres': cuivres, 'table-ronde': table_ronde,
    'table-renversee': table_renversee, 'fourneau-brique': fourneau_brique, 'comptoir': comptoir, 'cage-oiseau': cage_oiseau, 'ampoule': ampoule,
    'tableau-clefs': tableau_clefs, 'malles': malles, 'armoire': armoire, 'paravent': paravent, 'planches-kit': planches_kit, 'colis': colis,
    'racines-mur': racines_mur, 'lierre': lierre, 'mousse-fougeres': mousse_fougeres,
}
FICHES = [
    dict(nom='Lit de planches', modeles=['lit'], lieu='les logements, l’auberge', temps='avant', source='supposé',
         pourquoi='Une famille dormait dans chaque pièce, sur une natte, à l’abri des moustiques du canal. Personne n’a emporté des planches : le lit est resté, le voile a pourri.'),
    dict(nom='Fourneau de terre cuite', modeles=['fourneau-terre'], lieu='le fond des logements', temps='avant', source='supposé',
         pourquoi='On cuisinait au bois, tout au fond de la maison étroite. La marmite est encore sur le feu du matin des bombes, les fagots de la semaine à côté.'),
    dict(nom='Autel des ancêtres', modeles=['autel'], lieu='les logements', temps='avant, après', source='supposé',
         pourquoi='Chaque famille avait le sien, face à la porte. Les pillards ont cherché de l’argent derrière la tablette : un pied a cédé, la cendre s’est répandue.'),
    dict(nom='Machine à coudre à pédale', modeles=['couture'], lieu='les logements hauts', temps='avant', source='supposé',
         pourquoi='Une couturière travaillait chez elle, à l’étage, près de la fenêtre. Trop lourde pour l’escalier, la machine n’a tenté aucun pillard ; l’ouvrage y pend encore.'),
    dict(nom='Bassine, thermos, lampe', modeles=['menage'], lieu='les logements', temps='avant', source='supposé',
         pourquoi='Ni robinet ni lumière sûre dans ces maisons : l’eau bouillie se gardait au thermos, la toilette se faisait à la bassine, la lampe servait aux pannes.'),
    dict(nom='Socques de bois', modeles=['socques'], lieu='le seuil des logements', temps='avant, pendant', source='décrit',
         pourquoi='On les laissait à la porte pour entrer. Le matin des bombes, la famille est partie sans les remettre : on ne court pas en socques sur du granit.'),
    dict(nom='Chaises de bambou', modeles=['chaises-bambou'], lieu='les logements, la terrasse', temps='avant', source='supposé',
         pourquoi='Le soir, on les sortait pour chercher l’air du canal. Le bambou a séché quarante ans : un tabouret a lâché tout seul, la chaise ne porterait plus personne.'),
    dict(nom='Buffet à vaisselle', modeles=['buffet'], lieu='la cuisine des logements', temps='avant, après', source='supposé',
         pourquoi='Ses portes à claire-voie laissaient passer l’air et arrêtaient les mouches. Les pillards ont vidé le bas, où l’on cachait le riz, et cassé le reste.'),
    dict(nom='Bol devant une porte murée', modeles=['seuil-bol'], lieu='une porte murée des logements', temps='après', source='supposé',
         pourquoi='Derrière ce mur, il y a quelqu’un des leurs. La famille a posé le bol et trois bâtons d’encens avant de passer en face ; personne n’est revenu les rallumer.'),
    dict(nom='Le grand banian', modeles=['banian'], lieu='la cour au banian', temps='avant, après', source='supposé',
         pourquoi='Il donnait déjà son ombre à la table et au puits. Plus personne ne coupe ses racines depuis quarante ans : il a pris toute la cour et avale une fenêtre.'),
    dict(nom='Puits à margelle de granit', modeles=['puits'], lieu='la cour au banian', temps='avant', source='décrit',
         pourquoi='Peu de maisons avaient l’eau de la ville : toute la cour tirait la sienne ici. La corde a pourri et cassé, le seau est resté au bord.'),
    dict(nom='Table de pierre', modeles=['table-pierre'], lieu='la cour au banian, sous l’arbre', temps='avant, pendant', source='supposé',
         pourquoi='Les anciens y jouaient aux échecs à l’ombre du banian. La partie du dernier matin n’a pas été finie ; deux pions ont roulé par terre.'),
    dict(nom='Râtelier de fusils de bois', modeles=['ratelier'], lieu='la cour au banian', temps='avant', source='décrit',
         pourquoi='La milice du quartier s’exerçait dans cette cour avec des fusils taillés dans une planche. Ils ne tirent pas : personne n’a pris la peine de les voler.'),
    dict(nom='Linge sur ses perches', modeles=['linge'], lieu='la cour au banian, la terrasse', temps='pendant', source='supposé',
         pourquoi='La lessive du matin des bombes, tirée du puits et mise à sécher dans la cour. On enfilait la perche dans les manches ; il en reste des lambeaux.'),
    dict(nom='Établi', modeles=['etabli'], lieu='les ateliers', temps='avant, après', source='décrit',
         pourquoi='Les batteurs de cuivre de la coopérative y finissaient bouilloires et louches. Les pillards ont pris le métal et laissé les outils et les chutes.'),
    dict(nom='Tour à pédale', modeles=['tour-pedale'], lieu='les ateliers', temps='avant', source='décrit',
         pourquoi='Aucun moteur dans l’atelier : le pied lançait le volant. Une bassine était montée ce matin-là ; elle a verdi sur sa forme de bois.'),
    dict(nom='Enclume et maillets', modeles=['enclume'], lieu='les ateliers', temps='avant', source='décrit',
         pourquoi='Le cuivre se battait à froid, au maillet de bois pour ne pas le marquer. L’enclume pesait trop lourd pour ceux qui ont vidé l’atelier.'),
    dict(nom='Forge froide', modeles=['forge'], lieu='les ateliers', temps='avant, pendant', source='supposé',
         pourquoi='On y recuisait le cuivre durci par le marteau. Le souffle, venu du port, a crevé la hotte du côté est et fait tomber les briques du bord.'),
    dict(nom='Tas de cuivres crevés', modeles=['cuivres'], lieu='les ateliers', temps='après', source='décrit',
         pourquoi='Le rebut des pillards : ils ont écrasé les pièces pour en porter plus, puis laissé les plus percées. Le vert-de-gris est venu avec la pluie.'),
    dict(nom='Table dressée', modeles=['table-ronde'], lieu='le restaurant', temps='avant, pendant', source='supposé',
         pourquoi='Un matin de marché, la maison de thé était pleine. On s’est levé d’un coup : la théière, les bols et les paniers sont là où on les a reposés.'),
    dict(nom='Table renversée', modeles=['table-renversee'], lieu='le restaurant, vers la porte', temps='pendant', source='supposé',
         pourquoi='Entre la salle et la rue, on a couru sans contourner les tables. Celle-ci s’est couchée avec le déjeuner de quatre personnes.'),
    dict(nom='Fourneau à trois trous', modeles=['fourneau-brique'], lieu='la cuisine du restaurant', temps='avant', source='supposé',
         pourquoi='Il fallait trois feux à la fois pour servir la salle : un pour la poêle, deux pour les paniers à vapeur. La cendre du dernier matin a coulé des bouches.'),
    dict(nom='Comptoir de la maison de thé', modeles=['comptoir'], lieu='le restaurant, près de l’entrée', temps='avant, après', source='supposé',
         pourquoi='On y comptait au boulier. Les grandes bouilloires ont été volées pour leur cuivre ; celle-ci avait le flanc crevé, on l’a laissée sur le comptoir.'),
    dict(nom='Cages à oiseau', modeles=['cage-oiseau'], lieu='le restaurant, au plafond', temps='avant, pendant', source='supposé',
         pourquoi='Les habitués venaient au thé avec leur oiseau et pendaient la cage au-dessus de la table. Quelqu’un a pris le temps d’ouvrir une porte.'),
    dict(nom='Ampoule sous abat-jour', modeles=['ampoule'], lieu='le restaurant, les boutiques', temps='avant', source='supposé',
         pourquoi='Les commerces avaient le courant avant les logements. Elle s’est éteinte avec la centrale, le matin des bombes, et n’a plus servi.'),
    dict(nom='Tableau de clefs', modeles=['tableau-clefs'], lieu='l’entrée de l’auberge', temps='avant, pendant', source='supposé',
         pourquoi='Presque toutes les clefs manquent : les voyageurs sont partis avec, sans repasser par l’entrée. Celles qui restent sont celles des chambres vides.'),
    dict(nom='Malles de voyageurs', modeles=['malles'], lieu='l’auberge, les chambres', temps='avant, après', source='supposé',
         pourquoi='Marchands et bateliers ont fui sans leurs bagages. Les pillards ont ouvert les malles sur place, tiré le linge et gardé ce qui se vendait.'),
    dict(nom='Armoire de bois sculpté', modeles=['armoire'], lieu='l’auberge, la grande chambre', temps='avant, après', source='supposé',
         pourquoi='Un meuble de négociant, racheté pour la meilleure chambre. Trop large pour l’escalier : les pillards ont arraché une porte et laissé le reste.'),
    dict(nom='Paravent crevé', modeles=['paravent'], lieu='l’auberge haute', temps='avant', source='supposé',
         pourquoi='Il coupait une chambre en deux quand l’auberge était pleine. L’humidité du canal a mangé le papier ; il ne cache plus personne.'),
    dict(nom='Planches d’une barricade', modeles=['planches-kit'], lieu='les passages à barricader', temps='après', source='supposé',
         pourquoi='Du bois clair et de la corde blonde : cela vient d’en face, scié à la main et descendu par le câble. C’est le seul bois neuf du quartier.'),
    dict(nom='Livraison du panier', modeles=['colis'], lieu='le quai, au pied du panier', temps='après', source='supposé',
         pourquoi='Ce que les tiens t’envoient contre ta commande : papier brun, ficelle, bande bouillie, flacon bouché de liège. En face, on emballe comme avant.'),
    dict(nom='Racines sur un mur', modeles=['racines-mur'], lieu='les murs autour de la cour au banian', temps='après', source='supposé',
         pourquoi='Un figuier a germé en haut du mur, dans une brique descellée par le souffle. Ses racines cherchent le sol humide de la cour depuis quarante ans.'),
    dict(nom='Rideau de lianes', modeles=['lierre'], lieu='les toits et plafonds crevés, la verrière du marché', temps='après', source='supposé',
         pourquoi='Là où le souffle a ouvert le toit, la pluie et le jour sont entrés. Les lianes descendent par le trou, plus longues où il pleut le plus.'),
    dict(nom='Fougères entre les dalles', modeles=['mousse-fougeres'], lieu='le marché couvert, la cour au banian', temps='après', source='supposé',
         pourquoi='La crue a laissé sa vase dans les joints du granit : une terre grasse, à l’ombre, que personne ne balaie plus. Fougères et figuiers y lèvent.'),
]
