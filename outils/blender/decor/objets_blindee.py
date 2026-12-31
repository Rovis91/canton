# La porte blindée du bout du quai (#121) : on la voit dès le départ, fermée ; à la dernière vague le boss y cogne, puis l'enfonce. Un cadre d'acier devant la façade,
# deux battants en miroir, chacun la moitié du signe « porte ». Repère : le pied au milieu du passage, la face vers +z ; le jeu la tourne vers le quai (src/objets/blindee.ts).
import math
from kit import NEUF, Objet, Rep, V, bruit
from objets_rue import fer_de

LARGE, HAUT, PILE = 7.6, 6.4, 1.2           # l'ouverture, et la largeur d'un pilier : src/partie/xiguan.ts, BLINDEE
EPAIS = 0.16


def bandes(r, x0, x1, y0, y1, z, pas=0.42):
    """Bandes de danger, en biais, coupées au cadre donné."""
    b = r.avec(mat='tole', teinte='ivoire', usure=0.12, mousse=0.0, ton=0.70)
    n = math.ceil((x1 - x0 + y1 - y0) / pas)
    for k in range(0, n, 2):
        P = [(x0 + k * pas, y0), (x0 + (k + 1) * pas, y0), (x0 + (k + 1) * pas - (y1 - y0), y1), (x0 + k * pas - (y1 - y0), y1)]
        for axe, borne, s in ((0, x0, 1), (0, x1, -1)):                # Sutherland-Hodgman, deux côtés : le haut et le bas sont déjà bons
            Q = []
            for p, q in zip(P, P[1:] + P[:1]):
                a, c = (p[axe] - borne) * s, (q[axe] - borne) * s
                if a >= 0:
                    Q.append(p)
                if a * c < 0:
                    t = a / (a - c)
                    Q.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
            P = Q
            if not P:
                break
        if len(P) > 2:
            b.poly([(x, y, z) for x, y in P])


def rivets(r, points, z):
    for x, y in points:
        r.place(x, y, z, rx=90).tour([(0.045, 0), (0.034, 0.022), (0, 0.030)], 6)


def cadre(d):
    """Le cadre : deux piliers d'acier, le linteau, et le noir du passage derrière."""
    o = Objet('blindee-cadre', d, 0.55)
    a = Rep(o, mat='acier', teinte='charbon', mousse=0.25, ton=0.42)
    X = LARGE / 2
    for s in (-1, 1):
        lo, hi = sorted((s * X, s * (X + PILE)))
        a.bloc(lo, hi, 0, HAUT + 1.0, -0.8, 0.8, 0.05, 'frgdh', pas=1.6)
        bandes(a, lo + 0.14, hi - 0.14, 0.35, 2.6, 0.812)
        for y in (0.12, 2.85, 4.7, HAUT + 0.1):                          # les frettes
            a.avec(ton=0.30).bloc(lo - 0.04, hi + 0.04, y, y + 0.2, -0.8, 0.88, 0.02, 'fgdhb')
        rivets(a, [(x, y) for x in (lo + 0.12, hi - 0.12) for y in (3.3, 3.75, 4.2, 5.2, 5.65, 6.1)], 0.80)
        for y in (1.0, 3.2, 5.4):                                        # les gonds, gros comme un bras
            fer_de(a, ton=0.36).place(s * (X - 0.02), y, 0.52).tour([(0, -0.28), (0.13, -0.28), (0.13, 0.28), (0, 0.28)], 10)
    a.bloc(-X, X, HAUT, HAUT + 1.0, -0.8, 0.8, 0.05, 'frhb', pas=1.9)
    bandes(a, -X + 0.1, X - 0.1, HAUT + 0.2, HAUT + 0.8, 0.812)
    a.avec(ton=0.3).bloc(-X - PILE - 0.12, X + PILE + 0.12, HAUT + 1.0, HAUT + 1.22, -0.8, 0.95, 0.03)
    for s in (-1, 1):                                                    # deux feux dans leur grille, au-dessus de chaque battant
        q = a.place(s * 1.9, HAUT + 0.02, 0.86)
        q.avec(ton=0.25).bloc(-0.26, 0.26, 0.26, 0.74, -0.1, 0.06, 0.02, 'fgdhb')
        q.avec(mat='verre', teinte='verre-rouge', usure=0.05, ton=0.9).place(0, 0.5, 0.06, rx=90).tour([(0.17, 0), (0.15, 0.09), (0, 0.14)], 12)
        for x in (-0.1, 0.0, 0.1):
            fer_de(q).tube([(x, 0.30, 0.06), (x, 0.36, 0.23), (x, 0.64, 0.23), (x, 0.70, 0.06)], 0.012, 4)
    n = a.avec(mat='toile', teinte='charbon', usure=0.0, mousse=0.0, ton=0.0)
    n.rect((-X, 0, -0.78), (X, 0, -0.78), (-X, HAUT, -0.78), 2.0)
    for k in range(4):                                                   # au fond, les nervures du tunnel : on devine qu'il continue
        x, h = X * (0.86 - 0.17 * k), HAUT * (0.90 - 0.14 * k)
        c = n.avec(mat='acier', ton=0.16 - 0.03 * k)
        for s in (-1, 1):
            c.boite(min(s * x, s * (x - 0.10)), max(s * x, s * (x - 0.10)), 0, h, -0.77, -0.75 + 0.01 * k, 'fgd')
        c.boite(-x, x, h, h + 0.10, -0.77, -0.75 + 0.01 * k, 'fhb')
    o.volume((0, (HAUT + 1) / 2, 0), (LARGE + 2 * PILE, HAUT + 1, 1.6))
    return o


def battant(etat):
    """Le battant de gauche : de x = 0, sa charnière, à x = la moitié de l'ouverture. L'autre est son miroir."""
    def f(d):
        o = Objet(f'blindee-{etat}', d, 0.55)
        L = LARGE / 2 - 0.02
        r = Rep(o, mat='tole', teinte='chair', mousse=0.1, ton=0.42, usure=0.22)
        r.boite(0, L, 0.04, HAUT - 0.03, 0, EPAIS, 'frgdhb', pas=0.32)
        n = Rep(o, mat='acier', teinte='charbon', mousse=0.2, ton=0.36)
        for z0, z1, faces in ((EPAIS, EPAIS + 0.07, 'fgdhb'), (-0.08, 0, 'rgdhb')):
            for y in (0.06, 1.55, 3.12, 4.7, HAUT - 0.33):
                n.boite(0.02, L - 0.02, y, y + 0.28, z0 - 0.005 * (z0 < 0), z1, faces, pas=0.4)
            for x in (0.02, L - 0.30):
                n.boite(x, x + 0.28, 0.06, HAUT - 0.05, z0, z1 - 0.005, faces, pas=0.4)
        rivets(n, [(x, y + 0.14) for y in (0.06, 1.55, 3.12, 4.7, HAUT - 0.33) for x in (0.5, 1.1, 1.7, 2.3, 2.9)], EPAIS + 0.07)
        # La moitié gauche du signe 門, au pinceau large, sur les nervures.
        p = Rep(o, mat='tole', teinte='ivoire', mousse=0.0, ton=0.85, usure=0.1)
        z0, z1 = EPAIS + 0.071, EPAIS + 0.085
        g, dr, haut = 1.05, L - 0.42, 5.45
        p.boite(g, g + 0.24, 0.95, haut, z0, z1, 'fgdhb', pas=0.4)
        p.boite(dr - 0.22, dr, 3.55, haut, z0, z1, 'fgdhb', pas=0.4)
        for y in (haut - 0.22, 4.42, 3.55):
            p.boite(g + 0.24, dr - 0.22, y, y + 0.22, z0, z1, 'fhb', pas=0.4)
        fer_de(n, ton=0.4).tube([(L - 0.14, 2.0, EPAIS + 0.06), (L - 0.14, 2.0, 0.42), (L - 0.14, 2.9, 0.42), (L - 0.14, 2.9, EPAIS + 0.06)], 0.045, 6)
        if etat != 'battant':
            # Le poing du boss : l'acier bombe vers le quai, puis plie.
            fort = 0.42 if etat == 'cogne' else 0.30
            def plier(q):
                x, y, z = q
                dz = fort * math.exp(-((x - L) ** 2 + (y - 2.7) ** 2) / 1.9) + 0.6 * fort * math.exp(-((x - 1.3) ** 2 + (y - 4.4) ** 2) / 0.7)
                if etat == 'tombe':
                    dz = -dz + 0.10 * math.sin(1.9 * y + x) - 0.25 * max(0, y - 5.2) * bruit('coin', 1)       # tombé, il a fini de se tordre au sol
                return V((x - 0.06 * dz * (x > L - 0.6), y, z + dz * (0.35 if etat == 'tombe' else 1)))
            o.tris = [(ch, [plier(q) for q in P], *reste) for ch, P, *reste in o.tris]
        o.volume((L / 2, HAUT / 2, EPAIS / 2), (L, HAUT, EPAIS))
        return o
    return f


BLINDEE = {'blindee-cadre': cadre, 'blindee-battant': battant('battant'), 'blindee-cogne': battant('cogne'), 'blindee-tombe': battant('tombe')}
OBJETS = BLINDEE
VUES_BLINDEE = {'Porte blindée': ((102.5, 1.65, 9.5), (114, 3.2, 8))}
FICHES_BLINDEE = [dict(nom='Porte blindée', modeles=list(BLINDEE), lieu='le bout du quai', temps='pendant, après', source='supposé',
                       pourquoi="Posée par l'armée le jour où l'on a fermé le quartier : au-delà, le tunnel mène aux bassins et aux bateaux. Personne n'en a la clef. Quelqu'un, derrière, n'en a pas besoin.")]
