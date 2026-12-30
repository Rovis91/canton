# Les objets du décor (docs/OBJETS_3D.md), d'après des photos de Canton (docs/recherche/objets-epoque-canton.md). Chaque fonction rend un Objet dessiné autour de son pied, pour une destruction d de
# 0 (debout, abîmé par le temps) à 1 (ravagé). Changer un aspect, c'est changer un nombre ici et relancer `npm run lumiere`.
# Cotes du plan (Xiguan.json) : étage à 4,5 m, dalle de 0,32, murs de 0,42 × 4,18, caisses 4 × 1,7 × 3, étal 6 × 1,3 × 3,
# borne 0,8 × 1 × 0,8, garde-corps 1,05 × 0,2 ; grue du quartier jouable : mât 1,2 × 14, flèche de 14 m.
# Le souffle est venu de l'est (le port, en aval) : tout penche et casse de ce côté.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde

ETAGE, DALLE, MUR, HAUT, HAUT_ETAGE = 4.5, 0.32, 0.42, 4.18, 3.4
PROF = 3.0                      # profondeur de l'arcade, du nu des piliers au mur des boutiques


# --- Pièces communes : bambou, fenêtre à carreaux de couleur, toile en lambeaux ------------------------------------------------------
def perche(r, a, b, ray=0.035, n=6):
    """Perche de bambou et ses nœuds."""
    a, b = V(a), V(b)
    L, t = (b - a).length, (b - a).normalized()
    pts, rs, k = [a], [ray], 0.15 + 0.25 * bruit(r.o.nom, a[:], b[:])
    while k < L - 0.06:
        pts += [a + t * (k - 0.02), a + t * k, a + t * (k + 0.02)]
        rs += [ray, ray * 1.25, ray]
        k += 0.36
    r.tube(pts + [b], rs + [ray * 0.94], n, bouts=True)


VERRES = ('verre-bleu', 'verre-vert', 'verre-jaune', 'verre-rouge')


def manchou(r, L, H, cle, d):
    """Battant de fenêtre cantonaise : cadre de bois, petits carreaux de verre de couleur, losange au milieu. S'étend de 0 à L et de 0 à H."""
    b = r.avec(mat='bois', teinte='laque', usure=0.55)
    for u in (0, L - 0.045):
        b.boite(u, u + 0.045, 0, H, -0.022, 0.022, 'frgd', long='y')
    for y in (0, H - 0.05):
        b.boite(0.045, L - 0.045, y, y + 0.05, -0.022, 0.022, 'frhb')
    x, y = (0.045, L / 2, L - 0.045), [0.05 + (H - 0.1) * k / 4 for k in range(5)]
    b.boite(L / 2 - 0.011, L / 2 + 0.011, 0.05, H - 0.05, -0.014, 0.014, 'frgd', long='y')
    for h in y[1:-1]:
        b.boite(0.045, L - 0.045, h - 0.011, h + 0.011, -0.014, 0.014, 'frhb')
    c = (L / 2, H / 2)
    q = [(c[0] - L * 0.3, c[1], 0), (c[0], c[1] + H * 0.17, 0), (c[0] + L * 0.3, c[1], 0), (c[0], c[1] - H * 0.17, 0)]
    for k in range(4):
        b.barre(q[k], q[(k + 1) % 4], 0.018)
    for i in range(2):
        for j in range(4):
            if bruit(cle, 'v', i, j) > 0.22 + 0.42 * d:      # les autres carreaux ont volé en éclats
                r.avec(mat='verre', teinte=VERRES[(j if j < 2 else 3 - j) * 2 % 4 + (i + j) % 2], usure=0.5).rect((x[i], y[j], 0), (x[i + 1], y[j], 0), (x[i], y[j + 1], 0))


def toile_tendue(r, u0, u1, A, B, n, d, cle, pendues=()):
    """Toile tendue de A à B, (y, w), en n bandes ; une bande déchirée pend de l'endroit où elle a cédé."""
    l, La = (u1 - u0) / n, math.hypot(B[0] - A[0], B[1] - A[1])
    for k in range(n):
        x = bruit(cle, k)
        if x < 0.16 * d and k not in pendues:
            continue
        q = 0.12 if k in pendues else 1.0 if x > 0.25 + 0.6 * d else 0.2 + 0.6 * bruit(cle, k, 'q')
        def f(s, t, k=k, q=q):
            m = min(t, q)
            y, w = A[0] + (B[0] - A[0]) * m - 0.16 * math.sin(math.pi * m) - 0.05 * bruit(cle, k + round(s)), A[1] + (B[1] - A[1]) * m
            pend = (t - q) * La if t > q else 0
            u = u0 + (k + s) * l
            return u + (0.5 - s) * l * 0.6 * (pend / La), y - pend * (0.7 + 0.5 * bruit(cle, k, round(s * 3))), w + 0.07 * math.sin(6 * s + k) * (pend > 0)
        r.nappe(f, 3, 7, l, La, souple=lambda s, t, q=q: max(0, t - q))


def ficelle(r, c, ray, teinte='corde'):
    """Deux tours de rotin autour d'un assemblage."""
    for k in (-1, 1):
        r.avec(mat='ecorce', teinte=teinte).tube([(c[0] + ray * math.cos(a), c[1] + k * 0.014, c[2] + ray * math.sin(a)) for a in (2 * math.pi * i / 6 for i in range(7))], 0.014, 3)


# --- La façade : un morceau de 4 m, sa boutique sous l'arcade, son logement au-dessus -------------------------------------------------
PENTE, TOIT = 0.42, 7.86           # le toit monte de la rue vers le fond


def toiture(o, nom, d, manque, w0):
    """Toit de tuiles : canaux plats et rangs de tuiles rondes, pannes de bois dessous."""
    t, bois = Rep(o, mat='tuile', usure=0.55, mousse=0.5), Rep(o, mat='bois', teinte='brun', usure=0.6)
    fond = -PROF - MUR
    n, l = 8, 4 / 14
    y = lambda w: TOIT + (0.55 - w) * PENTE
    for k in range(14):
        u = -2 + k * l
        for j in range(n):
            a, b = w0 + (fond - w0) * j / n, w0 + (fond - w0) * (j + 1) / n
            if manque(u, y(a), a) or onde(u * 1.1 + len(nom), a * 1.1, 61) > 1.10 - 0.42 * d:
                continue
            r = t.avec(ton=0.40 + 0.2 * bruit(nom, 'tu', k, j))
            e = 0.02 * bruit(nom, 'te', k, j)
            r.poly([(u, y(a) + e, a), (u + l, y(a) + e, a), (u + l, y(b), b), (u, y(b), b)])
            if bruit(nom, 'tr', k, j) < 0.16 * d:
                continue
            c = u + l / 2
            r.nappe(lambda s, v: (c - 0.08 * math.cos(math.pi * s), (y(a) + (y(b) - y(a)) * v) + 0.085 * math.sin(math.pi * s) + 0.012 * (1 - v), a + (b - a) * v), 4, 1, 0.25, 0.5)
            if j == 0:                                       # la tuile du bord, fermée d'un rond
                r.avec(ton=0.6).poly([(c + 0.085 * math.cos(math.pi * i / 5), y(a) + 0.09 * math.sin(math.pi * i / 5), a + 0.01) for i in range(6)])
    for j in range(5):
        w = w0 - 0.12 + (fond + 0.3 - w0) * j / 4
        for k in range(4):
            if not manque(-1.5 + k, y(w), w):
                bois.tube([(-2 + k, y(w) - 0.09, w), (-1 + k, y(w) - 0.09, w)], 0.065, 6)


def fronton(r, u, s, L):
    """Le triangle de brique entre le haut du mur et le toit ; s : +1 si le dehors est vers +u."""
    y = lambda w: TOIT + (0.55 - w) * PENTE
    p = [(0, 7.85, 0), (0, 7.85, -L), (0, y(-L) + 0.05, -L), (0, y(0) + 0.05, 0)]
    for x, tour in ((u + 0.01 * s, s > 0), (u - 0.29 * s, s < 0)):
        r.poly([(x, b, c) for _, b, c in (p if tour else p[::-1])])
    r.avec(mat='tuile', teinte='brut').barre((u - 0.14 * s, y(0.1) + 0.12, 0.1), (u - 0.14 * s, y(-L) + 0.12, -L), 0.4, 0.14)


def devanture_planches(fb, nom, d):
    """Boutique fermée de planches debout, glissées dans deux rainures et numérotées chaque soir ; les pillards en ont arraché."""
    fb.boite(-1.25, 1.25, 2.3, 2.42, -0.07, 0.07, 'frhb')
    fb.boite(-1.25, 1.25, 0, 0.1, -0.07, 0.07, 'frh')
    for k in range(9):
        if k in (4, 5, 6) or bruit(nom, 'pl', k) < 0.35 * d:
            continue
        fb.place(-1.17 + k * 0.26, 0.08, 0, rz=(bruit(nom, k) - 0.5) * 7 * d * (k > 2), ton=0.38 + 0.25 * bruit(nom, 'pt', k), teinte='brun').boite(0.004, 0.254, 0, 2.24, -0.02, 0.02, 'frgdh', long='y', pas=1.2)
    for k, a in ((4, 9), (5, 62)):                          # deux planches jetées devant
        fb.place(-0.2 + 0.5 * k - 2, 0.03 + 0.03 * (k - 4), 0.75 + 0.35 * (k - 4), ry=a, teinte='brun').boite(-1.1, 1.1, 0, 0.035, -0.125, 0.125, 'frgdh')
    for k in range(13):                                      # l'imposte : un treillis de bois
        u = -1.2 + k * 0.2
        if bruit(nom, 'im', k) > 0.3 * d:
            fb.boite(u - 0.011, u + 0.011, 2.42, 2.75, -0.015, 0.015, 'frgd', long='y')
    fb.boite(-1.25, 1.25, 2.575, 2.597, -0.012, 0.012, 'frhb')


def porte_cantonaise(r, L, H, nom, d):
    """La porte en trois couches : battants bas à claire-voie, grille coulissante de rondins, porte pleine. Largeur L centrée en u = 0."""
    b = r.avec(mat='bois', teinte='laque', usure=0.55, ton=0.68)
    for k in range(int((H - 0.2) / 0.2)):                   # la grille : des rondins couchés, deux ont cédé
        y = 0.16 + k * 0.2
        if bruit(nom, 'ro', k) < 0.22 * d:
            b.avec(teinte='brun').tube([(-L / 2, y, -0.18), (-0.02, y - 0.10, -0.14)], 0.032, 7, bouts=True)
            continue
        b.avec(teinte='brun').tube([(-L / 2, y, -0.18), (L / 2, y, -0.18)], 0.034, 7)
    b.avec(teinte='brun').boite(L / 2 - 0.09, L / 2 - 0.02, 0.05, H - 0.05, -0.23, -0.13, 'frgd', long='y')
    l = L / 4
    for k, a in enumerate((8, 0, None if d > 0.7 else 0, 78)):       # quatre battants bas
        if a is None:
            continue
        g = b.place(-L / 2 + k * l + (l if k > 1 else 0), 0.03, 0.02, ry=a if k > 1 else -a, rz=-4 * d * (k == 3))
        u0, u1 = (-l, 0) if k > 1 else (0, l)
        g.boite(u0 + 0.01, u1 - 0.01, 0, 1.05, -0.018, 0.018, 'frgdhb', long='y')
        g.boite(u0 + 0.05, u1 - 0.05, 0.12, 0.45, 0.018, 0.028, 'fgdhb'); g.boite(u0 + 0.05, u1 - 0.05, 0.55, 0.95, 0.018, 0.028, 'fgdhb')
        for m in range(4):
            u = u0 + 0.04 + (l - 0.08) * m / 3
            g.boite(u - 0.012, u + 0.012, 1.05, 1.42 + 0.07 * (m if k % 2 else 3 - m) / 3, -0.012, 0.012, 'frgdh', long='y')
        g.barre((u0 + 0.01, 1.44 + (0 if k % 2 else 0.07), 0), (u1 - 0.01, 1.44 + (0.07 if k % 2 else 0), 0), 0.045)
    p = b.avec(teinte='charbon')                             # la porte pleine, un vantail rabattu
    p.boite(-L / 2, -0.01, 0.02, H, -0.36, -0.31, 'frgd', long='y')
    p.place(L / 2, 0.02, -0.33, ry=-74).boite(-L / 2, 0, 0, H, -0.025, 0.025, 'frgd', long='y')


def herboriste(r, d, nom):
    """Le meuble aux petits tiroirs contre le mur du fond, le comptoir renversé devant."""
    b = r.avec(mat='bois', teinte='brun', usure=0.4, ton=0.75)
    b.boite(-1.5, 1.5, 0, 2.5, 0, 0.42, 'fgdh', pas=1.5)
    for i in range(10):
        for j in range(7):
            u, y, x = -1.42 + i * 0.285, 0.55 + j * 0.26, bruit(nom, 'ti', i, j)
            if x < 0.30 * d + 0.05:                          # tiroir parti
                b.avec(teinte='charbon', ton=0.3).boite(u, u + 0.265, y, y + 0.235, 0.42, 0.425, 'f')
                continue
            s = 0.25 * (x > 0.86) + 0.02
            t = b.avec(ton=0.7 + 0.25 * x)
            t.boite(u + 0.008, u + 0.257, y + 0.008, y + 0.227, 0.42, 0.42 + s, 'fgdhb')
            b.avec(mat='tole', teinte='ocre').boite(u + 0.115, u + 0.15, y + 0.09, y + 0.13, 0.42 + s, 0.435 + s, 'fgdhb')
    b.place(0.1, 0.02, 1.35, ry=14, rx=-80).boite(-1.0, 1.0, 0, 0.95, -0.25, 0.25, 'frgdhb', pas=1.2)
    for k in range(7):                                       # tiroirs jetés au sol
        b.place(-1.2 + 2.6 * bruit(nom, 'tx', k), 0.02, 0.8 + 1.7 * bruit(nom, 'tz', k), ry=180 * bruit(nom, 'ta', k)).boite(-0.13, 0.13, 0, 0.13, -0.2, 0.2, 'frgdb')


def travee(nom, d, sorte, gauche=False):
    """sorte : 'planches' (boutique fermée de planches), 'porte' (l'entrée des logements), 'ouverte' (l'herboriste, l'étage éventré par le
    souffle). gauche : pignon plein de ce côté. Modèles : docs/recherche/objets-epoque-canton.md."""
    o = Objet(nom, d)
    casse, porte = sorte == 'ouverte', sorte == 'porte'
    murs = Rep(o, mat='enduit', teinte={'planches': 'ivoire', 'porte': 'ciment', 'ouverte': 'ocre'}[sorte], usure=0.5 + (0.12 if casse else 0))
    beton, bois, granit, brique = murs.avec(mat='beton', teinte='brut', usure=0.5), murs.avec(mat='bois', teinte='brun', usure=0.6), murs.avec(mat='dalle', teinte='brut'), murs.avec(mat='brique', teinte='brut')
    R = 0.9 + 4.3 * d if casse else 0                       # rayon arraché, depuis l'angle haut côté port
    parti = lambda u, y, w=0.0: casse and math.hypot((u + 2.1) * 0.9, (y - 8.35) * 0.75, w * 0.55) < R + 1.1 * (onde(u * 1.7 + 9, y * 1.7 + w, 3) - 0.5) + 0.5 * (onde(u * 5, y * 5 + w * 5, 4) - 0.5)
    # Hauteur de mur encore debout à l'étage : les volumes simples s'arrêtent où le souffle a mordu.
    # shortcut: une boîte par mètre, arrêtée au premier trou ; un pan resté debout au-dessus n'arrête rien, à affiner si l'étage se joue.
    reste = lambda u, w=0.0: next((j * 0.125 for j in range(27) if parti(u, ETAGE + j * 0.125, w)), HAUT_ETAGE)
    eclat = lambda u, y: d > 0.55 and onde(u * 1.3 + 40, y * 1.3, len(nom)) > 1.16 - 0.28 * d

    # Le pilier de gauche, carré, sur son pied de granit ; la poutre posée sur deux rangs de briques en saillie.
    pile(murs.place(-2), granit.place(-2))
    murs.mur(4, 0.625, 0.5, lambda u, y: 2 if abs(u) < 1.5 and eclat(u, y) else 1, u0=-2, y0=3.62, tranche=('beton', 'brut'))
    murs.rect((-2, 3.62, -0.5), (2, 3.62, -0.5), (-2, 3.62, 0), pas=1)

    # Le plancher de l'étage : solives rondes, et deux rangs de briques en saillie sur la rue.
    murs.avec(teinte='ivoire', usure=0.6).rect((-2, HAUT, -PROF), (2, HAUT, -PROF), (-2, HAUT, -0.5), pas=1)
    for k in range(7):
        bois.tube([(-1.65 + k * 0.55, 4.08, -PROF), (-1.65 + k * 0.55, 4.08, -0.5)], 0.075, 7)
    for k in range(4):
        u = -2 + k
        if not parti(u + 0.5, ETAGE - 0.4):
            bd = 'fhb' + ('g' if k == 0 else '') + ('d' if k == 3 else '')
            murs.bloc(u, u + 1, 4.26, 4.36, -0.05, 0.05, 0.012, bd); murs.bloc(u, u + 1, 4.36, ETAGE, -0.05, 0.10, 0.012, bd)
    creve = lambda u, w: casse and math.hypot(u + 1.7, w + 0.2) < 2.9 * d - 0.35 + 0.8 * (onde(u * 2, w * 2, 8) - 0.5)
    sol = bois.place(0, ETAGE, 0, rx=-90)                    # plancher vu d'en haut, crevé côté port quand d monte
    sol.mur(4, PROF, 0.1, lambda u, y: 2 if creve(u, -y) else 1, u0=-2, tranche=('bois', 'brun'), cu=0.5, cy=0.25)

    # Le mur de la boutique, en retrait : brique grise blanchie à la chaux, seuil et encadrement de granit.
    fond = murs.place(0, 0, -PROF)
    baie = (-1.25, 0.0, 0, 2.75) if porte else (-1.25, 1.25, 0, 2.75)
    grille = (0.5, 1.5, 1.35, 2.23)                         # la petite fenêtre à barreaux, sur le mur de la porte
    dans = lambda u, y, b: b[0] < u < b[1] and b[2] < y < b[3]
    fond.mur(4, HAUT, MUR, lambda u, y: 0 if dans(u, y, baie) or (porte and dans(u, y, grille)) else 2 if eclat(u + 7, y) else 1, u0=-2, cy=HAUT / 34, dos=dict(teinte='ivoire'))
    gf = granit.place(0, 0, -PROF)
    gf.bloc(baie[0] - 0.12, baie[1] + 0.12, 0, 0.09, -0.35, 0.16, 0.015, 'fgdh')
    for a, b in ((-2, baie[0] - 0.12), (baie[1] + 0.12, 2)):
        gf.bloc(a, b, 0, 0.62, 0, 0.05, 0.012, 'fhgd', pas=1)
    fb = fond.place(0, 0, -0.2, mat='bois', teinte='laque')
    if porte:
        for u in (baie[0] - 0.16, baie[1]):
            gf.bloc(u, u + 0.16, 0.09, 2.75, -0.1, 0.07, 0.015, 'frgd')
        gf.bloc(baie[0] - 0.16, baie[1] + 0.16, 2.72, 2.96, -0.1, 0.07, 0.015, 'frgdhb')
        porte_cantonaise(fond.place((baie[0] + baie[1]) / 2, 0.09, -0.04), 1.23, 2.6, nom, d)
        fer = fond.avec(mat='rouille', usure=0.5)
        for k in range(8):
            fer.barre((0.56 + k * 0.125, 1.35, -0.12), (0.56 + k * 0.125 + 0.05 * d * (k == 5), 2.23, -0.12 + 0.2 * d * (k == 5)), 0.018)
        for y in (1.6, 1.98):
            fer.barre((0.5, y, -0.105), (1.5, y, -0.105), 0.03, 0.008)
        for k in range(2):                                   # la petite corniche de briques au-dessus
            fond.bloc(0.36 - 0.05 * k, 1.64 + 0.05 * k, 2.34 + 0.07 * k, 2.41 + 0.07 * k, 0, 0.05 + 0.04 * k, 0.01, 'fgdhb')
    elif sorte == 'planches':
        for u in (-1.25, 1.17):
            fb.boite(u, u + 0.08, 0, 2.75, -0.05, 0.05, 'frgd', long='y')
        devanture_planches(fb, nom, d)

    # La pièce derrière : un fond sombre, jamais noir.
    piece = murs.avec(teinte='ivoire', usure=0.7)
    z0, z1 = -PROF - MUR, -PROF - MUR - 2.2
    piece.rect((-2, 0, z1), (2, 0, z1), (-2, HAUT, z1), pas=1.1)
    piece.rect((-2, 0, z0), (-2, 0, z1), (-2, HAUT, z0), pas=1.1)
    piece.rect((2, 0, z1), (2, 0, z0), (2, HAUT, z1), pas=1.1)
    if casse:                                                # le plafond a cédé : le jour tombe sur les tiroirs, et la verdure avec lui
        beton.place(0, HAUT + 0.12, z0, rx=-90).mur(4, 2.25, 0.12, lambda u, y: 2 if math.hypot(u + 0.5, (y - 1.05) * 1.25) < 1.25 * d + 0.7 * (onde(u * 2, y * 2, 91) - 0.5) else 1, u0=-2, tranche=('beton', 'brut'))
    else:
        piece.rect((-2, HAUT, z1), (2, HAUT, z1), (-2, HAUT, z0), pas=1.1)
        beton.rect((-2, HAUT + 0.02, z0), (2, HAUT + 0.02, z0), (-2, HAUT + 0.02, z1 - 0.1), pas=2)
    piece.avec(mat='vase', teinte='brut', usure=0.5).rect((-2, 0.012, -PROF + 0.04), (2, 0.012, -PROF + 0.04), (-2, 0.012, z1), pas=1.1)      # part du seuil
    if casse:
        herboriste(murs.place(0, 0.012, z1), d, nom)

    # L'étage. Bandeau de fenêtres à carreaux de couleur, ou mur de planches aux volets levés sur une perche.
    f = murs.place(0, ETAGE, 0)
    if porte:
        fen = ((-1.5, -0.25, 0.75, 2.25), (0.25, 1.5, 0.75, 2.25))
        f.avec(mat='bois', teinte='brun', usure=0.6).mur(4, 3.375, 0.12, lambda u, y: 2 if eclat(u, y + 4) else 0 if any(dans(u, y, b) for b in fen) else 1, u0=-2, tranche=('bois', 'brun'))
        for u in (-1.95, -0.09, 1.77):
            bois.boite(u, u + 0.18, ETAGE, ETAGE + 3.375, 0, 0.05, 'fgd', long='y', pas=1.2)
        bam = murs.avec(mat='ecorce', teinte='bambou')
        for k, (a, b, y0, y1) in enumerate(fen):
            v = f.place((a + b) / 2, y1, 0.06, rx=-(58 if k == 0 else 12), rz=9 * d * k, mat='bois', teinte='brun')
            for m in range(4):
                if not (m == 1 and k == 1 and d > 0.6):
                    v.boite(-0.6 + m * 0.3, -0.31 + m * 0.3, -1.45, 0, -0.015, 0.015, 'frgdb', long='y', pas=1.2)
            for y in (-0.25, -1.2):
                v.boite(-0.6, 0.6, y, y + 0.08, -0.04, -0.015, 'rhbgd')
            if k == 0:
                perche(bam, ((a + b) / 2 - 0.4, ETAGE + y0, 0.0), ((a + b) / 2 - 0.4, ETAGE + y1 - 0.72, 1.2), 0.022, 5)
        linge = murs.avec(mat='toile', usure=0.75, mousse=0.5)      # le linge pourri, resté sur ses perches
        for k, (u, y, l, w) in enumerate(((-1.62, ETAGE + 0.72, 1.9, 0.5), (0.9, ETAGE + 0.72, 2.3, 0.62))):
            perche(bam, (u, y, -0.5), (u + 0.12, y + 0.25, l), 0.024, 5)
            for m in range(3):
                if bruit(nom, 'li', k, m) < 0.25 * d:
                    continue
                a, h = 0.45 + m * 0.6, 0.5 + 0.5 * bruit(nom, 'lh', k, m)
                linge.avec(teinte=('ciment', 'jade', 'ivoire')[(k + m) % 3]).nappe(lambda s, t: (u + 0.03 + 0.05 * math.sin(5 * s + 3 * t), y + 0.10 + 0.1 * (a + w * s) - h * t * (0.75 + 0.35 * bruit(nom, k, m, round(s * 3))), a + w * (s + 0.12 * t * (0.5 - s))), 3, 4, w, h, souple=lambda s, t: t)
    else:
        bande = (-1.75, 1.75, 0.875, 2.375)
        f.mur(4, 3.375, MUR, lambda u, y: 2 if parti(u, y + ETAGE) or eclat(u, y + 4) else 0 if dans(u, y, bande) else 1, u0=-2, dos=dict(teinte='ivoire', usure=0.7))
        for k in range(6):
            u = -1.75 + k * 3.5 / 6
            if parti(u + 0.3, ETAGE + 1.7) or bruit(nom, 'ab', k) < 0.18 * d:
                continue
            a = (0, 0, 52, -70, 0, 24)[k] * (0.4 + d)
            manchou(f.place(u + (0.583 if a < 0 else 0), 0.89, -0.12, ry=-abs(a) if a > 0 else 0) if a >= 0 else f.place(u, 0.89, -0.12, ry=a), 0.575, 1.47, (nom, k), d)
        granit.bloc(-1.85, 1.85 if not casse else 1.84, ETAGE + 0.79, ETAGE + 0.875, -0.06, 0.09, 0.012, 'fgdhb', pas=1) if not parti(-1.8, ETAGE + 0.8) else None
    if porte:                                                # un mur plein cache le toit ; son cartouche attend un nom relu
        q = murs.place(0, 7.875, 0)
        q.mur(4, 1.125, 0.25, lambda u, y: 2 if eclat(u + 3, y + 6) else 1, u0=-2)
        q.bloc(-0.95, 0.95, 1.12, 1.5, -0.25, 0, 0.015, 'frgdh')
        for a, b in ((-2, -0.95), (0.95, 2)):
            q.bloc(a, b, 1.12, 1.22, -0.29, 0.05, 0.015, 'frgdhb')
        q.bloc(-1.02, 1.02, 1.5, 1.6, -0.29, 0.05, 0.015, 'frgdhb')
        for a, b, y0, y1 in ((-1.25, 1.25, 0.28, 0.34), (-1.25, 1.25, 0.86, 0.92), (-1.25, -1.19, 0.34, 0.86), (1.19, 1.25, 0.34, 0.86)):
            q.boite(a, b, y0, y1, 0, 0.035, 'fgdhb')

    # Le toit de tuiles, le mur du fond, les pignons.
    toiture(o, nom, d, parti, -0.28 if porte else 0.55)
    arr = murs.place(0, ETAGE, -PROF - MUR, teinte='jade' if casse else 'ivoire')
    arr.rect((-2, 0, 0), (2, 0, 0), (-2, 5.0, 0), pas=1)
    haut = TOIT + (0.55 + PROF + MUR) * PENTE + 0.1
    brique.rect((2, 0, z1 - 0.1), (-2, 0, z1 - 0.1), (2, HAUT, z1 - 0.1), pas=2)      # le dos de la maquette
    brique.rect((2, HAUT, z0 - 0.02), (-2, HAUT, z0 - 0.02), (2, haut, z0 - 0.02), pas=2)
    if gauche:
        u, ry, s = -2, -90, -1                              # +u du pignon : vers la rue
        g = murs.place(u, ETAGE - DALLE, -(PROF + MUR) / 2, ry=ry)
        L = PROF + MUR
        g.mur(round(L / 0.25) * 0.25, 3.75, 0.3, lambda a, y: 2 if parti(-1.9, y + HAUT, a + L / 2) and casse else 1, u0=-L / 2, dos=dict(teinte='jade' if casse else 'ivoire', usure=0.7), cy=0.15)
        if not parti(-1.9, 8.6, -2.2):
            fronton(murs, u, s, L)
        b = murs.place(u + 0.02 * s, 0, z0 - 1.1, ry=ry, mat='brique', teinte='brut')
        b.rect((-1.2, 0, 0), (1.52, 0, 0), (-1.2, HAUT, 0), pas=1.4)
        for k in range(3):
            a = (k - 1) * L / 3
            h = reste(-1.9, a + L / 2)
            if h > 0.3:
                o.volume((u - 0.15 * s, ETAGE + h / 2, -L / 2 - s * a), (0.3, h, L / 3))

    # La descente d'eau en tuyaux de terre cuite emboîtés : sa fuite explique la coulure et la mousse.
    if sorte == 'planches':
        t = murs.avec(mat='tuile', teinte='terre', usure=0.5)
        for k in range(8 if d < 0.5 else 6):
            y = 7.5 - 0.8 * k
            t.place(-1.62, y - 0.8, 0.13 if y > 4.6 or y < 4.2 else 0.18).tour([(0.06, 0), (0.06, 0.7), (0.078, 0.7), (0.078, 0.82)], 8)
    if casse:                                                # solives restées en l'air, fers de la poutre
        for k in range(5):
            u = -1.2 + k * 0.7
            if parti(u, 7.85) and bruit(nom, 'sol', k) < 0.75:
                l = 0.7 + 1.5 * bruit(nom, 'l', k)
                bois.place(u, 8.6, -PROF - 0.05, rx=(bruit(nom, 'a', k) * 24) * d).tube([(0, 0, 0), (0, 0, l)], 0.07, 6, bouts=True)
        for k in range(9):
            u, h = -1.9 + 2.6 * bruit(nom, 'fu', k), 0.25 + 0.4 * bruit(nom, 'fh', k)
            y = next((ETAGE + j * 0.125 for j in range(27) if parti(u, ETAGE + j * 0.125)), None)
            if y and y < ETAGE + 0.6:
                beton.avec(mat='rouille').tube([(u, y - 0.1, -0.2), (u, y + h * 0.6, -0.2), (u + 0.2, y + h, -0.1)], 0.011, 3)

    # Volumes simples : pilier, linteau, mur de la boutique de part et d'autre de la baie, étage (façade, fond), plancher.
    o.volume((-2, HAUT / 2, -0.3), (0.6, HAUT, 0.6))
    o.volume((0, 3.9, -0.25), (4, 0.6, 0.5))
    for a, b in ((-2, baie[0]), (baie[1], 2)):
        o.volume(((a + b) / 2, HAUT / 2, -PROF - MUR / 2), (b - a, HAUT, MUR))
    o.volume(((baie[0] + baie[1]) / 2, (2.75 + HAUT) / 2, -PROF - MUR / 2), (baie[1] - baie[0], HAUT - 2.75, MUR))
    o.volume((0, ETAGE - DALLE / 2, -PROF / 2), (4, DALLE, PROF))
    for k in range(4 if casse else 1):
        l = 1 if casse else 4
        u = -2 + (k + 0.5) * l
        h = reste(u)
        if h > 0.3:
            o.volume((u, ETAGE + h / 2, -MUR / 2), (l, h, MUR))
    o.volume((0, ETAGE + HAUT_ETAGE / 2, -PROF - MUR / 2), (4, HAUT_ETAGE, MUR))
    return o


def pile(p, g):
    """Pilier carré de brique blanchie : pied de granit, deux rangs en saillie sous la poutre."""
    p.bloc(-0.3, 0.3, 0.7, 3.42, -0.6, 0, 0.02, 'frgd', pas=1.0)
    g.bloc(-0.34, 0.34, 0, 0.7, -0.64, 0.04, 0.03, 'frgdh')
    p.bloc(-0.35, 0.35, 3.42, 3.52, -0.65, 0.05, 0.012, 'frgdb')
    p.bloc(-0.42, 0.42, 3.52, 3.62, -0.72, 0.05, 0.012, 'frgdb')


def pilier(d):
    """Le bout ouest de la rangée : dernier pilier, le mur qui ferme l'arcade derrière lui, et le pignon de l'étage, sa porte murée."""
    o = Objet('pilier', d)
    m = Rep(o, mat='enduit', teinte='ivoire')
    pile(m, m.avec(mat='dalle', teinte='brut'))
    m.bloc(-0.3, 0.3, 3.62, HAUT, -0.515, 0.015, 0.03, 'frgdh')      # déborde la poutre voisine : deux faces confondues cuisent en noir
    L = PROF + MUR
    g = m.place(0.02, ETAGE - DALLE, -L / 2, ry=90)
    porte = lambda a, y: -0.5 < a < 0.5 and DALLE < y < 2.4
    g.mur(3.5, 3.75, 0.3, lambda a, y: 0 if porte(a, y) else 2 if onde(a * 1.3, y * 1.3, 77) > 1.2 - 0.3 * d else 1, u0=-1.75, cy=0.15, dos=dict(usure=0.7))
    fronton(m, 0.02, 1, L)
    m.avec(mat='brique', teinte='brut', usure=0.6).boite(-0.24, -0.06, ETAGE, ETAGE - DALLE + 2.4, -L / 2 - 0.5, -L / 2 + 0.5, 'gdh', pas=0.5)      # la porte de l'étage, murée en retrait
    # Le mur du bout, du pilier au mur des boutiques, sa face vers l'arcade ; l'enduit est tombé par plaques, le pied est de granit.
    f = m.place(0, 0, -PROF / 2 - 0.3, ry=-90)
    f.mur(2.5, HAUT, 0.3, lambda a, y: 1, u0=-1.25, cy=HAUT / 32, dos=dict(mat='brique', teinte='brut'))
    m.avec(mat='dalle', teinte='brut').place(0, 0, -PROF / 2 - 0.3, ry=-90).bloc(-1.25, 1.25, 0, 0.7, -0.02, 0.04, 0.03, 'frh', pas=1)
    f = f.avec(mat='brique', teinte='brut')
    trou = lambda i, j: 1 + 0.30 * (bruit('pgn', i, j) - 0.5)
    for i, (a, y, R) in enumerate(((-0.55, 2.55, 0.52), (0.62, 1.55, 0.40), (0.30, 3.45, 0.34))):      # la brique mise à nu
        f.poly([(a + R * trou(i, j) * math.cos(t), y + 0.8 * R * trou(i, j) * math.sin(t), 0.004) for j, t in enumerate(2 * math.pi * k / 13 for k in range(13))])
    o.volume((0, HAUT / 2, -0.3), (0.6, HAUT, 0.6))
    o.volume((0.15, HAUT / 2, -PROF / 2 - 0.3), (0.3, HAUT, 2.5))
    for z in (-0.6, -L + 0.6):
        o.volume((-0.13, ETAGE + HAUT_ETAGE / 2, z), (0.3, HAUT_ETAGE, 1.2))
    return o


def auvent(d):
    """Une toile tendue sur des perches de bambou, 4 m de large (pied de l'objet au nu de la façade, au sol)."""
    o = Objet('auvent', d, 0.6)
    b, t = Rep(o, mat='ecorce', teinte='bambou', usure=0.5), Rep(o, mat='toile', teinte='ciment', usure=0.75, mousse=0.5)
    ya, yb, s = 3.98, 3.3, 1.5
    for k, u in enumerate((-1.85, -0.6, 0.65, 1.9)):
        chute = 1.1 * d * (k == 0)                          # la perche côté port a lâché
        perche(b, (u, ya, 0.05), (u - 0.1 * k * d, yb - chute, s + 0.12), 0.032)
        if k == 3 or (k == 0 and d < 0.5):                  # les jambes de force s'appuient sur les piliers, aux deux bouts
            perche(b, (u, yb - 0.75, 0.04), (u, yb + 0.02, s * 0.9), 0.024, 5)
        ficelle(b, (u - 0.1 * k * d, yb - chute + 0.05, s), 0.05)
    perche(b, (-2 if d < 0.5 else -0.95, yb + 0.02, s), (2.05, yb + 0.02, s), 0.032)      # rompue juste après le deuxième chevron
    perche(b, (-2, ya + 0.02, 0.08), (2, ya + 0.02, 0.08), 0.03)
    toile_tendue(t, -1.95, 1.95, (ya + 0.06, 0.08), (yb + 0.07, s + 0.05), 8, d, 'auv', (0, 1) if d >= 0.5 else ())
    o.volume((0, (ya + yb) / 2 - 0.1, s / 2), (4, 0.7, s))
    return o


def enseigne(d):
    """Planche d'enseigne verticale pendue à une potence, perpendiculaire à la façade. Peinture partie : aucune inscription tant que le chinois
    n'est pas relu."""
    o = Objet('enseigne', d, 0.6)
    f, b = Rep(o, mat='rouille'), Rep(o, mat='bois', teinte='laque', usure=0.75)
    f.barre((0, 7.35, 0), (0, 7.35, 1.05), 0.045); f.barre((0, 6.75, 0), (0, 7.33, 0.7), 0.03)
    f.boite(-0.06, 0.06, 6.65, 7.45, 0, 0.02, 'fgdhb')
    p = b.place(0, 7.12, 0.32, rx=-13 * max(0, d - 0.3) / 0.6)       # un des deux crochets a lâché
    p.boite(-0.03, 0.03, -2.35, 0, 0, 0.56, 'frgdhb', long='y', pas=1.2)
    for a, c, y0, y1 in ((0, 0.05, -2.35, 0), (0.51, 0.56, -2.35, 0), (0.05, 0.51, -0.06, 0), (0.05, 0.51, -2.35, -2.29)):
        p.avec(teinte='brun').boite(-0.045, 0.045, y0, y1, a, c, 'frgdhb')
    for w in (0.36, 0.84) if d < 0.4 else (0.36,):
        f.tube([(0, 7.35, w), (0.03, 7.24, w), (0, 7.1, w)], 0.009, 4)
    o.volume((0, 6.0, 0.6), (0.12, 2.4, 0.6))
    return o


def garde_corps(r, L, d, h=1.05):
    """Garde-corps de pont, de 0 à L : dés de granit et deux lisses de bois, une rompue et refaite au bambou."""
    g, b = r.avec(mat='dalle', mousse=0.6), r.avec(mat='bois', teinte='brun', usure=0.65)
    m = max(1, round(L / 1.95))
    for k in range(m + 1):
        u = min(L - 0.09, max(0.09, L * k / m))
        p = g.place(u, 0, 0, rx=(bruit(r.o.nom, 'gx', k) - 0.5) * 5 * d, ton=0.42 + 0.16 * bruit(r.o.nom, 'gt', k))
        p.bloc(-0.09, 0.09, 0, h - 0.12, -0.09, 0.09, 0.02, 'frgd'); p.bloc(-0.075, 0.075, h - 0.12, h, -0.075, 0.075, 0.03, 'frgdh')
    for k in range(m):
        u0, u1 = 0.18 + L * k / m * (1 if k else 0), L * (k + 1) / m - 0.09
        for j, y in enumerate((h - 0.24, h * 0.42)):
            if bruit(r.o.nom, 'gl', k, j) > 0.5 * d:
                b.boite(u0 - 0.02, u1, y - 0.045, y + 0.045, -0.03, 0.03, 'frhb')
            elif j == 0:
                perche(r.avec(mat='ecorce', teinte='bambou'), (u0 - 0.1, y, 0.06), (u1 + 0.05, y + 0.04, 0.06), 0.028)
            else:
                b.place(u0, y, 0, rz=-22).boite(0, 0.9, -0.045, 0.045, -0.03, 0.03, 'frhbd')


# --- Le quai et le marché --------------------------------------------------------------------------------------------------------
def panier_tresse(v, r, h):
    """Panier rond de bambou tressé, bord épais."""
    v.tour([(r * 0.78, 0), (r * 0.95, h * 0.6), (r, h), (r * 0.93, h), (r * 0.86, h * 0.55), (r * 0.7, 0.03), (0, 0.03)], 12)
    v.tube([(r * 0.98 * math.sin(a), h, r * 0.98 * math.cos(a)) for a in (2 * math.pi * k / 12 for k in range(13))], 0.018, 4)


def baquet(b, r, h, anse=False):
    """Baquet de bois cerclé."""
    b.tour([(r * 0.86, 0), (r, h), (r * 0.92, h), (r * 0.80, 0.05), (0, 0.05)], 14)
    for y in (0.18, 0.78):
        q = r * (0.86 + 0.14 * y) + 0.006
        b.avec(mat='rouille').tour([(q, h * y), (q + 0.004, h * y + 0.03)], 14)
    if anse:
        b.tube([(r * 0.95 * math.cos(a), h + r * 1.1 * math.sin(a), 0) for a in (math.pi * k / 8 for k in range(9))], 0.012, 4)


def bol(r, R=0.075):
    r.avec(mat='verre', teinte='ivoire', usure=0.4).tour([(R * 0.45, 0), (R * 0.5, 0.012), (R * 0.85, R * 0.5), (R, R * 0.8), (R * 0.93, R * 0.8), (R * 0.4, 0.02), (0, 0.02)], 10)


def etal(d):
    """Étal de poissonnier : tréteaux et planches en pente, billot rond, baquets, balance à fléau, toile sur bambous."""
    o = Objet('etal', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6)
    for u in (-2.8, -0.95, 0.9, 2.75):                       # les pieds des deux tables
        for w, h in ((-1.4, 0.86), (-0.75, 0.86), (0.15, 0.92), (1.2, 0.72)):
            b.boite(u - 0.05, u + 0.05, 0, h, w - 0.05, w + 0.05, 'frgd', long='y')
        b.boite(u - 0.03, u + 0.03, 0.3, 0.38, 0.15, 1.2, 'gdhb', long='w'); b.boite(u - 0.03, u + 0.03, 0.3, 0.38, -1.4, -0.75, 'gdhb', long='w')
    for k in range(4):
        w = -1.47 + k * 0.2
        if not (k == 2 and d > 0.6):
            b.place(0, 0.86, 0, rz=(bruit('eta', k) - 0.5) * 1.6 * d).boite(-2.95, 2.9 - 0.7 * d * (k % 2), 0, 0.05, w, w + 0.185, 'frgdh', pas=1.5)
    b.boite(-2.9, 2.85, 0.38, 0.41, -1.42, -0.73, 'fhbgd', pas=1.5)
    for k in range(5):                                       # la table de vente, en pente vers le client ; un bout s'est affaissé
        w, y = 0.12 + k * 0.23, 0.95 - 0.045 * k
        q = b.place(0, y, w + 0.11, rx=11, ton=0.4 + 0.2 * bruit('etv', k))
        if k == 3 and d > 0.5:
            q.place(-1.7, 0, 0).boite(-1.3, 0.9, 0, 0.04, -0.11, 0.11, 'frgdhb', pas=1.5)
            b.place(1.6, 0.03, 1.05, ry=16).boite(-1.4, 1.2, 0, 0.04, -0.11, 0.11, 'frgdh', pas=1.5)
        else:
            q.boite(-2.98, 2.95, 0, 0.04, -0.11, 0.11, 'frgdhb', pas=1.5)
    b.boite(-2.98, 2.95, 0.70, 0.84, 1.24, 1.28, 'frgdhb', pas=1.5)
    y = lambda w: 0.99 - 0.2 * (w - 0.12)                    # le dessus de la table
    bi = b.place(-1.9, 0.91, -1.05, ton=0.62)                # billot : une rondelle de tronc, couperet planté
    bi.tour([(0.27, 0), (0.28, 0.17), (0.25, 0.19), (0.0, 0.185)], 14)
    fer = Rep(o, mat='tole', teinte='acier', usure=0.6)
    def couteau(r, l=0.2, h=0.035, manche=0.11):
        r.poly([(0, 0, 0), (l * 0.8, 0, 0), (l, h * 0.7, 0), (0, h, 0)]); r.poly([(0, h, -0.002), (l, h * 0.7, -0.002), (l * 0.8, 0, -0.002), (0, 0, -0.002)])
        r.avec(mat='bois', teinte='brun').boite(-manche, 0, 0.005, h * 0.8, -0.011, 0.011, 'frgdhb')
    couteau(fer.place(-1.93, 1.085, -1.02, ry=30, rz=-14), 0.21, 0.11, 0.11)
    couteau(fer.place(-1.2, 0.916, -1.1, ry=18, rx=-88), 0.2, 0.10); couteau(fer.place(1.6, 0.08, 1.42, ry=70, rx=-88), 0.22, 0.09)
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.75, mousse=0.55)
    for x, h, w, r, t, rz in ((-2.35, None, 0.62, 0.34, 0.12, 0), (-1.45, None, 0.7, 0.30, 0.11, 0), (0.3, None, 0.62, 0.36, 0.13, 0), (2.2, 0.0, 1.9, 0.38, 0.36, 0), (1.35, 0.2, 2.1, 0.34, 0.32, 82), (0.9, 0.42, -1.1, 0.3, 0.26, 0)):
        panier_tresse(v.place(x, y(w) if h is None else h, w, rz=rz, ry=40 * x, rx=11 if h is None else 0), r, t)
    c = b.avec(usure=0.55, mousse=0.6)                       # baquets : le poisson se vendait vivant
    baquet(c.place(-2.4, 0, 1.95), 0.42, 0.34); baquet(c.place(-1.45, 0, 2.05, ry=30), 0.36, 0.30)
    if d > 0.5:
        baquet(c.place(-0.45, 0.33, 2.15, rz=78, ry=20), 0.34, 0.32)
    q = Rep(o, mat='tole', teinte='ivoire', usure=0.12).place(1.15, y(0.72), 0.72, rz=4, rx=11)     # bassine émaillée
    q.tour([(0.2, 0), (0.3, 0.13), (0.34, 0.14), (0.29, 0.13), (0.19, 0.02), (0, 0.02)], 14)
    m = Rep(o, mat='ecorce', teinte='bambou', usure=0.55)    # la charpente de bambou
    haut = ((-2.9, -1.35, 2.62), (2.9, -1.35, 2.62), (-2.9, 1.3, 2.28), (2.9, 1.3, 2.28))
    dec = lambda u: 0.35 * d * (u > 0)
    for u, w, h in haut:
        perche(m, (u, 0, w), (u - dec(u), h - 0.25 * dec(u), w), 0.042)
    for (u, w, h), (u2, w2, h2) in ((haut[0], haut[1]), (haut[2], haut[3]), (haut[0], haut[2]), (haut[1], haut[3])):
        perche(m, (u - dec(u), h - 0.06, w), (u2 - dec(u2), h2 - 0.06 - 0.25 * dec(u2), w2), 0.032)
    for u, w, h in haut:
        ficelle(m, (u - dec(u), h - 0.08, w), 0.06)
    toile_tendue(Rep(o, mat='toile', teinte='jade', usure=0.75, mousse=0.5), -2.85, 2.6, (2.62, -1.35), (2.28, 1.4), 10, d, 'etoile')
    s = m.avec(mat='bois', teinte='brun')                    # la balance à fléau : tige, plateau, contrepoids
    A, B = V((0.55, 1.78, 1.25)), V((1.65, 1.62, 1.25))
    m.avec(teinte='corde').tube([(0.72, 2.2, 1.28), (0.72, 1.76, 1.25)], 0.006, 3)
    s.tube([A, B], [0.016, 0.009], 6, bouts=True)
    for a in range(3):
        g = 2 * math.pi * a / 3
        m.avec(teinte='corde').tube([A, (0.55 + 0.17 * math.cos(g), 1.32, 1.25 + 0.17 * math.sin(g))], 0.004, 3)
    fer.avec(teinte='ocre').place(0.55, 1.30, 1.25).tour([(0.03, 0), (0.18, 0.025), (0.17, 0.03), (0, 0.01)], 12)
    fer.avec(teinte='charbon').place(1.3, 1.44, 1.25).tour([(0.03, 0), (0.045, 0.04), (0.03, 0.1), (0.008, 0.12)], 8)
    m.avec(teinte='corde').tube([(1.3, 1.55, 1.25), (1.3, 1.67, 1.25)], 0.005, 3)
    o.volume((0, 0.65, 0), (6, 1.3, 3))
    return o


def caisse(r, L, H, P, d, cle, plein=True):
    """Caisse de planches jointives, cadre de lattes, deux cerclages de rotin ; couvercle arraché si plein = False."""
    e = 0.022
    alea = lambda *k: bruit('caisse', cle, *k)
    for a in (-1, 1):
        for b in (-1, 1):
            r.boite(a * (L / 2 - 0.05) - 0.03, a * (L / 2 - 0.05) + 0.03, 0.01, H - 0.01, b * (P / 2 - 0.05) - 0.03, b * (P / 2 - 0.05) + 0.03, 'frgdh', long='y')
    n = 4
    for cote, (l, q, ry) in enumerate(((L, P / 2, 0), (L, P / 2, 180), (P, L / 2, 90), (P, L / 2, -90))):
        c = r.place(0, 0, 0, ry=ry)
        for k in range(n):
            if alea(cote, k) < 0.36 * d - 0.05:
                continue
            h = H / n
            p = c.place(0, k * h + h / 2, q - e / 2, rz=(alea(cote, k, 'a') - 0.5) * 7 * d, ton=0.4 + 0.25 * alea(cote, k, 't'))
            lo = l / 2 * (1 if alea(cote, k, 'c') > 0.3 * d else 0.55)
            p.boite(-l / 2, lo, -h / 2 + 0.003, h / 2 - 0.003, -e / 2, e / 2, 'frgdhb')
        for y0 in (0.0, H - 0.09):                           # les lattes du cadre
            c.boite(-l / 2, l / 2, y0, y0 + 0.09, q, q + 0.016, 'fgdhb')
    if alea('ro') > 0.6 * d:
        for x in (-L * 0.24, L * 0.24):
            r.avec(mat='ecorce', teinte='corde').tube([(x, H + 0.03, -P / 2 - 0.02), (x, H + 0.03, P / 2 + 0.025), (x, 0.01, P / 2 + 0.025), (x, 0.01, -P / 2 - 0.02), (x, H + 0.03, -P / 2 - 0.02)], 0.012, 4)
    r.boite(-L / 2 + 0.03, L / 2 - 0.03, 0.02, 0.045, -P / 2 + 0.03, P / 2 - 0.03, 'hb')
    if plein:                                                # couvercle cloué
        for k in range(4):
            if alea('t', k) < 0.35 * d:
                continue
            w = P / 4
            r.place(0, H, -P / 2 + (k + 0.5) * w, ry=(alea('t', k, 'a') - 0.5) * 8 * d, ton=0.45 + 0.25 * alea('t', k, 'c')).boite(-L / 2, L / 2, 0, e, -w / 2 + 0.004, w / 2 - 0.004, 'frgdhb')


def sac(r, L, H, P, cle, vide=0.0):
    """Sac de jute couché ; vide : la part affaissée."""
    def f(s, t):
        a, b = 2 * math.pi * s, math.pi * t
        g = lambda x: math.copysign(abs(x) ** 0.7, x)
        x, y, z = g(math.cos(a)) * g(math.sin(b)), -g(math.cos(b)), -g(math.sin(a)) * g(math.sin(b))
        k = 1 - vide * (0.5 + 0.5 * x)
        return x * L / 2, (y * 0.5 + 0.5) * H * k + 0.03 * math.sin(7 * x + len(cle)), z * P / 2 * (1 + 0.10 * math.sin(4 * x))
    r.nappe(f, 12, 7, 2 * (L + P) * 0.8, H * 2)


def caisses(d):
    """Caisses et sacs, 4 × 1,7 × 3 m : deux rangs pleins, dessus à plat à 1,70 m (on y monte). Ouverts par les pillards sur les côtés ; la
    perche et les hottes des porteurs contre la pile."""
    o = Objet('caisses', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.5, ton=0.62)
    j = Rep(o, mat='toile', teinte='corde', usure=0.2, mousse=0.45)
    k = 0
    for x in (-1.33, 0.0, 1.33):
        for z in (-0.75, 0.74):
            for y, H in ((0.0, 0.85), (0.862, 0.815)):
                k += 1
                if x > 1 and z > 0:                          # un coin de la pile est en sacs, crevés et tassés
                    for m in range(2 if y else 3):
                        for q in (-1, 1):
                            sac(j.place(x + 0.05 * (bruit('sax', k, m, q) - 0.5), y + 0.02 + 0.285 * m, z + 0.36 * q, ry=6 * (bruit('say', k, m, q) - 0.5), ton=0.40 + 0.2 * bruit('sat', k, m, q)), 1.30, 0.30 if not y else 0.40, 0.72, 's%d%d%d' % (k, m, q), 0.25 * d * bruit('sav', k, m, q))
                    continue
                caisse(b.place(x, y, z, ry=1.6 * (bruit('car', k) - 0.5) * (1 + d), ton=0.54 + 0.16 * bruit('cat', k)), 1.29, H, 1.40, d * (0.75 if y else 1), k, y > 0)
    m = Rep(o, mat='ecorce', teinte='bambou', usure=0.45)    # la perche des porteurs, appuyée
    perche(m, (-0.2, 0.03, 1.57), (-1.1, 1.95, 1.47), 0.034)
    m.avec(teinte='corde').tube([(-0.85, 1.42, 1.54), (-0.80, 1.05, 1.55), (-0.62, 0.95, 1.55), (-0.58, 1.12, 1.53)], 0.012, 4)
    for q in range(1 + round(3 * d)):                        # des planches arrachées, au pied
        r = b.place(-1.7 + 3.2 * bruit('pls', q), 0.02 + 0.02 * q, 1.50, ry=16 * (bruit('pla', q) - 0.5), ton=0.35 + 0.3 * bruit('plt', q))
        r.boite(-0.25 - 0.2 * bruit('pll', q), 0.3, 0, 0.022, -0.06, 0.06, 'frgdh')
    o.volume((0, 0.85, 0), (4, 1.7, 3))
    return o


def jarres(d):
    """Trois jarres de terre vernissée sous l'égout du toit : la réserve d'eau de la maison. Une est cassée."""
    o = Objet('jarres', d, 0.45)
    t = Rep(o, mat='tuile', teinte='terre', usure=0.35, mousse=0.36)
    def jarre(r, R, H, arc=1.0):
        r.tour([(R * 0.58, 0), (R * 0.82, H * 0.25), (R, H * 0.62), (R * 0.93, H * 0.86), (R * 0.78, H * 0.94), (R * 0.84, H), (R * 0.76, H), (R * 0.70, H * 0.93), (R * 0.9, H * 0.6), (R * 0.5, 0.05), (0, 0.05)], 18, arc)
    jarre(t.place(-0.55, 0, 0), 0.42, 0.88); jarre(t.place(0.35, 0, -0.1, ton=0.42), 0.36, 0.72)
    e = t.avec(mat='vase', teinte='brut', mousse=0.9)        # l'eau verte du fond
    e.place(-0.55, 0.62, 0).tour([(0.36, 0), (0, 0.004)], 14); e.place(0.35, 0.2, -0.1).tour([(0.24, 0), (0, 0.004)], 12)
    jarre(t.place(0.15, 0, 0.72, ry=40, rx=8, ton=0.55), 0.3, 0.55, 0.62 if d > 0.3 else 1.0)
    if d > 0.3:
        for k in range(6):
            a = 6.28 * bruit('jt', k)
            t.place(0.15 + 0.5 * math.cos(a), 0.03, 0.72 + 0.35 * math.sin(a), ry=360 * bruit('jr', k), rx=-70).nappe(lambda s, v: (0.2 * (s - 0.5) * (1 - 0.5 * v), 0.18 * v, 0.03 * math.sin(math.pi * s)), 3, 1, 0.2, 0.18)
    Rep(o, mat='bois', teinte='brun', usure=0.6).place(0.62, 0.02, 0.42, rx=-62, ry=25).tour([(0.0, 0.0), (0.36, 0.0), (0.36, 0.03), (0, 0.03)], 14)
    o.volume((-0.1, 0.44, 0), (1.75, 0.88, 0.85))
    return o


def cuisine(d):
    """La cuisine d'un marchand ambulant : deux bâtis de bois et bambou qu'on porte aux deux bouts d'une perche, le fourneau dans l'un,
    les tiroirs et les bols dans l'autre."""
    o = Objet('cuisine', d)
    b, m = Rep(o, mat='bois', teinte='laque', usure=0.6), Rep(o, mat='ecorce', teinte='bambou', usure=0.5)
    def cadre(r, l, h):
        for a in (-1, 1):
            for c in (-1, 1):
                perche(r, (a * l, 0, c * l), (a * l, h, c * l), 0.022, 5)
            for y in (0.12, h - 0.04):
                perche(r, (-l, y, a * l), (l, y, a * l), 0.016, 5); perche(r, (a * l, y, -l), (a * l, y, l), 0.016, 5)
    A = m.place(-0.7, 0, 0, ry=8)                            # les tiroirs
    cadre(A, 0.27, 1.15)
    c = b.place(-0.7, 0, 0, ry=8)
    c.boite(-0.25, 0.25, 0.45, 0.92, -0.25, 0.25, 'frgdhb')
    for k in range(3):
        s = 0.16 * (k == 1)
        c.boite(-0.22, 0.22, 0.47 + 0.15 * k, 0.60 + 0.15 * k, 0.25, 0.262 + s, 'fgdhb')
        c.avec(mat='tole', teinte='ocre').tube([(-0.03, 0.55 + 0.15 * k, 0.262 + s), (0, 0.52 + 0.15 * k, 0.28 + s), (0.03, 0.55 + 0.15 * k, 0.262 + s)], 0.005, 4)
    for x, z in ((-0.13, 0.1), (0.05, 0.12), (-0.05, -0.1), (0.15, -0.05)):
        bol(c.place(x, 0.92, z), 0.07)
    bol(c.place(-0.13, 0.95, 0.1), 0.07)
    g = 1 if d > 0.5 else 0                                  # le fourneau, renversé si le quartier est très détruit
    B = m.place(0.75, 0.27 * g, 0.1, ry=-20, rz=-90 * g)
    cadre(B, 0.27, 1.0)
    f = Rep(o, mat='tuile', teinte='argile', usure=0.4).place(0.75, 0.27 * g, 0.1, ry=-20, rz=-90 * g)
    f.place(0, 0.32, 0).tour([(0.16, 0), (0.2, 0.05), (0.23, 0.36), (0.2, 0.36), (0.14, 0.2), (0, 0.2)], 14)
    b.place(0.75, 0.27 * g, 0.1, ry=-20, rz=-90 * g).boite(-0.25, 0.25, 0.28, 0.32, -0.25, 0.25, 'frgdhb')
    w = Rep(o, mat='tole', teinte='charbon', usure=0.3).place(*((1.35, 0.02, 1.12) if g else (0.75, 0.62, 0.1)), rx=-20 * g)      # la poêle ronde
    w.tour([(0, 0), (0.15, 0.03), (0.27, 0.12), (0.30, 0.13), (0.26, 0.12), (0.14, 0.036), (0, 0.008)], 16)
    baquet(Rep(o, mat='bois', teinte='brun', usure=0.6).place(-0.15, 0, 0.62), 0.19, 0.24, True)
    perche(m, (-1.2, 0.03, 1.32), (1.0, 0.03, 1.56), 0.03)
    for x, z, a in ((0.1, -0.7, 0), (-0.75, 0.95, 1)):       # deux tabourets bas
        t = Rep(o, mat='bois', teinte='brun', usure=0.6).place(x, 0.2 * a, z, ry=30 * x, rx=90 * a)
        t.boite(-0.2, 0.2, 0.25, 0.28, -0.12, 0.12, 'frgdhb')
        for u in (-0.16, 0.16):
            t.boite(u - 0.015, u + 0.015, 0, 0.25, -0.11, 0.11, 'frgd', long='y')
    o.volume((-0.7, 0.58, 0), (0.6, 1.16, 0.6))
    o.volume(*(((1.2, 0.3, 0.26), (1.05, 0.6, 0.85)) if g else ((0.75, 0.5, 0.1), (0.7, 1.0, 0.7))))
    return o


def cyclo(d):
    """Cyclo-pousse : le conducteur devant, la banquette et sa capote derrière, entre deux grandes roues. L'avant est vers +u."""
    o = Objet('cyclo', d, 0.65)
    # Couché par le souffle : il a versé du côté de la roue perdue et repose sur son garde-boue et son guidon.
    base = Rep(o).place(-0.72, 0, -0.45, rz=-12, rx=86).place(0.72, 0, -0.52) if d > 0.5 else Rep(o)
    f, p = base.avec(mat='tole', teinte='charbon', usure=0.75), base.avec(mat='tole', teinte='jade', usure=0.6)
    R = 0.34
    def roue(r, voile=0):
        cercle = lambda q: [(q * math.cos(a), q * math.sin(a), voile * math.sin(2 * a)) for a in (2 * math.pi * k / 20 for k in range(21))]
        r.avec(mat='ecorce', teinte='charbon').tube(cercle(R - 0.02), 0.021, 5)
        r.avec(mat='rouille').tube(cercle(R - 0.05), 0.012, 4)
        for k in range(14):
            a = 2 * math.pi * k / 14
            if bruit('rayon', k) > 0.3 * d:
                r.avec(mat='rouille').barre((0, 0, 0.03 * (-1) ** k), ((R - 0.05) * math.cos(a), (R - 0.05) * math.sin(a), 0), 0.006)
        r.tube([(0, 0, -0.05), (0, 0, 0.05)], 0.028, 7, bouts=True)
    roue(f.place(1.0, R, 0, ry=22), 0.03 * d); roue(f.place(-0.72, R, -0.47), 0)
    if d > 0.5:
        roue(Rep(o, mat='tole', teinte='charbon', usure=0.75).place(-1.45, 0.05, -0.75, rx=84, rz=20), 0.05)       # une roue est tombée
    else:
        roue(f.place(-0.72, R, 0.47))
    f.tube([(-0.72, R, -0.5), (-0.72, R, 0.5)], 0.018, 6)
    tete, pedale, selle = (0.76, 0.92, 0), (0.33, 0.32, 0), (0.12, 0.86, 0)
    for a, b in ((tete, pedale), (pedale, selle), (tete, (0.17, 0.74, 0)), (pedale, (-0.72, R, 0)), (selle, (-0.35, 0.5, 0))):
        p.tube([a, b], 0.018, 6)
    for s in (-1, 1):
        f.tube([(0.765, 0.905, 0.02 * s), (0.88, 0.62, 0.05 * s), (1.0, R, 0.05 * s)], 0.012, 5)
        f.tube([(0.74, 1.02, 0), (0.70, 1.08, 0.12 * s), (0.60, 1.06, 0.27 * s)], 0.012, 5)
        f.tube([(0.33, 0.32, 0.06 * s), (0.30 + 0.14 * s, 0.33 + 0.12 * s, 0.06 * s)], 0.009, 5)      # la manivelle
        f.boite(0.26 + 0.14 * s, 0.34 + 0.14 * s, 0.32 + 0.12 * s, 0.345 + 0.12 * s, 0.06 * s - 0.04, 0.06 * s + 0.06, 'frgdhb')
    f.tube([tete, (0.74, 1.03, 0)], 0.014, 5)
    f.avec(mat='ecorce', teinte='brun').boite(0.0, 0.27, 0.86, 0.91, -0.08, 0.08, 'frgdhb')
    caisse_ = p.avec(mat='bois', teinte='laque', usure=0.6)  # la banquette
    caisse_.boite(-1.05, -0.38, 0.46, 0.52, -0.38, 0.38, 'frgdhb'); caisse_.boite(-1.05, -0.55, 0.52, 0.72, -0.36, 0.36, 'fgdh')
    caisse_.place(-1.03, 0.7, 0, rz=12).boite(-0.03, 0.03, 0, 0.55, -0.38, 0.38, 'frgdhb')
    for s in (-1, 1):
        p.poly([(-1.08, 0.5, 0.39 * s), (-0.42, 0.5, 0.39 * s), (-0.5, 0.8, 0.39 * s), (-1.12, 0.98, 0.39 * s)][::s])
        p.poly([(-1.08, 0.5, 0.375 * s), (-0.42, 0.5, 0.375 * s), (-0.5, 0.8, 0.375 * s), (-1.12, 0.98, 0.375 * s)][::-s])
        p.nappe(lambda a, b, s=s: (-0.72 + (R + 0.06) * math.cos(math.pi * (0.12 + 0.76 * a)), R + (R + 0.06) * math.sin(math.pi * (0.12 + 0.76 * a)), s * (0.41 + 0.13 * b)), 8, 1, 0.95, 0.13)
    arc = lambda q, s: (-1.02 + 0.80 * math.cos(q) * 0.62, 0.95 + 0.72 * math.sin(q), 0.38 * s)      # la capote : trois arceaux, toile en loques
    for q in (0.5, 1.15, 1.8):
        f.tube([arc(q, 1) if k == 2 else arc(q, -1) if k == 0 else V(arc(q, 0)) + V((0, 0.05, 0)) for k in range(3)], 0.010, 4)
        for s in (-1, 1):
            f.tube([(-1.05, 0.95, 0.38 * s), arc(q, s)], 0.010, 4)
    t = base.avec(mat='toile', teinte='charbon', usure=0.7, mousse=0.5)
    for k in range(5):
        if bruit('cap', k) < 0.45 * d:
            continue
        w = -0.38 + k * 0.152
        t.nappe(lambda a, b, w=w, k=k: V(arc(0.5 + 1.3 * b, 0)) + V((0, 0.03 - 0.06 * math.sin(math.pi * b * 2) ** 2, w + 0.15 * a)), 1, 6, 0.15, 1.0)
    o.volume(*(((0.1, 0.52, 0.05), (2.5, 1.04, 1.2)) if d > 0.5 else ((-0.05, 0.5, 0), (2.4, 1.0, 1.0))))
    return o


def borne(d, nom='borne'):
    """Borne d'amarrage en fonte, 0,8 × 1 × 0,8, avec un reste de cordage pourri."""
    o = Objet(nom, d)
    f = Rep(o, mat='tole', teinte='charbon', usure=0.72)
    f.tour([(0.4, 0), (0.4, 0.07), (0.33, 0.10), (0.24, 0.16), (0.21, 0.32), (0.21, 0.62), (0.26, 0.70), (0.37, 0.75), (0.39, 0.82), (0.36, 0.9), (0.24, 0.97), (0, 1.0)], 16)
    for k in range(6):
        a = math.pi / 3 * k
        f.place(0.355 * math.cos(a), 0.09, 0.355 * math.sin(a)).tour([(0.03, 0), (0.03, 0.03), (0, 0.032)], 6)
    o.volume((0, 0.5, 0), (0.8, 1, 0.8))
    if nom == 'borne-nue':                                   # devant la grue : le cordage, dénoué ou tranché, est un modèle à part (objets_quai.py)
        return o
    c = Rep(o, mat='ecorce', teinte='brut', usure=0.5, mousse=0.7)
    for k in range(3):
        c.tube([((0.235 + 0.012 * k) * math.cos(a), 0.36 + 0.05 * k + 0.02 * math.sin(2 * a + k), (0.235 + 0.012 * k) * math.sin(a)) for a in (2 * math.pi * i / 12 for i in range(13))], 0.027, 5)
    c.tube([(0.24, 0.38, 0.05), (0.36, 0.2, 0.12), (0.39, 0.03, 0.22), (0.30, 0.03, 0.36)], [0.027, 0.026, 0.024, 0.01], 5)
    return o


# --- La grue, le câble, le panier -------------------------------------------------------------------------------------------------
ANCRE = (0.42, 12.4, -0.72)     # où le câble de l'autre rive s'accroche au mât, depuis son pied


def grue(d):
    """Mât de levage du quai, monté en troncs et bambous ligaturés : tour de 1,2 × 14 m, balancier de 14 m vers l'eau (-z), treuil à bras."""
    o = Objet('grue', d)
    b, m, pierre = Rep(o, mat='bois', teinte='brun', usure=0.6), Rep(o, mat='ecorce', teinte='bambou', usure=0.55), Rep(o, mat='dalle', mousse=0.6)
    corde = m.avec(teinte='corde', usure=0.6)
    pierre.bloc(-0.6, 0.6, 0, 0.5, -0.6, 0.6, 0.04, 'frgdh')
    tronc = b.avec(mat='ecorce', teinte='brun')
    coins = ((-0.46, -0.46), (0.46, -0.46), (0.46, 0.46), (-0.46, 0.46))
    for k, (x, z) in enumerate(coins):                      # quatre pieds, chacun de trois troncs mis bout à bout
        e = lambda y: V((x * (1 - 0.012 * y) + 0.03 * math.sin(y + k), y, z * (1 - 0.012 * y) + 0.03 * math.cos(1.3 * y + k)))
        for y0, y1 in ((0.35, 5.2), (4.6, 9.8), (9.2, 13.75)):
            q = V((0.07 * (y0 > 4 and y0 < 9), 0, 0))
            tronc.tube([e(y0) + q, e((y0 + y1) / 2) + q, e(y1) + q], [0.095, 0.085, 0.07], 8, bouts=True)
        for y in (4.9, 9.5):
            ficelle(corde, e(y) + V((0.03, 0, 0)), 0.14)
    n = 8
    for k in range(n):                                       # croisillons de bambou, à la manière des échafaudages
        y0, y1 = 0.9 + 1.58 * k, 2.35 + 1.58 * k
        for i in range(4):
            (xa, za), (xb, zb) = coins[i], coins[(i + 1) % 4]
            r0, r1 = 1.12 - 0.012 * y0, 1.12 - 0.012 * y1
            if bruit('gc', k, i) > 0.30 * d:
                perche(m, (xa * r0, y0, za * r0), (xb * r1, y1, zb * r1), 0.032, 5)
            elif d > 0.4:                                    # une ligature a pourri : la perche pend
                perche(m, (xa * r0, y0 + 0.2, za * r0), (xa * r0 * 1.2, y0 - 1.1, za * r0 * 1.2), 0.03, 5)
            perche(m, (xa * r0 * 1.1, y0, za * r0 * 1.02), (xb * r0 * 1.1, y0, zb * r0 * 1.02), 0.028, 5)
            ficelle(corde, (xa * r0, y0, za * r0), 0.115)
    for k in range(30):                                      # l'échelle
        if bruit('ech', k) > 0.35 * d:
            m.tube([(-0.2, 1.0 + k * 0.42, 0.56), (0.2, 1.0 + k * 0.42, 0.56)], 0.018, 5)
    y = 13.5                                                 # le balancier : trois espars liés
    bout = V((0, y - 1.5 * d, -11))
    coude = V((0, y + 0.05, -5.0))
    for u, h, r0 in ((-0.13, 0, 0.11), (0.13, 0, 0.11), (0, 0.19, 0.09)):
        q = V((u, h, 0))
        tronc.tube([V((0, y, 3)) + q, V((0, y, -1)) + q, coude + q, (coude + bout) / 2 + V((0, 0.12 * d, 0)) + q * 0.8, bout + q * 0.45], [r0, r0, r0 * 0.9, r0 * 0.75, r0 * 0.5], 8, bouts=True)
    for z in (2.6, 1.2, -0.6, -2.4, -4.4):
        ficelle(corde, (0, y + 0.06, z), 0.26)
    b.boite(-0.6, 0.6, 13.2, 13.36, -0.1, 0.1, 'frgdhb'); b.boite(-0.6, 0.6, 13.2, 13.36, 0.35, 0.5, 'frgdhb')
    s = V((0, 16.2, 0))                                      # le poinçon et ses haubans de corde
    tronc.tube([(0, 13.3, 0), s], [0.08, 0.05], 7, bouts=True)
    for u in (-0.12, 0.12):
        corde.tube([s, coude + V((u, 0.2, 0))], 0.02, 4); corde.tube([s, V((u, y + 0.15, 2.8))], 0.02, 4)
        if u < 0 or d < 0.4:
            corde.tube([s, bout + V((u, 0.12, 0.4))], 0.02, 4)
        else:
            corde.tube([s, s + V((0.3, -1.6, -0.9)), s + V((0.42, -4.5, -1.1))], 0.02, 4)
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.6)   # le contrepoids : deux hottes de pierres
    for z in (2.4, 2.86):
        panier_tresse(v.place(0, y - 1.15, z), 0.30, 0.62)
        for k in range(5):
            a = 2 * math.pi * k / 5 + z
            eclat(pierre.place(0.15 * math.cos(a), y - 0.55, z + 0.15 * math.sin(a), ry=70 * k, rx=20 * k), 0.28, 0.2, 0.24, ('cp', z, k), 'dalle')
        for a in (0.4, 2.5, 4.6):
            corde.tube([(0.34 * math.cos(a), y - 0.55, z + 0.34 * math.sin(a)), (0, y + 0.05, z)], 0.016, 4)
    t = b.place(0, 0.5, 0)                                   # le treuil à bras, dans le pied
    t.tube([(-0.58, 0.55, 0), (0.58, 0.55, 0)], 0.11, 10, bouts=True)
    for k in range(5):
        corde.tube([((-0.2 + 0.05 * k) + 0.01 * j / 8, 1.05 + 0.125 * math.sin(2 * math.pi * j / 8), 0.125 * math.cos(2 * math.pi * j / 8)) for j in range(9)], 0.016, 4)
    for a in (0.3, 1.87):
        t.barre((0.5, 0.55 - 0.42 * math.sin(a), -0.42 * math.cos(a)), (0.5, 0.55 + 0.42 * math.sin(a), 0.42 * math.cos(a)), 0.05)
    p = V((0, 13.3, -5))                                     # le palan : poulie de bois, deux brins, crochet de fer
    b.place(*(p + V((0, -0.25, 0))), rz=90).tour([(0.13, -0.05), (0.09, 0), (0.13, 0.05)], 12)
    corde.tube([p + V((-0.09, 0, 0)), p + V((-0.05, -4.6, 0.02))], 0.016, 4); corde.tube([p + V((0.09, 0, 0)), p + V((0.05, -4.6, 0.02))], 0.016, 4)
    g = Rep(o, mat='rouille').place(*(p + V((0, -5.0, 0.02))))
    b.place(*(p + V((0, -5.0, 0.02)))).boite(-0.12, 0.12, 0, 0.4, -0.06, 0.06, 'frgdhb', long='y')
    g.tube([(0, 0, 0), (0, -0.15, 0), (0.12, -0.27, 0), (0.1, -0.42, 0), (-0.04, -0.47, 0), (-0.15, -0.38, 0)], [0.035, 0.04, 0.045, 0.04, 0.03, 0.012], 6)
    # L'ancrage du câble de l'autre rive, en haut du mât : une ceinture neuve.
    a = Rep(o, mat='tole', teinte='acier', usure=NEUF)
    q = 0.52
    for u0, w0, u1, w1 in ((-q, -q, q, -q), (q, -q, q, q), (q, q, -q, q), (-q, q, -q, -q)):
        a.barre((u0, ANCRE[1], w0), (u1, ANCRE[1], w1), 0.09, 0.014)
    x, y, z = ANCRE
    a.tube([(x, y, -q), (x + 0.05, y, z + 0.1), (x, y, z), (x - 0.05, y, z + 0.1), (x, y, -q)], 0.018, 5)
    o.volume((0, 7, 0), (1.2, 14, 1.2))
    o.volume((0, 13.5, -4), (0.8, 1, 14))
    return o


def cable(d):
    """Le câble tendu de l'autre rive, depuis l'ancrage du mât vers le large. Neuf : la destruction ne le touche pas.
    Dessiné quatre fois plus petit (la pose l'agrandit) : 74 m ne tiennent pas dans le pas d'un millimètre des modèles."""
    o = Objet('cable', 0, NEUF)
    r = Rep(o, mat='tole', teinte='charbon')                 # graissé, donc sombre : un câble clair se perd dans le gris du ciel
    n = 16
    r.tube([V((ANCRE[0], ANCRE[1] + 1.6 * (k / n) - 12 * (k / n) * (1 - k / n), ANCRE[2] - 74 * k / n)) / 4 for k in range(n + 1)], 0.007, 4)
    return o


def panier(d):
    """Le panier des tiens, au bout de sa corde (corde-panier, dans mobiles.py : elle raccourcit quand il monte). Neuf."""
    o = Objet('panier', 0, NEUF)
    f, v = Rep(o, mat='tole', teinte='acier'), Rep(o, mat='vannerie', teinte='neuf')
    c = Rep(o, mat='ecorce', teinte='corde')
    R = 0.45                                                 # le bord, dans son bloc
    f.tube([(0, 1.36, 0), (0.05, 1.3, 0), (0, 1.22, 0), (-0.05, 1.3, 0), (0, 1.36, 0)], 0.012, 5)
    for k in range(4):
        a = math.pi / 4 + math.pi / 2 * k
        c.tube([(0, 1.24, 0), (0.22 * math.cos(a), 0.86, 0.22 * math.sin(a)), (R * 0.96 * math.cos(a), 0.5, R * 0.96 * math.sin(a))], 0.011, 4)
    v.tour([(0, 0), (R * 0.78, 0), (R * 0.9, 0.22), (R, 0.52), (R * 0.92, 0.52), (R * 0.82, 0.22), (R * 0.7, 0.04), (0, 0.04)], 20)
    for h, r in ((0.52, R * 0.96), (0.02, R * 0.79), (0.27, R * 0.93)):
        v.avec(ton=0.42).tube([(r * math.cos(a), h, r * math.sin(a)) for a in (2 * math.pi * k / 20 for k in range(21))], 0.019, 5)
    t = Rep(o, mat='toile', teinte='orange', souple=0.0)     # le chiffon orange noué au bord, visible de loin
    for a, l, w in ((0.5, 0.46, 0.2), (0.85, 0.34, 0.16), (3.6, 0.42, 0.18)):
        q = t.place(R * math.sin(a), 0.51, R * math.cos(a), ry=math.degrees(a))
        q.nappe(lambda s, tt, l=l, w=w: (w * (s - 0.5) * (0.45 + 0.75 * tt), -l * tt, 0.02 + 0.02 * math.sin(tt * 3) + 0.012 * math.sin(9 * s) * tt), 4, 6, w, l, souple=lambda s, tt: 0.5 * tt)
    p = Rep(o, mat='toile', teinte='papier').place(0.05, 0.30, 0.1, rx=-78, ry=20)       # le papier de la commande
    p.rect((-0.09, 0, 0), (0.09, 0, 0), (-0.09, 0.13, 0)); p.rect((0.09, 0, -0.002), (-0.09, 0, -0.002), (0.09, 0.13, -0.002))
    Rep(o, mat='bois', teinte='brut').place(0, 0.06, 0, ry=25).boite(-0.25, 0.25, 0, 0.2, -0.17, 0.17, 'frgdh')      # une caissette
    return o


def appui_panier(d):
    """La caisse que les sonneurs d'avant ont laissée sous la poulie, pour prendre le panier à hauteur de main : 1 × 0,8 × 1."""
    o = Objet('appui-panier', d, 0.5)
    b = Rep(o, mat='bois', teinte='brun', ton=0.5)
    caisse(b, 0.96, 0.74, 0.96, 0.05, 'ap')
    for x in (-0.30, 0.02, 0.33):
        b.avec(ton=0.44 + 0.2 * (x + 0.3)).bloc(x - 0.14, x + 0.14, 0.768, 0.80, -0.49, 0.49, 0.006)
    p = b.avec(teinte='orange', ton=0.62, usure=0.2, mousse=0.0)      # le tour du dessus et les coins, peints : le panier arrive ici
    for a in range(4):
        p.place(0, 0, 0, ry=90 * a).boite(-0.4995, 0.4995, 0.66, 0.795, 0.4915, 0.4985, 'fgdhb'); p.place(0, 0, 0, ry=90 * a).boite(-0.4995, -0.40, 0.02, 0.66, 0.4915, 0.4985, 'fgd', long='y'); p.place(0, 0, 0, ry=90 * a).boite(0.40, 0.4995, 0.02, 0.66, 0.4915, 0.4985, 'fgd', long='y')
    Rep(o, mat='tole', teinte='acier').place(0, 12.9, 0, rz=90).tour([(0.09, -0.02), (0.065, 0), (0.09, 0.02)], 12)      # la poulie, en haut
    o.volume((0, 0.4, 0), (1, 0.8, 1))
    return o


# --- Poteaux et fils ---------------------------------------------------------------------------------------------------------------
POTEAU = 8.0
HAUTEURS = (0, 1.2, 2.4, 5.2, POTEAU)                     # où se coupent ses blocs


def penche(d):
    """Le poteau penche vers l'ouest, à l'opposé du port."""
    return math.radians(1.5 + 8 * d)


def tetes(d):
    """Les isolateurs, dans le repère du poteau penché : (x, y, z)."""
    a = penche(d)
    pts = [(0, y + 0.2, z) for y, zs in ((7.45, (-0.75, -0.3, 0.3, 0.75)), (6.75, (-0.5, 0.5))) for z in zs]
    return [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z) for x, y, z in pts]


def poteau(d):
    o = Objet('poteau', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.55).place(rz=math.degrees(penche(d)))
    b.tube([(0, -0.1, 0), (0, 2, 0), (0, 5, 0), (0, POTEAU, 0)], [0.17, 0.155, 0.135, 0.115], 9, bouts=True)
    for y, l in ((7.4, 0.95), (6.7, 0.7)):
        b.boite(-0.06, 0.06, y, y + 0.12, -l, l, 'frgdhb', long='w')
        f = b.avec(mat='rouille')
        for s in (-1, 1):
            f.barre((0.08, y - 0.45, 0.05 * s), (0.08, y + 0.03, l * 0.6 * s), 0.03)
    i = b.avec(mat='verre', teinte='ivoire', usure=0.3)
    for y, zs in ((7.52, (-0.75, -0.3, 0.3, 0.75)), (6.82, (-0.5, 0.5))):
        for z in zs:
            i.place(0, y, z).tour([(0.02, 0), (0.055, 0.03), (0.03, 0.06), (0.055, 0.09), (0.03, 0.13), (0, 0.14)], 8)
    for k in range(9):                                       # échelons de fer
        b.avec(mat='rouille').barre((-0.02, 2.4 + 0.45 * k, 0.1 if k % 2 else -0.1), (-0.02, 2.4 + 0.45 * k, 0.3 if k % 2 else -0.3), 0.022)
    pas = math.sin(penche(d))
    for bas, haut in zip(HAUTEURS, HAUTEURS[1:]):            # en escalier : un seul bloc arrêterait le joueur et les balles dans un mètre de vide
        o.volume((-pas * (bas + haut) / 2, (bas + haut) / 2, 0), (0.3 + pas * (haut - bas), haut - bas, 0.3))
    return o


def fils(d, ecart, dz):
    """Les fils entre deux poteaux : le premier à l'origine, le second à (ecart, 0, dz). Un fil a lâché et traîne au sol."""
    o = Objet('fils', d)
    r = Rep(o, mat='tole', teinte='charbon', usure=0.3)
    T = tetes(d)
    lache = 1 if d < 0.6 else 3
    for k, (x, y, z) in enumerate(T):
        a, b = V((x, y, z)), V((x + ecart, y, z + dz))
        if k < lache or (k == 4 and d > 0.4):                # rompu près du premier poteau : il tombe du second jusqu'au sol
            sol = V((b.x - 3.4 - 0.5 * k, 0.03, b.z - 1.9 - 0.45 * k))
            r.tube([b, b + (sol - b) * 0.25 + V((0.25, -1.4, 0)), b + (sol - b) * 0.6 + V((0.45, -1.3, 0)), sol, sol + V((-0.7, 0, 0.35)), sol + V((-1.2, 0, 1.1)), sol + V((-2.0, 0, 1.0))], 0.014, 3)
            r.tube([a, a + V((0.12, -1.3, 0.05)), a + V((0.05, -2.3 - 0.5 * k, 0))], 0.014, 3)
            continue
        fl = 0.55 + 0.35 * bruit('fl', k) + 0.4 * d
        r.tube([a + (b - a) * t - V((0, 4 * fl * t * (1 - t), 0)) for t in (i / 12 for i in range(13))], 0.014, 3, souple=lambda t: 0)
    return o


# --- Ce qui est tombé, ce qui a poussé --------------------------------------------------------------------------------------------
def eclat(r, L, H, P, cle, mat='brique', face=None):
    """Morceau de mur irrégulier : boîte aux coins déplacés, une face encore enduite."""
    C = {(a, b, c): (a * L / 2 * (0.7 + 0.45 * bruit(cle, a, b, c, 'x')), b * H / 2 * (0.75 + 0.35 * bruit(cle, a, b, c, 'y')), c * P / 2 * (0.7 + 0.45 * bruit(cle, a, b, c, 'z'))) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)}
    for n, q in (('f', ((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1))), ('r', ((1, -1, -1), (-1, -1, -1), (-1, 1, -1), (1, 1, -1))), ('d', ((1, -1, 1), (1, -1, -1), (1, 1, -1), (1, 1, 1))),
                 ('g', ((-1, -1, -1), (-1, -1, 1), (-1, 1, 1), (-1, 1, -1))), ('h', ((-1, 1, 1), (1, 1, 1), (1, 1, -1), (-1, 1, -1))), ('b', ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)))):
        k = r.avec(mat='enduit', teinte='ivoire', usure=0.7) if n == face else r.avec(mat=mat)
        p = [V(C[x]) for x in q]
        ch = k.charte()
        t = 0.08 if n == 'h' else 0
        for i in ((0, 1, 2), (0, 2, 3)):                    # les quatre points ne sont pas dans un même plan : deux triangles, une charte
            e1, e2 = (p[1] - p[0]).length, (p[3] - p[0]).length
            uv = ((0, 0), (e1, 0), (e1, e2), (0, e2))
            k.tri(ch, [p[x] for x in i], [uv[x] for x in i], ton=t)


def gravats(d):
    """Tas au pied de la façade ouverte, 4,4 × 3 m : ce qui manque au-dessus. Sa hauteur suit la destruction."""
    o = Objet('gravats', d, 0.5)
    H = 0.45 + 1.0 * d
    b = Rep(o, mat='brique', teinte='brut', mousse=0.6)
    def tas(x, z):
        r = math.hypot(x / 2.25, z / 1.55)
        return max(0, (1 - r ** 1.5)) * H * (0.7 + 0.6 * onde(x * 1.5 + 5, z * 1.5, 31))
    b.avec(mat='vase', mousse=0.62).nappe(lambda s, t: ((s - 0.5) * 4.6, tas((s - 0.5) * 4.6, (0.5 - t) * 3.2) * 0.8 - 0.03, (0.5 - t) * 3.2), 14, 10, 4.6, 3.2)
    n = round(34 + 90 * d)
    for k in range(n):
        a, q = 2 * math.pi * bruit('ga', k), bruit('gr', k) ** 0.6
        x, z = 2.15 * q * math.cos(a), 1.45 * q * math.sin(a)
        gros = bruit('gt', k) < 0.22 * (1.1 - q)
        s = 0.45 + 0.4 * bruit('gs', k) if gros else 0.12 + 0.16 * bruit('gs', k)
        r = b.place(x, tas(x, z) * 0.85 + s * 0.12, z, ry=360 * bruit('gy', k), rx=50 * (bruit('gx', k) - 0.5), rz=50 * (bruit('gz', k) - 0.5), ton=0.35 + 0.3 * bruit('gc', k))
        m = 'beton' if bruit('gm', k) < 0.3 else 'brique'
        eclat(r, s * 1.5, s * 0.75 if gros else s * 0.5, s, ('g', k), m, 'h' if gros and m == 'brique' and bruit('ge', k) < 0.7 else None)
    p = Rep(o, mat='bois', teinte='brun', usure=0.6)         # solives cassées
    for k in range(3 + round(3 * d)):
        x, z = 2.6 * (bruit('sx', k) - 0.5), 1.2 * (bruit('sz', k) - 0.5)
        p.place(x, tas(x, z) * 0.9 + 0.12, z, ry=360 * bruit('sr', k), rz=10 + 26 * bruit('si', k)).boite(-0.9, 0.7 + 0.5 * bruit('sl', k), -0.07, 0.07, -0.08, 0.08, 'frgdhb', pas=1.2)
    f = Rep(o, mat='rouille')
    for k in range(6 + round(6 * d)):
        x, z = 3.0 * (bruit('fx', k) - 0.5), 1.8 * (bruit('fz', k) - 0.5)
        y = tas(x, z) * 0.8
        q = 1.2 * (bruit('fi', k) - 0.5)
        f.tube([(x, y - 0.1, z), (x + q * 0.2, y + 0.35, z + 0.05), (x + q, y + 0.55 + 0.35 * bruit('fh', k), z + 0.3 * q)], 0.012, 3)
    manchou(Rep(o).place(-1.5, 0.28, 1.05, rx=-72, ry=20), 0.58, 1.45, 'tombee', 0.8)      # une fenêtre de l'étage, tombée là
    t = Rep(o, mat='tuile', mousse=0.55)                     # les tuiles du toit
    for k in range(round(14 + 40 * d)):
        x, z = 4.2 * (bruit('tx', k) - 0.5), 2.8 * (bruit('tz', k) - 0.5)
        r = t.place(x, tas(x, z) * 0.9 + 0.05, z, ry=360 * bruit('ty', k), rx=60 * (bruit('ti', k) - 0.5), rz=50 * (bruit('tj', k) - 0.5), ton=0.35 + 0.3 * bruit('tc', k))
        r.nappe(lambda a, b: (-0.07 * math.cos(math.pi * a), 0.05 * math.sin(math.pi * a), 0.12 - 0.24 * b), 4, 1, 0.2, 0.24)
    o.volume((0, H * 0.28, 0), (3.6, H * 0.56, 2.4)); o.volume((0, H * 0.62, 0), (1.8, H * 0.5, 1.2))
    return o


def racine(r, depart, but, cle, r0, r1, n=14, gigue=0.16, mur=None):
    """Une racine qui descend de depart à but en ondulant ; mur : la profondeur w qu'elle ne franchit pas."""
    a, b = V(depart), V(but)
    pts, rs = [], []
    for k in range(n + 1):
        t = k / n
        w = gigue * math.sin(math.pi * min(1, t * 1.15))
        p = a + (b - a) * t + V(((onde(t * 5, 0.3, cle) - 0.5) * 2 * w, 0, (onde(t * 5, 7.3, cle) - 0.5) * 1.2 * w))
        if mur is not None:
            p.z = max(p.z, mur + r0 * 0.4)
        pts.append(p); rs.append(r0 + (r1 - r0) * t ** 0.7 + 0.25 * r0 * (bruit(cle, k) - 0.5))
    r.tube(pts, rs, 6)
    return pts


def figuier(d):
    """Jeune figuier étrangleur : pied de l'objet au sol, à l'aplomb du pilier du bout ; il a pris dans l'étage (y = 4,5), ses racines
    descendent le long du pilier. La face du pilier est en w = 0. Il pousse d'autant plus que la brèche est large."""
    o = Objet('figuier', d)
    g = 0.75 + 0.45 * d
    e = Rep(o, mat='ecorce', teinte='brut', usure=0.5, mousse=0.6)
    souche = V((0, ETAGE + 0.15, 0.1))
    for k, (x, z) in enumerate(((-0.42, 0.18), (-0.18, 0.32), (0.12, 0.38), (0.36, 0.2), (0.46, -0.25), (-0.02, 0.62), (0.7, 0.3), (-0.75, 0.42))):
        if k > 4 + 4 * d:
            break
        racine(e, souche + V((x * 0.4, 0.1 * (k % 2), 0.1)), (x * 1.5, -0.03, z * 1.5 + 0.1), k + 1, 0.085 * g, 0.035 * g, mur=0.02 if abs(x) < 0.33 else None)
    for k in range(7):                                       # racines aériennes, qui ne touchent pas le sol
        x = -1.5 + 0.55 * k
        racine(e, (x * 0.75, 5.9 + 0.3 * bruit('ra', k), 0.5 + 0.3 * bruit('rz', k)), (x, 2.4 + 1.8 * bruit('rb', k), 0.55 + 0.3 * bruit('rz', k)), 40 + k, 0.022, 0.006, 8, 0.12)
    branches = []
    for k in range(6):
        a = -0.4 + math.pi * 1.25 * (k / 5) - 0.35
        h = 1.3 + 1.2 * bruit('bh', k)
        l = (1.0 + 0.9 * bruit('bl', k)) * g
        b1 = souche + V((l * 0.45 * math.cos(a), h * 0.55 * g, 0.3 + l * 0.35 * math.sin(a)))
        b2 = souche + V((l * math.cos(a), h * g, 0.35 + l * 0.8 * math.sin(a)))
        e.tube([souche + V((0, -0.1, 0)), souche + V((0.1 * math.cos(a), 0.25, 0.1)), b1, b2], [0.13 * g, 0.11 * g, 0.06 * g, 0.022], 6)
        branches += [b1, (b1 + b2) / 2, b2, b2 + V((0.2 * math.cos(a), 0.15, 0.1))]
    f = Rep(o, mat='feuille', teinte='vert', usure=0.5)
    c = sum(branches, V((0, 0, 0))) / len(branches)
    n = round(26 + 14 * d)
    for j, b in enumerate(branches):
        for k in range(n):
            u, v, w = (bruit('f', j, k, x) * 2 - 1 for x in 'uvw')
            q = V((u, v * 0.7, w))
            if q.length > 1:
                q = q / q.length
            p = b + q * 0.62 * g
            dehors = (p - c).normalized()
            dire = dehors * 0.8 + V((bruit('f', j, k, 'a') - 0.5, -0.25 - 0.4 * bruit('f', j, k, 'b'), bruit('f', j, k, 'c') - 0.5))
            t = 0.20 + 0.17 * bruit('f', j, k, 't')           # des feuilles deux fois trop grandes
            f.avec(ton=0.32 + 0.3 * min(1, (p - c).length / 1.8) + 0.12 * bruit('f', j, k, 'n')).feuille(p, dire, t * 0.62, t, souple=0.8)
    feuillage(f, lambda a, b: (3.6 * a ** 1.4, 4.55 - (0.25 + 1.5 * (1 - a) * b) * b, 0.12), round(130 + 60 * d), 'facade')
    o.volume((0, 2.3, 0.25), (1.3, 4.6, 0.7))
    return o


def feuillage(f, ou, n, cle, t0=0.10, t1=0.12):
    """Un tapis de feuilles qui pend : ou(a, b) rend le point du support, a et b de 0 à 1 ; le dehors est vers +w."""
    for k in range(n):
        a, b = bruit(cle, k, 'a'), bruit(cle, k, 'b')
        t = t0 + t1 * bruit(cle, k, 't')
        f.avec(ton=0.30 + 0.35 * bruit(cle, k, 'n')).feuille(V(ou(a, b)) + V((0, 0, 0.10 * bruit(cle, k, 'w'))), (bruit(cle, k, 'x') - 0.5, -0.75, 0.35 + 0.4 * bruit(cle, k, 'z')), t * 0.75, t, souple=0.5)


def arbuste(d):
    """Un jeune arbre de 2,5 m sorti d'un joint du quai : tronc tordu, racines qui soulèvent les dalles."""
    o = Objet('arbuste', d)
    e, f = Rep(o, mat='ecorce', mousse=0.7), Rep(o, mat='feuille', teinte='vert')
    tronc = [V((0, -0.05, 0)), V((0.06, 0.5, 0.03)), V((-0.04, 1.0, 0.08)), V((0.05, 1.45, 0.05))]
    e.tube(tronc, [0.10, 0.075, 0.06, 0.045], 7)
    for k in range(6):
        a = 2 * math.pi * k / 6 + bruit('aa', k)
        e.tube([(0, 0.12, 0), (0.25 * math.cos(a), 0.05, 0.25 * math.sin(a)), (0.75 * math.cos(a + 0.3), 0.0, 0.75 * math.sin(a + 0.3))], [0.06, 0.04, 0.012], 5)
    bouts = []
    for k in range(7):
        a, l = 2.4 * k, 0.5 + 0.45 * bruit('al', k)
        p = tronc[2 + (k % 2)]
        q = p + V((l * math.cos(a), 0.35 + 0.6 * bruit('ah', k), l * math.sin(a)))
        e.tube([p, (p + q) / 2 + V((0, 0.08, 0)), q], [0.04, 0.028, 0.012], 5)
        bouts += [(p + q) / 2, q]
    c = sum(bouts, V((0, 0, 0))) / len(bouts)
    for j, b in enumerate(bouts):
        for k in range(30):
            q = V([bruit('af', j, k, x) * 2 - 1 for x in 'uvw'])
            p = b + q * 0.36
            t = 0.12 + 0.10 * bruit('af', j, k, 't')
            f.avec(ton=0.32 + 0.3 * min(1, (p - c).length / 1.1) + 0.12 * bruit('af', j, k, 'n')).feuille(p, (p - c).normalized() * 0.8 + V((0, -0.35, 0)), t * 0.6, t, souple=0.7)
    o.volume((0, 0.8, 0), (0.3, 1.6, 0.3))
    return o


def arbre(d):
    """Un arbre de rue de 8 m : tronc de 5 m dans son bloc de 1 × 1, couronne claire de 6 m de large au-dessus de 4 m."""
    o = Objet('arbre', d)
    e, f = Rep(o, mat='ecorce', mousse=0.62), Rep(o, mat='feuille', teinte='vert')
    tronc = [V((0, -0.05, 0)), V((0.08, 1.2, 0.04)), V((-0.06, 2.6, 0.10)), V((0.05, 4.0, 0.0)), V((0.0, 5.2, 0.05))]
    e.tube(tronc, [0.44, 0.30, 0.27, 0.24, 0.15], 9)
    for k in range(7):                                       # les racines soulèvent les dalles
        a = 2 * math.pi * k / 7 + bruit('tr', k)
        e.tube([(0.1 * math.cos(a), 0.5, 0.1 * math.sin(a)), (0.40 * math.cos(a), 0.14, 0.40 * math.sin(a)), (1.1 * math.cos(a + 0.25), -0.02, 1.1 * math.sin(a + 0.25))], [0.16, 0.11, 0.03], 5)
    bouts = []
    for k in range(9):
        a, l, h = 2.4 * k, 1.5 + 1.1 * bruit('tl', k), 1.2 + 2.0 * bruit('th', k)
        p = tronc[3] + (tronc[4] - tronc[3]) * bruit('tp', k)
        m, q = p + V((l * 0.5 * math.cos(a), h * 0.55, l * 0.5 * math.sin(a))), p + V((l * math.cos(a), h, l * math.sin(a)))
        e.tube([p, m, q], [0.12, 0.075, 0.025], 6)
        bouts += [m, q, (m + q) / 2 + V((0.5 * math.cos(a + 1.4), 0.25, 0.5 * math.sin(a + 1.4))), (m + q) / 2 + V((0.5 * math.cos(a - 1.4), 0.1, 0.5 * math.sin(a - 1.4)))]
    c = V((0, 5.9, 0))
    for j, b in enumerate(bouts):
        for k in range(20):
            q = V([bruit('tf', j, k, x) * 2 - 1 for x in 'uvw'])
            p, t = b + q * 0.62, 0.26 + 0.16 * bruit('tf', j, k, 't')
            f.avec(ton=0.30 + 0.32 * min(1, (p - c).length / 2.8) + 0.12 * bruit('tf', j, k, 'n')).feuille(p, (p - c).normalized() * 0.8 + V((0, -0.45, 0)), t * 0.6, t, souple=0.8)
    o.volume((0, 2.5, 0), (1, 5, 1))
    return o


def bambou(d):
    """Une touffe de bambous vivants, jusqu'à 5,5 m : la plante qui gagne le plus vite au bord de l'eau."""
    o = Objet('bambou', d)
    m, f = Rep(o, mat='ecorce', teinte='bambou-vif', usure=0.3, mousse=0.4), Rep(o, mat='feuille', teinte='vert')
    for k in range(13):
        a, r, h = 2 * math.pi * bruit('ba', k), 0.55 * bruit('br', k) ** 0.6, 3.2 + 2.3 * bruit('bh', k)
        c = V((math.cos(a), 0, math.sin(a)))
        P = lambda t: c * (r + 1.1 * t ** 2.4) + V((0, h * t * (1 - 0.10 * t * t), 0))
        n = 7
        for i in range(n):
            q = m.avec(ton=0.42 + 0.2 * bruit('bt', k))
            q.tube([P(i / n), P((i + 0.94) / n), P((i + 1) / n)], [0.03 * (1 - 0.7 * i / n), 0.03 * (1 - 0.7 * i / n), 0.036 * (1 - 0.7 * (i + 1) / n)], 5)
            if i < 2:
                continue
            for j in range(6 + 2 * i):
                b = 2 * math.pi * bruit('bf', k, i, j)
                s = P((i + bruit('bg', k, i, j)) / n) + V((math.cos(b), 0.1, math.sin(b))) * 0.42 * bruit('bi', k, i, j)
                f.avec(ton=0.40 + 0.3 * bruit('bn', k, i, j)).feuille(s, (math.cos(b), -0.45 - 0.5 * bruit('bj', k, i, j), math.sin(b)), 0.035, 0.24, pli=0.1, souple=0.8)
    o.volume((0, 1.2, 0), (0.9, 2.4, 0.9))
    return o


def liane(d):
    """Trois mètres de plantes grimpantes qui passent le bord du quai et tombent vers l'eau. Le nu du mur est en w = 0."""
    o = Objet('liane', d)
    e, f = Rep(o, mat='ecorce', mousse=0.8), Rep(o, mat='feuille', teinte='vert')
    for k in range(9):
        u, l = -1.4 + 0.35 * k, 0.7 + 0.9 * bruit('ll', k)
        e.tube([(u + 0.3 * (bruit('lu', k) - 0.5), 0.04, -0.7), (u, 0.05, 0.05), (u + 0.1, -0.35 * l, 0.13), (u + 0.25 * (bruit('lv', k) - 0.5), -l, 0.12)], [0.02, 0.018, 0.013, 0.005], 4)
    bas = lambda a: 0.5 + 1.0 * onde(a * 4, 0.5, 71)
    feuillage(f, lambda a, b: (-1.6 + 3.2 * a, 0.08 - bas(a) * b, 0.08), 190, 'chute')
    feuillage(f, lambda a, b: (-1.5 + 3.0 * a, 0.10, -0.9 * b * onde(a * 4, 3.5, 72)), 80, 'bord')
    return o


def herbe(d):
    """Une touffe d'herbes hautes, 60 cm."""
    o = Objet('herbe', d)
    f = Rep(o, mat='feuille', teinte='herbe')
    for k in range(26):
        a, r = 2 * math.pi * bruit('ha', k), 0.13 * bruit('hr', k)
        h, p = 0.3 + 0.42 * bruit('hh', k), 0.10 + 0.32 * bruit('hp', k)
        l = 0.011 + 0.008 * bruit('hl', k)
        base, c, s = V((r * math.cos(a), 0, r * math.sin(a))), V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
        P = [base, base + c * p * 0.25 + V((0, h * 0.6, 0)), base + c * p + V((0, h, 0))]
        q = f.avec(ton=0.4 + 0.25 * bruit('hc', k))
        ch = q.charte()
        for t, uv, so in (((P[0] + s * l, P[0] - s * l, P[1] - s * l * 0.8), ((0.55, 0), (0.95, 0), (0.95, 0.6)), (0, 0, 0.5)), ((P[0] + s * l, P[1] - s * l * 0.8, P[1] + s * l * 0.8), ((0.55, 0), (0.95, 0.6), (0.55, 0.6)), (0, 0.5, 0.5)),
                          ((P[1] + s * l * 0.8, P[1] - s * l * 0.8, P[2]), ((0.55, 0.6), (0.95, 0.6), (0.75, 1)), (0.5, 0.5, 1))):
            q.tri(ch, t, uv, souples=so)
    return o


def fougere(d):
    """Une fougère de 90 cm, sept frondes."""
    o = Objet('fougere', d)
    f = Rep(o, mat='feuille', teinte='vert')
    for k in range(7):
        a = 2 * math.pi * (k + 0.5 * bruit('oa', k)) / 7
        L, H = 0.5 + 0.22 * bruit('ol', k), 0.42 + 0.22 * bruit('oh', k)
        c, s = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
        P = lambda t: c * L * t + V((0, H * math.sin(min(1, t * 1.15) * 2.3) * 1.0, 0))
        q = f.avec(ton=0.42 + 0.2 * bruit('oc', k))
        n = 9
        for i in range(1, n + 1):
            t = i / n
            p, l = P(t), 0.20 * math.sin(math.pi * min(1, 0.18 + t * 0.82)) + 0.02
            av = (P(min(1, t + 0.08)) - P(t - 0.08)).normalized()
            for g in (-1, 1):
                if bruit('op', k, i, g) < 0.08:
                    continue
                e = p + s * g * l + av * l * 0.35 - V((0, l * 0.25, 0))
                ch = q.charte()
                t3 = (p - av * 0.028, e, p + av * 0.028)
                q.tri(ch, t3 if g < 0 else t3[::-1], ((0.3, 0), (0.7, 0.4), (0.6, 0)), souples=(t * 0.8, t * 0.8 + 0.1, t * 0.8))
    return o


# --- Le sol du quai -----------------------------------------------------------------------------------------------------------------
def dalles(nom, d, graine, impairs=(-1.0, 1.0, 3.0)):
    """Quatre mètres de rue : longues dalles de granit de 2 × 0,5 m sur leur lit de vase. La destruction les soulève et en casse.
    impairs : les coupes d'un rang sur deux ; par défaut il déborde d'un mètre sur le module voisin, pour qu'aucun joint ne soit continu."""
    o = Objet(nom, d)
    v = Rep(o, mat='vase', mousse=0.55)
    creux = lambda x, z: -0.055 + 0.05 * (onde(x * 1.6 + graine * 9, z * 1.6, graine) - 0.35)
    plat = lambda x: 1 if abs(x) < 1.99 else 0                # les bords des modules se rejoignent à la même hauteur
    v.nappe(lambda s, t: (-2 + 4 * s, creux(-2 + 4 * s, 2 - 4 * t) if plat(-2 + 4 * s) and plat(2 - 4 * t) else -0.05, 2 - 4 * t), 8, 8, 4, 4)
    g = Rep(o, mat='dalle', mousse=0.5)
    for j in range(8):
        bords = impairs if j % 2 else (-2.0, 0.0, 2.0)
        for i, (a, b) in enumerate(zip(bords, bords[1:])):
            z0, z1 = -2 + 0.5 * j, -1.5 + 0.5 * j
            n = lambda *k: bruit(graine, i, j, *k)
            bord = a <= -2 or b >= 2 or j in (0, 7)           # celles du bord restent sages : elles touchent le module voisin
            if n('manque') < (0.02 + 0.20 * d) * (0.4 if bord else 1):
                continue
            jeu = 0.35 if bord else 1
            e = 0.014
            r = g.place((a + b) / 2, (n('h') - 0.6) * (0.012 + 0.05 * d) * jeu, (z0 + z1) / 2, rx=(n('rx') - 0.5) * 9 * d * jeu, rz=(n('rz') - 0.5) * 6 * d * jeu, ry=(n('ry') - 0.5) * 2.5 * d * jeu,
                        ton=0.40 + 0.2 * n('t'), mousse=0.42 + 0.2 * n('m'))
            L, P = (b - a) / 2 - e, 0.25 - e
            fente = (n('f') - 0.5) * L if n('casse') < 0.15 + 0.6 * d and L > 0.3 else None
            morceaux = [(-L, L)] if fente is None else [(-L, fente - 0.012), (fente + 0.012, L)]
            for m, (p, q) in enumerate(morceaux):
                s = r if m == 0 else r.place(0, -0.008 - 0.03 * d * n('b'), 0, rz=(n('c') - 0.5) * 7 * d)
                bi = 0.0 if fente is None else 0.05 * (n('bi') - 0.5) * (1 if m else -1)
                c, y = 0.012, 0.0
                T = [(p + c, y, P - c), (q - c + (bi if m == 0 and fente else 0), y, P - c), (q - c, y, -P + c), (p + c + (bi if m == 1 else 0), y, -P + c)]
                B = [(p, y - 0.016, P), (q + (bi if m == 0 and fente else 0), y - 0.016, P), (q, y - 0.016, -P), (p + (bi if m == 1 else 0), y - 0.016, -P)]
                S = [(x, y - 0.12, z) for x, _, z in B]
                ox = 3 * n('o')
                uv = lambda t: (t[0] + ox, -t[2] + j * 0.5 - t[1])
                ch = s.charte()
                for k in ((0, 1, 2), (0, 2, 3)):
                    s.tri(ch, [T[x] for x in k], [uv(T[x]) for x in k])
                t_sg = (1, -1, -1, 1)
                for x in range(4):
                    w = (x + 1) % 4
                    for q4, ton in (((B[x], B[w], T[w], T[x]), 0.10), ((S[x], S[w], B[w], B[x]), -0.18)):
                        sg = t_sg[x]                      # chaque chant se déplie vers l'extérieur de la dalle, jamais par-dessus
                        cu = lambda t: (t[0] + ox, -t[2] + j * 0.5 + sg * t[1]) if x in (0, 2) else (t[0] + ox + sg * t[1], -t[2] + j * 0.5)
                        for k in ((0, 1, 2), (0, 2, 3)):
                            s.tri(ch, [q4[y4] for y4 in k], [cu(q4[y4]) for y4 in k], ton=ton)
    o.volume((0, -0.5, 0), (4, 1, 4))
    return o


def bord(d):
    """Quatre mètres du bord du quai : couronnement de granit, mur qui plonge dans le canal. Le nu du mur est en w = 0, vers l'eau."""
    o = Objet('bord', d)
    g = Rep(o, mat='dalle', mousse=0.6)
    for k in range(4):
        n = lambda *a: bruit('bord', k, *a)
        g.place(-1.5 + k, -0.02 * d * n('h'), 0.0, ry=(n('r') - 0.5) * 2 * d, ton=0.42 + 0.2 * n('t')).bloc(-0.49, 0.49, -0.35, 0.02, -0.55, 0.06 + 0.04 * n('w'), 0.03, 'fgdh')
    g.avec(mousse=0.8, ton=0.35).rect((-2, -1.7, 0), (2, -1.7, 0), (-2, -0.33, 0), pas=1)
    o.volume((0, -0.85, -0.25), (4, 1.7, 0.5))
    return o


OBJETS = {
    'travee-planches': lambda d: travee('travee-planches', d, 'planches'), 'travee-porte': lambda d: travee('travee-porte', d, 'porte'), 'travee-ouverte': lambda d: travee('travee-ouverte', d, 'ouverte', gauche=True),
    'pilier': pilier, 'auvent': auvent, 'enseigne': enseigne, 'etal': etal, 'caisses': caisses, 'jarres': jarres, 'cuisine': cuisine, 'cyclo': cyclo, 'borne': borne, 'borne-nue': lambda d: borne(d, 'borne-nue'), 'grue': grue, 'cable': cable, 'panier': panier, 'appui-panier': appui_panier,
    'poteau': poteau, 'fils': lambda d: fils(d, 22.0, 1.0), 'gravats': gravats, 'figuier': figuier, 'arbuste': arbuste, 'arbre': arbre, 'bambou': bambou, 'liane': liane, 'herbe': herbe, 'fougere': fougere, 'bord': bord,
}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi, **k: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source, **k)
FICHES = [
    fiche('Boutiques sous arcade', ['travee-ouverte', 'travee-planches', 'travee-porte', 'pilier'], 'la place du marché, côté sud', 'avant, pendant, après', 'vu', "Des boutiques sous des logements, le trottoir à l'abri de la pluie. Le souffle venu du port a ouvert le dernier étage ; du linge pourrit encore à ses perches."),
    fiche('Porte en trois couches', ['travee-porte'], 'la place du marché, côté sud', 'avant, après', 'vu', "L'entrée des logements : des battants bas, une grille de rondins qui laisse passer l'air, une porte pleine pour la nuit. Forcée par les pillards.", vise=(-0.6, 1.4, -3.2, 1.5)),
    fiche('Herboristerie', ['travee-ouverte'], 'la place du marché, côté sud', 'avant, pendant, après', 'supposé', "Un mur de petits tiroirs à remèdes, vidés un par un par les pillards. Le souffle a crevé le plafond : le jour tombe dessus.", vise=(0, 1.4, -5.0, 1.9)),
    fiche('Auvent de toile', ['auvent'], 'la place du marché, côté sud', 'avant, pendant', 'vu', "Le marchand y sortait ses paniers les jours de pluie. Une perche de bambou a lâché du côté du port, la toile pend."),
    fiche('Enseigne pendue', ['enseigne'], 'la place du marché, côté sud', 'avant, pendant', 'vu', "Le nom de la boutique, lisible de loin. La peinture est partie avec la pluie ; aucun mot chinois avant relecture."),
    fiche('Étal de poissonnier', ['etal'], 'le marché couvert', 'avant, pendant', 'supposé', "Des planches en pente, des baquets pour le poisson vivant, une bassine émaillée, une balance à fléau. Quitté un matin de marché : les couteaux sont restés."),
    fiche('Pile de caisses et de sacs', ['caisses'], 'le quai, les rues, les bâtiments', 'avant, après', 'supposé', "Déposée par les porteurs, leur perche encore appuyée contre, jamais rentrée. Les pillards ont ouvert les côtés pour voir ce qu'il y avait dedans."),
    fiche('Jarres à eau', ['jarres'], 'la place, la cour au banian, une rue, le restaurant', 'avant', 'supposé', "La réserve d'eau, faute de robinet. Dehors, sous la descente du toit, elles se remplissent encore à chaque pluie, d'où la mousse ; celles du restaurant sont à sec."),
    fiche('Cuisine ambulante', ['cuisine'], 'la place du marché', 'avant, pendant', 'vu', "Un marchand de soupe la portait sur l'épaule : le fourneau à un bout de la perche, les tiroirs et les bols à l'autre, deux tabourets pour les clients. Posée là ce matin-là."),
    fiche('Cyclo-pousse', ['cyclo'], 'la place du marché', 'avant, pendant', 'vu', "Il attendait un client. Le souffle l'a couché vers l'ouest et a arraché une roue ; personne n'est revenu le relever."),
    fiche("Bornes d'amarrage et bord du quai", ['borne', 'borne-nue', 'bord'], 'le quai', 'avant', 'supposé', "On y attachait les bateaux. Loin de la grue, un reste de cordage a pourri sur place."),
    fiche('Mât de levage', ['grue', 'appui-panier'], 'le quai', 'avant, après', 'décrit', "Des troncs et des bambous ligaturés, un treuil à bras : il vidait les bateaux. Ceux d'en face y ont accroché leur câble."),
    fiche('Câble', ['cable'], "le quai, vers l'autre rive", 'après', 'supposé', "Le seul lien avec les tiens, sur l'autre rive. Lui, le panier et ce qu'il apporte sont les seules choses neuves du quartier."),
    fiche("Panier marqué d'orange", ['panier'], 'le quai, au pied du mât', 'après', 'supposé', "Les tiens l'envoient d'en face avec ta commande ; il descend du mât au bout de sa corde. Le chiffon orange se voit de loin."),
    fiche('Poteaux électriques et fils', ['poteau', 'fils'], 'le quai', 'avant, pendant', 'supposé', "Ils portaient le courant le long du quai, vers l'entrepôt et la halle. Le souffle les a penchés vers l'ouest ; des fils ont lâché et traînent au sol, morts depuis quarante ans."),
    fiche('Tas de gravats', ['gravats'], 'la place du marché, au pied du mur ouvert', 'pendant', 'supposé', "C'est le mur qui manque au-dessus : même brique grise, mêmes tuiles, une fenêtre de l'étage."),
    fiche('Jeune figuier', ['figuier'], 'la place du marché, dans le mur ouvert', 'après', 'supposé', "Une graine du grand banian de la cour, tombée dans la brèche. Il a muté : ses feuilles sont trop grandes."),
    fiche("Verdure de l'eau et du jour", ['bambou', 'arbuste', 'arbre', 'liane', 'herbe', 'fougere'], "le quai, la cour, sous les toits crevés", 'après', 'supposé', "Mousse, lianes, bambous et jeunes arbres partent du canal, des fuites et des trous de lumière. Ailleurs, c'est sec et presque nu."),
]
