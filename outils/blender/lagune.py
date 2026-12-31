# Ce que portent les corps du village flottant (#121) : les algues et les coquilles de la goule aquatique, le chapeau de paille du compagnon et des veilleurs. Appelé par goules.py.
# Repères de goules.py : z en haut, l'avant vers -y, sa gauche vers +x ; mètres d'un corps de 1,66 m, ramenés au sien (H).
import math
from mathutils import Matrix, Vector


def noyer(bm, H, loin, points, suivre, teindre, hasard):
    """Des algues en lanières, accrochées à la tête, aux épaules, aux bras et à la taille, et des coquilles par grappes. « points » : (sommet, où il va, sa normale, ses os)."""
    def accroche(garde, combien, graine):
        choix = [p for p in points if garde(p)]
        return [choix[int(abs(hasard(Vector((graine + 3.7 * i, 1.3 * i, graine)))) * 7919) % len(choix)] for i in range(combien)] if choix else []

    part = lambda w, *os_: sum(x for n, x in w.items() if n.split('_')[0] in os_)
    endroits = [
        (lambda p: part(p[3], 'tete') > .8 and p[2].z > .35, 9, .30, 1),
        (lambda p: part(p[3], 'epaule', 'poitrine', 'bras') > .8 and p[2].z > .35, 16, .42, 2),
        (lambda p: part(p[3], 'avantbras') > .7, 10, .30, 3),
        (lambda p: part(p[3], 'ventre', 'bassin') > .6 and .93 * H < p[1].z < 1.0 * H, 14, .46, 4),
    ]
    for garde, combien, long_, graine in endroits:
        for i, (v, p, n, _) in enumerate(accroche(garde, combien // 2 if loin else combien, graine)):
            dehors = Vector((n.x, n.y, 0)).normalized() if Vector((n.x, n.y, 0)).length > .1 else Vector((0, 1, 0))
            cote = Vector((dehors.y, -dehors.x, 0))
            large, l = (.021 if loin else .014 + .008 * (i % 3) / 2) * H, long_ * (.6 + .5 * abs(hasard(p * 9))) * H
            rangs, nb = [], 3 if loin else 9
            for j in range(nb):
                t = j / (nb - 1)
                m = p + n * .008 * H + dehors * (.045 * min(1, 2.4 * t) + .012 * math.sin(5 * t + i)) * H + cote * .02 * math.sin(4 * t + 2 * i) * H - Vector((0, 0, l * t))
                rangs.append([bm.verts.new(m + cote * k * large * (1 - .75 * t ** 3) + dehors * k * .006 * H * math.sin(9 * t + i)) for k in (-1, 1)])
                for s in rangs[-1]:
                    suivre(s, [(v, p)])
            teindre([bm.faces.new((a[0], a[1], b[1], b[0])) for a, b in zip(rangs, rangs[1:])], 'algues')
    dos = lambda p: part(p[3], 'epaule', 'poitrine', 'bras', 'tete') > .8 and (p[2].y > .2 or p[2].z > .5)
    for i, (v, p, n, _) in enumerate(accroche(dos, 12 if loin else 30, 7)):  # des balanes : de petits cônes coupés, qui font une carapace aux épaules
        r, u = (.015 + .012 * abs(hasard(p * 13))) * H, n.orthogonal().normalized()
        w, tours = n.cross(u), 5 if loin else 9
        rang = lambda q, h: [bm.verts.new(p + n * h * r + (u * math.cos(2 * math.pi * k / tours) + w * math.sin(2 * math.pi * k / tours)) * r * q) for k in range(tours)]
        bas, haut, fond = rang(1.25, -.3), rang(.55, 1.5), rang(.3, .7)
        for s in (*bas, *haut, *fond):
            suivre(s, [(v, p)])
        teindre([bm.faces.new((a[k - 1], a[k], b[k], b[k - 1])) for a, b in ((bas, haut), (haut, fond)) for k in range(tours)] + [bm.faces.new(fond)], 'coquilles')


def coiffer(bm, H, loin, crane, tenir, teindre):
    """Le chapeau de paille des gens de l'eau : un cône large, un peu rabattu devant ; de loin, c'est lui qui dit qu'on ne tire pas."""
    haut = max(p.z for p in crane)
    y = sum(p.y for p in crane) / len(crane)
    pose = Matrix.Translation(Vector((0, y - .004 * H, haut - .058 * H))) @ Matrix.Rotation(math.radians(7), 4, 'X')
    tours = 12 if loin else 28
    rangs = []
    for r, z in ((.015, .150), (.055, .128), (.13, .072), (.205, .014), (.236, -.012), (.232, -.020), (.13, .056), (.06, .108)):
        rangs.append([bm.verts.new(pose @ (Vector((math.cos(2 * math.pi * k / tours) * r, math.sin(2 * math.pi * k / tours) * r, z + .003 * math.sin(6 * math.pi * k / tours) * r / .2)) * H)) for k in range(tours)])
    for rang in rangs:
        for s in rang:
            tenir(s, ('tete', 1.0))
    teindre([bm.faces.new((a[k - 1], b[k - 1], b[k], a[k])) for a, b in zip(rangs, rangs[1:]) for k in range(tours)] + [bm.faces.new(rangs[0]), bm.faces.new(rangs[-1][::-1])], 'paille')
