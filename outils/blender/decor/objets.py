# Les objets du premier lot (docs/OBJETS_3D.md). Chaque fonction rend un Objet dessiné autour de son pied, pour une destruction d de
# 0 (debout, abîmé par le temps) à 1 (ravagé). Changer un aspect, c'est changer un nombre ici et relancer fabriquer.py.
# Cotes du plan (Xiguan.json) : étage à 4,5 m, dalle de 0,32, murs de 0,42 × 4,18, caisses 4 × 1,7 × 3, étal 6 × 1,3 × 3,
# borne 0,8 × 1 × 0,8, garde-corps 1,05 × 0,2 ; grue du quartier jouable : mât 1,2 × 14, flèche de 14 m.
# Le souffle est venu de l'est (le port, en aval) : tout penche et casse de ce côté.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde

ETAGE, DALLE, MUR, HAUT, HAUT_ETAGE = 4.5, 0.32, 0.42, 4.18, 3.4
PROF = 3.0                      # profondeur de l'arcade, du nu des piliers au mur des boutiques


# --- La façade à arcade : un morceau de 4 m, sa boutique, son logement -----------------------------------------------------------
def volet(r, L, H, etat, d, sens=1):
    """Volet persienné sur sa charnière, qui s'étend vers +u. sens = -1 : le repère a fait demi-tour, le dehors est en -w."""
    if etat == 'absent':
        return
    a = {'ferme': 0, 'entrouvert': -38, 'ouvert': -165, 'pend': -24}[etat]
    r = r.place(ry=a * sens, rz=-11 if etat == 'pend' else 0, mat='bois', teinte='jade')
    for u in (0, L - 0.07):
        r.boite(u, u + 0.07, 0, H, -0.02, 0.02, 'frgdhb', long='y')
    for y in (0, H / 2 - 0.05, H - 0.1):
        r.boite(0.07, L - 0.07, y, y + 0.1, -0.018, 0.018, 'frhb')
    for y0 in (0.1, H / 2 + 0.05):
        n = 7
        for k in range(n):
            if bruit(r.o.nom, y0, k, round(r.M[0][3], 2)) < 0.08 + 0.35 * d:
                continue
            y = y0 + (k + 0.5) * (H / 2 - 0.15) / n
            r.place(0, y, 0, rx=38).boite(0.06, L - 0.06, -0.055, 0.055, -0.006, 0.006, 'fr')


def console(r, u, sens):
    """Le coin arrondi entre le pilier et la poutre."""
    R, n = 0.55, 6
    arc = [(u + sens * R * (1 - math.sin(a)), 3.62 - R * (1 - math.cos(a))) for a in (math.pi / 2 * k / n for k in range(n + 1))]
    for z, s in ((0, 1), (-0.5, -1)):
        ch = r.charte()
        for a, b in zip(arc, arc[1:]):
            t = [(u, 3.62, z), (*a, z), (*b, z)]
            r.poly(t if (sens > 0) == (s < 0) else t[::-1], ch)
    ch = r.charte()
    r.nappe(lambda s, t: (*arc[round(s * n)], -0.5 * (1 - t) if sens > 0 else -0.5 * t), n, 1, 0.9, 0.5, ch)


def garde_corps(r, L, d, souffle=1, h=1.05, ep=0.2):
    """Garde-corps de fer à croisillons, de 0 à L le long de u, centré en w = 0. souffle : 1 tordu vers u = L, -1 vers u = 0, 0 droit."""
    r = r.avec(mat='tole', teinte='charbon', usure=0.62)
    plie = lambda u, y: 0.55 * d * max(0, (u / L if souffle > 0 else 1 - u / L) - 0.45) ** 1.5 * (y / h) if souffle else 0
    P = lambda u, y: (u, y - 0.25 * plie(u, y), plie(u, y))
    n = max(2, round(L / 0.5))
    for y, l in ((h - 0.03, 0.07), (0.12, 0.04), (h - 0.24, 0.035)):
        r.tube([P(L * k / n, y) for k in range(n + 1)], l / 2 * 1.2, 6 if l > 0.05 else 4, bouts=True)
    m = max(1, round(L / 1.0))
    for k in range(m + 1):
        u = min(L - 0.03, max(0.03, L * k / m))
        r.barre(P(u, 0), P(u, h - 0.03), 0.06)
        r.boite(u - 0.07, u + 0.07, 0, 0.02, -ep / 2, ep / 2, 'frgdh')
    for k in range(m):
        a, b = L * k / m + 0.05, L * (k + 1) / m - 0.05
        c = (a + b) / 2
        if bruit(r.o.nom, 'x', k, round(r.M[0][3], 1)) < 0.75 * d - 0.15:
            continue                                        # panneau arraché
        for p, q in (((a, 0.12), (b, h - 0.24)), ((a, h - 0.24), (b, 0.12))):
            r.barre(P(*p), P(*q), 0.022, 0.03)
        w = 0.17
        for p, q in (((c - w, 0.46), (c, 0.46 + w)), ((c, 0.46 + w), (c + w, 0.46)), ((c + w, 0.46), (c, 0.46 - w)), ((c, 0.46 - w), (c - w, 0.46))):
            r.barre(P(*p), P(*q), 0.022, 0.03)


def travee(nom, d, sorte, gauche=False, droite=False):
    """sorte : 'volets' (boutique fermée de planches), 'balcon' (rideau de fer forcé), 'ouverte' (l'étage éventré par le souffle).
    gauche, droite : pignon plein de ce côté."""
    o = Objet(nom, d)
    casse = sorte == 'ouverte'
    murs = Rep(o, mat='enduit', teinte={'volets': 'ivoire', 'balcon': 'jade', 'ouverte': 'ocre'}[sorte], usure=0.5 + (0.12 if casse else 0))
    beton, bois = murs.avec(mat='beton', teinte='brut', usure=0.5), murs.avec(mat='bois', teinte='brun', usure=0.6)
    R = 0.9 + 4.3 * d if casse else 0                       # rayon arraché, depuis l'angle haut côté port
    parti = lambda u, y, w=0.0: casse and math.hypot((u + 2.1) * 0.9, (y - 8.35) * 0.75, w * 0.55) < R + 1.1 * (onde(u * 1.7 + 9, y * 1.7 + w, 3) - 0.5) + 0.5 * (onde(u * 5, y * 5 + w * 5, 4) - 0.5)
    # Hauteur de mur encore debout à l'étage : les volumes simples s'arrêtent où le souffle a mordu.
    # shortcut: une boîte par mètre, arrêtée au premier trou ; un pan resté debout au-dessus n'arrête rien, à affiner si l'étage se joue.
    reste = lambda u, w=0.0: next((j * 0.125 for j in range(27) if parti(u, ETAGE + j * 0.125, w)), HAUT_ETAGE)
    eclat = lambda u, y: d > 0.55 and onde(u * 1.3 + 40, y * 1.3, len(nom)) > 1.16 - 0.28 * d

    # Le pilier de gauche, sa base carrelée, la poutre et ses coins arrondis.
    p = beton.place(-2)
    p.bloc(-0.3, 0.3, 0.9, 3.62, -0.6, 0, 0.035, 'frgd', pas=1.0)
    p.avec(mat='carreau', teinte='vert').bloc(-0.33, 0.33, 0, 0.9, -0.63, 0.03, 0.02, 'frgdh')
    p.bloc(-0.36, 0.36, 3.42, 3.62, -0.66, 0.06, 0.03, 'frgdb')
    murs.mur(4, 0.625, 0.5, lambda u, y: 2 if eclat(u, y) else 1, u0=-2, y0=3.62, tranche=('beton', 'brut'))
    murs.rect((-2, 3.62, -0.5), (2, 3.62, -0.5), (-2, 3.62, 0), pas=1)
    console(murs, -1.7, 1); console(murs, 1.7, -1)

    # Le plancher de l'étage : plafond blanchi, solives, bandeau mouluré sur la rue. Le bandeau casse avec le reste.
    murs.avec(teinte='ivoire', usure=0.6).rect((-2, HAUT, -PROF), (2, HAUT, -PROF), (-2, HAUT, -0.5), pas=1)
    for u in (-1.2, 0, 1.2):
        bois.boite(u - 0.07, u + 0.07, 3.96, HAUT, -PROF, -0.5, 'gdb', pas=1.3, long='w')
    for k in range(4):
        u = -2 + k
        if not parti(u + 0.5, ETAGE - 0.4):
            beton.bloc(u, u + 1, 4.245, 4.4, -0.05, 0.10, 0.02, 'fhb' + ('g' if k == 0 else '') + ('d' if k == 3 else ''))
            beton.bloc(u, u + 1, 4.4, ETAGE, -0.05, 0.17, 0.02, 'fhb' + ('g' if k == 0 else '') + ('d' if k == 3 else ''))
    creve = lambda u, w: casse and math.hypot(u + 1.7, w + 0.2) < 2.9 * d - 0.35 + 0.8 * (onde(u * 2, w * 2, 8) - 0.5)
    sol = bois.place(0, ETAGE, 0, rx=-90)                    # plancher vu d'en haut, crevé côté port quand d monte
    sol.mur(4, PROF, 0.1, lambda u, y: 2 if creve(u, -y) else 1, u0=-2, tranche=('bois', 'brun'), cu=0.5, cy=0.25)

    # Le mur de la boutique, en retrait, et sa baie.
    fond = murs.place(0, 0, -PROF)
    baie = (-1.25, 1.25, 0, 2.75)
    dans = lambda u, y, b: b[0] < u < b[1] and b[2] < y < b[3]
    fond.mur(4, HAUT, MUR, lambda u, y: 0 if dans(u, y, baie) else 2 if eclat(u + 7, y) else 1, u0=-2, cy=HAUT / 34, dos=dict(teinte='ivoire'))
    for a, b in ((-2, -1.4), (1.4, 2)):
        fond.avec(mat='carreau', teinte='vert').bloc(a, b, 0, 0.9, 0, 0.05, 0.01, 'fhgd')
    fb = fond.place(0, 0, -0.2, mat='bois', teinte='jade')
    for u in (-1.25, 1.17):
        fb.boite(u, u + 0.08, 0, 2.75, -0.05, 0.05, 'frgd', long='y')
    fb.boite(-1.17, 1.17, 2.2, 2.28, -0.05, 0.05, 'frhb')
    for k in range(6):
        fb.boite(-1.17 + (k + 0.5) * 0.39 - 0.015, -1.17 + (k + 0.5) * 0.39 + 0.015, 2.28, 2.75, -0.02, 0.02, 'frgd', long='y')
    if sorte == 'volets':                                    # planches debout, deux arrachées par les pillards
        for k in range(8):
            if k in (4, 5) or bruit(nom, 'pl', k) < 0.5 * d:
                continue
            fb.place(-1.17 + k * 0.2925, 0, 0.03, rz=(bruit(nom, k) - 0.5) * 5 * (k > 3)).boite(0.005, 0.285, 0, 2.2, -0.02, 0.02, 'frgdh', long='y', pas=1.2)
    elif sorte == 'balcon':                                  # rideau de fer forcé : relevé d'un coin, gondolé
        t = fb.avec(mat='ondulee', teinte='rouille', usure=0.7)
        leve = lambda s: 0.45 + 0.75 * s * s
        t.nappe(lambda s, y: (-1.17 + 2.34 * s, leve(s) + (2.2 - leve(s)) * y, 0.05 + 0.22 * (1 - y) ** 2 * math.sin(3.1 * s) * (0.5 + d)), 10, 6, 2.2, 2.34)
        fb.avec(mat='tole', teinte='charbon').boite(-1.17, 1.17, 2.28, 2.5, 0.0, 0.2, 'fgdhb')
    else:                                                    # la boutique ouverte : un comptoir renversé
        fond.place(-0.35, 0.02, -1.2, ry=24, rz=0, rx=-83, mat='bois', teinte='brun').boite(-0.8, 0.8, 0, 0.95, -0.25, 0.25, 'frgdhb')

    # La pièce derrière : un fond sombre, jamais noir.
    piece = murs.avec(teinte='ivoire', usure=0.7)
    z0, z1 = -PROF - MUR, -PROF - MUR - 2.2
    piece.rect((-2, 0, z1), (2, 0, z1), (-2, HAUT, z1), pas=1.1)
    piece.rect((-2, 0, z0), (-2, 0, z1), (-2, HAUT, z0), pas=1.1)
    piece.rect((2, 0, z1), (2, 0, z0), (2, HAUT, z1), pas=1.1)
    piece.rect((-2, HAUT, z1), (2, HAUT, z1), (-2, HAUT, z0), pas=1.1)
    piece.avec(mat='vase', teinte='brut', usure=0.5).rect((-2, 0.012, -PROF + 0.04), (2, 0.012, -PROF + 0.04), (-2, 0.012, z1), pas=1.1)      # part du seuil

    # L'étage : façade à deux fenêtres hautes, corniche, parapet ajouré.
    f = murs.place(0, ETAGE, 0)
    fen = ((-1.25, -0.25, 0.5, 2.5), (0.25, 1.25, 0.5, 2.5)) if sorte != 'balcon' else ((-1.25, -0.25, 0.0, 2.5), (0.25, 1.25, 0.0, 2.5))
    f.mur(4, 3.375, MUR, lambda u, y: 2 if parti(u, y + ETAGE) or eclat(u, y + 4) else 0 if any(dans(u, y, b) for b in fen) else 1, u0=-2, dos=dict(teinte='ivoire', usure=0.7))
    etats = {'volets': ('ferme', 'entrouvert', 'pend' if d > 0.4 else 'ferme', 'ouvert'),
             'balcon': ('ouvert', 'ferme', 'absent' if d > 0.4 else 'entrouvert', 'pend'),
             'ouverte': ('ferme', 'pend', 'absent', 'absent')}[sorte]
    for k, (a, b, y0, y1) in enumerate(fen):
        if parti((a + b) / 2, ETAGE + y1):
            continue
        if y0 > 0:
            beton.place(0, ETAGE).bloc(a - 0.08, b + 0.08, y0 - 0.1, y0, -0.1, 0.1, 0.015, 'fgdhb')
        beton.place(0, ETAGE).bloc(a - 0.12, b + 0.12, y1, y1 + 0.14, 0, 0.07, 0.015, 'fgdhb')
        volet(f.place(a, y0 + 0.02, 0.03), 0.5, y1 - y0 - 0.04, etats[2 * k], d)
        g = f.place(b, y0 + 0.02, 0.03, ry=180)              # la charnière de droite : le volet s'étend vers -u
        volet(g, 0.5, y1 - y0 - 0.04, etats[2 * k + 1], d, -1)
        c = f.avec(mat='bois', teinte='jade')
        c.boite((a + b) / 2 - 0.03, (a + b) / 2 + 0.03, y0, y1, -0.24, -0.18, 'frgd', long='y')
        c.boite(a, b, y1 - 0.62, y1 - 0.56, -0.24, -0.18, 'frhb')
    if sorte == 'balcon':
        b = beton.place(0, ETAGE)
        b.bloc(-1.7, 1.7, -0.14, 0.0, 0.1, 1.0, 0.025, 'fgdhb', pas=1.2)
        for u in (-1.4, 1.4):
            b.poly([(u - 0.08, -0.14, 0.1), (u - 0.08, -0.6, 0.1), (u - 0.08, -0.14, 0.8)][::-1]); b.poly([(u + 0.08, -0.14, 0.1), (u + 0.08, -0.6, 0.1), (u + 0.08, -0.14, 0.8)])
            b.rect((u - 0.08, -0.6, 0.1), (u + 0.08, -0.6, 0.1), (u - 0.08, -0.14, 0.8))
        garde_corps(f.place(-1.65, 0, 0.93), 3.3, d * 0.9, -1)
        garde_corps(f.place(-1.65, 0, 0.12, ry=-90), 0.78, 0, 0)
        garde_corps(f.place(1.65, 0, 0.12, ry=-90), 0.78, 0, 0)
    for k in range(4):
        u = -2 + k
        if parti(u + 0.5, 7.85):
            continue
        bd = 'fhb' + ('g' if k == 0 or parti(u - 0.5, 7.85) else '') + ('d' if k == 3 or parti(u + 1.5, 7.85) else '')
        beton.bloc(u, u + 1, 7.7, 7.87, -0.05, 0.14, 0.02, bd)
        beton.bloc(u, u + 1, 7.87, 8.05, -0.05, 0.26, 0.025, bd)
        beton.bloc(u, u + 1, 8.67, 8.81, -0.34, 0.04, 0.02, bd + 'r')
        beton.bloc(u - 0.0, u + 0.2, 8.05, 8.67, -0.3, 0.0, 0.015, 'frgd')
        for m in range(3):
            c = u + 0.36 + m * 0.24
            beton.boite(c - 0.045, c + 0.045, 8.05, 8.67, -0.2, -0.1, 'frgd', long='y')

    # Le toit plat, le mur du fond de l'étage, les pignons.
    toit = beton.place(0, 7.875, 0, rx=-90)
    toit.mur(4, PROF + MUR, 0.2, lambda u, y: 2 if parti(u, 8.25, y) else 1, u0=-2, tranche=('beton', 'brut'), cu=0.5, cy=(PROF + MUR) / 14, dos=dict(mat='enduit', teinte='ivoire', usure=0.7))
    arr = murs.place(0, ETAGE, -PROF - MUR, teinte='jade' if casse else 'ivoire')
    arr.rect((-2, 0, 0), (2, 0, 0), (-2, 3.375, 0), pas=1)
    dehors = murs.avec(mat='brique', teinte='brut')
    dehors.rect((2, 0, z1 - 0.1), (-2, 0, z1 - 0.1), (2, HAUT, z1 - 0.1), pas=2)      # le dos de la maquette
    dehors.rect((2, HAUT, z0 - 0.02), (-2, HAUT, z0 - 0.02), (2, 7.85, z0 - 0.02), pas=2)
    beton.rect((-2, HAUT + 0.02, z0), (2, HAUT + 0.02, z0), (-2, HAUT + 0.02, z1 - 0.1), pas=2)
    for present, u, ry in ((gauche, -2, -90), (droite, 2, 90)):
        if not present:
            continue
        g = murs.place(u, ETAGE - DALLE, -(PROF + MUR) / 2, ry=ry)
        s = 1 if ry > 0 else -1                             # +u du pignon : vers le fond à droite, vers la rue à gauche
        L = PROF + MUR
        g.mur(round(L / 0.25) * 0.25, 3.75, 0.3, lambda a, y: 2 if parti(-1.9, y + HAUT, a + L / 2) and casse else 1, u0=-L / 2, dos=dict(teinte='jade' if casse else 'ivoire', usure=0.7), cy=0.15)
        b = murs.place(u + 0.02 * s, 0, z0 - 1.1, ry=ry, mat='brique', teinte='brut')
        b.rect((-1.2, 0, 0), (1.52, 0, 0), (-1.2, HAUT, 0), pas=1.4)
        for k in range(3):
            a = (k - 1) * L / 3
            h = reste(-1.9, a + L / 2)
            if h > 0.3:
                o.volume((u - 0.15 * s, ETAGE + h / 2, -L / 2 - s * a), (0.3, h, L / 3))

    # La descente d'eau : sa fuite explique la coulure et la mousse.
    if sorte != 'ouverte':
        t = murs.avec(mat='tole', teinte='jade', usure=0.75)
        bas = 0.35 if d < 0.5 else 1.9
        t.tube([(-1.62, 7.65, 0.2), (-1.62, 7.25, 0.1), (-1.62, ETAGE + 0.25, 0.1), (-1.62, ETAGE - 0.1, 0.24), (-1.62, 3.9, 0.12), (-1.62, bas + 0.2, 0.1), (-1.62, bas, 0.2)], 0.055, 7)
        for y in (6.65, 5.6, 3.3, 2.2):
            t.boite(-1.7, -1.54, y, y + 0.05, 0, 0.165, 'fgdhb')
    if casse:                                                # solives et fers restés en l'air
        for k in range(5):
            u = -1.2 + k * 0.7
            if parti(u, 7.85) and bruit(nom, 'sol', k) < 0.75:
                l = 0.7 + 1.5 * bruit(nom, 'l', k)
                bois.place(u, 7.55, -PROF - 0.05, rx=(bruit(nom, 'a', k) * 24) * d).boite(-0.07, 0.07, -0.09, 0.09, 0, l, 'frgdhb', long='w')
        fer = beton.avec(mat='rouille', usure=0.5)
        for k in range(16):
            u = -1.9 + 3.8 * bruit(nom, 'fu', k)
            y = next((ETAGE + j * 0.125 for j in range(27) if parti(u, ETAGE + j * 0.125)), None)
            if y and y > ETAGE + 0.2:
                h, p = 0.25 + 0.45 * bruit(nom, 'fh', k), bruit(nom, 'fp', k) - 0.6
                fer.tube([(u, y - 0.1, -0.2), (u, y + h * 0.6, -0.2), (u + p * 0.5, y + h, -0.2 + p * 0.3)], 0.011, 3)

    # Volumes simples : pilier, linteau, mur de la boutique de part et d'autre de la baie, étage (façade, fond), plancher.
    o.volume((-2, HAUT / 2, -0.3), (0.6, HAUT, 0.6))
    o.volume((0, 3.9, -0.25), (4, 0.6, 0.5))
    for u, l in ((-1.625, 0.75), (1.625, 0.75)):
        o.volume((u, HAUT / 2, -PROF - MUR / 2), (l, HAUT, MUR))
    o.volume((0, (2.75 + HAUT) / 2, -PROF - MUR / 2), (2.5, HAUT - 2.75, MUR))
    o.volume((0, ETAGE - DALLE / 2, -PROF / 2), (4, DALLE, PROF))
    for k in range(4 if casse else 1):
        l = 1 if casse else 4
        u = -2 + (k + 0.5) * l
        h = reste(u)
        if h > 0.3:
            o.volume((u, ETAGE + h / 2, -MUR / 2), (l, h, MUR))
    o.volume((0, ETAGE + HAUT_ETAGE / 2, -PROF - MUR / 2), (4, HAUT_ETAGE, MUR))
    return o


def pilier(d):
    """Le dernier pilier de l'arcade, au bout de la rangée."""
    o = Objet('pilier', d)
    p = Rep(o)
    p.bloc(-0.3, 0.3, 0.9, 3.62, -0.6, 0, 0.035, 'frgd', pas=1.0)
    p.avec(mat='carreau', teinte='vert').bloc(-0.33, 0.33, 0, 0.9, -0.63, 0.03, 0.02, 'frgdh')
    p.bloc(-0.36, 0.36, 3.42, 3.62, -0.66, 0.06, 0.03, 'frgdb')
    p.bloc(-0.3, 0.3, 3.62, HAUT, -0.5, 0, 0.03, 'frgdh')
    o.volume((0, HAUT / 2, -0.3), (0.6, HAUT, 0.6))
    return o


def auvent(d):
    """Quatre tôles sur trois équerres, 4 m de large, accroché sous le bandeau (pied de l'objet au nu de la façade, au sol)."""
    o = Objet('auvent', d, 0.6)
    t, f = Rep(o, mat='ondulee', teinte='rouille', usure=0.62), Rep(o, mat='tole', teinte='charbon', usure=0.65)
    ya, yb, s = 3.95, 3.35, 1.5
    for k in range(4):
        u0 = -2 + k
        if k == 0:                                          # la dernière tôle, côté port, pend
            a = 12 + 50 * d
            r = t.place(u0, ya, 0.03, rx=math.degrees(math.atan2(ya - yb, s)) + a, rz=7 * d)
        elif k == 2 and d > 0.7:
            continue
        else:
            r = t.place(u0, ya, 0.03, rx=math.degrees(math.atan2(ya - yb, s)), ry=(bruit('auv', k) - 0.5) * 4 * d)
        g = lambda a, b, r=r, k=k: (a * 1.05, 0.03 * math.sin(3 * a + k) * b + 0.012 * (k % 2), b * 1.62)
        r.nappe(lambda a, b, g=g: g(a, 1 - b), 3, 4, 1.05, 1.62)
        r.nappe(lambda a, b, g=g: V(g(a, b)) - V((0, 0.012, 0)), 3, 4, 1.05, 1.62)
    for u in (-1.75, 0, 1.9):
        f.barre((u, ya - 0.05, 0.02), (u, yb - 0.05, s), 0.05)
        f.barre((u, yb - 0.55, 0.02), (u, yb - 0.02, s * 0.93), 0.04)
        f.boite(u - 0.05, u + 0.05, yb - 0.65, ya, 0, 0.025, 'fgdhb')
    f.barre((2, yb - 0.04, s - 0.05), (-1.0 if d > 0.3 else -2, yb - 0.04, s - 0.05), 0.045)
    o.volume((0, (ya + yb) / 2 - 0.1, s / 2), (4, 0.7, s))
    return o


def passerelle(d):
    """Deux mètres de pont : tablier de 6 m de large, garde-corps des deux côtés. Le pied de l'objet est au sol, sous son milieu."""
    o = Objet('passerelle', d)
    b = Rep(o)
    b.boite(-1, 1, HAUT, ETAGE, -3, 3, 'hb', pas=1)
    for s in (-1, 1):
        b.place(0, 0, 0, ry=0 if s > 0 else 180).bloc(-1, 1, HAUT - 0.18, ETAGE + 0.02, 2.78, 3.0, 0.03, 'fhbr')
        garde_corps(b.place(-1, ETAGE, s * 2.9), 2, d, 1 if s > 0 else 0)
    for w in (-1.8, 0, 1.8):                                # nervures sous le tablier
        b.boite(-1, 1, HAUT - 0.28, HAUT, w - 0.14, w + 0.14, 'frb', pas=1)
    o.volume((0, ETAGE - DALLE / 2, 0), (2, DALLE, 6))
    for s in (-1, 1):
        o.volume((0, ETAGE + 0.525, s * 2.9), (2, 1.05, 0.2))
    return o


# --- Le quai et le marché --------------------------------------------------------------------------------------------------------
def etal(d):
    """Étal de poissonnier : comptoir carrelé en pente et sa rigole, table de découpe derrière, portique à crochets, toile pourrie."""
    o = Objet('etal', d)
    c = Rep(o, mat='carreau', teinte='brut', usure=0.5)
    m = c.avec(mat='beton')
    casse = lambda u, y: onde(u * 1.4 + 3, y * 2.5, 21) > 1.12 - 0.5 * d and u < -0.4
    c.place(0, 0, 1.3).mur(6, 0.875, 0.12, lambda u, y: 2 if casse(u, y) else 1, u0=-3, tranche=('brique', 'brut'))
    m.boite(-3, 3, 0, 0.8, 0.1, 0.12, 'r', pas=1.5)
    for s in (-1, 1):
        c.place(s * 3, 0, 0.7, ry=90 * s).mur(1.25, 0.875, 0.12, lambda u, y: 1, u0=-0.625)
    c.nappe(lambda s, t: (-3 + 6 * s, 0.86 + 0.16 * t, 1.22 - 1.12 * t), 6, 2, 6, 1.13, mousse=lambda s, t: 0.62 - 0.2 * t)
    m.bloc(-3.0, 3.0, 0.84, 0.92, 1.2, 1.33, 0.015, 'frgdh', pas=1.5)
    m.boite(-3, 3, 0, 1.02, 0.02, 0.1, 'rh', pas=1.5)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6)          # table de découpe et son étagère
    for u in (-2.8, -0.95, 0.9, 2.75):
        for w in (-1.4, -0.75):
            b.boite(u - 0.05, u + 0.05, 0, 0.86, w - 0.05, w + 0.05, 'frgd', long='y')
    for k in range(4):
        w = -1.47 + k * 0.2
        if not (k == 2 and d > 0.6):
            b.place(0, 0.86, 0, rz=(bruit('eta', k) - 0.5) * 1.6 * d).boite(-2.95, 2.9 - 0.7 * d * (k % 2), 0, 0.05, w, w + 0.185, 'frgdh', pas=1.5)
    b.boite(-2.9, 2.85, 0.28, 0.32, -1.42, -0.73, 'fhbgd', pas=1.5)
    bi = b.place(-1.9, 0.91, -1.05, ton=0.62)                # billot, couperet planté
    bi.tour([(0.24, 0), (0.25, 0.14), (0.22, 0.16), (0.0, 0.165)], 12)
    fer = Rep(o, mat='tole', teinte='acier', usure=0.6)
    def couteau(r, l=0.2, h=0.035, manche=0.11):
        r.poly([(0, 0, 0), (l * 0.8, 0, 0), (l, h * 0.7, 0), (0, h, 0)]); r.poly([(0, h, -0.002), (l, h * 0.7, -0.002), (l * 0.8, 0, -0.002), (0, 0, -0.002)])
        r.avec(mat='bois', teinte='brun').boite(-manche, 0, 0.005, h * 0.8, -0.011, 0.011, 'frgdhb')
    couteau(fer.place(-1.93, 1.06, -1.02, ry=30, rz=-14), 0.2, 0.11, 0.12)
    couteau(fer.place(-1.2, 0.916, -1.1, ry=18, rx=-88)); couteau(fer.place(-0.9, 0.916, -0.95, ry=-35, rx=-88), 0.26, 0.03)
    couteau(fer.place(1.6, 0.012, 1.42, ry=70, rx=-88), 0.24, 0.035)
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.75, mousse=0.6)
    for x, y, w, r, h, rz in ((-2.35, 0.95, 0.62, 0.32, 0.22, 0), (-1.55, 0.96, 0.7, 0.28, 0.2, 5), (0.3, 0.96, 0.62, 0.34, 0.24, 0), (2.2, 0.0, 1.85, 0.36, 0.34, 0), (1.5, 0.19, 2.0, 0.33, 0.3, 82), (0.9, 0.33, -1.1, 0.3, 0.26, 0)):
        p = v.place(x, y, w, rz=rz, ry=40 * x)
        p.tour([(r * 0.78, 0), (r * 0.95, h * 0.6), (r, h), (r * 0.93, h), (r * 0.86, h * 0.55), (r * 0.7, 0.03), (0, 0.03)], 12)
        p.tube([(r * 0.98 * math.sin(a), h, r * 0.98 * math.cos(a)) for a in (2 * math.pi * k / 12 for k in range(13))], 0.018, 4)
    q = Rep(o, mat='tole', teinte='ivoire', usure=0.45).place(1.15, 0.95, 0.72, rz=6)     # bassine émaillée
    q.tour([(0.2, 0), (0.3, 0.13), (0.34, 0.14), (0.29, 0.13), (0.19, 0.02), (0, 0.02)], 14)
    t = fer.avec(teinte='charbon', usure=0.7)                 # portique : poteaux de fer, barre à crochets
    for u in (-2.9, 2.9):
        t.tube([(u, 0, -0.55), (u + 0.12 * d * (u > 0), 1.4, -0.55), (u + 0.3 * d * (u > 0), 2.35, -0.55)], 0.03, 6)
    t.tube([(-2.95, 2.3, -0.55), (0, 2.27 - 0.1 * d, -0.55), (2.95 + 0.3 * d, 2.3 - 0.05 * d, -0.55)], 0.025, 6)
    for k in range(8):
        u = -2.3 + k * 0.62
        if bruit('croc', k) > 0.25:
            t.tube([(u, 2.28, -0.55), (u, 2.12, -0.55), (u + 0.04, 2.05, -0.55), (u + 0.09, 2.08, -0.55), (u + 0.09, 2.13, -0.55)], 0.007, 3)
    to = Rep(o, mat='toile', teinte='jade', usure=0.7, mousse=0.55)                       # toile pourrie, en lambeaux
    for k in range(9):
        if bruit('lam', k) < 0.10 + 0.55 * d:
            continue
        u, l = -2.8 + k * 0.62, 0.5 + 0.9 * bruit('lon', k)
        f = lambda s, tt, u=u, l=l, k=k: (u + 0.62 * (s - 0.5) * (1 - 0.55 * tt * bruit('po', k)) + 0.3, 2.31 - 0.10 * min(1, tt * 3) - l * tt, -0.55 + 0.5 * math.sin(tt * 1.6) * (1 - 0.6 * tt) + 0.05 * math.sin(7 * s + k))
        to.nappe(f, 3, 5, 0.6, l, souple=lambda s, tt: tt)
    o.volume((0, 0.65, 0), (6, 1.3, 3))
    return o


def caisse(r, L, H, P, d, cle, plein=True):
    """Caisse de bois à claire-voie : quatre montants, trois planches par côté, fond, couvercle arraché."""
    e = 0.022
    alea = lambda *k: bruit('caisse', cle, *k)
    for a in (-1, 1):
        for b in (-1, 1):
            r.boite(a * (L / 2 - 0.05) - 0.035, a * (L / 2 - 0.05) + 0.035, 0.01, H - 0.01, b * (P / 2 - 0.05) - 0.035, b * (P / 2 - 0.05) + 0.035, 'frgdh', long='y')
    n = 3
    for cote, (l, q, ry) in enumerate(((L, P / 2, 0), (L, P / 2, 180), (P, L / 2, 90), (P, L / 2, -90))):
        c = r.place(0, 0, 0, ry=ry)
        for k in range(n):
            if alea(cote, k) < 0.42 * d - 0.05:
                continue
            h = H / n
            p = c.place(0, k * h + h / 2, q - e / 2, rz=(alea(cote, k, 'a') - 0.5) * 9 * d, ton=0.4 + 0.25 * alea(cote, k, 't'))
            lo = l / 2 * (1 if alea(cote, k, 'c') > 0.3 * d else 0.55)
            p.boite(-l / 2, lo, -h / 2 + 0.012, h / 2 - 0.012, -e / 2, e / 2, 'frgdhb')
    r.boite(-L / 2 + 0.03, L / 2 - 0.03, 0.02, 0.045, -P / 2 + 0.03, P / 2 - 0.03, 'hb')
    if plein:                                                # couvercle cloué
        for k in range(4):
            if alea('t', k) < 0.35 * d:
                continue
            w = P / 4
            r.place(0, H, -P / 2 + (k + 0.5) * w, ry=(alea('t', k, 'a') - 0.5) * 8 * d, ton=0.45 + 0.25 * alea('t', k, 'c')).boite(-L / 2, L / 2, 0, e, -w / 2 + 0.008, w / 2 - 0.008, 'frgdhb')


def caisses(d):
    """Pile de caisses de 4 × 1,7 × 3 m, ouverte par les pillards."""
    o = Objet('caisses', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.5, ton=0.62)
    P = [(-1.42, 0, -0.85, 1.1, 0.84, 1.15, 0, 1), (-0.22, 0, -0.9, 1.1, 0.84, 1.05, 2, 1), (1.05, 0, -0.85, 1.15, 0.84, 1.2, -3, 1),
         (-1.38, 0, 0.55, 1.15, 0.84, 1.3, 1, 1), (0.05, 0, 0.62, 1.2, 0.84, 1.2, -2, 0),
         (-1.3, 0.865, -0.7, 1.15, 0.8, 1.15, 4, 0), (0.3, 0.865, -0.85, 1.2, 0.8, 1.05, -6, 1), (-1.15, 0.865, 0.55, 1.05, 0.8, 1.1, 8, 1)]
    for k, (x, y, z, L, H, W, ry, plein) in enumerate(P):
        if k == 7 and d > 0.35:                              # tombée devant, éventrée
            caisse(b.place(1.35, 0.02, 0.75, ry=-28, rz=0), 1.05, 0.8, 1.1, min(1, d + 0.35), k, False)
            continue
        caisse(b.place(x, y, z, ry=ry * (1 + d)), L, H, W, d, k, plein)
    for k in range(3 + round(7 * d)):                        # planches au sol
        r = b.place(-1.6 + 3.3 * bruit('pls', k), 0.02 + 0.018 * k % 0.05, 1.0 + 0.42 * bruit('plz', k), ry=180 * bruit('pla', k), ton=0.35 + 0.3 * bruit('plt', k))
        r.boite(-0.25 - 0.2 * bruit('pll', k), 0.3, 0, 0.022, -0.06, 0.06, 'frgdh')
    c = Rep(o, mat='toile', teinte='brun', usure=0.75)       # bâche pourrie rabattue sur le haut
    def bache(s, t):
        x, z = -1.95 + 1.9 * s, -1.42 + 1.5 * t
        haut = 1.685 - 0.10 * (0.5 + 0.5 * math.sin(5 * s + 3 * t))
        bas = max(0, t - 0.88) / 0.12 + max(0, 0.06 - s) / 0.06
        return x, haut - 0.33 * bas, z
    if d < 0.8:
        c.nappe(bache, 9, 8, 1.9, 1.5, souple=lambda s, t: 0.5 if t > 0.9 else 0)
    o.volume((0, 0.85, 0), (4, 1.7, 3))
    return o


def borne(d):
    """Borne d'amarrage en fonte, 0,8 × 1 × 0,8, avec un reste de cordage pourri."""
    o = Objet('borne', d)
    f = Rep(o, mat='tole', teinte='charbon', usure=0.72)
    f.tour([(0.4, 0), (0.4, 0.07), (0.33, 0.10), (0.24, 0.16), (0.21, 0.32), (0.21, 0.62), (0.26, 0.70), (0.37, 0.75), (0.39, 0.82), (0.36, 0.9), (0.24, 0.97), (0, 1.0)], 16)
    for k in range(6):
        a = math.pi / 3 * k
        f.place(0.355 * math.cos(a), 0.09, 0.355 * math.sin(a)).tour([(0.03, 0), (0.03, 0.03), (0, 0.032)], 6)
    c = Rep(o, mat='ecorce', teinte='brut', usure=0.5, mousse=0.7)
    for k in range(3):
        c.tube([((0.235 + 0.012 * k) * math.cos(a), 0.36 + 0.05 * k + 0.02 * math.sin(2 * a + k), (0.235 + 0.012 * k) * math.sin(a)) for a in (2 * math.pi * i / 12 for i in range(13))], 0.027, 5)
    c.tube([(0.24, 0.38, 0.05), (0.36, 0.2, 0.12), (0.39, 0.03, 0.22), (0.30, 0.03, 0.36)], [0.027, 0.026, 0.024, 0.01], 5)
    o.volume((0, 0.5, 0), (0.8, 1, 0.8))
    return o


# --- La grue, le câble, le panier -------------------------------------------------------------------------------------------------
def treillis(r, a, b, l, n, d, cle, montant=0.09, biais=0.05):
    """Poutre en treillis de section l × l (ou l = (large, haut)) entre deux points, n panneaux."""
    a, b = V(a), V(b)
    t = (b - a).normalized()
    x = t.cross(V((0, 1, 0)) if abs(t.y) < 0.9 else V((0, 0, -1))).normalized()
    y = x.cross(t)
    lx, ly = l if isinstance(l, tuple) else (l, l)
    c = [x * lx / 2 + y * ly / 2, y * ly / 2 - x * lx / 2, x * -lx / 2 - y * ly / 2, x * lx / 2 - y * ly / 2]
    P = lambda k, i: a + (b - a) * (k / n) + c[i % 4]
    for i in range(4):
        r.barre(P(0, i), P(n, i), montant)
    for k in range(n + 1):
        for i in range(4):
            if k < n and bruit('tr', cle, k, i) > 0.22 * d:
                r.barre(P(k, i + k % 2), P(k + 1, i + (k + 1) % 2), biais)
            if k % 2 == 0:
                r.barre(P(k, i), P(k, i + 1), biais)


def grue(d):
    """Grue du quai : mât de 1,2 × 14 m, flèche de 14 m vers l'eau (-z), cabine crevée, crochet qui pend."""
    o = Objet('grue', d)
    f = Rep(o, mat='tole', teinte='jade', usure=0.72)
    b = Rep(o)
    b.bloc(-0.6, 0.6, 0, 0.55, -0.6, 0.6, 0.04, 'frgdh')
    f.boite(-0.55, 0.55, 0.55, 0.62, -0.55, 0.55, 'frgdh')
    treillis(f, (0, 0.6, 0), (0, 13.2, 0), 0.96, 11, d, 'mat', 0.12, 0.06)
    for k in range(34):                                      # échelle, quelques barreaux partis
        if bruit('ech', k) > 0.35 * d:
            f.barre((-0.17, 1.0 + k * 0.33, 0.55), (0.17, 1.0 + k * 0.33, 0.55), 0.025)
    for u in (-0.18, 0.18):
        f.barre((u, 0.62, 0.55), (u, 12.4, 0.55), 0.035)
    f.tour([(0.75, 13.0), (0.75, 13.2), (0.55, 13.25)], 14)
    bout = V((0, 13.55 - 1.5 * d, -11))                    # la flèche ploie vers l'eau
    coude = V((0, 13.55, -5.8))
    treillis(f, (0, 13.55, 3), coude, (0.9, 0.85), 10, d, 'fl1', 0.09, 0.05)
    treillis(f, coude, bout, (0.8, 0.75), 6, d, 'fl2', 0.08, 0.05)
    s = V((0, 16.4, 0.2))
    for u in (-0.42, 0.42):
        f.barre((u, 13.9, 0.55), s, 0.1); f.barre((u, 13.9, -0.5), s, 0.1)
    c = f.avec(mat='rouille')
    for u in (-0.3, 0.3):
        c.tube([s, coude + V((u, 0.4, 0))], 0.022, 4)
        c.tube([s, V((u, 13.95, 2.7))], 0.022, 4)
        if u < 0 or d < 0.4:
            c.tube([s, bout + V((u, 0.35, 0.5))], 0.022, 4)
        else:                                                # un hauban a lâché
            c.tube([s, s + V((0.3, -1.6, -0.9)), s + V((0.42, -4.5, -1.1))], 0.022, 4)
    b.bloc(-0.6, 0.6, 12.7, 13.6, 2, 3, 0.05)            # contrepoids
    k = f.place(0, 11.2, -0.95)                              # cabine sous la flèche
    k.boite(-0.62, 0.62, 0, 0.75, -0.6, 0.35, 'frgdb'); k.boite(-0.66, 0.66, 1.72, 1.8, -0.66, 0.4, 'frgdhb')
    for u in (-0.6, 0.6):
        for w in (-0.58, 0.32):
            k.boite(u - 0.03, u + 0.03, 0.75, 1.72, w - 0.03, w + 0.03, 'frgd', long='y')
    p = V((0, 0, -5)) + V((0, 13.1, 0))                    # palan : poulie, deux brins, crochet
    c.tube([p + V((-0.09, 0, 0)), p + V((-0.05, -4.6, 0.02))], 0.014, 4); c.tube([p + V((0.09, 0, 0)), p + V((0.05, -4.6, 0.02))], 0.014, 4)
    g = c.place(*(p + V((0, -5.0, 0.02))))
    g.boite(-0.13, 0.13, 0, 0.42, -0.06, 0.06, 'frgdhb')
    g.tube([(0, 0, 0), (0, -0.15, 0), (0.12, -0.27, 0), (0.1, -0.42, 0), (-0.04, -0.47, 0), (-0.15, -0.38, 0)], [0.04, 0.045, 0.05, 0.045, 0.035, 0.012], 6)
    # L'ancrage du câble, à trois mètres du sol : une ceinture neuve.
    n = Rep(o, mat='tole', teinte='acier', usure=NEUF)
    n.boite(-0.56, 0.56, 2.96, 3.06, -0.56, 0.56, 'frgdhb')
    n.tube([(0, 3.01, -0.56), (0.05, 3.01, -0.68), (0, 3.01, -0.78), (-0.05, 3.01, -0.68), (0, 3.01, -0.56)], 0.018, 5)
    o.volume((0, 7, 0), (1.2, 14, 1.2))
    o.volume((0, 13.5, -4), (0.8, 1, 14))
    return o


def cable(d):
    """Le câble tendu de l'autre rive : de l'ancrage (0 ; 3 ; -0,8) vers le large, en montant. Neuf : la destruction ne le touche pas."""
    o = Objet('cable', 0, NEUF)
    r = Rep(o, mat='tole', teinte='acier')
    n = 16
    r.tube([(0, 3.01 + 11 * (k / n) - 6 * (k / n) * (1 - k / n), -0.78 - 74 * k / n) for k in range(n + 1)], 0.016, 4)
    return o


def panier(d):
    """Le panier des tiens, pendu à sa poulie sous le câble, à hauteur de main ; pied de l'objet à l'aplomb, au sol. Neuf."""
    o = Objet('panier', 0, NEUF)
    f, v = Rep(o, mat='tole', teinte='acier'), Rep(o, mat='vannerie', teinte='neuf')
    c = Rep(o, mat='ecorce', teinte='corde')
    y0, y = 3.0, 1.0
    for s in (-1, 1):                                        # chape et roue de la poulie
        f.place(0.03 * s, 0, 0).boite(-0.006, 0.006, y0 - 0.2, y0 + 0.1, -0.05, 0.05, 'frgdhb')
    f.place(0, y0 + 0.02, 0, rz=90).tour([(0.075, -0.018), (0.055, 0), (0.075, 0.018)], 12)
    c.tube([(0, y0 - 0.18, 0), (0, y + 0.95, 0)], 0.014, 5)
    for k in range(4):
        a = math.pi / 4 + math.pi / 2 * k
        c.tube([(0, y + 0.95, 0), (0.12 * math.cos(a), y + 0.75, 0.12 * math.sin(a)), (0.33 * math.cos(a), y + 0.36, 0.33 * math.sin(a))], 0.010, 4)
    v.place(0, y, 0).tour([(0, 0), (0.27, 0.0), (0.31, 0.16), (0.345, 0.38), (0.315, 0.38), (0.28, 0.16), (0.24, 0.03), (0, 0.03)], 18)
    for h, r in ((0.38, 0.33), (0.02, 0.275), (0.2, 0.322)):
        v.avec(ton=0.42).tube([(r * math.cos(a), y + h, r * math.sin(a)) for a in (2 * math.pi * k / 18 for k in range(19))], 0.017, 5)
    t = Rep(o, mat='toile', teinte='orange', souple=0.0)     # le chiffon orange noué au bord, visible de loin
    for a, l, w in ((0.5, 0.42, 0.17), (0.75, 0.3, 0.13)):
        q = t.place(0.35 * math.sin(a), y + 0.37, 0.35 * math.cos(a), ry=math.degrees(a))
        q.nappe(lambda s, tt, l=l, w=w: (w * (s - 0.5) * (0.45 + 0.75 * tt), -l * tt, 0.02 + 0.05 * math.sin(tt * 3) + 0.018 * math.sin(9 * s) * tt), 4, 6, w, l, souple=lambda s, tt: tt)
    t.place(0.35 * math.sin(0.62), y + 0.38, 0.35 * math.cos(0.62), ry=36).boite(-0.05, 0.05, -0.035, 0.03, -0.045, 0.035)
    p = Rep(o, mat='toile', teinte='ivoire').place(0.02, y + 0.16, 0.0, rx=-78, ry=20)       # le papier de la commande
    p.rect((-0.09, 0, 0), (0.09, 0, 0), (-0.09, 0.13, 0)); p.rect((0.09, 0, -0.002), (-0.09, 0, -0.002), (0.09, 0.13, -0.002))
    Rep(o, mat='bois', teinte='brut').place(0, y + 0.05, 0, ry=25).boite(-0.17, 0.17, 0, 0.1, -0.11, 0.11, 'frgdh')      # une caissette
    o.volume((0, y + 0.19, 0), (0.7, 0.4, 0.7))
    return o


# --- Poteaux et fils ---------------------------------------------------------------------------------------------------------------
POTEAU = 8.0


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
    i = b.avec(mat='carreau', teinte='vert', usure=0.3)
    for y, zs in ((7.52, (-0.75, -0.3, 0.3, 0.75)), (6.82, (-0.5, 0.5))):
        for z in zs:
            i.place(0, y, z).tour([(0.02, 0), (0.055, 0.03), (0.03, 0.06), (0.055, 0.09), (0.03, 0.13), (0, 0.14)], 8)
    for k in range(9):                                       # échelons de fer
        b.avec(mat='rouille').barre((-0.02, 2.4 + 0.45 * k, 0.1 if k % 2 else -0.1), (-0.02, 2.4 + 0.45 * k, 0.3 if k % 2 else -0.3), 0.022)
    o.volume((-math.sin(penche(d)) * POTEAU / 2, POTEAU / 2, 0), (0.3 + math.sin(penche(d)) * POTEAU, POTEAU, 0.3))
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
        k = r.avec(mat='enduit', teinte='ocre', usure=0.7) if n == face else r.avec(mat=mat)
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
    v = Rep(o, mat='bois', teinte='jade', usure=0.6)          # un volet tombé là
    volet(v.place(-1.5, 0.28, 1.05, rx=-72, ry=20), 0.5, 2.0, 'ferme', 0.5)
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
    o.volume((0, 2.3, 0.25), (1.3, 4.6, 0.7))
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
def dalles(nom, d, graine):
    """Quatre mètres de quai : dalles de granit d'environ 1 × 0,5 m sur leur lit de vase. La destruction les soulève et en casse."""
    o = Objet(nom, d)
    v = Rep(o, mat='vase', mousse=0.55)
    creux = lambda x, z: -0.055 + 0.05 * (onde(x * 1.6 + graine * 9, z * 1.6, graine) - 0.35)
    plat = lambda x: 1 if abs(x) < 1.99 else 0                # les bords des modules se rejoignent à la même hauteur
    v.nappe(lambda s, t: (-2 + 4 * s, creux(-2 + 4 * s, 2 - 4 * t) if plat(-2 + 4 * s) and plat(2 - 4 * t) else -0.05, 2 - 4 * t), 8, 8, 4, 4)
    g = Rep(o, mat='dalle', mousse=0.5)
    for j in range(8):
        dec = (0.5 if j % 2 else 0.0)
        bords = [-2.0] + [-2 + dec + k for k in range(0 if dec else 1, 4)] + [2.0]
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
            fente = (n('f') - 0.5) * L if n('casse') < 0.10 + 0.5 * d and L > 0.3 else None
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
