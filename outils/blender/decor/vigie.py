# La vigie, la tourelle du sonneur (docs/EPOQUE.md, « L'atome ») : un trépied de bambou neuf fait en face, un pivot de laiton de l'armée, une
# braise (pile atomique, gourde de plomb et de laiton) dans son berceau, le fusil d'assaut du jeu sans crosse, un compteur, un claquoir.
# Rien ne luit, rien d'orange, aucun mot ni signe.
#
# Comme une arme : elle vise vers -z, y en haut. Quatre pièces, chacune autour de son pivot (PIECES) : le pied, posé au sol ; la fourche, qui
# fait le tour de y ; la tête, qui s'incline autour de x ; la lame du claquoir, qui bat autour de x. Fabrication : fabriquer_mobiles.py.
import math
from armes import ARMES, AXE_A, GRAIN, assaut_corps, piece
from kit import Objet, Rep, V, bruit
from objets_rue import canne, debout, latte

TAU = 2 * math.pi
PLATEAU, TOURILLON = 0.965, 1.25 - AXE_A + 0.05              # hauteurs du plateau et de l'axe d'inclinaison : la bouche est à 1,25 m
AVANCE = 0.20                                               # le fusil tourne autour de son milieu, pas de sa poignée
CHARNIERE = (0.125, 1.375, 0.03)
BOUCHE = (0, AXE_A - 0.05, -0.60 + AVANCE)                  # la sortie des balles, depuis l'axe d'inclinaison
# Dans le repère de l'objet, ou de la pièce qui la porte : la tête et la lame sont tenues par la fourche.
PIECES = {'tourelle-pied': dict(place=(0, 0, 0)), 'tourelle-fourche': dict(place=(0, PLATEAU, 0)),
          'tourelle-tete': dict(place=(0, TOURILLON, 0)), 'tourelle-claquoir': dict(place=CHARNIERE)}
PENCHE = dict(rx=8.5, rz=14.7)                                # abîmée, tout ce que porte le trépied penche de 17° vers la jambe rompue (JAMBES[1])
JAMBES = [math.radians(a) for a in (180, 300, 60)]          # une jambe devant (-z), deux derrière


def matieres(o):
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.12, mousse=0.0, ton=0.52)
    return b, b.avec(teinte='corde', usure=0.4, ton=0.46), b.avec(mat='acier', teinte='laiton', usure=0.35, ton=0.40), b.avec(mat='acier', teinte='charbon', ton=0.36), b.avec(mat='bois', teinte='sciage', ton=0.36)


def lien(c, centre, dir, ray, tours=4, fil=0.007):
    """Une ligature de chanvre : des tours serrés autour d'une perche de direction `dir`."""
    t = V(dir).normalized()
    u = t.cross(V((0, 1, 0)) if abs(t.y) < 0.9 else V((1, 0, 0))).normalized()
    w = t.cross(u)
    for k in range(tours):
        p = V(centre) + t * (k - (tours - 1) / 2) * fil * 1.8
        c.tube([p + u * (ray * math.cos(a)) + w * (ray * math.sin(a)) + t * 0.003 * math.sin(2 * a + k) for a in (TAU * i / 8 for i in range(9))], fil, 4)


def braise(r, casse=False):
    """La pile : le ventre de plomb gainé de laiton martelé, le col de verre jauni, le bouchon scellé, le cadran d'émail. Debout sur y = 0, 31 cm."""
    l, plomb, verre = r.avec(mat='acier', teinte='laiton', usure=0.3, ton=0.44), r.avec(mat='acier', teinte='charbon', usure=0.5, ton=0.62), r.avec(mat='verre', teinte='verre-jaune', usure=0.2, ton=0.46)
    plomb.tour([(0, 0.0), (0.070, 0.0), (0.074, 0.012)], 14)
    l.tour([(0.074, 0.012), (0.094, 0.045), (0.100, 0.085), (0.092, 0.125), (0.070, 0.152)], 14)
    for y, q in ((0.030, 0.088), (0.138, 0.084)):             # deux cercles rivés
        l.avec(ton=0.30).tour([(q, y - 0.007), (q + 0.005, y - 0.005), (q + 0.003, y + 0.006), (q - 0.006, y + 0.008)], 14)
    l.avec(ton=0.34).tour([(0.070, 0.152), (0.052, 0.166), (0.048, 0.176)], 14)
    verre.tour([(0.048, 0.176), (0.058, 0.198), (0.060, 0.222), (0.052, 0.246), (0.036, 0.258)], 12)
    plomb.tour([(0.036, 0.256), (0.042, 0.260), (0.042, 0.284), (0.034, 0.292), (0.016, 0.300), (0, 0.301)], 12)
    c = r.place(0, 0.088, 0.096, rx=90)                       # le cadran, vers l'arrière : c'est là que se tient le sonneur
    c.avec(mat='acier', teinte='laiton', ton=0.36).tour([(0.034, -0.004), (0.036, 0.004), (0.031, 0.008)], 14)
    c.avec(mat='tole', teinte='email', usure=0.15, ton=0.52).tour([(0.031, 0.006), (0, 0.006)], 14)
    noir = c.avec(mat='acier', teinte='charbon', ton=0.10)
    for k in range(7):
        a = math.radians(-120 + 40 * k)
        noir.place(0.024 * math.sin(a), 0.0066, -0.024 * math.cos(a), ry=-math.degrees(a)).boite(-0.0012, 0.0012, 0, 0.0006, -0.004, 0.004, 'h')
    noir.place(0, 0.0074, 0, ry=38).boite(-0.0014, 0.0014, 0, 0.0008, -0.022, 0.005, 'h')


def pied(nom, casse):
    o = Objet(nom, 0, 0.12)
    b, c, l, f, bois = matieres(o)
    haut, R = PLATEAU - 0.05, 0.44
    droit = lambda q: q.place(**PENCHE) if casse else q      # le repère de ce qui penche ; les bouts des jambes restent au sol
    glisse = droit(b).M @ V((0, haut, 0)) - V((0, haut, 0))
    for i, a in enumerate(JAMBES):
        sx, sz = math.sin(a), math.cos(a)
        h, s = droit(b).M @ V((0.055 * sx, haut, 0.055 * sz)), V((R * sx, 0.07, R * sz))
        if casse and i == 1:                                  # la jambe rompue au genou : elle plie en dehors, et tient par trois éclisses claires
            genou = h + (s - h) * 0.52 + V((sx, 0.10, sz)) * 0.17
            canne(b.avec(ton=0.51), h, genou, 0.033, 8, 0.24)
            canne(b.avec(ton=0.51), genou, s, 0.033, 8, 0.24)
            for e in (-1, 0, 1):
                q = (s - h).cross(V((0, 1, 0))).normalized() * 0.042 * e + V((sx, 0, sz)) * (0.045 if e == 0 else 0)
                latte(bois, genou + (h - genou) * 0.42 + q, genou + (s - genou) * 0.42 + q, 0.04, 0.016)
            for k in (-0.26, 0.26):
                lien(c, genou + ((h if k < 0 else s) - genou) * abs(k), (h if k < 0 else s) - genou, 0.060, 5)
        else:
            canne(b.avec(ton=0.46 + 0.05 * i), h, s, 0.033, 8, 0.24)
        f.tube([V((R * sx, 0.10, R * sz)), V(((R + 0.012) * sx, 0.05, (R + 0.012) * sz)), V(((R + 0.03) * sx, 0.0, (R + 0.03) * sz))], [0.040, 0.030, 0.004], 8, bouts=True)
        d = s - h
        lien(c, h + d * 0.09, d, 0.041, 5)
        if not (casse and i == 1):
            lien(c, h + d * 0.62, d, 0.040, 4)
    for i in range(3):                                        # les trois traverses, qui empêchent les jambes de s'ouvrir
        p = [V((0.62 * R * 0.98 * math.sin(a), 0.396, 0.62 * R * 0.98 * math.cos(a))) + glisse * 0.38 for a in (JAMBES[i], JAMBES[(i + 1) % 3])]
        if casse and i == 0:                                  # une a lâché : elle traîne au sol
            p[1] = V((p[1].x * 1.5, 0.03, p[1].z * 1.5))
        elif casse and i == 1:                                # une manque
            continue
        t = (p[1] - p[0]) * 0.07
        canne(b.avec(ton=0.58), p[0] - t, p[1] + t, 0.017, 6, 0.21)
    b, c, l, f, bois = [droit(q) for q in (b, c, l, f, bois)]
    # le berceau : un plateau de bois pendu au moyeu par trois cordes, et la braise calée dedans
    g = b.place(0, 0.505, 0, rz=16 if casse else 0)
    g.avec(mat='bois', teinte='brun', ton=0.36).tour([(0, 0), (0.105, 0), (0.112, 0.008), (0.112, 0.020), (0.100, 0.024), (0, 0.024)], 10)
    for a in JAMBES:
        x, z = 0.106 * math.sin(a + 1.05), 0.106 * math.cos(a + 1.05)
        g.avec(mat='bois', teinte='brun', ton=0.42).place(x * 0.98, 0.02, z * 0.98, ry=math.degrees(a + 1.05)).boite(-0.022, 0.022, 0, 0.10, -0.008, 0.008, 'frgdh', long='y')
        g.avec(mat='ecorce', teinte='corde', usure=0.4, ton=0.46).tube([(x, 0.012, z), (x * 1.06, 0.12, z * 1.06), (x * 0.50, haut - 0.505, z * 0.50)], 0.007, 5)
    braise(g.place(0, 0.024, 0))
    f.avec(teinte='cuivre', ton=0.42).tube([(0, 0.82, 0), (0.015, 0.87, 0.012), (0, 0.94, 0)], 0.006, 5)      # son fil, qui monte au pivot
    # le moyeu, et la couronne dentée où roule la fourche
    b.avec(mat='bois', teinte='noyer', ton=0.42).place(0, haut - 0.075, 0).tour([(0, 0), (0.060, 0), (0.082, 0.02), (0.082, 0.085), (0, 0.085)], 12)
    l.place(0, PLATEAU - 0.042, 0).tour([(0, 0), (0.128, 0), (0.132, 0.004), (0.132, 0.026), (0.112, 0.030), (0, 0.030)], 24)
    for k in range(32):
        l.avec(ton=0.52, usure=0.5).place(0, PLATEAU - 0.038, 0, ry=360 * k / 32).boite(-0.0065, 0.0065, 0, 0.020, 0.130, 0.142, 'fgdhb')
    o.volume((0, 0.75, 0), (1, 1.5, 1))
    return o


def fourche(d):
    """Le plateau tournant, ses deux joues de laiton, la petite machine que la braise fait tourner, et le mât du claquoir."""
    o = Objet('tourelle-fourche', 0, 0.12)
    b, c, l, f, bois = matieres(o)
    T = TOURILLON - PLATEAU
    l.tour([(0.116, -0.010), (0.116, 0.004), (0.108, 0.010), (0, 0.010)], 24)
    for s in (-1, 1):
        l.place(s * 0.058, 0, 0, ton=0.36).nappe(lambda u, v, s=s: (0.004 * s, 0.008 + v * T, s * (0.5 - u) * (0.120 - 0.072 * v)), 1, 3, 0.12, T)
        l.place(s * 0.058, 0, 0, ton=0.28).nappe(lambda u, v, s=s: (-0.004 * s, 0.008 + v * T, -s * (0.5 - u) * (0.120 - 0.072 * v)), 1, 3, 0.12, T)
        for e in (-1, 1):                                     # le chant des joues
            l.place(s * 0.058, 0, 0, ton=0.50).nappe(lambda u, v, s=s, e=e: (0.004 * (2 * u - 1) * e * -1, 0.008 + v * T, e * (0.060 - 0.036 * v)), 1, 3, 0.01, T)
        q = l.place(s * 0.054, T, 0, rz=-90 * s)
        q.avec(ton=0.44).tour([(0.026, 0.0), (0.026, 0.010), (0.022, 0.014), (0.012, 0.014), (0.012, 0.022), (0, 0.022)], 14)
        for z in (-0.040, 0.040):
            f.place(s * 0.064, 0.024, z, rz=-90 * s).tour([(0.007, 0), (0.007, 0.004), (0, 0.006)], 6)
    m = l.place(-0.098, 0.010, 0.030)                          # la machine, et son pignon sur la couronne
    m.avec(teinte='cuivre', ton=0.34).tour([(0.026, 0), (0.028, 0.004), (0.028, 0.070), (0.022, 0.080), (0, 0.082)], 14)
    for y in (0.012, 0.062):
        m.avec(ton=0.46).tour([(0.0275, y - 0.004), (0.031, y - 0.002), (0.031, y + 0.003), (0.0275, y + 0.005)], 14)
    # le mât de bambou, lié à une oreille du plateau
    x, _, z = CHARNIERE
    h = CHARNIERE[1] - PLATEAU
    l.boite(0.085, 0.140, 0.000, 0.012, z - 0.024, z + 0.024, 'fgdhbr')
    canne(b, (x, 0.012, z), (x, h - 0.012, z), 0.014, 7, 0.13)
    lien(c, (x, 0.050, z), (0, 1, 0), 0.019, 5, 0.005)
    # la moitié fixe du claquoir : une lame de bambou fendu, debout
    lame(b.place(x, h, z - 0.010), 1)
    lien(c, (x, h - 0.018, z), (0, 1, 0), 0.020, 4, 0.004)
    f.avec(teinte='cuivre', ton=0.42).tube([(0.02, 0.012, 0.085), (0.075, 0.020, 0.070), (x - 0.012, 0.06, z + 0.018), (x - 0.013, h - 0.05, z + 0.016)], 0.0035, 5)
    return o


def lame(r, s):
    """Une moitié de bambou fendu, 12 cm de haut, le creux d'un côté ; s : de quel côté est le dos."""
    dos = lambda u, v: (0.019 * math.cos(math.pi * u) * s, 0.120 * v, -0.013 * math.sin(math.pi * u) * s)
    r.avec(ton=0.60).nappe(dos, 5, 1, 0.06, 0.12)
    r.avec(ton=0.74).nappe(lambda u, v: (lambda p: (p[0] * 0.80, p[1], p[2] * 0.70))(dos(1 - u, v)), 5, 1, 0.05, 0.12)
    r.avec(ton=0.70).nappe(lambda u, v: (lambda p, k: (p[0] * k, 0.120, p[2] * (1 - (1 - k) * 1.5)))(dos(u, 1), 1 - 0.20 * v), 5, 1, 0.06, 0.004)


def claquoir(d):
    """La lame qui bat, autour de sa charnière."""
    o = Objet('tourelle-claquoir', 0, 0.12)
    b, c, l, f, bois = matieres(o)
    lame(b.place(0, 0, 0.012), -1)
    f.tube([(-0.020, 0.004, 0.004), (0.020, 0.004, 0.004)], 0.0028, 5, bouts=True)
    return o


def fusil(o, r):
    """Le fusil du jeu sans crosse ni chargeur ; le grain des matières resserré comme pour l'arme en main."""
    n = len(o.tris)
    assaut_corps(r, crosse=False)
    for nom in ('assaut-culasse', 'assaut-detente', 'assaut-selecteur'):
        piece(r, nom, ARMES['assaut']['pieces'][nom])
    o.tris[n:] = [(ch, pts, [(u * GRAIN, v * GRAIN) for u, v in uvs], *suite) for ch, pts, uvs, *suite in o.tris[n:]]


def tete_dans(o, r, casse, dresse=False):
    """La tête autour de l'axe d'inclinaison : le fusil, sa boîte à cartouches, le compteur couché le long du canon."""
    b, c, l, f, bois = [x.avec() for x in matieres(o)]
    for x in (b, c, l, f, bois):
        x.M = r.M
    fusil(o, r.avec(mat='acier', teinte='bleui', usure=0.3).place(0, -0.05, AVANCE))
    l.avec(ton=0.40).bloc(-0.024, 0.024, -0.034, 0.016, -0.030, 0.030, 0.003)                              # le collier, pris entre les joues
    for s in (-1, 1):
        l.place(s * 0.022, 0, 0, rz=-90 * s).tour([(0.010, 0), (0.010, 0.032), (0, 0.032)], 10)
    q = bois.place(0, -0.030, 0.062)                           # la boîte, sous le boîtier, à la place du chargeur
    q.bloc(-0.040, 0.040, -0.130, 0.0, -0.045, 0.080, 0.003, 'gdrb' if casse else 'fgdrb')
    q.avec(ton=0.26).boite(-0.037, 0.037, -0.006, -0.004, -0.042, 0.077, 'h')
    if casse:                                                 # une planche arrachée : le dedans, et les bouts de laiton des cartouches
        q.avec(ton=0.10).boite(-0.037, 0.037, -0.127, -0.004, -0.030, -0.028, 'r')
        debout(q, -0.040, 0.012, -0.130, -0.085, -0.044, 0.006, 0.02)
        for k in range(5):
            l.avec(ton=0.55).place(-0.024 + 0.012 * k, -0.075 - 0.012 * (k % 2), 0.030, rx=-90).tour([(0.005, 0), (0.005, 0.008), (0, 0.009)], 6)
    for y in (-0.030, -0.105):
        f.avec(ton=0.42).boite(-0.0415, 0.0415, y - 0.006, y + 0.006, -0.0465, 0.0815, 'gdr' if casse else 'fgdr')
    c.tube([(-0.030, 0.000, 0.142), (-0.034, 0.020, 0.150), (0.034, 0.020, 0.150), (0.030, 0.000, 0.142)], 0.006, 5)
    # le compteur : un tube de cuivre à bout de verre, bagué de laiton, au-dessus et à gauche du canon
    x, y = -0.044, 0.078
    au_tube = lambda q, h=0: q.place(x, y, 0.090, **(dict(rx=52, ry=28) if dresse else {})).place(0, 0, -h, rx=-90)   # dressé : sa patte avant a lâché
    k = au_tube(f.avec(teinte='cuivre', usure=0.3, ton=0.44))
    long = 0.40
    k.tour([(0, 0), (0.016, 0), (0.021, 0.006), (0.021, long)], 14)
    for h in (0.05, 0.20, 0.36):
        au_tube(l, h).avec(ton=0.42).tour([(0.021, -0.010), (0.025, -0.008), (0.025, 0.008), (0.021, 0.010)], 14)
    bout = au_tube(l, long)
    bout.avec(ton=0.48).tour([(0.021, -0.004), (0.025, 0.0), (0.025, 0.012), (0.019, 0.014)], 14)
    if casse:                                                 # le verre a sauté : deux éclats restent dans la bague
        bout.avec(mat='acier', teinte='charbon', ton=0.08).tour([(0.019, 0.006), (0, 0.006)], 12)
        for a in (0.6, 2.9):
            bout.avec(mat='verre', teinte='verre-jaune', ton=0.5).poly([(0.018 * math.cos(a), 0.012, 0.018 * math.sin(a)), (0.018 * math.cos(a + 0.7), 0.012, 0.018 * math.sin(a + 0.7)), (0.014 * math.cos(a + 0.3), 0.036, 0.014 * math.sin(a + 0.3))])
    else:
        bout.avec(mat='verre', teinte='verre-jaune', usure=0.15, ton=0.5).tour([(0.019, 0.012), (0.019, 0.040), (0.014, 0.052), (0, 0.057)], 12)
    for z in (0.05, -0.17):                                    # deux pattes de laiton le tiennent au fusil
        l.avec(ton=0.34).barre((x + 0.008, y - 0.016, z), (-0.008, 0.024, z), 0.014, 0.005)
    f.avec(teinte='cuivre', ton=0.42).tube([(x, y, 0.088), (x + 0.004, y - 0.004, 0.115), (-0.045, 0.030, 0.105), (-0.050, -0.010, 0.050)], 0.004, 5)


def tete(nom, casse):
    o = Objet(nom, 0, 0.12)
    tete_dans(o, Rep(o, mousse=0.0), casse, dresse=casse)
    return o


def detruite(d):
    """Un pied cassé, la tête au sol, le canon tordu ; la braise a roulé, scellée. On marche dessus."""
    o = Objet('tourelle-detruite', 0, 0.2)
    b, c, l, f, bois = matieres(o)
    n = len(o.tris)
    tete_dans(o, b.place(0.10, 0.075, -0.10, ry=28, rz=82), True)
    for k in range(n, len(o.tris)):                            # le canon plie au-delà du garde-main
        t = o.tris[k]
        pts = [V((p.x + 0.9 * max(0, -0.22 - p.z) ** 2 * 3, p.y, p.z)) for p in t[1]]
        o.tris[k] = (t[0], pts, *t[2:])
    q = l.place(-0.16, 0.045, 0.10, rx=12, rz=-9)
    q.tour([(0, 0), (0.128, 0), (0.132, 0.004), (0.132, 0.026), (0.112, 0.030), (0, 0.030)], 20)
    for s in (-1, 1):
        q.place(s * 0.058, 0.030, 0, rz=24 * s, ton=0.34).boite(-0.004, 0.004, 0, 0.16, -0.045, 0.045, 'frgdh', long='y')
    canne(b, (-0.42, 0.036, -0.30), (0.40, 0.040, -0.36), 0.033, 8, 0.24)
    canne(b.avec(ton=0.46), (-0.40, 0.036, 0.36), (0.36, 0.090, 0.18), 0.033, 8, 0.24)
    canne(b.avec(ton=0.50), (-0.46, 0.034, -0.12), (-0.18, 0.050, -0.02), 0.033, 8, 0.24)            # la jambe rompue, en deux
    canne(b.avec(ton=0.50), (0.06, 0.036, 0.42), (0.30, 0.034, 0.44), 0.033, 8, 0.24)
    canne(b.avec(ton=0.58), (0.10, 0.018, -0.46), (0.44, 0.020, -0.10), 0.017, 6, 0.21)
    canne(b.avec(ton=0.58), (-0.44, 0.018, 0.16), (-0.24, 0.100, 0.44), 0.017, 6, 0.21)
    for x, z in ((-0.30, -0.31), (0.12, -0.34), (-0.10, 0.29)):
        lien(c, (x, 0.050, z), (1, 0, -0.1), 0.041, 4)
    braise(b.place(0.30, 0.103, 0.10, rz=90, ry=-35))
    lame(b.place(0.05, 0.022, -0.30, rx=84, ry=50), 1)
    return o


OBJETS = {'tourelle-pied': lambda d: pied('tourelle-pied', False), 'tourelle-pied-abime': lambda d: pied('tourelle-pied-abime', True), 'tourelle-fourche': fourche,
          'tourelle-tete': lambda d: tete('tourelle-tete', False), 'tourelle-tete-abimee': lambda d: tete('tourelle-tete-abimee', True), 'tourelle-claquoir': claquoir, 'tourelle-detruite': detruite}
