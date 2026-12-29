# Ce que les soldats ont laissé dans leurs trois postes d'étage (#90, docs/HISTOIRE.md, « Les trois temps ») : des sacs sous une fenêtre, un lit de
# camp, et au ras de l'entrée une corde coupée net, là où une mine était tendue. Les caisses scellées sont à côté (mobiles.py). Ni mot, ni emblème.
import math
from kit import Objet, Rep, V, bruit
from objets import fiche
from objets_corps import ATTABLE, corps
from objets_maison import malle
from objets_rue import chiffon, coffre, coussin, latte, tas

TAU = 2 * math.pi


def sacs(d):
    """Sept sacs contre le mur, sous une fenêtre, 1,9 × 0,45 × 0,5 m : au milieu, le creux où l'on posait le fusil. On les longe, rien n'y arrête."""
    o = Objet('poste-sacs', d, 0.4)
    t = Rep(o, mat='toile', teinte='kaki', usure=0.25, mousse=0.15)
    for j, rang in enumerate(((-0.62, 0.0, 0.62), (-0.68, -0.05, 0.60), (-0.60, 0.66))):
        for k, x in enumerate(rang):
            n = lambda c: bruit('poste', j, k, c)
            coussin(t.place(x, 0.165 * j - 0.01, 0.22 + 0.03 * (n('z') - 0.5), ry=9 * (n('a') - 0.5), rz=4 * (n('r') - 0.5), ton=0.34 + 0.24 * n('t'), teinte='kaki' if n('c') < 0.7 else 'pourri'),
                    0.64, 0.20, 0.38, ('poste', j, k), 0.35 * (n('v') > 0.75), 8, 4)
    return o


def lit_de_camp(d):
    """Une toile kaki sur deux longerons et trois croisillons ; un croisillon a lâché, le bout touche terre. Tête en -x."""
    o = Objet('poste-lit', d, 0.45)
    b = Rep(o, mat='bois', teinte='brun', usure=0.5, ton=0.42)
    t = Rep(o, mat='toile', teinte='kaki', usure=0.35, mousse=0.1, ton=0.44)
    haut = lambda x: 0.42 - 0.34 * max(0, (x - 0.25) / 0.72) ** 1.3
    for s in (-1, 1):
        latte(b, (-0.97, 0.42, 0.31 * s), (0.22, 0.42, 0.31 * s), 0.05, 0.035)
        latte(b.avec(ton=0.36), (0.20, 0.42, 0.31 * s), (0.97, 0.05, 0.33 * s), 0.05, 0.035)
    for x in (-0.80, 0.02):
        for s in (-1, 1):
            latte(b.avec(ton=0.38), (x + 0.018 * s, 0.0, 0.30 * s), (x + 0.018 * s, 0.41, -0.30 * s), 0.045, 0.028)
    latte(b, (0.55, 0.02, -0.46), (0.98, 0.02, -0.38), 0.045, 0.028)                               # le croisillon cassé, à terre
    t.nappe(lambda s, v: (-0.95 + 1.86 * s, haut(-0.95 + 1.86 * s) + 0.02 - 0.075 * math.sin(math.pi * v) * (0.8 + 0.4 * bruit('lc', round(8 * s))), 0.31 - 0.62 * v), 10, 6, 1.9, 0.66)
    t.avec(teinte='charbon', ton=0.30).nappe(lambda s, v: (-0.93 + 0.40 * s, 0.40 + 0.10 * math.sin(math.pi * s) ** 0.6 * (0.8 + 0.3 * bruit('lo', round(6 * v))), 0.24 - 0.48 * v), 5, 6, 0.45, 0.5)   # la couverture roulée
    o.volume((-0.15, 0.24, 0), (1.6, 0.48, 0.66))
    return o


def corde_coupee(d):
    """Un bout de la corde de la mine, encore noué à son clou à 25 cm du sol ; le reste traîne vers +x, coupé net."""
    o = Objet('poste-corde', d, 0.3)
    c = Rep(o, mat='ecorce', teinte='pourri', usure=0.3, mousse=0.1, ton=0.46)
    c.avec(mat='rouille', teinte='charbon', ton=0.35).tube([(-0.01, 0.25, 0), (0.05, 0.26, 0)], 0.008, 5, bouts=True)
    for k in range(3):                                       # trois tours sur le clou
        c.place(0.016 + 0.011 * k, 0.255, 0).tube([(0, 0.016 * math.cos(a), 0.016 * math.sin(a)) for a in (2 * math.pi * i / 6 for i in range(7))], 0.0065, 4)
    c.tube([(0.03, 0.24, 0.01), (0.05, 0.12, 0.03), (0.10, 0.012, 0.05), (0.24, 0.010, 0.10), (0.36, 0.010, 0.04), (0.47, 0.010, 0.08), (0.58, 0.012, 0.05)], 0.0075, 5, bouts=True)
    for k in range(5):                                       # les brins qui s'ouvrent au bout
        a = 0.5 * (k - 2) / 2
        c.avec(ton=0.62).tube([(0.575, 0.012, 0.05), (0.575 + 0.05 * math.cos(a), 0.010 + 0.008 * (k % 2), 0.05 + 0.05 * math.sin(a))], 0.0025, 3)
    return o


# --- L'avant-poste de l'auberge (#90) : la pièce à l'étage que les soldats ont tenue en dernier, face au mur manquant --------------------------
def insere(o, f, d, M):
    """Un modèle déjà dessiné, posé dans un autre par la matrice M. Ses volumes restent à dire."""
    s = f(d)
    o.tris += [(t[0] + o.chartes, [M @ p for p in t[1]], *t[2:]) for t in s.tris]
    o.chartes += s.chartes


def pose(x=0, y=0, z=0, rx=0, ry=0, rz=0):
    return Rep(Objet('m', 0)).place(x, y, z, rx, ry, rz).M


def caisse_kaki(r, L, H, P, ouverte):
    """Une caisse de l'armée, vide : planches kaki, tasseaux d'angle, poignées de corde ; le couvercle rabattu derrière, ou parti."""
    b = r.avec(mat='bois', teinte='kaki', usure=0.55)
    coffre(b, L, H, P, 0.022)
    b.avec(ton=r.ton - 0.14).boite(-L / 2 + 0.023, L / 2 - 0.023, 0.021, 0.024, -P / 2 + 0.023, P / 2 - 0.023, 'h')
    for s in (-1, 1):
        for t in (-1, 1):
            b.avec(ton=r.ton - 0.08).boite(*sorted((s * L / 2, s * (L / 2 - 0.06))), 0, H, *sorted((t * P / 2, t * (P / 2 + 0.018))), 'frgdh', long='y')
        r.avec(mat='ecorce', teinte='pourri', ton=0.42).tube([(s * (L / 2 + 0.004), H * 0.7, -0.09), (s * (L / 2 + 0.030), H * 0.5, -0.05), (s * (L / 2 + 0.030), H * 0.5, 0.05), (s * (L / 2 + 0.004), H * 0.7, 0.09)], 0.009, 4)
    if ouverte:
        c = b.place(0, H, -P / 2 - 0.02, rx=-108)
        c.boite(-L / 2, L / 2, 0, 0.022, 0, P, 'frgdhb')
        for x in (-L * 0.32, L * 0.32):
            c.avec(ton=r.ton - 0.08).boite(x - 0.03, x + 0.03, 0.022, 0.042, 0.02, P - 0.02, 'frgdh', long='w')


def casque(r):                                              # la tôle et l'acier de ce poste : à peine usés, sinon la rouille du jeu couvre le kaki et on ne les reconnaît plus
    """Un casque d'acier à large bord, peint en kaki, sa jugulaire dessous. Le bas de la coiffe est à y = 0."""
    c = r.avec(mat='tole', teinte='kaki', usure=0.06, mousse=0.0, ton=0.30)
    c.tour([(0.150, -0.028), (0.128, -0.004), (0.122, 0.030), (0.108, 0.075), (0.074, 0.112), (0.032, 0.126), (0, 0.128)], 16)
    c.avec(ton=0.12).tour([(0, 0.108), (0.066, 0.094), (0.100, 0.060), (0.116, 0.010), (0.150, -0.029)], 16)
    c.avec(mat='toile', teinte='cuir', ton=0.3).tube([(-0.118, 0.0, 0.0), (-0.100, -0.075, 0.020), (0, -0.130, 0.040), (0.100, -0.075, 0.020), (0.118, 0.0, 0.0)], 0.006, 4)


def decoupe(r, pts, e):
    """Une planche d'épaisseur e, découpée dans le plan (y, z) : pts, convexe."""
    n = len(pts)
    if sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n)) < 0:
        pts = pts[::-1]
    r.poly([(e / 2, y, z) for y, z in pts]); r.poly([(-e / 2, y, z) for y, z in pts[::-1]])
    for i in range(n):
        (a, b), (c, d) = pts[i], pts[(i + 1) % n]
        r.poly([(-e / 2, a, b), (-e / 2, c, d), (e / 2, c, d), (e / 2, a, b)])


def fusil(r, sale=0, casse=None):
    """Un fusil de troupe, debout sur sa crosse, canon en l'air, le dos vers -z : 1,24 m. Rouillé, la culasse ôtée : il ne tirera plus. `casse` : « crosse » (elle manque, le bois a éclaté) ou « canon » (plié)."""
    b = r.avec(mat='bois', teinte='brun', usure=0.4, mousse=0.0, ton=0.36 + 0.10 * sale)
    a = r.avec(mat='rouille', teinte='brut', usure=0.6, mousse=0.0, ton=0.34 + 0.12 * sale)
    if casse == 'crosse':
        for x, y in ((-0.012, 0.30), (0.004, 0.24), (0.014, 0.33)):
            b.avec(ton=0.7).tube([(x, 0.43, 0.004), (x * 1.4, y, 0.010)], [0.013, 0.002], 4)
    else:
        decoupe(b, [(0, -0.055), (0, 0.070), (0.27, 0.040), (0.30, -0.020)], 0.042)
        decoupe(b, [(0.27, 0.040), (0.30, -0.020), (0.42, -0.022), (0.42, 0.026)], 0.036)
        a.boite(-0.022, 0.022, -0.008, 0, -0.056, 0.071)
    decoupe(b, [(0.42, -0.022), (0.42, 0.030), (0.98, 0.018), (0.98, -0.020)], 0.040)
    a.boite(-0.017, 0.017, 0.42, 0.62, -0.034, -0.020, 'frgdhb')
    a.tube([(0, 0.60, -0.022), (0, 1.02, -0.020), (0.03, 1.10, 0.03), (0.07, 1.13, 0.17)] if casse == 'canon' else [(0, 0.60, -0.022), (0, 1.24, -0.018)], 0.0125, 8, bouts=True)
    a.tube([(0, 0.40, 0.024), (0, 0.42, 0.068), (0, 0.50, 0.066), (0, 0.52, 0.026)], 0.005, 4)
    decoupe(a, [(0.52, 0.026), (0.52, 0.085), (0.62, 0.075), (0.62, 0.024)], 0.030)      # le magasin
    for y in (0.72, 0.95):
        a.boite(-0.023, 0.023, y, y + 0.022, -0.033, 0.027, 'frgdhb')
    if casse:
        return
    a.boite(-0.003, 0.003, 1.20, 1.23, -0.050, -0.030, 'frgdhb')
    r.avec(mat='toile', teinte='kaki', usure=0.4, mousse=0.0, ton=0.42).tube([(0, 0.06, 0.066), (0.012, 0.32, 0.118), (0.010, 0.60, 0.120), (0, 0.95, 0.030)], [0.010, 0.013, 0.013, 0.009], 4)      # la bretelle


def ratelier(d):
    """Le râtelier de la garde : huit fusils rouillés dans leurs encoches, deux cassés, une chaîne et son cadenas en travers, quatre casques sur la tablette du haut. 2,2 × 1,75 m."""
    o = Objet('poste-ratelier', d, 0.45)
    r = Rep(o, mousse=0.0)
    b = r.avec(mat='bois', teinte='kaki', usure=0.5, ton=0.48)
    for x in (-1.06, 1.06):
        b.boite(x - 0.035, x + 0.035, 0, 1.50, -0.16, -0.10, 'frgdh', long='y'); b.boite(x - 0.04, x + 0.04, 0, 0.06, -0.30, 0.34, 'frgdh', long='w')
        latte(b, (x, 0.05, 0.30), (x, 0.80, -0.10), 0.05, 0.035)
    b.boite(-1.10, 1.10, 0.06, 0.09, -0.12, 0.26, 'frgdh'); b.avec(ton=0.40).boite(-1.10, 1.10, 0.09, 0.16, 0.24, 0.26, 'frgdh')
    b.avec(ton=0.42).boite(-1.10, 1.10, 0.96, 1.05, -0.10, -0.075, 'frgdhb'); b.boite(-1.12, 1.12, 1.50, 1.53, -0.24, 0.10, 'frgdhb')
    for k in range(10):
        b.avec(ton=0.52).boite(-1.045 + 0.232 * k - 0.030, -1.045 + 0.232 * k + 0.030, 0.965, 1.045, -0.075, 0.035, 'fgdhb')
    for k in range(9):
        if k != 5:
            fusil(r.place(-0.929 + 0.232 * k, 0.092, 0.13, rx=-9 - 2 * bruit('fu', k), ry=14 * (bruit('ft', k) - 0.5), rz=3 * (bruit('fr', k) - 0.5)), bruit('fs', k), {2: 'crosse', 6: 'canon'}.get(k))
    f = r.avec(mat='acier', teinte='charbon', usure=0.06, ton=0.16)      # la chaîne, d'un montant à l'autre, devant les fusils
    for k in range(47):
        g = k / 46
        f.place(-1.06 + 2.12 * g, 0.74 - 0.10 * math.sin(math.pi * g), -0.09 + 0.25 * min(1, 9 * g, 9 - 9 * g), rx=90 * (k % 2)).tube([(0.034 * math.cos(TAU * i / 8), 0.024 * math.sin(TAU * i / 8), 0) for i in range(9)], 0.010, 5)
    f.place(0.26, 0.545, 0.165).bloc(-0.035, 0.035, 0, 0.065, -0.014, 0.014, 0.004)
    for x, a in ((-0.80, 10), (-0.36, -30), (0.12, 25), (0.74, -8)):
        casque(r.place(x, 1.560, -0.07, ry=a))
    o.volume((0, 0.76, 0.02), (2.2, 1.52, 0.60))
    return o


def muret(d):
    """Un muret de sacs de sable en travers d'une porte : quatre rangs, un casque et une boîte à bande vide oubliés dessus. 2,5 × 0,9 m."""
    o = Objet('poste-muret', d, 0.4)
    t = Rep(o, mat='toile', teinte='kaki', usure=0.3, mousse=0.08)
    for j in range(5):
        for k in range(5 - (j % 2)):
            if j == 4 and k in (0, 3):
                continue
            n = lambda c: bruit('mu', j, k, c)
            coussin(t.place(-0.98 + 0.49 * (k + 0.5 * (j % 2)), 0.158 * j - 0.01, 0.05 * (n('z') - 0.5), ry=10 * (n('a') - 0.5), rz=4 * (n('r') - 0.5), ton=0.40 + 0.22 * n('t'), teinte='kaki' if n('c') < 0.65 else 'corde'),
                    0.56, 0.195, 0.42, ('mu', j, k), 0.3 * (n('v') > 0.8), 8, 4)
    r = Rep(o, mousse=0.0)
    casque(r.place(-0.52, 0.83, 0.02, ry=25)); caisse_kaki(r.place(0.98, 0.0, 0.42, ry=12, ton=0.42), 0.50, 0.30, 0.34, True)
    o.volume((0, 0.40, 0), (2.4, 0.8, 0.44))
    return o


def obus(r, h=0.44, e=0.050):
    """Un obus debout : la douille de laiton, l'ogive kaki, un anneau clair."""
    r.avec(mat='tole', teinte='laiton', usure=0.06, mousse=0.0, ton=0.50).tour([(e * 1.08, 0), (e * 1.08, 0.012), (e, 0.018), (e, h * 0.62)], 12)
    k = r.avec(mat='tole', teinte='kaki', usure=0.06, mousse=0.0, ton=0.34)
    k.avec(teinte='cuivre', ton=0.5).tour([(e, h * 0.62), (e * 1.02, h * 0.63), (e * 1.02, h * 0.66)], 12)
    k.tour([(e * 0.98, h * 0.66), (e * 0.92, h * 0.78), (e * 0.62, h * 0.92), (e * 0.30, h * 0.985), (0, h)], 12)


def munitions(d):
    """Les munitions : cinq longues caisses kaki empilées, celle du dessus ouverte sur ses obus rangés debout ; trois obus et une bande de cartouches à
    côté. Du calibre d'une pièce qu'ils n'avaient plus : personne ne les a emportés. 2,0 × 1,25 × 1,1 m."""
    o = Objet('poste-munitions', d, 0.45)
    r = Rep(o, mousse=0.0, ton=0.44)
    for x, y, z, a, k in ((-0.42, 0, -0.10, 2, 0), (0.56, 0, -0.08, -3, 1), (-0.36, 0.40, -0.12, -2, 2), (0.60, 0.40, -0.10, 4, 3)):
        q = r.place(x, y, z, ry=a, ton=0.36 + 0.14 * bruit('cm', k))
        caisse_kaki(q, 0.92, 0.36, 0.52, False)
        w = q.avec(mat='bois', teinte='kaki', usure=0.4)
        w.boite(-0.47, 0.47, 0.36, 0.392, -0.27, 0.27, 'frgdhb')
        for s in (-0.30, 0.30):                              # deux cerclages, trois traits blancs au pochoir
            w.avec(mat='tole', usure=0.06, teinte='charbon', ton=0.3).boite(s - 0.02, s + 0.02, 0, 0.395, -0.274, 0.274, 'frh')
        for j in range(3):
            q.avec(mat='tole', teinte='ivoire', usure=0.06, ton=0.72).boite(-0.09 + 0.07 * j, -0.05 + 0.07 * j, 0.09, 0.27, 0.2605, 0.2615, 'f')
    q = r.place(-0.30, 0.795, -0.10, ry=5, ton=0.48)
    caisse_kaki(q, 0.92, 0.26, 0.50, True)
    for i in range(7):
        for j in range(3):
            if (i, j) not in ((6, 2), (5, 2), (6, 1)):
                obus(q.place(-0.37 + 0.122 * i, 0.024, -0.155 + 0.155 * j))
    for x, z, a in ((1.12, 0.40, 0), (0.98, 0.52, 40), (1.20, 0.60, 20)):
        obus(r.place(x, 0, z, ry=a), 0.58, 0.066)
    l = r.avec(mat='tole', teinte='laiton', usure=0.06, ton=0.52)
    for k in range(26):                                      # la bande de cartouches, tirée d'une boîte de fer
        s = k / 25
        l.place(0.62 - 0.03 * math.sin(5 * s), 0.985 - 0.20 * max(0, s * 4 - 1) * (s < 0.5) - 0.20 * (s >= 0.5) - 0.62 * max(0, s - 0.5) * 1.5, -0.06 + min(1, s * 4) * 0.28 + 0.01 * math.sin(9 * s), rz=90).tour([(0.010, -0.045), (0.010, 0.015), (0.006, 0.022), (0.005, 0.045), (0, 0.050)], 6)
    f = r.place(0.62, 0.795, -0.16, ry=-8).avec(mat='tole', teinte='kaki', usure=0.06, ton=0.30)
    f.bloc(-0.15, 0.15, 0, 0.19, -0.075, 0.075, 0.006, 'frgdh'); f.place(0, 0.19, -0.075, rx=-105).boite(-0.15, 0.15, 0, 0.008, 0, 0.15)
    o.volume((0.06, 0.40, -0.10), (2.0, 0.80, 0.60)); o.volume((-0.30, 0.95, -0.10), (0.96, 0.32, 0.56))
    return o


def mitrailleuse(r):
    """La mitrailleuse lourde sur son trépied : manchon d'eau, bouclier, poignées, boîte à bande. Le canon est crevé et pend. Le tir vers +z, l'axe à 0,98 m."""
    a = r.avec(mat='tole', teinte='charbon', usure=0.06, mousse=0.0, ton=0.34)
    k = a.avec(teinte='kaki', ton=0.32)
    for x, z in ((-0.46, 0.44), (0.46, 0.44), (0.0, -0.74)):
        k.tube([(x * 0.10, 0.80, z * 0.10), (x, 0.03, z)], [0.034, 0.024], 8, bouts=True); k.place(x, 0, z).tour([(0.075, 0), (0.070, 0.025), (0.02, 0.045)], 9)
    k.place(0, 0.76, 0).tour([(0.085, 0), (0.095, 0.05), (0.060, 0.09), (0.045, 0.14)], 12)
    q = a.place(0, 0.98, 0, rx=5)
    q.bloc(-0.062, 0.062, -0.085, 0.085, -0.34, 0.14, 0.008); q.avec(ton=0.44).bloc(-0.066, 0.066, 0.085, 0.105, -0.30, 0.08, 0.004)
    for s in (-1, 1):                                        # les deux poignées, à l'arrière
        q.tube([(0.050 * s, 0.06, -0.34), (0.055 * s, 0.06, -0.42), (0.055 * s, -0.07, -0.42), (0.050 * s, -0.07, -0.34)], 0.010, 5)
        q.avec(mat='bois', teinte='brun', ton=0.4).tube([(0.055 * s, 0.045, -0.421), (0.055 * s, -0.055, -0.421)], 0.019, 7, bouts=True)
    m = a.avec(ton=0.22).place(0, 0.98, 0, rx=5)                            # le manchon, ses anneaux, puis le canon crevé
    m.place(0, 0.01, 0.14, rx=90).tour([(0.03, 0), (0.068, 0.012), (0.068, 0.66), (0.052, 0.70), (0.020, 0.705)], 14)
    for i in range(6):
        m.avec(ton=0.50).place(0, 0.01, 0.20 + 0.105 * i, rx=90).tour([(0.067, 0), (0.077, 0.006), (0.077, 0.022), (0.067, 0.028)], 14)
    q.tube([(0, 0.01, 0.84), (0, 0.00, 0.93), (0.01, -0.045, 1.03)], 0.021, 8)
    for i in range(5):                                       # les pétales de l'éclatement
        g = TAU * i / 5
        c = V((0.01, -0.045, 1.03))
        p = [c + V((0.020 * math.cos(g + e), 0.020 * math.sin(g + e), 0)) for e in (-0.55, 0.55)] + [c + V((0.075 * math.cos(g), 0.075 * math.sin(g), 0.060))]
        q.poly(p); q.poly(p[::-1])
    b = k.avec(ton=0.40)                                     # le bouclier, en deux tôles autour du manchon, percé de balles
    for s in (-1, 1):
        x0, x1 = sorted((0.10 * s, 0.30 * s))
        b.place(0, 0.98, 0.20, rx=-8).bloc(x0, x1, -0.30, 0.17, 0, 0.012, 0.004)
    b.place(0, 0.98, 0.20, rx=-8).bloc(-0.10, 0.10, 0.10, 0.17, 0, 0.012, 0.004); b.place(0, 0.98, 0.20, rx=-8).bloc(-0.10, 0.10, -0.30, -0.12, 0, 0.012, 0.004)
    for x, y in ((0.24, 0.09), (-0.23, -0.05), (0.17, -0.20)):
        for rx, z in ((0, 0.0125), (180, -0.0005)):
            b.avec(teinte='charbon', ton=0.0).place(0, 0.98, 0.20, rx=-8).place(x, y, z, rx=90 if rx == 0 else -90).tour([(0.018, 0), (0, 0.0008)], 8)
    k.place(0.20, 0.86, -0.06).bloc(-0.09, 0.09, 0, 0.17, -0.14, 0.14, 0.006)      # la boîte à bande, et ce qui en sort
    l = r.avec(mat='tole', teinte='laiton', usure=0.06, mousse=0.0, ton=0.52)
    for i in range(6):
        l.place(0.20 - 0.028 * i, 1.045 + 0.018 * math.sin(math.pi * i / 5), -0.10, rx=90).tour([(0.010, 0), (0.010, 0.06), (0.006, 0.067), (0.005, 0.09), (0, 0.095)], 6)


def garde(d):
    """Le poste de garde, tourné vers les deux portes : un demi-cercle de sacs de sable haut de 80 cm, la mitrailleuse lourde au canon crevé, et derrière elle
    son servant, mort à sa pièce, le casque encore sur la tête. 2,9 × 2,4 m, ce qu'elle visait vers +z."""
    o = Objet('poste-garde', d, 0.4)
    t = Rep(o, mat='toile', teinte='kaki', usure=0.3, mousse=0.08)
    R = 1.26
    for j in range(5):
        for k in range(8 - (j % 2)):
            a = math.radians(-76 + (k + 0.5 * (j % 2)) * 21.7)
            if j == 4 and k in (3, 4):                       # l'embrasure
                continue
            n = lambda c: bruit('ga', j, k, c)
            coussin(t.place(R * math.sin(a), 0.158 * j - 0.01, R * math.cos(a) - 0.30, ry=math.degrees(a) + 8 * (n('a') - 0.5), rz=4 * (n('r') - 0.5), ton=0.40 + 0.22 * n('t'), teinte='kaki' if n('c') < 0.6 else 'corde' if n('c') < 0.8 else 'pourri'),
                    0.56, 0.195, 0.36, ('ga', j, k), 0.3 * (n('v') > 0.8), 8, 4)
    r = Rep(o, mousse=0.0)
    mitrailleuse(r.place(0, 0, 0.08))
    corps(o, dict(bassin=(-0.30, 0.13, -0.62), cou=(-0.20, 0.60, -0.40), tete=(14, 40, 14),
                  g=[(-0.36, 0.56, -0.42), (-0.50, 0.38, -0.24), (-0.36, 0.22, -0.02), (-0.39, 0.12, -0.60), (-0.62, 0.34, -0.36), (-0.62, 0.05, -0.12)],
                  d=[(-0.03, 0.55, -0.38), (0.06, 0.70, -0.18), (0.05, 0.92, -0.32), (-0.21, 0.12, -0.60), (-0.10, 0.09, -0.98), (-0.18, 0.06, -1.36)], **{'main1': (0, 1, 0.1), 'pied-1': (0, 0, 1), 'pied1': (0, 0.6, -0.8)}), 'kaki', casque)
    l = r.avec(mat='tole', teinte='laiton', usure=0.06, ton=0.42)
    for k in range(34):                                      # les douilles, autour de la pièce
        a, q = TAU * bruit('dg', k), 0.25 + 0.75 * bruit('dq', k)
        l.place(0.35 + q * 0.75 * math.cos(a), 0.009, -0.25 + q * 0.6 * math.sin(a), ry=360 * bruit('da', k), rz=90).tour([(0.010, 0), (0.010, 0.055), (0.006, 0.062), (0.006, 0.075), (0.004, 0.06)], 6)
    o.volume((0, 0.40, 0.92), (1.5, 0.80, 0.42)); o.volume((-1.02, 0.40, 0.32), (0.62, 0.80, 0.80)); o.volume((1.02, 0.40, 0.32), (0.62, 0.80, 0.80)); o.volume((0, 0.60, 0.10), (0.9, 1.2, 0.8))
    return o


HT_TABLE = 0.76                                              # le dessus de la table : la lampe y est posée (quartier.py)


def plan_du_quartier(c, L, l, g):
    """Le quartier au charbon, sur une feuille L × l à plat, sans un mot ; deux des trois postes sont barrés. g : la largeur du trait."""
    e = c.avec(mat='tole', teinte='charbon', usure=0.06, ton=0.06)
    def trait(a, b, q=e, g=g):
        (x0, z0), (x1, z1) = a, b
        k = math.hypot(x1 - x0, z1 - z0)
        nx, nz = -(z1 - z0) / k * g / 2, (x1 - x0) / k * g / 2
        q.poly([(x0 + nx, 0.0085, z0 + nz), (x1 + nx, 0.0085, z1 + nz), (x1 - nx, 0.0085, z1 - nz), (x0 - nx, 0.0085, z0 - nz)])
    X, Z = lambda x: (x - 60) / 120 * L * 0.88, lambda z: (z - 58) / 118 * l * 0.88      # les mètres du quartier, ramenés à la feuille
    rect = lambda x0, z0, w, h, *k: [trait(a, b, *k) for q in [[(X(x0), Z(z0)), (X(x0 + w), Z(z0)), (X(x0 + w), Z(z0 + h)), (X(x0), Z(z0 + h))]] for a, b in zip(q, q[1:] + q[:1])]
    for b in ((6, 22, 25, 37), (44, 19, 32, 13), (41, 42, 38, 39), (89, 23, 24, 17), (89, 45, 21, 20), (9, 87, 25, 22)):
        rect(*b)
    for y in (3, 9):                                         # le canal, en vagues ; le gong, un rond
        for k in range(9):
            trait((X(6 + 12 * k), Z(y + 3 * (k % 2))), (X(18 + 12 * k), Z(y + 3 * ((k + 1) % 2))))
    n = L * 0.026
    for k in range(10):
        trait(*((X(65) + n * math.cos(TAU * (k + i) / 10), Z(96) + n * math.sin(TAU * (k + i) / 10)) for i in (0, 1)))
    r = e.avec(teinte='laque', ton=0.42)                     # les trois postes et les lignes de tir, à la craie rouge
    for x, z, barre in ((18, 50, True), (60, 25, True), (99, 55, False)):
        m = L * 0.036
        q = [(X(x) + m * i, Z(z) + m * j) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for a, b in zip(q, q[1:] + q[:1]):
            trait(a, b, r, g * 1.8)
        if barre:
            trait((X(x) - 1.5 * m, Z(z) - 1.4 * m), (X(x) + 1.5 * m, Z(z) + 1.4 * m), r, g * 1.8)
    for x, z in ((99, 6), (84, 58), (72, 92)):
        trait((X(99), Z(55)), (X(x), Z(z)), r, g)
    return trait


def radio_de_campagne(r):
    """Le poste de radio : un coffre kaki, son tableau sombre, trois cadrans, des boutons, l'écouteur double, le micro et l'antenne. Éteint."""
    k = r.avec(mat='tole', teinte='kaki', usure=0.06, mousse=0.0, ton=0.36)
    k.bloc(-0.31, 0.31, 0, 0.42, -0.18, 0.15, 0.010)
    n = k.avec(teinte='charbon', ton=0.22)
    n.boite(-0.285, 0.285, 0.025, 0.395, 0.150, 0.154, 'fgdhb')
    for x in (-0.19, 0.0, 0.19):                             # les cadrans : un cercle clair, une aiguille
        q = k.avec(teinte='ivoire', ton=0.66).place(x, 0.29, 0.154, rx=90)
        q.tour([(0.070, 0), (0.070, 0.010), (0.060, 0.010), (0.060, 0.004), (0, 0.004)], 18)
        n.avec(ton=0.0).place(x, 0.265, 0.1595, rz=-35 + 190 * x).boite(-0.003, 0.003, 0, 0.052, 0, 0.001, 'f')
        for i in range(7):
            n.avec(ton=0.0).place(x, 0.29, 0.1595, rz=-90 + 30 * i).boite(-0.0015, 0.0015, 0.044, 0.056, 0, 0.001, 'f')
    for i in range(6):
        k.avec(teinte='charbon', ton=0.5).place(-0.23 + 0.092 * i, 0.155, 0.154, rx=90).tour([(0.026, 0), (0.024, 0.026), (0, 0.028)], 10)
        k.avec(teinte='laiton', ton=0.5).place(-0.23 + 0.092 * i, 0.075, 0.154, rx=90).tour([(0.009, 0), (0.007, 0.022), (0, 0.024)], 7)
    for s in (-1, 1):
        k.avec(ton=0.5).tube([(0.24 * s, 0.42, -0.05), (0.24 * s, 0.455, -0.05), (0.24 * s, 0.455, 0.05), (0.24 * s, 0.42, 0.05)], 0.008, 5)
    k.avec(teinte='laiton', ton=0.4).place(-0.25, 0.42, -0.12).tour([(0.022, 0), (0.018, 0.05), (0.006, 0.07)], 9)
    k.avec(teinte='acier', ton=0.5).tube([(-0.25, 0.48, -0.12), (-0.26, 1.15, -0.14), (-0.34, 1.75, -0.20)], [0.006, 0.004, 0.002], 5)
    e = n.place(0.50, 0.0, 0.22, ry=-25)                     # l'écouteur, posé là ; son fil, et le micro
    for s in (-1, 1):
        e.place(0.085 * s, 0.045, 0, rz=90 * s).tour([(0.048, -0.012), (0.050, 0.012), (0.030, 0.026), (0, 0.028)], 12)
    e.tube([(-0.098, 0.05, 0), (-0.085, 0.14, -0.02), (0, 0.18, -0.03), (0.085, 0.14, -0.02), (0.098, 0.05, 0)], 0.008, 5)
    n.avec(mat='toile').tube([(0.42, 0.03, 0.24), (0.38, 0.008, 0.32), (0.26, 0.008, 0.27), (0.20, 0.07, 0.172)], 0.006, 4)
    m = n.place(-0.36, 0.0, 0.26, ry=30)
    m.tour([(0.045, 0), (0.042, 0.014), (0.012, 0.022), (0.011, 0.12)], 12); m.place(0, 0.155, 0, rx=80).tour([(0.012, -0.03), (0.040, -0.018), (0.040, 0.012), (0, 0.016)], 12)


def commandement(d):
    """La table de commandement : une porte de chambre sur des tréteaux, le poste de radio, une feuille de route, et derrière, sur un panneau dressé, le plan
    du quartier en grand. Le radio est mort assis à sa table. Panneau de 2,2 × 1,45 m, le tout tourné vers +z."""
    o = Objet('poste-commandement', d, 0.45)
    r = Rep(o, mousse=0.0)
    b = r.avec(mat='bois', teinte='brun', usure=0.5, ton=0.42)
    b.avec(teinte='noyer', ton=0.46).bloc(-1.05, 1.05, HT_TABLE - 0.045, HT_TABLE, -0.42, 0.42, 0.008, 'frgdhb', pas=1)
    for x in (-0.78, 0.78):
        b.boite(x - 0.30 * 0.2, x + 0.30 * 0.2, 0.64, HT_TABLE - 0.046, -0.38, 0.38, 'frgdb', long='w')
        for s in (-1, 1):
            for z in (-0.32, 0.32):
                latte(b, (x + 0.20 * s, 0, z * 1.08), (x + 0.02 * s, 0.66, z), 0.055, 0.035)
        b.barre((x - 0.14, 0.24, -0.33), (x - 0.14, 0.24, 0.33), 0.035); b.barre((x + 0.14, 0.24, -0.33), (x + 0.14, 0.24, 0.33), 0.035)
    radio_de_campagne(r.place(0.56, HT_TABLE, -0.14, ry=-14))
    c = r.avec(mat='toile', teinte='papier', usure=0.3, ton=0.66).place(-0.12, HT_TABLE + 0.004, 0.10, ry=-9)      # la carte de travail, à plat
    c.nappe(lambda s, t: ((s - 0.5) * 0.62, 0.003 + 0.002 * bruit('pl', round(6 * s), round(4 * t)), (0.5 - t) * 0.46), 6, 4, 0.62, 0.46)
    plan_du_quartier(c, 0.62, 0.46, 0.005)
    q = r.avec(mat='tole', teinte='kaki', usure=0.06, ton=0.30).place(-0.36, HT_TABLE, -0.26, ry=20)      # les jumelles, posées debout
    for s in (-1, 1):
        q.place(0.040 * s, 0, 0).tour([(0.034, 0), (0.034, 0.05), (0.026, 0.075), (0.026, 0.13), (0.021, 0.135), (0.021, 0.16), (0, 0.158)], 12)
    q.bloc(-0.022, 0.022, 0.07, 0.10, -0.012, 0.012, 0.003)
    # Le panneau : deux montants, cinq planches, la grande feuille clouée
    p = r.place(-0.10, 0, -0.80, rx=-4)
    m = p.avec(mat='bois', teinte='brun', usure=0.5, ton=0.38)
    for x in (-0.92, 0.92):
        m.boite(x - 0.035, x + 0.035, 0, 2.28, -0.06, -0.025, 'frgdh', long='y'); latte(m, (x, 0.02, -0.55), (x, 1.5, -0.06), 0.05, 0.03)
    for k in range(5):
        m.avec(ton=0.34 + 0.12 * bruit('pc', k)).boite(-1.10, 1.10, 0.86 + 0.29 * k, 1.145 + 0.29 * k, -0.025, 0, 'frgdhb')
    g = p.avec(mat='toile', teinte='papier', usure=0.25, ton=0.74).place(0, 1.585, 0.004, rx=90)
    g.nappe(lambda s, t: ((s - 0.5) * 2.02, 0.002 + 0.05 * max(0, s - 0.93) / 0.07 * max(0, t - 0.8) / 0.2, (0.5 - t) * 1.30), 14, 5, 2.02, 1.30)
    plan_du_quartier(g, 2.02, 1.30, 0.012)
    for x in (-0.97, 0.97):
        for z in (-0.61, 0.61):
            g.avec(mat='rouille', ton=0.3).place(x, 0.004, z).tour([(0.012, 0), (0.010, 0.006), (0, 0.008)], 6)
    # Une caisse pour siège, et le radio, tombé sur sa carte
    caisse_kaki(r.place(0.02, 0, 0.72, ry=4, ton=0.40), 0.52, 0.42, 0.40, False)
    s = lambda v: tuple(V((0.02, 0, 0.72)) + V((-v[0], v[1] + 0.035, -v[2])))      # la pose attablée, tournée vers la table
    P = {k: s(v) if k in ('bassin', 'cou') else [s(x) for x in v] if k in 'gd' else v for k, v in ATTABLE.items() if not k.startswith(('main', 'pied'))}
    corps(o, {**P, 'tete': (200, 74, 0), 'main-1': (-0.5, 0, -0.8), 'main1': (0, 0, -1), 'pied-1': (0, 0, -1), 'pied1': (-0.2, 0, -1)}, 'kaki')
    casque(r.place(0.90, HT_TABLE + 0.03, 0.24, ry=30))
    o.volume((0, HT_TABLE / 2, 0), (2.1, HT_TABLE, 0.84)); o.volume((-0.10, 1.15, -0.84), (2.2, 2.3, 0.14)); o.volume((0.02, 0.22, 0.72), (0.52, 0.44, 0.40))
    return o


def lit_dresse(d):
    """Un lit de camp encore ouvert, sa couverture pliée au carré, la musette au pied et les brodequins dessous. Tête en -x, 1,95 × 0,72 m."""
    o = Objet('poste-lit-dresse', d, 0.35)
    b = Rep(o, mat='bois', teinte='brun', usure=0.45, mousse=0.0, ton=0.44)
    t = Rep(o, mat='toile', teinte='kaki', usure=0.3, mousse=0.0, ton=0.52)
    for s in (-1, 1):
        b.boite(-0.98, 0.98, 0.42, 0.465, *sorted((0.34 * s, 0.30 * s)), 'frgdhb')
    for x in (-0.80, 0.0, 0.80):
        for s in (-1, 1):
            latte(b.avec(ton=0.38), (x + 0.018 * s, 0.0, 0.31 * s), (x + 0.018 * s, 0.43, -0.31 * s), 0.045, 0.028)
    t.nappe(lambda s, v: (-0.96 + 1.92 * s, 0.468 - 0.05 * math.sin(math.pi * v), 0.335 - 0.67 * v), 10, 5, 1.92, 0.7)
    t.avec(ton=0.12).nappe(lambda s, v: (0.96 - 1.92 * s, 0.464 - 0.05 * math.sin(math.pi * v), 0.335 - 0.67 * v), 10, 5, 1.92, 0.7)
    c = t.avec(teinte='drap', ton=0.40).place(-0.62, 0.435, 0.0, ry=3)      # la couverture au carré, le polochon
    for k in range(4):
        c.avec(ton=0.34 + 0.06 * (k % 2)).bloc(-0.17, 0.17, 0.036 * k, 0.034 + 0.036 * k, -0.25, 0.25, 0.012)
    m = t.avec(teinte='kaki', ton=0.34).place(0.66, 0.43, 0.02, ry=18)      # la musette, son rabat, sa sangle
    coussin(m, 0.34, 0.26, 0.24, 'musette', 0.1, 8, 4); m.place(0, 0.02, 0.118, rx=8).boite(-0.15, 0.15, 0.04, 0.23, 0, 0.012, 'fgdhb')
    m.avec(mat='toile', teinte='cuir', ton=0.4).boite(-0.02, 0.02, 0.06, 0.20, 0.10, 0.137, 'fgdhb')
    for x, a in ((-0.12, 8), (0.03, -6)):                    # les brodequins
        q = b.avec(mat='toile', teinte='cuir', usure=0.5, ton=0.32).place(x, 0, 0.26, ry=a)
        q.bloc(-0.05, 0.05, 0, 0.022, -0.15, 0.13, 0.006); q.bloc(-0.046, 0.046, 0.022, 0.085, 0.0, 0.125, 0.018); q.bloc(-0.046, 0.046, 0.022, 0.20, -0.145, 0.0, 0.016)
    o.volume((0, 0.24, 0), (1.96, 0.48, 0.70))
    return o


def vestiaire(d):
    """Au mur, une planche à patères : trois capotes kaki pendues, quatre casques au-dessus, un ceinturon et une gourde. 2,4 m, la planche à 1,75 m."""
    o = Objet('poste-vestiaire', d, 0.4)
    b = Rep(o, mat='bois', teinte='brun', usure=0.5, mousse=0.0, ton=0.42)
    b.boite(-1.2, 1.2, 1.68, 1.82, 0, 0.028, 'fgdhb')
    for k in range(7):
        b.avec(ton=0.5).tube([(-1.05 + 0.35 * k, 1.75, 0.02), (-1.05 + 0.35 * k, 1.785, 0.15)], [0.016, 0.013], 6, bouts=True)
    for k, x in enumerate((-0.875, -0.175, 0.70)):           # une capote : le corps, deux manches, le col, le ceinturon, les boutons
        q = b.avec(mat='toile', teinte='kaki', usure=0.35 + 0.1 * k, ton=0.44 - 0.05 * k).place(x, 0, 0.03, ry=5 * (k - 1))
        def pan(s, v, e=0.0, k=k):
            a = math.pi * s
            l = 0.17 + 0.10 * v + 0.012 * math.sin(7 * a + k) * v - 0.03 * math.sin(math.pi * min(1, v * 2.2))
            return -l * math.cos(a), 1.66 - (1.08 + 0.04 * bruit('cp', k, round(8 * s))) * v, 0.015 + (0.085 + 0.05 * v - e) * math.sin(a) + 0.015 * math.sin(9 * a) * v
        q.nappe(pan, 14, 7, 0.75, 1.1); q.avec(ton=0.12).nappe(lambda s, v: pan(1 - s, v, 0.006), 14, 7, 0.75, 1.1)
        for s in (-1, 1):
            q.tube([(0.15 * s, 1.61, 0.05), (0.225 * s, 1.36, 0.065), (0.235 * s, 1.08, 0.085)], [0.055, 0.058, 0.062], 8, bouts=True)
        q.avec(ton=0.36).tube([(-0.09, 1.66, 0.03), (-0.05, 1.69, 0.10), (0.05, 1.69, 0.10), (0.09, 1.66, 0.03)], 0.028, 6)
        q.avec(teinte='cuir', ton=0.36).nappe(lambda s, v: tuple(V(pan(s, 0.41 + 0.045 * v)) + V((0, 0, 0.007))), 14, 1, 0.75, 0.05)
        for j in range(5):
            q.avec(mat='tole', usure=0.06, teinte='laiton', ton=0.6).place(0.012, 1.55 - 0.16 * j, 0.128 + 0.018 * j, rx=84).tour([(0.012, 0), (0.010, 0.006), (0, 0.008)], 7)
    for x, a in ((-0.52, 8), (0.18, -14), (0.35, 10), (1.05, 4)):
        casque(b.place(x, 1.80, 0.135, rx=22, ry=a))
    g = b.avec(mat='tole', teinte='kaki', usure=0.06, ton=0.34)
    g.place(1.05, 1.32, 0.07).tour([(0.03, 0), (0.075, 0.02), (0.085, 0.10), (0.070, 0.18), (0.025, 0.21), (0.022, 0.24), (0, 0.245)], 12)
    g.avec(mat='toile', teinte='cuir', ton=0.4).tube([(0.97, 1.42, 0.07), (1.03, 1.77, 0.10), (1.07, 1.77, 0.10), (1.13, 1.42, 0.07)], 0.008, 4)
    return o


def armure(d):
    """L'atelier de l'armure : sur un pied de tailleur, une lourde veste où les plaques de plomb sont cousues rang par rang ; une épaule attend la sienne.
    Autour, le billot, la feuille de plomb roulée, les plaques prêtes. La veste fait 1,75 m de haut, large comme deux hommes."""
    o = Objet('poste-armure', d, 0.4)
    t = Rep(o, mat='toile', teinte='brun', usure=0.4, mousse=0.0, ton=0.42)
    pl = Rep(o, mat='acier', teinte='acier', usure=0.06, mousse=0.0, ton=0.44)
    b = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.0, ton=0.42)
    b.tube([(0, 0.02, 0), (0, 1.72, 0)], 0.032, 8, bouts=True); b.boite(-0.46, 0.46, 1.44, 1.50, -0.025, 0.025)
    for a in (0, 90):
        b.place(0, 0, 0, ry=45 + a).boite(-0.36, 0.36, 0, 0.055, -0.035, 0.035)
    def torse(s, v, e=0.0):                                  # la veste : ronde, évasée en bas, ouverte à l'encolure
        a = TAU * s
        l, p = 0.40 + 0.05 * v - 0.04 * math.sin(math.pi * v), 0.25 + 0.05 * v
        c = max(0.0, 1 - v / 0.10)
        return (l * (1 - 0.55 * c) + e) * math.sin(a), 1.56 - 0.98 * v + 0.06 * c, (p * (1 - 0.45 * c) + e) * math.cos(a)
    t.nappe(lambda s, v: torse(s, 1 - v), 24, 9, 2.1, 1.0); t.avec(ton=0.08).nappe(lambda s, v: torse(s, v, -0.008), 24, 9, 2.1, 1.0)
    for j in range(4):                                       # les plaques, en rangs qui se recouvrent, sur le devant et les flancs
        for k in range(12):
            s, v = (k + 0.5 * (j % 2)) / 12, 0.18 + 0.205 * j
            if (j, k) in ((0, 1), (2, 11)) or 0.40 < s < 0.60 and j > 1:
                continue
            c = V(torse(s, v, 0.016))
            q = pl.avec(ton=0.36 + 0.20 * bruit('pp', j, k)).place(*c, ry=360 * s, rx=-6 - 3 * bruit('pq', j, k), rz=5 * (bruit('pr', j, k) - 0.5))
            q.bloc(-0.112, 0.112, -0.115, 0.105, 0, 0.016, 0.005)
            for x in (-0.09, 0.09):                          # la couture : quatre points de gros fil
                for y in (-0.095, 0.085):
                    q.avec(mat='toile', teinte='corde', ton=0.7).place(x, y, 0.0165, rz=45).boite(-0.016, 0.016, -0.003, 0.003, 0, 0.002, 'f')
    for s in (-1, 1):                                        # les manches ; l'épaule droite a sa coque, la gauche non
        t.tube([(0.36 * s, 1.46, 0), (0.52 * s, 1.28, 0.03), (0.56 * s, 0.92, 0.10)], [0.115, 0.110, 0.105], 10, bouts=True)
    q = pl.avec(ton=0.50).place(0.44, 1.49, 0, rz=-38)
    for k in range(3):
        q.place(0.03 * k, -0.055 * k, 0).nappe(lambda s, v, k=k: ((0.17 + 0.012 * k) * math.sin(1.7 * v), (0.17 + 0.012 * k) * math.cos(1.7 * v) - 0.13, 0.19 * (1 - 2 * s) * (1 - 0.2 * v)), 6, 5, 0.38, 0.3)
    b.place(0.78, 0, 0.18).tour([(0.19, 0), (0.175, 0.03), (0.17, 0.44), (0.185, 0.46), (0, 0.46)], 14)      # le billot, son maillet, une plaque
    pl.place(0.78, 0.462, 0.20, ry=20).bloc(-0.11, 0.11, 0, 0.016, -0.105, 0.105, 0.004)
    b.avec(ton=0.52).place(0.74, 0.535, 0.14, ry=35, rz=90).tour([(0.055, -0.08), (0.062, 0), (0.055, 0.08), (0, 0.08)], 10); b.tube([(0.74, 0.53, 0.14), (0.95, 0.50, 0.29)], 0.014, 6, bouts=True)
    pl.avec(ton=0.34).place(-0.72, 0.10, 0.10, ry=70, rx=90).tour([(0.095, -0.34), (0.100, -0.33), (0.100, 0.33), (0.095, 0.34), (0, 0.34)], 14)      # la feuille roulée
    for k in range(5):
        pl.avec(ton=0.34 + 0.05 * k).place(-0.40, 0.018 * k, 0.42, ry=8 * (bruit('ph', k) - 0.5) + 12).bloc(-0.11, 0.11, 0, 0.016, -0.11, 0.11, 0.004)
    t.nappe(lambda s, v: (-0.95 + 1.9 * s, 0.006 + 0.006 * math.sin(8 * s + 5 * v), 0.60 - 0.95 * v), 6, 4, 1.9, 0.95)
    o.volume((0, 0.85, 0.02), (1.1, 1.7, 0.60)); o.volume((0.78, 0.23, 0.18), (0.38, 0.46, 0.38))
    return o


def bobine(d):
    """Une bobine de fil barbelé entamée, sur son moyeu de bois ; le bout pend et rebique. En bobine, pas tendue : rien n'est un piège ici."""
    o = Objet('poste-bobine', d, 0.5)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.05, ton=0.42)
    f = Rep(o, mat='rouille', teinte='brut', usure=0.5, mousse=0.0, ton=0.42)
    for y in (0.0, 0.40):                                    # deux croix de planches, un moyeu
        for a in (20, 110):
            b.place(0, y + 0.004 * (a > 90), 0, ry=a).boite(-0.27, 0.27, 0, 0.028, -0.045, 0.045, 'frgdhb')
    b.tour([(0.10, 0.028), (0.10, 0.40)], 8)
    pts = lambda n, r0, r1, y0, y1, g: [((r0 + (r1 - r0) * bruit('bo', g, i)) * math.cos(TAU * i / 11), y0 + (y1 - y0) * bruit('by', g, i), (r0 + (r1 - r0) * bruit('bo', g, i)) * math.sin(TAU * i / 11)) for i in range(n)]
    for k in range(11):
        P = pts(13, 0.195, 0.23, 0.05 + 0.030 * k, 0.09 + 0.030 * k, k)
        f.tube(P, 0.006, 3)
        for i, p in enumerate(P[::2]):                       # les épines
            g = TAU * bruit('ep', k, i)
            u = V((math.cos(g), 0.5, math.sin(g))) * 0.030
            f.poly([V(p) - u + V((0.005, 0.005, 0)), V(p) + u, V(p) - u - V((0.005, 0.005, 0))])
    f.tube([(0.22, 0.22, 0.0), (0.33, 0.16, 0.10), (0.38, 0.03, 0.24), (0.52, 0.02, 0.30), (0.60, 0.10, 0.22)], 0.006, 3)
    o.volume((0, 0.215, 0), (0.50, 0.43, 0.50))
    return o


def popote(d):
    """La marmite noircie sur ses trois briques, quatre quarts en émail, la bassine de la vaisselle. On n'a pas fini le repas."""
    o = Objet('poste-popote', d, 0.4)
    b = Rep(o, mat='brique', teinte='brut', usure=0.5, mousse=0.0, ton=0.26)
    for a in (90, 210, 330):
        b.place(0.17 * math.cos(math.radians(a)), 0, -0.17 * math.sin(math.radians(a)), ry=a).bloc(-0.10, 0.10, 0, 0.13, -0.05, 0.05, 0.008, 'frgdh')
    s = Rep(o, mat='tole', teinte='charbon', usure=0.3, mousse=0.0, ton=0.14)
    tas(s.avec(mat='vase', ton=0.12), 0.34, 0.32, 0.03, 'cendre', 10, 2)
    m = s.place(0, 0.13, 0)
    m.tour([(0, 0), (0.11, 0.0), (0.165, 0.05), (0.178, 0.13), (0.165, 0.20), (0.182, 0.215), (0.165, 0.215), (0.150, 0.19), (0.150, 0.09), (0, 0.075)], 16)
    m.avec(mat='rouille', ton=0.3).tube([(-0.17, 0.19, 0), (-0.15, 0.31, 0.06), (0, 0.36, 0.09), (0.15, 0.31, 0.06), (0.17, 0.19, 0)], 0.006, 5)
    m.avec(teinte='laiton', ton=0.3).tube([(0.03, 0.09, 0.02), (0.13, 0.24, -0.05), (0.20, 0.33, -0.09)], 0.007, 5, bouts=True)      # la louche
    e = Rep(o, mat='tole', teinte='email', usure=0.35, mousse=0.0, ton=0.66)
    def quart(q):
        q.tour([(0.036, 0), (0.041, 0.004), (0.043, 0.078), (0.039, 0.078), (0.036, 0.010), (0, 0.010)], 11)
        q.tube([(0.042, 0.066, 0), (0.070, 0.060, 0), (0.068, 0.026, 0), (0.041, 0.018, 0)], 0.005, 4)
        q.avec(teinte='indigo', ton=0.3).tour([(0.0432, 0.072), (0.0445, 0.079), (0.039, 0.080)], 11)
    quart(e.place(0.36, 0, 0.18, ry=40)); quart(e.place(0.44, 0, 0.06, ry=200)); quart(e.place(-0.33, 0, 0.24, ry=110)); quart(e.place(-0.20, 0.043, 0.38, rx=90, ry=60))
    c = e.place(-0.50, 0.0, -0.06, ton=0.58)
    c.tour([(0, 0), (0.15, 0.002), (0.20, 0.11), (0.215, 0.115), (0.195, 0.108), (0.146, 0.012), (0, 0.012)], 18)
    c.avec(teinte='indigo', ton=0.3).tour([(0.198, 0.106), (0.217, 0.113), (0.213, 0.119), (0.194, 0.112)], 18)
    c.avec(mat='tole', teinte='laiton', ton=0.3).place(0.02, 0.018, 0.0, ry=30).boite(-0.10, 0.10, 0, 0.003, -0.012, 0.012, 'frgdh')
    o.volume((0, 0.17, 0), (0.42, 0.34, 0.42)); o.volume((-0.50, 0.06, -0.06), (0.42, 0.12, 0.42))
    return o


def tente(d):
    """La toile de tente tendue au-dessus du mur manquant, déchirée : deux pans pendent aux bouts, le milieu est parti ; on passe dessous sans se baisser.
    3 m de large, l'origine au sol, sous son bord cloué à 3,2 m. Quelques douilles ternies ont roulé derrière les sacs, du côté +x."""
    o = Objet('poste-tente', d, 0.5)
    t = Rep(o, mat='toile', teinte='kaki', usure=0.45, mousse=0.1, ton=0.40, souple=0.0)
    pend = lambda x: (0.42 + 0.95 * abs(x / 1.5) ** 2.6) * (0.86 + 0.28 * bruit('te', round(x * 9)))
    def f(s, v, e=0.0):
        x = -1.48 + 2.96 * s
        return x * (1 - 0.05 * v), 3.20 - pend(x) * v - 0.03 * math.sin(math.pi * ((s * 5) % 1)) * (1 - v), 0.03 + e + 0.05 * v * math.sin(9 * s + 2 * v) + 0.03 * v
    t.nappe(f, 26, 5, 2.96, 1.2, souple=lambda s, v: 0.7 * v); t.nappe(lambda s, v: f(1 - s, v, -0.004), 26, 5, 2.96, 1.2, souple=lambda s, v: 0.7 * v)
    b = Rep(o, mat='bois', teinte='brun', usure=0.5, mousse=0.05, ton=0.42)
    b.boite(-1.5, 1.5, 3.18, 3.23, 0.0, 0.03, 'frgdhb')      # la latte clouée qui la tient
    r = Rep(o, mat='tole', teinte='laiton', usure=0.35, mousse=0.0, ton=0.26)
    for k in range(9):
        r.place(1.95 + 1.0 * bruit('dx', k), 0.007, 0.62 + 0.55 * bruit('dz', k), ry=360 * bruit('da', k), rz=90).tour([(0.0065, 0), (0.0065, 0.048), (0.0045, 0.055), (0.0045, 0.063), (0.003, 0.063), (0.003, 0.05)], 7)
    return o


def meubles(d):
    """Ce que les soldats ont poussé contre le mur pour avoir la place : deux lits de chambre dressés, une table basse, les malles des clients. 2,2 × 0,9 m."""
    o = Objet('poste-meubles', d, 0.5)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.1, ton=0.42)
    def cadre(q, L, P, k):                                   # un lit de planches debout sur son long côté
        for i in range(5):
            if (i, k) != (3, 1):
                q.avec(ton=0.36 + 0.14 * bruit('mb', k, i)).boite(-L / 2, L / 2, 0.012 + i * P / 5, (i + 1) * P / 5 - 0.004, 0, 0.028, 'frgdhb')
        for x in (-L * 0.36, L * 0.36):
            q.avec(ton=0.34).boite(x - 0.035, x + 0.035, 0, P, 0.028, 0.075, 'frgdh', long='y')
            for y in (0.06, P - 0.10):
                latte(q.avec(ton=0.34), (x, y, 0.07), (x + 0.02, y + 0.03, 0.42), 0.05, 0.05)
    cadre(b.place(-0.12, 0, 0.12, rx=-6, ry=2), 1.92, 0.98, 0)
    cadre(b.place(0.10, 0, 0.36, rx=-9, ry=-4), 1.88, 0.92, 1)
    r = Rep(o, usure=0.6, mousse=0.05)
    malle(r.place(-0.62, 0, 0.72, ry=6), 0.78, 0.38, 0.44); malle(r.place(-0.58, 0.485, 0.70, ry=-9), 0.60, 0.28, 0.38, None, True)
    malle(r.place(0.40, 0, 0.78, ry=-12), 0.70, 0.34, 0.42, None, True)
    t = Rep(o, mat='toile', usure=0.8, mousse=0.1)
    chiffon(t.avec(teinte='indigo', ton=0.4).place(0.42, 0.445, 0.78, ry=20), 0.46, 0.34, 0.12, 'mt')
    o.volume((0, 0.5, 0.25), (2.0, 1.0, 0.42)); o.volume((-0.60, 0.42, 0.72), (0.82, 0.84, 0.48)); o.volume((0.40, 0.22, 0.78), (0.76, 0.44, 0.50))
    return o


OBJETS = {'poste-sacs': sacs, 'poste-lit': lit_de_camp, 'poste-corde': corde_coupee, 'poste-garde': garde, 'poste-commandement': commandement, 'poste-ratelier': ratelier, 'poste-munitions': munitions,
          'poste-vestiaire': vestiaire, 'poste-muret': muret, 'poste-lit-dresse': lit_dresse, 'poste-armure': armure, 'poste-bobine': bobine, 'poste-popote': popote, 'poste-tente': tente, 'poste-meubles': meubles}
FICHES = [fiche('Anciens postes de soldats', ['poste-sacs', 'poste-lit', 'poste-corde'], "les logements, l'auberge et le toit de l'entrepôt", 'après', 'supposé', "Quand l'eau a pris le poste du quai, les soldats sont montés : des sacs sous une fenêtre, un lit de camp. À l'entrée, un clou et sa corde : la mine qu'elle tenait n'y est plus, quelqu'un l'a coupée."),
          fiche("Avant-poste de l'auberge", [n for n in OBJETS if n not in ('poste-sacs', 'poste-lit', 'poste-corde')], "l'auberge", 'après', 'supposé', "Le dernier poste tenu, un hiver. Fusils sans culasse, pièce au canon crevé, radio éteinte : l'armée a laissé ce qui ne servait plus, et deux des siens. Sur le pied de tailleur, une veste qu'on doublait de plomb.")]
