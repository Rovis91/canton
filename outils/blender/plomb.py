# L'armure du soldat aux braises : des plaques de plomb martelées, cousues sur sa toile, et les étuis vides de ses braises. Appelé par goules.py.
# Chaque plaque de la partie (src/partie/boss.ts) est une pièce : le jeu l'ôte et la fait tomber. Raide, elle suit un seul os par feuille.
#
# Repères de goules.py : z en haut, l'avant vers -y, sa gauche vers +x ; mètres d'un corps de 1,66 m, ramenés au sien (H).
import math
from mathutils import Matrix, Vector

RAD = math.radians


def cuirasser(bm, arm, H, loin, points, tenir, teindre, bosse):
    """« points » : où va le corps, habits compris, et les os qui le tiennent ; « bosse » : un bruit entre -1 et 1."""
    B = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}

    def couvert(*os_):
        return [p for p, w in points if sum(w.get(n, 0) for n in os_) > .4]

    def feuille(piece, os_, proches, lieu_, nu, nv, ecart=.012, epais=.013, tranche=None, arc=.9, mange=.05):
        """Une feuille de plomb : lieu(u, v) rend son centre et vers où elle regarde ; elle se pose sur ce qu'elle trouve là, tendue d'une bosse à l'autre."""
        nu, nv = (max(3, nu // 2), max(2, nv // 2)) if loin else (nu, nv)
        graine = Vector((len(piece), 3 * nu, nv)) + lieu_(.5, .5)[0] * 9

        def lieu(u, v):  # coupée à la main : ses bords ne sont pas droits, ses coins tombent
            p = lambda k, x: bosse(graine + Vector((k, 2.5 * x, 0)) * H, 1)
            coin = .7 * mange * (abs(2 * u - 1) * abs(2 * v - 1)) ** 6
            return lieu_(u + (1 - 2 * u) * coin + mange * (p(0, v) * (1 - u) + p(5, v) * u), v + (1 - 2 * v) * coin + mange * (p(9, u) * (1 - v) + p(14, u) * v))

        rayons = {}
        for i in range(nu + 1):
            for j in range(nv + 1):
                centre, sens, axe = lieu(i / nu, j / nv)
                d = [p - centre for p in proches]
                d = [q for q in d if (tranche is None or abs(q.dot(axe)) < tranche * H) and q.dot(sens) > arc * q.length * .75]
                rayons[i, j] = max((q.dot(sens) for q in d), default=0)
        for _ in range(3):  # du métal ne suit pas les creux
            rayons = {(i, j): max(r, sum(rayons[min(nu, max(0, i + a)), min(nv, max(0, j + b))] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))) / 4) for (i, j), r in rayons.items()}
        grille = {}
        for (i, j), r in rayons.items():
            centre, sens, _ = lieu(i / nu, j / nv)
            bord = i in (0, nu) or j in (0, nv)
            p = centre + sens * (r + (ecart + epais + .007 * bosse(graine + centre + sens * r, 4) + .003 * bosse(graine + centre + sens * r, 11) + (.004 if bord else 0)) * H)
            grille[i, j] = bm.verts.new(p)
        faces = [bm.faces.new((grille[i, j], grille[i + 1, j], grille[i + 1, j + 1], grille[i, j + 1])) for i in range(nu) for j in range(nv)]
        tour = [(i, 0) for i in range(nu)] + [(nu, j) for j in range(nv)] + [(i, nv) for i in range(nu, 0, -1)] + [(0, j) for j in range(nv, 0, -1)]
        if loin:  # de loin, une feuille sans épaisseur
            tour = []
        dedans = [bm.verts.new(grille[k].co - lieu(k[0] / nu, k[1] / nv)[1] * (epais + .004) * H) for k in tour]
        # La tranche a ses propres sommets : un bord net, pas un coussin.
        dehors = [bm.verts.new(grille[k].co) for k in tour]
        faces += [bm.faces.new((dehors[k - 1], dedans[k - 1], dedans[k], dehors[k])) for k in range(len(tour))]
        for n in [*grille.values(), *dedans, *dehors]:
            tenir(n, os_)
        # Les faces regardent dehors, quel que soit le sens où « lieu » tourne.
        bm.normal_update()
        for f in faces[:nu * nv]:
            i = faces.index(f)
            if f.normal.dot(lieu((i // nv + .5) / nu, (i % nv + .5) / nv)[1]) < 0:
                f.normal_flip()
        teindre(faces, piece)

    def autour(a, b, de, a_, bas, haut):
        """Une feuille roulée autour de l'axe a-b : de l'angle « de » à l'angle « a_ » (0 : devant, 90 : sa gauche), de « bas » à « haut » le long de l'axe (0 : a, 1 : b)."""
        axe = (b - a).normalized()
        devant = (Vector((0, -1, 0)) - axe * Vector((0, -1, 0)).dot(axe)).normalized()
        gauche = Vector((1, 0, 0)) - axe * axe.x
        gauche = (gauche - devant * gauche.dot(devant)).normalized()

        def lieu(u, v):
            t = RAD(de + (a_ - de) * u)
            return a.lerp(b, bas + (haut - bas) * v), devant * math.cos(t) + gauche * math.sin(t), axe
        return lieu

    # --- le buste : une plaque et une bavette devant, deux feuilles dans le dos
    tronc = couvert("bassin", "ventre", "poitrine", "epaule_g", "epaule_d")
    y = B["ventre"][0].y
    bas, haut = Vector((0, y, .9 * H)), Vector((0, y, 1.4 * H))
    feuille("plaque_torse", "ventre", tronc, autour(bas, haut, -62, 62, .02, .56), 15, 3, ecart=.008, tranche=.05)
    feuille("plaque_torse", "poitrine", tronc, autour(bas, haut, -58, 58, .48, .97), 15, 3, ecart=.02, tranche=.05)
    feuille("plaque_dos", "ventre", tronc, autour(bas, haut, 118, 242, .12, .58), 15, 3, ecart=.008, tranche=.05)
    feuille("plaque_dos", "poitrine", tronc, autour(bas, haut, 114, 246, .5, 1.04), 15, 3, ecart=.02, tranche=.05)

    # --- les épaules : une coque sur l'os, une feuille plus bas sur le bras
    for g, s, nom in (("_g", 1, "plaque_epauleGauche"), ("_d", -1, "plaque_epauleDroite")):
        a, b = B["bras" + g][0], B["avantbras" + g][0]
        bras = couvert("bras" + g, "epaule" + g)

        def coque(u, v, a=a, s=s):  # de devant à derrière, par-dessus ; du cou vers le dehors
            t, e = RAD(-68 + 136 * u), RAD(118 - 128 * v)
            return a - Vector((0, 0, .02 * H)), Vector((s * math.cos(e) * math.cos(t), math.sin(t), math.sin(e) * math.cos(t))).normalized(), Vector((0, 0, 1))

        feuille(nom, "bras" + g, bras, coque, 13, 11, ecart=.018, arc=.95, mange=.08)
        feuille(nom, "bras" + g, bras, autour(a, b, s * 5, s * 175, .38, .86), 12, 3, ecart=.01, tranche=.045)

    # --- les jambes : cuisse et tibia, devant et dehors
    for g, s in (("_g", 1), ("_d", -1)):
        cuisse, genou, cheville = B["cuisse" + g][0], B["jambe" + g][0], B["pied" + g][0]
        feuille("plaque_jambes", "cuisse" + g, couvert("cuisse" + g), autour(cuisse, genou, s * -42, s * 112, .2, .84), 15, 3, tranche=.05)
        feuille("plaque_jambes", "jambe" + g, couvert("jambe" + g), autour(genou, cheville, s * -62, s * 78, .04, .82), 15, 3, tranche=.05)

    # --- la tête : une feuille rabattue du front à la nuque, le visage et les tempes nus : un casque aurait une jugulaire et un bord
    a, b = B["tete"]
    crane = couvert("tete")
    milieu = Vector((0, sum(p.y for p in crane) / len(crane), max(p.z for p in crane) - .1 * H))

    def calotte(u, v):  # du front à la nuque, d'une oreille à l'autre
        t, e = RAD(-50 + 100 * u), RAD(44 + 176 * v)
        return milieu, Vector((math.sin(t), -math.cos(e) * math.cos(t), math.sin(e) * math.cos(t))).normalized(), Vector((0, 0, 1))

    feuille("plaque_tete", "tete", crane, calotte, 11, 17, ecart=.004, arc=1.0, mange=.1)

    # --- les étuis de ses braises, ouverts et vides, pendus à la ceinture : ce qu'il cherche encore
    ceinture = [p for p in tronc if .88 * H < p.z < 1.0 * H]
    tours = 9 if loin else 18
    for angle, grand in ((136, 1), (180, 1.2), (226, .95)):
        sens = Vector((math.sin(RAD(angle)), -math.cos(RAD(angle)), 0))
        centre = Vector((0, y, 0))
        r = max((p - centre).dot(sens) for p in ceinture)
        ou = centre + sens * (r + .05 * H * grand) + Vector((0, 0, (.95 - .16 * grand) * H))
        rangs = []
        for haut_, rayon in ((0, .036), (.014, .043), (.074, .044), (.104, .034), (.135, .034), (.135, .028), (.09, .028)):
            rangs.append([bm.verts.new(ou + (Vector((math.cos(2 * math.pi * k / tours), math.sin(2 * math.pi * k / tours), 0)) * rayon + Vector((0, 0, haut_))) * grand * H) for k in range(tours)])
        for rang in rangs:
            for n in rang:
                tenir(n, "bassin")
        teindre([bm.faces.new((p[k - 1], p[k], q[k], q[k - 1])) for p, q in zip(rangs, rangs[1:]) for k in range(tours)] + [bm.faces.new(rangs[0][::-1]), bm.faces.new(rangs[-1])], "etuis")
