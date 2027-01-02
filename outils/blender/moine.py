# Ce que porte le moine du temple (#123) : sa robe jusqu'aux mollets, l'écharpe qui laisse son épaule droite nue, son chapelet de bois et sa cloche. Appelé par goules.py.
# Repères de goules.py : z en haut, l'avant vers -y, sa gauche vers +x ; mètres d'un corps de 1,66 m, ramenés au sien (H).
import math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = 2 * math.pi


def doux(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def epaule_nue(p, H, bruit):
    """Vrai pour ce que le tissu laisse nu : le bras droit, et tout ce qui est au-dessus d'une ligne qui monte de l'aisselle droite au côté gauche du cou."""
    return p.z > (1.13 + 1.3 * (p.x / H + .16) + .01 * bruit) * H


def draper(bm, arm, H, loin, points, tenir, suivre, teindre, frange):
    """« points » : (sommet, son point le plus dehors, ses os), pour toute la peau. « tenir » attache un sommet neuf à un os, « suivre » à ce qu'il touche."""
    part = lambda w, *os_: sum(x for n, x in w.items() if n.split('_')[0] in os_)
    dos = sum(p.y for _, p, w in points if part(w, 'ventre') > .5) / sum(1 for _, _, w in points if part(w, 'ventre') > .5)
    hanche, genou = arm.bones['cuisse_g'].head_local.z, arm.bones['jambe_g'].head_local.z

    def jupe(n, p):  # une robe se partage entre les deux jambes ; au milieu, elle passe de l'une à l'autre
        gauche = doux(-.05 * H, .05 * H, p.x)
        cuisse = doux(hanche + .05 * H, hanche - .12 * H, p.z)
        jambe = doux(genou + .07 * H, genou - .09 * H, p.z) * .9
        for cote, k in (('_g', gauche), ('_d', 1 - gauche)):
            tenir(n, ('cuisse' + cote, cuisse * (1 - jambe) * k))
            tenir(n, ('jambe' + cote, cuisse * jambe * k))
        if cuisse < 1:
            ventre = doux(.93 * H, 1.0 * H, p.z)  # le haut suit le ventre, comme la chemise : elle se penche sans s'ouvrir à la taille
            tenir(n, ('bassin', (1 - cuisse) * (1 - ventre)))
            tenir(n, ('ventre', (1 - cuisse) * ventre))

    # --- la robe : tendue de la ceinture aux mollets, ample et plissée vers le bas, le bord mangé
    bas = [p for _, p, w in points if part(w, 'bassin', 'ventre', 'cuisse', 'jambe') > .6 and p.z < 1.04 * H]
    nx, nz = (20, 7) if loin else (64, 15)
    sens = [Vector((math.sin(TAU * i / nx), -math.cos(TAU * i / nx), 0)) for i in range(nx)]
    large, rangs = [0.0] * nx, []
    for j in range(nz):
        t = j / (nz - 1)
        z = (1.0 - .728 * t) * H
        pres = [p for p in bas if abs(p.z - z) < .035 * H]
        rang = []
        for i, d in enumerate(sens):
            large[i] = max(large[i], max((p.x * d.x + (p.y - dos) * d.y for p in pres), default=0) + (.001 + .015 * doux(.05, .25, t)) * H)
            a = TAU * i / nx
            pli = 0 if loin else (.011 * math.sin(11 * a + 1.5 * math.sin(2 * a)) + .003 * math.sin(23 * a + 2)) * (.15 + .85 * t) * doux(.05, .3, t) * H
            p = Vector((0, dos, z)) + d * (large[i] + pli + .035 * t * t * H)
            if j == nz - 1:
                p.z += .03 * frange(p, 12) * H
            n = bm.verts.new(p)
            jupe(n, p)
            rang.append(n)
        rangs.append(rang)
    teindre([bm.faces.new((b[i - 1], b[i], a[i], a[i - 1])) for a, b in zip(rangs, rangs[1:]) for i in range(nx)], 'chemise')

    # --- l'écharpe : une large bande plissée, de l'épaule gauche à la hanche droite, devant et derrière
    haut, hanche_d = arm.bones['bras_g'].head_local.copy(), Vector((-.13 * H, dos, 1.045 * H))
    haut.x *= .66
    axe = (haut - hanche_d).cross(Vector((0, 1, 0))).normalized()
    centre = (haut + hanche_d) / 2
    centre.y = dos
    buste = [(v, p) for v, p, w in points if part(w, 'ventre', 'poitrine', 'bassin', 'epaule') > .6 and part(w, 'cou', 'bras') < .25]
    u = axe.orthogonal().normalized()
    w_ = axe.cross(u)
    nt, nl = (16, 3) if loin else (34, 7)
    bm.normal_update()
    dessous = BVHTree.FromBMesh(bm)
    bandes = []
    for k in range(nl):
        e = (k / (nl - 1) * 2 - 1) * .062 * H
        pres = [(v, p) for v, p in buste if abs((p - centre).dot(axe) - e) < .03 * H]
        tour = [u * math.cos(TAU * i / nt) + w_ * math.sin(TAU * i / nt) for i in range(nt)]
        rayons = []
        for d in tour:  # le tissu le plus dehors dans cette direction, sans aller jusqu'au bras
            borne, ici, q = max((p - centre).dot(d) for _, p in pres) + .03 * H, 0.0, centre + axe * e
            while (touche := dessous.ray_cast(q + d * (ici + 1e-4), d, borne - ici)[0]) is not None:
                ici = (touche - q).dot(d)
            rayons.append(ici)
        for _ in range(3):  # tendue par-dessus les creux, elle ne rentre jamais dedans
            rayons = [max(x, (rayons[i - 1] + rayons[(i + 1) % nt]) / 2) for i, x in enumerate(rayons)]
        bande = []
        for i, d in enumerate(tour):
            n = bm.verts.new(centre + d * (rayons[i] + (.009 + (0 if loin else .0035 * (k % 2))) * H) + axe * e)
            suivre(n, sorted(pres, key=lambda vd: -(vd[1] - centre).normalized().dot(d))[:3])
            bande.append(n)
        bandes.append(bande)
    teindre([bm.faces.new((a[i - 1], a[i], b[i], b[i - 1])) for a, b in zip(bandes, bandes[1:]) for i in range(nt)], 'tablier')

    # --- le chapelet : de grosses perles posées sur tout ce qui précède, de la nuque au ventre
    bm.normal_update()
    surface = BVHTree.FromBMesh(bm)
    r = (.017 if loin else .02) * H
    chemin = []
    for k in range(241):
        a = TAU * k / 240  # 0 : en bas devant ; un demi-tour : la nuque
        x, c = .088 * math.sin(a) * H, math.cos(a)
        if c > -.25:
            z = (1.345 - .255 * max(0, c + .25) / 1.25) * H
            touche = surface.ray_cast(Vector((x, dos - H, z)), Vector((0, 1, 0)))
        elif c < -.75:
            touche = surface.ray_cast(Vector((x, dos + H, 1.40 * H)), Vector((0, -1, 0)))
        else:  # par-dessus les épaules
            touche = surface.ray_cast(Vector((x, arm.bones['cou'].head_local.y + (-.25 - c - .25) * .1 * H, 1.5 * H)), Vector((0, 0, -1)))
        if touche[0]:
            chemin.append(touche[0] + touche[1] * r * .75)
    for _ in range(6):  # le fil est tendu : il ne descend pas dans chaque creux
        chemin = [(chemin[k - 1] + p * 2 + chemin[(k + 1) % len(chemin)]) / 4 for k, p in enumerate(chemin)]
    long_ = sum((p - chemin[k - 1]).length for k, p in enumerate(chemin))
    nb, fait, rang, grains = 26 if loin else int(long_ / (2.2 * r)), 0.0, 0, []
    for k, p in enumerate(chemin):
        fait += (p - chemin[k - 1]).length
        if fait < rang * long_ / nb or rang >= nb:
            continue
        gros = 1.4 if rang == 0 else 1  # la perle maîtresse, tout en bas
        rang += 1
        pres = sorted(((v, q) for v, q, w in points if part(w, 'poitrine', 'ventre', 'cou', 'epaule') > .6), key=lambda vd: (vd[1] - p).length)[:2]
        if not loin:
            perle(bm, p, r * gros, 8, 5, lambda n: suivre(n, pres), teindre)
        else:  # au-delà de huit mètres, les perles se touchent : un cordon de bois
            fil = (chemin[(k + 2) % len(chemin)] - chemin[k - 2]).normalized()
            a_ = fil.cross(surface.find_nearest(p)[1]).normalized()
            b_ = fil.cross(a_)
            grains.append([bm.verts.new(p + (a_ * math.cos(TAU * i / 5) + b_ * math.sin(TAU * i / 5)) * r) for i in range(5)])
            for n in grains[-1]:
                suivre(n, pres)
    teindre([bm.faces.new((a[i - 1], a[i], b[i], b[i - 1])) for a, b in zip(grains, grains[1:] + grains[:1]) for i in range(5)], 'chapelet')

    # --- la cloche : du bronze, pendue à la ceinture devant la hanche gauche, son battant visible dessous
    touche = surface.ray_cast(Vector((.1 * H, dos - H, .83 * H)), Vector((0, 1, 0)))[0]
    au = Vector((.1 * H, touche.y - .05 * H, .775 * H))
    accroche = lambda n: jupe(n, au)  # d'un bloc : du métal ne se plie pas
    tours = 9 if loin else 16
    profil = ((.006, .105), (.022, .100), (.032, .080), (.036, .040), (.043, .012), (.053, 0), (.046, .002), (.034, .030)) if not loin else ((.012, .105), (.036, .08), (.053, 0), (.03, .03))
    anneaux = [[bm.verts.new(au + Vector((math.cos(TAU * i / tours) * q, math.sin(TAU * i / tours) * q, z)) * H) for i in range(tours)] for q, z in profil]
    for n in (n for anneau in anneaux for n in anneau):
        accroche(n)
    teindre([bm.faces.new((a[i - 1], b[i - 1], b[i], a[i])) for a, b in zip(anneaux, anneaux[1:]) for i in range(tours)] + [bm.faces.new(anneaux[0]), bm.faces.new(anneaux[-1][::-1])], 'cloche')
    if not loin:
        perle(bm, au + Vector((0, 0, .002 * H)), .013 * H, 8, 5, accroche, teindre, 'cloche')
    lien = [[bm.verts.new(p + Vector((k * .006 * H, 0, 0))) for k in (-1, 1)] for p in (au + Vector((0, 0, .1 * H)), Vector((.1 * H, touche.y - .012 * H, .97 * H)))]
    for n in lien[0]:
        accroche(n)
    for n in lien[1]:
        jupe(n, n.co)
    teindre([bm.faces.new((lien[0][0], lien[0][1], lien[1][1], lien[1][0]))], 'ceinture')


def perle(bm, centre, r, tours, etages, attacher, teindre, nom='chapelet'):
    poles = [bm.verts.new(centre + Vector((0, 0, s * r))) for s in (1, -1)]
    rangs = [[bm.verts.new(centre + Vector((math.cos(TAU * i / tours) * math.sin(math.pi * j / etages), math.sin(TAU * i / tours) * math.sin(math.pi * j / etages), math.cos(math.pi * j / etages))) * r) for i in range(tours)] for j in range(1, etages)]
    for n in poles + [n for rang in rangs for n in rang]:
        attacher(n)
    teindre([bm.faces.new((a[i - 1], b[i - 1], b[i], a[i])) for a, b in zip(rangs, rangs[1:]) for i in range(tours)]
            + [bm.faces.new((poles[0], rangs[0][i - 1], rangs[0][i])) for i in range(tours)] + [bm.faces.new((poles[1], rangs[-1][i], rangs[-1][i - 1])) for i in range(tours)], nom)
