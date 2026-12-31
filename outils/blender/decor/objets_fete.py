# Le marché aux fleurs (niveau 3, #123) : l'avenue attendait sa fête. Personne n'est revenu arroser : chaque pot a éclaté, et l'arbre a pris la rue.
# Mêmes conventions qu'objets_hameau.py : la façade ou le devant en +z, y = 0 au sol. Où l'on marche, rien ne dépasse 6 cm.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import eclat, racine
from objets_maison import masse
from objets_village import carre, rangs

PI, TAU = math.pi, 2 * math.pi


# --- Les sols ------------------------------------------------------------------------------------------------------------------------
def dalles_mortes(nom, L, P, manque, leve, d):
    """L'avenue après quarante ans : de grandes dalles fendues, basculées, d'autres parties, la vase de la crue et l'herbe entre elles. manque : la part emportée ; leve : ce que les racines soulèvent."""
    o = Objet(nom, d)
    v = Rep(o, mat='vase', teinte='terre', usure=0.4, mousse=0.6, ton=0.36)
    n, m = max(2, round(L / 0.8)), max(2, round(P / 0.8))
    v.nappe(lambda s, t: ((s - 0.5) * L, -0.045 + 0.05 * math.sin(PI * s) * math.sin(PI * t) * onde(6 * s, 6 * t, nom), (0.5 - t) * P), n, m, L, P, mousse=lambda s, t: 0.3 + 0.6 * onde(4 * s, 4 * t, nom + 'm') * math.sin(PI * s) * math.sin(PI * t))
    r = Rep(o, mat='dalle', teinte='brut', usure=0.55, mousse=0.6, ton=0.36)
    ch, f = r.charte(), v.avec(mat='feuille', teinte='herbe')
    for i, (a, b) in enumerate(rangs(P, 1.05)):
        k0 = max(1, round(L / 1.7))
        xs = [-L / 2] + [x for x in (-L / 2 + L * (k + 0.5 * (i % 2)) / k0 for k in range(1 - (i % 2), k0)) if abs(x) < L / 2 - 0.05] + [L / 2]
        for k, (u, w) in enumerate(zip(xs, xs[1:])):
            q = lambda c: bruit(nom, i, k, c)
            ton = 0.26 * (q('t') - 0.5)
            if q('m') < manque:                              # partie : de l'herbe à sa place, un éclat parfois
                for j in range(int(4 * (w - u) * (b - a) * (0.4 + q('h')))):
                    x, z, s = u + (w - u) * bruit(nom, i, k, j, 'x'), a + (b - a) * bruit(nom, i, k, j, 'z'), 6.28 * bruit(nom, i, k, j)
                    f.avec(ton=0.26 + 0.24 * bruit(k, j)).feuille((x, -0.04, z), (0.7 * math.cos(s), 1, 0.7 * math.sin(s)), 0.07, 0.12 + 0.2 * bruit(k, j, 'l'), pli=0.5)
                if q('e') > 0.55:
                    eclat(r.place((u + w) / 2, 0.0, (a + b) / 2, ry=90 * q('r')), 0.5, 0.09, 0.35, (nom, i, k), 'dalle')
                continue
            penche = lambda c: (q(c) - 0.5) * (0.035 + 0.075 * leve)
            px, pz, y0 = penche('px') / max(0.6, w - u), penche('pz'), 0.004 + 0.018 * leve * q('y')
            morceaux = [((u, a), (w, a), (w, b), (u, b))]
            if q('f') < 0.36 + 0.3 * leve:                   # fendue de travers
                c0, c1 = u + (w - u) * (0.25 + 0.5 * q('c')), u + (w - u) * (0.25 + 0.5 * q('d'))
                morceaux = [((u, a), (c0 - 0.015, a), (c1 - 0.015, b), (u, b)), ((c0 + 0.015, a), (w, a), (w, b), (c1 + 0.015, b))]
            mx, mz = (u + w) / 2, (a + b) / 2
            for g, M in enumerate(morceaux):
                e, y1 = 0.016, y0 + 0.022 * leve * bruit(nom, i, k, g)
                cx, cz = sum(p[0] for p in M) / 4, sum(p[1] for p in M) / 4
                Q = [(x + e * (1 if x < cx else -1), z + e * (1 if z < cz else -1)) for x, z in M]
                H = [(x, min(0.06, y1 + px * (x - mx) * (1 if g else -0.7) + pz * (z - mz)), z) for x, z in Q]
                for t in ((3, 2, 1), (3, 1, 0)):
                    r.tri(ch, [H[j] for j in t], [(H[j][0], -H[j][2]) for j in t], ton=ton + 0.05 * g)
                for j in range(4 if leve > 0.3 else 0):      # la tranche, là où elle dépasse
                    A, B = H[j], H[(j + 1) % 4]
                    r.avec(ton=0.24).poly([(B[0], -0.05, B[2]), (A[0], -0.05, A[2]), A, B])
            for j in range(int(0.5 + 3 * leve * q('j') + q('j2'))):      # l'herbe des joints
                x, s = u + (w - u) * bruit(nom, i, k, j, 'jx'), 6.28 * bruit(nom, i, k, j, 'ja')
                for g in range(2):
                    f.avec(ton=0.28 + 0.22 * bruit(k, j, g)).feuille((x, -0.03, a), (0.5 * math.cos(s + 2 * g), 1, 0.5 * math.sin(s + 2 * g)), 0.05, 0.1 + 0.16 * leve * bruit(j, g) + 0.07 * bruit(g, k), pli=0.5)
    return o


def empreinte(nom, d):
    """La place d'une maison qu'on a démontée, 10 × 8 m : le carrelage cassé, les pieds de murs au ras du sol, le seuil usé qui n'ouvre sur rien."""
    o = Objet(nom, d)
    r = Rep(o, mat='faience', teinte='ivoire', usure=0.7, mousse=0.5, ton=0.4)
    A, B, C = r.charte(), r.avec(teinte='jade').charte(), None
    for i in range(20):
        for k in range(16):
            x, z = -4.7 + 0.47 * i, -3.7 + 0.47 * k
            if onde(0.55 * x + 9, 0.55 * z, nom) + 0.25 * bruit(nom, i, k) < 0.62:
                continue
            noir = (i + k) % 2
            y = 0.035 + 0.014 * bruit(nom, i, k, 'y')
            (r.avec(teinte='jade', ton=0.3) if noir else r).tri(B if noir else A, [(x, y, z + 0.45), (x + 0.45, y, z + 0.45), (x + 0.45, y, z)], [(x, -z - 0.45), (x + 0.45, -z - 0.45), (x + 0.45, -z)], ton=0.2 * (bruit(nom, i, k) - 0.5))
            if bruit(nom, i, k, 'c') > 0.18:
                (r.avec(teinte='jade', ton=0.3) if noir else r).tri(B if noir else A, [(x, y, z + 0.45), (x + 0.45, y, z), (x, y, z)], [(x, -z - 0.45), (x + 0.45, -z), (x, -z)], ton=0.2 * (bruit(nom, i, k) - 0.5))
    b = r.avec(mat='brique', teinte='ciment', ton=0.4)
    for x0, z0, x1, z1 in ((-5, 4, -1, 4), (1, 4, 5, 4), (-5, -4, 5, -4), (-5, -4, -5, 4), (5, -4, 5, 4), (0.6, -4, 0.6, 1)):
        l = math.hypot(x1 - x0, z1 - z0)
        for k in range(round(l / 0.5)):
            t = (k + 0.5) * 0.5 / l
            if bruit(nom, x0, z0, k) > 0.3:
                eclat(b.place(x0 + (x1 - x0) * t, 0.01, z0 + (z1 - z0) * t, ry=(90 if x0 == x1 else 0) + 14 * (bruit(k, x0) - 0.5)), 0.5, 0.1, 0.3, (nom, x0, z0, k), 'brique')
    r.avec(mat='dalle', teinte='brut', ton=0.56).bloc(-0.95, 0.95, -0.05, 0.06, 3.75, 4.25, 0.02, 'frgdh')
    return o


def egout(d):
    """L'égout voûté de l'avenue, crevé par les racines : 4 × 5 m, un collier de dalles basculées, l'eau noire, des lotus."""
    o = Objet('egout', d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.6, mousse=0.7, ton=0.36)
    r.avec(mat='verre', teinte='charbon', ton=0.08, mousse=0.0).poly([(1.5 * math.cos(-TAU * k / 14), 0.1, 2.0 * math.sin(-TAU * k / 14)) for k in range(14)][::-1])
    r.avec(mat='vase', teinte='terre', ton=0.24).nappe(lambda s, t: ((1.35 + 0.65 * t) * math.cos(TAU * s), 0.08 + 0.34 * math.sin(PI * t ** 0.7), -(1.8 + 0.7 * t) * math.sin(TAU * s)), 20, 4, 12, 1.2)
    for k in range(17):
        a = TAU * (k + 0.4 * bruit('eg', k)) / 17
        x, z = 1.75 * math.cos(a), 2.2 * math.sin(a)
        eclat(r.place(x, 0.3 + 0.12 * bruit('eh', k), z, ry=-math.degrees(a), rz=20 + 28 * bruit('er', k), rx=16 * (bruit('es', k) - 0.5)), 0.75 + 0.35 * bruit('el', k), 0.16, 0.7 + 0.3 * bruit('ep', k), ('eg', k), 'dalle' if k % 4 else 'brique')
    f = r.avec(mat='feuille', teinte='vert', souple=0.3)
    for k in range(9):                                       # des feuilles de lotus debout, une fleur pâle
        a, q, h = 2.4 * k, 0.25 + 0.95 * bruit('lo', k), 0.35 + 0.55 * bruit('lh', k)
        c = V((q * math.cos(a), h, 1.3 * q * math.sin(a)))
        f.avec(mat='ecorce', ton=0.35).tube([(c.x * 0.9, 0.05, c.z * 0.9), c], 0.012, 3)
        R = 0.24 + 0.14 * bruit('lr', k)
        f.avec(ton=0.3 + 0.2 * bruit('lt', k)).nappe(lambda s, t: c + V((R * t * math.cos(TAU * s), 0.09 * t * t + 0.05 * math.sin(3 * TAU * s) * t, -R * t * math.sin(TAU * s))), 9, 2, 1.5, R)
    for x, z, h in ((0.5, -0.7, 0.85), (-0.6, 0.6, 0.65)):
        f.avec(mat='ecorce', ton=0.35).tube([(x, 0.05, z), (x, h, z)], 0.012, 3)
        for k in range(9):
            a = TAU * k / 9
            f.avec(teinte='chair', ton=0.7).feuille((x, h, z), (math.cos(a) * (0.5 + 0.4 * (k % 2)), 1, math.sin(a) * (0.5 + 0.4 * (k % 2))), 0.1, 0.2)
    return o


def vase_arcade(nom, d):
    """La crue sous une travée, 4,4 × 3,2 m : la vase sèche en pente contre le mur (à z = 0), ce qu'elle a pris. Rien au milieu du passage (z > 2)."""
    o = Objet(nom, d)
    r = Rep(o, mat='vase', teinte='terre', usure=0.4, mousse=0.45, ton=0.42)
    h = lambda x, z: 0.34 * max(0, 1 - z / (1.9 + 1.2 * onde(1.2 * x, 1, nom))) ** 1.5 * (0.6 + 0.6 * onde(1.6 * x + 4, 2 * z, nom))
    r.nappe(lambda s, t: (4.4 * (s - 0.5), h(4.4 * (s - 0.5), 3.1 * (1 - t)) + 0.012, 3.1 * (1 - t)), 12, 8, 4.4, 3.1)
    for k in range(5):
        x, z = 3.8 * (bruit(nom, k, 'x') - 0.5), 0.3 + 1.2 * bruit(nom, k, 'z')
        p = r.place(x, h(x, z) - 0.03, z, ry=360 * bruit(nom, k), rz=50 + 60 * bruit(nom, k, 'r'))
        if k % 3 == 2:
            p.avec(mat='bois', teinte='brun', ton=0.4).boite(-0.12, 0.12, 0, 0.05, -0.05, 0.05, 'frgdhb')
        else:
            jardiniere(p, 0.16 + 0.08 * bruit(nom, k, 'R'), 0.24, k)
    f = r.avec(mat='feuille', teinte='vert')
    for k in range(34):                                      # des fougères, sous le trait de crue
        x, z, a = 4.2 * (bruit(nom, k, 'fx') - 0.5), 0.05 + 0.9 * bruit(nom, k, 'fz') ** 2, 6.28 * bruit(nom, k, 'fa')
        f.avec(ton=0.24 + 0.24 * bruit(nom, k, 'ft')).feuille((x, h(x, z), z), (math.cos(a), 0.8, abs(math.sin(a)) + 0.2), 0.13, 0.4 + 0.25 * bruit(nom, k, 'fl'), souple=0.6)
    return o


# --- Les pots et les arbres ----------------------------------------------------------------------------------------------------------
def jardiniere(r, R, H, cle, eclate=False):
    """Un pot de pépiniériste, de grès ou de faïence ; éclaté, il ne reste que des quartiers couchés autour."""
    p = r.avec(mat='faience', teinte=('jade', 'indigo', 'ocre', 'ivoire')[int(4 * bruit('pot', cle))], usure=0.45, mousse=0.45, ton=0.42)
    if not eclate:
        p.tour([(R * 0.62, 0), (R * 0.95, H * 0.5), (R, H * 0.86), (R * 1.14, H * 0.88), (R * 1.14, H), (R * 0.92, H), (R * 0.88, H * 0.8), (0, H * 0.78)], 10)
        return
    for k in range(5):
        a = 360 * (k + 0.5 * bruit('pa', cle, k)) / 5
        q = p.place(0, 0, 0, ry=a).place(R * 0.75, 0.02, 0, rz=-22 - 40 * bruit('pb', cle, k))
        haut = H * (0.55 + 0.45 * bruit('pc', cle, k))
        q.nappe(lambda s, t: (0.22 * R * t - R * (1 - math.cos(1.0 * (s - 0.5))), haut * t * (1 - 0.25 * abs(2 * s - 1) * bruit(cle, k)), -R * math.sin(1.0 * (s - 0.5))), 4, 2, R, haut)
        q.nappe(lambda s, t: (0.22 * R * t - R * (1 - math.cos(1.0 * (s - 0.5))) - 0.03, haut * t * (1 - 0.25 * abs(2 * s - 1) * bruit(cle, k)), R * math.sin(1.0 * (s - 0.5))), 4, 2, R, haut)


def fleurir(o, r, cle, H, large, fleurs, incline=(0, 0), gros=1.0):
    """Un pêcher revenu à l'état sauvage : le tronc tordu, trois maîtresses branches, ses fleurs roses hors saison et peu de feuilles."""
    e = r.avec(mat='ecorce', teinte='brun', usure=0.4, mousse=0.6, ton=0.3)
    tete = V((incline[0], H * 0.42, incline[1]))
    e.tube([(0, -0.05, 0), (0.12 * H * (bruit(cle, 1) - 0.5) + 0.4 * tete.x, H * 0.16, 0.1 * H * (bruit(cle, 2) - 0.5)), (0.8 * tete.x + 0.08 * H * (bruit(cle, 3) - 0.5), H * 0.3, 0.8 * tete.z), tete], [0.034 * H, 0.03 * H, 0.026 * H, 0.022 * H], 7)
    for k in range(5):
        a = TAU * k / 5 + bruit(cle, k, 'r')
        e.tube([(0, 0.05 * H, 0), (0.09 * H * math.cos(a), 0.022 * H, 0.09 * H * math.sin(a)), (0.24 * H * math.cos(a + 0.3), -0.02, 0.24 * H * math.sin(a + 0.3))], [0.024 * H, 0.014 * H, 0.005 * H], 5)
    bouts = []
    for k in range(7):
        a, l = 2.4 * k + bruit(cle, k, 'a'), large * (0.55 + 0.45 * bruit(cle, k, 'l'))
        q = tete + V((l * math.cos(a), H * (0.16 + 0.42 * bruit(cle, k, 'h')), l * math.sin(a)))
        m = (tete + q) / 2 + V((0, 0.05 * H * (1 if k % 2 else -0.6), 0))
        e.tube([tete, m, q], [0.016 * H, 0.009 * H, 0.003 * H], 5)
        for j in range(3):
            s = q + V((0.3 * large * (bruit(cle, k, j, 'x') - 0.5), 0.1 * H * bruit(cle, k, j, 'y'), 0.3 * large * (bruit(cle, k, j, 'z') - 0.5)))
            e.tube([m + (q - m) * 0.4 * j, s], [0.005 * H, 0.0015 * H], 3)
            bouts += [(m + (q - m) * 0.4 * j, s)]
    f = r.avec(mat='feuille', teinte='chair', mousse=0.1)
    for k in range(fleurs):
        a, b = bouts[k % len(bouts)]
        p = a + (b - a) * bruit(cle, k, 't') + V([0.16 * large * (bruit(cle, k, x) - 0.5) for x in 'uvw'])
        dire = V([bruit(cle, k, x) - 0.5 for x in 'abc']) + V((0, 0.2, 0))
        vert = k % 6 == 0
        t = gros * (0.11 + 0.09 * bruit(cle, k, 'g')) * (0.7 + 0.08 * H)
        f.avec(teinte='vert' if vert else 'chair', ton=0.3 if vert else 0.62 + 0.3 * bruit(cle, k, 'n')).feuille(p, dire, t, t * (1.7 if vert else 1.05), pli=0.45, souple=0.5)
    return bouts


def petales(r, cle, R, n):
    f = r.avec(mat='feuille', teinte='chair', mousse=0.2)
    for k in range(n):
        a, q = TAU * bruit(cle, k, 'pa'), R * bruit(cle, k, 'pq') ** 0.6
        f.avec(ton=0.5 + 0.3 * bruit(cle, k)).feuille((q * math.cos(a), 0.065, q * math.sin(a)), (math.cos(5 * a), 0.05, math.sin(5 * a)), 0.07, 0.08, pli=0.1, souple=0.0)


def pecher(nom, d):
    """Un pêcher du marché, 4 à 5 m, au milieu des quartiers de son pot ; ses pétales par terre."""
    o = Objet(nom, d)
    r = Rep(o)
    H = 4.2 + 1.0 * bruit(nom)
    jardiniere(r, 0.42, 0.5, nom, True)
    r.avec(mat='vase', teinte='terre', ton=0.3).tour([(0.62, -0.02), (0.4, 0.1), (0.1, 0.16), (0, 0.17)], 9)
    fleurir(o, r, nom, H, 1.7, 420, (0.5 * (bruit(nom, 'i') - 0.3), 0.3 * (bruit(nom, 'j') - 0.5)))
    petales(r, nom, 2.1, 46)
    return o


def geant(d):
    """Le banian qu'on vendait en pot, quarante ans après : 13 m, un tronc de racines soudées, sa jardinière de granit éclatée en quatre."""
    o = Objet('banian-geant', d)
    e = Rep(o, mat='ecorce', teinte='brut', usure=0.5, mousse=0.6, ton=0.4)
    e.avec(ton=0.26).tube([(0.1 * math.sin(k), 0.9 * k - 0.05, 0.1 * math.cos(1.7 * k)) for k in range(7)], [0.95, 0.75, 0.66, 0.62, 0.66, 0.74, 0.6], 9)
    for k in range(13):                                      # les racines devenues tronc
        a = TAU * k / 13 + 0.3 * bruit('ga', k)
        pts = []
        for j in range(9):
            t = j / 8
            b, q = a + (0.8 if k % 2 else -0.5) * t, 1.05 - 0.42 * math.sin(PI * min(1, t * 1.1)) + 0.16 * bruit('gb', k, j)
            pts.append((q * math.cos(b), 5.6 * t - 0.05, q * math.sin(b)))
        g = 0.13 + 0.12 * bruit('gg', k)
        e.avec(ton=0.34 + 0.22 * bruit('gc', k)).tube(pts, [g * 1.5, g * 1.1, g * 0.9, g * 0.8, g * 0.85, g, g, g * 1.1, g * 0.8], 6)
    for k in range(11):                                      # les racines plates, qui ont soulevé la rue ; on les enjambe
        a, l, tour = TAU * k / 11 + 0.4 * bruit('gs', k), 2.6 + 3.2 * bruit('gl', k), 0.9 * (bruit('gt', k) - 0.5)
        P = lambda q, y, t: (q * math.cos(a + tour * t), y, q * math.sin(a + tour * t))
        e.avec(ton=0.36 + 0.18 * bruit('gd', k)).tube([P(0.9, 0.55, 0), P(1.25, 0.2, 0.15), P(1.2 + 0.35 * l, 0.02, 0.5), P(1.2 + 0.7 * l, -0.01, 0.8), P(1.2 + l, -0.09, 1)], [0.24, 0.17, 0.075, 0.055, 0.03], 6)
    for k in range(4):                                       # la jardinière
        q = e.avec(mat='dalle', teinte='brut', usure=0.5, mousse=0.7, ton=0.46).place(0, 0, 0, ry=90 * k + 20)
        q.place(0, 0, 1.45 + 0.25 * bruit('gj', k), rx=16 + 22 * bruit('gk', k), rz=8 * (bruit('gm', k) - 0.5)).bloc(-0.8, 0.8, 0, 0.62, -0.09, 0.09, 0.03)
    boules = []
    for k in range(11):
        a, l, h = TAU * k / 11 + 0.4 * bruit('gr', k), 3.4 + 2.6 * bruit('gu', k), 7.6 + 2.4 * (k % 2) + 1.2 * bruit('gv', k)
        P = [V((0.5 * math.cos(a), 5.0, 0.5 * math.sin(a))), V((0.45 * l * math.cos(a), 6.2 + 0.25 * (h - 6), 0.45 * l * math.sin(a))), V((l * math.cos(a + 0.2), h, l * math.sin(a + 0.2)))]
        e.tube(P, [0.38, 0.22, 0.07], 7)
        boules.append((P[2] + V((0, 0.4, 0)), (1.9 + 0.7 * bruit('gw', k), 0.95 + 0.4 * bruit('gx', k), 1.9 + 0.7 * bruit('gy', k))))
        for j in range(3):                                   # les racines aériennes, qui pendent au-dessus des têtes
            s = P[1] + (P[2] - P[1]) * (0.1 + 0.4 * j)
            y = 2.7 + 2.2 * bruit('gz', k, j)
            e.avec(ton=0.45).tube([s, (s.x + 0.1, (s.y + y) / 2, s.z), (s.x - 0.05, y, s.z + 0.08)], [0.06, 0.035, 0.012], 4)
    boules.append((V((0, 11.4, 0)), (2.8, 1.4, 2.7)))
    m, f = e.avec(mat='feuille', teinte='vert', usure=0.4, ton=0.05), e.avec(mat='feuille', teinte='vert')
    for k, (c, R) in enumerate(boules):
        masse(m.avec(ton=0.16), c, [0.42 * x for x in R], ('gn', k), 8, 4)
    for k in range(4600):
        c, R = boules[k % len(boules)]
        a, v = TAU * bruit('go', k), 2 * bruit('gp', k) - 1
        w = math.sqrt(1 - v * v)
        n = V((w * math.cos(a), v, w * math.sin(a)))
        t = 0.42 + 0.34 * bruit('gq', k)
        f.avec(ton=0.2 + 0.26 * max(0, v) + 0.12 * bruit('gA', k)).feuille(c + V((n.x * R[0], n.y * R[1], n.z * R[2])) * (0.35 + 0.72 * bruit('gB', k) ** 0.6), n + V((0, -0.35, 0)), t * 0.66, t, souple=0.6)
    return o


def camion_jardin(d):
    """Le camion des pépiniéristes livrait ses pots : trois arbres ont traversé le plateau. Se pose sur `camion`, l'avant en +x."""
    o = Objet('camion-jardin', d)
    r = Rep(o)
    for k, (x, z, H) in enumerate(((-2.2, 0.3, 4.4), (-1.0, -0.4, 5.0), (-0.3, 0.5, 3.6))):
        q = r.place(x, 0.95, z, ry=130 * k)
        fleurir(o, q, ('cj', k), H, 1.5, 260, (0.3 * (k - 1), 0.2))
        jardiniere(q, 0.36, 0.42, ('cj', k), True)
    e = r.avec(mat='ecorce', teinte='brut', ton=0.38, mousse=0.6)
    for k in range(9):                                       # leurs racines ont coulé par les ridelles et pris les roues
        s, x = (1 if k % 2 else -1), -2.7 + 0.32 * k
        e.tube([(x, 1.1, 0.7 * s), (x + 0.1, 1.05, 1.2 * s), (x + 0.2 * (bruit('cr', k) - 0.5), 0.5, 1.28 * s), (x + 0.3, 0.02, 1.45 * s), (x + 0.6 * (bruit('cs', k) - 0.3), -0.04, 2.1 * s)], [0.07, 0.065, 0.055, 0.05, 0.02], 5)
    for k in range(5):
        jardiniere(r.place(-3.4 - 0.7 * bruit('ct', k), 0, 1.6 * (bruit('cu', k) - 0.5), ry=70 * k, rz=80 * (k % 2)), 0.2, 0.28, ('cp', k), k % 2 == 0)
    petales(r, 'cj', 3.0, 60)
    return o


def etal_fleurs(nom, d):
    """Un étal du marché, 3 m : trois gradins de bambou affaissés, douze pots en rang, chacun fendu par ce qui y a poussé."""
    o = Objet(nom, d)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.5, mousse=0.5, ton=0.4)
    creux = lambda x: 0.22 * max(0, 1 - ((x - 0.4) / 1.1) ** 2)
    for j in range(3):
        y, z = 1.05 - 0.36 * j, -0.4 + 0.4 * j
        for q in range(4):
            b.tube([(-1.5 + 0.5 * k, y - creux(-1.5 + 0.5 * k), z - 0.15 + 0.1 * q) for k in range(7)], 0.026, 5)
        for x in (-1.45, 0.0, 1.45):
            b.tube([(x, -0.03, z + 0.05), (x + 0.03, y - creux(x), z)], 0.032, 5)
    f = b.avec(mat='feuille', teinte='vert')
    for k in range(12):
        j, x = k % 3, -1.3 + 0.86 * (k // 3) + 0.16 * bruit(nom, k)
        y, z = 1.07 - 0.36 * j - creux(x), -0.4 + 0.4 * j
        r = b.place(x, y, z, rz=16 * (bruit(nom, k, 'z') - 0.5), ry=90 * k)
        jardiniere(r, 0.15, 0.2, (nom, k), bruit(nom, k, 'e') > 0.5)
        h = 0.5 + 0.9 * bruit(nom, k, 'h')
        b.avec(teinte='brun', ton=0.3).tube([(x, y, z), (x + 0.08, y + h * 0.5, z + 0.04), (x + 0.2 * (bruit(k) - 0.5), y + h, z + 0.1)], [0.025, 0.017, 0.006], 4)
        for i in range(16):
            p = V((x, y + h * (0.45 + 0.6 * bruit(nom, k, i)), z)) + V([0.4 * (bruit(nom, k, i, q) - 0.5) for q in 'xyz'])
            fleur = k % 3 == 0 and i % 2
            f.avec(teinte='chair' if fleur else 'vert', ton=0.7 if fleur else 0.26 + 0.2 * bruit(k, i)).feuille(p, (bruit(k, i, 'a') - 0.5, 0.2, bruit(k, i, 'b') - 0.5), 0.12, 0.13 if fleur else 0.24)
        b.tube([(x, y, z), (x + 0.05, y * 0.5, z + 0.35), (x + 0.1, -0.03, z + 0.5 + 0.4 * bruit(nom, k, 'r'))], [0.02, 0.016, 0.006], 3)
    t = b.avec(mat='toile', teinte='jade', usure=0.75, ton=0.36)      # le vélum, tombé d'un côté
    for x in (-1.5, 1.5):
        b.tube([(x, 0, -0.62), (x, 2.3 if x < 0 else 1.5, -0.66)], 0.03, 5)
    t.nappe(lambda s, u: (-1.5 + 3 * s, 2.3 - 0.8 * s - 0.55 * u - 0.25 * math.sin(PI * s) * u + 0.05 * math.sin(9 * s), -0.66 + 1.2 * u * (1 - 0.5 * s)), 8, 4, 3, 1.4)
    t.nappe(lambda s, u: (1.5 - 3 * s, 2.29 - 0.8 * (1 - s) - 0.55 * u - 0.25 * math.sin(PI * s) * u + 0.05 * math.sin(9 * (1 - s)), -0.66 + 1.2 * u * (0.5 + 0.5 * s)), 8, 4, 3, 1.4)
    return o


def cortege(d):
    """D'ici partait le dragon : le râtelier de ses perches, renversé, neuf encoches vides ; un tambour crevé ; un pan de toile verte."""
    o = Objet('cortege', d)
    b = Rep(o, mat='bois', teinte='laque', usure=0.65, mousse=0.45, ton=0.42)
    r = b.place(-0.3, 0.1, 0, rx=-80, ry=8)
    r.boite(-1.7, 1.7, 0.95, 1.07, -0.05, 0.05, 'frgdhb'); r.boite(-1.7, 1.7, 0.2, 0.3, -0.05, 0.05, 'frgdhb')
    for s in (-1, 1):
        r.boite(s * 1.7 - 0.06, s * 1.7 + 0.06, 0, 1.2, -0.06, 0.06, 'frgdhb')
    for k in range(9):
        for s in (-1, 1):
            r.boite(-1.45 + 0.36 * k + 0.07 * s - 0.02, -1.45 + 0.36 * k + 0.07 * s + 0.02, 1.07, 1.2, -0.04, 0.04, 'frgdh')
    t = b.place(1.7, 0.42, 0.9, rz=90, ry=30)
    t.tour([(0.38, -0.35), (0.46, -0.15), (0.47, 0.0), (0.46, 0.15), (0.38, 0.35)], 14)
    t.avec(mat='toile', teinte='ivoire', usure=0.6, ton=0.5).tour([(0.38, 0.35), (0.2, 0.3), (0.12, 0.2)], 14)
    b.avec(mat='toile', teinte='jade', usure=0.7, ton=0.4).nappe(lambda s, u: (-1.6 + 2.0 * s, 0.05 + 0.13 * onde(4 * s, 4 * u, 'to') * math.sin(PI * s) * math.sin(PI * u), 1.7 - 1.0 * u + 0.15 * math.sin(4 * s)), 9, 6, 2, 1)
    for k in range(4):                                       # les perches qu'on n'a pas eu le temps de lever
        b.avec(mat='ecorce', teinte='bambou', ton=0.45).tube([(-1.8 + 0.3 * k, 0.05, -1.2 + 0.2 * k), (1.0 + 0.4 * k, 0.06 + 0.04 * k, -0.8 - 0.25 * k)], 0.022, 5)
    return o


# --- Les ruines ----------------------------------------------------------------------------------------------------------------------
def facade_couchee(d):
    """Une façade tombée d'un bloc dans la rue, 6 × 5,4 m, face contre terre : trois plaques, les fenêtres ouvertes vers le ciel, des fougères dedans. Le pied du mur à z = -2,7."""
    o = Objet('facade-couchee', d)
    r = Rep(o, mat='enduit', teinte='ocre', usure=0.7, mousse=0.65, ton=0.42)
    f = r.avec(mat='feuille', teinte='vert')
    for k, (u0, u1, y, rx, ry, rz) in enumerate(((-3.0, -1.0, 0.42, 94, 3, 3), (-0.95, 1.05, 0.6, 96, -2, -2), (1.1, 3.0, 0.36, 93, 4, -4))):
        L, m = u1 - u0, (u0 + u1) / 2
        def etat(u, y, k=k):
            if onde(1.1 * u + 9, 0.9 * y, ('fc', k)) > 0.8 or abs(u) > L / 2 - 0.12 * bruit(k, round(5 * y)):
                return 2
            e = y % 2.7
            return 0 if abs(u) < 0.5 and 0.6 < e < 1.75 + 0.42 * math.sqrt(max(0, 1 - (u / 0.55) ** 2)) else 1
        q = r.place(m, y, -2.7, ry=ry, rz=rz, rx=rx)
        q.mur(L, 5.4, 0.32, etat, dos={'mat': 'enduit', 'teinte': 'peinture', 'usure': 0.8}, u0=-L / 2, y0=0.0, cu=0.25, cy=0.27)
        for i in range(24):
            a, e = 6.28 * bruit('ff', k, i), 1.15 + 2.7 * (i % 2)
            f.avec(ton=0.24 + 0.24 * bruit(k, i)).feuille((m + 0.8 * (bruit(k, i, 'x') - 0.5), 0.1, -2.7 + e + 0.9 * (bruit(k, i, 'z') - 0.5)), (0.7 * math.cos(a), 1, 0.7 * math.sin(a)), 0.16, 0.75 + 0.45 * bruit(k, i, 'l'))
    for k in range(46):                                      # ses miettes, tout autour
        a = TAU * bruit('fg', k)
        x, z = (2.9 + 0.4 * bruit('fh', k)) * math.cos(a), (2.7 + 0.4 * bruit('fi', k)) * math.sin(a)
        eclat(r.place(x, 0.06, z, ry=360 * bruit('fj', k), rz=30 * (bruit('fk', k) - 0.5)), 0.2 + 0.5 * bruit('fl', k) ** 2, 0.18, 0.28, ('fm', k), 'brique' if k % 3 else 'enduit')
    for k in range(60):                                      # ce qui la soulève du côté du mur, et bouche le jour dessous
        x, z = 5.8 * (bruit('fq', k) - 0.5), -2.75 + 5.3 * bruit('fr', k) ** 2.2
        eclat(r.place(x, 0.1 + 0.12 * bruit('fs', k), z, ry=360 * bruit('ft', k), rz=40 * (bruit('fu', k) - 0.5)), 0.7, 0.34, 0.5, ('fv', k), 'brique' if k % 4 else 'enduit')
    for k in range(5):                                       # la corniche, en tronçons
        r.avec(teinte='ivoire', ton=0.55).place(-2.4 + 1.2 * k, 0.12, 2.75 + 0.2 * bruit('fn', k), ry=24 * (bruit('fo', k) - 0.5), rx=30 * bruit('fp', k)).bloc(-0.5, 0.5, -0.12, 0.14, -0.16, 0.16, 0.03)
    return o


def souche(nom, d):
    """La rangée d'arbres du marché allait jusqu'au temple : ici, les vivants les ont coupés ras pour voir venir."""
    o = Objet(nom, d)
    e = Rep(o, mat='ecorce', teinte='brun', usure=0.4, mousse=0.6, ton=0.32)
    e.tour([(0.3, -0.03), (0.21, 0.1), (0.19, 0.24)], 9)
    e.avec(mat='bois', teinte='sciage', ton=0.6, mousse=0.1).tour([(0.19, 0.24), (0.1, 0.26), (0, 0.25)], 9)
    for k in range(5):
        a = TAU * k / 5 + bruit(nom, k)
        e.tube([(0.2 * math.cos(a), 0.09, 0.2 * math.sin(a)), (0.5 * math.cos(a), 0.03, 0.5 * math.sin(a)), (0.95 * math.cos(a + 0.3), -0.03, 0.95 * math.sin(a + 0.3))], [0.07, 0.045, 0.015], 5)
    for k in range(5):
        a = TAU * k / 5
        e.avec(mat='feuille', teinte='herbe', ton=0.4).feuille((0.2 * math.cos(a), 0.12, 0.2 * math.sin(a)), (math.cos(a), 1.2, math.sin(a)), 0.07, 0.22)
    return o


def briques_triees(d):
    """La récolte du village : des briques nettoyées, empilées, un panier à demi plein, laissés cette nuit."""
    o = Objet('briques-triees', d)
    b = Rep(o, mat='brique', teinte='brut', usure=0.4, mousse=0.1, ton=0.5)
    for y in range(7):
        for i in range(5):
            for k in range(3):
                if y < 6 or bruit('bt', i, k) > 0.5:
                    b.place(-0.55 + 0.27 * i, 0.075 * y, -0.27 + 0.26 * k, ry=(90 if y % 2 else 0) + 5 * (bruit(y, i, k) - 0.5), ton=0.4 + 0.2 * bruit(k, i, y)).boite(-0.12, 0.12, 0, 0.07, -0.06, 0.06, 'frgdh')
    v = b.avec(mat='vannerie', teinte='bambou', ton=0.45).place(1.1, 0, 0.3)
    v.tour([(0.22, 0), (0.32, 0.3), (0.33, 0.34), (0.3, 0.34), (0.2, 0.06), (0, 0.06)], 12)
    for k in range(6):
        b.place(1.1 + 0.2 * (bruit(k) - 0.5), 0.1 + 0.05 * k, 0.3 + 0.2 * (bruit(k, 1) - 0.5), ry=60 * k, rz=20).boite(-0.12, 0.12, 0, 0.07, -0.06, 0.06, 'frgdhb')
    return o


def pots_vides(d):
    """Des pots gigognes au bord du quai : c'est ici que les fleurs débarquaient."""
    o = Objet('pots-vides', d)
    r = Rep(o)
    for k, (x, z, n) in enumerate(((0, 0, 4), (0.55, 0.15, 3), (0.2, 0.6, 2), (-0.5, 0.4, 1))):
        for j in range(n):
            jardiniere(r.place(x, 0.13 * j, z, ry=40 * j, rz=3 * (bruit(k, j) - 0.5)), 0.22, 0.3, ('pv', k))
    jardiniere(r.place(0.9, 0.2, 0.8, rz=88, ry=30), 0.22, 0.3, 'pvc')
    return o


# --- L'autre rive : les pépinières d'où venaient les fleurs ----------------------------------------------------------------------------
def pepiniere(nom, sorte, d):
    """24 m de rive : trois terrasses de pierre qui montent de l'eau (en z = 0) vers le fond, leurs pêchers en rang devenus forêt. sorte : 'bois', 'serre' (de bambou, couchée), 'maison' (mangée par un arbre), 'escalier'."""
    o = Objet(nom, d)
    p = Rep(o, mat='dalle', teinte='brut', usure=0.6, mousse=0.7, ton=0.34)
    T = ((0.0, -1.4, 0.7), (-6.5, 0.6, 2.0), (-13.0, 1.9, 3.5))                       # chaque mur : où il est, son pied, sa crête
    esc = sorte == 'escalier'
    for j, (z, y0, y1) in enumerate(T):
        def etat(u, y, j=j, y1=y1):
            if esc and abs(u) < 2.2:
                return 0
            return 2 if y > y1 - 0.9 * max(0, onde(0.35 * u + 20, j, nom) - 0.45) * 2 else 1
        p.place(0, 0, z).mur(24, y1 - y0, 0.4, etat, tranche=('dalle', 'brut'), u0=-12, y0=y0, cu=0.6, cy=(y1 - y0) / max(2, round((y1 - y0) / 0.35)))
        q = p.avec(mat='mousse', teinte='herbe', mousse=0.85, ton=0.24)
        q.nappe(lambda s, t: (24 * (s - 0.5), y1 - 0.12 + 0.35 * onde(6 * s, 2 * t, (nom, j)) * math.sin(PI * t), z - 0.3 - 6.6 * t), 12, 4, 24, 6.6)
    if esc:                                                  # l'escalier d'eau, en face du quai du temple
        for k in range(17):
            p.avec(ton=0.42).boite(-2.2, 2.2, -0.9 + 0.26 * k - 0.4, -0.9 + 0.26 * k, -0.78 * (k + 1), -0.78 * k + 0.05, 'fh', pas=1.6)
        for s in (-1, 1):
            p.avec(ton=0.46).bloc(s * 2.6 - 0.3, s * 2.6 + 0.3, -1.4, 1.5, -0.5, 0.5, 0.04)
            p.avec(ton=0.46).bloc(s * 2.6 - 0.2, s * 2.6 + 0.2, 1.5, 1.9, -0.2, 0.2, 0.04)
    f, e = p.avec(mat='feuille', teinte='vert'), p.avec(mat='ecorce', teinte='brun', ton=0.28)
    libre = lambda x, z: not (esc and abs(x) < 3.4) and not (sorte == 'maison' and abs(x + 2) < 5.4 and z < -6 and z > -13)
    for j, (z, _, y1) in enumerate(T):                       # les pêchers en rang, un tous les 3,4 m ; un sur trois a disparu
        for k in range(7):
            x, zz = -10.4 + 3.45 * k + 0.6 * bruit(nom, j, k), z - 1.7 - 1.6 * bruit(nom, j, k, 'z')
            if bruit(nom, j, k, 'm') < 0.34 or onde(0.22 * x + 30, j, (nom, 'cl')) < 0.42 or not libre(x, zz):
                continue
            fleurir(o, p.place(x, y1 - 0.1, zz, ry=360 * bruit(j, k)), (nom, j, k), 3.4 + 2.4 * bruit(nom, j, k, 'h'), 2.0, 90, gros=1.5)
    for k in range(9):                                       # la forêt venue après, plus haute vers le fond
        x, zz = -11 + 2.75 * k + bruit(nom, k, 'ax'), -15.5 - 4 * bruit(nom, k, 'az')
        H = 2.5 + 13 * onde(0.3 * x + 40, 1, nom) ** 2 + 3 * bruit(nom, k, 'ah')
        if esc and abs(x) < 3:
            H = 4.5
        e.tube([(x, 3, zz), (x + 0.6 * (bruit(k, nom) - 0.5), 3 + H * 0.5, zz), (x, 3 + H * 0.85, zz)], [0.3, 0.2, 0.08], 5)
        for g in range(5):
            c = V((x + 2.6 * (bruit(nom, k, g, 'x') - 0.5), 3 + H * (0.5 + 0.5 * bruit(nom, k, g, 'y')), zz + 2.2 * (bruit(nom, k, g, 'z') - 0.5)))
            R = (1.5 + 0.8 * bruit(k, g), 0.8 + 0.5 * bruit(k, g, 'v'), 1.4)
            masse(f.avec(ton=0.12), c, [0.5 * x for x in R], (nom, k, g), 7, 4)
            for i in range(18):
                a, v = TAU * bruit(nom, k, g, i), 2 * bruit(nom, k, g, i, 'v') - 1
                w = math.sqrt(1 - v * v)
                n = V((w * math.cos(a), v, w * math.sin(a)))
                f.avec(ton=0.16 + 0.26 * max(0, v)).feuille(c + V((n.x * R[0], n.y * R[1], n.z * R[2])) * 0.9, n + V((0, -0.3, 0)), 0.7, 1.0)
    for k in range(40):                                      # ce qui retombe des murs et trempe dans l'eau
        x, j = 23 * (bruit(nom, k, 'lx') - 0.5), k % 3
        if not libre(x, -99 if j else 0):
            continue
        for i in range(4):
            f.avec(ton=0.18 + 0.2 * bruit(k, i)).feuille((x + 0.6 * (bruit(k, i, 'x') - 0.5), T[j][2] - 0.1 - 0.4 * i, T[j][0] + 0.1), (bruit(k, i) - 0.5, -0.9, 0.5), 0.35, 0.6)
    if sorte == 'serre':                                     # les arceaux d'une serre, couchés vers l'est par le souffle
        for k in range(9):
            x = 2.6 + 0.95 * k
            h, s = 2.8 * (1 - 0.07 * k), 0.9 + 0.12 * k
            e.avec(teinte='bambou', ton=0.42).tube([(x + s * math.sin(PI * t / 8), 1.9 + h * math.sin(PI * t / 8), -7.4 - 4.6 * t / 8) for t in range(9)], 0.06, 4)
        for y in (0.35, 0.7, 1.0):
            e.avec(teinte='bambou', ton=0.42).tube([(2.6 + 0.8 * y, 1.9 + 2.8 * y, -9.7 - 0.9 * (1 - y)), (10.8 + 1.4 * y, 1.9 + 1.4 * y, -9.7 - 0.9 * (1 - y))], 0.05, 4)
    if sorte == 'maison':                                    # la maison du pépiniériste, une seule : le toit crevé par un arbre
        m = p.avec(mat='enduit', teinte='peinture', ton=0.46, usure=0.7).place(-2, 1.9, -9.6)
        def etat(u, y):
            return 0 if (abs(u) < 0.6 and y < 2.2) or (abs(abs(u) - 2.9) < 0.5 and 0.9 < y < 2.1) else 2 if y > 2.6 and u > 1.5 + 0.8 * bruit(round(3 * u)) else 1
        m.place(0, 0, 2.6).mur(9, 3.4, 0.3, etat, dos={'mat': 'brique', 'teinte': 'ciment'}, u0=-4.5, cu=0.25, cy=0.25)
        m.avec(mat='bois', teinte='charbon', ton=0.04).boite(-4.4, 4.4, 0, 3, 1.4, 1.5, 'f', pas=4)
        for s in (-1, 1):
            m.place(s * 4.5, 0, 0, ry=90 * s).mur(5.2, 5.2, 0.3, lambda u, y, s=s: 1 if y < 3.4 + 1.9 * (1 - abs(u) / 2.6) - (1.6 if s > 0 else 0) else 2, u0=-2.6, cu=0.4, cy=0.4)
        t = m.avec(mat='tuile', teinte='jade', ton=0.36)
        for a, b in ((-4.9, -1.2), (-1.2, 0.8)):
            chute = 0.0 if a < -2 else 0.7
            t.nappe(lambda s, v: (a + (b - a) * s, 3.3 - chute * s + (1.95 - chute * s) * v, 3.1 * (1 - v)), 6, 5, b - a, 3.6)
        q = m.place(2.0, -0.2, 0.2)
        e2 = q.avec(mat='ecorce', teinte='brun', ton=0.28)
        e2.tube([(0, 0, 0), (0.3, 3, 0.3), (-0.2, 6.5, 0.2), (0, 8.5, 0)], [0.5, 0.4, 0.28, 0.1], 7)
        for g in range(8):
            a, c = 2.4 * g, None
            c = V((2.0 * math.cos(a), 6.4 + 3.0 * bruit(nom, g, 'my'), 1.8 * math.sin(a)))
            e2.tube([(-0.1, 5, 0.2), c], [0.16, 0.05], 5)
            masse(q.avec(mat='feuille', teinte='vert', ton=0.05), c, (1.3, 0.8, 1.2), (nom, 'mm', g), 7, 4)
            for i in range(50):
                n = V([2 * bruit(nom, g, i, x) - 1 for x in 'uvw'])
                q.avec(mat='feuille', teinte='vert', ton=0.18 + 0.26 * max(0, n.y)).feuille(c + V((n.x * 1.7, n.y * 1.0, n.z * 1.6)), n + V((0, -0.2, 0)), 0.5, 0.75)
    return o


OBJETS = {'egout': egout, 'pecher-a': lambda d: pecher('pecher-a', d), 'pecher-b': lambda d: pecher('pecher-b', d), 'pecher-c': lambda d: pecher('pecher-c', d), 'banian-geant': geant, 'camion-jardin': camion_jardin,
          'etal-fleurs-a': lambda d: etal_fleurs('etal-fleurs-a', d), 'etal-fleurs-b': lambda d: etal_fleurs('etal-fleurs-b', d), 'cortege': cortege, 'facade-couchee': facade_couchee, 'souche-a': lambda d: souche('souche-a', d), 'souche-b': lambda d: souche('souche-b', d),
          'briques-triees': briques_triees, 'pots-vides': pots_vides, 'empreinte-a': lambda d: empreinte('empreinte-a', d), 'empreinte-b': lambda d: empreinte('empreinte-b', d)}
