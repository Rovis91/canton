# Ce qui ferme le quartier et ce qui en est tombé (#113). Les fermetures : une sorte par façon de céder, trois états chacune, close, fendue, tombée ; un modèle
# est un morceau de passage, que le jeu répète et étire à la largeur de l'ouverture (src/objets/mobiles.ts, FERMETURES). Vieilles, massives, la vase jusqu'à la ligne de la
# crue : rien des planches neuves et ajourées du joueur, rien d'orange. Tombées, elles restent sous 22 cm : on marche dessus. Puis, dans le décor
# fixe : les éboulements, les bouts de ponts, le soldat au pistolet.
import math
from mathutils import Matrix
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import caisse, eclat, fiche
from objets_corps import ETENDU, corps
from objets_poste import casque
from objets_rue import barbele, canne, chiffon, coussin, debout, fer_de, latte, peau, roue_bois, tas
from objets_ruine import brique, pan, platre, tuile
from recolte import ORANGE

TAU = 2 * math.pi
ALEA = lambda cle, k, a, b: a + (b - a) * bruit(cle, k)
VIEUX = dict(mat='bois', teinte='noyer', usure=0.6, mousse=0.45, ton=0.30)


def semer(r, n, cle, L, P, quoi, y=0.0):
    """n morceaux au sol, jetés vers +z : `quoi(repère, rang)`."""
    for k in range(n):
        quoi(r.place(ALEA((cle, 'x'), k, -L / 2, L / 2), y, P * (bruit(cle, 'z', k) ** 0.8), ry=360 * bruit(cle, 'y', k), ton=0.28 + 0.3 * bruit(cle, 't', k)), k)


def papier(r, x, y, l, h, cle):
    """Un avis collé, jauni, à moitié arraché : son en-tête rouge, ses lignes ; rien qu'on puisse lire."""
    q = r.place(x, y, 0, rz=7 * (bruit(cle, 'r') - 0.5), mat='toile', usure=0.25, mousse=0.1)
    bas = [h * 0.34 * bruit(cle, 'b', k) ** 2 for k in range(4)]
    q.avec(teinte=('papier', 'ivoire', 'corde')[int(3 * bruit(cle, 'c'))], ton=0.44 + 0.2 * bruit(cle, 't')).poly([(-l / 2, bas[0], 0), (-l / 6, bas[1], 0), (l / 6, bas[2], 0), (l / 2, bas[3], 0), (l / 2, h * (0.86 + 0.14 * bruit(cle, 'd')), 0), (l * 0.3, h, 0), (-l / 2, h, 0)])
    q.avec(teinte='verre-rouge', ton=0.40).boite(-l * 0.4, l * 0.26, h * 0.80, h * 0.92, 0.001, 0.003, 'f')
    for k in range(4):
        q.avec(teinte='charbon', ton=0.30).boite(-l * 0.4, l * (0.05 + 0.33 * bruit(cle, 'k', k)), h * (0.70 - 0.08 * k), h * (0.735 - 0.08 * k), 0.001, 0.003, 'f')


# --- Les battants barrés : 3 × 4,18 m, un battant ------------------------------------------------------------------------------------------
def battant(r, cle, casse=False):
    """Un battant plein : dix madriers debout, trois traverses, deux pentures de fer. Son pied est en y = 0, sa face vers +z."""
    n, l = 8, 2.96 / 8
    for k in range(n):
        x = -1.48 + l * k
        q = r.place(0, 0, 0.012 * (bruit(cle, 'd', k) - 0.5), ton=0.26 + 0.14 * bruit(cle, 't', k))
        if casse and 1 < k < 7:                              # enfoncés de dedans : une brèche d'un mètre et demi, les bouts qui pendent dehors, plus clairs là où ils viennent de casser
            m = 1 - abs(k - 4) / 3.2
            debout(q, x + 0.004, x + l - 0.004, 0, 1.75 - 0.85 * m + 0.15 * (k % 2), 0.02, 0.07, haut=0.30)
            debout(q, x + 0.004, x + l - 0.004, 2.05 + 0.70 * m - 0.12 * (k % 2), 4.16, 0.02, 0.07, bas=0.32)
            debout(q.avec(teinte='brun', ton=0.60, usure=0.3, mousse=0.2).place(x + l / 2, 1.55 + 0.2 * (k % 3), -0.24 - 0.10 * (k % 2), rx=-38, rz=22 * (bruit(cle, 'r', k) - 0.5) + 14 * (k - 4)), -l / 2.4, l / 2.4, -0.45, 0.28, 0, 0.05, 0.22, 0.22)
        else:
            q.boite(x + 0.004, x + l - 0.004, 0, 4.16, -0.015, 0.055, 'frgdh', long='y')
    for y in (0.35, 3.62) if casse else (0.35, 2.0, 3.62):
        r.avec(ton=0.22).bloc(-1.46, 1.46, y, y + 0.26, 0.055, 0.115, 0.012, 'fgdhb')
        r.avec(ton=0.20).bloc(-1.46, 1.46, y, y + 0.26, -0.075, -0.015, 0.012, 'rgdhb')
    f = fer_de(r, ton=0.34)
    for y in (0.48, 3.75):
        f.boite(-1.46, 0.55, y - 0.045, y + 0.045, 0.115, 0.128, 'fgdhb')
        for k in range(5):
            f.place(-1.3 + 0.42 * k, y, 0.128, rx=90).tour([(0.026, 0), (0.020, 0.014), (0, 0.018)], 6)


def porte(etat):
    def f(d):
        o = Objet(f'porte-{etat}', d, 0.6)
        b = Rep(o, **VIEUX)
        if etat != 'tombee':
            for k, (x, y, l, h) in enumerate(((-0.75, 1.10, 0.52, 0.74), (0.55, 1.42, 0.44, 0.60)) if etat != 'fendue' else ((-1.10, 2.35, 0.50, 0.70),)):
                papier(b.place(0, 0, 0.085), x, y, l, h, ('pp', k))
            b = b.place(ry=180)                              # la barre et les sacs sont dedans, du côté de ceux qui se sont enfermés
            battant(b, 'porte', etat == 'fendue')
            # la barre, prise dans ses crochets : c'est elle qui tient
            # orange quand c'est au joueur de l'ôter
            (b.avec(**ORANGE) if etat == 'barree' else b.avec(teinte='brun', ton=0.36)).place(0, 1.62, 0.20, rz=-9 if etat == 'fendue' else 0).bloc(-1.5, 1.5, -0.10, 0.10, -0.07, 0.07, 0.015, 'frgdhb')
            for x in (-0.95, 0.95):
                fer_de(b, ton=0.3).tube([(x, 1.42, 0.12), (x, 1.42, 0.30), (x, 1.76, 0.30)], 0.028, 5, bouts=True)
            for k in range(5 if etat == 'fendue' else 3):     # ce qu'on a poussé derrière dépasse sous la porte
                coussin(b.avec(mat='toile', teinte='pourri', usure=0.4, ton=0.32).place(-1.0 + 0.95 * k if k < 3 else -0.6 + 1.0 * (k - 3), 0.0 if k < 3 else 0.17, 0.34, ry=20 * (bruit('ps', k) - 0.5)), 0.80, 0.22, 0.40, ('ps', k), 0.3)
            o.volume((0, 2.09, 0), (3, 4.18, 0.42))
        else:
            battant(b.place(0.05, 0.075, -0.25, rx=90, ry=4), 'porte', False)      # à plat, tombé vers le dehors
            semer(b, 9, 'pe', 2.6, 1.9, lambda q, k: q.boite(-0.12 - 0.2 * bruit('pl', k), 0.12 + 0.2 * bruit('pl', k), 0.0, 0.03, -0.03, 0.03, 'frgdh'), 0.0)
            for s in (-1, 1):                                # la barre, en deux
                debout(b.avec(teinte='brun', ton=0.36).place(0.75 * s, 0.17, 0.35 + 0.5 * (s > 0), ry=14 * s, rz=90 * s), -0.10, 0.10, -0.6, 0.55, 0, 0.12, 0.3)
        return o
    return f


# --- Murée de briques : 6 × 4,18 m ----------------------------------------------------------------------------------------------------------
def briques(etat):
    trou = lambda u, y: math.hypot((u + 0.2) / (1.55 + 0.35 * bruit('mb', round(3 * y))), (y - 1.35) / 1.75)
    def f(d):
        o = Objet(f'briques-{etat}', d, 0.6)
        b = Rep(o, mat='brique', teinte='brut', mousse=0.4, ton=0.44)
        if etat == 'tombee':                                 # les bords du mur restent accrochés aux montants ; le milieu est par terre
            vide = lambda u, y: abs(u) < 2.55 + 0.35 * bruit('mv', round(5 * y)) and y < 3.75 + 0.3 * bruit('mw', round(4 * u))
        else:
            vide = (lambda u, y: trou(u, y) < 0.42) if etat == 'fendue' else (lambda u, y: False)
        b.place(0, 0, 0.17).mur(6, 4.125, 0.34, lambda u, y: 2 if vide(u, y) else 1, u0=-3, cu=0.25, dos=dict(ton=0.38))
        m = b.avec(mat='enduit', teinte='ciment', usure=0.8, ton=0.5)
        if etat != 'tombee':                                 # maçonné à la hâte : le mortier bave, des pierres et une poutre dans le lot
            for k in range(26):
                u, y = ALEA('mo', k, -2.8, 2.8), ALEA('mp', k, 0.2, 3.9)
                if not vide(u, y) and trou(u, y) > 0.7:
                    eclat(m.place(u, y, 0.18, rz=360 * bruit('mq', k)), 0.34, 0.10, 0.06, ('mr', k), 'enduit')
            for k, (x, y, l, h) in enumerate(((-2.30, 1.10, 0.62, 0.88), (-1.72, 1.24, 0.50, 0.70), (1.60, 1.05, 0.58, 0.80), (2.14, 1.30, 0.44, 0.62), (2.30, 0.62, 0.40, 0.54))):
                papier(b.place(0, 0, 0.208 + 0.003 * k), x, y, l, h, ('pb', k))
            for k in range(7):                                # l'enduit qu'on avait commencé à passer dessus
                platre(b.avec(mat='enduit', teinte='ciment', usure=0.75, ton=0.5).place(ALEA('mx', k, -2.5, 2.5), ALEA('my', k, 0.5, 3.6), 0.158 + 0.004 * k, rx=90), ('mx', k), 0.35 + 0.45 * bruit('ms', k))
            b.avec(**VIEUX).bloc(-2.95, 2.95, 2.62, 2.84, 0.10, 0.215, 0.015, 'fgdhb')
            for k in range(7):
                eclat(b.avec(mat='dalle', ton=0.42).place(-2.6 + 0.87 * k, 0.16, 0.20, ry=8 * (bruit('mg', k) - 0.5)), 0.95, 0.42, 0.24, ('mg', k), 'dalle')
            o.volume((0, 2.09, 0), (6, 4.18, 0.42))
        n = {'close': 0, 'fendue': 34, 'tombee': 120}[etat]
        for k in range(n):                                   # ce qui est tombé, en éventail du côté du coup
            q, a = bruit('ma', k) ** 0.7, math.pi * (bruit('mc', k) - 0.5) * 0.9
            x, z = (0.4 + (1.6 if etat == 'fendue' else 3.0) * q) * math.sin(a), 0.15 + (1.1 if etat == 'fendue' else 2.5) * q * math.cos(a)
            brique(b.place(x, 0.05 * (k % 3) * (1 - q), z, ry=360 * bruit('md', k), rx=ALEA('me', k, -14, 14), ton=0.34 + 0.3 * bruit('mf', k)), ('mb', k))
        if etat == 'fendue':                                 # des briques ressorties autour du trou, des fentes qui en partent
            for k in range(22):
                a = TAU * k / 22
                u, y = -0.2 + 1.0 * math.cos(a), 1.35 + 1.05 * math.sin(a)
                brique(b.place(u, max(0.1, y), 0.19 + 0.06 * bruit('mh', k), ry=ALEA('mi', k, -20, 20), rz=ALEA('mj', k, -16, 16)), ('mi', k))
            n = b.avec(mat='toile', teinte='charbon', usure=0.0, ton=0.0)
            for a, pts in enumerate((((0.6, 2.0), (1.2, 2.45), (1.5, 3.2), (2.2, 3.7)), ((-0.9, 2.1), (-1.4, 2.5), (-1.6, 3.3)), ((0.7, 0.9), (1.5, 0.7), (2.1, 0.2)), ((-1.0, 0.8), (-1.9, 0.75), (-2.5, 0.3)))):
                for (u, y), (v, w) in zip(pts, pts[1:]):
                    n.barre((u, y, 0.172), (v, w, 0.172), 0.012, 0.045)
        return o
    return f


# --- La claire-voie de bambou : 3 × 4,18 m --------------------------------------------------------------------------------------------------
def bambous(etat):
    def f(d):
        o = Objet(f'bambous-{etat}', d, 0.55)
        c = Rep(o, mat='ecorce', teinte='bambou', usure=0.55, mousse=0.35, ton=0.36)
        t = Rep(o, mat='vannerie', teinte='pourri', usure=0.7, mousse=0.4, ton=0.30)
        corde = c.avec(teinte='pourri', ton=0.34)
        if etat != 'tombee':
            for k in range(12):                              # les perches debout, serrées
                x, p = -1.38 + 0.25 * k, 0.05 * (bruit('ba', k) - 0.5)
                if etat == 'fendue' and k in (4, 5, 7):      # déliées, elles ont glissé
                    if k != 5:
                        canne(c.avec(ton=0.42), (x, 0.05, 0.12), (x + (0.75 if k == 7 else -0.6), 3.3, 0.42), 0.045, 6)
                    continue
                canne(c.avec(ton=0.28 + 0.2 * bruit('bt', k)), (x, 0, 0.04 * (-1) ** k), (x + p, 4.15, 0.04 * (-1) ** k), 0.048, 5, 1.3)
            for j, y in enumerate((0.45, 1.6, 2.75, 3.85)):
                fin = etat == 'fendue' and j == 1
                canne(c, (-1.5, y, 0.13), (0.1 if fin else 1.5, y + (0.35 if fin else 0.0), 0.13 + 0.25 * fin), 0.04, 5, 1.2)
                for k in range(0, 12, 2):
                    if not (etat == 'fendue' and 3 < k < 8):
                        x = -1.38 + 0.25 * k
                        corde.tube([(x - 0.06, y - 0.05, 0.17), (x + 0.06, y + 0.05, 0.18), (x + 0.05, y + 0.05, -0.07), (x - 0.06, y - 0.05, -0.07), (x - 0.06, y - 0.05, 0.17)], 0.012, 4)
            for a, e, y0, y1 in ((-1.48, -0.1, 0.05, 2.1), (-0.05, 1.48, 0.0, 2.05), (-1.45, 0.0, 2.0, 4.1), (-0.05, 1.45, 1.95, 4.1)):      # les nattes qui bouchent la vue
                if etat == 'fendue' and y1 < 2.2 and a > -0.1:
                    continue
                for sens in (1, -1):
                    t.nappe(lambda s, v, a=a, e=e, y0=y0, y1=y1, sens=sens: ((a + (e - a) * s) if sens > 0 else (e - (e - a) * s), y0 + (y1 - y0) * v, -0.10 + 0.02 * math.sin(9 * s + 5 * v) + 0.003 * sens), 8, 6, e - a, y1 - y0)
            if etat == 'fendue':
                corde.tube([(-0.4, 1.7, 0.16), (-0.35, 1.2, 0.24), (-0.42, 0.7, 0.22), (-0.3, 0.45, 0.28)], 0.013, 4, bouts=True)
            o.volume((0, 2.09, 0), (3, 4.18, 0.42))
        else:                                                # un fagot de perches au pied du mur, les nattes et les cordes par terre
            for k in range(11):
                z, y = 0.10 + 0.105 * (k % 6), 0.05 + 0.085 * (k // 6)
                canne(c.avec(ton=0.28 + 0.2 * bruit('bt', k)), (-1.45 + 0.2 * bruit('bu', k), y, z), (1.45 - 0.3 * bruit('bv', k), y + 0.02, z + 0.12 * (bruit('bw', k) - 0.5)), 0.045, 6)
            t.nappe(lambda s, v: (-1.3 + 1.5 * s, 0.02 + 0.03 * abs(math.sin(5 * s + 3 * v)), 1.9 - 1.1 * v), 7, 5, 1.5, 1.1)
            corde.tube([(0.4 + 0.35 * math.cos(1.3 * i), 0.02, 1.3 + 0.28 * math.sin(1.7 * i)) for i in range(12)], 0.013, 4, bouts=True)
        return o
    return f


# --- La rue bouchée : 3,5 × 2,8 × 1,6 m de vase séchée et de meubles ------------------------------------------------------------------------
def rue(etat):
    def f(d):
        o = Objet(f'rue-{etat}', d, 0.6)
        v = Rep(o, mat='vase', mousse=0.4, ton=0.42)
        b = Rep(o, **VIEUX)
        if etat == 'tombee':
            for x, l, z in ((-1.15, 1.5, 0.35), (0.9, 1.9, 0.9), (0.1, 1.3, -0.7)):
                tas(v.place(x, -0.01, z), l, l * 0.8, 0.16, ('rt', x), 12, 4)
            semer(b, 12, 'rp', 3.0, 2.0, lambda q, k: q.boite(-0.2 - 0.45 * bruit('rl', k), 0.2 + 0.45 * bruit('rl', k), 0.02, 0.055, -0.08, 0.08, 'frgdh'), 0.04)
            for k in range(26):
                x, z, t = ALEA('rx', k, -1.6, 1.6), ALEA('rz', k, -0.9, 2.0), 0.08 + 0.14 * bruit('rs', k)
                eclat(v.place(x, t * 0.3, z, ry=360 * bruit('ry', k)), 1.6 * t, 0.7 * t, t, ('re', k), 'vase')
            roue_bois(b.place(-1.0, 0.08, 1.3, rx=88), 0.55, 0.06, 8, 'rr', 1.0)
            return o
        fendue = etat == 'fendue'
        def mur(s, w):                                       # la masse : pleine, le dessus bosselé, les flancs qui bombent
            # fendue, près de la moitié de la nappe descend dans la crevasse : la matière ne s'y étire pas
            u = -1.75 + (3.5 * s if not fendue else 1.45 * s / 0.33 if s < 0.33 else 1.45 + 1.1 * (s - 0.33) / 0.45 if s < 0.78 else 2.55 + 0.95 * (s - 0.78) / 0.22)
            def pt(k):
                h = 2.25 + 0.45 * onde(u * 0.9 + 3, 0, 81)
                y = min(1, 2 * min(k, 1 - k) / 0.8) * h if k not in (0, 1) else 0
                y = h if 0.4 <= k <= 0.6 else y
                e = 0.80 - 0.32 * (y / 2.7) ** 1.6 + 0.12 * onde(u * 1.6, y * 1.6 + (9 if k > 0.5 else 0), 82) - 0.06
                z = e * (1 - (max(0, min(1, (k - 0.4) / 0.2))) * 2)
                if fendue:                                   # une crevasse de haut en bas, un ventre qui pousse dehors
                    c = 0.25 + 0.14 * math.sin(2.2 * y)
                    trou = math.exp(-((u - c) / 0.20) ** 2)
                    z += (0.26 * math.exp(-((u - c - 0.8) / 0.5) ** 2) - 0.62 * trou) * (k < 0.5) * (y > 0.02)
                    y *= 1 - 0.42 * trou
                return u, y, z
            return pt(1 - w)
        n = 34 if fendue else 14
        peau(v, [[mur(i / n, 1 - j / 20) for j in range(21)] for i in range(n + 1)])      # dépliée sur ses longueurs vraies
        for s in (-1, 1):                                    # les bouts, que cache le mur d'à côté
            q = [mur((s + 1) / 2, k / 20) for k in range(21)]
            for k in range(10):
                m = [q[k], q[k + 1], q[19 - k], q[20 - k]]
                v.poly(m if s > 0 else m[::-1])
        # ce que l'eau y a pris : une porte, une table les pieds en l'air, des caisses, une roue, des perches ; tout est scellé dedans
        for z in (1, -1):
            r = b.place(0, 0, 0, ry=0 if z > 0 else 180)
            # l'envers est rangé autrement : le jeu retourne un morceau sur deux, et deux voisins ne se ressemblent pas
            porte_, caisse_, table_, roue_, sac_ = (-1.05, 0.95, 0.55, -0.25, -0.95) if z > 0 else (0.35, -1.15, -0.75, 1.30, 0.80)
            for k in range(5):
                debout(r.place(porte_, 0.95, 0.80, rx=-13, rz=11 if z > 0 else -84, ton=0.24 + 0.12 * bruit('rd', k)), -0.45 + 0.18 * k, -0.28 + 0.18 * k, -0.85, 1.0, 0, 0.04)
            r.place(porte_, 0.95, 0.83, rx=-13, rz=11 if z > 0 else -84).boite(-0.45, 0.45, 0.45, 0.57, 0, 0.04, 'fgdhb')
            caisse(r.place(caisse_, 0.35, 0.72, ry=24 * z, rz=-14, ton=0.34), 0.75, 0.55, 0.5, 0.9, ('rc', z), False)
            q = r.place(table_, 1.62 + 0.15 * (z < 0), 0.66, rx=62, ry=-12 * z, rz=8, ton=0.30)
            q.bloc(-0.55, 0.55, 0, 0.05, -0.38, 0.38, 0.01)
            for x in (-0.46, 0.46):
                for w in (-0.30, 0.30):
                    q.boite(x - 0.03, x + 0.03, 0.05, 0.62, w - 0.03, w + 0.03, 'frgdh', long='y')
            roue_bois(r.place(roue_, 0.62 + 0.55 * (z < 0), 0.84 - 0.08 * (z < 0), rx=-14, rz=20), 0.52, 0.06, 8, ('rw', z), 0.6)
            for k in range(6):
                x = ALEA(('rq', z), k, -1.6, 1.6)
                latte(r.avec(ton=0.24 + 0.2 * bruit('rn', k)), (x, 0.3 + 1.7 * bruit('rh', k, z), 0.52), (x + ALEA(('ri', z), k, -0.8, 0.8), 1.4 + 1.3 * bruit('rj', k, z), 0.98), 0.14, 0.035)
            coussin(r.avec(mat='toile', teinte='pourri', ton=0.30).place(sac_, 1.98, 0.52, ry=14), 0.75, 0.24, 0.42, ('rk', z), 0.3)
        if fendue:
            for k in range(16):
                eclat(v.place(ALEA('rx', k, -0.7, 1.3), 0.08, 0.85 + 0.6 * bruit('rz', k), ry=360 * bruit('ry', k)), 0.36, 0.20, 0.26, ('re', k), 'vase')
        o.volume((0, 1.4, 0), (3.5, 2.8, 1.6))
        return o
    return f


# --- La ligne des soldats : 4 × 2,8 × 1,6 m de sacs, et leur fil ----------------------------------------------------------------------------
def ligne(etat):
    def f(d):
        o = Objet(f'ligne-{etat}', d, 0.55)
        t = Rep(o, mat='toile', teinte='pourri', usure=0.35, mousse=0.45, ton=0.36)
        sable = Rep(o, mat='enduit', teinte='ocre', usure=0.3, mousse=0.45, ton=0.22)
        fil = Rep(o, mat='rouille', ton=0.36)
        def ronce(y, z, r0, cle):                            # un rouleau de fil : des boucles couchées l'une sur l'autre
            pts = [(-1.95 + 3.9 * i / 90, y + r0 * math.sin(TAU * i / 9), z + r0 * math.cos(TAU * i / 9)) for i in range(91)]
            fil.tube(pts, 0.007, 3)
            for i in range(0, 90, 2):
                p, w = V(pts[i]), V((0.035, 0.03 * math.sin(i), 0.03 * math.cos(i)))
                fil.poly([p - w, p + w * 0.2 + V((0, 0.007, 0)), p + w]); fil.poly([p + w, p + w * 0.2 - V((0, 0.007, 0)), p - w])
        if etat == 'tombee':                                 # une mine a sauté : sacs éventrés, sable répandu, la trace noire
            Rep(o, mat='vase', teinte='charbon', usure=0.0, mousse=0.0, ton=0.06).nappe(lambda s, v: ((1 - v) * (1.05 + 0.35 * bruit('ln', round(16 * s) % 16)) * math.cos(TAU * s), 0.012 - 0.006 * v, -(1 - v) * (1.05 + 0.35 * bruit('ln', round(16 * s) % 16)) * math.sin(TAU * s)), 16, 2, 8.4, 1.5)
            for x, z, l in ((-1.4, 0.3, 1.2), (1.45, 0.1, 1.1), (0.7, 1.35, 1.3), (-0.6, 1.5, 1.0)):
                tas(sable.place(x, -0.01, z), l, l * 0.8, 0.15, ('ls', x), 12, 3)
            for k in range(11):
                a = TAU * k / 11
                chiffon(t.place((1.25 + 0.5 * bruit('lr', k)) * math.cos(a), 0.01, 0.45 + (0.9 + 0.5 * bruit('lq', k)) * math.sin(a), ry=360 * bruit('ly', k), ton=0.24 + 0.2 * bruit('lt', k)), 0.55, 0.36, 0.09, ('lc', k), 4)
            fil.tube([(-1.8 + 0.3 * i, 0.03 + 0.10 * abs(math.sin(1.9 * i)), 1.9 + 0.25 * math.sin(2.3 * i)) for i in range(12)], 0.007, 3)
            return o
        fendue = etat == 'fendue'
        for j in range(14):
            for k in range(7):
                x = -1.72 + 0.572 * k + 0.286 * (j % 2)
                if x > 1.9 or fendue and j > 9 and abs(x - 0.3) < 0.55:
                    continue
                for z in (-0.42, 0.42) if j < 13 else (0.0,):
                    n = lambda c: bruit('li', j, k, z, c)
                    y, p = 0.195 * j, 0.10 * math.exp(-((x - 0.3) / 0.6) ** 2) * (z > 0) * min(1, j / 5) * fendue
                    coussin(t.place(x, y, z * (1 - 0.018 * j) + p + 0.05 * (n('z') - 0.5), ry=10 * (n('a') - 0.5), rz=5 * (n('r') - 0.5), ton=0.28 + 0.20 * n('t'), teinte=('pourri', 'kaki', 'pourri')[int(3 * n('c'))]), 0.64, 0.235, 0.80, (j, k, z), 0.45 * fendue * (n('v') > 0.75), 7, 3)
        if fendue:
            tas(sable.place(0.35, -0.01, 0.95), 2.1, 1.3, 0.34, 'lf', 18, 6)
        ronce(2.86, 0.0, 0.20, 'a')
        o.volume((0, 1.4, 0), (4, 2.8, 1.6))
        return o
    return f


# --- Le petit trou bouché : 1 × 1 m ---------------------------------------------------------------------------------------------------------
def bouchon(etat):
    def f(d):
        o = Objet(f'bouchon-{etat}', d, 0.6)
        b, v = Rep(o, mat='brique', mousse=0.4), Rep(o, **VIEUX)
        if etat == 'tombee':
            for k in range(22):
                brique(b.place(ALEA('bx', k, -0.48, 0.48), 0.05 * (k % 2) * (k < 9), ALEA('bz', k, -0.1, 0.95), ry=360 * bruit('by', k), ton=0.32 + 0.3 * bruit('bt', k)), ('bo', k))
            return o
        haut = 0.62 if etat == 'fendue' else 1.0
        terre = Rep(o, mat='vase', mousse=0.3, ton=0.34)     # la terre où les briques sont prises ; elles en sortent de deux centimètres
        terre.boite(-0.5, 0.5, 0, haut, -0.165, 0.165, 'frh')
        if etat == 'fendue':
            for x0, x1 in ((-0.5, -0.27), (0.31, 0.5)):
                terre.boite(x0, x1, haut, 1.0, -0.165, 0.165, 'frgd')
        for z in (0.13, -0.13):
            for j in range(12):
                for k in range(4):
                    x = -0.375 + 0.25 * k + 0.05 * (j % 2 - 0.5)
                    if etat == 'fendue' and 0.083 * j + 0.05 > haut and k in (1, 2):
                        continue
                    b.place(x, 0.083 * j + 0.008, z * (1 + 0.12 * (bruit('bs', j, k, z) - 0.5)), ry=4 * (bruit('ba', j, k, z) - 0.5), ton=0.32 + 0.24 * bruit('bc', j, k, z)).boite(-0.115, 0.115, 0, 0.066, -0.055, 0.055, 'fgdhb' if z > 0 else 'rgdhb')
        for s in (-1, 1):
            latte(v, (-0.52, 0.30, 0.22 * s), (0.50, 0.42 if etat == 'close' else 0.12, 0.22 * s), 0.16, 0.035)
            if etat == 'close':
                latte(v.avec(ton=0.24), (-0.50, 0.80, 0.215 * s), (0.52, 0.70, 0.215 * s), 0.16, 0.035)
        o.volume((0, 0.5, 0), (1, 1, 0.42))
        return o
    return f


SORTES = {'porte': porte, 'briques': briques, 'bambous': bambous, 'rue': rue, 'ligne': ligne, 'bouchon': bouchon}
FERMETURES = {**{f'{s}-{e}': f(e) for s, f in SORTES.items() for e in ('close', 'fendue', 'tombee')}, 'porte-barree': porte('barree')}


# --- Ce que le joueur refait, prend et frappe -----------------------------------------------------------------------------------------------
def travee(d):
    """Deux mètres du passage refait, larges de 2,4 : du bois tiré des décombres, cloué sur deux perches, lié de corde. Le dessus est à y = 0."""
    o = Objet('travee', 0, NEUF)
    b = Rep(o, mat='bois', teinte='sciage', mousse=0.0, ton=0.36)
    for k in range(9):
        z = -1 + 2 / 9 * (k + 0.5)
        b.place(0.03 * (bruit('tv', k) - 0.5), -0.05, z, ry=2.4 * (bruit('tw', k) - 0.5), ton=0.28 + 0.26 * bruit('tx', k), teinte=('sciage', 'neuf', 'brun')[int(3 * bruit('ty', k))]).boite(-1.2, 1.2, 0, 0.045, -0.104, 0.104, 'frgdhb')
    for x in (-0.95, 0.95):
        b.avec(ton=0.28).boite(x - 0.07, x + 0.07, -0.20, -0.05, -1, 1, 'gdbfr', long='w')
        for z in (-0.6, 0.6):
            Rep(o, mat='ecorce', teinte='corde', usure=0.2, mousse=0.0).tube([(x - 0.09, -0.21, z), (x + 0.09, -0.21, z), (x + 0.09, 0.004, z), (x - 0.09, 0.004, z), (x - 0.09, -0.21, z)], 0.012, 4)
    o.volume((0, -0.1, 0), (2.4, 0.2, 2))
    return o


CLOCHE = 1.98                                                # où pend la cloche : src/objets/mobiles.ts, SUSPENSION_CLOCHE


def cloche_potence(d):
    """La cloche d'alarme du poste : deux poteaux de l'armée et leur traverse, 0,8 × 2,3 × 0,4 m."""
    o = Objet('cloche-potence', d, 0.45)
    b = Rep(o, mat='bois', teinte='kaki', usure=0.45, mousse=0.2, ton=0.40)
    for s in (-1, 1):
        b.boite(0.34 * s - 0.05, 0.34 * s + 0.05, 0, 2.18, -0.05, 0.05, 'frgdh', long='y')
        for e in (-1, 1):
            latte(b.avec(ton=0.34), (0.34 * s, 0.03, 0.19 * e), (0.34 * s, 0.62, 0.05 * e), 0.07, 0.035)
        for k in range(3):
            coussin(b.avec(mat='toile', teinte='pourri', ton=0.34).place(0.34 * s, 0.11 * k, 0.0, ry=90 + 12 * (bruit('cl', s, k) - 0.5)), 0.40, 0.13, 0.22, ('cl', s, k), 0.2, 7, 3)
    b.avec(ton=0.34).bloc(-0.40, 0.40, 2.12, 2.26, -0.06, 0.06, 0.012)
    fer_de(b, ton=0.32).tube([(-0.05, 2.12, 0), (-0.045, CLOCHE - 0.01, 0), (0.045, CLOCHE - 0.01, 0), (0.05, 2.12, 0)], 0.011, 5)
    o.volume((0, 1.15, 0), (0.8, 2.3, 0.4))
    return o


def cloche_bronze(d):
    """La cloche, autour de son anneau : 42 cm de bronze, son cercle orange là où l'on frappe."""
    o = Objet('cloche-bronze', d, 0.3)
    g = Rep(o, mat='acier', teinte='laiton', mousse=0.0, usure=0.5, ton=0.34)
    g.place(0, -0.46, 0).tour([(0.215, 0.0), (0.205, 0.05), (0.165, 0.16), (0.145, 0.30), (0.105, 0.385), (0.03, 0.41), (0.03, 0.45), (0, 0.46)], 26)
    g.avec(ton=0.10).place(0, -0.46, 0).tour([(0, 0.35), (0.09, 0.33), (0.13, 0.28), (0.15, 0.15), (0.19, 0.04), (0.215, 0.0)], 26)
    g.avec(**{**ORANGE, 'usure': 0.04}).place(0, -0.46, 0).tour([(0.1985, 0.075), (0.1965, 0.085), (0.1830, 0.125), (0.1760, 0.133)], 26)
    f = fer_de(g, ton=0.3)
    f.tube([(0, -0.12, 0), (0.01, -0.46, 0.01)], 0.010, 5)
    f.place(0.01, -0.50, 0.01).tour([(0, 0), (0.03, 0.01), (0.036, 0.035), (0.02, 0.06), (0, 0.065)], 10)
    return o


def planches(d):
    """Une réserve de planches : 1 × 0,55 × 0,7 m de bois sec empilé, deux sangles et le bout des planches orange, comme le fagot qu'elle remplace."""
    o = Objet('materiau-planches', d, 0.2)
    b = Rep(o, mat='bois', usure=0.35, mousse=0.0)
    for x in (-0.30, 0.30):
        b.avec(teinte='brun', ton=0.3).bloc(x - 0.06, x + 0.06, 0, 0.06, -0.34, 0.34, 0.008)
    for j in range(6):
        for k in range(4):
            q, dx = b.avec(teinte=('neuf', 'brun', 'sciage')[(j + 2 * k) % 3], ton=0.40 + 0.2 * bruit('mp', j, k)), 0.05 * (bruit('mq', j, k) - 0.5)
            z = -0.258 + 0.172 * k
            q.boite(-0.47 + dx, 0.47 + dx, 0.06 + 0.068 * j, 0.122 + 0.068 * j, z - 0.081, z + 0.081, 'frh')
            for s in (-1, 1):
                b.avec(**ORANGE).boite(*sorted((s * 0.43 + dx, s * 0.472 + dx)), 0.059 + 0.068 * j, 0.123 + 0.068 * j, z - 0.0825, z + 0.0825, 'frgdh')
    for x in (-0.2, 0.2):
        Rep(o, mat='toile', **ORANGE).tube([(x, 0.03, -0.352), (x, 0.475, -0.352), (x, 0.480, 0.352), (x, 0.03, 0.352)], 0.014, 5)
    return o


def etui(d):
    """Un carré de toile orange où l'on a posé une arme, 44 × 32 cm : ce qui se prend."""
    o = Objet('etui', 0, NEUF)
    t = Rep(o, mat='toile', **ORANGE)
    t.nappe(lambda s, v: (-0.22 + 0.44 * s, 0.006 + 0.010 * abs(math.sin(5 * s + 3 * v)) * (0 < s < 1 and 0 < v < 1), 0.16 - 0.32 * v), 7, 5, 0.44, 0.32)
    return o


AUTRES = {'etui': etui, 'travee': travee, 'cloche-potence': cloche_potence, 'cloche-bronze': cloche_bronze, 'materiau-planches': planches}


# --- Le décor fixe --------------------------------------------------------------------------------------------------------------------------
# Les éboulements du plan (`EBOULEMENTS`, src/partie/xiguan.ts) : (long, haut, profond), le long côté sur x.
EBOULEMENTS = {'nord-ouest': (13, 2.8, 2), 'ouest': (10, 2.8, 2), 'cour': (4, 2.8, 1.6)}


# Les bouts qu'on voit d'une rue : là, le tas retombe en pente ; ailleurs un mur le borne, et une face droite le ferme.
OUVERTS = {('cour', 1)}


def eboulement(cle):
    """Une façade entière couchée dans la rue : un dos de gravats plus haut qu'un homme, ses grands pans d'enduit encore d'une pièce, ses poutres, ses tuiles."""
    L, H, P = EBOULEMENTS[cle]
    def f(d):
        o = Objet('eboulement-' + cle, d, 0.6)
        b = Rep(o, mat='brique', mousse=0.5, ton=0.42)
        # le profil, d'un pied à l'autre : le talus déborde un peu de ce qui arrête, les flancs montent raide, le dos est bosselé
        profil = [(-P / 2 - 0.80, 0.0), (-P / 2 - 0.42, 0.42), (-P / 2 - 0.12, 0.45 * H), (-P / 2 + 0.16, 0.84 * H), (-0.18 * P, H), (0.18 * P, H), (P / 2 - 0.16, 0.84 * H), (P / 2 + 0.12, 0.45 * H), (P / 2 + 0.42, 0.42), (P / 2 + 0.80, 0.0)]
        def pt(u, k):                                        # k de 0 à 1, du pied nord au pied sud
            q = min(8.999, max(0, k) * 9)
            i, e = int(q), q - int(q)
            (z0, y0), (z1, y1) = profil[i], profil[i + 1]
            g = math.sin(math.pi * min(1, max(0, k)))
            return V((u, (y0 + (y1 - y0) * e) * (0.94 + 0.16 * onde(u * 0.7 + 3, 5 * k, cle)) + 0.02 * g, z0 + (z1 - z0) * e + 0.45 * g * (onde(u * 1.1 + 9, 6 * k, (cle, 2)) - 0.5)))
        nu, nv = round(L * 2.2), 18
        fond = b.avec(mat='vase', mousse=0.6, ton=0.34)
        peau(fond, [[pt(-L / 2 + L * i / nu, 1 - j / nv) for j in range(nv + 1)] for i in range(nu + 1)])
        def bout(sens, m, k):                                # m de 0, le bord du tas, à 1, le sol
            q, pente = pt(sens * L / 2, k), 1.1 if (cle, sens) in OUVERTS else 0.0
            return V((q.x + sens * pente * m * math.sin(math.pi * k) ** 0.5, q.y * (1 - m), q.z * (1 - 0.35 * m * (pente > 0))))
        for sens in (-1, 1):
            peau(fond, [[bout(sens, i / 5 if sens > 0 else 1 - i / 5, 1 - j / nv) for j in range(nv + 1)] for i in range(6)])
            for k in range(26 if (cle, sens) in OUVERTS else 0):
                q = bout(sens, bruit(cle, 'om', k), 0.12 + 0.76 * bruit(cle, 'ok', k))
                t = 0.20 + 0.34 * bruit(cle, 'os', k) ** 2
                eclat(b.place(q.x, max(0.05, q.y), q.z, ry=360 * bruit(cle, 'oy', k), rz=ALEA((cle, 'oi'), k, -30, 30), ton=0.28 + 0.3 * bruit(cle, 'ot', k)), 1.4 * t, 0.8 * t, t, (cle, 'o', k), 'brique', 'h' if k % 5 == 0 else None)
        def pose(u, k, enfonce=0.0, **q):                    # un repère posé sur le tas, y vers le dehors
            o0, du, dk = pt(u, k), pt(u + 0.05, k) - pt(u - 0.05, k), pt(u, k + 0.02) - pt(u, k - 0.02)
            x = du.normalized()
            n = dk.cross(x).normalized()
            M = Matrix((x, n, x.cross(n))).transposed().to_4x4()
            M.translation = o0 - n * enfonce
            r = b.avec(**q)
            r.M = b.M @ M
            return r
        n = round(L * 0.9)
        for k in range(n):                                   # les pans de façade, enduit dehors, glissés sur les flancs à toutes les hauteurs
            u = -L / 2 + L * (k + 0.5) / n
            for c in (0, 1):
                w = (0.16 + 0.24 * bruit(cle, 'pw', k, c)) if c == 0 else (0.60 + 0.24 * bruit(cle, 'pw', k, c))
                if bruit(cle, 'pq', k, c) < 0.8:
                    pan(pose(u + 0.6 * (bruit(cle, 'pu', k, c) - 0.5), w, 0.03, ton=0.36 + 0.14 * bruit(cle, 'pt', k, c)).place(0, 0, 0, ry=360 * bruit(cle, 'py', k, c), rx=ALEA((cle, 'pi'), (k, c), -12, 12), rz=ALEA((cle, 'pj'), (k, c), -12, 12)), 0.9 + 1.0 * bruit(cle, 'pl', k, c), 0.7 + 0.7 * bruit(cle, 'pm', k, c), (cle, k, c), 0.16)
        for k in range(round(L * 34)):                       # les moellons et les briques, partout, plus gros en bas
            u, w = ALEA((cle, 'bu'), k, -L / 2 + 0.12, L / 2 - 0.12), bruit(cle, 'bw', k)
            q = pose(u, w, 0.02, ton=0.28 + 0.34 * bruit(cle, 'bt', k))
            if k % 5 < 2:
                t = 0.26 + 0.42 * bruit(cle, 'bs', k) ** 2
                eclat(q.place(0, t * 0.12, 0, ry=360 * bruit(cle, 'by', k), rz=ALEA((cle, 'bi'), k, -30, 30), rx=ALEA((cle, 'bj'), k, -20, 20)), 1.4 * t, 0.8 * t, t, (cle, k), 'brique', 'h' if k % 15 < 5 else None)
            elif k % 5 == 2:
                tuile(q.avec(mat='tuile').place(0, 0.03, 0, ry=360 * bruit(cle, 'by', k), rz=ALEA((cle, 'bi'), k, -20, 20)), (cle, k))
            else:
                brique(q.place(0, 0, 0, ry=360 * bruit(cle, 'by', k), rx=ALEA((cle, 'bj'), k, -30, 30), rz=ALEA((cle, 'bi'), k, -30, 30)), (cle, k))
        v = b.avec(mat='bois', teinte='brun', usure=0.65, ton=0.32)
        for k in range(round(L * 0.7)):                      # les poutres du plancher, qui sortent du tas
            u, s = ALEA((cle, 'vu'), k, -L / 2 + 1.1, L / 2 - 1.1), 1 if bruit(cle, 'vs', k) < 0.5 else -1
            y, l = 0.5 * H + 0.4 * H * bruit(cle, 'vy', k), 0.8 + 0.7 * bruit(cle, 'vl', k)
            latte(v.avec(ton=0.24 + 0.2 * bruit(cle, 'vt', k)), (u, y - 0.5, 0.15 * s), (u + ALEA((cle, 'vx'), k, -0.9, 0.9), y + 0.35, (P / 2 + 0.25 + 0.45 * l) * s), 0.20, 0.13)
        fen = v.place(0.18 * L, 0.55 * H, P / 2 + 0.34, rx=-22, rz=17, teinte='laque', ton=0.36)      # une fenêtre, son cadre et deux croisillons
        for a, c in (((-0.5, -0.65, 0), (-0.5, 0.65, 0)), ((0.5, -0.65, 0), (0.5, 0.65, 0)), ((-0.5, 0.65, 0), (0.5, 0.65, 0)), ((-0.5, -0.65, 0), (0.5, -0.65, 0)), ((0, -0.65, 0), (0, 0.65, 0)), ((-0.5, 0.05, 0), (0.5, 0.05, 0))):
            fen.barre(a, c, 0.07)
        return o
    return f


def muraille(nom, H):
    """Quatre mètres du mur que l'armée a monté en travers des rues : des briques prises aux façades, un enduit qui s'en va, un chaperon, du fil au-dessus. Le même des deux côtés."""
    def f(d):
        o = Objet(nom, d, 0.55)
        b = Rep(o, mat='brique', teinte='brut', mousse=0.4, ton=0.42)
        b.place(-2, 0, 0.17).mur(4, H - 0.12, 0.34, lambda u, y: 2 if y > H - 0.5 and bruit(nom, 'h', round(3 * u)) < 0.16 else 1, cu=0.25, dos=dict(ton=0.40))
        for z in (1, -1):
            r = b.place(0, 0, 0, ry=0 if z > 0 else 180)
            for x in (-1.95, 0.05):                          # des contreforts
                r.avec(ton=0.36).bloc(x, x + 0.34, 0, H - 0.35, 0.16, 0.25, 0.02, 'fgdh')
            for k in range(9):
                platre(r.avec(mat='enduit', teinte=('ciment', 'ivoire')[k % 3 == 0], usure=0.7, ton=0.5).place(ALEA((nom, z, 'x'), k, -1.5, 1.8), ALEA((nom, z, 'y'), k, 0.4, H - 0.6), 0.152 + 0.004 * k, rx=90), (nom, z, k), 0.3 + 0.5 * bruit(nom, z, 's', k))
            for k in range(2 + int(3 * bruit(nom, z, 'n'))):
                papier(r.place(0, 0, 0.212), -1.25 + 0.62 * k + 0.75 * (k > 1), 1.0 + 0.35 * bruit(nom, z, 'p', k), 0.46 + 0.16 * bruit(nom, z, 'l', k), 0.66 + 0.2 * bruit(nom, z, 'g', k), (nom, z, 'a', k))
        b.avec(mat='beton', ton=0.46).bloc(-2, 2, H - 0.12, H, -0.23, 0.23, 0.02, 'frhb')
        if H < 4:
            fil = Rep(o, mat='rouille', ton=0.36)
            for x in (-1.4, 0.6):
                fil.tube([(x, H, 0), (x, H + 0.42, 0)], 0.018, 5)
            for y in (0.16, 0.34):
                fil.tube([(-2 + 0.5 * k, H + y - 0.03 * (k % 2), 0.02 * (-1) ** k) for k in range(9)], 0.007, 3)
                for k in range(16):
                    p, w = V((-1.9 + 0.25 * k, H + y - 0.015, 0)), V((0.03, 0.032 * (-1) ** k, 0.02))
                    fil.poly([p - w, p + V((0, 0.007, 0)), p + w]); fil.poly([p + w, p - V((0, 0.007, 0)), p - w])
        return o
    return f


def moignon(nom, L, P, bois=False):
    """Ce qui reste d'un pont de ce côté : P mètres au-dessus du vide, large de L, rompu vers +z. Le dessus est à y = 0."""
    def f(d):
        o = Objet(nom, d, 0.65)
        bord = lambda s: P - 0.02 - 0.22 * min(P, 0.9) * onde(s * L * 1.7 + 2, 0, nom)
        if bois:
            b = Rep(o, mat='bois', teinte='pourri', usure=0.6, ton=0.44)
            for k in range(2):
                x = -L / 2 + L / 2 * k
                b.boite(x + 0.005, x + L / 2 - 0.005, -0.10, 0.0, 0, 0.62 * P, 'gdhbr', long='w')
                for q in range(4):                           # le madrier a filé en échardes
                    a, c = x + L / 8 * q, x + L / 8 * (q + 1)
                    m = P * (0.72 + 0.27 * bruit(nom, k, q))
                    b.poly([(a, 0, 0.62 * P), (c, 0, 0.62 * P), ((a + c) / 2, -0.03, m)][::-1]); b.poly([(c, -0.10, 0.62 * P), (a, -0.10, 0.62 * P), ((a + c) / 2, -0.03, m)][::-1])
                    b.poly([(a, -0.10, 0.62 * P), (a, 0, 0.62 * P), ((a + c) / 2, -0.03, m)][::-1]); b.poly([(c, 0, 0.62 * P), (c, -0.10, 0.62 * P), ((a + c) / 2, -0.03, m)][::-1])
            return o
        b = Rep(o, mat='beton', mousse=0.6)
        n = round(L * 5)
        S = [(-L / 2 + L * k / n, bord(k / n)) for k in range(n + 1)]
        for (x, p), (y, q) in zip(S, S[1:]):
            b.avec(mat='vase', mousse=0.7).poly([(x, 0, p), (y, 0, q), (y, 0, 0), (x, 0, 0)])
            b.poly([(x, -0.32, 0), (y, -0.32, 0), (y, -0.32, q - 0.03), (x, -0.32, p - 0.03)])
            b.avec(ton=0.58, mousse=0.2).poly([(x, -0.32, p - 0.03), (y, -0.32, q - 0.03), (y, 0, q), (x, 0, p)])
        b.poly([(-L / 2, -0.32, 0), (-L / 2, -0.32, S[0][1] - 0.03), (-L / 2, 0, S[0][1]), (-L / 2, 0, 0)]); b.poly([(L / 2, -0.32, S[-1][1] - 0.03), (L / 2, -0.32, 0), (L / 2, 0, 0), (L / 2, 0, S[-1][1])])
        fer = b.avec(mat='rouille', ton=0.36)
        for k in range(1, n, 3):                             # les fers, tordus vers le bas
            x, p = S[k]
            l = 0.25 + 0.45 * bruit(nom, 'f', k)
            dx = 0.10 * (bruit(nom, 'g', k) - 0.5)
            fer.tube([(x + dx * t * t, -0.16 - 0.04 * t - 0.7 * l * t ** 3, p - 0.1 + (0.1 + 0.75 * l) * math.sin(1.45 * t)) for t in (j / 7 for j in range(8))], 0.011, 4, bouts=True)
        return o
    return f


def soldat(d):
    """Le soldat de la halle, tombé sur le dos vers la porte qu'il venait de barrer, le casque roulé à côté, une main ouverte : le pistolet y est encore, et la boîte de ses chargeurs."""
    o = Objet('corps-soldat', d, 0.3)
    corps(o, ETENDU, 'bambou')
    casque(Rep(o, mat='tole', teinte='kaki', usure=0.15, mousse=0.0, ton=0.42).place(-0.42, 0.10, 0.98, rx=140, ry=30))
    t = Rep(o, mat='tole', teinte='kaki', usure=0.2, mousse=0.0, ton=0.46).place(0.62, 0, 0.55, ry=28)
    t.boite(-0.15, 0.15, 0, 0.012, -0.10, 0.10, 'h')
    for s in (-1, 1):
        t.boite(-0.15, 0.15, 0, 0.12, *sorted((0.10 * s, 0.09 * s)), 'frh'); t.boite(*sorted((0.15 * s, 0.14 * s)), 0, 0.12, -0.09, 0.09, 'gdh')
    for k in range(4):
        t.avec(mat='acier', teinte='acier', ton=0.4).place(-0.09 + 0.06 * k, 0.012, 0, rx=-8).boite(-0.012, 0.012, 0, 0.125, -0.02, 0.02, 'frgdh', long='y')
    return o


OBJETS = {**{'eboulement-' + c: eboulement(c) for c in EBOULEMENTS}, 'moignon-passerelle': moignon('moignon-passerelle', 6, 0.7), 'moignon-pont': moignon('moignon-pont', 6, 1.6),
          'moignon-planche': moignon('moignon-planche', 1.6, 0.6, True), 'corps-soldat': soldat, 'muraille': muraille('muraille', 3.2), 'muraille-haute': muraille('muraille-haute', 4.16)}
FICHES = [
    fiche('Éboulement', ['eboulement-' + c for c in EBOULEMENTS], 'les rues', 'pendant', 'supposé',
          "Le souffle venait de l'est : les façades se sont couchées dans la rue, étage par étage, avec leurs fenêtres. Personne n'avait de quoi les enlever. On ne passe plus, ni les vivants ni les autres."),
    fiche('Mur de l\'armée', ['muraille', 'muraille-haute'], 'la ruelle de la halle, la rue du canal', 'pendant', 'supposé',
          "Quand l'armée a fermé le quartier, elle a muré les rues qui menaient au canal, avec les briques des premières façades tombées. Des avis collés dessus disaient pourquoi ; on ne les lit plus."),
    fiche('Ponts tombés', ['moignon-passerelle', 'moignon-pont', 'moignon-planche'], "l'étage, au-dessus des rues", 'pendant, après', 'supposé',
          "Du pont de l'entrepôt, de celui de l'auberge et de la planche des logements, il reste un bout de chaque côté. Avec du bois et de quoi clouer, on repasse."),
    fiche('Soldat de la halle', ['corps-soldat'], 'la halle aux poissons', 'pendant', 'supposé',
          "Il a barré la porte derrière lui et il est resté du mauvais côté. Il avait encore son arme et ses chargeurs : il n'a pas tiré."),
]
fermeture = lambda nom, sorte, lieu, temps, pourquoi: fiche(nom, [f'{sorte}-{e}' for e in ('close', 'fendue', 'tombee')], lieu, temps, 'supposé', pourquoi)
def porte_barree(*a):
    f = fermeture(*a)
    return {**f, 'modeles': f['modeles'] + ['porte-barree']}


FICHES_MOBILES = [
    porte_barree('Porte barrée', 'porte', "la halle, l'entrepôt, le marché, le restaurant, l'auberge", 'après', "Barrée de l'intérieur par ceux qui s'y étaient enfermés, calée de sacs. Ils y sont toujours. Quand ils poussent tous ensemble, la barre finit par casser."),
    fermeture('Porte murée', 'briques', 'les ateliers', 'après', "Le premier hiver, on a muré les ateliers avec les briques des façades, à la hâte, un malade dedans. Lui n'a jamais cessé de frapper au même endroit."),
    fermeture('Claire-voie de bambou', 'bambous', 'les logements, la mezzanine', 'après', "Des perches et des nattes liées par les monteurs d'échafaudages, pour garder l'étage. Ils savent encore défaire leurs nœuds."),
    fermeture('Rue bouchée', 'rue', 'les rues', 'pendant, après', "La crue a poussé là tout ce qui flottait, puis la vase a séché dessus : des portes, des tables, des charrettes, prises en un seul bloc."),
    fermeture('Ligne des soldats', 'ligne', 'la rue du canal', 'pendant', "Le dernier barrage de l'armée : des sacs plus haut qu'un homme, du fil dessus, des mines devant. Une seule n'avait pas encore sauté."),
    fermeture('Trou bouché', 'bouchon', 'le bas des murs', 'après', "Un passage de contrebande qu'un sonneur a rebouché, une brique après l'autre, pour dormir."),
    fiche('Passage refait', ['travee'], "l'étage, au-dessus des rues", 'après', 'supposé', "Le bois des tas, cloué en travers de deux perches et lié de corde. Il ne tiendra pas dix ans ; il en faut quinze nuits."),
    fiche('Arme à prendre', ['etui'], 'la halle, le restaurant', 'après', 'supposé', "Un sonneur a trouvé les deux pistolets avant toi. Il ne savait pas tirer : il a glissé dessous un chiffon trempé de minium, pour le suivant."),
    fiche('Cloche du poste', ['cloche-potence', 'cloche-bronze'], 'le quai', 'pendant, après', 'supposé', "La cloche d'alarme des soldats, au bout de leurs sacs de sable. Elle appelait aux armes. Le cercle orange dit où frapper."),
    fiche('Réserve de planches', ['materiau-planches'], 'les ateliers, le marché, les logements', 'après', 'supposé', "Un sonneur avait mis du bois sec de côté, cerclé, les bouts peints en orange pour le retrouver. De quoi refaire un pont."),
]
