# Ce qui sert à fabriquer et à ouvrir (#103, #105) : les trois matériaux, au sol ou sur un meuble, l'établi du restaurant, les quatre accès scellés. Ils changent pendant
# la partie : fabriqués avec les autres mobiles (mobiles.py), posés par src/objets/mobiles.ts. L'orange dit « ceci te sert » : l'objet est peint, jamais le sol, et sans fanion (#108).
import math
from kit import NEUF, Objet, Rep, V, bruit
from objets_rue import coffre, latte, tas

TAU = 2 * math.pi
ORANGE = dict(teinte='orange', ton=0.62, usure=0.12, mousse=0.0)


def bois(d):
    """Un fagot de planches et de chevrons sains, tirés des décombres, liés de deux larges sangles orange, les bouts trempés dans la même peinture. 84 cm : il tient sur une table."""
    o = Objet('materiau-bois', d, 0.2)
    b = Rep(o, mat='bois', usure=0.35, mousse=0.0)
    for k, (z, y, l, e, a) in enumerate(((-0.17, 0.05, 0.86, 0.15, 2), (0.0, 0.05, 0.80, 0.15, -3), (0.17, 0.05, 0.84, 0.14, 1), (-0.10, 0.12, 0.82, 0.16, -4), (0.09, 0.12, 0.88, 0.15, 3), (0.0, 0.19, 0.78, 0.17, -2), (-0.05, 0.26, 0.70, 0.12, 5))):
        b.avec(teinte=('neuf', 'brun', 'sciage')[k % 3], ton=0.44 + 0.2 * bruit('mb', k)).place(0.02 * (-1) ** k, y - 0.03, z, ry=a).bloc(-l * 0.47, l * 0.47, 0, 0.058, -e / 2, e / 2, 0.005, 'frgdhb')
        for s in (-1, 1):
            b.avec(**ORANGE).place(0.02 * (-1) ** k, y - 0.03, z, ry=a).bloc(*sorted((s * l * 0.36, s * l * 0.472)), -0.001, 0.0595, -e / 2 - 0.0015, e / 2 + 0.0015, 0.005, 'frgdhb')
    for s, dx in ((-1, -0.022), (-1, 0.022), (1, -0.022), (1, 0.022)):
        x = 0.15 * s + dx
        Rep(o, mat='toile', **ORANGE).tube([(x, 0.012, -0.245), (x, 0.09, -0.245), (x, 0.17, -0.18), (x, 0.245, -0.11), (x, 0.297, -0.10), (x, 0.297, 0.02), (x, 0.235, 0.10), (x, 0.17, 0.17), (x, 0.09, 0.245), (x, 0.012, 0.245)], 0.024, 5)
    return o


def ferraille(d):
    """Une caisse de ferraille triée : tuyaux, tôle pliée, une roue dentée, une chaîne ; la caisse est peinte en orange."""
    o = Objet('materiau-ferraille', d, 0.3)
    b = Rep(o, mat='bois', **{**ORANGE, 'usure': 0.3})
    coffre(b, 0.78, 0.30, 0.52, 0.022)
    for s in (-1, 1):                                        # deux tasseaux nus par long côté : la peinture n'est que sur les planches
        for x in (-0.30, 0.30):
            b.avec(teinte='brun', ton=0.36).place(0, 0, 0, ry=90 - 90 * s).boite(x - 0.03, x + 0.03, 0, 0.30, 0.26, 0.275, 'fgdh', long='y')
    a, r = Rep(o, mat='acier', teinte='acier', usure=0.4, mousse=0.0, ton=0.46), Rep(o, mat='rouille', usure=0.5, mousse=0.0, ton=0.42)
    for k in range(6):                                       # les tuyaux dépassent, jetés en gerbe
        x, z = -0.26 + 0.09 * k, 0.16 * (bruit('fe', k) - 0.5) * 2
        (a if k % 2 else r).tube([(x, 0.05, z), (x + 0.30 * (bruit('fa', k) - 0.4), 0.52 + 0.18 * bruit('fh', k), z + 0.24 * (bruit('fz', k) - 0.5))], 0.022 + 0.010 * bruit('fr', k), 7, bouts=True)
    q = a.avec(ton=0.36).place(0.26, 0.30, 0.02, rx=62, ry=20)      # la roue dentée
    q.tour([(0.05, 0.0), (0.15, 0.0), (0.155, 0.03), (0.05, 0.036)], 16); q.place(0, 0.036, 0, rx=180).tour([(0.05, 0.0), (0.15, 0.006), (0.155, 0.036), (0.05, 0.036)], 16)
    for k in range(12):
        q.place(0, 0, 0, ry=30 * k).boite(-0.018, 0.018, 0.002, 0.030, 0.145, 0.18, 'fgdhb')
    t = r.avec(ton=0.5).place(-0.10, 0.20, -0.04, rx=-16, rz=12)
    t.nappe(lambda s, v: (-0.24 + 0.46 * s, 0.10 * abs(math.sin(5 * s)) + 0.03 * v, 0.18 - 0.34 * v), 7, 2, 0.5, 0.34); t.nappe(lambda s, v: (0.22 - 0.46 * s, 0.10 * abs(math.sin(5 * (1 - s))) + 0.03 * v - 0.012, 0.18 - 0.34 * v), 7, 2, 0.5, 0.34)
    for k in range(9):                                       # la chaîne pend dehors
        g = k / 8
        a.avec(ton=0.3).place(0.40 + 0.03 * math.sin(3 * g), 0.31 - 0.29 * g if k else 0.315, 0.12, ry=90 * (k % 2), rz=80 if k == 0 else 0).tube([(0.016 * math.cos(TAU * i / 6), 0.024 * math.sin(TAU * i / 6), 0) for i in range(7)], 0.005, 4)
    return o


def poudre(d):
    """Un tonnelet de poudre peint en orange entre ses cercles, et deux boîtes de fer-blanc orange sur une toile sèche."""
    o = Objet('materiau-poudre', d, 0.2)
    Rep(o, mat='toile', teinte='kaki', usure=0.4, mousse=0.0, ton=0.36).nappe(lambda s, v: (-0.38 + 0.76 * s, 0.006 + 0.012 * abs(math.sin(7 * s + 4 * v)), 0.27 - 0.54 * v), 6, 5, 0.76, 0.54)
    b = Rep(o, mat='bois', teinte='brun', usure=0.4, mousse=0.0, ton=0.40).place(-0.10, 0.014, -0.05)
    b.tour([(0, 0), (0.165, 0.0), (0.195, 0.10), (0.205, 0.225), (0.195, 0.35), (0.165, 0.45), (0.150, 0.45), (0.150, 0.43), (0, 0.43)], 18)
    b.avec(mat='tole', **{**ORANGE, 'usure': 0.04}).tour([(0.189, 0.085), (0.1975, 0.09), (0.2085, 0.225), (0.1985, 0.365), (0.190, 0.37)], 18)
    f = b.avec(mat='rouille', ton=0.36)
    for y, r in ((0.045, 0.180), (0.375, 0.190)):
        f.tour([(r - 0.004, y), (r + 0.006, y + 0.004), (r + 0.006, y + 0.034), (r - 0.004, y + 0.038)], 18)
    f.place(0.06, 0.43, 0.02).tour([(0.028, 0), (0.026, 0.02), (0, 0.022)], 9)
    t = Rep(o, mat='tole', teinte='acier', usure=0.35, mousse=0.0, ton=0.46)
    for x, z, a, h in ((0.24, 0.10, 12, 0.20), (0.25, -0.16, -20, 0.17)):
        q = t.place(x, 0.014, z, ry=a)
        q.bloc(-0.085, 0.085, 0, h, -0.065, 0.065, 0.008, 'frgdh'); q.avec(**{**ORANGE, 'usure': 0.04}).boite(-0.0865, 0.0865, h * 0.12, h * 0.88, -0.0665, 0.0665, 'frgd')
        q.avec(ton=0.3).place(0.03, h, 0).tour([(0.026, 0), (0.026, 0.022), (0, 0.024)], 10)
    n = Rep(o, mat='vase', teinte='charbon', usure=0.0, mousse=0.0, ton=0.08)
    tas(n.place(0.10, 0.010, 0.19), 0.20, 0.13, 0.035, 'poudre', 11, 3)
    return o


def etabli(d):
    """L'établi, 2,4 × 0,95 × 0,8 m, dos au mur : le comptoir du cuisinier renversé en atelier. Un étau, une balance, un tamis, des douilles, et au-dessus
    une planche d'outils. Le chant du plateau, les pieds de devant, l'étau et la planche d'outils sont peints en orange."""
    o = Objet('atelier', d, 0.45)
    b = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.0, ton=0.42)
    for k in range(4):                                       # le plateau : quatre madriers
        b.avec(ton=0.40 + 0.14 * bruit('at', k)).bloc(-1.2, 1.2, 0.87, 0.95, -0.40 + 0.2 * k + 0.002, -0.20 + 0.2 * k - 0.002, 0.006, 'frgdhb', pas=1)
    b.avec(**ORANGE).boite(-1.2, 1.2, 0.876, 0.944, 0.400, 0.406, 'fgdhb')
    for x in (-1.05, 1.05):                                  # deux tréteaux massifs, une tablette dessous
        for z in (-0.32, 0.32):
            b.avec(ton=0.36).bloc(x - 0.05, x + 0.05, 0, 0.87, z - 0.05, z + 0.05, 0.008, 'frgd')
        b.avec(ton=0.36).boite(x - 0.03, x + 0.03, 0.20, 0.28, -0.27, 0.27, 'gdhb', long='w')
        b.avec(**ORANGE).boite(x - 0.0515, x + 0.0515, 0.10, 0.86, 0.30, 0.3715, 'fgd', long='y')
        latte(b.avec(ton=0.34), (x, 0.28, -0.24), (x, 0.84, 0.24), 0.06, 0.03)
    b.avec(ton=0.38).bloc(-1.12, 1.12, 0.28, 0.315, -0.30, 0.28, 0.006, 'frgdhb', pas=1)
    a, r = Rep(o, mat='acier', teinte='acier', usure=0.4, mousse=0.0, ton=0.36), Rep(o, mat='rouille', usure=0.5, mousse=0.0, ton=0.40)
    e = a.avec(**{**ORANGE, 'usure': 0.04}).place(-0.80, 0.95, 0.26)      # l'étau
    e.tour([(0.10, 0), (0.10, 0.025), (0.06, 0.05), (0.055, 0.09)], 12)
    e.bloc(-0.055, 0.055, 0.09, 0.20, -0.14, -0.02, 0.008); e.bloc(-0.055, 0.055, 0.09, 0.20, 0.03, 0.12, 0.008)
    e.avec(teinte='acier', ton=0.6).boite(-0.056, 0.056, 0.165, 0.201, -0.022, -0.012, 'frgdhb'); e.avec(teinte='acier', ton=0.6).boite(-0.056, 0.056, 0.165, 0.201, 0.022, 0.032, 'frgdhb')
    e.tube([(0, 0.13, -0.10), (0, 0.13, 0.22)], 0.016, 8, bouts=True); e.tube([(-0.09, 0.09, 0.205), (0.09, 0.17, 0.205)], 0.008, 6, bouts=True)
    l = Rep(o, mat='tole', teinte='laiton', usure=0.3, mousse=0.0, ton=0.44)
    q = l.place(0.10, 0.95, -0.08)                           # la balance à poudre : un pied, un fléau, deux plateaux
    q.tour([(0.07, 0), (0.07, 0.012), (0.012, 0.03), (0.010, 0.30), (0, 0.31)], 12)
    q.barre((-0.17, 0.272, 0), (0.17, 0.292, 0), 0.010, 0.014)
    for s, y in ((-1, 0.272), (1, 0.292)):
        q.place(0.165 * s, y - 0.20, 0).tour([(0, 0), (0.05, 0.008), (0.062, 0.022), (0.05, 0.012), (0, 0.005)], 12)
        for g in range(3):
            q.barre((0.165 * s, y, 0), (0.165 * s + 0.058 * math.cos(TAU * g / 3), y - 0.18, 0.058 * math.sin(TAU * g / 3)), 0.003)
    v = Rep(o, mat='vannerie', teinte='bambou', usure=0.4, mousse=0.0, ton=0.5).place(0.52, 0.95, 0.06)      # le tamis, et sa poudre
    v.tour([(0.15, 0), (0.155, 0.055), (0.145, 0.055), (0.14, 0.02), (0, 0.02)], 16)
    tas(Rep(o, mat='vase', teinte='charbon', usure=0.0, mousse=0.0, ton=0.08).place(0.52, 0.968, 0.06), 0.18, 0.18, 0.03, 'tamis', 10, 2)
    for k in range(14):                                      # des douilles, debout en rangs
        l.avec(ton=0.40).place(-0.36 + 0.032 * (k % 7), 0.95, 0.12 + 0.036 * (k // 7)).tour([(0.010, 0), (0.010, 0.050), (0.007, 0.050), (0.007, 0.03), (0, 0.03)], 7)
    b.place(-0.14, 0.965, 0.26, ry=22).tube([(0, 0.01, 0), (0.26, 0.012, 0)], 0.014, 6, bouts=True); a.place(-0.14, 0.965, 0.26, ry=22).bloc(0.24, 0.29, -0.012, 0.035, -0.06, 0.06, 0.005)      # le marteau
    for x, h, w in ((0.86, 0.17, 0.10), (1.02, 0.12, 0.08)):  # deux boîtes de clous
        a.avec(ton=0.5).place(x, 0.95, -0.14).tour([(w / 2, 0), (w / 2, h), (w / 2 - 0.006, h), (w / 2 - 0.006, h - 0.03), (0, h - 0.03)], 12)
    for k in range(5):                                       # sous le plateau : tuyaux et chutes de planches
        (r if k % 2 else a).tube([(-0.95 + 0.05 * k, 0.345 + 0.03 * (k % 2), -0.18 + 0.08 * k), (0.05 + 0.12 * k, 0.345 + 0.03 * (k % 2), -0.14 + 0.07 * k)], 0.024, 7, bouts=True)
    for k in range(3):
        b.avec(teinte='neuf', ton=0.5).place(0.72, 0.316 + 0.032 * k, 0, ry=5 * (k - 1)).bloc(-0.32, 0.32, 0, 0.028, -0.09, 0.09, 0.003)
    p = b.avec(ton=0.36).place(0, 0, -0.385)                 # la planche d'outils, contre le mur
    for x in (-0.95, 0.95):
        p.boite(x - 0.03, x + 0.03, 0.95, 1.95, 0, 0.02, 'fgdh', long='y')
    for y in (1.28, 1.70):
        p.avec(**ORANGE).boite(-1.05, 1.05, y, y + 0.14, 0.02, 0.04, 'fgdhb')
    c = a.place(-0.72, 1.76, -0.345)                         # la scie, les pinces, les tournevis, un rouleau de fil
    c.poly([(-0.02, 0.03, 0.006), (-0.02, -0.07, 0.006), (0.42, -0.02, 0.006), (0.42, 0.03, 0.006)]); b.avec(ton=0.5).place(-0.76, 1.74, -0.345).boite(-0.09, 0.045, -0.07, 0.06, 0, 0.022, 'fgdhb')
    for x in (0.02, 0.18):
        for s in (-1, 1):
            a.avec(ton=0.3).tube([(x + 0.012 * s, 1.80, -0.335), (x + 0.004 * s, 1.73, -0.335), (x - 0.032 * s, 1.58, -0.335)], [0.010, 0.012, 0.007], 5, bouts=True)
    for k in range(4):
        x = -0.62 + 0.10 * k
        b.avec(teinte='laque', ton=0.4).tube([(x, 1.38, -0.33), (x, 1.29, -0.33)], 0.013, 6, bouts=True); a.tube([(x, 1.29, -0.33), (x, 1.17 - 0.02 * k, -0.33)], 0.004, 4)
    for k in range(4):
        r.place(0.62, 1.66, -0.33 + 0.012 * k).tube([(0.10 * math.cos(TAU * i / 14), 0.10 * math.sin(TAU * i / 14), 0) for i in range(15)], 0.007, 4)
    o.volume((0, 0.475, 0), (2.4, 0.95, 0.8))
    return o


# --- Les accès scellés : une bouche d'égout de 1,6 m, une porte de 2,2 × 2,6 m, chacune fermée puis ouverte ----------------------------------------
RAYON = 0.62


def cadre_de_bouche(o):
    """La margelle carrée de granit autour du trou rond, à ras de rue."""
    g = Rep(o, mat='dalle', mousse=0.25, usure=0.5)
    n, c = 24, 0.80
    bord = lambda a: V((math.cos(a), 0, math.sin(a))) * (c / max(abs(math.cos(a)), abs(math.sin(a))))
    for k in range(n):
        a, b = TAU * k / n, TAU * (k + 1) / n
        p, q = bord(a), bord(b)
        i, j = V((RAYON * math.cos(a), 0, RAYON * math.sin(a))), V((RAYON * math.cos(b), 0, RAYON * math.sin(b)))
        h = V((0, 0.030, 0))
        g.avec(ton=0.44 + 0.10 * bruit('ma', k // 3)).poly([i + h, j + h, q + h, p + h]); g.avec(ton=0.36).poly([p, p + h, q + h, q])
    return g


def tampon(r, brise=False):
    """Le tampon de fonte : un anneau, des stries en croisillons, deux prises."""
    f = r.avec(mat='acier', teinte='charbon', usure=0.55, mousse=0.0, ton=0.30)
    f.tour([(RAYON - 0.015, 0), (RAYON - 0.015, 0.034), (RAYON - 0.06, 0.036), (RAYON - 0.075, 0.026), (0, 0.026)], 24)
    for k in range(-4, 5):
        x = 0.115 * k
        l = math.sqrt(max(0, 0.52 ** 2 - x * x))
        for a in (0, 90):
            f.avec(ton=0.42).place(0, 0, 0, ry=45 + a).boite(x - 0.014, x + 0.014, 0.026, 0.035, -l, l, 'gdh', long='w')
    for s in (-1, 1):
        f.avec(ton=0.05).place(0.40 * s, 0.0362, 0).boite(-0.05, 0.05, 0, 0.001, -0.018, 0.018, 'h')
    return f


def egout_ferme(d):
    """La bouche scellée : le tampon sous deux barres de fer boulonnées à la pierre, repeintes en orange par ceux qui voulaient savoir où ne pas marcher."""
    o = Objet('egout-ferme', d, 0.45)
    g = cadre_de_bouche(o)
    tampon(g.place(0, 0.002, 0))
    b = Rep(o, mat='tole', **ORANGE)
    for z in (-0.24, 0.24):
        b.bloc(-0.76, 0.76, 0.040, 0.060, z - 0.045, z + 0.045, 0.004, 'frgdh')
        for x in (-0.70, 0.70):
            Rep(o, mat='rouille', usure=0.4, mousse=0.0, ton=0.36).place(x, 0.060, z).tour([(0.026, 0), (0.024, 0.014), (0, 0.016)], 6)
    o.volume((0, 0.03, 0), (1.6, 0.06, 1.6))
    return o


def egout_ouvert(d):
    """La même, ouverte : le trou noir, trois échelons, le tampon jeté à côté, une barre orange tordue."""
    o = Objet('egout-ouvert', d, 0.45)
    g = cadre_de_bouche(o)
    n = g.avec(mat='toile', teinte='charbon', usure=0.0, mousse=0.0, ton=0.0)
    pt = lambda R, k, y: (R * math.cos(TAU * k / 24), y, -R * math.sin(TAU * k / 24))
    n.poly([pt(RAYON, k, 0.014) for k in range(24)])
    for k in range(24):                                      # la paroi mouillée, qui s'enfonce dans le noir du côté le plus loin
        g.avec(mat='brique', ton=0.12).poly([pt(RAYON, k + 1, 0.016), pt(RAYON, k, 0.016), pt(RAYON, k, 0.030), pt(RAYON, k + 1, 0.030)])
        g.avec(mat='brique', mousse=0.6, ton=0.16).poly([pt(RAYON, k, 0.0155), pt(RAYON, k + 1, 0.0155), pt(RAYON - 0.05 - 0.05 * bruit('eg', k + 1), k + 1, 0.0155), pt(RAYON - 0.05 - 0.05 * bruit('eg', k), k, 0.0155)])
    for k in range(3):
        g.avec(mat='rouille', teinte='brut', mousse=0.0, ton=0.34 - 0.10 * k).place(0, 0, -0.50 + 0.13 * k).tube([(-0.16, 0.020, 0), (0.16, 0.020, 0)], 0.012, 5, bouts=True)
    tampon(g.place(1.24, 0.045, 0.34, rz=-2.2))
    b = Rep(o, mat='tole', **ORANGE)
    for a, z in ((8, -1.02), (-24, 1.05)):
        q = b.place(-0.10, 0.004, z, ry=a)
        q.nappe(lambda s, v: (-0.76 + 1.5 * s, 0.022 + 0.16 * max(0, s - 0.6) ** 1.5 * 2, 0.045 - 0.09 * v), 8, 1, 1.5, 0.09); q.nappe(lambda s, v: (0.74 - 1.5 * s, 0.002 + 0.16 * max(0, 0.4 - s) ** 1.5 * 2, 0.045 - 0.09 * v), 8, 1, 1.5, 0.09)
        for w, s_ in ((0.045, 1), (-0.045, -1)):
            q.nappe(lambda s, v: (s_ * (-0.76 + 1.5 * s) + (0 if s_ > 0 else -0.02), 0.002 + 0.020 * v + 0.16 * max(0, (s if s_ > 0 else 1 - s) - 0.6) ** 1.5 * 2, w), 8, 1, 1.5, 0.02)
    o.volume((0, 0.03, 0), (1.6, 0.06, 1.6))
    return o


L_PORTE, H_PORTE = 2.2, 2.6


def cadre_de_porte(o):
    g = Rep(o, mat='dalle', mousse=0.3, usure=0.5, ton=0.46)
    for s in (-1, 1):
        g.bloc(*sorted((s * L_PORTE / 2, s * (L_PORTE / 2 - 0.17))), 0, H_PORTE - 0.22, -0.13, 0.10, 0.014, 'frgdh', pas=1)
    g.bloc(-L_PORTE / 2, L_PORTE / 2, H_PORTE - 0.22, H_PORTE, -0.13, 0.125, 0.014, 'frgdhb', pas=1)
    g.avec(ton=0.52).bloc(-L_PORTE / 2, L_PORTE / 2, 0, 0.05, -0.13, 0.125, 0.010, 'frgdh', pas=1)
    return g


VANTAIL = L_PORTE / 2 - 0.17


def vantail(r, s, cle):
    """Un battant, gonds en x = 0, vers s : planches épaisses, trois pentures de fer, une tôle clouée en bas."""
    b, f = r.avec(mat='bois', teinte='brun', usure=0.55, mousse=0.15), r.avec(mat='rouille', teinte='brut', usure=0.5, mousse=0.0, ton=0.36)
    h = H_PORTE - 0.24
    for k in range(5):
        u0, u1 = VANTAIL * k / 5 + 0.002, VANTAIL * (k + 1) / 5 - 0.002
        b.avec(ton=0.32 + 0.16 * bruit('va', cle, k)).boite(*sorted((s * u0, s * u1)), 0.06, h, -0.03, 0.03, 'frgdhb', long='y')
    for y in (0.42, 1.25, 2.08):
        for w0, w1, c in ((0.030, 0.040, 'fgdhb'), (-0.040, -0.030, 'rgdhb')):
            f.boite(*sorted((0, s * VANTAIL * 0.88)), y - 0.035, y + 0.035, w0, w1, c)
        for k in range(4):
            f.avec(ton=0.5).place(s * VANTAIL * (0.12 + 0.22 * k), y, 0.040, rx=90).tour([(0.013, 0), (0.010, 0.008), (0, 0.010)], 6)
    f.avec(mat='tole', teinte='charbon', ton=0.34).boite(*sorted((s * 0.03, s * (VANTAIL - 0.03))), 0.07, 0.34, 0.030, 0.036, 'fgdhb')


def porte_fermee(d):
    """La porte scellée : deux battants, une barre de fer orange en travers dans ses étriers, une chaîne."""
    o = Objet('porte-fermee', d, 0.5)
    r = cadre_de_porte(o)
    for s in (-1, 1):
        vantail(r.place(-s * VANTAIL, 0, 0.02), s, s)
    f = Rep(o, mat='rouille', usure=0.4, mousse=0.0, ton=0.34)
    Rep(o, mat='tole', **ORANGE).bloc(-0.99, 0.99, 1.06, 1.17, 0.075, 0.110, 0.006)
    for x in (-0.62, 0.62):                                  # les étriers
        f.boite(x - 0.04, x + 0.04, 1.02, 1.05, 0.05, 0.125, 'fgdhb'); f.boite(x - 0.04, x + 0.04, 1.02, 1.22, 0.112, 0.125, 'frgdh')
    for k in range(13):
        a = TAU * k / 13
        f.avec(ton=0.44).place(0.10 * math.cos(a), 1.10 + 0.15 * math.sin(a), 0.120, rz=math.degrees(a) + 90, rx=90 * (k % 2)).tube([(0.026 * math.cos(TAU * i / 6), 0.015 * math.sin(TAU * i / 6), 0) for i in range(7)], 0.006, 4)
    f.avec(ton=0.5).place(0.0, 0.88, 0.125).bloc(-0.045, 0.045, 0, 0.08, -0.018, 0.018, 0.006)      # le cadenas
    o.volume((0, H_PORTE / 2, 0), (L_PORTE, H_PORTE, 0.25))
    return o


def porte_ouverte(d):
    """La même, ouverte : derrière, un couloir noir ; les battants rabattus vers la rue, la barre orange pliée au sol."""
    o = Objet('porte-ouverte', d, 0.5)
    r = cadre_de_porte(o)
    n = r.avec(mat='toile', teinte='charbon', usure=0.0, mousse=0.0, ton=0.0)
    n.rect((-VANTAIL, 0.05, -0.12), (VANTAIL, 0.05, -0.12), (-VANTAIL, H_PORTE - 0.22, -0.12))
    for s, a in ((-1, 112), (1, 98)):
        vantail(r.place(-s * VANTAIL, 0, 0.06, ry=-s * a), s, s)
    b = Rep(o, mat='tole', **ORANGE).place(-1.35, 0.0, 1.15, ry=38)
    b.place(-0.5, 0.0, 0).bloc(-0.5, 0.5, 0, 0.035, -0.055, 0.055, 0.005); b.place(0.0, 0.0, 0, rz=16).bloc(0, 0.92, 0, 0.035, -0.055, 0.055, 0.005)
    o.volume((0, H_PORTE / 2, 0), (L_PORTE, H_PORTE, 0.25))
    return o


OBJETS = {'materiau-bois': bois, 'materiau-ferraille': ferraille, 'materiau-poudre': poudre, 'atelier': etabli,
          'egout-ferme': egout_ferme, 'egout-ouvert': egout_ouvert, 'porte-fermee': porte_fermee, 'porte-ouverte': porte_ouverte}
VUES = {'Matériaux': ((45.8, 1.5, 7.6), (43.8, 0.5, 4.5)), 'Atelier du restaurant': ((21.6, 1.65, 104.6), (20.6, 1.0, 108.2)), "Bouche d'égout scellée": ((102.4, 1.65, 9.6), (100, 0, 7)), 'Porte scellée': ((13.6, 1.65, 82.6), (9.1, 1.3, 81))}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
FICHES = [
    fiche('Matériaux', ['materiau-bois', 'materiau-ferraille', 'materiau-poudre'], 'les rues', 'après', 'supposé',
          "Un sonneur triait les ruines : le bois sain, le fer droit, la poudre sèche, posés sur la première table venue. Un coup de peinture orange sur chaque lot, pour le retrouver en courant. Il n'est pas revenu les prendre."),
    fiche('Atelier du restaurant', ['atelier'], 'le restaurant', 'après', 'supposé',
          "La table de découpe du cuisinier. Un sonneur y a vissé un étau et pendu ses outils, loin des fenêtres. Il a vissé une lampe à braise au-dessus : on la voit depuis la porte, et on va droit à l'établi."),
    fiche("Bouche d'égout scellée", ['egout-ferme', 'egout-ouvert'], 'le quai, les rues', 'pendant, après', 'supposé',
          "La nuit, l'armée a boulonné les tampons : par là, on passait vers la rivière. Dessous, ça cogne encore. Ouvrir, c'est se donner un passage, et leur en donner un."),
    fiche('Porte scellée', ['porte-fermee', 'porte-ouverte'], 'la cour au banian, la place du marché', 'pendant, après', 'supposé',
          "Une porte qui menait hors du quartier, barrée le jour où on l'a fermé. La barre est de ce côté-ci : c'est au quartier de décider s'il l'enlève."),
]
