# Le village du temple (niveau 3, #123) : ce que ses habitants ont fait pousser, bricolé et dressé en quarante ans, et le faubourg mort qu'ils tiennent dehors.
# Mêmes conventions qu'objets_temple.py : le pied au milieu, y = 0 au sol, la longueur le long de x.
import math
from kit import NEUF, Objet, Rep, V, bruit, onde
from objets import perche
from objets_maison import chemise, fagot, louche, marteau, tabouret_bambou, table_bois
from objets_village import carre, face, lanterne, rangs

PI = math.pi


# --- Les jardins ---------------------------------------------------------------------------------------------------------------------------
def planche_de_terre(o, L=5.4, P=2.4, n=3):
    """Une planche de potager : des billons de terre noire. Rend (x, z) de chaque pied."""
    r = Rep(o, mat='vase', teinte='terre', usure=0.25, mousse=0.35, ton=0.34)
    for k in range(n):
        z = P * ((k + 0.5) / n - 0.5)
        r.nappe(lambda s, t: ((s - 0.5) * L, 0.17 * math.sin(PI * t) * (0.8 + 0.3 * onde(9 * s, k, o.nom)) * min(1, 8 * s, 8 * (1 - s)) + 0.004, z + (0.5 - t) * P / n * 0.94), 12, 4, L, P / n)
    return [(L * ((i + 0.5) / 10 - 0.5) + 0.12 * (bruit(o.nom, i, k) - 0.5), P * ((k + 0.5) / n - 0.5)) for k in range(n) for i in range(10)]


def potager_a(d):
    """Des choux."""
    o = Objet('potager-a', d)
    pieds = planche_de_terre(o)
    f = Rep(o, mat='feuille', teinte='herbe', ton=0.5)
    for k, (x, z) in enumerate(pieds):
        t = 0.7 + 0.5 * bruit('chou', k)
        if bruit('mange', k) < 0.08:
            continue
        for j in range(9):
            a, dedans = 2.4 * j + k, j > 5
            f.avec(ton=0.46 + 0.22 * dedans + 0.1 * bruit(k, j)).feuille((x, 0.13, z), (math.cos(a) * (0.35 if dedans else 1), 1.1 if dedans else 0.45, math.sin(a) * (0.35 if dedans else 1)), 0.2 * t, 0.27 * t, pli=0.4, souple=0.15)
    return o


def potager_b(d):
    """Des haricots, montés sur des perches croisées."""
    o = Objet('potager-b', d)
    pieds = planche_de_terre(o, n=2)
    p, f = Rep(o, mat='ecorce', teinte='bambou', ton=0.5), Rep(o, mat='feuille', teinte='vert', ton=0.42)
    for k in range(10):
        x = pieds[k][0]
        for s in (-1, 1):
            p.tube([(x, 0, s * 0.6), (x + 0.03, 1.75, -s * 0.08)], 0.016, 4)
            for j in range(9):
                t = (j + bruit(k, s, j)) / 9.5
                f.avec(ton=0.32 + 0.25 * bruit(k, j)).feuille((x, 1.7 * t, s * (0.6 - 0.66 * t)), (bruit(k, j, 'a') - 0.5, 0.1 - 0.4 * bruit(j, k), s * (0.4 + bruit(k, j, 'b'))), 0.15, 0.2, souple=0.3)
    p.tube([(-2.6, 1.68, 0), (2.6, 1.7, 0)], 0.02, 5)
    return o


def potager_c(d):
    """Des poireaux et des oignons ; un rang déjà arraché."""
    o = Objet('potager-c', d)
    f = Rep(o, mat='feuille', teinte='herbe', ton=0.55)
    for k, (x, z) in enumerate(planche_de_terre(o)):
        if k > 25:
            continue
        for j in range(7):
            a = 0.9 * j + k
            f.avec(ton=0.42 + 0.3 * bruit(k, j)).feuille((x + 0.02 * math.cos(a), 0.12, z + 0.02 * math.sin(a)), (0.45 * math.cos(a), 1, 0.45 * math.sin(a)), 0.045, 0.42 + 0.16 * bruit(j, k), pli=0.5, souple=0.35)
    return o


def riz(nom, L, P, d):
    """Un carré de rizière repiqué : des touffes en rangs, le pied sous l'eau. y = 0 : l'eau."""
    o = Objet(nom, d)
    f = Rep(o, mat='feuille', teinte='herbe', ton=0.55)
    nx, nz = round(L / 0.42), round(P / 0.42)
    for i in range(nx):
        for k in range(nz):
            x, z = L * ((i + 0.5) / nx - 0.5) + 0.08 * (bruit(nom, i, k) - 0.5), P * ((k + 0.5) / nz - 0.5) + 0.08 * (bruit(nom, k, i, 'z') - 0.5)
            for j in range(4):
                a = 1.57 * j + 6 * bruit(nom, i, k, 'a')
                f.avec(ton=0.44 + 0.24 * bruit(nom, i, k, j)).feuille((x, -0.06, z), (0.4 * math.cos(a), 1, 0.4 * math.sin(a)), 0.05, 0.5 + 0.2 * bruit(i, j, k), pli=0.5, souple=0.5)
    return o


def epouvantail(d):
    """Une veste sur deux bambous, une jarre fêlée pour tête, un chapeau de paille."""
    o = Objet('epouvantail', d)
    p = Rep(o, mat='ecorce', teinte='bambou', ton=0.5)
    p.tube([(0, -0.2, 0), (0.04, 1.75, 0)], 0.03, 6)
    p.tube([(-0.75, 1.38, 0), (0.75, 1.44, 0.02)], 0.022, 5, bouts=True)
    chemise(Rep(o, mat='toile', teinte='indigo', usure=0.65, ton=0.5).place(0.03, 1.41, 0), 0.5, 0.75, 'epou', 0.5)
    p.avec(mat='beton', teinte='terre', ton=0.55).place(0.04, 1.62, 0).tour([(0.05, 0), (0.12, 0.08), (0.13, 0.17), (0.07, 0.27), (0, 0.28)], 10)
    p.avec(mat='vannerie', teinte='corde', ton=0.6).place(0.05, 1.86, 0, rz=7).tour([(0.32, -0.04), (0.16, 0.06), (0, 0.19)], 14)
    p.avec(mat='vannerie', teinte='corde', ton=0.35).place(0.05, 1.86, 0, rz=7).tour([(0, 0.17), (0.16, 0.045), (0.32, -0.05)], 14)
    return o


def outils_jardin(d):
    """Houe, bêche, râteau et un arrosoir taillé dans un estagnon, appuyés contre une barre."""
    o = Objet('outils-jardin', d)
    m = Rep(o, mat='ecorce', teinte='bambou', ton=0.52)
    f = Rep(o, mat='tole', teinte='rouille', usure=0.4, ton=0.5)
    for s in (-0.8, 0.8):
        m.tube([(s, -0.1, -0.16), (s, 1.05, -0.16)], 0.035, 6)
    m.tube([(-0.95, 1.0, -0.16), (0.95, 1.02, -0.16)], 0.03, 6, bouts=True)
    for k, x in enumerate((-0.6, -0.25, 0.1, 0.45)):
        m.avec(teinte='noyer').tube([(x, 0.02, 0.2), (x + 0.05, 1.55, -0.2)], 0.017, 6, bouts=True)
        q = f.place(x, 0.0, 0.2, rx=-14)
        if k % 3 == 0:
            q.boite(-0.09, 0.09, 0.02, 0.05, 0.0, 0.2, 'fhgdb')
        elif k == 1:
            q.boite(-0.1, 0.1, 0.0, 0.3, -0.008, 0.008, 'frhgd')
        else:
            q.boite(-0.17, 0.17, 0.04, 0.07, -0.015, 0.015, 'frhbgd')
            for j in range(7):
                q.barre((-0.15 + 0.05 * j, 0.05, 0), (-0.15 + 0.05 * j, 0.03, 0.09), 0.009)
    e = f.avec(teinte='vert-de-gris').place(0.72, 0, 0.2)
    e.tour([(0, 0.01), (0.12, 0.01), (0.12, 0.3), (0.105, 0.3), (0.1, 0.05)], 12)
    e.tube([(0.11, 0.08, 0), (0.32, 0.34, 0)], [0.018, 0.03], 6)
    e.tube([(-0.11, 0.28, 0), (0, 0.44, 0), (0.11, 0.28, 0)], 0.01, 5)
    return o


def poulailler(d):
    """Une caisse de camion sur pilotis, un grillage, une échelle à poules, un toit de tôle. 3,2 × 2 m."""
    o = Objet('poulailler', d)
    b = Rep(o, mat='bois', teinte='peinture', usure=0.6, mousse=0.45, ton=0.5)
    for ry, l, p in ((0, 2.8, 1.5), (180, 2.8, 1.5), (90, 1.5, 2.8), (270, 1.5, 2.8)):
        face(b.place(ry=ry), l, 0.5, 1.5, p / 2, ('pou', ry), 0.22, manque=0.0)
    b.avec(teinte='charbon', ton=0.1, usure=NEUF).boite(-0.9, -0.45, 0.55, 1.05, 0.75, 0.775, 'f')
    e = b.avec(mat='ecorce', teinte='bambou')
    for x in (-1.3, 1.3):
        for z in (-0.65, 0.65):
            e.tube([(x, 0, z), (x, 0.55, z)], 0.05, 6)
    for s in (-0.13, 0.13):
        e.tube([(-0.67 + s, 0.0, 1.5), (-0.67 + s, 0.56, 0.78)], 0.018, 5)
    for k in range(6):
        t = (k + 0.5) / 6
        e.tube([(-0.84, 0.56 * t, 1.5 - 0.72 * t), (-0.5, 0.56 * t, 1.5 - 0.72 * t)], 0.012, 4, bouts=True)
    t = b.avec(mat='tole', teinte='rouille', usure=0.6)
    for k in range(4):
        x = -1.6 + 0.8 * k
        t.avec(teinte='acier' if k % 3 == 1 else 'rouille', ton=0.45 + 0.1 * bruit(k)).place(x + 0.4, 1.62, 0, rx=9).boite(-0.43, 0.43, 0, 0.02, -1.0, 1.0, 'fhbrgd')
    v = b.avec(mat='tole', teinte='acier', ton=0.4).place(0.62, 0, 0.785)        # la fenêtre grillagée
    for k in range(9):
        v.barre((-0.5 + 0.125 * k, 0.75, 0), (-0.5 + 0.125 * k, 1.35, 0), 0.008); v.barre((-0.5, 0.75 + 0.075 * k, 0), (0.5, 0.75 + 0.075 * k, 0), 0.008)
    return o


def poules(d):
    """Quatre poules qui grattent, et le grain qu'on leur a jeté."""
    o = Objet('poules', d)
    for k, (x, z, cap, picore) in enumerate(((-0.5, 0.1, 30, 1), (0.35, -0.4, 200, 0), (0.6, 0.55, 280, 1), (-0.15, 0.85, 100, 0))):
        r = Rep(o, mat='toile', teinte=('brun', 'ivoire', 'cuir', 'charbon')[k], usure=0.2, ton=0.55).place(x, 0, z, ry=cap)
        corps = lambda s, t: (0.075 * math.sin(PI * t) * math.cos(2 * PI * s), 0.24 + 0.085 * math.sin(PI * t) * math.sin(2 * PI * s) + 0.05 * abs(1 - 2 * t) ** 2, -0.17 + 0.33 * t)
        r.nappe(corps, 9, 7, 0.5, 0.4)
        tete = V((0, 0.12, 0.27)) if picore else V((0, 0.42, 0.17))
        r.tube([(0, 0.26, 0.1), (0, 0.24 if picore else 0.35, 0.18), tete], [0.05, 0.035, 0.026], 7, bouts=True)
        r.avec(teinte='laque', ton=0.7).tube([tete + V((0, 0.02, -0.02)), tete + V((0, 0.045, 0.01))], [0.008, 0.012], 4, bouts=True)
        r.avec(teinte='laiton', ton=0.6).tube([tete + V((0, -0.005, 0.02)), tete + V((0, -0.02 if picore else -0.008, 0.055))], [0.01, 0.002], 4)
        for j in range(5):
            r.feuille((0, 0.3, -0.14), (0.25 * (j - 2), 0.9, -0.7), 0.05, 0.17, souple=0.0)
        for s in (-1, 1):
            r.avec(teinte='laiton', ton=0.45).tube([(s * 0.03, 0.18, 0), (s * 0.035, 0, 0.01), (s * 0.04, 0.004, 0.05)], 0.006, 4)
    g = Rep(o, mat='bois', teinte='neuf', ton=0.8)
    for k in range(40):
        a, l = 6.28 * bruit('grain', k), 0.9 * bruit('grain', k, 'l') ** 0.5
        g.place(l * math.cos(a), 0, 0.3 + l * math.sin(a), ry=360 * bruit(k)).boite(-0.008, 0.008, 0, 0.008, -0.004, 0.004, 'fhgd')
    return o


def claies(nom, d, quoi):
    """Trois claies de bambou sur tréteaux bas, garnies de grain ou d'herbes qui sèchent."""
    o = Objet(nom, d)
    b = Rep(o, mat='ecorce', teinte='bambou', ton=0.5)
    herbe = quoi == 'herbes'
    for k, x in enumerate((-1.35, 0, 1.35)):
        y = 0.75 if herbe else 0.32
        for s in (-1, 1):
            b.tube([(x - 0.62, y, s * 0.8), (x + 0.62, y + 0.01, s * 0.8)], 0.03, 6, bouts=True)
            for q in (-0.5, 0.5):
                b.tube([(x + q, 0, s * 0.8), (x + q, y, s * 0.8)], 0.028, 5)
        b.avec(mat='vannerie', teinte='corde', ton=0.55).place(x, y + 0.03, 0).boite(-0.6, 0.6, 0, 0.03, -0.9, 0.9, 'frhbgd')
        if herbe:
            f = b.avec(mat='feuille', teinte=('herbe', 'pourri', 'vert')[k])
            for j in range(46):
                a = 6.28 * bruit(k, j)
                f.avec(ton=0.35 + 0.3 * bruit(j)).feuille((x + 1.05 * (bruit(k, j, 'x') - 0.5), y + 0.07, 1.6 * (bruit(k, j, 'z') - 0.5)), (math.cos(a), 0.15, math.sin(a)), 0.08, 0.2, souple=0.05)
        else:
            b.avec(mat='coton', teinte='neuf', usure=0.1, mousse=0.0, ton=0.72).nappe(lambda s, t: (x + 1.08 * (s - 0.5), y + 0.065 + 0.05 * onde(5 * s, 9 * t, (nom, k)) * min(1, 6 * s, 6 - 6 * s) * min(1, 9 * t, 9 - 9 * t), 1.66 * (0.5 - t)), 8, 12, 1.1, 1.66)
    return o


def mortier_riz(d):
    """Le mortier de pierre et son pilon à bascule, deux vans, un tas de balle."""
    o = Objet('mortier-riz', d)
    p = Rep(o, mat='dalle', teinte='brut', ton=0.5)
    p.place(0.85, 0, 0).tour([(0.34, 0), (0.38, 0.2), (0.33, 0.42), (0.26, 0.42), (0.14, 0.2), (0, 0.17)], 16)
    b = p.avec(mat='bois', teinte='noyer', ton=0.55)
    b.bloc(-1.1, 1.0, 0.62, 0.74, -0.07, 0.07, 0.02)
    b.tube([(0.86, 0.7, 0), (0.86, 0.2, 0)], [0.05, 0.075], 8, bouts=True)
    for s in (-1, 1):
        b.bloc(-0.35, -0.22, 0, 0.72, s * 0.12 - 0.04, s * 0.12 + 0.04, 0.015)
    v = p.avec(mat='vannerie', teinte='corde', ton=0.6)
    for x, z in ((0.1, 0.75), (-0.75, 0.6)):
        v.place(x, 0, z).tour([(0, 0.02), (0.34, 0.03), (0.4, 0.1), (0.38, 0.1), (0.32, 0.045), (0, 0.035)], 16)
    v.avec(mat='coton', teinte='neuf', mousse=0, ton=0.78).place(0.1, 0.04, 0.75).tour([(0.3, 0), (0.16, 0.07), (0, 0.09)], 12)
    v.avec(mat='coton', teinte='corde', mousse=0, ton=0.6).place(1.1, 0, 0.85).tour([(0.4, 0), (0.22, 0.13), (0, 0.19)], 12)
    return o


def meule(d):
    """Une meule de paille de riz autour de son mât, entamée d'un côté."""
    o = Objet('meule', d)
    r = Rep(o, mat='vannerie', teinte='corde', usure=0.35, mousse=0.3, ton=0.55)
    f = lambda s, t: (1.0 - 0.28 * max(0, math.cos(2 * PI * s)) ** 4 * (t < 0.6)) * (0.98 + 0.07 * onde(9 * s, 7 * t, 'meule'))
    prof = lambda t: (1.12 + 0.12 * math.sin(PI * min(1, t / 0.6))) if t < 0.6 else 1.24 * (1 - ((t - 0.6) / 0.4) ** 1.4)
    r.nappe(lambda s, t: (prof(t) * f(s, t) * math.cos(-2 * PI * s), 2.3 * t, prof(t) * f(s, t) * math.sin(-2 * PI * s)), 26, 12, 7, 3)
    for k in range(150):
        a, t = 6.28 * bruit('m', k), 0.95 * bruit('m', k, 't')
        q = prof(t)
        r.avec(mat='feuille', teinte='corde', ton=0.5 + 0.3 * bruit(k)).feuille((q * math.cos(a), 2.3 * t + 0.1, q * math.sin(a)), (math.cos(a) * 0.5, -1, math.sin(a) * 0.5), 0.05, 0.4, souple=0.2)
    r.avec(mat='ecorce', teinte='bambou').tube([(0, 2.1, 0), (0.05, 2.95, 0)], 0.035, 6, bouts=True)
    return o


def herbe_haute(d):
    """Une grande touffe d'herbes folles : le faubourg que personne ne coupe plus."""
    o = Objet('herbe-haute', d)
    f = Rep(o, mat='feuille', teinte='herbe', ton=0.4)
    for k in range(70):
        a, l = 6.28 * bruit('hh', k), 0.75 * bruit('hh', k, 'l') ** 0.5
        b = 6.28 * bruit('hh', k, 'b')
        f.avec(ton=0.3 + 0.32 * bruit('hh', k, 't'), teinte='pourri' if k % 6 == 0 else 'herbe').feuille((l * math.cos(a), -0.02, l * math.sin(a)), (0.45 * math.cos(b), 1, 0.45 * math.sin(b)), 0.045, 0.45 + 0.6 * bruit('hh', k, 'h'), pli=0.5, souple=0.8)
    return o


# --- La cour ---------------------------------------------------------------------------------------------------------------------------------
def tabouret_table(d):
    """La table de la ferme : trois bols, deux tabourets, un panier de légumes."""
    o = Objet('tabouret-table', d)
    r = Rep(o, mat='bois', teinte='noyer', usure=0.4, ton=0.55)
    table_bois(r)
    for x, z in ((-0.9, 0.2), (0.95, -0.1)):
        tabouret_bambou(r.place(x, 0, z, mat='ecorce', teinte='bambou'))
    return o


def table_longue(d):
    """La table commune : trois vantaux de porte bout à bout sur des caisses, des bancs, vingt couverts dépareillés. 4,4 × 1,2 m."""
    o = Objet('table-longue', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.45, ton=0.6)
    for k, t in enumerate(('peinture', 'laque', 'brun')):
        x = -1.46 + 1.46 * k
        b.avec(teinte=t, ton=0.55).bloc(x - 0.72, x + 0.72, 0.7, 0.76, -0.42, 0.42, 0.012)
    for x in (-1.6, 0, 1.6):
        b.avec(ton=0.4).bloc(x - 0.22, x + 0.22, 0, 0.7, -0.28, 0.28, 0.015)
    for s in (-1, 1):
        b.avec(teinte='noyer').bloc(-2.0, 2.0, 0.4, 0.45, s * 0.5 - 0.11 + s * 0.03, s * 0.5 + 0.08 + s * 0.03, 0.01)
        for x in (-1.7, 0, 1.7):
            b.bloc(x - 0.04, x + 0.04, 0, 0.4, s * 0.53 - 0.08, s * 0.53 + 0.06, 0.01)
        for k in range(8):
            x = -1.9 + 0.54 * k + 0.1 * bruit('c', s, k)
            b.avec(mat='faience', teinte=('email', 'porcelaine', 'verre-bleu')[k % 3], usure=0.15, ton=0.7).place(x, 0.76, s * 0.27).tour([(0.03, 0), (0.035, 0.012), (0.07, 0.06), (0.064, 0.06), (0.03, 0.02), (0, 0.018)], 12)
            for q in (0, 0.018):
                b.avec(mat='ecorce', teinte='bambou').tube([(x + 0.09 + q, 0.768, s * 0.17), (x + 0.1 + q, 0.768, s * 0.37)], 0.004, 4)
    m = b.avec(mat='tole', teinte='charbon', usure=0.35, ton=0.4).place(0.1, 0.76, 0)
    m.tour([(0.12, 0), (0.2, 0.08), (0.21, 0.2), (0.195, 0.2), (0.18, 0.09), (0, 0.07)], 16)
    m.avec(mat='coton', teinte='neuf', mousse=0, ton=0.8).place(0, 0.13, 0).tour([(0.19, 0), (0, 0.04)], 14)
    return o


def lampions_table(d):
    """Deux perches et une corde de lampions, au-dessus de la table commune."""
    o = Objet('lampions-table', d)
    p = Rep(o, mat='ecorce', teinte='bambou', ton=0.5)
    for s in (-1, 1):
        p.tube([(s * 2.7, -0.2, 0), (s * 2.62, 2.9, 0)], 0.04, 6, bouts=True)
    corde = lambda x: 2.75 - 0.35 * (1 - (x / 2.6) ** 2)
    p.avec(mat='ecorce', teinte='corde').tube([(x, corde(x), 0) for x in (-2.62, -1.5, -0.5, 0.5, 1.5, 2.62)], 0.012, 4)
    for x in (-1.6, 0, 1.6):
        lanterne(p.place(x, corde(x) - 0.03, 0), ('lt', x), 0.17)
    return o


def guirlande(d):
    """Une corde de lampions en travers de la cour, de perche à perche : douze mètres."""
    o = Objet('guirlande', d)
    p = Rep(o, mat='ecorce', teinte='bambou', ton=0.5)
    for s in (-1, 1):
        p.tube([(s * 6.1, -0.2, 0), (s * 6.0, 4.2, 0)], 0.05, 6, bouts=True)
        p.avec(teinte='corde').tube([(s * 6.0, 4.1, 0), (s * 6.7, 0, 0.5)], 0.012, 4)
    corde = lambda x: 4.1 - 0.9 * (1 - (x / 6) ** 2)
    p.avec(teinte='corde').tube([(x, corde(x), 0) for x in range(-6, 7)], 0.012, 4)
    for k in range(5):
        x = -4 + 2 * k
        lanterne(p.place(x, corde(x) - 0.03, 0), ('gu', k), 0.2)
    return o


def abri(d):
    """Une toile de voile rapiécée sur quatre bambous, 4,4 m sur 3,4 : ceux arrivés les derniers logent dessous."""
    o = Objet('abri-toile', d)
    p = Rep(o, mat='ecorce', teinte='bambou', ton=0.5)
    haut = lambda x, z: 2.5 - 0.35 * z / 1.7 - 0.22 * (1 - (x / 2.2) ** 2) * (1 - (z / 1.7) ** 2)
    for x in (-2.2, 2.2):
        for z in (-1.7, 1.7):
            p.tube([(x * 1.02, -0.1, z * 1.02), (x, haut(x, z) + 0.12, z)], 0.04, 6, bouts=True)
            p.avec(teinte='corde').tube([(x, haut(x, z), z), (x * 1.35, 0, z * 1.25)], 0.01, 3)
    for z in (-1.7, 1.7):
        p.tube([(-2.3, haut(2.2, z), z), (2.3, haut(2.2, z), z)], 0.03, 6, bouts=True)
    lais = ('coton-ecru', 'corde', 'brun', 'corde')
    for k, t in enumerate(lais):
        r = p.avec(mat='toile', teinte=t, usure=0.5, mousse=0.15, ton=0.5 + 0.1 * bruit('ab', k))
        x0 = -2.2 + 1.1 * k
        for s in (1, -1):
            r.nappe(lambda u, v: ((x := x0 + 1.12 * (u if s > 0 else 1 - u)), haut(x, (z := 1.75 - 3.5 * v)) + 0.03 * s - 0.03, z), 4, 8, 1.1, 3.5)
    return o


def linge_cour(d):
    """La lessive de la cour, sur une corde de huit mètres entre deux perches fourchues."""
    o = Objet('linge-cour', d)
    p = Rep(o, mat='ecorce', teinte='bambou', ton=0.5)
    for s in (-1, 0, 1):
        p.tube([(s * 4, -0.1, 0), (s * 3.96, 2.6, 0)], 0.035, 6, bouts=True)
    corde = lambda x: 2.5 - 0.22 * (1 - ((abs(x) - 2) / 2) ** 2)
    p.avec(teinte='corde').tube([(0.5 * k, corde(0.5 * k), 0) for k in range(-8, 9)], 0.01, 4)
    x, k = -3.8, 0
    while x < 3.5:
        l, h = 0.55 + 0.8 * bruit('ln', k), 0.7 + 0.8 * bruit('lh', k)
        if not (x < 0 < x + l):
            r = p.avec(mat='toile', teinte=('indigo', 'coton-ecru', 'chair', 'coton-vert', 'brun')[int(5 * bruit('lt', k))], usure=0.35, mousse=0.0, ton=0.5 + 0.15 * bruit('lo', k))
            for s in (1, -1):
                r.nappe(lambda u, v: ((a := x + l * (u if s > 0 else 1 - u)), corde(a) - h * (1 - v), 0.06 * math.sin(5 * a + k) * (1 - v) + 0.004 * s), 5, 4, l, h)
        x, k = x + l + 0.1 + 0.15 * bruit('le', k), k + 1
    return o


def jardin_cour(d):
    """Quatre rangs de dalles levés, un muret de briques de récupération : des légumes au milieu de la cour."""
    o = Objet('jardin-cour', d)
    r = Rep(o, mat='brique', teinte='brut', usure=0.6, mousse=0.35, ton=0.5)
    L, P = 3.8, 1.7
    for k in range(3):
        for s in (-1, 1):
            for j in range(16):
                if k < 2 or bruit('jb', j, s) > 0.3:
                    r.avec(ton=0.38 + 0.24 * bruit('jt', j, k, s)).place(-L / 2 + L * (j + 0.5 + 0.5 * (k % 2)) / 16.5, 0.09 * k, s * P / 2, ry=5 * (bruit('jr', j, k, s) - 0.5)).bloc(-0.11, 0.11, 0, 0.085, -0.055, 0.055, 0.006)
            for j in range(7):
                r.avec(ton=0.38 + 0.24 * bruit('ju', j, k, s)).place(s * L / 2, 0.09 * k, -P / 2 + P * (j + 0.5) / 7, ry=90).bloc(-0.11, 0.11, 0, 0.085, -0.055, 0.055, 0.006)
    r.avec(mat='vase', teinte='terre', ton=0.34).nappe(lambda s, t: ((s - 0.5) * L, 0.2 + 0.03 * onde(8 * s, 5 * t, 'jc'), (0.5 - t) * P), 8, 4, L, P)
    f = r.avec(mat='feuille', teinte='herbe')
    for k in range(26):
        x, z = L * ((k % 13 + 0.5) / 13 - 0.5) * 0.94, (0.38 if k < 13 else -0.38)
        haut = 0.75 if k >= 13 else 0.3
        for j in range(9):
            a = 2.4 * j + k
            f.avec(ton=0.4 + 0.25 * bruit(k, j, 'jf')).feuille((x, 0.2 + haut * 0.5 * (j / 9), z), (math.cos(a), 1.0, math.sin(a)), 0.13, haut * 0.8, souple=0.5)
    return o


def fagots(d):
    """Du bois de coupe rangé contre un mur : fagots en bas, bûches fendues dessus."""
    o = Objet('fagots', d)
    r = Rep(o, mat='ecorce', teinte='brun', ton=0.45)
    for k, (x, y) in enumerate(((-0.7, 0), (0, 0), (0.7, 0), (-0.35, 0.44), (0.36, 0.44))):
        fagot(r.place(x, y, 0), 1.1, 0.25, ('fg', k))
    for k in range(9):
        r.avec(ton=0.35 + 0.3 * bruit('bu', k)).place(-0.75 + 0.18 * k, 0.94, 0.05 * bruit(k)).tube([(0, 0, -0.32), (0, 0, 0.32)], 0.08, 6, bouts=True)
    return o


def etal_marchande(d):
    """Le comptoir de la marchande : deux malles, une planche, des bocaux, des boîtes de balles, une balance."""
    o = Objet('etal-marchande', d)
    b = Rep(o, mat='bois', teinte='cuir', usure=0.45, ton=0.5)
    for x in (-0.95, 0.95):
        b.bloc(x - 0.42, x + 0.42, 0, 0.78, -0.28, 0.28, 0.03)
        for y in (0.2, 0.6):
            b.avec(mat='tole', teinte='laiton').boite(x - 0.425, x + 0.425, y - 0.025, y + 0.025, -0.285, 0.285, 'frgd')
    b.avec(teinte='brun', ton=0.62).bloc(-1.5, 1.5, 0.78, 0.84, -0.36, 0.36, 0.015)
    b.avec(mat='toile', teinte='indigo', usure=0.5).nappe(lambda s, t: (-1.2 + 1.5 * s, 0.845 - 0.42 * max(0, t - 0.3) / 0.7, 0.15 + 0.225 * min(1, t / 0.3) + 0.012 * math.sin(20 * s) * t), 14, 5, 1.5, 0.7, souple=lambda s, t: 0.3 * t)
    for k in range(6):
        b.avec(mat='faience', teinte=('verre-vert', 'verre-bleu', 'verre-jaune')[k % 3], usure=0.1, ton=0.6).place(-1.3 + 0.2 * k, 0.84, -0.2).tour([(0.06, 0), (0.07, 0.04), (0.07, 0.17), (0.045, 0.2), (0.05, 0.23), (0, 0.235)], 10)
    for k in range(7):
        b.avec(mat='toile', teinte=('laque', 'kaki', 'papier')[k % 3], usure=0.3, ton=0.6).place(0.35 + 0.17 * (k % 5), 0.84 + 0.09 * (k // 5), -0.08, ry=12 * (bruit('bte', k) - 0.5)).boite(-0.07, 0.07, 0, 0.085, -0.05, 0.05, 'frhgd')
    l = b.avec(mat='tole', teinte='laiton', usure=0.2).place(1.15, 0.84, 0.05)
    l.tube([(0, 0, 0), (0, 0.42, 0)], 0.012, 6); l.tube([(-0.24, 0.4, 0), (0.24, 0.42, 0)], 0.009, 5, bouts=True)
    l.tour([(0.1, 0), (0.09, 0.02), (0, 0.025)], 12)
    for s in (-1, 1):
        l.place(s * 0.23, 0.14, 0).tour([(0, 0), (0.09, 0.012), (0.1, 0.03), (0.09, 0.025), (0, 0.012)], 12)
        for a in (0, 2.1, 4.2):
            l.tube([(s * 0.23 + 0.095 * math.cos(a), 0.17, 0.095 * math.sin(a)), (s * 0.23, 0.41, 0)], 0.003, 3)
    return o


def treteaux(d):
    """Un madrier pris sur deux tréteaux, une scie dedans, un rabot, des clous redressés."""
    o = Objet('treteaux', d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.4, ton=0.5)
    for x in (-1.0, 1.0):
        b.bloc(x - 0.05, x + 0.05, 0.62, 0.72, -0.45, 0.45, 0.012)
        for s in (-1, 1):
            for q in (-1, 1):
                b.barre((x + q * 0.18, 0, s * 0.4), (x, 0.66, s * 0.34), 0.06, 0.04)
    b.avec(teinte='sciage', usure=0.15, ton=0.75).bloc(-1.6, 1.5, 0.72, 0.84, -0.14, 0.14, 0.01)
    m = b.avec(mat='tole', teinte='acier', usure=0.2, ton=0.6)
    m.place(0.45, 0.8, 0, ry=90, rz=24).boite(-0.4, 0.4, 0, 0.12, -0.002, 0.002, 'fr')
    b.avec(teinte='noyer').place(0.45, 0.8, 0, ry=90, rz=24).bloc(0.38, 0.52, -0.02, 0.14, -0.015, 0.015, 0.008)
    b.avec(teinte='noyer').bloc(-0.9, -0.62, 0.84, 0.91, -0.035, 0.035, 0.01)
    marteau(b.place(-0.3, 0.86, 0.02, rz=90, ry=30))
    return o


def copeaux(d):
    """La sciure et les chutes au pied de l'établi."""
    o = Objet('copeaux', d)
    r = Rep(o, mat='bois', teinte='sciage', usure=0.1, ton=0.75)
    for k in range(110):
        a, l = 6.28 * bruit('cp', k), 1.5 * bruit('cp', k, 'l') ** 0.6
        q = r.avec(ton=0.6 + 0.3 * bruit(k)).place(l * math.cos(a), 0, 0.8 * l * math.sin(a), ry=360 * bruit(k, 'r'))
        if k % 4:
            q.tube([(0, 0.004, 0), (0.03, 0.03, 0), (0.06, 0.012, 0.01)], 0.006, 3)
        else:
            q.boite(-0.09, 0.09 * bruit(k, 'b'), 0, 0.02, -0.025, 0.025, 'frhgd')
    return o


def porte_en_chantier(d):
    """Une porte du premier mur, à plat sur deux cales : la moitié de ses rondins remplacés par du bois neuf."""
    o = Objet('porte-en-chantier', d)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.5, ton=0.5)
    for x in (-1.1, 1.1):
        b.bloc(x - 0.1, x + 0.1, 0, 0.28, -1.2, 1.2, 0.02)
    for u in (-1.5, 0, 1.5):
        b.bloc(u - 0.07, u + 0.07, 0.28, 0.42, -1.4, 1.4, 0.015)
    for k in range(11):
        z = -1.25 + 0.25 * k
        neuf = k in (3, 4, 7, 9)
        if k != 5:
            b.avec(teinte='sciage' if neuf else 'noyer', usure=0.1 if neuf else 0.5, ton=0.75 if neuf else 0.5).tube([(-1.55, 0.35, z), (1.55, 0.36, z)], 0.052, 7, bouts=True)
    return o


def tuiles_plomb(d):
    """Des gouttières de plomb aplaties, et le creuset où l'on coule les balles."""
    o = Objet('tuiles-plomb', d)
    t = Rep(o, mat='tole', teinte='bleui', usure=0.2, ton=0.6)
    for k in range(6):
        t.place(-0.35, 0.03 * k, 0.05 * bruit(k), ry=14 * (bruit('pl', k) - 0.5)).boite(-0.5, 0.5, 0, 0.022, -0.16, 0.16, 'frhgd')
    c = t.avec(teinte='charbon').place(0.55, 0, 0)
    c.tour([(0.13, 0), (0.17, 0.1), (0.18, 0.26), (0.16, 0.26), (0.14, 0.12), (0, 0.1)], 14)
    louche(c.place(0.12, 0.27, 0, rz=70))
    return o


def cabine_toilette(d):
    """La cabine de toilette : trois paravents de bambou, un fût d'eau de pluie sur son échafaud, une pomme d'arrosoir. 3 × 2 m."""
    o = Objet('cabine-toilette', d)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.4, mousse=0.45, ton=0.5)
    for ry, l, p in ((180, 3.0, 2.0), (90, 2.0, 3.0), (270, 2.0, 3.0), (0, 1.7, 2.0)):
        q = b.place(ry=ry) if ry else b.place(-0.65, 0, 0)
        for k, (u, v) in enumerate(rangs(l, 0.08)):
            q.avec(ton=0.4 + 0.2 * bruit(ry, k)).tube([((u + v) / 2, 0.05, p / 2 - 0.05), ((u + v) / 2, 1.85 + 0.05 * bruit(k, ry), p / 2 - 0.05)], 0.036, 5, bouts=True)
        for y in (0.4, 1.5):
            q.avec(teinte='corde').tube([(-l / 2, y, p / 2), (l / 2, y, p / 2)], 0.02, 4)
    for x in (0.55, 1.3):
        for z in (-0.8, -0.1):
            b.tube([(x, 0, z), (x, 2.05, z)], 0.05, 6)
    b.avec(mat='bois', teinte='brun').bloc(0.4, 1.45, 2.05, 2.12, -0.95, 0.05, 0.01)
    f = b.avec(mat='tole', teinte='vert-de-gris', usure=0.55).place(0.93, 2.12, -0.45)
    f.tour([(0.28, 0), (0.3, 0.02), (0.29, 0.28), (0.3, 0.3), (0.29, 0.56), (0.3, 0.6), (0.27, 0.6), (0.27, 0.5), (0, 0.5)], 16)
    f.tube([(0, 0.05, 0.28), (0, 0.02, 0.45), (0, -0.2, 0.45)], 0.02, 6)
    b.avec(mat='toile', teinte='drap', usure=0.5).nappe(lambda s, t: (0.25 + 1.2 * s, 1.8 - 1.5 * t, 0.96 + 0.03 * math.sin(18 * s)), 12, 4, 1.2, 1.5, souple=lambda s, t: 0.4 * t)
    return o


# --- Le premier mur et le faubourg -----------------------------------------------------------------------------------------------------------
def chevaux_de_frise(d):
    """Une poutre hérissée de bambous taillés, basse, de travers."""
    o = Objet('chevaux-de-frise', d)
    r = Rep(o, mat='ecorce', teinte='brun', usure=0.5, ton=0.42)
    r.tube([(-1.8, 0.5, 0), (0, 0.54, 0.02), (1.8, 0.48, 0)], 0.075, 8, bouts=True)
    for k in range(15):
        x, a = -1.7 + 0.243 * k, (0.75 if k % 2 else -0.75) + 0.3 * (bruit('cf', k) - 0.5)
        v = V((0.12 * (bruit(k) - 0.5), math.cos(a), math.sin(a)))
        r.avec(teinte='bambou', ton=0.45 + 0.2 * bruit(k, 't')).tube([V((x, 0.52, 0)) - v * 0.72, V((x, 0.52, 0)) + v * 0.6, V((x, 0.52, 0)) + v * 0.85], [0.026, 0.026, 0.004], 6)
    return o


def rempart(nom, L, H, d):
    """Le premier mur : ce que quarante ans ont apporté devant la porte. Des portes de maisons, des tôles, des charrettes dressées, un flanc d'autobus, tenus par des pieux ;
    plein sur toute sa hauteur, et fermé aux deux bouts. Dehors en -z, l'épaisseur du bloc."""
    o = Objet(nom, d)
    b = Rep(o, mat='bois', teinte='brun', usure=0.55, mousse=0.45, ton=0.45)
    # Derrière les pièces, un fond continu : jamais un jour, jamais une face qui manque.
    b.avec(teinte='noyer', ton=0.3).boite(-L / 2, L / 2, 0, H - 0.12, -0.1, 0.1, 'frhgd', pas=1.5)
    for s in (0, 180):
        q = b.place(ry=s)
        x, k = -L / 2, 0
        while x < L / 2 - 0.05:
            c = lambda *a: bruit(nom, s, k, *a)
            sorte = int(c('s') * 5)
            l = min((0.95, 1.5, 1.2, 2.0, 0.8)[sorte], L / 2 - x)
            if L / 2 - x - l < 0.4:
                l = L / 2 - x
            m, h = x + l / 2, H - 0.05 - 0.3 * c('h')
            p = q.place(m, 0, 0.1, rz=2.5 * (c('p') - 0.5))
            if sorte in (0, 4):                              # une porte de maison, debout, ses panneaux et sa peinture
                p.avec(teinte=('peinture', 'jade', 'laque', 'ocre')[int(c('t') * 4)], ton=0.55).boite(-l / 2, l / 2, 0, min(h, 2.2), 0, 0.05, 'fhgd')
                for y0, y1 in ((0.25, 0.95), (1.1, 1.95)):
                    p.avec(teinte='noyer', ton=0.4).boite(-l * 0.32, l * 0.32, y0, y1, 0.045, 0.054, 'f')
                p.avec(mat='tole', teinte='rouille', usure=0.6).boite(-l / 2, l / 2, min(h, 2.2) - 0.05, h, 0.0, 0.03, 'fhgd')
            elif sorte in (1, 3):                            # des tôles ondulées, l'une sur l'autre
                for j in range(2):
                    t = p.avec(mat='tole', teinte=('acier', 'rouille', 'vert-de-gris')[int(c('c', j) * 3)], usure=0.5 + 0.3 * c('u', j), ton=0.5)
                    y0, y1 = j * h * 0.48, (j + 1) * h * 0.5
                    n = max(4, round(l / 0.12))
                    t.nappe(lambda a, v: ((a - 0.5) * l, y0 + (y1 - y0) * v, 0.045 + 0.02 * j + 0.014 * math.cos(PI * n * a)), 2 * n, 1, l, y1 - y0)
            else:                                            # des planches de charrette et de plancher, en travers
                for j, (y0, y1) in enumerate(rangs(h, 0.24)):
                    p.avec(ton=0.35 + 0.3 * c('pl', j), teinte='brun' if c('b', j) > 0.25 else 'peinture').boite(-l / 2, l / 2, y0 + h / 2 + 0.008, y1 + h / 2 - 0.008, 0, 0.035 + 0.02 * c('e', j), 'fhbgd')
            x, k = x + l, k + 1
        for j, (u, v) in enumerate(rangs(L, 2.2)):           # les pieux qui tiennent tout, et leurs liens
            u += 0.12
            q.avec(mat='ecorce', teinte='brun', ton=0.4).tube([(u, -0.2, 0.2), (u + 0.04, H + 0.25 * bruit(nom, s, j), 0.18), (u + 0.04, H + 0.25 * bruit(nom, s, j) + 0.22, 0.18)], [0.075, 0.065, 0.01], 7)
            for y in (0.8, 1.9):
                q.avec(mat='ecorce', teinte='corde').place(u + 0.02, y, 0.19).tour([(0.085, 0), (0.092, 0.05), (0.085, 0.1)], 8)
    b.avec(teinte='noyer', ton=0.45).boite(-L / 2, L / 2, H - 0.14, H, -0.16, 0.16, 'frhbgd', pas=1.5)
    for s in (-1, 1):                                        # les bouts, vus dans les portes : un madrier
        b.avec(teinte='brun', ton=0.5).bloc(s * L / 2 - 0.09 - 0.09 * (s > 0), s * L / 2 + 0.09 - 0.09 * (s > 0), 0, H, -0.2, 0.2, 0.02)
    return o


def mur_ruine(nom, L, H, ep, d):
    """Un pan de maison sans toit : brique grise, enduit tombé, une crête brisée ; ses bouts pleins."""
    o = Objet(nom, d)
    r = Rep(o, mat='enduit', teinte='peinture', usure=0.7, mousse=0.55, ton=0.5)
    creux = lambda u: H - 0.05 - 0.6 * onde(0.55 * (u + 40), 1, nom) - 0.2 * bruit(nom, round(u * 2))
    r.place(0, 0, ep / 2).mur(L, H, ep, lambda u, y: 1 if y < creux(u) else 2, dos={'mat': 'brique', 'teinte': 'ciment'}, u0=-L / 2, cu=L / max(1, round(L / 0.5)), cy=H / round(H / 0.25)) if L > 0.6 else r.boite(-L / 2, L / 2, 0, H, -ep / 2, ep / 2, 'frhgd')
    b = r.avec(mat='brique', teinte='brut', usure=0.6)
    for k in range(int(L * 4)):
        b.avec(ton=0.35 + 0.3 * bruit(k)).place(L * (bruit(nom, k, 'x') - 0.5), 0, (0.3 + 0.5 * bruit(nom, k, 'z')) * (1 if k % 2 else -1), ry=360 * bruit(nom, k)).bloc(-0.11, 0.11, 0, 0.055, -0.05, 0.05, 0.008)
    return o


def poteau_halle(nom, H, d):
    o = Objet(nom, d)
    r = Rep(o, mat='bois', teinte='brun', usure=0.6, ton=0.45)
    r.bloc(-0.12, 0.12, 0, H, -0.12, 0.12, 0.02, 'frgdh')
    r.avec(mat='dalle', teinte='brut').bloc(-0.2, 0.2, 0, 0.25, -0.2, 0.2, 0.02, 'frgdh')
    return o


def facade(nom, L, H, d):
    """Une façade de rue dont on ne voit que l'avant : boutique murée en bas, étages percés de fenêtres noires, crête brisée. Dehors en +z."""
    o = Objet(nom, d)
    r = Rep(o, mat='enduit', teinte='peinture', usure=0.72, mousse=0.55, ton=0.42)
    n = max(1, round(L / 3.2))
    large = L / n
    def etat(u, y):
        k = int((u + L / 2) / large)
        a, e = (u + L / 2) % large - large / 2, y % 3.3
        crete = H - 2.2 * onde(0.35 * (u + 30), 2, nom) - 0.4 * bruit(nom, round(u * 2))
        if y > crete:
            return 2
        if y > 3.3 and abs(a) < 0.62 and 0.95 < e < 2.5:
            return 0
        if y < 3.3 and abs(a) < 1.05 and 0 < e < 2.5 and bruit(nom, k, 'b') > 0.45:
            return 0
        return 2 if onde(0.8 * u + 9, 0.8 * y, (nom, 'trou')) > 0.93 and y > 2 else 1
    r.mur(L, H, 0.3, etat, dos={'mat': 'brique', 'teinte': 'ciment'}, u0=-L / 2, cu=0.5, cy=0.25)
    r.avec(mat='bois', teinte='charbon', usure=NEUF, ton=0.06).boite(-L / 2, L / 2, 0, H - 2.4, -1.6, -1.5, 'f', pas=6)
    for k in range(n):
        x = -L / 2 + large * (k + 0.5)
        r.avec(mat='beton', ton=0.45).boite(x - large / 2, x + large / 2, 3.12, 3.32, 0, 0.12, 'fhb')
        if bruit(nom, k, 'v') > 0.4 and H > 6:
            r.avec(mat='bois', teinte='jade', usure=0.6).place(x + 0.9, 4.25, 0.03, rz=6 * (bruit(nom, k) - 0.5)).boite(-0.3, 0.3, 0, 1.5, 0, 0.04, 'fhbgd')
    f = r.avec(mat='feuille', teinte='vert', ton=0.32)
    for k in range(int(L * 9)):
        x, y = L * (bruit(nom, k, 'lx') - 0.5), H * 0.75 * bruit(nom, k, 'ly') ** 2
        if onde(0.5 * x + 7, 0, (nom, 'l')) > 0.52:
            f.feuille((x, y, 0.03), (bruit(k) - 0.5, -0.5, 0.35), 0.26, 0.36, souple=0.4)
    return o


def eboulement(d):
    """La rue bouchée au nord : une maison entière versée en travers. 12 × 4 m, 4,2 de haut."""
    o = Objet('eboulement-rue', d)
    r = Rep(o, mat='brique', teinte='brut', usure=0.65, mousse=0.5, ton=0.42)
    r.avec(mat='vase', teinte='terre').nappe(lambda s, t: (12.4 * (s - 0.5), 4.1 * (1 - abs(2 * t - 1) ** 1.6) * (0.75 + 0.35 * onde(5 * s, 3 * t, 'eb')) * min(1, 6 * s + 0.4, 6 - 6 * s + 0.4) - 0.1, 5.6 * (0.5 - t)), 22, 12, 12, 8)
    for k in range(120):
        s, t = bruit('ebx', k), 0.08 + 0.5 * bruit('ebz', k)
        y = 4.1 * (1 - abs(2 * t - 1) ** 1.6) * (0.75 + 0.35 * onde(5 * s, 3 * t, 'eb')) * min(1, 6 * s + 0.4, 6 - 6 * s + 0.4) - 0.1
        q = r.avec(ton=0.35 + 0.3 * bruit(k)).place(12.4 * (s - 0.5), y, 5.6 * (0.5 - t), ry=360 * bruit(k, 'r'), rz=50 * (bruit(k, 'z') - 0.5), rx=30)
        g = 1 + 2.4 * (k % 9 == 0)
        (q.avec(mat='enduit', teinte='peinture') if k % 3 == 0 else q).bloc(-0.2 * g, 0.2 * g, -0.1, 0.07 * g, -0.13 * g, 0.13 * g, 0.02)
    b = r.avec(mat='bois', teinte='brun', ton=0.4)
    for k in range(9):
        x = -5 + 1.2 * k
        b.tube([(x, 0.6 + 2 * bruit('po', k), 2.0), (x + 1.4 * (bruit('po', k, 'x') - 0.5), 3.4 + 1.6 * bruit('po', k, 'h'), -0.4)], 0.09, 6, bouts=True)
    return o


# --- Au-delà : ce qu'on voit du village sans jamais y aller ------------------------------------------------------------------------------------
def maison_rive(nom, d):
    """Une maison de l'autre rive du canal, vue à trente mètres : brique grise, pignon arrondi, noire dedans."""
    o = Objet(nom, d)
    L, P, H = 7 + 4 * bruit(nom, 'l'), 6, 3.4 + 3.3 * int(2 * bruit(nom, 'h'))
    r = Rep(o, mat='brique', teinte='ciment', usure=0.55, mousse=0.5, ton=0.42)
    for ry, l, p in ((0, L, P), (180, L, P), (90, P, L), (270, P, L)):
        q = r.place(ry=ry)
        q.boite(-l / 2, l / 2, -1.2, H, p / 2 - 0.1, p / 2, 'f', pas=3)
        for k, (u, v) in enumerate(rangs(l, 2.6)):
            for y in ((0.0, 3.6) if H > 5 else (0.0,)):
                m = (u + v) / 2
                q.avec(mat='bois', teinte='charbon', usure=NEUF, ton=0.06).boite(m - 0.45, m + 0.45, y + (0 if k == 0 and y == 0 else 0.9), y + 2.1, p / 2, p / 2 + 0.02, 'f')
    t = r.avec(mat='tuile', teinte='jade' if bruit(nom, 't') > 0.5 else 'charbon', ton=0.45)
    for s in (0, 180):
        t.place(ry=s).rect((-L / 2, H - 0.05, P / 2 + 0.4), (L / 2, H - 0.05, P / 2 + 0.4), (-L / 2, H + 1.7, 0), 2.5)
    for x in (-1, 1):
        g = lambda s: 1.9 * (1 - abs(2 * s - 1)) + 0.35 + 0.9 * max(0, 1 - (abs(2 * s - 1) / 0.4) ** 4) ** 0.5
        for tour in (0, 1):
            r.nappe(lambda s, v: (x * L / 2 + (0.12 if tour else -0.12), H - 0.3 + (g(s) + 0.3) * v, P * 0.56 * (1 - 2 * s) * (1 if tour else -1)), 20, 1, P, 2)
    return o


def colline(nom, d):
    """Le flanc de la colline, d'un seul tenant, 60 m de long sur 26 de profondeur : il monte de 9 m vers -z. y = 0 : à son pied, en z = 0."""
    o = Objet(nom, d)
    r = Rep(o, mat='mousse', teinte='herbe', usure=0.2, mousse=0.85, ton=0.3)
    h = lambda s, t: (9 * t ** 1.15 + 1.6 * onde(7 * s, 4 * t, nom) * t) * (1 if 0 < t else 0)
    r.nappe(lambda s, t: (60 * (s - 0.5), h(s, t) - 0.1, -26 * t), 30, 13, 30, 14)
    f = r.avec(mat='feuille', teinte='herbe')
    for k in range(420):
        s, t = bruit(nom, k, 's'), bruit(nom, k, 't') ** 1.6
        a = 6.28 * bruit(nom, k, 'a')
        f.avec(ton=0.26 + 0.24 * bruit(nom, k)).feuille((60 * (s - 0.5), h(s, t) - 0.15, -26 * t), (0.5 * math.cos(a), 1, 0.5 * math.sin(a)), 0.4, 0.9 + 0.8 * bruit(k, 'l'), souple=0.5)
    return o


def perche_lanterne(d):
    """Un bambou planté, un bras, une lanterne : le chemin des gens du village, la nuit."""
    o = Objet('perche-lanterne', d)
    p = Rep(o, mat='ecorce', teinte='bambou', ton=0.5)
    p.tube([(0, -0.2, 0), (0.02, 2.7, 0)], 0.035, 6, bouts=True)
    p.tube([(-0.12, 2.52, 0), (0.62, 2.62, 0)], 0.022, 5, bouts=True)
    p.tube([(0.02, 2.2, 0), (0.36, 2.58, 0)], 0.016, 5)
    lanterne(p.place(0.5, 2.6, 0), 'pl', 0.2)
    return o


def brasero(d):
    """Un fût coupé, percé, plein de braises, sur trois pierres : le feu des gardes, et ce qui montre la route la nuit."""
    o = Objet('brasero', d)
    f = Rep(o, mat='tole', teinte='rouille', usure=0.7, ton=0.45)
    for a in (0.3, 2.4, 4.5):
        f.avec(mat='dalle', teinte='brut').place(0.2 * math.cos(a), 0, 0.2 * math.sin(a)).bloc(-0.1, 0.1, 0, 0.12, -0.08, 0.08, 0.02)
    f.tour([(0.24, 0.12), (0.28, 0.14), (0.28, 0.4), (0.295, 0.42), (0.28, 0.44), (0.28, 0.72), (0.26, 0.72), (0.25, 0.6)], 14)
    f.avec(mat='vase', teinte='orange', usure=0, mousse=0, ton=1.0).place(0, 0.58, 0).tour([(0.26, 0), (0.14, 0.07), (0, 0.09)], 12)
    for k in range(9):
        a = 0.7 * k
        f.avec(mat='ecorce', teinte='orange' if k % 3 == 0 else 'charbon', ton=0.8 if k % 3 == 0 else 0.15).tube([(0.16 * math.cos(a), 0.6, 0.16 * math.sin(a)), (0.1 * math.cos(a + 2.5), 0.78 + 0.14 * bruit('br', k), 0.1 * math.sin(a + 2.5))], 0.028, 5, bouts=True)
    return o


OBJETS = {'potager-a': potager_a, 'potager-b': potager_b, 'potager-c': potager_c, 'epouvantail': epouvantail, 'outils-jardin': outils_jardin, 'poulailler': poulailler, 'poules': poules,
          'claies-riz': lambda d: claies('claies-riz', d, 'riz'), 'claies-herbes': lambda d: claies('claies-herbes', d, 'herbes'), 'mortier-riz': mortier_riz, 'meule': meule, 'herbe-haute': herbe_haute,
          'tabouret-table': tabouret_table, 'table-longue': table_longue, 'lampions-table': lampions_table, 'fagots': fagots, 'guirlande': guirlande, 'abri-toile': abri, 'linge-cour': linge_cour, 'jardin-cour': jardin_cour, 'etal-marchande': etal_marchande, 'treteaux': treteaux, 'copeaux': copeaux,
          'porte-en-chantier': porte_en_chantier, 'tuiles-plomb': tuiles_plomb, 'cabine-toilette': cabine_toilette, 'chevaux-de-frise': chevaux_de_frise, 'eboulement-rue': eboulement, 'perche-lanterne': perche_lanterne, 'brasero': brasero}
