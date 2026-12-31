# Les rives du village flottant (niveau 2, #121) : ce qu'on ne touche jamais et qu'on voit de partout, à plus de quinze mètres. Des silhouettes franches, peu de triangles,
# et rien de plus proche que 6 cm d'une autre face : à cent mètres, deux peaux plus serrées se mêlent. Poses : village.py. Même repère que objets_village.py ; pour ce qui
# trempe, y = 0 est le dessus des pontons, 0,55 m au-dessus de l'eau.
import math
from kit import Objet, Rep, V, bruit
from objets import fiche, perche
from objets_temple import arbre_loin

PI = math.pi
EAU = -0.55
PEINTURES = ('ivoire', 'ocre', 'ciment', 'jade', 'argile', 'porcelaine')


def linge(r, a, b, n, cle, chute=0.75):
    """Une corde de a à b et son linge, vu des deux côtés."""
    a, b = V(a), V(b)
    au = lambda t: a + (b - a) * t - V((0, 0.12 * math.sin(PI * t), 0))
    r.avec(mat='ecorce', teinte='corde').tube([au(k / 4) for k in range(5)], 0.015, 3)
    for k in range(n):
        if bruit(cle, k) < 0.2:
            continue
        t0, t1, h = (k + 0.1) / n, (k + 0.85) / n, chute * (0.6 + 0.7 * bruit(cle, k, 'h'))
        t = r.avec(mat='toile', teinte=('indigo', 'coton-ecru', 'chair', 'ivoire', 'drap', 'ocre')[int(6 * bruit(cle, k, 't'))], usure=0.3, ton=0.6)
        f = lambda s, c: au(t0 + (t1 - t0) * s) - V((0, h * c, 0)) + V((0.05 * math.sin(5 * c + k), 0, 0.08 * math.sin(4 * c + k) * c))
        t.nappe(f, 2, 2, 0.7, h)
        t.nappe(lambda s, c: f(1 - s, c), 2, 2, 0.7, h)


# --- La ville haute ---------------------------------------------------------------------------------------------------------------------------
def immeuble(nom, L, P, etages, d):
    """Un immeuble de rapport derrière le quai : balcons couverts, linge, volets, cabanes et citernes sur le toit. La façade en +z."""
    o = Objet(nom, d)
    e, h = Rep(o, mat='enduit', teinte='peinture', usure=0.42, mousse=0.45, ton=0.5), 3.3
    H = etages * h
    for ry, l, p in ((0, L, P), (180, L, P), (90, P, L), (270, P, L)):
        f = e.place(ry=ry)
        f.rect((-l / 2, 0, p / 2), (l / 2, 0, p / 2), (-l / 2, H, p / 2), pas=3.3)
        n = max(2, round(l / 2.6))
        for j in range(etages):
            y = j * h
            f.avec(mat='beton', teinte='ciment', ton=0.55).boite(-l / 2 - 0.08, l / 2 + 0.08, y + h - 0.2, y + h, p / 2, p / 2 + 0.12, 'fhb')
            for k in range(n):
                u, x = -l / 2 + (k + 0.5) * l / n, bruit(nom, ry, j, k)
                if ry in (90, 270) and x < 0.35:
                    continue
                f.avec(mat='bois', teinte='charbon', ton=0.12 + 0.1 * x).boite(u - 0.52, u + 0.52, y + 0.85, y + 2.5, p / 2, p / 2 + 0.07, 'fgdh')
                f.avec(mat='bois', teinte=('laque', 'jade', 'brun')[int(3 * bruit(nom, ry, 'v'))], ton=0.5).boite(u - 0.98, u - 0.5, y + 0.8, y + 2.55, p / 2, p / 2 + 0.14, 'fgdhb')
                if x > 0.45:
                    f.avec(mat='bois', teinte='jade', ton=0.45).boite(u + 0.5, u + 0.98, y + 0.8, y + 2.55, p / 2, p / 2 + 0.14, 'fgdhb')
        if ry == 0:
            for j in range(1, etages):                       # les balcons, un étage sur deux sur toute la largeur
                a, b = (-l / 2 + 0.3, l / 2 - 0.3) if bruit(nom, j, 'b') > 0.35 else (-l / 2 + 0.3, -0.2) if bruit(nom, j, 'c') > 0.5 else (0.2, l / 2 - 0.3)
                y, s = j * h, 1.15
                f.avec(mat='beton', teinte='ciment').boite(a, b, y - 0.14, y, p / 2 + 0.12, p / 2 + s, 'fgdhb')
                g = f.avec(mat='rouille')
                g.boite(a, b, y + 0.92, y + 1.0, p / 2 + s - 0.08, p / 2 + s, 'fhrb')
                for k in range(int((b - a) / 0.55) + 1):
                    u = a + 0.55 * k
                    g.boite(u, u + 0.06, y, y + 0.92, p / 2 + s - 0.07, p / 2 + s - 0.01, 'fgdr')
                if bruit(nom, j, 'l') > 0.3:
                    linge(f, (a + 0.3, y + 2.3, p / 2 + s - 0.2), (b - 0.3, y + 2.35, p / 2 + s - 0.2), max(3, int((b - a) / 0.8)), (nom, j))
                if bruit(nom, j, 't') > 0.5:                 # un auvent de tôle
                    t = f.avec(mat='tole', teinte='rouille' if bruit(nom, j) > 0.5 else 'vert-de-gris', usure=0.6)
                    q = [(a, y + 2.62, p / 2 + s + 0.35), (b, y + 2.62, p / 2 + s + 0.35), (b, y + 2.95, p / 2 + 0.1), (a, y + 2.95, p / 2 + 0.1)]
                    t.poly(q); t.avec(ton=0.3).poly([(x, y_ - 0.07, z) for x, y_, z in q[::-1]])
    e.avec(mat='beton', teinte='ciment', mousse=0.7).boite(-L / 2, L / 2, H, H + 0.01, -P / 2, P / 2, 'h')
    for s in (-1, 1):
        e.boite(-L / 2, L / 2, H, H + 0.8, s * (P / 2 - 0.12) - 0.12, s * (P / 2 - 0.12) + 0.12, 'frgdh')
        e.boite(s * (L / 2 - 0.12) - 0.12, s * (L / 2 - 0.12) + 0.12, H, H + 0.8, -P / 2, P / 2, 'frgdh')
    b = e.avec(mat='bois', teinte='brun', ton=0.4)
    for k in range(2 + int(2 * bruit(nom, 'q'))):            # ce qui a poussé sur le toit
        x, z, x_ = (bruit(nom, 'x', k) - 0.5) * (L - 3.4), (bruit(nom, 'z', k) - 0.5) * (P - 3.4), bruit(nom, 's', k)
        if x_ < 0.5:
            b.boite(x - 1.4, x + 1.4, H, H + 2.1, z - 1.1, z + 1.1, 'frgd', long='y')
            t = e.avec(mat='tole', teinte='rouille', usure=0.6)
            t.boite(x - 1.65, x + 1.65, H + 2.1, H + 2.2, z - 1.4, z + 1.4, 'frgdhb')
        elif x_ < 0.8:
            for a in range(4):
                b.boite(x - 0.7 + 1.3 * (a % 2), x - 0.6 + 1.3 * (a % 2), H, H + 1.6, z - 0.7 + 1.3 * (a // 2), z - 0.6 + 1.3 * (a // 2), 'frgd')
            e.avec(mat='tole', teinte='acier', usure=0.6).place(x, H + 1.6, z).tour([(0, 0), (0.95, 0), (0.95, 1.6), (0, 1.95)], 10)
        else:
            linge(e, (x - 1.6, H + 2, z), (x + 1.6, H + 2, z), 5, (nom, 'toit', k))
            for s in (-1.6, 1.6):
                perche(e.avec(mat='ecorce', teinte='bambou'), (x + s, H, z), (x + s, H + 2.2, z), 0.05, 4)
    for k in range(3):                                       # des antennes en râteau
        x, z = (bruit(nom, 'ax', k) - 0.5) * (L - 1), (bruit(nom, 'az', k) - 0.5) * (P - 1)
        g = e.avec(mat='rouille')
        g.barre((x, H, z), (x, H + 3 + bruit(nom, k), z), 0.06)
        for j in range(3):
            g.barre((x - 0.6 + 0.12 * j, H + 2.9 - 0.3 * j, z), (x + 0.6 - 0.12 * j, H + 2.9 - 0.3 * j, z), 0.05)
    if etages > 3:                                           # l'enseigne en drapeau, sans un mot
        e.avec(mat='tole', teinte=('laque', 'jade', 'indigo')[etages % 3], usure=0.5).boite(L / 2 - 1.1, L / 2 - 0.95, h + 0.4, h * 2.7, P / 2 + 0.2, P / 2 + 1.5, 'frgdhb')
    return o


def cheminee(d):
    """La cheminée d'une filature, 27 m, cerclée de fer, un éclat manque en haut."""
    o = Objet('cheminee', d)
    r = Rep(o, mat='brique', teinte='rouille', usure=0.5, mousse=0.3)
    r.tour([(1.75, 0), (1.7, 2), (1.05, 26), (1.3, 26.2), (1.3, 27), (0.85, 27), (0.8, 24)], 14)
    for y in (5, 10, 15, 20, 24):
        q = 1.7 - 0.65 * (y - 2) / 24
        r.avec(mat='rouille', teinte='brut').tour([(q + 0.02, y), (q + 0.1, y + 0.02), (q + 0.1, y + 0.2), (q, y + 0.22)], 14)
    return o


# --- Le bord de l'eau ------------------------------------------------------------------------------------------------------------------------
def planches(r, L, H, p, cle, l=0.42):
    """Une face de planches debout, chacune de son ton."""
    n = max(1, round(L / l))
    ch = r.charte()
    for k in range(n):
        a, b = -L / 2 + L * k / n, -L / 2 + L * (k + 1) / n - 0.015
        q = r.avec(ton=r.ton + 0.3 * (bruit(cle, k) - 0.5))
        y = 0.3 * bruit(cle, k, 'y') * (bruit(cle, k, 'z') > 0.8)
        q.tri(ch, [(a, y, p), (b, y, p), (b, H, p)], [(y, a), (y, b), (H, b)]); q.tri(ch, [(a, y, p), (b, H, p), (a, H, p)], [(y, a), (H, b), (H, a)])


def toit(r, L, P, y, monte, sorte):
    """Deux pans débordants, de tôle ou de palmes."""
    t = r.avec(mat='tole', teinte='rouille', usure=0.6) if sorte < 0.45 else r.avec(mat='tole', teinte='acier', usure=0.6) if sorte < 0.7 else r.avec(mat='vannerie', teinte='pourri', usure=0.5, ton=0.45)
    n = max(3, round(L / 1.1))
    for s in (-1, 1):
        for k in range(n):
            a, b, e = -L / 2 + L * k / n, -L / 2 + L * (k + 1) / n, 0.07 * (k % 2)
            q = [(a, y + e, s * P / 2), (b, y + e, s * P / 2), (b, y + monte + e, 0), (a, y + monte + e, 0)]
            q = q if s > 0 else q[::-1]
            t.avec(ton=0.42 + 0.22 * bruit(r.o.nom, s, k)).poly(q)
            t.avec(ton=0.22).poly([(x, y_ - 0.1, z) for x, y_, z in q[::-1]])


def pilotis(nom, d):
    """Une maison sur pilotis de la rive : une ou deux pièces, un étage parfois, sa véranda, son échelle, son linge et ses nasses pendues."""
    o = Objet(nom, d)
    x = lambda q: bruit(nom, q)
    L, P, H, S = 6 + 3.5 * x('l'), 5 + x('p'), 2.7 + 0.4 * x('h'), 0.9 + 1.1 * x('s')
    bois, bam = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.5, ton=0.42), Rep(o, mat='ecorce', teinte='bambou', usure=0.5, ton=0.5)
    for i in range(4):
        for k in range(3):
            px, pz = (i / 3 - 0.5) * (L + 1.6), (k / 2 - 0.5) * (P + 2.4)
            bois.tube([(px + 0.2 * (bruit(nom, i, k) - 0.5), -2.4, pz), (px, S, pz)], 0.13, 5)
    bois.avec(ton=0.55).boite(-L / 2 - 1, L / 2 + 1, S, S + 0.16, -P / 2 - 1.4, P / 2 + 1.4, 'frgdhb')
    m = bois.avec(teinte='peinture', ton=0.55).place(0, S + 0.16, 0)
    for ry, l, p in ((0, L, P), (180, L, P), (90, P, L), (270, P, L)):
        f = m.place(ry=ry)
        planches(f, l, H, p / 2, (nom, ry))
        noir = f.avec(teinte='charbon', ton=0.12)
        if ry % 180 == 0:
            noir.boite(-0.55, 0.5, 0, 2.05, p / 2, p / 2 + 0.07, 'fgdh')
            for s in (-1, 1):
                u = s * l * 0.31
                noir.boite(u - 0.5, u + 0.5, 0.95, 1.95, p / 2, p / 2 + 0.07, 'fgdhb')
                f.avec(teinte='laque', ton=0.5).boite(u + s * 0.5, u + s * 1.0, 0.9, 2.0, p / 2 + 0.01, p / 2 + 0.15, 'fgdhb')
        else:
            noir.boite(-0.45, 0.45, 1.0, 1.9, p / 2, p / 2 + 0.07, 'fgdhb')
    y, L2 = S + 0.16 + H, L
    toit(m.place(0, H, 0), L + 1.1, P + 1.5, -0.05, 1.35, x('t'))
    for s in (-1, 1):
        a, b, c = (s * L / 2, y, P / 2), (s * L / 2, y, -P / 2), (s * L / 2, y + 1.2, 0)
        m.avec(ton=0.45).place(0, -S - 0.16, 0).poly([a, b, c] if s > 0 else [b, a, c])
    if x('e') > 0.55:                                        # un étage en retrait
        m2 = m.place(L * 0.12, H + 0.55, 0)
        for ry, l, p in ((0, L * 0.6, P * 0.62), (180, L * 0.6, P * 0.62), (90, P * 0.62, L * 0.6), (270, P * 0.62, L * 0.6)):
            f = m2.place(ry=ry)
            planches(f, l, 2.4, p / 2, (nom, 'e', ry))
            f.avec(teinte='charbon', ton=0.12).boite(-0.5, 0.5, 1.1, 1.9, p / 2, p / 2 + 0.07, 'fgdhb')
        toit(m2.place(0, 2.4, 0), L * 0.6 + 1, P * 0.62 + 1.1, -0.05, 0.9, x('t2'))
    for s in (-1, 1):                                        # le garde-corps de la véranda
        z = s * (P / 2 + 1.3)
        for h in (0.5, 0.95):
            perche(bam, (-L / 2 - 0.9, S + 0.16 + h, z), (L / 2 + 0.9, S + 0.16 + h, z), 0.045, 4)
        for k in range(5):
            px = (k / 4 - 0.5) * (L + 1.8)
            perche(bam, (px, S, z), (px, S + 1.2, z), 0.045, 4)
        for px in (-L / 2 - 0.8, L / 2 + 0.8):
            perche(bam, (px, S, z), (px, y + 0.1, z), 0.06, 5)
        linge(bam, (-L / 2 - 0.8, y - 0.3, z), (L / 2 + 0.8, y - 0.25, z), 9, (nom, 'g', s))
    for u in (-0.3, 0.3):                                    # l'échelle vers l'eau
        perche(bam, (L * 0.2 + u, -1, P / 2 + 2.1), (L * 0.2 + u, S + 0.9, P / 2 + 1.45), 0.045, 4)
    for k in range(6):
        yy = -0.4 + k * (S + 0.6) / 6
        zz = P / 2 + 2.1 - 0.65 * (yy + 1) / (S + 1.9)
        bam.barre((L * 0.2 - 0.3, yy, zz), (L * 0.2 + 0.3, yy, zz), 0.06)
    for k in range(3):                                       # les nasses et les flotteurs pendus sous le bord
        px = -L / 2 + 0.6 + 1.1 * k
        bam.avec(mat='vannerie', ton=0.5).place(px, S - 0.75, P / 2 + 1.5).tour([(0.1, 0), (0.3, 0.12), (0.3, 0.5), (0.14, 0.66)], 7)
    if x('f') > 0.4:                                         # le tuyau du poêle
        bois.avec(mat='rouille').tube([(L * 0.3, y, P * 0.2), (L * 0.3, y + 2.3, P * 0.2)], 0.11, 6)
    return o


def carrelet(nom, d):
    """Le grand filet qu'on lève : quatre arcs de bambou au bout d'un balancier, la nappe suspendue à un mètre de l'eau, la cabane du pêcheur sur ses pieux."""
    o = Objet(nom, d)
    b, r = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.5, ton=0.42), Rep(o, mat='ecorce', teinte='bambou', usure=0.45, ton=0.52)
    corde = r.avec(teinte='corde')
    for x in (-1.6, 1.6):
        for z in (-6.4, -3.4):
            b.tube([(x, -2.4, z), (x * 0.95, 1.6, z)], 0.13, 5)
    b.boite(-2.1, 2.1, 1.6, 1.75, -7, -2.9, 'frgdhb')
    for ry, l, p in ((0, 2.8, 2.2), (180, 2.8, 2.2), (90, 2.2, 2.8), (270, 2.2, 2.8)):
        f = b.place(0, 1.75, -5.6, ry=ry, teinte='peinture', ton=0.5)
        planches(f, l, 1.9, p / 2, (nom, ry))
        f.avec(teinte='charbon', ton=0.1).boite(-0.4, 0.4, 0.1 if ry == 0 else 0.8, 1.6, p / 2, p / 2 + 0.07, 'fgdh')
    toit(b.place(0, 3.6, -5.6), 3.7, 3.3, 0, 0.8, 0.9)
    leve = 1.6 + 2.6 * bruit(nom, 'l')
    centre = V((0, leve + 4.2, 6.2))
    for s in (-1, 1):                                        # les deux bigues, et leur contrepoids de pierres
        perche(b, (s * 1.5, 1.7, -3.1), centre + V((0, 0.5, 0)), 0.11, 6)
        corde.tube([(s * 0.9, 6.2, -4.4), centre + V((0, 0.4, 0))], 0.025, 3)
        perche(b, (s * 1.7, 1.7, -3.2), (0, 6.4, -4.4), 0.09, 5)
    for k in range(4):
        r.avec(mat='dalle', mousse=0.5).place(0.35 * (k % 2) - 0.2, 4.6 - 0.34 * k, -5.0).tour([(0, 0), (0.24, 0.02), (0.26, 0.2), (0, 0.32)], 6)
    corde.tube([(0, 6.3, -4.4), (0, 3.6, -5.0)], 0.025, 3)
    A = 4.6
    coins = [centre + V((sx * A, 0.7 - 4.2, sz * A)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for c in coins:
        m = (c + centre) / 2 + V((0, 1.5, 0))
        perche_ = [centre, centre * 0.5 + m * 0.5 + V((0, 0.35, 0)), m, m * 0.45 + c * 0.55 + V((0, 0.55, 0)), c]
        r.tube(perche_, [0.09, 0.08, 0.07, 0.055, 0.04], 5)
    creux = lambda s, t: (coins[0] * (1 - s) + coins[1] * s) * (1 - t) + (coins[3] * (1 - s) + coins[2] * s) * t - V((0, 2.0 * (math.sin(PI * s) * math.sin(PI * t)) ** 0.8, 0))
    n = 11                                                   # le filet : ses fils un à un, en rubans
    for k in range(n + 1):
        for f in (lambda t, k=k: creux(k / n, t), lambda t, k=k: creux(t, k / n)):
            corde.avec(ton=0.42).tube([f(j / 9) for j in range(10)], 0.022 if 0 < k < n else 0.045, 3)
    for k in range(5):
        x, z = bruit(nom, k, 'x') * 0.6 + 0.2, bruit(nom, k, 'z') * 0.6 + 0.2
        r.avec(mat='toile', teinte='vert-de-gris', ton=0.5).place(*creux(x, z)).tour([(0, -0.05), (0.2, 0), (0.12, 0.2), (0, 0.24)], 6)
    return o


def filets(nom, d):
    """Une ligne de perches plantées et ses filets à sécher, 14 m."""
    o = Objet(nom, d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, ton=0.5)
    n = 5
    haut = [V(((k / (n - 1) - 0.5) * 14, 3.0 + 0.7 * bruit(nom, k), 0.5 * (bruit(nom, k, 'z') - 0.5))) for k in range(n)]
    for k, h in enumerate(haut):
        perche(r, (h.x, -2.4, h.z), (h.x + 0.2 * (bruit(nom, k, 'p') - 0.5), h.y + 0.4, h.z), 0.07, 5)
    c = r.avec(teinte='corde', ton=0.4)
    for k in range(n - 1):
        a, b = haut[k], haut[k + 1]
        if bruit(nom, k, 'm') < 0.18:
            continue
        au = lambda s, t: a + (b - a) * s - V((0, 0.45 * math.sin(PI * s) + (2.2 - 0.8 * bruit(nom, k, 'c')) * t, -0.3 * math.sin(PI * t)))
        for j in range(9):
            c.tube([au(j / 8, t / 5) for t in range(6)], 0.02, 3)
        for j in range(7):
            c.tube([au(t / 6, j / 6) for t in range(7)], 0.02 + 0.025 * (j == 0), 3)
        for j in range(6):
            r.avec(mat='toile', teinte='laque', ton=0.6).place(*au((j + 0.5) / 6, 0)).tour([(0, -0.08), (0.09, 0), (0, 0.08)], 5)
    return o


def coque_fer(r, L, B, lb, yb, bas, tons, n=14):
    """Une coque de tôle, vue du dehors et du dedans : `lb` sa demi-largeur, `yb` son bord, u de -1 à 1 (la proue)."""
    m = len(tons)
    for s in (-1, 1):
        for j in range(m):
            f = lambda t, c, j=j, s=s: (lambda u, q: (u * L, bas + (yb(u) - bas) * q, s * max(0.05, lb(u)) * (0.78 + 0.22 * q)))((2 * t - 1) * s, (j + c) / m)
            r.avec(teinte=tons[j], ton=0.42 + 0.14 * bruit(r.o.nom, s, j)).nappe(f, n, 1, 2 * L, 1.0)
            r.avec(teinte='rouille', ton=0.25).nappe(lambda t, c, f=f, s=s: V(f(1 - t, c)) - V((0, 0, 0.08 * s)), n, 1, 2 * L, 1.0)
    r.boite(-L - 0.05, -L + 0.1, bas, yb(-1), -lb(-1), lb(-1), 'gdfrh')


def vedette(d):
    """Une vedette grise de la marine, 17 m, touchée à l'arrière : la poupe est sous l'eau, la proue dressée. La proue en +x."""
    o = Objet('vedette', d)
    r = Rep(o, mat='tole', teinte='acier', usure=0.65, mousse=0.3, ton=0.45).place(0, 0.2, 0, rz=13, rx=-9)
    L, B = 8.5, 1.9
    lb = lambda u: B * (1 - max(0, u - 0.1) ** 2.2 * 1.2) * (1 - 0.15 * max(0, -u))
    yb = lambda u: 1.3 + 0.9 * max(0, u) ** 2
    coque_fer(r, L, B, lb, yb, -1.4, ('rouille', 'rouille', 'acier', 'acier'))
    r.avec(ton=0.35).nappe(lambda s, t: ((2 * s - 1) * L * 0.98, yb(2 * s - 1) - 0.15, (0.5 - t) * 2 * max(0.05, lb(2 * s - 1))), 14, 1, 17, 3.6)
    c = r.avec(ton=0.52)
    c.boite(-2.6, 1.6, 1.1, 3.3, -1.15, 1.15, 'frgdh', pas=1.5)
    c.avec(teinte='charbon').boite(-2.8, 1.8, 3.3, 3.42, -1.3, 1.3, 'frgdhb')
    for s in (-1, 1):
        for k in range(3):
            c.avec(teinte='charbon', ton=0.1).boite(-2.2 + 1.25 * k, -1.4 + 1.25 * k, 2.3, 2.95, s * 1.15 - 0.06 * (s < 0), s * 1.15 + 0.06 * (s > 0), 'frgdhb')
    for k in range(3):
        c.avec(teinte='charbon', ton=0.1).boite(1.6, 1.66, 2.3, 2.95, -0.95 + 0.68 * k, -0.42 + 0.68 * k, 'dfrhb')
    m = r.avec(mat='rouille', teinte='brut')
    m.tube([(-1.2, 3.4, 0), (-1.9, 8.2, 0.5)], [0.12, 0.05], 6)
    m.tube([(-1.6, 6.4, -0.8), (-1.65, 6.5, 1.5)], 0.045, 4)
    for a in ((7.6, 2.2, 0), (-7.6, 1.3, 0)):
        m.tube([(-1.85, 7.9, 0.45), a], 0.025, 3)
    g = r.avec(teinte='charbon', ton=0.3).place(4.6, 1.35, 0)      # la pièce d'avant, le tube en l'air
    g.tour([(0.75, 0), (0.7, 0.5), (0.45, 0.9), (0, 0.95)], 10)
    g.tube([(0.2, 0.7, 0), (2.5, 1.5, 0.3)], [0.1, 0.07], 7)
    for s in (-1, 1):
        for k in range(9):
            u = -0.1 + 1.0 * k / 8
            m.barre((u * L, yb(u), s * max(0.05, lb(u)) * 0.96), (u * L, yb(u) + 0.75, s * max(0.05, lb(u)) * 0.96), 0.04)
        m.tube([(u * L, yb(u) + 0.75, s * max(0.05, lb(u)) * 0.96) for u in (-0.1 + 1.0 * k / 8 for k in range(9))], 0.025, 3)
    return o


def chaland(d):
    """Un chaland de fer de 22 m, coupé par une bombe, assis sur la vase : ses deux moitiés penchent l'une vers l'autre, sa grue pend."""
    o = Objet('chaland', d)
    for s0, x0, rz in ((1, 5.8, 7), (-1, -5.8, -9)):
        r = Rep(o, mat='tole', teinte='rouille', usure=0.7, mousse=0.35, ton=0.42).place(x0, -0.25, 0.5 * s0, rz=rz, rx=4 * s0)
        r.boite(-5, 5, -1.6, 1.5, -3.1, 3.1, 'frgd', pas=1.6)
        r.avec(ton=0.28).boite(-5, 5, 0.55, 0.6, -3.0, 3.0, 'h', pas=2.5)
        for z in (-3.0, 3.0):
            r.avec(teinte='charbon').boite(-5.05, 5.05, 1.42, 1.62, z - 0.16, z + 0.16, 'frgdhb')
            r.avec(ton=0.25).boite(-5, 5, 0.6, 1.45, z - 0.1 * (z > 0), z + 0.1 * (z < 0), 'fr')
        for k in range(5):                                   # la tôle déchirée, du côté de la cassure
            z = -2.6 + 1.3 * k
            q = r.avec(ton=0.3 + 0.2 * bruit('ct', s0, k))
            a, h = -5 * s0, 0.9 + 1.3 * bruit('ch', s0, k)
            pts = [(a, 0.6, z - 0.6), (a, 0.6, z + 0.6), (a - s0 * 0.7, 0.6 + h, z + 0.3 * bruit('cz', s0, k))]
            q.poly(pts); q.poly([(x + 0.03 * s0, y, w) for x, y, w in pts[::-1]])
        if s0 > 0:
            m = r.avec(mat='rouille', teinte='brut')
            r.avec(teinte='laque', ton=0.45).boite(0.6, 3.2, 0.6, 2.9, -1.2, 1.2, 'frgdh', pas=1.3)
            for z in (-0.5, 0.5):
                m.tube([(0.7, 2.6, z), (-5.6, 8.6, z * 0.4)], [0.13, 0.08], 6)
            for k in range(7):
                t = k / 7
                m.barre((0.7 - 6.3 * t, 2.6 + 6 * t, -0.5 + 0.3 * t), (0.7 - 6.3 * (t + 0.14), 2.6 + 6 * (t + 0.14), 0.5 - 0.3 * t), 0.06)
            m.tube([(-5.6, 8.6, 0), (-5.75, 2.4, 0.2)], 0.03, 3)
            m.tube([(-5.6, 8.6, 0), (1.9, 4.4, 0), (2.4, 2.9, 0)], 0.035, 3)
        else:
            for k in range(6):
                r.avec(teinte=('rouille', 'laque', 'acier')[k % 3], ton=0.45).place(-3.6 + 1.1 * (k % 3), 0.6, -1.4 + 1.6 * (k // 3), rz=0 if k % 4 else 80).tour([(0.42, 0), (0.42, 1.15), (0, 1.15)], 9)
    return o


def cargo(d):
    """Un caboteur de fer échoué, couché sur le flanc, 26 m : la coque rouillée, le château, un mât de charge. La proue en +x."""
    o = Objet('cargo', d)
    r = Rep(o, mat='tole', teinte='rouille', usure=0.7, mousse=0.35, ton=0.45).place(0, -0.7, 0, rx=11, rz=-4)
    L, B = 13, 3.4
    lb = lambda u: B * (1 - 0.95 * max(0, u - 0.35) ** 1.5 * 1.9) * (1 - 0.3 * max(0, -u - 0.6) * 2)
    yb = lambda u: 3.2 + 1.6 * max(0, u) ** 2 + 0.6 * max(0, -u) ** 2
    for s in (-1, 1):
        for j in range(4):
            f = lambda t, c, j=j, s=s: (lambda u, q: (u * L, -2 + (yb(u) + 2) * q, s * max(0.05, lb(u)) * (0.8 + 0.2 * q)))((2 * t - 1) * s, (j + c) / 4)
            r.avec(teinte='rouille' if j < 2 else 'charbon' if j == 2 else 'ciment', ton=0.42 + 0.14 * bruit(s, j)).nappe(f, 18, 1, 26, 1.3)
    r.avec(mat='bois', teinte='brun', ton=0.4).nappe(lambda s, t: ((2 * s - 1) * L * 0.99, yb(2 * s - 1) - 0.7, (0.5 - t) * 2 * max(0.05, lb(2 * s - 1))), 18, 1, 26, 6)
    r.boite(-L - 0.05, -L + 0.1, -1, yb(-1), -lb(-1), lb(-1), 'gdfrh')
    c = r.avec(teinte='ivoire', usure=0.6, ton=0.55)
    for x0, x1, y0, y1, q in ((-11.5, -4.5, 2.6, 5.6, 2.5), (-9.8, -5.4, 5.6, 8.1, 2.0)):
        c.boite(x0, x1, y0, y1, -q, q, 'frgdh', pas=2)
        c.avec(teinte='charbon').boite(x0 - 0.3, x1 + 0.3, y1, y1 + 0.12, -q - 0.3, q + 0.3, 'frgdhb')
        for s in (-1, 1):
            for k in range(int((x1 - x0) / 1.2)):
                u = x0 + 0.5 + 1.2 * k
                c.avec(teinte='charbon', ton=0.1).boite(u, u + 0.6, y0 + 1.3, y0 + 2.0, s * q - 0.07 * (s < 0), s * q + 0.07 * (s > 0), 'frgdhb')
        for k in range(3):
            c.avec(teinte='charbon', ton=0.1).boite(x1, x1 + 0.07, y0 + 1.3, y0 + 2.1, -q + 0.5 + k * (2 * q - 0.9) / 3, -q + 1.2 + k * (2 * q - 0.9) / 3, 'dfrhb')
    r.avec(teinte='laque').place(-7.4, 8.1, 0, rz=6).tour([(0.8, 0), (0.75, 3.2), (0.85, 3.3), (0.6, 3.3)], 12)
    m = r.avec(mat='rouille')
    m.tube([(3, 2.6, 0), (3, 12.5, 0)], [0.24, 0.13], 7)
    for s in (-1, 1):
        m.tube([(3, 4, 0), (8.6, 9.6, 2.4 * s)], [0.14, 0.08], 5); m.tube([(3, 12.2, 0), (8.6, 9.6, 2.4 * s)], 0.03, 3); m.tube([(3, 12.2, 0), (-1.5, 2.8, 2.9 * s)], 0.03, 3)
        for k in range(18):
            u = -0.55 + 1.35 * k / 17
            m.barre((u * L, yb(u), s * lb(u) * 0.97), (u * L, yb(u) + 0.9, s * lb(u) * 0.97), 0.05)
        m.tube([(u * L, yb(u) + 0.9, s * lb(u) * 0.97) for u in (-0.55 + 1.35 * k / 17 for k in range(18))], 0.035, 3)
    return o


# --- Au loin ---------------------------------------------------------------------------------------------------------------------------------
def pont_fer(nom, casse, d):
    """Une travée de 24 m du pont de fer sur la rivière : deux poutres en treillis courbées, le tablier à 7 m, sa pile de pierre à x = -12. casse : la travée est tombée d'un côté."""
    o = Objet(nom, d)
    p = Rep(o, mat='dalle', mousse=0.6, usure=0.5)
    p.boite(-13.3, -10.7, -3, 6.2, -4.2, 4.2, 'frgdh', pas=3); p.boite(-13.7, -10.3, 5.4, 6.2, -4.6, 4.6, 'frgdhb')
    f = Rep(o, mat='rouille', usure=0.6, ton=0.5).place(-12, 6.6, 0, rz=-17 if casse else 0)
    f.avec(mat='beton', teinte='ciment').boite(0, 23.6, 0, 0.35, -3.4, 3.4, 'frgdhb', pas=4)
    n = 8
    h = lambda k: 1.6 + 4.6 * math.sin(PI * (k + 0.35) / (n + 0.7))
    for s in (-1, 1):
        z = 3.5 * s
        f.barre((0, 0.1, z), (23.6, 0.1, z), 0.45)
        for k in range(n + 1):
            x = 23.6 * k / n
            f.barre((x, 0.2, z), (x, h(k), z), 0.24)
            if k < n:
                x1 = 23.6 * (k + 1) / n
                f.barre((x, h(k), z), (x1, h(k + 1), z), 0.38)
                f.barre((x, 0.2, z), (x1, h(k + 1), z), 0.2); f.barre((x, h(k), z), (x1, 0.2, z), 0.2)
    for k in range(2, n - 1):
        x = 23.6 * k / n
        f.barre((x, h(k), -3.5), (x, h(k), 3.5), 0.26)
        if k < n - 2:
            f.barre((x, h(k), -3.5), (23.6 * (k + 1) / n, h(k + 1), 3.5), 0.14); f.barre((x, h(k), 3.5), (23.6 * (k + 1) / n, h(k + 1), -3.5), 0.14)
    return o


def ilot(d):
    """Un îlot de rochers et d'herbe, 26 m sur 18, que la pagode couronne."""
    o = Objet('ilot', d)
    r = Rep(o, mat='dalle', teinte='brut', mousse=0.8, usure=0.5, ton=0.45)
    f = lambda s, t: (lambda a, q, k: (13 * k * math.cos(a), -1.6 + 4.4 * (1 - q ** 2.2) + 0.7 * math.sin(3 * a) * q * (1 - q) * 3, 9 * k * math.sin(a)))(-2 * PI * s, t, t * (1 + 0.12 * math.sin(5 * 2 * PI * s) + 0.08 * math.sin(9 * 2 * PI * s)))
    r.nappe(lambda s, t: f(s, 1 - t), 26, 8, 60, 14)
    for k in range(22):
        a, q = 2.4 * k, 0.9 + 0.25 * bruit('il', k)
        e = 0.7 + 1.1 * bruit('il', k, 'e')
        r.avec(mousse=0.55, ton=0.36 + 0.2 * bruit('il', k, 't')).place(13 * q * math.cos(a), -1.1, 9 * q * math.sin(a), ry=70 * k, rz=14).tour([(e * 1.1, 0), (e, e * 0.6), (e * 0.55, e * 1.15), (0, e * 1.3)], 6)
    v = r.avec(mat='feuille', teinte='herbe', souple=0.3)
    for k in range(260):
        a, q = 2.4 * k, 0.94 * (k / 260) ** 0.5
        x, y, z = f((-a / (2 * PI)) % 1, q)
        v.avec(ton=0.3 + 0.3 * bruit('ih', k)).feuille((x, y - 0.1, z), (0.5 * math.cos(3 * a), 1, 0.5 * math.sin(3 * a)), 0.6, 1.1 + 0.6 * bruit('ih', k, 'l'))
    return o


def pagode(d):
    """Une pagode de brique à sept toits, 27 m, un peu penchée, des buissons aux corniches."""
    o = Objet('pagode', d)
    r = Rep(o, mat='enduit', teinte='ivoire', usure=0.5, mousse=0.45).place(0, 0, 0, rz=1.6)
    n, y = 8, 0.0
    pt = lambda q, k: (q * math.cos(2 * PI * (k + 0.5) / n), q * math.sin(2 * PI * (k + 0.5) / n))
    for e in range(7):
        R, h = 3.7 - 0.36 * e, 3.4 - 0.13 * e
        for k in range(n):
            (x0, z0), (x1, z1), (a0, b0), (a1, b1) = pt(R, k), pt(R, k + 1), pt(R + 1.25, k), pt(R + 1.25, k + 1)
            r.poly([(x1, y, z1), (x0, y, z0), (x0, y + h, z0), (x1, y + h, z1)])
            mx, mz, l = (x0 + x1) / 2, (z0 + z1) / 2, math.hypot(x0 + x1, z0 + z1) / 2
            if k % 2 == e % 2:
                g = r.avec(mat='bois', teinte='charbon', ton=0.1).place(mx, y, mz, ry=math.degrees(math.atan2(mx, mz)))
                g.boite(-0.42, 0.42, 0.25, 2.0, -0.05, 0.08, 'fgdh')
            t = r.avec(mat='tuile', teinte='vert-de-gris' if e % 2 else 'jade', usure=0.5, ton=0.5)
            yb, yh = y + h + 0.12, y + h + 0.85
            (c0, d0), (c1, d1) = pt(R - 0.35, k), pt(R - 0.35, k + 1)
            t.poly([(a1, yb, b1), (a0, yb, b0), (c0, yh, d0), (c1, yh, d1)])
            t.avec(mat='bois', teinte='laque', ton=0.35).poly([(a0, yb - 0.08, b0), (a1, yb - 0.08, b1), (x1, y + h - 0.1, z1), (x0, y + h - 0.1, z0)])
            t.avec(ton=0.7).tube([(c0, yh + 0.05, d0), (a0, yb + 0.06, b0), (a0 * 1.07, yb + 0.35, b0 * 1.07)], 0.09, 4)
            if bruit('pg', e, k) > 0.72:
                for j in range(9):
                    r.avec(mat='feuille', teinte='vert').feuille((a0 * 0.95, yb, b0 * 0.95), (bruit(e, k, j) - 0.5, 0.8, bruit(e, k, j, 'z') - 0.5), 0.4, 0.9)
        y += h + 0.6
    r.avec(mat='tuile', teinte='jade').place(0, y - 0.2, 0).tour([(1.7, 0), (0.5, 1.2), (0.12, 1.6)], 8)
    r.avec(mat='rouille').place(0, y + 1.2, 0).tour([(0.14, 0), (0.42, 0.5), (0.14, 0.9), (0.32, 1.3), (0.1, 1.7), (0.03, 3.1)], 8)
    return o


# --- Sur l'eau, plus près ----------------------------------------------------------------------------------------------------------------------
def jacinthes(nom, d):
    """Une nappe de jacinthes d'eau : des feuilles rondes, quelques fleurs pâles ; y = 0 à la ligne d'eau."""
    o = Objet(nom, d)
    v = Rep(o, mat='feuille', teinte='vert', usure=0.2, mousse=0.3, ton=0.45, souple=0.2)
    for k in range(120):
        a, q = 2.4 * k, (k / 120) ** 0.5 * (1 + 0.3 * math.sin(3 * 2.4 * k + 5 * bruit(nom)))
        x, z = 1.9 * q * math.cos(a), 1.2 * q * math.sin(a)
        dire = (math.cos(5 * a), 0.35 + 0.8 * bruit(nom, k), math.sin(5 * a))
        v.avec(ton=0.32 + 0.35 * bruit(nom, k, 't'), teinte='vert' if k % 5 else 'herbe').feuille((x, 0, z), dire, 0.2, 0.26 + 0.12 * bruit(nom, k, 'l'), pli=0.12)
    for k in range(7):
        a, q = 2.4 * k + 1, 0.75 * bruit(nom, k, 'f')
        v.avec(mat='toile', teinte='porcelaine', ton=0.75).place(1.8 * q * math.cos(a), 0.16, 1.1 * q * math.sin(a)).tour([(0, 0), (0.07, 0.05), (0.04, 0.2), (0, 0.24)], 5)
    return o


def roseaux(nom, d):
    """Une touffe de roseaux, 2 à 3 m de haut, plantée dans la vase."""
    o = Objet(nom, d)
    v = Rep(o, mat='feuille', teinte='herbe', usure=0.3, mousse=0.3, ton=0.42, souple=0.6)
    t = v.avec(mat='ecorce', teinte='bambou-vif')
    for k in range(46):
        a, q = 2.4 * k, (k / 46) ** 0.5
        x, z, h = 2.2 * q * math.cos(a), 1.3 * q * math.sin(a), 1.7 + 1.2 * bruit(nom, k)
        px, pz = 0.4 * (bruit(nom, k, 'x') - 0.5), 0.4 * (bruit(nom, k, 'z') - 0.5)
        t.tube([(x, -1, z), (x + px, h, z + pz)], [0.022, 0.012], 3, souple=lambda s: 0.6 * s)
        for j in range(4):
            y = 0.2 + h * 0.2 * j
            v.avec(ton=0.3 + 0.3 * bruit(nom, k, j)).feuille((x + px * y / h, y, z + pz * y / h), (math.cos(a + 2.1 * j), 1.5, math.sin(a + 2.1 * j)), 0.09, 0.9)
        if k % 3 == 0:
            t.avec(mat='toile', teinte='brun', ton=0.4).tube([(x + px, h - 0.05, z + pz), (x + px, h + 0.3, z + pz)], 0.035, 5, bouts=True)
    return o


def bouees(d):
    """Une ligne de flotteurs de verre et de bidons, 9 m, qui marque un filet posé ; y = 0 à la ligne d'eau."""
    o = Objet('bouees', d)
    r = Rep(o, mat='ecorce', teinte='corde', usure=0.4)
    au = lambda t: V(((t - 0.5) * 9, 0.03, 0.8 * math.sin(4 * t)))
    r.tube([au(k / 14) for k in range(15)], 0.025, 3)
    for k in range(10):
        c = au((k + 0.5) / 10)
        q = r.avec(mat='verre', teinte=('verre-vert', 'verre-bleu')[k % 2], ton=0.6) if k % 4 else r.avec(mat='tole', teinte='laque', ton=0.6)
        q.place(c.x, -0.1, c.z).tour([(0, 0), (0.15, 0.06), (0.19, 0.18), (0.13, 0.31), (0, 0.36)], 8)
    perche(r.avec(teinte='bambou'), (-4.6, -1, 0), (-4.4, 2.6, 0), 0.05, 5)
    f = lambda s, t: (-4.4 + 0.8 * s, 2.5 - 0.5 * t, 0.1 * math.sin(4 * s))
    q = r.avec(mat='toile', teinte='chair', souple=0.5, ton=0.65)
    q.nappe(f, 3, 1, 0.8, 0.5); q.nappe(lambda s, t: f(1 - s, t), 3, 1, 0.8, 0.5)
    return o


# --- Le bord des pontons ----------------------------------------------------------------------------------------------------------------------
def au_bord(nom, k, d):
    """Ce qu'on laisse au bord d'un ponton : 1,2 m de long, 0,5 de large, 0,4 de haut au plus. On passe à travers : il n'arrête personne."""
    o = Objet(nom, d)
    b, e = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.4, ton=0.5), Rep(o, mat='ecorce', teinte='corde', usure=0.4, mousse=0.3, ton=0.52)
    seau = lambda r, x, z, h=0.28: r.place(x, 0, z).tour([(0.10, 0.0), (0.135, h), (0.12, h), (0.09, 0.05), (0, 0.05)], 9)
    def love(x, z, n, ray):
        e.tube([(x + ray * math.cos(a), 0.03 + 0.045 * a / (2 * PI), z + ray * math.sin(a)) for a in (2 * PI * q / 9 for q in range(9 * n + 1))], 0.024, 4)
    if k == 0:
        love(-0.3, 0, 4, 0.19); seau(b, 0.28, 0.02); e.tube([(0.16, 0.27, 0.02), (0.28, 0.42, 0.02), (0.40, 0.27, 0.02)], 0.009, 4)
        e.tube([(-0.1, 0.03, 0.05), (0.1, 0.02, 0.17), (0.5, 0.02, 0.2), (0.6, -0.05, 0.24)], 0.02, 4)
    elif k == 1:
        for q, (x, z, h) in enumerate(((-0.35, 0, 0.36), (-0.05, 0.06, 0.27), (0.18, -0.05, 0.2), (0.45, 0.03, 0.33))):
            t = Rep(o, mat='faience', teinte=('ocre', 'jade', 'porcelaine', 'brun')[q], usure=0.3, mousse=0.3, ton=0.45).place(x, 0, z, ry=70 * q)
            t.tour([(h * 0.3, 0), (h * 0.46, h * 0.5), (h * 0.4, h * 0.8), (h * 0.22, h * 0.9), (h * 0.26, h), (h * 0.18, h), (h * 0.15, h * 0.85), (0, h * 0.8)], 10)
    elif k == 2:
        f = lambda s, t: V((0.6 * math.cos(2 * PI * s) * (1 - t), 0.02 + 0.24 * math.sin(PI * t / 2) * (0.8 + 0.3 * math.sin(6 * PI * s + 3 * t)), -0.23 * math.sin(2 * PI * s) * (1 - t)))
        e.avec(mat='toile', teinte='drap', usure=0.5, ton=0.4).nappe(f, 14, 4, 2.6, 0.6)
        for q in range(9):
            c = f(bruit('fl', q), 0.15 + 0.6 * bruit('fl', q, 't'))
            e.avec(mat='verre' if q % 3 else 'toile', teinte='verre-vert' if q % 3 else 'orange', ton=0.6).place(c.x, c.y - 0.01, c.z).tour([(0, 0), (0.05, 0.03), (0.05, 0.06), (0, 0.09)], 7)
        e.tube([(-0.62, 0.02, 0.1), (-0.2, 0.2, 0.12), (0.2, 0.18, -0.02), (0.66, 0.02, 0.08)], 0.014, 4)
    elif k == 3:
        for q, z in enumerate((-0.1, 0.02, 0.13)):
            perche(e.avec(teinte='bambou'), (-0.9, 0.04 + 0.01 * q, z), (0.8 + 0.1 * q, 0.05, z + 0.05 * (q - 1)), 0.028, 6)
        b.place(-0.55, 0.05, 0.02, ry=3).boite(-0.3, 0.3, 0.04, 0.065, -0.08, 0.08)
        n = e.avec(teinte='bambou', ton=0.6).place(0.45, 0.06, -0.02)
        n.tour([(0.15, 0), (0.22, 0.16), (0.23, 0.2), (0.2, 0.2), (0.14, 0.03), (0, 0.03)], 12)
    elif k == 4:
        for q in range(3):
            c = b.place(-0.42 + 0.42 * q, 0, 0.03 * (q % 2), ry=6 * q - 6)
            c.boite(-0.19, 0.19, 0, 0.09 + 0.09 * (q == 1), -0.14, 0.14)
            for j in range(4):
                c.avec(mat='faience', teinte='acier' if j % 2 else 'ivoire', mousse=0, ton=0.5).place(-0.13 + 0.085 * j, 0.10 + 0.09 * (q == 1), 0, ry=90 + 12 * (j - 2)).tour([(0, -0.012), (0.028, 0), (0.0, 0.014)], 6)
    else:
        for q, x in enumerate((-0.45, -0.17, 0.12, 0.42)):
            r = Rep(o, mat='tole' if q % 2 else 'faience', teinte=('laque', 'ocre', 'jade', 'brun')[q], usure=0.5, ton=0.5)
            seau(r, x, 0.02 * (q % 2), 0.17 + 0.05 * (q % 2))
            g = Rep(o, mat='feuille', teinte='vert' if q != 2 else 'herbe', souple=0.6)
            for j in range(9):
                g.feuille((x + 0.04 * math.cos(j), 0.15, 0.04 * math.sin(j)), (0.5 * math.cos(2.4 * j), 1, 0.5 * math.sin(2.4 * j)), 0.05, 0.26 + 0.1 * bruit(q, j))
    return o


def flanc(nom, k, d):
    """Ce qui pend au flanc d'un ponton, jusque dans l'eau, 1,6 m de long : z = 0 est sa planche de rive, +z le large."""
    o = Objet(nom, d)
    e = Rep(o, mat='ecorce', teinte='corde', usure=0.4, mousse=0.5, ton=0.45)
    if k == 0:                                               # des boudins de corde, contre les coques
        for q in range(3):
            x = -0.55 + 0.55 * q
            e.tube([(x, 0.02, -0.05), (x, 0.03, 0.06), (x, -0.14, 0.12)], 0.012, 4)
            e.tube([(x, -0.12, 0.13), (x + 0.01, -0.2, 0.14), (x, -0.5, 0.14), (x, -0.58, 0.13)], [0.03, 0.075, 0.075, 0.03], 7, bouts=True)
    elif k == 1:                                             # un filet qui sèche, à cheval sur le bord
        f = lambda s, t: V((-0.8 + 1.6 * s, 0.03 - 0.62 * t ** 1.3 * (0.75 + 0.25 * math.sin(7 * s)), 0.04 + 0.1 * math.sin(PI * min(1, 1.6 * t)) + 0.03 * math.sin(20 * s)))
        r = e.avec(mat='toile', teinte='drap', souple=0.2)
        r.nappe(f, 9, 4, 1.6, 0.7); r.nappe(lambda s, t: f(1 - s, t), 9, 4, 1.6, 0.7)
        for q in range(7):
            c = f((q + 0.5) / 7, 0.95)
            e.avec(mat='toile', teinte='orange' if q % 3 == 0 else 'coton-ecru').place(c.x, c.y - 0.03, c.z).tour([(0, 0), (0.035, 0.02), (0.035, 0.05), (0, 0.07)], 6)
    else:                                                    # les algues et les moules, à la ligne d'eau
        g = Rep(o, mat='feuille', teinte='vert', souple=0.5)
        for q in range(16):
            g.feuille((-0.8 + 0.107 * q, -0.32 - 0.12 * bruit('fa', q), 0.05), (0.25 * math.sin(3 * q), -1, 0.35), 0.07, 0.3 + 0.2 * bruit('fb', q))
        m = e.avec(teinte='charbon', ton=0.35)
        for q in range(14):
            m.place(-0.8 + 1.6 * bruit('fc', q), -0.3 - 0.16 * bruit('fd', q), 0.05, rx=60, ry=360 * bruit(q)).tour([(0.03, 0), (0.024, 0.04), (0, 0.07)], 5)
    return o


OBJETS = {**{'au-bord-%d' % k: (lambda d, k=k: au_bord('au-bord-%d' % k, k, d)) for k in range(6)}, **{'flanc-%d' % k: (lambda d, k=k: flanc('flanc-%d' % k, k, d)) for k in range(3)},
          **{'immeuble-%d' % k: (lambda d, k=k: immeuble('immeuble-%d' % k, (9, 11, 8, 12, 10, 9)[k], (9, 10, 8, 9, 11, 8)[k], (3, 4, 5, 3, 6, 4)[k], d)) for k in range(6)},
          **{'pilotis-%d' % k: (lambda d, k=k: pilotis('pilotis-%d' % k, d)) for k in range(6)}, **{'carrelet-%d' % k: (lambda d, k=k: carrelet('carrelet-%d' % k, d)) for k in range(2)},
          'vedette': vedette, 'chaland': chaland, **{'filets-loin-%d' % k: (lambda d, k=k: filets('filets-loin-%d' % k, d)) for k in range(2)},
          **{'jacinthes-%d' % k: (lambda d, k=k: jacinthes('jacinthes-%d' % k, d)) for k in range(2)}, **{'roseaux-%d' % k: (lambda d, k=k: roseaux('roseaux-%d' % k, d)) for k in range(2)},
          **{'arbre-rive-%d' % k: (lambda d, k=k: arbre_loin('arbre-rive-%d' % k, d)) for k in range(3)},
          'pont-fer': lambda d: pont_fer('pont-fer', False, d), 'pont-fer-casse': lambda d: pont_fer('pont-fer-casse', True, d),
          'cheminee': cheminee, 'cargo': cargo, 'ilot': ilot, 'pagode': pagode, 'bouees': bouees}

_n = lambda debut: [nom for nom in OBJETS if nom.startswith(debut)]
FICHES = [
    fiche('Au bord des pontons', [*_n('au-bord'), *_n('flanc')], 'le village flottant', 'avant, pendant', 'supposé', "Un seau, des jarres, un filet, des herbes en pot : chacun rangeait dehors ce que sa maison ne pouvait pas contenir."),
    fiche('La ville au-dessus du quai', [*_n('immeuble'), 'cheminee'], 'le village flottant', 'avant', 'vu', "Les immeubles à balcons du bord de la rivière et la cheminée d'une filature : le linge y est encore, personne ne le rentre."),
    fiche('Maisons sur pilotis', _n('pilotis'), 'le village flottant', 'avant, pendant', 'vu', "Ceux qui n'avaient pas de bateau ont bâti sur la vase, avec ce que la rivière apportait."),
    fiche('Grands filets levants', [*_n('carrelet'), *_n('filets-loin'), 'bouees'], 'le village flottant', 'avant', 'vu', "On descend le filet, on attend, on le lève à deux : il nourrissait une famille. Il est resté levé."),
    fiche('Épaves de fer', ['vedette', 'chaland'], 'le village flottant', 'pendant', 'supposé', "Une vedette de la marine coulée par l'arrière, un chaland coupé en deux. Tout ce qui était en bois a brûlé ; le fer est resté."),
    fiche('Le caboteur échoué', ['cargo'], 'le village flottant', 'pendant', 'supposé', "Il fuyait vers la mer, trop chargé. Il s'est couché sur le banc de vase."),
    fiche('Le pont de fer', ['pont-fer', 'pont-fer-casse'], 'le village flottant', 'avant, pendant', 'décrit', "Le pont de la ville sur la rivière ; l'armée en a fait sauter une travée pour couper la route."),
    fiche("L'îlot de la pagode", ['ilot', 'pagode', *_n('arbre-rive')], 'le village flottant', 'avant', 'vu', "Une tour de brique qui guidait les bateaux. Des buissons poussent sur ses toits."),
    fiche("Plantes d'eau", [*_n('jacinthes'), *_n('roseaux')], 'le village flottant', 'après', 'vu', "Plus aucune hélice ne les coupe : elles gagnent les bassins."),
]
