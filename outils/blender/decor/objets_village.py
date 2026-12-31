# Le village de pêcheurs flottant (niveau 2, #121) : ce que chaque bloc de la carte devient, et les objets de pêche. La carte est écrite dans src/partie/village.ts ;
# village.py y lit les cotes et pose ces modèles. Une pièce est faite à la taille exacte de son bloc : rien n'est étiré.
# Origine : au pied de la pièce, au milieu, sa longueur le long de x ; pour un sol, le dessus est à y = 0. Rien ne dépasse un bloc de plus de 10 cm au-dessous de 2,4 m.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import caisse, eclat, fiche, manchou, perche, toile_tendue

MUR = 0.24
FACADES = ('jade', 'ocre', 'ivoire', 'indigo', 'argile')


def carre(r, ch, o, a, b, u0, u1, v0, v1, fil='u', ton=0.0, usures=None):
    """Un rectangle du plan (o, a, b), dehors = a × b. Tous ceux d'une même face partagent la charte `ch` ; fil='v' : le fil du bois suit b."""
    o, a, b = V(o), V(a), V(b)
    P = [o + a * u + b * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    Q = [(u, v) if fil == 'u' else (v, -u) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    for t in ((0, 1, 2), (0, 2, 3)):
        r.tri(ch, [P[k] for k in t], [Q[k] for k in t], ton=ton, usures=usures and [usures[k] for k in t])


def rangs(L, l):
    n = max(1, round(L / l))
    return [(-L / 2 + L * k / n, -L / 2 + L * (k + 1) / n) for k in range(n)]


def lattes_sol(r, L, P, cle, large=0.25, vide=0.012, manque=0.0, y=0.0, bosse=0.012):
    """Un plancher de L × P : des planches le long de z, chacune un peu plus haute, plus claire ou plus courte que sa voisine."""
    ch, bords = r.charte(), r.charte()
    for k, (a, b) in enumerate(rangs(L, large)):
        x = lambda q: bruit(r.o.nom, cle, k, q)
        if x('m') < manque:
            continue
        h, t = y - bosse * x('h'), 0.34 * (x('t') - 0.5)
        z0, z1 = -P / 2 + 0.05 * (x('a') > 0.8), P / 2 - 0.05 * (x('b') > 0.8)
        neuve = r.avec(teinte='sciage', usure=0.15) if x('n') > 0.955 else r
        carre(neuve, ch, (0, h, 0), (1, 0, 0), (0, 0, -1), a + vide / 2, b - vide / 2, -z1, -z0, 'v', t)
        for s in (-1, 1):                                    # le chant, qu'on voit dans la fente et au bord
            u = b - vide / 2 if s > 0 else a + vide / 2
            carre(r, bords, (u, h, 0), (0, 0, -s), (0, 1, 0), *sorted((-s * z0, -s * z1)), -0.045, 0, ton=-0.1)


# --- Pontons -------------------------------------------------------------------------------------------------------------------------
def ponton(nom, L, P, d):
    """Une travée de ponton : planches en travers de la marche, clouées sur trois longerons."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.36, ton=0.62)
    lattes_sol(r, L, P, 'p', manque=0.012)
    for z in (-P / 2 + 0.3, 0, P / 2 - 0.3):
        r.avec(ton=0.3).boite(-L / 2, L / 2, -0.24, -0.05, z - 0.07, z + 0.07, 'frb')
    if bruit(nom, 'clous') > 0.5:                            # une pièce rapportée, clouée en travers
        r.place(L * 0.4 * (bruit(nom, 'cx') - 0.5), 0.0, P * 0.5 * (bruit(nom, 'cz') - 0.5), ry=8 * (bruit(nom, 'cr') - 0.5), ton=0.75).boite(-0.62, 0.62, 0, 0.018, -0.13, 0.13, 'frgdh')
    return o


def bord(nom, L, d):
    """Le flanc d'un ponton au-dessus de l'eau : la lisse, les flotteurs à demi noyés, de vieux pneus ; le dehors est en +z, le bord en z = 0."""
    o = Objet(nom, d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.7, mousse=0.62, ton=0.44)
    b.bloc(-L / 2, L / 2, -0.25, -0.015, -0.03, 0.09, 0.015, 'fhbgd')
    corde, sorte = b.avec(mat='ecorce', teinte='corde', usure=0.5), int(bruit(nom, 's') * 3)
    for k, (a, c) in enumerate(rangs(L, 1.5)):
        m, x = (a + c) / 2 + 0.2 * (bruit(nom, k, 'x') - 0.5), bruit(nom, k, 'f')
        if (sorte + k) % 3 == 0:                             # un fût de tôle couché
            f = b.avec(mat='tole', teinte=('indigo', 'rouille', 'jade')[int(x * 3)], usure=0.6, mousse=0.55).place(m, -0.56, -0.18, rz=90)
            f.tour([(0, -0.45), (0.27, -0.45), (0.29, -0.43), (0.285, -0.15), (0.3, -0.13), (0.285, -0.11), (0.285, 0.13), (0.3, 0.15), (0.285, 0.17), (0.29, 0.43), (0.27, 0.45), (0, 0.45)], 12)
        elif (sorte + k) % 3 == 1:                           # une botte de bambous
            for q in range(4):
                b.avec(mat='ecorce', teinte='bambou', mousse=0.6).tube([(m - 0.7, -0.42 - 0.12 * (q % 2), -0.02 - 0.12 * q), (m + 0.68, -0.44 - 0.12 * (q % 2), -0.02 - 0.12 * q)], 0.065, 7, bouts=True)
        else:
            b.boite(m - 0.55, m + 0.55, -0.72, -0.27, -0.4, 0.02, 'fgd')
        for u in (m - 0.32, m + 0.32):
            corde.tube([(u, 0.0, -0.1), (u, -0.02, 0.105), (u, -0.3, 0.115), (u + 0.02, -0.62, 0.13)], 0.014, 4)
    if bruit(nom, 'pneu') > 0.45:
        u = (bruit(nom, 'pu') - 0.5) * (L - 1.4)
        p = b.avec(mat='toile', teinte='charbon', ton=0.3, mousse=0.5).place(u, -0.36, 0.17, rx=90)
        p.tour([(0.17, -0.07), (0.29, -0.08), (0.33, -0.03), (0.33, 0.03), (0.29, 0.08), (0.17, 0.07), (0.17, -0.07)], 14)
        corde.tube([(u - 0.1, 0.0, 0.0), (u - 0.09, -0.04, 0.11), (u, -0.12, 0.26), (u + 0.09, -0.04, 0.11), (u + 0.1, 0.0, 0.0)], 0.014, 4)
    return o


def pieu(nom, H, d, corde=True, fond=0.0):
    """Un pieu, cerclé d'algues à la ligne d'eau ; H compté depuis y = -fond."""
    o = Objet(nom, d)
    r = Rep(o, mat='ecorce', teinte='brun', usure=0.55, mousse=0.6, ton=0.45)
    h, p = H - fond, 0.035 * (bruit(nom) - 0.5)
    r.tube([(0, -fond, 0), (p, -fond + H * 0.5, p), (0, h - 0.05, 0), (0, h, 0)], [0.15, 0.14, 0.13, 0.1], 9, bouts=True)
    if corde:
        for k in range(4):
            r.avec(teinte='corde', mousse=0.3, ton=0.6).tube([(0.155 * math.cos(a), h - 0.42 + 0.045 * k + 0.006 * a, 0.155 * math.sin(a)) for a in (2 * math.pi * i / 10 for i in range(11))], 0.021, 5)
    return o


def echelle(d):
    """Une vieille échelle de pêcheur, au flanc d'un ponton."""
    o = Objet('echelle-eau', d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.5, ton=0.5)
    for s in (-1, 1):
        r.tube([(s * 0.28, -1.7, 0.16), (s * 0.28, 0.0, 0.14), (s * 0.28, 0.62, 0.12), (s * 0.28, 0.76, 0.02), (s * 0.28, 0.7, -0.12)], 0.035, 7, bouts=True)
    for k in range(7):
        r.avec(teinte='brun', mousse=0.6 - 0.05 * k).boite(-0.27, 0.27, -1.5 + 0.24 * k, -1.455 + 0.24 * k, 0.10, 0.20, 'frhb')
    return o


def mur_quai(nom, L, d):
    """Le mur du quai, au-dessus et au-dessous de l'eau : des blocs de granit, sa bordure, des algues. Le nu est en z = 0, le dehors en +z."""
    o = Objet(nom, d)
    r = Rep(o, mat='dalle', mousse=0.55, usure=0.5)
    r.bloc(-L / 2, L / 2, -0.24, 0.02, -0.55, 0.06, 0.02, 'fhgd', pas=1)
    for j in range(5):
        y, n = -0.24 - 0.42 * j, 3
        for k in range(n + j % 2):
            a, b = max(-L / 2, -L / 2 + L * (k - 0.5 * (j % 2)) / n), min(L / 2, -L / 2 + L * (k + 1 - 0.5 * (j % 2)) / n)
            r.avec(ton=0.34 + 0.2 * bruit(nom, j, k), mousse=0.5 + 0.1 * j).bloc(a + 0.008, b - 0.008, y - 0.41, y, -0.3, -0.02 + 0.03 * bruit(nom, k, j), 0.02, 'fhbgd', pas=1)
    return o


# --- Maisons de planches ---------------------------------------------------------------------------------------------------------------
def face(r, L, y0, y1, z, cle, large=0.2, manque=0.0):
    """Des planches debout sur une face de mur, le dehors en +z."""
    ch = r.charte()
    for k, (a, b) in enumerate(rangs(L, large)):
        x = lambda q: bruit(r.o.nom, cle, k, q)
        if x('m') < manque:
            continue
        bas = y0 + (0.12 + 0.3 * x('l') if x('c') > 0.9 and y0 < 0.1 else 0)
        carre(r, ch, (0, 0, z + 0.012 * x('z')), (1, 0, 0), (0, 1, 0), a + 0.004, b - 0.004, bas, y1, 'v', 0.3 * (x('t') - 0.5), [0.75 if bas > 0.1 else 0.62, 0.62, 0.45, 0.45] if r.usure > 0.3 else None)


def volet(r, l, h, cle, d):
    """Une fenêtre close : cadre, deux volets de lattes, une barre."""
    b = r.avec(teinte='brun', usure=0.6, ton=0.42)
    for u in (-l / 2, l / 2 - 0.07):
        b.boite(u, u + 0.07, 0, h, 0, 0.05, 'fgd', long='y')
    for y in (0, h - 0.07):
        b.boite(-l / 2 - 0.05, l / 2 + 0.05, y, y + 0.07, 0, 0.06, 'fhbgd')
    v = r.avec(teinte=('jade', 'indigo', 'laque')[int(bruit(cle, 'v') * 3)], usure=0.7)
    for s in (-1, 1):
        for k in range(7):
            if bruit(cle, s, k) > 0.12:
                y = 0.1 + (h - 0.2) * k / 7
                v.place(s * l / 4, y, 0.02, rx=-24, ton=0.45 + 0.2 * bruit(cle, k, 't')).boite(-l / 4 + 0.05, l / 4 - 0.03, 0, (h - 0.2) / 7, -0.006, 0.006, 'fhb')
    b.place(0, h * 0.5, 0.055, rz=4).boite(-l / 2, l / 2, -0.035, 0.035, 0, 0.03, 'fhbgd')


def mur_planches(nom, L, H, d, dedans=True):
    """Un mur de planches, 0,24 d'épaisseur, peint dehors (z > 0), brut dedans ; des tôles clouées là où le bois a cédé."""
    o = Objet(nom, d)
    dehors = Rep(o, mat='bois', teinte='peinture', usure=0.62, mousse=0.5, ton=0.56)
    brut = Rep(o, mat='bois', teinte='brun', usure=0.4, mousse=0.25, ton=0.78)
    face(dehors, L, 0, H, 0.075, 'dehors')
    face(brut.place(ry=180), L, 0, H, 0.07, 'dedans', 0.24)
    pot = brut.avec(teinte='brun', ton=0.42, mousse=0.45)
    n = max(1, round(L / 2.4))
    for k in range(n + 1):
        u = min(L / 2 - 0.06, max(-L / 2 + 0.06, -L / 2 + L * k / n))
        pot.boite(u - 0.06, u + 0.06, 0, H, -MUR / 2, MUR / 2, 'frgd', long='y')
    for y in (0.0, H - 0.14):
        for z0, z1 in ((0.07, MUR / 2 - 0.008), (-MUR / 2 + 0.008, -0.07)):
            pot.boite(-L / 2, L / 2, y, y + 0.14, z0, z1, 'frhb')
    for k in range(n if H > 2.2 else 0):
        m, l = -L / 2 + L * (k + 0.5) / n, L / n
        if l > 1.5 and bruit(nom, k, 'f') > 0.35:
            volet(dehors.place(m, 1.15, 0.085), min(1.3, l - 0.5), 1.05, (nom, k), d)
        elif bruit(nom, k, 't') > 0.35:
            h = 0.7 + 0.5 * bruit(nom, k, 'h')
            t = dehors.avec(mat='tole', teinte=('acier', 'rouille', 'vert-de-gris')[int(bruit(nom, k, 'c') * 3)], usure=0.6).place(m, 0.35 + 0.8 * bruit(nom, k, 'y'), 0.098, rz=9 * (bruit(nom, k, 'r') - 0.5))
            t.boite(-l * 0.33, l * 0.33, 0, h, -0.004, 0.004, 'fhbgd')
    return o


def linteau_planches(nom, L, H, d):
    o = mur_planches(nom, L, H, d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.55, ton=0.45)
    r.boite(-L / 2, L / 2, -0.06, 0.08, -MUR / 2 - 0.03, MUR / 2 + 0.03, 'frhb')
    if L < 3:                                                # un rideau de toile noué sur le côté : on voit de loin où l'on entre
        t = r.avec(mat='toile', teinte=('drap', 'indigo', 'papier')[int(bruit(nom) * 3)], usure=0.5)
        s = -1 if bruit(nom, 'cote') < 0.5 else 1
        f = lambda a, b: (s * (L / 2 - 0.04 - 0.3 * a * (1 - 0.72 * math.sin(math.pi * min(1, b * 1.25) * 0.85))), -0.04 - 1.75 * b, MUR / 2 + 0.05 + 0.03 * math.sin(a * 14))
        t.nappe(f if s < 0 else lambda a, b: f(1 - a, b), 7, 6, 0.6, 1.75, souple=lambda a, b: b)
    return o


def toit_tole(nom, L, P, d):
    """Un toit bas de tôles ondulées sur chevrons, lesté de pierres, de planches et de filets ; le bloc fait 0,25 d'épaisseur, posé sur les murs."""
    o = Objet(nom, d)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.4, mousse=0.3, ton=0.55)
    ch = b.charte()
    for k, (a, c) in enumerate(rangs(L, 0.3)):
        carre(b, ch, (0, 0.1, 0), (1, 0, 0), (0, 0, 1), a, c - 0.01, -P / 2, P / 2, 'v', 0.25 * (bruit(nom, 'v', k) - 0.5))
    for k, (a, c) in enumerate(rangs(P, 1.1)):
        b.avec(ton=0.4).boite(-L / 2, L / 2, 0.0, 0.1, (a + c) / 2 - 0.05, (a + c) / 2 + 0.05, 'frbgd')
    haut = lambda z: 0.2 + 0.24 * (1 - abs(z) / (P / 2))
    for s in (-1, 1):
        for k, (a, c) in enumerate(rangs(L, 0.95)):
            for j in range(2):
                x = lambda q: bruit(nom, s, k, j, q)
                z0, z1 = P / 4 * j - 0.04, P / 4 * (j + 1) + 0.12
                t = b.avec(mat='tole', teinte=('acier', 'rouille', 'acier', 'vert-de-gris', 'rouille')[int(x('c') * 5)], usure=0.4 + 0.4 * x('u'), mousse=0.55, ton=0.5 + 0.2 * (x('t') - 0.5))
                e = 0.012 * (1 - j) + 0.01 * (k % 2) + 0.03 * x('e') * (x('d') > 0.75)
                A, B = (a - 0.05, haut(z1) + e, s * z1), (c + 0.05, haut(z1) + e, s * z1)
                D, E = (a - 0.05, haut(z0) + e, s * z0), (c + 0.05, haut(z0) + e, s * z0)
                t.poly((A, B, E, D) if s > 0 else (B, A, D, E))
                if j:
                    t.avec(ton=0.35).poly(((a - 0.05, haut(z1) + e - 0.03, s * z1), (c + 0.05, haut(z1) + e - 0.03, s * z1), B, A) if s > 0 else ((c + 0.05, haut(z1) + e - 0.03, s * z1), (a - 0.05, haut(z1) + e - 0.03, s * z1), A, B))
    for s in (-1, 1):
        for q in (-1, 1):                                    # les pignons
            pts = [(s * L / 2, 0.1, 0), (s * L / 2, 0.1, q * P / 2), (s * L / 2, 0.21, q * P / 2), (s * L / 2, 0.43, 0)]
            b.poly(pts if s * q < 0 else pts[::-1])
    b.boite(-L / 2 - 0.05, L / 2 + 0.05, 0.42, 0.47, -0.11, 0.11, 'frhgd')
    for k in range(int(L * P / 9)):
        x, z = (bruit(nom, k, 'px') - 0.5) * (L - 1), (bruit(nom, k, 'pz') - 0.5) * (P - 0.8)
        p = b.place(x, haut(z) + 0.02, z, ry=360 * bruit(nom, k, 'pr'))
        if k % 3 == 0:
            p.boite(-0.9, 0.9, 0, 0.04, -0.1, 0.1, 'frhgd')
        elif k % 3 == 1:
            p.avec(mat='toile', teinte='charbon', ton=0.3).tour([(0.17, 0), (0.31, 0), (0.33, 0.08), (0.3, 0.16), (0.18, 0.16), (0.17, 0)], 12)
        else:
            p.avec(mat='dalle', teinte='brut', mousse=0.6).tour([(0.0, 0), (0.15, 0.0), (0.17, 0.07), (0.1, 0.14), (0, 0.15)], 7)
    return o


def palissade(nom, L, H, d):
    """Des troncs serrés, liés sur deux lisses : le bout du tunnel."""
    o = Objet(nom, d)
    r = Rep(o, mat='ecorce', teinte='brun', usure=0.55, mousse=0.62, ton=0.42)
    for k, (a, b) in enumerate(rangs(L, 0.24)):
        h = H - 0.5 * bruit(nom, k)
        r.avec(ton=0.36 + 0.2 * bruit(nom, k, 't')).tube([((a + b) / 2, -0.3, 0), ((a + b) / 2, h - 0.2, 0), ((a + b) / 2, h, 0)], [0.125, 0.115, 0.02], 7)
    for y in (0.7, 2.3):
        for s in (-1, 1):
            r.avec(teinte='bambou').tube([(-L / 2, y, s * 0.13), (L / 2, y + 0.05, s * 0.13)], 0.045, 7, bouts=True)
    return o


def rambarde(nom, L, d, monte=0.0, laque=False):
    """Un garde-corps d'un mètre, ajouré. monte : ce dont il s'élève de x = -L/2 à +L/2, montants d'aplomb. laque : celui du restaurant, à croisillons."""
    o = Objet(nom, d)
    h = lambda u: monte * (u / L + 0.5)
    n = max(1, round(L / (1.5 if laque else 1.9)))
    if laque:
        r = Rep(o, mat='bois', teinte='laque', usure=0.45, mousse=0.3, ton=0.66)
        for k in range(n + 1):
            u = min(L / 2 - 0.05, max(-L / 2 + 0.05, -L / 2 + L * k / n))
            r.boite(u - 0.045, u + 0.045, 0, 1.0, -0.045, 0.045, 'frgd', long='y')
            r.avec(teinte='laiton', usure=0.3).boite(u - 0.055, u + 0.055, 1.0, 1.06, -0.055, 0.055, 'frgdh')
        for y, e in ((0.92, 0.04), (0.62, 0.02), (0.1, 0.03)):
            r.boite(-L / 2, L / 2, y - e, y + e, -0.035, 0.035, 'frhb')
        for k in range(n):
            a, b = -L / 2 + L * k / n + 0.05, -L / 2 + L * (k + 1) / n - 0.05
            m = (a + b) / 2
            for p, q in (((a, 0.36), (m, 0.6)), ((m, 0.6), (b, 0.36)), ((a, 0.36), (m, 0.12)), ((m, 0.12), (b, 0.36))):
                r.barre((*p, 0), (*q, 0), 0.028)
            r.avec(teinte='jade').boite(a, b, 0.71, 0.82, -0.012, 0.012, 'frhb')
        return o
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.45, ton=0.5)
    for k in range(n + 1):
        u = min(L / 2 - 0.05, max(-L / 2 + 0.05, -L / 2 + L * k / n))
        perche(r, (u, h(u) - 0.25, 0), (u + 0.03 * (bruit(nom, k) - 0.5), h(u) + 1.0, 0), 0.042, 7)
    for y, ray in ((0.92, 0.036), (0.5, 0.028)):
        for k in range(max(1, round(L / 4))):
            m = max(1, round(L / 4))
            a, b = -L / 2 + L * k / m, -L / 2 + L * (k + 1) / m
            if y < 0.6 and bruit(nom, 'casse', k) < 0.2:
                b = a + (b - a) * 0.45
            perche(r, (a, h(a) + y, 0.05), (b, h(b) + y - 0.03 * bruit(nom, k, y), 0.05), ray, 6)
    if monte == 0 and L > 2.5 and bruit(nom, 'filet') > 0.4:  # un filet mis à sécher
        a = (bruit(nom, 'fa') - 0.5) * (L - 2)
        filet(r.avec(teinte='corde'), a - 0.9, a + 0.9, 0.95, 0.2, 0.075)
    return o


def filet(r, u0, u1, haut, bas, z, maille=0.15, ventre=0.12):
    """Un filet pendu : des cordelettes croisées, assez grosses pour se voir à dix mètres."""
    m = max(2, round((u1 - u0) / maille / 1.4))
    y = lambda u, t: haut + (bas - haut) * t - ventre * math.sin(math.pi * (u - u0) / (u1 - u0)) * (0.4 + 0.6 * t)
    for s in (-1, 1):
        for k in range(-m // 2, m + m // 2 + 1):
            P = []
            for i in range(5):
                t = i / 4
                u = u0 + (u1 - u0) * (k / m + s * t * 0.45 + (0.0 if s > 0 else 0.0))
                if u0 - 1e-6 <= u <= u1 + 1e-6:
                    P.append((u, y(u, t), z + 0.03 * math.sin(5 * u + 3 * t)))
            for a, b in zip(P, P[1:]):
                r.avec(souple=0.35).barre(a, b, 0.011)
    for t in (0, 1):
        r.tube([(u, y(u, t), z) for u in (u0 + (u1 - u0) * i / 6 for i in range(7))], 0.013, 4)


# --- Rampes, escaliers, ponts --------------------------------------------------------------------------------------------------------------
def passerelle(nom, L, H, P, d, arche=False):
    """Une rampe de planches de L (au sol) × P qui monte de H vers +x ; des tasseaux tiennent le pied. Origine : au pied, au milieu."""
    o = Objet(nom, d)
    a, l = math.degrees(math.atan2(H, L)), math.hypot(L, H)
    b = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.4, ton=0.58)
    r = b.place(0, H / 2, 0, rz=a)
    lattes_sol(r, l, P, 'r', 0.27)
    for z in (-P / 2 + 0.09, P / 2 - 0.09):
        r.avec(ton=0.38).boite(-l / 2, l / 2, -0.3 if arche else -0.2, -0.045, z - 0.08, z + 0.08, 'frbgd')
    for k in range(int(l / 0.8)):
        r.place(-l / 2 + 0.5 + 0.8 * k, 0, 0, ton=0.7).boite(-0.03, 0.03, 0, 0.028, -P / 2 + 0.15, P / 2 - 0.15, 'gdh', long='w')
    if arche:                                                # les palées : deux pieux croisés, tous les trois mètres
        for x in (-3.2, -0.2, 2.8):
            y = H * (x / L + 0.5) - 0.3
            for z in (-P / 2 + 0.25, P / 2 - 0.25):
                b.avec(mat='ecorce', mousse=0.6, ton=0.4).tube([(x, -2.4, z * 1.12), (x, y, z)], 0.12, 8)
            if y > 0.5:
                b.avec(ton=0.4).barre((x, 0.1, -P / 2 + 0.2), (x, y - 0.1, P / 2 - 0.3), 0.07, 0.12)
                b.avec(ton=0.4).barre((x + 0.1, 0.1, P / 2 - 0.2), (x + 0.1, y - 0.1, -P / 2 + 0.3), 0.07, 0.12)
    return o


def tablier(nom, L, P, d):
    """Le haut du pont en arc : planches, longerons courbes, la clé peinte en rouge."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.5, mousse=0.35, ton=0.6)
    lattes_sol(r, L, P, 't', 0.27)
    for z in (-P / 2 + 0.1, 0, P / 2 - 0.1):
        r.avec(ton=0.4).boite(-L / 2, L / 2, -0.34, -0.045, z - 0.08, z + 0.08, 'frbgd')
    return o


def escalier(nom, L, H, P, d):
    """Un escalier droit, ouvert dessous, de L au sol, qui monte de H vers +x. Origine : au pied, au milieu."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.6, mousse=0.3, ton=0.6)
    n = round(H / 0.2)
    a, l = math.degrees(math.atan2(H, L)), math.hypot(L, H)
    for z in (-P / 2 + 0.05, P / 2 - 0.05):
        r.place(0, H / 2 - 0.14, z, rz=a, ton=0.45).boite(-l / 2, l / 2, -0.16, 0.12, -0.04, 0.04, 'frhbgd')
    for k in range(n):
        x, y = -L / 2 + L * (k + 0.5) / n, H * (k + 0.75) / n
        m = r.avec(teinte='brun', usure=0.7, ton=0.55 + 0.16 * (bruit(nom, k) - 0.5))
        m.boite(x - L / n * 0.62, x + L / n * 0.55, y - 0.05, y, -P / 2 + 0.09, P / 2 - 0.09, 'gdhb', long='w')
    return o


# --- Le bateau-restaurant -----------------------------------------------------------------------------------------------------------------
def mur_laque(nom, L, H, d):
    """Un pan de galerie : colonnes rouges, soubassement de panneaux, châssis à verres de couleur, frise dorée. Pareil des deux côtés."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.42, mousse=0.3, ton=0.7)
    r.boite(-L / 2, L / 2, 0, H, -0.045, 0.045, 'fr')
    n = max(1, round(L / 1.9))
    haut = H - 0.62
    for s in (0, 180):
        c = r.place(ry=s)
        c.avec(ton=0.5).boite(-L / 2, L / 2, 0, 0.16, 0.045, MUR / 2, 'fh')
        c.boite(-L / 2, L / 2, 0.84, 0.92, 0.045, 0.1, 'fhb')
        c.boite(-L / 2, L / 2, haut, haut + 0.09, 0.045, MUR / 2, 'fhb')
        c.avec(teinte='jade', usure=0.5).boite(-L / 2, L / 2, haut + 0.13, H - 0.14, 0.045, 0.07, 'f')
        c.avec(teinte='laiton', usure=0.25, ton=0.75).boite(-L / 2, L / 2, H - 0.12, H - 0.06, 0.045, 0.105, 'fhb')
        for k in range(n):
            a, b = -L / 2 + L * k / n + 0.13, -L / 2 + L * (k + 1) / n - 0.13
            if b - a < 0.3:
                continue
            c.avec(ton=0.52).boite(a + 0.05, b - 0.05, 0.26, 0.74, 0.045, 0.07, 'fhbgd')
            for u in (0.25, 0.75):                           # la frise : des pastilles dorées
                p = c.avec(teinte='laiton', usure=0.3, ton=0.75).place(a + (b - a) * u, (haut + H) / 2, 0.075, rx=90)
                p.tour([(0.12, -0.01), (0.12, 0.012), (0, 0.02)], 8)
            m = max(1, round((b - a) / 0.75))
            for q in range(m):
                if bruit(nom, k, q, 'fenetre') > 0.12:
                    manchou(c.place(a + (b - a) * q / m, 0.96, 0.06), (b - a) / m - 0.02, haut - 1.0, (nom, k, q, s), d * 0.75)
    for k in range(n + 1):
        u = min(L / 2 - 0.1, max(-L / 2 + 0.1, -L / 2 + L * k / n))
        c = r.place(u, ton=0.62)
        c.tour([(0.1, 0), (0.1, H)], 10)
        c.avec(teinte='laiton', usure=0.25).tour([(0.112, H - 0.6), (0.112, H - 0.5)], 10)
    return o


def linteau_laque(nom, L, H, d):
    """Au-dessus d'une porte du restaurant : une claire-voie dorée, et la toile rouge nouée qui dit l'entrée."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.42, mousse=0.3, ton=0.68)
    r.boite(-L / 2, L / 2, 0, 0.12, -MUR / 2, MUR / 2, 'frhb')
    r.boite(-L / 2, L / 2, H - 0.14, H, -MUR / 2, MUR / 2, 'frhb')
    for k, (a, b) in enumerate(rangs(L, 0.3)):
        for p, q in (((a, 0.12), (b, H - 0.14)), ((b, 0.12), (a, H - 0.14))):
            r.avec(teinte='laiton', usure=0.3, ton=0.7).barre((*p, 0), (*q, 0), 0.03)
    t = r.avec(mat='toile', teinte='chair', usure=0.35, ton=0.55)
    for s in (-1, 1):
        f = lambda a, b, s=s: (s * L / 2 * (1 - a), 0.0 - 0.42 * math.sin(math.pi * a) - 0.3 * b * (0.6 + 0.4 * math.sin(a * 9)), MUR / 2 + 0.05 + 0.03 * math.sin(a * 11 + 3 * b))
        t.nappe((lambda a, b, f=f: f(a, 1 - b)) if s < 0 else (lambda a, b, f=f: f(1 - a, 1 - b)), 9, 2, L / 2, 0.4, souple=lambda a, b: 1 - b)
        t.avec(ton=0.45).nappe(lambda a, b, s=s: (s * (L / 2 - 0.02 - 0.2 * a * b), -1.1 * (1 - b), MUR / 2 + 0.05 + 0.02 * math.sin(9 * a)) if s < 0 else (s * (L / 2 - 0.02 - 0.2 * (1 - a) * b), -1.1 * (1 - b), MUR / 2 + 0.05 + 0.02 * math.sin(9 * a)), 4, 4, 0.3, 1.1, souple=lambda a, b: 1 - b)
    return o


def plancher(nom, L, P, d, dessous=0.3, teinte='brun'):
    """Un étage : planches dessus, solives et plafond peint dessous."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte=teinte, usure=0.45, mousse=0.25, ton=0.6)
    lattes_sol(r, L, P, 'e', 0.22, 0.004, bosse=0.006)
    r.avec(teinte='noyer', ton=0.62).boite(-L / 2, L / 2, -0.14, -0.05, -P / 2, P / 2, 'b')
    r.avec(ton=0.42).boite(-L / 2, L / 2, -dessous, -0.02, -P / 2, P / 2, 'frgd')
    for k, (a, b) in enumerate(rangs(L, 0.95)):
        r.avec(ton=0.44).boite((a + b) / 2 - 0.06, (a + b) / 2 + 0.06, -dessous, -0.14, -P / 2, P / 2, 'gdb', long='w')
    return o


def colonne(nom, H, d):
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.4, mousse=0.25, ton=0.72)
    r.avec(mat='dalle', teinte='brut').tour([(0.2, 0), (0.24, 0.05), (0.24, 0.12), (0.17, 0.18)], 14)
    r.tour([(0.165, 0.18), (0.16, H - 0.4)], 14)
    r.avec(teinte='laiton', usure=0.25).tour([(0.175, H - 0.44), (0.175, H - 0.36)], 14)
    r.avec(teinte='jade').tour([(0.16, H - 0.36), (0.25, H - 0.08), (0.25, H)], 14)
    return o


def toit_tuiles(nom, L, P, d):
    """Le grand toit du restaurant : quatre pans creusés, coins relevés, faîtage à deux dragons ; débord de 1,2 m. Le bloc de 0,3 est dessous."""
    o = Objet(nom, d)
    t = Rep(o, mat='tuile', teinte='jade', usure=0.4, mousse=0.5, ton=0.62)
    r = Rep(o, mat='bois', teinte='laque', usure=0.4, mousse=0.3, ton=0.6)
    X, Z, F, H = L / 2 + 1.0, P / 2 + 1.0, L / 2 - 2.6, 2.5
    def pan(s, c, long):
        """s de -1 à 1 le long du bord, c de 0 (bord) à 1 (faîte)."""
        coin = 0.75 * max(0.0, abs(s) - 0.62) ** 2 / 0.144 * (1 - c) ** 2
        y = 0.12 + H * (0.30 * c + 0.70 * c * c) + coin
        return ((s * (X + (F - X) * c), y, Z * (1 - c)) if long else (s * Z * (1 - c), y, X + (F - X) * c))
    for ry, long, l in ((0, 1, 2 * X), (180, 1, 2 * X), (90, 0, 2 * Z), (270, 0, 2 * Z)):
        q = t.place(ry=ry)
        n, m = (26, 6) if long else (14, 6)
        q.nappe(lambda s, c: pan(2 * s - 1, c, long), n, m, l, 4.6)
        r.place(ry=ry, ton=0.5).nappe(lambda s, c: V(pan(1 - 2 * s, c * 0.4, long)) - V((0, 0.12, 0)), n, 2, l, 1.8)
        r.place(ry=ry, teinte='laiton', ton=0.7).nappe(lambda s, c: V(pan(2 * s - 1, 0, long)) + V((0, -0.14 + 0.14 * c, 0.01)), n, 1, l, 0.14)
        for k in range(round(l / 0.42)):                     # les rangs de tuiles canal
            s = -1 + 2 * (k + 0.5) / round(l / 0.42)
            pts = [V(pan(s if long else s, c / 5, long)) + V((0, 0.04, 0)) for c in range(6)]
            q.avec(ton=0.7).tube(pts, 0.055, 5)
    f = t.avec(ton=0.5)
    y = 0.12 + H
    f.bloc(-F - 0.2, F + 0.2, y - 0.05, y + 0.34, -0.13, 0.13, 0.03)
    for s in (-1, 1):
        f.tube([(s * (F + 0.1), y + 0.2, 0), (s * (F + 0.25), y + 0.7, 0), (s * (F - 0.1), y + 1.05, 0), (s * (F - 0.45), y + 0.9, 0)], [0.17, 0.14, 0.09, 0.02], 7)
        for z in (-1, 1):                                    # les arêtiers, qui se relèvent au coin
            f.tube([V(pan(1, c / 7, True)) * V((1, 0, 0)).x if False else V((s * pan(1, c / 7, True)[0], pan(1, c / 7, True)[1] + 0.08, z * pan(1, c / 7, True)[2])) for c in range(8)], [0.05] + [0.1] * 7, 6, bouts=True)
    r.avec(teinte='laiton', usure=0.2).tour([(0.0, y + 0.3), (0.2, y + 0.4), (0.26, y + 0.6), (0.14, y + 0.8), (0.18, y + 0.92), (0, y + 1.25)], 10)
    r.avec(teinte='noyer', ton=0.6).boite(-L / 2, L / 2, 0, 0.3, -P / 2, P / 2, 'frgdb')
    return o


# --- La jonque ----------------------------------------------------------------------------------------------------------------------------
def coque_jonque(nom, L, H, P, d):
    """La coque, pleine sous le pont : bordés, préceintes, l'œil peint à l'avant (côté -x), le sabord crevé. Origine : au milieu, à sa ligne d'eau -1,6."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.55, ton=0.42)
    for ry, l, p in ((0, L, P), (180, L, P), (90, P, L), (270, P, L)):
        f, ch = r.place(ry=ry), r.charte()
        for k in range(10):
            y0, y1 = H * k / 10, H * (k + 1) / 10
            z = p / 2 + 0.01 * (k % 2)
            for j, (a, b) in enumerate(rangs(l, 4.3)):
                carre(f, ch, (0, 0, z), (1, 0, 0), (0, 1, 0), a, b - 0.012, y0 + 0.008, y1, ton=0.3 * (bruit(nom, ry, k, j) - 0.5))
        for y in (H - 0.35, H - 1.2):
            f.avec(teinte='laque', usure=0.7).bloc(-l / 2 - 0.05, l / 2 + 0.05, y, y + 0.17, p / 2 - 0.02, p / 2 + 0.09, 0.02, 'fhb')
        for k, (a, b) in enumerate(rangs(l, 2.2)):
            f.avec(ton=0.34).boite((a + b) / 2 - 0.08, (a + b) / 2 + 0.08, H - 1.05, H - 0.02, p / 2, p / 2 + 0.07, 'fgd', long='y')
    for s in (-1, 1):                                        # les yeux de la jonque
        e = r.place(-L / 2 + 1.7, H - 0.76, s * (P / 2 + 0.02), rx=90 * s)
        e.avec(teinte='ivoire', usure=0.3, ton=0.8).tour([(0.36, 0), (0.34, 0.07), (0, 0.08)] if s > 0 else [(0.36, 0), (0.34, 0.07), (0, 0.08)], 16)
        e.avec(teinte='charbon', usure=0.2, ton=0.2).place(0, 0.075, 0).tour([(0.18, 0), (0.16, 0.03), (0, 0.035)], 12)
    return o


def mat(nom, H, d):
    """Le grand mât et ce qui reste de sa voile lattée, brune, déchirée ; rien sous 3 m."""
    o = Objet(nom, d)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.5, mousse=0.35, ton=0.55)
    b.tube([(0, 0, 0), (0, H * 0.6, 0), (0.1, H, 0)], [0.27, 0.22, 0.12], 12, bouts=True)
    for y in (0.5, 3.0, H * 0.62):
        b.avec(mat='rouille', teinte='brut').tour([(0.28 - 0.008 * y, y), (0.29 - 0.008 * y, y + 0.02), (0.29 - 0.008 * y, y + 0.1), (0.28 - 0.008 * y, y + 0.12)], 12)
    t = b.avec(mat='toile', teinte='laque', usure=0.55, ton=0.6)
    n, bas, haut = 6, 3.4, H - 0.6
    def lisse(k, s):
        y = bas + (haut - bas) * k / n
        l = 4.6 - 0.28 * k
        return V((0.3 + (s - 0.24) * l, y + 0.9 * (s - 0.24) * (0.4 + k / n), 0.24 + 0.35 * math.sin(math.pi * s)))
    for k in range(n + 1):
        perche(b.avec(mat='ecorce', teinte='bambou'), lisse(k, -0.02), lisse(k, 1.02), 0.045, 6)
    for k in range(n):
        for j in range(4):
            if bruit(nom, k, j) < 0.1:
                continue
            q = 1.0 if bruit(nom, k, j, 'q') > 0.35 else 0.45
            f = lambda s, c, k=k, j=j, q=q: lisse(k + 1, (j + s) / 4) * (c * q + 1 - q) + lisse(k, (j + s) / 4) * (1 - (c * q + 1 - q)) + V((0, 0, 0.16 * math.sin(math.pi * c)))
            t.avec(ton=0.52 + 0.16 * bruit(nom, k, j, 't')).nappe(f, 2, 3, 1.1, 1.0, souple=lambda s, c: 0.5 * math.sin(math.pi * c))
    c = b.avec(mat='ecorce', teinte='corde', ton=0.5)
    a = math.radians(20)                                     # le mât est posé tourné de 20° : les haubans vont à la lisse, écrite dans le repère du pont (village.ts)
    for u, w in ((-6.5, -5.94), (-6.5, 5.94), (6.4, -5.94), (3.4, 5.94)):
        x, z = u * math.cos(a) - w * math.sin(a), u * math.sin(a) + w * math.cos(a)
        c.tube([(0.05, H - 1.2, 0), (x, 0.96, z)], 0.02, 4)
    return o


# --- Le chantier ---------------------------------------------------------------------------------------------------------------------------
def coque_cale(nom, L, H, P, d):
    """Un bateau en construction sur sa cale : la quille, les membrures debout, les bordés montés jusqu'à mi-hauteur."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='sciage', usure=0.25, mousse=0.25, ton=0.6)
    def flanc(u, v):
        """u de -1 à 1 (l'avant), v de 0 (quille) à 1 (plat-bord) : la demi-largeur et la hauteur."""
        l = P / 2 * (1 - 0.72 * abs(u) ** 4) * min(1, 0.35 + 0.95 * v ** 0.6)
        return l, 0.35 + (H - 0.42) * v + 0.1 * u * u * v
    r.avec(teinte='brun', ton=0.4).boite(-L / 2, L / 2, 0.14, 0.4, -0.13, 0.13, 'frgdhb')
    for k in range(9):
        u = -0.94 + 1.88 * k / 8
        for s in (-1, 1):
            r.avec(ton=0.5).tube([(u * L / 2, flanc(u, v / 5)[1], s * (flanc(u, v / 5)[0] - 0.07)) for v in range(6)], 0.06, 5)
    for s in (-1, 1):
        for j in range(8):
            a, b = -0.97, 0.97
            if j > 4:
                a, b = (-0.97, 0.2 - 0.35 * bruit(nom, s, j)) if bruit(nom, s, j, 'c') > 0.4 else (-0.35, 0.97)
            f = lambda t, c, s=s, j=j, a=a, b=b: (lambda u: (u * L / 2, flanc(u, (j + c * 0.96) / 8)[1], s * flanc(u, (j + c * 0.96) / 8)[0]))(a + (b - a) * (t if s > 0 else 1 - t))
            r.avec(ton=0.5 + 0.26 * bruit(nom, s, j, 't')).nappe(f, 12, 1, L * (b - a) / 2, 0.24)
            r.avec(ton=0.4).nappe(lambda t, c, f=f: V(f(1 - t, c)) + V((0, 0, -s * 0.03)), 12, 1, L * (b - a) / 2, 0.24)
    for x in (-L * 0.36, -L * 0.12, L * 0.12, L * 0.36):     # les tins et les étais
        r.avec(teinte='brun', ton=0.36).boite(x - 0.12, x + 0.12, 0, 0.16, -P / 2 + 0.2, P / 2 - 0.2, 'gdhfr', long='w')
        for s in (-1, 1):
            r.avec(teinte='brun', ton=0.4).barre((x, 0.02, s * (P / 2 - 0.03)), (x, 1.25, s * (P / 2 - 0.35)), 0.09)
    return o


def coque_retournee(nom, L, H, P, d):
    """Une vieille coque, quille en l'air, sur des chevalets bas ; le calfat y a laissé son seau et ses bandes de poix."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='indigo', usure=0.72, mousse=0.55, ton=0.5)
    def f(s, t):
        u, a = 2 * s - 1, math.pi * t
        k = (1 - 0.8 * abs(u) ** 5)
        c = math.cos(a)
        return (u * L / 2, 0.16 + (H - 0.28) * (0.55 + 0.45 * k) * abs(math.sin(a)) ** 0.62, P / 2 * k * (abs(c) ** 0.72) * (1 if c > 0 else -1))
    for j in range(12):
        r.avec(ton=0.42 + 0.22 * bruit(nom, j)).nappe(lambda s, c, j=j: f(s, (j + 0.97 * c) / 12), 16, 1, L, 0.55)
    r.avec(teinte='brun', ton=0.45).tube([V(f(k / 12, 0.5)) + V((0, 0.03, 0)) for k in range(13)], 0.075, 6, bouts=True)
    for k in range(5):
        x = (bruit(nom, 'x', k) - 0.5) * 0.7 + 0.5
        t = 0.2 + 0.6 * bruit(nom, 't', k)
        r.avec(teinte='charbon', ton=0.25, usure=0.2).nappe(lambda s, c: V(f(x + (s - 0.5) * 0.16, t + (c - 0.5) * 0.03)) * 1.004, 4, 1, 1.8, 0.12)
    for x in (-L * 0.33, 0, L * 0.33):
        r.avec(teinte='brun').boite(x - 0.12, x + 0.12, 0, 0.17, -P / 2 + 0.12, P / 2 - 0.12, 'gdfrhb', long='w')
    return o


def echafaudage(nom, L, P, d, pieds, haut):
    """Une travée d'échafaudage : des planches brutes sur des perches ; `pieds` : les coins (x, z) qui descendent au sol."""
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='sciage', usure=0.35, mousse=0.25, ton=0.55)
    lattes_sol(r, L, P, 'e', 0.3, 0.02, bosse=0.02)
    b = r.avec(mat='ecorce', teinte='bambou', ton=0.5)
    for z in (-P / 2 + 0.15, 0, P / 2 - 0.15):
        b.tube([(-L / 2, -0.13, z), (L / 2, -0.13, z)], 0.06, 7, bouts=True)
    for x, z in pieds:
        perche(b, (x, -haut, z), (x, 0.12, z), 0.06, 8)
        perche(b.avec(ton=0.42), (x, -haut + 0.1, z), (x * 0.1, -0.2, z), 0.04, 6)
    return o


# --- La pêche -------------------------------------------------------------------------------------------------------------------------------
def poisson(r, l, cle, teinte='porcelaine'):
    """Un poisson couché le long de x."""
    r = r.avec(mat='acier', teinte=teinte, usure=0.3, ton=0.6 + 0.2 * bruit(cle))
    P = lambda s, a: (l * (s - 0.5), 0.13 * l * math.sin(math.pi * min(1, s * 1.12 + 0.05)) ** 0.8 * math.cos(a) * 0.6, 0.2 * l * math.sin(math.pi * min(1, s * 1.1 + 0.06)) ** 0.8 * math.sin(a))
    r.nappe(lambda s, t: P(s * 0.9, 2 * math.pi * t), 5, 6, l, l * 0.5)
    r.tri(r.charte(), ((l * 0.36, 0.01, 0), (l * 0.52, 0.01, l * 0.13), (l * 0.52, 0.01, -l * 0.13)), ((0, 0), (0.1, 0.1), (0.1, -0.1)))


def caisses_poisson(d):
    """Des caisses à poisson en trois rangs, 3 × 1,2 × 1,6 m ; de la glace et des queues dans celles du haut."""
    o = Objet('caisses-poisson', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.5, mousse=0.4, ton=0.6)
    for k, x in enumerate((-1.0, 0.0, 1.0)):
        for j in range(4 if k != 1 else 3):
            for q in (-0.3, 0.3):
                c = b.place(x + 0.05 * (bruit(k, j, q) - 0.5), 0.4 * j, q, ry=4 * (bruit(k, j, q, 'r') - 0.5), teinte=('brun', 'jade', 'indigo', 'brun')[int(4 * bruit(k, j, q, 't'))], ton=0.5 + 0.2 * bruit(k, j, q, 'n'))
                for y in (0.02, 0.21):
                    c.boite(-0.48, 0.48, y, y + 0.155, 0.255, 0.28, 'fhb'); c.boite(-0.48, 0.48, y, y + 0.155, -0.28, -0.255, 'rhb')
                    c.boite(0.455, 0.48, y, y + 0.155, -0.28, 0.28, 'dhb'); c.boite(-0.48, -0.455, y, y + 0.155, -0.28, 0.28, 'ghb')
                for u in (-0.46, 0.42):
                    for w in (-0.27, 0.23):
                        c.avec(teinte='noyer').boite(u, u + 0.04, 0, 0.39, w, w + 0.04, 'frgdh', long='y')
                haut = j == (3 if k != 1 else 2)
                c.avec(ton=0.3).boite(-0.455, 0.455, 0.04, 0.3 if haut else 0.35, -0.255, 0.255, 'h')
                for p in range(5 if haut else 0):
                    poisson(c.place(-0.3 + 0.15 * p, 0.32, 0.04 * (p % 3 - 1), ry=80 + 24 * bruit(k, q, p), rx=10), 0.42, (k, q, p))
    o.volume((0, 0.8, 0), (3, 1.6, 1.2))
    return o


def sechoir_filets(d):
    """Un filet pendu entre trois perches, 4 × 0,7 × 1,9 m, avec ses flotteurs : on tire à travers, on s'y cache mal."""
    o = Objet('sechoir-filets', d)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.35, ton=0.5)
    for x in (-1.9, 0, 1.9):
        for s in (-1, 1):
            perche(b, (x, 0, s * 0.32), (x + 0.02, 1.95, -s * 0.05), 0.036, 6)
    perche(b, (-2, 1.82, 0), (2, 1.86, 0), 0.04, 6)
    filet(b.avec(teinte='corde', ton=0.5), -1.85, -0.05, 1.8, 0.35, 0.09)
    filet(b.avec(teinte='vert-de-gris', ton=0.45), 0.1, 1.85, 1.8, 0.5, 0.06, 0.13)
    for k in range(7):
        x = -1.7 + 0.55 * k
        b.avec(mat='bois', teinte='chair' if k % 3 == 0 else 'ivoire', usure=0.35).place(x, 1.72 - 0.05 * (k % 2), 0.13).tour([(0, -0.07), (0.055, -0.05), (0.07, 0), (0.055, 0.05), (0, 0.07)], 8)
    for q in range(3):                                       # le tas au pied : il arrête le regard, comme le bloc
        b.avec(teinte='corde', ton=0.4).tube([(1.6 * math.cos(a) + 0.1 * bruit(q, i), 0.05 + 0.09 * q, 0.22 * math.sin(a)) for i, a in ((i, 2 * math.pi * i / 14) for i in range(15))], 0.075, 6)
    o.volume((0, 0.95, 0), (4, 1.9, 0.7))
    return o


def sechoir_poisson(d):
    """Des poissons ouverts qui sèchent sur trois claies inclinées, 3 × 0,7 × 1,7 m."""
    o = Objet('sechoir-poisson', d)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.35, ton=0.5)
    for x in (-1.42, 0, 1.42):
        for s in (-1, 1):
            perche(b, (x, 0, s * 0.3), (x, 1.68, s * 0.3), 0.036, 6)
    for j, y in enumerate((0.45, 1.0, 1.55)):
        for s in (-1, 1):
            perche(b, (-1.5, y + 0.06 * s, s * 0.27), (1.5, y + 0.06 * s, s * 0.27), 0.026, 5)
        c = b.place(0, y, 0, rx=-12)
        c.avec(mat='vannerie', teinte='bambou', ton=0.55).boite(-1.45, 1.45, 0, 0.018, -0.3, 0.3, 'hbfr')
        for k in range(13):
            if bruit(j, k) > 0.18:
                poisson(c.place(-1.32 + 0.22 * k, 0.05, 0.02 * (k % 2), ry=90 + 14 * (bruit(j, k, 'r') - 0.5)), 0.44, (j, k), ('porcelaine', 'cuir', 'papier')[int(3 * bruit(j, k, 't'))])
    o.volume((0, 0.85, 0), (3, 1.7, 0.7))
    return o


def nasse(r, l, ray, cle):
    """Une nasse d'osier couchée le long de x : cerceaux, côtes, le col en entonnoir."""
    prof = lambda s: ray * (0.55 + 0.45 * math.sin(math.pi * (0.18 + 0.68 * s)))
    for k in range(5):
        s = k / 4
        r.tube([(l * (s - 0.5), prof(s) * math.cos(a), prof(s) * math.sin(a)) for a in (2 * math.pi * i / 12 for i in range(13))], 0.016, 4)
    for q in range(14):
        a = 2 * math.pi * q / 14
        r.avec(ton=0.45 + 0.15 * (q % 2)).tube([(l * (k / 4 - 0.5), prof(k / 4) * math.cos(a), prof(k / 4) * math.sin(a)) for k in range(5)], 0.011, 3)
    r.avec(mat='vannerie', ton=0.35).nappe(lambda s, t: (l * (0.5 - 0.3 * s), prof(1) * (1 - 0.7 * s) * math.cos(-2 * math.pi * t), prof(1) * (1 - 0.7 * s) * math.sin(-2 * math.pi * t)), 1, 10, 0.4, 1.5)


def nasses(d):
    """Des nasses empilées, 2,6 × 1,4 × 1,3 m."""
    o = Objet('nasses', d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.4, ton=0.55)
    for k, (x, y, z, ry) in enumerate(((-0.62, 0.33, -0.34, 4), (0.62, 0.33, -0.34, -5), (-0.62, 0.33, 0.35, -3), (0.62, 0.33, 0.35, 184), (-0.55, 0.92, 0.0, 6), (0.66, 0.92, 0.02, 176))):
        nasse(r.place(x, y, z, ry=ry, teinte='bambou' if k % 2 else 'corde'), 1.2, 0.33, k)
    r.avec(teinte='corde').tube([(-1.25, 0.02, 0.62), (-0.4, 0.9, 0.5), (0, 1.32, 0), (0.5, 0.9, -0.5), (1.2, 0.02, -0.64)], 0.018, 4)
    o.volume((0, 0.65, 0), (2.6, 1.3, 1.4))
    return o


def pirogue(d):
    """Une pirogue de 3,8 m creusée d'un tronc : deux bancs, une pagaie, une corde. y = 0 est sa ligne d'eau."""
    o = Objet('pirogue', d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.65, mousse=0.5, ton=0.42)
    L, B = 1.9, 0.4
    lb = lambda u: max(0.02, B * (1 - abs(u) ** 3.4))
    yb = lambda u: 0.26 + 0.2 * abs(u) ** 3
    fond = lambda u: -0.2 + 0.36 * abs(u) ** 3
    for s in (-1, 1):
        for j in range(2):
            f = lambda t, c, j=j, s=s: (lambda u, q: (u * L, fond(u) + (yb(u) - fond(u)) * q, s * lb(u) * (0.7 + 0.3 * q)))((2 * t - 1) * s, (j + c) / 2)
            r.avec(ton=0.38 + 0.1 * j).nappe(f, 12, 1, 3.8, 0.24)
            r.avec(ton=0.3).nappe(lambda t, c, f=f, s=s: V(f(1 - t, c)) - V((0, 0, 0.03 * s)), 12, 1, 3.8, 0.24)
        r.avec(teinte='noyer', usure=0.75).tube([(u * L, yb(u) + 0.005, s * lb(u)) for u in (-1 + k / 6 for k in range(13))], 0.024, 5)
    # Le fond est au-dessus de l'eau : plus bas, la rivière passait dans la coque.
    r.avec(ton=0.32).nappe(lambda s, t: (lambda u: (u * L * 0.97, max(0.05, fond(u) + 0.03), (0.5 - t) * 2 * lb(u) * 0.88))(2 * s - 1), 12, 1, 3.7, 0.7)
    for x in (-0.85, 0.8):
        r.avec(ton=0.6).boite(x - 0.1, x + 0.1, 0.17, 0.205, -0.35, 0.35, 'gdhb', long='w')
    r.avec(ton=0.62).barre((-0.7, 0.24, 0.1), (0.75, 0.24, -0.08), 0.03)
    r.avec(ton=0.6).boite(0.7, 1.15, 0.225, 0.25, -0.16, 0.0, 'frgdhb')
    r.avec(mat='ecorce', teinte='corde').tube([(1.4 + 0.12 * math.cos(a), 0.09 + 0.012 * a, 0.12 * math.sin(a)) for a in (0.7 * k for k in range(28))], 0.018, 4)
    return o


def sous_dalle(nom, d):
    """La terre tassée sous les dalles du quai, 4 × 4 m : entre deux pierres on la voit, jamais l'eau."""
    o = Objet(nom, d)
    Rep(o, mat='vase', mousse=0.3, ton=0.3).boite(-2, 2, -0.5, -0.09, -2, 2, 'hfrgd', pas=2)
    return o


def barque(d):
    """Un sampan de 5,4 m, amarré : fond plat, bancs, son demi-tonneau de nattes. Il flotte : y = 0 est sa ligne d'eau."""
    o = Objet('barque', d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.45, ton=0.5)
    L, B = 2.7, 0.78
    lb = lambda u: B * (1 - 0.55 * abs(u) ** 3.2)
    yb = lambda u: 0.36 + 0.42 * abs(u) ** 3
    fond = lambda u: -0.28 + 0.5 * abs(u) ** 3.4
    for s in (-1, 1):
        for j in range(3):
            p = lambda u, c: (u * L, fond(u) + (yb(u) - fond(u)) * c, s * lb(u) * (0.78 + 0.22 * c))
            f = lambda t, c, j=j: p((2 * t - 1) * s, (j + c * 0.97) / 3)
            r.avec(teinte='brun' if j < 2 else 'jade', ton=0.42 + 0.16 * bruit(s, j)).nappe(f, 12, 1, 5.4, 0.24)
            r.avec(ton=0.36).nappe(lambda t, c, f=f: V(f(1 - t, c)) + V((0, 0, -0.035 * s)), 12, 1, 5.4, 0.24)
        r.avec(teinte='noyer', usure=0.75).tube([(u * L, yb(u) + 0.01, s * lb(u)) for u in (-1 + k / 6 for k in range(13))], 0.032, 5)
    # Le plancher est au-dessus de l'eau : plus bas, le plan de la rivière passait dans la coque (porteur, 2026-12-31).
    r.avec(ton=0.4).nappe(lambda s, t: (lambda u, y: (u * L * 0.985, y, (0.5 - t) * 2 * lb(u) * (0.78 + 0.22 * (y - fond(u)) / (yb(u) - fond(u))) * 0.99))(2 * s - 1, max(0.07, fond(2 * s - 1) + 0.05)), 12, 1, 5.3, 1.3)
    for e in (-1, 1):
        r.avec(teinte='noyer').boite(e * L - 0.05, e * L + 0.05, fond(1) + 0.02, yb(1) + 0.03, -lb(1), lb(1), 'frgdh')
    for x in (-1.75, 1.65):
        r.avec(ton=0.62).boite(x - 0.13, x + 0.13, 0.22, 0.26, -0.68, 0.68, 'gdhb', long='w')
    t = r.avec(mat='vannerie', teinte='bambou', ton=0.55, usure=0.5)
    arc = lambda x, a, e=0.0: (x, 0.3 + (0.92 + e) * math.sin(a), -(0.72 + e) * math.cos(a))
    for k, (a, b) in enumerate(((-1.2, -0.3), (-0.38, 0.5), (0.42, 1.3))):
        e = 0.03 * (k % 2)
        t.nappe(lambda s, c: arc(a + (b - a) * s, math.pi * (1 - c), e), 2, 9, 0.9, 2.4)
        t.avec(ton=0.35).nappe(lambda s, c: arc(a + (b - a) * s, math.pi * c, e - 0.02), 2, 9, 0.9, 2.4)
    for x in (-1.2, 0, 1.3):
        r.avec(mat='ecorce', teinte='bambou').tube([arc(x, math.pi * k / 9, 0.045) for k in range(10)], 0.022, 5)
    perche(r.avec(mat='ecorce', teinte='bambou'), (-2.6, 0.72, 0.35), (2.2, 0.55, 0.62), 0.03, 6)
    r.avec(mat='toile', teinte='chair', usure=0.3).place(1.42, 0.98, 0).tour([(0.05, -0.17), (0.13, -0.1), (0.15, 0), (0.13, 0.1), (0.05, 0.17)], 10)
    return o


def tonneaux(d):
    """Trois tonneaux et un baril couché, 1,9 × 1,2 × 1,1 m."""
    o = Objet('tonneaux', d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.4, ton=0.55)
    def un(q, h, ray, cle):
        ch, n = q.charte(), 14
        q.tour([(ray * 0.86, 0), (ray * 0.96, h * 0.2), (ray, h * 0.5), (ray * 0.96, h * 0.8), (ray * 0.86, h)], n)
        q.avec(ton=0.42).tour([(ray * 0.86, h), (ray * 0.8, h), (ray * 0.8, h - 0.05), (0, h - 0.05)], n)
        for y, k in ((h * 0.12, 0.93), (h * 0.3, 0.995), (h * 0.7, 0.995), (h * 0.88, 0.93)):
            q.avec(mat='rouille', teinte='brut').tour([(ray * k, y - 0.03), (ray * k + 0.012, y - 0.025), (ray * k + 0.012, y + 0.025), (ray * k, y + 0.03)], n)
    un(r.place(-0.6, 0, -0.2), 1.05, 0.34, 0); un(r.place(0.12, 0, -0.24, ton=0.48), 1.05, 0.34, 1); un(r.place(-0.2, 0, 0.32, ton=0.62), 0.8, 0.27, 2)
    un(r.place(0.36, 0.32, 0.12, rz=-90, ton=0.5), 0.56, 0.31, 3)
    o.volume((0, 0.55, 0), (1.9, 1.1, 1.2))
    return o


def cordages(d):
    """Des cordages lovés et un grappin : à plat, on marche dessus."""
    o = Objet('cordages', d)
    r = Rep(o, mat='ecorce', teinte='corde', usure=0.4, mousse=0.4, ton=0.52)
    for x, z, n, ray in ((0, 0, 5, 0.34), (0.75, 0.2, 3, 0.25)):
        r.tube([(x + (ray + 0.02 * math.sin(3 * a)) * math.cos(a), 0.03 + 0.045 * a / (2 * math.pi), z + ray * math.sin(a)) for a in (2 * math.pi * k / 12 for k in range(12 * n + 1))], 0.026, 5)
    r.tube([(0.34, 0.03, 0), (0.5, 0.025, -0.5), (0.1, 0.025, -0.8), (-0.5, 0.025, -0.65), (-0.8, 0.025, -0.2)], 0.026, 5)
    f = r.avec(mat='rouille', teinte='brut', usure=0.6)
    for k in range(4):
        a = math.pi / 2 * k
        f.tube([(-0.8, 0.05, -0.2), (-0.95 - 0.12, 0.08 + 0.09 * math.sin(a), -0.2 + 0.12 * math.cos(a)), (-0.88, 0.09 + 0.15 * math.sin(a), -0.2 + 0.2 * math.cos(a))], [0.022, 0.018, 0.006], 5)
    return o


def viviers(d):
    """Quatre bacs de verre et de fer où le restaurant garde ses poissons vivants, 4 × 1,2 × 1 m."""
    o = Objet('viviers', d)
    f = Rep(o, mat='rouille', teinte='acier', usure=0.5, mousse=0.45, ton=0.5)
    for k, x in enumerate((-1.5, -0.5, 0.5, 1.5)):
        q = f.place(x, 0, 0)
        for a in (-0.47, 0.47):
            for b in (-0.57, 0.57):
                q.boite(a - 0.02, a + 0.02, 0, 1.0, b - 0.02, b + 0.02, 'frgdh', long='y')
        for y in (0.22, 0.98):
            for b in (-0.57, 0.57):
                q.boite(-0.47, 0.47, y - 0.02, y + 0.02, b - 0.02, b + 0.02, 'frhb')
            for a in (-0.47, 0.47):
                q.boite(a - 0.02, a + 0.02, y - 0.02, y + 0.02, -0.57, 0.57, 'gdhb')
        q.avec(mat='beton', teinte='ciment').boite(-0.46, 0.46, 0.0, 0.24, -0.55, 0.55, 'frgdh')
        casse = k == 2
        q.avec(mat='verre', teinte='verre-bleu' if k % 2 else 'verre-vert', usure=0.2, ton=0.55, mousse=0.6).boite(-0.45, 0.45, 0.24, 0.4 if casse else 0.86, -0.55, 0.55, 'frgdh')
        for p in range(0 if casse else 3):
            poisson(q.place(-0.25 + 0.25 * p, 0.868, 0.3 * (bruit(k, p) - 0.5), ry=360 * bruit(k, p, 'r')), 0.34, (k, p), ('chair', 'cuivre', 'porcelaine')[int(3 * bruit(k, p, 't'))])
    f.avec(mat='toile', teinte='charbon').tube([(-1.9, 1.02, -0.4), (-0.6, 1.08, -0.45), (0.7, 1.04, -0.38), (1.9, 1.06, -0.42)], 0.022, 5)
    o.volume((0, 0.5, 0), (4, 1, 1.2))
    return o


def lanterne(r, cle, ray=0.2, eteinte=False):
    """Une lanterne de soie rouge, ses côtes, ses pompons ; pendue par y = 0."""
    t = r.avec(mat='toile', teinte='chair', usure=0.3, ton=0.72)
    n, h = 10, ray * 1.5
    t.tour([(ray * (0.35 + 0.65 * math.sin(math.pi * (0.1 + 0.8 * k / 6))), -0.12 - h + h * k / 6) for k in range(7)], n)
    l = r.avec(mat='bois', teinte='laiton', usure=0.25, ton=0.7)
    for y in (-0.12, -0.12 - h):
        l.tour([(ray * 0.4, y - 0.025), (ray * 0.52, y - 0.02), (ray * 0.52, y + 0.02), (0, y + 0.03)], 8)
    r.avec(mat='ecorce', teinte='corde').tube([(0, 0, 0), (0, -0.12, 0)], 0.008, 3)
    t.avec(ton=0.5, souple=0.6).tour([(0.035, -0.12 - h - 0.24), (0.028, -0.12 - h - 0.04), (0.012, -0.12 - h)], 6)


def lanternes(d):
    """Cinq lanternes rouges sur une perche, le long d'une galerie, à 3 m du sol."""
    o = Objet('lanternes', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.4, ton=0.6)
    r.boite(-2.4, 2.4, -0.03, 0.03, 0.2, 0.26, 'frhbgd')
    for s in (-1, 1):
        r.boite(s * 2 - 0.03, s * 2 + 0.03, -0.03, 0.03, -0.1, 0.2, 'gdhb')
    for k in range(5):
        lanterne(r.place(-2.0 + k, -0.03, 0.23, rz=4 * (bruit(k) - 0.5)), k, 0.2 if k != 2 else 0.26)
    return o


def lampion(d):
    """La lanterne allumée d'une salle, pendue au plafond."""
    o = Objet('lampion', d)
    lanterne(Rep(o, mat='bois', teinte='laque', mousse=0.2, ton=0.6), 'lampion', 0.21)
    return o


def auvent(nom, L, d, teinte):
    """Un auvent de toile sur deux perches au-dessus d'une porte, à 2,5 m : il part du mur (z = 0) et descend vers le dehors."""
    o = Objet(nom, d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.35, ton=0.5)
    for s in (-1, 1):
        perche(r, (s * (L / 2 - 0.1), 0.62, 0.0), (s * (L / 2 - 0.05), 0.08, 1.75), 0.032, 6)
        perche(r, (s * (L / 2 - 0.1), 0.02, 0.02), (s * (L / 2 - 0.05), 0.12, 1.6), 0.026, 6)
    perche(r, (-L / 2, 0.1, 1.72), (L / 2, 0.12, 1.72), 0.034, 6)
    t = r.avec(mat='toile', teinte=teinte, usure=0.55, ton=0.62)
    f = lambda s, c: ((s - 0.5) * L, 0.68 - 0.54 * c - 0.10 * math.sin(math.pi * c) * (0.6 + 0.4 * math.sin(6 * s)), 0.02 + 1.76 * c)
    t.nappe(lambda s, c: f(s, 1 - c), 6, 5, L, 1.8)
    t.avec(ton=0.4).nappe(lambda s, c: V(f(s, c)) + V((0, -0.02, 0)), 6, 5, L, 1.8)
    t.nappe(lambda s, c: ((s - 0.5) * L, 0.12 - 0.26 * (1 - c) * (0.75 + 0.25 * math.cos(s * 2 * math.pi * round(L / 0.45))), 1.80), 18, 1, L, 0.26, souple=lambda s, c: 1 - c)
    return o


def enseigne(d):
    """L'enseigne du restaurant : une carpe dorée sur un panneau noir. Une image, pas des mots : elle se comprend de loin."""
    o = Objet('enseigne', d)
    r = Rep(o, mat='bois', teinte='charbon', usure=0.3, mousse=0.3, ton=0.3)
    r.bloc(-1.7, 1.7, 0, 1.0, 0, 0.09, 0.03)
    g = r.avec(teinte='laiton', usure=0.15, ton=0.95)
    for a in ((-1.62, 1.62, 0.04, 0.1), (-1.62, 1.62, 0.9, 0.96)):
        g.boite(*a, 0.09, 0.12, 'fhbgd')
    corps = lambda s: 0.27 * math.sin(math.pi * min(1, 0.12 + s * 0.92)) ** 0.75
    y = lambda s: 0.5 + 0.08 * math.sin(5.5 * s)
    g.nappe(lambda s, t: (-1.05 + 1.75 * s, y(s) + corps(s) * math.cos(math.pi * (1 - t)), 0.1 + 0.55 * corps(s) * math.sin(math.pi * t)), 12, 6, 1.75, 0.6)
    for k in (-1, 1):
        g.poly([(0.66, 0.44, 0.13), (1.35, 0.5 + 0.3 * k, 0.13), (1.0, 0.47 + 0.05 * k, 0.13)][::k])
    g.poly([(-0.35, 0.72, 0.13), (0.3, 0.68, 0.13), (0.05, 0.88, 0.13)])
    r.avec(teinte='charbon').place(-0.82, 0.55, 0.2, rx=90).tour([(0.05, 0), (0.04, 0.02), (0, 0.025)], 8)
    for u in (-1.35, 1.35):
        lanterne(r.place(u, 0.02, 0.22), u, 0.17)
    return o


def guirlande(nom, L, d):
    """Une corde tendue entre deux perches de L mètres, ses lanternes et ses fanions : elle dit de loin le chemin des pontons. Le bas est à plus de 2,3 m."""
    o = Objet(nom, d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.4, ton=0.5)
    for s in (-1, 1):
        perche(r, (s * L / 2, -0.4, 0), (s * L / 2, 3.7, 0), 0.05, 7)
    y = lambda s: 3.6 - 0.45 * math.sin(math.pi * s)
    r.avec(teinte='corde').tube([(-L / 2 + L * k / 12, y(k / 12), 0) for k in range(13)], 0.014, 4)
    n = round(L / 1.1)
    for k in range(1, n):
        s = k / n
        q = r.place(-L / 2 + L * s, y(s), 0)
        if k % 3 == 1:
            lanterne(q, (nom, k), 0.17)
        else:
            t = q.avec(mat='toile', teinte=('indigo', 'ivoire', 'jade', 'ocre')[int(4 * bruit(nom, k))], usure=0.45, ton=0.65)
            t.nappe(lambda a, b: ((a - 0.5) * 0.34, -0.42 * (1 - b) * (1 - 0.35 * abs(a - 0.5)), 0.02 * math.sin(6 * a)), 3, 2, 0.34, 0.42, souple=lambda a, b: 1 - b)
    return o


def bacs_plantes(d):
    """Des bidons fendus où la maison fait pousser ses herbes, 2 × 0,8 × 0,8 m."""
    o = Objet('bacs-plantes', d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.5, mousse=0.5, ton=0.5)
    for k, (z, h) in enumerate(((-0.2, 0.62), (0.2, 0.34))):
        for y in (0.0, h / 2):
            r.boite(-1, 1, y + 0.01, y + h / 2 - 0.01, z - 0.19, z + 0.19, 'frgd', long=None)
        r.avec(mat='vase', teinte='brut', ton=0.35).boite(-0.98, 0.98, 0, h - 0.04, z - 0.17, z + 0.17, 'h')
        f = r.avec(mat='feuille', teinte='herbe' if k else 'bambou-vif', ton=0.6)
        for q in range(26):
            x, a = -0.92 + 1.84 * bruit(k, q), 2 * math.pi * bruit(k, q, 'a')
            f.feuille((x, h - 0.05, z + 0.12 * (bruit(k, q, 'z') - 0.5)), (0.5 * math.cos(a), 1.0, 0.5 * math.sin(a)), 0.12, 0.22 + 0.2 * bruit(k, q, 'l'))
    o.volume((0, 0.4, 0), (2, 0.8, 0.8))
    return o


def bassin_filet(d):
    """Un bassin de la ferme, 10 × 4,6 m, à fleur d'eau : cadre flottant, filets plongés, flotteurs, une bâche d'ombre déchirée. y = 0 : le dessus des pontons."""
    o = Objet('bassin-filet', d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.5, mousse=0.6, ton=0.48)
    for z in (-2.2, 2.2):
        r.tube([(-4.9, -0.42, z), (0, -0.45, z), (4.9, -0.42, z)], 0.07, 7, bouts=True)
    for x in (-4.8, 0, 4.8):
        r.tube([(x, -0.4, -2.3), (x, -0.43, 2.3)], 0.06, 7, bouts=True)
    c = r.avec(teinte='corde', ton=0.42)
    for z in (-2.15, 2.15):
        for k in range(2):
            filet(c, -4.7 + 4.75 * k, -0.1 + 4.75 * k, -0.4, -0.9, z, 0.22, 0.05)
    for k in range(16):
        z = -2.2 if k % 2 else 2.2
        r.avec(mat='bois', teinte=('ivoire', 'chair', 'indigo')[k % 3], usure=0.4, ton=0.6).place(-4.5 + 0.6 * k, -0.42, z * 0.97).tour([(0, -0.11), (0.09, -0.08), (0.12, 0), (0.09, 0.08), (0, 0.11)], 9)
    return o


def pile_planches(d):
    """Des planches neuves empilées sur tasseaux, 4 × 1,4 × 1,2 m."""
    o = Objet('pile-planches', d)
    r = Rep(o, mat='bois', teinte='sciage', usure=0.2, mousse=0.25, ton=0.6)
    y = 0.1
    for x in (-1.4, 0, 1.4):
        r.avec(teinte='brun').boite(x - 0.07, x + 0.07, 0, 0.1, -0.68, 0.68, 'frgdh', long='w')
    j = 0
    while y < 1.12:
        for k in range(5):
            if y > 1.0 and bruit(j, k) < 0.4:
                continue
            a, b = -2 + 0.25 * bruit(j, k, 'a'), 2 - 0.25 * bruit(j, k, 'b')
            r.avec(ton=0.48 + 0.24 * bruit(j, k, 't')).boite(a, b, y, y + 0.075, -0.69 + 0.277 * k, -0.69 + 0.277 * k + 0.262, 'frgdh')
        y += 0.075
        j += 1
        if j % 4 == 0:
            for x in (-1.4, 0, 1.4):
                r.avec(teinte='brun').boite(x - 0.04, x + 0.04, y, y + 0.04, -0.68, 0.68, 'frgd', long='w')
            y += 0.04
    o.volume((0, 0.6, 0), (4, 1.2, 1.4))
    return o


def grue_bois(d):
    """Le mât de levage du chantier : trois troncs, un bras, son palan ; 5 m."""
    o = Objet('grue-bois', d)
    r = Rep(o, mat='ecorce', teinte='brun', usure=0.5, mousse=0.4, ton=0.48)
    for k in range(3):
        a = 2 * math.pi * k / 3 + 0.5
        r.tube([(0.62 * math.cos(a), 0, 0.62 * math.sin(a)), (0.05 * math.cos(a), 4.9, 0.05 * math.sin(a))], [0.12, 0.08], 8, bouts=True)
    for y, k in ((1.2, 0.48), (2.6, 0.31)):
        P = [(k * math.cos(2 * math.pi * i / 3 + 0.5), y, k * math.sin(2 * math.pi * i / 3 + 0.5)) for i in range(4)]
        for a, b in zip(P, P[1:]):
            r.barre(a, b, 0.07)
    r.tube([(1.1, 4.1, 0), (-3.4, 5.2, 0)], [0.11, 0.07], 8, bouts=True)
    c = r.avec(teinte='corde')
    c.tube([(-3.2, 5.1, 0), (-3.2, 3.3, 0)], 0.018, 4); c.tube([(-3.1, 5.1, 0.05), (-3.12, 3.3, 0.05)], 0.018, 4)
    c.tube([(1.05, 4.05, 0), (0.7, 1.2, 0.3), (0.62, 0.6, 0.35)], 0.02, 4)
    f = r.avec(mat='rouille', teinte='brut')
    f.place(-3.16, 3.2, 0.02, rx=90).tour([(0.14, -0.05), (0.16, 0), (0.14, 0.05), (0, 0.055)], 10)
    f.tube([(-3.16, 3.05, 0), (-3.16, 2.8, 0), (-3.05, 2.68, 0), (-2.94, 2.8, 0)], 0.022, 5)
    o.volume((0, 2.5, 0), (1.4, 5, 1.4))
    return o


# --- Au large ---------------------------------------------------------------------------------------------------------------------------------
def maison_loin(nom, d):
    """Une maison flottante du fond, vue à plus de 25 m : la silhouette, deux couleurs, son radeau et sa barque."""
    o = Objet(nom, d)
    b = Rep(o, mat='bois', teinte='peinture', usure=0.6, mousse=0.5, ton=0.55)
    L, P, H = 6 + 3 * bruit(nom, 'l'), 5, 2.6 + 0.6 * bruit(nom, 'h')
    b.avec(teinte='brun').boite(-L / 2 - 1.2, L / 2 + 1.2, -0.7, 0, -P / 2 - 1, P / 2 + 1, 'frgdh')
    for ry, l, p in ((0, L, P), (180, L, P), (90, P, L), (270, P, L)):
        f = b.place(ry=ry)
        face(f, l, 0, H, p / 2, ry, 0.4)
        f.avec(teinte='charbon', ton=0.2).boite(-0.5, 0.45, 0, 2.0, p / 2, p / 2 + 0.03, 'f')
        if l > 5:
            f.avec(teinte='laque', ton=0.4).boite(l * 0.25, l * 0.25 + 1, 1, 1.9, p / 2, p / 2 + 0.04, 'f')
    t = b.avec(mat='tole', teinte='rouille' if bruit(nom, 't') > 0.5 else 'acier')
    for s in (-1, 1):
        pts = [(-L / 2 - 0.5, H - 0.1, s * (P / 2 + 0.6)), (L / 2 + 0.5, H - 0.1, s * (P / 2 + 0.6)), (L / 2 + 0.5, H + 1.3, 0), (-L / 2 - 0.5, H + 1.3, 0)]
        t.poly(pts if s > 0 else pts[::-1])
        b.poly([(s * L / 2, H, P / 2 * -s * -1), (s * L / 2, H, P / 2 * -s), (s * L / 2, H + 1.2, 0)] if s < 0 else [(s * L / 2, H, P / 2), (s * L / 2, H, -P / 2), (s * L / 2, H + 1.2, 0)])
    m = b.avec(mat='ecorce', teinte='bambou')
    m.tube([(L / 2 + 0.8, -1, P / 2 + 0.6), (L / 2 + 0.8, 4.5 + 2 * bruit(nom, 'm'), P / 2 + 0.6)], 0.07, 5)
    return o


def vigie(d):
    """Une barque ancrée et sa tour de bambou : le tireur ami est assis en haut, le canon à 6,2 m. y = 0 : le dessus des pontons."""
    o = Objet('vigie', d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.45, ton=0.5)
    b = r.avec(mat='bois', teinte='brun', ton=0.48)
    f = r.avec(mat='tole', teinte='rouille', usure=0.65)
    for s in (-1, 1):                                        # deux flotteurs de tôle et leur plancher
        for k in range(3):
            f.avec(ton=0.4 + 0.1 * k).nappe(lambda t, c, k=k: ((2 * t - 1) * 3, -0.75 + 0.24 * (k + c) + 0.35 * abs(2 * t - 1) ** 3, s * 1.25 + (0.42 - 0.3 * abs(2 * t - 1) ** 3) * (0.7 + 0.1 * (k + c))), 10, 1, 6, 0.25)
            f.avec(ton=0.4 + 0.1 * k).nappe(lambda t, c, k=k: ((1 - 2 * t) * 3, -0.75 + 0.24 * (k + c) + 0.35 * abs(2 * t - 1) ** 3, s * 1.25 - (0.42 - 0.3 * abs(2 * t - 1) ** 3) * (0.7 + 0.1 * (k + c))), 10, 1, 6, 0.25)
    lattes_sol(b.place(0, 0.02, 0), 4.2, 3.2, 'v', 0.28)
    P = 4.72
    for x in (-1, 1):
        for z in (-1, 1):
            perche(r, (x * 1.15, 0, z * 1.15), (x * 0.78, P + 1.0, z * 0.78), 0.06, 7)
    for y, k in ((1.5, 1.04), (3.1, 0.92), (P, 0.8)):
        for a, c in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
            perche(r, (a[0] * k, y, a[1] * k), (c[0] * k, y + 0.03, c[1] * k), 0.04, 6)
            if y > 3:
                perche(r, (a[0] * (k + 0.1), y - 1.5, a[1] * (k + 0.1)), (c[0] * k, y, c[1] * k), 0.032, 5)
    lattes_sol(b.place(0, P + 0.08, 0), 1.9, 1.9, 'h', 0.24)
    for a, c in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((-1, 1), (-1, -1))):
        perche(r, (a[0] * 0.8, P + 0.62, a[1] * 0.8), (c[0] * 0.8, P + 0.62, c[1] * 0.8), 0.035, 6)
    t = r.avec(mat='vannerie', teinte='bambou', ton=0.52)    # le toit de nattes, assez haut pour voir la tête
    for s in (0, 90, 180, 270):
        q = t.place(0, P + 2.15, 0, ry=s)
        q.poly([(-1.25, 0, 1.25), (1.25, 0, 1.25), (0, 0.6, 0)]); q.avec(ton=0.35).poly([(1.25, -0.02, 1.25), (-1.25, -0.02, 1.25), (0, 0.58, 0)])
    for x in (-1, 1):
        for z in (-1, 1):
            perche(r, (x * 0.78, P + 0.6, z * 0.78), (x * 0.95, P + 2.2, z * 0.95), 0.035, 6)
    r.avec(mat='toile', teinte='indigo', souple=0.5, usure=0.4).nappe(lambda a, c: (0.95 + 0.9 * a, P + 2.5 + 0.5 * c - 0.1 * a, 0.95 + 0.08 * math.sin(7 * a)), 6, 2, 0.9, 0.5)
    r.avec(mat='toile', teinte='indigo', souple=0.5, usure=0.4).nappe(lambda a, c: (1.85 - 0.9 * a, P + 2.4 + 0.5 * c + 0.1 * a, 0.94 + 0.08 * math.sin(7 * (1 - a))), 6, 2, 0.9, 0.5)
    perche(r, (0.95, P + 2.0, 0.95), (0.95, P + 3.2, 0.95), 0.03, 5)
    for x in (-0.25, 0.25):                                  # l'échelle
        perche(r, (x, 0, 1.75), (x * 0.9, P + 0.1, 1.0), 0.032, 5)
    for k in range(14):
        z = 1.75 - 0.75 * k / 14
        r.barre((-0.25, 0.3 + 0.33 * k, z), (0.25, 0.3 + 0.33 * k, z), 0.035)
    return o


OBJETS = {'echelle-eau': echelle, 'caisses-poisson': caisses_poisson, 'sechoir-filets': sechoir_filets, 'sechoir-poisson': sechoir_poisson, 'nasses': nasses, 'barque': barque, 'pirogue': pirogue, 'tonneaux': tonneaux,
          'cordages': cordages, 'viviers': viviers, 'lanternes': lanternes, 'lampion': lampion, 'enseigne': enseigne, 'bacs-plantes': bacs_plantes, 'bassin-filet': bassin_filet, 'pile-planches': pile_planches, 'grue-bois': grue_bois, 'vigie': vigie}

FICHES = [
    fiche('Pontons du village', ['ponton', 'bord', 'pieu', 'echelle-eau', 'mur-quai'], 'le village flottant', 'avant', 'vu', "Des planches sur des fûts et des bambous liés  ; à l'ouest, le mur de granit du quai de Canton."),
    fiche('Maisons flottantes', ['mur-planches', 'linteau-planches', 'toit-tole', 'maison-loin'], 'le village flottant', 'avant, pendant', 'vu', "Planches peintes, tôles clouées sur les trous, toits lestés de pierres et de pneus. Un rideau noué marque chaque porte."),
    fiche('Le bateau-restaurant', ['mur-laque', 'linteau-laque', 'toit-tuiles', 'colonne', 'plancher', 'escalier'], 'le village flottant', 'avant', 'vu', "Un restaurant flottant à galeries : colonnes rouges, verres de couleur, grand toit aux coins relevés."),
    fiche("La jonque de l'armée", ['coque-jonque', 'pont-jonque', 'mat'], 'le village flottant', 'pendant', 'supposé', "Une jonque réquisitionnée, échouée ; sa voile lattée pend, son œil peint regarde encore les pontons."),
    fiche('Le chantier de bateaux', ['coque-cale', 'coque-retournee', 'echafaudage', 'pile-planches', 'grue-bois'], 'le village flottant', 'avant', 'décrit', "Une coque en membrures sur sa cale, une autre à calfater quille en l'air."),
    fiche('Pirogues et tours de guet', ['pirogue', 'vigie', 'barque'], 'le village flottant, le temple', 'maintenant', 'supposé', "Des troncs creusés après les bombes. Trois tours de bambou montées sur des flotteurs de tôle portent un guetteur. Au temple, un sampan."),
    fiche('Outils de pêche', ['sechoir-filets', 'sechoir-poisson', 'nasses', 'caisses-poisson', 'tonneaux', 'cordages', 'bassin-filet', 'viviers'], 'le village flottant', 'avant', 'vu', "Filets, claies de poisson séché, nasses d'osier, bassins d'élevage : tout ce qui abrite le joueur ici sert à la pêche."),
    fiche('Lanternes et fanions', ['lanternes', 'guirlande', 'enseigne', 'auvent', 'bacs-plantes'], 'le village flottant', 'avant', 'supposé', "Tendus entre deux perches, ils montrent de loin par où passent les pontons."),
]
