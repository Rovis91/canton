# Ce qui est tombé, au pied de ce qui manque : un toit crevé a sa charpente dessous, un mur ouvert ses briques, un plafond ses plâtras. Tout ce
# qui n'a pas de volume reste sous 22 cm : on marche dessus sans que le pied s'y enfonce. Poses : quartier.py, `decombres`.
import math
from kit import Objet, Rep, bruit, onde
from objets import eclat, manchou
from objets_rue import tas

ALEA = lambda cle, k, a, b: a + (b - a) * bruit(cle, k)


def tuile(r, cle, l=0.24):
    """Une tuile canal, entière ou cassée."""
    p = l * (1 if bruit(cle, 'e') < 0.45 else 0.35 + 0.5 * bruit(cle, 'l'))
    r.nappe(lambda a, b: (-0.07 * math.cos(math.pi * a), 0.05 * math.sin(math.pi * a), p / 2 - p * b), 3, 1, 0.2, p)


def brique(r, cle):
    """Une brique grise ou sa moitié, encore mêlée d'un peu de chaux."""
    l = 0.24 if bruit(cle, 'e') < 0.5 else 0.10 + 0.08 * bruit(cle, 'l')
    r.boite(-l / 2, l / 2, 0, 0.06, -0.055, 0.055, 'frgdh')


def platre(r, cle, t):
    """Une plaque d'enduit tombée à plat : un éclat mince à cinq côtés, une face peinte."""
    pts = [(t * (0.6 + 0.5 * bruit(cle, i)) * math.cos(-2 * math.pi * i / 5), 0, t * (0.6 + 0.5 * bruit(cle, i)) * math.sin(-2 * math.pi * i / 5)) for i in range(5)]
    r.poly([(x, 0.022, z) for x, _, z in pts])
    for a, b in zip(pts, pts[1:] + pts[:1]):
        r.avec(teinte='ciment', ton=0.6).poly([(a[0], 0, a[2]), (b[0], 0, b[2]), (b[0], 0.022, b[2]), (a[0], 0.022, a[2])])


def chute_toit(d):
    """Sous un toit crevé, 3,4 × 3,2 m : les tuiles, les voliges et les chevrons qui bouchaient le trou, en tas là où ils ont touché le sol."""
    o = Objet('chute-toit', d, 0.6)
    n = 'chute'
    H = lambda x, z: 0.17 * max(0, 1 - (math.hypot(x / 1.55, z / 1.45)) ** 1.6) * (0.7 + 0.6 * onde(x * 2 + 4, z * 2, 61))
    Rep(o, mat='vase', mousse=0.6).nappe(lambda s, t: ((s - 0.5) * 3.4, H((s - 0.5) * 3.4, (0.5 - t) * 3.2) - 0.012, (0.5 - t) * 3.2), 8, 8, 3.4, 3.2)
    t = Rep(o, mat='tuile', mousse=0.6)
    for k in range(66):
        a, q = 2 * math.pi * bruit(n, 'a', k), bruit(n, 'q', k) ** 0.7
        x, z = 1.75 * q * math.cos(a), 1.6 * q * math.sin(a)
        tuile(t.place(x, H(x, z) + 0.012 + 0.03 * bruit(n, 'h', k), z, ry=360 * bruit(n, 'y', k), rx=ALEA((n, 'i'), k, -26, 26), rz=ALEA((n, 'j'), k, -20, 20), ton=0.34 + 0.3 * bruit(n, 't', k)), (n, k))
    b = Rep(o, mat='bois', teinte='brun', usure=0.65)
    for k in range(7):                                       # les chevrons rompus, en vrac, un bout sur le tas
        x, z, l = ALEA((n, 'cx'), k, -0.9, 0.9), ALEA((n, 'cz'), k, -0.8, 0.8), ALEA((n, 'cl'), k, 0.7, 1.35)
        b.place(x, H(x, z) + 0.05, z, ry=ALEA((n, 'cy'), k, -35, 35) + (90 if k % 3 == 0 else 0), rz=ALEA((n, 'ci'), k, -5, 5), ton=0.34 + 0.2 * bruit(n, 'ct', k)).boite(-l, l, -0.05, 0.05, -0.04, 0.04, 'frgdh')
    v = b.avec(teinte='pourri')
    for k in range(16):
        x, z, l = ALEA((n, 'vx'), k, -1.4, 1.4), ALEA((n, 'vz'), k, -1.3, 1.3), ALEA((n, 'vl'), k, 0.25, 0.7)
        v.place(x, H(x, z) + 0.03, z, ry=360 * bruit(n, 'vy', k), rz=ALEA((n, 'vi'), k, -7, 7), ton=0.3 + 0.25 * bruit(n, 'vt', k)).boite(-l, l, 0, 0.02, -0.07, 0.07, 'frgdh')
    return o


def pied_mur(nom, d, graine):
    """Quatre mètres de pied de mur : la croûte d'enduit que la pluie a fait tomber, quelques briques, la poussière contre la plinthe. Le mur est en z = 0."""
    o = Objet(nom, d, 0.6)
    bord = lambda u: 0.28 + 0.34 * onde(u * 1.1 + 7 * graine, graine, 71)
    H = lambda u, w: 0.075 * max(0, 1 - w / bord(u)) * (0.4 + 0.9 * onde(u * 2.3, graine, 72))
    Rep(o, mat='vase', mousse=0.5).nappe(lambda s, t: (-2 + 4 * s, H(-2 + 4 * s, 0.72 * (1 - t)) - 0.012 * (t < 0.01), 0.72 * (1 - t)), 10, 3, 4, 0.72)
    p, b = Rep(o, mat='enduit', teinte='peinture', usure=0.5), Rep(o, mat='brique', mousse=0.5)
    for k in range(26):
        u, w = ALEA((nom, 'u'), k, -1.92, 1.92), 0.72 * bruit(nom, 'w', k) ** 1.7 + 0.05
        platre(p.place(u, H(u, w) + 0.004, w, ry=360 * bruit(nom, 'y', k), rx=ALEA((nom, 'i'), k, -4, 16), ton=0.4 + 0.25 * bruit(nom, 't', k)), (nom, k), 0.05 + 0.12 * bruit(nom, 's', k) ** 2)
    for k in range(5):
        u, w = ALEA((nom, 'bu'), k, -1.8, 1.8), 0.12 + 0.45 * bruit(nom, 'bw', k)
        brique(b.place(u, H(u, w), w, ry=360 * bruit(nom, 'by', k), ton=0.35 + 0.3 * bruit(nom, 'bt', k)), (nom, 'b', k))
    return o


def platras(nom, d, graine):
    """Le plafond de lattes et de chaux, tombé : 3,6 × 3,6 m de plaques et de lattes à plat sur le plancher."""
    o = Objet(nom, d, 0.6)
    p, b = Rep(o, mat='enduit', teinte='ivoire', usure=0.6), Rep(o, mat='bois', teinte='pourri', usure=0.6)
    for k in range(44):
        u, w = ALEA((nom, 'u'), k, -1.8, 1.8), ALEA((nom, 'w'), k, -1.8, 1.8)
        if onde(u * 0.9 + graine * 5, w * 0.9, 73) < 0.42:
            continue
        platre(p.place(u, 0.004 + 0.02 * bruit(nom, 'h', k), w, ry=360 * bruit(nom, 'y', k), rx=ALEA((nom, 'i'), k, -5, 5), ton=0.38 + 0.25 * bruit(nom, 't', k)), (nom, k), 0.08 + 0.26 * bruit(nom, 's', k) ** 1.6)
    for g in range(3):                                       # trois morceaux de lattis encore cloués
        r = b.place(ALEA((nom, 'gx'), g, -1.2, 1.2), 0.03, ALEA((nom, 'gz'), g, -1.2, 1.2), ry=360 * bruit(nom, 'gy', g))
        for k in range(5):
            l = 0.25 + 0.4 * bruit(nom, 'gl', g, k)
            r.place(0, 0, 0.075 * (k - 2), ry=ALEA((nom, 'gr'), (g, k), -3, 3)).boite(-l, l, 0, 0.012, -0.022, 0.022, 'frgdh')
        r.boite(-0.03, 0.03, -0.025, 0, -0.22, 0.22, 'frgd')
    return o


def pan(r, L, P, cle, e=0.16):
    """Un pan de maçonnerie couché d'une pièce : son enduit dessus, ses briques sur la tranche. Chaque rang s'arrête à une demi-brique."""
    n = max(4, round(P / 0.13))
    def rang(j):
        if not 0 <= j < n:
            return 0, 0
        plein = (1 - abs(2 * (j + 0.5) / n - 1) ** 3) ** 0.5
        a, b = (L / 2 * plein * (0.72 + 0.34 * bruit(cle, j, c)) for c in 'ab')
        cale = lambda v: round((v + 0.0625 * (j % 2)) / 0.125) * 0.125
        return -max(0.125, cale(a)), max(0.125, cale(b))
    dessus, flanc = r.avec(mat='enduit', teinte='peinture', usure=0.6), r.avec(mat='brique', teinte='brut')
    ch = dessus.charte()
    z = lambda j: -P / 2 + P * j / n
    cote = lambda a, b: flanc.rect((a[0], 0, a[1]), (b[0], 0, b[1]), (a[0], e, a[1]))
    for j in range(n):
        g, d = rang(j)
        dessus.poly([(g, e, z(j + 1)), (d, e, z(j + 1)), (d, e, z(j)), (g, e, z(j))], ch=ch)
        cote((d, z(j + 1)), (d, z(j))); cote((g, z(j)), (g, z(j + 1)))
        for v, zz, sens in ((j + 1, z(j + 1), 1), (j - 1, z(j), -1)):
            g2, d2 = rang(v)                                 # ce que le rang voisin ne couvre pas
            for q, w in ((g, min(d, g2)), (max(g, d2), d)) if g2 < d2 else ((g, d),):
                if w - q > 1e-4:
                    cote((q, zz), (w, zz)) if sens > 0 else cote((w, zz), (q, zz))


def pan_tombe(d):
    """Un morceau du mur qui manque, couché d'un bloc et rompu en trois, 2,9 × 1,9 m, avec ses briques autour."""
    o = Objet('pan-tombe', d, 0.6)
    r = Rep(o, mat='brique', mousse=0.5)
    pan(r.place(-0.78, 0.0, 0.1, ry=7, rx=2), 1.5, 1.6, 'pa'); pan(r.place(0.72, 0.015, -0.15, ry=-9, rz=3), 1.4, 1.3, 'pb'); pan(r.place(0.35, 0.0, 1.0, ry=31), 0.9, 0.55, 'pc', 0.13)
    for k in range(30):
        a, q = 2 * math.pi * bruit('pt', 'a', k), 0.75 + 0.5 * bruit('pt', 'q', k)
        brique(r.place(1.35 * q * math.cos(a), 0, 0.95 * q * math.sin(a), ry=360 * bruit('pt', 'y', k), rx=ALEA(('pt', 'i'), k, -8, 14), ton=0.35 + 0.3 * bruit('pt', 't', k)), ('pt', k))
    return o


def breche(nom, d, graine):
    """Le bord d'un mur soufflé, contre le montant d'une grande baie (le montant est en x = 0, le mur continue vers -x) : l'arrachement en
    dents de scie qui monte le long du montant, et au pied le tas de ses briques, de part et d'autre."""
    o = Objet(nom, d, 0.6)
    b = Rep(o, mat='brique', mousse=0.55)
    m = b.place(0.05, 0, 0.17)
    # ce qui reste du mur dans la baie : large en bas, rien au-dessus de 2 m
    reste = lambda y: 1.05 * max(0, 1 - y / (1.9 + 0.5 * graine)) ** 0.85
    m.mur(1.25, 2.5, 0.34, lambda u, y: 1 if u < reste(y) + 0.16 * (bruit(nom, round(y / 0.125)) - 0.5) + 0.03 * (y < 1.6) else 2, u0=0, cu=0.125, dos=dict(mat='enduit', teinte='ivoire', usure=0.7))
    for s in (1, -1):
        n = (nom, s)
        H = lambda x, z: 0.58 * max(0, 1 - math.hypot((x - 0.45) / 1.4, z / 1.25) ** 1.4) * (0.7 + 0.6 * onde(x * 2, z * 2 + 9 * s, 77 + graine))
        c = b.place(0, 0, s * 0.62)
        tas(c.avec(mat='vase', mousse=0.6).place(0.45, 0, 0), 2.7, 2.3, 0.5, n, 16, 4)
        for k in range(64):
            a, q = 2 * math.pi * bruit(n, 'a', k), bruit(n, 'q', k) ** 0.55
            x, z = 0.45 + 1.5 * q * math.cos(a), 1.3 * q * math.sin(a)
            if k % 9 == 0:
                t = 0.24 + 0.2 * bruit(n, 'g', k)
                eclat(c.place(x * 0.8, H(x, z) + t * 0.12, z * 0.8, ry=360 * bruit(n, 'y', k), rz=ALEA((n, 'i'), k, -25, 25), ton=0.4), t * 1.4, t * 0.7, t, (n, k), 'brique', 'h')
            else:
                brique(c.place(x, H(x, z) * 0.95, z, ry=360 * bruit(n, 'y', k), rx=ALEA((n, 'i'), k, -30, 30), rz=ALEA((n, 'j'), k, -25, 25), ton=0.34 + 0.32 * bruit(n, 't', k)), (n, k))
    o.volume((0.5, 0.4, 0), (1.0, 0.8, 1.9))
    return o


def vantail(d):
    """Un battant de grande porte arraché de ses gonds, couché : 2,6 × 1,5 m, planches et traverses, ferrures. On y marche."""
    o = Objet('vantail', d, 0.6)
    b = Rep(o, mat='bois', teinte='laque', usure=0.75, mousse=0.5)
    for k in range(8):
        if bruit('va', 'm', k) < 0.16 * d:
            continue
        x, f = -0.75 + 0.1875 * (k + 0.5), 0.5 * bruit('va', 'l', k) * (bruit('va', 'c', k) < 0.4)
        b.place(x, 0.07, 0, rz=ALEA(('va', 'r'), k, -2, 2), ton=0.36 + 0.26 * bruit('va', 't', k)).boite(-0.09, 0.09, 0, 0.035, -1.3, 1.3 - f, 'frgdh', long='w')
    for z in (-1.0, 0.05, 1.0):
        b.boite(-0.75, 0.75, 0, 0.07, z - 0.07, z + 0.07, 'frgd')
    fer = Rep(o, mat='rouille')
    for z in (-1.0, 1.0):
        fer.boite(-0.80, -0.2, 0.105, 0.113, z - 0.03, z + 0.03, 'frgdh')
    fer.tube([(0.5, 0.11, 0.1), (0.5, 0.17, 0.14), (0.5, 0.17, 0.26), (0.5, 0.11, 0.3)], 0.012, 5)
    return o


def briques(nom, d, graine):
    """Ce qui a roulé plus loin que le tas : 3,4 × 2,6 m de briques, de demi-briques et de tuiles à plat dans leur chaux."""
    o = Objet(nom, d, 0.6)
    b, t = Rep(o, mat='brique', mousse=0.5), Rep(o, mat='tuile', mousse=0.5)
    dense = lambda x, z: onde(x * 0.8 + 11 * graine, z * 0.8, 74) + 0.35 * (1 - math.hypot(x / 1.7, z / 1.3))
    for k in range(70):
        x, z = ALEA((nom, 'x'), k, -1.7, 1.7), ALEA((nom, 'z'), k, -1.3, 1.3)
        if dense(x, z) < 0.5:
            continue
        ou = dict(ry=360 * bruit(nom, 'y', k), ton=0.34 + 0.32 * bruit(nom, 't', k))
        if k % 6 == 0:
            tuile(t.place(x, 0.005, z, **ou), (nom, k))
        else:
            brique(b.place(x, 0.02 * (k % 4 == 0), z, rx=22 * (k % 4 == 0), **ou), (nom, k))
    return o


OBJETS = {
    'chute-toit': chute_toit, 'pan-tombe': pan_tombe, 'vantail': vantail,
    'pied-mur-a': lambda d: pied_mur('pied-mur-a', d, 1), 'pied-mur-b': lambda d: pied_mur('pied-mur-b', d, 2),
    'platras-a': lambda d: platras('platras-a', d, 1), 'platras-b': lambda d: platras('platras-b', d, 2),
    'briques-a': lambda d: briques('briques-a', d, 1), 'briques-b': lambda d: briques('briques-b', d, 2),
    'breche-a': lambda d: breche('breche-a', d, 0), 'breche-b': lambda d: breche('breche-b', d, 1),
}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
FICHES = [
    fiche('Charpente tombée', ['chute-toit'], 'sous chaque toit crevé', 'pendant', 'supposé', "Tuiles, voliges et chevrons : ce qui manque au-dessus est là, où ça a touché le sol."),
    fiche('Pied de mur', ['pied-mur-a', 'pied-mur-b'], 'tous les bâtiments', 'après', 'supposé', "Quarante ans de pluie ont décollé l'enduit. Personne n'a balayé."),
    fiche('Plafond tombé', ['platras-a', 'platras-b'], "les étages", 'pendant, après', 'supposé', "Un plafond de lattes et de chaux ne tient pas sans toit au-dessus : il est par terre."),
    fiche('Bord de mur soufflé', ['breche-a', 'breche-b', 'pan-tombe', 'briques-a', 'briques-b'], 'les grandes ouvertures', 'pendant', 'supposé', "La boutique s'ouvrait là. Le souffle a emporté le reste du mur : ses briques sont au pied."),
    fiche('Battant arraché', ['vantail'], 'les grandes ouvertures', 'pendant, après', 'supposé', "La porte à deux battants d'un magasin, forcée puis laissée à plat."),
]
