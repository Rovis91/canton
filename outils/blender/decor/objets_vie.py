# La vie d'avant et d'après : ce qui se vendait, ce qu'une famille laisse, ce qui traîne par terre depuis quarante ans, ce qu'un sonneur
# abandonne, et tout ce qui est collé ou peint aux murs (dessins : papiers.py). Ce qui n'a pas de volume reste sous 22 cm. Poses : quartier.py, `vie`.
import json, math, os
from kit import Objet, Rep, V, bruit, onde
from objets import baquet, ficelle, panier_tresse, perche
from objets_maison import assiette, chiffon, email, encens, malle, marteau, panier_vapeur, pied, porcelaine, socque, tabouret_bambou, tesson, theiere
from objets_rue import coffre, coussin, tas

ALEA = lambda cle, k, a, b: a + (b - a) * bruit(cle, k)
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'papiers.json'), encoding='utf8') as f:
    CASES = json.load(f)


# --- Collé, peint, griffonné ---------------------------------------------------------------------------------------------------------
def feuille(r, nom, large=None, nu=1, nv=1, f=lambda s, t: (0, 0, 0)):
    """Le dessin `nom`, centré, tourné vers +z ; f(s, t) : de combien un point s'écarte du plat. L'uv est la place dans l'image, fois 8."""
    x, y, l, h, m = CASES[nom.removesuffix('-miroir')]
    L = large or m
    H = L * h / l
    if nom.endswith('-miroir'):
        x, l = x + l, -l
    r.avec(mat='papier', teinte='papier').nappe(lambda s, t: tuple(a + b for a, b in zip(((s - .5) * L, (t - .5) * H, 0), f(s, t))), nu, nv, 8 * l, -8 * h, dec=(8 * x, 8 * (y + h)))


def colle(nom):
    def f(d):
        o = Objet(nom, d, 0.5)
        propre = nom.startswith(('affiche', 'photo', 'avis'))      # déjà salie dans son image
        r = Rep(o, mousse=0.0 if propre else 0.35, usure=0.1 if propre else 0.4)
        if nom.startswith('affiche') or nom.startswith('avis'):    # le papier rebique : un coin du bas, un peu le haut
            g, e = bruit(nom, 'g') < 0.5, 0.05 + 0.06 * bruit(nom, 'e')
            feuille(r.place(rz=5 * (bruit(nom, 'p') - 0.5)), nom, None, 4, 5, lambda s, t: (0, 0, e * max(0, (s if g else 1 - s) + (1 - t) - 1.35) / .65 + 0.012 * max(0, t - .8) / .2))
        else:
            feuille(r.place(rz=45 if nom == 'bonheur' else 0), nom)
        return o
    return f


def menus(d):
    """Les plats du jour, un par bande de papier, en rang au mur : deux sont tombés."""
    o = Objet('menus', d, 0.5)
    r = Rep(o, mousse=0.3)
    for k in range(6):
        if k != 4:
            feuille(r.place(-0.55 + 0.22 * k, 0.02 * bruit('mn', k), 0, rz=6 * (bruit('mr', k) - .5)), 'menu-%d' % k, None, 1, 3, lambda s, t, k=k: (0, 0, 0.05 * (1 - t) ** 2 * (k % 2)))
    return o


# --- Par terre ---------------------------------------------------------------------------------------------------------------------
def os_(r, L):
    r.avec(mat='enduit', teinte='papier', usure=0.1).tube([(-L / 2, .012, 0), (-L * .36, .01, 0), (L * .36, .01, 0), (L / 2, .012, 0)], [.014, .007, .007, .014], 4, bouts=True)


def bol(r, R=0.07):
    r.tour([(R * .45, 0), (R, R * .95), (R * .92, R * .95), (0, R * .22)], 8)


def baguette(r, L=0.24):
    r.barre((-L / 2, .006, 0), (L / 2, .006, 0), .007)


def bouteille(r, H=0.26, R=0.035):
    """Couchée le long de u."""
    r.place(-H / 2, R, 0, rz=-90).tour([(0, 0), (R, .004), (R, H * .6), (R * .35, H * .78), (R * .35, H), (0, H)], 7)


def boite(r, R=0.045, H=0.11):
    r.place(-H / 2, R * .92, 0, rz=-90).tour([(0, .004), (R, 0), (R, H), (R * .9, H), (R * .88, .01)], 8)


def lambeau(r, cle, L):
    chiffon(r, L, L * (.5 + .4 * bruit(cle, 'p')), cle, .05, 4)


def paille(r, cle, n=9, L=.32):
    for k in range(n):
        x, z, a, l = ALEA((cle, 'x'), k, -.3, .3), ALEA((cle, 'z'), k, -.2, .2), ALEA((cle, 'a'), k, -50, 50), L * ALEA((cle, 'l'), k, .5, 1)
        r.place(x, .006 + .012 * bruit(cle, 'h', k), z, ry=a).poly([(-l / 2, 0, .006), (l / 2, .01, .005), (l / 2, .01, -.005), (-l / 2, 0, -.006)])


def lattes(r, cle, n=3, L=.6):
    for k in range(n):
        l = L * ALEA((cle, 'l'), k, .4, 1) / 2
        r.place(ALEA((cle, 'x'), k, -.25, .25), .012 * k, ALEA((cle, 'z'), k, -.2, .2), ry=360 * bruit(cle, 'y', k), ton=.35 + .3 * bruit(cle, 't', k)).boite(-l, l, 0, .014, -.045, .045, 'frgdh')


def feuilles(r, cle, n=16, R=.45):
    f = r.avec(mat='feuille', teinte='pourri', usure=.4, mousse=.3)
    for k in range(n):
        a, q = 2 * math.pi * bruit(cle, 'a', k), R * bruit(cle, 'q', k) ** .6
        b = 2 * math.pi * bruit(cle, 'b', k)
        f.avec(ton=.25 + .4 * bruit(cle, 't', k)).feuille((q * math.cos(a), .012 + .02 * bruit(cle, 'h', k), q * math.sin(a)), (math.cos(b), .05, math.sin(b)), .05, .11, .2, souple=0)


def litiere(nom, L, P, quoi, graine=0):
    """Une nappe de déchets, L × P mètres : quoi = [(combien, dessiner(repère, clé))]. Plus dense au milieu, jamais régulière."""
    def f(d):
        o = Objet(nom, d, 0.6)
        r, i = Rep(o, usure=.7, mousse=.5), 0
        for n, dessiner in quoi:
            for k in range(n if dessiner is terre_ else round(1.6 * n)):
                i += 1
                x, z = (.5 * v * math.copysign(abs(2 * bruit(nom, c, i, graine) - 1) ** 1.25, bruit(nom, c, i, graine) - .5) for v, c in ((L, 'x'), (P, 'z')))
                dessiner(r.place(x, .004, z, ry=360 * bruit(nom, 'y', i, graine), ton=.36 + .28 * bruit(nom, 't', i)), (nom, i))
        return o
    return f


faience = lambda r, c: tesson(r.avec(mat='faience', teinte='porcelaine', usure=.3), .05 + .04 * bruit(c, 'r'), c)
unbol = lambda r, c: bol(r.avec(mat='faience', teinte='porcelaine', usure=.3).place(0, .035 * (bruit(c, 'v') < .5), 0, rx=70 * (bruit(c, 'v') < .5)), .065)
toile_ = lambda t, L: lambda r, c: lambeau(r.avec(mat='toile', teinte=t, usure=.75), c, L)
bois_ = lambda L, n=3: lambda r, c: lattes(r.avec(mat='bois', teinte='pourri'), c, n, L)
brins = lambda r, c: paille(r.avec(mat='vannerie', teinte='corde'), c)
fer_ = lambda r, c: boite(r.avec(mat='rouille'), .04 + .02 * bruit(c, 'r'))
verre_ = lambda r, c: bouteille(r.avec(mat='verre', teinte=('verre-vert', 'terre', 'verre-bleu')[int(3 * bruit(c, 'c'))], usure=.3), .2 + .08 * bruit(c, 'h'))
charbon = lambda r, c: tas(r.avec(mat='vase', teinte='charbon'), .32, .26, .04, c, 7, 2)
terre_ = lambda r, c: tas(r.avec(mat='vase', mousse=.6), .7 + .4 * bruit(c, 'l'), .5, .035, c, 9, 2)
panier_ = lambda r, c: panier_tresse(r.avec(mat='vannerie', teinte='pourri', usure=.8), .22 + .08 * bruit(c, 'r'), .10)
souliers = lambda r, c: socque(r.avec(mat='bois', teinte='brun'))
tas_feuilles = lambda r, c: feuilles(r, c)
outil = lambda r, c: marteau(r.avec(mat='bois', teinte='brun'), .28, bruit(c, 'b') < .5)
tole_ = lambda r, c: r.avec(mat='tole', teinte='cuivre' if bruit(c, 'c') < .4 else 'acier', usure=.8).nappe(lambda s, t: (.3 * (s - .5), .012 + .07 * bruit(c, round(3 * s), round(2 * t)) ** 2, .22 * (.5 - t)), 3, 2, .3, .22)
arete = lambda r, c: os_(r, .10 + .08 * bruit(c, 'l'))
bague = lambda r, c: baguette(r.avec(mat='bois', teinte='laque'))
SOLS = {
    'dechets-maison-a': litiere('dechets-maison-a', 2.8, 2.4, [(1, terre_), (6, faience), (2, unbol), (3, toile_('indigo', .5)), (2, toile_('papier', .45)), (3, souliers), (3, bois_(.6)), (2, fer_), (3, bague), (1, verre_), (1, tas_feuilles)]),
    'dechets-maison-b': litiere('dechets-maison-b', 2.6, 2.6, [(1, terre_), (4, faience), (4, toile_('drap', .55)), (1, panier_), (2, souliers), (4, bois_(.7, 2)), (2, verre_), (3, brins), (2, tas_feuilles)], 1),
    'dechets-marche-a': litiere('dechets-marche-a', 3.4, 2.6, [(1, terre_), (9, brins), (3, panier_), (4, bois_(.8)), (4, arete), (2, toile_('papier', .6)), (3, faience), (2, tas_feuilles), (1, fer_)]),
    'dechets-marche-b': litiere('dechets-marche-b', 3.2, 2.8, [(1, terre_), (7, brins), (5, bois_(.9, 4)), (2, panier_), (3, toile_('jade', .6)), (4, faience), (3, verre_), (3, tas_feuilles)], 1),
    'dechets-atelier': litiere('dechets-atelier', 3.0, 2.6, [(3, charbon), (9, tole_), (4, outil), (3, bois_(.7)), (3, fer_), (2, toile_('drap', .4)), (1, terre_)]),
    'dechets-cuisine': litiere('dechets-cuisine', 2.8, 2.4, [(2, charbon), (10, faience), (4, unbol), (9, bague), (4, verre_), (5, arete), (2, bois_(.5)), (2, toile_('papier', .4)), (1, terre_)]),
    'dechets-rue-a': litiere('dechets-rue-a', 3.2, 2.4, [(1, terre_), (4, tas_feuilles), (3, bois_(.8)), (2, toile_('indigo', .5)), (2, verre_), (2, fer_), (3, brins), (1, souliers), (2, faience)]),
    'dechets-rue-b': litiere('dechets-rue-b', 3.4, 2.2, [(1, terre_), (7, tas_feuilles), (4, bois_(1.0, 2)), (1, panier_), (3, brins), (2, tole_)], 1),
}


def amas(nom, d, graine):
    """Ce que l'eau a poussé contre un mur et que personne n'a trié : un volet, une chaise de bambou, des paniers, une caisse, du linge, des
    bouteilles. Dos au mur (z = 0), 2,4 m de large, on bute dessus."""
    o = Objet(nom, d, .6)
    r = Rep(o, usure=.7, mousse=.6)
    tas(r.avec(mat='vase', mousse=.7).place(0, 0, .5), 2.5, 1.2, .30, (nom, 't'), 14, 4)
    b, v, a = r.avec(mat='bois', teinte='pourri'), r.avec(mat='vannerie', teinte='pourri'), lambda k, i, j: ALEA((nom, k), graine, i, j)
    for k in range(9):                                       # des planches et des lattes, enchevêtrées, appuyées au mur
        L, x = ALEA((nom, 'L'), k, .8, 1.7), ALEA((nom, 'x'), k, -1.0, 1.0)
        b.place(x, ALEA((nom, 'y'), k, .12, .32), ALEA((nom, 'z'), k, .25, .8), ry=360 * bruit(nom, 'r', k), rz=ALEA((nom, 'q'), k, -5, 26), ton=.32 + .32 * bruit(nom, 'o', k)).boite(-L / 2, L / 2, 0, .022, -.07, .07, 'frgdhb')
    volet = b.avec(teinte='laque' if graine else 'jade', usure=.75).place(a('vx', -.7, .7), .04, .10, rx=-14, rz=a('vr', -12, 12))
    volet.boite(-.32, .32, 0, 1.15, 0, .035, 'frgdh', long='y')
    for k in range(7):
        volet.avec(ton=.3).boite(-.25, .25, .10 + .15 * k, .16 + .15 * k, .035, .05, 'fhb')
    coffre(b.place(-.75 + 1.4 * graine, .16, .75, ry=25 - 60 * graine, rz=12, ton=.45), .55, .32, .38, .02, ())
    for k in range(3):
        panier_tresse(v.place(ALEA((nom, 'px'), k, -1.0, 1.0), .16 + .06 * k, ALEA((nom, 'pz'), k, .5, 1.05), rz=ALEA((nom, 'pr'), k, 20, 95), ry=120 * k, ton=.35 + .1 * k), .24, .24)
    m = r.avec(mat='ecorce', teinte='bambou')                # ce qui reste d'une chaise
    c = m.place(.15 - .5 * graine, .52, .62, rx=105, ry=40 + 90 * graine)
    for x in (-.2, .2):
        c.tube([(x, 0, -.2), (x, .8, -.24)], .016, 5); c.tube([(x, 0, .2), (x, .42, .2)], .016, 5); c.tube([(x, .4, -.22), (x, .4, .2)], .013, 5)
    for y in (.4, .6, .78):
        c.tube([(-.2, y, -.23), (.2, y, -.23)], .012, 5)
    for k, t in enumerate(('indigo', 'papier', 'drap')):
        lambeau(r.avec(mat='toile', teinte=t, usure=.8).place(ALEA((nom, 'lx'), k, -.9, .9), .20, ALEA((nom, 'lz'), k, .6, 1.0), ry=70 * k, rx=12), (nom, 'l', k), .75)
    for k in range(4):
        (verre_ if k % 2 else fer_)(r.place(ALEA((nom, 'bx'), k, -1.2, 1.2), .03, ALEA((nom, 'bz'), k, 1.0, 1.4), ry=80 * k), (nom, 'b', k))
    o.volume((0, .3, .45), (2.1, .6, .9))
    return o


def panneau(nom, d, L, H):
    """Une enseigne de bois suspendue à deux fers, en travers du trottoir : le mur est à x = 0, le mot se peint sur ses deux faces (quartier.py,
    `SUSPENDUES`). Bas à 2,45 m : on passe dessous."""
    o = Objet(nom, d, .55)
    b, f = Rep(o, mat='bois', teinte='laque', usure=.55, mousse=.4), Rep(o, mat='rouille')
    y, x = 2.45, .22
    b.avec(teinte='brun', ton=.55).boite(x, x + L, y, y + H, -.025, .025, 'frgdhb', long='y')
    for a, c, e, g in ((x - .04, x + L + .04, y - .05, y + .02), (x - .04, x + L + .04, y + H - .02, y + H + .05)):
        b.boite(a, c, e, g, -.04, .04, 'frgdhb')
    for a in (x - .04, x + L - .03):
        b.boite(a, a + .07, y, y + H, -.04, .04, 'frgd', long='y')
    f.barre((-.02, y + H + .22, 0), (x + L + .06, y + H + .22, 0), .03)
    f.barre((0, y + H - .35, 0), (x + L * .55, y + H + .21, 0), .02)
    for a in (x + .08, x + L - .08):
        f.barre((a, y + H + .03, 0), (a, y + H + .22, 0), .014)
    return o


# --- Les pièces des maisons ---------------------------------------------------------------------------------------------------------------
def cloison(nom, d, graine):
    """Une cloison de lattes et de chaux entre deux chambres, 4 × 2,9 m : ses poteaux tiennent, son enduit est tombé par plaques, on voit au
    travers par le haut. On bute dessus."""
    o = Objet(nom, d, 0.65)
    b = Rep(o, mat='bois', teinte='brun', usure=.65, mousse=.45)
    for k in range(5):
        x, h = -1.96 + .98 * k, 2.9 if (k + graine) % 4 else 1.9 + .5 * bruit(nom, 'h', k)
        b.place(x, 0, 0, rz=1.5 * (bruit(nom, 'p', k) - .5), ton=.4 + .2 * bruit(nom, 't', k)).boite(-.045, .045, 0, h, -.05, .05, 'frgdh', long='y')
    b.boite(-2, 2 - .9 * graine, 2.82, 2.9, -.05, .05, 'frgdhb')
    b.boite(-2, 2, 0, .08, -.06, .06, 'frgdh')
    haut = lambda u: .75 + 2.3 * onde(u * .8 + 9 * graine, 3 * graine, 81)
    for k in range(20):                                      # les lattes, mises à nu au-dessus de l'enduit
        y = .16 + .135 * k
        for c in range(4):
            u = -1.96 + .98 * c
            if y > haut(u + .5) - .25 and bruit(nom, 'l', k, c) < .78 - .1 * k / 20:
                q = b.avec(teinte='pourri', ton=.35 + .3 * bruit(nom, 'lt', k, c))
                if bruit(nom, 'lc', k, c) < .16:             # une latte lâchée d'un bout
                    q = q.place(u, y, .055, rz=-ALEA((nom, 'lr'), (k, c), 8, 32)); q.boite(0, .9, 0, .035, 0, .009, 'frh')
                else:
                    q.boite(u, u + .98, y, y + .035, .05, .059, 'frh')
    Rep(o, mat='enduit', teinte='ivoire', usure=.6, mousse=.4).place(-2, 0, .07).mur(4, 2.9, .14, lambda u, y: 1 if y < haut(u - 2) and onde(u * 1.7, y * 1.7, 82 + graine) > .22 else 2, tranche=('enduit', 'brut'))
    o.volume((0, 1.2, 0), (4, 2.4, .16))
    return o


def cadres(d):
    """Trois cadres au mur, leurs photographies encore dedans ; l'un pend de travers."""
    o = Objet('cadres', d, .5)
    b = Rep(o, mat='bois', teinte='laque', usure=.5)
    for x, y, a in ((-.17, .10, 0), (.10, .14, -8), (0, -.10, 3)):
        r = b.place(x, y, 0, rz=a)
        for s in (-1, 1):
            r.boite(-.115, .115, s * .078 - .012, s * .078 + .012, 0, .022, 'fhbgd'); r.boite(s * .103 - .012, s * .103 + .012, -.068, .068, 0, .022, 'fgd', long='y')
    return o


def jouets(d):
    """Les jouets d'un enfant : un cheval de bois à roulettes, un tambourin à boules, une toupie, l'armature d'un cerf-volant."""
    o = Objet('jouets', d, .5)
    b = Rep(o, mat='bois', teinte='laque', usure=.6)
    c = b.place(-.3, 0, 0, ry=24)
    c.boite(-.13, .13, .03, .045, -.045, .045, 'frgdhb')
    for x in (-.1, .1):
        for z in (-.05, .05):
            c.place(x, .025, z, rx=90).tour([(0, -.008), (.025, -.008), (.025, .008), (0, .008)], 8)
        c.barre((x, .045, 0), (x * .8, .12, 0), .03)
    c.bloc(-.11, .10, .11, .17, -.03, .03, .012); c.barre((.08, .15, 0), (.13, .23, 0), .04); c.bloc(.10, .18, .21, .25, -.022, .022, .008)
    t = b.place(.12, .05, .16, rx=90, ry=20)
    t.avec(teinte='brun').tour([(0, -.02), (.055, -.02), (.06, 0), (.055, .02), (0, .02)], 12); b.place(.12, .05, .16, ry=20).barre((0, 0, .06), (.02, -.03, .22), .012)
    b.avec(teinte='ocre').place(.05, .03, -.1, rz=70).tour([(0, -.05), (.035, 0), (.035, .02), (.008, .025), (.008, .05), (0, .05)], 9)
    m = Rep(o, mat='ecorce', teinte='bambou')
    for a, z in (((.35, .012, -.3), (.95, .02, .1)), ((.45, .02, .2), (.8, .015, -.4)), ((.35, .012, -.3), (.45, .02, .2)), ((.45, .02, .2), (.95, .02, .1)), ((.95, .02, .1), (.8, .015, -.4)), ((.8, .015, -.4), (.35, .012, -.3))):
        m.tube([a, z], .005, 3)
    chiffon(Rep(o, mat='toile', teinte='papier', usure=.8).place(.72, .012, -.12, ry=30), .34, .3, 'cv', .03, 4)
    return o


def berceau(d):
    """Un berceau de rotin sur ses patins, versé sur le côté, son petit matelas dehors."""
    o = Objet('berceau', d, .6)
    v = Rep(o, mat='vannerie', teinte='bambou', usure=.6)
    c = v.place(0, .27, 0, rx=62, ry=14)
    c.nappe(lambda s, t: (.42 * math.copysign(abs(math.cos(2 * math.pi * s)) ** .5, math.cos(2 * math.pi * s)) * (.8 + .2 * t), .30 * t - .15, -.25 * math.copysign(abs(math.sin(2 * math.pi * s)) ** .5, math.sin(2 * math.pi * s)) * (.75 + .25 * t)), 20, 3, 2.2, .32)
    c.poly([(-.36, -.14, .21), (.36, -.14, .21), (.36, -.14, -.21), (-.36, -.14, -.21)])
    m = Rep(o, mat='ecorce', teinte='bambou')
    for x in (-.3, .3):
        m.place(0, .27, 0, rx=62, ry=14).tube([(x, -.20 + .5 * (z / .36) ** 2 * .2, z) for z in (-.36, -.2, 0, .2, .36)], .014, 4)
    chiffon(Rep(o, mat='toile', teinte='papier', usure=.7).place(.05, .0, .48, ry=12), .7, .42, 'bc', .09, 5)
    return o


def pot(r, R, H, c='terre'):
    r.avec(mat='enduit', teinte=c, usure=.1).tour([(R * .6, 0), (R, H * .35), (R * .95, H * .7), (R * .55, H * .9), (R * .62, H), (R * .5, H), (0, H * .9)], 9)


def etagere(d):
    """Une étagère de cuisine au mur, ses pots de saumure et de sauce ; une planche a lâché (dos à z = 0, bas à 1,05 m)."""
    o = Objet('etagere', d, .6)
    b, p = Rep(o, mat='bois', teinte='brun', usure=.6), Rep(o, mousse=.4)
    for x in (-.65, .65):
        b.boite(x - .02, x + .02, 1.05, 2.1, 0, .24, 'fgdhb', long='y')
    b.boite(-.68, .68, 1.12, 1.145, .01, .24, 'fhb'); b.boite(-.68, .68, 1.80, 1.825, .01, .24, 'fhb')
    b.place(-.63, 1.47, .02, rz=-17).boite(0, 1.24, 0, .025, 0, .23, 'fhb')
    for k, (x, y) in enumerate(((-.5, 1.145), (-.28, 1.145), (-.02, 1.145), (.3, 1.145), (-.45, 1.825), (-.1, 1.825), (.15, 1.825), (.48, 1.825))):
        if k in (2, 6):
            bol(porcelaine(o).place(x, y, .12), .075); bol(porcelaine(o).place(x, y + .025, .12), .075)
        else:
            pot(p.place(x, y, .125, ton=.35 + .3 * bruit('eg', k)), .07 + .03 * bruit('er', k), .16 + .12 * bruit('eh', k), ('terre', 'charbon', 'argile')[k % 3])
    pot(p.place(.5, .06, .35, rz=80), .08, .2)
    for k in range(5):
        tesson(p.avec(mat='enduit', teinte='terre').place(ALEA('ex', k, -.4, .7), 0, ALEA('ez', k, .2, .6)), .07, ('eg', k))
    return o


def remedes(d):
    """Le meuble de l'herboriste : soixante petits tiroirs, presque tous tirés ou jetés ; quelqu'un a cherché longtemps."""
    o = Objet('remedes', d, .55)
    b = Rep(o, mat='bois', teinte='laque', usure=.55, mousse=.4)
    b.boite(-1, 1, 0, .12, 0, .42, 'fgdh'); b.boite(-1, 1, 2.02, 2.1, 0, .46, 'fgdhb')
    for x in (-1, .97):
        b.boite(x, x + .03, .12, 2.02, 0, .42, 'fgd', long='y')
    b.avec(ton=.2).boite(-.97, .97, .12, 2.02, 0, .03, 'f')
    for i in range(1, 10):
        b.boite(-.97 + .194 * i - .006, -.97 + .194 * i + .006, .12, 2.02, .03, .42, 'fgd', long='y')
    for j in range(6):
        y = .12 + .3167 * j
        b.boite(-.97, .97, y - .008, y + .008, .03, .42, 'fhb')
        for i in range(10):
            t, x = bruit('rm', i, j), -.97 + .194 * (i + .5)
            if t < .34:
                continue                                     # le tiroir n'y est plus
            z = .42 if t < .62 else .42 + .26 * bruit('rz', i, j)
            q = b.avec(ton=.4 + .25 * bruit('rt', i, j))
            q.boite(x - .088, x + .088, y + .014, y + .29, z - .34, z, 'fgd' if z > .43 else 'f')
            q.avec(mat='tole', teinte='laiton').place(x, y + .15, z).tube([(-.02, 0, 0), (-.015, -.02, .015), (.015, -.02, .015), (.02, 0, 0)], .004, 3)
    for k in range(9):                                       # les tiroirs jetés, et ce qu'ils gardaient
        coffre(b.place(ALEA('rx', k, -1.2, 1.2), .0, ALEA('rv', k, .65, 1.35), ry=360 * bruit('ry', k)), .32, .1, .17, .012)
    for k in range(4):
        paille(Rep(o, mat='vannerie', teinte='pourri').place(ALEA('rp', k, -1, 1), .004, ALEA('rq', k, .6, 1.3), ry=90 * k), ('rb', k), 12, .16)
    o.volume((0, 1.05, .21), (2, 2.1, .42))
    return o


# --- Ce qui se vendait : posé sur un étal (table du fond à 0,91 m, de -2,9 à 2,2 ; perche à 2,3 m) ----------------------------------------
def rouleau(r, L, R):
    r.place(-L / 2, R, 0, rz=-90).tour([(0, 0), (R * .4, .0), (R, .0), (R, L), (R * .4, L), (0, L)], 9)


def sur_etal(nom, faire):
    def f(d):
        o = Objet(nom, d, .6)
        faire(o, Rep(o, usure=.6, mousse=.45), d)
        return o
    return f


AVANT = lambda x: 2.20 - .017 * (x + 2.9)                     # la perche de devant, à z = 1,3
PENTE = lambda z: .995 - .2 * (z - .12)                       # le dessus de la table de vente


def tissus(o, r, d):
    """Des rouleaux de cotonnade, les derniers déroulés jusqu'au sol."""
    t = r.avec(mat='toile', usure=.5)
    for k, c in enumerate(('indigo', 'jade', 'papier', 'laque', 'indigo', 'ocre', 'drap', 'jade', 'papier')):
        rouleau(t.place(-2.65 + .27 * k, PENTE(.58) - .01, .58, rx=11, teinte=c, ton=.4 + .2 * bruit('tt', k)).place(0, 0, 0, ry=90 + 14 * (bruit('ts', k) - .5)), .7, .085)
    for x, c, L in ((.2, 'papier', 1.0), (1.7, 'indigo', 1.3)):  # deux pièces qui coulent de la table de vente
        t.avec(teinte=c, usure=.75).nappe(lambda s, v, x=x, L=L: (x + .5 * (s - .5) + .05 * math.sin(9 * v), max(.02, 1.02 - 1.12 * max(0, 1 - v - .25)), .5 + .82 * min(1, 1.35 * (1 - v)) + .35 * max(0, .3 - v) + .03 * math.sin(14 * s)), 5, 7, .5, L)
    for k in range(4):                                       # des coupons pendus à la perche de devant
        c, h = ('laque', 'papier', 'indigo', 'ocre')[k], .5 + .4 * bruit('tp', k)
        t.avec(teinte=c, usure=.7).nappe(lambda s, v, k=k, h=h: (-2.5 + .62 * k + .42 * (s - .5) * (.75 + .25 * v), AVANT(0) + .02 - h * (1 - v) - .06 * bruit('tq', k, round(4 * s)) * (1 - v), 1.35 + .03 * math.sin(8 * s + k)), 4, 4, .42, h, souple=lambda s, v: .8 * (1 - v))


def vaisselle(o, r, d):
    """Des bols en piles, des théières, des jarres ; une pile a versé sur les pavés."""
    p = porcelaine(o)
    for k in range(13):
        x, n = -2.7 + .38 * k, 1 + int(4 * bruit('vn', k))
        if k in (4, 9):
            theiere(p.place(x, PENTE(.32), .30, ry=300 * bruit('vt', k)), .09)
        elif k == 7:
            continue
        else:
            for j in range(n):
                bol(p.place(x + .008 * j * (bruit('vb', k, j) - .5), PENTE(.32) + .028 * j, .30 + .06 * (bruit('vz', k) - .5)), .085)
    for k in range(6):
        assiette(p.place(-2.5 + .55 * k, PENTE(.78), .78, rx=11), .14)
    for k in range(16):
        tesson(p.place(ALEA('vx', k, -.4, 1.8), .0, ALEA('vy', k, 1.45, 2.3), ry=360 * bruit('vr', k)), .06 + .03 * bruit('vq', k), ('vs', k))
    for k, x in enumerate((-2.5, -2.05, 1.9)):
        pot(r.place(x, 0, -.35 if k < 2 else 1.6, ton=.4), .17, .42, ('terre', 'charbon', 'argile')[k])


def sechoir(o, r, d):
    """Le poisson séché et les saucisses pendus en rang, les corbeilles de crevettes, réduits à des peaux."""
    e, c = r.avec(mat='ecorce', teinte='pourri'), r.avec(mat='ecorce', teinte='corde')
    for k in range(17):
        x = -2.7 + .31 * k
        h = AVANT(x) - .02
        if .3 < x < 1.8 or bruit('sp', k) < .15:             # la balance pend là
            continue
        L = .34 + .2 * bruit('sl', k)
        c.tube([(x, h, 1.33), (x, h - .1, 1.33)], .004, 3)
        if k % 3 == 2:                                       # une guirlande de saucisses
            c.avec(teinte='laque').tube([(x - .04, h - .1, 1.33), (x - .05, h - .1 - L, 1.34), (x, h - .16 - L, 1.34), (x + .05, h - .1 - L, 1.33), (x + .04, h - .1, 1.33)], [.012, .02, .012, .02, .012], 4)
        else:                                                # un poisson ouvert en deux, plat
            q = e.place(x, h - .1, 1.33, ry=40 * (bruit('sr', k) - .5), ton=.35 + .3 * bruit('sq', k))
            q.poly([(0, 0, .004), (-.055, -L * .35, .004), (-.03, -L * .8, .004), (-.06, -L, .004), (.06, -L, .004), (.03, -L * .8, .004), (.055, -L * .35, .004)])
    v = r.avec(mat='vannerie', teinte='bambou', usure=.7)
    for k in range(6):
        x = -2.4 + .85 * k
        q = PENTE(.5 + .2 * (k % 2)), .5 + .2 * (k % 2)
        panier_tresse(v.place(x, *q, rx=11, ry=50 * k), .27, .09); tas(r.avec(mat='ecorce', teinte='pourri').place(x, q[0] + .02, q[1], rx=11), .42, .42, .07, ('sc', k), 8, 2)


def bazar(o, r, d):
    """Le marchand de tout : éventails, balais, cordes, lampes, parapluies de papier huilé, bassines."""
    e = email(o)
    for k in range(4):
        e.place(-2.55 + .30 * k, AVANT(-2) - .28, 1.33, rx=78).tour([(.12, 0), (.18, .07), (.2, .075), (.17, .07), (.11, .01), (0, .01)], 12)
    b, v = r.avec(mat='ecorce', teinte='bambou'), r.avec(mat='vannerie', teinte='corde')
    for k in range(5):                                       # balais de bambou appuyés
        x, a = 1.0 + .22 * k, 9 + 7 * bruit('bz', k)
        q = b.place(x, 0, -.35, rx=-a)
        q.tube([(0, .45, 0), (0, 1.5, 0)], .014, 5); v.place(x, 0, -.35, rx=-a).tour([(.13, 0), (.10, .2), (.03, .5), (0, .5)], 8)
    for k in range(4):                                       # parapluies fermés, un ouvert, crevé
        b.avec(teinte='laque').place(-2.2 + .3 * k, PENTE(.6) + .04, .6, ry=80 + 9 * k).tube([(-.42, 0, 0), (-.36, 0, 0), (.25, 0, 0), (.4, 0, 0)], [.006, .012, .04, .008], 6)
    p = r.avec(mat='toile', teinte='laque', usure=.8).place(-.1, .30, 1.95, rx=58, ry=18)
    for k in range(12):
        a, z = 2 * math.pi * k / 12, 2 * math.pi * (k + 1) / 12
        if bruit('bp', k) > .28:
            p.poly([(0, .16, 0), (.5 * math.cos(z), 0, -.5 * math.sin(z)), (.5 * math.cos(a), 0, -.5 * math.sin(a))][::-1])
        b.place(-.1, .30, 1.95, rx=58, ry=18).tube([(0, .155, 0), (.5 * math.cos(a), -.006, -.5 * math.sin(a))], .005, 3)
    b.place(-.1, .30, 1.95, rx=58, ry=18).tube([(0, .2, 0), (0, -.55, 0)], .01, 5)
    for k in range(3):                                       # des cordes lovées
        for j in range(4):
            v.place(-.6 + .42 * k, PENTE(.5) + .03 + .025 * j, .5, rx=11).tube([(.12 * math.cos(q), 0, .12 * math.sin(q)) for q in [2 * math.pi * i / 10 for i in range(11)]], .013, 4)
    for k in range(5):                                       # des éventails de palme, pendus
        q = v.place(-1.2 + .33 * k, AVANT(0) - .36, 1.33, rz=20 * (bruit('be', k) - .5))
        q.poly([(.15 * math.cos(a), .15 * math.sin(a), 0) for a in [2 * math.pi * i / 9 for i in range(9)]]); b.place(-1.2 + .33 * k, AVANT(0) - .36, 1.33).tube([(0, .12, .004), (0, .36, .004)], .007, 3)


def natte_vendeur(nom, d, graine):
    """Une paysanne vendait là, à même le sol : sa natte, ses paniers plats, ses courges sèches, son tabouret, sa balance."""
    o = Objet(nom, d, .6)
    n = Rep(o, mat='vannerie', teinte='papier', usure=.7, mousse=.6)
    n.nappe(lambda s, t: (-1.05 + 2.1 * s, .008 + .035 * bruit(nom, round(6 * s), round(4 * t)) ** 2 + .08 * max(0, s + t - 1.75), .65 - 1.3 * t), 6, 4, 2.1, 1.3)
    v, c = n.avec(teinte='bambou'), Rep(o, mat='ecorce', teinte='ocre' if graine else 'argile', usure=.5)
    for k in range(4):
        x, z = -.75 + .5 * k, ALEA((nom, 'z'), k, -.35, .3)
        panier_tresse(v.place(x, .02, z, ry=70 * k), .22, .08)
        if k % 2 == graine:
            for j in range(4):                               # les courges, vidées et sèches
                a = 1.6 * j + k
                c.place(x + .1 * math.cos(a), .05, z + .1 * math.sin(a), rz=70 + 20 * j, ry=80 * j, ton=.35 + .3 * bruit(nom, k, j)).tour([(0, -.07), (.045, -.05), (.06, 0), (.035, .05), (.022, .08), (0, .1)], 7)
        else:
            tas(Rep(o, mat='vase', mousse=.6).place(x, .03, z), .36, .36, .06, (nom, 'g', k), 8, 2)
    tabouret_bambou(Rep(o, mat='ecorce', teinte='bambou', usure=.5).place(.35 - .8 * graine, .08, -.95, rz=84, ry=25), .2, .13)
    b = Rep(o, mat='bois', teinte='brun')
    b.tube([(.5, .05, .2), (1.15, .03, .55)], [.012, .006], 5); Rep(o, mat='tole', teinte='laiton', usure=.6).place(.55, .035, .42, rz=8).tour([(.02, 0), (.12, .015), (.115, .02), (0, .006)], 10)
    e = n.avec(mat='ecorce', teinte='sciage', usure=.4, mousse=.2).place(-.2 + .7 * graine, .05, -.44, ry=75, rx=-86)      # son éventail de palme, posé là : une feuille plissée, son manche
    bord = [(.18 * math.cos(a), .16 * math.sin(a), .012 * (k % 2)) for k, a in enumerate(math.radians(-70 + 320 * i / 14) for i in range(15))]
    for p, q in zip(bord, bord[1:]):
        e.poly([(0, -.15, .004), p, q])
    e.avec(mat='ecorce', teinte='bambou').tube([(0, -.34, .004), (0, -.10, .012)], .009, 5)
    return o


# --- Les sonneurs d'avant ---------------------------------------------------------------------------------------------------------------
def camp(nom, d, graine):
    """Où un sonneur a dormi : la natte, la couverture roulée, un feu dans une bassine, sa lanterne, son bol, les paquets vides du panier."""
    o = Objet(nom, d, .5)
    n = Rep(o, mat='vannerie', teinte='corde', usure=.45, mousse=.3)
    n.nappe(lambda s, t: (-1.0 + 2.0 * s, .010 + .02 * bruit(nom, round(5 * s), round(3 * t)) ** 2, .4 - .8 * t), 5, 3, 2, .8)
    t = Rep(o, mat='toile', teinte='kaki', usure=.4, mousse=.3)
    if graine:
        chiffon(t.place(.1, .015, .02, ry=6), 1.25, .66, nom, .11, 7)      # parti au milieu de la nuit
    else:
        rouleau(t.place(-.78, .015, 0, ry=90), .6, .11); Rep(o, mat='ecorce', teinte='corde').place(-.78, .125, .15, rx=90).tour([(.115, -.01), (.12, 0), (.115, .01)], 10)
    e = email(o).place(.35, 0, .85)                          # la bassine qui servait de foyer
    e.tour([(.13, 0), (.19, .10), (.21, .105), (.18, .10), (.12, .015), (0, .015)], 14); tas(Rep(o, mat='vase', teinte='charbon', mousse=.1).place(.35, .03, .85), .3, .3, .05, (nom, 'f'), 9, 2)
    b = Rep(o, mat='bois', teinte='charbon', usure=.3, mousse=.1)
    for k in range(4):
        b.place(.35, .06, .85, ry=50 * k, rz=14).barre((-.16, 0, 0), (.12, .02, 0), .028)
    l = Rep(o, mat='tole', teinte='laiton', usure=.5).place(-1.18, 0, .35)     # la lanterne de fer
    l.tour([(.075, 0), (.08, .05), (.045, .06), (0, .06)], 10); l.avec(mat='verre', teinte='porcelaine').tour([(.045, .06), (.055, .12), (.04, .19)], 9); l.tour([(.05, .19), (.06, .2), (.03, .25), (0, .25)], 9)
    l.tube([(-.075, .05, 0), (-.085, .16, 0), (-.05, .28, 0), (.05, .28, 0), (.085, .16, 0), (.075, .05, 0)], .004, 3)
    bol(porcelaine(o).place(.78, .0, .62), .07); baguette(Rep(o, mat='bois', teinte='brun').place(.95, .0, .66, ry=30)); baguette(Rep(o, mat='bois', teinte='brun').place(.96, .0, .69, ry=38))
    p = Rep(o, mat='toile', teinte='papier', usure=.6, mousse=.3)
    for k in range(4):                                       # les papiers bruns des colis, défaits
        chiffon(p.place(ALEA((nom, 'px'), k, -.6, 1.2), 0, ALEA((nom, 'pz'), k, .75, 1.35), ry=90 * bruit(nom, 'py', k)), .3, .24, (nom, k), .06, 4)
    c = Rep(o, mat='tole', teinte='laiton', usure=.25, mousse=.2)
    for k in range(14 if graine else 6):                     # des douilles
        c.place(ALEA((nom, 'cx'), k, -1.0, 1.2), .006, ALEA((nom, 'cz'), k, .5, 1.3), ry=360 * bruit(nom, 'cy', k), rz=90).tour([(0, -.02), (.006, -.02), (.006, .012), (.0045, .02)], 5)
    m = Rep(o, mat='bois', teinte='brun', usure=.5)          # une mailloche de gong au manche cassé
    if graine:
        q = m.place(-.35, .05, .72, ry=-28)
        q.tube([(-.02, 0, 0), (.24, -.03, 0)], .014, 5, bouts=True); q.avec(mat='toile', teinte='papier', usure=.6).place(-.08, 0, 0, rz=90).tour([(0, -.05), (.045, -.045), (.055, 0), (.045, .045), (0, .05)], 9)
    return o


COLLES = [n for n in CASES if not n.startswith('menu-')] + ['affiche-gardien-miroir']
def table_de_tri(d):
    """La table d'un sonneur : trois planches sur deux tréteaux, contre un mur, 1,5 × 0,78 × 0,8 m. Dessus, rien : c'est la place d'un lot. Dessous, une caissette vide."""
    o = Objet('table-tri', d, 0.5)
    b = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.03)
    for k in range(3):
        b.avec(ton=0.40 + 0.14 * bruit('tt', k)).bloc(-0.75 + 0.02 * k, 0.75 - 0.015 * k, 0.735, 0.775, -0.40 + 0.267 * k + 0.002, -0.133 + 0.267 * k - 0.002, 0.006, 'frgdhb', pas=1)
    for x in (-0.52, 0.52):
        b.avec(ton=0.36).boite(x - 0.04, x + 0.04, 0.66, 0.734, -0.37, 0.37, 'frgdb', long='w')
        for s in (-1, 1):
            for z in (-0.30, 0.30):
                b.avec(ton=0.38).barre((x + 0.16 * s, 0, z * 1.1), (x + 0.02 * s, 0.68, z), 0.05, 0.035)
            b.barre((x + 0.10 * s, 0.26, -0.33), (x + 0.10 * s, 0.26, 0.33), 0.03, 0.04)
    coffre(b.avec(teinte='brut', ton=0.44).place(0.06, 0, -0.08, ry=9), 0.52, 0.22, 0.36, 0.018, 'd')
    o.volume((0, 0.3875, 0), (1.5, 0.775, 0.8))
    return o


OBJETS = {
    'table-tri': table_de_tri,
    **{n: colle(n) for n in COLLES}, **SOLS, 'menus': menus,
    'cloison-lattes-a': lambda d: cloison('cloison-lattes-a', d, 0), 'cloison-lattes-b': lambda d: cloison('cloison-lattes-b', d, 1),
    'amas-a': lambda d: amas('amas-a', d, 0), 'amas-b': lambda d: amas('amas-b', d, 1), 'panneau-haut': lambda d: panneau('panneau-haut', d, .95, 1.85), 'panneau-carre': lambda d: panneau('panneau-carre', d, .72, .74),
    'cadres': cadres, 'jouets': jouets, 'berceau': berceau, 'etagere': etagere, 'remedes': remedes,
    'vente-tissus': sur_etal('vente-tissus', tissus), 'vente-vaisselle': sur_etal('vente-vaisselle', vaisselle), 'vente-sechoir': sur_etal('vente-sechoir', sechoir), 'vente-bazar': sur_etal('vente-bazar', bazar),
    'natte-vendeur-a': lambda d: natte_vendeur('natte-vendeur-a', d, 0), 'natte-vendeur-b': lambda d: natte_vendeur('natte-vendeur-b', d, 1),
    'camp-sonneur-a': lambda d: camp('camp-sonneur-a', d, 0), 'camp-sonneur-b': lambda d: camp('camp-sonneur-b', d, 1),
}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
_c = lambda *p: [n for n in COLLES if n.startswith(p)]
FICHES = [
    fiche('Tables de tri', ['table-tri'], 'les rues, tous les bâtiments', 'après', 'supposé', "Trois planches sur deux tréteaux, contre un mur. Les sonneurs y triaient ce qu'ils tiraient des ruines, debout, le dos couvert : le bois et le fer, la poudre au sec. Il y en a une par maison."),
    fiche('Peintures murales', _c('mur-'), 'les rues', 'avant, pendant, après', 'supposé', "Enseignes peintes, mise en garde du veilleur de nuit, flèche de l'abri ; puis « ne pas boire » au goudron, et la direction de l'autre rive."),
    fiche('Réclames', ['affiche-the', 'affiche-savon', 'affiche-baume', 'affiche-vapeur', 'affiche-petards'], 'les rues commerçantes, le quai', 'avant', 'supposé', "Thé, savon, baume, vapeurs du fleuve : collées bien avant, et jamais décollées. Un métier, jamais une marque."),
    fiche('Affiches de spectacle', ['affiche-opera', 'affiche-film'], "la rue du marché, l'auberge", 'avant', 'supposé', "L'opéra de la semaine et le film du soir. La dernière séance n'a pas eu lieu."),
    fiche('Estampes du nouvel an', ['affiche-carpe', 'affiche-coq', 'affiche-poisson', 'affiche-gardien', 'affiche-gardien-miroir'], 'les logements, le restaurant, la halle aux poissons', 'avant', 'supposé', "L'enfant à la carpe, le coq de la cuisine, la bonne pêche, et les deux gardiens de part et d'autre de la porte."),
    fiche('Affiches des consignes', ['affiche-veilleur', 'affiche-abri', 'affiche-eau', 'affiche-quai', 'affiche-sentinelle'], "les rues, le quai, près de l'abri", 'pendant, après', 'supposé', "Prendre garde au feu, courir à l'abri, bouillir l'eau. Des sonneurs ont repassé après : un gong entouré, un bol barré."),
    fiche('Photographies', ['photo-famille', 'photo-mariage'], 'les logements', 'avant', 'supposé', "Les gens d'ici, chez le photographe. Personne n'est revenu les chercher."),
    fiche('Avis de recherche', ['avis-0', 'avis-1', 'avis-2', 'avis-3'], "près de l'abri, la halle", 'pendant', 'supposé', "La semaine des malades, on a collé les visages de ceux qu'on ne trouvait plus. L'eau a emporté l'écriture."),
    fiche("Dessin d'enfant", ['enfants'], 'les logements, la cour au banian', 'avant', 'supposé', "À la craie, à hauteur d'enfant : la maison, les siens, le bateau."),
    fiche('Mains de vase', ['mains'], 'les rues, les logements', 'après', 'supposé', "Des goules se sont appuyées là en remontant du canal."),
    fiche('Comptes des sonneurs', ['comptes-a', 'comptes-b', 'comptes-c', 'gong', 'plan', 'bol', 'fleche'], "l'entrepôt, le restaurant, l'auberge, les logements", 'après', 'supposé', "Chaque sonneur a compté ses vagues par cinq, de sa main, et laissé au suivant ce qu'il savait : par où elles entrent, l'eau qu'on ne boit pas."),
    fiche('Campement de sonneur', ['camp-sonneur-a', 'camp-sonneur-b'], "l'entrepôt, l'auberge, le marché couvert", 'après', 'supposé', "Une natte, un feu dans une bassine, les papiers des colis. L'un a roulé sa couverture avant de partir. L'autre non."),
    fiche('Déchets des maisons', ['dechets-maison-a', 'dechets-maison-b', 'dechets-cuisine'], "les logements, l'auberge, le restaurant", 'pendant, après', 'supposé', "Ce que les pillards ont jeté en cherchant du riz : bols, linge, socques, bouteilles."),
    fiche('Déchets du marché', ['dechets-marche-a', 'dechets-marche-b'], 'le marché couvert, la halle aux poissons', 'pendant, après', 'supposé', "Paille, paniers écrasés, planches de caisses : un marché quitté en courant, que personne n'a balayé."),
    fiche("Chutes d'atelier", ['dechets-atelier'], 'les ateliers', 'avant, après', 'supposé', "Charbon, rognures de cuivre et de fer, un marteau tombé."),
    fiche('Déchets des rues', ['dechets-rue-a', 'dechets-rue-b'], 'les rues, le quai, la cour au banian', 'après', 'supposé', "L'eau les a poussés contre les murs et dans les coins ; les feuilles du banian par-dessus."),
    fiche('Amas contre un mur', ['amas-a', 'amas-b'], 'les rues, les salles', 'pendant, après', 'supposé', "La crue de la première nuit a poussé là tout ce qui flottait : volets, chaises, paniers, linge. Rien n'a bougé depuis."),
    fiche('Enseignes suspendues', ['panneau-haut', 'panneau-carre'], 'les rues', 'avant', 'supposé', "Une planche peinte sur ses deux faces, en travers du trottoir : le métier, jamais un nom."),
    fiche('Cloison de chambre', ['cloison-lattes-a', 'cloison-lattes-b'], "les logements, l'auberge", 'avant, après', 'supposé', "Les étages étaient coupés en chambres par des cloisons de lattes et de chaux. L'eau du toit les a défaites par le haut."),
    fiche('Menus de la maison de thé', ['menus'], 'le restaurant', 'avant', 'supposé', "Un plat par bande de papier, au mur près du fourneau."),
    fiche('Bonheur de porte', ['bonheur'], 'les logements', 'avant', 'supposé', "Le caractère du nouvel an sur son losange rouge. Personne ne l'a changé depuis."),
    fiche('Cadres', ['cadres'], 'les logements', 'avant', 'supposé', "Trois cadres de bois au mur, de travers. Les photographies ont pâli les premières."),
    fiche('Jouets', ['jouets'], 'les logements', 'avant', 'supposé', "Un cheval à roulettes, un tambourin, une toupie, un cerf-volant sans papier."),
    fiche('Berceau', ['berceau'], 'les logements', 'avant, pendant', 'supposé', "Versé, vide : on a pris l'enfant et laissé le reste."),
    fiche('Étagère de cuisine', ['etagere'], "les logements, le restaurant", 'avant, après', 'supposé', "Saumure, sauces, bols en pile. Une planche a lâché."),
    fiche("Meuble de l'herboriste", ['remedes'], 'le marché couvert', 'avant, pendant', 'supposé', "Un tiroir par plante. Dans la semaine des malades, on les a tous vidés."),
    fiche('Marchandises des étals', ['vente-tissus', 'vente-vaisselle', 'vente-sechoir', 'vente-bazar'], 'le marché couvert', 'avant', 'supposé', "Chaque étal vendait une chose : cotonnade, bols, poisson séché, parapluies de papier huilé. Les pillards voulaient du riz, ils ont laissé le reste."),
    fiche('Natte de vendeuse', ['natte-vendeur-a', 'natte-vendeur-b'], 'le marché couvert, la place du marché', 'avant', 'supposé', "Une paysanne vendait à même le sol : ses paniers plats, sa balance, son éventail de palme."),
]
