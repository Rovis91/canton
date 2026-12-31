# Ce qui bouge au village flottant (#121) : le bateau ravitailleur, les travées que le crabe brise, et le crabe ficelé, pièce par pièce. fabriquer_mobiles.py --niveau village.
# Le crabe est monté par src/objets/crabe.ts : chaque pièce a son origine à son articulation. Ses mesures sont celles de la partie (CRABE, src/partie/lagune.ts) :
# carapace de rayons 3,3 × 1,5 × 2,1 m autour de (0 ; 1,9 ; 0), ficelles à (±2,1 ; 1,7 ; 1,9) et (±2,75 ; 1,3 ; −0,2), ventre à (0 ; 1,1 ; 1,6). L'avant est en +z.
import math
import objets_village as O
from kit import Objet, Rep, V, bruit, onde
from objets import caisse, fiche, perche

PI = math.pi


# --- Le bateau ravitailleur --------------------------------------------------------------------------------------------------------------
def bateau(d):
    """Une barge à moteur de 9,4 × 3,4 m, chargée : la proue en +z, y = 0 à sa ligne d'eau. L'orange de sa bâche et de son fanion dit de loin qu'il vient pour le joueur."""
    o = Objet('bateau', d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.35, ton=0.55)
    L, B = 4.7, 1.62
    lb = lambda u: B * (1 - 0.72 * max(0, u) ** 3.4 - 0.12 * max(0, -u) ** 3)
    yb = lambda u: 0.62 + 0.62 * max(0, u) ** 2.6 + 0.22 * max(0, -u) ** 3
    fond = lambda u: -0.5 + 0.75 * max(0, u) ** 4
    for s in (-1, 1):
        for j in range(5):
            f = lambda t, c, j=j, s=s: (lambda u: (s * lb(u) * (0.84 + 0.16 * (j + c) / 5), fond(u) + (yb(u) - fond(u)) * (j + 0.985 * c) / 5, u * L))(1 - 2 * t if s > 0 else 2 * t - 1)
            r.avec(teinte='jade' if j == 4 else 'ivoire' if j == 3 else 'brun', mousse=0.6 if j < 2 else 0.25, ton=0.45 + 0.16 * bruit(s, j)).nappe(f, 18, 1, 9.6, 0.24)
        r.avec(ton=0.34).nappe(lambda t, c, s=s: (lambda u: (s * (lb(u) - 0.07), yb(u) - 0.7 * (1 - c), u * L))(2 * t - 1 if s > 0 else 1 - 2 * t), 18, 1, 9.6, 0.7)
        r.avec(teinte='noyer', usure=0.7).tube([(s * lb(u), yb(u) + 0.02, u * L) for u in (-1 + k / 9 for k in range(19))], 0.055, 6)
        for u in (-0.62, -0.1, 0.42):                        # de vieux pneus pendus aux flancs
            pn = r.avec(mat='rouille', teinte='charbon', usure=0.2, ton=0.35)
            pn.tube([(s * (lb(u) + 0.10), 0.2 + 0.27 * math.sin(a), u * L + 0.27 * math.cos(a)) for a in (2 * PI * k / 14 for k in range(15))], 0.085, 6)
            r.avec(mat='ecorce', teinte='corde').tube([(s * (lb(u) + 0.1), 0.46, u * L), (s * lb(u), yb(u) + 0.08, u * L)], 0.016, 4)
        oeil = r.place(s * (lb(0.84) + 0.05), 0.55, 0.84 * L, ry=s * 62)     # l'œil peint des bateaux d'ici
        oeil.avec(teinte='ivoire', ton=0.9, usure=0.2).place(0, 0, 0.03, rx=90).tour([(0.19, 0), (0.19, 0.03), (0, 0.035)], 14)
        oeil.avec(teinte='charbon', usure=0.1).place(0, -0.02, 0.066, rx=90).tour([(0.09, 0), (0, 0.012)], 10)
    r.avec(teinte='brun').boite(-lb(-1), lb(-1), fond(-1), yb(-1), -L - 0.04, -L + 0.04, 'frhgd')
    r.avec(teinte='noyer').boite(-lb(1) - 0.02, lb(1) + 0.02, fond(1), yb(1) + 0.16, L - 0.06, L + 0.08, 'frhgd')
    r.avec(ton=0.6).nappe(lambda s, t: ((t - 0.5) * 2 * (lb(2 * s - 1) - 0.06), 0.3, (2 * s - 1) * L * 0.98), 18, 1, 9.2, 3.1)
    # la cabine à l'arrière, son toit de tôle, sa cheminée
    c = r.place(0, 0.3, -2.9)
    for s in (-1, 1):
        c.avec(teinte='ocre', usure=0.5, ton=0.62).bloc(s * 1.12 - 0.05, s * 1.12 + 0.05, 0, 1.75, -1.2, 1.1, 0.02)
        c.avec(mat='verre', teinte='verre-bleu', usure=0.4).boite(s * 1.18 - 0.012, s * 1.18 + 0.012, 0.9, 1.45, -0.6, 0.5, 'gd')
        c.avec(teinte='noyer').boite(s * 1.19 - 0.02, s * 1.19 + 0.02, 0.86, 0.91, -0.66, 0.56, 'gdhbfr')
    c.avec(teinte='ocre', usure=0.5, ton=0.62).bloc(-1.12, 1.12, 0, 1.75, -1.25, -1.15, 0.02)
    c.avec(teinte='ocre', usure=0.5, ton=0.6).bloc(-1.12, -0.42, 0, 1.75, 1.05, 1.13, 0.02)
    c.avec(teinte='ocre', usure=0.5, ton=0.6).bloc(0.42, 1.12, 0, 1.75, 1.05, 1.13, 0.02)
    c.avec(mat='tole', teinte='jade', usure=0.55, ton=0.6).nappe(lambda s, t: ((s - 0.5) * 2.7, 1.98 - 0.28 * (2 * s - 1) ** 2, 1.45 - 2.95 * t), 12, 2, 2.8, 2.95)
    c.avec(mat='tole', teinte='jade', ton=0.35).nappe(lambda s, t: ((s - 0.5) * 2.7, 1.95 - 0.28 * (2 * s - 1) ** 2, -1.5 + 2.95 * t), 12, 2, 2.8, 2.95)
    c.avec(mat='rouille', teinte='brut').place(0.7, 1.8, -0.9).tour([(0.09, 0), (0.09, 0.62), (0.13, 0.66), (0.13, 0.76), (0.06, 0.78)], 10)
    # la marchandise, sous sa bâche orange, et des caisses devant
    k = r.place(0, 0.3, 0.15)
    for n, (x, y, z, l, h, p) in enumerate(((-0.62, 0, -0.75, 1.1, 0.62, 0.8), (0.6, 0, -0.7, 1.15, 0.7, 0.9), (-0.55, 0, 0.3, 1.0, 0.6, 0.9), (0.62, 0, 0.42, 1.0, 0.55, 0.9), (0.02, 0.63, -0.3, 1.2, 0.5, 0.85))):
        caisse(k.place(x, y, z, ry=8 * (bruit(n) - 0.5), teinte=('sciage', 'brun', 'kaki')[n % 3]), l, h, p, d * 0.3, 'bateau%d' % n)
    b = k.avec(mat='toile', teinte='orange', usure=0.35, ton=0.6)
    sur = lambda s, t: (-1.32 + 2.64 * s, 0.16 + 1.12 * math.sin(PI * min(1, max(0, 0.06 + 0.88 * s))) ** 0.55 - 0.08 * math.sin(9 * s + 4 * t) * math.sin(PI * s), 0.42 - 1.75 * t)
    b.nappe(sur, 14, 7, 3.4, 1.8)
    b.avec(ton=0.3).nappe(lambda s, t: V(sur(1 - s, t)) + V((0, -0.02, 0)), 14, 7, 3.4, 1.8)
    for t in (0.18, 0.82):
        r.avec(mat='ecorce', teinte='corde').place(0, 0.3, 0.15).tube([V(sur(q / 12, t)) + V((0, 0.02, 0)) for q in range(13)], 0.018, 4)
    for x, z in ((-0.55, 1.75), (0.35, 1.9), (-0.1, 2.5)):    # des sacs, devant
        r.avec(mat='toile', teinte='corde', usure=0.5).place(x, 0.3, z, ry=60 * bruit(x)).tour([(0.2, 0), (0.3, 0.1), (0.31, 0.3), (0.2, 0.46), (0.07, 0.5), (0.11, 0.6)], 9)
    # le mât à fanions, la cloche, la lanterne de proue
    perche(r.avec(mat='ecorce', teinte='bambou'), (0, 0.3, 1.2), (0, 4.3, 1.2), 0.055, 7)
    r.avec(mat='toile', teinte='orange', usure=0.25, souple=0.7).nappe(lambda s, t: (0.03 + 1.25 * s, 4.15 - 0.72 * t * (1 - 0.55 * s) - 0.12 * s, 1.2 + 0.09 * math.sin(6 * s)), 8, 3, 1.25, 0.72)
    r.avec(mat='toile', teinte='orange', usure=0.25, souple=0.7).nappe(lambda s, t: (1.28 - 1.25 * s, 4.15 - 0.72 * t * (1 - 0.55 * (1 - s)) - 0.12 * (1 - s), 1.195 + 0.09 * math.sin(6 * (1 - s))), 8, 3, 1.25, 0.72)
    O.lanterne(r.place(0, 1.95, 3.6), 'proue', 0.2)
    perche(r.avec(mat='ecorce', teinte='bambou'), (0, 0.5, 4.3), (0, 2.05, 3.55), 0.035, 6)
    return o


def travee(nom, L):
    """Une travée entière avec ses deux flancs : tout s'en va d'un coup quand le crabe l'écrase."""
    def f(d):
        o = O.ponton(nom, L, 4.0, d)
        for cap, z in ((0, 2.0), (180, -2.0)):
            flanc = O.bord('%s-%d' % (nom, cap), L, d)
            M = Rep(o).place(0, 0, z, ry=cap).M
            decale = o.chartes
            o.tris += [(t[0] + decale, [M @ p for p in t[1]], *t[2:]) for t in flanc.tris]
            o.chartes += flanc.chartes
        return o
    return f


def planche(d):
    """Une planche de la travée brisée, qui vole puis flotte."""
    o = Objet('planche', d)
    Rep(o, mat='bois', teinte='brun', usure=0.75, mousse=0.3, ton=0.62).boite(-0.95, 0.95, -0.025, 0.025, -0.13, 0.13)
    return o


# --- Le crabe ----------------------------------------------------------------------------------------------------------------------------
DESSUS = dict(mat='plaque', teinte='laque', usure=0.32, mousse=0.35, ton=0.62)
DESSOUS = dict(mat='plaque', teinte='corde', usure=0.2, mousse=0.1, ton=0.55)


def coque(u, v, e=0.0):
    """Le tour de la carapace : u, l'angle (0 : à droite, 0,25 : devant), v du bord (0) au sommet (1) ; large devant, étroite derrière."""
    a = 2 * PI * u
    x, z = math.cos(a), math.sin(a)
    h = v * PI / 2
    large = 3.16 * (1 - 0.16 * max(0, -z) ** 1.5) + e
    return (large * x * math.cos(h) ** 0.72, 1.72 + (1.46 + e) * math.sin(h) - 0.12 * max(0, z) * math.cos(h), (2.0 + e) * z * math.cos(h) ** 0.72)


def crabe_corps(d):
    """La carapace, son bord à pointes, le dessous clair, les yeux sur leurs tiges, les bouches et le haut des deux bras, qui ne bougent pas."""
    o = Objet('crabe-corps', d)
    r = Rep(o, **DESSUS)
    bosse = lambda u, v: 0.13 * (onde(7 * u + 9, 4 * v, 5) - 0.5) + 0.1 * max(0, math.sin(6 * PI * u) * math.sin(2 * PI * v))
    f = lambda s, t: coque(1 - s, t, bosse((1 - s) % 1, t) * math.sin(PI * min(1, 0.1 + t)))
    r.nappe(f, 40, 11, 14.0, 3.2)
    b = Rep(o, **DESSOUS)
    b.nappe(lambda s, t: (lambda p: (p[0] * (1 - 0.42 * t), 1.72 - 0.95 * math.sin(t * PI / 2) - 0.12 * max(0, math.sin(2 * PI * s)) * (1 - t), p[2] * (1 - 0.35 * t)))(coque(s, 0)), 40, 5, 14.0, 1.6)
    b.nappe(lambda s, t: (3.16 * 0.58 * (1 - 2 * s), 0.78 - 0.05 * math.sin(PI * s), 1.3 - 2.6 * t), 6, 5, 3.6, 2.6)
    pointe = Rep(o, mat='plaque', teinte='ivoire', usure=0.3, mousse=0.05, ton=0.8)
    for s in (-1, 1):                                        # les pointes du bord, de plus en plus grandes vers les côtés
        for k in range(6):
            u = 0.25 + s * (0.075 + 0.042 * k)
            p, q = V(coque(u, 0.02)), V(coque(u, 0.0, 0.42 + 0.09 * k))
            pointe.tube([p - (q - p) * 0.3, p + (q - p) * 0.45, q + V((0, 0.14, 0))], [0.17 + 0.015 * k, 0.11, 0.012], 6)
        oeil = r.avec(teinte='laque', usure=0.2, mousse=0.05)
        oeil.tube([(s * 0.52, 1.85, 1.72), (s * 0.58, 2.3, 2.02), (s * 0.62, 2.66, 2.1)], [0.15, 0.10, 0.12], 8)
        Rep(o, mat='faience', teinte='verre-jaune', usure=0.05, mousse=0, ton=1.0).place(s * 0.62, 2.62, 2.1).tour([(0, 0), (0.13, 0.03), (0.2, 0.14), (0.2, 0.24), (0.12, 0.35), (0, 0.38)], 10)
        Rep(o, mat='faience', teinte='charbon', usure=0, mousse=0, ton=0.1).place(s * 0.63, 2.81, 2.265, rx=90).tour([(0.085, 0), (0.07, 0.03), (0, 0.045)], 9)
        for k, (x, l) in enumerate(((0.16, 0.62), (0.36, 0.7), (0.56, 0.55))):    # les pièces de la bouche
            b.avec(teinte='laque', ton=0.35 + 0.1 * k).tube([(s * x, 1.72, 1.86), (s * (x + 0.05), 1.52, 2.08), (s * (x - 0.05), 1.72 - l, 1.98)], [0.10, 0.12, 0.03], 6)
        # le haut du bras, de l'épaule au coude : la ficelle le serre là
        r.avec(ton=0.55).tube([(s * 1.75, 1.42, 0.9), (s * 2.0, 1.55, 1.45), (s * 2.12, 1.7, 1.95), (s * 2.1, 1.72, 2.2)], [0.42, 0.46, 0.40, 0.36], 10, bouts=True)
        for k in range(4):                                   # la naissance des pattes
            z = 0.75 - 0.62 * k
            r.avec(ton=0.45).tube([(s * 1.7, 1.2, z * 0.85), (s * 2.5, 1.38, z)], [0.32, 0.27], 8, bouts=True)
    algue = Rep(o, mat='toile', teinte='herbe', usure=0.4, mousse=0.7, souple=0.3)
    for k in range(34):                                      # ce qu'il a ramené du fond : des algues et des coquilles
        u, v = bruit(k, 'u'), 0.08 + 0.75 * bruit(k, 'v') ** 1.5
        p, n = V(coque(u, v, 0.05)), (V(coque(u, v, 1)) - V(coque(u, v))).normalized()
        if k % 2:
            ray = 0.07 + 0.09 * bruit(k, 'r')
            a, c = n.orthogonal().normalized(), None
            c = n.cross(a)
            pts = lambda q, h: [p + n * h * ray + (a * math.cos(2 * PI * i / 7) + c * math.sin(2 * PI * i / 7)) * ray * q for i in range(7)]
            q0, q1 = pts(1.3, -0.4), pts(0.6, 1.6)
            for i in range(7):
                pointe.avec(teinte='papier').poly([q0[i - 1], q0[i], q1[i], q1[i - 1]])
            pointe.avec(ton=0.1).poly(q1)
        else:
            long_, cote = 0.7 + 0.8 * bruit(k, 'l'), V((-n.z, 0, n.x)).normalized() if abs(n.y) < 0.98 else V((1, 0, 0))
            bas = V((n.x, 0, n.z)).normalized()
            g = lambda s, t, p=p, bas=bas, cote=cote, l=long_: p + bas * (0.1 + 0.5 * s) + V((0, 0.05 - l * s ** 1.4, 0)) + cote * (t - 0.5) * 0.2 * (1 - 0.7 * s)
            algue.nappe(g, 5, 1, long_, 0.2)
            algue.nappe(lambda s, t, g=g: g(s, 1 - t), 5, 1, long_, 0.2)
    return o


def crabe_pince(d):
    """L'avant-bras et la main, du coude (l'origine) vers +z ; le doigt fixe est dessous, l'autre pièce est le doigt qui bat. 2,7 m."""
    o = Objet('crabe-pince', d)
    r = Rep(o, **DESSUS)
    r.avec(ton=0.5).tube([(0, 0, -0.1), (0, 0.02, 0.35), (0, 0.05, 0.62)], [0.36, 0.42, 0.33], 10, bouts=True)
    main = lambda s, t: (lambda a, z, k: (0.44 * k * math.cos(a), 0.08 + 0.62 * k * math.sin(a), z))(2 * PI * s, 0.5 + 1.35 * t, math.sin(PI * (0.14 + 0.78 * t)) ** 0.6)
    r.avec(ton=0.64).nappe(main, 14, 7, 3.2, 1.5)
    doigt = lambda s, t: (lambda a, z, k: (0.3 * k * math.cos(a), -0.24 + 0.24 * k * math.sin(a) + 0.34 * t ** 2.2, z))(2 * PI * s, 1.55 + 1.2 * t, (1 - t) ** 0.55 + 0.02)
    r.avec(ton=0.55).nappe(doigt, 10, 6, 1.7, 1.25)
    dent = Rep(o, mat='plaque', teinte='ivoire', usure=0.2, mousse=0, ton=0.85)
    for k in range(5):
        z = 1.75 + 0.19 * k
        dent.place(0, -0.06 + 0.05 * k, z).tour([(0.085 - 0.008 * k, 0), (0.05, 0.09), (0, 0.13)], 6)
    for k in range(5):                                       # des épines sur le dessus
        dent.avec(ton=0.7).tube([(0.1 * (-1) ** k, 0.55, 0.75 + 0.2 * k), (0.16 * (-1) ** k, 0.88, 0.82 + 0.2 * k)], [0.08, 0.01], 5)
    return o


def crabe_doigt(d):
    """Le doigt qui bat ; l'origine à sa charnière, en haut de la main."""
    o = Objet('crabe-doigt', d)
    r = Rep(o, **{**DESSUS, 'ton': 0.5})
    r.nappe(lambda s, t: (lambda a, z, k: (0.27 * k * math.cos(a), 0.1 + 0.25 * k * math.sin(a) + 0.16 * math.sin(PI * t) - 0.36 * t ** 2.4, z))(2 * PI * s, -0.1 + 1.38 * t, min(1, 2.5 * (t + 0.25)) * (1 - t) ** 0.5 + 0.02), 10, 7, 1.6, 1.45)
    dent = Rep(o, mat='plaque', teinte='ivoire', usure=0.2, mousse=0, ton=0.85)
    for k in range(5):
        dent.place(0, 0.0 - 0.02 * k, 0.24 + 0.19 * k, rx=180).tour([(0.08 - 0.008 * k, 0), (0.045, 0.08), (0, 0.12)], 6)
    return o


def crabe_cuisse(d):
    """Le haut d'une patte, de la hanche (l'origine) vers +x : 1,6 m."""
    o = Objet('crabe-cuisse', d)
    r = Rep(o, **{**DESSUS, 'ton': 0.56})
    r.tube([(0, 0, 0), (0.35, 0.05, 0), (1.1, 0.04, 0), (1.6, 0, 0)], [0.24, 0.31, 0.26, 0.19], 9, bouts=True)
    for k in range(4):
        r.avec(teinte='ivoire', ton=0.75).tube([(0.4 + 0.3 * k, 0.24, 0), (0.46 + 0.3 * k, 0.46, 0)], [0.06, 0.008], 5)
    return o


def crabe_tibia(d):
    """Le bas d'une patte, du genou (l'origine) vers −y : 2,6 m, en griffe ; des poils noirs comme aux crabes chinois."""
    o = Objet('crabe-tibia', d)
    r = Rep(o, **{**DESSUS, 'ton': 0.5})
    r.tube([(0, 0.05, 0), (0.12, -0.5, 0), (0.1, -1.3, 0), (0, -1.75, 0)], [0.2, 0.24, 0.17, 0.12], 8, bouts=True)
    r.avec(teinte='ivoire', ton=0.7).tube([(0, -1.7, 0), (-0.08, -2.2, 0), (-0.3, -2.65, 0)], [0.12, 0.075, 0.008], 7)
    p = Rep(o, mat='cheveux', teinte='cheveux-noirs', usure=0.3, mousse=0, souple=0.4)
    for k in range(10):
        a, y = 2.4 * k, -0.3 - 0.13 * k
        dire = V((math.cos(a), -0.55, math.sin(a)))
        p.feuille((0.1 + 0.18 * math.cos(a), y, 0.18 * math.sin(a)), dire, 0.14, 0.42)
    return o


def crabe_ficelle(d):
    """Une ficelle de marché, grosse comme un bras : quatre tours de paille serrés autour de z et le nœud orange qu'on vise. L'origine au centre."""
    o = Objet('crabe-ficelle', d)
    r = Rep(o, mat='ecorce', teinte='corde', usure=0.5, mousse=0.1, ton=0.5)
    for k in range(4):
        z, ray = -0.24 + 0.16 * k, 0.5 + 0.03 * (k % 2)
        (r.avec(mat='toile', teinte='orange', usure=0.15, ton=0.8) if k in (1, 2) else r).tube([(ray * math.cos(a), ray * math.sin(a) * 1.02, z + 0.07 * math.sin(a + k)) for a in (2 * PI * i / 16 for i in range(17))], 0.09, 7)
    n = r.avec(mat='toile', teinte='orange', usure=0.12, ton=0.85)
    n.place(0, 0.56, 0.02).tour([(0, -0.22), (0.26, -0.15), (0.32, 0.02), (0.24, 0.19), (0, 0.25)], 9)
    for s in (-1, 1):
        for q in (lambda s_, t, s=s: (s * (0.12 + 0.6 * s_), 0.58 + 0.26 * math.sin(2.6 * s_) - 0.32 * s_, 0.02 + (t - 0.5) * 0.3 * (0.6 + 0.6 * s_)),):
            n.nappe(q, 6, 2, 0.7, 0.32)
            n.nappe(lambda a, b, q=q: q(a, 1 - b), 6, 2, 0.7, 0.32)
    return o


def crabe_plastron(d):
    """La plaque claire qui cache son ventre ; l'origine à son bord bas, elle bascule vers l'avant quand la dernière ficelle lâche."""
    o = Objet('crabe-plastron', d)
    r = Rep(o, **DESSOUS)
    f = lambda s, t, e=0.0: (lambda x: (1.02 * x * (1 - 0.28 * t * t), 1.0 * t, (0.34 + e) * (1 - x * x) ** 0.5 * (0.45 + 0.55 * math.sin(PI * min(1, 0.25 + 0.6 * t))) + 0.02 * math.sin(16 * t)))(0.99 * (2 * s - 1))
    r.nappe(lambda s, t: f(s, t), 10, 9, 2.2, 1.05)
    r.avec(teinte='laque', ton=0.3).nappe(lambda s, t: f(1 - s, t, -0.07), 10, 9, 2.2, 1.05)
    return o


def crabe_ventre(d):
    """Le ventre mou, à vif : l'origine en son centre."""
    o = Objet('crabe-ventre', d)
    r = Rep(o, mat='plaque', teinte='chair', usure=0.1, mousse=0, ton=0.75)
    r.nappe(lambda s, t: (lambda a, b, k: (0.92 * k * math.cos(a) * math.sin(b), -0.68 * k * math.cos(b), 0.72 * k * math.sin(a) * math.sin(b)))(-2 * PI * s, PI * (0.02 + 0.96 * t), 1 + 0.10 * math.sin(10 * PI * s) * math.sin(6 * PI * t)), 20, 10, 5.0, 2.2)
    return o


def mort_lance(d):
    """Une goule morte, molle, que le crabe lance : l'origine en son milieu, bras et jambes à la traîne. 1,7 m."""
    o = Objet('mort-lance', d)
    p = Rep(o, mat='peau', teinte='peau-plombee', usure=0.35, mousse=0.3, ton=0.5)
    t = Rep(o, mat='toile', teinte='indigo', usure=0.5, mousse=0.3, ton=0.42)
    t.avec(teinte='drap').tube([(0, -0.02, -0.1), (0.02, 0.05, 0.12), (0.02, 0.06, 0.34), (0.0, 0.02, 0.52)], [0.15, 0.17, 0.2, 0.12], 9, bouts=True)
    p.tube([(0, 0.02, 0.5), (0.03, -0.02, 0.62)], [0.065, 0.06], 7)
    p.place(0.05, -0.05, 0.73).nappe(lambda s, q: (0.095 * math.sin(PI * q) * math.cos(2 * PI * s), -0.125 * math.cos(PI * q), -0.115 * math.sin(PI * q) * math.sin(2 * PI * s)), 10, 7, 0.6, 0.35)
    Rep(o, mat='toile', teinte='charbon', usure=0, ton=0.05).place(0.05, -0.1, 0.84).tour([(0, 0), (0.035, 0.01), (0, 0.03)], 6)      # la bouche ouverte
    for s in (-1, 1):
        t.tube([(0.09 * s, 0, -0.1), (0.15 * s, -0.08 - 0.05 * s, -0.42), (0.13 * s, -0.02 + 0.16 * s, -0.62)], [0.1, 0.085, 0.075], 8, bouts=True)
        p.tube([(0.13 * s, -0.02 + 0.16 * s, -0.6), (0.17 * s, -0.12 + 0.2 * s, -0.86), (0.17 * s, -0.05 + 0.22 * s, -0.97)], [0.055, 0.04, 0.035], 7, bouts=True)
        t.avec(teinte='drap').tube([(0.17 * s, 0.05, 0.42), (0.34 * s, -0.1 + 0.08 * s, 0.4)], [0.075, 0.06], 7)
        p.tube([(0.33 * s, -0.1 + 0.08 * s, 0.4), (0.52 * s, -0.2 + 0.2 * s, 0.52), (0.62 * s, -0.24 + 0.22 * s, 0.62)], [0.045, 0.036, 0.03], 7, bouts=True)
    a = Rep(o, mat='feuille', teinte='vert', souple=0.6)
    for k in range(9):                                       # les algues du fond
        a.feuille((0.12 * math.cos(k), 0.15, -0.3 + 0.11 * k), (math.cos(2 * k), -0.6, math.sin(2 * k)), 0.08, 0.5)
    return o


def rocher_lance(d):
    """Un bloc arraché au fond, couvert de moules et d'algues : l'origine en son milieu, 1,1 m."""
    o = Objet('rocher-lance', d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.5, mousse=0.6, ton=0.42)
    def f(s, t):
        a, b = 2 * PI * s, PI * t
        n = V((math.sin(b) * math.cos(a), math.cos(b), math.sin(b) * math.sin(a)))
        k = 0.52 + 0.1 * math.sin(3 * n.x + 2) * math.cos(4 * n.z) + 0.07 * math.sin(7 * n.y + 5 * n.x)
        return n * k * 1.0
    r.nappe(f, 14, 9, 3.2, 1.6)
    for k in range(26):
        n = f(bruit('ro', k), 0.1 + 0.8 * bruit('ro', k, 't'))
        r.avec(teinte='charbon' if k % 3 else 'porcelaine', mousse=0.1, ton=0.35).place(*(n * 0.97), rx=90 * bruit(k), ry=360 * bruit(k, 'y')).tour([(0.07, 0), (0.05, 0.08), (0, 0.13)], 5)
    a = r.avec(mat='feuille', teinte='vert', souple=0.6)
    for k in range(12):
        n = f(k / 12, 0.3 + 0.4 * bruit('al', k))
        a.feuille(n * 0.98, V((n.x, -0.7, n.z)), 0.1, 0.55)
    return o


OBJETS = {'mort-lance': mort_lance, 'rocher-lance': rocher_lance, 'bateau': bateau, 'travee-11': travee('travee-11', 11.0), 'travee-10': travee('travee-10', 10.0), 'planche': planche,
          'crabe-corps': crabe_corps, 'crabe-pince': crabe_pince, 'crabe-doigt': crabe_doigt, 'crabe-cuisse': crabe_cuisse, 'crabe-tibia': crabe_tibia,
          'crabe-ficelle': crabe_ficelle, 'crabe-plastron': crabe_plastron, 'crabe-ventre': crabe_ventre}
FICHES = [
    fiche('Le bateau ravitailleur', ['bateau'], 'le village flottant', 'maintenant', 'supposé', "Ceux d'en face n'ont plus de panier à lancer jusqu'ici : ils viennent eux-mêmes, une cloche devant, et ne restent qu'une accalmie."),
    fiche('Les travées de la ferme', ['travee-11', 'travee-10', 'planche'], 'le village flottant', 'avant', 'vu', "Deux ponts de planches posés sur des fûts, entre les bassins : le crabe les casse sous les pieds du sonneur."),
    fiche('Ce que lance le crabe', ['mort-lance', 'rocher-lance'], 'le village flottant', 'maintenant', 'supposé', "Il prend ce qui traîne au fond : des noyés de la crue et des blocs du quai."),
    fiche('Le crabe ficelé', [n for n in OBJETS if n.startswith('crabe')], 'le village flottant', 'maintenant', 'supposé', "Un crabe poilu ficelé pour le marché, jamais vendu : il a grossi dans ses ficelles de paille. Ce sont elles qu'il faut couper."),
]
