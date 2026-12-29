# Les pièces des bâtiments du quartier : elles habillent bloc pour bloc le plan (Xiguan.json retouché par la carte, voir quartier.py).
# Un mur du plan est une rangée de pièces de 4, 2 et 1 m, étirées de quelques centimètres pour tomber juste. Cotes du plan : murs de
# 0,42 × 4,18 au rez-de-chaussée, 3,4 à l'étage, planchers de 0,32. L'origine d'une pièce est au bas de son bloc, au milieu ; dehors = +z.
# La teinte 'peinture' est remplacée à la pose par celle du bâtiment.
# Rien ne dépasse un bloc de plus de 10 cm au-dessous de 2,4 m ; aucun trou qui laisserait croire qu'on passe : volets clos, barreaux.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import (DALLE, ETAGE, HAUT, HAUT_ETAGE, MUR, PENTE, dalles, eclat, garde_corps, manchou, perche, porte_cantonaise, travee)

E2 = MUR / 2


# --- Murs ----------------------------------------------------------------------------------------------------------------------------
def crepi(r, L, y0, y1, nom, d, u0=None, trous=(), seuil=0.62):
    """L'enduit, une croûte de 3 cm posée sur la brique : par plaques entières il est tombé, sur un bord irrégulier."""
    u0 = -L / 2 if u0 is None else u0
    n = round((y1 - y0) / 0.25)
    dans = lambda u, y: any(a - 0.13 < u < b + 0.13 and c - 0.13 < y < e + 0.13 for a, b, c, e in trous)
    tombe = lambda u, y: onde(u * 0.9 + 11 * len(nom), y * 0.8 + 3, len(nom)) + 0.35 * (onde(u * 3.1, y * 3.1, 5) - 0.5) > 1.02 - 0.44 * d
    r.mur(L, n * 0.25, 0.03, lambda u, y: 0 if dans(u, y) else 2 if tombe(u, y + y0) else 1, u0=u0, cu=0.25, cy=0.25, gigue=0.07, tranche=('enduit', 'ciment'), dos=dict(mat='brique', teinte='brut'))


def volets(r, a, b, y0, y1, nom, d):
    """Une fenêtre close de volets à lames ; il en manque, on devine le noir derrière un fond de planches."""
    bois = r.avec(mat='bois', teinte='laque', usure=0.7)
    r.avec(mat='bois', teinte='charbon', ton=0.35).rect((a, y0, -E2), (b, y0, -E2), (a, y1, -E2))
    r.avec(mat='bois', teinte='brun', ton=0.4).rect((b, y0, -E2), (a, y0, -E2), (b, y1, -E2))
    for s, w in ((1, -0.06), (-1, -MUR + 0.06)):
        for k in range(2):
            u0, u1 = a + (b - a) * k / 2, a + (b - a) * (k + 1) / 2
            v = bois.place((u0 + u1) / 2, y0, w, rz=(3.5 * d if k and s > 0 else 0))
            l, h = (u1 - u0) / 2 - 0.01, y1 - y0
            for u in (-l, l - 0.05):
                v.boite(u, u + 0.05, 0, h, -0.02, 0.02, 'frgd', long='y')
            for y in (0, h / 2 - 0.03, h - 0.06):
                v.boite(-l + 0.05, l - 0.05, y, y + 0.06, -0.02, 0.02, 'frhb')
            m = int(h / 0.12)
            for j in range(m):
                if bruit(nom, s, k, j) > 0.5 * d and abs(j - m / 2) > 0.6:
                    y = 0.09 + j * 0.12
                    v.poly([(-l + 0.05, y, 0.015 * s), (l - 0.05, y, 0.015 * s), (l - 0.05, y + 0.075, -0.015 * s), (-l + 0.05, y + 0.075, -0.015 * s)][::s])


def mur(nom, L, H, d, style, baie='', dedans='enduit'):
    """style : 'brique' (grise, nue) ou 'enduit' ; baie : '', 'jour' (deux lucarnes à barreaux sous le plafond), 'volets', 'verres'
    (bandeau de fenêtres à carreaux de couleur, à l'étage) ; dedans : 'enduit' ou 'faience' (soubassement carrelé)."""
    o = Objet(nom, d, 0.6)
    ny = 34
    cy = H / ny
    rang = lambda y: round(y / cy) * cy                      # les baies tombent sur les rangs du mur
    trous = {'': (), 'jour': ((-1.5, -0.5, rang(2.75), rang(3.6)), (0.5, 1.5, rang(2.75), rang(3.6))), 'volets': ((-0.75, 0.75, rang(1.0), rang(2.6)),),
             'verres': ((-1.75, 1.75, rang(0.9), rang(2.5)),)}[baie]
    b = Rep(o, mat='brique', teinte='brut', usure=0.6, mousse=0.5).place(0, 0, E2)
    p = b.avec(mat='enduit', teinte='peinture', usure=0.55)
    dans = lambda u, y: any(a < u < c and e < y < f for a, c, e, f in trous)
    dos = dict(mat='enduit', teinte='ivoire', usure=0.65)
    if trous:
        b.mur(L, H, MUR, lambda u, y: 0 if dans(u, y) else 1, u0=-L / 2, cy=cy, dos=dos)
    else:
        b.rect((-L / 2, 0, 0), (L / 2, 0, 0), (-L / 2, H, 0), pas=2)
        b.avec(**dos).rect((L / 2, 0, -MUR), (-L / 2, 0, -MUR), (L / 2, H, -MUR), pas=2)
    granit = b.avec(mat='dalle', teinte='brut', mousse=0.6)
    bas = 0.0
    if H > 4:                                                # le pied de granit, fait pour les crues
        bas = 0.62
        n = max(1, round(L / 1.0))
        l = L / n
        for k in range(n):
            granit.avec(ton=0.42 + 0.16 * bruit(nom, 'gr', k)).bloc(-L / 2 + k * l, -L / 2 + (k + 1) * l, 0, bas, 0, 0.05, 0.014, 'fh' + 'g' * (k == 0) + 'd' * (k == n - 1))
    if style == 'enduit':
        crepi(p.place(0, bas, 0.03), L, bas, H, nom, d, trous=[(a, c, e - bas, f - bas) for a, c, e, f in trous])
    else:                                                    # la brique nue : un cordon en saillie, quelques briques descellées
        y = H - 0.30
        b.bloc(-L / 2, L / 2, y, y + 0.07, 0, 0.05, 0.01, 'fhb')
        for k in range(round(3 * L * d)):
            u, h = L * (bruit(nom, 'bu', k) - 0.5) * 0.9, 0.8 + (H - 1.4) * bruit(nom, 'by', k)
            if not dans(u, h):
                b.place(u, h, 0, ry=14 * (bruit(nom, 'br', k) - 0.5), ton=0.3 + 0.3 * bruit(nom, 'bt', k)).boite(-0.12, 0.12, 0, 0.06, -0.02, 0.025 + 0.02 * bruit(nom, 'bw', k), 'fgdhb')
    if dedans == 'faience':
        f = b.avec(mat='faience', teinte='brut', usure=0.7).place(0, 0, -MUR - 0.015, ry=180)
        f.mur(L, 1.5, 0.02, lambda u, y: 2 if onde(u * 1.4 + 7, y * 1.6, len(nom) + 3) > 1.05 - 0.35 * d else 1, u0=-L / 2, cy=0.25, gigue=0.05, tranche=('enduit', 'ciment'))
    fer = b.avec(mat='rouille', usure=0.5)
    for i, (a, c, e, f) in enumerate(trous):
        if baie == 'jour':
            n = 5
            for k in range(n):
                u = a + (c - a) * (k + 0.5) / n
                t = 0.10 * d * (bruit(nom, i, k) > 0.7)
                fer.barre((u, e, -E2), (u + t, f, -E2 + t), 0.028)
            fer.barre((a, (e + f) / 2, -E2 + 0.02), (c, (e + f) / 2, -E2 + 0.02), 0.04, 0.01)
        elif baie == 'volets':
            volets(b, a, c, e, f, nom, d)
        elif baie == 'verres':
            l = (c - a) / 6
            for k in range(6):
                if bruit(nom, 'ab', k) < 0.16 * d:
                    fer.barre((a + l * (k + 0.5), e, -0.16), (a + l * (k + 0.5), f, -0.16), 0.028)      # le battant est tombé, le barreau reste
                    continue
                an = (0, 26, 0, 0, -18, 0)[k] * d
                manchou(b.place(a + l * k + (l if an < 0 else 0), e + 0.01, -0.16, ry=-an) if an >= 0 else b.place(a + l * k, e + 0.01, -0.16, ry=an), l - 0.01, f - e - 0.02, (nom, k), d)
        granit.bloc(a - 0.08, c + 0.08, e - 0.09, e, -0.06, 0.08, 0.012, 'fgdhb')
        if style == 'brique':
            granit.bloc(a - 0.08, c + 0.08, f, f + 0.14, -0.02, 0.04, 0.012, 'fgdhb')
    return o


def fenetre_ouverte(d):
    """Deux mètres d'étage, la fenêtre grande ouverte : l'échafaudeur entre par là. Le vide a les cotes de `FENETRE` (src/partie/xiguan.ts) ; rien n'y
    mord de plus de 5 cm. Un battant est rabattu dehors, l'autre arraché ; l'appui est rayé par ce qui l'enjambe."""
    nom, L, y0, y1 = 'fenetre-ouverte-enduit', 2.0, 0.9, 2.5
    o = Objet(nom, d, 0.6)
    b = Rep(o, mat='brique', teinte='brut', usure=0.6, mousse=0.5).place(0, 0, E2)
    dos = dict(mat='enduit', teinte='ivoire', usure=0.65)
    for bas, haut in ((0, y0 - 0.05), (y1, 3.4)):            # le mur s'arrête dans l'épaisseur de l'appui : au ras, les deux dessus se mêleraient
        b.place(0, bas, 0).mur(L, haut - bas, MUR, lambda u, y: 1, u0=-L / 2, cy=(haut - bas) / 9, dos=dos)
        b.avec(mat='enduit', teinte='peinture', usure=0.55).place(0, bas, 0.03).mur(L, haut - bas, 0.03, lambda u, y: 2 if y > 0.2 and onde(u * 0.9 + 7 + bas, y * 1.6 + 3, 9) > 1.12 - 0.44 * d else 1, u0=-L / 2, cu=0.25,
                                                                                    cy=(haut - bas) / 4, gigue=0.0, tranche=('enduit', 'ciment'), dos=dict(mat='brique', teinte='brut'))
    granit = b.avec(mat='dalle', teinte='brut', mousse=0.6)
    granit.bloc(-L / 2 - 0.08, L / 2 + 0.08, y0 - 0.09, y0, -MUR - 0.05, 0.10, 0.012, 'fgdhbr')
    raye = b.avec(mat='dalle', teinte='sciage', usure=0.0, mousse=0.0, ton=0.95)      # quatre doigts, plusieurs fois, jusqu'au nez de la pierre
    for k in range(5):
        u, a = -0.62 + 0.31 * k + 0.12 * (bruit(nom, 'ru', k) - 0.5), 16 * (bruit(nom, 'ra', k) - 0.5)
        for j in range(4):
            raye.place(u + 0.035 * j, y0, -0.02, ry=a).boite(-0.006, 0.006, -0.004, 0.007, -0.20 - 0.05 * bruit(nom, k, j), 0.115, 'fh')
    bois = b.avec(mat='bois', teinte='laque', usure=0.75, mousse=0.1)
    for s in (-1, 1):                                        # le dormant, et la tranche du mur derrière lui
        b.avec(mat='enduit', teinte='ivoire', usure=0.7).place(s * L / 2, y0, -E2, ry=-90 * s).boite(-E2, E2, 0, y1 - y0, -0.03, 0.006, 'fgd')
        bois.boite(s * L / 2 - 0.045, s * L / 2 + 0.045, y0, y1, -0.20, -0.12, 'frgd', long='y')
    bois.boite(-L / 2, L / 2, y1 - 0.045, y1, -0.20, -0.12, 'frhb')
    bois.boite(-L / 2, -0.35, y0, y0 + 0.03, -0.20, -0.12, 'frhd')      # la traverse basse a cédé sous le poids
    bois.place(-0.35, y0 + 0.02, -0.16, ry=24, rz=-7).boite(0, 0.42, -0.015, 0.015, -0.03, 0.03, 'frhbd')
    manchou(b.place(-L / 2 - 0.02, y0 + 0.02, 0.09, ry=176), 0.62, y1 - y0 - 0.06, (nom, 'g'), d)      # rabattu contre la façade
    fer = b.avec(mat='rouille', usure=0.5)
    for y in (y0 + 0.35, y1 - 0.4):                          # de l'autre, il ne reste que les gonds
        fer.place(L / 2 - 0.05, y, -0.12, rz=9).boite(-0.06, 0.02, 0, 0.09, 0, 0.018, 'frgdhb')
    return o


def corniche(d):
    """L'épaisseur d'un plancher vue du dehors, 4 m × 0,33 : deux moulures, la goutte d'eau noire dessous."""
    o = Objet('corniche', d, 0.6)
    r = Rep(o, mat='beton', teinte='brut', mousse=0.62).place(0, 0, E2)
    for k in range(4):
        a, b = -2 + k, -1 + k
        q, bouts = r.avec(ton=0.42 + 0.14 * bruit('co', k)), {0: 'g', 3: 'd'}.get(k, '')
        q.boite(a, b, 0, 0.33, -MUR, 0, 'frhb' + bouts)
        q.bloc(a, b, 0.0, 0.10, 0, 0.05, 0.01, 'fhb' + bouts)
        if bruit('cm', k) > 0.3 * d:
            q.bloc(a, b, 0.17, 0.33, 0, 0.10, 0.014, 'fhb' + bouts)
    return o


def fronton_halle(d):
    """Quatre mètres du fronton de la halle, 2 m de haut : cartouche vide, table d'attente de l'enseigne."""
    o = Objet('fronton-halle', d, 0.6)
    b = Rep(o, mat='brique', teinte='brut').place(0, 0, E2)
    b.rect((-2, 0, 0), (2, 0, 0), (-2, 2, 0), pas=2)
    b.avec(mat='enduit', teinte='ciment', usure=0.7).rect((2, 0, -MUR), (-2, 0, -MUR), (2, 2, -MUR), pas=2)
    p = b.avec(mat='enduit', teinte='peinture')
    p.rect((-2, 0, -MUR), (-2, 0, 0), (-2, 2, -MUR), pas=1); p.rect((2, 0, 0), (2, 0, -MUR), (2, 2, 0), pas=1)
    crepi(p.place(0, 0, 0.03), 4, 0, 2, 'fronton-halle', d)
    m = b.avec(mat='beton')
    for a, c in ((-2, 0), (0, 2)):
        m.bloc(a, c, 1.86, 2.0, -MUR - 0.06, 0.10, 0.02, 'frgdhb')
    for a, c, e, f in ((-1.4, 1.4, 0.42, 0.50), (-1.4, 1.4, 1.42, 1.5), (-1.4, -1.32, 0.5, 1.42), (1.32, 1.4, 0.5, 1.42)):
        m.boite(a, c, e, f, 0.03, 0.08, 'fgdhb')
    return o


def linteau(nom, d, graine):
    """Un mètre du haut d'une grande baie, 0,88 m sous le plafond : la poutre, et dessous un reste d'imposte à croisillons."""
    o = Objet(nom, d, 0.6)
    p = Rep(o, mat='beton', teinte='brut', mousse=0.55)
    p.bloc(-0.52, 0.52, 0.42, 0.88, -E2, E2, 0.02, 'frb', pas=1)      # l'arête usée de deux centimètres mord dans la voisine : pas de jour au joint (#101)
    if graine == 2 and d > 0.5:                              # la poutre a éclaté : ses fers sont à nu
        for k in range(3):
            p.avec(mat='rouille').tube([(-0.5, 0.40 - 0.02 * k, -0.12 + 0.12 * k), (0, 0.36 - 0.03 * k, -0.12 + 0.12 * k), (0.5, 0.41, -0.12 + 0.12 * k)], 0.011, 4)
    b = p.avec(mat='bois', teinte='laque', usure=0.7)
    b.boite(-0.5, 0.5, 0, 0.06, -0.05, 0.05, 'frhb')
    for k in range(4):
        u = -0.5 + 0.25 * k
        if bruit(nom, k) > 0.45 * d:
            b.barre((u, 0.06, 0), (u + 0.25, 0.42, 0), 0.022); b.barre((u + 0.25, 0.06, 0), (u, 0.42, 0), 0.022)
        if k % 2 == 0:
            b.boite(u - 0.015, u + 0.015, 0.06, 0.42, -0.02, 0.02, 'frgd', long='y')
    return o


def bout(nom, d, mat, teinte, pied=True):
    """La tranche d'un mur, là où il finit sans pilier ni montant : les pans pleins ne sont que deux faces, on verrait entre elles."""
    o = Objet(nom, d, 0.6)
    b = Rep(o, mat=mat, teinte=teinte, mousse=0.5)
    b.rect((-E2, 0, 0), (E2, 0, 0), (-E2, 4.18, 0), pas=1)
    if pied:                                                 # comme les murs : du granit en bas, pas à l'étage
        b.avec(mat='dalle', teinte='brut', mousse=0.6, ton=0.46).bloc(-E2, E2, 0, 0.62, 0, 0.012, 0.006, 'fgdh')
    return o


def chevetre(nom, d, mat, teinte):
    """Quatre mètres de la pièce qui ferme l'épaisseur d'un étage autour d'une cage d'escalier, ou le flanc d'un pont."""
    o = Objet(nom, d, 0.6)
    Rep(o, mat=mat, teinte=teinte, usure=0.6, mousse=0.3).rect((-2, 0, 0), (2, 0, 0), (-2, DALLE - 0.01, 0), pas=1)
    return o


def jambage(d):
    """Le montant d'une grande baie : dix centimètres de granit de chaque côté du passage, jusqu'au plafond."""
    o = Objet('jambage', d, 0.55)
    g = Rep(o, mat='dalle', mousse=0.6)
    for k in range(4):
        y0, y1 = 4.18 * k / 4, 4.18 * (k + 1) / 4
        g.avec(ton=0.42 + 0.16 * bruit('ja', k)).bloc(-0.05, 0.05, y0, y1, -E2 - 0.05, E2 + 0.05, 0.015, 'frgd')
    return o


# --- Appuis, parapets, escaliers, ponts --------------------------------------------------------------------------------------------------
def poteau_carre(nom, c, H, d, socle=True):
    o = Objet(nom, d, 0.6)
    s = c / 2
    m = Rep(o, mat='enduit', teinte='peinture', mousse=0.55)
    y0 = 0.6 if socle else 0
    m.bloc(-s, s, y0, H, -s, s, 0.025, 'frgd', pas=1.2)
    if socle:
        m.avec(mat='dalle', teinte='brut').bloc(-s - 0.04, s + 0.04, 0, y0, -s - 0.04, s + 0.04, 0.03, 'frgdh')
    for k, e in enumerate((0.04, 0.08)):
        m.avec(mat='beton', teinte='brut').bloc(-s - e, s + e, H - 0.24 + 0.12 * k, H - 0.12 + 0.12 * k, -s - e, s + e, 0.012, 'frgdb')
    o.volume((0, H / 2, 0), (c, H, c))
    return o


def poutre(d):
    """Quatre mètres de poutre de béton, 0,4 × 0,5 : fers à nu dessous."""
    o = Objet('poutre', d, 0.6)
    b = Rep(o, mat='beton', mousse=0.6)
    b.bloc(-2, 2, 0, 0.5, -0.2, 0.2, 0.025, 'frgdhb', pas=1)
    for w in (-0.1, 0.06):
        b.avec(mat='rouille').tube([(-1.1, 0.02, w), (-0.5, -0.03, w), (0.4, -0.045, w), (1.0, 0.02, w)], 0.012, 4)
    o.volume((0, 0.25, 0), (4, 0.5, 0.4))
    return o


def parapet(nom, L, d):
    """Garde-corps maçonné, 1,15 × 0,42 : claustras de terre cuite entre deux dés, couronnement de granit à demi parti."""
    o = Objet(nom, d, 0.6)
    b = Rep(o, mat='enduit', teinte='peinture', mousse=0.6)
    b.bloc(-L / 2, L / 2, 0, 0.3, -E2, E2, 0.015, 'frhgd')
    b.bloc(-L / 2, L / 2, 0.9, 1.05, -E2, E2, 0.015, 'frbgd')
    n = max(1, round(L / 1.0))
    l = L / n
    for k in range(n):
        u = -L / 2 + k * l
        b.boite(u, u + 0.16, 0.3, 0.9, -E2 + 0.03, E2 - 0.03, 'frgd')
        if bruit(nom, 'cl', k) < 0.35 * d and L > 1:         # la claustra a sauté : un remplissage de brique nue, en retrait
            b.avec(mat='brique', teinte='brut').boite(u + 0.16, u + l, 0.3, 0.9, -0.06, 0.06, 'frd' if k == n - 1 else 'fr')
        else:
            b.avec(mat='tuile', teinte='jade', ton=0.45).boite(u + 0.16, u + l, 0.3, 0.9, -0.03, 0.03, 'frd' if k == n - 1 else 'fr')
            for i in range(3):
                for s in (-1, 1):
                    c = u + 0.16 + (l - 0.16) * (i + 0.5) / 3
                    b.avec(mat='tuile', teinte='jade').place(c, 0.6, 0.03 * s, rx=90 * s).tour([(0.13, 0.05), (0.10, 0.06), (0.09, 0.0)], 8)
        if bruit(nom, 'ch', k) > 0.3 * d:
            b.avec(mat='dalle', teinte='brut', ton=0.55).place(0, 0, 0.03 * (bruit(nom, 'cz', k) - 0.5), rz=1.6 * d * (bruit(nom, 'ca', k) - 0.5)).bloc(u + 0.004, u + l - 0.004, 1.05, 1.15, -E2 - 0.05, E2 + 0.05, 0.015, 'frgdhb')
        else:
            b.avec(mat='brique', teinte='brut').rect((u, 1.05, E2), (u + l, 1.05, E2), (u, 1.05, -E2))
    return o


def rambarde(d):
    """Deux mètres de garde-corps de granit et de bois, 1,05 m, pour les ponts et la fenêtre des logements."""
    o = Objet('rambarde', d)
    garde_corps(Rep(o).place(-1, 0, 0), 2, d)
    o.volume((0, 0.525, 0), (2, 1.05, 0.2))
    return o


def volee(long, n=24):
    """La ligne des nez d'un escalier de la carte (src/partie/xiguan.ts, rampe) : giron, hauteur d'une marche, hauteur de la ligne en z."""
    g, h = long / n, ETAGE / n
    return g, h, lambda z: (long / 2 + g - z) * h / g


def escalier(nom, long, d, mat, large=2.6, n=24):
    """Une volée de 30 cm d'épaisseur, ouverte dessous, qui monte vers -z ; origine au sol, au milieu. Pierre ou béton : pleine, en sous-face le
    béton éclaté sur ses fers. Bois : deux limons et des planches, sans contremarche. Une rambarde de chaque bord, qui part un mètre après le pied."""
    o = Objet(nom, d, 0.55)
    g, h, nez = volee(long, n)
    bois, b = mat == 'bois', large / 2
    r = Rep(o, mat=mat, teinte='brun' if bois else 'brut', mousse=0.15 if bois else 0.4)
    dessous = lambda z: max(0.0, nez(z) - 0.30)
    for k in range(n):
        z1, y = long / 2 - k * g, (k + 1) * h
        q = r.avec(ton=0.42 + 0.16 * bruit(nom, 'm', k))
        if bois:                                             # des planches creusées par les pas ; deux ont été remplacées par du bois de caisse
            neuve = k in (9, 16)
            q.avec(teinte='neuf' if neuve else 'brun', ton=0.5 if neuve else q.ton).place(0, y - 0.045, z1 - g / 2, rz=(bruit(nom, 'rz', k) - 0.5) * 1.2 * d).bloc(-b + 0.09, b - 0.09, 0, 0.045, -g / 2 - 0.035, g / 2, 0.012, 'frgdhb', pas=1.3)
            continue
        q.poly([(-b, y - 0.02, z1), (b, y - 0.02, z1), (b, y, z1 - 0.02), (-b, y, z1 - 0.02)], ton=0.12)
        q.rect((-b, y, z1 - 0.02), (b, y, z1 - 0.02), (-b, y, z1 - g), pas=1.3)
        q.avec(ton=q.ton - 0.10).rect((-b, y - h, z1), (b, y - h, z1), (-b, y - 0.02, z1), pas=1.3)
        for s in (-1, 1):                                    # la tranche, de la sous-face à la marche
            u, z0 = s * b, z1 - g
            c = [(u, dessous(z1), z1), (u, dessous(z0), z0), (u, y, z0), (u, y, z1)]
            r.avec(mat='beton', teinte='brut').poly(c if s > 0 else c[::-1])
    if bois:
        for s in (-1, 1):                                    # les limons, du sol à l'étage
            p0, p1 = (long / 2 - 0.02, 0.0), (-long / 2, ETAGE - 0.03)
            for a, c, f in ((s * b, s * (b - 0.08), 1), (s * (b - 0.08), s * b, -1)):
                pts = [(a, 0.0, p0[0]), (a, dessous(p1[0]), p1[0]), (a, p1[1], p1[0]), (a, 0.17, p0[0])]
                r.avec(ton=0.36).poly(pts if (a > c) else pts[::-1])
            x0, x1 = sorted((s * b, s * (b - 0.08)))
            r.avec(ton=0.40).poly([(x0, 0.17, p0[0]), (x1, 0.17, p0[0]), (x1, p1[1], p1[0]), (x0, p1[1], p1[0])])
            r.avec(ton=0.30).poly([(x1, 0.0, p0[0]), (x0, 0.0, p0[0]), (x0, dessous(p1[0]), p1[0]), (x1, dessous(p1[0]), p1[0])])
            r.avec(ton=0.30).rect((x0, 0, p0[0]), (x1, 0, p0[0]), (x0, 0.17, p0[0]))
    else:
        bas, m = long / 2 + g - 0.30 * g / h, max(4, round(long / 1.5))      # la sous-face, et ses fers là où l'eau l'a fait éclater
        pente = lambda t: (bas + (-long / 2 - bas) * t)
        r.avec(mat='beton', teinte='brut', mousse=0.6).nappe(lambda s, t: (b - large * s, dessous(pente(t)) + 0.0005, pente(t)), 2, m, large, long)
        for k in range(round(5 * d) + 1):
            t, u = 0.25 + 0.7 * bruit(nom, 'ft', k), (bruit(nom, 'fu', k) - 0.5) * (large - 0.8)
            for e in (0, 0.14, 0.28):
                r.avec(mat='rouille', teinte='brut').tube([(u + e, dessous(pente(t + f)) - 0.02 + 0.03 * abs(2 * w - 1), pente(t + f)) for w, f in ((0, -0.045), (0.5, 0), (1, 0.045))], 0.009, 4)
    for s in (-1, 1):
        rampe_a_main(r, nom, s, b, long, d, mat, nez)
    for k in range(round(9 * d)):                            # ce qui a roulé contre les bords
        i, u = int(n * bruit(nom, 'gs', k)), (bruit(nom, 'gu', k) - 0.5) * 2
        eclat(Rep(o, mat='brique', ton=0.45).place((b - 0.22) * math.copysign(1 - 0.2 * abs(u), u), (i + 1) * h + 0.02, long / 2 - (i + 0.6) * g, ry=360 * bruit(nom, 'ga', k)), 0.13, 0.07, 0.09, (nom, k))
    return o


def rampe_a_main(r, nom, s, b, long, d, mat, nez):
    """Un bord d'escalier : des montants d'aplomb et deux lisses dans la pente, à 1,05 m des nez. Bois chez les familles, tube de fer à l'entrepôt,
    dés de granit et bois ailleurs. Une lisse sur trois a cédé ; une a été refaite au bambou."""
    # Le premier montant est là où la rambarde de la carte arrête le corps : un mètre après le pied dans la pente, moins ce que son haut avance.
    A = math.atan2(ETAGE, long)
    x, z0, z1 = s * (b - 0.05), long / 2 - math.cos(A) * (1 - 1.05 * math.sin(A)), -long / 2 + 0.06
    m = max(3, round((z0 - z1) / 1.7))
    au = lambda k: z0 + (z1 - z0) * k / m
    fer = mat == 'beton'
    c = 0.05 if mat == 'dalle' else 0.038
    lisse = r.avec(mat='rouille', teinte='brut') if fer else r.avec(mat='bois', teinte='brun', usure=0.65, mousse=0.2)
    for k in range(m + 1):
        z, t = au(k), bruit(nom, s, 'mt', k)
        pied = nez(z) - (0.28 if mat == 'bois' else 0.19)
        if fer:
            lisse.tube([(x, pied, z), (x + 0.03 * (t - 0.5) * d, nez(z) + 1.02, z)], 0.021, 7)
        else:
            q = r.avec(mat='dalle', teinte='brut', ton=0.42 + 0.16 * t, mousse=0.5) if mat == 'dalle' else lisse.avec(ton=0.36 + 0.14 * t)
            q.place(x, pied, z, rx=(t - 0.5) * 3 * d).bloc(-c, c, 0, nez(z) + 1.05 - pied, -c, c, 0.012, 'frgdh')
    for k in range(m):
        a, e = au(k), au(k + 1)
        for j, haut in enumerate((0.96, 0.48)):
            t = bruit(nom, s, 'ls', k, j)
            A, E = (x, nez(a) + haut, a), (x, nez(e) + haut, e)
            if fer:
                if t > 0.22 * d:
                    lisse.tube([A, E], 0.02, 7)
                else:                                        # dessoudée d'un bout, elle pend
                    lisse.tube([A, (x + 0.05 * s, (A[1] + E[1]) / 2 - 0.35, (a + e) / 2), (x + 0.1 * s, nez(e) + 0.1, e + 0.25)], 0.02, 7)
            elif t > 0.30 * d or j == 0 and t > 0.16 * d:
                barreau(lisse.avec(ton=0.38 + 0.2 * t), A, E, 0.04 if j == 0 else 0.03)
            elif j == 0:
                perche(r.avec(mat='ecorce', teinte='bambou'), (x, A[1] - 0.02, a + 0.12), (x, E[1] + 0.03, e - 0.12), 0.026)
            else:                                            # rompue : un moignon à chaque bout
                M = lambda w: tuple(A[i] + (E[i] - A[i]) * w for i in range(3))
                barreau(lisse, A, M(0.3), 0.03); barreau(lisse, M(0.78), E, 0.03)
        if mat == 'bois' and bruit(nom, s, 'bx', k) > 0.3 * d:      # les barreaux tournés : il en manque, brûlés au fourneau
            for w in (0.25, 0.5, 0.75):
                if bruit(nom, s, 'by', k, w) > 0.35 * d:
                    z = a + (e - a) * w
                    lisse.barre((x, nez(z) - 0.02, z), (x, nez(z) + 0.95, z), 0.016)


def barreau(r, a, e, c):
    """Une lisse carrée, de demi-côté c, d'un point à l'autre dans le plan (y, z)."""
    long = math.hypot(e[1] - a[1], e[2] - a[2])
    r.place(a[0], a[1], a[2], rx=math.degrees(math.atan2(e[1] - a[1], a[2] - e[2]))).boite(-c * 0.8, c * 0.8, -c, c, -long, 0, 'gdhb')


def pile_volee(nom, haut, mat):
    """Un des deux poteaux qui portent une longue volée ; la traverse va jusqu'au milieu, son jumeau tourné fait l'autre moitié. On passe entre eux."""
    def fabriquer(d):
        o = Objet(nom, d, 0.6)
        r = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.3) if mat == 'bois' else Rep(o, mat='brique', mousse=0.5)
        r.bloc(-0.13, 0.13, 0, haut - 0.24, -0.13, 0.13, 0.015, 'frgd', pas=1)
        r.avec(mat='bois' if mat == 'bois' else 'beton').bloc(-1.10, 0.18, haut - 0.24, haut, -0.14, 0.14, 0.02, 'frdb', pas=1)
        o.volume((0, haut / 2, 0), (0.26, haut, 0.26))
        return o
    return fabriquer


def planche_logis(d):
    """La planche jetée de la fenêtre des logements à la mezzanine, 9,79 × 0,12 × 1,6 : deux madriers côte à côte, liés de corde."""
    o = Objet('planche-logis', 0.4)
    b = Rep(o, mat='bois', teinte='pourri', usure=0.5)
    for k in range(2):
        z = -0.8 + 0.81 * k
        f = lambda s, t, y, z=z, k=k: (-4.895 + 9.79 * s, y - 0.03 * math.sin(math.pi * s) * (1 + 0.4 * k), z + 0.79 * t)
        q = b.avec(ton=0.46 + 0.1 * k)
        q.nappe(lambda s, t: f(s, 1 - t, 0.12), 8, 1, 9.79, 0.79)
        q.nappe(lambda s, t: f(s, t, 0.03), 8, 1, 9.79, 0.79)
        q.nappe(lambda s, t: f(s, 1, 0.03 + 0.09 * t), 8, 1, 9.79, 0.09)
        q.nappe(lambda s, t: f(1 - s, 0, 0.03 + 0.09 * t), 8, 1, 9.79, 0.09)
        for s in (0, 1):
            q.nappe(lambda a, t: f(s, a if not s else 1 - a, 0.03 + 0.09 * t), 1, 1, 0.79, 0.09)
    for u in (-3.6, -1.2, 1.2, 3.6):
        b.avec(mat='ecorce', teinte='corde', usure=0.7).tube([(u, 0.12, -0.83), (u, 0.13, 0.83), (u, 0.0, 0.83), (u, -0.01, -0.83), (u, 0.12, -0.83)], 0.014, 4)
    o.volume((0, 0.06, 0), (9.79, 0.12, 1.6))
    return o


# --- Sols, plafonds, toits : modules de 4 × 4 m ------------------------------------------------------------------------------------------
def carrelage(nom, d, mat, teinte, pas, graine):
    """Sol d'intérieur : carreaux sur leur lit, la vase de la crue par-dessus là où elle est restée."""
    o = Objet(nom, d, 0.6)
    v = Rep(o, mat='vase', mousse=0.45)
    v.nappe(lambda s, t: (-2 + 4 * s, (0.012 * onde(-2 + 5 * s + graine, 4 * t, graine) - 0.018) if 0 < s < 1 and 0 < t < 1 else -0.02, 2 - 4 * t), 6, 6, 4, 4)
    c = Rep(o, mat=mat, teinte=teinte, mousse=0.45)
    n = round(4 / pas)
    for i in range(n):
        for j in range(n):
            x, z = -2 + pas * (i + 0.5), -2 + pas * (j + 0.5)
            if onde(x * 0.8 + 20 * graine, z * 0.8, 40 + graine) + 0.25 * bruit(nom, i, j) > 1.16 - 0.42 * d:
                continue
            q = c.place(x, 0.004 * bruit(nom, 'h', i, j), z, rx=1.6 * d * (bruit(nom, 'a', i, j) - 0.5), rz=1.6 * d * (bruit(nom, 'b', i, j) - 0.5), ton=0.40 + 0.2 * bruit(nom, 't', i, j))
            l = pas / 2 - 0.008
            q.rect((-l, 0, l), (l, 0, l), (-l, 0, -l))
    return o


def plancher(d, nom='plancher'):
    """Un étage : lames dessus, solives rondes et sous-face dessous. Épais de 0,32, comme au plan."""
    o = Objet(nom, d, 0.65)
    b = Rep(o, mat='bois', teinte='brun', mousse=0.4)
    for k in range(16):
        x = -2 + 0.25 * k
        if bruit(nom, k) < 0.18 * d:                         # une lame manque, on voit le lit de dessous
            continue
        b.place(x + 0.125, 0.32, 0, rz=1.4 * d * (bruit(nom, 'r', k) - 0.5), ton=0.38 + 0.24 * bruit(nom, 't', k)).boite(-0.12, 0.12, -0.03, 0, -2, 2, 'h', long='w')
    b.avec(ton=0.3, teinte='charbon').rect((-2, 0.285, 2), (2, 0.285, 2), (-2, 0.285, -2))
    b.avec(teinte='pourri', ton=0.42).rect((-2, 0.16, -2), (2, 0.16, -2), (-2, 0.16, 2), pas=2)
    for k in range(6):
        u = -1.66 + 0.667 * k
        b.tube([(u, 0.085, -1.995), (u, 0.085, 1.995)], 0.082, 6, bouts=True)
    return o


def terrasse(d):
    """Une dalle de béton à ciel ouvert : terre et mousse dessus, fers à nu dessous."""
    o = Objet('terrasse', d, 0.6)
    b = Rep(o, mat='beton', mousse=0.6)
    b.nappe(lambda s, t: (-2 + 4 * s, 0.32, 2 - 4 * t), 2, 2, 4, 4)
    b.avec(mat='vase', mousse=0.72).nappe(lambda s, t: (-2 + 4 * s, 0.302 + 0.035 * onde(4 * s + 3, 4 * t, 17) * (0 < s < 1 and 0 < t < 1), 2 - 4 * t), 8, 8, 4, 4)
    b.rect((-2, 0, -2), (2, 0, -2), (-2, 0, 2), pas=2)
    for k in range(5):
        u, z, l = -1.6 + 0.8 * k, 2.4 * (bruit('te', k) - 0.5), 0.5 + 0.7 * bruit('tl', k)
        b.avec(mat='rouille').tube([(u, 0.01, z - l), (u, -0.025, z), (u, 0.01, z + l)], 0.011, 4)
    return o


def toit(nom, d, creve=False):
    """Un toit bas de tuiles sur chevrons, 0,32 d'épaisseur ; crevé : un trou par où tombent le jour et la verdure. On y marche peu : le bloc reste plein."""
    o = Objet(nom, d, 0.6)
    b, t = Rep(o, mat='bois', teinte='brun', usure=0.65), Rep(o, mat='tuile', mousse=0.62)
    trou = lambda x, z: creve and math.hypot(x + 0.2, z * 1.15) < 1.15 + 0.6 * (onde(x * 1.6 + 3, z * 1.6, 23) - 0.5) + 0.5 * d
    n, l = 14, 4 / 14
    for k in range(n):
        x = -2 + k * l
        c = x + l / 2
        for j in range(8 if creve else 2):
            p = 4 / (8 if creve else 2)
            z0, z1 = 2 - j * p, 2 - (j + 1) * p
            if trou(c, (z0 + z1) / 2):
                continue
            q = t.avec(ton=0.40 + 0.2 * bruit(nom, k, j))
            q.poly([(x, 0.26, z0), (x + l, 0.26, z0), (x + l, 0.26, z1), (x, 0.26, z1)])
            q.nappe(lambda s, v: (c - 0.085 * math.cos(math.pi * s), 0.25 + 0.08 * math.sin(math.pi * s), z0 + (z1 - z0) * v), 3, 1, 0.25, p)
    # dessous : voliges entre les chevrons
    for i in range(8 if creve else 2):
        for j in range(8 if creve else 2):
            m = 4 / (8 if creve else 2)
            x, z = -2 + i * m, -2 + j * m
            if not trou(x + m / 2, z + m / 2):
                b.avec(teinte='pourri', ton=0.36 + 0.14 * bruit(nom, 'v', i, j)).rect((x, 0.2, z), (x + m, 0.2, z), (x, 0.2, z + m))
    for k in range(8):
        x = -1.75 + 0.5 * k
        if creve and abs(x + 0.2) < 1.2:                     # chevrons rompus au bord du trou
            r = next((z for z in (0.1 * i for i in range(20)) if not trou(x, z)), 0)
            b.boite(x - 0.04, x + 0.04, 0.05, 0.2, r - 0.3 * bruit(nom, 'c', k), 2, 'frgdb', long='w')
            r = next((z for z in (0.1 * i for i in range(20)) if not trou(x, -z)), 0)
            b.boite(x - 0.04, x + 0.04, 0.05, 0.2, -2, -r + 0.4 * bruit(nom, 'e', k), 'frgdb', long='w')
        else:
            b.boite(x - 0.04, x + 0.04, 0.05, 0.2, -2, 2, 'gdb', long='w')
    for z in (-2, 2):
        b.tube([(-2, 0.0, z * 0.985), (2, 0.0, z * 0.985)], 0.09, 6)
    return o


def plafond_etage(d):
    """Le plafond de lattes et d'enduit sous un toit d'étage, à moitié tombé : on voit les chevrons."""
    o = toit('toit-latte', d)
    p = Rep(o, mat='enduit', teinte='ivoire', usure=0.75).place(0, 0.03, 0, rx=90)
    p.mur(4, 4, 0.02, lambda u, y: 2 if onde(u * 0.9 + 3, y * 0.9, 57) > 0.98 - 0.45 * d else 1, u0=-2, y0=-2, cy=0.25, gigue=0.08, tranche=('enduit', 'ivoire'))
    return o


# --- Le pourtour : des maisons closes qu'on longe sans y entrer ----------------------------------------------------------------------------
def maison(nom, d, sorte):
    """Quatre mètres de façade plate, 7,9 m et son toit ; le nu est en z = 0. sorte : 'boutique' et 'muree' (entrée murée, large ou étroite), 'porte', 'eventree',
    'scellee' (porte et fenêtre bouchées, en plusieurs épaisseurs : la lampe ouverte, HISTOIRE.md)."""
    o = Objet(nom, d, 0.6)
    casse = sorte == 'eventree'
    b = Rep(o, mat='brique', teinte='brut', mousse=0.52)
    p, bois, granit = b.avec(mat='enduit', teinte='peinture', usure=0.55), b.avec(mat='bois', teinte='brun', usure=0.65), b.avec(mat='dalle')
    baie = {'boutique': (-1.5, 1.5, 0, 2.9), 'porte': (-1.5, -0.25, 0, 2.6), 'muree': (-0.75, 0.75, 0, 2.6), 'scellee': (-1.5, -0.25, 0, 2.6), 'eventree': (-1.5, 1.5, 0, 2.9)}[sorte]
    fen = [(-1.5, -0.5, 5.4, 7.0), (0.5, 1.5, 5.4, 7.0)] if sorte in ('boutique', 'muree') else [(-1.0, 1.0, 5.4, 7.0)]
    petite = [(0.5, 1.5, 1.4, 2.4)] if sorte in ('porte', 'scellee') else []
    trous = [baie, *fen, *petite]
    dans = lambda u, y: any(a < u < c and e < y < f for a, c, e, f in trous)
    parti = lambda u, y: casse and math.hypot((u - 1.6) * 0.9, (y - 8.2) * 0.62) < 1.2 + 1.9 * d + 0.9 * (onde(u * 1.7, y * 1.7, 12) - 0.5)
    b.mur(4, 8, 0.3, lambda u, y: 2 if parti(u, y) else 0 if dans(u, y) else 1, u0=-2, cu=0.25, cy=0.1)
    crepi(p.place(0, 0.5, 0.03), 4, 0.5, 8, nom, d, trous=[(a, c, e - 0.5, f - 0.5) for a, c, e, f in trous + ([(-0.3, 2.2, 5.2, 9)] if casse else [])])
    m = {'porte': 0.14, 'scellee': 0.14, 'muree': 0.13}.get(sorte, 0)         # le pied s'arrête au montant : deux faces confondues cuisent en noir
    for a, c in ((-2, baie[0] - m), (baie[1] + m, 2)):
        granit.bloc(a, c, 0, 0.5, 0, 0.05, 0.014, 'fhgd')
    p.bloc(-2, 2, 4.2, 4.42, 0, 0.12, 0.015, 'fhbgd', pas=2)
    fond = b.avec(teinte='charbon', mat='enduit', ton=0.35)
    fond.rect((-2, 0, -0.9), (2, 0, -0.9), (-2, 4.2, -0.9), pas=2)
    fond.rect((-2, 4.2, -1.6), (2, 4.2, -1.6), (-2, 9.0, -1.6), pas=2)
    fond.avec(mat='vase', teinte='brut').rect((-2, 0.01, 0), (2, 0.01, 0), (-2, 0.01, -0.9)); fond.rect((-2, 4.2, 0), (2, 4.2, 0), (-2, 4.2, -1.6))
    if sorte == 'porte':
        for a in (-1.6, -0.25):
            granit.bloc(a, a + 0.12, 0, 2.6, -0.1, 0.05, 0.012, 'fgd')
        granit.bloc(-1.65, -0.1, 2.6, 2.8, -0.1, 0.05, 0.012, 'fgdhb')
        porte_cantonaise(b.place(-0.875, 0.05, -0.06), 1.2, 2.5, nom, d)
        a, c, e, f = petite[0]
        for k in range(6):
            b.avec(mat='rouille').barre((a + 0.09 + k * 0.165, e, -0.1), (a + 0.09 + k * 0.165, f, -0.1), 0.02)
    elif sorte == 'scellee':                                 # les voisins ont muré, puis encore muré : trois rangs d'épaisseur, le mortier qui bave
        for a in (-1.62, -0.25):
            granit.bloc(a, a + 0.12, 0, 2.6, -0.1, 0.05, 0.012, 'fgd')
        granit.bloc(-1.67, -0.08, 2.6, 2.8, -0.1, 0.05, 0.012, 'fgdhb')
        def murer(g, dr, y0, h, z, cle, reste):
            for j in range(round(h / 0.142)):
                for i in range(round((dr - g) / 0.25)):
                    if j * 0.142 < h - reste * (0.4 + 0.6 * bruit(cle, 'h', i)):
                        x = g + 0.25 * i + (0.125 if j % 2 else 0) + 0.125
                        b.place(min(dr - 0.12, x), y0 + j * 0.142, z + 0.03 * bruit(cle, 'z', i, j), ry=7 * (bruit(cle, 'r', i, j) - 0.5), ton=0.32 + 0.34 * bruit(cle, 't', i, j)).boite(-0.118, 0.118, 0, 0.125, -0.09, 0.04, 'fhgdb')
        p.avec(teinte='ciment', ton=0.42).rect((-1.5, 0, -0.10), (-0.25, 0, -0.10), (-1.5, 2.6, -0.10), pas=1)      # le mortier, derrière les briques
        p.avec(teinte='ciment', ton=0.42).rect((0.5, 1.4, -0.10), (1.5, 1.4, -0.10), (0.5, 2.4, -0.10), pas=1)
        murer(-1.5, -0.25, 0, 2.6, -0.06, (nom, 'a'), 0)
        murer(-1.75, 0.0, 0, 2.15, 0.09, (nom, 'b'), 0.5)
        murer(-1.75, 0.0, 0, 1.0, 0.22, (nom, 'c'), 0.6)
        murer(0.5, 1.5, 1.4, 1.0, -0.06, (nom, 'd'), 0)
        murer(0.375, 1.625, 1.12, 1.42, 0.09, (nom, 'e'), 0.12)
        # au goudron, entre les deux : une lampe, barrée. Ni mot ni signe connu
        n = b.avec(mat='enduit', teinte='charbon', usure=0.35, mousse=0.0, ton=0.05).place(0.17, 2.72, 0.0395)
        # d'abord un enduit de mortier jeté sur le mur, pour que la marque tienne
        p.avec(teinte='ciment', mousse=0.1, ton=0.50).place(0.17, 3.22, 0.0385).poly([((0.50 + 0.10 * bruit(nom, 'm', k)) * math.cos(t), (0.50 + 0.10 * bruit(nom, 'n', k)) * math.sin(t), 0) for k, t in enumerate(2 * math.pi * k / 15 for k in range(15))])
        def trait(pts, e):
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                L = math.hypot(x1 - x0, y1 - y0)
                q = n.place((x0 + x1) / 2, (y0 + y1) / 2, 0.0005 * bruit(nom, x0, y1), rz=math.degrees(math.atan2(y1 - y0, x1 - x0)))
                q.boite(-L / 2 - e * 0.3, L / 2 + e * 0.3, -e / 2, e / 2, 0, 0.0008, 'f')
        trait([(0.20 * math.cos(t), 0.52 + 0.24 * math.sin(t)) for t in (2 * math.pi * k / 14 for k in range(15))], 0.045)
        trait([(-0.11, 0.27), (-0.10, 0.16), (0.10, 0.16), (0.11, 0.27)], 0.045)
        trait([(-0.17, 0.12), (0.17, 0.12)], 0.05)
        trait([(-0.34, 0.86), (0.33, 0.10)], 0.075)
    elif sorte in ('muree', 'boutique'):                     # la famille a muré sa porte avec la brique des gravats : ni planches ni fer (HISTOIRE.md, règle 8)
        g, dr, _, h = baie
        n, rangs = round((dr - g) / 0.25), round(h / 0.142) - 1
        for j in range(rangs):
            for i in range(n):
                if j < rangs - 3 * d * bruit(nom, 'mh', i):
                    x = g + 0.25 * i + (0.125 if j % 2 else 0)
                    b.place(min(dr - 0.12, x + 0.125), j * 0.142, -0.1 + 0.03 * bruit(nom, 'mz', i, j), ry=6 * (bruit(nom, 'mr', i, j) - 0.5), ton=0.35 + 0.3 * bruit(nom, 'mt', i, j)).boite(-0.118, 0.118, 0, 0.125, -0.09, 0.04, 'fh')
        if sorte == 'boutique':
            bois.boite(-1.5, 1.5, h - 0.35, h - 0.25, -0.2, 0, 'fhb')
        else:
            for a in (-0.87, 0.75):
                granit.bloc(a, a + 0.12, 0, 2.6, -0.1, 0.05, 0.012, 'fgd')
            granit.bloc(-0.92, 0.92, 2.6, 2.8, -0.1, 0.05, 0.012, 'fgdhb')
    else:
        for k in range(26):                                  # la boutique est pleine de ce qui est tombé de l'étage
            x, z = 2.6 * (bruit(nom, 'ex', k) - 0.5), -0.75 * bruit(nom, 'ez', k) - 0.05
            s = 0.25 + 0.35 * bruit(nom, 'es', k)
            eclat(b.place(x, 0.12 + 0.9 * bruit(nom, 'ey', k) * (0.3 - z), z, ry=360 * bruit(nom, 'er', k), rz=40 * (bruit(nom, 'ei', k) - 0.5)), s * 1.3, s * 0.6, s, (nom, k), 'brique' if k % 3 else 'beton', 'h' if k % 4 == 0 else None)
        for k in range(4):
            bois.place(-1.2 + 0.8 * k, 0.2, -0.5, rz=50 + 25 * bruit(nom, 'so', k), ry=20 * k).boite(-0.06, 1.9, -0.06, 0.06, -0.06, 0.06, 'frgdhb', pas=1.2)
    for i, (a, c, e, f) in enumerate(fen):
        n = round((c - a) / 0.5)
        for k in range(n):
            if not parti(a + 0.5 * k + 0.25, 6.2) and bruit(nom, 'fe', i, k) > 0.2 * d:
                manchou(b.place(a + 0.5 * k, e + 0.01, -0.12, ry=-34 * d * (k == 0) * (i == 0)), 0.49, f - e - 0.02, (nom, i, k), d)
        if not casse:
            granit.bloc(a - 0.08, c + 0.08, e - 0.09, e, -0.05, 0.08, 0.012, 'fgdhb')
    t, n, l = b.avec(mat='tuile', mousse=0.6), 14, 4 / 14     # le bord du toit
    for k in range(n):
        u = -2 + k * l
        for j in range(2):
            a, c = 0.45 - 1.2 * j, 0.45 - 1.2 * (j + 1)
            y = lambda w: 8.0 + (0.45 - w) * PENTE
            if parti(u, 8.0) or bruit(nom, 'tu', k, j) < 0.12 * d:
                continue
            q = t.avec(ton=0.40 + 0.2 * bruit(nom, 'tt', k, j))
            q.poly([(u, y(a), a), (u + l, y(a), a), (u + l, y(c), c), (u, y(c), c)])
            q.nappe(lambda s, v: (u + l / 2 - 0.08 * math.cos(math.pi * s), y(a) + (y(c) - y(a)) * v + 0.085 * math.sin(math.pi * s), a + (c - a) * v), 3, 1, 0.25, 1.3)
    return o


def rang(nom, d, graine, debut, fin):
    """Dalles de la rue : au milieu d'une rue un rang sur deux déborde sur le module voisin ; aux deux bouts, il s'arrête au mur."""
    return dalles(nom, d, graine, [*([-2.0] if debut else []), -1.0, 1.0, *([2.0] if fin else [3.0])])


STYLES = {'brique': {}, 'enduit': {}}
OBJETS = {}
for s in STYLES:
    for l in (4, 2, 1):
        OBJETS[f'mur-{s}-{l}'] = lambda d, s=s, l=l: mur(f'mur-{s}-{l}', l, HAUT, d, s)
        OBJETS[f'etage-{s}-{l}'] = lambda d, s=s, l=l: mur(f'etage-{s}-{l}', l, HAUT_ETAGE, d, s)
    OBJETS[f'mur-{s}-jour'] = lambda d, s=s: mur(f'mur-{s}-jour', 4, HAUT, d, s, 'jour')
    OBJETS[f'mur-{s}-volets'] = lambda d, s=s: mur(f'mur-{s}-volets', 4, HAUT, d, s, 'volets')
    OBJETS[f'etage-{s}-verres'] = lambda d, s=s: mur(f'etage-{s}-verres', 4, HAUT_ETAGE, d, s, 'verres')
for l in (4, 2, 1):
    OBJETS[f'mur-halle-{l}'] = lambda d, l=l: mur(f'mur-halle-{l}', l, HAUT, d, 'enduit', dedans='faience')
OBJETS['mur-halle-jour'] = lambda d: mur('mur-halle-jour', 4, HAUT, d, 'enduit', 'jour', 'faience')
OBJETS['fenetre-ouverte-enduit'] = fenetre_ouverte

OBJETS.update({
    'corniche': corniche, 'fronton-halle': fronton_halle, 'linteau-a': lambda d: linteau('linteau-a', d, 1), 'linteau-b': lambda d: linteau('linteau-b', d, 2), 'jambage': jambage, 'bout-brique': lambda d: bout('bout-brique', d, 'brique', 'brut'), 'bout-enduit': lambda d: bout('bout-enduit', d, 'enduit', 'peinture'),
    'bout-brique-haut': lambda d: bout('bout-brique-haut', d, 'brique', 'brut', False), 'bout-enduit-haut': lambda d: bout('bout-enduit-haut', d, 'enduit', 'peinture', False),
    'chevetre-bois': lambda d: chevetre('chevetre-bois', d, 'bois', 'brun'), 'chevetre-beton': lambda d: chevetre('chevetre-beton', d, 'beton', 'brut'),
    'pilier-arcade': lambda d: poteau_carre('pilier-arcade', 0.5, HAUT, d), 'pilier-pont': lambda d: poteau_carre('pilier-pont', 0.5, 3.68, d), 'poteau-toit': lambda d: poteau_carre('poteau-toit', 0.4, HAUT_ETAGE, d, False),
    'poutre': poutre, 'parapet-4': lambda d: parapet('parapet-4', 4, d), 'parapet-1': lambda d: parapet('parapet-1', 1, d), 'rambarde': rambarde,
    'escalier-A': lambda d: escalier('escalier-A', 18, d, 'dalle'), 'escalier-B': lambda d: escalier('escalier-B', 8, d, 'dalle'),
    'escalier-C': lambda d: escalier('escalier-C', 11, d, 'bois'), 'escalier-D': lambda d: escalier('escalier-D', 9, d, 'beton'),
    'pile-a1': pile_volee('pile-a1', 2.54, 'brique'), 'pile-a2': pile_volee('pile-a2', 1.44, 'brique'), 'pile-c': pile_volee('pile-c', 2.52, 'bois'),
    'planche-logis': planche_logis,
    'sol-terre-a': lambda d: carrelage('sol-terre-a', d, 'tuile', 'argile', 0.4, 1), 'sol-terre-b': lambda d: carrelage('sol-terre-b', d, 'tuile', 'argile', 0.4, 2),
    'sol-carreau-a': lambda d: carrelage('sol-carreau-a', d, 'dalle', 'ciment', 0.5, 3), 'sol-carreau-b': lambda d: carrelage('sol-carreau-b', d, 'dalle', 'ciment', 0.5, 4),
    'plancher-a': lambda d: plancher(d, 'plancher-a'), 'plancher-b': lambda d: plancher(d, 'plancher-b'), 'terrasse': terrasse, 'toit': lambda d: toit('toit', d), 'toit-creve': lambda d: toit('toit-creve', d, True), 'toit-latte': plafond_etage,
    'maison-boutique': lambda d: maison('maison-boutique', d, 'boutique'), 'maison-porte': lambda d: maison('maison-porte', d, 'porte'), 'maison-muree': lambda d: maison('maison-muree', d, 'muree'), 'maison-scellee': lambda d: maison('maison-scellee', d, 'scellee'), 'maison-eventree': lambda d: maison('maison-eventree', d, 'eventree'),
    'rue-a': lambda d: rang('rue-a', d, 1, False, False), 'rue-b': lambda d: rang('rue-b', d, 2, False, False), 'rue-debut': lambda d: rang('rue-debut', d, 3, True, False), 'rue-fin': lambda d: rang('rue-fin', d, 4, False, True), 'rue-seule': lambda d: rang('rue-seule', d, 5, True, True),
})


def palier(d):
    """Le palier de l'escalier de la terrasse, 6 × 0,32 × 5 m, sur deux poteaux : une dalle de béton et ses nervures, ouverte dessous."""
    o = Objet('palier-B', d, 0.6)
    b = Rep(o, mat='beton', mousse=0.6)
    b.bloc(-3, 3, 4.18, ETAGE - 0.03, -2.5, 2.5, 0.02, 'frgdb', pas=1.2)
    b.avec(mat='dalle').rect((-3, ETAGE, 2.5), (3, ETAGE, 2.5), (-3, ETAGE, -2.5), pas=1.2)
    b.avec(mat='dalle').rect((-3, ETAGE - 0.03, 2.5), (3, ETAGE - 0.03, 2.5), (-3, ETAGE, 2.5))
    for u in (-2.5, 0, 2.5):
        b.bloc(u - 0.11, u + 0.11, 3.96, 4.19, -2.45, 2.45, 0.015, 'frgdb', pas=1.2)
    for k in range(4):
        u, w = -2 + 1.3 * k, 1.6 * (bruit('pf', k) - 0.5)
        b.avec(mat='rouille').tube([(u, 4.17, w - 0.5), (u + 0.02, 4.13, w), (u, 4.17, w + 0.5)], 0.009, 4)
    return o


def poutre_bois(d):
    """Quatre mètres de poutre maîtresse, 0,24 × 0,34, sous un toit : un tronc équarri."""
    o = Objet('poutre-bois', d, 0.6)
    Rep(o, mat='bois', teinte='brun', usure=0.6).bloc(-2.03, 2.03, 0, 0.34, -0.12, 0.12, 0.03, 'frhb', pas=1.4)      # ses bouts cassés entrent dans la poutre voisine
    return o


def pilier_marche(nom, H, repare=False, signe=None):
    """Un pilier du marché, sous une poutre maîtresse (hauteur H) : un fût de bois laqué, écaillé, sur un dé de granit pour les crues, un corbeau
    sculpté de chaque côté en tête. La laque a gardé la ligne de la crue. repare : un fût fendu, cerclé de fer, une planche clouée en attelle.
    signe : 'crues', deux traits d'anciennes crues gravés dans le granit, face à +z ; 'entailles', le compte d'un sonneur au couteau."""
    def f(d):
        o = Objet(nom, d, 0.6)
        b = Rep(o, mat='bois', teinte='laque', usure=0.72, mousse=0.25)
        n = b.avec(teinte='brun', usure=0.6)
        bas = 0.0
        if H > 3.5:
            g = b.avec(mat='dalle', teinte='brut', mousse=0.4)
            g.bloc(-0.25, 0.25, 0, 0.12, -0.25, 0.25, 0.02, 'frgdh')
            if signe == 'crues':                             # un dé haut et droit, pour porter les deux traits, à 25 et 50 cm
                g.tour([(0.215, 0.12), (0.215, 0.62), (0.19, 0.66), (0, 0.66)], 16)
                for y, l in ((0.25, 0.25), (0.50, 0.21)):
                    q = g.place(0, y, 0, ry=-180 * l)
                    q.avec(teinte='charbon', ton=0.08, usure=0.1, mousse=0.0).tour([(0.2155, -0.012), (0.2180, 0.0), (0.2155, 0.012)], 8, l)      # le creux, sombre
                    q.avec(teinte='peinture', ton=0.55, usure=0.0, mousse=0.0).tour([(0.2155, -0.026), (0.2185, -0.012)], 8, l)      # sa lèvre, usée claire
                bas = 0.66
            else:
                g.tour([(0.225, 0.12), (0.245, 0.20), (0.245, 0.32), (0.205, 0.42), (0, 0.42)], 14)
                bas = 0.42
        eau = 1.1 if H > 3.5 else bas                       # sous la ligne de la crue, le bois est nu et gris
        debut = len(o.tris)
        if eau > bas:
            b.avec(teinte='pourri', usure=0.6, mousse=0.35).tube([(0, bas, 0), (0, eau, 0)], [0.168, 0.170], 12)
        b.tube([(0, eau, 0), (0, H - 0.16, 0)], [0.170, 0.162], 12)
        o.tris[debut:] = [(ch, pts, [(v, u) for u, v in uvs], *suite) for ch, pts, uvs, *suite in o.tris[debut:]]      # le fil du bois monte
        n.bloc(-0.21, 0.21, H - 0.16, H, -0.21, 0.21, 0.015, 'frgdb')
        for s in (-1, 1):                                    # les corbeaux, sous la poutre, le long de x
            c = [(0.14, -0.62), (0.22, -0.50), (0.27, -0.30), (0.42, -0.22), (0.50, -0.09), (0.66, -0.07), (0.66, 0.0), (0.14, 0.0)]
            for w in (1, -1):
                q = [(s * u, H + y, 0.045 * w) for u, y in c]
                for i in range(len(q) - 2):                  # en éventail depuis l'angle du haut : le contour est creux
                    t = [q[-1], q[i], q[i + 1]]
                    n.poly(t if s * w > 0 else t[::-1])
            for (u, y), (v, z) in zip(c[:5], c[1:6]):
                p = [(s * u, H + y, 0.045), (s * u, H + y, -0.045), (s * v, H + z, -0.045), (s * v, H + z, 0.045)]
                n.poly(p if s > 0 else p[::-1])
        fer = b.avec(mat='rouille', teinte='brut', usure=0.6)
        if repare:
            for y in (1.62, 2.55):
                fer.tour([(0.170, y), (0.182, y + 0.004), (0.182, y + 0.056), (0.170, y + 0.06)], 12)
                fer.boite(-0.03, 0.03, y - 0.005, y + 0.065, 0.17, 0.215, 'frgdhb')
            n.avec(teinte='pourri', ton=0.62).place(0, 0, 0, ry=70).boite(-0.07, 0.07, 1.45, 2.80, 0.162, 0.192, 'fgdhb', long='y')
        elif H > 3.5:                                        # les clous où pendaient les balances, un bout de fil de fer
            for a, y in ((20, 1.92), (200, 1.86), (65, 2.10)):
                fer.place(0, y, 0, ry=a).tube([(0, 0, 0.15), (0, 0.01, 0.23)], 0.007, 5)
            fer.place(0, 1.92, 0, ry=20).tube([(0, 0, 0.22), (0.01, -0.10, 0.20), (-0.01, -0.27, 0.205), (0.02, -0.33, 0.21)], 0.004, 3)
        if signe == 'entailles':                             # par cinq, à hauteur de main, du côté où l'on arrive de l'escalier
            t = b.avec(teinte='sciage', usure=0.1, mousse=0.0, ton=0.70)
            for k in range(23):
                j, i = divmod(k, 5)
                q = t.place(0, 1.62 - 0.085 * j, 0, ry=-24 + 8.5 * i + 3 * (bruit('ent', k) - 0.5), rz=8 * (bruit('enr', k) - 0.5))
                q.boite(-0.0035, 0.0035, -0.028, 0.028, 0.160, 0.1665, 'f') if i < 4 else t.place(0, 1.62 - 0.085 * j, 0, ry=-11).boite(-0.050, 0.050, -0.0035, 0.0035, 0.150, 0.1670, 'f')
        o.volume((0, H / 2, 0), (0.36, H, 0.36))
        return o
    return f


OBJETS.update({'palier-B': palier, 'poutre-bois': poutre_bois, 'pilier-marche-a': pilier_marche('pilier-marche-a', 3.82), 'pilier-marche-b': pilier_marche('pilier-marche-b', 3.82, True), 'pilier-crues': pilier_marche('pilier-crues', 3.82, signe='crues'),
                 'pilier-mezzanine': pilier_marche('pilier-mezzanine', 3.04), 'pilier-entailles': pilier_marche('pilier-entailles', 3.04, signe='entailles')})

fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
_m = lambda s: [n for n in OBJETS if n.startswith(s)]
FICHES = [
    fiche('Murs de brique grise', _m('mur-brique'), "les ateliers, l'entrepôt", 'avant, pendant', 'vu', "Brique grise sur un pied de granit, fait pour les crues. Les lucarnes sont hautes et barrées : on y gardait du cuivre et du riz."),
    fiche('Murs enduits', _m('mur-enduit'), "le marché couvert, l'auberge, les logements, le restaurant", 'avant, après', 'vu', "Une croûte de chaux sur la brique, une teinte par maison. Quarante ans de pluie l'ont fait tomber par plaques ; les volets sont restés clos."),
    fiche('Murs de la halle', _m('mur-halle') + ['fronton-halle'], 'la halle aux poissons', 'avant, après', 'supposé', "Dedans, de la faïence à hauteur de taille, pour laver à grande eau. Le cadre du fronton portait le nom de la halle : il attend un mot relu."),
    fiche('Étages', _m('etage-enduit') + _m('etage-brique') + ['corniche'], "le marché couvert, l'auberge, les logements", 'avant, pendant', 'décrit', "Des fenêtres à petits verres de couleur, comme dans les maisons aisées du quartier. Le souffle en a cassé plus de la moitié."),
    fiche('Fenêtres ouvertes', ['fenetre-ouverte-enduit'], "le marché couvert, l'auberge, les logements", 'après', 'supposé', "Un guetteur avait démonté les battants pour voir venir la rue. Il n'a pas pensé à ceux qui montent aux murs : l'appui est rayé."),
    fiche('Grandes baies', ['linteau-a', 'linteau-b', 'jambage', 'bout-brique', 'bout-enduit', 'bout-brique-haut', 'bout-enduit-haut'], 'toutes les entrées', 'avant, après', 'supposé', "Un encadrement de granit et une imposte de bois. Les planches de fermeture ont brûlé dans les fourneaux le premier hiver."),
    fiche('Escalier du marché', ['escalier-A', 'pile-a1', 'pile-a2'], 'le marché couvert', 'avant', 'supposé', "Une volée de béton et de granit, sur des piles de brique. Les marches sont creusées au milieu ; dessous, un vendeur avait sa natte."),
    fiche('Escaliers des maisons', ['escalier-C', 'escalier-B', 'escalier-D', 'palier-B', 'pile-c', 'chevetre-bois', 'chevetre-beton'], "les logements, la terrasse, l'entrepôt", 'avant, pendant', 'supposé', "Bois chez les familles, granit pour la terrasse, béton et tube de fer à l'entrepôt. Une lisse a cédé, un sonneur l'a refaite au bambou."),
    fiche('Ponts et garde-corps', ['rambarde', 'pilier-pont', 'poutre'], 'les rues, entre les étages', 'avant, pendant', 'supposé', "Le chemin des porteurs, au-dessus des charrettes. Des dés de granit, des lisses de bois ; les plus abîmées ont été refaites au bambou."),
    fiche('Planche des logements', ['planche-logis'], 'les logements, vers la mezzanine', 'après', 'supposé', "Deux madriers liés à la corde, jetés d'une fenêtre à l'autre par les familles restées : elles ne voulaient plus descendre dans la rue."),
    fiche('Parapets', ['parapet-4', 'parapet-1', 'pilier-arcade', 'poteau-toit'], 'la mezzanine, les terrasses', 'avant, pendant', 'supposé', "Des claustras de terre vernissée, pour l'air ; un couronnement de granit dont les pierres ont glissé."),
    fiche('Sols de rue', ['rue-a', 'rue-b', 'rue-debut', 'rue-fin', 'rue-seule'], 'le quai, les rues, la place', 'avant, après', 'décrit', "De longues dalles de granit, dans le sens de la marche. La crue les a soulevées ; la vase est restée dans les creux."),
    fiche('Sols des maisons', ['sol-terre-a', 'sol-terre-b', 'sol-carreau-a', 'sol-carreau-b'], 'les rez-de-chaussée', 'avant, après', 'supposé', "Terre cuite chez les familles et les artisans, carreaux de pierre au marché et à la halle. La vase de la crue a séché là où ils manquent."),
    fiche('Planchers et plafonds', ['plancher-a', 'plancher-b', 'poutre-bois'], 'les étages', 'avant', 'supposé', "Des lames sur des troncs à peine équarris. On voit d'en bas quelles pièces ont pris l'eau."),
    fiche('Piliers du marché', ['pilier-marche-a', 'pilier-marche-b', 'pilier-mezzanine'], 'le marché couvert', 'avant, pendant', 'supposé', "Du bois laqué sur des dés de granit : la halle savait que le fleuve monterait. La laque s'arrête où l'eau s'est arrêtée. Le fût fendu, on l'a cerclé et on a rouvert le lendemain."),
    fiche("Crues d'avant", ['pilier-crues'], 'le marché couvert', 'avant', 'supposé', "Le marché gravait ses crues dans la pierre : l'une à la cheville, l'autre au genou. Celle des bombes a passé deux fois plus haut ; personne n'est revenu graver son trait."),
    fiche('Compte au couteau', ['pilier-entailles'], 'la mezzanine du marché, en haut du grand escalier', 'après', 'supposé', "Un sonneur d'avant a tenu là vingt-trois nuits, une entaille par nuit. Le pilier garde le compte, pas la suite."),
    fiche('Toits crevés', ['toit-creve', 'toit', 'toit-latte', 'terrasse'], 'tous les bâtiments', 'avant, pendant, après', 'supposé', "Des tuiles sur des chevrons. Où le souffle les a soufflées, le jour entre, la pluie aussi : c'est là que ça repousse."),
    fiche('Pièce murée', ['maison-scellee'], 'la rue du canal', 'après', 'supposé', "Une famille y a ouvert une lampe à braise pour se chauffer. Ses voisins ont bouché porte et fenêtre, puis encore, et peint une lampe barrée au goudron. Personne n'en a plus ouvert."),
    fiche('Maisons closes', [m for m in _m('maison-') if m != 'maison-scellee'], 'le tour du quartier', 'avant, pendant, après', 'supposé', "Celles où l'on n'entre pas. En partant, les familles ont muré portes et boutiques avec la brique des gravats, malades enfermés compris ; d'autres façades sont soufflées."),
]
