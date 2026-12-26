# Goule et goule blindée de Canton : corps, squelette, couleurs de sommets, cinq clips, export GLB pour three 0.188.
#
# Lancement, depuis la racine du dépôt (Blender 5.3, sans interface) :
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/goule.py
# Écrit src/echantillon/modeles/goule.glb et goule-blindee.glb, puis relit chaque fichier et s'arrête s'il sort des cotes.
# Pour regarder les bêtes, ajouter à la fin :  -- --planches <dossier>   (planches PNG : repos et poses de chaque clip).
#
# Repères. Dans Blender : z en haut, l'avant de la bête vers -y, sa gauche vers +x. Dans le fichier (« +Y Up ») :
# y en haut, avant vers +z. Les tables ci-dessous sont écrites en (côté, avant, haut), à la taille de la goule ;
# la blindée est la même table agrandie de 1,75, épaissie, tête rentrée, plus ses plaques.
import bpy, bmesh, json, math, os, random, struct, sys
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SORTIE = os.path.join(RACINE, "src", "echantillon", "modeles")
PLANCHES = sys.argv[sys.argv.index("--planches") + 1] if "--planches" in sys.argv else None
IPS = 30
AXE_X = Vector((1, 0, 0))
SOMBRE, ROUILLE, CHARBON, FOND = "#2A2F2B", "#915038", "#172321", "#2B3A36"

# ep : épaisseurs (côté, dessus, dessous) par partie. tete : recul et abaissement de la tête.
# cycle : images du clip de marche. vitesse : m/s visés par ce clip.
BETES = {
    "goule": dict(E=1.0, LAT=1.0, DEC=0.065, tete=(0.0, 0.0), peau="#B9B7A4", blindee=False,
                  ep=dict(tronc=(1, 1, 1), tete=(1, 1, 1), epaule=(1, 1, 1), membre=(1, 1, 1)),
                  hauteur=(0.75, 0.85), largeur=0.75, longueur=1.05, tris=(400, 800), cycle=9, vitesse=4.0),
    "goule-blindee": dict(E=1.75, LAT=1.0, DEC=0.04, tete=(-0.06, -0.01), peau="#8E9584", blindee=True,
                          ep=dict(tronc=(1.4, 1.0, 1.25), tete=(1.15, 1.15, 1.15), epaule=(1.6, 1.6, 1.6), membre=(1.45, 1.45, 1.45)),
                          hauteur=(1.32, 1.48), largeur=1.3, longueur=1.8, tris=(0, 1100), cycle=13, vitesse=2.5),
}
DUREES = dict(attente=48, signal=12, frappe=9, mort=24)  # en images ; la marche dépend de la bête


def hexa(h):  # « #RRGGBB » → trois valeurs d'écran entre 0 et 1
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def lineaire(c):  # valeurs d'écran → valeurs linéaires (ce que Blender et le glTF rangent dans les couleurs de sommets)
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


def doux(k):  # départ et arrivée en douceur
    k = min(max(k, 0.0), 1.0)
    return k * k * (3 - 2 * k)


def fabriquer(nom, c):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene, vl = bpy.context.scene, bpy.context.view_layer
    scene.render.fps = IPS
    E, LAT = c["E"], c["LAT"]
    rnd = random.Random(7)

    def p(x, a, h, tete=False):  # point (côté, avant, haut) de la table → point Blender
        da, dh = c["tete"] if tete else (0, 0)
        return Vector((x * E * LAT, -(a + da - c["DEC"]) * E, (h + dh) * E))

    def d(x, a, h):  # direction (côté, avant, haut) → direction Blender
        return Vector((x, -a, h))

    # ------------------------------------------------------------------ 1. le squelette : nom, tête, queue, parent
    OS = [("racine", Vector((0, 0, 0)), Vector((0, 0, 0.15 * E)), None),
          ("bassin", p(0, -.30, .42), p(0, -.13, .60), "racine"),
          ("dos", p(0, -.13, .60), p(0, .08, .68), "bassin"),
          ("torse", p(0, .08, .68), p(0, .27, .55), "dos"),
          ("cou", p(0, .27, .55), p(0, .38, .42, True), "torse"),
          ("tete", p(0, .38, .42, True), p(0, .54, .31, True), "cou"),
          ("machoire", p(0, .40, .37, True), p(0, .51, .225, True), "tete")]
    for s, sx in (("_g", 1), ("_d", -1)):
        OS += [("bras_haut" + s, p(sx * .16, .25, .56), p(sx * .275, .19, .28), "torse"),
               ("bras_bas" + s, p(sx * .275, .19, .28), p(sx * .245, .37, .03), "bras_haut" + s),
               ("cuisse" + s, p(sx * .12, -.29, .40), p(sx * .235, -.10, .25), "bassin"),
               ("jambe" + s, p(sx * .235, -.10, .25), p(sx * .205, -.33, .03), "cuisse" + s)]

    # ------------------------------------------------------------------ 2. le corps : des tubes à sections réglées
    # Une section : centre, demi-largeur, rayon du dessus, rayon du dessous, poids des os, assombrissement (dessus, dessous).
    # Les poids sont écrits à la main, section par section : pas de poids automatiques, donc pas de bras qui suit le ventre.
    V, F, W, S = [], [], [], []  # sommets, faces, poids par sommet, assombrissement par sommet
    TOLE = {}  # sommet de plaque → sa couleur

    def sec(partie, x, a, h, ru, rh, rb, poids, sh=0.0, sb=0.0):
        ku, kh, kb = c["ep"][partie]
        return (p(x, a, h, partie == "tete"), ru * E * ku, rh * E * kh, rb * E * kb, poids, (sh, sb))

    def tube(sections, n):
        base, centres = len(V), [s[0] for s in sections]
        for i, (ctr, ru, rh, rb, poids, sombre) in enumerate(sections):
            t = (centres[min(i + 1, len(centres) - 1)] - centres[max(i - 1, 0)]).normalized()
            u = (AXE_X - t * AXE_X.dot(t)).normalized()
            v = t.cross(u)
            for k in range(n):  # premier sommet sur le dessus : une arête le long de l'échine
                ang = math.pi / 2 + 2 * math.pi * k / n
                si, co = math.sin(ang), math.cos(ang)
                V.append(ctr + u * (ru * co) + v * ((rh if si > 0 else rb) * si))
                W.append(poids)
                S.append(sombre[0] if si > 0 else sombre[1])
        for i in range(len(sections) - 1):
            for k in range(n):
                a0, a1 = base + i * n + k, base + i * n + (k + 1) % n
                F.append((a0, a1, a1 + n, a0 + n))
        for i in (0, len(sections) - 1):  # bouchons en éventail
            V.append(centres[i]); W.append(sections[i][4]); S.append(max(sections[i][5]))
            for k in range(n):
                F.append((base + i * n + k, base + i * n + (k + 1) % n, len(V) - 1))

    # tronc : bassin étroit, taille creusée, cage large et haute (la bosse), cou court
    tube([sec("tronc", 0, -.42, .37, .04, .04, .04, {"bassin": 1}),
          sec("tronc", 0, -.32, .39, .12, .10, .09, {"bassin": 1}),
          sec("tronc", 0, -.15, .50, .085, .09, .075, {"bassin": .5, "dos": .5}),
          sec("tronc", 0, -.02, .56, .14, .14, .13, {"dos": 1}),
          sec("tronc", 0, .10, .58, .17, .21, .17, {"dos": .5, "torse": .5}),
          sec("tronc", 0, .22, .53, .15, .19, .13, {"torse": 1}),
          sec("tronc", 0, .30, .47, .075, .09, .07, {"torse": .5, "cou": .5}),
          sec("tete", 0, .39, .41, .055, .06, .055, {"cou": .5, "tete": .5})], 10)
    # crâne en coin, dessous sombre (la gueule)
    tube([sec("tete", 0, .35, .44, .075, .075, .05, {"tete": 1}),
          sec("tete", 0, .43, .395, .095, .08, .045, {"tete": 1}, 0, .8),
          sec("tete", 0, .52, .335, .055, .04, .02, {"tete": 1}, 0, 1),
          sec("tete", 0, .555, .31, .025, .015, .01, {"tete": 1}, .2, 1)], 6)
    # mâchoire qui pend, dessus sombre
    tube([sec("tete", 0, .40, .36, .065, .012, .025, {"machoire": 1}, 1, 0),
          sec("tete", 0, .46, .29, .06, .012, .025, {"machoire": 1}, 1, 0),
          sec("tete", 0, .51, .225, .035, .01, .015, {"machoire": 1}, 1, .3)], 6)
    if not c["blindee"]:  # goule : une échine en dents de scie (la blindée a ses plaques à la place)
        for a, h, os_ in ((-.21, .55, "bassin"), (-.085, .65, "dos"), (.04, .745, "dos"), (.16, .76, "torse")):
            tube([sec("tronc", 0, a, h - .02, .018, .032, .032, {os_: 1}), sec("tronc", 0, a - .025, h + .045, .003, .004, .004, {os_: 1})], 4)
    for s, sx in (("_g", 1), ("_d", -1)):
        bh, bb, cu, ja = "bras_haut" + s, "bras_bas" + s, "cuisse" + s, "jambe" + s
        # bras trop long : épaule saillante, coude en arrière, main large à plat
        tube([sec("epaule", sx * .15, .24, .60, .06, .07, .07, {"torse": .5, bh: .5}),
              sec("membre", sx * .235, .21, .42, .04, .045, .045, {bh: 1}),
              sec("membre", sx * .275, .19, .28, .035, .04, .04, {bh: .5, bb: .5}),
              sec("membre", sx * .26, .28, .16, .03, .035, .035, {bb: 1}),
              sec("membre", sx * .245, .365, .05, .03, .028, .028, {bb: 1}, .6, .6),
              sec("membre", sx * .25, .43, .022, .065, .02, .02, {bb: 1}, .8, .8),
              sec("membre", sx * .255, .50, .012, .07, .01, .01, {bb: 1}, .9, .9)], 6)
        # jambe repliée : genou en avant et en dehors, pied à plat
        tube([sec("epaule", sx * .12, -.29, .40, .075, .08, .08, {"bassin": .5, cu: .5}),
              sec("membre", sx * .19, -.19, .32, .05, .055, .055, {cu: 1}),
              sec("membre", sx * .235, -.10, .25, .04, .042, .042, {cu: .5, ja: .5}),
              sec("membre", sx * .22, -.22, .15, .03, .035, .035, {ja: 1}),
              sec("membre", sx * .205, -.34, .055, .028, .03, .03, {ja: 1}, .6, .6),
              sec("membre", sx * .21, -.26, .022, .05, .02, .02, {ja: 1}, .8, .8),
              sec("membre", sx * .215, -.18, .012, .055, .01, .01, {ja: 1}, .9, .9)], 6)
    n_faces_peau = len(F)

    # ------------------------------------------------------------------ 3. plaques de la blindée : tôles pliées
    # Fondues dans le même maillage, chaque plaque pesée à 100 % sur un seul os (elle reste rigide), matériau « plaque » :
    # deux appels de dessin par blindée, au lieu d'un par plaque si elles étaient des objets attachés aux os.
    def plaque(os_, centre, normale, plat, l_pli, l_plat, pli, teinte, m=2):
        # tôle cintrée : 2m + 1 nervures sur un arc de cercle d'angle ±pli, de corde l_pli, large de l_plat ; bords irréguliers
        normale = normale.normalized()
        plat = (plat - normale * plat.dot(normale)).normalized()
        travers, ep, base, n = plat.cross(normale), 0.022 * E, len(V), 2 * (2 * m + 1)
        rayon = l_pli / 2 * E / math.sin(pli)
        haut = [centre + travers * (rayon * math.sin(pli * i / m)) - normale * (rayon * (1 - math.cos(pli * i / m)))
                + plat * (j * l_plat / 2 * E * rnd.uniform(.7, 1.15)) for i in range(-m, m + 1) for j in (-1, 1)]
        r, ch = hexa(ROUILLE), hexa(CHARBON)
        for i, q in enumerate(haut + [q - normale * ep for q in haut]):
            k = min(1.0, max(0.0, teinte + rnd.uniform(-.25, .25)))  # rouille à charbon, variée par plaque et par coin
            TOLE[len(V)] = [(a + (b - a) * k) * (1.0 if i < n else 0.55) for a, b in zip(r, ch)]  # l'envers plus sombre
            V.append(q); W.append({os_: 1}); S.append(0)
        tour = list(range(0, n, 2)) + list(range(n - 1, 0, -2))
        for f in [(i, i + 1, i + 3, i + 2) for i in range(0, n - 2, 2)] + [(i + n, i + 2 + n, i + 3 + n, i + 1 + n) for i in range(0, n - 2, 2)] + \
                 [(tour[k], tour[(k + 1) % n], tour[(k + 1) % n] + n, tour[k] + n) for k in range(n)]:
            F.append(tuple(base + i for i in f))

    if c["blindee"]:  # une carapace de trois tôles sur le dos, une visière, deux épaulières, deux brassards
        plaque("bassin", p(0, -.26, .525), d(0, -.45, 1), d(0, 1, .45), .30, .21, 1.0, .7)
        plaque("dos", p(0, -.05, .715), d(0, -.4, 1), d(0, 1, .4), .42, .24, 1.15, .25)
        plaque("torse", p(0, .13, .805), d(0, .15, 1), d(0, 1, -.15), .46, .25, 1.25, .5)
        plaque("tete", p(0, .44, .49, True), d(0, .55, .85), d(0, .85, -.55), .23, .19, 1.2, .35)
        for s, sx in (("_g", 1), ("_d", -1)):
            plaque("bras_haut" + s, p(sx * .25, .25, .66), d(sx * .8, .1, .6), d(0, 1, -.2), .27, .27, 1.0, .15 if sx > 0 else .6)
            plaque("bras_bas" + s, p(sx * .325, .30, .17), d(sx * .85, .45, .3), d(-.03 * sx, .18, -.25), .15, .21, 1.1, .8 if sx > 0 else .3, 1)

    for v in V:  # rien sous le sol au repos
        v.z = max(v.z, 0.004)
    me = bpy.data.meshes.new("corps")
    me.from_pydata(V, [], F)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    arbre = BVHTree.FromBMesh(bm)
    bm.to_mesh(me); bm.free()

    def materiau(n):
        m = bpy.data.materials.new(n)
        m.diffuse_color = (1, 1, 1, 1)
        if m.node_tree:
            for nd in m.node_tree.nodes:
                if nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Base Color"].default_value = (1, 1, 1, 1)
                    nd.inputs["Roughness"].default_value = 0.9
        return m

    me.materials.append(materiau("goule"))
    if c["blindee"]:
        me.materials.append(materiau("plaque"))
    for poly in me.polygons:  # peau lissée (quatre fois moins de sommets dans le fichier) ; tôles à arêtes franches, par choix
        poly.use_smooth = poly.index < n_faces_peau
        poly.material_index = 0 if poly.index < n_faces_peau else 1
    me.validate(); me.update()
    corps = bpy.data.objects.new("corps", me)
    scene.collection.objects.link(corps)

    # ------------------------------------------------------------------ 4. couleurs de sommets : peau × occlusion
    def peindre(mesh, couleurs):  # un seul attribut par maillage : c'est lui que l'export « ACTIVE » range dans COLOR_0
        attr = mesh.color_attributes.new("Couleur", "BYTE_COLOR", "CORNER")
        for boucle in mesh.loops:
            attr.data[boucle.index].color = (*lineaire(couleurs[boucle.vertex_index]), 1)

    directions = []
    while len(directions) < 40:
        v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
        if 0.1 < v.length < 1:
            directions.append(v.normalized())
    peau, sombre, portee, couleurs = hexa(c["peau"]), hexa(SOMBRE), 0.22 * E, []
    for i, v in enumerate(me.vertices):
        if i in TOLE:
            couleurs.append(TOLE[i])
            continue
        n, o, bouche, tot = v.normal, v.co + v.normal * 0.004 * E, 0, 0
        for dr in directions:  # occlusion : part des rayons arrêtés par le corps, les plaques ou le sol
            if dr.dot(n) > 0.15:
                tot += 1
                if (dr.z < 0 and o.z / -dr.z < portee) or arbre.ray_cast(o, dr, portee)[0] is not None:
                    bouche += 1
        occ = 1 - bouche / max(tot, 1)
        k = min(1.0, max(S[i], 0.7 * (1 - v.co.z / (0.11 * E)), 0.5 * -n.z))  # gueule, extrémités, dessous
        couleurs.append([(a + (b - a) * k) * (0.6 + 0.4 * occ) for a, b in zip(peau, sombre)])
    peindre(me, couleurs)

    # ------------------------------------------------------------------ 5. armature et attaches
    arm = bpy.data.armatures.new("squelette")
    ao = bpy.data.objects.new("squelette", arm)
    scene.collection.objects.link(ao)
    vl.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    for n_, tete, queue, parent in OS:
        b = arm.edit_bones.new(n_)
        b.head, b.tail = tete, queue
        if parent:
            b.parent = arm.edit_bones[parent]
    arm.edit_bones["racine"].use_deform = False
    bpy.ops.object.mode_set(mode="OBJECT")
    for n_ in [o[0] for o in OS[1:]]:
        corps.vertex_groups.new(name=n_)
    for i, poids in enumerate(W):
        for n_, w in poids.items():
            corps.vertex_groups[n_].add([i], w, "REPLACE")
    corps.parent = ao
    corps.modifiers.new("Armature", "ARMATURE").object = ao

    # ------------------------------------------------------------------ 6. poses
    # Une pose : os → (rx, ry, rz, côté, avant, haut). Angles en degrés autour des axes de la bête au repos, portés par
    # le parent : rx > 0 = le nez plonge (un membre qui pend part en arrière) ; ry > 0 = le dos verse à gauche ;
    # rz > 0 = l'avant tourne à gauche. « main » et « pied » : (côté, avant, haut, poids) ; au poids 1, le bout du membre
    # est tenu à sa place de repos décalée d'autant (le pied ne glisse pas), au poids 0 le membre suit ses angles.
    PB = ao.pose.bones
    ao.animation_data_create()
    ad = ao.animation_data
    COTES = ("bras_haut", "bras_bas", "cuisse", "jambe")
    MEMBRES = [(h + s, b + s, cle + s) for s in ("_g", "_d") for h, b, cle in (("bras_haut", "bras_bas", "main"), ("cuisse", "jambe", "pied"))]
    BOUT = {b: arm.bones[b].tail_local.copy() for _, b, _ in MEMBRES}
    POLE = {}
    for h, b, _ in MEMBRES:  # le coude et le genou plient du côté où ils plient au repos
        v = (arm.bones[b].tail_local - arm.bones[h].head_local).normalized()
        w = arm.bones[h].tail_local - arm.bones[h].head_local
        POLE[h] = (w - v * w.dot(v)).normalized()

    def P(**kw):
        pose = {}
        for n_, v in kw.items():
            if n_ in ("main", "pied"):
                pose[n_ + "_g"], pose[n_ + "_d"] = tuple(v), (-v[0], v[1], v[2], v[3])
            elif n_ in COTES:
                v = tuple(v) + (0,) * (6 - len(v))
                pose[n_ + "_g"], pose[n_ + "_d"] = v, (v[0], -v[1], -v[2], -v[3], v[4], v[5])
            else:
                pose[n_] = tuple(v) + (0,) * (6 - len(v))
        return pose

    def mel(a, b, k):  # entre deux poses
        r = {}
        for n_ in set(a) | set(b):
            z = (0,) * (4 if n_[:4] in ("main", "pied") else 6)
            r[n_] = tuple(x + (y - x) * k for x, y in zip(a.get(n_, z), b.get(n_, z)))
        return r

    def orienter(pb, direction):
        m = pb.matrix.copy()
        r = m.to_3x3()
        pb.matrix = Matrix.LocRotScale(m.translation, r.col[1].rotation_difference(direction).to_matrix() @ r, None)
        vl.update()

    def poser(pose):
        for pb in PB:
            v = pose.get(pb.name, (0,) * 6)
            r = pb.bone.matrix_local.to_3x3()
            q = Euler([math.radians(x) for x in v[:3]], "XYZ").to_matrix()
            pb.rotation_quaternion = (r.inverted() @ q @ r).to_quaternion()
            pb.location = r.inverted() @ (Vector((v[3], -v[4], v[5])) * E)
            pb.scale = (1, 1, 1)
        for h, b, cle in MEMBRES:
            dx, da, dh, poids = pose.get(cle, (0, 0, 0, 0))
            if poids <= 0:
                continue
            vl.update()
            a_, b_ = PB[h], PB[b]
            but = b_.tail.lerp(BOUT[b] + Vector((dx, -da, dh)) * E, poids)
            l1, l2, ep_ = a_.bone.length, b_.bone.length, a_.head.copy()
            v = but - ep_
            dist = min(max(v.length, abs(l1 - l2) * 1.02), (l1 + l2) * 0.995)
            v.normalize()
            x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
            pole = (POLE[h] - v * POLE[h].dot(v)).normalized()
            coude = ep_ + v * x + pole * math.sqrt(max(l1 * l1 - x * x, 0))
            orienter(a_, coude - ep_)
            orienter(b_, ep_ + v * dist - coude)
            a_.location = b_.location = (0, 0, 0)
        vl.update()

    def sommets_poses():  # sommets de la bête dans la pose du moment
        oe = corps.evaluated_get(bpy.context.evaluated_depsgraph_get())
        m = oe.to_mesh()
        pts = [oe.matrix_world @ v.co for v in m.vertices]
        oe.to_mesh_clear()
        return pts

    plus_bas = {}

    def clip(n_, images, f_pose, sol=lambda f: None):  # une clé par image et par os, dès l'image 0
        poser({})
        act = bpy.data.actions.new(n_)
        act.use_fake_user = True
        ad.action = act
        avant, bas = {}, 9.0
        for f in range(images + 1):
            pose = f_pose(f)
            poser(pose)
            z = min(q.z for q in sommets_poses())
            if sol(f) == "pose" or (sol(f) and z < 0):  # la bête tombe : on règle la hauteur du bassin pour qu'elle touche juste le sol
                b = pose.get("bassin", (0,) * 6)
                pose["bassin"] = b[:5] + (b[5] - z / E,)
                for cle in [k for k in pose if k[:4] in ("main", "pied")]:  # et les bouts de membres encore tenus montent avec
                    pose[cle] = pose[cle][:2] + (pose[cle][2] - z / E, pose[cle][3])
                poser(pose)
                z = min(q.z for q in sommets_poses())
            bas = min(bas, z)
            for pb in PB:
                q = pb.rotation_quaternion.copy()
                if pb.name in avant and q.dot(avant[pb.name]) < 0:
                    q.negate(); pb.rotation_quaternion = q
                avant[pb.name] = q
                pb.keyframe_insert("rotation_quaternion", frame=f)
            PB["bassin"].keyframe_insert("location", frame=f)
        plus_bas[n_] = round(bas, 3)
        return act

    def utiliser(act):
        ad.action = act
        if act and ad.action_slot is None:
            ad.action_slot = act.slots[0]
        if not act:
            poser({})

    # ------------------------------------------------------------------ 7. les cinq clips
    REPOS = P(main=(0, 0, 0, 1), pied=(0, 0, 0, 1))
    tau = 2 * math.pi

    def attente(f):  # 1,6 s : respire, la tête oscille, la mâchoire pend
        a = tau * f / 48
        s = math.sin(a)
        return {**REPOS, **P(bassin=(0, 0, 0, 0, 0, -.006 * (1 - s)), dos=(-2.5 * s,), torse=(1.5 * s,),
                             cou=(3 * math.sin(a + .5), 0, 7 * math.sin(a + 1)),
                             tete=(2 * math.sin(2 * a), 6 * math.sin(a + 2), 6 * math.sin(a + 1.6)),
                             machoire=(6 + 5 * math.sin(2 * a + 1),))}

    def pas(ph, appui, course, levee):  # (avance, hauteur) d'un bout de membre ; au sol il recule à vitesse constante
        if ph < appui:
            return course * (.5 - ph / appui), 0.0
        s = (ph - appui) / (1 - appui)
        return -course / 2 * math.cos(math.pi * s), levee * math.sin(math.pi * s)

    N = c["cycle"]
    parcours = c["vitesse"] * (N / IPS) / E  # chemin fait en un cycle à la vitesse visée, à la taille de la goule

    def bonds(f):  # goule : les deux mains se posent, puis les deux pieds ; un quart du cycle au sol chacun
        ph = (f / N) % 1
        am, hm = pas(ph, .25, parcours * .25, .11)
        ap, hp = pas((ph + 5 / 9) % 1, .25, parcours * .25, .09)  # pieds posés à l'image 4
        r = math.cos(tau * (ph - .375))  # +1 : ramassée en l'air, mains en arrière et pieds en avant ; -1 : détendue
        tangage = 4 * math.cos(tau * (ph - .125))
        return P(bassin=(tangage, 0, 0, 0, 0, .03 * (1 - math.cos(2 * tau * (ph - .125))) / 2 - .01),
                 dos=(9 * r,), torse=(5 * r,), cou=(-(tangage + 14 * r) * .5,), tete=(-(tangage + 14 * r) * .5,),
                 machoire=(8 + 6 * r,), main=(0, am - .04, hm + .015, 1), pied=(0, ap + .02, hp + .015, 1))

    def trot(f):  # blindée : diagonales ensemble, la moitié du cycle au sol ; les épaules roulent, le corps tangue
        ph = (f / N) % 1
        a1, h1 = pas(ph, .5, parcours * .5, .07)
        a2, h2 = pas((ph + .5) % 1, .5, parcours * .5, .07)
        s, co, c2 = math.sin(tau * ph), math.cos(tau * ph), math.cos(2 * tau * ph)
        return {**P(bassin=(2 * c2, -3 * s, 3 * co, .015 * s, 0, -.02 * (1 - c2) / 2),
                    dos=(0, 4 * s, -4 * co), torse=(0, 5 * s, -5 * co), cou=(0, -3 * s, 3 * co), tete=(3 * c2, -3 * s, 3 * co),
                    machoire=(6 + 4 * c2,)),
                "main_g": (0, a1 - .04, h1 + .015, 1), "pied_d": (0, a1 + .02, h1 + .015, 1),
                "main_d": (0, a2 - .04, h2 + .015, 1), "pied_g": (0, a2 + .02, h2 + .015, 1)}

    # cabrée : torse et tête montent, bras levés et écartés au-dessus de la tête, pieds tenus au sol
    CABREE = P(bassin=(-30, 0, 0, 0, -.04, -.05), dos=(-14,), torse=(-10,), cou=(26,), tete=(22,), machoire=(20,),
               bras_haut=(-95, 0, 40), bras_bas=(15,), pied=(0, 0, 0, 1))
    # le coup : torse plongé, mains abattues en avant, gueule ouverte
    COUP = P(bassin=(6, 0, 0, 0, .05, -.03), dos=(7,), torse=(6,), cou=(-8,), tete=(-10,), machoire=(40,),
             main=(0, .09, .015, 1), pied=(0, 0, 0, 1))

    def signal(f):  # 0,4 s : du repos à la pose cabrée
        return mel(REPOS, CABREE, doux(f / 10))

    def frappe(f):  # 0,3 s : de la pose cabrée au coup (3 images), puis retour au repos
        if f <= 3:
            return mel(CABREE, COUP, (f / 3) ** 1.5)
        return mel(COUP, REPOS, doux((f - 4) / 5))

    # fauchée (elle décolle et part de travers), puis étalée sur le flanc gauche
    FAUCHEE = P(bassin=(-14, 25, 12, .05, -.06, .07), dos=(-8, 8, 8), torse=(-6, 6, 6), cou=(-18, 0, 10), tete=(-14, 0, 14),
                machoire=(34,), bras_haut=(-35, 0, 25), bras_bas=(10,), cuisse=(18, 0, 10), jambe=(-12,))
    ETALEE = P(bassin=(4, 86, 8, .0, -.03, -.22), dos=(6, 0, -3), torse=(4, 0, -3), cou=(8, 0, 10), tete=(6, 0, 6),
               machoire=(30,), bras_haut=(-18, 26, 0), bras_bas=(22,), cuisse=(14, 26, 0), jambe=(-24,))

    def mort(f):  # 0,8 s : fauchée, tombe sur le flanc, un petit rebond, reste étalée
        if f <= 5:
            return mel(REPOS, FAUCHEE, doux(f / 5))
        if f <= 14:
            return mel(FAUCHEE, ETALEE, ((f - 5) / 9) ** 1.6)
        k = math.sin(math.pi * (f - 14) / 6) * .5 if f < 20 else 0  # rebond
        e = dict(ETALEE)
        b = e["bassin"]
        e["bassin"] = (b[0], b[1] - 7 * k, b[2], b[3], b[4], b[5] + .02 * k)
        return e

    actions = {"attente": clip("attente", 48, attente), "marche": clip("marche", N, trot if c["blindee"] else bonds),
               "signal": clip("signal", 12, signal), "frappe": clip("frappe", 9, frappe),
               "mort": clip("mort", 24, mort, lambda f: "pose" if f >= 14 else "dessus")}

    # vitesse de référence de la marche : recul d'un bout de membre pendant qu'il est au sol ÷ durée de cet appui
    utiliser(actions["marche"])
    vitesses = []
    for _, b, _ in MEMBRES:
        pts = []
        for f in range(N):
            scene.frame_set(f)
            pts.append(PB[b].tail.copy())
        bas = min(q.z for q in pts)
        sol = [q.z < bas + 0.005 * E for q in pts]
        debut = next(i for i in range(N) if sol[i] and not sol[i - 1])  # première image de l'appui (la boucle est cyclique)
        n_sol = 1
        while sol[(debut + n_sol) % N]:
            n_sol += 1
        vitesses.append((pts[(debut + n_sol - 1) % N].y - pts[debut].y) / ((n_sol - 1) / IPS))
    ao["vitesse_marche"] = round(sum(vitesses) / len(vitesses), 3)  # sur l'objet armature : arrive dans userData du nœud « squelette »
    assert abs(ao["vitesse_marche"] / c["vitesse"] - 1) <= 0.15, ("vitesse de marche hors cible", vitesses)

    utiliser(None)
    scene.frame_set(0)
    pts = sommets_poses()
    bb = [(min(q[i] for q in pts), max(q[i] for q in pts)) for i in range(3)]
    dims = [round(b - a, 3) for a, b in bb]

    # ------------------------------------------------------------------ 8. planches de contrôle (option --planches)
    def planches():
        os.makedirs(PLANCHES, exist_ok=True)
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.render.resolution_x, scene.render.resolution_y = 480, 400
        scene.render.image_settings.file_format = "PNG"
        scene.view_settings.view_transform = "Standard"
        scene.display.shading.light, scene.display.shading.color_type = "STUDIO", "VERTEX"
        scene.world = bpy.data.worlds.new("fond")
        scene.world.color = lineaire(hexa(FOND))
        sol = bpy.data.meshes.new("sol")  # dalle sous z = 0 : ce qui passe sous le sol disparaît dedans
        k = 4 * E
        sol.from_pydata([(x, y, z) for x in (-k, k) for y in (-k, k) for z in (-k, 0)], [],
                        [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)])
        peindre(sol, [[.23, .29, .27]] * 8)
        scene.collection.objects.link(bpy.data.objects.new("sol", sol))
        cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
        scene.collection.objects.link(cam)
        scene.camera = cam
        cam.data.type, cam.data.ortho_scale, cam.data.clip_end = "ORTHO", 2.0 * E, 100
        VUES = {"profil": Vector((-6, 0, 0)), "face": Vector((0, -6, 0)), "trois_quarts": Vector((-3.4, -4.4, 2.6)), "dessus": Vector((-1.5, -2, 6))}

        def planche(fichier, tuiles, colonnes, cadre=1.5, centre=.45):
            images = []
            for i, (act, f, vue) in enumerate(tuiles):
                utiliser(act)
                scene.frame_set(f)
                cam.data.ortho_scale = cadre * E
                cible = Vector((0, 0, centre * E))
                cam.location = cible + VUES[vue] * E
                cam.rotation_euler = (cible - cam.location).to_track_quat("-Z", "Y").to_euler()
                scene.render.filepath = os.path.join(PLANCHES, f"_tuile{i}.png")
                bpy.ops.render.render(write_still=True)
                im = bpy.data.images.load(scene.render.filepath)
                w, h = im.size
                a = np.empty(w * h * 4, np.float32)
                im.pixels.foreach_get(a)
                a = a.reshape(h, w, 4)
                a[:, :3, :3] = 0.6  # filet clair entre deux tuiles
                images.append(a)
                bpy.data.images.remove(im)
                os.remove(scene.render.filepath)
            while len(images) % colonnes:
                images.append(np.zeros_like(images[0]))
            rangs = [np.concatenate(images[i:i + colonnes], axis=1) for i in range(0, len(images), colonnes)]
            tout = np.concatenate(rangs[::-1], axis=0)  # les pixels de Blender se lisent de bas en haut
            out = bpy.data.images.new("planche", tout.shape[1], tout.shape[0])
            out.pixels.foreach_set(tout.ravel())
            out.filepath_raw, out.file_format = os.path.join(PLANCHES, fichier), "PNG"
            out.save()
            bpy.data.images.remove(out)

        A = actions
        planche(f"{nom}-repos.png", [(None, 0, "trois_quarts"), (None, 0, "profil"), (None, 0, "face")], 3, 1.25, .4)
        planche(f"{nom}-attente.png", [(A["attente"], f, "profil") for f in (0, 12, 24, 36)], 4)
        planche(f"{nom}-marche.png", [(A["marche"], round(N * i / 6), v) for v in ("profil", "trois_quarts") for i in range(6)], 6)
        planche(f"{nom}-signal.png", [(A["signal"], f, v) for v in ("profil", "face") for f in (0, 4, 8, 12)], 4, 2.0, .62)
        planche(f"{nom}-frappe.png", [(A["frappe"], f, v) for v in ("profil", "trois_quarts") for f in (0, 2, 3, 5, 9)], 5, 2.0, .62)
        planche(f"{nom}-mort.png", [(A["mort"], f, "profil") for f in (0, 5, 10, 14, 24)] + [(A["mort"], 24, v) for v in ("face", "trois_quarts", "dessus")], 4)

    # ------------------------------------------------------------------ 9. export, planches, relecture du fichier
    os.makedirs(SORTIE, exist_ok=True)
    chemin = os.path.join(SORTIE, nom + ".glb")
    utiliser(actions["attente"])
    bpy.ops.export_scene.gltf(filepath=chemin, export_format="GLB", export_yup=True, export_extras=True,
                              export_animations=True, export_animation_mode="ACTIONS", export_anim_slide_to_zero=True,
                              export_vertex_color="ACTIVE", export_texcoords=False)
    if PLANCHES:
        planches()  # avant les contrôles : on veut voir la bête même quand un contrôle échoue
    data = open(chemin, "rb").read()
    n_json = struct.unpack_from("<I", data, 12)[0]
    g, binaire = json.loads(data[20:20 + n_json]), data[20 + n_json + 8:]
    acc = g["accessors"]
    prims = [pr for m in g["meshes"] for pr in m["primitives"]]
    tris = sum(acc[pr["indices"]]["count"] // 3 for pr in prims)
    clips = {a["name"]: (min(acc[s["input"]]["min"][0] for s in a["samplers"]), max(acc[s["input"]]["max"][0] for s in a["samplers"]))
             for a in g["animations"]}
    print(f"RESULTAT {nom} : {tris} triangles, {len(OS)} os, {len(data)} octets, {len(prims)} primitives, "
          f"largeur {dims[0]} longueur {dims[1]} hauteur {round(bb[2][1], 3)} m "
          f"(avant {round(-bb[1][0], 3)}, arrière {round(bb[1][1], 3)}), vitesse_marche {ao['vitesse_marche']} m/s {[round(v, 2) for v in vitesses]}, "
          f"clips {({k: round(v[1], 3) for k, v in clips.items()})}, point le plus bas par clip {plus_bas}")
    assert len(g["skins"]) == 1 and len(g["skins"][0]["joints"]) == len(OS), "squelette"
    for n_, images in {**DUREES, "marche": N}.items():
        assert n_ in clips and clips[n_][0] == 0 and abs(clips[n_][1] - images / IPS) <= 0.04, ("clip", n_, clips.get(n_))
    assert len(clips) == 5, clips
    for pr in prims:  # COLOR_0 présent et peint (pas tout blanc)
        a = acc[pr["attributes"]["COLOR_0"]]
        vue = g["bufferViews"][a["bufferView"]]
        vals = np.frombuffer(binaire, np.uint16 if a["componentType"] == 5123 else np.uint8, a["count"] * 4, vue.get("byteOffset", 0))
        assert vals.reshape(-1, 4)[:, :3].mean() < 0.6 * vals.max(), "COLOR_0 blanc"
    assert any(n.get("extras", {}).get("vitesse_marche") for n in g["nodes"]), "extras.vitesse_marche"
    assert c["tris"][0] <= tris <= c["tris"][1], ("triangles", tris)
    assert len(data) <= 200_000, ("poids", len(data))
    assert c["hauteur"][0] <= bb[2][1] <= c["hauteur"][1] and dims[0] <= c["largeur"] and dims[1] <= c["longueur"], ("cotes", dims, bb)
    assert bb[2][0] >= -0.001 and min(plus_bas.values()) >= -0.03 * E and plus_bas["mort"] >= -0.02, ("sous le sol", plus_bas)


echecs = []
for nom_bete, reglages in BETES.items():
    try:
        fabriquer(nom_bete, reglages)
    except AssertionError as e:  # on fabrique quand même l'autre bête, puis on s'arrête en erreur
        echecs.append((nom_bete, e.args))
if echecs:
    raise SystemExit(f"CONTROLE EN ECHEC : {echecs}")
