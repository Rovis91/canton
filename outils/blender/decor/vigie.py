# La vigie, la tourelle du sonneur (docs/EPOQUE.md, « L'atome » ; #86) : une charpente et une sphère de bambou faites en face, et dedans des
# machines d'avant que plus personne ne sait fabriquer : couronne dentée et moteur, braise, poste de radio, tubes compteurs, arme à refroidisseur.
# Le bambou est clair, les machines sont sombres : c'est ce qui se lit à dix mètres. Rien ne luit, rien d'orange, aucun mot ni signe.
#
# Comme une arme : elle vise vers -z, y en haut. Quatre pièces, chacune autour de son pivot (PIECES) : le pied, posé au sol ; la fourche, qui
# fait le tour de y et porte la sphère ; la tête, qui s'incline autour de x ; la lame du claquoir, qui bat autour de x. Fabrication :
# fabriquer_mobiles.py. Poids : 5 000 triangles au plus, montée (outils/objets.test.ts).
import math
from kit import Objet, Rep, V, bruit
from objets_rue import latte

TAU = 2 * math.pi
PLATEAU, TOURILLON = 0.965, 1.242                           # hauteurs du plateau et de l'axe d'inclinaison (AXE, src/partie/tourelle.ts)
RAYON = 0.255                                               # la sphère, autour de l'axe d'inclinaison : 1,50 m en haut
CHARNIERE = (0.20, PLATEAU + 0.034, 0.0)
BOUCHE = (0, 0.008, -0.40)                                  # la sortie des balles, depuis l'axe d'inclinaison
# Dans le repère de l'objet, ou de la pièce qui la porte : la tête et la lame sont tenues par la fourche.
PIECES = {'tourelle-pied': dict(place=(0, 0, 0)), 'tourelle-fourche': dict(place=(0, PLATEAU, 0)),
          'tourelle-tete': dict(place=(0, TOURILLON, 0)), 'tourelle-claquoir': dict(place=CHARNIERE)}
PENCHE = dict(rx=10, rz=10)                                 # abîmée, le haut penche de 14° vers la jambe rompue
COINS = [math.radians(a) for a in (45, 135, 225, 315)]      # les quatre jambes, et les quatre lames de la sphère : l'arme passe entre deux
ROMPUE = 3


class Mat:
    """Les matières de la vigie, dans un même repère."""

    def __init__(self, r):
        acier = r.avec(mat='acier', mousse=0.0, usure=0.3)
        self.bambou = r.avec(mat='ecorce', teinte='bambou', usure=0.12, mousse=0.0, ton=0.62)
        self.fendu = self.bambou.avec(teinte='neuf', ton=0.52)
        self.corde = self.bambou.avec(mat='toile', teinte='corde', usure=0.4, ton=0.34)
        self.sombre, self.clair = acier.avec(teinte='charbon', ton=0.36), acier.avec(teinte='acier', ton=0.22)
        self.laiton, self.cuivre = acier.avec(teinte='laiton', ton=0.24), acier.avec(teinte='cuivre', ton=0.25)
        self.noir = acier.avec(teinte='charbon', ton=0.14)
        self.laque = r.avec(mat='bois', teinte='laque', usure=0.2, mousse=0.0, ton=0.40)
        # gris et terne : bleu, on croirait les lampes allumées ; le laiton et le col, bruns, pour ne pas passer pour du bambou
        self.verre, self.jaune = (r.avec(mat='verre', teinte=t, usure=0.15, mousse=0.0, ton=c) for t, c in (('acier', 0.30), ('verre-jaune', 0.22)))

    def place(self, *a, **k):
        m = Mat.__new__(Mat)
        m.__dict__ = {n: r.place(*a, **k) for n, r in self.__dict__.items()}
        return m


def tige(b, a, z, ray, n=6, noeuds=(0.3, 0.7)):
    """Un bambou droit ; un nœud n'est qu'un cerne sombre dans la matière, sans relief (#86)."""
    a, z = V(a), V(z)
    e, d = (z - a).normalized() * 0.007, a
    for k in noeuds:
        p = a + (z - a) * k
        b.tube([d, p - e], ray, n)
        b.avec(ton=b.ton - 0.24).tube([p - e, p + e], ray, n)
        d = p + e
    b.tube([d, z], ray, n)
    i = len(b.o.tris)                                       # les deux bouts, sans le tube qui les relie
    b.tube([a, z], ray, n, bouts=True)
    del b.o.tris[i:i + 2 * n]


def ligature(c, p, dir, ray, long=0.075):
    """La corde, en un seul manchon : les tours sont dans la matière."""
    p, t = V(p), V(dir).normalized() * long / 2
    c.tube([p - t, p - t * 0.7, p + t * 0.7, p + t], [ray * 0.72, ray, ray, ray * 0.72], 6)


def couronne(m):
    """La couronne dentée d'un canon de l'armée, ses quatre rayons posés sur les jambes, son moyeu. Le dessus est à y = 0,045."""
    m.sombre.tour([(0.290, 0), (0.338, 0), (0.338, 0.045), (0.290, 0.045), (0.290, 0)], 24)
    for k in range(20):
        m.laiton.place(0, 0, 0, ry=360 * k / 20).boite(-0.014, 0.014, 0.008, 0.037, 0.336, 0.360, 'fgdhb')
    for a in COINS:
        x, z = math.sin(a), math.cos(a)
        m.sombre.barre((0.04 * x, 0.022, 0.04 * z), (0.295 * x, 0.022, 0.295 * z), 0.034, 0.022)
    m.sombre.tour([(0, -0.035), (0.040, -0.035), (0.062, 0.0), (0.062, 0.050), (0, 0.055)], 10)


def moteur(m):
    """Une bobine de cuivre entre deux flasques, et le pignon qui prend la couronne par le dedans. Debout, 26 cm."""
    m.clair.tour([(0, 0), (0.052, 0), (0.060, 0.010), (0.060, 0.050), (0.052, 0.054)], 10)
    m.cuivre.tour([(0.052, 0.050), (0.052, 0.120)], 10)
    m.clair.tour([(0.052, 0.116), (0.060, 0.120), (0.060, 0.160), (0.040, 0.176), (0.014, 0.176), (0.014, 0.215)], 10)
    m.laiton.tour([(0, 0.215), (0.056, 0.215), (0.056, 0.250), (0, 0.252)], 10)


def braise(m):
    """La pile : le ventre de plomb cerclé de laiton, l'épaule, le col de verre jauni, le bouchon scellé. Debout, 28 cm."""
    m.sombre.tour([(0, 0), (0.064, 0), (0.086, 0.040), (0.090, 0.078), (0.083, 0.115), (0.062, 0.140)], 12)
    for y, q in ((0.024, 0.080), (0.104, 0.086)):
        m.laiton.tour([(q - 0.004, y - 0.008), (q + 0.010, y - 0.008), (q + 0.010, y + 0.010), (q - 0.006, y + 0.012)], 12)
    m.laiton.tour([(0.064, 0.136), (0.044, 0.160)], 12)
    m.jaune.tour([(0.044, 0.158), (0.054, 0.200), (0.034, 0.236)], 12)
    m.sombre.tour([(0.034, 0.232), (0.040, 0.236), (0.040, 0.262), (0, 0.276)], 12)


def poste(m, lampes=4):
    """Le poste de radio laqué, ouvert : un cadran, une grille, quatre grosses lampes à l'air. Posé sur y = 0, sa face vers le sonneur (+z)."""
    L, H, P = 0.165, 0.19, 0.095
    m.laque.boite(-L, L, 0, H, -P, P, 'frgdhb')
    q = m.place(-0.078, 0.095, P, rx=90)
    q.laiton.tour([(0.070, 0), (0.070, 0.010), (0.058, 0.012)], 12)
    q.clair.avec(mat='tole', teinte='email', usure=0.05, ton=0.46).tour([(0.059, 0.008), (0, 0.008)], 12)
    q.place(0, 0.0095, 0, ry=62).noir.boite(-0.003, 0.003, 0, 0.001, -0.048, 0.010, 'h')
    m.noir.boite(0.015, 0.145, 0.030, 0.160, P, P + 0.002, 'f')
    for x in (0.040, 0.080, 0.120):
        m.laiton.boite(x - 0.004, x + 0.004, 0.030, 0.160, P, P + 0.008, 'fgd')
    for x, z, h in ((-0.110, 0.030, 1.0), (-0.015, 0.045, 0.86), (0.095, 0.030, 0.95), (0.020, -0.050, 1.0))[:lampes]:
        k = m.place(x, H, z)
        k.noir.tour([(0.032, 0), (0.032, 0.012), (0.026, 0.016)], 8)
        k.verre.tour([(0.026, 0.014), (0.030, 0.034 * h), (0.028, 0.075 * h)], 8)
        k.clair.tour([(0.028, 0.075 * h), (0.022, 0.108 * h), (0, 0.128 * h)], 8)


def pied(nom, casse):
    o = Objet(nom, 0, 0.12)
    m = Mat(Rep(o))
    haut = 0.965                                            # sous le canon baissé à 40°
    d = m.place(**PENCHE) if casse else m                    # le repère de ce qui penche ; les bouts des jambes restent au sol
    lignes = []
    for i, a in enumerate(COINS):
        x, z = (1 if math.sin(a) > 0 else -1), (1 if math.cos(a) > 0 else -1)
        h, s = d.bambou.M @ V((0.185 * x, haut, 0.185 * z)), V((0.330 * x, 0.006, 0.330 * z))
        genou = (h + s) / 2 + (V((0.075 * x, 0.02, 0.075 * z)) if casse and i == ROMPUE else V((0, 0, 0)))
        lignes.append((h, genou, s))
        if casse and i == ROMPUE:                             # elle plie en dehors, et tient par trois éclisses claires
            tige(m.bambou, h, genou, 0.028, 7, (0.35,))
            tige(m.bambou, genou, s, 0.028, 7, (0.6,))
            cote = V((z, 0, -x)).normalized() * 0.036
            for e in (-1, 0, 1):
                q = cote * e + (V((x, 0, z)) * 0.026 if e == 0 else V((0, 0, 0)))
                latte(m.fendu, genou + (h - genou) * 0.36 + q, genou + (s - genou) * 0.36 + q, 0.032, 0.012)
            for bout in (h, s):
                ligature(m.corde, genou + (bout - genou) * 0.24, bout - genou, 0.052, 0.05)
        else:
            tige(m.bambou.avec(ton=0.58 + 0.03 * (i % 3)), h, s, 0.028, 7, (0.14, 0.62, 0.92))
    sur = lambda i, t: (lambda h, g, s: h + (g - h) * 2 * t if t < 0.5 else g + (s - g) * (2 * t - 1))(*lignes[i % 4])
    for y, t in ((0.56, 0.431), (0.17, 0.827)):               # les deux ceintures
        for i in range(4):
            p, q = sur(i, t), sur(i + 1, t)
            dehors = V((p.x + q.x, 0, p.z + q.z)).normalized() * 0.036
            p, q = p + dehors, q + dehors
            if i % 2:
                p, q = p + V((0, 0.030, 0)), q + V((0, 0.030, 0))
            if casse and y > 0.5 and i == 2:                  # une a lâché : elle pend du côté de la jambe rompue
                q = q + V((0, -0.33, 0.06))
            e = (q - p).normalized() * 0.055
            tige(m.bambou.avec(ton=0.66), p - e, q + e, 0.0165, 6, (0.36 + 0.2 * bruit(nom, y, i),))
        for i in range(4):
            if not (casse and i == ROMPUE and y > 0.5):
                ligature(m.corde, sur(i, t) + V((0, 0.012, 0)), lignes[i][0] - lignes[i][2], 0.041)
    bas = m.place(-0.018, 0, 0.018, rx=4, rz=4) if casse else m
    bas.fendu.avec(mat='bois', ton=0.46).boite(-0.272, 0.272, 0.196, 0.208, -0.272, 0.272, 'frgdhb')
    poste(bas.place(0, 0.208, 0.02), 3 if casse else 4)
    couronne(d.place(0, 0.900, 0))
    moteur(d.place(-0.104, 0.688, 0.212))
    braise(d.place(0.030, 0.584, 0))
    for a in (0.5, 2.6, 4.7):                                 # la braise pend au moyeu par trois tiges
        d.sombre.tube([(0.030 + 0.088 * math.sin(a), 0.69, 0.088 * math.cos(a)), (0.045 * math.sin(a), 0.875, 0.045 * math.cos(a))], 0.005, 4)
    d.cuivre.tube([(-0.085, 0.700, 0.200), (-0.035, 0.600, 0.215), (-0.030, 0.500, 0.190), (-0.045, 0.395, 0.075)], 0.009, 5)      # le câble
    o.volume((0, 0.75, 0), (1, 1.5, 1))
    return o


def lame_courbe(b, a, ouverte=False, n=10):
    """Une lame de bambou fendu, d'un pôle à l'autre de la sphère, à l'azimut `a`. Ouverte : elle a rompu à mi-hauteur, et s'écarte."""
    dire, cote = V((math.sin(a), 0, math.cos(a))), V((math.cos(a), 0, -math.sin(a))) * 0.015
    def au(k, e):
        t = math.pi * k / n
        r = RAYON - e
        if ouverte and t > 1.35:                              # le bas tient ; le haut se redresse, en dehors
            return dire * (r + 0.10 * (t - 1.35) * 1.6) + V((0, -math.cos(1.35) * r + (t - 1.35) * 0.16, 0))
        return dire * (r * math.sin(t)) + V((0, -math.cos(t) * r, 0))
    fin = 7 if ouverte else n
    P = [[au(k, 0) - cote, au(k, 0) + cote, au(k, 0.008) + cote, au(k, 0.008) - cote] for k in range(fin + 1)]
    pas = math.pi * RAYON / n
    for f, l in ((0, 0.03), (1, 0.008), (2, 0.03), (3, 0.008)):
        q = b.avec(ton=b.ton + (0, 0.1, -0.14, 0.1)[f])
        ch = q.charte()
        for k in range(fin):
            w = (P[k][f], P[k][(f + 1) % 4], P[k + 1][(f + 1) % 4], P[k + 1][f])
            uv = ((0, k * pas), (l, k * pas), (l, k * pas + pas), (0, k * pas + pas))
            for t in ((0, 1, 2), (0, 2, 3)):
                q.tri(ch, [w[x] for x in t], [uv[x] for x in t])
    if ouverte:
        b.poly(P[fin])


def tube_compteur(m):
    """Un tube compteur, debout, 13 cm : du verre entre deux culots de laiton. Autour de son milieu."""
    m.laiton.tour([(0, -0.065), (0.019, -0.065), (0.019, -0.040)], 8)
    m.verre.tour([(0.0145, -0.042), (0.0145, 0.042)], 8)
    m.laiton.tour([(0.019, 0.040), (0.019, 0.065), (0, 0.065)], 8)
    m.laiton.tour([(0.0145, 0.040), (0.019, 0.040)][::-1], 8)


def fourche(nom, casse):
    """La sphère et ce qui tourne avec elle : le plateau, les deux joues, les quatre tubes compteurs, le bras du claquoir."""
    o = Objet(nom, 0, 0.12)
    m = Mat(Rep(o))
    T = TOURILLON - PLATEAU
    m.sombre.tour([(0.080, -0.012), (0.080, 0.010), (0.046, 0.022), (0, 0.022)], 12)
    for s in (-1, 1):
        m.sombre.place(s * 0.068, 0, 0).boite(-0.008, 0.008, 0, T + 0.018, -0.019, 0.019, 'frgdh', long='y')
        m.place(s * 0.072, T, 0, rz=-90 * s).laiton.tour([(0.030, 0), (0.030, 0.012), (0.012, 0.014), (0.010, 0.026), (0, 0.026)], 10)
    c = m.place(0, T, 0)
    for i, a in enumerate(COINS):
        lame_courbe(c.fendu, a, casse and i == ROMPUE)
        if casse and i == ROMPUE:                             # sa lame ouverte, son tube a sauté : il n'en reste que la tige, pliée
            m.noir.tube([(0.045 * math.sin(a), 0.008, 0.045 * math.cos(a)), (0.17 * math.sin(a), 0.10, 0.17 * math.cos(a)), (0.23 * math.sin(a), 0.07, 0.23 * math.cos(a))], 0.005, 4)
            continue
        r = RAYON + 0.022
        tube_compteur(c.place(r * math.sin(a), -0.005, r * math.cos(a)))
        m.noir.tube([(0.045 * math.sin(a), 0.008, 0.045 * math.cos(a)), (r * math.sin(a), T - 0.068, r * math.cos(a))], 0.005, 4)
    c.fendu.place(0, RAYON - 0.010, 0).avec(ton=0.36).tour([(0, 0), (0.030, 0), (0.030, 0.013), (0, 0.015)], 8)
    # le bras de bambou et la moitié fixe du claquoir
    x, _, z = CHARNIERE
    h = CHARNIERE[1] - PLATEAU
    tige(m.bambou, (0.05, 0.020, z), (x + 0.024, 0.020, z), 0.012, 6, (0.5,))
    ligature(m.corde, (x, 0.022, z), (1, 0, 0), 0.018, 0.034)
    lame(m.fendu.place(x, h, z - 0.010), 1)
    return o


def lame(r, s):
    """Une moitié de bambou fendu, 12 cm de haut, le creux d'un côté ; s : de quel côté est le dos."""
    dos = lambda u, v: (0.019 * math.cos(math.pi * u) * s, 0.120 * v, -0.013 * math.sin(math.pi * u) * s)
    r.nappe(dos, 4, 1, 0.06, 0.12)
    r.avec(ton=r.ton + 0.14).nappe(lambda u, v: (lambda p: (p[0] * 0.80, p[1], p[2] * 0.70))(dos(1 - u, v)), 4, 1, 0.05, 0.12)
    r.avec(ton=r.ton + 0.10).nappe(lambda u, v: (lambda p, k: (p[0] * k, 0.120, p[2] * (1 - (1 - k) * 1.5)))(dos(u, 1), 1 - 0.20 * v), 4, 1, 0.06, 0.004)


def claquoir(d):
    """La lame qui bat, autour de sa charnière."""
    o = Objet('tourelle-claquoir', 0, 0.12)
    lame(Mat(Rep(o)).fendu.place(0, 0, 0.012), -1)
    return o


def arme(m):
    """L'arme de l'armée autour de son axe d'inclinaison : boîtier, chargeur, quatre anneaux de refroidisseur, canon, tambour du calculateur."""
    y = BOUCHE[1]
    m.sombre.bloc(-0.034, 0.034, -0.034, 0.048, -0.105, 0.125, 0.005)
    m.noir.boite(-0.027, 0.027, -0.165, -0.032, -0.045, 0.050, 'frgdb')
    for s in (-1, 1):
        m.place(s * 0.032, 0, 0, rz=-90 * s).laiton.tour([(0.013, 0), (0.013, 0.034)], 8)
    f = m.place(0, y, 0, rx=-90)                              # y de ce repère : vers l'avant
    f.sombre.tour([(0.019, 0.100), (0.019, 0.235), (0.012, 0.240)], 8)
    f.sombre.tour([(0.012, 0.238), (0.012, -BOUCHE[2])], 8)
    f.noir.tour([(0.012, -BOUCHE[2]), (0, -BOUCHE[2])], 8)
    for k in range(4):
        h = 0.116 + 0.030 * k
        f.clair.tour([(0.019, h), (0.040, h), (0.040, h + 0.014), (0.019, h + 0.014)], 10)
    t = m.place(0, y, 0.123, rx=90)                           # vers l'arrière
    t.clair.tour([(0.050, 0), (0.060, 0.004), (0.060, 0.078)], 12)
    t.laiton.tour([(0.060, 0.078), (0.050, 0.086)], 12)
    t.sombre.tour([(0.050, 0.086), (0.018, 0.084)], 12)
    t.laiton.tour([(0.018, 0.084), (0.012, 0.094), (0, 0.094)], 12)


def tete(d):
    o = Objet('tourelle-tete', 0, 0.12)
    arme(Mat(Rep(o)))
    return o


def detruite(d):
    """La charpente à terre, la couronne à plat, la sphère ouverte ; la braise a roulé, scellée. On marche dessus."""
    o = Objet('tourelle-detruite', 0, 0.2)
    m = Mat(Rep(o))
    couronne(m.place(-0.08, 0.055, 0.06, rx=5, rz=-4))
    arme(m.place(0.16, 0.062, -0.22, ry=62, rz=84))
    poste(m.place(-0.16, 0.10, 0.30, ry=24, rx=-90), 2)
    braise(m.place(0.36, 0.090, 0.22, rz=90, ry=-35))
    moteur(m.place(0.13, 0.112, 0.16, rz=78, ry=200))
    for a, z, t in (((-0.46, 0.030, -0.34), (0.40, 0.032, -0.42), 0.62), ((-0.50, 0.032, 0.02), (-0.28, 0.110, -0.52), 0.58),
                    ((0.46, 0.030, -0.30), (0.50, 0.030, 0.12), 0.60), ((0.02, 0.030, 0.50), (0.46, 0.034, 0.46), 0.60)):
        tige(m.bambou.avec(ton=t), a, z, 0.028, 7, (0.2, 0.66))
    for a, z in (((-0.38, 0.016, -0.18), (0.10, 0.120, -0.50)), ((0.30, 0.018, 0.02), (0.54, 0.090, 0.34)), ((-0.52, 0.017, 0.16), (-0.50, 0.020, 0.50))):
        tige(m.bambou.avec(ton=0.66), a, z, 0.0165, 6, (0.44,))
    for x, z in ((-0.30, -0.355), (0.20, -0.40), (0.30, 0.475)):
        ligature(m.corde, (x, 0.034, z), (1, 0, -0.1), 0.040)
    for i, (x, z, q) in enumerate(((-0.24, -0.20, 20), (0.02, 0.02, 100), (0.24, -0.02, 200))):      # trois lames de la sphère, à plat
        lame_courbe(m.fendu.place(x, 0.045 + 0.02 * i, z, ry=q, rx=84), math.pi / 2, i == 1, 8)
    for x, z, q in ((-0.02, -0.30, 35), (0.42, -0.10, 110)):
        tube_compteur(m.place(x, 0.021, z, ry=q, rz=90))
    lame(m.fendu.place(0.30, 0.020, 0.40, rx=84, ry=50), 1)
    return o


OBJETS = {'tourelle-pied': lambda d: pied('tourelle-pied', False), 'tourelle-pied-abime': lambda d: pied('tourelle-pied-abime', True),
          'tourelle-fourche': lambda d: fourche('tourelle-fourche', False), 'tourelle-fourche-abimee': lambda d: fourche('tourelle-fourche-abimee', True),
          'tourelle-tete': tete, 'tourelle-claquoir': claquoir, 'tourelle-detruite': detruite}
