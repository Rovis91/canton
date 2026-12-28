# Les petits trous au bas des murs (#91), où l'on passe accroupi : quatre passages de contrebande et deux murs à moitié tombés (docs/HISTOIRE.md,
# « La raison de chaque élément du jeu »). Chaque pièce est tout ce qu'il y a entre les deux moitiés du mur, du seuil au plafond, avec ce qui traîne à
# côté. Origine : le milieu du passage, au sol, dans l'épaisseur du mur ; dehors = +z. Le vide a les cotes du bloc `<mur>_trou` de la carte :
# la contrebande n'y mord pas de plus de 5 cm ; l'étai du mur tombé prend 13 cm à un bout, sa poutre descend à 0,97 m à l'autre.
# Rien n'est posé devant à moins de 60 cm du seuil. Ni orange, ni mot, ni barricade.
import math
from kit import Objet, Rep, bruit, onde
from objets import HAUT, MUR, eclat, fiche
from objets_ruine import brique
from objets_rue import latte, tas
from objets_vie import ALEA

E2 = MUR / 2
CONTREBANDE, TOMBE = (1.0, 1.0), (2.0, 1.1)                 # largeur, hauteur du vide


def _mur_perce(nom, d, style, L, h, bord, dehors=None):
    """Le mur au-dessus du vide, ses deux faces, et les flancs du passage. bord(u) : la hauteur où commence la maçonnerie, au moins h ;
    dehors(u) : celle où commence sa moitié extérieure, si elle est tombée de plus haut."""
    o = Objet(nom, d, 0.6)
    b = Rep(o, mat='brique', teinte='brut', usure=0.6, mousse=0.45).place(0, 0, E2)
    dos = dict(mat='enduit', teinte='ivoire', usure=0.65)
    n = 44
    plein = lambda jusque: lambda u, y: 0 if y < h - 0.05 else 2 if y < jusque(u) else 1
    if dehors:
        b.mur(L, HAUT, E2, plein(dehors), u0=-L / 2, cu=0.125, cy=HAUT / n, gigue=0.04)
        b.place(0, 0, -E2, ton=0.36).mur(L, HAUT, E2, plein(bord), u0=-L / 2, cu=0.125, cy=HAUT / n, gigue=0.03, dos=dos)
    else:
        b.mur(L, HAUT, MUR, plein(bord), u0=-L / 2, cu=0.125, cy=HAUT / n, gigue=0.03, dos=dos, tranche=('enduit', 'ivoire'))
    if style != 'brique':                                    # l'enduit a lâché autour du trou : la brique se voit, c'est ce qui signale de loin un mur tombé
        p = b.avec(mat='enduit', teinte='peinture', usure=0.55).place(0, 0, 0.03)
        p.mur(L, HAUT, 0.03, lambda u, y: 0 if y < (dehors or bord)(u) + 0.25 + 0.55 * onde(u * 1.6 + 5, 2, len(nom)) else 1, u0=-L / 2, cu=0.125, cy=HAUT / n, gigue=0.05,
              tranche=('enduit', 'ciment'), dos=dict(mat='brique', teinte='brut'))
    for s in (-1, 1):                                        # les flancs, en harpe : une brique sur deux a gardé sa moitié
        # la chaux des joints, pâle : dans la pénombre, c'est elle qui dessine le passage
        f = b.avec(mat='enduit', teinte='ivoire', usure=0.05, mousse=0.0, ton=0.95).place(s * L / 2, 0, -E2, ry=-90 * s)
        f.boite(-E2 - 0.06, E2 + 0.06, 0, max(bord(s * L / 2), (dehors or bord)(s * L / 2)) + 0.12, -0.04, 0.005, 'frgdh', pas=0.5)      # épais : il dépasse du mur, on le voit de la pièce
        for k in range(int((h - 0.62) / 0.075) + 1):
            if k % 2 == 0 and bruit(nom, 'h', s, k) > 0.3:
                f.place(0, 0.62 + 0.075 * k, 0, ton=0.75 + 0.2 * bruit(nom, 'ht', s, k)).boite(-E2 + 0.02, E2 - 0.02, 0, 0.065, 0, 0.02 + 0.03 * bruit(nom, 'hl', s, k), 'fgdhb')
    g = b.avec(mat='dalle', teinte='brut', usure=0.05, mousse=0.0, ton=1.0)                       # le seuil, poli par les genoux et les ballots
    g.place(0, 0, -E2).bloc(-L / 2, L / 2, -0.02, 0.022, -E2 - 0.03, E2 + 0.03, 0.012, 'frh')
    return o, b.place(0, 0, -E2)


def contrebande(nom, d, style):
    """Les briques retirées une à une, rangées à côté ; la planche et la corbeille qui cachaient, poussées."""
    L, h = CONTREBANDE
    o, b = _mur_perce(nom, d, style, L, h, lambda u: h + 0.04 + 0.12 * bruit(nom, 'b', round(u / 0.125)))
    # au-dessus, la chaux mise à nu quand on a ôté les briques : sa tache pâle montre le trou de loin, même dans une salle sombre
    for i, (ch, pts, uvs, mat, teinte, souples, cols) in enumerate(o.tris):
        x, y = (sum(p[k] for p in pts) / 3 for k in (0, 1))
        if mat in ('brique', 'enduit') and h < y < h + 0.42 + 0.16 * onde(x * 3, 1, 7):
            o.tris[i] = ch, pts, uvs, 'enduit', 'ivoire', souples, [(0.3, 0.0, 1.0) for _ in cols]
    for s, x0, rangs in ((1, 0.80, 5), (-1, -1.32, 3)):      # une pile de chaque côté du mur, au ras de lui
        z0 = s * (E2 + 0.17)
        for y in range(rangs):
            for k in range(3 if y < rangs - 1 else 2):
                b.place(x0 + 0.26 * k + 0.02 * (y % 2), 0.064 * y, z0, ry=5 * (bruit(nom, 'p', s, y, k) - 0.5), ton=0.34 + 0.3 * bruit(nom, 'pt', s, y, k)).boite(-0.12, 0.12, 0, 0.06, -0.055, 0.055, 'frgdh')
                b.place(x0 + 0.26 * k, 0.064 * y, z0 + s * 0.125, ry=5 * (bruit(nom, 'q', s, y, k) - 0.5), ton=0.34 + 0.3 * bruit(nom, 'qt', s, y, k)).boite(-0.12, 0.12, 0, 0.06, -0.055, 0.055, 'frgdh')
    p = b.avec(mat='bois', teinte='brun', usure=0.15, mousse=0.0, ton=0.75)                        # les planches clouées en panneau, contre le mur
    q = p.place(-0.98, 0.012, E2 + 0.26, rx=-9, rz=-3)
    for k in range(3):
        q.avec(ton=0.70 + 0.08 * k).boite(-0.38 + 0.255 * k, -0.135 + 0.255 * k, 0.03 * (k == 1), 1.12 - 0.05 * k, -0.011, 0.011, 'frgdh', long='y')
    for y in (0.24, 0.84):
        q.boite(-0.36, 0.36, y, y + 0.08, -0.033, -0.011, 'frgdhb')
    v = b.avec(mat='vannerie', teinte='pourri', usure=0.6, mousse=0.2, ton=0.45).place(0.98, 0, -E2 - 0.62, rx=6)      # la corbeille, de l'autre côté
    v.tour([(0.20, 0.0), (0.27, 0.18), (0.31, 0.40), (0.325, 0.42), (0.30, 0.41), (0.255, 0.18), (0.18, 0.03), (0, 0.03)], 14)
    return o


def tombe(nom, d, style):
    """Un pan descendu d'un bloc, en travers ; une poutre l'a arrêté. Les gravats sont sur les côtés."""
    L, h = TOMBE
    pente = lambda u: h + 0.10 + 0.95 * (0.5 - u / L) ** 0.8  # il manque davantage à gauche, d'où le pan est parti
    o, b = _mur_perce(nom, d, style, L, h, lambda u: h + 0.04 + 0.3 * (pente(u) - h) + 0.08 * bruit(nom, 'b', round(u / 0.125)),
                      lambda u: pente(u) + 0.75 + 0.5 * onde(u * 1.3 + 2, 4, 61) + 0.14 * bruit(nom, 'c', round(u / 0.125)))
    r = b.place(-0.02, h + 0.05, 0.06, rz=-19, rx=7)         # le pan, de biais dans l'ouverture qu'il a laissée
    r.place(-0.02, 0.27, 0.14).mur(1.75, 0.75, 0.27, lambda u, y: 2 if y > 0.78 - 0.10 * bruit(nom, 'pn', round(u / 0.125)) or (abs(u) > 0.78 and bruit(nom, 'pc', round(y / 0.075)) < 0.5) else 1,
                                   u0=-0.875, cu=0.125, cy=0.075, gigue=0.035, dos=dict(mat='enduit', teinte='ivoire', usure=0.7))
    m = b.avec(mat='bois', teinte='brun', usure=0.5, ton=0.30)                                     # la poutre du plancher, coincée, qui le porte
    m.place(0, h + 0.17, 0, rz=-12).bloc(-1.16, 1.12, -0.09, 0.09, -0.10, 0.10, 0.012, 'frgdhb')
    m.place(-0.93, 0, 0.03, rz=1.5).bloc(-0.065, 0.065, 0, h + 0.30, -0.08, 0.08, 0.01, 'frgd')    # l'étai, dans l'angle : hors du passage
    for s in (-1, 1):                                        # les gravats, de part et d'autre du passage, des deux côtés du mur
        for z in (-1, 1):
            c = (nom, s, z)
            x0, z0 = s * 1.62, z * (E2 + 0.42)
            tas(b.avec(mat='vase', mousse=0.4).place(x0, -0.01, z0), 1.10, 0.90, 0.26 + 0.12 * bruit(*c), c, 12, 3)
            for k in range(round(8 + 12 * d)):
                a, t = 2 * math.pi * bruit(*c, 'a', k), 0.56 * bruit(*c, 'r', k) ** 0.6
                x, w = x0 + t * math.cos(a), z0 + 0.8 * t * math.sin(a)
                if s * x > 1.06 and z * w > E2 + 0.07:
                    y = 0.24 * max(0, 1 - t / 0.56)
                    q = b.place(x, y, w, rx=26 * (bruit(*c, 'x', k) - 0.5), ry=360 * bruit(*c, 'y', k), rz=26 * (bruit(*c, 'z', k) - 0.5), ton=0.32 + 0.34 * bruit(*c, 't', k))
                    if k % 5 == 0:
                        eclat(q, 0.34, 0.24, 0.26, (*c, k), face='h')
                    else:
                        brique(q, (*c, k))
    return o


OBJETS = {}
for _s in ('brique', 'enduit', 'halle'):
    OBJETS[f'trou-contrebande-{_s}'] = lambda d, s=_s: contrebande(f'trou-contrebande-{s}', d, s)
for _s in ('brique', 'enduit'):
    OBJETS[f'trou-tombe-{_s}'] = lambda d, s=_s: tombe(f'trou-tombe-{s}', d, s)

FICHES = [
    fiche('Passages de contrebande', [n for n in OBJETS if 'contrebande' in n], 'du quai au restaurant, et la halle aux poissons', 'pendant', 'supposé', "Sous le rationnement, le riz et le pétrole passaient du quai aux maisons sans croiser le poste. On ôtait les briques une à une, on les rangeait, une planche et une corbeille cachaient le reste."),
    fiche('Murs à moitié tombés', [n for n in OBJETS if 'tombe' in n], "l'entrepôt et le marché couvert, du côté du port", 'pendant', 'supposé', "Le souffle venait du port. Un pan est descendu d'un bloc, une poutre du plancher l'a arrêté : dessous, on passe à genoux."),
]
