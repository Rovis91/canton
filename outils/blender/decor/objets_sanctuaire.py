# Ce qui bouge au temple (#123) : les portes à rondins, le palanquin, le dragon de toile pièce par pièce, la hallebarde, les pétards, et le bateau du village. fabriquer_mobiles.py --niveau temple.
# Montés par src/objets/sanctuaire.ts. Mesures : PALANQUIN et DRAGON, src/partie/sanctuaire.ts. L'avant est en +z, y = 0 au sol sous celui qui porte.
import math
import objets_lagune as L
import objets_village as O
from kit import NEUF, Objet, Rep, V, bruit
from objets import fiche, perche

PI = math.pi


def porte(nom, large):
    """Une porte à claire-voie de Canton : des rondins couchés dans un cadre, qui coulisse. On voit et on tire au travers. 3 m de haut."""
    def f(d):
        o = Objet(nom, d)
        r = Rep(o, mat='bois', teinte='noyer', usure=0.35, mousse=0.2, ton=0.62)
        x = large / 2
        for u in (-x + 0.08, -x / 3, x / 3, x - 0.08):
            r.bloc(u - 0.07, u + 0.07, 0, 3, -0.08, 0.08, 0.015)
        for y in (0.0, 2.88):
            r.bloc(-x, x, y, y + 0.12, -0.09, 0.09, 0.015)
        for k in range(13):
            y = 0.32 + 0.205 * k
            r.avec(ton=0.5 + 0.16 * bruit(nom, k)).tube([(-x + 0.05, y, 0), (0, y + 0.01, 0), (x - 0.05, y, 0)], 0.052, 8)
        for y in (0.9, 2.1):                                 # le madrier qui la barre, et ses ferrures
            r.avec(teinte='laque', ton=0.6).bloc(-x + 0.1, x - 0.1, y - 0.07, y + 0.07, 0.09, 0.17, 0.015)
            for s in (-1, 1):
                r.avec(mat='rouille', teinte='charbon').bloc(s * (x - 0.5) - 0.05, s * (x - 0.5) + 0.05, y - 0.11, y + 0.11, 0.08, 0.19, 0.01)
        return o
    return f


def palanquin(d):
    """Une chaise de cortège aux rideaux tirés, portée sur deux brancards ; son volet est à part."""
    o = Objet('palanquin', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.5, mousse=0.25, ton=0.66)
    n = r.avec(teinte='noyer', ton=0.5)
    for s in (-1, 1):
        n.tube([(s * 1.02, 1.34, -1.9), (s * 1.02, 1.38, 0), (s * 1.02, 1.34, 1.5)], 0.055, 8, bouts=True)
        for z in (-0.6, 0.6):
            n.boite(min(s * 0.74, s * 1.05), max(s * 0.74, s * 1.05), 1.3, 1.37, z - 0.04, z + 0.04, 'frhb')
    # la caisse : 1,5 × 1,6 × 1,55, soubassement plein, rideaux au-dessus
    r.bloc(-0.76, 0.76, 0.28, 0.4, -0.78, 0.78, 0.02)
    for s in (0, 90, 180, 270):
        q = r.place(0, 0.4, 0, ry=s)
        q.bloc(-0.72, 0.72, 0, 0.55, 0.66, 0.74, 0.015, 'frh')
        q.avec(teinte='laiton', usure=0.3, ton=0.7).bloc(-0.55, 0.55, 0.12, 0.43, 0.735, 0.755, 0.012, 'fgdhb')
        q.bloc(-0.76, -0.66, 0, 1.6, 0.66, 0.76, 0.015, 'frgd')
        t = q.avec(mat='toile', teinte='chair', usure=0.5, ton=0.45, souple=0.15)
        t.nappe(lambda a, b: ((a - 0.5) * 1.36, 0.55 + 1.05 * b, 0.69 + 0.03 * math.sin(26 * a) * (1.15 - b)), 14, 3, 1.36, 1.05)
        q.avec(teinte='laiton', usure=0.3, ton=0.65).bloc(-0.78, 0.78, 1.58, 1.68, 0.66, 0.79, 0.015)
        u = r.avec(mat='tuile', teinte='jade', usure=0.4, ton=0.5).place(0, 2.06, 0, ry=s)
        u.nappe(lambda a, b: ((2 * a - 1) * 1.02 * (1 - 0.88 * b), 0.42 * b * b + 0.16 * abs(2 * a - 1) ** 3 * (1 - b), 1.02 * (1 - 0.88 * b)), 8, 4, 2.0, 1.1)
        u.avec(ton=0.3).nappe(lambda a, b: ((1 - 2 * a) * 1.02 * (1 - 0.88 * b), 0.42 * b * b + 0.16 * abs(2 * a - 1) ** 3 * (1 - b) - 0.015, 1.02 * (1 - 0.88 * b)), 8, 4, 2.0, 1.1)
        r.avec(mat='toile', teinte='laiton', ton=0.6, souple=0.4).place(0, 2.06, 0, ry=s).nappe(lambda a, b: ((a - 0.5) * 1.96, -0.16 * (1 - b), 0.99), 12, 1, 1.96, 0.16)
    r.avec(teinte='laiton', usure=0.2, ton=0.75).place(0, 2.46, 0).tour([(0.14, 0), (0.17, 0.08), (0.06, 0.16), (0.1, 0.26), (0, 0.36)], 10)
    return o


def volet(d):
    """Le volet cloué devant le palanquin, 3 × 2 m : il en tombe quand on le pose. Son origine est au milieu de son bord du bas."""
    o = Objet('palanquin-volet', d)
    v = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.25, ton=0.5)
    for k in range(10):
        a = -1.5 + 0.3 * k
        h = 1.96 - 0.14 * bruit('v', k)
        v.avec(teinte='brun', usure=0.6, ton=0.42 + 0.22 * bruit('vt', k)).bloc(a + 0.006, a + 0.294, 0.05 * bruit('vb', k), h, -0.04, 0.04, 0.012)
    for y in (0.35, 1.5):
        v.avec(ton=0.42).bloc(-1.48, 1.48, y, y + 0.13, -0.11, -0.04, 0.015)
    m = v.avec(mat='tole', teinte='rouille', usure=0.6, ton=0.55)
    for x, y, l, h, a in ((-0.85, 0.3, 1.05, 0.8, 3), (0.72, 0.75, 1.2, 0.95, -4), (-0.55, 1.15, 0.9, 0.6, 6)):
        m.place(x, y, 0.05, rz=a).boite(-l / 2, l / 2, 0, h, -0.005, 0.008, 'fghdb')
    for s in (-1, 1):                                        # deux ronds peints, qui disent de loin que ce côté ne se perce pas
        v.avec(teinte='orange', usure=0.35, ton=0.6).place(s * 0.72, 1.2, 0.065, rx=90).tour([(0.24, 0), (0.24, 0.012), (0.15, 0.014)], 18)
        v.avec(teinte='charbon', ton=0.2).place(s * 0.72, 1.2, 0.062, rx=90).tour([(0.15, 0.012), (0, 0.015)], 14)
    return o


def dragon_corps(nom, k):
    """Un tronçon : 2 m de toile sur trois cerceaux de bambou, au-dessus de celui qui le porte ; une crête, des franges. Plus mince vers la queue."""
    def f(d):
        o = Objet(nom, d)
        R = 0.62 - 0.07 * k
        r = Rep(o, mat='toile', teinte='jade' if k % 2 == 0 else 'laque', usure=0.42, mousse=0.1, ton=0.62)
        y0 = 1.72
        arc = lambda a, z, e=0.0: ((R + e) * math.sin(a), y0 + (R + e) * 0.86 * math.cos(a) + 0.05 * math.cos(PI * z), z)
        A = 1.95                                             # l'arc : du flanc gauche au flanc droit
        r.nappe(lambda s, t: arc(A * (2 * s - 1), 1.0 - 2.0 * t, 0.015 * math.sin(20 * t)), 16, 9, 2 * A * R, 2.0)
        r.avec(teinte='brun', ton=0.3).nappe(lambda s, t: arc(A * (1 - 2 * s), 1.0 - 2.0 * t, -0.02), 12, 4, 2 * A * R, 2.0)
        e = r.avec(teinte='laiton', ton=0.66, usure=0.35)    # les écailles : des croissants cousus
        for i in range(7):
            z = 0.86 - 0.285 * i
            for j in range(7):
                a = -1.5 + 0.5 * j + (0.25 if i % 2 else 0)
                if abs(a) < 1.75 and abs(a) > 0.2:
                    p = [arc(a - 0.17, z, 0.025), arc(a, z - 0.2, 0.05), arc(a + 0.17, z, 0.025), arc(a, z - 0.07, 0.03)]
                    e.poly([p[3], p[2], p[1]]); e.poly([p[3], p[1], p[0]])
        c = r.avec(teinte='chair', ton=0.6, souple=0.3)      # la crête
        for i in range(6):
            z = 0.82 - 0.33 * i
            q = [V(arc(0, z, 0.0)), V(arc(0, z - 0.3, 0.0)), V(arc(0, z - 0.34, 0.3))]
            c.poly(q); c.poly(q[::-1])
        for s in (-1, 1):                                    # les franges
            b = r.avec(teinte='chair', ton=0.52, souple=0.7)
            g = lambda a, t, s=s: V(arc(s * A, 1.0 - 2.0 * a, 0.0)) + V((0.02 * s, -0.42 * (1 - t) * (0.75 + 0.25 * math.cos(a * 2 * PI * 9)), 0))
            b.nappe(g if s > 0 else (lambda a, t, g=g: g(1 - a, t)), 18, 1, 2.0, 0.42)
            b.avec(ton=0.35).nappe((lambda a, t, g=g: g(1 - a, t)) if s > 0 else g, 18, 1, 2.0, 0.42)
        w = r.avec(mat='ecorce', teinte='bambou', usure=0.3)
        for z in (-0.96, 0, 0.96):
            w.tube([arc(A * (2 * j / 10 - 1), z, -0.03) for j in range(11)], 0.016, 5)
        w.tube([(0.26, 1.05, 0.1), (0.1, 2.15, 0)], 0.022, 6, bouts=True)
        return o
    return f


def dragon_queue(d):
    o = dragon_corps('dragon-queue', 4)(d)
    r = Rep(o, mat='toile', teinte='laque', usure=0.42, mousse=0.1, ton=0.6)
    P = [(0, 1.95, -0.9), (0, 2.15, -1.5), (0, 2.5, -2.0), (0, 2.95, -2.25)]
    r.tube(P, [0.32, 0.22, 0.13, 0.03], 10)
    for s in (-1, 0, 1):
        t = r.avec(teinte='chair', ton=0.6, souple=0.6)
        q = [V((0, 2.75, -2.1)), V((0.32 * s, 3.45, -2.35 - 0.2 * abs(s))), V((0.12 * s + 0.1, 3.0, -2.3))]
        t.poly(q); t.poly(q[::-1])
    return o


def dragon_tete(d):
    """La tête du dragon de toile : long museau, bois de cerf, crinière de rubans, yeux ronds. Un costume sur une armature de bambou, dont la mâchoire est à part (`dragon-machoire`)."""
    o = Objet('dragon-tete', d)
    r = Rep(o, mat='toile', teinte='jade', usure=0.35, mousse=0.05, ton=0.66)
    # le crâne puis le museau : une forme tendue de l'arrière vers l'avant, plate dessous
    prof = [(-0.55, 0.55, 0.50, 2.15), (-0.2, 0.66, 0.58, 2.2), (0.15, 0.62, 0.50, 2.2), (0.45, 0.46, 0.34, 2.1), (0.8, 0.42, 0.28, 2.04), (1.1, 0.42, 0.27, 2.05), (1.28, 0.26, 0.14, 2.05)]
    def sec(t):
        x = t * (len(prof) - 1)
        i = min(int(x), len(prof) - 2)
        k = x - i
        return [a + (b - a) * k for a, b in zip(prof[i], prof[i + 1])]
    def peau(s, t, e=0.0):
        z, l, h, y = sec(t)
        a = PI * (2 * s - 1) * 0.62
        return ((l + e) * math.sin(a), y + (h + e) * math.cos(a) - 0.1, z)
    r.nappe(lambda s, t: peau(s, 1 - t), 20, 18, 2.4, 2.2)
    r.avec(teinte='brun', ton=0.25).nappe(lambda s, t: peau(1 - s, 1 - t, -0.02), 14, 10, 2.4, 2.2)
    z, l, h, y = prof[-1]
    r.poly([V(peau(s / 10, 1)) for s in range(11)][::-1])
    g = r.avec(teinte='laiton', ton=0.7, usure=0.3)
    for s in (-1, 1):
        g.tube([V(peau(0.5 + s * 0.5, 1 - t / 8, 0.03)) for t in range(9)], 0.045, 7, bouts=True)     # la lèvre
        r.avec(teinte='chair', ton=0.6).place(s * 0.17, 2.24, 1.2).tour([(0.13, -0.06), (0.15, 0.02), (0.08, 0.08), (0, 0.06)], 10)      # les naseaux
        # les yeux, gros et ronds, cerclés de blanc : d'eux vient l'orange qui menace
        w = r.place(s * 0.44, 2.52, 0.34, ry=s * 38, rx=68)
        w.avec(teinte='ivoire', ton=0.85, usure=0.1).tour([(0.24, -0.1), (0.24, 0.02), (0.17, 0.1), (0, 0.13)], 16)
        w.avec(teinte='orange', ton=0.7, usure=NEUF).place(0, 0.09, 0).tour([(0.15, 0), (0.14, 0.04), (0, 0.065)], 14)
        w.avec(teinte='charbon', ton=0.1, usure=NEUF).place(0, 0.14, 0).tour([(0.065, 0), (0.05, 0.02), (0, 0.03)], 10)
        r.avec(teinte='chair', ton=0.55).tube([(s * 0.2, 2.62, 0.52), (s * 0.45, 2.86, 0.36), (s * 0.74, 2.88, 0.1)], [0.05, 0.075, 0.02], 7)
        # les bois
        b = r.avec(mat='bois', teinte='corde', usure=0.3, ton=0.66)
        b.tube([(s * 0.25, 2.6, -0.1), (s * 0.42, 3.0, -0.35), (s * 0.4, 3.35, -0.75), (s * 0.55, 3.62, -1.0)], [0.075, 0.06, 0.045, 0.015], 8)
        b.tube([(s * 0.42, 3.0, -0.35), (s * 0.68, 3.22, -0.3), (s * 0.78, 3.45, -0.35)], [0.05, 0.035, 0.012], 7)
        b.tube([(s * 0.4, 3.33, -0.72), (s * 0.2, 3.6, -0.72)], [0.04, 0.012], 6)
        # les moustaches et l'oreille
        r.avec(teinte='chair', ton=0.6, souple=0.8).tube([(s * 0.3, 2.12, 1.12), (s * 0.75, 2.25, 1.2), (s * 1.05, 2.0, 0.95), (s * 1.2, 1.65, 0.75)], [0.035, 0.03, 0.022, 0.008], 6)
        q = [V((s * 0.58, 2.42, 0.0)), V((s * 1.02, 2.72, -0.28)), V((s * 0.62, 2.2, -0.3))]
        r.avec(teinte='laque', ton=0.6).poly(q); r.avec(teinte='laque', ton=0.6).poly(q[::-1])
        for k in range(4):                                   # les crocs du haut
            z = 0.62 + 0.17 * k
            r.avec(mat='faience', teinte='porcelaine', usure=0.05, ton=0.8).place(s * 0.34, 1.96, z, rx=180).tour([(0.045, 0), (0.035, 0.08), (0, 0.17)], 7)
    # le cou, qui rejoint le premier tronçon
    cou = lambda s, t: ((0.60 - 0.04 * t) * math.sin(1.95 * (2 * s - 1)), 1.74 + 0.36 * t + (0.54 - 0.02 * t) * math.cos(1.95 * (2 * s - 1)), -1.25 + 0.95 * t)
    r.avec(ton=0.5).nappe(lambda s, t: cou(s, 1 - t), 16, 5, 2.3, 1.0)
    r.avec(teinte='brun', ton=0.25).nappe(lambda s, t: V(cou(1 - s, 1 - t)) - V((0, 0.02, 0)), 12, 3, 2.3, 1.0)
    for k in range(26):                                      # la crinière de rubans
        a = -1.7 + 3.4 * k / 25
        p = V((0.6 * math.sin(a), 2.12 + 0.55 * math.cos(a), -0.45))
        u = V((0.35 * math.sin(a), 0.2 * math.cos(a) - 0.15, -0.65 - 0.25 * bruit('cr', k)))
        t = r.avec(teinte=('chair', 'laiton', 'laque')[k % 3], ton=0.6, souple=0.7)
        l = V((0.06 * math.cos(a), -0.06 * math.sin(a), 0))
        for q in ([p - l, p + l, p + u + l * 0.4, p + u - l * 0.4],):
            t.poly(q); t.poly(q[::-1])
    r.avec(teinte='laiton', usure=0.2, ton=0.75).place(0, 2.7, 0.3).tour([(0.1, 0), (0.13, 0.07), (0, 0.17)], 12)
    r.avec(mat='ecorce', teinte='bambou', usure=0.3).tube([(0.24, 1.0, 0.25), (0.12, 2.05, 0.1)], 0.028, 7, bouts=True)
    return o


def dragon_machoire(d):
    """La mâchoire du bas ; son origine est à sa charnière."""
    o = Objet('dragon-machoire', d)
    r = Rep(o, mat='toile', teinte='jade', usure=0.35, mousse=0.05, ton=0.56)
    l = lambda t: 0.40 - 0.16 * t ** 3
    r.nappe(lambda s, t: ((2 * s - 1) * l(1 - t) * -1, -0.05 - 0.13 * math.cos(PI * (s - 0.5)), 1.0 * (1 - t)), 10, 6, 0.8, 1.0)
    r.avec(teinte='chair', ton=0.5).nappe(lambda s, t: ((2 * s - 1) * l(1 - t), 0.0 - 0.05 * math.cos(PI * (s - 0.5)), 1.0 * (1 - t)), 8, 5, 0.8, 1.0)
    r.avec(teinte='laiton', ton=0.7).tube([(-l(k / 5), 0.0, k / 5) for k in range(6)] + [(l(1 - k / 5), 0.0, 1 - k / 5) for k in range(6)], 0.04, 6, bouts=True)
    r.avec(teinte='chair', ton=0.7, souple=0.3).nappe(lambda s, t: ((2 * s - 1) * 0.13 * (1 - 0.7 * (1 - t) ** 3), 0.06 + 0.1 * (1 - t) ** 2, 0.15 + 0.95 * (1 - t)), 4, 6, 0.26, 1.0)
    for s in (-1, 1):
        for k in range(4):
            r.avec(mat='faience', teinte='porcelaine', usure=0.05, ton=0.8).place(s * (l(0.45 + 0.15 * k) - 0.04), 0.02, 0.45 + 0.15 * k).tour([(0.035, 0), (0.025, 0.07), (0, 0.13)], 6)
    for k in range(7):                                       # la barbiche
        x = -0.18 + 0.06 * k
        q = [V((x - 0.03, -0.12, 0.9)), V((x + 0.03, -0.12, 0.9)), V((x * 1.3, -0.5 - 0.15 * bruit('bb', k), 0.8))]
        t = r.avec(teinte='ivoire', ton=0.7, souple=0.8)
        t.poly(q); t.poly(q[::-1])
    return o


def hallebarde(d):
    """La hallebarde de cérémonie, 2,3 m : hampe peinte en orange, lame en croissant, houppe. Couchée le long de z, le fer vers -z ; l'origine est là où la main droite la tient."""
    o = Objet('hallebarde', d)
    r = Rep(o, mat='bois', teinte='orange', usure=0.3, mousse=0.0, ton=0.8)  # l'orange de ce qui sert
    r.tube([(0, 0, 0.75), (0, 0, 0.1), (0, 0, -0.6), (0, 0, -1.2)], 0.019, 10, bouts=True)
    m = r.avec(mat='acier', teinte='acier', usure=0.3, ton=0.62)
    g = m.avec(teinte='laiton', usure=0.25)
    for z, a in ((0.76, 0.028), (-0.35, 0.024), (-1.16, 0.032), (-1.22, 0.028)):
        g.place(0, 0, z, rx=90).tour([(a * 0.7, -0.03), (a, -0.02), (a, 0.02), (a * 0.7, 0.03)], 10)
    # le fer : une pointe, et le croissant du côté qui frappe (vers -x)
    def lame(pts, e=0.007):
        n = len(pts)
        c = V([sum(p[k] for p in pts) / n for k in range(3)])
        for s in (-1, 1):
            haut = c + V((0, s * e, 0))
            for a, b in zip(pts, pts[1:] + pts[:1]):
                m.poly([haut, V(b), V(a)] if s < 0 else [haut, V(a), V(b)])
    lame([(-0.022, 0, -1.22), (0.022, 0, -1.22), (0.034, 0, -1.34), (0, 0, -1.62), (-0.034, 0, -1.34)], 0.012)
    dehors = [(-0.12 - 0.13 * math.sin(PI * k / 10), 0, -1.06 - 0.44 * k / 10) for k in range(11)]
    dedans = [(-0.12 - 0.045 * math.sin(PI * k / 10), 0, -1.06 - 0.44 * k / 10) for k in range(11)]
    for s in (-1, 1):
        for k in range(10):
            mi = [(V(dedans[j]) * 0.6 + V(dehors[j]) * 0.4) + V((0, s * 0.009, 0)) for j in (k, k + 1)]
            for q in ([V(dedans[k]), V(dedans[k + 1]), mi[1], mi[0]], [mi[0], mi[1], V(dehors[k + 1]), V(dehors[k])]):
                n = (q[1] - q[0]).cross(q[2] - q[0])
                m.poly(q if n.y * s > 0 else q[::-1])
    for z in (-1.2, -1.36):
        m.boite(-0.17, -0.01, -0.009, 0.009, z - 0.014, z + 0.014)
    h = r.avec(mat='toile', teinte='chair', usure=0.3, ton=0.55, souple=0.5)
    for k in range(12):
        a = 2 * PI * k / 12
        h.tube([(0.02 * math.cos(a), 0.02 * math.sin(a), -1.08), (0.055 * math.cos(a), 0.055 * math.sin(a) - 0.01, -0.99), (0.06 * math.cos(a), 0.05 * math.sin(a) - 0.04, -0.86)], [0.01, 0.012, 0.003], 4)
    w = r.avec(mat='coton', teinte='corde', ton=0.6)         # la prise des deux mains, entourée de corde
    for z0 in (-0.09, -0.62):
        w.tube([(0.0215 * math.cos(2.2 * k), 0.0215 * math.sin(2.2 * k), z0 + 0.0065 * k) for k in range(29)], 0.0045, 4)
    return o


def petards(d):
    """Une guirlande de pétards rouges pendue à une perche plantée, 1,3 m."""
    o = Objet('petards', d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.3, mousse=0.1, ton=0.55)
    perche(r, (0.24, 0, -0.02), (0.16, 1.32, 0), 0.02, 6)
    r.tube([(0.17, 1.28, 0), (0.0, 1.36, 0), (-0.05, 1.3, 0)], 0.012, 5)
    for a in range(3):
        r.tube([(0.23, 0.32, 0), (0.23 + 0.3 * math.cos(2.1 * a), 0, 0.3 * math.sin(2.1 * a))], 0.012, 5)
    p = r.avec(mat='enduit', teinte='chair', usure=0.1, ton=0.66)
    c = r.avec(teinte='corde')
    c.tube([(-0.05, 1.3, 0), (-0.05, 0.12, 0)], 0.006, 4)
    for k in range(17):
        y = 1.24 - 0.062 * k
        for s in range(3):
            a = 2.1 * s + 0.6 * k
            q = p.avec(ton=0.5 + 0.2 * bruit(k, s)).place(-0.05 + 0.045 * math.cos(a), y, 0.045 * math.sin(a), ry=-math.degrees(a), rz=-62)
            q.tour([(0.0, -0.004), (0.014, 0), (0.014, 0.058), (0, 0.062)], 6)
    p.avec(ton=0.6).place(-0.05, 0.1, 0).tour([(0.035, 0), (0.04, 0.03), (0.035, 0.1), (0, 0.11)], 8)
    return o


OBJETS = {'bateau': L.bateau, 'porte-6': porte('porte-6', 6.0), 'porte-5': porte('porte-5', 5.0), 'palanquin': palanquin, 'palanquin-volet': volet, 'hallebarde': hallebarde, 'petards': petards, 'dragon-tete': dragon_tete, 'dragon-machoire': dragon_machoire,
          'dragon-corps-a': dragon_corps('dragon-corps-a', 0), 'dragon-corps-b': dragon_corps('dragon-corps-b', 1), 'dragon-corps-c': dragon_corps('dragon-corps-c', 2), 'dragon-queue': dragon_queue}

FICHES = [
    fiche('Portes à rondins', ['porte-6', 'porte-5'], 'le temple', 'avant', 'vu', "La porte à claire-voie des vieilles maisons de Canton, agrandie : on voit qui vient, et on tire au travers."),
    fiche('Le palanquin', ['palanquin', 'palanquin-volet'], 'le temple', 'maintenant', 'inventé', "Une chaise de cortège que quatre goules portent encore. Quelqu'un avait cloué un volet devant : il arrête les balles."),
    fiche('Le dragon de toile', ['dragon-tete', 'dragon-machoire', 'dragon-corps-a', 'dragon-queue'], 'le temple', 'maintenant', 'inventé', "Le long costume des fêtes de quartier. Ceux qui le portaient le jour de l'accident ne l'ont jamais posé."),
    fiche('La hallebarde de cérémonie', ['hallebarde'], 'le temple', 'avant', 'décrit', "Une arme de cortège, en bois et en fer. Elle est longue : elle fauche tout ce qui est devant."),
    fiche('Guirlande de pétards', ['petards'], 'le temple', 'pendant', 'vu', "Les pétards des fêtes, roulés dans du papier rouge. Le bruit attire les goules."),
]
