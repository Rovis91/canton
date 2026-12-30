# Ce que l'atome fait encore marcher (docs/EPOQUE.md § 5, docs/HISTOIRE.md partie E, #81) : lampes à braise, leurs supports vides, le coffre de
# plomb du poste, l'horloge et la radio du marché couvert, les consignes d'alerte en dessins. Poses : quartier.py.
# Aucun mot, aucun trèfle, rien d'orange ni de vert. Une lampe n'éclaire que par le calcul de lumière (cuisson.py, `allumer`) ; GLOBES dit où.
import math
from kit import Objet, Rep, V, bruit
from objets import eclat
from objets_rue import latte

TAU = 2 * math.pi
GLOBES = {'lampe-braise': (0, 0, 0.21), 'balise': (0, 3.36, 0), 'lampe-posee': (0.05, 0.27, 0.02)}      # le milieu du verre, dans le repère du modèle


def metaux(r):
    """Fonte, laiton terni, fil de la cage."""
    return r.avec(mat='rouille', teinte='charbon', usure=0.55, ton=0.40), r.avec(mat='acier', teinte='laiton', usure=0.55, ton=0.30), r.avec(mat='acier', teinte='charbon', usure=0.5, ton=0.44)


def cage(f, ouverte=0.0):
    """Six fils et trois cercles autour du globe, d'axe y, l'attache en bas ; ouverte : les degrés dont elle a basculé sur sa charnière."""
    q = f.place(0, 0, -0.085, rx=-ouverte).place(0, 0, 0.085)
    prof = [(0.085, 0.0), (0.106, 0.05), (0.110, 0.10), (0.094, 0.155), (0.050, 0.195), (0.012, 0.205)]
    for k in range(6):
        a = TAU * k / 6
        q.tube([(x * math.cos(a), y, x * math.sin(a)) for x, y in prof], 0.0042, 4)
    for x, y in (prof[0], prof[2], prof[4]):
        q.tube([(x * math.cos(a), y, x * math.sin(a)) for a in (TAU * i / 14 for i in range(15))], 0.0042, 4)


def tete(r, allumee=True, ouverte=0.0):
    """La lampe debout sur y = 0 : la douille de laiton, le globe, la cage. Le milieu du verre est à 9,5 cm."""
    f, l, fil = metaux(r)
    l.tour([(0, -0.02), (0.05, -0.02), (0.088, -0.006), (0.090, 0.006), (0.062, 0.014), (0, 0.014)], 14)
    if allumee:
        r.avec(mat='verre', teinte='verre-jaune', usure=0.1, ton=0.62).tour([(0.046, 0.012), (0.070, 0.045), (0.082, 0.095), (0.070, 0.145), (0.036, 0.178), (0, 0.187)], 14)
        toile = r.avec(mat='toile', teinte='ciment', usure=0.3, ton=0.55)
        for k in range(3):                                   # la poussière et deux fils d'araignée
            a = 0.7 + 1.9 * k
            toile.tube([(0.10 * math.cos(a), 0.12, 0.10 * math.sin(a)), (0.15 * math.cos(a + 0.2), 0.04 - 0.02 * k, 0.15 * math.sin(a + 0.2)), (0.09 * math.cos(a + 0.5), -0.03, 0.09 * math.sin(a + 0.5))], 0.0016, 3)
    else:
        l.avec(ton=0.12).tour([(0.040, 0.015), (0, 0.010)], 10)     # la douille vide
    cage(fil, ouverte)


def socle(r, boulons=True):
    """La platine de fonte contre le mur (z = 0), et le bras coudé de laiton."""
    f, l, _ = metaux(r)
    f.bloc(-0.10, 0.10, -0.24, 0.06, 0.0, 0.035, 0.012, 'fhbgd')
    if boulons:
        for x in (-0.072, 0.072):
            for y in (-0.21, 0.03):
                f.avec(ton=0.30).place(x, y, 0.035, rx=90).tour([(0.014, 0), (0.014, 0.008), (0, 0.011)], 6)
    l.tube([(0, -0.16, 0.03), (0, -0.165, 0.12), (0, -0.155, 0.185), (0, -0.115, 0.21)], [0.020, 0.018, 0.018, 0.022], 9)


def lampe(d):
    """Applique : le milieu du verre à l'origine, à 21 cm du mur."""
    o = Objet('lampe-braise', d, 0.4)
    r = Rep(o, mousse=0.0)
    socle(r)
    tete(r.place(0, -0.095, 0.21))
    return o


def support(nom, arrache):
    """Le même socle sans sa lampe. arrache : la brique partie avec ; sinon l'armée l'a démonté proprement, il reste la cage ouverte et quatre trous."""
    def f(d):
        o = Objet(nom, d, 0.5)
        r = Rep(o, mousse=0.0)
        if arrache:                                          # le trou de la brique, son mortier clair, le socle qui pend de travers à un boulon
            b = r.avec(mat='brique', teinte='brut', usure=0.6)
            fond = b.avec(ton=0.12)
            tour = [((0.20 + 0.07 * bruit(nom, k)) * math.cos(a), -0.09 + (0.17 + 0.07 * bruit(nom, 'y', k)) * math.sin(a)) for k, a in enumerate(TAU * i / 13 for i in range(13))]
            fond.poly([(x, y, 0.004) for x, y in tour])
            for k in range(9):
                x, y = tour[(k * 3) % 13]
                eclat(b.place(x * 0.95, y * 0.95, 0.012, rz=40 * bruit(nom, 'r', k)), 0.10, 0.055, 0.03, (nom, k), 'brique')
            q = r.place(0.072, 0.03, 0.02, rz=-38).place(-0.072, -0.03, 0)
            socle(q, False)
            tete(q.place(0, -0.095, 0.21), False, 70)
        else:                                                # sur le poteau du poste
            bois = r.avec(mat='bois', teinte='brun', usure=0.6, mousse=0.2)
            bois.place(0, 0, -0.075).boite(-0.075, 0.075, 0, 3.05, -0.075, 0.075, 'frgdh', long='y')
            q = r.place(0, 2.80, 0)
            for x in (-0.05, 0.05):
                for y in (-0.21, 0.03):
                    q.avec(mat='bois', teinte='charbon', ton=0.06).place(x, y, 0.002, rx=90).tour([(0.012, 0), (0, 0.0005)], 7)
            q.avec(mat='bois', teinte='sciage', usure=0.5, ton=0.44).boite(-0.073, 0.073, -0.24, 0.06, 0.0005, 0.001, 'f')       # le bois resté clair sous la platine
            s = r.place(0.16, 0.0, 0.10, rx=-90, ry=30)      # la platine et la cage, laissées au pied
            socle(s, False)
            o.volume((0, 1.5, -0.075), (0.2, 3.0, 0.2))
        return o
    return f


def balise(d):
    """Le mât du bord de l'eau, 3,3 m, fer et bois, la même lampe en haut sous un petit chapeau de tôle."""
    o = Objet('balise', d, 0.55)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.35)
    f, l, _ = metaux(b)
    b.boite(-0.09, 0.09, 0, 3.10, -0.09, 0.09, 'frgd', long='y')
    for y in (0.25, 1.65, 2.95):
        f.boite(-0.10, 0.10, y - 0.03, y + 0.03, -0.10, 0.10, 'frgdhb')
    for a in (45, 165, 285):                                 # trois jambes de fer
        x, z = math.sin(math.radians(a)), math.cos(math.radians(a))
        f.barre((0.09 * x, 1.05, 0.09 * z), (0.42 * x, 0.0, 0.42 * z), 0.035)
    for k in range(6):                                       # les échelons du gardien
        s = 1 if k % 2 else -1
        f.barre((0.08 * s, 0.75 + 0.36 * k, 0), (0.21 * s, 0.75 + 0.36 * k, 0), 0.022)
    f.boite(-0.16, 0.16, 3.10, 3.14, -0.16, 0.16)
    l.place(0, 3.14, 0).tour([(0.10, 0), (0.055, 0.03), (0.05, 0.11)], 12)
    tete(b.avec(mousse=0.0).place(0, 3.265, 0))
    for k in range(3):
        a = TAU * k / 3 + 0.5
        f.barre((0.15 * math.cos(a), 3.13, 0.15 * math.sin(a)), (0.15 * math.cos(a), 3.52, 0.15 * math.sin(a)), 0.014)
    f.avec(mat='rouille', teinte='brut').place(0, 3.50, 0).tour([(0.21, 0), (0.205, 0.02), (0.05, 0.11), (0, 0.125)], 12)
    f.avec(ton=0.2).place(0, 3.50, 0).tour([(0, 0.10), (0.20, 0.004)], 12)
    o.volume((0, 1.75, 0), (0.6, 3.5, 0.6))
    return o


def posee(d):
    """Celle de l'auberge : descellée, un morceau de mur encore pris au socle, posée debout sur une pièce de toile."""
    o = Objet('lampe-posee', d, 0.4)
    r = Rep(o, mousse=0.0)
    b = r.avec(mat='brique', teinte='brut', usure=0.5)
    for j, (n, z) in enumerate(((3, 0.0), (2, 0.02))):       # cinq briques, leur mortier
        for i in range(n):
            b.place(-0.23 + 0.235 * i + 0.06 * j, 0.012 + 0.07 * j, z - 0.02, ry=4 * (bruit('lp', i, j) - 0.5), ton=0.40 + 0.2 * bruit('lt', i, j)).bloc(-0.112, 0.112, 0, 0.064, -0.055, 0.055, 0.008)
    r.avec(mat='enduit', teinte='ciment', ton=0.52).boite(-0.20, 0.15, 0.074, 0.084, -0.06, 0.05, 'fgdhr')
    f, l, _ = metaux(r)
    f.place(0.02, 0.150, -0.01).bloc(-0.10, 0.10, 0, 0.022, -0.075, 0.075, 0.008)
    tete(r.place(*(a - c for a, c in zip(GLOBES['lampe-posee'], (0, 0.095, 0)))))
    r.avec(mat='toile', teinte='bleui', usure=0.7, ton=0.5).nappe(lambda u, v: (-0.36 + 0.74 * u, 0.006 + 0.006 * math.sin(9 * u + 5 * v), 0.17 - 0.32 * v), 5, 3, 0.7, 0.35)
    return o


def coffre(d):
    """La caisse de plomb du poste, 1 × 0,55 m, le couvercle rabattu, quatre creux vides en forme de gourde."""
    o = Objet('coffre-plomb', d, 0.45)
    b = Rep(o, mat='bois', teinte='brun', usure=0.4, mousse=0.1, ton=0.40)
    pb = b.avec(mat='acier', teinte='charbon', usure=0.5, mousse=0.0, ton=0.66)
    f, l, _ = metaux(b)
    X, H, Z, e = 0.50, 0.44, 0.275, 0.045
    b.boite(-X, X, 0.03, H, Z - 0.02, Z, 'fgdhb'); b.boite(-X, X, 0.03, H, -Z, -Z + 0.02, 'rgdhb')
    for s in (-1, 1):
        x = sorted((s * X, s * (X - 0.02)))
        b.boite(x[0], x[1], 0.03, H, -Z, Z, 'frgdh')
        latte(b, (s * 0.38, 0.015, -Z), (s * 0.38, 0.015, Z), 0.07, 0.03)
        b.avec(mat='ecorce', teinte='corde', ton=0.42).tube(
            [(s * (X + 0.004), 0.30, -0.09), (s * (X + 0.05), 0.21, -0.05), (s * (X + 0.05), 0.21, 0.05), (s * (X + 0.004), 0.30, 0.09)], 0.011, 5)
    # la doublure : son rebord, puis une plaque percée de quatre creux
    pb.boite(-X + 0.02, X - 0.02, H - 0.012, H + 0.004, Z - 0.02 - e, Z - 0.02, 'frh'); pb.boite(-X + 0.02, X - 0.02, H - 0.012, H + 0.004, -Z + 0.02, -Z + 0.02 + e, 'frh')
    y = H - 0.05
    pb.rect((-X + 0.02, y, Z - 0.02), (X - 0.02, y, Z - 0.02), (-X + 0.02, y, -Z + 0.02), pas=0.3)
    for s in (-1, 1):
        x = sorted((s * (X - 0.02), s * (X - 0.02 - e)))
        pb.boite(x[0], x[1], H - 0.012, H + 0.004, -Z + 0.02, Z - 0.02, 'gdh')
    for k in range(4):                                       # couchées tête-bêche : le ventre, puis le col
        x, s = -0.325 + 0.215 * k, 1 if k % 2 else -1
        creux = pb.avec(ton=0.16)
        for z, ray in ((-0.075 * s, 0.092), (0.090 * s, 0.055)):
            c = creux.place(x, y + 0.001, z)
            c.poly([(ray * math.cos(-a), 0, ray * math.sin(-a)) for a in (TAU * i / 14 for i in range(14))])
            pb.avec(ton=0.80, usure=0.8).place(x, y, z).tour([(ray + 0.010, 0.0), (ray + 0.004, 0.008), (ray - 0.004, 0.0015)], 14)
    q = b.place(0, H, -Z, rx=-104)                           # le couvercle, tombé en arrière sur ses charnières
    q.boite(-X, X, 0.0, 0.03, 0, 2 * Z, 'frgdhb')
    q.avec(mat='acier', teinte='charbon', usure=0.5, mousse=0.0, ton=0.60).boite(-X + 0.04, X - 0.04, -0.014, 0.0, 0.04, 2 * Z - 0.04, 'frgdb')
    for x in (-0.3, 0.3):
        l.place(x, H, -Z).boite(-0.035, 0.035, -0.05, 0.006, -0.008, 0.004, 'frgdh')
    l.boite(-0.03, 0.03, H - 0.10, H - 0.02, Z, Z + 0.012, 'fgdhb')      # le moraillon, forcé
    o.volume((0, 0.24, -0.04), (1.0, 0.48, 0.65))
    return o


CADRAN = 0.27                                               # rayon ; les aiguilles sont dans mobiles.py, 3 cm devant le mur + leur épaisseur


def horloge(d):
    """L'heure de l'État : un cadran d'émail blanc à traits, son cercle de laiton. Le centre à l'origine, dos au mur. Les aiguilles bougent : elles sont à part."""
    o = Objet('horloge', d, 0.35)
    r = Rep(o, mousse=0.0).place(0, 0, 0, rx=90)             # tourné autour de y puis redressé : la face regarde +z
    f, l, _ = metaux(r)
    f.tour([(CADRAN + 0.02, 0.0), (CADRAN + 0.035, 0.03), (CADRAN + 0.03, 0.06)], 28)
    l.avec(ton=0.36).tour([(CADRAN + 0.03, 0.055), (CADRAN + 0.024, 0.074), (CADRAN + 0.004, 0.078), (CADRAN - 0.006, 0.060)], 28)
    r.avec(mat='tole', teinte='email', usure=0.22, ton=0.55).tour([(CADRAN, 0.055), (0, 0.055)], 28)
    n = r.avec(mat='tole', teinte='charbon', usure=0.15, ton=0.12)
    for k in range(60):
        gros = k % 5 == 0
        n.place(0, 0.0555, 0, ry=6 * k).boite(-0.008 if gros else -0.0022, 0.008 if gros else 0.0022, 0, 0.0008, -CADRAN + 0.018, -CADRAN + (0.066 if gros else 0.036), 'h')
    return o


def aiguille(nom, long, large):
    """Une aiguille autour de son axe, la pointe en haut, face à +z. Dessinée 30 cm derrière son origine (RECUL, mobiles.ts) : elle prend la lumière
    à cette origine, qui doit être dans la salle et non dans le mur, où celle de la rue se mêle."""
    def f(d):
        o = Objet(nom, 0, 0.2)
        r = Rep(o, mat='tole', teinte='charbon', ton=0.10, mousse=0.0).place(0, 0, -0.30)
        r.poly([(-large, -0.18 * long, 0.004), (large, -0.18 * long, 0.004), (large * 0.45, long, 0.004), (-large * 0.45, long, 0.004)])
        r.boite(-large, large, -0.18 * long, 0.02, 0.0, 0.0038, 'gdb')
        r.place(0, 0, 0, rx=90).tour([(large * 1.7, 0), (large * 1.7, 0.006), (0, 0.007)], 8)
        return o
    return f


AIGUILLES = {'horloge-heures': aiguille('horloge-heures', 0.145, 0.010), 'horloge-minutes': aiguille('horloge-minutes', 0.215, 0.0075), 'horloge-secondes': aiguille('horloge-secondes', 0.225, 0.003)}


def radio(d):
    """Le poste des consignes, sur sa console de fonte scellée au mur : coffret laqué, toile de jute, un bouton, un cadran sans rien d'écrit. Origine sous le coffret."""
    o = Objet('radio', d, 0.4)
    b = Rep(o, mat='bois', teinte='brun', usure=0.3, mousse=0.0, ton=0.34)
    f, l, _ = metaux(b)
    f.boite(-0.30, 0.30, -0.025, 0.0, 0.0, 0.30, 'fgdhb')
    for s in (-1, 1):                                        # les deux consoles, en équerre courbe
        f.boite(s * 0.20 - 0.018, s * 0.20 + 0.018, -0.30, -0.025, 0.0, 0.025, 'fgdb')
        f.tube([(s * 0.20, -0.28, 0.02), (s * 0.20, -0.20, 0.07), (s * 0.20, -0.09, 0.14), (s * 0.20, -0.03, 0.27)], 0.014, 6)
    b.bloc(-0.25, 0.25, 0.0, 0.32, 0.02, 0.25, 0.016, 'fgdhr')
    b.avec(ton=0.26).boite(-0.23, 0.23, 0.02, 0.30, 0.25, 0.256, 'gdhb')
    b.avec(mat='toile', teinte='corde', usure=0.35, ton=0.26).rect((-0.21, 0.05, 0.2525), (0.06, 0.05, 0.2525), (-0.21, 0.28, 0.2525), pas=0.2)
    for x in (-0.13, -0.02):                                 # deux barreaux devant la toile
        b.boite(x - 0.007, x + 0.007, 0.045, 0.285, 0.252, 0.262, 'fgd')
    for y0, y1 in ((0.035, 0.05), (0.28, 0.295)):
        b.boite(-0.225, 0.075, y0, y1, 0.25, 0.264, 'fgdhb')
    q = l.place(0.15, 0.20, 0.25, rx=90)
    q.tour([(0.062, 0), (0.060, 0.012), (0.050, 0.014)], 16)
    b.avec(mat='tole', teinte='email', usure=0.2, ton=0.50).place(0.15, 0.20, 0.25, rx=90).tour([(0.052, 0.008), (0, 0.008)], 16)
    noir = b.avec(mat='tole', teinte='charbon', ton=0.12)
    for k in range(9):
        noir.place(0.15, 0.20, 0.2585, rz=-100 + 25 * k).boite(-0.0014, 0.0014, 0.034, 0.045, 0, 0.0006, 'f')
    noir.place(0.15, 0.20, 0.260, rz=36).boite(-0.0018, 0.0018, -0.008, 0.040, 0, 0.0008, 'f')
    l.place(0.15, 0.085, 0.25, rx=90).tour([(0.026, 0), (0.026, 0.022), (0.022, 0.026), (0, 0.026)], 14)
    # le fil gainé, jusqu'à la petite braise scellée derrière sa plaque de laiton
    b.avec(mat='toile', teinte='brun', ton=0.4).tube([(0.24, 0.04, 0.06), (0.34, 0.03, 0.03), (0.37, -0.10, 0.015)], 0.006, 4)
    l.boite(0.31, 0.43, -0.26, -0.10, 0.0, 0.03, 'fgdhb')
    # le fil de fer qui descend du pavillon posé à sa gauche (quartier.py : 1,1 m à côté, 2,15 m plus haut), le long du mur
    b.avec(mat='tole', teinte='charbon', usure=0.3).tube([(0.95, 2.26, 0.03), (1.00, 2.20, 0.03), (0.98, 1.20, 0.034), (0.90, 0.45, 0.03), (0.55, 0.20, 0.05), (0.25, 0.22, 0.12)], 0.010, 4)
    b.avec(mat='verre', teinte='porcelaine', usure=0.4).place(0.98, 1.20, 0, rx=90).tour([(0.034, 0), (0.034, 0.02), (0.018, 0.032), (0.034, 0.046), (0, 0.062)], 8)
    for x in (0.325, 0.415):
        for y in (-0.245, -0.115):
            l.avec(ton=0.5).place(x, y, 0.03, rx=90).tour([(0.007, 0), (0, 0.004)], 6)
    return o


# --- Les consignes d'alerte : trois dessins peints sur bois, sans un mot. Aplats sombres sur fond passé, comme au pochoir. --------------------
def bonhomme(q, x, y, h, penche):
    """Une silhouette qui court, de h mètres."""
    p = q.place(x, y, 0, rz=-penche)
    p.poly([(0.10 * h * math.cos(a), 0.88 * h + 0.10 * h * math.sin(a), 0) for a in (TAU * i / 9 for i in range(9))])
    def trait(a, b, e):
        a, b = V((*a, 0)) * h, V((*b, 0)) * h
        n = (b - a).cross(V((0, 0, 1))).normalized() * e * h / 2
        p.poly([a + n, b + n, b - n, a - n])
    trait((0, 0.76), (0, 0.40), 0.20)
    for a, b, e in (((0, 0.42), (0.20, 0.24), 0.10), ((0.20, 0.26), (0.13, 0.02), 0.08), ((0, 0.42), (-0.14, 0.22), 0.10), ((-0.14, 0.24), (-0.34, 0.16), 0.08), ((0, 0.70), (0.22, 0.56), 0.07), ((0, 0.70), (-0.20, 0.54), 0.07)):
        trait(a, b, e)


def consignes(d):
    """Un panneau sur deux pieds, 1,5 × 2,2 m, adossé au mur : le ciel, la cloche, l'abri."""
    o = Objet('consignes-dessins', d, 0.55)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.2)
    for x in (-0.72, 0.72):
        b.boite(x - 0.045, x + 0.045, 0, 2.12, 0.0, 0.08, 'fgdh', long='y')
    b.boite(-0.80, 0.80, 2.12, 2.17, -0.02, 0.16)            # un chaperon contre la pluie
    fonds = ('ciment', 'ivoire', 'ciment')
    for k in range(3):
        y0 = 0.72 + 0.46 * k
        c = b.avec(mat='bois', teinte=fonds[k], usure=0.55, mousse=0.05, ton=0.50).place(0, y0, 0.082, rz=1.8 * d * (k == 0))
        c.boite(-0.68, 0.68, 0, 0.44, 0, 0.022, 'frgdhb')
        q = c.avec(mat='enduit', teinte='bleui', usure=0.5, ton=0.10).place(0, 0, 0.0245)
        if k == 2:                                           # le ciel : trois avions, un nuage
            for x, y, s in ((-0.36, 0.25, 1.0), (-0.12, 0.33, 0.8), (-0.10, 0.17, 0.8)):
                p = q.place(x, y, 0, rz=-12)
                p.poly([(-0.11 * s, -0.012 * s, 0), (0.10 * s, -0.012 * s, 0), (0.12 * s, 0, 0), (0.10 * s, 0.012 * s, 0), (-0.11 * s, 0.012 * s, 0)])
                p.poly([(-0.02 * s, -0.10 * s, 0.0002), (0.02 * s, -0.10 * s, 0.0002), (0.045 * s, 0, 0.0002), (0.02 * s, 0.10 * s, 0.0002), (-0.02 * s, 0.10 * s, 0.0002)])
            for x, y, t in ((0.30, 0.20, 0.10), (0.42, 0.24, 0.12), (0.54, 0.19, 0.08)):
                q.avec(teinte='ciment', ton=0.30).poly([(x + t * math.cos(a), y + 0.7 * t * math.sin(a), 0.0001 * x) for a in (TAU * i / 12 for i in range(12))])
        elif k == 1:                                         # la cloche qu'on frappe
            q.poly([(-0.10, 0.09, 0), (0.10, 0.09, 0), (0.078, 0.14, 0), (0.066, 0.27, 0), (0.035, 0.33, 0), (-0.035, 0.33, 0), (-0.066, 0.27, 0), (-0.078, 0.14, 0)])
            q.boite(-0.008, 0.008, 0.33, 0.42, 0, 0.0004, 'f'); q.boite(-0.20, 0.20, 0.395, 0.415, 0, 0.0006, 'f')
            for s in (-1, 1):
                for j in range(2):
                    q.place(s * (0.19 + 0.09 * j), 0.19, 0, rz=-14 * s).boite(-0.007, 0.007, -0.06 - 0.02 * j, 0.06 + 0.02 * j, 0, 0.0004, 'f')
            bonhomme(q, 0.46, 0.06, 0.30, -6)
        else:                                                # ils courent vers une porte sous la terre
            q.poly([(0.20, 0.04, 0), (0.66, 0.04, 0), (0.66, 0.24, 0), (0.52, 0.33, 0), (0.34, 0.33, 0), (0.20, 0.24, 0)])
            c.avec(mat='enduit', teinte='ivoire', ton=0.55).place(0, 0, 0.0250).poly([(0.34, 0.04, 0), (0.52, 0.04, 0), (0.52, 0.20, 0), (0.43, 0.25, 0), (0.34, 0.20, 0)])
            for j, h in enumerate((0.30, 0.20, 0.29)):
                bonhomme(q, -0.52 + 0.25 * j, 0.05, h, 12)
    o.volume((0, 1.1, 0.05), (1.6, 2.2, 0.2))
    return o


OBJETS = {'lampe-braise': lampe, 'support-arrache': support('support-arrache', True), 'support-poste': support('support-poste', False), 'balise': balise, 'lampe-posee': posee,
             'coffre-plomb': coffre, 'horloge': horloge, 'radio': radio, 'consignes-dessins': consignes}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
FICHES = [
    fiche('Lampe à braise', ['lampe-braise', 'lampe-posee'], "la halle aux poissons, l'entrepôt, l'auberge, le restaurant", 'avant, après', 'supposé',
          "L'État les a scellées là où une panne était interdite. Un peu d'atome dans du plomb : elles éclairent encore, pour personne. Des sonneurs en ont descellé deux à l'entrepôt : l'une est à l'auberge, l'autre au-dessus d'un établi ; le soldat de la halle a arraché la sienne au mur, pour sa dernière nuit."),
    fiche('Balise du canal', ['balise'], 'le quai', 'avant', 'supposé', "Elle montrait le bord aux bateaux, la nuit, là où aucun fil n'arrivait. Son verre est toujours allumé ; plus rien ne passe."),
    fiche('Support vide', ['support-poste', 'support-arrache'], "le quai, la halle aux poissons, l'entrepôt", 'pendant, après', 'supposé',
          "L'armée a démonté la sienne proprement en partant. Une famille en a arraché une pour se chauffer, un soldat une autre pour y voir, deux sonneurs le reste."),
    fiche('Coffre de plomb', ['coffre-plomb'], 'le quai', 'pendant', 'supposé', "Quatre creux en forme de gourde, vides : l'armée a sauvé ses braises avant les gens."),
    fiche('Horloge officielle', ['horloge'], 'le marché couvert', 'avant', 'supposé', "L'heure de l'État, la même pour tous. Elle avance encore ; en quarante ans, elle a pris du retard sur le soleil."),
    fiche('Poste des consignes', ['radio'], 'le marché couvert', 'avant', 'supposé', "Il reçoit la voix de l'État et l'envoie par un fil de fer aux haut-parleurs. Personne ne l'a éteint : une petite braise pour quatre pavillons, et plus personne ne parle dedans."),
    fiche("Consignes d'alerte", ['consignes-dessins'], 'la place du marché', 'pendant', 'supposé', "Le ciel, la cloche, l'abri : tout en dessins, pour ceux qui ne lisent pas. On avait tout prévu, sauf de prévenir à temps."),
]
assert all(len(f['pourquoi']) <= 240 for f in FICHES)
