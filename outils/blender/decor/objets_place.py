# La place « Les condamnés » (#85, docs/HISTOIRE.md) : l'estrade où le quartier a toujours eu son gong, et derrière elle le mur devant lequel l'armée
# fusillait. Le gong lui-même est dans mobiles.py. Ni corps, ni corde, ni pancarte, ni mot, ni emblème : on comprend aux trous, aux pieux et aux galets.
import math
from kit import Objet, Rep, bruit, onde
from objets import eclat, fiche
from objets_rue import tas

COTE, HAUT, MARCHES, GIRON, LARGE = 5.0, 0.72, 4, 0.34, 4.0      # comme `ESTRADE` de src/partie/xiguan.ts


def estrade(d):
    """Cinq mètres de côté, quatre marches de haut ; on monte par devant (-z) et par derrière, dans le creux que les pas ont fait au milieu."""
    o = Objet('estrade', d, 0.55)
    g = Rep(o, mat='dalle', mousse=0.4, usure=0.6)
    c, h, n = COTE / 2, HAUT / MARCHES, 5
    for s in (0, 90, 180, 270):                              # le mur de soutènement : deux assises de granit, l'eau y a laissé sa vase
        q = g.place(ry=s)
        for j in range(2):
            for k in range(n):
                a, b = -c + COTE * k / n, -c + COTE * (k + 1) / n
                q.avec(ton=0.34 + 0.18 * bruit('es', s, j, k)).bloc(a + 0.004, b - 0.004, 0.29 * j, 0.29 * (j + 1) - 0.004, c - 0.30, c - 0.02, 0.012, 'fgdh')
    for i in range(n):                                       # le dallage, qui déborde un peu ; les deux dalles du passage sont usées
        for j in range(n):
            x, z = -c + COTE * (i + 0.5) / n, -c + COTE * (j + 0.5) / n
            use = i == 2
            g.avec(ton=(0.58 if use else 0.42) + 0.14 * bruit('ed', i, j), mousse=0.1 if use else 0.4).place(x, HAUT - 0.14, z, rz=0.5 * d * (bruit('er', i, j) - 0.5)).bloc(-0.496, 0.496, 0, 0.14, -0.496, 0.496, 0.014, 'frgdh')
    creux = lambda u: 0.030 * math.exp(-(u / 0.55) ** 2) + 0.004 * onde(u * 3, 1, 4)
    for s in (0, 180):
        q = g.place(ry=s)
        for k in range(MARCHES - 1):                         # de la plus basse à la plus haute, creusées au milieu
            y, z1 = (k + 1) * h, c + (MARCHES - 1 - k) * GIRON
            r = q.avec(ton=0.42 + 0.12 * bruit('em', s, k))
            z0, L = c - 0.02 if k == MARCHES - 2 else z1 - GIRON - 0.02, LARGE
            r.nappe(lambda u, v: (-L / 2 + L * u, y - creux(-L / 2 + L * u), z1 - (z1 - z0) * v), 20, 1, L, z1 - z0, usure=lambda u, v: 0.35 + 0.6 * math.exp(-((u - 0.5) * L / 0.7) ** 2))
            r.avec(ton=r.ton - 0.10).nappe(lambda u, v: (-L / 2 + L * u, (y - creux(-L / 2 + L * u)) * v, z1), 20, 1, L, y)
            for t in (-1, 1):
                r.place(t * L / 2, 0, 0, ry=90 * t).rect(*(((-z1, 0, 0), (-z0, 0, 0), (-z1, y, 0)) if t > 0 else ((z0, 0, 0), (z1, 0, 0), (z0, y, 0))))
    v = g.avec(mat='vase', mousse=0.3, ton=0.4)              # la crue a laissé un bourrelet dans les angles des marches
    for s in (-1, 1):
        for e in (-1, 1):
            tas(v.place(s * (LARGE / 2 + 0.22), -0.01, e * (c + 0.18)), 0.7, 0.6, 0.12, ('ev', s, e), 10, 2)
    return o



def mur_fusilles(d):
    """Une boutique murée au nu des piliers, 3,5 m de large, face à +z ; la chaux est partie autour des trous, à hauteur de poitrine. Devant, trois
    pieux sciés au ras du sol ; au pied, neuf galets pris dans la vase, posés là un par un."""
    o = Objet('mur-fusilles', d, 0.55)
    b = Rep(o, mat='brique', teinte='brut', usure=0.55, mousse=0.25)
    L, H = 3.5, 3.6
    PIEUX = (-1.05, 0.0, 1.05)
    trous = [(x + 0.62 * (bruit('ix', x, k) - 0.5), 1.02 + 0.52 * bruit('iy', x, k)) for x in PIEUX for k in range(8)]
    tombe = lambda u, y: any(math.hypot(u - x, (y - 1.26) * 0.9) < 0.36 + 0.16 * bruit('mt', round(u * 8), round(y * 8)) for x in PIEUX) or onde(u * 0.8 + 3, y * 0.9, 8) > 0.86
    b.rect((-L / 2, 0, 0), (L / 2, 0, 0), (-L / 2, H, 0), pas=0.5); b.rect((L / 2, 0, -0.12), (-L / 2, 0, -0.12), (L / 2, H, -0.12), pas=1)      # le dos se voit de sous l'arcade
    b.avec(mat='enduit', teinte='ivoire', usure=0.5).place(0, 0, 0.028).mur(L, H, 0.028, lambda u, y: 2 if tombe(u, y) else 1, u0=-L / 2, cu=0.125, cy=0.12, gigue=0.03, tranche=('enduit', 'ciment'), dos=dict(mat='brique', teinte='brut'))
    b.avec(mat='dalle', mousse=0.5).bloc(-L / 2, L / 2, 0, 0.30, -0.02, 0.07, 0.014, 'fgdh', pas=1)
    for k, (x, y) in enumerate(trous):                       # chaque balle : un cratère clair, et le trou noir au fond
        nu = 0.002 if tombe(x, y) else 0.030
        R = 0.034 + 0.026 * bruit('ir', k)
        q = b.place(x, y, nu, rx=90, ry=0, mat='enduit', teinte='ivoire', usure=0.0, mousse=0.0, ton=0.92)
        q.tour([(R * 1.5, 0.0), (R * 1.1, 0.004), (R * 0.62, 0.0015)], 7)
        q.avec(teinte='charbon', ton=0.03).tour([(R * 0.62, 0.0015), (0, 0.001)], 7)
    p = Rep(o, mat='bois', teinte='pourri', usure=0.3, mousse=0.2, ton=0.36)
    for k, x in enumerate(PIEUX):                            # sciés au ras du sol : la coupe, encore pâle, et ses cernes
        q = p.place(x, 0, 1.30, ry=70 * k)
        q.tour([(0.115, -0.01), (0.112, 0.022), (0.106, 0.028)], 12)
        for a, t in ((0.106, 0.74), (0.080, 0.58), (0.054, 0.72), (0.028, 0.55)):
            q.avec(teinte='sciage', usure=0.0, mousse=0.0, ton=t).tour([(a, 0.028), (max(0, a - 0.026), 0.028)], 12)
        tas(p.avec(mat='vase', ton=0.42).place(x, -0.03, 1.30), 0.52, 0.48, 0.045, ('pv', k), 10, 2)
    v = Rep(o, mat='vase', usure=0.3, mousse=0.15, ton=0.44)
    v.nappe(lambda s, t: (-1.62 + 3.24 * s, 0.045 * math.sin(math.pi * min(1, t * 1.4)) ** 0.5 * (0.8 + 0.4 * bruit('vz', round(s * 14))) if 0 < t < 1 else 0.0, 0.62 - 0.55 * t + 0.05 * bruit('vb', round(s * 14)) * (t < 0.1)), 14, 5, 3.24, 0.55)
    g = Rep(o, mat='dalle', teinte='brut', usure=0.2, mousse=0.0)
    for k in range(9):                                       # alignés à la main, à moitié pris
        r = 0.115 + 0.035 * bruit('gr', k)
        g.avec(ton=0.86 + 0.14 * bruit('gt', k)).place(-1.34 + 0.335 * k, 0.030, 0.33 + 0.03 * (bruit('gz', k) - 0.5), ry=360 * bruit('ga', k), rz=8 * (bruit('gi', k) - 0.5)).nappe(
            lambda s, t, r=r: (r * 1.25 * math.cos(2 * math.pi * s) * math.cos(math.pi / 2 * t), r * 0.95 * math.sin(math.pi / 2 * t), -r * math.sin(2 * math.pi * s) * math.cos(math.pi / 2 * t)), 12, 4, 0.7, 0.2)
    for k in range(5):                                       # la chaux tombée, écrasée sous les pas
        eclat(b.avec(mat='enduit', teinte='ivoire', ton=0.7).place(-1.5 + 0.7 * k + 0.3 * bruit('ce', k), 0.0, 0.85 + 0.25 * bruit('cz', k), ry=360 * bruit('ca', k)), 0.12, 0.025, 0.09, ('ce', k), face='h')
    return o


OBJETS = {'estrade': estrade, 'mur-fusilles': mur_fusilles}
FICHES = [
    fiche('Estrade de la place', ['estrade'], 'la place du marché', 'avant, pendant', 'supposé', "Quand le gong sonne, on vient : fêtes, marchés, nouvelles. L'armée s'en est servie pour rassembler. Les marches sont creusées au milieu, là où des générations sont montées."),
    fiche('Mur des condamnés', ['mur-fusilles'], 'la place du marché', 'pendant, après', 'supposé', "Des trous à hauteur de poitrine, trois pieux sciés au ras du sol. On fusillait là ceux qui passaient du riz. Quelqu'un a posé neuf galets, un par un."),
]
