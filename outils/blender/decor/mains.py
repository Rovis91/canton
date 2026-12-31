# Les mains du sonneur autour de chaque arme, et ce qu'elles seules tiennent (la mailloche, la grenade, le cocktail) : gants de travail en coton tricoté, manches d'une veste de toile bleue. Même repère que armes.py.
#
# Un doigt suit le tour de ce qu'il serre : `tour` donne un point à l'angle voulu autour d'une coupe du bois (0 = son bord A, 90 = le côté
# droit, 180 = son bord B). Les os du dos de la main sont des tubes gras qui se recouvrent : de près, un gant.
import math
from armes import AXE_S, CROSSE_C, CROSSE_R, DEVANT_C, FUT_R, POIGNEE_A, coupe_a, serrer as resserrer
from kit import NEUF, Objet, Rep, V, bruit

GANT, BORD, MANCHE = dict(mat='coton', teinte='coton-ecru', ton=0.5), dict(mat='coton', teinte='coton-ecru', ton=0.36), dict(mat='coton', teinte='indigo', ton=0.22)
TOUR_S = [((-0.4600, 0.0000), (-0.4600, AXE_S + 0.026), 0.0250), ((-0.3000, 0.0000), (-0.3000, AXE_S + 0.026), 0.0262)]      # la prise de la sulfateuse et ses anneaux, au-dessus
CROSSE_P = [((-0.0212, -0.003), (0.0310, 0.0010), 0.0135), ((-0.0172, -0.020), (0.0262, -0.0095), 0.0146), ((-0.0125, -0.058), (0.0290, -0.055), 0.0150), ((-0.0090, -0.0820), (0.0368, -0.0785), 0.0150)]
FUT_A = [((-0.4180, 0.0225), (-0.4180, 0.1040), 0.0205), ((-0.2650, 0.0205), (-0.2650, 0.1050), 0.0218)]


def coupe_vers(coupes, valeur, axe):
    """La coupe dont le milieu est à cette valeur : axe 1 = hauteur (une poignée), axe 0 = profondeur (un fût, une crosse)."""
    m = lambda c: (c[0][axe] + c[1][axe]) / 2
    for i in range(len(coupes) - 1):
        a, b = m(coupes[i]), m(coupes[i + 1])
        if min(a, b) <= valeur <= max(a, b):
            return coupe_a(coupes, i + (valeur - a) / (b - a))
    return min(coupes, key=lambda c: abs(m(c) - valeur))


def tour(coupe, angle, dehors):
    (za, ya), (zb, yb), h = coupe
    c, d = V((0, (ya + yb) / 2, (za + zb) / 2)), V((0, ya - yb, za - zb)) / 2
    a = math.radians(angle)
    return c + d * (1 + dehors / d.length) * math.cos(a) + V((1, 0, 0)) * (h + dehors) * math.sin(a)


def lisser(pts, rs, k=3):
    """Courbe douce par tous les points (Catmull-Rom), k pas entre deux ; les rayons suivent."""
    P = [V(p) for p in pts]
    P = [P[0] * 2 - P[1], *P, P[-1] * 2 - P[-2]]
    s, q = [], []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(k):
            t = j / k
            s.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) / 2)
            q.append(rs[i - 1] + (rs[i] - rs[i - 1]) * t)
    return s + [P[-2]], q + [rs[-1]]


def doigt(r, pts, ray=0.0092):
    """De la racine au bout : les jointures un peu plus grosses, le bout rond."""
    P, R = lisser(pts, [ray * (1.08 if i % 2 == 0 else 1.0) for i in range(len(pts))])
    d = (P[-1] - P[-2]).normalized()
    r.avec(**GANT).tube(P + [P[-1] + d * ray * 0.55, P[-1] + d * ray * 0.9], R + [ray * 0.80, ray * 0.36], 9, bouts=True)


def main(r, doigts, pouce, poignet, coude, paume):
    """doigts : lignes de la racine au bout ; paume : le point où passent les os du dos de la main ; coude : là où s'en va la manche."""
    W, E = V(poignet), V(coude)
    axe = (E - W).normalized()
    g = r.avec(**GANT)
    for i, d in enumerate(doigts):
        doigt(r, d)
        a, ecart = V(d[0]), (V(d[0]) - sum((V(q[0]) for q in doigts), V((0, 0, 0))) / len(doigts))
        dos = V(paume) + ecart * 0.85
        # Le bout d'avant hors de la courbe : si près du suivant, elle y revenait sur ses pas, et l'os sortait plat comme un fil.
        P, R = lisser([a, dos, W + ecart * 0.45, W + ecart * 0.3 + axe * 0.02], [0.0102, 0.0128, 0.0150, 0.0150])
        g.tube([a + (a - dos) * 0.10] + P, [0.0070] + R, 9, bouts=True)
    P, R = lisser([W + axe * 0.01, *pouce], [0.0165, 0.0145, 0.0125, 0.0104, 0.0092][:len(pouce) + 1])
    d = (P[-1] - P[-2]).normalized()
    g.tube(P + [P[-1] + d * 0.005, P[-1] + d * 0.0082], R + [0.0075, 0.0034], 9, bouts=True)
    # Le poignet tricoté, à côtes, puis la manche : ses plis se tassent près du poignet, elle s'élargit vers le coude.
    n = 9
    r.avec(**BORD).tube([W + axe * (0.006 + 0.0052 * i) for i in range(n)], [0.0215] + [0.0262 + (0.0012 if i % 2 else 0) for i in range(n - 2)] + [0.0240], 14, bouts=True)
    L = (E - W).length
    tombe = V((0, -1, 0)) - axe * V((0, -1, 0)).dot(axe)
    P, R = [], []
    for i in range(13):
        t = i / 12
        pli = 0.0035 * (1 if i % 2 else -1) * (1 - 0.6 * t) + 0.003 * (bruit('manche', *poignet, i) - 0.5)
        P.append(W + axe * (0.038 + (L - 0.038) * t ** 1.25) + tombe * 0.006 * math.sin(math.pi * min(1, t * 2)))
        R.append(0.0310 + 0.022 * t ** 0.8 + pli)
    m = r.avec(**MANCHE)
    m.tube([P[0] + axe * 0.012, P[0] + axe * 0.001, P[0]] + P[1:], [0.0250, 0.0275, 0.0315] + R[1:], 16)
    m.avec(ton=0.12).tube([P[0] + axe * x for x in (0.012, 0.0135, 0.0150)], [0.0325, 0.0338, 0.0325], 16)      # la couture de l'ourlet


def serrer(coupes, axe, ou, angles, dehors=0.0088):
    """Un doigt par place, qui passe par ces angles autour de la coupe."""
    return [[tour(coupe_vers(coupes, v, axe), a, dehors) for a in angles] for v in ou]


def pistolet_droite(r):
    main(r, [[(0.0255, 0.0000, 0.0200), (0.0245, 0.0050, -0.0030), (0.0205, 0.0040, -0.0250), (0.0110, -0.0010, -0.0410), (0.0000, -0.0030, -0.0450)]]
         + serrer(CROSSE_P, 1, (-0.0290, -0.0475, -0.0655), (105, 65, 20, -25, -65, -95)),
         [(0.0040, -0.0170, 0.0500), (-0.0150, -0.0040, 0.0330), (-0.0235, 0.0050, 0.0080), (-0.0215, 0.0070, -0.0170)], (0.0150, -0.0480, 0.0880), (0.1350, -0.3000, 0.4300), (0.0310, -0.0330, 0.0520))


def pistolet_gauche(r):
    main(r, serrer(CROSSE_P, 1, (-0.0420, -0.0590, -0.0755, -0.0900), (-125, -80, -40, 5, 45, 80), 0.0272),
         [(-0.0430, -0.0270, 0.0400), (-0.0390, -0.0100, 0.0150), (-0.0330, -0.0020, -0.0120), (-0.0250, -0.0010, -0.0380)], (-0.0420, -0.0780, 0.0850), (-0.2900, -0.3200, 0.4000), (-0.0500, -0.0620, 0.0460))


def chasse_droite(r):
    main(r, [[(0.0330, 0.0000, 0.0330), (0.0310, -0.0050, 0.0080), (0.0250, -0.0110, -0.0170), (0.0130, -0.0150, -0.0340), (0.0000, -0.0160, -0.0400)]]
         + serrer(CROSSE_C, 0, (0.0480, 0.0670, 0.0850), (110, 70, 25, -20, -60, -92)),
         [(0.0330, 0.0170, 0.0900), (0.0190, 0.0330, 0.0620), (-0.0040, 0.0330, 0.0430), (-0.0240, 0.0190, 0.0330)], (0.0510, -0.0180, 0.1330), (0.1900, -0.2300, 0.4600), (0.0430, 0.0010, 0.0920))


def fut_gauche(r, coupes, z):
    y = coupe_vers(coupes, z, 0)[0][1]
    main(r, serrer(coupes, 0, (z - 0.030, z - 0.0105, z + 0.009, z + 0.028), (-30, 10, 45, 80, 105, 125)),
         [(-0.0420, y - 0.0040, z + 0.0450), (-0.0390, y + 0.0110, z + 0.0220), (-0.0350, y + 0.0270, z + 0.0020), (-0.0310, y + 0.0410, z - 0.0160)],
         (-0.0480, y - 0.0420, z + 0.0800), (-0.3300, y - 0.2900, z + 0.4300), (-0.0310, y - 0.0230, z + 0.0350))


def chasse_gauche(r):
    fut_gauche(r, DEVANT_C, -0.2100)


def assaut_droite(r):
    main(r, [[(0.0300, 0.0020, 0.0140), (0.0290, 0.0080, -0.0100), (0.0250, 0.0080, -0.0330), (0.0130, 0.0060, -0.0510), (0.0000, 0.0050, -0.0570)]]
         + serrer(POIGNEE_A, 1, (-0.0180, -0.0370, -0.0555), (105, 65, 20, -25, -65, -95)),
         [(0.0030, -0.0230, 0.0550), (-0.0170, -0.0070, 0.0350), (-0.0250, 0.0010, 0.0080), (-0.0230, 0.0040, -0.0160)], (0.0170, -0.0620, 0.0930), (0.1300, -0.2900, 0.4200), (0.0320, -0.0330, 0.0540))


def assaut_gauche(r):
    fut_gauche(r, FUT_A, -0.3450)


sulfateuse_droite = assaut_droite                           # la même poignée


def sulfateuse_gauche(r):
    fut_gauche(r, TOUR_S, -0.3850)


def precision_droite(r):
    main(r, [[(0.0300, 0.0040, 0.0180), (0.0290, 0.0020, -0.0070), (0.0240, -0.0040, -0.0310), (0.0120, -0.0060, -0.0480), (0.0000, -0.0070, -0.0520)]]
         + serrer(CROSSE_R, 0, (0.0400, 0.0590, 0.0770), (110, 70, 25, -20, -60, -92)),
         [(0.0300, 0.0200, 0.0820), (0.0170, 0.0420, 0.0560), (-0.0040, 0.0450, 0.0380), (-0.0240, 0.0300, 0.0290)], (0.0490, -0.0150, 0.1250), (0.1900, -0.2300, 0.4500), (0.0410, 0.0010, 0.0850))


def precision_gauche(r):
    fut_gauche(r, FUT_R, -0.3200)


# --- Ce que la main tient d'un bout à l'autre : la mailloche du gong et la grenade. Repère : le manche est vertical, la tête en haut -------------
def rond(ray, y0, y1):
    return [((-ray, y0), (ray, y0), ray), ((-ray, y1), (ray, y1), ray)]


def poing(r, ray, y, coude):
    """La main droite fermée sur un manche rond : quatre doigts qui en font le tour, le pouce par-dessus."""
    main(r, serrer(rond(ray, y - 0.2, y + 0.2), 1, [y + d for d in (0.033, 0.012, -0.009, -0.029)], (100, 55, 10, -35, -80, -120)),
         [(-0.0020, y + 0.0060, ray + 0.030), (-ray - 0.004, y + 0.026, ray + 0.010), (-ray - 0.013, y + 0.040, -0.006), (-ray + 0.002, y + 0.042, -ray - 0.018)],
         (0.0130, y - 0.026, ray + 0.060), coude, (ray + 0.010, y - 0.006, ray + 0.022))
    # la paume, pleine, entre le manche et les os du dos de la main
    r.avec(**GANT).tube([(0.004, y + 0.036, ray + 0.012), (0.006, y + 0.012, ray + 0.016), (0.008, y - 0.014, ray + 0.020), (0.010, y - 0.034, ray + 0.026)], [0.012, 0.0165, 0.0170, 0.0130], 10, bouts=True)


def mailloche_droite(r):
    poing(r, 0.0165, 0.0, (0.1500, -0.2600, 0.4000))
    r.avec(**GANT).tour([(0.0, -0.0365), (0.0110, -0.0350), (0.0165, -0.0290), (0.0165, -0.0180)], 12)      # le petit doigt et le talon de la main ferment le dessous


def grenade_droite(r):
    poing(r, 0.0165, -0.055, (0.1400, -0.3000, 0.4100))


def mailloche(r):
    """La mailloche du sonneur : un manche de gaïac qui finit dans le poing (le porteur : « on n'est pas censé voir le bout du bâton »), une tête de bois cerclée de fer, un côté bourré de chiffon pour le gong."""
    b = r.avec(mat='bois', teinte='noyer', ton=0.40)
    b.tube([(0, y, 0) for y in (-0.024, -0.020, 0.0, 0.14, 0.30)], [0.013, 0.0150, 0.0160, 0.0150, 0.0165], 12, bouts=True)
    for k in range(6):                                       # la prise : une tresse de chanvre, noircie par la main
        y = -0.006 + 0.0135 * k
        r.avec(mat='ecorce', teinte='corde', ton=0.24 + 0.05 * (k % 2)).tour([(0.0160, y - 0.0068), (0.0186, y - 0.003), (0.0186, y + 0.003), (0.0160, y + 0.0068)], 12)
    t = r.place(0, 0.345, 0, rx=90)                          # la tête, en travers : son axe suit z, la face qui frappe vers -z
    t.avec(mat='bois', teinte='noyer', ton=0.30).tour([(0.0, -0.085), (0.044, -0.085), (0.050, -0.078), (0.054, -0.02), (0.054, 0.03)], 18)
    for y in (-0.066, 0.004):
        t.avec(mat='acier', teinte='charbon', ton=0.40).tour([(0.0535, y), (0.0565, y + 0.001), (0.0565, y + 0.019), (0.0535, y + 0.020)], 18)
    t.avec(mat='coton', teinte='coton-ecru', ton=0.26).tour([(0.054, 0.028), (0.061, 0.040), (0.063, 0.060), (0.056, 0.079), (0.036, 0.091), (0.0, 0.095)], 18)
    for k in range(3):                                       # le chiffon est ficelé
        y = 0.034 + 0.011 * k
        t.avec(mat='ecorce', teinte='corde', ton=0.34).tour([(0.0585 + 0.0008 * k, y - 0.0035), (0.0635, y), (0.0585 + 0.0008 * k, y + 0.0035)], 18)
    for a in range(4):                                       # les plis noués par-dessus
        q = t.place(0, 0, 0, ry=90 * a + 20)
        q.avec(mat='coton', teinte='coton-ecru', ton=0.18).tube([(0.0, 0.0955, 0.0), (0.034, 0.0925, 0.004), (0.057, 0.078, 0.002), (0.0635, 0.056, -0.004)], 0.0032, 4)
    b.avec(ton=0.55).place(0, 0.398, 0).tour([(0.0125, -0.004), (0.0120, 0.006), (0.0, 0.0085)], 10)      # le bout du manche, coincé d'une cale


def grenade(r):
    """La grenade à manche, 25 cm (docs/EPOQUE.md, D7) : tête de tôle repeinte, manche de bois creux, capuchon, cordon refait en chanvre."""
    f = r.avec(mat='acier', teinte='charbon')
    f.avec(ton=0.42).tour([(0.0170, 0.037), (0.0190, 0.041), (0.0245, 0.046), (0.0250, 0.050)], 20)
    f.avec(ton=0.50).tour([(0.0250, 0.050), (0.0250, 0.112)], 20)
    f.avec(ton=0.38).tour([(0.0250, 0.112), (0.0262, 0.1135), (0.0262, 0.1165), (0.0240, 0.119), (0.0225, 0.1235), (0.0, 0.125)], 20)
    f.avec(mat='rouille', teinte='brut', ton=0.45).tour([(0.0252, 0.0555), (0.0256, 0.057), (0.0252, 0.0585)], 20)
    b = r.avec(mat='bois', teinte='noyer', ton=0.48)
    b.tube([(0, y, 0) for y in (-0.106, -0.095, -0.055, 0.0, 0.039)], [0.0150, 0.0158, 0.0165, 0.0160, 0.0172], 14)
    r.avec(mat='acier', teinte='acier', ton=0.36).tour([(0.0, -0.125), (0.0135, -0.125), (0.0160, -0.122), (0.0162, -0.107), (0.0150, -0.105)], 14)
    r.avec(mat='ecorce', teinte='corde', ton=0.5).tube([(0.010, -0.124, 0.004), (0.016, -0.137, 0.007), (0.013, -0.152, 0.002), (0.017, -0.166, 0.006)], 0.0018, 5)


def cocktail_droite(r):
    poing(r, 0.0315, -0.060, (0.1400, -0.3000, 0.4300))


def cocktail(r):
    """Le cocktail : une bouteille d'alcool de riz sans marque, 28 cm avec sa mèche, verre vert épais ; un chiffon de coton tenu par un tour de chanvre."""
    v = r.avec(mat='verre', teinte='verre-vert', usure=0.1)
    v.avec(ton=0.24).tour([(0.0, -0.138), (0.028, -0.140), (0.0315, -0.136), (0.0315, -0.026)], 18)                                  # le pétrole, plus sombre
    v.avec(ton=0.52).tour([(0.0315, -0.026), (0.0315, 0.012), (0.0292, 0.026), (0.0200, 0.043), (0.0133, 0.055), (0.0120, 0.088)], 18)
    v.avec(ton=0.60).tour([(0.0120, 0.088), (0.0152, 0.090), (0.0152, 0.100), (0.0124, 0.102), (0.0, 0.102)], 14)                    # la bague du goulot
    c = r.avec(mat='coton', teinte='coton-ecru')
    c.avec(ton=0.44).tour([(0.0130, 0.064), (0.0175, 0.067), (0.0165, 0.083), (0.0130, 0.087)], 12)                                  # le chiffon rabattu, ficelé
    for k in range(3):
        y = 0.070 + 0.005 * k
        r.avec(mat='ecorce', teinte='corde', ton=0.30 + 0.05 * (k % 2)).tour([(0.0166, y - 0.0024), (0.0190, y), (0.0166, y + 0.0024)], 12)
    c.avec(ton=0.40).tube([(0, 0.097, 0), (0.004, 0.114, 0.003), (0.012, 0.130, 0.006), (0.022, 0.138, 0.004)], [0.0105, 0.0120, 0.0110, 0.0065], 8, bouts=True)
    c.avec(ton=0.06).tube([(0.019, 0.136, 0.005), (0.029, 0.138, 0.002)], [0.0080, 0.0042], 7, bouts=True)                           # le bout roussi
    c.avec(ton=0.36).tube([(-0.011, 0.097, 0.006), (-0.022, 0.088, 0.011), (-0.024, 0.069, 0.015), (-0.020, 0.053, 0.017)], [0.006, 0.007, 0.006, 0.003], 6, bouts=True)   # un pan qui pend


def objet(nom, f):
    def fabriquer(d):
        o = Objet(nom, d, usure=NEUF)
        f(Rep(o, mousse=0.0))
        return resserrer(o)
    return fabriquer


OBJETS = {n.replace('_', '-'): objet(n, globals()[n]) for n in ('pistolet_droite', 'pistolet_gauche', 'chasse_droite', 'chasse_gauche', 'assaut_droite', 'assaut_gauche', 'sulfateuse_droite', 'sulfateuse_gauche', 'precision_droite', 'precision_gauche', 'mailloche_droite', 'mailloche', 'grenade_droite', 'grenade', 'cocktail_droite', 'cocktail')}


# Pour l'aperçu seulement : l'arme et ses deux mains.
def ensemble(arme):
    def fabriquer(d):
        from armes import ARMES, piece, rep
        o, r = rep(arme, d)
        for nom, p in ARMES[arme]['pieces'].items():
            piece(r, nom, p)
        for cote in ('droite', 'gauche'):
            globals()['%s_%s' % (arme, cote)](Rep(o, mousse=0.0, usure=NEUF))
        return o
    return fabriquer
