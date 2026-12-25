# Les trois armes du jeu, tenues à 40 cm de l'œil : silhouettes extérieures et pièces visibles qui bougent, d'après des photos.
#
# Repère propre aux armes, en mètres : le canon pointe vers -z, y en haut, x à droite, origine au centre de la prise en main.
# Tout est dessiné à sa place dans l'arme au repos ; `piece` ramène ensuite chaque pièce autour de son pivot (`place` dans ARMES).
# Un point « de profil » s'écrit toujours (z, y). Ces armes viennent d'en face et sont entretenues : ni mousse, ni destruction.
import math
from mathutils.geometry import tessellate_polygon
from kit import NEUF, Objet, Rep, V, bruit

BLEUI, NU, SOMBRE = dict(mat='acier', teinte='bleui', ton=0.5), dict(mat='acier', teinte='acier', ton=0.38), dict(mat='toile', teinte='bleui', ton=0.0, usure=NEUF)
NOYER, LAITON = dict(mat='bois', teinte='noyer', ton=0.36), dict(mat='acier', teinte='laiton', ton=0.55)
GRAIN = 2.5                                                 # à 40 cm de l'œil, le grain des matières, fait pour des murs, est resserré d'autant


# --- Trois façons de faire une pièce ---------------------------------------------------------------------------------------------------
def demi_rond(n, p=1.0):
    """Demi-section ronde en n pans ; p < 1 : plus carrée."""
    return [(0 if k in (0, n) else math.sin(math.pi * k / n) ** p, (1 - math.cos(math.pi * k / n)) / 2) for k in range(n + 1)]


def boucle(table, coupe, retrait=0.0):
    """Le tour d'une coupe : A et B, ses deux bouts de profil, h sa demi-largeur. table : [(part de h, part du chemin de A à B)]."""
    (za, ya), (zb, yb), h = coupe[:3]
    L = math.hypot(zb - za, yb - ya)
    f = lambda t: min(1 - retrait / L, max(retrait / L, t))
    droite = [(max(0, h * x - retrait), ya + (yb - ya) * f(t), za + (zb - za) * f(t)) for x, t in table]
    return [V(p) for p in droite] + [V((-x, y, z)) for (x, y, z), (fx, _) in zip(droite[::-1], table[::-1]) if fx > 0]


def peau(r, table, coupes, trou=None, ep=0.0012, nues=(), bouts=True):
    """Peau tendue sur des coupes successives. trou(i, k) : case absente, k comptée le long du flanc droit ; la tôle a alors une
    épaisseur et un dedans sombre. nues : rangs des tronçons au métal nu."""
    P = [boucle(table, c) for c in coupes]
    n, m = len(P[0]), len(P) - 1
    centre = [sum(b, V((0, 0, 0))) / n for b in P]
    vol = sum((P[i][k] - centre[i]).dot((P[i + 1][k] - P[i][k]).cross(P[i][(k + 1) % n] - P[i][k])) for i in range(m) for k in range(n))
    S = [0]
    for a, b in zip(centre, centre[1:]):
        S.append(S[-1] + (b - a).length)
    T = [0]
    gros = max(P, key=lambda b: sum((b[k] - b[k - 1]).length for k in range(n)))
    for k in range(n):
        T.append(T[-1] + (gros[(k + 1) % n] - gros[k]).length)
    def quad(rep, ch, q, uv, envers=False):
        if (vol < 0) != envers:
            q, uv = q[::-1], uv[::-1]
        for t in ((0, 1, 2), (0, 2, 3)):
            a, b, c = (q[x] for x in t)
            if (b - a).cross(c - a).length > 1e-11:
                rep.tri(ch, (a, b, c), [uv[x] for x in t])
    ch, nu, dedans = r.charte(), r.avec(**NU), r.avec(**SOMBRE)
    if trou:
        D, chd = [boucle(table, c, ep) for c in coupes], r.charte()
    vide = lambda i, k: bool(trou) and 0 <= i < m and trou(i, k % n)
    for i in range(m):
        for k in range(n):
            l = (k + 1) % n
            uv = [(S[i], T[k]), (S[i + 1], T[k]), (S[i + 1], T[k + 1]), (S[i], T[k + 1])]
            if not vide(i, k):
                quad(nu if i in nues else r, ch, [P[i][k], P[i + 1][k], P[i + 1][l], P[i][l]], uv)
                if trou:
                    quad(dedans, chd, [D[i][k], D[i + 1][k], D[i + 1][l], D[i][l]], uv, True)
                continue
            for bord, (a, b), (c, d) in ((vide(i - 1, k), (i, l), (i, k)), (vide(i + 1, k), (i + 1, k), (i + 1, l)),
                                         (vide(i, k - 1), (i, k), (i + 1, k)), (vide(i, k + 1), (i + 1, l), (i, l))):
                if not bord:                                # la tranche de la tôle, polie par le passage des pièces
                    quad(nu, nu.charte(), [P[a][b], P[c][d], D[c][d], D[a][b]], [(0, 0), (0.01, 0), (0.01, ep), (0, ep)])
    if bouts:
        for b, sens in ((P[0], vol > 0), (P[-1], vol < 0)):
            r.poly(b if sens else b[::-1])


def plaque(r, pts, x0, x1, c=0.0012, creux=None, usee=0.65):
    """Contour de profil (z, y) épais de x0 à x1, arêtes cassées de c (ou (c gauche, c droite) ; 0 : flanc caché, non dessiné), le métal nu par endroits.
    creux : (contour, profondeur) d'un évidement sur les deux flancs."""
    aire = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
    pts = [V((*p, 0)) for p in (pts if aire > 0 else pts[::-1])]
    n = len(pts)
    nrm = [V((-(pts[(i + 1) % n] - pts[i]).y, (pts[(i + 1) % n] - pts[i]).x, 0)).normalized() for i in range(n)]
    onglet = [(nrm[i - 1] + nrm[i]) / max(0.4, 1 + nrm[i - 1].dot(nrm[i])) for i in range(n)]
    p3 = lambda x, p: (x, p.y, p.x)
    metal = r.mat == 'acier'
    for x, sens, k in ((x0, -1, 0), (x1, 1, 1)):
        ca = c[k] if isinstance(c, tuple) else c
        if not ca:
            continue                                        # flanc caché contre l'autre moitié
        bord = [p + o * ca for p, o in zip(pts, onglet)]
        contours, ch = [bord], r.charte()
        if creux:
            contours.append([V((*p, 0)) for p in creux[0]])
        tous = [p for q in contours for p in q]
        def face(rep, t, x, ch):
            if (t[1] - t[0]).cross(t[2] - t[0]).z * sens > 0:           # (z, y) est un repère à main gauche vu de +x
                t = t[::-1]
            rep.tri(ch, [p3(x, p) for p in t], [(p.x, p.y) for p in t])
        for t in tessellate_polygon(contours):
            face(r, [tous[j] if isinstance(j, int) else j for j in t], x, ch)
        if creux:
            fond, q, rf = x - sens * creux[1], contours[1], r.avec(ton=r.ton - 0.25)
            chf = r.charte()
            for t in tessellate_polygon([q]):
                face(rf, [q[j] for j in t], fond, chf)
            for a, b in zip(q, q[1:] + q[:1]):
                mil = (a + b) / 2 - sum(q, V((0, 0, 0))) / len(q)
                w = [p3(x, a), p3(x, b), p3(fond, b), p3(fond, a)]
                nn = (V(w[1]) - V(w[0])).cross(V(w[3]) - V(w[0]))
                (r.avec(**NU) if metal else r).poly(w if nn.dot(V((0, mil.y, mil.x))) < 0 else w[::-1])
        for i in range(n):
            j, xr = (i + 1) % n, x - sens * ca
            nue = metal and bruit('arete', round(pts[i].x, 4), round(pts[i].y, 4), k) < usee
            w = [p3(xr, pts[i]), p3(x, bord[i]), p3(x, bord[j]), p3(xr, pts[j])]
            (r.avec(**NU) if nue else r.avec(ton=r.ton + 0.12)).poly(w if sens > 0 else w[::-1])
    c0, c1 = c if isinstance(c, tuple) else (c, c)
    ch, s = r.charte(), 0
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        l = (b - a).length
        q, uv = [p3(x0 + c0, a), p3(x1 - c1, a), p3(x1 - c1, b), p3(x0 + c0, b)], [(s, x0), (s, x1), (s + l, x1), (s + l, x0)]
        for t in ((0, 1, 2), (0, 2, 3)):
            r.tri(ch, [q[x] for x in t], [uv[x] for x in t])
        s += l


def bande(r, pts, x0, x1, e, c=0.0008):
    """Lame de métal d'épaisseur e pliée le long d'un chemin de profil : pontet, détente."""
    P = [V((*p, 0)) for p in pts]
    n = []
    for i in range(len(P)):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        n.append(V((-t.y, t.x, 0)) * e / 2)
    plaque(r, [tuple((p + q)[:2]) for p, q in zip(P, n)] + [tuple((p - q)[:2]) for p, q in reversed(list(zip(P, n)))], x0, x1, c)


def rond(r, y, z, profil, n=12, x=0.0):
    """Pièce tournée d'axe z : profil = [(rayon, distance vers l'avant depuis z)]."""
    r.place(x, y, z, rx=-90).tour(profil, n)


def bouche(r, y, z, R, ame, creux=0.012):
    """Le bout du canon : couronne de métal nu et trou noir."""
    rond(r.avec(**NU), y, z, [(R, -0.0015), (R - 0.001, 0), (ame, 0)])
    rond(r.avec(**SOMBRE), y, z, [(ame, 0), (ame, -creux), (0, -creux)])


def noir(r, x0, x1, y0, y1, z0, z1, face):
    """Fond sombre : une seule face d'une boîte."""
    r.avec(**SOMBRE).boite(x0, x1, y0, y1, z0, z1, face)


# --- Le bois rafistolé -----------------------------------------------------------------------------------------------------------------
def coupe_a(coupes, t):
    """La coupe à la position t, comptée en rangs (1.5 : entre la deuxième et la troisième)."""
    i = min(int(t), len(coupes) - 2)
    m = lambda a, b: a + (b - a) * (t - i)
    A, B = coupes[i], coupes[i + 1]
    return tuple(m(*p) for p in zip(A[0], B[0])), tuple(m(*p) for p in zip(A[1], B[1])), m(A[2], B[2])


def ligature(r, table, coupes, t0, t1, tours, ray=0.0009, **matiere):
    """Tours de fil serrés autour d'un bois fendu."""
    n, pts = len(boucle(table, coupes[0])), []
    for j in range(tours * n + 1):
        b = boucle(table, coupe_a(coupes, t0 + (t1 - t0) * j / (tours * n)), -0.4 * ray)
        pts.append(b[j % n])
    r.avec(**(matiere or dict(NU, ton=0.25))).tube(pts, ray, 3, bouts=True)


def fente(r, table, coupes, k, t0, t1):
    """Fente du bois : un trait noir à fleur de peau, qui serpente un peu."""
    pts = []
    for j in range(7):
        b = boucle(table, coupe_a(coupes, t0 + (t1 - t0) * j / 6))
        pts.append(b[k] + (b[k + 1] - b[k]) * (0.3 + 0.5 * bruit('fente', k, j)))
    r.avec(mat='bois', teinte='noyer', ton=0.0).tube(pts, [0.0002] + [0.0008] * 5 + [0.0002], 3)


# --- Pistolet, forme du Type 54 : 195 mm, plat, 23 mm de large à la culasse ----------------------------------------------------------------
AXE_P = 0.0335                                              # hauteur de l'axe du canon
GLISSIERE = [(0.92, 0), (1, 0.05), (1, 0.45), (1, 0.66), (0.86, 0.85), (0.5, 0.97), (0, 1)]


def pistolet_corps(r):
    m, nu = r.avec(**BLEUI), r.avec(**NU)
    plaque(m, [(-0.150, 0.0222), (0.031, 0.0222), (0.0365, 0.0165), (0.0405, 0.0095), (0.0390, 0.0055), (0.0310, 0.0010), (0.0262, -0.0095), (0.0258, -0.034),
               (0.0300, -0.060), (0.0368, -0.0785), (-0.0090, -0.0820), (-0.0125, -0.058), (-0.0172, -0.020), (-0.0212, -0.003), (-0.0240, 0.0040), (-0.0265, 0.0092),
               (-0.072, 0.0100), (-0.150, 0.0110)], -0.0103, 0.0103)
    bande(m, [(-0.0745, 0.0110), (-0.0700, -0.0040), (-0.0630, -0.0165), (-0.0520, -0.0228), (-0.0350, -0.0240), (-0.0250, -0.0215), (-0.0150, -0.0190)], -0.0048, 0.0048, 0.0032)
    rond(m, AXE_P, -0.055, [(0.0064, 0), (0.0064, 0.0985)])
    bouche(r, AXE_P, -0.155, 0.0064, 0.0039, 0.0006)                                        # peu creusé : la face de la culasse passe juste derrière
    rond(nu, AXE_P, -0.021, [(0, 0), (0.0082, 0), (0.0082, 0.036), (0.0064, 0.036)])        # le tonnerre, qu'on voit par la fenêtre
    rond(nu, 0.0245, -0.060, [(0.0030, 0), (0.0030, 0.088), (0, 0.088)], 8)                 # la tige du ressort, à nu quand la culasse recule
    noir(r, -0.0085, 0.0085, 0.0100, 0.0225, -0.040, 0.026, 'h')
    noir(r.place(0, -0.0804, 0.0139, rx=4.4), -0.0066, 0.0066, -0.0006, 0, -0.0185, 0.0185, 'b')   # l'entrée du chargeur, sous la crosse
    plaque(m, [(0.0215, 0.0200), (0.0345, 0.0200), (0.0330, 0.0290), (0.0215, 0.0290)], -0.0062, 0.0062, 0.0008)
    plaque(m, [(-0.066, 0.0130), (-0.060, 0.0190), (-0.030, 0.0190), (-0.022, 0.0165), (-0.022, 0.0130)], -0.0122, -0.0100, 0.0006)   # l'arrêtoir
    for x, sens in ((0.0100, 90), (-0.0100, -90)):
        for z, y, ray in ((-0.0585, 0.0145, 0.0030), (-0.0163, -0.0055, 0.0034)):
            nu.place(x, y, z, rz=-sens).tour([(ray, 0), (ray, 0.0012), (ray * 0.7, 0.0018), (0, 0.0018)], 8)
    b = r.avec(**dict(NOYER, ton=0.34))                     # les plaquettes : du bois taillé à la main, strié dans la longueur
    for sens in (1, -1):
        def f(s, t):
            u = s if sens > 0 else 1 - s
            y = 0.0010 - 0.0750 * t
            za, zb = -0.0178 + 0.0088 * t ** 1.1, 0.0236 + 0.0010 * t + 0.0095 * t ** 3
            j = round(u * 16)
            creux = 0.0011 if j % 2 == 0 and 0 < j < 16 else 0
            plat = 0 if j in (0, 16) or t in (0, 1) else 0.0034 + 0.0012 * math.sin(math.pi * u) - creux
            return sens * (0.0102 + plat), y, za + (zb - za) * (1 - u)
        T = (0, 0.03, 0.35, 0.68, 0.97, 1)
        b.nappe(lambda t, s: f(s, T[round(t * 5)]), 5, 16, 0.075, 0.043)
    coupes = [((-0.0136, -0.052), (0.0288, -0.050), 0.0151), ((-0.0127, -0.0585), (0.0298, -0.0565), 0.0151)]
    ligature(r, [(0.70, 0), (0.98, 0.08), (1.04, 0.5), (0.98, 0.92), (0.70, 1)], coupes, 0, 1, 3, 0.0008)
    m.tube([(-0.0095, -0.074, 0.030), (-0.0135, -0.079, 0.031), (-0.0135, -0.084, 0.0295), (-0.0095, -0.084, 0.0275)], 0.0011, 5, bouts=True)      # l'anneau de la dragonne


def pistolet_culasse(r):
    m, nu = r.avec(**BLEUI), r.avec(**NU)
    c = lambda z, k=0.0: ((z, 0.0205 + k), (z, 0.0420 - k), 0.0113 - k)
    peau(m, GLISSIERE, [c(-0.1540, 0.0011), c(-0.1528), c(-0.0560), c(-0.0205), c(0.0290), c(0.0300, 0.0010)], lambda i, k: i == 2 and 2 <= k <= 5, nues=(0, 4), bouts=False)
    t = boucle(GLISSIERE, c(-0.1540, 0.0011))
    nu.poly(t if (t[1] - t[0]).cross(t[3] - t[0]).z < 0 else t[::-1])
    t = boucle(GLISSIERE, c(0.0300, 0.0010))
    m.poly(t if (t[1] - t[0]).cross(t[3] - t[0]).z > 0 else t[::-1])
    rond(m, AXE_P, -0.1535, [(0.0079, 0), (0.0079, 0.0014), (0.0064, 0.0014)])               # la bague autour du canon et le bouchon du ressort
    rond(m, 0.0245, -0.1535, [(0.0030, 0), (0.0030, 0.0012), (0, 0.0012)], 8)
    nu.boite(-0.0098, 0.0098, 0.0222, 0.0405, -0.0215, -0.0208, 'r')                         # la tranche qui pousse la cartouche
    m.avec(ton=0.12).boite(-0.01135, 0.01135, 0.0225, 0.0360, 0.0030, 0.0259, 'gd')         # les stries, droites, sur un fond plus sombre
    for k in range(10):
        z = 0.0030 + k * 0.0024
        for s in (1, -1):
            x = sorted((s * 0.0110, s * 0.0119))
            m.avec(ton=0.62).boite(x[0], x[1], 0.0225, 0.0360, z, z + 0.0013, 'frh' + ('d' if s > 0 else 'g'))
    plaque(m, [(-0.1500, 0.0415), (-0.1380, 0.0415), (-0.1400, 0.0452), (-0.1455, 0.0452)], -0.0011, 0.0011, 0.0003)
    plaque(m, [(0.0180, 0.0415), (0.0265, 0.0415), (0.0265, 0.0440), (0.0200, 0.0440)], -0.0070, 0.0070, 0.0005)
    for s in (1, -1):
        x = sorted((s * 0.0012, s * 0.0060))
        m.boite(x[0], x[1], 0.0440, 0.0456, 0.0225, 0.0265, 'frgdh')
    plaque(nu, [(-0.020, 0.0345), (0.0010, 0.0345), (0.0010, 0.0372), (-0.020, 0.0372)], 0.0105, 0.0120, 0.0005)       # l'extracteur


def pistolet_chien(r):
    plaque(r.avec(**BLEUI), [(0.0295, 0.0215), (0.0345, 0.0215), (0.0375, 0.0270), (0.0405, 0.0325), (0.0408, 0.0360), (0.0385, 0.0382), (0.0350, 0.0380), (0.0318, 0.0350), (0.0305, 0.0290)],
           -0.0040, 0.0040, 0.0009, usee=0.9)
    for k in range(3):
        r.avec(**NU).place(0, 0.0333 + 0.0018 * k, 0.0408 - 0.0008 * k, rx=-20).boite(-0.0034, 0.0034, 0, 0.0008, -0.001, 0.0006, 'fhb')


def pistolet_detente(r):
    bande(r.avec(**NU), [(-0.0310, 0.0095), (-0.0335, 0.0030), (-0.0338, -0.0040), (-0.0322, -0.0105), (-0.0295, -0.0145)], -0.0036, 0.0036, 0.0038)


def pistolet_chargeur(r):
    m = r.avec(**dict(BLEUI, ton=0.62))
    plaque(m, [(-0.0045, -0.0800), (0.0325, -0.0795), (0.0185, 0.0180), (-0.0185, 0.0180)], -0.0058, 0.0058, 0.0015)
    plaque(m, [(-0.0155, -0.0822), (0.0372, -0.0785), (0.0368, -0.0825), (-0.0120, -0.0868), (-0.0150, -0.0855)], -0.0108, 0.0108, 0.0010)
    for k in range(5):                                      # les trous où l'on compte les coups
        y = -0.060 + 0.014 * k
        for s in (1, -1):
            r.avec(**SOMBRE).place(s * 0.0057, y, 0.0118 - 0.144 * (y + 0.080) + 0.009, rz=-90 * s).tour([(0.0021, 0.0003), (0, 0.0003)], 6)
    balle(r.place(0, 0.0205, 0.0165), PETITE, 0.035)


def balle(r, profil, ogive):
    """Cartouche couchée, culot en z = 0, pointe vers l'avant. ogive : [(rayon, distance)] de la balle, après le collet."""
    etui, pointe = profil
    rond(r.avec(**LAITON), 0, 0, [(0, 0)] + etui, 8)
    rond(r.avec(mat='acier', teinte='cuivre', ton=0.55), 0, 0, pointe, 8)
    rond(r.avec(**dict(LAITON, ton=0.3)), 0, 0.0001, [(0, 0), (0.0022, 0)], 6)


PETITE = ([(0.0049, 0), (0.0049, 0.0010), (0.0042, 0.0018), (0.0048, 0.0028), (0.0047, 0.0185), (0.0042, 0.0205), (0.0042, 0.0250), (0.0039, 0.0250)],
          [(0.0039, 0.0250), (0.0038, 0.0285), (0.0028, 0.0325), (0.0012, 0.0345), (0, 0.0348)])
MOYENNE = ([(0.0056, 0), (0.0056, 0.0012), (0.0048, 0.0020), (0.0056, 0.0032), (0.0051, 0.0305), (0.0043, 0.0335), (0.0043, 0.0387), (0.0039, 0.0387)],
           [(0.0039, 0.0387), (0.0038, 0.0425), (0.0029, 0.0490), (0.0014, 0.0545), (0, 0.0558)])


# --- Fusil à pompe, forme du Winchester Model 12 : 1,003 m, canon de 508 mm ----------------------------------------------------------------
CANON_W, TUBE_W = 0.045, 0.016                              # hauteurs des axes du canon et du tube
BOITE_W = [(0.55, 0), (0.93, 0.05), (1, 0.16), (1, 0.46), (1, 0.84), (0.90, 0.93), (0.52, 0.99), (0, 1)]
BOIS = demi_rond(6, 0.8)
CROSSE_W = [((0.000, 0.0005), (0.000, 0.0400), 0.0157), ((0.016, -0.0050), (0.014, 0.0300), 0.0165), ((0.036, -0.0170), (0.032, 0.0215), 0.0170), ((0.058, -0.0360), (0.052, 0.0160), 0.0180),
            ((0.068, -0.0435), (0.064, 0.0145), 0.0184), ((0.078, -0.0465), (0.076, 0.0145), 0.0186), ((0.090, -0.0440), (0.088, 0.0155), 0.0187), ((0.102, -0.0415), (0.100, 0.0185), 0.0189), ((0.118, -0.0420), (0.116, 0.0205), 0.0198),
            ((0.200, -0.0780), (0.200, 0.0110), 0.0218), ((0.302, -0.1240), (0.3020, -0.0045), 0.0222)]


def pompe_corps(r):
    m, nu = r.avec(**BLEUI), r.avec(**NU)
    c = lambda z, y0=0.0, y1=0.058, h=0.0160: ((z, y0), (z, y1), h)
    peau(m, BOITE_W, [c(-0.1850, 0.0015, 0.0565, 0.0147), c(-0.1835), c(-0.1520), c(-0.0820), c(-0.0520), c(-0.0380, 0, 0.0570), c(-0.0250, 0, 0.0545), c(-0.0130, 0.0005, 0.0492), c(-0.0040, 0.0015, 0.0425, 0.0158), c(0.0030, 0.002, 0.0385, 0.0150)],
         lambda i, k: i == 2 and k == 3, nues=(0,))
    noir(r, -0.0145, 0.0145, 0.0040, 0.0550, -0.1835, -0.1830, 'f')
    noir(r, -0.0140, 0.0140, 0.0240, 0.0262, -0.1830, -0.0200, 'h')
    noir(r, -0.0080, 0.0080, -0.0004, 0, -0.1500, -0.0920, 'b')                               # par où l'on glisse les cartouches
    nu.boite(-0.0070, 0.0070, -0.0009, -0.0004, -0.1420, -0.0920, 'rfgdb')
    rond(m, CANON_W, -0.1830, [(0.0128, 0), (0.0126, 0.050), (0.0112, 0.250), (0.0104, 0.5085)])
    bouche(r, CANON_W, -0.6930, 0.0104, 0.0092)
    rond(m, TUBE_W, -0.1845, [(0.0125, 0), (0.0125, 0.322)])
    rond(m, TUBE_W, -0.5060, [(0.0125, 0), (0.0138, 0.001), (0.0138, 0.015), (0.0120, 0.018), (0, 0.018)])
    rond(nu, TUBE_W, -0.5200, [(0.0140, 0), (0.0140, 0.0015)])
    plaque(m, [(-0.5060, 0.0260), (-0.5060, 0.0370), (-0.5180, 0.0370), (-0.5180, 0.0260)], -0.0060, 0.0060, 0.0010)       # la bride qui tient le tube au canon
    r.avec(**LAITON).place(0, CANON_W + 0.0100, -0.6860).tour([(0.0012, 0), (0.0022, 0.0018), (0.0014, 0.0036), (0, 0.0040)], 8)
    bande(m, [(-0.0860, 0.0010), (-0.0800, -0.0130), (-0.0680, -0.0250), (-0.0500, -0.0290), (-0.0320, -0.0265), (-0.0190, -0.0150), (-0.0100, 0.0010)], -0.0058, 0.0058, 0.0032)
    plaque(m, [(-0.0980, -0.0030), (-0.0060, -0.0030), (-0.0020, 0.0040), (-0.0980, 0.0040)], -0.0095, 0.0095, 0.0010)
    for s in (1, -1):                                       # la sûreté, un bouton en travers du pontet, et deux goupilles
        nu.place(s * 0.0050, -0.0110, -0.0775, rz=-90 * s).tour([(0, 0), (0.0032, 0), (0.0032, 0.0022), (0, 0.0024)], 8)
        for z, y in ((-0.0700, 0.0120), (-0.0240, 0.0180)):
            nu.place(s * 0.0158, y, z, rz=-90 * s).tour([(0.0022, 0), (0.0022, 0.0006), (0, 0.0007)], 8)
    b = r.avec(**NOYER)
    peau(b, BOIS, CROSSE_W)
    ligature(r, BOIS, CROSSE_W, 0.35, 1.05, 5, 0.0009)
    fente(r, BOIS, CROSSE_W, 3, 0.1, 6.0)
    fente(r, BOIS, CROSSE_W, 7, 0.2, 3.2)
    A, B, h = CROSSE_W[-1]
    peau(r.avec(**dict(BLEUI, ton=0.42)), BOIS, [(A, B, h), ((0.3090, A[1] - 0.0005), (0.3090, B[1]), h), ((0.3100, A[1] + 0.0015), (0.3100, B[1] - 0.0015), h - 0.0015)], nues=(1,))


def pompe_devant(r):
    b, m = r.avec(**dict(NOYER, ton=0.40)), r.avec(**BLEUI)
    L, n, R = 0.150, 14, 0.0205
    c = lambda z, ray: ((z, TUBE_W - ray), (z, TUBE_W + ray), ray)
    coupes = [c(-0.4300, 0.0175), c(-0.4270, R)]
    for k in range(n):                                      # quatorze gorges
        z = -0.4270 + 0.0065 + (L - 0.013) * (k + 0.5) / n
        coupes += [c(z - 0.0018, R), c(z, R - 0.0019), c(z + 0.0018, R)]
    peau(b, demi_rond(5), coupes + [c(-0.2830, R), c(-0.2800, 0.0175)])
    rond(m, TUBE_W, -0.4295, [(0.0165, 0), (0.0165, 0.006), (0.0128, 0.0075)])
    rond(m, TUBE_W, -0.2660, [(0.0128, 0), (0.0146, 0.001), (0.0146, 0.016)])
    r.avec(**NU).boite(-0.0152, -0.0126, 0.0100, 0.0210, -0.2830, -0.1700, 'fgdhb', long='w')                              # la barre qui entraîne la culasse


def pompe_culasse(r):
    plaque(r.avec(**dict(NU, ton=0.5)), [(-0.1500, 0.0265), (-0.0850, 0.0265), (-0.0850, 0.0460), (-0.0900, 0.0500), (-0.1500, 0.0500)], -0.0135, 0.0142, 0.0012)
    plaque(r.avec(**BLEUI), [(-0.1500, 0.0360), (-0.1200, 0.0360), (-0.1180, 0.0375), (-0.1200, 0.0390), (-0.1500, 0.0390)], 0.0138, 0.0149, 0.0004)


def pompe_detente(r):
    bande(r.avec(**NU), [(-0.0440, 0.0000), (-0.0468, -0.0070), (-0.0470, -0.0140), (-0.0450, -0.0200), (-0.0415, -0.0235)], -0.0038, 0.0038, 0.0036)


def pompe_cartouche(r):
    """Étui de carton rouge passé, culot de laiton, bout serti."""
    a = r.place(0, 0.0383, -0.0870)
    rond(a.avec(**LAITON), 0, 0, [(0, 0), (0.0108, 0), (0.0108, 0.0014), (0.0101, 0.0018), (0.0101, 0.0125), (0.0099, 0.0130)])
    rond(a.avec(mat='toile', teinte='verre-rouge', ton=0.22), 0, 0, [(0.0099, 0.0130), (0.0099, 0.0590), (0.0088, 0.0605), (0.0076, 0.0600)])
    rond(a.avec(mat='toile', teinte='papier', ton=0.45), 0, 0, [(0.0076, 0.0600), (0.0074, 0.0585), (0, 0.0585)])
    rond(a.avec(**dict(LAITON, ton=0.25)), 0, 0.0001, [(0, 0), (0.0030, 0)], 8)


# --- Fusil d'assaut, forme du Type 56 : 874 mm, boîtier usiné, bois plein ------------------------------------------------------------------
AXE_A = 0.058
COUVRE = [(1, 0), (1, 0.30), (1, 0.55), (0.93, 0.76), (0.70, 0.92), (0.36, 0.99), (0, 1)]
CROSSE_A = [((0.030, 0.0215), (0.030, 0.0720), 0.0150), ((0.044, 0.0110), (0.044, 0.0705), 0.0165), ((0.072, -0.0020), (0.072, 0.0640), 0.0180), ((0.106, -0.0140), (0.106, 0.0585), 0.0195),
            ((0.170, -0.0380), (0.170, 0.0555), 0.0208), ((0.226, -0.0570), (0.226, 0.0525), 0.0208), ((0.2580, -0.0645), (0.2690, 0.0500), 0.0200)]
POIGNEE_A = [((-0.0290, 0.0225), (0.0240, 0.0225), 0.0128), ((-0.0265, -0.0110), (0.0255, -0.0030), 0.0145), ((-0.0150, -0.0480), (0.0385, -0.0360), 0.0155),
             ((-0.0010, -0.0800), (0.0500, -0.0670), 0.0150), ((0.0040, -0.0880), (0.0480, -0.0750), 0.0115)]
NERVURE = [(0.55, 0), (1, 0.07)] + [p for f in (0.26, 0.60) for p in ((1, f), (1.13, f + 0.03), (1.13, f + 0.09), (1, f + 0.12))] + [(1, 0.93), (0.55, 1)]
CHARGEUR_A = [((-0.1800, 0.0400), (-0.1050, 0.0400), 0.0120), ((-0.1815, 0.0050), (-0.1065, 0.0050), 0.0122), ((-0.1860, -0.0200), (-0.1125, -0.0300), 0.0122), ((-0.1950, -0.0420), (-0.1235, -0.0620), 0.0122),
              ((-0.2085, -0.0610), (-0.1420, -0.0930), 0.0122), ((-0.2260, -0.0770), (-0.1690, -0.1215), 0.0122), ((-0.2410, -0.0880), (-0.2020, -0.1450), 0.0122)]


def assaut_corps(r):
    m, nu, b = r.avec(**BLEUI), r.avec(**NU), r.avec(**NOYER)
    bas = [(-0.2600, 0.0250), (-0.2560, 0.0200), (0.0220, 0.0200), (0.0320, 0.0280), (0.0320, 0.0745), (0.0240, 0.0790), (0.0180, 0.0700)]
    creux = [(-0.1780, 0.0320), (-0.1750, 0.0295), (-0.1090, 0.0295), (-0.1060, 0.0320), (-0.1060, 0.0465), (-0.1090, 0.0490), (-0.1750, 0.0490), (-0.1780, 0.0465)]
    # deux moitiés : la droite est entaillée pour la fenêtre d'éjection, la gauche lui sert de fond
    plaque(m, bas + [(-0.2140, 0.0700), (-0.2140, 0.0820), (-0.2600, 0.0820)], -0.0165, -0.0020, (0.0014, 0), (creux, 0.0020))
    plaque(m, bas + [(-0.1240, 0.0700), (-0.1260, 0.0560), (-0.2060, 0.0560), (-0.2080, 0.0700), (-0.2140, 0.0700), (-0.2140, 0.0820), (-0.2600, 0.0820)], -0.0020, 0.0165, (0, 0.0014), (creux, 0.0020))
    noir(r, -0.0020, 0.0150, 0.0560, 0.0563, -0.2060, -0.1260, 'h')
    noir(r, -0.0020, -0.0017, 0.0560, 0.0702, -0.2070, -0.1250, 'd')
    noir(r, -0.0155, 0.0155, 0.0560, 0.0990, -0.2126, -0.2122, 'f')
    rond(nu, 0.0640, -0.2065, [(0.0062, 0), (0.0078, 0)], 12, 0.006)                        # l'entrée du canon, au fond de la fenêtre
    c = lambda z, y1=0.1020, h=0.0160: ((z, 0.0684), (z, y1), h)
    peau(m, COUVRE, [c(-0.2140, 0.1008, 0.0150), c(-0.2128), c(-0.1250), c(-0.0680), c(0.0080), c(0.0180, 0.0990), c(0.0240, 0.0900, 0.0145), c(0.0255, 0.0880, 0.0130)],
         lambda i, k: (i in (1, 2) and k == 0) or (i == 1 and k in (1, 12)), nues=(0, 6))
    nu.boite(-0.0045, 0.0045, 0.0790, 0.0860, 0.0240, 0.0285, 'fgdhb')                       # le bouton qui tient le couvercle
    # la hausse : son bloc, sa planche, son curseur, son cran
    plaque(m, [(-0.2620, 0.0450), (-0.2140, 0.0450), (-0.2140, 0.0990), (-0.2060, 0.1020), (-0.2060, 0.1050), (-0.2300, 0.1075), (-0.2580, 0.1085), (-0.2620, 0.1040)], -0.0130, 0.0130)
    plaque(m, [(-0.2570, 0.1070), (-0.1950, 0.1095), (-0.1950, 0.1135), (-0.2570, 0.1110)], -0.0062, 0.0062, 0.0005)
    plaque(m, [(-0.2330, 0.1075), (-0.2230, 0.1080), (-0.2230, 0.1140), (-0.2330, 0.1135)], -0.0095, 0.0095, 0.0008)
    for s in (1, -1):
        x = sorted((s * 0.0011, s * 0.0058))
        m.boite(x[0], x[1], 0.1130, 0.1165, -0.1975, -0.1945, 'frgdh')
    # le canon, le tube des gaz et ce qu'ils portent
    rond(m, AXE_A, -0.2600, [(0.0108, 0), (0.0100, 0.170), (0.0084, 0.200), (0.0080, 0.339)])
    rond(m, AXE_A, -0.5760, [(0.0080, 0), (0.0106, 0.0005), (0.0106, 0.0190), (0.0095, 0.0205), (0.0080, 0.0205)])
    bouche(r, AXE_A, -0.6000, 0.0080, 0.0039)
    rond(m, 0.0880, -0.2600, [(0.0094, 0), (0.0094, 0.180), (0.0104, 0.181), (0.0104, 0.192), (0, 0.192)])
    plaque(m, [(-0.4760, 0.0470), (-0.4460, 0.0470), (-0.4440, 0.0680), (-0.4380, 0.0770), (-0.4380, 0.0985), (-0.4560, 0.0985), (-0.4680, 0.0840), (-0.4760, 0.0690)], -0.0102, 0.0102)
    plaque(m, [(-0.5740, 0.0460), (-0.5460, 0.0460), (-0.5460, 0.0690), (-0.5520, 0.0780), (-0.5530, 0.1080), (-0.5660, 0.1080), (-0.5680, 0.0780), (-0.5740, 0.0690)], -0.0080, 0.0080)
    rond(m, 0.1150, -0.5510, [(0.0078, 0), (0.0097, 0), (0.0097, 0.0170), (0.0078, 0.0170), (0.0078, 0)])
    m.tube([(0, 0.1060, -0.5595), (0, 0.1158, -0.5595)], 0.0011, 6, bouts=True)
    rond(nu, 0.0420, -0.4100, [(0.0027, 0), (0.0027, 0.172), (0.0036, 0.173), (0.0036, 0.184), (0, 0.185)], 8)     # la baguette, sous le canon
    # les bois
    g = lambda z, y0, y1, h: ((z, y0), (z, y1), h)
    B = demi_rond(5, 0.6)
    bas_g = [g(-0.4180, 0.0245, 0.0760, 0.0185), g(-0.4150, 0.0225, 0.0770, 0.0200), g(-0.3400, 0.0205, 0.0770, 0.0218), g(-0.2650, 0.0205, 0.0770, 0.0215), g(-0.2620, 0.0225, 0.0760, 0.0200)]
    peau(b, B, bas_g)
    peau(b.avec(ton=0.42), B, [g(-0.3870, 0.0790, 0.1010, 0.0135), g(-0.3840, 0.0780, 0.1040, 0.0155), g(-0.3250, 0.0780, 0.1075, 0.0172), g(-0.2660, 0.0780, 0.1065, 0.0170), g(-0.2620, 0.0790, 0.1045, 0.0155)])
    peau(m, B, [g(-0.4260, 0.0270, 0.0750, 0.0165), g(-0.4245, 0.0240, 0.0770, 0.0190), g(-0.4165, 0.0225, 0.0775, 0.0202)], nues=(0,))
    ligature(r, B, bas_g, 1.15, 1.34, 3, 0.0013, mat='ecorce', teinte='brun', ton=0.5)
    fente(r, B, bas_g, 3, 0.8, 2.6)
    peau(b, demi_rond(5, 0.75), POIGNEE_A)
    peau(b, B, CROSSE_A)
    ligature(r, B, CROSSE_A, 0.55, 1.25, 4, 0.0009)
    fente(r, B, CROSSE_A, 3, 0.1, 3.4)
    fente(r, B, CROSSE_A, 7, 0.2, 2.6)
    A, H, h = CROSSE_A[-1]
    peau(m, B, [(A, H, h + 0.0002), ((0.2625, -0.0650), (0.2730, 0.0500), h), ((0.2640, -0.0630), (0.2740, 0.0480), h - 0.0018)], nues=(1,))
    plaque(m, [(0.0280, 0.0700), (0.0320, 0.0740), (0.0740, 0.0650), (0.0740, 0.0635), (0.0320, 0.0690)], -0.0060, 0.0060, 0.0005)     # la queue du boîtier, vissée dans la crosse
    nu.place(0, 0.0664, 0.0650, rx=12).tour([(0.0032, 0), (0.0028, 0.0010), (0, 0.0010)], 8)
    # le pontet et l'arrêt du chargeur
    bande(m, [(-0.0990, 0.0200), (-0.0960, -0.0060), (-0.0900, -0.0100), (-0.0360, -0.0100), (-0.0290, -0.0060), (-0.0270, 0.0200)], -0.0060, 0.0060, 0.0026)
    bande(m, [(-0.0990, 0.0200), (-0.1010, 0.0080), (-0.0985, -0.0060), (-0.0940, -0.0130)], -0.0045, 0.0045, 0.0030)
    for z, y in ((-0.0500, 0.0360), (-0.0780, 0.0330)):
        for s in (1, -1):
            nu.place(s * 0.0163, y, z, rz=-90 * s).tour([(0.0026, 0), (0.0026, 0.0007), (0, 0.0009)], 8)


def assaut_culasse(r):
    m = r.avec(**dict(NU, ton=0.5))
    plaque(m, [(-0.2045, 0.0568), (-0.1270, 0.0568), (-0.1270, 0.0706), (-0.0920, 0.0706), (-0.0920, 0.0860), (-0.2045, 0.0860)], -0.0014, 0.0143, 0.0012)
    m.tube([(0.0120, 0.0750, -0.1880), (0.0230, 0.0752, -0.1885), (0.0290, 0.0765, -0.1905), (0.0350, 0.0785, -0.1930), (0.0372, 0.0792, -0.1938)], [0.0042, 0.0038, 0.0042, 0.0046, 0.0026], 10, bouts=True)


def assaut_detente(r):
    bande(r.avec(**NU), [(-0.0500, 0.0210), (-0.0545, 0.0130), (-0.0555, 0.0060), (-0.0535, -0.0010), (-0.0490, -0.0055)], -0.0036, 0.0036, 0.0040)


def assaut_selecteur(r):
    """Le long levier du flanc droit, baissé : prêt à tirer. Relevé, il ferme la fente du levier d'armement."""
    a = r.avec(**BLEUI).place(0, 0.0500, -0.0140, rx=-13)
    plaque(a, [(0.0080, 0.0000), (0.0050, 0.0070), (-0.0050, 0.0075), (-0.0500, 0.0060), (-0.0860, 0.0085), (-0.0900, 0.0040), (-0.0880, -0.0020), (-0.0500, -0.0040), (-0.0050, -0.0075), (0.0050, -0.0070)],
           0.0168, 0.0186, 0.0006)
    plaque(a, [(-0.0880, -0.0010), (-0.0780, 0.0000), (-0.0780, 0.0030), (-0.0880, 0.0025)], 0.0184, 0.0235, 0.0006)
    r.avec(**NU).place(0.0180, 0.0500, -0.0140, rz=-90).tour([(0.0046, 0), (0.0040, 0.0016), (0, 0.0016)], 10)


def assaut_chargeur(r):
    m = r.avec(**dict(BLEUI, ton=0.60))
    peau(m, NERVURE, CHARGEUR_A)
    (A, B, h), t = CHARGEUR_A[-1], [(0.6, 0), (1, 0.08), (1, 0.92), (0.6, 1)]
    d = V((B[0] - A[0], B[1] - A[1], 0)).normalized()
    p = lambda q, along, dehors: (q[0] + d.x * along + d.y * dehors, q[1] + d.y * along - d.x * dehors)
    peau(m, t, [(p(A, -0.0025, -0.001), p(B, 0.0025, -0.001), 0.0142), (p(A, -0.0025, 0.0028), p(B, 0.0025, 0.0028), 0.0142), (p(A, 0, 0.0042), p(B, 0, 0.0042), 0.0125)], nues=(1,))
    balle(r.place(0.0030, 0.0440, -0.1150), MOYENNE, 0)


def pistolet_balle(r):
    balle(r.place(0, AXE_P, 0.0260), PETITE, 0)


def assaut_balle(r):
    balle(r.place(0.0062, 0.0640, -0.1300), MOYENNE, 0)


# --- L'assemblage : place du pivot de chaque pièce, course complète ; angles en degrés autour de x, positif = le haut part vers l'arrière ------
ARMES = {
    'pistolet': dict(nom='Pistolet', longueur=0.195, bouche=(0, AXE_P, -0.1550), ejection=(0.0100, 0.0380, -0.0380), oeil=(0, 0.0455, 0.0600), pieces={
        'pistolet-corps': dict(place=(0, 0, 0)),
        'pistolet-culasse': dict(place=(0, AXE_P, 0), glisse=(0, 0, 0.045)),
        'pistolet-chien': dict(place=(0, 0.0230, 0.0310), pivote=('x', 50)),
        'pistolet-detente': dict(place=(0, 0.0070, -0.0320), glisse=(0, 0, 0.004)),
        'pistolet-chargeur': dict(place=(0, -0.0800, 0.0140), glisse=(0, -0.13, 0.0188)),
        'pistolet-balle': dict(place=(0, AXE_P, 0.0085))}),
    'pompe': dict(nom='Fusil à pompe', longueur=1.003, bouche=(0, CANON_W, -0.6930), ejection=(0.0160, 0.0380, -0.1170), oeil=(0, 0.0600, 0.0600), pieces={
        'pompe-corps': dict(place=(0, 0, 0)),
        'pompe-devant': dict(place=(0, TUBE_W, -0.3550), glisse=(0, 0, 0.078)),
        'pompe-culasse': dict(place=(0, 0.0383, -0.1175), glisse=(0, 0, 0.066)),
        'pompe-detente': dict(place=(0, 0, -0.0450), pivote=('x', -14)),
        'pompe-cartouche': dict(place=(0, 0.0383, -0.1170))}),
    'assaut': dict(nom="Fusil d'assaut", longueur=0.874, bouche=(0, AXE_A, -0.6000), ejection=(0.0165, 0.0740, -0.1650), oeil=(0, 0.1163, -0.0800), pieces={
        'assaut-corps': dict(place=(0, 0, 0)),
        'assaut-culasse': dict(place=(0, 0.0750, -0.1880), glisse=(0, 0, 0.100)),
        'assaut-detente': dict(place=(0, 0.0200, -0.0500), pivote=('x', -14)),
        'assaut-selecteur': dict(place=(0.0168, 0.0500, -0.0140), pivote=('x', 28)),
        'assaut-chargeur': dict(place=(0, 0.0200, -0.1810), pivote=('x', 24), glisse=(0, -0.14, -0.030)),
        'assaut-balle': dict(place=(0.0062, 0.0640, -0.1580))}),
}


def piece(r, nom, p, ouvert=0.0):
    """Une pièce dans l'arme, avancée de `ouvert` (0 à 1) sur sa course."""
    g, a = p.get('glisse', (0, 0, 0)), p.get('pivote', ('x', 0))[1]
    pose = r.place(*(c + q * ouvert for c, q in zip(p['place'], g)), rx=a * ouvert)
    globals()[nom.replace('-', '_')](pose.place(*(-c for c in p['place'])))


def rep(nom, d):
    o = Objet(nom, d, usure=0.3)
    return o, Rep(o, mat='acier', teinte='bleui', mousse=0.0)


def serrer(o):
    o.tris = [(ch, pts, [(u * GRAIN, v * GRAIN) for u, v in uvs], *suite) for ch, pts, uvs, *suite in o.tris]
    return o


def seule(nom, p):
    def f(d):
        o, r = rep(nom, d)
        piece(r.place(*(-c for c in p['place'])), nom, p)
        return serrer(o)
    return f


def assemblee(arme, ouvert):
    def f(d):
        o, r = rep(arme + ('-ouvert' if ouvert else ''), d)
        for nom, p in ARMES[arme]['pieces'].items():
            piece(r, nom, p, ouvert)
        return serrer(o)
    return f


OBJETS = {}
for _arme, _a in ARMES.items():
    OBJETS[_arme], OBJETS[_arme + '-ouvert'] = assemblee(_arme, 0), assemblee(_arme, 1)
    OBJETS.update({n: seule(n, p) for n, p in _a['pieces'].items()})

FICHES = [
    dict(nom='Pistolet', modeles=['pistolet', 'pistolet-ouvert'], lieu='le panier', temps='avant, pendant',
         pourquoi="L'arme de service d'un officier du poste du quai. Ramassée après les bombes et gardée en face quarante ans : plaquettes retaillées dans du bois, un tour de fil de fer. Le panier l'apporte.", source='décrit'),
    dict(nom='Fusil à pompe', modeles=['pompe', 'pompe-ouvert'], lieu='le panier', temps='avant',
         pourquoi="Le fusil du gardien d'un entrepôt du quai, importé avant 1949 : il n'y en avait qu'un. Crosse fendue, serrée au fil de fer par ceux d'en face, qui l'envoient par le panier.", source='supposé'),
    dict(nom="Fusil d'assaut", modeles=['assaut', 'assaut-ouvert'], lieu='le panier', temps='pendant',
         pourquoi="L'arme neuve des soldats du poste, arrivée avec la guerre. Peu ont servi : ceux d'en face les ont gardées huilées, bois recollés et ficelés, et les envoient par le panier.", source='décrit'),
]
