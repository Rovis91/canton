# La ville morte devant le temple (niveau 3, #123) : la grande avenue à arcades d'où ils viennent, vue du rempart une bonne part de la nuit.
# Mêmes conventions qu'objets_hameau.py. Un immeuble a sa façade en z = 0, tournée vers +z ; il s'enfonce vers -z.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import eclat, perche
from objets_village import lanterne

PI = math.pi
SOL, ETAGE = 4.8, 3.6                                        # l'étage au-dessus de l'arcade, et la hauteur de chacun (src/partie/temple.ts)
TEINTES = ('peinture', 'ocre', 'ciment', 'ivoire')


def crete(nom, L, n, chute, casse):
    """La hauteur de la façade en chaque point : elle tombe en escalier vers un côté, d'autant plus que `chute` est grand."""
    H = SOL + ETAGE * n
    def y(u):
        t = (u / L + 0.5) if casse > 0 else (0.5 - u / L)
        e = t - (1 - 1.15 * chute)
        if chute < 0.08 or e < 0:
            return H + 0.9
        mord = 0.55 * ETAGE + ETAGE * n * (e / 0.75) ** 0.7 + 1.5 * (onde(0.8 * u + 20, 3, nom) - 0.4) + 0.5 * bruit(nom, round(u * 1.4))
        return max(SOL + 0.5 + 0.8 * onde(u + 9, 5, nom), H + 0.9 - mord)
    return y


def immeuble(nom, L, n, chute, pied, flancs, d, souffle=''):
    """Une maison à arcades (qilou) : piliers et arcs en bas, étages à hautes fenêtres cintrées, fronton ; à demi tombée. pied : 'arcade' (on passe dessous), 'haut' (rien sous les étages),
    'plein' (façade jusqu'au sol). flancs : les murs de côté à montrer, 'g' pour -x, 'd' pour +x. Là où elle est crevée, le ciel passe par les fenêtres.
    souffle : 'ouvert', la façade arrachée au-dessus de l'arcade, les chambres à l'air ; 'mince', plus rien derrière la façade."""
    o = Objet(nom, d)
    loin = nom.startswith('immeuble-loin')                   # vu à plus de 40 m : ni lattes, ni petits bois, trois fois moins de lierre
    casse = 1 if bruit(nom, 'c') > 0.5 else -1
    teinte = TEINTES[int(4 * bruit(nom, 'te'))]
    r = Rep(o, mat='enduit', teinte=teinte, usure=0.62, mousse=0.5, ton=0.5)
    moulure = r.avec(teinte='ivoire', usure=0.5, ton=0.58)
    haut = crete(nom, L, n, chute, casse)
    travees = max(2, round(L / 4.5))
    T = L / travees
    baies = travees * 2                                      # deux fenêtres par arc
    B = L / baies
    y0 = {'arcade': 3.0, 'haut': 4.4, 'plein': 0.0}[pied]
    def etat(u, y):
        if y > haut(u) or (souffle == 'ouvert' and y > SOL + 0.35 and abs(u + 0.4 * casse) < L / 2 - 0.9 - 0.9 * bruit(nom, round(1.6 * y), u > 0)):
            return 2
        if y < 4.4:
            a = (u + L / 2) % T - T / 2
            if pied == 'arcade':                             # l'arc surbaissé, entre deux piliers
                return 0 if abs(a) < T / 2 - 0.3 and y < 3.15 + 0.95 * math.sqrt(max(0, 1 - (a / (T / 2 - 0.25)) ** 2)) else 1
            return 0 if abs(a) < 1.05 and y < 2.7 else 1
        a, e = (u + L / 2) % B - B / 2, (y - SOL) % ETAGE
        if y < SOL + ETAGE * n and abs(a) < 0.56 and 0.75 < e < 2.5 + 0.42 * math.sqrt(max(0, 1 - (a / 0.6) ** 2)):
            return 0
        return 2 if onde(0.7 * u + 9, 0.7 * y, (nom, 'trou')) > 0.95 - 0.12 * chute and y > SOL else 1
    H = SOL + ETAGE * n + 0.9
    r.mur(L, H - y0, 0.35, etat, dos={'mat': 'brique', 'teinte': 'ciment'}, u0=-L / 2, y0=y0, cu=B / round(B / (0.42 if loin else 0.28)), cy=0.45 if loin else 0.3)
    debout = lambda u, y: y < haut(u) - 0.25 and not (souffle == 'ouvert' and y > SOL + 0.2)
    # Les corniches de chaque étage, les appuis et les arcs des fenêtres, les pilastres : ce que la lune accroche.
    pas = 0.75
    for j in range(n + 1):
        y = SOL - 0.2 + ETAGE * j
        for k in range(round(L / pas)):
            u = -L / 2 + pas * k
            if debout(u, y) and debout(u + pas, y):
                moulure.boite(u, u + pas, y - 0.12, y + 0.1, 0, 0.26 if j in (0, n) else 0.16, 'fhb')
                moulure.boite(u, u + pas, y - 0.3, y - 0.12, 0, 0.1, 'fb')
    for k in range(baies):
        m = -L / 2 + B * (k + 0.5)
        for j in range(n):
            y = SOL + ETAGE * j
            if not debout(m - 0.8, y + 3.1) or not debout(m + 0.8, y + 3.1):
                continue
            moulure.boite(m - 0.72, m + 0.72, y + 0.62, y + 0.75, 0, 0.17, 'fhbgd')
            arc = [(m + 0.62 * math.cos(PI * (1 - i / 8)), y + 2.5 + 0.44 * math.sin(PI * i / 8)) for i in range(9)]
            for (a, b), (c, e) in zip(arc, arc[1:]):
                x = lambda q, s, m=m, y=y: (m + (q[0] - m) * s, y + 2.5 + (q[1] - y - 2.5) * s)
                p, q, p2, q2 = (a, b), (c, e), x((a, b), 1.28), x((c, e), 1.28)
                moulure.poly([(*p, 0.09), (*q, 0.09), (*q2, 0.09), (*p2, 0.09)]); moulure.poly([(*p2, 0.09), (*q2, 0.09), (*q2, 0), (*p2, 0)])
            for s in (-1, 1):                                # un volet, ouvert ou de travers ; beaucoup sont partis
                x = bruit(nom, k, j, s)
                if x > (0.75 if loin else 0.55):
                    v = r.avec(mat='bois', teinte='jade' if bruit(nom, 'vo') > 0.5 else 'brun', usure=0.65, ton=0.42).place(m + s * 0.6, y + 0.8, 0.03, ry=-s * (8 + 60 * (x > 0.85)), rz=9 * (x - 0.7) * (x > 0.75))
                    v.boite(min(0, s * 0.55), max(0, s * 0.55), 0, 1.75, 0, 0.045, 'fhbgdr')
                    for q in range(0 if loin else 5):
                        v.avec(ton=0.3).boite(min(s * 0.06, s * 0.49), max(s * 0.06, s * 0.49), 0.14 + 0.32 * q, 0.38 + 0.32 * q, 0.045, 0.06, 'f')
            if not loin and chute < 0.4 and bruit(nom, k, j, 'cr') > 0.35:       # les petits bois qui restent
                g = r.avec(mat='bois', teinte='charbon', ton=0.2)
                g.boite(m - 0.03, m + 0.03, y + 0.75, y + 2.9, -0.2, -0.14, 'fgd'); g.boite(m - 0.56, m + 0.56, y + 1.75, y + 1.81, -0.2, -0.14, 'fhb')
    for k in range(travees + 1):
        u = min(L / 2 - 0.2, max(-L / 2 + 0.2, -L / 2 + T * k))
        for j in range(n):
            y = SOL + ETAGE * j
            if debout(u - 0.3, y + 3.3) and debout(u + 0.3, y + 3.3):
                moulure.boite(u - 0.2, u + 0.2, y, y + ETAGE - 0.5, 0, 0.11, 'fgd'); moulure.boite(u - 0.27, u + 0.27, y + ETAGE - 0.5, y + ETAGE - 0.3, 0, 0.17, 'fgdhb')
    # Les balcons de fer, au premier.
    for k in range(travees):
        m = -L / 2 + T * (k + 0.5)
        if bruit(nom, k, 'ba') < 0.55 or not debout(m - T / 2, SOL + 1.5) or not debout(m + T / 2, SOL + 1.5):
            continue
        l, g = T / 2 - 0.35, r.avec(mat='rouille', teinte='brut')
        moulure.boite(m - l, m + l, SOL - 0.02, SOL + 0.1, 0, 0.85, 'fhbgd')
        g.boite(m - l, m + l, SOL + 1.0, SOL + 1.06, 0.76, 0.82, 'fhrb')
        e = 0.7 if loin else 0.22
        for i in range(round(2 * l / e) + 1):
            g.barre((m - l + e * i, SOL + 0.1, 0.79), (m - l + e * i, SOL + 1.0, 0.79), 0.025)
    # Le fronton : un arc et deux boules, si le milieu tient encore.
    if souffle != 'ouvert' and debout(-1.6, H) or (souffle != 'ouvert' and haut(-1.4) > H - 0.3 and haut(1.4) > H - 0.3):
        q = 9
        arc = [(1.5 * math.cos(PI * (1 - i / q)), H - 0.05 + 0.95 * math.sin(PI * i / q)) for i in range(q + 1)]
        for z, sens in ((0.0, 1), (-0.3, -1)):
            r.poly([(x, y, z) for x, y in (arc if sens < 0 else arc[::-1])])
        for (a, b), (c, e) in zip(arc, arc[1:]):
            moulure.poly([(a, b, 0.1), (c, e, 0.1), (c, e, -0.35), (a, b, -0.35)]); moulure.poly([(a, b - 0.22, 0.1), (c, e - 0.22, 0.1), (c, e, 0.1), (a, b, 0.1)])
        moulure.place(0, H + 0.88, -0.12).tour([(0.16, 0), (0.1, 0.12), (0.22, 0.3), (0.2, 0.46), (0.03, 0.66)], 9)
    # Les murs de côté, qui descendent vers le fond ; les planchers qui restent, en porte-à-faux ; au fond, le noir des maisons fermées.
    P = 9.0
    for s in (-1, 1):
        if ('g' if s < 0 else 'd') not in flancs:
            continue
        h0 = haut(s * (L / 2 - 0.2)) - 0.4
        pente = 0.12 + 0.55 * chute
        fin = lambda w: h0 - pente * w - 1.1 * chute * onde(0.7 * w, 2, (nom, s))
        r.avec(mat='brique', teinte='ciment', usure=0.5, ton=0.42).place(s * L / 2, 0, -P / 2, ry=90 * s).mur(P, H - y0, 0.3, lambda u, y, s=s: 1 if y < fin(P / 2 + s * u) else 2, dos={'mat': 'enduit', 'teinte': teinte}, u0=-P / 2, y0=y0, cu=0.75, cy=0.6)
    noir = r.avec(mat='bois', teinte='charbon', usure=NEUF, ton=0.05, mousse=0.0)
    entier = min(haut(-L / 2 + 0.3), haut(0), haut(L / 2 - 0.3))
    if souffle == 'ouvert':
        chambres(r, nom, L, n, haut, casse)
    elif entier > SOL + 1.2 and not souffle:
        fond = min(entier - 0.5, SOL + ETAGE * n)
        noir.boite(-L / 2 + 0.05, L / 2 - 0.05, 4.4, fond, -2.2, -2.1, 'f', pas=4)
        r.avec(mat='beton', teinte='ciment', ton=0.4).boite(-L / 2 + 0.05, L / 2 - 0.05, fond - 0.02, fond, -P, -0.35, 'h', pas=3)
    if pied == 'plein':
        noir.boite(-L / 2 + 0.05, L / 2 - 0.05, 0, 4.4, -1.6, -1.5, 'f', pas=4)
    bois = r.avec(mat='bois', teinte='brun', usure=0.65, ton=0.4)
    for j in range(1, n + 1):                                # les solives nues dépassent là où l'étage est ouvert
        y = SOL - 0.3 + ETAGE * j
        for k in range(round(L / 0.7)):
            u = -L / 2 + 0.7 * (k + 0.5)
            if souffle != 'ouvert' and y > entier - 0.4 and y < haut(u) and bruit(nom, j, k, 'so') > 0.25:
                bois.place(u, y, -0.3, rx=14 * bruit(nom, j, k, 'sp') * chute).boite(-0.06, 0.06, 0, 0.18, -1 - 3.5 * bruit(nom, j, k, 'sl'), 0, 'frgdhb')
    # Ce qui pousse dessus : des lierres qui tombent des crêtes, un figuier sur une corniche.
    f = r.avec(mat='feuille', teinte='vert')
    for k in range(int(L * (0.45 if loin else 1.3))):
        u = L * (bruit(nom, k, 'lu') - 0.5)
        y1 = haut(u) - 0.1 if bruit(nom, k, 'lh') > 0.4 else SOL + ETAGE * int(n * bruit(nom, k, 'lj'))
        if souffle == 'ouvert':                              # la façade n'est plus là pour le porter : il tombe de la corniche
            y1 = SOL + 0.2
        if y1 > haut(u):
            continue
        long = 0.8 + 3.0 * bruit(nom, k, 'll') ** 2
        for i in range(int(6 * long)):
            f.avec(ton=0.26 + 0.2 * bruit(k, i)).feuille((u + 0.5 * (bruit(nom, k, i, 'x') - 0.5), y1 - long * i / (6 * long), 0.1 + 0.12 * bruit(k, i, 'z')), (bruit(k, i, 'd') - 0.5, -0.7, 0.5), 0.3, 0.42, souple=0.5)
    if chute > 0.3 and souffle != 'ouvert':
        u = casse * L * 0.28
        y = haut(u) - 0.2
        e = r.avec(mat='ecorce', teinte='brut')
        for k in range(6):
            a = 1.05 * k
            c = V((u + 0.9 * math.cos(a), y + 1.3 + 0.8 * bruit(nom, k, 'fh'), -0.2 + 0.8 * math.sin(a)))
            e.tube([(u, y, -0.15), (u + 0.3 * math.cos(a), y + 0.8, -0.15), c], [0.09, 0.06, 0.02], 5)
            for i in range(16):
                q = V([bruit(nom, k, i, x) * 2 - 1 for x in 'uvw'])
                f.avec(ton=0.24 + 0.24 * max(0, q.y)).feuille(c + q * 0.7, q + V((0, 0.2, 0)), 0.34, 0.5, souple=0.6)
        for k in range(4):                                   # ses racines tiennent le mur
            e.tube([(u + 0.1 * k, y, 0.02), (u + 0.35 * (k - 1.5), y - 1.6, 0.05), (u + 0.5 * (k - 1.5), y - 2.6 - 1.6 * bruit(nom, k, 'r'), 0.03)], [0.06, 0.04, 0.012], 5)
        for k in range(int(26 * chute)):                     # au pied, ce qui est tombé
            x, z = u + 5 * (bruit(nom, k, 'gx') - 0.5), 0.3 + 1.6 * bruit(nom, k, 'gz') ** 2
            if abs(x) < L / 2 - 0.4:
                eclat(r.place(x, 0.1, z, ry=360 * bruit(nom, k, 'gr'), rz=40 * (bruit(nom, k, 'gi') - 0.5)), 0.7 * (0.4 + bruit(nom, k, 'gs')), 0.35, 0.5, (nom, k), 'brique' if k % 3 else 'enduit')
    if pied != 'haut' and bruit(nom, 'en') > 0.3:            # une enseigne debout, pendue à son fer, sans un mot
        u = -L / 2 + T
        if debout(u, SOL + 2.6):
            e = r.avec(mat='bois', teinte=('laque', 'jade', 'indigo')[int(3 * bruit(nom, 'ec'))], usure=0.5, ton=0.5).place(u, SOL + 0.2, 0.2, rx=0, rz=4 * (bruit(nom, 'ep') - 0.5))
            e.boite(-0.05, 0.05, 0, 2.3, 0.25, 0.95, 'frhbgd')
            e.avec(mat='rouille').barre((0, 2.45, -0.2), (0, 2.45, 1.0), 0.05)
    return o


def chambres(r, nom, L, n, haut, casse):
    """Les chambres d'une maison dont la façade est tombée : papier passé, un plancher qui pend, un lit au bord, une armoire, un cadre de travers."""
    bois, P = r.avec(mat='bois', teinte='brun', usure=0.6, ton=0.36), 4.2
    for j in range(n):
        y = SOL + ETAGE * j
        larg = [u for u in (-L / 2 + 0.3 * k for k in range(round(L / 0.3) + 1)) if haut(u) > y + 2.6]
        if len(larg) < 6:
            continue
        a, b = larg[0], larg[-1]
        pend = 0.9 if j == n - 1 else 0.35
        sol = lambda s, t, y=y, a=a, b=b, pend=pend: (a + (b - a) * s, y + 0.02 - pend * max(0, 0.55 - t) ** 1.5 * (0.4 + 1.2 * onde(3 * s, j, nom)), -0.3 - (P - 0.3) * t - 0.7 * (1 - t) * onde(5 * s, j + 3, nom))
        bois.nappe(lambda s, t: sol(s, t), 10, 5, b - a, P)
        bois.avec(ton=0.22).nappe(lambda s, t: V(sol(1 - s, t)) - V((0, 0.16, 0)), 10, 5, b - a, P)
        for k in range(round((b - a) / 0.8)):                # les solives, cassées net
            u = a + 0.8 * (k + 0.5)
            bois.boite(u - 0.06, u + 0.06, y - 0.3, y - 0.12, -P, -0.2 - 1.1 * bruit(nom, j, k, 'so'), 'fgdb', pas=2)
        teintes = ('jade', 'chair', 'indigo', 'ocre')
        milieu = a + (b - a) * (0.42 + 0.2 * bruit(nom, j, 'mi'))
        for q, (c, e) in enumerate(((a, milieu), (milieu, b))):          # deux pièces, chacune son papier
            t = r.avec(mat='enduit', teinte=teintes[(j + 2 * q + int(4 * bruit(nom))) % 4], usure=0.72, mousse=0.35, ton=0.42)
            t.boite(c, e, y, y + ETAGE - 0.35, -P - 0.1, -P, 'f', pas=0.9)
            if e - c > 1.8:
                r.avec(mat='bois', teinte='charbon', usure=NEUF, ton=0.05).boite(e - 1.25, e - 0.4, y, y + 2.1, -P, -P + 0.03, 'f')
                bois.place(c + 0.5 * (e - c), y + 1.6, -P + 0.05, rz=14).boite(-0.28, 0.28, -0.2, 0.2, 0, 0.04, 'fhbgd')
        r.avec(mat='enduit', teinte=teintes[(j + int(4 * bruit(nom))) % 4], usure=0.75, ton=0.38).boite(milieu - 0.08, milieu + 0.08, y, y + ETAGE - 0.35, -P, -1.2 - 1.2 * bruit(nom, j, 'cl'), 'fgd', pas=0.9)
        if j % 2 == 0:                                       # le lit, une jambe dans le vide
            l = bois.avec(teinte='laque', ton=0.3).place(a + 1.4, y + 0.02, -1.5, rx=9, ry=12)
            l.boite(-0.6, 0.6, 0.35, 0.47, -1.0, 1.0, 'frgdhb')
            for x in (-0.55, 0.55):
                for z in (-0.95, 0.95):
                    l.boite(x - 0.04, x + 0.04, 0, 1.5 if z < 0 else 0.7, z - 0.04, z + 0.04, 'frgdh')
            l.avec(mat='toile', teinte='chair', usure=0.7, ton=0.45).nappe(lambda s, t: (-0.66 + 1.3 * s, 0.5 - 0.5 * max(0, t - 0.75) * 3 + 0.03 * math.sin(9 * s), -0.9 + 2.2 * t), 4, 7, 1.3, 2.2)
        else:
            w = bois.avec(ton=0.3).place(b - 1.3, y, -P + 0.5, rz=-6)
            w.boite(-0.55, 0.55, 0, 1.9, -0.35, 0.35, 'fgdh'); w.avec(ton=0.5).boite(-0.02, 0.02, 0.1, 1.8, 0.35, 0.37, 'f')


def pilier(nom, H, d):
    """Un pilier d'arcade : socle de granit, fût d'enduit, chapiteau."""
    o = Objet(nom, d)
    r = Rep(o, mat='enduit', teinte='peinture', usure=0.6, mousse=0.5, ton=0.5)
    r.bloc(-0.24, 0.24, 1.1, 3.2, -0.24, 0.24, 0.03, 'frgd', pas=1.4)
    r.avec(teinte='terre', mousse=0.7, ton=0.27).bloc(-0.24, 0.24, 0.55, 1.1, -0.24, 0.24, 0.03, 'frgd')
    r.avec(mat='dalle', teinte='brut').bloc(-0.31, 0.31, 0, 0.6, -0.31, 0.31, 0.03, 'frgdh')
    for y, e in ((2.92, 0.29), (3.06, 0.33)):
        r.avec(teinte='ivoire', ton=0.58).bloc(-e, e, y, y + 0.12, -e, e, 0.02)
    return o


def cloison(nom, L, H, ep, d):
    """Un mur de boutique ou son linteau : enduit sale, plinthe de granit, un cadre de bois aux bouts."""
    o = Objet(nom, d)
    r = Rep(o, mat='enduit', teinte='peinture', usure=0.66, mousse=0.5, ton=0.46)
    crue = 1.1 if H > 2.5 else 0
    r.boite(-L / 2, L / 2, crue, H, -ep / 2, ep / 2, 'frgdb', pas=1.5)
    if crue:                                                 # la vase est montée jusque-là
        r.avec(teinte='terre', mousse=0.7, ton=0.27).boite(-L / 2, L / 2, 0.4, crue, -ep / 2, ep / 2, 'frgd', pas=0.8)
    if H > 2.5:
        r.avec(mat='dalle', teinte='brut').boite(-L / 2, L / 2, 0, 0.45, -ep / 2 - 0.03, ep / 2 + 0.03, 'frgdh', pas=1.5)
        for s in (-1, 1):
            if L > 0.7:
                r.avec(mat='bois', teinte='brun', ton=0.4).boite(s * L / 2 - 0.09, s * L / 2 + 0.09, 0.45, 2.6, -ep / 2 - 0.05, ep / 2 + 0.05, 'frgdh')
    else:
        r.avec(mat='bois', teinte='brun', ton=0.4).boite(-L / 2, L / 2, 0, 0.18, -ep / 2 - 0.05, ep / 2 + 0.05, 'frhb')
    return o


def plafond(nom, L, P, d):
    """Le plancher de l'étage, vu d'en dessous : des poutres, des planches, un trou par où tombe la lune."""
    o = Objet(nom, d)
    r = Rep(o, mat='enduit', teinte='peinture', usure=0.7, ton=0.4)
    r.boite(-L / 2, L / 2, 0, 0.4, -P / 2, P / 2, 'b', pas=2)
    r.avec(mat='vase', teinte='terre', ton=0.35).boite(-L / 2, L / 2, 0, 0.4, -P / 2, P / 2, 'h', pas=3)
    for k in range(round(L / 1.6)):
        x = -L / 2 + 1.6 * (k + 0.5)
        r.avec(mat='bois', teinte='brun', ton=0.4).boite(x - 0.09, x + 0.09, -0.2, 0, -P / 2, P / 2, 'fgdb', pas=2.5)
    return o


def reverbere(nom, penche, d):
    """Un réverbère de fonte de l'avenue, mort, couché vers +x par le souffle : un fût, deux bras, un globe qui reste, l'autre par terre, une liane."""
    o = Objet(nom, d)
    r = Rep(o, mat='rouille', teinte='vert-de-gris', usure=0.6, ton=0.42)
    r.avec(mat='verre', teinte='ivoire', ton=0.45).place(1.9, 0.16, 0.4, rz=70).tour([(0.06, 0), (0.2, 0.12), (0.22, 0.24), (0.14, 0.36)], 10)
    r = r.place(rz=-penche)
    f = r.avec(mat='feuille', teinte='vert')
    for k in range(70):
        y, a = 4.6 * bruit(nom, k) ** 1.5, 2.4 * k
        f.avec(ton=0.22 + 0.24 * bruit(nom, k, 't')).feuille((0.12 * math.cos(a), y, 0.12 * math.sin(a)), (math.cos(a), -0.5, math.sin(a)), 0.15, 0.24, souple=0.5)
    r.tour([(0.26, 0), (0.26, 0.2), (0.17, 0.32), (0.13, 1.0), (0.16, 1.05), (0.09, 1.2), (0.065, 4.6), (0.11, 4.65), (0.05, 4.8), (0.02, 5.25)], 10)
    for s in (-1, 1):
        r.tube([(0, 4.3, 0), (s * 0.35, 4.62, 0), (s * 0.72, 4.6, 0), (s * 0.78, 4.42, 0)], 0.03, 6)
        if s > 0:
            r.avec(mat='verre', teinte='ivoire', ton=0.5).place(s * 0.78, 3.98, 0).tour([(0.06, 0), (0.2, 0.12), (0.22, 0.24), (0.12, 0.42), (0.05, 0.44)], 10)
        r.place(s * 0.78, 4.4, 0).tour([(0.12, 0), (0.09, 0.05), (0.03, 0.09)], 8)
    return o


def cordes_de_fete(nom, L, d):
    """D'un balcon à l'autre, au-dessus de l'avenue : la corde d'une fête qui n'a pas eu lieu, ses lanternes éteintes et ses fanions passés."""
    o = Objet(nom, d)
    r = Rep(o, mat='ecorce', teinte='corde', ton=0.4)
    y = lambda u: -1.5 * (1 - (2 * u / L) ** 2)
    r.tube([(L * (k / 14 - 0.5), y(L * (k / 14 - 0.5)), 0) for k in range(15)], 0.018, 4)
    for k in range(13):
        u = L * ((k + 1) / 14 - 0.5)
        if k % 3 == 1 and bruit(nom, k) > 0.25:
            lanterne(r.place(u, y(u), 0, rz=16 * (bruit(nom, k, 'z') - 0.5)), (nom, k), 0.24, eteinte=True)
        elif bruit(nom, k, 'f') > 0.35:
            t = r.avec(mat='toile', teinte=('chair', 'ocre', 'jade')[k % 3], usure=0.7, ton=0.4)
            h = 0.5 + 0.4 * bruit(nom, k, 'h')
            t.nappe(lambda a, b: (u + (a - 0.5) * 0.42 * (1 - 0.7 * b), y(u) - h * b, 0.05 * math.sin(5 * b)), 2, 4, 0.42, h, souple=lambda a, b: 0.8 * b)
    return o

