# Le temple sur la colline (niveau 3, #123) : ce que chaque bloc de la carte devient, et ses objets. La carte est écrite dans src/partie/temple.ts ; temple.py y lit les cotes et pose ces modèles.
# Une création : ni statue, ni personnage, ni inscription. Terrasses, brique grise, colonnes rouges, tuiles vertes et pignons arrondis viennent des temples de Canton (docs/EPOQUE.md).
# Origine : au pied de la pièce, au milieu, sa longueur le long de x ; pour un sol, le dessus est à y = 0. Une pièce est faite à la taille exacte de son bloc.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import caisse, fiche, perche
from objets_village import carre, lanterne, lattes_sol, rangs

PI = math.pi


# --- Les sols ------------------------------------------------------------------------------------------------------------------------------
def terre(nom, L, P, d, pre=False, vert=False):
    """Un carré de terre battue : plat aux bords, pour rejoindre les autres. `pre` : personne n'y marche, l'herbe l'a repris ; `vert` : jusqu'à la terre."""
    o = Objet(nom, d)
    if pre:
        f = Rep(o, mat='feuille', teinte='herbe')
        for k in range(int((7 if vert else 4) * L * P)):
            a, x, z = 6.28 * bruit(nom, k, 'a'), L * (bruit(nom, k, 'x') - 0.5), P * (bruit(nom, k, 'z') - 0.5)
            f.avec(ton=0.3 + 0.26 * bruit(nom, k)).feuille((x, -0.04, z), (0.6 * math.cos(a), 1, 0.6 * math.sin(a)), 0.09, 0.2 + 0.26 * bruit(k, 'l'), pli=0.5, souple=0.5)
    if not pre and 'loin' not in nom:  # un chemin : des cailloux, des feuilles mortes, l'herbe que les pas ont laissée
        f = Rep(o, mat='feuille', teinte='herbe')
        for k in range(int(1.6 * L * P)):
            a, x, z = 6.28 * bruit(nom, k, 'a'), (L - 0.3) * (bruit(nom, k, 'x') - 0.5), (P - 0.3) * (bruit(nom, k, 'z') - 0.5)
            if k % 3 == 0:
                f.avec(mat='dalle', teinte='brut', ton=0.3 + 0.2 * bruit(k)).place(x, 0.0, z, ry=360 * bruit(k, 'c')).bloc(-0.05, 0.06, -0.02, 0.035, -0.04, 0.05, 0.015, 'frgdh')
            elif k % 3 == 1:
                f.avec(teinte='brun', ton=0.3 + 0.2 * bruit(k)).feuille((x, 0.045, z), (math.cos(a), 0.05, math.sin(a)), 0.09, 0.15, souple=0.0)
            else:
                for g in range(4):
                    f.avec(ton=0.28 + 0.2 * bruit(k, g)).feuille((x, -0.03, z), (0.7 * math.cos(a + 1.6 * g), 1, 0.7 * math.sin(a + 1.6 * g)), 0.05, 0.1 + 0.1 * bruit(k, g, 'l'), pli=0.5)
    r = Rep(o, mat='mousse', teinte='herbe', usure=0.2, mousse=0.6, ton=0.34) if vert else Rep(o, mat='vase', teinte='terre', usure=0.3, mousse=0.6, ton=0.5)
    r.nappe(lambda s, t: ((s - 0.5) * L, 0.05 * math.sin(PI * s) * math.sin(PI * t) * (onde(5 * s, 5 * t, nom) - 0.35), (0.5 - t) * P), 5, 5, L, P, mousse=lambda s, t: 0.35 + 0.5 * onde(3 * s, 3 * t, nom + 'm') * math.sin(PI * s) * math.sin(PI * t))
    return o


def dalles(nom, L, P, d, grand=1.0, ton=0.5):
    """Des dalles de granit, chacune un peu plus haute ou plus claire que sa voisine, de l'herbe dans quelques joints."""
    o = Objet(nom, d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.42, mousse=0.45, ton=ton)
    ch = r.charte()
    r.avec(mat='vase', teinte='terre', ton=0.3).poly([(-L / 2, -0.03, P / 2), (L / 2, -0.03, P / 2), (L / 2, -0.03, -P / 2), (-L / 2, -0.03, -P / 2)])
    for i, (a, b) in enumerate(rangs(P, 0.62 * grand)):
        decale = 0.5 * (i % 2)
        n = max(1, round(L / grand))
        xs = [-L / 2] + [x for x in (-L / 2 + L * (k + decale) / n for k in range(1 - (i % 2), n)) if -L / 2 + 0.05 < x < L / 2 - 0.05] + [L / 2]
        for k, (u, v) in enumerate(zip(xs, xs[1:])):
            carre(r, ch, (0, -0.012 * bruit(nom, i, k), 0), (1, 0, 0), (0, 0, -1), u + 0.012, v - 0.012, -b + 0.012, -a - 0.012, ton=0.22 * (bruit(nom, i, k, 't') - 0.5))
    f = r.avec(mat='feuille', teinte='herbe', ton=0.45)
    for q in range(7 if bruit(nom, 'h') > 0.4 else 0):
        x, z, a = L * (bruit(nom, q, 'x') - 0.5) * 0.9, rangs(P, 0.62 * grand)[int(bruit(nom, q, 'z') * round(P / (0.62 * grand)))][0], 6.28 * bruit(nom, q)
        if abs(z) < P / 2 - 0.1:
            for j in range(3):
                f.feuille((x, -0.02, z), (0.5 * math.cos(a + 2 * j), 1, 0.5 * math.sin(a + 2 * j)), 0.03, 0.13)
    return o


def socle(nom, L, H, d):
    """Le flanc d'une terrasse ou d'un quai : des assises de granit, un bandeau en haut. Dehors en +z, le dessus à y = 0."""
    o = Objet(nom, d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.5, mousse=0.6, ton=0.42)
    ch = r.charte()
    for i, (a, b) in enumerate(rangs(H - 0.18, 0.42)):
        a, b = a - H / 2 - 0.09, b - H / 2 - 0.09
        n = max(1, round(L / 1.1))
        xs = [-L / 2] + [x for x in (-L / 2 + L * (k + 0.5 * (i % 2)) / n for k in range(1 - (i % 2), n)) if abs(x) < L / 2 - 0.05] + [L / 2]
        for k, (u, v) in enumerate(zip(xs, xs[1:])):
            carre(r, ch, (0, 0, -0.02 - 0.02 * bruit(nom, i, k)), (1, 0, 0), (0, 1, 0), u + 0.008, v - 0.008, a + 0.008, b - 0.008, ton=0.2 * (bruit(nom, i, k, 't') - 0.5))
    r.avec(mat='vase', ton=0.2).poly([(-L / 2, -H, -0.045), (L / 2, -H, -0.045), (L / 2, 0, -0.045), (-L / 2, 0, -0.045)])
    r.avec(ton=0.58, mousse=0.4).bloc(-L / 2, L / 2, -0.18, 0, -0.35, 0.05, 0.015, 'fhb')
    return o


def marches(nom, L, H, P, d, rondins=False):
    """Une volée de L au sol qui monte de H vers +x, large de P. La partie marche sur une rampe : le milieu de chaque marche est dessus."""
    o = Objet(nom, d)
    n = max(2, round(H / 0.167))
    r = Rep(o, mat='dalle', teinte='brut', usure=0.5, mousse=0.45, ton=0.52)
    if rondins:
        n = round(H / 0.22)
        r = r.avec(mat='vase', teinte='terre', mousse=0.6)
    dessus, devant = r.charte(), r.charte()
    for k in range(n):
        x0, x1, y = -L / 2 + L * k / n, -L / 2 + L * (k + 1) / n, H * (k + 0.5) / n
        bas = H * (k - 0.5) / n if k else 0
        t = 0.16 * (bruit(nom, k) - 0.5)
        carre(r, dessus, (0, y, 0), (0, 0, -1), (-1, 0, 0), -P / 2, P / 2, -x1, -x0, ton=t + 0.05)
        carre(r, devant, (x0, 0, 0), (0, 0, 1), (0, 1, 0), -P / 2, P / 2, bas, y, ton=t - 0.12)
        if rondins:                                          # de côté, la terre qu'on a tassée
            for s in (-1, 1):
                q = [(x0, -0.05, s * P / 2), (x1, -0.05, s * P / 2), (x1, y, s * P / 2), (x0, y, s * P / 2)]
                r.poly(q if s > 0 else q[::-1])
            r.avec(mat='ecorce', teinte='brun', ton=0.45).tube([(x0 + 0.05, y - 0.03, -P / 2), (x0 + 0.05, y - 0.02, P / 2)], 0.07, 6)
    carre(r, devant, (L / 2 - 0.004, 0, 0), (0, 0, 1), (0, 1, 0), -P / 2, P / 2, H * (n - 0.5) / n, H, ton=-0.12)   # la dernière contremarche
    return o


def cote_marches(nom, L, H, d):
    """Le flanc plein d'une volée : un triangle de pierre. Dehors en +z."""
    o = Objet(nom, d)
    Rep(o, mat='dalle', teinte='brut', usure=0.5, mousse=0.5, ton=0.44).poly([(-L / 2, -0.05, 0), (L / 2, -0.05, 0), (L / 2, H, 0), (-L / 2, 0.02, 0)])
    return o


def balustrade(nom, L, d, simple=False):
    """Un garde-corps de pierre d'un mètre : poteaux à bouton, main courante, panneaux ajourés."""
    o = Objet(nom, d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.45, mousse=0.5, ton=0.6)
    n = max(1, round(L / 1.9))
    r.bloc(-L / 2, L / 2, 0, 0.12, -0.1, 0.1, 0.015, 'frh')
    r.bloc(-L / 2, L / 2, 0.8, 0.9, -0.07, 0.07, 0.02)
    for k in range(n + 1):
        u = min(L / 2 - 0.1, max(-L / 2 + 0.1, -L / 2 + L * k / n))
        r.bloc(u - 0.09, u + 0.09, 0.12, 1.0, -0.09, 0.09, 0.015, 'frgdh')
        if not simple:
            r.place(u, 1.0, 0).tour([(0.05, 0), (0.09, 0.05), (0.085, 0.12), (0, 0.17)], 8)
    for k in range(n):
        a, b = -L / 2 + L * k / n + 0.12, -L / 2 + L * (k + 1) / n - 0.12
        if simple:
            for u in (0.33, 0.67):
                r.bloc(a + (b - a) * u - 0.05, a + (b - a) * u + 0.05, 0.12, 0.8, -0.05, 0.05, 0.01, 'frgd')
        else:                                                # un panneau plein en bas, trois balustres au-dessus
            r.avec(ton=0.5).boite(a, b, 0.12, 0.42, -0.04, 0.04, 'frh')
            for q in range(4):
                u = a + (b - a) * (q + 0.5) / 4
                r.place(u, 0.42, 0, mat='faience', teinte='vert-de-gris', usure=0.25).tour([(0.035, 0), (0.06, 0.12), (0.03, 0.24), (0.05, 0.38)], 7)
    return o


def garde_bambou(nom, L, d):
    o = Objet(nom, d)
    r = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.35, ton=0.52)
    for y in (0.5, 1.0):
        perche(r, (-L / 2, y, 0), (L / 2, y + 0.03, 0), 0.04, 6)
    n = max(1, round(L / 1.5))
    for k in range(n + 1):
        u = -L / 2 + 0.05 + (L - 0.1) * k / n
        perche(r, (u, -0.3, 0.05), (u + 0.03, 1.15, 0.05), 0.045, 6)
    return o


# --- Les murs --------------------------------------------------------------------------------------------------------------------------------
def fenetre(r, l, h, cle):
    """Une claire-voie de faïence verte dans un cadre de pierre, au nu du mur ; le noir derrière."""
    r.avec(mat='bois', teinte='charbon', ton=0.12, usure=NEUF).boite(-l / 2, l / 2, 0, h, 0, 0.012, 'f')
    c = r.avec(mat='dalle', ton=0.62)
    for a in ((-l / 2 - 0.1, l / 2 + 0.1, -0.1, 0.0), (-l / 2 - 0.1, l / 2 + 0.1, h, h + 0.1), (-l / 2 - 0.1, -l / 2, 0, h), (l / 2, l / 2 + 0.1, 0, h)):
        c.bloc(*a, 0, 0.07, 0.012, 'fgdhb')
    v = r.avec(mat='faience', teinte='vert-de-gris', usure=0.25, ton=0.62)
    n, m = max(2, round(l / 0.36)), max(2, round(h / 0.36))
    for i in range(n):
        for j in range(m):
            x, y, a, b = -l / 2 + l * (i + 0.5) / n, h * (j + 0.5) / m, l / n / 2, h / m / 2
            for p, q in (((-a, 0), (0, b)), ((0, b), (a, 0)), ((a, 0), (0, -b)), ((0, -b), (-a, 0))):
                v.barre((x + p[0], y + p[1], 0.035), (x + q[0], y + q[1], 0.035), 0.035, 0.05)


def mur_brique(nom, L, H, ep, d, ouvert=True):
    """Brique grise sur un pied de granit, une frise peinte sous le toit ; les deux faces sont pareilles."""
    o = Objet(nom, d)
    b = Rep(o, mat='brique', teinte='ciment', usure=0.34, mousse=0.35, ton=0.52)
    g = b.avec(mat='dalle', teinte='brut', ton=0.52, mousse=0.5)
    e = ep / 2
    for s in (0, 180):
        r, q = b.place(ry=s), g.place(ry=s)
        r.rect((-L / 2, 0.8, e - 0.03), (L / 2, 0.8, e - 0.03), (-L / 2, H - 0.5, e - 0.03), 1.4)
        for k, (u, v) in enumerate(rangs(L, 1.3)):
            q.avec(ton=0.44 + 0.14 * bruit(nom, s, k)).bloc(u + 0.005, v - 0.005, 0, 0.8, 0, e, 0.015, 'fh')
        q.avec(ton=0.62).boite(-L / 2, L / 2, H - 0.54, H - 0.46, 0, e, 'fhb')
        r.avec(mat='enduit', teinte='ivoire', usure=0.45, ton=0.6).rect((-L / 2, H - 0.46, e - 0.03), (L / 2, H - 0.46, e - 0.03), (-L / 2, H, e - 0.03), 1.4)
        for k in range(max(1, round(L / 0.8))):              # la frise : des vagues bleues et ocre, sans figure
            n = max(1, round(L / 0.8))
            x = -L / 2 + L * (k + 0.5) / n
            r.avec(mat='enduit', teinte='indigo' if k % 2 else 'laque', usure=0.4).poly([(x - 0.28, H - 0.34, e - 0.022), (x, H - 0.4, e - 0.022), (x + 0.28, H - 0.34, e - 0.022), (x + 0.12, H - 0.12, e - 0.022), (x - 0.12, H - 0.12, e - 0.022)])
        if ouvert and L > 2.5 and H > 3:
            for k in range(max(1, round(L / 4.5))):
                n = max(1, round(L / 4.5))
                fenetre(r.place(-L / 2 + L * (k + 0.5) / n, 1.35, e - 0.03), min(1.5, L / n - 1.2), 1.15, (nom, k))
    for s in (-1, 1):                                        # les bouts, vus dans les portes
        g.avec(ton=0.58).bloc(s * L / 2 - 0.02 - 0.1 * (s > 0), s * L / 2 + 0.02 + 0.1 * (s < 0), 0, H, -e, e, 0.012, 'frgd')
    return o


def portail(d):
    """Le portail au-dessus de la porte sud, qu'on voit du quai : quatre poteaux plaqués au mur, et entre deux toits (posés à part) une claire-voie et une grande planche nue dans son cadre doré. y = 0 : la cour ; dehors en +z."""
    o = Objet('portail', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.35, mousse=0.2, ton=0.66)
    for x in (-3.35, 3.35):
        for z in (-0.42, 0.42):
            r.place(x, 0, z).tour([(0.0, 0.3), (0.15, 0.3), (0.14, 4.5), (0, 4.5)], 12)
            r.avec(mat='dalle', teinte='brut', ton=0.55).place(x, 0, z).tour([(0.24, 0), (0.26, 0.12), (0.17, 0.3)], 12)
    for z in (-0.42, 0.42):
        r.bloc(-3.9, 3.9, 4.0, 4.24, z - 0.09, z + 0.09, 0.02, pas=2)
    for x in (-2.9, 2.9):                                    # l'étage entre les deux toits
        r.bloc(x - 0.13, x + 0.13, 6.2, 8.5, -0.5, 0.5, 0.02)
    r.avec(teinte='noyer', ton=0.4).boite(-2.8, 2.8, 6.4, 8.45, -0.3, 0.3, 'fr', pas=2)
    for s in (0, 180):
        q = r.place(ry=s)
        q.avec(teinte='laiton', usure=0.25, ton=0.75).bloc(-1.5, 1.5, 7.0, 8.35, 0.32, 0.44, 0.03)
        q.avec(teinte='charbon', ton=0.3).boite(-1.36, 1.36, 7.12, 8.23, 0.4, 0.455, 'f')
        for k in range(6):
            for g in (-1, 1):
                q.avec(teinte='laiton', ton=0.62).barre((g * (1.62 + 0.2 * k), 7.0, 0.33), (g * (1.62 + 0.2 * k), 8.4, 0.33), 0.03)
    return o


def linteau(nom, L, H, ep, d, riche=False):
    """Au-dessus d'une porte : une poutre rouge ; à la grande salle, une claire-voie dorée au-dessus."""
    o = Objet(nom, d)
    e = ep / 2
    r = Rep(o, mat='bois', teinte='laque', usure=0.35, mousse=0.25, ton=0.68)
    r.boite(-L / 2, L / 2, 0, 0.22, -e, e, 'frhb', pas=2)
    if riche:
        r.boite(-L / 2, L / 2, H - 0.16, H, -e, e, 'frhb', pas=2)
        g = r.avec(teinte='laiton', usure=0.3, ton=0.72)
        r.avec(teinte='charbon', ton=0.15).boite(-L / 2, L / 2, 0.22, H - 0.16, -0.01, 0.01, 'fr')
        for k, (a, b) in enumerate(rangs(L, 0.42)):
            m, h0, h1 = (a + b) / 2, 0.22, H - 0.16
            for s in (-1, 1):
                for p, q in (((a, (h0 + h1) / 2), (m, h1)), ((m, h1), (b, (h0 + h1) / 2)), ((b, (h0 + h1) / 2), (m, h0)), ((m, h0), (a, (h0 + h1) / 2))):
                    g.barre((*p, s * 0.06), (*q, s * 0.06), 0.035)
    elif H > 0.3:
        r.avec(mat='brique', teinte='ciment', usure=0.34, ton=0.5).boite(-L / 2, L / 2, 0.22, H, -e + 0.03, e - 0.03, 'frh', pas=1.4)
    return o


def enceinte(nom, L, H, ep, d, troue=False):
    """Le mur du temple : enduit ocre rouge fané, pied de pierre, chaperon de tuiles vertes. Troué : son pied a cédé."""
    o = Objet(nom, d)
    r = Rep(o, mat='enduit', teinte='laque', usure=0.5, mousse=0.5, ton=0.74)
    e = ep / 2
    haut = H - 0.32
    for s in (0, 180):
        q = r.place(ry=s)
        bas = 0.0 if troue else 0.5
        q.nappe(lambda a, b: ((a - 0.5) * L, bas + (haut - bas) * b + (0.12 * bruit(nom, round(a * 6)) if troue and b < 0.01 else 0), e - 0.03), 6 if troue else max(1, round(L / 1.6)), 3, L, haut - bas, usure=lambda a, b: 0.4 + 0.35 * onde(L * a, 3 * b, nom) + (0.3 if troue and b < 0.4 else 0))
        if not troue:
            for k, (u, v) in enumerate(rangs(L, 1.5)):
                q.avec(mat='dalle', teinte='brut', mousse=0.65, ton=0.4 + 0.14 * bruit(nom, s, k)).bloc(u + 0.005, v - 0.005, 0, 0.5, 0, e, 0.015, 'fh')
        t = q.avec(mat='tuile', teinte='jade', usure=0.4, mousse=0.6, ton=0.6)
        t.rect((-L / 2, haut, e + 0.16), (L / 2, haut, e + 0.16), (-L / 2, H, 0.0), 2)
        t.avec(ton=0.3).rect((L / 2, haut - 0.01, e + 0.15), (-L / 2, haut - 0.01, e + 0.15), (L / 2, haut + 0.02, 0), 2)
        for k, (u, v) in enumerate(rangs(L, 0.3)):
            t.avec(ton=0.66).tube([((u + v) / 2, haut + 0.02, e + 0.17), ((u + v) / 2, H + 0.02, 0.02)], 0.045, 5)
    r.avec(mat='tuile', teinte='jade', ton=0.5).tube([(-L / 2, H + 0.02, 0), (L / 2, H + 0.02, 0)], 0.09, 7, bouts=True)
    for s in (-1, 1):                                        # les bouts, vus dans les portes
        r.avec(mat='dalle', teinte='brut', ton=0.5).bloc(s * L / 2 - 0.06 * (s > 0), s * L / 2 + 0.06 * (s < 0), 0, haut + 0.04, -e, e, 0.01, 'frgd')
        q = r.avec(mat='tuile', teinte='jade', ton=0.4)
        pts = [(s * L / 2, haut, e + 0.16), (s * L / 2, haut, -e - 0.16), (s * L / 2, H, 0)]
        q.poly(pts if s > 0 else pts[::-1])
    if troue:
        r.avec(mat='brique', teinte='brut', usure=0.7).poly([(-L / 2, 0.02, e - 0.03), (-L / 2, 0.02, -e + 0.03), (L / 2, 0.02, -e + 0.03), (L / 2, 0.02, e - 0.03)])
    return o


def eboulis(d):
    """Ce qui est tombé au pied d'une brèche : des briques et un pan d'enduit, trop bas pour arrêter."""
    o = Objet('eboulis-temple', d)
    r = Rep(o, mat='brique', teinte='brut', usure=0.6, mousse=0.45, ton=0.5)
    for k in range(34):
        a, l = 6.28 * bruit('eb', k), 0.25 + 0.95 * bruit('eb', k, 'l')
        h = 0.05 + 0.07 * bruit('eb', k, 'h') * (1.4 - l)
        r.avec(mat='enduit' if k % 5 == 0 else 'brique', teinte='laque' if k % 5 == 0 else 'brut', ton=0.4 + 0.25 * bruit(k)).place(0.75 * l * math.cos(a), 0, l * math.sin(a), ry=360 * bruit(k, 'r'), rz=16 * (bruit(k, 'z') - 0.5)).bloc(-0.11, 0.11, -0.02, h, -0.055, 0.055, 0.012, 'frgdh')
    return o


def colonne(nom, H, d):
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.35, mousse=0.2, ton=0.74)
    r.avec(mat='dalle', teinte='brut', ton=0.58).tour([(0.33, 0), (0.33, 0.1), (0.25, 0.14), (0.31, 0.27), (0.3, 0.36), (0.24, 0.42)], 16)
    r.tour([(0.235, 0.42), (0.235, H * 0.5), (0.225, H - 0.3)], 16)
    r.avec(teinte='laiton', usure=0.25).tour([(0.245, H - 0.42), (0.245, H - 0.32)], 16)
    j = r.avec(teinte='jade', ton=0.6)
    for ry in (0, 90):                                       # les bras qui portent la poutre
        q = j.place(0, H, 0, ry=ry)
        q.bloc(-0.72, 0.72, -0.18, 0, -0.08, 0.08, 0.02)
        q.bloc(-0.42, 0.42, -0.34, -0.18, -0.08, 0.08, 0.02)
    return o


def charpente(d):
    """Les poutres de la grande salle, 26 × 19 m : sept fermes rouges, des pannes, la claire-voie entre le mur et le toit. y = 0 : le haut des murs."""
    o = Objet('charpente', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.35, mousse=0.15, ton=0.6)
    sous = lambda z: 3.2 * (1 - abs(z) / 13.6) - 0.42         # le dessous des chevrons, z depuis le faîte
    for x in (-13, -6.6, 6.6, 13):
        r.boite(x - 0.15, x + 0.15, -0.36, 0, -10, 9, 'gdhb', pas=3, long='w')
        for z, l in ((0, 5.2), (0, 2.4)):
            y = 0.95 if l > 5 else 1.85
            r.boite(x - 0.12, x + 0.12, y, y + 0.26, z - l, z + l, 'gdhbfr', pas=3, long='w')
            for s in (-1, 1):
                r.avec(teinte='jade').bloc(x - 0.14, x + 0.14, y - (0.95 if l > 5 else 0.64), y, z + s * (l - 0.5) - 0.16, z + s * (l - 0.5) + 0.16, 0.02, 'frgd')
    for z in (-9.6, -7.2, -5, -2.4, 0, 2.4, 5, 7.2, 8.6):
        y = sous(z)
        r.avec(teinte='noyer', ton=0.6).tube([(-13, y, z), (0, y, z), (13, y, z)], 0.12, 7)
    for z0, s in ((-10, -1), (9, 1)):                        # la claire-voie, au nord et au sud
        h = sous(z0) + 0.1
        g = r.avec(teinte='jade', ton=0.55)
        for k, (a, b) in enumerate(rangs(26, 0.55)):
            g.barre((a, 0, z0), (b, h, z0), 0.04); g.barre((b, 0, z0), (a, h, z0), 0.04)
        r.boite(-13, 13, h - 0.03, h + 0.07, z0 - 0.06, z0 + 0.06, 'frhb', pas=3)
    return o


def toit_pan(d):
    """Un des deux pans de la grande salle, 33,2 m de large, qui monte de 3,2 m vers +x sur 13,6 m : canaux de tuiles, chevrons dessous. y = 0 : son bord bas."""
    o = Objet('toit-pan', d)
    L, H, W = 13.6, 3.2, 33.2
    a, l = math.degrees(math.atan2(H, L)), math.hypot(L, H)
    b = Rep(o, mat='tuile', teinte='jade', usure=0.4, mousse=0.55, ton=0.6)
    r = b.place(0, H / 2, 0, rz=a)
    r.rect((-l / 2, 0, W / 2), (l / 2, 0, W / 2), (-l / 2, 0, -W / 2), 2.8)
    for k, (u, v) in enumerate(rangs(W, 0.46)):              # les rangs de tuiles canal
        r.avec(ton=0.6 + 0.14 * bruit('tp', k), mousse=0.35 + 0.5 * bruit('tm', k)).tube([(-l / 2 - 0.06, 0.03, (u + v) / 2), (0, 0.03, (u + v) / 2), (l / 2, 0.03, (u + v) / 2)], 0.075, 5)
        r.avec(mat='faience', teinte='vert-de-gris', usure=0.2, ton=0.6).place(-l / 2 - 0.07, 0.02, (u + v) / 2, rz=90).tour([(0.09, 0), (0.09, 0.03), (0, 0.035)], 8)
    c = r.avec(mat='bois', teinte='noyer', usure=0.35, mousse=0.1, ton=0.62)
    c.rect((l / 2, -0.12, W / 2), (-l / 2, -0.12, W / 2), (l / 2, -0.12, -W / 2), 2.8)
    for k, (u, v) in enumerate(rangs(W, 1.1)):
        c.avec(teinte='laque', ton=0.55).boite(-l / 2, l / 2, -0.26, -0.12, (u + v) / 2 - 0.06, (u + v) / 2 + 0.06, 'frb')
    c.avec(teinte='laque', ton=0.6).boite(-l / 2 - 0.05, -l / 2 + 0.02, -0.28, 0.0, -W / 2, W / 2, 'g', pas=3)
    return o


def faitage(d):
    """Le faîte de la grande salle, 32 m : un bandeau de faïence à claire-voie, une perle au milieu, des vagues aux deux bouts ; assez bas pour l'enjamber."""
    o = Objet('faitage', d)
    r = Rep(o, mat='faience', teinte='vert-de-gris', usure=0.28, mousse=0.35, ton=0.58)
    r.bloc(-16, 16, -0.12, 0.1, -0.2, 0.2, 0.03, pas=4)
    r.avec(teinte='verre-jaune', ton=0.62).bloc(-16, 16, 0.1, 0.3, -0.1, 0.1, 0.02, pas=4)
    r.avec(mat='tuile', teinte='jade').tube([(-16, 0.36, 0), (0, 0.36, 0), (16, 0.36, 0)], 0.1, 7, bouts=True)
    for s in (-1, 1):
        for k in range(3):
            x = s * (12.4 + 1.5 * k)
            r.avec(teinte='verre-bleu' if k % 2 else 'vert-de-gris', ton=0.6).tube([(x, 0.3, 0), (x + s * 0.5, 0.75 + 0.2 * k, 0), (x + s * 1.1, 0.85 + 0.25 * k, 0), (x + s * 1.25, 0.55 + 0.25 * k, 0)], [0.17, 0.14, 0.09, 0.02], 7)
    r.avec(teinte='verre-jaune', usure=0.15, ton=0.75).place(0, 0.4, 0).tour([(0.12, 0), (0.2, 0.08), (0.1, 0.16), (0.3, 0.42), (0.26, 0.66), (0, 0.82)], 14)
    return o


def pignon_oreille(d):
    """Le pignon arrondi des toits de Canton, au bout du toit, 27,2 m : un mur mince qui suit la pente et se bombe au milieu. Dehors en +z ; y = 0 : le bord bas du toit."""
    o = Objet('pignon-oreille', d)
    r = Rep(o, mat='brique', teinte='ciment', usure=0.36, mousse=0.45, ton=0.5)
    def haut(s):
        x = 27.2 * (s - 0.5)
        pente = 3.2 * (1 - abs(x) / 13.6)
        return pente + 0.5 + 1.5 * max(0.0, 1 - (abs(x) / 4.6) ** 4) ** 0.5
    bas = lambda s: 3.2 * (1 - abs(2 * s - 1)) - 0.34
    for z, tour in ((0.16, 0), (-0.16, 1)):
        g = (lambda s: 1 - s) if tour else (lambda s: s)
        r.avec(ton=0.5).nappe(lambda s, t: (27.2 * (g(s) - 0.5), bas(g(s)) + (haut(g(s)) - bas(g(s))) * t, z), 40, 1, 27.2, 1.8)
    P = [(27.2 * (k / 40 - 0.5), haut(k / 40), 0) for k in range(41)]
    for z in (-0.12, 0.12):
        r.avec(mat='tuile', teinte='jade', ton=0.52).tube([(x, y + 0.02, z) for x, y, _ in P], 0.12, 6, bouts=True)
    r.avec(mat='enduit', teinte='charbon', usure=0.3, ton=0.35).nappe(lambda s, t: (27.2 * (s - 0.5), haut(s) - 0.5 + 0.34 * t, 0.175), 40, 1, 27.2, 0.34)
    r.avec(mat='enduit', teinte='ivoire', usure=0.35, ton=0.62).nappe(lambda s, t: (27.2 * (s - 0.5), haut(s) - 0.58 + 0.06 * t, 0.18), 40, 1, 27.2, 0.06)
    return o


def pignon(d):
    """Sous le toit, le haut du mur de côté, 19 m, de part et d'autre du faîte (10 m au nord, 9 m au sud)."""
    o = Objet('pignon', d)
    r = Rep(o, mat='brique', teinte='ciment', usure=0.34, mousse=0.3, ton=0.5)
    h = lambda z: 3.2 * (1 - abs(z) / 13.6) - 0.3
    for x, n in ((0.17, 1), (-0.17, -1)):
        for a, b in ((-9.5, 0), (0, 9.5)):
            q = [(a, 0, x), (b, 0, x), (b, h(b), x), (a, h(a), x)]
            r.poly(q if n > 0 else q[::-1])
    return o


# --- La colline --------------------------------------------------------------------------------------------------------------------------------
def rocher(nom, L, H, P, d):
    """Un rocher qui remplit son bloc : arrondi en haut, enterré en bas, des arbustes dans ses fentes."""
    o = Objet(nom, d)
    r = Rep(o, mat='beton', teinte='ciment', usure=0.75, mousse=0.8, ton=0.42)
    def pt(s, t):
        a, v = 2 * PI * s, t * PI / 2
        c, q = math.cos(a), math.sin(a)
        k = (abs(c) ** 5 + abs(q) ** 5) ** -0.2             # presque un carré : on ne traverse pas le vide d'un coin
        b = 0.9 + 0.1 * math.sin(3 * a + 5 * bruit(nom)) * math.sin(5 * v + a) - 0.06 * (onde(6 * c + 9, 6 * q + 5 * t, nom))
        e = math.cos(v) ** 0.45 if t < 1 else 0.0
        return (L / 2 * c * k * b * e, H * (math.sin(v) ** 0.8) * (0.86 + 0.14 * onde(3 * c + 5, 3 * q + 5, nom)), P / 2 * -q * k * b * e)
    r.nappe(pt, 30, 9, 2 * (L + P) * 0.8, H * 1.3, mousse=lambda s, t: 0.5 + 0.5 * t)
    f = r.avec(mat='feuille', teinte='herbe', ton=0.4)
    for k in range(60):
        s, t = bruit(nom, k), 0.35 + 0.6 * bruit(nom, k, 't')
        p, a = V(pt(s, t)), 6.28 * bruit(nom, k, 'a')
        f.feuille(p, (math.cos(a) * 0.7, 0.8, math.sin(a) * 0.7), 0.1, 0.4 + 0.3 * bruit(nom, k, 'l'))
    return o


def falaise(nom, rang, d):
    """Un tiers de la paroi au nord, 50 m de long, 14 m au-dessus de la cour ; sa face est en z = 0, rien n'en dépasse. y = 0 : le sol à son pied."""
    o = Objet(nom, d)
    r = Rep(o, mat='beton', teinte='ciment', usure=0.8, mousse=0.75, ton=0.36)
    def pt(s, t):
        ici, y = 50 * (s - 0.5), 15 * t
        x = ici + 50 * rang                                  # le relief continue d'un tiers à l'autre
        creux = 1.5 * onde(x / 4.5, y / 5, 'f') + 0.7 * onde(x / 1.7, y / 2.2, 'g') + 0.12 * y + 3.4 * max(0, t - 0.75) * 4 * onde(x / 8, 3, 'h')
        return (ici, y - 0.6 + 2.5 * t * onde(x / 9, 1, 'k'), -creux)
    r.nappe(pt, 37, 9, 50, 15, mousse=lambda s, t: 0.45 + 0.5 * onde(14 * (s + rang), 6 * t, 'm'))
    f = r.avec(mat='feuille', teinte='herbe', ton=0.36)
    for k in range(140):
        s, t = bruit(nom, k), 0.2 + 0.8 * bruit(nom, k, 't') ** 0.7
        a = PI * bruit(nom, k, 'a')
        f.avec(ton=0.28 + 0.2 * bruit(k)).feuille(V(pt(s, t)), (math.cos(a) * 0.7, 0.35 if t < 0.9 else 1, 0.5 + 0.5 * math.sin(a)), 0.45, 1.1 + 0.9 * bruit(nom, k, 'l'))
    return o


def limon(nom, L, H, d):
    """Le muret qui borde le grand escalier, en gradins."""
    o = Objet(nom, d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.45, mousse=0.5, ton=0.5)
    P = 0.5 if 'large' in nom else 0.3
    r.boite(-L / 2, L / 2, 0, H - 0.14, -P / 2 + 0.03, P / 2 - 0.03, 'frgd', pas=1.5)
    r.avec(ton=0.62).bloc(-L / 2, L / 2, H - 0.14, H, -P / 2, P / 2, 0.025, 'frgdh')
    return o


def rampe_bambou(nom, L, H, P, d, pied=0.0):
    """La rampe des couvreurs : des claies de bambou sur des perches ; `pied` : la hauteur de son bas au-dessus du sol."""
    o = Objet(nom, d)
    a, l = math.degrees(math.atan2(H, L)), math.hypot(L, H)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.35, ton=0.52)
    r = b.place(0, H / 2, 0, rz=a)
    lattes_sol(r.avec(mat='bois', teinte='sciage'), l, P, 'r', 0.24, 0.02)
    for z in (-P / 2 + 0.12, 0, P / 2 - 0.12):
        perche(r, (-l / 2, -0.1, z), (l / 2, -0.1, z), 0.06, 6)
    for k in range(4):
        x = -L / 2 + L * (k + 0.7) / 4
        y = H * (x / L + 0.5) - 0.15
        for z in (-P / 2 + 0.1, P / 2 - 0.1):
            if pied + y > 0.3:
                perche(b, (x, -pied, z), (x, y, z), 0.055, 6)
        if pied + y > 1.2:
            perche(b, (x, -pied + 0.2, -P / 2 + 0.1), (x, y - 0.1, P / 2 - 0.1), 0.035, 5)
    return o


def plateforme(nom, L, P, haut, d):
    o = Objet(nom, d)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.45, mousse=0.35, ton=0.52)
    lattes_sol(b.avec(mat='bois', teinte='sciage'), L, P, 'p', 0.24, 0.02)
    for z in (-P / 2 + 0.12, P / 2 - 0.12):
        perche(b, (-L / 2, -0.1, z), (L / 2, -0.1, z), 0.06, 6)
    for x in (-L / 2 + 0.1, L / 2 - 0.1):
        for z in (-P / 2 + 0.1, P / 2 - 0.1):
            perche(b, (x, -haut, z), (x, -0.05, z), 0.06, 6)
        perche(b, (x, -haut + 0.3, -P / 2 + 0.1), (x, -0.3, P / 2 - 0.1), 0.035, 5)
    perche(b, (-L / 2 + 0.1, -haut + 0.3, P / 2 - 0.1), (L / 2 - 0.1, -0.3, P / 2 - 0.1), 0.035, 5)
    return o


def lotus(nom, d):
    """Une touffe de feuilles de lotus à fleur d'eau, quelques-unes dressées."""
    o = Objet(nom, d)
    f = Rep(o, mat='toile', teinte='jade', usure=0.2, mousse=0.6, ton=0.4)
    for k in range(13):
        a, l, t = 6.28 * bruit(nom, k), 1.7 * bruit(nom, k, 'l') ** 0.6, 0.2 + 0.16 * bruit(nom, k, 't')
        h = 0.015 + (0.35 * bruit(nom, k, 'h') if k % 3 == 0 else 0)
        q = f.avec(ton=0.3 + 0.25 * bruit(nom, k, 'c')).place(l * math.cos(a), h, l * math.sin(a), rx=10 * (h > 0.05), ry=360 * bruit(k))
        q.poly([(t * math.sin(6.28 * j / 9), 0.02 * (j % 2), t * math.cos(6.28 * j / 9)) for j in range(9)])
    return o


# --- Les objets ----------------------------------------------------------------------------------------------------------------------------------
def autel_temple(d):
    """L'autel de la grande salle : une longue table laquée, brûle-parfum, bougies éteintes, bols et fruits. Aucune image, aucune statue."""
    o = Objet('autel-temple', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.38, mousse=0.1, ton=0.72)
    r.bloc(-2.2, 2.2, 1.0, 1.1, -0.6, 0.6, 0.02)
    r.bloc(-2.1, 2.1, 0.12, 1.0, -0.5, 0.5, 0.02, 'frgd')
    g = r.avec(teinte='laiton', usure=0.25, ton=0.72)
    for k, (a, b) in enumerate(rangs(4.1, 0.82)):
        r.avec(teinte='noyer', ton=0.5).bloc(a + 0.08, b - 0.08, 0.28, 0.86, 0.5, 0.53, 0.015, 'fgdhb')
        g.place((a + b) / 2, 0.57, 0.53, rx=90).tour([(0.17, 0), (0.17, 0.02), (0.1, 0.03), (0, 0.045)], 12)
    r.avec(mat='toile', teinte='chair', usure=0.4, ton=0.5).nappe(lambda s, t: (3.0 * (s - 0.5), 1.115 - 0.4 * (1 - t), 0.615), 8, 1, 3.0, 0.4)
    c = r.avec(mat='rouille', teinte='cuivre', usure=0.3, ton=0.55).place(0, 1.1, 0.1)
    c.tour([(0.12, 0), (0.24, 0.1), (0.27, 0.24), (0.23, 0.3), (0.26, 0.34), (0.2, 0.34), (0, 0.28)], 14)
    for k in range(9):
        c.avec(mat='bois', teinte='brun').tube([(0.12 * math.cos(k), 0.28, 0.12 * math.sin(k)), (0.14 * math.cos(k), 0.5 + 0.12 * bruit(k), 0.14 * math.sin(k))], 0.005, 3)
    for s in (-1, 1):
        g.place(s * 0.75, 1.1, 0).tour([(0.13, 0), (0.05, 0.05), (0.03, 0.2), (0.09, 0.26), (0.02, 0.27)], 10)
        r.avec(mat='enduit', teinte='chair', usure=NEUF, ton=0.55).place(s * 0.75, 1.36, 0).tour([(0.035, 0), (0.035, 0.24), (0, 0.25)], 8)
        r.avec(mat='faience', teinte='porcelaine', usure=0.1, ton=0.7).place(s * 1.35, 1.1, 0.12).tour([(0.07, 0), (0.17, 0.06), (0.2, 0.1), (0, 0.05)], 12)
        for k in range(4):
            r.avec(mat='enduit', teinte='ocre', usure=0.1, ton=0.55).place(s * 1.35 + 0.07 * math.cos(1.6 * k), 1.17 + 0.05 * (k == 3), 0.12 + 0.07 * math.sin(1.6 * k)).tour([(0, 0), (0.05, 0.03), (0.055, 0.06), (0, 0.1)], 8)
        r.avec(mat='faience', teinte='verre-bleu', usure=0.15, ton=0.6).place(s * 1.9, 1.1, -0.1).tour([(0.09, 0), (0.15, 0.14), (0.13, 0.28), (0.06, 0.36), (0.09, 0.44)], 12)
    return o


def nattes(d):
    """Trois nattes, des couvertures roulées, un baluchon : là où dorment ceux du temple."""
    o = Objet('nattes', d)
    r = Rep(o, mat='vannerie', teinte='bambou', usure=0.4, mousse=0.1, ton=0.6)
    for k, (x, a) in enumerate(((-1.05, 4), (0.05, -3), (1.1, 6))):
        q = r.place(x, 0, 0.1 * (k - 1), ry=a)
        q.avec(ton=0.5 + 0.08 * k).nappe(lambda s, t: ((s - 0.5) * 0.86, 0.02 + 0.012 * math.sin(9 * t + k), (0.5 - t) * 1.8), 2, 6, 0.86, 1.8)
        q.avec(mat='coton', teinte=('indigo', 'drap', 'laque')[k], ton=0.55).tube([(-0.32, 0.1, -0.72), (0, 0.11, -0.74), (0.32, 0.1, -0.7)], [0.09, 0.105, 0.09], 8, bouts=True)
    r.avec(mat='toile', teinte='indigo', ton=0.5).place(0.6, 0.02, 0.95).tour([(0.1, 0), (0.2, 0.06), (0.21, 0.18), (0.08, 0.28), (0.12, 0.36)], 9)
    return o


def coffres(d):
    """Des caisses empilées qui servent de table à ceux du temple, 2 × 1,6 × 1,2 m."""
    o = Objet('coffres', d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.45, mousse=0.1, ton=0.55)
    caisse(r.place(-0.45, 0, 0), 1.05, 0.72, 1.5, d * 0.3, 'ca')
    caisse(r.place(0.55, 0, -0.3, teinte='kaki'), 0.85, 0.6, 0.9, d * 0.3, 'cb')
    caisse(r.place(0.55, 0, 0.5, teinte='sciage'), 0.8, 0.45, 0.55, d * 0.3, 'cc')
    caisse(r.place(-0.5, 0.73, -0.25, ry=8, teinte='sciage'), 0.8, 0.45, 0.6, d * 0.3, 'cd')
    r.avec(mat='faience', teinte='porcelaine', usure=0.1).place(-0.4, 0.74, 0.42).tour([(0.03, 0), (0.075, 0.05), (0.08, 0.065), (0, 0.03)], 10)
    return o


def cloche(d):
    """La cloche du vieux sonneur dans son bâti de bois, 1,6 × 1,6 × 2,6 m, et son madrier suspendu : une rondache unie, sans inscription."""
    o = Objet('cloche-temple', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.4, mousse=0.15, ton=0.62)
    for x in (-0.7, 0.7):
        for z in (-0.6, 0.6):
            r.bloc(x - 0.08, x + 0.08, 0, 2.4, z - 0.08, z + 0.08, 0.015, 'frgd')
        r.bloc(x - 0.07, x + 0.07, 2.28, 2.44, -0.78, 0.78, 0.015)
    for z in (-0.6, 0.6):
        r.bloc(-0.8, 0.8, 0.1, 0.24, z - 0.05, z + 0.05, 0.015)
    r.bloc(-0.85, 0.85, 2.44, 2.6, -0.1, 0.1, 0.015)
    c = r.avec(mat='rouille', teinte='vert-de-gris', usure=0.25, ton=0.45).place(0, 0.75, 0)
    c.tour([(0.52, 0), (0.55, 0.05), (0.47, 0.3), (0.44, 0.8), (0.4, 1.1), (0.24, 1.32), (0, 1.38)], 20)
    c.avec(ton=0.12).tour([(0.0, 1.2), (0.36, 1.05), (0.48, 0.02)][::-1], 20)
    for y in (0.36, 0.72, 1.02):
        c.avec(ton=0.6).tour([(0.475 - 0.05 * y, y), (0.49 - 0.05 * y, y + 0.02), (0.47 - 0.05 * y, y + 0.05)], 20)
    c.tube([(-0.1, 1.36, 0), (0, 1.58, 0), (0.1, 1.36, 0)], 0.045, 6)
    r.avec(teinte='brun').tube([(-0.15, 1.3, 0.72), (0.0, 1.3, 1.6)][::1], 0.08, 8, bouts=True)
    for z in (0.85, 1.45):
        r.avec(mat='ecorce', teinte='corde').tube([(-0.12 + 0.17 * (z - 0.72), 1.36, z), (0, 2.45, 0.7)], 0.012, 3)
    return o


def ratelier(d):
    """Le râtelier de cérémonie contre le mur : deux lances sans fer et la place vide du milieu, où pend la hallebarde (dessinée à part). Dos en -z."""
    o = Objet('ratelier-hallebarde', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.4, mousse=0.1, ton=0.62)
    r.bloc(-0.85, 0.85, 0, 0.16, -0.26, 0.26, 0.02)
    for x in (-0.82, 0.82):
        r.bloc(x - 0.05, x + 0.05, 0.16, 1.7, -0.06, 0.06, 0.012)
    for y in (0.75, 1.55):
        r.bloc(-0.85, 0.85, y, y + 0.09, -0.05, 0.05, 0.012)
    for x in (-0.5, 0.5):
        r.avec(teinte='noyer').tube([(x, 0.16, 0.08), (x + 0.02, 2.25, 0.02)], 0.02, 6, bouts=True)
        r.avec(mat='toile', teinte='chair', ton=0.5).place(x + 0.02, 2.0, 0.03).tour([(0.09, -0.16), (0.05, -0.02), (0.02, 0.0)], 8)
    return o


def brule_encens(d):
    """Le grand brûle-parfum de la cour, 2,2 × 2,2 × 2,6 m : une cuve de bronze sur trois pieds, son petit toit, des bâtons en cendre."""
    o = Objet('brule-encens', d)
    b = Rep(o, mat='dalle', teinte='brut', usure=0.45, mousse=0.4, ton=0.55)
    b.bloc(-1.1, 1.1, 0, 0.2, -1.1, 1.1, 0.03)
    b.bloc(-0.85, 0.85, 0.2, 0.38, -0.85, 0.85, 0.03, 'frgdh')
    c = b.avec(mat='rouille', teinte='vert-de-gris', usure=0.3, mousse=0.2, ton=0.45).place(0, 0.38, 0)
    for k in range(3):
        a = 2 * PI * k / 3 + 0.5
        c.tube([(0.62 * math.cos(a), 0, 0.62 * math.sin(a)), (0.58 * math.cos(a), 0.25, 0.58 * math.sin(a)), (0.5 * math.cos(a), 0.5, 0.5 * math.sin(a))], [0.1, 0.07, 0.12], 7)
    c.tour([(0.3, 0.36), (0.68, 0.46), (0.8, 0.68), (0.78, 0.86), (0.84, 0.94), (0.74, 0.94), (0, 0.82)], 20)
    for s in (-1, 1):
        c.tube([(s * 0.78, 0.8, -0.18), (s * 0.98, 1.12, -0.16), (s * 0.98, 1.12, 0.16), (s * 0.78, 0.8, 0.18)], 0.045, 6)
        for z in (-1, 1):
            c.tube([(s * 0.5, 0.86, z * 0.5), (s * 0.5, 1.66, z * 0.5)], 0.04, 6)
    for k in range(26):
        a, l = 6.28 * bruit('en', k), 0.42 * bruit('en', k, 'l')
        b.avec(mat='bois', teinte='chair', ton=0.5).place(0, 0.38, 0).tube([(l * math.cos(a), 0.8, l * math.sin(a)), (l * 1.1 * math.cos(a), 1.05 + 0.2 * bruit(k), l * 1.1 * math.sin(a))], 0.006, 3)
    t = b.avec(mat='tuile', teinte='jade', usure=0.35, ton=0.58)
    for ry in (0, 90, 180, 270):
        t.place(0, 2.04, 0, ry=ry).nappe(lambda s, v: ((2 * s - 1) * 0.92 * (1 - 0.86 * v), 0.42 * v * v + 0.12 * abs(2 * s - 1) ** 3 * (1 - v), 0.92 * (1 - 0.86 * v)), 8, 4, 1.8, 1.0)
        t.avec(ton=0.3).place(0, 2.02, 0, ry=ry).nappe(lambda s, v: ((1 - 2 * s) * 0.92 * (1 - 0.86 * v), 0.42 * v * v + 0.12 * abs(2 * s - 1) ** 3 * (1 - v), 0.92 * (1 - 0.86 * v)), 8, 4, 1.8, 1.0)
    c.avec(teinte='laiton').place(0, 2.04, 0).tour([(0.1, 0), (0.12, 0.05), (0.04, 0.09), (0.07, 0.14), (0, 0.18)], 9)
    return o


def banian_pot(d):
    """Un banian nain dans sa jardinière de pierre, 1,8 × 1,8 × 1,4 m et son feuillage."""
    o = Objet('banian-pot', d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.45, mousse=0.55, ton=0.55)
    r.bloc(-0.9, 0.9, 0, 0.62, -0.9, 0.9, 0.04, 'frgdh')
    r.avec(mat='vase', teinte='terre', ton=0.35).boite(-0.78, 0.78, 0.6, 0.64, -0.78, 0.78, 'h')
    e = r.avec(mat='ecorce', teinte='brun', ton=0.45)
    e.tube([(0, 0.6, 0), (0.1, 0.95, 0.05), (-0.08, 1.3, 0), (0.05, 1.7, -0.05)], [0.24, 0.16, 0.13, 0.08], 9)
    f = r.avec(mat='feuille', teinte='vert')
    for k in range(7):
        a = 2.4 * k
        b = V((0.75 * math.cos(a), 1.75 + 0.45 * bruit('bn', k), 0.75 * math.sin(a)))
        e.tube([(0, 1.25, 0), b * 0.6 + V((0, 0.7, 0)), b], [0.07, 0.045, 0.02], 5)
        for j in range(46):
            q = V([bruit('bf', k, j, x) * 2 - 1 for x in 'uvw'])
            p = b + V((q.x * 0.45, q.y * 0.26, q.z * 0.45))
            f.avec(ton=0.3 + 0.3 * bruit(k, j)).feuille(p, q + V((0, 0.3, 0)), 0.12, 0.2, souple=0.7)
    return o


def pile_tuiles(d):
    """Des tuiles neuves rangées sur chant pour le toit qu'on réparait, 3 × 1,4 × 1,2 m."""
    o = Objet('pile-tuiles', d)
    r = Rep(o, mat='tuile', teinte='jade', usure=0.15, mousse=0.2, ton=0.55)
    r.avec(mat='bois', teinte='brun', ton=0.4).boite(-1.5, 1.5, 0, 0.08, -0.68, 0.68, 'frgdh')
    for j in range(4):
        y = 0.08 + 0.28 * j
        for z in (-0.46, 0, 0.46):
            if j == 3 and z > 0.3:
                continue
            r.avec(ton=0.42 + 0.06 * j).boite(-1.45, 1.45, y, y + 0.25, z - 0.2, z + 0.2, 'frgdh')
            for k in range(24):
                x = -1.42 + 2.84 * k / 23
                r.avec(ton=0.44 + 0.3 * bruit(j, z, k)).boite(x - 0.03, x + 0.03, y, y + 0.27, z - 0.21, z + 0.21, 'frgdh')
    return o


def tambour(d):
    """Le tambour de la cour sur son pied, 1,4 × 1,4 × 1,8 m."""
    o = Objet('tambour', d)
    r = Rep(o, mat='bois', teinte='laque', usure=0.4, mousse=0.1, ton=0.7)
    for s in (-1, 1):
        r.bloc(-0.6, 0.6, 0, 0.12, s * 0.42 - 0.06, s * 0.42 + 0.06, 0.02)
        for x in (-0.42, 0.42):
            r.barre((x, 0.1, s * 0.42), (x * 0.95, 0.95, s * 0.34), 0.09)
    q = r.place(0, 1.16, 0, rx=90)
    q.tour([(0.52, -0.5), (0.62, -0.2), (0.63, 0.05), (0.62, 0.25), (0.52, 0.5)], 22)
    q.avec(mat='coton', teinte='corde', ton=0.62).tour([(0.53, 0.44), (0.53, 0.5), (0, 0.51)], 22)
    q.avec(mat='coton', teinte='corde', ton=0.62).tour([(0, -0.51), (0.53, -0.5), (0.53, -0.44)], 22)
    for k in range(22):
        a = 2 * PI * k / 22
        for y in (-0.42, 0.42):
            q.avec(teinte='laiton', usure=0.2).place(0.55 * math.cos(a), y, 0.55 * math.sin(a)).tour([(0.022, -0.02), (0.022, 0.02), (0, 0.025)], 5)
    return o


def stele(d):
    """Une borne de pierre sur sa tortue simplifiée en socle, 1,4 × 0,6 × 2 m ; les lettres sont usées, on n'y lit plus rien."""
    o = Objet('stele', d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.55, mousse=0.7, ton=0.5)
    r.bloc(-0.7, 0.7, 0, 0.36, -0.3, 0.3, 0.06)
    r.bloc(-0.5, 0.5, 0.36, 1.72, -0.12, 0.12, 0.03, 'frgdh')
    r.place(0, 1.72, 0, rx=90).tour([(0.5, -0.12), (0.5, 0.12), (0, 0.13)], 20, arc=1.0)
    for k in range(5):
        for j in range(9):
            if bruit('st', k, j) > 0.25:
                r.avec(ton=0.3).boite(-0.36 + 0.17 * k, -0.3 + 0.17 * k, 0.55 + 0.12 * j, 0.61 + 0.12 * j, 0.115, 0.123, 'f')
    return o


def lanterne_pierre(d):
    """La lanterne de pierre d'une allée, 1,7 m, sa flamme derrière un papier."""
    o = Objet('lanterne-pierre', d)
    r = Rep(o, mat='dalle', teinte='brut', usure=0.45, mousse=0.5, ton=0.55)
    r.tour([(0.26, 0), (0.24, 0.1), (0.12, 0.18), (0.1, 0.9), (0.22, 1.0), (0.22, 1.06)], 10)
    for k in range(4):
        a = PI / 4 + PI / 2 * k
        r.boite(0.16 * math.cos(a) - 0.025, 0.16 * math.cos(a) + 0.025, 1.06, 1.36, 0.16 * math.sin(a) - 0.025, 0.16 * math.sin(a) + 0.025, 'frgd')
    r.avec(mat='toile', teinte='papier', usure=NEUF, ton=0.8).tour([(0.11, 1.06), (0.12, 1.21), (0.11, 1.36)], 8)
    r.tour([(0, 1.36), (0.32, 1.35), (0.33, 1.4), (0.16, 1.54), (0.05, 1.58), (0.07, 1.64), (0, 1.72)], 10)
    return o


def lampion_haut(d):
    """La grosse lanterne rouge d'une colonne, 0,7 m : pendue par y = 0."""
    o = Objet('lampion-temple', d)
    lanterne(Rep(o, mat='bois', teinte='laque', mousse=0.1, ton=0.6), 'temple', 0.32)
    return o


def spirale(d):
    """L'encens en spirale des temples de Canton, pendu à la charpente : un cône de 1 m, sa pointe en haut à y = 0."""
    o = Objet('spirale', d)
    r = Rep(o, mat='ecorce', teinte='brun', usure=0.3, mousse=0.0, ton=0.5)
    n = 70
    r.tube([(0.42 * k / n * math.cos(0.72 * k), -0.25 - 0.95 * (k / n), 0.42 * k / n * math.sin(0.72 * k)) for k in range(n + 1)], 0.013, 4)
    r.avec(teinte='corde').tube([(0, 0, 0), (0, -0.25, 0)], 0.005, 3)
    r.avec(mat='toile', teinte='chair', ton=0.55).nappe(lambda s, t: (0.05 * (s - 0.5), -1.6 + 0.4 * t, 0.0), 1, 2, 0.05, 0.4)
    r.avec(mat='toile', teinte='chair', ton=0.5).nappe(lambda s, t: (0.05 * (0.5 - s), -1.6 + 0.4 * t, -0.001), 1, 2, 0.05, 0.4)
    return o


def banniere(nom, d, teinte='chair'):
    """Une longue bannière unie le long d'une colonne ou d'un mur, 0,7 × 3 m ; pendue par y = 0, dos en -z."""
    o = Objet(nom, d)
    r = Rep(o, mat='toile', teinte=teinte, usure=0.45, mousse=0.15, ton=0.55)
    f = lambda s, t: ((s - 0.5) * 0.7, -3.0 * (1 - t) - 0.12 * (1 - abs(2 * s - 1)) * (1 - t), 0.04 + 0.03 * math.sin(5 * t + 3 * s))
    r.nappe(f, 4, 8, 0.7, 3.0, souple=lambda s, t: 0.6 * (1 - t))
    r.avec(ton=0.35).nappe(lambda s, t: V(f(1 - s, t)) - V((0, 0, 0.012)), 4, 8, 0.7, 3.0, souple=lambda s, t: 0.6 * (1 - t))
    r.avec(teinte='laiton', ton=0.65).nappe(lambda s, t: V(f(0.1 + 0.8 * s, 0.86 + 0.05 * t)) + V((0, 0, 0.008)), 4, 1, 0.56, 0.15)
    r.avec(teinte='laiton', ton=0.65).nappe(lambda s, t: V(f(0.1 + 0.8 * s, 0.08 + 0.05 * t)) + V((0, 0, 0.008)), 4, 1, 0.56, 0.15)
    r.avec(mat='bois', teinte='noyer').tube([(-0.4, 0.01, 0.04), (0.4, 0.01, 0.04)], 0.02, 6, bouts=True)
    return o


def clochettes(d):
    """Les clochettes d'une porte, tendues sur une corde de 4 m : elles disent d'où l'on vient. y = 0 : la corde."""
    o = Objet('clochettes', d)
    r = Rep(o, mat='ecorce', teinte='corde', usure=0.3, mousse=0.1, ton=0.55)
    y = lambda s: -0.3 * math.sin(PI * s)
    r.tube([(4 * (k / 10 - 0.5), y(k / 10), 0) for k in range(11)], 0.012, 4)
    for k in range(9):
        s = (k + 1) / 10
        q = r.avec(mat='rouille', teinte='laiton', usure=0.15, ton=0.6).place(4 * (s - 0.5), y(s) - 0.05, 0)
        q.tour([(0.075, -0.15), (0.06, -0.12), (0.045, -0.04), (0.02, 0), (0, 0.005)], 9)
        r.avec(mat='toile', teinte='chair', souple=0.8).place(4 * (s - 0.5), y(s) - 0.2, 0).nappe(lambda a, b: (0.05 * (a - 0.5), -0.18 * (1 - b), 0), 1, 2, 0.05, 0.18)
    return o


def arbre_loin(nom, d):
    """Un arbre du flanc de la colline, vu à plus de 6 m : un tronc, des masses de feuilles."""
    o = Objet(nom, d)
    e = Rep(o, mat='ecorce', teinte='brun', usure=0.4, mousse=0.6, ton=0.38)
    H = 5 + 2.5 * bruit(nom)
    e.tube([(0, -0.5, 0), (0.2, H * 0.4, 0.1), (0, H * 0.75, 0)], [0.28, 0.2, 0.1], 7)
    f = e.avec(mat='feuille', teinte='vert')
    for k in range(9):
        a, l = 2.4 * k, (0.6 + 1.7 * bruit(nom, k)) * (k < 8)
        c = V((l * math.cos(a), H * (0.55 + 0.45 * bruit(nom, k, 'h')), l * math.sin(a)))
        e.tube([(0, H * 0.4, 0), c * 0.6 + V((0, H * 0.25, 0)), c], [0.09, 0.05, 0.02], 4)
        for j in range(17):
            q = V([bruit(nom, k, j, x) * 2 - 1 for x in 'uvw'])
            f.avec(ton=0.22 + 0.3 * max(0, q.y) + 0.1 * bruit(k, j)).feuille(c + V((q.x * 1.25, q.y * 0.8, q.z * 1.25)), q + V((0, -0.25, 0)), 0.64, 1.05, souple=0.7)
    return o


OBJETS = {'autel-temple': autel_temple, 'nattes': nattes, 'coffres': coffres, 'cloche-temple': cloche, 'ratelier-hallebarde': ratelier, 'brule-encens': brule_encens, 'banian-pot': banian_pot, 'pile-tuiles': pile_tuiles,
          'tambour': tambour, 'stele': stele, 'lanterne-pierre': lanterne_pierre, 'lampion-temple': lampion_haut, 'spirale': spirale, 'clochettes': clochettes, 'eboulis-temple': eboulis,
          'charpente': charpente, 'toit-pan': toit_pan, 'faitage': faitage, 'pignon-oreille': pignon_oreille, 'pignon': pignon, 'portail': portail}

FICHES = [
    fiche('La grande salle', ['charpente', 'colonne-temple', 'toit-pan', 'faitage', 'pignon-oreille', 'pignon', 'mur-brique', 'linteau-temple'], 'le temple', 'avant', 'vu', "Brique grise, colonnes rouges, tuiles vertes, pignons arrondis : ce qu'ont en commun les temples de Canton, sans en copier un. Tout le village y dort."),
    fiche("L'enceinte", ['enceinte', 'portail', 'clochettes'], 'le temple', 'avant', 'supposé', "Le mur d'enduit rouge du temple : le deuxième que les goules trouvent."),
    fiche('Le premier mur', ['rempart', 'chevaux-de-frise', 'porte-en-chantier'], 'le temple', 'pendant', 'supposé', "Portes de maisons, tôles, planches de charrettes : ce que ceux d'ici ont porté devant les jardins, année après année."),
    fiche('Terrasses et escaliers', ['dalles', 'terre', 'socle', 'marches', 'balustrade', 'limon'], 'le temple', 'avant', 'vu', "Le granit du temple, et des marches de rondins là où l'on a taillé les jardins dans la colline."),
    fiche('Ce qui servait au culte', ['autel-temple', 'brule-encens', 'tambour', 'spirale', 'banniere', 'stele'], 'le temple', 'avant', 'vu', "Table, brûle-parfum, tambour, spirales d'encens. Ni statue ni inscription : rien de sacré à casser."),
    fiche('Le râtelier de cérémonie', ['ratelier-hallebarde'], 'le temple', 'avant', 'décrit', "Les armes de cortège se rangeaient debout dans la salle : l'une d'elles coupe encore."),
    fiche('Les jardins', ['potager-a', 'potager-b', 'potager-c', 'epouvantail', 'outils-jardin', 'poulailler', 'poules'], 'le temple', 'maintenant', 'supposé', "Choux, haricots, poireaux et quelques poules sur de la terre propre, portée à dos d'homme : ce qui nourrit et soigne le village."),
    fiche('Le riz', ['riz', 'claies-riz', 'mortier-riz', 'meule'], 'le temple', 'maintenant', 'vu', "Repiqué, séché sur des claies, battu au mortier à bascule, la paille gardée en meule."),
    fiche('La cour commune', ['table-longue', 'lampions-table', 'etal-marchande', 'fagots', 'cabine-toilette', 'claies-herbes', 'tabouret-table'], 'le temple', 'maintenant', 'supposé', "Une table faite de portes, vingt couverts dépareillés, un étal, l'eau de pluie : on vit ici depuis quarante ans."),
    fiche('Ceux qui réparent', ['treteaux', 'copeaux', 'tuiles-plomb'], 'le temple', 'maintenant', 'supposé', "Les charpentiers refont les portes ; l'atelier fond les gouttières en balles."),
    fiche('Ceux du temple', ['nattes', 'coffres'], 'le temple', 'maintenant', 'supposé', "Des nattes, des baluchons, un paravent par famille."),
    fiche("L'avenue", ['immeuble', 'pilier-avenue', 'cloison-avenue', 'plafond', 'mur-ruine', 'reverbere', 'corde-fete', 'pagode-du-bout', 'herbe-haute', 'facade-couchee', 'egout'], 'le temple', 'après', 'vu', "Des maisons sur arcades à étages de stuc, comme Canton en a bâti le long de ses avenues dans les années 1920 et 1930. Le souffle est venu de l'ouest : tout penche vers l'est, une façade s'est couchée d'un bloc."),
    fiche('Le marché aux fleurs', ['pecher', 'banian-geant', 'camion-jardin', 'etal-fleurs', 'cortege'], 'le temple', 'après', 'supposé', "Une fois l'an, avant la fête, Canton vend ses pêchers en pot, en rang le long des rues. Personne n'est revenu les arroser : chaque pot a éclaté, et l'arbre a pris la rue."),
    fiche('Ce que la crue a laissé', ['vase-arcade'], 'le temple', 'après', 'supposé', "La vase contre les murs, et sa ligne à hauteur de hanche sur l'avenue ; le temple, plus haut, est resté sec."),
    fiche('Ce que le village a pris', ['empreinte', 'souche', 'briques-triees', 'pots-vides'], 'le temple', 'maintenant', 'supposé', "Le champ devant le mur était bâti : les vivants ont démonté les maisons, pris les portes et les dalles, coupé les arbres ras pour voir venir."),
    fiche('La colline et la rive', ['colline', 'arbre-loin', 'pepiniere', 'banian-pot'], 'le temple', 'avant', 'supposé', "La colline tient le village des deux côtés, le canal derrière ; en face, les pépinières d'où venaient les fleurs, redevenues forêt."),
    fiche('Lumières du temple', ['lampion-temple', 'lanterne-pierre', 'perche-lanterne', 'brasero'], 'le temple', 'maintenant', 'supposé', "Des lanternes sur les chemins, des braseros au premier mur : on voit venir."),
]
