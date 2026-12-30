# Le chien du quartier (issue 111) : son corps et ses mouvements, écrits ici de bout en bout. Aucun modèle ni mouvement repris.
# Un chien de village du Sud, sec, la queue en faucille sur les reins et une oreille cassée ; le même mal que les goules lui a pris le poil par
# plaques et blanchi les yeux ; les siens lui ont noué au cou le chiffon orange. Son corps est une addition de formes rondes fondues
# ensemble, dont on lit la surface sur une grille ; chaque forme appartient à un os, et ses voisins de surface la suivent.
#
# Il tient sur les vingt os des goules : pattes avant sur les bras, pattes arrière sur les jambes. Repères et contrat : goules.py, qui appelle ce fichier.
import bmesh, bpy, json, math, os
import numpy as np
from mathutils import Matrix, Quaternion, Vector, noise

from quatre_pattes import articuler, doux

TAU = 2 * math.pi
IPS = 30
X = Vector((1, 0, 0))

# Les os : tête, bout, parent. Ceux de droite sont le reflet de ceux de gauche.
MILIEU = dict(bassin=((0, .25, .47), (0, .1, .48), None), ventre=((0, .1, .48), (0, -.08, .475), "bassin"), poitrine=((0, -.08, .475), (0, -.24, .5), "ventre"),
              cou=((0, -.24, .5), (0, -.36, .625), "poitrine"), tete=((0, -.36, .625), (0, -.515, .6), "cou"), machoire=((0, -.38, .598), (0, -.495, .553), "tete"))
COTE = dict(epaule=((.03, -.17, .53), (.07, -.26, .375), "poitrine"), bras=((.07, -.26, .375), (.076, -.165, .27), "epaule"), avantbras=((.076, -.165, .27), (.074, -.185, .1), "bras"),
            main=((.074, -.185, .1), (.078, -.235, .015), "avantbras"), cuisse=((.06, .24, .43), (.08, .135, .275), "bassin"), jambe=((.08, .135, .275), (.074, .3, .14), "cuisse"),
            pied=((.074, .3, .14), (.078, .2, .015), "jambe"))


def formes():
    """(os, a, rayon en a, b, rayon en b, fondu, largeur) : un cône rond de a à b ; fondu : sur quelle épaisseur il se mêle au reste ; largeur : de combien il est aplati de côté."""
    F = []

    def f(os_, a, ra, b, rb, k=.03, large=1.0, deux=False):
        for s, g in ((1, "_g"), (-1, "_d")) if deux else ((1, ""),):
            F.append((os_ + g if os_ in COTE else os_, (s * a[0], *a[1:]), ra, (s * b[0], *b[1:]), rb, k, large))

    # le tronc : une cage profonde et étroite, le ventre creusé, l'échine et les hanches qui saillent
    f("poitrine", (0, -.2, .425), .09, (0, -.04, .43), .085, .03, .88)
    f("poitrine", (0, -.25, .4), .055, (0, -.2, .37), .05, .03, .9)
    f("ventre", (0, -.04, .43), .076, (0, .1, .458), .05, .03, .88)
    f("bassin", (0, .1, .46), .05, (0, .26, .45), .05, .03, 1.0)
    f("poitrine", (0, -.16, .535), .022, (0, -.08, .52), .014, .02)
    f("ventre", (0, -.08, .518), .013, (0, .1, .51), .012, .02)
    f("bassin", (0, .1, .51), .012, (0, .29, .495), .014, .02)
    f("bassin", (.042, .16, .492), .015, (.05, .2, .485), .014, .02, 1, True)
    # le cou et la tête
    f("cou", (0, -.22, .47), .066, (0, -.35, .6), .045, .035, .88)
    f("tete", (0, -.355, .634), .054, (0, -.4, .643), .05, .02, 1.08)
    f("tete", (0, -.415, .627), .037, (0, -.492, .607), .0255, .016, 1.0)
    f("tete", (0, -.507, .618), .0125, (0, -.518, .616), .0125, .006, 1.25)  # la truffe
    f("tete", (.036, -.365, .622), .028, (.03, -.405, .612), .021, .018, 1, True)
    f("tete", (.016, -.428, .668), .0105, (.043, -.408, .668), .0115, .01, 1, True)  # l'arcade
    f("machoire", (.034, -.375, .598), .015, (.016, -.452, .569), .0125, .012, 1, True)
    f("machoire", (.016, -.452, .569), .0125, (.003, -.487, .557), .0135, .01, 1, True)
    # la queue : elle monte et se recourbe sur les reins
    Q = [(0, .285, .488), (.003, .33, .522), (.008, .347, .575), (.016, .328, .628), (.026, .284, .652), (.034, .237, .642), (.038, .212, .608)]
    R = [.021, .021, .023, .025, .024, .019, .009]
    for a, b, ra, rb in zip(Q, Q[1:], R, R[1:]):
        f("bassin", a, ra, b, rb, .012)
    # la patte avant : omoplate, bras, avant-bras sec, poignet, paume
    f("epaule", (.036, -.165, .52), .024, (.066, -.25, .39), .032, .025, 1, True)
    f("bras", (.068, -.255, .38), .035, (.074, -.17, .285), .027, .02, 1, True)
    f("bras", (.066, -.18, .37), .03, (.073, -.155, .29), .02, .02, .8, True)
    f("avantbras", (.076, -.162, .275), .0245, (.075, -.18, .16), .0155, .015, 1, True)
    f("avantbras", (.075, -.18, .16), .0155, (.074, -.186, .105), .0155, .01, 1, True)
    f("main", (.074, -.187, .095), .0155, (.077, -.205, .035), .015, .01, 1, True)
    f("main", (.077, -.2, .024), .018, (.078, -.225, .02), .018, .01, 1.15, True)
    # la patte arrière : cuisse plate, jambe, jarret pointu, canon
    f("cuisse", (.05, .235, .43), .055, (.072, .165, .31), .036, .03, .75, True)
    f("cuisse", (.056, .275, .4), .036, (.072, .2, .3), .024, .025, .8, True)
    f("jambe", (.08, .14, .278), .029, (.077, .22, .205), .021, .018, .9, True)
    f("jambe", (.077, .22, .205), .02, (.074, .293, .148), .0125, .012, 1, True)
    f("pied", (.074, .305, .15), .0135, (.074, .296, .125), .014, .01, 1, True)
    f("pied", (.074, .296, .125), .0145, (.076, .262, .04), .0135, .01, 1, True)
    f("pied", (.077, .25, .024), .0165, (.078, .22, .02), .0175, .01, 1.15, True)
    for os_, y in (("main", -.235), ("pied", .212)):
        for d in (-.021, -.0075, .0075, .021):
            avance = .012 if abs(d) < .01 else 0
            f(os_, (.078 + .7 * d, y + .012, .024), .0095, (.078 + 1.15 * d, y - .012 - avance, .0105), .0095, .004, 1, True)
    return F


def griffes():  # (os, base, bout) de chaque griffe, usées
    return [(os_ + g, (s * (.078 + 1.15 * d), y - .019 - a, .011), (s * (.078 + 1.3 * d), y - .034 - a, .0025))
            for os_, y in (("main", -.235), ("pied", .212)) for d in (-.021, -.0075, .0075, .021) for a in (.012 if abs(d) < .01 else 0,) for s, g in ((1, "_g"), (-1, "_d"))]


def distance(P, forme):  # de points à un cône rond : négative dedans
    _, a, ra, b, rb, _, large = forme
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    e = np.array([1 / large, 1, 1], np.float32)
    milieu = np.array([(a[0] + b[0]) / 2, 0, 0], np.float32)
    P, a, b = (P - milieu) * e, (a - milieu) * e, (b - milieu) * e
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(float(ab @ ab), 1e-9), 0, 1)
    d = P - a - t[..., None] * ab
    return (np.sqrt((d * d).sum(-1)) - (ra + (rb - ra) * t)) * min(1.0, large)


def fondre(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


ORBITE = [((s * .0355, -.4365, .6495), .0125) for s in (1, -1)]


def champ(P, F):  # la surface du chien : là où ce nombre vaut zéro
    D = np.full(P.shape[:-1], .2, np.float32)
    for forme in F:
        D = fondre(D, distance(P, forme), forme[5])
    for centre, r in ORBITE:
        D = np.maximum(D, r - np.linalg.norm(P - np.array(centre, np.float32), axis=-1))
    # les côtes
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    flanc = np.clip((x - .035) / .02, 0, 1) * np.clip((y + .15) / .04, 0, 1) * np.clip((.075 - y) / .05, 0, 1) * np.clip((z - .37) / .03, 0, 1) * np.clip((.51 - z) / .03, 0, 1)
    return D - .0032 * flanc * np.cos(TAU * (y - .45 * (z - .44)) / .036)


def surface(F, pas):
    """La peau : un point par case que la surface traverse, une facette par arête qu'elle coupe, puis chaque point ramené dessus."""
    bas, haut = np.array([-.15, -.6, -.02]), np.array([.15, .42, .74])
    axes = [np.arange(l, h, pas, np.float32) for l, h in zip(bas, haut)]
    G = np.stack(np.meshgrid(*axes, indexing="ij"), -1).astype(np.float32)
    D = np.stack([champ(g, F) for g in G])  # tranche par tranche, pour la mémoire
    dedans = D < 0
    n = np.array(D.shape) - 1
    coins = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    vu = lambda t, c: t[c[0]:c[0] + n[0], c[1]:c[1] + n[1], c[2]:c[2] + n[2]]
    combien = sum(vu(dedans, c).astype(np.int8) for c in coins)
    active = (combien > 0) & (combien < 8)
    rang = np.full(active.shape, -1, np.int64)
    rang[active] = np.arange(active.sum())
    somme, nb = np.zeros((int(active.sum()), 3)), np.zeros(int(active.sum()))
    for a in coins:
        for axe in range(3):
            if a[axe]:
                continue
            b = tuple(v + (i == axe) for i, v in enumerate(a))
            da, db = vu(D, a)[active], vu(D, b)[active]
            coupe = (da < 0) != (db < 0)
            t = np.where(coupe, da / np.where(coupe, da - db, 1), 0)
            p = np.tile(np.array(a, float), (len(da), 1))
            p[:, axe] += t
            somme[coupe] += p[coupe]
            nb[coupe] += 1
    P = bas + (np.argwhere(active) + somme / nb[:, None]) * pas
    faces = []
    for axe in range(3):
        u, v = (axe + 1) % 3, (axe + 2) % 3
        a = [slice(1, m) for m in n]
        a[axe] = slice(0, n[axe])
        b = list(a)
        b[axe] = slice(1, n[axe] + 1)
        d0, d1 = dedans[tuple(a)], dedans[tuple(b)]
        for sens in (True, False):
            ou = np.argwhere(d0 & ~d1 if sens else ~d0 & d1)
            ou[:, u] += 1
            ou[:, v] += 1
            c = [ou.copy() for _ in range(4)]
            for q, (du, dv) in zip(c, ((1, 1), (0, 1), (0, 0), (1, 0))):
                q[:, u] -= du
                q[:, v] -= dv
            f = np.stack([rang[tuple(q.T)] for q in c], 1)
            faces.append(f if sens else f[:, ::-1])
    faces = np.concatenate(faces)
    for _ in range(3):
        P -= normale(P, F) * champ(P.astype(np.float32), F)[:, None] * .9
    return P, faces


def normale(P, F, e=.002):
    g = np.stack([champ((P + d).astype(np.float32), F) - champ((P - d).astype(np.float32), F) for d in np.eye(3) * e], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


def tenir(P, F):  # les os d'un point : ceux des formes les plus proches, d'autant plus qu'elles le sont
    noms = sorted({f[0] for f in F})
    D = np.stack([np.min([distance(P.astype(np.float32), f) for f in F if f[0] == n_], 0) for n_ in noms], 1)
    # d'un côté à l'autre, une patte ne tire pas sa jumelle
    for i, n_ in enumerate(noms):
        if n_.endswith(("_g", "_d")):
            D[(P[:, 0] < -.004) if n_.endswith("_g") else (P[:, 0] > .004), i] = 1
    W = np.exp(-(D - D.min(1, keepdims=True)) / .011)
    # devant la commissure, la gueule est fendue : une lèvre est à la mâchoire ou à la tête, pas aux deux
    j, t = noms.index("machoire"), noms.index("tete")
    fendue = np.clip((-.392 - P[:, 1]) / .03, 0, 1)
    W[:, j] *= np.where(D[:, j] > D[:, t], 1 - fendue, 1)
    W[:, t] *= np.where(D[:, j] > D[:, t], 1, 1 - fendue)
    W[W < .03] = 0
    W /= W.sum(1, keepdims=True)
    return [{noms[k]: float(w[k]) for k in np.flatnonzero(w)} for w in W]


def pelage(p, graine):  # au-dessus de zéro : il a encore son poil. Le dos, la nuque, le crâne et la queue ; mangé par plaques
    x, y, z = p
    dos = z - float(np.interp(y, (-.42, -.36, -.25, -.12, .1, .27), (.65, .6, .44, .44, .455, .43)))
    if y > .28 and z > .49:
        dos = .05
    if y < -.42:
        dos = -.05
    trou = noise.noise(Vector((x * 11 + graine, y * 11, z * 11)))
    return dos + .022 * noise.noise(Vector((x * 16, y * 16, z * 16 + graine))) + .006 * noise.noise(Vector((x * 45, y * 45, z * 45))) - .16 * max(0, trou - .24)


def deplier(corps):  # des îlots par orientation : sa tête, gueule ouverte, ne se met pas à plat d'un bloc comme celle des goules
    bpy.context.view_layer.objects.active = corps
    corps.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(56), island_margin=.003)
    bpy.ops.object.mode_set(mode="OBJECT")


def batir(nom, c, pieces, alleger, attacher, sortie):
    """Le corps, son squelette, et ce que la chute mesure. pieces : les matières de goules.py ; alleger, attacher : ses outils."""
    import corps as style
    from reglages import NOMS_TEINTES, RANGS
    scene, vl, loin = bpy.context.scene, bpy.context.view_layer, c["loin"]
    F, rangs = formes(), list(pieces)
    P, faces = surface(F, .0055 if loin else .004)
    N = normale(P, F)
    W = tenir(P, F)
    poil = np.array([pelage(p, c["graine"]) for p in P])
    bm = bmesh.new()
    S = []
    for i, p in enumerate(P):
        e = max(0.0, min(1.0, poil[i] / .02))
        touffe = .0035 + .004 * noise.noise(Vector((p[0] * 60, p[1] * 25, p[2] * 60)))
        S.append(bm.verts.new(Vector(p) + Vector(N[i]) * e * touffe))
    poids = list(W)
    for f in faces:
        t = bm.faces.new([S[i] for i in f])
        t.material_index = rangs.index("cheveux" if poil[f].mean() > 0 else "peau")

    def ajouter(points, polys, piece, w):  # une pièce à part ; w : ses os, les mêmes partout, ou un par point
        neufs = [bm.verts.new(p) for p in points]
        poids.extend(w if isinstance(w, list) else [w] * len(neufs))
        for q in polys:
            bm.faces.new([neufs[i] for i in q]).material_index = rangs.index(piece)

    def cone(a, b, r, cotes, piece, w):  # une dent, une griffe : pointue, un peu courbe
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        u = d.cross(X if abs(d.x) < .8 else Vector((0, 1, 0))).normalized()
        v = d.cross(u)
        pts = [a + d * (b - a).length * h + (u * math.cos(TAU * i / cotes) + v * math.sin(TAU * i / cotes)) * r * k for h, k in ((0, 1), (.55, .72)) for i in range(cotes)] + [b]
        ajouter(pts, [(i, (i + 1) % cotes, cotes + (i + 1) % cotes, cotes + i) for i in range(cotes)] + [(cotes + i, cotes + (i + 1) % cotes, 2 * cotes) for i in range(cotes)], piece, w)

    # --- les oreilles : deux feuilles creuses ; la gauche est cassée et retombe
    n_u, n_v = (4, 4) if loin else (8, 8)
    for s in (1, -1):
        pied_, pli = Vector((s * .031, -.372, .668)), s > 0
        pts, polys = [], []
        for face in (0, 1):  # le dehors, puis le dedans
            for j in range(n_v + 1):
                h = j / n_v
                large = .027 * (1 - h) ** .62 * (1 + .55 * h) + .0012
                for i in range(n_u + 1):
                    u = 2 * i / n_u - 1
                    creux = .011 * (1 - u * u) * (1 - .6 * h)
                    q = Vector((u * large, creux - face * .0035 * (1 - u * u) * (1 - h) - face * .0006, .082 * h))
                    if pli and h > .45:  # elle se casse à mi-hauteur, vers l'avant
                        a = math.radians(125) * min(1, (h - .45) / .4)
                        l = .082 * (h - .45)
                        q = Vector((q.x, q.y - math.sin(a) * l * .9 - .004 * min(1, (h - .45) / .2), .082 * .45 + math.cos(a) * l * .9))
                    q = Quaternion((0, 0, 1), s * .5) @ (Quaternion(Vector((0, 1, 0)), s * .34) @ (Quaternion(X, -.12) @ q))
                    pts.append(pied_ + q)
        l, m = n_u + 1, (n_u + 1) * (n_v + 1)
        for j in range(n_v):
            for i in range(n_u):
                q = (j * l + i, j * l + i + 1, (j + 1) * l + i + 1, (j + 1) * l + i)
                polys += [q[::-1], tuple(k + m for k in q)]
        tour = [i for i in range(l)] + [j * l + n_u for j in range(1, n_v + 1)] + [n_v * l + i for i in range(n_u - 1, -1, -1)] + [j * l for j in range(n_v - 1, 0, -1)]
        polys += [(tour[k], tour[(k + 1) % len(tour)], tour[(k + 1) % len(tour)] + m, tour[k] + m) for k in range(len(tour))]
        nb = len(polys) - len(tour)
        depart = len(bm.faces)
        ajouter(pts, polys, "cheveux", {"tete": 1.0})
        bm.faces.ensure_lookup_table()
        for k in range(1, nb, 2):  # nue au dedans
            bm.faces[depart + k].material_index = rangs.index("peau")

    # --- les yeux laiteux, les dents, les griffes
    for (x, y, z), _ in ORBITE:
        b = bmesh.ops.create_uvsphere(bm, u_segments=6 if loin else 10, v_segments=4 if loin else 6, radius=.0112, matrix=Matrix.Translation((x * .87, y + .0065, z)))["verts"]
        poids.extend([{"tete": 1.0}] * len(b))
        for q in {q for v in b for q in v.link_faces}:
            q.material_index = rangs.index("oeil")
    if not loin:
        for s in (1, -1):
            for y, l, r in ((-.497, .023, .0044), (-.482, .009, .0032), (-.467, .011, .0036), (-.45, .012, .004), (-.433, .012, .0042)):
                t = (y + .42) / -.08
                cone((s * (.03 - .011 * t), y, .604 - .011 * t), (s * (.031 - .01 * t), y + .003, .604 - .011 * t - l), r, 5, "dents", {"tete": 1.0})
            for y, l, r in ((-.489, .02, .004), (-.474, .009, .0032), (-.459, .01, .0034), (-.443, .011, .0036)):
                t = (y + .443) / -.046
                cone((s * (.0195 - .008 * t), y, .579 - .012 * t), (s * (.0215 - .007 * t), y + .003, .579 - .012 * t + l), r, 5, "dents", {"machoire": 1.0})
            for x in (.003, .009):
                cone((s * x, -.51, .59), (s * x, -.512, .581), .0032, 4, "dents", {"tete": 1.0})
        for os_, a, b in griffes():
            cone(a, b, .0052, 5, "dents", {os_: 1.0})

    # --- le chiffon orange : noué au cou, ses deux pans sur le garrot
    a, b = Vector((0, -.262, .513)), Vector((0, -.31, .562))
    axe = (b - a).normalized()
    haut = Vector((0, 1, 0)) - axe * axe.y
    haut.normalize()
    n_c = 12 if loin else 24
    centre, pts = (a + b) / 2, []
    for i in range(n_c):
        d = haut * math.cos(TAU * i / n_c) + X * math.sin(TAU * i / n_c)
        essais = np.array([centre + d * r for r in np.arange(.02, .12, .001)], np.float32)
        r = .02 + .001 * int(np.argmax(champ(essais, F) > 0))
        for l, e in ((-.013, .003), (-.005, .011), (.006, .01), (.013, .003)):
            pts.append(centre + d * (r + e + .002 * math.sin(5 * i + 80 * l)) + axe * (l + .003 * math.sin(i * 1.3)))
    cou = [{"cou": 1.0}] * len(pts)
    ajouter(pts, [(4 * i + k, 4 * i + k + 1, 4 * ((i + 1) % n_c) + k + 1, 4 * ((i + 1) % n_c) + k) for i in range(n_c) for k in range(3)], "chiffon", cou)
    noeud = pts[1] + haut * .008
    b_ = bmesh.ops.create_uvsphere(bm, u_segments=6 if loin else 9, v_segments=4 if loin else 6, radius=.015, matrix=Matrix.Translation(noeud) @ Matrix.Diagonal((1.2, .8, .9, 1)))["verts"]
    poids.extend([{"cou": 1.0}] * len(b_))
    for q in {q for v in b_ for q in v.link_faces}:
        q.material_index = rangs.index("chiffon")
    for s, long_ in ((1, .13), (-1, .095)):
        pts = []
        for j in range(4 if loin else 8):
            t = j / (3 if loin else 7)
            m = noeud + Vector((s * (.012 + .055 * t), .85 * long_ * t, .012 * math.sin(t * 3) - .055 * t * t + .004 * math.sin(9 * t + s)))
            m.z = max(m.z - .02 * t, .558 - .25 * abs(m.x))  # posés sur le dos, pas dedans
            for k in (-1, 0, 1):
                pts.append(m + Vector((k * (.007 + .012 * t), .006 * k * math.sin(7 * t), .004 * (1 - k * k))))
        ajouter(pts, [(3 * j + k, 3 * j + k + 1, 3 * j + k + 4, 3 * j + k + 3) for j in range(len(pts) // 3 - 1) for k in (0, 1)], "chiffon", {"cou": 1.0})

    me = bpy.data.meshes.new("corps")
    bm.verts.index_update()
    bmesh.ops.recalc_face_normals(bm, faces=[q for q in bm.faces if q.material_index != rangs.index("chiffon")])
    bm.to_mesh(me)
    bm.free()
    corps = bpy.data.objects.new("corps", me)
    scene.collection.objects.link(corps)
    for _ in rangs:
        me.materials.append(None)
    attacher(corps, poids)

    arm = bpy.data.armatures.new("squelette")
    ao = bpy.data.objects.new("squelette", arm)
    scene.collection.objects.link(ao)
    vl.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    os_ = [(n_, *v) for n_, v in MILIEU.items()] + [(n_ + g, (s * a[0], *a[1:]), (s * b[0], *b[1:]), p + g if p in COTE else p) for g, s in (("_g", 1), ("_d", -1)) for n_, (a, b, p) in COTE.items()]
    for n_, a, b, p in os_:
        e = arm.edit_bones.new(n_)
        e.head, e.tail = a, b
        if p:
            e.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")
    nu = [v.co.copy() for v in me.vertices], poids
    corps.parent = ao

    # --- le style commun, comme les goules
    for p in me.polygons:
        p.use_smooth = True
    for _ in range(4):  # une passe ne suffit pas à une peau d’un seul tenant
        alleger(corps, c)
    bas = min(v.co.z for v in me.vertices)
    for v in me.vertices:
        v.co.z -= bas

    def arrondir(t_, cle, k):
        t = np.empty(len(t_) * k, np.float32)
        t_.foreach_get(cle, t)
        t_.foreach_set(cle, np.round(t * 8192) / 8192)

    arrondir(me.vertices, "co", 3)
    deplier(corps)
    piece_de = np.zeros(len(me.vertices), np.int32)
    for p in me.polygons:
        piece_de[list(p.vertices)] = p.material_index
    usure, ton = np.zeros(len(me.vertices), np.float32), np.full(len(me.vertices), .5, np.float32)
    for v in me.vertices:
        nom_, w = rangs[piece_de[v.index]], {corps.vertex_groups[g.group].name.split("_")[0]: g.weight for g in v.groups}
        grain, (x, y, z) = noise.noise(v.co * 9), v.co
        if nom_ == "peau":  # les plaques : l'épaule, la cuisse et le museau
            usure[v.index] = .09 + .06 * grain + .26 * max(0, noise.noise(v.co * 7 + Vector((c["graine"], 0, 0)))) + .16 * (w.get("epaule", 0) + w.get("cuisse", 0))
            ton[v.index] = .5 - .1 * (w.get("main", 0) + w.get("pied", 0))
            ton[v.index] -= .42 * max(math.exp(-((v.co - Vector(o)).length / .019) ** 4) for o, _ in ORBITE)
            if y < -.512 and z > .605:
                ton[v.index] = .06  # la truffe
            elif "tete" in w and y < -.4 and v.normal.z < -.4 and abs(x) < .024 or w.get("machoire", 0) > .5 and v.normal.z > .3:
                ton[v.index] = .1  # le dedans de la gueule
        elif nom_ == "cheveux":
            usure[v.index], ton[v.index] = .1, .5 + .16 * grain
        elif nom_ == "chiffon":
            usure[v.index] = .3 + .15 * grain
        elif nom_ == "oeil":
            ton[v.index] = .9
        elif nom_ == "dents":
            ton[v.index] = .32 if z > .3 else .12
    c["leste"] = np.zeros(len(me.vertices), bool)
    les = {n_: (m, c["teintes"].get(n_, t)) for n_, (m, t) in pieces.items() if n_ in ("peau", "cheveux", "oeil", "chiffon", "dents")}
    ao["pieces"] = json.dumps({n_: [RANGS[m], NOMS_TEINTES.index(t)] for n_, (m, t) in les.items()})
    style.habiller(corps, [les[rangs[p.material_index]] for p in me.polygons], usure=np.round(np.clip(usure, 0, 1) * 64) / 64, ton=np.round(np.clip(ton, 0, 1) * 64) / 64)
    for nom_ in ("UVMatiere", "UVLumiere"):
        arrondir(me.uv_layers[nom_].data, "uv", 2)
    corps.modifiers.new("squelette", "ARMATURE").object = ao
    style.cuire_creux(corps, os.path.join(sortie, f"goule-{nom}.webp"), "personnage-loin" if loin else "personnage")
    return corps, ao, None, nu


def mouvements(arm, points, poids, images):
    """Rend (poses par mouvement, vitesses et parts du cycle des allures), comme quatre_pattes.py. « images » : la durée de la marche et de la course."""
    poser, _, _, deplier, mixer = articuler(arm, points, poids, 1.0)
    PLIS = dict(coude=(.12, 1, -.1), genou=(.1, -1, .1))  # le coude vers l'arrière, le genou vers l'avant
    AV, AR = -.232, .222  # où ses pattes touchent le sol, debout

    def patte(n_, y, z, degres, large=.078):  # degres : le poignet ou le jarret qui se lève, la patte sur les orteils
        return poser(n_, ((1 if n_.endswith("g") else -1) * large, y, z), Quaternion(X, math.radians(degres)))

    def cycle(t, porte, demi, leve):
        t %= 1
        if t < porte:
            return demi * (1 - 2 * t / porte), 0.0, t / porte, 0.0
        r = (t - porte) / (1 - porte)
        elan = -2 * demi * (1 - porte) / porte
        return demi * (-4 * r ** 3 + 6 * r * r - 1) + elan * (2 * r ** 3 - 3 * r * r + r), leve * math.sin(math.pi * r) ** 1.4, None, r

    def pas(n_, t, porte, demi, leve, milieu, pose, pousse, plie, large=.078):  # la patte se pose à « pose » degrés, quitte le sol à « pousse », se plie de « plie » en revenant
        y, z, s, r = cycle(t, porte, demi, leve)
        a = pose + (pousse - pose) * doux(s) if s is not None else pousse + (pose - pousse) * doux(r) + plie * math.sin(math.pi * r)
        return patte(n_, milieu - y, z, a, large)

    def marche(f):  # un trot bas, la tête tendue : les pattes vont par deux en croix
        ph = f / images["marche"]
        s, haut = math.sin(TAU * ph), math.cos(2 * TAU * ph)
        p = dict(bassin_a=(.004 * s, .25, .452 + .008 * haut), bassin=(3, 0, 3 * s), ventre=(1, 0, -2 * s), poitrine=(2, 0, -3 * s), cou=(6, 0, 2 * s), tete=(-3, 0, 0), machoire=(4 + 4 * haut, 0, 0), **PLIS)
        for c, d in (("g", 0), ("d", .5)):
            av = math.cos(TAU * (ph - d - .5))
            p["epaule_" + c] = (-9 * av, 0, 0)
            p["pied_" + c] = pas("pied_" + c, ph - d, .5, .13, .055, AR, -6, 34, 25)
            p["main_" + c] = pas("main_" + c, ph - d - .5, .5, .13, .06, AV, -10, 36, 55)
        return p

    PORTE_P, DEMI_P, PORTE_M, DEMI_M = .215, .241875, .175, .196875  # demi / porte est le même : les quatre pattes reculent à la vitesse du sol

    def course(f):  # le grand galop : il se ramasse, détend tout le dos, et ne touche presque plus terre
        ph = f / images["course"]
        onde = lambda quand: math.cos(TAU * (ph - quand))
        rond, cabre = onde(.94), onde(.32)  # ramassé, pattes croisées sous lui ; l'avant levé quand l'arrière a poussé
        p = dict(bassin_a=(0, .25 - .02 * rond, .45 + .012 * onde(.42) + .012 * math.cos(2 * TAU * (ph - .4))), bassin=(-19 * rond - 7 * cabre + 2, 0, 0), ventre=(17 * rond, 0, 0), poitrine=(13 * rond, 0, 0),
                 cou=(12 - 13 * rond + 6 * cabre, 0, 0), tete=(-10 + 2 * rond, 0, 0), machoire=(12 - 6 * rond, 0, 0), **PLIS)
        for c, d in (("g", 0), ("d", .09)):
            p["pied_" + c] = pas("pied_" + c, ph - d, PORTE_P, DEMI_P, .05, AR - .045, -14, 46, 22, .07)
            t = ph - d - .47
            p["epaule_" + c] = (-22 * math.cos(TAU * (t + .02)), 0, 0)
            p["main_" + c] = pas("main_" + c, t, PORTE_M, DEMI_M, .12, AV + .01, -16, 40, 75, .066)
        return p

    # ------------------------------------------------------------------ sur place
    DEBOUT = dict(bassin_a=(0, .25, .462), bassin=(0, 0, 0), ventre=(3, 0, 0), poitrine=(5, 0, 0), cou=(30, 0, 0), tete=(-24, 6, 0), machoire=(-3, 0, 0), epaule_g=(-3, 0, 0), epaule_d=(3, 0, 0),
                  main_g=patte("main_g", AV - .03, 0, 0), main_d=patte("main_d", AV + .02, 0, 4), pied_g=patte("pied_g", AR + .02, 0, 4), pied_d=patte("pied_d", AR - .03, 0, 0), **PLIS)

    def avec(p, **plus):
        return {**p, **{n_: tuple(a + b for a, b in zip(p.get(n_, (0, 0, 0)), v)) for n_, v in plus.items()}}

    def attente(f):  # 3 s : il halète tête basse, et la tourne d'un coup sec
        a = TAU * f / 90
        souffle = math.sin(9 * a)
        tourne = doux((f - 20) / 4) - doux((f - 44) / 4) - doux((f - 58) / 4) + doux((f - 80) / 5)
        return avec(DEBOUT, bassin_a=(0, 0, .002 * souffle), poitrine=(.8 * souffle, 0, 0), cou=(-1.2 * souffle, 0, 14 * tourne), tete=(0, -12 * tourne, 14 * tourne), machoire=(4 + 3 * souffle, 0, 0))

    # il a vu : la tête se dresse, il aboie
    DRESSE = avec(DEBOUT, bassin_a=(0, .01, .005), poitrine=(-8, 0, 0), cou=(-32, 0, 0), tete=(18, -6, 0), machoire=(24, 0, 0))
    # il s'écrase sur l'arrière, les pattes avant écartées, la tête en retrait, la gueule grande ouverte
    ARME = {**avec(DEBOUT, bassin_a=(0, .055, -.13), bassin=(-9, 0, 0), ventre=(3, 0, 0), poitrine=(-8, 0, 0), cou=(-38, 0, 0), tete=(26, -6, 0), machoire=(33, 0, 0)),
            "main_g": patte("main_g", AV - .05, 0, -8, .115), "main_d": patte("main_d", AV - .02, 0, -4, .115)}
    # il s'est jeté : l'avant en l'air, le cou tendu, la gueule refermée
    MORD = {**avec(DEBOUT, bassin_a=(0, -.1, .02), bassin=(-27, 0, 0), ventre=(-4, 0, 0), poitrine=(-6, 0, 0), cou=(-2, 0, 0), tete=(26, 14, 0), machoire=(-11, 0, 0)),
            "main_g": patte("main_g", AV - .22, .27, 50, .09), "main_d": patte("main_d", AV - .18, .22, 60, .09), "pied_g": patte("pied_g", AR + .02, 0, 34), "pied_d": patte("pied_d", AR - .03, 0, 30)}
    TOUCHE = {**avec(DEBOUT, bassin_a=(-.02, .04, -.05), bassin=(0, 5, -10), ventre=(0, 0, -10), poitrine=(4, 8, -12), cou=(-14, 0, -16), tete=(8, 22, -12), machoire=(26, 0, 0)),
              "main_d": patte("main_d", AV + .06, .07, 60)}

    def tremble(p, f, k):
        return avec(p, poitrine=(0, 0, k * .5 * math.sin(f * 2.3)), tete=(k * .5 * math.sin(f * 1.7), k * math.sin(f * 2.9), 0))

    def alerte(f):  # deux abois
        aboi = max(0, math.sin(TAU * (f - 5) / 10)) if 5 <= f <= 20 else 0
        return avec(mixer(DEBOUT, DRESSE, doux(f / 6)), machoire=(-14 * doux(f / 6) * (1 - aboi), 0, 0), cou=(-7 * aboi, 0, 0))

    poses = dict(
        attente=attente, marche=marche, course=course, alerte=alerte,
        signal=lambda f: tremble(mixer(DEBOUT, ARME, doux(f / 7)), f, 2 * doux(f / 7)),
        frappe=lambda f: mixer(tremble(ARME, 12, 2), MORD, doux(f / 3)) if f <= 3 else mixer(MORD, DEBOUT, doux((f - 3) / 6)),
        touche=lambda f: mixer(DEBOUT, TOUCHE, doux(f / 2)) if f <= 2 else mixer(TOUCHE, DEBOUT, doux((f - 2) / 6)),
    )
    allures = dict(marche=(2 * .13 / .5 / images["marche"] * IPS, .5), course=(2 * DEMI_P / PORTE_P / images["course"] * IPS, .09))

    def finir(n_, p):
        def pose(f):
            deplier.manque = 0.0
            r = deplier(p(f))
            if deplier.manque > .01:
                print(f"  {n_}, image {f} : une patte trop courte de {round(deplier.manque, 3)} m")
            return r
        return pose

    return {n_: finir(n_, p) for n_, p in poses.items()}, allures
