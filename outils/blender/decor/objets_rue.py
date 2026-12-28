# Les objets du dehors : le quai et le poste de l'armée, l'entrepôt, la halle et le marché, la place et les rues, et ce que le jeu casse.
# D'après docs/ (l'époque) et des photos regardées, jamais copiées. Chaque fonction rend un Objet dessiné autour de son pied, pour une
# destruction d de 0 à 1. Cotes imposées par le plan : largeur x, hauteur y, profondeur z, en mètres.
import math
from mathutils import Matrix
from kit import Objet, Rep, V, bruit, onde
from objets import baquet, caisse, eclat, panier_tresse

BOIS = ('brun', 'noyer', 'brun', 'noyer', 'pourri')     # du bois de toutes provenances


# --- Pièces communes ---------------------------------------------------------------------------------------------------------------
def fer_de(r, **k):
    return r.avec(mat='rouille', teinte='brut', **k)


def axe(r, a, b, tour=0):
    """Repère couché le long de a → b : x suit la ligne, y reste au plus près de la verticale. Rend aussi la longueur."""
    a, b = V(a), V(b)
    t = (b - a).normalized()
    z = t.cross(V((0, 1, 0)) if abs(t.y) < 0.95 else V((0, 0, 1))).normalized()
    M = Matrix((t, z.cross(t), z)).transposed().to_4x4()
    M.translation = a
    q = r.avec()
    q.M = r.M @ M @ Matrix.Rotation(math.radians(tour), 4, 'X')
    return q, (b - a).length


def latte(r, a, b, l, e, tour=0, faces='frgdhb'):
    """Planche de section l (debout) × e entre deux points, bouts fermés."""
    q, L = axe(r, a, b, tour)
    q.boite(0, L, -l / 2, l / 2, -e / 2, e / 2, faces)


def canne(r, a, b, ray=0.03, n=5, pas=0.7):
    """Bambou léger : un renflement par nœud."""
    a, b = V(a), V(b)
    L, t = (b - a).length, (b - a).normalized()
    pts, rs, k = [a], [ray], pas * (0.3 + 0.6 * bruit(r.o.nom, a[:], b[:]))
    while k < L - 0.08:
        pts += [a + t * k, a + t * (k + 0.05)]
        rs += [ray * 1.28, ray]
        k += pas
    r.tube(pts + [b], rs + [ray * 0.92], n, bouts=True)


def rond(R, n=16, voile=0.0):
    """Points d'un cercle dans le plan x, y."""
    return [(R * math.cos(a), R * math.sin(a), voile * math.sin(2 * a)) for a in (2 * math.pi * k / n for k in range(n + 1))]


def peau(r, S, trou=None, gigue=0.0, dos=False):
    """Tôle, natte ou coque tendue sur des sections S[i][j] ; trou(i, j) : la case manque ; gigue : bords de trou déchirés.
    Dehors : (i croissant) × (j croissant), ou l'inverse si dos."""
    n, m = len(S) - 1, len(S[0]) - 1
    if trou and gigue:
        vide = {(i, j) for i in range(n) for j in range(m) if trou(i, j)}
        def coin(i, j):                                      # un nœud au bord d'un trou glisse vers un voisin
            p = V(S[i][j])
            if any((i - a, j - b) in vide for a in (0, 1) for b in (0, 1)):
                for c, (u, w) in enumerate((((i + 1) if i < n else i - 1, j), (i, (j + 1) if j < m else j - 1))):
                    p = p + (V(S[u][w]) - V(S[i][j])) * gigue * (bruit(r.o.nom, i, j, c) - (0.5 if 0 < (i, j)[c] < (n, m)[c] else 0))
            return p
        S = [[coin(i, j) for j in range(m + 1)] for i in range(n + 1)]
    d = lambda p, q: (V(p) - V(q)).length
    U, W = [0], [0]
    for i in range(n):
        U.append(U[-1] + max(d(S[i][j], S[i + 1][j]) for j in range(m + 1)))
    for j in range(m):
        W.append(W[-1] + max(d(S[i][j], S[i][j + 1]) for i in range(n + 1)))
    ch = r.charte()
    for i in range(n):
        for j in range(m):
            if trou and trou(i, j):
                continue
            q = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            for t in ((0, 2, 1), (0, 3, 2)) if dos else ((0, 1, 2), (0, 2, 3)):
                k = [q[x] for x in t]
                P = [V(S[a][b]) for a, b in k]
                if (P[1] - P[0]).cross(P[2] - P[0]).length > 1e-7:
                    r.tri(ch, P, [(U[a], W[b]) for a, b in k])


def tas(r, L, P, H, cle, n=12, m=3):
    """Petit tas rond posé sur y = 0, au bord irrégulier."""
    def f(s, t):
        k = round(s * n) % n
        q = (1 - t) * (0.8 + 0.3 * bruit(cle, k))
        a = 2 * math.pi * k / n
        return q * L / 2 * math.cos(a), H * (1 - min(1, q)) ** 0.8 * (0.8 + 0.4 * bruit(cle, k, round(t * m)) * (t < 1)), -q * P / 2 * math.sin(a)
    r.nappe(f, n, m, 1.6 * (L + P), (L + P) / 4)


def coussin(r, L, H, P, cle, vide=0.0, n=8, m=4):
    """Sac de toile couché sur y = 0 ; vide : la part affaissée d'un côté."""
    g = lambda x: math.copysign(abs(x) ** 0.6, x)
    def f(s, t):
        a, b = 2 * math.pi * s, math.pi * t
        x, y, z = g(math.cos(a)) * g(math.sin(b)), -g(math.cos(b)), -g(math.sin(a)) * g(math.sin(b))
        k = 1 - vide * (0.55 + 0.45 * x)
        bosse = 0.10 * H * math.sin(5 * x + 3 * z + 9 * bruit(cle)) * (y > -0.5)
        return x * L / 2, max(0.004, (y * 0.5 + 0.5) * H * k + bosse), z * P / 2 * (1 + 0.12 * math.sin(4 * x + 7 * bruit(cle, 1)))
    G = [[V(f(i / n, j / m)) for j in range(m)] for i in range(n + 1)]                          # l'image suit les longueurs vraies : ni pli serré, ni toile étirée
    tour = lambda i: sum((max((G[k + 1][j] - G[k][j]).length for j in range(m))) for k in range(i))
    haut_de = lambda i, j: sum((G[i][k + 1] - G[i][k]).length for k in range(j))
    U, W, ch = [tour(i) for i in range(n + 1)], [[haut_de(i, j) for j in range(m)] for i in range(n + 1)], r.charte()
    for i in range(n):
        for j in range(m - 1):
            q = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            for t in ((0, 1, 2), (0, 2, 3)):
                k = [q[x] for x in t]
                if (G[k[1][0]][k[1][1]] - G[k[0][0]][k[0][1]]).cross(G[k[2][0]][k[2][1]] - G[k[0][0]][k[0][1]]).length > 1e-7:
                    r.tri(ch, [G[x][y] for x, y in k], [(U[x], W[x][y]) for x, y in k])
    ch, haut, c = r.charte(), [V(f(k / n, (m - 1) / m)) for k in range(n + 1)], V(f(0, 1))      # le dessus déplié à plat, sinon la trame tourne en rond
    for k in range(n):
        t = (haut[k], haut[k + 1], c)
        if (t[1] - t[0]).cross(t[2] - t[0]).length > 1e-7:
            r.tri(ch, t, [(p.x, -p.z) for p in t])


def chiffon(r, L, P, H, cle, n=5):
    """Linge en tas mou, posé à plat."""
    c = lambda x: math.sin(math.pi * x)
    r.nappe(lambda s, t: ((s - 0.5) * L * (0.85 + 0.3 * bruit(cle, round(t * n))), 0.008 + H * c(s) ** 0.6 * c(t) ** 0.6 * (0.45 + 0.8 * bruit(cle, round(s * n), round(t * n))),
                          (0.5 - t) * P * (0.85 + 0.3 * bruit(cle, 'z', round(s * n)))), n, n, L, P)


def coffre(r, L, H, P, e=0.02, manque=()):
    """Boîte ouverte dessus, cinq planches ; manque : lettres des côtés arrachés."""
    r.boite(-L / 2, L / 2, 0, e, -P / 2, P / 2, 'hb')
    for c, k in (('f', (-L / 2, L / 2, 0, H, P / 2 - e, P / 2)), ('r', (-L / 2, L / 2, 0, H, -P / 2, -P / 2 + e)),
                 ('g', (-L / 2, -L / 2 + e, 0, H, -P / 2 + e, P / 2 - e)), ('d', (L / 2 - e, L / 2, 0, H, -P / 2 + e, P / 2 - e))):
        if c not in manque:
            r.boite(*k, 'frhgd' if c in 'fr' else 'gdh')


def debout(r, x0, x1, y0, y1, z, e, haut=0.0, bas=0.0):
    """Planche debout ; haut, bas : longueur de l'éclat pointu là où elle a cassé."""
    r.boite(x0, x1, y0, y1, z - e / 2, z + e / 2, 'frgdhb', long='y')
    p = x0 + (x1 - x0) * (0.2 + 0.6 * bruit(r.o.nom, x0, y0, 'p'))
    for h, y, s in ((haut, y1, 1), (bas, y0, -1)):
        if h:
            A, B = (x0, x1) if s > 0 else (x1, x0)
            r.poly([(A, y, z + e / 2), (B, y, z + e / 2), (p, y + s * h, z)])
            r.poly([(B, y, z - e / 2), (A, y, z - e / 2), (p, y + s * h, z)])


def pneu(r, R, l, sol):
    """Roue de camion ou de voiture, axe z ; pneu à plat : écrasé à `sol` mètres sous l'axe. Jante de tôle vers +z."""
    P = ((-0.36, 0.6), (-0.5, 0.86), (-0.34, 1), (0.34, 1), (0.5, 0.86), (0.36, 0.6))
    S = []
    for a in (2 * math.pi * k / 16 for k in range(17)):
        S.append([(q * R * math.cos(a), max(-sol, q * R * math.sin(a)), w * l * (1.22 if q * R * math.sin(a) < -sol * 0.86 else 1)) for w, q in P])
    peau(r.avec(mat='toile', teinte='charbon', usure=0.5, ton=0.35), S)
    j = r.place(rx=90, mat='tole', teinte='brun', usure=0.8, ton=0.4)
    j.tour([(0.64 * R, l * 0.34), (0.5 * R, l * 0.12), (0.26 * R, l * 0.14), (0.22 * R, l * 0.36), (0, l * 0.38)], 10)
    j.avec(ton=0.35).tour([(0, -l * 0.2), (0.64 * R, -l * 0.34)], 10)


def roue_bois(r, R, l, n, cle, d):
    """Roue de charrette, axe z : jante de bois, bandage de fer, moyeu tourné."""
    a, b = R - 0.075, R - 0.012
    r.place(rx=90).tour([(a, -l / 2), (b, -l / 2), (b, l / 2), (a, l / 2), (a, -l / 2)], 16)
    fer_de(r).place(rx=90).tour([(b, -l / 2 - 0.004), (R, -l / 2 - 0.004), (R, l / 2 + 0.004), (b, l / 2 + 0.004)], 16)
    for k in range(n):
        q = 2 * math.pi * (k + 0.3) / n
        if bruit(cle, 'r', k) > 0.28 * d:
            r.barre((0.05 * math.cos(q), 0.05 * math.sin(q), 0), ((a + 0.01) * math.cos(q), (a + 0.01) * math.sin(q), 0), 0.036)
    r.place(rx=90).tour([(0, -0.11), (0.05, -0.11), (0.08, -0.04), (0.08, 0.04), (0.05, 0.11), (0, 0.11)], 8)


def roue_velo(r, R, cle, d, voile=0.0):
    """Roue de vélo, axe z ; quelques rayons sont partis."""
    r.avec(mat='toile', teinte='charbon', ton=0.35).tube(rond(R - 0.02, 16, voile), 0.02, 4)
    f = fer_de(r)
    f.tube(rond(R - 0.047, 16, voile), 0.011, 3)
    for k in range(14):
        a = 2 * math.pi * k / 14
        if bruit(cle, k) > 0.35 * d:
            f.tube([(0, 0, 0.03 * (-1) ** k), ((R - 0.05) * math.cos(a), (R - 0.05) * math.sin(a), voile * math.sin(2 * a))], 0.0075, 3)
    f.tube([(0, 0, -0.06), (0, 0, 0.06)], 0.024, 6, bouts=True)


def fond(r, R):
    """Le dessous d'un récipient couché : vu du dehors, il prend la lumière du dehors."""
    r.tour([(0, -0.002), (R, -0.002)], 12)


def chaine(r, a, b, l=0.075):
    """Chaîne : des maillons plats, un sur deux tourné d'un quart."""
    a, b = V(a), V(b)
    n = max(1, round((b - a).length / l))
    for k in range(n):
        latte(r, a + (b - a) * (k / n), a + (b - a) * ((k + 1.25) / n), 0.034, 0.013, 90 * (k % 2), 'frhb')


# --- Le quai et le poste de l'armée ------------------------------------------------------------------------------------------------
def sacs_de_sable(d):
    """Muret de sacs en arc aplati, 3 × 1 × 0,8 ; un bout éventré, son sable en tas."""
    o = Objet('sacs-de-sable', d, 0.6)
    t = Rep(o, mat='toile', teinte='pourri', usure=0.25, mousse=0.5)
    z = lambda x: 0.21 - 0.40 * (x / 1.5) ** 2
    for j in range(6):
        for k in range(5 if j % 2 == 0 else 4):
            x = (k - 2 if j % 2 == 0 else k - 1.5) * 0.585
            if x > 1.45 - 0.34 * j * d or bruit('sab', j, k) < 0.10 * d * (j > 3):
                continue
            n = lambda c: bruit('sab', j, k, c)
            a = math.degrees(math.atan(0.533 * x / 1.5))
            coussin(t.place(x, 0.158 * j - 0.01, z(x) + 0.04 * (n('z') - 0.5), ry=a + 10 * (n('a') - 0.5), rz=5 * d * (n('r') - 0.5), ton=0.36 + 0.28 * n('t'),
                            teinte=('pourri', 'kaki', 'pourri', 'papier')[int(4 * n('c'))]), 0.66, 0.20, 0.38, (j, k), 0.35 * d * (n('v') > 0.6), 8, 3)
    tas(Rep(o, mat='enduit', teinte='ocre', usure=0.3, mousse=0.5, ton=0.36).place(1.0, -0.01, 0.02), 1.05, 0.8, 0.44 * d + 0.05, 'sable', 14, 4)      # le sable qui a coulé
    for x, w, a in ((1.05, 0.2, 20), (0.72, 0.26, -35)):     # deux sacs vides
        chiffon(t.place(x, 0.36 * d * (x > 1) + 0.04, w - 0.12, ry=a), 0.5, 0.3, 0.07, x, 4)
    o.volume((-0.95, 0.48, 0.05), (1.1, 0.96, 0.62)); o.volume((0.05, 0.48, 0.2), (0.9, 0.96, 0.42)); h = max(0.54, 0.96 - 0.47 * d)
    o.volume((1.0, h / 2, 0.02), (1.0, h, 0.7))
    return o


def barbele(d):
    """Deux chevalets de rondins et leur fil barbelé, 3 × 1,1 × 0,8 ; l'un a versé."""
    o = Objet('barbele', d, 0.6)
    b, f = Rep(o, mat='ecorce', teinte='brun', usure=0.6), Rep(o, mat='rouille')
    def fil(q, pts, cle):
        P = [V(p) for p in pts]
        for a, c in zip(P, P[1:]):
            m = [a, a + (c - a) * 0.35 + V((0, -0.05 - 0.05 * bruit(cle, a[:]), 0.03)), a + (c - a) * 0.7 + V((0, -0.05, -0.02)), c]
            q.tube(m, 0.008, 3)
            for u, v in zip(m, m[1:]):
                n = max(1, round((v - u).length / 0.17))
                for k in range(n):
                    p, g = u + (v - u) * ((k + 0.5) / n), 6.28 * bruit(cle, k, u[:])
                    w = V((0.35, math.cos(g), math.sin(g))) * 0.036
                    q.poly([p - w + V((0.006, 0.006, 0)), p + w, p - w - V((0.006, 0.006, 0))])
    def chevalet(q, cle, couche):                            # couche : le croisillon de droite s'est ouvert, la traverse touche presque terre
        y1 = 0.17 if couche else 0.60
        canne(q, (-0.72, 0.60, 0), (0.70, y1, 0), 0.04, 6, 9)
        for x in (-0.55, 0.55):
            for s in (-1, 1):
                plat = couche and x > 0
                q.tube([(x + 0.04 * s, 0.03 * plat, -0.38 * s), (x + 0.04 * s, 0.36 if plat else 1.08, (0.38 if plat else 0.33) * s)], [0.042, 0.034], 6, bouts=True)
            h = y1 - 0.6 if x > 0 else 0
            q.avec(teinte='pourri').tube([(x - 0.07, h + 0.55, 0.06), (x + 0.07, h + 0.63, 0.07), (x + 0.07, h + 0.65, -0.07), (x - 0.07, h + 0.55, -0.06), (x - 0.07, h + 0.55, 0.06)], 0.013, 3)
        g = fer_de(q)
        c = lambda s, y, w: (0.59 * s, y * (0.33 if couche and s > 0 else 1), w * (1.1 if couche and s > 0 else 1))
        fil(g, [c(-1, 1.0, 0.31), c(1, 1.0, 0.31), c(-1, 0.75, 0.13), c(1, 0.30, 0.17), c(-1, 0.22, 0.24)], (cle, 1))
        fil(g, [c(-1, 0.98, -0.31), c(1, 1.0, -0.31), c(-1, 0.6, -0.05), c(1, 0.22, -0.24), c(-1, 0.3, -0.18)], (cle, 2))
        if d < 0.7 or cle == 'a':
            fil(g, [c(-1, 1.0, 0.31), c(1, 0.98, -0.31)], (cle, 3))
    v = d > 0.4
    chevalet(b.place(-0.75, 0, 0, ry=3), 'a', False)
    chevalet(b.place(0.76, 0, 0, ry=-4), 'b', v)
    fil(f, [(-0.2, 1.0, 0.3), (0.12, 0.45, 0.32), (0.3, 0.06, 0.34), (0.75, 0.02, 0.36)], 'c')
    o.volume((-0.75, 0.54, 0), (1.5, 1.08, 0.78)); o.volume((0.38, 0.5, 0), (0.76, 1.0, 0.78)); o.volume((1.13, 0.22 if v else 0.54, 0), (0.74, 0.44 if v else 1.08, 0.8))
    return o


def valise(r, L, E, P, teinte):
    """Valise de carton bouilli couchée à plat : coins de tôle, deux fermoirs, une poignée côté +z."""
    c = r.avec(mat='toile', teinte=teinte, usure=0.6)
    c.bloc(-L / 2, L / 2, 0, E, -P / 2, P / 2, 0.022)
    c.avec(teinte='cuir', ton=0.3).boite(-L / 2 - 0.004, L / 2 + 0.004, E * 0.56, E * 0.56 + 0.016, -P / 2 - 0.004, P / 2 + 0.004, 'frgd')
    f = r.avec(mat='tole', teinte='laiton', usure=0.7, ton=0.35)
    for a in (-1, 1):
        for b in (-1, 1):
            f.boite(a * (L / 2 - 0.015) - 0.019, a * (L / 2 - 0.015) + 0.019, -0.002, E + 0.004, b * (P / 2 - 0.015) - 0.019, b * (P / 2 - 0.015) + 0.019, 'frgdh')
        f.boite(a * L * 0.27 - 0.022, a * L * 0.27 + 0.022, E * 0.42, E * 0.74, P / 2, P / 2 + 0.012, 'fgdh')
    r.avec(mat='toile', teinte='cuir', ton=0.35).tube([(-0.065, E * 0.5, P / 2), (-0.05, E * 0.5, P / 2 + 0.045), (0.05, E * 0.5, P / 2 + 0.045), (0.065, E * 0.5, P / 2)], 0.011, 4)


def valises(d):
    """Le tas de bagages abandonné, 1,8 × 0,7 × 1 : malle, valises, ballots de toile éventrés."""
    o = Objet('valises', d, 0.6)
    r = Rep(o, mousse=0.5)
    m = r.place(-0.48, 0, -0.2, ry=6)                        # la malle de bois ferrée
    m.avec(mat='bois', teinte='noyer', usure=0.6).bloc(-0.38, 0.38, 0, 0.36, -0.23, 0.23, 0.015)
    for u in (-0.25, 0.25):
        fer_de(m).boite(u - 0.022, u + 0.022, 0, 0.368, -0.238, 0.238, 'frh')
    fer_de(m).boite(-0.045, 0.045, 0.19, 0.29, 0.23, 0.245, 'fgdhb')
    valise(r.place(-0.42, 0.37, -0.2, ry=-14), 0.62, 0.17, 0.40, 'brun')
    valise(r.place(-0.55, 0.545, -0.19, ry=11, ton=0.42), 0.48, 0.14, 0.32, 'cuir')
    valise(r.place(-0.3, 0.19, 0.27, ry=-10, rx=-67, ton=0.55), 0.58, 0.16, 0.40, 'papier')      # adossée à la malle, tombée sur le flanc
    q = r.place(0.42, 0, 0.27, ry=-24, mat='toile', teinte='brun', usure=0.6)      # la valise ouverte, vidée
    coffre(q, 0.56, 0.10, 0.36, 0.015)
    coffre(q.place(0, 0.10, -0.19, rx=-104 if d > 0.4 else -80).place(0, -0.09, 0.19), 0.56, 0.09, 0.36, 0.015)
    chiffon(q.place(0.02, 0.03, 0.02, teinte='indigo'), 0.5, 0.32, 0.12, 'v1'); chiffon(q.place(0.12, 0.0, 0.24, ry=30, teinte='drap'), 0.42, 0.24, 0.07, 'v2')
    t = r.avec(mat='toile', usure=0.65)
    corde = r.avec(mat='ecorce', teinte='pourri')
    for x, z, a, L, H, P, te, v in ((0.36, -0.24, 12, 0.72, 0.42, 0.44, 'indigo', 0.2 * d), (0.72, 0.02, 70, 0.55, 0.30, 0.34, 'ciment', 0.75 * d), (0.32, -0.22, -20, 0.5, 0.26, 0.34, 'drap', 0.1)):
        y = 0.35 if te == 'drap' else 0
        b = t.place(x, y, z, ry=a, teinte=te)
        coussin(b, L, H, P, te, v, 10, 5)
        if te != 'ciment':
            for u in (-0.13, 0.13):
                corde.place(x, y, z, ry=a).tube([(u, H * 0.5, P * 0.52), (u, H * 1.0, P * 0.25), (u, H * 1.0, -P * 0.25), (u, H * 0.5, -P * 0.52)], 0.012, 3)
    chiffon(t.place(0.62, 0, 0.26, ry=50, teinte='papier'), 0.4, 0.3, 0.10, 'v3'); chiffon(t.place(0.74, 0.1, -0.12, ry=10, teinte='jade'), 0.32, 0.3, 0.13, 'v4')
    o.volume((-0.45, 0.33, 0), (0.9, 0.66, 0.96)); o.volume((0.45, 0.27, -0.18), (0.9, 0.54, 0.62)); h = 0.2 if d > 0.4 else 0.4
    o.volume((0.45, h / 2, 0.25), (0.9, h, 0.5))
    return o


def charrette(d):
    """Grande charrette à bras posée sur le nez : deux roues à rayons, un brancard cassé."""
    o = Objet('charrette', d, 0.6)
    R, X, A = 0.42, -0.55, 12
    b = Rep(o, mat='bois', teinte='brun', usure=0.65)
    q = b.place(X, R, 0, rz=-A)
    for s in (-1, 1):
        roue_bois(b.place(X, R, 0.64 * s, rz=25 * s, teinte='noyer'), R, 0.055, 10, ('ch', s), d * (s > 0))
        q.boite(-1.22, 1.22, 0.07, 0.17, 0.44 * s - 0.045, 0.44 * s + 0.045, 'frgdhb')
        bout = 2.34 if s < 0 or d < 0.4 else 1.62
        latte(q, (1.15, 0.12, 0.42 * s), (bout, 0.10, 0.36 * s), 0.075, 0.065)
        if bout < 2:                                         # le brancard a cassé net : l'éclat, et le bout par terre
            q.poly([(1.62, 0.07, 0.42), (1.62, 0.14, 0.42), (1.84, 0.12, 0.38)]); q.poly([(1.62, 0.14, 0.355), (1.62, 0.07, 0.355), (1.84, 0.12, 0.38)])
            latte(b, (1.0, 0.04, 0.60), (1.72, 0.04, 0.34), 0.07, 0.065)
        q.boite(-1.2, 1.2, 0.36, 0.42, 0.50 * s - 0.02, 0.50 * s + 0.02, 'frgdhb') if s < 0 or d < 0.5 else latte(q, (-1.2, 0.39, 0.5), (-0.1, 0.33, 0.52), 0.06, 0.04)
        for u in (-1.1, -0.4, 0.35, 1.1):
            if s < 0 or u < 0 or d < 0.5:
                q.boite(u - 0.025, u + 0.025, 0.05, 0.37, 0.50 * s - 0.02, 0.50 * s + 0.02, 'frgdh', long='y')
    q.boite(1.98, 2.04, 0.075, 0.125, -0.4, 0.4 if d < 0.4 else 0.12, 'frgdhb', long='w')
    fer_de(b.place(X, R, 0)).tube([(0, 0, -0.72), (0, 0, 0.72)], 0.028, 6, bouts=True)
    b.place(X, R, 0).boite(-0.06, 0.06, -0.04, 0.09, -0.5, 0.5, 'frhb', long='w')
    for k in range(10):
        if bruit('chp', k) > 0.30 * d:
            q.place(0, 0, 0, ry=3 * (bruit('cha', k) - 0.5), ton=0.36 + 0.3 * bruit('cht', k)).boite(-1.2 + 0.242 * k, -0.968 + 0.242 * k, 0.17, 0.20, -0.53, 0.53 if bruit('chc', k) > 0.25 * d else 0.1, 'frgdhb', long='w')
    corde = b.avec(mat='ecorce', teinte='pourri')
    corde.tube([(1.62, 0.12, -0.36), (1.45, 0.02, -0.1), (1.15, 0.02, 0.1), (0.95, 0.02, -0.1), (1.2, 0.03, -0.2)], 0.015, 4)
    o.volume((-1.35, 0.52, 0), (0.85, 1.04, 1.36)); o.volume((-0.5, 0.45, 0), (0.85, 0.9, 1.36)); o.volume((0.3, 0.32, 0), (0.75, 0.64, 1.1)); o.volume((1.22, 0.14, 0), (1.1, 0.28, 0.9))
    return o


def camion(d):
    """Camion à capot long et ridelles de bois, 6 × 2,5 × 2,3, avant vers +x ; pneus à plat, vitres parties."""
    o = Objet('camion', d, 0.75)
    t = Rep(o, mat='tole', teinte='kaki', usure=0.78, mousse=0.5)
    fer, bois, noir = fer_de(t, usure=0.5), t.avec(mat='bois', teinte='brun', usure=0.65), t.avec(teinte='charbon', ton=0.2)
    av, ar = 2.02, -1.85
    for s in (-1, 1):
        pneu(t.place(av, 0.40, 0.90 * s, ry=0 if s > 0 else 180), 0.46, 0.22, 0.40)
        pneu(t.place(ar, 0.40, 0.84 * s, ry=0 if s > 0 else 180), 0.46, 0.38, 0.40)
        fer.boite(-2.9, 2.75, 0.66, 0.80, 0.38 * s - 0.04, 0.38 * s + 0.04, 'frhbgd')
    for x in (av, ar):
        fer.tube([(x, 0.42, -0.85), (x, 0.42, 0.85)], 0.055, 6)
    fer.tube([(av - 0.3, 0.62, 0), (ar, 0.45, 0)], 0.045, 6)
    # Le capot, bombé et plus étroit vers la calandre.
    def arche(x, w, y0, y1, c):
        h = [(y0, w), (y1 - c, w + 0.01), (y1 - 0.38 * c, w - 0.2 * c), (y1 - 0.05 * c, w - 0.75 * c)]
        return [(x, y, z) for y, z in h] + [(x, y1 + 0.02, 0)] + [(x, y, -z) for y, z in h[::-1]]
    peau(t, [arche(1.32, 0.60, 0.95, 1.58, 0.26), arche(1.75, 0.52, 0.92, 1.53, 0.24), arche(2.30, 0.44, 0.88, 1.47, 0.22), arche(2.68, 0.40, 0.86, 1.42, 0.20), arche(2.74, 0.36, 0.88, 1.36, 0.18)],
         lambda i, j: d > 0.6 and i in (1, 2) and j in (4, 5))      # un volet du capot est parti
    noir.boite(1.45, 2.55, 0.80, 1.18, -0.26, 0.26, 'frgdh'); fer.boite(1.6, 2.3, 1.18, 1.36, -0.12, 0.12, 'frgdh')
    noir.poly([(2.735, 0.72, 0.35), (2.735, 0.72, -0.35), (2.735, 1.30, -0.33), (2.735, 1.30, 0.33)])
    for k in range(8):                                       # la calandre : des barreaux debout, deux ont sauté
        if bruit('cal', k) > 0.3 * d:
            t.boite(2.74, 2.775, 0.72, 1.31, -0.33 + 0.088 * k, -0.292 + 0.088 * k, 'fdghr', long='y')
    for w in (-0.38, 0.34):
        t.boite(2.70, 2.80, 0.68, 1.34, w, w + 0.04)
    t.boite(2.70, 2.80, 1.31, 1.37, -0.38, 0.38)
    for s in (-1, 1):                                        # ailes, marchepieds, phares crevés
        C = [(2.72, 0.60), (2.74, 0.82), (2.52, 1.03), (2.15, 1.09), (1.78, 1.04), (1.50, 0.84), (1.32, 0.60), (1.18, 0.50)][::-1]
        q = [[(x, y - 0.03, 0.42), (x, y, 0.80), (x, y - 0.03, 1.02), (x, y - 0.15, 1.09)][::-1] for x, y in C]
        peau(t.avec(ton=0.56), q if s > 0 else [[(x, y, -z) for x, y, z in k[::-1]] for k in q])
        t.boite(0.05, 1.2, 0.46, 0.50, 0.72 * s - 0.0 if s > 0 else -1.09, 1.09 if s > 0 else -0.72)
        f = t.place(2.56, 1.17, 0.72 * s, rz=-90)
        f.tour([(0.0, -0.13), (0.09, -0.08), (0.125, 0.03), (0.13, 0.06), (0.105, 0.06), (0.06, 0.0), (0, -0.02)], 10)
        fer.tube([(2.5, 1.0, 0.72 * s), (2.5, 1.1, 0.72 * s)], 0.03, 5)
    fer.boite(2.86, 2.95, 0.50, 0.66, -1.05, 1.05); [fer.boite(2.7, 2.9, 0.54, 0.62, 0.38 * s - 0.03, 0.38 * s + 0.03) for s in (-1, 1)]
    # La cabine : portes basses, montants, toit bombé ; plus une vitre.
    P = 0.80
    t.boite(0.08, 0.13, 0.62, 1.50, -P, P, 'frgdhb', pas=1); t.boite(0.08, 0.13, 2.0, 2.24, -P, P)
    for a, b in ((-P, -0.42), (0.42, P)):
        t.boite(0.08, 0.13, 1.5, 2.0, a, b)
    t.boite(1.24, 1.32, 0.62, 1.55, -P, P, 'frgdhb', pas=1)
    noir.boite(1.05, 1.24, 1.28, 1.5, -P + 0.05, P - 0.05)
    noir.boite(0.13, 1.24, 0.62, 0.68, -P, P, 'hb')
    for s in (-1, 1):
        latte(t, (1.28, 1.52, (P - 0.04) * s), (1.10, 2.24, (P - 0.06) * s), 0.07, 0.07)
        t.boite(0.13, 0.32, 0.62, 2.24, P * s - 0.03, P * s + 0.02, 'frgdh')
        t.boite(1.16, 1.24, 0.62, 1.55, P * s - 0.03, P * s + 0.02, 'frgdh')
        t.boite(0.13, 1.14, 2.17, 2.26, P * s - 0.04, P * s + 0.02)
        ouvre = s > 0 and d > 0.4                            # la porte de ce côté bâille sur ses gonds
        p = t.place(1.16, 0.64, P * s + 0.005, ry=17 * ouvre, rz=-3 * ouvre, ton=0.45)
        p.boite(-0.83, -0.01, 0, 0.84, -0.025, 0.025, 'frgdhb', pas=1)
        p.boite(-0.83, -0.78, 0.84, 1.52, -0.018, 0.018); p.boite(-0.83, -0.16, 1.48, 1.52, -0.018, 0.018); latte(p, (-0.03, 0.84, 0), (-0.17, 1.5, 0), 0.045, 0.036)
        fer.place(1.16, 0.64, P * s + 0.005, ry=17 * ouvre, rz=-3 * ouvre).boite(-0.76, -0.62, 0.70, 0.725, 0.025 * s - 0.015, 0.04 * s + 0.01)
    latte(t, (1.285, 1.54, 0), (1.115, 2.22, 0), 0.05, 0.05)
    toit = lambda x, h, w: [(x, 2.22, w), (x, 2.22 + h * 0.55, w - 0.03), (x, 2.22 + h, w - 0.22), (x, 2.24 + h, 0), (x, 2.22 + h, -w + 0.22), (x, 2.22 + h * 0.55, -w + 0.03), (x, 2.22, -w)]
    T = [toit(0.06, 0.02, 0.80), toit(0.10, 0.15, 0.83), toit(0.5, 0.22, 0.83), toit(0.95, 0.20, 0.83), toit(1.16, 0.12, 0.82), toit(1.24, 0.0, 0.80)]
    peau(t.avec(ton=0.58), T)
    c = t.avec(mat='toile', teinte='cuir', usure=0.7)       # la banquette et le volant
    c.boite(0.18, 0.62, 0.9, 1.05, -0.72, 0.72); c.place(0.2, 1.02, 0, rz=8).boite(-0.03, 0.07, 0, 0.5, -0.72, 0.72)
    v = noir.place(0.92, 1.42, -0.38, rz=40, rx=0).place(ry=90, rx=0)
    v.tube(rond(0.2, 12), 0.014, 4); v.barre((-0.19, 0, 0), (0.19, 0, 0), 0.025); noir.tube([(0.92, 1.42, -0.38), (1.12, 1.18, -0.38)], 0.02, 5)
    # Le plateau et ses ridelles.
    x0, x1 = -2.95, -0.02
    for s in (-1, 1):
        bois.boite(x0, x1, 0.80, 0.94, 0.55 * s - 0.05, 0.55 * s + 0.05)
    for k in range(9):
        a = -1.1 + 0.2444 * k
        if bruit('cpl', k) > 0.22 * d:
            bois.avec(ton=0.36 + 0.28 * bruit('cpt', k)).boite(x0, x1 if bruit('cpc', k) > 0.2 * d else -1.3, 0.94, 0.985, a, a + 0.238, 'frgdhb')
    for s in (-1, 1):
        z = 1.10 * s
        fer.boite(x0, x1, 0.86, 0.98, z - 0.02, z + 0.02)
        for k in range(6):
            x = x0 + 0.06 + k * 0.562
            fini = s > 0 and k in (2, 3) and d > 0.5
            bois.boite(x - 0.035, x + 0.035, 0.84, 1.35 if fini else 1.78, z - 0.05 * s - 0.03, z - 0.05 * s + 0.03, 'frgdh', long='y')
        for j in range(4):
            y, q = 1.06 + 0.19 * j, bois.avec(ton=0.4 + 0.25 * bruit('rid', s, j))
            if s > 0 and d > 0.5 and j > 1:                  # le souffle a ouvert la ridelle
                latte(q, (x0, y, z), (x0 + 0.95 + 0.2 * j, y - 0.05, z), 0.13, 0.028)
                if j == 2:
                    latte(q, (x1, y, z), (x1 - 0.85, y - 0.5, z + 0.02), 0.13, 0.028)
            else:
                q.boite(x0, x1, y - 0.065, y + 0.065, z - 0.014, z + 0.014, 'frgdhb')
    for j in range(5):                                       # devant du plateau, puis le hayon qui pend
        bois.avec(ton=0.42 + 0.2 * bruit('dev', j)).boite(x1 - 0.03, x1, 1.0 + 0.17 * j, 1.15 + 0.17 * j, -1.08, 1.08, 'frgdhb', long='w')
    h = bois.place(x0, 0.96, 0, rz=0 if d < 0.4 else 168)
    for j in range(3):
        h.boite(-0.03, 0.0, 0.03 + 0.19 * j, 0.20 + 0.19 * j, -1.05, 1.05, 'frgdhb', long='w')
    for z in (-0.7, 0.7):
        h.boite(-0.05, -0.03, 0, 0.6, z - 0.04, z + 0.04, 'frgdhb', long='y')
    t.boite(-0.75, -0.1, 0.5, 0.80, 0.62, 1.02) if d < 0.95 else None
    o.volume((-1.50, 0.9, 0), (3.0, 1.8, 2.26)); o.volume((0.66, 1.23, 0), (1.32, 2.46, 1.7)); o.volume((1.5, 0.61, 0), (2.96, 1.22, 2.2)); o.volume((2.05, 0.78, 0), (1.5, 1.56, 1.1))
    if d > 0.4:                                              # la porte ouverte
        o.volume((0.75, 1.40, 0.96), (0.86, 1.5, 0.24))
    return o


def filets(d):
    """Nasses de bambou et filets pourris en tas, 1,6 × 0,6 × 0,6."""
    o = Objet('filets', d, 0.65)
    n, v = Rep(o, mat='toile', teinte='pourri', usure=0.8, mousse=0.7, ton=0.35), Rep(o, mat='vannerie', teinte='pourri', usure=0.7)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.6, ton=0.36)
    sol = lambda x, z: 0.36 * max(0, 1 - math.hypot(x / 0.6, z / 0.3)) ** 0.8
    tas(n.place(-0.2, 0, 0), 1.25, 0.62, 0.38, 'filet', 14, 5)
    corde = b.avec(teinte='pourri')                          # les ralingues et leurs flotteurs de bois
    for k in range(4):
        P = [(-0.75 + 0.17 * j + 0.05 * k, sol(-0.55 + 0.17 * j + 0.05 * k, -0.22 + 0.13 * k) + 0.03 + 0.04 * bruit('fc', k, j), -0.22 + 0.13 * k + 0.12 * math.sin(j * 1.7 + k)) for j in range(7)]
        corde.tube(P, 0.013, 4)
        for j in (1, 3, 5):
            b.avec(mat='bois', teinte='brun').place(*P[j], ry=70 * j + 30 * k).boite(-0.05, 0.05, -0.012, 0.03, -0.028, 0.028)
    def nasse(q, L, R, casse):                               # bouteille tressée à claire-voie, l'entrée en entonnoir
        p = ((0.0, 1.0), (0.45, 1.0), (0.75, 0.62), (1.0, 0.42))
        for u, k in ((0, 1), (0.22, 1.0), (0.45, 1), (0.62, 0.8), (0.8, 0.56), (1, 0.42)):
            if not (casse and u == 0.22):
                q.place(0, L * u, 0).tour([(R * k, -0.014), (R * k, 0.014)], 10)
        for k in range(14):
            a = 2 * math.pi * k / 14
            c, s = math.cos(a), math.sin(a)
            if bruit(q.o.nom, casse, k) < 0.25 * casse:
                continue
            q.nappe(lambda i, j: (V((c, 0, s)) * R * p[round(j * 3)][1] + V((-s, 0, c)) * 0.017 * (1 - 2 * i) + V((0, L * p[round(j * 3)][0], 0))), 1, 3, 0.034, L)
        v.avec(M=q.M).tour([(R * 0.98, 0.0), (R * 0.3, L * 0.3)], 10)
    nasse(b.place(-0.12, 0.40, -0.06, rz=-82, ry=14), 0.78, 0.16, 0)
    nasse(b.place(0.42, 0.17, 0.12, rz=-88, ry=-38), 0.42, 0.165, d)
    nasse(b.place(0.60, 0.0, -0.12, rz=5), 0.52, 0.17, 0)
    o.volume((-0.2, 0.27, 0), (1.2, 0.54, 0.58)); o.volume((0.6, 0.27, 0), (0.4, 0.54, 0.58))
    return o


def epave(d):
    """Bateau-logis échoué, environ 7 × 2 × 2,2 ; y = 0 à la ligne d'eau, aucun volume : il est dans l'eau."""
    o = Objet('epave', d, 0.7)
    b = Rep(o, mat='bois', teinte='brun', usure=0.7, mousse=0.3).place(0, 0.02, 0, rx=11 * (0.3 + 0.8 * d), rz=-3.5 * d, ry=0)
    X = (-3.45, -3.1, -2.3, -1.3, 0.0, 1.3, 2.3, 3.0, 3.42)
    B = (0.52, 0.68, 0.88, 0.98, 1.02, 0.98, 0.82, 0.55, 0.30)
    H = (1.02, 0.88, 0.66, 0.52, 0.46, 0.48, 0.56, 0.70, 0.82)
    F = (0.45, 0.10, -0.32, -0.46, -0.50, -0.46, -0.32, 0.02, 0.42)
    def section(i, e, s=1):                                  # du bord +z, sous la coque, au bord -z
        x, w, h, f = X[i], B[i] - e, H[i], F[i] + e
        m = (h + f) / 2
        return [(x, h, w), (x, m, w * 0.97), (x, f + 0.06, w * 0.80), (x, f, w * 0.4), (x, f, -w * 0.4), (x, f + 0.06, -w * 0.80), (x, m, -w * 0.97), (x, h, -w)][::s]
    creve = lambda i, j: d > 0.5 and (i, j) in ((5, 1), (4, 0), (5, 0))      # des bordés ouverts côté terre
    peau(b, [section(i, 0, -1) for i in range(9)], lambda i, j: creve(i, 6 - j)); peau(b.avec(ton=0.35), [section(i, 0.045) for i in range(9)], creve)
    for i in (0, 8):
        k = section(i, 0)
        b.poly(k if i else k[::-1])
    for s in (-1, 1):                                        # la lisse, les membrures dehors, comme sur les photos
        for i in range(8):
            if not (s > 0 and i == 4 and d > 0.5):
                latte(b.avec(ton=0.6), (X[i], H[i] + 0.02, B[i] * s), (X[i + 1], H[i + 1] + 0.02, B[i + 1] * s), 0.06, 0.09)
        for x, i in ((-2.3, 2), (-1.3, 3), (0, 4), (1.3, 5), (2.3, 6)):
            latte(b, (x, H[i], (B[i] + 0.015) * s), (x, (H[i] + F[i]) / 2 - 0.1, (B[i] * 0.965 + 0.015) * s), 0.07, 0.05, 90)
    for a, c, y in ((-3.35, -1.75, 0.50), (1.75, 3.1, 0.42)):      # les deux petits ponts, planches en travers
        n = round((c - a) / 0.2)
        for k in range(n):
            x = a + (c - a) * (k + 0.5) / n
            w = min(B[i] + (B[i + 1] - B[i]) * (x - X[i]) / (X[i + 1] - X[i]) for i in range(8) if X[i] <= x <= X[i + 1]) * 0.93
            if bruit('epp', a, k) > 0.35 * d:
                b.avec(ton=0.36 + 0.3 * bruit('ept', a, k)).boite(x - 0.09, x + 0.09, y, y + 0.03, -w, w, 'frgdhb', long='w')
    b.boite(-1.75, 1.75, -0.38, -0.35, -0.7, 0.7, 'h')
    Rep(o, mat='vase', mousse=0.8, M=b.M).rect((-1.6, -0.33, 0.62), (1.4, -0.33, 0.62), (-1.6, -0.33, -0.62), pas=0.9)
    # Le toit de nattes cintré, sur ses arceaux de bambou ; un pan crevé, un pan tombé dans la coque.
    bam, nat = b.avec(mat='ecorce', teinte='bambou'), b.avec(mat='vannerie', teinte='pourri', usure=0.8, ton=0.45)
    arc = lambda x, a, h=1.0, e=0.0: (x, 0.48 + (1.30 * h + e) * math.sin(math.pi * a) ** 0.75, -(0.93 + e) * math.cos(math.pi * a))
    AR = (-1.75, -1.05, -0.35, 0.35, 1.05, 1.75)
    af = (1, 1, 1, 0.98, 0.93 - 0.10 * d, 0.90 - 0.45 * d)   # le toit s'affaisse vers l'avant
    for k, x in enumerate(AR):
        bam.tube([arc(x, a / 8, af[k]) for a in range(9)], 0.024, 5)
    for k in range(5):
        P = [[arc(AR[k] - 0.05 + i * 0.40, j / 10, af[k] + (af[k + 1] - af[k]) * i / 2, 0.035 - 0.05 * (i == 1) * bruit('en', k, j)) for j in range(11)] for i in range(3)]
        peau(nat.avec(ton=0.36 + 0.2 * bruit('et', k)), P, lambda i, j, k=k: d > 0.3 and (bruit('eh', k, i, j) < 0.13 * d or (k == 3 and 4 <= j <= 7) or (k == 4 and (j > 5 or j == 2) and i == 1)), 0.7, dos=True)
    for a in (0.14, 0.32, 0.5, 0.68, 0.86):                  # les liteaux qui plaquent les nattes
        for k in range(4 if a > 0.6 and d > 0.5 else 5):
            canne(bam, arc(AR[k], a, af[k], 0.05), arc(AR[k + 1], a, af[k + 1], 0.05), 0.016, 4, 9)
    P = [[(0.35 + 0.35 * i, 0.55 - 0.28 * j + 0.05 * bruit('ez', i, j), 0.15 - 0.25 * j + 0.1 * i) for j in range(4)] for i in range(4)]
    peau(nat, P)
    # L'abri de l'arrière : quatre perches, un pan de natte plat qui pend ; la godille.
    for x, z, h in ((-3.1, 0.55, 1.55), (-2.05, 0.75, 1.62), (-3.1, -0.55, 1.5), (-2.05, -0.75, 1.6)):
        if not (x < -3 and z > 0 and d > 0.5):
            canne(bam, (x, 0.45, z), (x, h, z), 0.022)
    peau(nat, [[(-3.25 + 0.68 * i, 1.62 - 0.05 * i - (0.75 * max(0, j - 1) if i == 0 else 0.18 * j * (i == 1)) * d * 0.6, -0.8 + 0.8 * j) for j in range(3)][::-1] for i in range(3)])
    canne(bam, (-3.3, 0.98, 0.3), (0.2, 1.95, -0.25), 0.03, 5, 0.9)
    return o


# --- L'entrepôt -------------------------------------------------------------------------------------------------------------------
def sacs_jute(d):
    """Pile de sacs crevés sur une natte et des rondins, 2 × 1 × 1,2 : les pleins ont fondu, les vides restent à plat."""
    o = Objet('sacs-jute', d, 0.6)
    b, t = Rep(o, mat='bois', teinte='brun', usure=0.65), Rep(o, mat='toile', usure=0.22, mousse=0.45)
    for k, x in enumerate((-0.80, -0.27, 0.27, 0.80)):       # des rondins, et une natte par-dessus : ni clou ni palette
        b.avec(mat='ecorce', teinte='brut').tube([(x, 0.035, -0.58), (x + 0.05 * (bruit('sjr', k) - 0.5), 0.035, 0.58)], 0.036, 6, bouts=True)
    b.avec(mat='vannerie', teinte='pourri', ton=0.42).place(0, 0.07, 0, ry=2 * d).boite(-0.97, 0.97 - 0.2 * d, 0, 0.022, -0.55, 0.55, 'frgdh')
    H = 0.095
    for c, (x, z, piles) in enumerate(((-0.5, -0.28, (0.26, 0.24, 0.2, 0.08, 0.07, 0.06)), (0.48, -0.27, (0.25, 0.18, 0.08, 0.06)), (-0.48, 0.30, (0.25, 0.2, 0.07, 0.06)), (0.5, 0.31, (0.22, 0.07, 0.05)))):
        y = H
        for k, h in enumerate(piles):
            n = lambda *a: bruit('sj', c, k, *a)
            q = t.place(x + 0.08 * (n('x') - 0.5), y, z + 0.05 * (n('z') - 0.5), ry=16 * (n('a') - 0.5) + 180 * (n('s') > 0.5), ton=0.34 + 0.3 * n('t'), teinte=('papier', 'brun', 'pourri', 'papier')[int(4 * n('c'))])
            coussin(q, 0.90, h + 0.02, 0.54, (c, k), 0.5 * d * (h > 0.15) * n('v'), 14, 6 if h > 0.1 else 4)
            y += h * (0.86 if h > 0.15 else 0.75)
        o.volume((x, y / 2, z), (0.98 if x < 0 else 1.0, y, 0.6))
    q = t.place(0.60, 0.05, 0.38, teinte='pourri', ton=0.5)      # un sac vide pend du bord
    q.nappe(lambda s, v: ((0.5 - s) * 0.44 * (1 - 0.15 * v), 0.40 - 0.36 * max(0, v - 0.45) / 0.55 - 0.02 * math.sin(6 * s), -0.02 + 0.30 * min(1, v / 0.5) + 0.03 * math.sin(5 * s + 3 * v)), 4, 6, 0.44, 0.75)
    return o


def diable(d):
    """Diable de bois à deux roues, debout contre un mur (dos à z = 0)."""
    o = Objet('diable', d, 0.6)
    b = Rep(o, mat='bois', teinte='brun', usure=0.65).place(0.02, 0.01, 0.37, rx=-13.5, rz=2 * d)
    for s in (-1, 1):
        b.tube([(0.17 * s, 0, 0), (0.19 * s, 0.5, 0), (0.22 * s, 1.05, 0.0), (0.24 * s, 1.28, -0.04), (0.24 * s, 1.40, -0.02)], [0.028, 0.032, 0.03, 0.026, 0.022], 6, bouts=True)
        roue_bois(b.place(0.27 * s, 0.10, -0.10, ry=90), 0.115, 0.045, 0, 'di', 0)
        fer_de(b).barre((0.17 * s, 0.13, 0), (0.17 * s, 0.09, -0.11), 0.03)
        b.place(0.27 * s, 0.10, -0.10, ry=90, rx=90).tour([(0, -0.018), (0.05, -0.018), (0.05, 0.018), (0, 0.018)], 8)
    fer_de(b).tube([(-0.32, 0.10, -0.10), (0.32, 0.10, -0.10)], 0.014, 5)
    for k, y in enumerate((0.12, 0.36, 0.60, 0.84, 1.06)):
        if k == 2 and d > 0.5:
            latte(b, (-0.2, y, 0.03), (0.02, y - 0.13, 0.05), 0.08, 0.025)
        else:
            b.boite(-0.23, 0.23, y - 0.04, y + 0.04, 0.012, 0.038, 'frgdhb')
    f = fer_de(b)
    f.boite(-0.2, 0.2, -0.004, 0.012, 0, 0.19); f.boite(-0.2, 0.2, 0.0, 0.10, 0.026, 0.04)
    o.volume((0.0, 0.69, 0.29), (0.64, 1.38, 0.58))
    return o


def crochet(r, e=1.0):
    """Croc de levage en fer, pendu à (0, 0, 0)."""
    r.tube([(x * e, y * e, 0) for x, y in ((0, 0), (0, -0.10), (0.075, -0.17), (0.06, -0.26), (-0.03, -0.29), (-0.095, -0.23))], [k * e for k in (0.02, 0.024, 0.027, 0.024, 0.018, 0.008)], 6)


def palan(d):
    """Potence de fer murale et palan à chaîne, tout au-dessus de 2,4 m : aucun volume. Origine au sol, sous l'objet, dos à z = 0."""
    o = Objet('palan', d, 0.6)
    f = Rep(o, mat='rouille')
    n = Rep(o, mat='tole', teinte='charbon', usure=0.75)
    f.boite(-0.09, 0.09, 2.62, 3.98, 0, 0.02, 'fgdhb'); f.boite(-0.05, 0.05, 2.70, 3.92, 0.05, 0.12, 'frgdhb')
    for y in (2.74, 3.80):
        f.boite(-0.07, 0.07, y, y + 0.07, 0.02, 0.15)
    b = f.place(0, 0, 0.08, ry=-14 * d)                      # la potence a pivoté sur ses gonds
    b.boite(-0.05, 0.05, 3.83, 3.85, 0, 1.45, 'frgdhb', long='w'); b.boite(-0.05, 0.05, 3.70, 3.72, 0, 1.45, 'frgdhb', long='w'); b.boite(-0.01, 0.01, 3.72, 3.83, 0, 1.45, 'fgd')
    latte(b, (0, 2.82, 0.03), (0, 3.71, 1.0), 0.06, 0.05)
    q = b.place(0, 3.70, 1.18)
    n = n.avec(M=q.M)
    for s in (-1, 1):                                        # le chariot, puis le corps du palan
        n.boite(0.055 * s - 0.008, 0.055 * s + 0.008, -0.12, 0.09, -0.08, 0.08)
        for w in (-0.045, 0.045):
            n.place(0.035 * s, 0.045, w, rz=90).tour([(0, -0.012), (0.028, -0.012), (0.028, 0.012), (0, 0.012)], 8)
    chaine(q, (0, -0.10, 0), (0, -0.22, 0), 0.06)
    n.place(0, -0.32, 0, rz=90).tour([(0, -0.085), (0.10, -0.085), (0.125, -0.05), (0.125, 0.05), (0.10, 0.085), (0, 0.085)], 12)
    n.place(0, -0.32, 0, rz=90).tour([(0, -0.15), (0.11, -0.15), (0.135, -0.135), (0.11, -0.12), (0, -0.12)], 12)
    y = -0.88 - 0.05 * d
    chaine(q, (0.03, -0.40, 0.04), (0.02, y, 0.01)); chaine(q, (-0.03, -0.40, -0.04), (-0.02, y, -0.01))
    n.place(0, y, 0, rz=90).tour([(0, -0.035), (0.06, -0.035), (0.06, 0.035), (0, 0.035)], 8)
    crochet(f.avec(M=q.place(0, y - 0.02, 0, ry=50).M), 0.75)
    chaine(q, (0.135, -0.32, 0.12), (0.15, -1.02, 0.10)); chaine(q, (0.135, -0.32, -0.12), (0.12, -0.74 if d > 0.5 else -1.02, -0.10))      # la chaîne de manœuvre, rompue
    return o


def estagnons(d):
    """Bidons carrés de fer-blanc par deux dans leurs caisses de bois, 1,2 × 0,75 × 0,5."""
    o = Objet('estagnons', d, 0.6)
    b, t = Rep(o, mat='bois', teinte='brun', usure=0.6), Rep(o, mat='tole', teinte='acier', usure=0.72)
    def bidon18(r, cle):
        r = r.avec(ton=0.36 + 0.28 * bruit('es', cle))
        r.bloc(-0.117, 0.117, 0, 0.345, -0.117, 0.117, 0.012, 'frgdh')
        for s in (-1, 1):                                    # le pli en croix de chaque face
            for c in (-1, 1):
                r.barre((-0.085, 0.05 if c > 0 else 0.29, 0.117 * s), (0.085, 0.29 if c > 0 else 0.05, 0.117 * s), 0.012, 0.008)
        r.place(0.06, 0.345, 0.055).tour([(0.026, 0), (0.026, 0.022), (0, 0.022)], 8)
        fer_de(r).tube([(-0.09, 0.345, -0.02), (-0.07, 0.385, -0.02), (0.05, 0.385, -0.02), (0.07, 0.345, -0.02)], 0.009, 3)
    def paire(r, cle, manque=(), un=False):
        for y in (0.0, 0.115, 0.23):                         # caisse à claire-voie
            for s in (-1, 1):
                if (y, s) not in manque:
                    r.avec(ton=0.4 + 0.25 * bruit('ec', cle, y, s)).boite(-0.27, 0.27, y, y + 0.09, 0.137 * s - 0.009, 0.137 * s + 0.009, 'frgdhb')
        for s in (-1, 1):
            r.boite(0.262 * s - 0.011, 0.262 * s + 0.011, 0, 0.32, -0.128, 0.128, 'frgdh')
        r.boite(-0.25, 0.25, 0.0, 0.016, -0.128, 0.128, 'hb')
        T = t.avec(M=r.M)
        bidon18(T.place(-0.125, 0.017, 0), (cle, 1))
        if not un:
            bidon18(T.place(0.125, 0.017, 0, ry=3), (cle, 2))
    paire(b.place(-0.32, 0, -0.10, ry=2), 'a', ((0.115, 1),) if d > 0.4 else ())
    paire(b.place(0.30, 0, -0.09, ry=-4), 'b', ((0.23, 1),) if d > 0.4 else (), d > 0.5)
    paire(b.place(-0.12, 0.39, -0.10, ry=8), 'c', ((0.0, 1), (0.23, 1)) if d > 0.6 else ())
    bidon18(t.place(-0.40, 0.0, 0.13, ry=17, teinte='brun'), 'd')
    bidon18(t.place(0.02, 0.117, 0.13, ry=8, rz=-90), 'e')
    o.volume((-0.05, 0.37, -0.09), (1.1, 0.74, 0.32)); o.volume((0, 0.16, 0), (1.16, 0.32, 0.5))
    return o


# --- La halle aux poissons et le marché ----------------------------------------------------------------------------------------------
def etal_carrele(d):
    """Étal maçonné, carrelé de faïence, 3 × 0,95 × 1,1 : un coin arraché montre la brique, des carreaux sont tombés."""
    o = Objet('etal-carrele', d, 0.55)
    corps = Rep(o, mat='enduit', teinte='ciment', usure=0.7)
    f = Rep(o, mat='faience', usure=0.4, mousse=0.45)
    loin = lambda x, y, z=0.5: math.hypot(x - 1.65, (y - 1.05) * 1.2, (z - 0.65) * 0.8)
    mord = lambda x, y, z=0.5: loin(x, y, z) < 0.62 * d + 0.35 * (onde(x * 3, y * 3 + z, 5) - 0.5)
    parti = lambda x, y, z=0.5: mord(x, y, z) or loin(x, y, z) < 1.05 * d * (0.7 + 0.5 * onde(x * 5, y * 5 + z * 5, 7)) or onde(x * 2.6 + 3, y * 2.6 + z * 2.2, 9) > 1.10 - 0.42 * d
    corps.place(0, 0, 0.525).mur(3, 0.875, 0.53, lambda x, y: 2 if mord(x, y) else 1, u0=-1.5)
    corps.place(0, 0, -0.005).mur(3, 0.875, 0.52, lambda x, y: 2 if mord(x, y, 0) else 1, u0=-1.5)
    n = 24
    x = lambda i: -1.5 + i * 0.125
    peau(f, [[(x(i), j * 0.125, 0.54) for j in range(8)] for i in range(n + 1)], lambda i, j: parti(x(i) + 0.06, j * 0.125 + 0.06))
    y = lambda z: 0.905 - 0.03 * (z + 0.5)                   # le dessus, en pente douce vers le client
    peau(f.avec(ton=0.56), [[(x(i), y(0.5 - j * 0.125), 0.5 - j * 0.125) for j in range(9)] for i in range(n + 1)], lambda i, j: parti(x(i) + 0.06, 0.95, 0.44 - j * 0.125))
    corps.avec(mat='beton', teinte='brut').rect((-1.5, 0.872, 0.52), (1.0, 0.872, 0.52), (-1.5, 0.89, -0.52), pas=1)
    peau(f, [[(-1.512, j * 0.125, -0.5 + i * 0.125) for j in range(8)] for i in range(9)], lambda i, j: onde(i * 0.5, j * 0.5, 4) > 1.1 - 0.35 * d)
    g = Rep(o, mat='dalle', mousse=0.6)                      # la bordure de granit devant, la plinthe
    for a, b in ((-1.5, -0.5), (-0.5, 0.5), (0.5, 1.02 if d > 0.4 else 1.5)):
        g.avec(ton=0.45 + 0.2 * bruit('eg', a)).bloc(a + 0.004, b - 0.004, 0.83, 0.915, 0.47, 0.555, 0.012, 'frgdhb')
    g.bloc(-1.5, 1.5, 0, 0.10, 0.50, 0.555, 0.012, 'fgdh', pas=1.5)
    Rep(o, mat='rouille').tube([(-1.15, 0.80, 0.5), (-1.15, 0.79, 0.60), (-1.15, 0.72, 0.62)], 0.022, 6)
    for k in range(round(12 * d)):                           # au pied du coin arraché : carreaux et briques
        a = 2 * math.pi * bruit('ek', k)
        u, w = 1.18 + 0.28 * math.cos(a), 0.62 + 0.12 * math.sin(a) * bruit('ew', k)
        if k % 3:
            f.place(u, 0.012 + 0.01 * k / 3, w, ry=360 * bruit('er', k), rx=10 * bruit('ex', k)).boite(-0.06, 0.06, 0, 0.012, -0.06, 0.06, 'frgdh')
        else:
            eclat(Rep(o, mat='brique').place(u, 0.04, w, ry=360 * bruit('er', k)), 0.2, 0.08, 0.11, ('ec', k))
    o.volume((-0.2, 0.46, 0), (2.6, 0.92, 1.1)); o.volume((1.3, 0.46, -0.28), (0.4, 0.92, 0.52)); h = 0.7 if d > 0.6 else 0.92
    o.volume((1.3, h / 2, 0.27), (0.4, h, 0.56))
    return o


def couperet(r):
    """Couperet à large lame ; le tranchant suit y = 0, le manche part vers -x."""
    r.avec(mat='acier', teinte='brut', usure=0.7).boite(0, 0.21, 0, 0.10, -0.004, 0.004, 'frgdhb')
    r.avec(mat='bois', teinte='noyer').tube([(-0.13, 0.07, 0), (-0.06, 0.072, 0), (0.0, 0.07, 0)], [0.016, 0.019, 0.013], 6, bouts=True)


def billot(d):
    """Tranche de tronc sur trois pieds, le couperet planté dedans."""
    o = Objet('billot', d, 0.6)
    b, e = Rep(o, mat='bois', teinte='brun', usure=0.6), Rep(o, mat='ecorce', teinte='brun', usure=0.5, mousse=0.6)
    y0, y1 = 0.50, 0.74
    forme = lambda k: 0.31 + 0.02 * math.sin(3 * k) + 0.015 * bruit('bi', round(k * 10))
    n = 12
    R = [forme(2 * math.pi * k / n) for k in range(n)]
    P = lambda k, y, q=1.0: (R[k % n] * q * math.sin(2 * math.pi * k / n), y, R[k % n] * q * math.cos(2 * math.pi * k / n))
    fendu = 0.055 * d                                        # la fente sèche du bois de bout
    peau(e, [[P(k, y0), P(k, y0 + 0.12, 1.04), P(k, y1 - 0.02, 1.02), P(k, y1)] for k in range(n + 1)])
    creux = lambda q: y1 - 0.035 * (1 - q)                    # usé au milieu par la lame
    b.nappe(lambda s, t: P(round(s * n), creux(1 - t), 1 - t), n, 3, 1.9, 0.3)
    b.poly([P(k, y0) for k in range(n)][::-1])
    noir = b.avec(teinte='charbon', ton=0.1)
    noir.poly([(0.0, y1 - 0.028, 0.02), (-fendu * 0.3, y1 + 0.003, 0.315), (fendu + 0.01, y1 + 0.003, 0.315)]); noir.poly([(-fendu * 0.3, y1 + 0.003, 0.330), (-fendu * 0.3, y0 + 0.06, 0.336), (fendu + 0.01, y1 + 0.003, 0.330)])
    fer_de(b).tube([P(k, y0 + 0.17, 1.045) for k in range(n + 1)], 0.013, 4)
    for k in range(3):
        a = 2 * math.pi * k / 3 + 0.5
        c = 1 if not (k == 1 and d > 0.5) else 1.08
        b.avec(teinte='noyer').tube([(0.17 * math.sin(a), y0 + 0.02, 0.17 * math.cos(a)), (0.27 * c * math.sin(a), 0, 0.27 * c * math.cos(a))], [0.045, 0.036], 7, bouts=True)
    for k in range(3):                                       # les barreaux entre les pieds
        a, c = 2 * math.pi * k / 3 + 0.5, 2 * math.pi * (k + 1) / 3 + 0.5
        if k != 2 or d < 0.5:
            b.tube([(0.235 * math.sin(a), 0.18, 0.235 * math.cos(a)), (0.235 * math.sin(c), 0.18, 0.235 * math.cos(c))], 0.016, 5)
    couperet(b.place(-0.06, y1 - 0.045, -0.05, ry=28, rz=-9, rx=7))
    o.volume((0, 0.38, 0), (0.62, 0.76, 0.62))
    return o


def baquets(d):
    """Trois baquets de bois cerclés, 1,6 × 0,5 × 0,9 ; l'un, sec depuis trop longtemps, s'est ouvert en étoile."""
    o = Objet('baquets', d, 0.6)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.6)
    baquet(b.place(-0.46, 0, -0.10), 0.34, 0.46)
    Rep(o, mat='vase', mousse=0.7).place(-0.46, 0.10, -0.10).tour([(0.28, 0), (0, 0.015)], 12)
    baquet(b.place(-0.17, 0.21, 0.27, rz=-84, ry=22, teinte='noyer'), 0.21, 0.27, True)
    fond(b.place(-0.17, 0.21, 0.27, rz=-84, ry=22, teinte='noyer'), 0.18)
    q = b.place(0.38, 0, 0, ton=0.45)
    if d < 0.3:
        baquet(q, 0.34, 0.36)
    else:
        q.tour([(0.25, 0), (0.25, 0.022), (0, 0.022)], 12)
        for k in range(13):                                  # les douelles tombées en rayons
            a = 360 * k / 13 + 14 * (bruit('do', k) - 0.5)
            if bruit('dx', k) < 0.12 or 215 < a < 262:
                continue
            leve = 6 + 34 * (bruit('dl', k) > 0.7)
            q.place(0, 0.0, 0, ry=a).place(0, 0.012, 0.215 + 0.03 * bruit('dr', k), rx=-leve, ton=0.36 + 0.3 * bruit('dt', k)).boite(-0.048, 0.048, 0, 0.02, 0, 0.225, 'frgdhb', long='w')
        f = fer_de(q)
        f.place(0.03, 0.05, 0.02, rx=7, rz=5).tour([(0.31, 0), (0.314, 0.028)], 14); f.place(-0.05, 0.035, 0.08, rx=-3, rz=-4).tour([(0.27, 0), (0.274, 0.028)], 14)
    o.volume((-0.46, 0.24, -0.10), (0.68, 0.48, 0.68)); o.volume((0.02, 0.22, 0.24), (0.42, 0.44, 0.42)); o.volume((0.37, 0.12 if d >= 0.3 else 0.18, 0), (0.86, 0.24 if d >= 0.3 else 0.36, 0.86))
    return o


def cage(r, R, H, cle, d, n=13):
    """Cage à volaille ronde, à claire-voie, resserrée au col. Lamelles de bambou plates."""
    P = ((0.90, 0.0), (1.0, 0.30), (0.95, 0.62), (0.62, 0.86), (0.40, 0.93), (0.44, 1.0))
    for k, t in enumerate((0, 0.16, 0.34, 0.52, 0.70, 0.87, 1.0)):
        q = next(a[0] + (b[0] - a[0]) * (t - a[1]) / (b[1] - a[1]) for a, b in zip(P, P[1:]) if t <= b[1])
        r.place(0, 0, 0, rx=2 * (bruit(cle, k) - 0.5), ton=0.42 + 0.25 * bruit(cle, k, 't')).tour([(R * q, H * t - 0.009), (R * q, H * t + 0.012)], 11)
    for k in range(n):
        if bruit(cle, 'l', k) < 0.16 * d:
            continue
        a = 2 * math.pi * k / n
        c, s = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
        r.avec(ton=0.38 + 0.3 * bruit(cle, k, 'n')).nappe(lambda i, j: c * R * P[round(j * 5)][0] * 1.01 + s * 0.011 * (1 - 2 * i) + V((0, H * P[round(j * 5)][1], 0)), 1, 5, 0.022, H * 1.2)
    r.avec(mat='vannerie', teinte='pourri').tour([(R * 0.9, 0.004), (0, 0.006)], 11)


def cages(d):
    """Cages à volaille empilées, 1,4 × 1 × 0,7 ; une a cédé sous les autres."""
    o = Objet('cages', d, 0.6)
    b = Rep(o, mat='ecorce', teinte='bambou', usure=0.6, ton=0.4)
    cage(b.place(-0.35, 0, 0), 0.33, 0.46, 1, d)
    cage(b.place(0.36, 0, -0.02), 0.32, 0.46 - 0.24 * (d > 0.4), 2, d)      # l'écrasée
    cage(b.place(-0.33, 0.44, -0.01, rz=3, rx=2), 0.31, 0.42, 3, d)
    cage(b.place(0.33, 0.24 if d > 0.4 else 0.45, 0.0, rz=-9, rx=-5), 0.30, 0.42, 4, d)
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.7)       # les couvercles tressés
    v.place(-0.33, 0.87, -0.01, rz=5).tour([(0.15, 0), (0.15, 0.015), (0, 0.04)], 10); v.place(0.58, 0.02, 0.29, rx=-12).tour([(0.13, 0), (0.13, 0.015), (0, 0.04)], 10)
    o.volume((-0.35, 0.45, 0), (0.7, 0.90, 0.68)); h = 0.66 if d > 0.4 else 0.88
    o.volume((0.35, h / 2, 0), (0.7, h, 0.68))
    return o


def crochets(d):
    """Barre de fer pendue au plafond, crocs de boucher et balance à fléau : tout entre 2,45 et 3,6 m, 2,5 m de long, aucun volume."""
    o = Objet('crochets', d, 0.6)
    f = Rep(o, mat='rouille')
    p = 0.10 * d                                             # un tirant s'est allongé : la barre penche
    y = lambda x: 3.38 - p * (x + 1.25) / 2.5
    f.tube([(-1.25, y(-1.25), 0), (0.3, y(0.3) - 0.03 * d, 0), (1.25, y(1.25), 0)], 0.022, 6, bouts=True)
    for x in (-0.95, 0.0, 0.95):
        f.tube([(x, 3.60, 0), (x, y(x) + 0.02, 0)], 0.012, 5); f.tube([(x, y(x) + 0.03, -0.03), (x, y(x) - 0.03, 0), (x, y(x) + 0.03, 0.03)], 0.012, 4)
        f.boite(x - 0.05, x + 0.05, 3.588, 3.60, -0.05, 0.05)
    for k, x in enumerate((-1.12, -0.80, -0.62, -0.36, -0.16, 1.05)):      # crocs en S, un sur deux de travers
        if k == 3 and d > 0.5:
            continue
        q = f.place(x, y(x), 0, ry=70 * (bruit('cr', k) - 0.5), rx=0, rz=14 * d * (bruit('cz', k) - 0.5))
        q.tube([(0, 0.0, -0.045), (0, 0.035, -0.01), (0, 0.02, 0.035), (0, -0.06, 0.03), (0, -0.16, 0.0), (0, -0.23, -0.03), (0, -0.25, -0.075), (0, -0.20, -0.11)], [0.008, 0.012, 0.013, 0.013, 0.013, 0.012, 0.010, 0.005], 4)
    b, c = Rep(o, mat='bois', teinte='noyer', usure=0.5), Rep(o, mat='ecorce', teinte='pourri', usure=0.6)      # la balance
    A, B = V((0.30, 2.95, 0.02)), V((1.12, 3.10, 0.02))
    c.tube([(0.45, y(0.45), 0), (0.44, 3.0, 0.02)], 0.009, 4)
    b.tube([A, B], [0.017, 0.010], 6, bouts=True)
    bas = V((0.30, 2.53, 0.02))
    for k in range(3):
        a = 2 * math.pi * k / 3 + 0.4
        c.tube([A, bas + V((0.15 * math.cos(a), 0.03, 0.15 * math.sin(a)))], 0.0075, 3)
    Rep(o, mat='tole', teinte='acier', usure=0.75).place(*bas, rx=4, rz=-5).tour([(0, -0.012), (0.10, -0.006), (0.16, 0.03), (0.15, 0.03), (0.09, 0.006), (0, 0.0)], 12)
    c.tube([(0.86, 3.05, 0.02), (0.86, 2.86, 0.02)], 0.0075, 3)
    Rep(o, mat='tole', teinte='charbon', usure=0.6).place(0.86, 2.73, 0.02).tour([(0, 0), (0.035, 0.0), (0.048, 0.05), (0.03, 0.11), (0.012, 0.13), (0, 0.13)], 8)
    return o


def coffre_riz(d):
    """Deux coffres à riz ouverts et la mesure de bois du marchand, 1,8 × 0,9 × 0,7."""
    o = Objet('coffre-riz', d, 0.55)
    b = Rep(o, mat='bois', teinte='noyer', usure=0.55)
    for x, H, cle in ((-0.46, 0.62, 'a'), (0.45, 0.56, 'b')):
        q = b.place(x, 0.07, -0.02, ry=(3 if x > 0 else -1), teinte='noyer' if x < 0 else 'brun', ton=0.5)
        L, P = 0.84, 0.60
        coffre(q, L, H, P, 0.024, 'd' if x > 0 and d > 0.75 else '')
        for a in (-1, 1):
            for c in (-1, 1):
                q.boite(a * (L / 2 - 0.012) - 0.03, a * (L / 2 - 0.012) + 0.03, -0.07, H, c * (P / 2 - 0.012) - 0.03, c * (P / 2 - 0.012) + 0.03, 'frgdh', long='y')
            q.boite(-L / 2, L / 2, 0.02, 0.09, a * P / 2 - 0.006, a * P / 2 + 0.012 * a + 0.006, 'frgdhb'); q.boite(-L / 2, L / 2, H * 0.5 - 0.03, H * 0.5 + 0.03, a * P / 2 - 0.006, a * P / 2 + 0.012 * a + 0.006, 'frgdhb')
        q.boite(-0.012, 0.012, 0.02, H - 0.08, -P / 2 + 0.02, P / 2 - 0.02, 'gdh')      # la cloison entre deux riz
        Rep(o, mat='vase', M=q.M, mousse=0.45).rect((-L / 2 + 0.02, 0.06, P / 2 - 0.02), (L / 2 - 0.02, 0.06, P / 2 - 0.02), (-L / 2 + 0.02, 0.10, -P / 2 + 0.02))
    for k in range(3):                                       # le couvercle du premier, poussé de travers ; celui du second, en deux
        b.place(-0.38, 0.695, -0.03, ry=11, ton=0.45 + 0.2 * bruit('cl', k)).boite(-0.45, 0.18, 0, 0.024, -0.31 + 0.207 * k, -0.107 + 0.207 * k)
    if d > 0.4:
        latte(b.avec(teinte='brun'), (0.12, 0.655, 0.10), (0.84, 0.645, 0.22), 0.024, 0.20)
        latte(b.avec(teinte='brun', ton=0.4), (0.30, 0.10, 0.36), (0.80, 0.62, 0.325), 0.20, 0.022)
    m = b.avec(teinte='brun', ton=0.62)                     # la mesure ronde, sa barre en travers
    def mesure(r, R, H):
        r.tour([(R, 0), (R, H), (R - 0.014, H), (R - 0.016, 0.02), (0, 0.02)], 12)
        for y in (0.02, H - 0.035):
            fer_de(r).tour([(R + 0.003, y), (R + 0.003, y + 0.022)], 12)
        r.boite(-R + 0.01, R - 0.01, H - 0.022, H - 0.002, -0.013, 0.013, 'frhb')
    mesure(m.place(-0.62, 0.72, 0.03, ry=30), 0.105, 0.17); mesure(m.place(0.10, 0.09, 0.31, rx=0, rz=90, ry=70), 0.075, 0.13)
    m.place(-0.33, 0.725, 0.10, ry=-35).boite(-0.17, 0.17, 0, 0.018, -0.02, 0.02, 'frgdh')      # la règle à araser
    o.volume((-0.46, 0.40, -0.02), (0.90, 0.80, 0.68)); o.volume((0.45, 0.33, -0.02), (0.90, 0.66, 0.68))
    return o


def corbeilles(d):
    """Corbeilles à ordures du marché renversées par les pillards, et deux paniers à anses, 1,6 × 0,8 × 1."""
    o = Objet('corbeilles', d, 0.65)
    v = Rep(o, mat='vannerie', teinte='pourri', usure=0.7, mousse=0.55)
    c = Rep(o, mat='ecorce', teinte='pourri', usure=0.6)
    panier_tresse(v.place(-0.72, 0.37, -0.14, rz=-86, ry=-10), 0.37, 0.76)
    fond(v.place(-0.72, 0.37, -0.14, rz=-86, ry=-10), 0.288)
    panier_tresse(v.place(0.10, 0.27, -0.32, rz=-87, ry=-16, ton=0.42), 0.27, 0.70)
    fond(v.place(0.10, 0.27, -0.32, rz=-87, ry=-16, ton=0.42), 0.21)
    def anses(r, R, H):
        panier_tresse(r, R, H)
        for s in (-1, 1):
            c.avec(M=r.M).tube([(-0.06, H, R * s), (-0.045, H + 0.10, R * 0.9 * s), (0.045, H + 0.10, R * 0.9 * s), (0.06, H, R * s)], 0.013, 4)
    anses(v.place(0.56, 0, 0.29, ton=0.55), 0.20, 0.22); anses(v.place(0.10, 0.19, 0.33, rx=78, ry=25), 0.19, 0.2)
    tas(Rep(o, mat='vase', mousse=0.75).place(0.06, 0, 0.06), 0.62, 0.6, 0.15, 'ordures')
    p = Rep(o, mat='toile', teinte='papier', usure=0.7)
    for k in range(5):
        p.avec(teinte=('papier', 'brun', 'ciment')[k % 3]).place(-0.10 + 0.34 * bruit('or', k), 0.05 + 0.05 * bruit('oy', k), -0.08 + 0.32 * bruit('oz', k), ry=360 * bruit('oa', k), rx=18 * (bruit('ox', k) - 0.5)).nappe(
            lambda s, t, k=k: ((s - 0.5) * 0.22, 0.03 * math.sin(4 * s + k) + 0.02 * math.sin(5 * t), (0.5 - t) * 0.15), 2, 2, 0.22, 0.15)
    e = Rep(o, mat='bois', teinte='brun')
    for k in range(4):
        e.place(-0.02 + 0.3 * bruit('oc', k), 0.12, -0.05 + 0.25 * bruit('od', k), ry=180 * bruit('oe', k), rz=12).boite(-0.14, 0.14, 0, 0.014, -0.02, 0.02, 'frgdh')
    o.volume((-0.36, 0.38, -0.14), (0.86, 0.76, 0.74)); o.volume((0.42, 0.27, -0.20), (0.76, 0.54, 0.62)); o.volume((0.36, 0.18, 0.30), (0.86, 0.36, 0.44))
    return o


# --- La place et les rues -----------------------------------------------------------------------------------------------------------
def pompe_puits(d):
    """« La pompe » : une borne-fontaine de fonte sur sa dalle de granit, condamnée par des planches. 1,2 × 1,3 × 1,2. Le bol barré, au
    goudron, sur la planche du milieu : le seul signe du danger (HISTOIRE.md, règle 4)."""
    o = Objet('pompe-puits', d, 0.55)
    g, f, b = Rep(o, mat='dalle', mousse=0.65), Rep(o, mat='tole', teinte='charbon', usure=0.75), Rep(o, mat='bois', teinte='brun', usure=0.65)
    g.bloc(-0.6, 0.02, 0, 0.13, -0.6, 0.6, 0.02, 'frgdh'); g.avec(ton=0.42).place(0.31, -0.012 * d, 0, rz=-1.5 * d).bloc(-0.28, 0.28, 0, 0.13, -0.6, 0.6, 0.02, 'frgdh')
    g.place(0, 0.13, -0.05).tour([(0.25, 0), (0.25, 0.05), (0.22, 0.07), (0, 0.07)], 14)
    p = f.place(0, 0.20, -0.05)
    p.tour([(0.19, 0), (0.19, 0.05), (0.15, 0.08), (0.135, 0.13), (0.135, 0.62), (0.15, 0.64), (0.15, 0.67), (0.135, 0.69), (0.135, 0.76), (0.175, 0.79), (0.175, 0.82), (0.14, 0.87), (0.08, 0.91), (0.035, 0.925), (0.035, 0.96), (0, 0.975)], 16)
    p.tube([(0, 0.52, 0.12), (0, 0.53, 0.20), (0, 0.51, 0.26), (0, 0.44, 0.28)], [0.036, 0.030, 0.030, 0.036], 8)      # le bec
    p.tube([(0, 0.53, 0.19), (0, 0.61, 0.19)], 0.014, 6); p.boite(-0.05, 0.05, 0.605, 0.625, 0.178, 0.202, 'frgdhb')        # son robinet
    for s in (-1, 1):                                        # deux poteaux, trois planches clouées à la hâte
        b.avec(teinte='noyer').boite(0.47 * s - 0.04, 0.47 * s + 0.04, 0.125, 1.22 - 0.1 * (s > 0), 0.40, 0.48, 'frgdh', long='y')
        latte(b.avec(teinte='noyer'), (0.47 * s, 0.80, 0.42), (0.47 * s, 0.15, -0.25), 0.06, 0.05)
    for k, (y0, y1, l) in enumerate(((0.35, 0.30, 0.13), (0.69, 0.74, 0.44), (1.13, 1.05, 0.13))):
        latte(b.avec(ton=0.42 + 0.12 * k, teinte='brun'), (-0.58, y0, 0.495), (0.58 - 0.12 * d * (k == 2), y1, 0.495), l, 0.026)
        for s in (-1, 1):
            fer_de(b).boite(0.47 * s - 0.011, 0.47 * s + 0.011, (y0 + y1) / 2 + (y1 - y0) * 0.41 * s - 0.011, (y0 + y1) / 2 + (y1 - y0) * 0.41 * s + 0.011, 0.505, 0.517, 'fgdhb')
    n, X, Y = b.avec(mat='enduit', teinte='charbon', usure=0, mousse=0, ton=0.12), 0.0, 0.72      # le bol barré, à la brosse
    n.nappe(lambda s, t: (X - (0.185 - 0.034 * t) * math.cos(math.pi * s), Y + 0.045 - (0.165 - 0.034 * t) * math.sin(math.pi * s), 0.5110), 14, 1, 0.5, 0.035)
    for k, (x0, y0, x1, y1, l) in enumerate(((-0.215, 0.045, 0.215, 0.053, 0.034), (-0.065, -0.135, 0.065, -0.132, 0.030), (-0.23, -0.15, 0.23, 0.155, 0.040), (0.10, -0.07, 0.102, -0.19, 0.010), (-0.13, -0.05, -0.131, -0.15, 0.009))):
        q = math.hypot(x1 - x0, y1 - y0); u, v, z = -(y1 - y0) / q * l / 2, (x1 - x0) / q * l / 2, 0.5118 + 0.0008 * k
        n.poly([(X + x0 - u, Y + y0 - v, z), (X + x1 - u, Y + y1 - v, z), (X + x1 + u, Y + y1 + v, z), (X + x0 + u, Y + y0 + v, z)])
    o.volume((0, 0.065, 0), (1.2, 0.13, 1.2)); o.volume((0, 0.65, 0.12), (1.12, 1.3, 0.80))
    return o


def pavillon(p):
    """Le cornet de tôle et sa chambre, l'axe vers y : la gueule fait 57 cm."""
    p.tour([(0, -0.04), (0.085, -0.04), (0.085, 0.12), (0.045, 0.15), (0.05, 0.24), (0.085, 0.38), (0.155, 0.52), (0.27, 0.64), (0.285, 0.645), (0.255, 0.645), (0.138, 0.525), (0.065, 0.37), (0.03, 0.22), (0, 0.22)], 12)


def haut_parleur_mural(d):
    """Le même pavillon sur une façade : dos à z = 0, vers +z, l'origine à la platine, à poser à 3,6 m au moins. Son fil part vers +x sur deux isolateurs, puis entre dans le mur."""
    o = Objet('haut-parleur-mural', d, 0.6)
    f = fer_de(Rep(o, mat='bois', teinte='brun', usure=0.6))
    f.boite(-0.07, 0.07, -0.30, 0.10, 0, 0.012, 'frgdhb', long='y')
    for x, y in ((-0.045, 0.07), (0.045, 0.07), (-0.045, -0.27), (0.045, -0.27)):
        f.place(x, y, 0.012, rx=90).tour([(0.016, 0), (0.016, 0.012), (0, 0.016)], 6)
    f.barre((0, 0.04, 0), (0, 0.04, 0.62), 0.036); f.barre((0, -0.26, 0.01), (0, 0.03, 0.50), 0.026)      # la potence et sa jambe de force
    p = Rep(o, mat='tole', teinte='ciment', usure=0.75).place(0, -0.16, 0.34, ry=10, rx=90 + 10 + 10 * d)      # pendu sous la potence, il pique du nez
    pavillon(p)
    for x in (-1, 1):                                        # l'étrier, de la potence aux flancs de la chambre
        f.tube([(0, 0.03, 0.42), (0.10 * x, 0.02, 0.42), (0.115 * x, -0.06, 0.42), (0.095 * x, -0.19, 0.42)], 0.011, 4)
    i = Rep(o, mat='verre', teinte='porcelaine', usure=0.4)
    for x, y in ((0.55, 0.16), (1.75, 0.10)):
        i.place(x, y, 0, rx=90).tour([(0.034, 0), (0.034, 0.02), (0.018, 0.032), (0.034, 0.046), (0.030, 0.062), (0, 0.066)], 8)
    w = Rep(o, mat='tole', teinte='charbon', usure=0.3)
    w.tube([(0, -0.15, 0.31), (0.10, -0.26, 0.20), (0.32, -0.10, 0.08), (0.55, 0.16, 0.034), (0.95, 0.02 - 0.10 * d, 0.03), (1.35, -0.02 - 0.10 * d, 0.03), (1.75, 0.10, 0.034), (1.98, 0.10, 0.05), (2.06, 0.10, 0.02), (2.06, 0.10, -0.02)], 0.010, 4)
    i.place(2.06, 0.10, 0, rx=90).tour([(0.030, 0), (0.030, 0.014), (0.012, 0.022)], 8)      # il entre dans le mur par une pipe de porcelaine
    return o


def haut_parleur(d):
    """Poteau de bois penché de 6 m et son pavillon de tôle. Il penche vers l'ouest, à l'opposé du port."""
    o = Objet('haut-parleur', d, 0.6)
    b = Rep(o, mat='bois', teinte='brun', usure=0.6).place(0, 1.2, 0, rz=0.8 + 3.0 * d)      # penché autour de 1,2 m : le pied reste dans sa boîte
    b.tube([(0, -1.25, 0), (0, 1.5, 0), (0, 4.8, 0)], [0.105, 0.095, 0.07], 8, bouts=True)
    f = fer_de(b)
    for k in range(8):
        s = 1 if k % 2 else -1
        f.barre((0.07 * s, 1.2 + 0.36 * k, 0), (0.165 * s, 1.2 + 0.36 * k, 0), 0.024)
    b.boite(-0.36, 0.36, 4.52, 4.62, 0.06, 0.13)
    i = b.avec(mat='verre', teinte='porcelaine', usure=0.4)
    for x in (-0.3, 0.3):
        i.place(x, 4.62, 0.095).tour([(0.02, 0), (0.042, 0.02), (0.026, 0.045), (0.042, 0.07), (0, 0.10)], 7)
    p = b.avec(mat='tole', teinte='ciment', usure=0.75).place(0, 4.12, 0.13, ry=14, rx=90 + 9 + 14 * d)      # le pavillon, la gueule vers +z, qui pique du nez
    pavillon(p)
    f.boite(-0.10, 0.10, 4.09, 4.13, -0.11, 0.11); latte(f, (0, 3.82, 0.07), (0, 4.02, 0.36), 0.03, 0.03)
    w = b.avec(mat='tole', teinte='charbon', usure=0.3)      # le fil de ligne, arraché
    w.tube([(0.3, 4.70, 0.095), (0.36, 4.3, 0.12), (0.30, 3.2, 0.10), (0.38, 2.0, 0.14), (0.33, 1.45, 0.12)], 0.010, 3)
    w.tube([(-0.3, 4.70, 0.095), (-0.15, 4.42, 0.12), (0, 4.14, 0.05)], 0.010, 3)
    o.volume((0, 3.0, 0), (0.3, 6.0, 0.3))
    return o


def tableau_avis(d):
    """Tableau noir du quartier sous son petit auvent, mural : dos à z = 0, vers +z. Papiers arrachés, plus rien d'écrit."""
    o = Objet('tableau-avis', d, 0.6)
    b = Rep(o, mat='bois', teinte='brun', usure=0.65)
    n = b.avec(teinte='charbon', usure=0.75, ton=0.4)
    for k in range(4):                                       # le panneau noir, en planches ; une a glissé
        n.avec(ton=0.36 + 0.12 * bruit('ta', k)).place(0, 0, 0, rz=1.6 * d * (k == 1)).boite(-0.95, 0.95 - 0.5 * d * (k == 3), 1.02 + 0.29 * k, 1.30 + 0.29 * k, 0.03, 0.055, 'frgdhb')
    for x in (-0.99, 0.99):
        b.boite(x - 0.045, x + 0.045, 0.92, 2.44, 0.0, 0.09, 'fgdhb', long='y')
    b.boite(-1.03, 1.03, 0.92, 1.01, 0.0, 0.095); b.boite(-1.03, 1.03, 2.19, 2.27, 0.0, 0.095); b.boite(-0.95, 0.95, 1.0, 1.02, 0.03, 0.12)
    for x in (-0.99, 0.99):                                  # l'auvent, au-dessus de 2,4 m
        latte(b, (x, 2.70, 0.02), (x, 2.46, 0.50), 0.06, 0.05); b.boite(x - 0.03, x + 0.03, 2.40, 2.74, 0, 0.05, 'fgdhb', long='y')
    for y, z in ((2.70, 0.04), (2.475, 0.47)):              # les deux pannes
        b.boite(-1.04, 1.04, y - 0.02, y + 0.02, z - 0.02, z + 0.02)
    for k in range(9):
        if bruit('tb', k) > 0.28 * d:
            q = b.place(-1.08 + 0.24 * k + 0.12, 2.735, 0.0, rx=26.5, ry=5 * d * (bruit('tc', k) - 0.5), ton=0.38 + 0.28 * bruit('td', k))
            q.boite(-0.115, 0.115, 0, 0.018, 0, 0.58 - 0.15 * d * (bruit('te', k) > 0.6), 'frgdhb', long='w')
    p = Rep(o, mat='toile', usure=0.75, mousse=0.45)
    for k, (x, y, L, H, a) in enumerate(((-0.62, 2.10, 0.34, 0.46, -2), (-0.18, 2.13, 0.40, 0.30, 3), (0.32, 2.08, 0.30, 0.42, 1), (-0.42, 1.55, 0.44, 0.34, 2), (0.14, 1.60, 0.26, 0.36, -4), (0.66, 1.72, 0.32, 0.5, 2))):
        q = 0.25 + 0.75 * bruit('pa', k) if d > 0.3 else 1   # ce qui reste du papier ; le bas se décolle et roule
        p.place(x, y, 0.062, rz=a, teinte=('papier', 'ivoire', 'ciment')[k % 3], ton=0.45 + 0.15 * bruit('pt', k)).nappe(
            lambda s, t, k=k, q=q, L=L, H=H: ((s - 0.5) * L, -H * (0.05 + 0.95 * q * (1 - t) * (0.7 + 0.5 * bruit('pd', k, round(s * 5)))) if t < 1 else 0, 0.10 * max(0, 0.55 - t) ** 2 + 0.004), 5, 3, L, H, souple=lambda s, t: 0.5 * (1 - t))
    fer = fer_de(b)
    for x, y in ((-0.76, 2.06), (-0.5, 2.07), (0.02, 2.09), (0.52, 1.68), (0.80, 1.69), (0.7, 1.35), (-0.2, 1.35)):
        fer.boite(x - 0.01, x + 0.01, y - 0.01, y + 0.01, 0.055, 0.075, 'fgdhb')
    o.volume((0, 1.6, 0.06), (2.08, 1.36, 0.12))
    return o


def garde_boue(r, x, y, R, a0, a1, l=0.055):
    """Bande de tôle au-dessus d'une roue, de l'angle a0 à a1 (degrés)."""
    q = lambda s: math.radians(a1 + (a0 - a1) * s)
    r.nappe(lambda s, t: (x + R * math.cos(q(s)), y + R * math.sin(q(s)), l * (t - 0.5)), 7, 1, 1.0, l)


def moitie_velo(r, d, braque):
    """L'avant d'un vélo d'adulte à cadre droit, jusqu'à la selle : pédalier en (-0,06 ; 0,29), roue avant en (0,60 ; 0,34)."""
    p, f = r.avec(mat='tole', teinte='charbon', usure=0.75), fer_de(r)
    pedalier, selle, haut, bas = (-0.06, 0.29, 0), (-0.21, 0.82, 0), (0.385, 0.85, 0), (0.43, 0.70, 0)
    for a, b in ((selle, haut), (bas, pedalier), (pedalier, selle)):
        p.tube([a, b], 0.017, 5)
    p.tube([(0.37, 0.90, 0), (0.445, 0.65, 0)], 0.023, 6, bouts=True); f.tube([selle, (-0.235, 0.91, 0)], 0.013, 5)
    q = r.place(0.42, 0, 0, ry=braque)
    c, g = p.avec(M=q.M), f.avec(M=q.M)
    for s in (-1, 1):
        c.tube([(0.02, 0.66, 0.045 * s), (0.10, 0.48, 0.05 * s), (0.18, 0.34, 0.05 * s)], 0.012, 5)
        g.tube([(-0.07, 1.0, 0), (-0.03, 1.02, 0.11 * s), (-0.09, 1.02, 0.24 * s), (-0.19, 1.0, 0.27 * s)], 0.011, 5)
        r.avec(M=q.M, mat='bois', teinte='noyer').tube([(-0.12, 1.013, 0.25 * s), (-0.23, 0.99, 0.275 * s)], 0.018, 6, bouts=True)
    g.tube([(-0.05, 0.89, 0), (-0.07, 1.0, 0)], 0.013, 5)
    roue_velo(q.place(0.18, 0.34, 0), 0.34, 'av', d, 0.035 * d)
    garde_boue(c, 0.18, 0.34, 0.365, 45, 170)
    s_ = r.avec(mat='toile', teinte='cuir', usure=0.7).place(-0.25, 0.90, 0, rz=6)
    coussin(s_, 0.27, 0.07, 0.18, 'selle', 0.0, 8, 3)
    f.place(*pedalier, rx=90).tour([(0.085, -0.006), (0.095, 0), (0.085, 0.006), (0, 0.006)], 10)
    f.tube([(-0.06, 0.29, -0.09), (-0.06, 0.29, 0.09)], 0.016, 5)
    for s in (-1, 1):
        f.barre((-0.06, 0.29, 0.085 * s), (-0.06 + 0.13 * s, 0.29 - 0.10 * s, 0.095 * s), 0.022, 0.014)
        if s < 0 or d < 0.5:
            r.avec(mat='bois', teinte='noyer').boite(-0.06 + 0.13 * s - 0.045, -0.06 + 0.13 * s + 0.045, 0.28 - 0.10 * s, 0.30 - 0.10 * s, 0.10 * s if s > 0 else -0.19, 0.19 if s > 0 else -0.10)


def velo(d):
    """Vélo d'adulte à cadre droit, tombé sur le flanc : il repose sur ses roues et un bout de guidon."""
    o = Objet('velo', d, 0.7)
    r = Rep(o).place(0, 0.01, 0.46, rx=-73)
    moitie_velo(r, d, -20)
    p, f = r.avec(mat='tole', teinte='charbon', usure=0.75), fer_de(r)
    x = -0.55
    for s in (-1, 1):
        p.tube([(-0.06, 0.29, 0.03 * s), (x, 0.34, 0.055 * s)], 0.011, 5); p.tube([(-0.21, 0.80, 0.02 * s), (x, 0.34, 0.055 * s)], 0.010, 5)
        f.tube([(x, 0.34, 0.075 * s), (x - 0.10, 0.74, 0.075 * s)], 0.007, 3)      # le porte-bagages
        f.tube([(-0.24, 0.76, 0.065 * s), (x - 0.24, 0.74, 0.075 * s)], 0.009, 4)
    for u in (-0.38, -0.54, -0.70, -0.79):
        f.tube([(u, 0.75, -0.075), (u, 0.75, 0.075)], 0.009, 4)
    roue_velo(r.place(x, 0.34, 0), 0.34, 'ar', d)
    garde_boue(p, x, 0.34, 0.365, 20, 190)
    f.place(x, 0.34, 0.03, rx=90).tour([(0.03, -0.004), (0.035, 0), (0, 0.004)], 7)
    f.tube([(-0.06, 0.38, 0.035), (-0.30, 0.375, 0.035), (x, 0.375, 0.035)], 0.007, 3)
    f.tube([(-0.06, 0.20, 0.035), (-0.32, 0.22 if d < 0.5 else 0.13, 0.035), (x, 0.305, 0.035)], 0.007, 3)      # la chaîne, détendue
    o.volume((0, 0.28, -0.05), (1.8, 0.56, 1.0))
    return o


def triporteur(d):
    """Triporteur à plateau : un avant de vélo, un plateau de planches entre deux roues. L'avant est vers +x."""
    o = Objet('triporteur', d, 0.65)
    X, R = -0.72, 0.34
    moitie_velo(Rep(o).place(0.72, 0, 0), d, -28)
    r = Rep(o)
    p, f, b = r.avec(mat='tole', teinte='charbon', usure=0.75), fer_de(r), r.avec(mat='bois', teinte='brun', usure=0.65)
    f.tube([(X, R, -0.62), (X, R, 0.62)], 0.019, 6, bouts=True)
    p.tube([(0.66, 0.29, 0), (-0.05, 0.33, 0), (X, R, 0)], 0.022, 6)
    for s in (-1, 1):
        roue_velo(r.place(X, R, 0.56 * s, rx=4 * d * s), R, ('tr', s), d, 0.03 * d * (s > 0))
        p.tube([(0.50, 0.72, 0.02 * s), (0.10, 0.50, 0.36 * s), (-1.30, 0.50, 0.38 * s)], 0.017, 5)
        f.tube([(X - 0.03, R, 0.42 * s), (X - 0.12, 0.50, 0.38 * s)], 0.014, 4); f.tube([(X + 0.03, R, 0.42 * s), (X + 0.12, 0.50, 0.38 * s)], 0.014, 4)
        z = 0.44 * s                                         # les ridelles basses
        if s < 0 or d < 0.5:
            b.boite(-1.32, 0.12, 0.66, 0.74, z - 0.012, z + 0.012, 'frgdhb'); b.boite(-1.32, 0.12, 0.55, 0.62, z - 0.012, z + 0.012, 'frgdhb')
        else:
            latte(b, (-1.32, 0.70, z), (-0.55, 0.66, z), 0.08, 0.024); latte(b, (-1.32, 0.585, z), (0.12, 0.585, z), 0.07, 0.024)
        for u in (-1.28, -0.60, 0.08):
            b.boite(u - 0.022, u + 0.022, 0.52, 0.76, z - 0.034 * s - 0.018, z - 0.034 * s + 0.018, 'frgdh', long='y')
    for u in (-1.2, -0.6, 0.0):
        b.boite(u - 0.03, u + 0.03, 0.50, 0.535, -0.43, 0.43, 'frgdb', long='w')
    for k in range(6):
        a = -0.44 + 0.147 * k
        if k != 4 or d < 0.5:
            b.avec(ton=0.38 + 0.28 * bruit('tp', k)).boite(-1.33, 0.13 - 0.5 * d * (k == 3), 0.535, 0.56, a + 0.003, a + 0.144)
    b.boite(0.10, 0.125, 0.56, 0.74, -0.42, 0.42, 'frgdhb')
    c = r.avec(mat='ecorce', teinte='pourri')                # la corde d'arrimage
    c.tube([(-0.9, 0.75, -0.46), (-0.8, 0.60, -0.2), (-0.55, 0.575, 0.0), (-0.75, 0.575, 0.18), (-0.95, 0.575, 0.05), (-0.8, 0.575, -0.08)], 0.013, 4)
    o.volume((-0.60, 0.38, 0), (1.5, 0.76, 1.2)); o.volume((0.85, 0.52, 0), (1.45, 1.04, 0.56))
    return o


def berline(d):
    """Voiture de fonction ronde des années 50, sans marque, 4,5 × 1,6 × 1,8 ; avant vers +x. Portes ouvertes côté +z, vitres parties."""
    o = Objet('berline', d, 0.8)
    t = Rep(o, mat='tole', teinte='ciment', usure=0.82, mousse=0.5, ton=0.42).place(0, 0, -0.13)
    noir, fer, cr = t.avec(teinte='charbon', ton=0.2), fer_de(t), t.avec(mat='acier', teinte='brut', usure=0.7)
    av, ar, A = 1.42, -1.42, 0.40
    def bas_de_caisse(x, y):                                 # le bas de l'aile remonte autour de la roue
        for c in (av, ar):
            if abs(x - c) < A - 0.001:
                y = max(y, 0.33 + math.sqrt(A * A - (x - c) ** 2))
        return y
    def coupe(x, w, y, ceint, epaule, pav, larg):            # une tranche, du bas +z au bas -z en passant par le dessus
        y = bas_de_caisse(x, y)
        m = [(y, w), ((y + ceint) / 2 + 0.03, w + 0.025), (ceint - 0.05, w), (ceint, w - 0.07), (epaule, w - 0.22), (pav - 0.10 if larg > 0.4 else pav - 0.05, larg), (pav - 0.012, larg * 0.6)]
        return [(x, a, b) for a, b in m] + [(x, pav, 0)] + [(x, a, -b) for a, b in m[::-1]]
    capot = [coupe(x, w, y, c, c - 0.035, h, 0.36) for x, w, y, c, h in (
        (0.78, 0.77, 0.30, 0.99, 1.07), (1.02, 0.775, 0.30, 0.98, 1.07), (1.07, 0.775, 0.30, 0.975, 1.07), (1.22, 0.775, 0.30, 0.965, 1.06), (1.42, 0.775, 0.30, 0.95, 1.04), (1.62, 0.77, 0.30, 0.92, 1.01),
        (1.77, 0.76, 0.30, 0.89, 0.98), (1.82, 0.75, 0.30, 0.88, 0.97), (2.04, 0.68, 0.33, 0.79, 0.89), (2.16, 0.57, 0.40, 0.68, 0.76))]
    basse, pourrie = (lambda i, j: j in (0, 13)), (lambda i, j: j not in (0, 13))      # la rouille a mangé la tôle du bas
    peau(t, capot, basse); peau(fer, capot, pourrie)
    t.poly(capot[-1][::-1])
    arriere = [coupe(x, w, y, c, e, h, l) for x, w, y, c, e, h, l in (
        (-2.20, 0.52, 0.42, 0.66, 0.68, 0.74, 0.26), (-2.08, 0.67, 0.34, 0.80, 0.82, 0.90, 0.34), (-1.82, 0.755, 0.30, 0.90, 0.92, 1.06, 0.41), (-1.77, 0.76, 0.30, 0.91, 0.93, 1.10, 0.43), (-1.62, 0.77, 0.30, 0.94, 0.96, 1.21, 0.48),
        (-1.42, 0.775, 0.30, 0.965, 0.99, 1.33, 0.53), (-1.22, 0.775, 0.30, 0.98, 1.01, 1.44, 0.56), (-1.07, 0.775, 0.30, 0.99, 1.02, 1.50, 0.575), (-1.02, 0.775, 0.30, 0.99, 1.02, 1.51, 0.58), (-0.95, 0.77, 0.30, 0.99, 1.02, 1.53, 0.585))]
    peau(t, arriere, lambda i, j: j in (0, 13) or (i in (4, 5) and j in (6, 7))); peau(fer, arriere, pourrie)      # le trou : la lunette
    t.poly(arriere[0])
    pav = [[(x, y - 0.10, w), (x, y - 0.012, w * 0.6), (x, y, 0), (x, y - 0.012, -w * 0.6), (x, y - 0.10, -w)] for x, y, w in ((-0.95, 1.53, 0.585), (-0.5, 1.575, 0.60), (-0.05, 1.58, 0.60), (0.28, 1.545, 0.585), (0.44, 1.49, 0.56))]
    peau(t.avec(ton=0.5), pav)
    for s in (-1, 1):
        q = lambda x, y, z: (x, y, z * s)
        latte(t, q(0.80, 1.0, 0.66), q(0.43, 1.40, 0.555), 0.05, 0.05)      # montants, longeron de toit, bas de caisse
        latte(t, q(-0.09, 0.31, 0.74), q(-0.09, 1.0, 0.72), 0.07, 0.05); latte(t, q(-0.09, 1.0, 0.70), q(-0.09, 1.46, 0.59), 0.06, 0.04)
        fer.boite(-0.98, 0.80, 0.24, 0.32, *sorted((0.62 * s, 0.76 * s)))
        pneu(t.place(av, 0.27, 0.66 * s, ry=(0 if s > 0 else 180) - 12), 0.325, 0.17, 0.27); pneu(t.place(ar, 0.27, 0.66 * s, ry=0 if s > 0 else 180), 0.325, 0.17, 0.27)
        def porte(x, L, a, dz):                              # tôle, puis cadre de vitre rentrant
            p = t.place(x, 0, 0.765 * s, ry=a * s, ton=0.44)
            n = [(y, z * s) for y, z in ((0.32, 0), (0.66, 0.025), (0.93, 0.0), (0.985, -0.06))]
            S = [[(u, y, z) for y, z in n][::s] for u in (-L, -0.01)]
            peau(p, S)
            peau(noir.avec(M=p.M), [[(u, y, z - 0.035 * s) for y, z in n][::-s] for u in (-L, -0.01)])
            for u in (-L, -0.01):
                p.boite(u - 0.01, u + 0.01, 0.32, 0.95, *sorted((-0.035 * s, 0.005 * s)))
            h = lambda u, y: (u, y, (-0.06 - 0.115 * (y - 0.985) / 0.43) * s)
            latte(p, h(-0.02, 0.985), h(-0.02 - dz, 1.41), 0.035, 0.03); latte(p, h(-0.02 - dz, 1.41), h(-L, 1.415), 0.035, 0.03); latte(p, h(-L, 1.415), h(-L, 0.985), 0.035, 0.03)
            cr.avec(M=p.M).tube([(-L + 0.06, 0.88, 0.02 * s), (-L + 0.07, 0.88, 0.06 * s), (-L + 0.19, 0.875, 0.055 * s)], 0.011, 4)
        o_ = d > 0.3
        porte(0.77, 0.84, 17 * o_ * (s > 0), 0.35)
        if s > 0 or d < 0.5:                                 # l'autre porte arrière a été emportée
            porte(-0.11, 0.83, 15 * o_ * (s > 0), 0.02)
        p = cr.place(2.07, 0.70, 0.57 * s, rz=-90, ry=-14 * s)      # le phare crevé
        p.tour([(0.0, -0.06), (0.06, -0.05), (0.095, 0.05), (0.105, 0.07), (0.088, 0.07), (0.05, 0.0), (0, -0.02)], 10)
        fer.boite(-2.205, -2.16, 0.55, 0.63, *sorted((0.38 * s, 0.50 * s)))
    noir.boite(-1.05, 0.9, 0.25, 0.27, -0.7, 0.7, 'hb'); noir.boite(0.74, 0.78, 0.28, 1.0, -0.70, 0.70); noir.boite(0.60, 0.76, 0.84, 0.99, -0.68, 0.68)
    noir.boite(-1.12, -1.08, 0.27, 0.95, -0.70, 0.70)
    c = t.avec(mat='toile', teinte='cuir', usure=0.75, ton=0.45)      # les banquettes
    for x in (0.12, -0.78):
        c.boite(x - 0.24, x + 0.24, 0.33, 0.52, -0.62, 0.62, 'frgdh'); c.place(x - 0.25, 0.48, 0, rz=12).boite(-0.06, 0.05, 0, 0.50, -0.62, 0.62, 'frgdh')
    v = noir.place(0.50, 0.92, -0.34, rz=28).place(ry=90)
    v.tube(rond(0.19, 12), 0.012, 4); v.barre((-0.18, 0, 0), (0.18, 0, 0), 0.02); noir.tube([(0.50, 0.92, -0.34), (0.72, 0.80, -0.34)], 0.016, 4)
    noir.boite(2.13, 2.175, 0.42, 0.66, -0.36, 0.36, 'fgdhb')      # la calandre : quatre barres couchées, simples
    for k in range(4):
        if k != 2 or d < 0.6:
            cr.tube([(2.15, 0.45 + 0.06 * k, 0.38), (2.20, 0.45 + 0.06 * k, 0.2), (2.215, 0.45 + 0.06 * k, 0), (2.20, 0.45 + 0.06 * k, -0.2), (2.15, 0.45 + 0.06 * k, -0.38)], 0.013, 4)
    for s in (-1, 1):                                        # pare-chocs ; celui de derrière pend
        q = cr.place(0, 0, 0, rx=7 * d * (s < 0))
        for z0, z1, x0, x1 in ((-0.78, -0.5, 2.10, 2.24), (-0.5, 0.5, 2.24, 2.24), (0.5, 0.78, 2.24, 2.10)):
            latte(q, (x0 * s, 0.38, z0), (x1 * s, 0.38, z1), 0.10, 0.03)
        for z in (-0.4, 0.4):
            fer.boite(*sorted((2.05 * s, 2.23 * s)), 0.36, 0.40, z - 0.02, z + 0.02)
    o.volume((0, 0.52, -0.13), (4.5, 1.04, 1.58)); o.volume((-0.50, 1.29, -0.13), (2.05, 0.58, 1.3)); o.volume((-0.05, 0.71, 0.77), (1.8, 1.42, 0.26))
    return o


def echafaudage(d):
    """Échafaudage de bambous liés de lanières, contre une façade (dos à z = 0), 4 × 6,5 × 0,6 ; la moitié est tombée."""
    o = Objet('echafaudage', d, 0.6)
    b, l, p = Rep(o, mat='ecorce', teinte='bambou', usure=0.55, ton=0.42), Rep(o, mat='ecorce', teinte='pourri'), Rep(o, mat='bois', teinte='brun', usure=0.65)
    tombe = d > 0.35
    def noeud(x, y, z):                                      # une ligature, en manchon de lanières
        l.place(x, y, z, rz=20 * (bruit('no', x, y, z) - 0.5)).tour([(0.044, -0.045), (0.064, -0.03), (0.064, 0.03), (0.044, 0.045)], 6)
    ZS, YS = (0.10, 0.52), (1.75, 3.45, 5.15)
    haut = {-1.9: 6.5, -0.72: 6.35, 0.5: 4.3 if tombe else 6.4, 1.7: 2.3 if tombe else 6.3}
    for x, H in haut.items():
        for z in ZS:
            h = H - 0.35 * bruit('eh', x, z)
            canne(b, (x + 0.03, 0, z), (x + 0.10 * (bruit('ei', x, z) - 0.5), h, z), 0.040, 5, 0.95)
            for y in YS:
                if y < h - 0.1:
                    noeud(x, y, z)
    for y in YS:
        for z in ZS:
            fin = 1.98 if not tombe else {1.75: 1.98, 3.45: 0.72, 5.15: -0.45}[y]
            canne(b, (-1.99, y, z + (0.045 if z > 0.3 else -0.045)), (fin, y + 0.05 * bruit('ej', y, z), z + (0.045 if z > 0.3 else -0.045)), 0.032, 5, 0.9)
        for x in haut:
            if y < haut[x] - 0.4:
                canne(b, (x + 0.06, y - 0.07, 0.03), (x + 0.06, y - 0.07, 0.59), 0.028, 5, 9)
    canne(b, (-1.95, 0.15, 0.585), (-0.62, 3.40, 0.585), 0.030, 5, 0.9); canne(b, (-0.70, 3.5, 0.585), (-1.92, 6.1, 0.585), 0.030, 5, 0.9)
    for y, a, c in ((1.80, -1.98, 0.62), (3.50, -1.98, -0.60)):      # les planches des platelages
        for k in range(3):
            if not (k == 1 and y > 3 and d > 0.5):
                p.avec(ton=0.4 + 0.2 * bruit('ek', y, k)).boite(a, c - 0.2 * bruit('el', y, k), y, y + 0.03, 0.12 + 0.135 * k, 0.245 + 0.135 * k, 'frgdhb')
    if tombe:                                                # le côté du port : perches rompues, prises dans le reste
        canne(b, (0.52, 4.2, 0.50), (1.90, 1.95, 0.48), 0.032, 5, 0.9); canne(b, (0.60, 3.42, 0.14), (1.98, 0.02, 0.20), 0.036, 5, 0.9)
        canne(b, (0.75, 0.04, 0.38), (1.96, 2.75, 0.30), 0.032, 5, 0.9); canne(b, (0.62, 0.05, 0.53), (1.99, 0.09, 0.42), 0.036, 5, 0.9)
        latte(p, (0.62, 1.82, 0.30), (1.70, 0.03, 0.34), 0.03, 0.14)
        for x, y, z in ((0.5, 4.05, 0.52), (-0.45, 5.17, 0.565), (0.72, 3.46, 0.565)):      # lanières qui pendent
            l.tube([(x, y, z), (x + 0.04, y - 0.25, z + 0.02), (x - 0.01, y - 0.55, z)], 0.010, 3)
    o.volume((-0.68, 3.25, 0.3), (2.64, 6.5, 0.6)); o.volume((1.32, 1.3 if tombe else 3.25, 0.3), (1.36, 2.6 if tombe else 6.5, 0.6))
    return o


def palanche(d):
    """La perche et les deux seaux du porteur d'eau, posés au sol ; moins de 0,3 m de haut, aucun volume."""
    o = Objet('palanche', d, 0.6)
    b, c = Rep(o, mat='bois', teinte='brun', usure=0.6, mousse=0.6), Rep(o, mat='ecorce', teinte='pourri')
    q = Rep(o, mat='ecorce', teinte='bambou', usure=0.6, ton=0.3).place(0, 0.022, 0.20, ry=-5)      # une perche plate, relevée aux bouts
    peau(q, [[(x, y + h, z) for y, z in ((-0.018, 0.026), (0.004, 0.034), (0.02, 0.0), (0.004, -0.034), (-0.018, -0.026), (-0.018, 0.026))] for x, h in ((-0.78, 0.035), (-0.70, 0.012), (-0.35, 0.0), (0, 0.004), (0.35, 0.0), (0.70, 0.012), (0.78, 0.035))])
    for x in (-0.73, 0.73):
        c.avec(M=q.M).tube([(x, 0.045, 0.0), (x, 0.01, 0.04), (x, -0.012, 0.0), (x, 0.01, -0.04), (x, 0.045, 0.0)], 0.011, 4)
    baquet(b.place(-0.48, 0, -0.10, ton=0.45), 0.145, 0.25)
    c.tube([(-0.48 - 0.135, 0.24, -0.10), (-0.66, 0.10, -0.02), (-0.68, 0.02, 0.10), (-0.55, 0.015, 0.20), (-0.36, 0.015, 0.10), (-0.33, 0.12, -0.05), (-0.345, 0.24, -0.10)], 0.010, 4)
    if d > 0.4:                                              # l'autre a roulé, une douelle en moins
        baquet(b.place(0.30, 0.138, -0.14, rz=-86, ry=24), 0.135, 0.25)
        fond(b.place(0.30, 0.138, -0.14, rz=-86, ry=24), 0.116)
        b.place(0.68, 0.012, 0.03, ry=40).boite(-0.12, 0.12, 0, 0.016, -0.03, 0.03, 'frgdh')
        c.tube([(0.52, 0.02, -0.12), (0.66, 0.015, -0.06), (0.72, 0.015, 0.10), (0.60, 0.04, 0.20)], 0.010, 4)
    else:
        baquet(b.place(0.45, 0, -0.12), 0.145, 0.25)
    return o


# --- Ce que le jeu casse : deux modèles chacun, mêmes cotes -------------------------------------------------------------------------
def perce(trous, x, y):
    """La case (x, y) est-elle dans un des trous (centre, rayons) ?"""
    return any(((x - a) / p) ** 2 + ((y - b) / q) ** 2 < 1 for a, b, p, q in trous)


def natte(r, x0, x1, y0, y1, z, cle, trous=(), decolle=0.0):
    """Natte tendue, dehors vers +z ; decolle : le coin bas droit se roule."""
    n, m = max(3, round((x1 - x0) / 0.2)), max(4, round((y1 - y0) / 0.24))
    def P(i, j):
        x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m
        c = max(0, decolle - math.hypot(1 - i / n, j / m)) * (x1 - x0)
        return (x - 0.8 * c, y + 0.7 * c, z + 0.012 * bruit(cle, i, j) + 0.10 * math.sin(min(1, 2.5 * c) * math.pi / 2))
    peau(r, [[P(i, j) for j in range(m + 1)] for i in range(n + 1)], lambda i, j: perce(trous, x0 + (x1 - x0) * (i + 0.5) / n, y0 + (y1 - y0) * (j + 0.5) / m), 0.7)


def rang_de_planches(b, x, fin, z, cle, d, trous, bas=0.0, hauts=(2.70, 2.98)):
    """Planches debout jointives de x à fin ; celles qui passent dans un trou sont rompues : un pied éclaté, parfois un haut qui pend."""
    k = 0
    while x < fin - 0.08:
        n = lambda *a: bruit(cle, k, *a)
        l = min(0.17 + 0.13 * n('l'), fin - x)
        y1 = hauts[0] + (hauts[1] - hauts[0]) * n('h')
        q = b.avec(ton=0.34 + 0.32 * n('t'), teinte=BOIS[int(5 * n('c'))])
        trou = next((c for c in trous if abs(x + l / 2 - c[0]) < c[2]), None)
        zz = z + 0.012 * (k % 2)
        if trou:
            h = trou[3] * math.sqrt(1 - ((x + l / 2 - trou[0]) / trou[2]) ** 2)
            debout(q, x + 0.004, x + l - 0.004, bas, trou[1] - h, zz, 0.024, 0.10 + 0.18 * n('p'))
            if n('q') > 0.2:
                debout(q, x + 0.004, x + l - 0.004, trou[1] + h, y1, zz, 0.024, 0, 0.10 + 0.16 * n('r'))
        else:
            q.place(x + l / 2, 0, 0, rz=2.0 * d * (n('a') - 0.5)).boite(-l / 2 + 0.004, l / 2 - 0.004, bas + 0.03 * n('b'), y1, zz - 0.012, zz + 0.012, 'frgdhb', long='y')
        x += l
        k += 1


def une_cloison(nom, d, casse):
    """Cloison fine de planches et de nattes, 6 × 3 × 0,4."""
    o = Objet(nom, d, 0.6)
    b, v = Rep(o, mat='bois', teinte='brun', usure=0.6), Rep(o, mat='vannerie', teinte='pourri', usure=0.7, ton=0.5)
    trous = ((-1.75, 1.05, 0.36, 0.30), (1.55, 1.95, 0.34, 0.28), (2.55, 0.75, 0.24, 0.24)) if casse else ()      # trop étroits pour passer
    for x in (-2.94, -0.98, 0.98, 2.94):
        b.avec(teinte='noyer').boite(x - 0.05, x + 0.05, 0, 3.0, -0.17, -0.07, 'frgdh', long='y')
    for y in (0.35, 1.45, 2.60):
        b.boite(-2.99, 2.99, y - 0.045, y + 0.045, -0.07, -0.02, 'frgdhb')
    rang_de_planches(b, -2.99, 2.99, 0.0, 'cloison', d, trous)
    for k, (x0, x1, y0, y1) in enumerate(((-2.62, -1.12, 0.42, 2.45), (0.42, 2.02, 0.75, 2.62))):
        natte(v.avec(ton=0.46 + 0.1 * k), x0, x1, y0, y1, 0.045, ('nat', k), trous, 0.75 if casse and k == 0 else 0.22 * d)
        for y in (y0 + 0.10, y1 - 0.08):
            if not (casse and y < 1 and k == 0):
                latte(b, (x0 - 0.06, y, 0.072), (x1 + 0.06, y + 0.04 * (k - 0.5), 0.072), 0.055, 0.02)
    latte(b.avec(ton=0.6), (-0.95, 0.12, 0.05), (0.30, 2.35, 0.05), 0.12, 0.024)      # l'écharpe clouée en travers
    if casse:
        latte(b, (-1.95, 0.025, 0.10), (-1.15, 0.03, 0.15), 0.024, 0.14); latte(b, (1.05, 0.02, 0.14), (1.78, 0.03, 0.09), 0.024, 0.12)
        latte(b, (1.92, 2.24, 0.055), (1.70, 1.38, 0.12), 0.13, 0.02)      # un morceau qui pend à son clou
    o.volume((0, 1.5, 0), (6, 3, 0.4))
    return o


def une_palissade(nom, d, casse):
    """Palissade de récupération dressée par les familles, 6 × 3 × 0,4 : bambous, planches de bateau, un vantail, de la tôle."""
    o = Objet(nom, d, 0.65)
    b, m, c = Rep(o, mat='bois', teinte='brun', usure=0.65), Rep(o, mat='ecorce', teinte='bambou', usure=0.55, ton=0.4), Rep(o, mat='ecorce', teinte='pourri', usure=0.6)
    trous = ((-2.05, 1.15, 0.36, 0.30), (1.62, 1.30, 0.38, 0.28), (-1.15, 2.05, 0.22, 0.24)) if casse else ()
    for k, x in enumerate((-2.90, -1.45, 0.02, 1.42, 2.90)):
        m.avec(teinte='brun', ton=0.45).tube([(x, 0, -0.13), (x + 0.03, 1.5, -0.13), (x - 0.02, 2.80 + 0.15 * bruit('pp', k), -0.13)], [0.062, 0.055, 0.045], 6, bouts=True)
    for y in (0.55, 1.62, 2.40):
        for a, e in ((-2.98, 2.98),):
            canne(m, (a, y, -0.045), (e, y + 0.05 * bruit('pr', y), -0.045), 0.035, 5, 0.9)
    def bambous(debut, fin, cle):
        x, k = debut, 0
        while x < fin - 0.03:
            n = lambda *a: bruit(cle, k, *a)
            R = 0.034 + 0.014 * n('r')
            x += R
            h, z = 2.35 + 0.62 * n('h') ** 1.5, 0.035 + 0.02 * (n('z') - 0.5)
            t = next((q for q in trous if abs(x - q[0]) < q[2]), None)
            q = m.avec(ton=0.32 + 0.3 * n('t'))
            if t:
                e = t[3] * math.sqrt(1 - ((x - t[0]) / t[2]) ** 2)
                q.tube([(x, 0, z), (x, t[1] - e, z), (x + 0.02, t[1] - e + 0.12, z + 0.02)], [R, R, 0.006], 5)
                if n('q') > 0.35:
                    q.tube([(x, h, z), (x, t[1] + e, z), (x - 0.02, t[1] + e - 0.10, z)], [R, R, 0.006], 5, bouts=True)
            else:
                canne(q, (x + 0.06 * d * (n('i') - 0.5), 0, z), (x, h, z), R, 5, 1.2)
            x += R + 0.004
            k += 1
        for y in (0.55, 1.62, 2.40):                         # la corde qui les tient à la traverse
            if not (casse and y == 1.62):
                n = max(2, round((fin - debut) / 0.16))
                c.tube([(debut + (fin - debut) * i / n, y + 0.035 * (-1) ** i, 0.098 if i % 2 else 0.088) for i in range(n + 1)], 0.011, 3)
    rang_de_planches(b, -2.98, -1.52, 0.03, 'pal1', d, trous, 0.0, (2.45, 2.95))
    for x, fin, cle in ((-1.50, -0.78, 'pb1'), (0.08, 0.72, 'pb2'), (2.32, 2.97, 'pb3')):
        bambous(x, fin, cle)
    # Un vantail de maison, posé debout.
    p = b.place(-0.36, 0.02, 0.05, rz=1.5, teinte='laque', ton=0.42)
    p.boite(-0.38, 0.38, 0, 2.25, -0.02, 0.02, 'frgdhb', long='y')
    for y0, y1 in ((0.12, 0.85), (0.98, 1.25), (1.38, 2.12)):
        p.avec(teinte='noyer').boite(-0.28, 0.28, y0, y1, 0.02, 0.036, 'fgdhb', long='y')
    latte(b, (-0.80, 2.52, 0.055), (0.10, 2.44, 0.055), 0.22, 0.024)
    # Une tôle rouillée, des planches de bateau en travers.
    tole = Rep(o, mat='rouille', usure=0.6)
    TY = (0.04, 0.55, 0.95, 1.15, 1.35, 1.65)
    peau(tole, [[(0.74 + 1.56 * i / 20, y, 0.05 + 0.016 * (-1) ** i) for y in TY] for i in range(21)], lambda i, j: perce(trous, 0.74 + 1.56 * (i + 0.5) / 20, (TY[j] + TY[j + 1]) / 2), 0.4)
    for k in range(5):
        y = 1.76 + 0.225 * k
        if casse and k == 0:
            latte(b.avec(ton=0.4 + 0.1 * k), (0.74, y, 0.045), (1.22 + 0.08 * k, y, 0.045), 0.215, 0.028); latte(b.avec(ton=0.45), (2.30, y, 0.045), (2.12, y - 0.01, 0.045), 0.215, 0.028)
        else:
            b.avec(ton=0.36 + 0.25 * bruit('pq', k), teinte=BOIS[k]).boite(0.74, 2.32 - 0.12 * bruit('ps', k), y - 0.108, y + 0.108, 0.03, 0.058, 'frgdhb')
    latte(b.avec(ton=0.62), (-2.85, 2.25, 0.075), (-1.60, 0.45, 0.075), 0.13, 0.024) if not casse else latte(b.avec(ton=0.6), (-2.85, 2.25, 0.075), (-2.42, 1.62, 0.09), 0.13, 0.024)
    if casse:
        for x0, x1, z0, z1, t in ((-2.35, -1.55, 0.10, 0.17, 0.14), (1.25, 2.1, 0.16, 0.10, 0.12)):
            latte(b, (x0, 0.02, z0), (x1, 0.03, z1), 0.026, t)
        canne(m, (0.95, 0.05, 0.15), (2.25, 0.05, 0.17), 0.036)
    o.volume((0, 1.5, 0), (6, 3, 0.4))
    return o


def un_tas_de_caisses(nom, d, casse):
    """Caisses clouées, empilées à hauteur d'appui, 2 × 1,2 × 2, dessus à peu près plat."""
    o = Objet(nom, d, 0.55)
    b = Rep(o, mat='bois', teinte='brun', usure=0.55, ton=0.55)
    e = 0.95 if casse else 0.04 * d
    for k, (x, y, z, L, H, P, ry, te) in enumerate(((-0.47, 0, -0.45, 0.98, 1.14, 1.0, 1, 'brun'), (0.50, 0, -0.47, 0.92, 0.58, 0.96, -2, 'noyer'), (0.50, 0.605, -0.46, 0.92, 0.55, 0.94, 2, 'brun'),
                                                   (-0.02, 0, 0.51, 1.88, 0.62, 0.88, -1, 'pourri'), (0.03, 0.645, 0.50, 1.80, 0.51, 0.86, 1.5, 'brun'))):
        caisse(b.place(x, y, z, ry=ry * (1.8 if casse else 1), teinte=te, ton=0.45 + 0.05 * k), L, H, P, e, (k, 'tc'), not (casse and k == 4))
    if casse:                                                # la caisse du dessus est ouverte : la paille d'emballage déborde
        v = Rep(o, mat='vannerie', teinte='pourri', usure=0.8, ton=0.5)
        tas(v.place(0.03, 0.84, 0.50), 1.6, 0.76, 0.30, 'paille', 12, 3); tas(v.place(-0.45, 0.10, 0.52), 0.8, 0.7, 0.30, 'paille2', 10, 2)
        for k in range(4):
            latte(b.avec(ton=0.4 + 0.08 * k), (-0.80 + 0.45 * k, 1.17 + 0.02 * (k % 2), 0.12), (-0.62 + 0.45 * k, 1.17, 0.90), 0.024, 0.11)
    else:
        for x in (-0.55, 0.60):
            b.boite(x - 0.05, x + 0.05, 1.177, 1.20, 0.08, 0.92, 'frgdh', long='w')
    o.volume((0, 0.6, 0), (2, 1.2, 2))
    return o


def un_bidon(nom, d, allume):
    """Fût d'acier de 200 litres à deux cerces, bande de minium : un danger. Allumé : ventre gonflé, bonde partie, suie."""
    o = Objet(nom, d, 0.7)
    t = Rep(o, mat='tole', teinte='acier', usure=0.7, ton=0.32)
    g = lambda y: 1 + 0.13 * allume * math.sin(math.pi * min(1, max(0, y / 0.88)))
    def anneau(r, profil):
        r.tour([(q * g(y), y) for q, y in profil], 12)
    cerce = lambda y: [(0.278, y - 0.022), (0.294, y - 0.006), (0.294, y + 0.006), (0.278, y + 0.022)]
    bas, haut = (t, t) if not allume else (t.avec(teinte='brun', ton=0.35), t.avec(teinte='charbon', ton=0.18))
    anneau(bas, [(0, 0.015), (0.268, 0.015), (0.27, 0.0), (0.288, 0.0), (0.288, 0.022), (0.278, 0.032)] + cerce(0.30) + [(0.278, 0.40)])
    anneau(t.avec(teinte='orange', usure=0.1, ton=0.34 if not allume else 0.24), [(0.2795, 0.40), (0.2795, 0.48)])
    anneau(haut, [(0.278, 0.48)] + cerce(0.59) + [(0.278, 0.845), (0.29, 0.855), (0.29, 0.88), (0.27, 0.88), (0.266, 0.862)])
    b = 0.022 * allume                                       # le dessus : creux, ou bombé par la pression
    haut.tour([(0.268, 0.862), (0.18, 0.862 + 0.7 * b), (0, 0.862 + b)], 12)
    f = fer_de(t)
    f.place(-0.15, 0.862 + 0.6 * b, 0.05).tour([(0.022, 0), (0.022, 0.018), (0, 0.018)], 7)
    q = haut.avec(teinte='charbon', ton=0.05).place(0.15, 0.863 + 0.6 * b, -0.02)
    if allume:                                               # le trou de la bonde, ses lèvres retroussées, la suie autour
        q.tour([(0.10, 0.001), (0, 0.004)], 9)
        f.avec(M=q.M).tour([(0.036, 0.0), (0.050, 0.030), (0.044, 0.032), (0.028, 0.004)], 8)
        q.tour([(0.03, 0.006), (0, 0.006)], 8)
        for k in range(3):                                   # coulures de suie sur le flanc
            a = 0.9 + 0.42 * k
            s = haut.avec(ton=0.02).place(ry=math.degrees(a))
            l = 0.25 + 0.3 * bruit('su', k)
            s.poly([(-0.035, 0.84, 0.277 * g(0.84)), (0.0, 0.84 - l, 0.305 * g(0.84 - l)), (0.035, 0.84, 0.277 * g(0.84))])
    else:
        f.avec(M=q.M).tour([(0.034, 0), (0.034, 0.02), (0, 0.02)], 8)
    o.volume((0, 0.45, 0), (0.6, 0.9, 0.6))
    return o


OBJETS = {
    'sacs-de-sable': sacs_de_sable, 'barbele': barbele, 'valises': valises, 'charrette': charrette, 'camion': camion, 'filets': filets, 'epave': epave,
    'sacs-jute': sacs_jute, 'diable': diable, 'palan': palan, 'estagnons': estagnons,
    'etal-carrele': etal_carrele, 'billot': billot, 'baquets': baquets, 'cages': cages, 'crochets': crochets, 'coffre-riz': coffre_riz, 'corbeilles': corbeilles,
    'pompe-puits': pompe_puits, 'haut-parleur': haut_parleur, 'haut-parleur-mural': haut_parleur_mural, 'tableau-avis': tableau_avis, 'velo': velo, 'triporteur': triporteur, 'berline': berline,
    'echafaudage': echafaudage, 'palanche': palanche,
    'cloison': lambda d: une_cloison('cloison', d, False), 'cloison-abimee': lambda d: une_cloison('cloison-abimee', d, True),
    'palissade': lambda d: une_palissade('palissade', d, False), 'palissade-abimee': lambda d: une_palissade('palissade-abimee', d, True),
    'tas-caisses': lambda d: un_tas_de_caisses('tas-caisses', d, False), 'tas-caisses-abime': lambda d: un_tas_de_caisses('tas-caisses-abime', d, True),
    'bidon': lambda d: un_bidon('bidon', d, False), 'bidon-allume': lambda d: un_bidon('bidon-allume', d, True),
}
fiche = lambda nom, modeles, lieu, temps, source, pourquoi: dict(nom=nom, modeles=modeles, lieu=lieu, temps=temps, pourquoi=pourquoi, source=source)
FICHES = [
    fiche('Sacs de sable', ['sacs-de-sable'], 'le quai, au poste', 'pendant', 'supposé', "Le muret du poste de l'armée, tourné vers la ville et non vers le port : on y tenait la foule, pas l'ennemi. La crue et quarante ans de pluie ont crevé la toile."),
    fiche('Chevalets de barbelé', ['barbele'], 'le quai, côté ville', 'pendant', 'supposé', "Ils fermaient le quai aux habitants. Le matin des bombes, la foule a poussé : l'un s'est ouvert, trop tard pour la plupart."),
    fiche('Tas de valises', ['valises'], 'le quai, devant le poste ; la place, la mezzanine, les rues', 'pendant, après', 'supposé', "On ne montait pas dans les bateaux avec ses bagages : chacun a laissé les siens devant le poste. Les pillards ont vidé ce qui s'ouvrait."),
    fiche('Charrette à bras', ['charrette'], "le quai, devant l'entrepôt ; la place, les rues", 'avant, pendant', 'vu', "Elle menait à l'entrepôt ce qu'une perche ne porte pas. Une famille l'a prise pour fuir ; un brancard a cassé dans la bousculade."),
    fiche('Camion', ['camion'], 'le quai, au poste', 'pendant, après', 'décrit', "Le camion qui ravitaillait le poste. L'armée est repartie sans lui : la crue avait noyé le moteur. Les pillards ont pris le chargement."),
    fiche('Nasses et filets', ['filets'], 'la halle aux poissons, le quai', 'avant', 'supposé', "Le matériel d'une famille des bateaux, mis à sécher contre la halle le matin des bombes. Personne n'est revenu le ramasser."),
    fiche('Bateau-logis échoué', ['epave'], 'le canal', 'avant, pendant', 'vu', "Des familles vivaient sous ces toits de nattes. Les premiers bateaux sont partis dans le calme, le dernier à la hache ; ceux-là, déjà percés, sont restés dans la vase."),
    fiche('Pile de sacs de jute', ['sacs-jute'], "l'entrepôt, le restaurant, la mezzanine", 'avant, après', 'supposé', "Le riz et le sel du négociant, sur des rondins à cause de l'humidité du canal. Les sacs ont été vidés sur place, les premières semaines."),
    fiche('Diable', ['diable'], "l'entrepôt", 'avant', 'supposé', "Il roulait les sacs de la baie jusqu'au fond du magasin. Les porteurs le rangeaient toujours contre ce mur, le soir."),
    fiche('Potence et palan', ['palan'], "l'entrepôt, côté quai", 'avant', 'supposé', "Il montait les sacs du quai à l'étage. Trop haut et trop lourd pour les pillards, qui n'ont eu que le bout de la chaîne."),
    fiche('Estagnons de pétrole', ['estagnons'], "l'entrepôt", 'avant, après', 'supposé', "Le pétrole des lampes, livré par deux en caisse et vendu au détail aux gens des bateaux. Tous ont été vidés pour s'éclairer."),
    fiche('Étal carrelé', ['etal-carrele'], 'la halle aux poissons, le marché couvert', 'avant, pendant', 'supposé', "La faïence se lavait à grande eau après la vente. Le souffle est venu du port : c'est le coin de ce côté qui est arraché."),
    fiche('Billot et couperet', ['billot'], 'la halle aux poissons, le marché couvert', 'avant, pendant', 'supposé', "Creusé au milieu par des années de coups. Le poissonnier a planté sa lame et il est parti ; le bois s'est fendu en séchant."),
    fiche('Baquets', ['baquets'], 'la halle aux poissons, le quai, le marché couvert, les rues', 'avant, après', 'supposé', "Le poisson se vendait vivant, dans l'eau. Sans eau, le bois a rétréci : les cercles ont glissé et un baquet s'est ouvert en étoile."),
    fiche('Cages à volaille', ['cages'], 'le marché couvert, la mezzanine, les rues', 'avant, après', 'vu', "On choisissait sa poule à travers les barreaux. Quelqu'un a ouvert les cols dès les premiers jours : il ne reste que les cages."),
    fiche('Crocs et balance', ['crochets'], 'le marché couvert, la halle', 'avant', 'supposé', "La barre du boucher, hors de portée des chiens, et la balance à tige où chaque morceau était pesé devant le client."),
    fiche('Coffres à riz', ['coffre-riz'], 'la mezzanine', 'avant, après', 'supposé', "Le marchand se tenait à l'étage, loin de l'humidité. La crue n'est pas montée jusque-là, les pillards si : la mesure est restée sur le couvercle."),
    fiche('Corbeilles renversées', ['corbeilles'], 'la place du marché, le marché couvert, la halle, les rues', 'avant, après', 'supposé', "Les ordures du marché, ramassées chaque soir. Quand le riz a manqué, on les a renversées pour y chercher de quoi manger."),
    fiche('Pompe condamnée', ['pompe-puits'], 'la place du marché', 'avant, après', 'décrit', "Une borne-fontaine de fonte : toute la place y prenait son eau, faute de robinets. Quand elle a rendu malade, les familles ont cloué des planches et peint au goudron un bol barré : ne bois pas."),
    fiche('Haut-parleur de la place', ['haut-parleur'], 'la place du marché', 'avant, pendant', 'décrit', "La voix de l'État, par un fil, au-dessus des étals. Le souffle, venu du port, a penché le poteau vers l'ouest et arraché la ligne ; un fil enterré le fait encore jouer."),
    fiche('Haut-parleurs des façades', ['haut-parleur-mural'], "le quai, le marché couvert, la rue de l'auberge", 'avant', 'supposé', "L'État les a mis là où les gens s'arrêtaient, hors de portée des mains. Leur fil est en fer : les pillards ne prenaient que le cuivre. Ils jouent encore la musique d'attente."),
    fiche('Tableau des avis', ['tableau-avis'], 'la place, mur du marché couvert', 'avant, pendant', 'supposé', "On y lisait les nouvelles et les rations de la semaine. Les papiers ont été arrachés un à un ; la pluie a lavé la craie."),
    fiche('Vélo', ['velo'], 'la place du marché, les rues', 'avant, pendant', 'vu', "Il coûtait deux mois de salaire : on ne l'abandonnait pas. Son propriétaire l'a lâché là, le matin des bombes."),
    fiche('Triporteur', ['triporteur'], 'la place du marché, les ateliers', 'avant', 'décrit', "Il livrait les bassines et les louches de la coopérative du cuivre. Le chargement a disparu, la corde est restée sur le plateau."),
    fiche('Voiture de fonction', ['berline'], "la rue de l'auberge", 'pendant', 'décrit', "Personne ici n'avait de voiture. Un cadre a pris celle de son bureau pour fuir avec les siens ; la rue était bouchée, ils ont fini à pied."),
    fiche('Échafaudage', ['echafaudage'], "la rue de l'auberge", 'avant, pendant', 'supposé', "On refaisait l'enduit de cette façade ; la guerre a arrêté le chantier. Le souffle a jeté bas la moitié tournée vers le port."),
    fiche("Seaux du porteur d'eau", ['palanche'], 'la cour au banian, les logements', 'avant, pendant', 'décrit', "Il montait l'eau du puits aux familles, contre quelques pièces. Il a posé sa perche ici, entre deux tournées."),
    fiche('Cloison fine', ['cloison', 'cloison-abimee'], "l'auberge, les ateliers", 'pendant', 'supposé', "Quelqu'un s'est caché là, les premiers jours, et a fermé l'ouverture avec ce qu'il avait : des planches et des nattes. Assez pour ne pas être vu, pas pour arrêter un corps."),
    fiche('Palissade', ['palissade', 'palissade-abimee'], 'la halle aux poissons, les logements', 'après', 'supposé', "Dressée la première année par les familles restées, avec un vantail, des planches de bateau et une tôle. Elle a tenu tant qu'il y avait quelqu'un derrière."),
    fiche('Tas de caisses', ['tas-caisses', 'tas-caisses-abime'], 'le quai, la cour au banian, la place du marché, les rues', 'avant, pendant', 'supposé', "Débarquées la veille, bloquées par le poste du quai. Les familles en ont traîné jusqu'à la place et à la cour, pour y prendre le riz."),
    fiche('Bidon', ['bidon', 'bidon-allume'], 'le quai, la place du marché, la cour au banian, les rues', 'pendant, après', 'supposé', "Le carburant de l'armée, laissé au quai. Ceux qui sont venus avant toi en ont roulé trois plus loin, comme pièges, et les ont rayés au minium, l'antirouille des coques : orange, donc danger."),
]
# Contrôle à chaque import : chaque modèle a sa fiche, chaque texte tient dans la page.
assert sorted(m for f in FICHES for m in f['modeles']) == sorted(OBJETS)
assert all(len(f['pourquoi']) <= 220 for f in FICHES), [(f['nom'], len(f['pourquoi'])) for f in FICHES if len(f['pourquoi']) > 220]
