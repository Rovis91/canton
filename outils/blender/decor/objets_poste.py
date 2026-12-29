# Ce que les soldats ont laissé dans leurs trois postes d'étage (#90, docs/HISTOIRE.md, « Les trois temps ») : des sacs sous une fenêtre, un lit de
# camp, et au ras de l'entrée une corde coupée net, là où une mine était tendue. Les caisses scellées sont à côté (mobiles.py). Ni mot, ni emblème.
import math
from kit import Objet, Rep, V, bruit
from objets import fiche
from objets_maison import armoire, malle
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


def reserve(d):
    """La réserve vidée : trois caisses kaki ouvertes, une quatrième renversée, un peu de paille au fond. 1,5 × 1 × 0,8 m."""
    o = Objet('poste-caisses', d, 0.5)
    r = Rep(o, mousse=0.05, ton=0.44)
    caisse_kaki(r.place(-0.36, 0, -0.05, ry=2), 0.72, 0.34, 0.42, False)
    caisse_kaki(r.place(-0.34, 0.345, -0.06, ry=-5, ton=0.50), 0.70, 0.30, 0.40, True)
    caisse_kaki(r.place(0.44, 0, -0.04, ry=-6, ton=0.38), 0.66, 0.34, 0.42, True)
    caisse_kaki(r.place(0.34, 0.215, 0.52, ry=14, rx=90, ton=0.47), 0.60, 0.26, 0.40, False)
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.3, mousse=0.0, ton=0.6)
    for x, y, z, l in ((-0.36, 0.024, 0.0, 0.5), (0.44, 0.024, 0.0, 0.42), (0.30, 0.0, 0.80, 0.34), (-0.42, 0.0, 0.42, 0.26)):
        tas(v.place(x, y, z), l, 0.26, 0.05, ('pr', x), 8, 2)
    o.volume((-0.36, 0.33, -0.05), (0.76, 0.66, 0.46)); o.volume((0.44, 0.17, -0.04), (0.72, 0.34, 0.48)); o.volume((0.34, 0.2, 0.40), (0.66, 0.40, 0.34))
    return o


def ratelier_vide(d):
    """Un râtelier à fusils fait de planches de caisse, huit encoches, plus un fusil."""
    o = Objet('poste-ratelier', d, 0.5)
    b = Rep(o, mat='bois', teinte='kaki', usure=0.55, mousse=0.05, ton=0.42)
    n = b.avec(teinte='brun', ton=0.46)
    for x in (-0.74, 0.74):
        n.boite(x - 0.03, x + 0.03, 0, 1.20, 0.02, 0.08, 'frgdh', long='y')
        n.boite(x - 0.035, x + 0.035, 0, 0.05, 0.02, 0.38, 'frgdh', long='w')
        latte(n, (x, 0.05, 0.34), (x, 0.55, 0.07), 0.05, 0.03)
    b.boite(-0.78, 0.78, 0.05, 0.08, 0.06, 0.34, 'frgdh'); b.avec(ton=0.36).boite(-0.78, 0.78, 0.08, 0.14, 0.32, 0.34, 'frgdh')
    b.avec(ton=0.48).boite(-0.78, 0.78, 0.86, 0.96, 0.08, 0.10, 'frgdhb')
    for k in range(9):                                       # les encoches : des tasseaux, entre lesquels un canon tenait
        x = -0.70 + 0.175 * k
        if k != 6:
            n.avec(ton=0.5).boite(x - 0.025, x + 0.025, 0.875, 0.945, 0.10, 0.19, 'fgdhb')
    n.avec(ton=0.5).place(-0.52, 0.06, 0.52, ry=24).boite(-0.025, 0.025, -0.06, -0.01, -0.045, 0.045, 'frgdh')      # celui qui manque, à terre
    c = Rep(o, mat='toile', teinte='kaki', usure=0.5, mousse=0.0, ton=0.4)
    c.nappe(lambda s, t: (0.44 + 0.035 * s + 0.05 * math.sin(3 * t), 0.90 - 0.62 * t, 0.20 + 0.02 * math.sin(6 * t + s)), 1, 7, 0.04, 0.65)      # une bretelle oubliée
    c.nappe(lambda s, t: (0.475 - 0.035 * s + 0.05 * math.sin(3 * t), 0.90 - 0.62 * t, 0.198 + 0.02 * math.sin(6 * t + 1 - s)), 1, 7, 0.04, 0.65)
    o.volume((0, 0.5, 0.18), (1.56, 1.0, 0.36))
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


HT_TABLE = 0.47                                              # le dessus de la porte : la lampe y est posée (quartier.py)


def table(d):
    """La table de commandement : une porte de chambre sur deux malles. Dessus, un téléphone de campagne au fil arraché, et le quartier au charbon, sans un mot."""
    o = Objet('poste-table', d, 0.5)
    r = Rep(o, usure=0.6, mousse=0.05)
    malle(r.place(-0.66, 0, 0, ry=92), 0.62, 0.32, 0.42); malle(r.place(0.66, 0, 0.02, ry=87), 0.62, 0.32, 0.42, None, True)
    p = Rep(o, mat='bois', teinte='noyer', usure=0.6, mousse=0.05, ton=0.44).place(0, 0.43, 0, ry=1.5)      # la porte, ses panneaux, le trou de sa serrure
    p.bloc(-1.02, 1.02, 0, HT_TABLE - 0.43, -0.40, 0.40, 0.008, 'frgdhb', pas=1)
    y = HT_TABLE - 0.43
    for a, b in ((-0.94, -0.36), (-0.26, 0.30), (0.40, 0.94)):
        for u0, u1, w0, w1 in ((a, b, 0.30, 0.312), (a, b, -0.312, -0.30), (a, a + 0.012, -0.30, 0.30), (b - 0.012, b, -0.30, 0.30)):
            p.avec(ton=0.2).boite(u0, u1, y, y + 0.002, w0, w1, 'h')
    p.avec(mat='tole', teinte='laiton', ton=0.4).place(0.96, y, 0.0).tour([(0.030, 0), (0.030, 0.006), (0.018, 0.012), (0.024, 0.040), (0, 0.046)], 9)
    c = Rep(o, mat='toile', teinte='papier', usure=0.45, mousse=0.0, ton=0.62).place(0.10, HT_TABLE + 0.004, 0.02, ry=-7)      # le plan du quartier
    L, l = 0.84, 0.60
    c.nappe(lambda s, t: ((s - 0.5) * L, 0.003 + 0.035 * max(0, s - 0.86) / 0.14 * (1 - t) + 0.002 * bruit('pl', round(6 * s), round(4 * t)), (0.5 - t) * l), 6, 4, L, l)
    e = c.avec(mat='tole', teinte='charbon', usure=0.0, ton=0.10)
    def trait(a, b, q=e, g=0.006):
        (x0, z0), (x1, z1) = a, b
        k = math.hypot(x1 - x0, z1 - z0)
        nx, nz = -(z1 - z0) / k * g / 2, (x1 - x0) / k * g / 2
        q.poly([(x0 + nx, 0.0085, z0 + nz), (x1 + nx, 0.0085, z1 + nz), (x1 - nx, 0.0085, z1 - nz), (x0 - nx, 0.0085, z0 - nz)])
    X, Z = lambda x: (x - 60) / 120 * 0.70, lambda z: (z - 58) / 118 * 0.52      # les mètres du quartier, ramenés à la feuille
    for x0, z0, w, h in ((6, 22, 25, 37), (44, 19, 32, 13), (41, 42, 38, 39), (89, 23, 24, 17), (89, 45, 21, 20), (9, 87, 25, 22)):
        q = [(X(x0), Z(z0)), (X(x0 + w), Z(z0)), (X(x0 + w), Z(z0 + h)), (X(x0), Z(z0 + h))]
        for a, b in zip(q, q[1:] + q[:1]):
            trait(a, b)
    for k in range(9):                                       # le canal, en vagues ; le gong, un rond
        trait((X(6 + 12 * k), Z(3 + 3 * (k % 2))), (X(18 + 12 * k), Z(3 + 3 * ((k + 1) % 2))))
    for k in range(10):
        trait((X(65) + 0.022 * math.cos(TAU * k / 10), Z(96) + 0.022 * math.sin(TAU * k / 10)), (X(65) + 0.022 * math.cos(TAU * (k + 1) / 10), Z(96) + 0.022 * math.sin(TAU * (k + 1) / 10)))
    k_ = e.avec(teinte='kaki', ton=0.05)                      # les trois postes, au trait épais ; deux sont barrés
    for x, z, barre in ((18, 50, True), (60, 25, True), (99, 55, False)):
        for s in (-1, 1):
            trait((X(x) - 0.026, Z(z) + 0.022 * s), (X(x) + 0.026, Z(z) + 0.022 * s), k_, 0.009); trait((X(x) + 0.026 * s, Z(z) - 0.022), (X(x) + 0.026 * s, Z(z) + 0.022), k_, 0.009)
        if barre:
            trait((X(x) - 0.036, Z(z) - 0.032), (X(x) + 0.036, Z(z) + 0.032), k_, 0.010)
    e.avec(ton=0.05).place(0.33, 0.012, 0.20, ry=35).tube([(-0.04, 0, 0), (0.035, 0, 0)], 0.006, 5, bouts=True)       # le charbon, là où on l'a lâché
    t = Rep(o, mat='bois', teinte='kaki', usure=0.4, mousse=0.0, ton=0.36).place(0.72, HT_TABLE, -0.10, ry=-24)      # le téléphone : son coffret, le couvercle ouvert, la manivelle, le combiné
    t.bloc(-0.13, 0.13, 0, 0.15, -0.075, 0.075, 0.008, 'frgdh')
    t.place(0, 0.15, -0.075, rx=-100).boite(-0.13, 0.13, 0, 0.022, 0, 0.15, 'frgdhb')
    m = t.avec(mat='tole', teinte='charbon', ton=0.22)
    m.boite(-0.115, 0.115, 0.15, 0.154, -0.062, 0.062, 'h')
    m.tube([(0.13, 0.08, 0), (0.16, 0.08, 0), (0.16, 0.03, 0.02), (0.19, 0.03, 0.02)], 0.006, 5, bouts=True)
    h = m.place(0.0, 0.0, 0.17, ry=12)
    h.tube([(-0.075, 0.026, 0), (0.075, 0.026, 0)], 0.013, 7, bouts=True)
    for s in (-1, 1):
        h.place(s * 0.09, 0, 0).tour([(0.026, 0), (0.030, 0.012), (0.022, 0.034), (0, 0.038)], 9)
    m.avec(mat='toile', ton=0.16).tube([(-0.09, 0.02, 0.18), (-0.17, 0.008, 0.15), (-0.18, 0.008, 0.03), (-0.13, 0.05, 0.0)], 0.005, 4)
    m.avec(mat='toile', ton=0.16).tube([(0.02, 0.06, -0.076), (0.06, 0.02, -0.16), (0.12, 0.006, -0.22), (0.16, -0.04, -0.262), (0.15, -0.26, -0.275), (0.19, -0.44, -0.29), (0.32, -0.462, -0.36)], 0.005, 4, bouts=True)      # le fil de ligne, arraché
    o.volume((0, HT_TABLE / 2, 0), (2.04, HT_TABLE, 0.80))
    return o


def lits_plies(d):
    """Quatre lits de camp repliés, en fagots de lattes et de toile, dressés contre le mur ; le dernier a glissé."""
    o = Objet('poste-lits-plies', d, 0.45)
    for k, (x, a, pied) in enumerate(((-0.60, 3, 0.20), (-0.24, -2, 0.18), (0.10, 4, 0.22), (0.62, 24, 0.24))):
        q = Rep(o, mousse=0.05).place(x, 0.0, pied, rz=-a, rx=-9)
        b, t = q.avec(mat='bois', teinte='brun', usure=0.5, ton=0.40 + 0.06 * (k % 2)), q.avec(mat='toile', teinte='kaki', usure=0.35, ton=0.36 + 0.10 * bruit('lp', k))
        for u, w in ((-0.075, 0.03), (0.075, 0.03), (-0.03, -0.045), (0.035, -0.04)):
            b.boite(u - 0.022, u + 0.022, 0, 0.97 - 0.03 * abs(u) * 10, w - 0.016, w + 0.016, 'frgdhb', long='y')
        t.tour([(0.070, 0.07), (0.088, 0.13), (0.082, 0.45), (0.092, 0.78), (0.070, 0.90)], 9)
        for y in (0.24, 0.68):                               # deux sangles
            t.avec(teinte='pourri', ton=0.5).tour([(0.096, y), (0.096, y + 0.035)], 9)
    o.volume((-0.05, 0.5, 0.12), (1.5, 1.0, 0.26))
    return o


def armure(d):
    """L'atelier de l'armure : on cousait du plomb dans de la grosse toile. Le patron d'un plastron, les plaques coupées à côté, les chutes, l'alêne et son fil."""
    o = Objet('poste-armure', d, 0.4)
    t = Rep(o, mat='toile', teinte='brun', usure=0.4, mousse=0.0, ton=0.52)
    pl = Rep(o, mat='acier', teinte='acier', usure=0.25, mousse=0.0, ton=0.34)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.05, ton=0.42)
    t.nappe(lambda s, v: (-0.72 + 1.30 * s, 0.006 + 0.008 * math.sin(8 * s + 5 * v), 0.42 - 0.80 * v), 6, 4, 1.3, 0.8)
    q = t.avec(teinte='kaki', ton=0.42).place(-0.30, 0.018, 0.0, ry=8)      # le plastron de toile, à plat : col creusé, deux épaules, des poches cousues
    c = [(-0.26, 0.32), (0.26, 0.32), (0.28, 0.02), (0.20, -0.12), (0.24, -0.32), (0.10, -0.33), (0.0, -0.22), (-0.10, -0.33), (-0.24, -0.32), (-0.20, -0.12), (-0.28, 0.02)]
    ch = q.charte()
    for k in range(len(c)):
        a, e = c[k], c[(k + 1) % len(c)]
        q.poly([(0, 0.012, 0.05), (a[0], 0.004, a[1]), (e[0], 0.004, e[1])], ch)
    for i in range(2):
        for j in range(2):
            x, z = -0.115 + 0.23 * i, 0.20 - 0.21 * j
            if (i, j) != (1, 1):                             # trois poches garnies ; la quatrième attend sa plaque
                pl.place(x, 0.016, z, ry=3 * (i - j)).bloc(-0.092, 0.092, 0, 0.012, -0.085, 0.085, 0.003, 'frgdh')
            for u0, u1, w0, w1 in ((-0.105, 0.105, 0.093, 0.099), (-0.105, 0.105, -0.099, -0.093), (-0.105, -0.099, -0.099, 0.099), (0.099, 0.105, -0.099, 0.099)):
                q.avec(teinte='corde', ton=0.62).place(x, 0.013, z).boite(u0, u1, 0, 0.003, w0, w1, 'h')
    for k, (x, z, a) in enumerate(((0.30, 0.16, 12), (0.31, 0.15, 20), (0.44, -0.10, -35))):      # les plaques prêtes, la feuille roulée où on les prend, les chutes
        pl.avec(ton=0.30 + 0.06 * k).place(x, 0.016 + 0.013 * (k == 1), z, ry=a).bloc(-0.092, 0.092, 0, 0.012, -0.085, 0.085, 0.003, 'frgdh')
    pl.avec(ton=0.26).nappe(lambda s, v: (-0.10 + 0.62 * v, 0.045 + (0.016 + 0.028 * s) * math.sin(4 * math.pi * s), -0.27 + (0.016 + 0.028 * s) * math.cos(4 * math.pi * s)), 18, 1, 0.6, 0.62)
    pl.avec(ton=0.26).nappe(lambda s, v: (0.52 - 0.62 * v, 0.045 + (0.014 + 0.028 * s) * math.sin(4 * math.pi * s), -0.27 + (0.014 + 0.028 * s) * math.cos(4 * math.pi * s)), 18, 1, 0.6, 0.62)
    for k in range(11):
        x, z, l = 0.10 + 0.60 * bruit('cx', k), 0.05 + 0.36 * bruit('cz', k), 0.03 + 0.05 * bruit('cl', k)
        pl.avec(ton=0.24 + 0.2 * bruit('ct', k)).place(x, 0.018, z, ry=360 * bruit('ca', k), rz=9 * bruit('cr', k)).poly([(-l, 0, 0.010), (l * 0.8, 0.004, 0.018), (l, 0.010, -0.006), (-l * 0.5, 0.002, -0.014)])
    b.place(0.06, 0.022, 0.30, ry=-28).tube([(0, 0.014, 0), (0.06, 0.018, 0), (0.09, 0.014, 0)], [0.012, 0.018, 0.010], 7, bouts=True)      # l'alêne, dans son manche
    pl.avec(ton=0.5).place(0.06, 0.022, 0.30, ry=-28).tube([(0.09, 0.014, 0), (0.17, 0.012, 0)], [0.004, 0.001], 5)
    f = Rep(o, mat='ecorce', teinte='pourri', usure=0.2, mousse=0.0, ton=0.55)
    f.place(0.66, 0, 0.26).tour([(0.045, 0), (0.05, 0.012), (0.034, 0.02), (0.044, 0.05), (0.034, 0.09), (0.05, 0.098), (0.045, 0.11), (0, 0.11)], 9)
    f.tube([(0.62, 0.05, 0.27), (0.44, 0.012, 0.34), (0.26, 0.020, 0.36), (0.16, 0.022, 0.32)], 0.0025, 3)
    n = b.avec(ton=0.36)                                     # un billot et son maillet, pour battre le plomb
    n.place(0.72, 0, -0.20).tour([(0.17, 0), (0.155, 0.03), (0.15, 0.28), (0.165, 0.30), (0, 0.30)], 12)
    b.avec(ton=0.5).place(0.70, 0.36, -0.20, ry=35, rz=90).tour([(0.05, -0.075), (0.056, 0), (0.05, 0.075), (0, 0.075)], 9)
    b.place(0.70, 0.355, -0.20, ry=125).tube([(0, 0, 0), (0.24, -0.035, 0)], 0.013, 6, bouts=True)
    o.volume((0.72, 0.17, -0.20), (0.34, 0.34, 0.34))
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


def muret(d):
    """L'armoire d'une chambre, couchée sur le flanc : un muret d'un mètre trente, son dos vers -z, du côté d'où l'on tire. L'eau n'est jamais montée là : les soldats, si."""
    o = Objet('armoire-couchee', d)
    insere(o, armoire, 0.2, pose(1.0, 0.65, -0.26, rz=90))
    o.volume((0, 0.65, 0.0), (2.0, 1.30, 0.54))
    return o


OBJETS = {'poste-sacs': sacs, 'poste-lit': lit_de_camp, 'poste-corde': corde_coupee, 'poste-caisses': reserve, 'poste-ratelier': ratelier_vide, 'poste-bobine': bobine, 'poste-table': table,
          'poste-lits-plies': lits_plies, 'poste-armure': armure, 'poste-popote': popote, 'poste-tente': tente, 'poste-meubles': meubles, 'armoire-couchee': muret}
FICHES = [fiche('Anciens postes de soldats', ['poste-sacs', 'poste-lit', 'poste-corde'], "les logements, l'auberge et le toit de l'entrepôt", 'après', 'supposé', "Quand l'eau a pris le poste du quai, les soldats sont montés : des sacs sous une fenêtre, un lit de camp. À l'entrée, un clou et sa corde : la mine qu'elle tenait n'y est plus, quelqu'un l'a coupée."),
          fiche("Avant-poste de l'auberge", [n for n in OBJETS if n not in ('poste-sacs', 'poste-lit', 'poste-corde')], "l'auberge", 'après', 'supposé', "Le dernier poste tenu. Meubles poussés, porte en table, toile tendue sur le mur manquant. On y cousait du plomb dans des vestes. Sur le plan, deux postes sur trois sont barrés ; la marmite est restée sur ses briques.")]
