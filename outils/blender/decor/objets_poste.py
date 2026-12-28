# Ce que les soldats ont laissé dans leurs trois postes d'étage (#90, docs/HISTOIRE.md, « Les trois temps ») : des sacs sous une fenêtre, un lit de
# camp, et au ras de l'entrée une corde coupée net, là où une mine était tendue. Les caisses scellées sont à côté (mobiles.py). Ni mot, ni emblème.
import math
from kit import Objet, Rep, bruit
from objets import fiche
from objets_rue import coussin, latte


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


OBJETS = {'poste-sacs': sacs, 'poste-lit': lit_de_camp, 'poste-corde': corde_coupee}
FICHES = [fiche('Anciens postes de soldats', list(OBJETS), "les logements, l'auberge et le toit de l'entrepôt", 'pendant', 'supposé', "Quand l'eau a pris le poste du quai, les soldats sont montés : des sacs sous une fenêtre, un lit de camp. À l'entrée, un clou et sa corde : la mine qu'elle tenait n'y est plus, quelqu'un l'a coupée.")]
