# Le pêcheur au filet : son épervier (un filet rond à petits plombs) et les deux gestes que les bibliothèques libres n'ont pas,
# le balancement qui prévient et le lancer suivi de la reprise. Les poses se disent comme dans quatre_pattes.py. Appelé par goules.py.
#
# Repères de goules.py : z en haut, l'avant vers -y, sa gauche vers +x ; mètres d'un corps de 1,66 m, ramenés au sien.
import math
from mathutils import Matrix, Quaternion, Vector
from quatre_pattes import articuler, doux

TAU = 2 * math.pi
DUREES = dict(balance=36, reprise=120)  # 1,2 s et 4 s, les durées de la partie (src/partie/filet.ts)
LANCE, NOUE, EPAULE = 12, 68, 102  # dans la reprise : le filet est parti, il a le filet en main, il l'a remis sur l'épaule (src/goules/filet.ts en montre les formes)
LONG = .68  # le filet pendu à la main, du poing aux plombs


def tresser(bm, arm, H, loin, corps, tenir, teindre):
    """Les deux formes du filet, cousues au corps : plié sur l'épaule gauche, pendu à la main droite. « corps » : les points du buste, habits compris."""
    B = {b.name: b.head_local.copy() for b in arm.bones}

    def nappe(rangs, tours, lieu, poids, fond, mailles, plein, maille, plombs):
        """Un boyau de filet : lieu(i, a) rend son point au rang i, à l'angle a. La masse pliée jusqu'au rang « plein », les mailles partout, les plombs au bord."""
        def point(i, a, ecart=0.0):
            p, dehors = lieu(i, a)
            n = bm.verts.new(p + dehors * ecart * H)
            for paire in poids(i, p).items():
                tenir(n, paire)
            return n

        grille = [[point(i, TAU * j / tours) for j in range(tours)] for i in range(plein[0], plein[1] + 1, 1 if loin else 2)]
        faces = [bm.faces.new((a[j], a[j - 1], b[j - 1], b[j])) for a, b in zip(grille, grille[1:]) for j in range(tours)]
        for bout in (grille[0], grille[-1]):
            faces.append(bm.faces.new(bout if bout is grille[0] else bout[::-1]))
        teindre(faces, fond)
        # les mailles : des losanges de corde, posés sur la masse, et seuls là où elle s'arrête
        n_, large, cordes = maille[0], maille[1], []
        for k in range(n_):
            for sens in (1, -1):
                avant = None
                for i in range(rangs + 1):
                    a = TAU * (k + sens * i / maille[2]) / n_
                    paire = [point(i, a + d * large, .006) for d in (-1, 1)]
                    if avant:
                        cordes.append(bm.faces.new((avant[0], avant[1], paire[1], paire[0])))
                    avant = paire
        teindre(cordes, mailles)
        import bmesh
        for bord in plombs[1]:
            for k in range(plombs[0]):
                p, _ = lieu(bord, TAU * (k + .5) / plombs[0])
                grain = bmesh.ops.create_uvsphere(bm, u_segments=4, v_segments=3, radius=.015 * H, matrix=Matrix.Translation(p) @ Matrix.Diagonal((1, 1, 1.5, 1)))["verts"]
                for n in grain:
                    for paire in poids(bord, p).items():
                        tenir(n, paire)
                teindre({f for n in grain for f in n.link_faces}, fond)

    # --- sur l'épaule : un long pli, du ventre aux reins, posé sur ce qu'il couvre
    epaule = B["bras_g"].lerp(B["epaule_g"], .3)
    R1 = 10 if loin else 22

    def dessus(x, z, avant):  # jusqu'où va le corps à cet endroit, devant ou derrière
        pres = sorted(corps, key=lambda vd: (vd[1].x - x) ** 2 + (vd[1].z - z) ** 2 + (0 if (vd[1].y < epaule.y) == avant else 9))[:4]
        return (min if avant else max)(d.y for _, d in pres)

    haut = max(d.z for _, d in corps if abs(d.x - epaule.x) < .025 * H)
    chemin = []
    for i in range(R1 + 1):  # devant, par-dessus l'épaule, puis derrière, plus bas
        t = i / R1
        if t < .4:
            z = (.93 + (1.33 - .93) * t / .4) * H
            x = epaule.x - .012 * H * (1 - t / .4)
            chemin.append(Vector((x, dessus(x, z, True) - .05 * H, z)))
        elif t < .56:
            chemin.append(None)
        else:
            k = (t - .56) / .44
            z = (1.33 - (1.33 - .74) * k) * H
            x = epaule.x - .02 * H * k
            chemin.append(Vector((x, dessus(x, z, False) + .05 * H, z)))
    vides = [i for i, p in enumerate(chemin) if p is None]
    a, b = chemin[vides[0] - 1], chemin[vides[-1] + 1]
    for i in vides:  # l'arche au-dessus de l'épaule
        k = (i - vides[0] + 1) / (len(vides) + 1)
        chemin[i] = a.lerp(b, k) + Vector((0, 0, (haut + .055 * H - 1.33 * H) * math.sin(math.pi * k) ** .7))
    for _ in range(3):
        chemin = [chemin[0], *[(chemin[i - 1] + 2 * chemin[i] + chemin[i + 1]) / 4 for i in range(1, R1)], chemin[-1]]

    def sur_epaule(i, a):
        t, p = i / R1, chemin[i]
        long_ = (chemin[min(i + 1, R1)] - chemin[max(i - 1, 0)]).normalized()
        u = Vector((1, 0, 0))
        w = long_.cross(u).normalized()  # vers le dehors du corps
        bas = abs(2 * t - .96)
        plis = 1 + .13 * math.sin(3 * a + 5 * t) + .06 * math.sin(5 * a - 7 * t)
        d = u * math.cos(a) * (.088 + .05 * bas ** 1.5) * plis + w * math.sin(a) * (.058 + .012 * bas) * plis
        return p + d * H + Vector((0, 0, .02 * math.sin(3 * a + 1) * H * (bas > .85))), d.normalized()

    def tient_epaule(i, p):
        z = p.z / H
        if z > 1.28:
            return {"poitrine": .65, "epaule_g": .35}
        if z > 1.08:
            return {"poitrine": 1.0}
        k = min(1.0, max(0.0, (z - .88) / .2))
        return {"poitrine": k, "ventre": .7 * (1 - k), "bassin": .3 * (1 - k)}

    nappe(R1, 8 if loin else 34, sur_epaule, tient_epaule, "epaule_fond", "epaule_mailles", (1, R1 - 1), (3, .12, 2.6) if loin else (8, .045, 2.7), (4 if loin else 11, (0, R1)))

    # --- à la main : pincé au poing, il s'ouvre en cloche jusqu'aux plombs ; droit sous la main, elle le mène
    poing = B["main_d"] + (arm.bones["main_d"].tail_local - B["main_d"]) * .75
    R2 = 5 if loin else 11

    def a_la_main(i, a):
        t = i / R2
        r = .02 + .25 * t ** 1.25
        plis = 1 + (.16 * math.sin(4 * a + 2 * t) + .06 * math.sin(6 * a)) * (1 - .45 * t)
        d = Vector((math.cos(a) * .75, math.sin(a), 0)) * r * plis
        return poing + (d + Vector((0, 0, .09 - (LONG + .09 + .035 * math.sin(6 * a + 1)) * t))) * H, Vector((math.cos(a), math.sin(a), .2)).normalized()

    nappe(R2, 7 if loin else 34, a_la_main, lambda i, p: {"main_d": 1.0}, "main_fond", "main_mailles", (0, round(R2 * .55)), (5, .11, 4.0) if loin else (12, .035, 4.5), (5 if loin else 14, (R2,)))


def lanceur(arm, points, poids, taille):
    """Rend (ce que fait son bras gauche dans tous les mouvements où il porte le filet, ses gestes : une pose par image)."""
    H = taille / 1.66
    X, Z = Vector((1, 0, 0)), Vector((0, 0, 1))
    poser, main, pied, deplier, mixer = articuler(arm, points, poids, H)
    P = {b.name: b.head_local.copy() for b in arm.bones}
    V = lambda *p: Vector(p) * H

    def vers(x, y, z):  # la main droite tournée pour que le filet, qui pend droit au repos, parte de ce côté
        return Vector((0, 0, -1)).rotation_difference(Vector((x, y, z)).normalized())

    PIEDS = {"pied_g": poser("pied_g", (.17, -.16, 0), pied(0, 12, "g")), "pied_d": poser("pied_d", (-.2, .14, 0), pied(0, 26, "d"))}

    def pose(tour, penche, bassin, droite, filet, gauche, paume=(.2, -.8, -.3), gueule=12, cote=0):
        """tour : de combien son buste tourne vers sa gauche ; penche : en avant ; cote : vers sa gauche."""
        return dict(PIEDS, bassin_a=bassin, bassin=(4 + .25 * penche, .3 * cote, .3 * tour), ventre=(3 + .3 * penche, .3 * cote, .3 * tour), poitrine=(5 + .45 * penche, .4 * cote, .4 * tour),
                    cou=(6 - .3 * penche, 0, -.45 * tour), tete=(-6 - .3 * penche, 0, -.4 * tour), machoire=(gueule, 0, 0), coude=(.8, .6, -.4), genou=(.25, -1, 0),
                    main_d=(V(*droite), vers(*filet)), main_g=(V(*gauche), main("g", paume, (-.8, .2, -.4))))

    CALME = pose(0, 6, (0, .02, .86), (-.26, -.2, .98), (0, 0, -1), (.2, -.27, 1.2))
    DROITE = pose(-24, 8, (-.05, .02, .84), (-.52, -.1, 1.08), (-.86, .1, -.5), (-.12, -.42, 1.06), cote=-6)
    GAUCHE = pose(26, 10, (.05, .0, .84), (.1, -.46, 1.1), (.88, -.2, -.42), (.36, -.3, 1.16), cote=6)
    ARME = pose(-58, -4, (-.07, .05, .82), (-.5, .22, 1.36), (-.72, .62, .1), (-.16, -.4, 1.32), gueule=26, cote=-9)
    JETE = pose(28, 20, (.04, -.08, .84), (.04, -.56, 1.42), (.1, -1, .15), (.32, -.5, 1.36), (.1, -1, .2), 34, 4)
    SUIVI = pose(38, 26, (.05, -.07, .82), (.16, -.52, 1.16), (.3, -1, -.3), (.36, -.4, 1.12), (.1, -1, -.2), 20, 5)
    TIRE_D = pose(-16, 4, (-.03, .07, .8), (-.3, -.1, .98), (.1, -.9, -.4), (.12, -.5, 1.08), (-.1, -1, -.2), 14)
    TIRE_G = pose(16, 4, (.03, .07, .8), (-.1, -.5, 1.08), (.1, -.9, -.2), (.3, -.1, .98), (-.1, -.9, -.4), 14)
    PRIS = pose(-6, 10, (0, .03, .84), (-.2, -.34, .98), (0, -.05, -1), (.12, -.4, .92), (-.3, -.7, -.6), 10)
    LEVE = pose(14, -2, (0, .03, .87), (.02, -.36, 1.4), (.45, -.25, -.6), (.3, -.32, 1.2), gueule=16)
    POSE = pose(18, 0, (0, .03, .87), (.1, -.24, 1.5), (.35, .75, .1), (.22, -.27, 1.22), gueule=12)

    def suite(cles):
        def a_l_image(f):
            for (f0, p0), (f1, p1) in zip(cles, cles[1:]):
                if f <= f1:
                    return mixer(p0, p1, doux((f - f0) / (f1 - f0)))
            return cles[-1][1]
        return a_l_image

    tirs = [(LANCE + 8 + 11 * i, (TIRE_D, TIRE_G)[i % 2]) for i in range(5)]
    gestes = dict(
        balance=suite([(0, CALME), (7, DROITE), (18, GAUCHE), (30, ARME), (36, ARME)]),
        reprise=suite([(0, ARME), (4, JETE), (8, SUIVI), (LANCE, SUIVI), *tirs, (NOUE + 4, PRIS), (NOUE + 14, PRIS), (EPAULE - 7, LEVE), (EPAULE, POSE), (EPAULE + 10, CALME), (DUREES["reprise"], CALME)]),
    )

    def finir(n_, p):
        def a_l_image(f):
            deplier.manque = 0.0
            r = deplier(p(f))
            r.pop("libre")  # debout : goules.py pose ses pieds au sol
            if deplier.manque > .03:
                print(f"  {n_}, image {f} : un membre trop court de {round(deplier.manque, 3)} m")
            return r
        return a_l_image

    # Son bras gauche, partout ailleurs : la main sur le pli de devant. Les angles se disent par rapport au buste : ils suivent tous ses mouvements.
    droit = deplier(dict(PIEDS, bassin_a=tuple(P["bassin"] / H), main_g=(V(.21, -.27, 1.24), main("g", (-.75, -.1, .6), (0, 1, 0))), main_d=(V(-.3, 0, .9), Quaternion()), coude=(.8, .5, -.6)))
    return {k: droit[k] for k in ("epaule_g", "bras_g", "avantbras_g", "main_g")}, {n_: finir(n_, p) for n_, p in gestes.items()}
