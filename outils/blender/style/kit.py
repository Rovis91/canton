# Le kit de construction du décor et des armes : des surfaces rangées en « chartes », chacune dépliée à plat en mètres.
#
# Repère du jeu partout : x vers l'est, y vers le haut, z vers le sud, en mètres. Un objet est dessiné autour de son pied (0, 0, 0),
# sa face principale vers +z. Chaque coin de face porte : TEXCOORD_0 (mètres, pour la matière), TEXCOORD_1 (place dans l'image de
# lumière de l'objet), TEXCOORD_2 (rang de la matière, rang de la teinte + souplesse) et une couleur (usure, mousse, clarté) lue par
# la page : 0,5 est neutre ; une usure à 0 veut dire « neuf ».
import math, random
from mathutils import Matrix, Vector
from reglages import FORMES

NEUF = 0.0
V = Vector


def bruit(*cle):
    """Un nombre tiré au sort entre 0 et 1, toujours le même pour la même clé."""
    return random.Random(repr(cle)).random()


def onde(x, y, graine=0):
    """Bruit doux à une échelle d'environ 1 m, entre 0 et 1."""
    ix, iy = math.floor(x), math.floor(y)
    fx, fy = x - ix, y - iy
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b, c, d = (bruit('onde', ix + i, iy + j, graine) for i, j in ((0, 0), (1, 0), (0, 1), (1, 1)))
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy


class Objet:
    """Un modèle en cours de fabrication : ses triangles, ses chartes, ses volumes simples."""

    def __init__(self, nom, d, usure=0.5):
        self.nom, self.d, self.usure = nom, d, usure
        self.tris = []          # (charte, [3 points], [3 uv], matière, teinte, souplesse, [3 couleurs])
        self.chartes = 0
        self.volumes = []       # {centre, taille, cap}
        self.trame = 1          # le dessin de la matière, serré d'autant ; sa place dans l'image de lumière n'en dépend pas
        self.alea = random.Random(nom)

    def volume(self, centre, taille, cap=0):
        self.volumes.append({'centre': [round(c, 3) for c in centre], 'taille': [round(t, 3) for t in taille], **({'cap': cap} if cap else {})})


class Rep:
    """Un repère dans l'objet : u (x) à droite, y en haut, w (z) vers le dehors, avec la matière et l'usure du moment."""

    def __init__(self, objet, M=None, mat='beton', teinte='brut', usure=None, mousse=0.5, ton=0.5, souple=0.0):
        self.o, self.M = objet, M if M is not None else Matrix.Identity(4)
        self.mat, self.teinte, self.mousse, self.ton, self.souple = mat, teinte, mousse, ton, souple
        self.usure = objet.usure if usure is None else usure

    def avec(self, **k):
        r = Rep(self.o, self.M, self.mat, self.teinte, self.usure, self.mousse, self.ton, self.souple)
        for c, v in k.items():
            setattr(r, c, v)
        return r

    def place(self, x=0, y=0, z=0, rx=0, ry=0, rz=0, **k):
        """Repère déplacé puis tourné (degrés, ordre y, z, x)."""
        M = self.M @ Matrix.Translation((x, y, z))
        for a, axe in ((ry, 'Y'), (rz, 'Z'), (rx, 'X')):
            if a:
                M = M @ Matrix.Rotation(math.radians(a), 4, axe)
        r = self.avec(**k)
        r.M = M
        return r

    def charte(self):
        self.o.chartes += 1
        return self.o.chartes

    def tri(self, ch, pts, uvs, usures=None, ton=0.0, mousses=None, souples=None):
        us = usures or (self.usure,) * 3
        ms = mousses or (self.mousse,) * 3
        t = min(1, max(0, self.ton + ton))
        self.o.tris.append((ch, [self.M @ V(p) for p in pts], uvs, self.mat, self.teinte, souples or (self.souple,) * 3,
                            [(min(1, max(0, u)), min(1, max(0, m)), t) for u, m in zip(us, ms)]))

    def poly(self, pts, ch=None, origine=None, ton=0.0, usures=None):
        """Polygone plan convexe, sens direct vu du dehors. uv : à plat, en mètres, l'axe v au plus près de la verticale."""
        P = [V(p) for p in pts]
        n = V((0, 0, 0))
        for i in range(len(P)):
            n += P[i].cross(P[(i + 1) % len(P)])
        if n.length < 1e-10:
            return
        n.normalize()
        ax = V((0, 1, 0)).cross(n)
        ax = ax.normalized() if ax.length > 0.05 else V((1, 0, 0))
        ay = n.cross(ax)
        o = V(origine) if origine else V((0, 0, 0))
        uv = [((p - o).dot(ax), (p - o).dot(ay)) for p in P]
        ch = ch or self.charte()
        for i in range(1, len(P) - 1):
            self.tri(ch, (P[0], P[i], P[i + 1]), (uv[0], uv[i], uv[i + 1]), ton=ton, usures=usures and (usures[0], usures[i], usures[i + 1]))

    def nappe(self, f, nu, nv, lu, lv, ch=None, usure=None, dec=(0, 0), souple=None, mousse=None):
        """Surface f(s, t) → point, s et t de 0 à 1, dépliée sur lu × lv mètres."""
        ch = ch or self.charte()
        P = [[V(f(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
        g = lambda fn, i, j, x: x if fn is None else fn(i / nu, j / nv)
        for i in range(nu):
            for j in range(nv):
                q = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
                for t in ((0, 1, 2), (0, 2, 3)):
                    k = [q[x] for x in t]
                    self.tri(ch, [P[a][b] for a, b in k], [(dec[0] + a / nu * lu, dec[1] + b / nv * lv) for a, b in k],
                             [g(usure, a, b, self.usure) for a, b in k], mousses=[g(mousse, a, b, self.mousse) for a, b in k],
                             souples=[g(souple, a, b, self.souple) for a, b in k])

    def rect(self, a, b, d, pas=None, ch=None, ton=0.0):
        """Parallélogramme a, b, d (dehors = ab × ad), découpé en cases d'au plus `pas` mètres."""
        a, b, d = V(a), V(b), V(d)
        lu, lv = (b - a).length, (d - a).length
        nu, nv = (max(1, math.ceil(l / pas - 1e-6)) if pas else 1 for l in (lu, lv))
        r = self if not ton else self.avec(ton=self.ton + ton)
        dec = (bruit('u', a[:], self.o.nom) * 2, a.y)       # le grain ne se répète pas d'une pièce à l'autre ; v suit la hauteur
        r.nappe(lambda s, t: a + (b - a) * s + (d - a) * t, nu, nv, lu, lv, ch, dec=dec)

    def boite(self, u0, u1, y0, y1, w0, w1, faces='fgdhb', pas=None, long=None):
        """Boîte à arêtes vives : f devant, r derrière, g gauche, d droite, h dessus, b dessous. long='y' ou 'w' : le fil du bois
        court dans ce sens (par défaut : dans la largeur u)."""
        c = {'f': ((u0, y0, w1), (u1, y0, w1), (u0, y1, w1)), 'r': ((u1, y0, w0), (u0, y0, w0), (u1, y1, w0)),
             'd': ((u1, y0, w1), (u1, y0, w0), (u1, y1, w1)), 'g': ((u0, y0, w0), (u0, y0, w1), (u0, y1, w0)),
             'h': ((u0, y1, w1), (u1, y1, w1), (u0, y1, w0)), 'b': ((u0, y0, w0), (u1, y0, w0), (u0, y0, w1))}
        for f in faces:
            a, b, d = map(V, c[f])
            tourne = (long == 'y' and f in 'frgd') or (long == 'w' and f in 'hb')
            if tourne:                                      # on fait tourner le quad d'un quart : l'axe u de l'image suit la longueur
                a, b, d = b, b + d - a, a
            self.rect(a, b, d, pas, ton=0.06 if f == 'h' else -0.05 if f == 'b' else 0)

    def bloc(self, u0, u1, y0, y1, w0, w1, c=FORMES['arete'], faces='frgdhb', pas=None):
        """Boîte aux arêtes cassées de c mètres : l'arête prend un liseré clair et usé, elle se lit de loin."""
        x, y, z = (u0, u1), (y0, y1), (w0, w1)
        axes = {'f': (2, 1, 0, 1), 'r': (2, 0, 0, 1), 'd': (0, 1, 2, 1), 'g': (0, 0, 2, 1), 'h': (1, 1, 0, 2), 'b': (1, 0, 0, 2)}
        lim = (x, y, z)
        for f in faces:
            axe, cote, i, j = axes[f]
            def pt(si, sj, rentre):                         # coin de la face ; rentre : le retrait de l'arête cassée
                p = [0, 0, 0]
                p[axe] = lim[axe][cote]
                p[i] = lim[i][si] + (c if si == 0 else -c)
                p[j] = lim[j][sj] + (c if sj == 0 else -c)
                if rentre:
                    p[axe] += -c / 2 if cote else c / 2
                    p[i] += -c / 2 if si == 0 else c / 2
                    p[j] += -c / 2 if sj == 0 else c / 2
                return V(p)
            q = [(0, 0), (1, 0), (1, 1), (0, 1)]
            n = V([0, 0, 0]); n[axe] = 1 if cote else -1
            P = [pt(*s, False) for s in q]
            if (P[1] - P[0]).cross(P[3] - P[0]).dot(n) < 0:
                q = [q[0], q[3], q[2], q[1]]
                P = [pt(*s, False) for s in q]
            R = [pt(*s, True) for s in q]
            ax, ay = (P[1] - P[0]).normalized(), (P[3] - P[0]).normalized()
            if abs(ax.y) > 0.5:
                ax, ay = ay * -1, ax                        # v suit la hauteur
            dec = bruit('b', u0, y0, w0, f, self.o.nom) * 2
            uv = lambda p: ((p - P[0]).dot(ax) + dec, (p - P[0]).dot(ay) + P[0].y)
            ch = self.charte()
            nu, nv = (max(1, math.ceil((P[k] - P[0]).length / pas)) if pas else 1 for k in (1, 3))
            for a in range(nu):
                for b in range(nv):
                    m = [P[0] + (P[1] - P[0]) * (s / nu) + (P[3] - P[0]) * (t / nv) for s, t in ((a, b), (a + 1, b), (a + 1, b + 1), (a, b + 1))]
                    t = 0.05 if f == 'h' else -0.05 if f == 'b' else 0
                    self.tri(ch, (m[0], m[1], m[2]), (uv(m[0]), uv(m[1]), uv(m[2])), ton=t)
                    self.tri(ch, (m[0], m[2], m[3]), (uv(m[0]), uv(m[2]), uv(m[3])), ton=t)
            ux = self.usure + (0.14 if self.usure > 0.02 else 0)
            for k in range(4):
                l = (k + 1) % 4
                for t in ((P[k], R[k], R[l]), (P[k], R[l], P[l])):
                    self.tri(ch, t, [uv(p) for p in t], (ux,) * 3, ton=0.12)

    def tube(self, pts, r, n=FORMES['cotesTube'], bouts=False, souple=None, usure=None):
        """Tuyau le long d'une ligne ; r : rayon, ou un rayon par point. Une charte par tuyau, déroulée (v le long)."""
        P = [V(p) for p in pts]
        rs = r if isinstance(r, (list, tuple)) else [r] * len(P)
        L = [0]
        for a, b in zip(P, P[1:]):
            L.append(L[-1] + (b - a).length)
        tour = 2 * math.pi * max(rs)
        cadre, ax = [], None
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if ax is None:
                ax = t.cross(V((0, 1, 0)) if abs(t.y) < 0.9 else V((1, 0, 0))).normalized()
            else:
                ax = (ax - t * ax.dot(t)).normalized()
            cadre.append((ax.copy(), t.cross(ax)))
        def pt(i, k):
            a = -2 * math.pi * k / n
            return P[i] + (cadre[i][0] * math.cos(a) + cadre[i][1] * math.sin(a)) * rs[i]
        ch = self.charte()
        for i in range(len(P) - 1):
            for k in range(n):
                q = ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))
                for t in ((0, 1, 2), (0, 2, 3)):
                    c = [q[x] for x in t]
                    self.tri(ch, [pt(*x) for x in c], [(x[1] / n * tour, L[x[0]]) for x in c],
                             usures=usure and [usure(L[x[0]] / L[-1]) for x in c], souples=souple and [souple(L[x[0]] / L[-1]) for x in c])
        if bouts:
            self.poly([pt(0, k) for k in range(n)])
            self.poly([pt(len(P) - 1, n - 1 - k) for k in range(n)])

    def tour(self, profil, n=FORMES['cotesTour'], arc=1.0):
        """Forme tournée autour de y : profil = [(rayon, y)] de bas en haut, vue du dehors."""
        ch, L = self.charte(), [0]
        for (a, b), (c, d) in zip(profil, profil[1:]):
            L.append(L[-1] + math.hypot(c - a, d - b))
        R = max(p[0] for p in profil)
        pt = lambda i, k: V((profil[i][0] * math.sin(2 * math.pi * arc * k / n), profil[i][1], profil[i][0] * math.cos(2 * math.pi * arc * k / n)))
        for i in range(len(profil) - 1):
            for k in range(n):
                q = ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k))
                for t in ((0, 1, 2), (0, 2, 3)):
                    c = [q[x] for x in t]
                    p = [pt(*x) for x in c]
                    if (p[1] - p[0]).cross(p[2] - p[0]).length > 1e-9:
                        self.tri(ch, p, [(x[1] / n * 2 * math.pi * arc * R, L[x[0]]) for x in c])

    def barre(self, a, b, l=0.08, h=None):
        """Barre droite de section l × h entre deux points (quatre faces, sans les bouts) : cornières, planches, fers."""
        a, b, h = V(a), V(b), h or l
        t = (b - a).normalized()
        x = t.cross(V((0, 1, 0)) if abs(t.y) < 0.95 else V((0, 0, 1))).normalized() * (l / 2)
        y = x.cross(t).normalized() * (h / 2)
        c = [x + y, y - x, V((0, 0, 0)) - x - y, x - y]
        lon = (b - a).length
        ch = self.charte()
        haut = 0
        for i in range(4):
            j = (i + 1) % 4
            q = (a + c[i], b + c[i], b + c[j], a + c[j])
            w = (c[i] - c[j]).length
            uv = ((0, haut), (lon, haut), (lon, haut + w), (0, haut + w))
            if self.mat in ('ecorce', 'rouille', 'tole'):
                uv = [(v, u) for u, v in uv]
            haut += w
            self.tri(ch, (q[0], q[1], q[2]), (uv[0], uv[1], uv[2]), ton=0.05 * (i == 0))
            self.tri(ch, (q[0], q[2], q[3]), (uv[0], uv[2], uv[3]), ton=0.05 * (i == 0))

    def mur(self, L, H, ep, etat, dos=None, tranche=('brique', 'brut'), cu=0.25, cy=0.125, gigue=0.045, u0=0.0, y0=0.0):
        """Mur percé et cassé : etat(u, y) rend 1 (plein), 0 (baie voulue) ou 2 (arraché). Face avant en w = 0, dos en w = -ep.
        Les tableaux des baies et les tranches cassées sortent tout seuls ; les bords arrachés sont irréguliers."""
        nx, ny = round(L / cu), round(H / cy)
        S = [[etat(u0 + (i + 0.5) * cu, y0 + (j + 0.5) * cy) for j in range(ny)] for i in range(nx)]
        plein = lambda i, j: 0 <= i < nx and 0 <= j < ny and S[i][j] == 1
        arrache = lambda i, j: 0 <= i < nx and 0 <= j < ny and S[i][j] == 2
        noeud, use = {}, {}
        def N(i, j):
            if (i, j) not in noeud:
                x, y = u0 + i * cu, y0 + j * cy
                if any(arrache(i - a, j - b) for a in (0, 1) for b in (0, 1)):
                    bord = 0 if i in (0, nx) else gigue
                    x, y = x + (bruit(i, j, 'x', self.o.nom) - 0.5) * 2 * bord, y + (bruit(i, j, 'y', self.o.nom) - 0.5) * 2 * gigue
                    use[i, j] = 1.0
                noeud[i, j] = (x, y)
            return noeud[i, j]
        def pres(i, j):                                     # plus usé près d'une cassure
            N(i, j)
            if (i, j) in use:
                return min(1, self.usure + 0.42)
            loin = min((max(abs(a), abs(b) * cy / cu) for a in range(-3, 4) for b in range(-5, 6) if arrache(i + a, j + b)), default=9)
            return min(1, self.usure + max(0, 0.30 - 0.08 * loin))
        devant, arriere = self.charte(), self.charte()
        dos_r = self.avec(**(dos or {}))
        bu, by = max(1, round(1 / cu)), max(1, round(1 / cy))
        for bi in range(0, nx, bu):
            for bj in range(0, ny, by):
                i1, j1 = min(nx, bi + bu), min(ny, bj + by)
                cases = [(i, j) for i in range(bi, i1) for j in range(bj, j1)]
                propre = all(plein(i, j) for i, j in cases) and not any(arrache(i, j) for i in range(bi - 1, i1 + 1) for j in range(bj - 1, j1 + 1))
                for (a, b, c, d) in ([(bi, bj, i1, j1)] if propre else [(i, j, i + 1, j + 1) for i, j in cases if plein(i, j)]):
                    q = [(a, b), (c, b), (c, d), (a, d)]
                    P = [N(*k) for k in q]
                    us = [pres(*k) for k in q]
                    for t in ((0, 1, 2), (0, 2, 3)):
                        self.tri(devant, [(P[k][0], P[k][1], 0) for k in t], [P[k] for k in t], [us[k] for k in t])
                        dos_r.tri(arriere, [(P[k][0], P[k][1], -ep) for k in t[::-1]], [(-P[k][0], P[k][1]) for k in t[::-1]], [us[k] for k in t[::-1]])
        tr = self.avec(mat=tranche[0], teinte=tranche[1], usure=0.5)
        def bord(p, q, casse):
            r = tr if casse else self
            a, b = N(*p), N(*q)
            ch, l = r.charte(), math.hypot(b[0] - a[0], b[1] - a[1])
            vert = abs(b[1] - a[1]) > abs(b[0] - a[0])
            pts = ((*a, 0), (*b, 0), (*b, -ep), (*a, -ep))
            uv = ((0, a[1]), (0, b[1]), (ep, b[1]), (ep, a[1])) if vert else ((a[0], 0), (b[0], 0), (b[0], ep), (a[0], ep))
            for t in ((0, 1, 2), (0, 2, 3)):
                r.tri(ch, [pts[k] for k in t], [uv[k] for k in t])
        for i in range(nx):
            for j in range(ny):
                if not plein(i, j):
                    continue
                for di, dj, p, q in ((1, 0, (i + 1, j + 1), (i + 1, j)), (-1, 0, (i, j), (i, j + 1)), (0, 1, (i, j + 1), (i + 1, j + 1)), (0, -1, (i + 1, j), (i, j))):
                    if not plein(i + di, j + dj) and not (dj == -1 and j == 0 and y0 < 0.01):
                        bord(p, q, arrache(i + di, j + dj))

    def feuille(self, base, dire, larg, long, pli=0.25, haut=(0, 1, 0), usure=0.5, souple=0.6):
        """Une feuille : quatre triangles pliés le long de la nervure. L'image « feuille » la couvre une fois."""
        d = V(dire).normalized()
        c = d.cross(V(haut))
        c = c.normalized() if c.length > 1e-3 else V((1, 0, 0))
        n = c.cross(d)
        b = V(base)
        m = b + d * long * 0.45
        g, dr = m - c * larg / 2 + n * larg * pli, m + c * larg / 2 + n * larg * pli
        bout = b + d * long - n * long * 0.12
        ch = self.charte()
        T = lambda p, uv: self.tri(ch, p, uv, souples=(souple,) * 3)
        T((b, dr, m), ((0.5, 0), (1, 0.45), (0.5, 0.45))); T((b, m, g), ((0.5, 0), (0.5, 0.45), (0, 0.45)))
        T((m, dr, bout), ((0.5, 0.45), (1, 0.45), (0.5, 1))); T((g, m, bout), ((0, 0.45), (0.5, 0.45), (0.5, 1)))


# --- Rangement des chartes dans l'image de lumière ---------------------------------------------------------------------------
def ranger(boites, largeur):
    """Rangement par étagères : [(l, h)] en pixels → positions, hauteur totale."""
    ordre = sorted(range(len(boites)), key=lambda i: (-boites[i][1], -boites[i][0], i))
    pos, x, y, rang = [None] * len(boites), 0, 0, 0
    for i in ordre:
        l, h = boites[i]
        if x + l > largeur:
            x, y, rang = 0, y + rang, 0
        pos[i] = (x, y)
        x, rang = x + l, max(rang, h)
    return pos, y + rang


def chartes(objet):
    """Les chartes d'un objet : leur rang pour chaque triangle, leur coin bas et leur taille en mètres (0 pour une feuille)."""
    boites = {}
    for ch, _, uvs, mat, *_ in objet.tris:
        b = boites.setdefault(ch, [1e9, 1e9, -1e9, -1e9, mat])
        for u, v in uvs:
            b[0], b[1], b[2], b[3] = min(b[0], u), min(b[1], v), max(b[2], u), max(b[3], v)
    rang = {c: i for i, c in enumerate(boites)}
    return [rang[t[0]] for t in objet.tris], [(b[0], b[1]) for b in boites.values()], [(0, 0) if b[4] == 'feuille' else (b[2] - b[0], b[3] - b[1]) for b in boites.values()]


def plier(tailles, densite):
    """Les chartes rangées à cette densité (pixels par mètre) : leur place, et la taille (l, h) du rectangle de l'objet. Un pixel de marge
    autour de chacune ; les feuilles, minuscules, prennent deux pixels de côté."""
    px = [(math.ceil(l * densite) + 2, math.ceil(h * densite) + 2) for l, h in tailles]
    aire = sum(l * h for l, h in px)
    largeur = max(max(l for l, _ in px), math.ceil(math.sqrt(aire) * 1.05))
    pos, haut = ranger(px, largeur)
    return pos, (max(p[0] + t[0] for p, t in zip(pos, px)), haut)
