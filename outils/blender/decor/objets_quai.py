# Les scènes du quai de la grue et de la place du marché (#85). Le quai, choisi par le porteur (2026-12-27 : « Toutes les scenes me vont ») : le pot de peinture, les mailloches
# au clou, quelqu'un dans la grue, la file d'attente, le coin des porteurs, l'amarre tranchée. Poses : quartier.py. Seuls les bancs et les mailloches, sur la place, arrêtent le corps.
# Ce qui date d'avant la crue pèse, était attaché, ou pend au-dessus de 1,1 m. Aucun corps, aucun objet d'enfant, aucune corde où grimper.
import math
from kit import Objet, Rep, V, bruit
from objets import eclat, ficelle
from objets_maison import bassine, email, socque
from objets_rue import canne, latte

TAU = 2 * math.pi
VIEILLE_CORDE = 'pourri'                                    # quarante ans : gris terne ; la corde blonde est à ceux d'en face (EPOQUE.md)
LAMBEAUX = 'orange'                                         # l'accord du porteur, 2026-12-27 : « Oui, orange » ; petits, jamais à la forme d'un corps, et rien d'autre d'orange dans ces scènes


def clou(r, x, y, z=0.0, l=0.09, ray=0.007):
    f = r.avec(mat='rouille', teinte='brut')
    f.tube([(x, y, z), (x, y + 0.012, z + l)], ray, 5)
    f.place(x, y + 0.012, z + l, rx=90).tour([(ray * 1.9, 0), (ray * 1.9, 0.004), (0, 0.006)], 6)


def etoffe(r, l, h, cle, nu=4, nv=6, pli=0.05, dechire=0.25, souple=0.5):
    """Une étoffe pendue : le haut à y = 0, large de l, plissée, le bas déchiré ; elle bouge au vent, de plus en plus vers le bas. Deux faces."""
    bas = [1 - dechire * bruit(cle, 'b', i) for i in range(nu + 1)]
    def f(s, t):
        i = round(s * nu)
        return (s - 0.5) * l * (1 - 0.12 * t + 0.10 * t * bruit(cle, 'x', i)), -h * t * bas[i], pli * math.sin(i * 2.3 + 1.7 * bruit(cle, 'p')) * (0.4 + 0.6 * t)
    for e in (1, -1):                                        # le dehors, puis l'envers
        r.nappe((lambda s, t: f(s, 1 - t)) if e > 0 else (lambda s, t: f(1 - s, 1 - t)), nu, nv, l, h, dec=(bruit(cle, 'u'), 0), souple=lambda s, t: souple * (1 - t) ** 2)


# --- 1. Le pot de peinture ----------------------------------------------------------------------------------------------------------
def pot(r, R, H, plein=0.8, coule=0):
    """Un pot de tôle sans couvercle : son anse, la peinture sèche dedans, ses coulures. Brun et terne."""
    t = r.avec(mat='tole', teinte='charbon', usure=0.75)
    t.tour([(R, 0), (R, H * 0.30), (R * 1.03, H * 0.32), (R, H * 0.34), (R, H * 0.94), (R * 1.05, H * 0.97), (R * 1.05, H), (R * 0.96, H), (R * 0.96, H * plein)], 14)
    sec = r.avec(mat='enduit', teinte='rouille', usure=0.3, mousse=0.1, ton=0.40)
    sec.tour([(R * 0.96, H * plein), (R * 0.5, H * plein - 0.012), (0, H * plein - 0.006)], 14)
    for k in range(coule):
        a, l = TAU * (0.12 + 0.17 * k), H * (0.35 + 0.5 * bruit('pc', R, k))
        sec.place(0, 0, 0, ry=math.degrees(a)).nappe(lambda s, v, l=l: ((s - 0.5) * 0.045 * (0.4 + 0.6 * v), H + 0.004 - l * (1 - v), R * 1.055 - 0.035 * R * (1 - v)), 2, 3, 0.05, l)


def pots_minium(d):
    """Au pied du mur, dos à z = 0 : la corde tendue à deux clous, trois lambeaux noués, les pots et le bâton, ce qui a goutté au sol."""
    o = Objet('pots-peinture', d, 0.6)
    r = Rep(o, mousse=0.2)
    pot(r.place(-0.42, 0, 0.42), 0.19, 0.40, 0.72, 4)
    pot(r.place(0.10, 0, 0.30), 0.14, 0.27, 0.60, 3)
    pot(r.place(0.52, 0.135, 0.52, rz=90, ry=28), 0.135, 0.26, 0.35)      # renversé, vide
    pot(r.place(-0.86, 0, 0.26), 0.10, 0.19, 0.85, 2)
    b = Rep(o, mat='bois', teinte='brun', usure=0.5, mousse=0.2)
    latte(b, (-0.46, 0.27, 0.40), (-0.20, 0.98, 0.10), 0.045, 0.02)      # le bâton, planté dans la peinture sèche
    latte(b.avec(mat='enduit', teinte='rouille', ton=0.38), (-0.462, 0.265, 0.402), (-0.395, 0.448, 0.324), 0.052, 0.027)
    couvercle = r.avec(mat='tole', teinte='charbon', usure=0.8).place(-0.05, 0.012, 0.66, rx=4)
    couvercle.tour([(0.15, 0), (0.155, 0.012), (0.135, 0.014), (0.13, 0.006), (0, 0.006)], 14)
    # sous chaque nœud, ce qui a goutté : des taches plates
    sec = r.avec(mat='enduit', teinte='rouille', usure=0.45, mousse=0.15, ton=0.42)
    goutte = lambda k, i: 0.62 + 0.22 * math.sin(2.1 * i + k) + 0.30 * bruit('ta', k, i) ** 3
    for k, (x, z, R) in enumerate(((-0.72, 0.13, 0.13), (0.02, 0.12, 0.17), (0.74, 0.14, 0.12), (-0.40, 0.74, 0.20), (0.20, 0.62, 0.10), (0.92, 0.62, 0.15))):
        sec.place(x, 0.006 + 0.001 * k, z).poly([(R * goutte(k, i) * math.cos(a), 0, -R * goutte(k, i) * math.sin(a)) for i, a in enumerate(TAU * j / 17 for j in range(17))])
    # la corde, à deux mètres ; elle creuse sous les nœuds
    c = Rep(o, mat='ecorce', teinte=VIEILLE_CORDE, usure=0.5, mousse=0.1, ton=0.36)
    clou(r, -1.10, 2.06); clou(r, 1.12, 2.10)
    fil = lambda x: 2.10 - 0.13 * (1 - (x / 1.12) ** 2)
    c.tube([(x, fil(x), 0.075) for x in (-1.10, -0.72, -0.35, 0.02, 0.38, 0.74, 1.12)], 0.011, 5)
    c.tube([(1.12, 2.10, 0.075), (1.16, 1.98, 0.05), (1.14, 1.86, 0.045)], [0.011, 0.010, 0.006], 5)
    for k, (x, l, h) in enumerate(((-0.72, 0.13, 0.46), (0.02, 0.17, 0.58), (0.74, 0.11, 0.34))):      # des bandes nouées : jamais la forme d'un corps
        e = Rep(o, mat='coton', teinte=LAMBEAUX, usure=0.08, mousse=0, ton=0.5)      # la matière et la teinte du chiffon des goules (goules.py, PIECES) ; usé, l'orange tournait au brique
        n = e.place(x, fil(x), 0.075)
        n.tour([(0.0, -0.045), (0.030, -0.030), (0.036, 0.0), (0.028, 0.026), (0, 0.036)], 7)
        etoffe(n.place(-0.02, -0.02, 0.012, rz=4), l, h, ('lb', k), 3, 5, 0.022, 0.35)
        etoffe(n.place(0.04, -0.02, 0.0, rz=13), l * 0.6, h * 0.62, ('lc', k), 2, 4, 0.018, 0.4)
    return o


# --- 2. Les mailloches au clou --------------------------------------------------------------------------------------------------------
def mailloche(r, k):
    """Une vieille mailloche pendue par la boucle de son manche, la tête en bas. Quatre mains, quatre façons de la faire."""
    long = (0.36, 0.31, 0.38, 0.33)[k]
    c = r.avec(mat='ecorce', teinte=VIEILLE_CORDE, usure=0.5)
    c.tube([(0, 0.0, 0.0), (0.014, -0.045, 0.0), (0, -0.085, 0.004), (-0.014, -0.045, 0.0), (0, 0.0, 0.0)], 0.004, 4)
    b = r.avec(mat='bois', teinte=('noyer', 'brun', 'pourri', 'sciage')[k], usure=0.5)
    b.tube([(0, -0.06, 0), (0, -0.06 - long * 0.5, 0), (0, -0.06 - long, 0)], [0.015, 0.0135, 0.0155], 7, bouts=True)
    if k in (0, 3):                                          # la prise, tressée ou bandée
        c.avec(mat='toile' if k else 'ecorce', teinte='coton-ecru' if k else VIEILLE_CORDE, ton=0.35).tour([(0.0155, -0.19), (0.021, -0.18), (0.021, -0.09), (0.0155, -0.08)], 8)
    t = r.place(0, -0.06 - long - 0.03, 0, ry=(24, -30, 12, -16)[k]).place(0, 0, 0, rx=90)
    if k == 2:                                               # la tête a éclaté : il en reste la moitié et un cercle de fer
        t.avec(mat='bois', teinte='pourri', usure=0.8).tour([(0, -0.075), (0.045, -0.072), (0.050, -0.01), (0.030, 0.012), (0, 0.004)], 9)
    else:
        t.avec(mat='bois', teinte='noyer', usure=0.6).tour([(0, -0.08), (0.046, -0.08), (0.054, -0.06), (0.054, 0.03), (0, 0.03)], 10)
        q = t.avec(mat='toile', teinte=('coton-ecru', 'indigo', '', 'drap')[k], usure=0.6, ton=0.36)
        q.tour([(0.054, 0.028), (0.063, 0.045), (0.061, 0.075), (0.036, 0.092), (0, 0.094)], 10)
        c.avec(M=t.M).tour([(0.056, 0.030), (0.066, 0.036), (0.066, 0.042), (0.056, 0.048)], 10)
    t.avec(mat='rouille', teinte='brut').tour([(0.052, -0.062), (0.057, -0.060), (0.057, -0.040), (0.052, -0.038)], 10)


def mailloches(d):
    """La planche clouée à son piquet, 1,2 m de large, face à +z : sept clous, quatre vieilles mailloches, trois clous vides."""
    o = Objet('mailloches', d, 0.6)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.3)
    p = b.place(0, 0, 0, rz=1.6)
    p.boite(-0.05, 0.05, 0.06, 1.86, -0.11, -0.01, 'frgdh', long='y')
    for s in (-1, 1):                                        # calé comme le portique du gong : une semelle et deux jambes
        latte(b, (0.42 * s, 0.03, -0.06), (0.03 * s, 0.62, -0.06), 0.07, 0.04)
    b.avec(ton=0.32).boite(-0.46, 0.46, 0, 0.07, -0.13, 0.01, 'frgdh')
    q = p.place(0, 1.62, 0, rz=-0.8)
    q.avec(teinte='noyer', ton=0.52).boite(-0.61, 0.60, -0.085, 0.085, -0.008, 0.022, 'frgdhb', pas=1)
    for x, y in ((-0.02, 0.05), (0.03, -0.05)):
        clou(q, x, y, 0.02, 0.006, 0.006)
    pris = {0: 0, 1: 1, 3: 2, 6: 3}
    for k in range(7):
        x = -0.51 + 0.17 * k
        clou(q, x, 0.012, 0.020, 0.075, 0.006)
        if k in pris:
            mailloche(q.place(x, 0.022, 0.082, rz=3 * (bruit('ml', k) - 0.5)), pris[k])
        else:                                                # le bois frotté là où une autre pendait
            q.avec(teinte='sciage', usure=0.2, ton=0.62).rect((x - 0.018, -0.082, 0.0225), (x + 0.018, -0.082, 0.0225), (x - 0.018, 0.0, 0.0225))
    o.volume((-0.02, 0.93, -0.06), (0.16, 1.86, 0.12)); o.volume((0, 1.62, 0.02), (1.22, 0.22, 0.10))      # le piquet et la planche : entre eux, balles et regard passent
    return o


# --- 3. Quelqu'un dans la grue ----------------------------------------------------------------------------------------------------------
def refuge(d):
    """Une porte de maison ficelée en travers des bambous, une bassine, une couverture en lambeaux. L'origine : le milieu de la porte, à sept mètres."""
    o = Objet('refuge-grue', d, 0.65)
    b = Rep(o, mat='bois', teinte='brun', usure=0.65, mousse=0.35).place(0, 0, 0, rz=-0.8, ry=2)
    L, P = 0.98, 0.31                                        # elle passe entre les pieds de la grue et porte sur ses bambous
    b.boite(-L, L, 0, 0.035, -P, P, 'frgdhb', pas=1)
    for s in (-1, 1):                                        # les montants et les traverses en saillie, qui disent « porte », vus d'en bas
        b.avec(ton=0.62).boite(-L, L, -0.018, 0, s * (P - 0.045) - 0.045, s * (P - 0.045) + 0.045, 'frgdb')
    for x in (-L + 0.05, -0.28, 0.42, L - 0.05):
        b.avec(ton=0.60).boite(x - 0.05, x + 0.05, -0.017, 0, -P + 0.09, P - 0.09, 'gdb', long='w')
    f = b.avec(mat='rouille', teinte='brut')
    for z in (-0.20, 0.20):                                  # ses deux gonds arrachés, à un bout
        f.boite(L - 0.02, L + 0.09, 0.004, 0.012, z - 0.03, z + 0.03, 'frgdhb')
    f.place(-L + 0.16, -0.018, 0.0, rx=180).tour([(0.035, 0), (0.030, 0.014), (0, 0.018)], 8)      # l'anneau d'en bas
    c = Rep(o, mat='ecorce', teinte=VIEILLE_CORDE, usure=0.55)
    pied = lambda x, z, k: (x * 0.913 + 0.03 * math.sin(7.27 + k) + 0.07, z * 0.913 + 0.03 * math.cos(1.3 * 7.27 + k))      # les quatre troncs à cette hauteur (objets.py, grue)
    for s, avant, arriere in ((-1, pied(-0.46, -0.46, 0), pied(-0.46, 0.46, 3)), (1, pied(0.46, -0.46, 1), pied(0.46, 0.46, 2))):
        for x, z in (avant, arriere):                        # serrée contre chaque tronc, d'un tronc à l'autre par-dessus la porte ; aucun bout ne pend
            for k in range(4):
                c.tube([(x + 0.105 * math.cos(a), 0.035 + 0.024 * k, z + 0.105 * math.sin(a)) for a in (TAU * i / 9 for i in range(10))], 0.012, 4)
        for k in range(3):
            c.tube([(avant[0] + 0.05 * (k - 1), 0.05, avant[1] + 0.09), (0.45 * s + 0.024 * (k - 1), 0.050, -0.2), (0.45 * s + 0.024 * (k - 1), 0.050, 0.2), (arriere[0] + 0.05 * (k - 1), 0.05, arriere[1] - 0.09)], 0.012, 4)
    bassine(email(o).avec(M=b.M).place(0.74, 0.036, 0.04), 0.21, 0.11)      # la bassine qui prenait la pluie, au bout de la porte
    t = Rep(o, mat='toile', teinte='indigo', usure=0.6, mousse=0.15)      # la couverture : un pli sur la porte, le reste pend vers le gong
    t.nappe(lambda s, v: (-0.98 + 0.62 * s, 0.045 + 0.075 * math.sin(math.pi * s) ** 0.6 * (0.5 + 0.7 * bruit('cv', round(s * 5), round(v * 4))), 0.28 - 0.54 * v), 5, 4, 0.7, 0.6)
    for k, (z, l, h) in enumerate(((0.20, 0.24, 1.05), (-0.02, 0.17, 0.70), (-0.20, 0.20, 0.92))):
        etoffe(t.place(-1.0, 0.05, z, ry=-90), l, h, ('cp', k), 3, 6, 0.05, 0.4, 0.6)
    return o


# --- 4. La file d'attente --------------------------------------------------------------------------------------------------------------
PLACES = 7


def file_attente(d):
    """Sept places le long du mur, un mètre chacune, dos à z = 0, de x = -3 à x = 3 : un trait de chaux, un objet trop lourd pour la crue."""
    o = Objet('file-attente', d, 0.6)
    r = Rep(o, mousse=0.45)
    g = r.avec(mat='enduit', teinte='ivoire', usure=0.1, mousse=0.05, ton=0.85)
    for k in range(PLACES):                                  # un trait par place, peint de la même main, un peu coulé
        x, h, p = k - 2.5 + 0.10 * (bruit('fx', k) - 0.5), 0.36 + 0.05 * bruit('fh', k), 3 * (bruit('fp', k) - 0.5)
        q = g.place(x, 0.18, 0.042, rz=p)                     # sur le pied de granit du mur, entre deux places
        q.poly([(-0.036, 0.02, 0), (0.0, -0.015, 0), (0.038, 0.03, 0), (0.033, h, 0), (-0.030, h - 0.02, 0)])
        q.poly([(0.004, -0.10 - 0.08 * bruit('fc', k), 0), (0.014, 0.0, 0), (-0.004, 0.0, 0)])
    pierre = r.avec(mat='dalle', usure=0.5)
    # 1 : la meule à riz, ses deux pierres, sa poignée de bois
    m = pierre.place(-3.0, 0, 0.42, rx=3)
    m.tour([(0.33, 0), (0.34, 0.02), (0.34, 0.15), (0.32, 0.17), (0, 0.17)], 18)
    h = m.avec(ton=0.60).place(0.03, 0.17, 0.0, ry=20, rz=2)
    h.tour([(0.27, 0), (0.28, 0.015), (0.28, 0.13), (0.26, 0.15), (0.10, 0.15), (0.07, 0.10), (0, 0.10)], 18)
    h.avec(mat='bois', teinte='brun').place(0.21, 0.14, 0).tour([(0.022, 0), (0.020, 0.14), (0, 0.145)], 7)
    # 2 et 5 : de grosses pierres d'angle
    eclat(pierre.place(-2.0, 0.19, 0.36, ry=14), 0.62, 0.42, 0.44, 'fp2', 'dalle')
    eclat(pierre.place(1.02, 0.16, 0.34, ry=-24), 0.52, 0.36, 0.42, 'fp5', 'dalle'); eclat(pierre.place(1.06, 0.40, 0.32, ry=30), 0.30, 0.17, 0.27, 'fp5b', 'dalle')
    # 3 : la marmite de fonte, fêlée, le trou devant
    f = r.avec(mat='tole', teinte='charbon', usure=0.72).place(-0.98, 0.0, 0.40, rz=-7, rx=8)
    f.tour([(0.10, 0.0), (0.24, 0.07), (0.31, 0.19), (0.32, 0.30), (0.35, 0.31), (0.35, 0.33), (0.31, 0.33), (0.30, 0.20), (0.22, 0.09), (0, 0.05)], 18, 0.90)
    for s in (-1, 1):
        f.tube([(0.33 * s, 0.27, -0.07), (0.41 * s, 0.30, -0.05), (0.41 * s, 0.30, 0.05), (0.33 * s, 0.27, 0.07)], 0.016, 5)
    # 4 : un poids de portefaix, granit et anneau de fer
    p = pierre.avec(ton=0.42).place(0.02, 0, 0.36, ry=9)
    p.bloc(-0.21, 0.21, 0, 0.30, -0.16, 0.16, 0.022, 'frgdh')
    p.avec(mat='rouille', teinte='brut').tube([(0.085 * math.cos(a), 0.30 + 0.085 * math.sin(a), 0) for a in (math.pi * i / 6 for i in range(7))], 0.016, 6)
    # 6 : un grappin de jonque, appuyé au mur
    f = r.avec(mat='rouille', teinte='charbon', usure=0.6).place(1.86, 0.10, 0.34, rx=-12, rz=-58)
    f.tube([(0, 0, 0), (0, 0.62, 0)], [0.034, 0.022], 7, bouts=True)
    f.tube([(0.05 * math.cos(a), 0.665 + 0.05 * math.sin(a), 0) for a in (TAU * i / 9 for i in range(10))], 0.012, 5)
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        f.tube([(R * math.cos(a), y, R * math.sin(a)) for R, y in ((0, 0.02), (0.12, 0.0), (0.21, 0.07), (0.25, 0.19))], [0.030, 0.027, 0.022, 0.006], 6)
    # 7 : quatre briques liées d'un fil de fer ; la dernière place, à l'opposé des barbelés
    for k in range(4):
        r.avec(mat='enduit', teinte='argile', usure=0.3).place(3.0 + 0.06 * bruit('fb', k), 0.075 * k, 0.32, ry=5 * (bruit('fr', k) - 0.5)).boite(-0.15, 0.15, 0, 0.072, -0.075, 0.075, 'frgdh')
    w = r.avec(mat='rouille', teinte='brut')
    w.tube([(3.03, 0.0, 0.41), (3.03, 0.31, 0.41), (3.03, 0.315, 0.23), (3.03, 0.0, 0.23)], 0.006, 4)
    return o


# --- 5. Le coin des porteurs --------------------------------------------------------------------------------------------------------------
def porteurs(d):
    """Pendus au mur au-dessus de la crue, dos à z = 0 : le gilet rembourré, la corde de taille, trois perches. L'origine au sol ; 1,1 m de large."""
    o = Objet('porteurs', d, 0.55)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.2)
    b.boite(-0.55, 0.55, 2.34, 2.44, 0, 0.03, 'fgdhb', pas=1)
    for x in (-0.28, 0.16, 0.40, 0.50):                      # des chevilles de bois
        b.avec(ton=0.66).tube([(x, 2.385, 0.02), (x, 2.41, 0.13)], [0.016, 0.013], 6, bouts=True)
    # le gilet : deux pans piqués et un dos, sans manches, ouvert devant ; épais aux épaules
    g = Rep(o, mat='toile', teinte='brun', usure=0.5, mousse=0.1, ton=0.40)
    ourlet = lambda y: 0.200 if y > 2.24 else 0.175 + 0.10 * ((2.24 - y) / 0.24 - 0.35) ** 2 if y > 2.02 else 0.235 + 0.035 * (2.02 - y) / 0.38      # l'épaule, l'emmanchure creusée, la hanche
    def pan(cote, dedans, zf, cle):
        """Un pan, du bord intérieur au bord extérieur ; cote -1 ou 1 ; dedans(y) : où il commence."""
        def f(s, t):
            y = 1.64 + 0.74 * t
            a, b = dedans(y), ourlet(y)
            x = a + (b - a) * s
            return -0.28 + cote * x, y - 0.11 * t ** 4 * max(0, x - 0.07) / 0.13 - 0.02 * (1 - t) * bruit(cle, round(s * 8)), zf + 0.05 * math.sin(math.pi * (0.12 + 0.80 * s)) ** 0.6 + 0.012 * math.cos(9.5 * math.pi * s)
        g.nappe(f if cote > 0 else (lambda s, t: f(1 - s, t)), 8, 10, 0.26, 0.74, dec=(bruit(cle), 0))
    for s in (-1, 1):
        g.avec(ton=0.16).nappe(lambda u, t, s=s: (-0.28 + s * ourlet(1.64 + 0.72 * t) * (u if s > 0 else 1 - u), 1.64 + 0.72 * t, 0.02), 2, 8, 0.26, 0.72)      # le dos, dans l'ombre du col
        pan(s, lambda y: 0.022 + 0.085 * max(0, (y - 2.06) / 0.32), 0.075, ('pan', s))
        bord = [(-0.28 + s * (ourlet(y) - 0.004), y, 0.075) for y in (2.27, 2.20, 2.12, 2.03, 1.90, 1.76, 1.645)]
        g.avec(ton=0.58).tube(bord, 0.017, 6)                # le passepoil rembourré de l'emmanchure et du côté
        g.avec(ton=0.58).tube([(-0.28 + s * x, y, 0.105) for x, y in ((0.105, 2.375), (0.062, 2.22), (0.026, 2.06), (0.022, 1.65))], 0.014, 6)
        g.avec(ton=0.54).tube([(-0.28 + s * x, y, 0.07) for x, y in ((0.085, 2.375), (0.15, 2.345), (0.205, 2.28))], [0.030, 0.042, 0.028], 8, bouts=True)      # l'épaule qui portait
    f = g.avec(teinte='charbon', ton=0.30)
    for y in (2.03, 1.88, 1.73):                             # les brides de toile
        f.tube([(-0.36, y, 0.125), (-0.28, y - 0.006, 0.140), (-0.20, y, 0.125)], 0.008, 5)
    # la corde de taille, lovée à sa cheville
    c = Rep(o, mat='ecorce', teinte=VIEILLE_CORDE, usure=0.5, mousse=0.1, ton=0.36)
    for k in range(5):
        c.tube([(0.16 + (0.085 + 0.012 * k) * math.sin(a), 2.18 - 0.022 * k + (0.21 + 0.014 * k) * math.cos(a), 0.045 + 0.016 * k + 0.01 * math.sin(2 * a + k)) for a in (TAU * i / 12 for i in range(13))], 0.014, 5)
    c.tube([(0.07, 2.12, 0.135), (0.16, 2.09, 0.150), (0.25, 2.12, 0.135)], 0.015, 5)
    # trois perches de porteur, debout, la tête prise entre deux chevilles et un lien
    q = Rep(o, mat='ecorce', teinte='bambou', usure=0.6, ton=0.40)
    for k, (x, h) in enumerate(((0.40, 1.72), (0.455, 1.80), (0.51, 1.66))):
        canne(q.avec(ton=0.34 + 0.08 * k), (x + 0.01, 2.52 - 0.03 * k - h * 0.72, 0.045), (x - 0.01, 2.60 - 0.04 * k, 0.055), 0.021, 6, 0.27)
    c.tube([(0.36, 2.30, 0.03), (0.38, 2.30, 0.085), (0.455, 2.30, 0.10), (0.535, 2.30, 0.085), (0.555, 2.30, 0.03)], 0.010, 4)
    return o


# --- 6. L'amarre tranchée --------------------------------------------------------------------------------------------------------------
def toron(r, pts, ray=0.030, effiloche=False):
    r.tube(pts, ray, 7, bouts=not effiloche)
    if effiloche:                                            # le bout coupé s'ouvre en brins
        a, b = V(pts[-1]), (V(pts[-1]) - V(pts[-2])).normalized()
        for k in range(5):
            w = V((bruit('br', k) - 0.5, bruit('bs', k) * 0.6 - 0.2, bruit('bt', k) - 0.5)) * 0.10
            r.tube([a - b * 0.02, a + b * 0.06 + w * 0.5, a + b * (0.10 + 0.05 * bruit('bu', k)) + w], [ray * 0.45, ray * 0.32, 0.004], 4)


def tours_de_borne(c, n, y0):
    for k in range(n):
        c.tube([((0.245 + 0.010 * k) * math.cos(a), y0 + 0.055 * k + 0.02 * math.sin(2 * a + k), (0.245 + 0.010 * k) * math.sin(a)) for a in (TAU * i / 12 for i in range(13))], 0.030, 6)


def amarre_tranchee(d):
    """Autour d'une borne, l'origine à son pied, l'eau vers -z : le cordage file sur la poutre du bord et s'arrête net à l'entaille."""
    o = Objet('amarre-tranchee', d, 0.6)
    c = Rep(o, mat='ecorce', teinte=VIEILLE_CORDE, usure=0.2, mousse=0.1, ton=0.64)
    tours_de_borne(c, 2, 0.47)
    toron(c, [(-0.20, 0.52, 0.16), (-0.42, 0.46, 0.05), (-0.85, 0.33, -0.10), (-1.16, 0.285, -0.17), (-1.33, 0.29, -0.20)], effiloche=True)
    b = Rep(o, mat='bois', teinte='pourri', usure=0.6, mousse=0.35, ton=0.42)
    x0, x1, H, w0, w1 = -2.75, -0.52, 0.25, -0.36, -0.10     # la poutre de garde, et ses trois coups de hache : deux à côté, un au bout de la corde
    coups = ((-1.92, 0.045, 0.05), (-1.66, 0.06, 0.06), (-1.40, 0.125, 0.085))
    bords = [x0] + [e for x, _, l in coups for e in (x - l, x + l)] + [x1]
    for a, e in zip(bords[::2], bords[1::2]):
        b.boite(a, e, 0, H, w0, w1, 'frh', pas=1)
    b.boite(x0, x1, 0, H, w0, w1, 'gd')
    clair = b.avec(teinte='sciage', usure=0.15, mousse=0.05, ton=0.66)
    for x, p, l in coups:
        fond = H - p
        b.boite(x - l, x + l, 0, fond, w0, w1, 'fr')
        for z, s in ((w1, 1), (w0, -1)):                     # de part et d'autre du V, le bout de la poutre
            for t in (((x - l, fond, z), (x, fond, z), (x - l, H, z)), ((x, fond, z), (x + l, fond, z), (x + l, H, z))):
                b.poly(t[::s])
        clair.poly([(x - l, H, w1), (x, fond, w1), (x, fond, w0), (x - l, H, w0)]); clair.poly([(x, fond, w1), (x + l, H, w1), (x + l, H, w0), (x, fond, w0)])
    for k in range(5):                                       # quelques éclats, là où la hache est tombée
        clair.place(-1.52 + 0.16 * k * (-1) ** k, 0.012, 0.06 + 0.07 * bruit('ec', k), ry=70 * k).boite(-0.05, 0.04, 0, 0.012, -0.014, 0.012, 'frgdh')
    f = b.avec(mat='rouille', teinte='brut')
    for x in (-2.55, -0.72):                                 # les étriers qui la tiennent au granit
        f.boite(x - 0.03, x + 0.03, 0, H + 0.012, w1, w1 + 0.012, 'fgdh'); f.boite(x - 0.03, x + 0.03, H, H + 0.012, w0 - 0.01, w1 + 0.012, 'fgdhr')
    return o


def amarre_denouee(d):
    """Un cordage défait sans hâte : encore un tour lâche autour de la borne, le bout libre au sol, entier, le reste lové, la boucle épissée posée à plat."""
    o = Objet('amarre-denouee', d, 0.6)
    c = Rep(o, mat='ecorce', teinte=VIEILLE_CORDE, usure=0.2, mousse=0.2, ton=0.54)
    pts = []
    for i in range(27):                                      # lové à plat, comme on range
        a, R = TAU * i / 11, 0.62 - 0.0125 * i
        pts.append((R * math.cos(a) - 0.12, 0.032 + 0.052 * (i // 11), 0.95 + R * 0.82 * math.sin(a)))
    tour = [(0.248 * math.cos(a), 0.41 + 0.068 * (a - 2.8) / TAU, 0.248 * math.sin(a)) for a in (2.8 + 1.5 * TAU * i / 18 for i in range(19))]
    toron(c, [(-0.80, 0.03, -0.10), (-0.74, 0.03, 0.10), (-0.56, 0.05, 0.25), (-0.38, 0.20, 0.26)] + tour + [(0.37, 0.30, 0.17), (0.47, 0.06, 0.40), (0.55, 0.032, 0.68)] + pts)
    ficelle(c, (-0.79, 0.03, -0.05), 0.034, VIEILLE_CORDE)   # la surliure du bout libre
    boucle = [(-0.78 + 0.17 * math.cos(a), 0.032, 0.55 + 0.24 * math.sin(a)) for a in (TAU * i / 12 for i in range(13))]
    toron(c, boucle); toron(c, [pts[8], (-0.80, 0.09, 0.86), (-0.78, 0.034, 0.76)])
    ficelle(c, (-0.78, 0.04, 0.79), 0.042, VIEILLE_CORDE)
    return o


# --- La place du marché (#85) : ceux qui écoutaient, les bols retournés, les clefs --------------------------------------------------------
def banc(nom, casse, paires):
    """Un banc de pierre, 1,7 m, une dalle sur deux blocs ; on s'y assoit face à +z. À son pied, des socques d'adulte prises dans la vase séchée, comme quittées assis."""
    def f(d):
        o = Objet(nom, d, 0.5)
        p = Rep(o, mat='dalle', mousse=0.45)
        for s in (-1, 1):
            p.avec(ton=0.42).place(0.58 * s, 0, 0, ry=3 * s).bloc(-0.13, 0.13, 0, 0.33, -0.17, 0.17, 0.018, 'frgd', pas=1)
        q = p.avec(ton=0.58).place(0, 0.33, 0, rz=0.6)
        if casse:                                            # la dalle a cédé au milieu : une moitié tient, l'autre a glissé à terre
            q.bloc(-0.86, -0.36, 0, 0.11, -0.21, 0.21, 0.018, pas=1)
            p.avec(ton=0.55).place(0.02, 0.10, 0, rz=16).bloc(-0.32, 0.80, 0, 0.11, -0.21, 0.21, 0.018, pas=1)
        else:
            q.bloc(-0.86, 0.86, 0, 0.11, -0.21, 0.21, 0.018, pas=1)
        v = Rep(o, mat='vase', usure=0.4, mousse=0.1, ton=0.36)
        n = 14
        bord = [(0.98 * math.cos(a) * (0.82 + 0.22 * bruit(nom, 'v', i)), 0.012, 0.44 - 0.36 * math.sin(a) * (0.78 + 0.3 * bruit(nom, 'w', i))) for i, a in enumerate(TAU * j / n for j in range(n))]
        v.poly(bord)
        for k, (x, z, a, teinte, deux) in enumerate(paires):  # à demi enfoncées, la pointe devant
            for s in (-1, 1) if deux else (1,):
                socque(Rep(o, mat='bois', teinte=teinte, usure=0.65, ton=0.42 + 0.12 * bruit(nom, k)).place(x + 0.062 * s, -0.002 - 0.012 * bruit(nom, k, s), z + 0.03 * (bruit(nom, k, s, 'z') - 0.5), ry=-90 + a + 5 * s, rx=4 * s), 0.25, s, True)
        for k in (-1, 0, 1):                                 # en trois : posé de biais, un seul bloc droit déborderait aux coins
            o.volume((1.72 / 3 * k, 0.22, 0), (1.72 / 3, 0.44, 0.42))
        return o
    return f


def bols(d):
    """Trois rangs de bols posés à l'envers devant la pompe, quatre cassés : on les a alignés un par un, de mains différentes."""
    o = Objet('bols-retournes', d, 0.35)
    for j in range(3):
        for i in range(10):
            x, z, R = -1.35 + 0.30 * i + 0.05 * (bruit('bx', i, j) - 0.5), -0.36 + 0.36 * j + 0.05 * (bruit('bz', i, j) - 0.5), 0.078 + 0.014 * bruit('br', i, j)
            c = Rep(o, mat='verre', teinte=('porcelaine', 'porcelaine', 'porcelaine', 'ivoire', 'ivoire', 'argile')[int(6 * bruit('bt', i, j))], usure=0.35, ton=0.55).place(x, 0, z, ry=360 * bruit('ba', i, j))
            if (i, j) in ((2, 0), (7, 1), (4, 2), (9, 2)):   # cassé : un tiers manque, le tesson est tombé à côté
                c.tour([(R, 0), (R * 0.86, R * 0.36), (R * 0.48, R * 0.80)], 7, 0.62); c.avec(ton=0.35).tour([(R * 0.44, R * 0.78), (R * 0.82, R * 0.36), (R * 0.95, 0)][::-1], 7, 0.62)
                c.place(-R * 1.25, 0.012, -R * 0.5, rz=80, ry=40).tour([(R, 0), (R * 0.86, R * 0.36), (R * 0.48, R * 0.80)], 3, 0.2)
                continue
            c.avec(teinte='verre-bleu' if bruit('bb', i, j) < 0.5 else c.teinte).tour([(R, 0), (R * 0.98, R * 0.14)], 10)
            c.tour([(R * 0.98, R * 0.14), (R * 0.85, R * 0.40), (R * 0.48, R * 0.82), (R * 0.45, R * 0.92), (R * 0.37, R * 0.92), (R * 0.34, R * 0.84), (0, R * 0.83)], 10)
    return o


def clefs(d):
    """Trois planches sombres clouées sur le tableau des avis et dessous, même origine que lui : à chaque clou, une clef de fer. Aucun clou vide, aucun nom."""
    o = Objet('clefs', d, 0.5)
    b = Rep(o, mat='bois', teinte='brun', usure=0.2, mousse=0.0, ton=0.30)      # sombres, pour que les clefs ressortent à l'ombre du mur
    for j, (y, z, x0, x1) in enumerate(((1.66, 0.078, -0.90, 0.84), (1.30, 0.078, -0.86, 0.90), (0.76, 0.01, -0.92, 0.88))):
        q = b.place(0, y, z, rz=(0.7, -0.9, 0.5)[j], ton=0.28 + 0.04 * j)
        q.boite(x0, x1, -0.095, 0.095, 0, 0.022, 'frgdhb', pas=1)
        n = 16
        for i in range(n):
            x, l = x0 + (x1 - x0) * (i + 0.5) / n + 0.025 * (bruit('kx', i, j) - 0.5), 0.095 + 0.05 * bruit('kl', i, j)
            f = q.avec(mat='tole', teinte=('ciment', 'ivoire', 'ciment', 'acier')[int(4 * bruit('kt', i, j))], usure=0.12, ton=0.80)
            f.barre((x, 0.066, 0.02), (x, 0.072, 0.062), 0.008)
            c = f.place(x, 0.064, 0.048, rz=9 * (bruit('kr', i, j) - 0.5), ry=30 * (bruit('ks', i, j) - 0.5))
            R = 0.019 + 0.005 * bruit('kR', i, j)
            c.tube([(R * math.sin(TAU * k / 7), -R + R * math.cos(TAU * k / 7), 0) for k in range(8)], 0.0045, 4)
            c.barre((0, -2 * R, 0), (0, -2 * R - l, 0), 0.0095); c.boite(0.002, 0.028, -2 * R - l, -2 * R - l + 0.026, -0.004, 0.004, 'frdhb')
    return o


OBJETS = {'pots-peinture': pots_minium, 'mailloches': mailloches, 'refuge-grue': refuge, 'file-attente': file_attente, 'porteurs': porteurs, 'amarre-tranchee': amarre_tranchee, 'amarre-denouee': amarre_denouee,
          'banc-ecoute': banc('banc-ecoute', False, ((-0.52, 0.44, 4, 'laque', True), (0.10, 0.50, -7, 'brun', True), (0.60, 0.40, 14, 'charbon', False))),
          'banc-casse': banc('banc-casse', True, ((-0.55, 0.46, -5, 'brun', True), (0.42, 0.56, 22, 'laque', False))), 'bols-retournes': bols, 'clefs': clefs}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
FICHES = [
    fiche('Pots de peinture', ['pots-peinture'], 'le quai', 'après', 'supposé', "La peinture antirouille des fers du quai. Les familles y ont trempé les chiffons de leurs malades, avant de passer en face : le tissu a raidi, il a tenu. Trois n'ont pas servi."),
    fiche('Mailloches au clou', ['mailloches'], 'la place du marché', 'après', 'supposé', "Chaque sonneur a eu la sienne. Quatre l'ont raccrochée ; il reste trois clous vides."),
    fiche('Refuge dans la grue', ['refuge-grue'], 'le quai', 'pendant', 'supposé', "La nuit de la crue, quelqu'un a hissé une porte là-haut et l'a ficelée aux bambous. Il a gardé une bassine pour la pluie, une couverture, et il a attendu."),
    fiche("File d'attente", ['file-attente'], 'le quai', 'pendant', 'supposé', "On faisait la queue pour avoir le droit de partir. Le soir, chacun laissait un objet lourd pour garder sa place, à côté de son trait. Les bombes sont tombées avant leur tour."),
    fiche('Coin des porteurs', ['porteurs'], 'le quai', 'avant', 'décrit', "Le gilet rembourré, la corde de taille et les perches de ceux qui déchargeaient les jonques. L'équipe rentrait le lendemain."),
    fiche('Amarres', ['amarre-denouee', 'amarre-tranchee'], 'le quai', 'pendant', 'supposé', "Les premiers bateaux ont été détachés calmement, le cordage rangé. Le dernier a été libéré à la hache : trois coups dans la poutre du bord."),
    fiche('Ceux qui écoutaient', ['banc-ecoute', 'banc-casse'], 'la place du marché', 'avant, pendant', 'supposé', "Des bancs de pierre tournés vers le haut-parleur. Le matin des bombes, on y attendait une consigne ; elle est venue trop tard. Les socques sont restées dans la vase."),
    fiche('Bols retournés', ['bols-retournes'], 'la place du marché', 'après', 'supposé', "Un bol pour chacun de ceux qui ont bu à la pompe. Les familles les ont posés à l'envers, en rangs, une fois l'eau partie."),
    fiche('Clefs', ['clefs'], 'la place du marché', 'après', 'supposé', "En partant en face, chacun a laissé la sienne au tableau des avis. Ils pensaient revenir."),
]
assert sorted(m for f in FICHES for m in f['modeles']) == sorted(OBJETS)
assert all(len(f['pourquoi']) <= 220 for f in FICHES), [(f['nom'], len(f['pourquoi'])) for f in FICHES if len(f['pourquoi']) > 220]
