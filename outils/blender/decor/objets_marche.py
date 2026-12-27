# Les scènes du marché couvert (porteur, 2026-12-27 : « je t'invite à ajouter plus de décors ») : l'abondance promise, la soupe de la guerre, l'eau qui a
# tué. Choisies par la session de l'univers ; poses : quartier.py. Aucun mot, aucun orange, cordes grises. Seuls le fourneau, la jarre et la chaise
# arrêtent le corps ; le reste est plat (moins de 22 cm) ou pendu à plus de 2,4 m.
import math
from kit import Objet, Rep, V, bruit
from objets import ficelle, perche
from objets_maison import email
from objets_quai import TAU, VIEILLE_CORDE
from objets_rue import chaine

SOLIVES = 4.05                                              # le dessous de la mezzanine, où tout s'accroche
corde = lambda o, **k: Rep(o, mat='ecorce', teinte=VIEILLE_CORDE, usure=0.5, mousse=0.1, ton=0.44, **k)


# --- 1. La bannière et la soupe ----------------------------------------------------------------------------------------------------------
def banniere(d):
    """Une grande toile peinte pendue au garde-corps, face à +z : gerbes, paniers débordants, rayons ocre, personne. Le bas est en lambeaux."""
    o = Objet('banniere', d, 0.6)
    o.trame = 1.25                                           # des motifs peints plus grands que leur dépliage : sans cela, 203 points par mètre pour 240 au moins
    W, H, HAUT = 3.4, 2.95, 5.55
    n = 14
    bas = [1 - (0.05 + 0.13 * bruit('ban', i) + (0.30 if i in (10, 11) else 0.16 if i == 3 else 0)) for i in range(n + 1)]
    def F(s, y, e=0.0):
        """s de 0 à 1 vers la droite, y de 0 (le bas) à 1 : le point de la toile, à e devant elle."""
        k = min(n - 1, int(s * n)); m = s * n - k
        t = (1 - y) * (bas[k] * (1 - m) + bas[k + 1] * m)
        return (s - 0.5) * W * (1 - 0.03 * t), HAUT - H * t - 0.05 * math.sin(math.pi * s * 5) ** 2 * (1 - t), 0.045 * math.sin(s * 17 + 1.2 * t) * (0.25 + 0.75 * t) + e
    t = Rep(o, mat='toile', teinte='coton-ecru', usure=0.55, mousse=0.12, ton=0.56)
    t.nappe(lambda s, y: F(s, y), n, 9, W, H); t.avec(ton=0.42).nappe(lambda s, y: F(1 - s, y), n, 9, W, H)
    def peint(teinte, f, nu, nv, l, h, ton=0.5, e=0.006, usure=0.62):
        t.avec(teinte=teinte, ton=ton, usure=usure).nappe(lambda a, b: F(*f(a, b), e), nu, nv, l, h)
    cx, cy = 0.5, 0.40
    for k in range(9):                                       # des rayons larges et pâles, inégaux, derrière les gerbes : la lumière du matin, pas un emblème
        a0, a1 = math.radians(14 + 17.2 * k), math.radians(14 + 17.2 * k + 7 + 4 * bruit('ray', k))
        L = 0.40 + 0.10 * bruit('rl', k)
        peint('ocre', lambda a, b, a0=a0, a1=a1, L=L: (cx - (0.13 + (L - 0.13) * b) * math.cos(a0 + (a1 - a0) * a), min(0.97, cy + (0.13 + (L - 0.13) * b) * 1.15 * math.sin(a0 + (a1 - a0) * a))), 1, 6, 0.2, 1.0, 0.60, 0.004)
    for y0, y1 in ((0.945, 0.985), (0.90, 0.915)):           # deux filets en haut
        peint('laque', lambda a, b, y0=y0, y1=y1: (0.03 + 0.94 * a, y0 + (y1 - y0) * b), n, 1, W, 0.1, 0.44)
    for c, e, p in ((0.27, 0.95, -4), (0.73, 0.95, 4), (0.5, 1.2, 0)):      # trois gerbes liées, la plus haute au milieu
        for k in range(11):
            u = (k - 5) / 5
            pied, tete = c + 0.022 * u, c + 0.105 * u * e + 0.002 * p
            y0, y1 = 0.30, 0.30 + 0.36 * e * (1 - 0.18 * u * u)
            peint('laiton', lambda a, b, pied=pied, tete=tete, y0=y0, y1=y1: (pied + (tete - pied) * b * b + (a - 0.5) * 0.007, y0 + (y1 - y0) * b), 1, 5, 0.03, 0.8, 0.50, 0.008)
            peint('ocre', lambda a, b, tete=tete, y1=y1, u=u: (tete + 0.03 * u * b + (a - 0.5) * 0.024 * math.sin(math.pi * min(0.97, b + 0.06)), y1 - 0.02 + 0.085 * b), 1, 3, 0.08, 0.2, 0.36 + 0.1 * bruit('ep', c, k), 0.010)
        peint('laque', lambda a, b, c=c: (c - 0.034 + 0.068 * a, 0.405 + 0.022 * b), 2, 1, 0.2, 0.06, 0.40, 0.012)
    for k, c in enumerate((0.20, 0.50, 0.80)):               # trois paniers qui débordent
        for j in range(7):                                   # ce qui déborde : des ronds, courges, choux et kakis passés
            fx, fy, R = c + 0.030 * (j - 3) * (1 if j % 2 else 0.8), 0.285 + 0.030 * (j % 2) + 0.012 * bruit('fr', k, j), 0.022 + 0.008 * bruit('fs', k, j)
            peint(('jade', 'laque', 'ocre', 'herbe')[int(4 * bruit('ft', k, j))], lambda a, b, fx=fx, fy=fy, R=R: (fx + R * b * math.sin(TAU * a), fy - R * 1.2 * b * math.cos(TAU * a)), 8, 1, 0.3, 0.1, 0.46, 0.012 + 0.0015 * j)
        peint('brun', lambda a, b, c=c: (c + (a - 0.5) * (0.13 + 0.07 * b), 0.13 + 0.14 * b), 4, 2, 0.6, 0.4, 0.46, 0.024)
        for y in (0.165, 0.21, 0.255):
            peint('ocre', lambda a, b, c=c, y=y: (c + (a - 0.5) * (0.13 + 0.5 * (y - 0.13)), y + 0.009 * b), 4, 1, 0.6, 0.03, 0.40, 0.028)
    c = corde(o)
    for k in range(6):                                       # les liens, au couronnement du garde-corps
        x = (k / 5 - 0.5) * W * 0.98
        c.tube([(x, HAUT - 0.03, 0.02), (x, HAUT + 0.08, 0.0), (x + 0.02, HAUT + 0.12, -0.16)], 0.010, 4)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.6)
    perche(b, (-W / 2 - 0.12, HAUT + 0.01, 0.0), (W / 2 + 0.12, HAUT + 0.02, 0.0), 0.028)
    return o


def soupe(d):
    """Contre le mur, dos à z = 0 : un fourneau de brique et son énorme marmite de fonte, percée ; une louche au bout d'une chaîne."""
    o = Objet('soupe', d, 0.6)
    b = Rep(o, mat='brique', teinte='brut', usure=0.6, mousse=0.4)
    H, P = 0.74, 1.14
    b.boite(-0.80, 0.80, 0, H, 0, P, 'fgd', pas=0.8)
    e = b.avec(mat='enduit', teinte='ciment', usure=0.8)
    e.bloc(-0.84, 0.84, H, H + 0.06, 0, P + 0.04, 0.012, 'frgdhb', pas=0.8)
    b.avec(mat='beton', teinte='charbon', ton=0.08, mousse=0).rect((-0.24, 0.10, P + 0.003), (0.24, 0.10, P + 0.003), (-0.24, 0.44, P + 0.003))      # la bouche du feu
    b.avec(mat='dalle').bloc(-0.34, 0.34, 0.44, 0.55, P - 0.02, P + 0.035, 0.01)
    b.avec(mat='beton', teinte='ciment', ton=0.62).place(0.04, 0, P).nappe(lambda s, t: (0.34 * (2 * s - 1) * (0.4 + 0.6 * t), 0.10 * (1 - t) ** 1.4 * math.sin(math.pi * (0.15 + 0.7 * s)) + 0.003, 0.42 * t), 5, 3, 0.6, 0.4)      # la cendre
    m = Rep(o, mat='tole', teinte='charbon', usure=0.62).place(0, H + 0.02, 0.56, rz=2.5)
    m.tour([(0.44, 0), (0.54, 0.16), (0.575, 0.34), (0.555, 0.46), (0.62, 0.49), (0.62, 0.515), (0.535, 0.51), (0.52, 0.34), (0.40, 0.08), (0, 0.04)], 22)
    m.avec(mat='rouille', teinte='brut').place(0, 0.10, 0).tour([(0.42, 0), (0, 0.01)], 16)
    for a, y, R in ((12, 0.27, 0.075), (31, 0.15, 0.05), (-24, 0.33, 0.045), (60, 0.30, 0.055)):      # mangée de rouille : on voit le noir au travers
        q = m.place(0, 0, 0, ry=a)
        r_ = 0.545 + 0.03 * min(1, max(0, (y - 0.16) / 0.18))
        bord = lambda f, z: [(f * R * (0.75 + 0.45 * bruit('rr', a, i)) * math.sin(-TAU * i / 9), y + f * R * (0.75 + 0.45 * bruit('rr', a, i)) * math.cos(TAU * i / 9), r_ + z) for i in range(9)]
        q.avec(mat='rouille', teinte='brut', usure=0.7).poly(bord(1.35, 0.012)[::-1]); q.avec(mat='beton', ton=0.05, mousse=0).poly(bord(0.85, 0.016)[::-1])
    for s in (-1, 1):
        m.tube([(0.59 * s, 0.42, -0.10), (0.70 * s, 0.44, -0.06), (0.70 * s, 0.44, 0.06), (0.59 * s, 0.42, 0.10)], 0.017, 5)
    f = Rep(o, mat='rouille')
    f.boite(0.46, 0.54, 1.72, 1.80, 0, 0.015, 'fgdhb'); chaine(f, (0.50, 1.74, 0.03), (0.44, 1.42, 0.14)); chaine(f, (0.44, 1.42, 0.14), (0.36, 1.50, 0.30))
    l = Rep(o, mat='bois', teinte='brun', usure=0.5)
    l.tube([(0.36, 1.52, 0.30), (0.10, 0.90, 0.62)], 0.014, 6, bouts=True)
    f.avec(mat='tole', teinte='acier', usure=0.7).place(0.08, 0.84, 0.64, rz=-22).tour([(0, 0), (0.07, 0.02), (0.095, 0.08), (0.088, 0.08), (0.06, 0.028), (0, 0.012)], 12)
    o.volume((0, 0.40, 0.58), (1.64, 0.80, 1.16)); o.volume((0, 1.03, 0.56), (1.10, 0.46, 1.10))
    return o


def balance(d):
    """La grande balance de bois du marché, sous les solives : le fléau a cassé, un plateau pend encore, l'autre est par terre avec son bout de fléau."""
    o = Objet('balance-cassee', d, 0.6)
    c, b = corde(o), Rep(o, mat='bois', teinte='brun', usure=0.6)
    y = 3.42
    c.tube([(0, SOLIVES, 0), (0.01, 3.75, 0), (0, y + 0.05, 0)], 0.020, 6); ficelle(c, (0, y + 0.06, 0), 0.05, VIEILLE_CORDE)
    f = b.place(0, y, 0, rz=-7)
    f.bloc(-1.0, 0.16, -0.045, 0.045, -0.035, 0.035, 0.010, 'frgdhb', pas=0.6)
    for k in range(5):                                       # la cassure : des échardes
        f.avec(teinte='sciage', ton=0.5).barre((0.12, -0.03 + 0.015 * k, 0.02 * (-1) ** k), (0.22 + 0.10 * bruit('ech', k), -0.03 + 0.015 * k, 0.02 * (-1) ** k), 0.016)
    for x in (-0.8, -0.6, -0.4, -0.2):                       # les clous du fléau, un par charge
        f.avec(mat='tole', teinte='laiton').boite(x - 0.008, x + 0.008, -0.02, 0.02, 0.035, 0.039, 'fgdhb')
    a = math.radians(-7); px, py = -0.96 * math.cos(a), y - 0.96 * math.sin(a)
    def plateau(r):
        r.tour([(0, 0), (0.36, 0.0), (0.39, 0.035), (0.375, 0.035), (0.35, 0.014), (0, 0.014)], 16)
        r.avec(mat='rouille', teinte='brut').tour([(0.388, 0.010), (0.396, 0.012), (0.396, 0.030), (0.388, 0.032)], 16)
    bas = 2.56
    plateau(b.place(px, bas, 0, rz=5))
    for k in range(3):
        t = TAU * k / 3 + 0.4
        c.tube([(px, py - 0.05, 0), (px + 0.37 * math.cos(t), bas + 0.03 + 0.03 * math.cos(t), 0.37 * math.sin(t))], 0.008, 4)
    plateau(b.place(0.95, 0.015, 0.30, rz=1.5, ton=0.42))    # au sol
    b.place(0.35, 0.05, 0.42, ry=34).bloc(-0.42, 0.40, -0.045, 0.045, -0.035, 0.035, 0.010, 'frgdhb', pas=0.6)
    c.tube([(0.70, 0.06, 0.17), (0.86, 0.045, 0.05), (1.10, 0.05, 0.12), (1.26, 0.03, 0.34), (1.12, 0.035, 0.58)], 0.009, 4)
    g = Rep(o, mat='dalle', mousse=0.3)
    for x, z, R in ((0.05, 0.62, 0.075), (0.92, 0.33, 0.06)):      # deux poids de pierre
        g.place(x, 0.03 if x > 0.5 else 0, z).tour([(R, 0), (R * 1.05, R * 0.9), (R * 0.7, R * 1.3), (0, R * 1.35)], 10)
    return o


# --- 3. La jarre brisée --------------------------------------------------------------------------------------------------------------------
def jarre_brisee(d):
    """Contre le mur, dos à z = 0 : l'eau à boire des porteurs. Un socle de brique, la jarre ouverte d'un coup de masse, un bol d'émail à sa chaîne."""
    o = Objet('jarre-brisee', d, 0.5)
    b = Rep(o, mat='brique', teinte='brut', usure=0.6, mousse=0.4)
    b.boite(-0.55, 0.55, 0, 0.30, 0, 0.88, 'fgdh', pas=0.6)
    t = Rep(o, mat='tuile', teinte='terre', usure=0.35, mousse=0.25)
    R, H = 0.42, 0.92
    profil = [(R * 0.58, 0), (R * 0.82, H * 0.25), (R, H * 0.62), (R * 0.93, H * 0.86), (R * 0.78, H * 0.94), (R * 0.84, H), (R * 0.76, H), (R * 0.70, H * 0.93), (R * 0.9, H * 0.6), (R * 0.5, 0.05), (0, 0.05)]
    t.place(-0.04, 0.30, 0.44, ry=62).tour(profil, 14, 0.62)      # ce qui tient debout, ouvert vers la salle
    t.place(-0.04, 0.30, 0.44, ry=-75).tour([(R * 0.58, 0), (R * 0.72, H * 0.14), (R * 0.60, H * 0.13), (R * 0.5, 0.05), (0, 0.05)], 9, 0.38)      # le bas de l'autre moitié
    t.avec(mat='vase', teinte='brut', mousse=0.5, ton=0.4).place(-0.04, 0.352, 0.44).tour([(R * 0.54, 0), (0, 0.006)], 12)
    eclat = lambda r, l, h: [r.nappe(lambda s, v, e=e: ((s - 0.5) * l * (1 - 0.45 * v) * e, h * v, 0.05 * math.sin(math.pi * s) + 0.012 * (e < 0)), 4, 1, l, h) for e in (1, -1)]
    for k, (x, z, l, h, ry) in enumerate(((0.28, 1.12, 0.42, 0.36, 20), (-0.36, 1.06, 0.34, 0.30, -48), (0.66, 0.98, 0.26, 0.22, 80), (-0.02, 1.36, 0.22, 0.20, 130), (0.70, 1.38, 0.16, 0.14, 205), (-0.70, 1.28, 0.18, 0.13, 260))):      # les tessons, à plat, partis vers la salle
        eclat(t.place(x, 0.018, z, ry=ry, rx=-86, ton=0.42 + 0.2 * bruit('jb', k)), l, h)
    f = Rep(o, mat='rouille')
    f.boite(0.36, 0.44, 1.30, 1.38, 0, 0.014, 'fgdhb'); chaine(f, (0.40, 1.32, 0.03), (0.40, 0.92, 0.05), 0.06)
    e = email(o).place(0.40, 0.80, 0.075, rx=78)
    e.tour([(0.034, 0), (0.036, 0.010), (0.062, 0.036), (0.075, 0.062), (0.070, 0.062), (0.030, 0.014), (0, 0.014)], 12)
    o.volume((-0.02, 0.61, 0.44), (1.10, 1.22, 0.88))
    return o


# --- 4 et 5. Ce qui pend sous les poutres ----------------------------------------------------------------------------------------------------
def paniers_hisses(d):
    """Trois grands paniers plats hissés sous les solives quand l'eau est montée ; les fonds ont cédé, la graine a durci par terre."""
    o = Objet('paniers-hisses', d, 0.65)
    c = corde(o)
    for k, (x, z, y, R, p) in enumerate(((-1.25, 0.10, 2.78, 0.46, 7), (0.05, -0.20, 3.02, 0.40, -11), (1.20, 0.22, 2.66, 0.50, 4))):
        v = Rep(o, mat='vannerie', teinte='pourri', usure=0.65, mousse=0.1, ton=0.46 + 0.08 * bruit('ph', k)).place(x, y, z, rz=p, rx=p * 0.6)
        h = 0.26
        v.tour([(R * 0.74, 0), (R * 0.93, h * 0.55), (R, h), (R * 0.95, h), (R * 0.88, h * 0.55), (R * 0.70, 0.004)], 14)
        v.tube([(R * 0.98 * math.sin(a), h, R * 0.98 * math.cos(a)) for a in (TAU * i / 12 for i in range(13))], 0.017, 4)
        for i in range(7):                                   # le fond crevé : des brins pendent au bord
            a, l = TAU * i / 7 + k, 0.05 + 0.13 * bruit('br', k, i)
            v.barre((R * 0.72 * math.sin(a), 0.01, R * 0.72 * math.cos(a)), (R * 0.55 * math.sin(a), -l * 0.6 if y - l > 2.5 else -0.03, R * 0.55 * math.cos(a)), 0.030, 0.006)
        n = (x + 0.02, y + 0.72, z)
        for i in range(3):
            a = TAU * i / 3 + 0.5 * k
            q = v.M @ V((R * 0.97 * math.sin(a), h, R * 0.97 * math.cos(a)))
            c.tube([tuple(q), n], 0.009, 4)
        c.tube([n, (x, SOLIVES, z)], 0.014, 5); ficelle(c, n, 0.026, VIEILLE_CORDE)
        g = Rep(o, mat='vase', teinte='brut', usure=0.5, mousse=0.35, ton=0.40)      # le tas, à l'aplomb
        g.place(x, 0.004, z).tour([(R * 0.62, 0), (R * 0.42, 0.045), (R * 0.15, 0.085), (0, 0.09)], 9)
    return o


def abat_jour(r):
    """L'abat-jour, l'ouverture en bas à y = 0, l'ampoule morte dedans."""
    r.tour([(0.205, 0), (0.212, 0.010), (0.085, 0.115), (0.045, 0.135), (0.040, 0.185), (0, 0.19)], 18)
    r.avec(ton=0.40).tour([(0, 0.11), (0.08, 0.108), (0.202, 0.002)], 18)
    r.avec(teinte='charbon').tour([(0.203, -0.004), (0.215, 0.002), (0.212, 0.012)], 18)
    r.avec(mat='verre', teinte='charbon', usure=0.4, ton=0.40).place(0, -0.015, 0).tour([(0, 0), (0.022, 0.006), (0.036, 0.034), (0.034, 0.055), (0.018, 0.09), (0.017, 0.125)], 9)


def lampe(d):
    """Un abat-jour de tôle émaillée sur sa tige, éteint depuis le matin des bombes ; le fil qui y menait a été volé, sauf un bout."""
    o = Objet('abat-jour', d, 0.5)
    e = Rep(o, mat='tole', teinte='email', usure=0.55, mousse=0.1)
    f = Rep(o, mat='rouille')
    f.place(0, SOLIVES - 0.03, 0).tour([(0.05, 0), (0.05, 0.03)], 9); f.tube([(0, SOLIVES, 0), (0, 3.28, 0)], 0.011, 5)
    abat_jour(e.place(0, 3.10, 0, rz=5, rx=-3))
    i = Rep(o, mat='verre', teinte='porcelaine', usure=0.4)
    i.place(0.16, SOLIVES - 0.07, 0).tour([(0.018, 0), (0.030, 0.012), (0.018, 0.030), (0.030, 0.05), (0.02, 0.07)], 7)
    w = Rep(o, mat='toile', teinte='brun', usure=0.6)
    w.tube([(0.02, SOLIVES - 0.05, 0), (0.16, SOLIVES - 0.075, 0.01), (0.27, SOLIVES - 0.16, 0.02), (0.29, SOLIVES - 0.31, 0.0)], 0.007, 4)
    return o


def lampe_tombee(d):
    """Le même, tombé et écaillé, à poser sur un étal ; l'origine sous lui."""
    o = Objet('abat-jour-tombe', d, 0.8)
    r = Rep(o, mat='tole', teinte='email', usure=0.8).place(0, 0.115, 0, rz=118, ry=25)
    r.tour([(0.205, 0), (0.212, 0.010), (0.085, 0.115), (0.045, 0.135), (0.040, 0.185), (0, 0.19)], 18)
    r.avec(ton=0.40).tour([(0, 0.11), (0.08, 0.108), (0.202, 0.002)], 18)
    return o


# --- 6. Les pas vers l'eau --------------------------------------------------------------------------------------------------------------------
def pas_nus(d):
    """Des pieds nus dans la vase séchée, vers +z, cinq mètres : deux grands, un petit qui trottait entre eux. L'origine au milieu."""
    o = Objet('pas-nus', d, 0.4)
    o.trame = 2.5                                            # des craquelures plus petites qu'un pied : à leur taille d'origine, les pas s'y perdaient
    v = Rep(o, mat='vase', teinte='brut', usure=0.35, mousse=0.0)
    for k in range(6):                                       # la vase, par plaques qui se chevauchent
        x, z, a, b = 0.35 * (bruit('vx', k) - 0.5), -2.15 + 0.86 * k, 0.78 + 0.25 * bruit('va', k), 0.66 + 0.2 * bruit('vb', k)
        bord = [(x + a * (0.8 + 0.35 * bruit('vr', k, i)) * math.cos(t), 0.010 + 0.0006 * k, z - b * (0.8 + 0.35 * bruit('vs', k, i)) * math.sin(t)) for i, t in enumerate(TAU * j / 15 for j in range(15))]
        q, ch = v.avec(ton=0.62), v.charte()
        for i in range(15):                                  # depuis le milieu : le contour est creux par endroits
            q.poly([(x, 0.010 + 0.0006 * k, z), bord[i], bord[(i + 1) % 15]], ch)
    pied = [(0.030, -0.48), (0.040, -0.34), (0.034, -0.10), (0.046, 0.12), (0.050, 0.24), (0.030, 0.31), (-0.012, 0.33), (-0.044, 0.28), (-0.048, 0.16), (-0.020, -0.06), (-0.028, -0.32), (-0.022, -0.47), (0.004, -0.52)]      # le droit : la voûte en dedans
    def empreinte(x, z, L, s, a):
        q = v.avec(teinte='charbon', ton=0.16, usure=0.1).place(x, 0.0150, z, ry=a)
        e = L / 0.25
        q.poly([(s * u * e, 0, w * L) for u, w in (pied if s > 0 else pied[::-1])][::-1])
        for i, (u, w, R) in enumerate(((-0.030, 0.43, 0.0145), (-0.006, 0.45, 0.010), (0.013, 0.43, 0.009), (0.029, 0.40, 0.008), (0.043, 0.35, 0.0075))):
            q.poly([(s * u * e + R * e * math.cos(t), 0, w * L - s * 1.25 * R * e * math.sin(t)) for t in (TAU * j / 6 for j in range(6))])
    for qui, (x0, L, long, n, z0) in enumerate(((-0.42, 0.25, 0.60, 8, -2.25), (0.44, 0.235, 0.56, 8, -2.05), (0.05, 0.150, 0.33, 13, -2.10))):
        for i in range(n):
            s = 1 if i % 2 else -1
            empreinte(x0 + 0.055 * (L / 0.25) * -s + 0.07 * (bruit('pn', qui, i) - 0.5), z0 + long * i + 0.05 * bruit('pz', qui, i), L, -s, s * -7 + 12 * (bruit('pa', qui, i) - 0.5))
    return o


# --- 7. La verrière tombée ----------------------------------------------------------------------------------------------------------------------
def chassis(d):
    """Un châssis de fer à petits carreaux, tombé à plat, 1,8 × 3,15 m : des cases vides, d'autres étoilées. Les fougères sont posées par quartier.py."""
    o = Objet('chassis-verriere', d, 0.7)
    f = Rep(o, mat='rouille', usure=0.6, mousse=0.3).place(0, 0.02, 0, rz=1.0, rx=0.6)
    L, P, nx, nz = 0.90, 1.575, 4, 7
    for s in (-1, 1):
        f.boite(s * L - 0.028, s * L + 0.028, 0, 0.065, -P, P, 'frgdh', long='w'); f.boite(-L, L, 0, 0.065, s * P - 0.028, s * P + 0.028, 'frgdh')
    for i in range(1, nx):
        f.barre((-L + 2 * L * i / nx, 0.035, -P), (-L + 2 * L * i / nx + (0.10 if i == 2 else 0), 0.035, P), 0.026, 0.036)
    for j in range(1, nz):
        f.barre((-L, 0.032, -P + 2 * P * j / nz), (L if j != 3 else 0.40, 0.032, -P + 2 * P * j / nz), 0.026, 0.030)
    g = Rep(o, mat='verre', teinte='email', usure=0.55, mousse=0.25, ton=0.42).place(0, 0.045, 0, rz=1.0, rx=0.6)
    a, b = 2 * L / nx, 2 * P / nz
    for i in range(nx):
        for j in range(nz):
            t = bruit('vi', i, j)
            if t < 0.45:
                continue
            x, z = -L + a * (i + 0.5), -P + b * (j + 0.5)
            C = [(x - a / 2, 0, z + b / 2), (x + a / 2, 0, z + b / 2), (x + a / 2, 0, z - b / 2), (x - a / 2, 0, z - b / 2)]
            c = (x + a * 0.3 * (bruit('vc', i, j) - 0.5), 0.002, z + b * 0.3 * (bruit('vd', i, j) - 0.5))
            for k in range(4):                               # étoilé : quatre pans autour du choc, il en manque
                if t > 0.85 or bruit('ve', i, j, k) < 0.6:
                    g.avec(ton=0.34 + 0.22 * bruit('vf', i, j, k)).poly([C[k], C[(k + 1) % 4], c])
    for k in range(9):                                       # le verre parti autour
        t, R = TAU * bruit('vg', k), 1.2 + 0.7 * bruit('vh', k)
        g.place(R * 0.9 * math.cos(t), -0.035, R * 1.2 * math.sin(t), ry=360 * bruit('vk', k)).poly([(-0.06, 0, 0.03), (0.05, 0.004, 0.045), (0.02, 0.006, -0.06)])
    return o


# --- 8. La chaise du petit --------------------------------------------------------------------------------------------------------------------------
def chaise(d):
    """Une chaise haute de bambou pour un tout-petit, face à +z : la tablette, la barre relevée. Vide ; un hochet de bois dessous."""
    o = Objet('chaise-petit', d, 0.5)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.5, mousse=0.05)
    p = lambda s, z, y: (s * (0.20 - 0.045 * y), y, z * (0.20 - 0.045 * y))
    for s in (-1, 1):
        perche(b, p(s, 1, 0), p(s, 1, 0.70), 0.015, 5); perche(b, p(s, -1, 0), (s * 0.155, 0.98, -0.175), 0.015, 5)
        for y in (0.16, 0.48, 0.69):
            b.tube([p(s, 1, y), p(s, -1, y)], 0.010, 5)
    for y in (0.16, 0.48):
        for z in (1, -1):
            b.tube([p(-1, z, y), p(1, z, y)], 0.010, 5)
    for k in range(8):                                       # l'assise et le dossier, en lamelles
        x = -0.15 + 0.043 * k
        b.avec(ton=0.42 + 0.2 * bruit('ch', k)).boite(x - 0.018, x + 0.018, 0.488, 0.498, -0.17, 0.17, 'frgdhb', long='w')
        b.avec(ton=0.42 + 0.2 * bruit('ci', k)).boite(x - 0.015, x + 0.015, 0.56, 0.95, -0.186, -0.178, 'frgdhb', long='y') if k != 5 else None
    b.tube([(-0.17, 0.97, -0.176), (0.17, 0.97, -0.176)], 0.012, 5)
    Rep(o, mat='bois', teinte='brun', usure=0.6).boite(-0.20, 0.20, 0.70, 0.715, 0.06, 0.25, 'frgdhb')      # la tablette, polie par les coudes
    b.tube([(-0.17, 0.70, 0.02), (-0.18, 0.97, -0.06)], 0.009, 5); b.tube([(0.17, 0.70, 0.02), (0.18, 0.97, -0.06)], 0.009, 5); b.tube([(-0.18, 0.97, -0.06), (0.18, 0.97, -0.06)], 0.011, 5)      # la barre, relevée : on a pris le petit
    for s in (-1, 1):
        ficelle(b, (s * 0.169, 0.69, 0.165), 0.018, 'pourri')
    h = Rep(o, mat='bois', teinte='laque', usure=0.6).place(0.10, 0.028, 0.05, ry=35, rz=90)
    h.tour([(0, -0.028), (0.020, -0.020), (0.028, 0), (0.020, 0.020), (0.008, 0.026), (0.007, 0.115), (0.011, 0.125), (0, 0.130)], 9)
    o.volume((0, 0.49, 0), (0.42, 0.98, 0.42))
    return o


OBJETS = {'banniere': banniere, 'soupe': soupe, 'balance-cassee': balance, 'jarre-brisee': jarre_brisee, 'paniers-hisses': paniers_hisses, 'abat-jour': lampe, 'abat-jour-tombe': lampe_tombee,
          'pas-nus': pas_nus, 'chassis-verriere': chassis, 'chaise-petit': chaise}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
FICHES = [
    fiche('Bannière et soupe', ['banniere', 'soupe', 'balance-cassee'], 'le marché couvert', 'pendant', 'supposé', "La toile promettait la récolte. Dessous, pendant les deux ans de guerre, on servait de la soupe claire. La grande balance n'avait plus rien à peser."),
    fiche('Jarre brisée', ['jarre-brisee'], 'le marché couvert', 'après', 'supposé', "L'eau à boire des porteurs, la même pour tous. Avant de passer en face, les familles l'ont cassée exprès, pour que plus personne n'y boive."),
    fiche('Paniers hissés', ['paniers-hisses'], 'le marché couvert', 'pendant', 'supposé', "Quand l'eau est montée, des marchands ont mis leur marchandise au sec sous le plafond. Ils ne sont pas revenus ; les fonds ont cédé bien après."),
    fiche('Lampes de la centrale', ['abat-jour', 'abat-jour-tombe'], 'le marché couvert', 'avant', 'supposé', "Toute la salle était branchée sur la centrale, morte le matin des bombes. Le cuivre des fils a été volé ; les abat-jour, eux, ne valaient rien."),
    fiche("Pas vers l'eau", ['pas-nus'], 'le marché couvert', 'après', 'supposé', "Après la crue, ceux qui restaient sont sortis chercher à boire. Ils allaient pieds nus à la pompe de la place ; un petit trottait entre deux grands."),
    fiche('Verrière tombée', ['chassis-verriere'], 'le marché couvert', 'pendant, après', 'supposé', "Le souffle a fait tomber le châssis d'une pièce. Le jour et la pluie entrent par le trou : des fougères dans ses cases, un jardin sans personne."),
    fiche('Chaise du petit', ['chaise-petit'], 'le marché couvert', 'avant', 'supposé', "Une marchande de la mezzanine gardait son enfant près d'elle. Elle a eu le temps de l'emporter : la barre est relevée."),
]
assert sorted(m for f in FICHES for m in f['modeles']) == sorted(OBJETS)
assert all(len(f['pourquoi']) <= 220 for f in FICHES), [(f['nom'], len(f['pourquoi'])) for f in FICHES if len(f['pourquoi']) > 220]
