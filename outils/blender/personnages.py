# Les personnages dessinés de l'interface : le sonneur, les gens de l'autre rive, les goules, et pour le village flottant le tireur au chapeau, les noyées et le crabe. Mêmes corps et mêmes vêtements que ceux du jeu
# (goules.py : générateur libre MPFB 2, corps MakeHuman en CC0), coiffés, habillés, un gong à la main, puis posés et éclairés.
# Aucune image reprise. Écrit trois images par personnage (lumière, couleurs à plat, relief), que tirage.py change en affiche, gravure ou photo.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/personnages.py -- <dossier> [--seul nom] [--haut 1500]
#
# Repères et sens des rotations : ceux de goules.py (avant vers -y, gauche du personnage vers +x).
import bmesh, bpy, math, os, sys
from mathutils import Euler, Matrix, Vector, noise

ICI = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index("--") + 1:]
DOSSIER = os.path.abspath(ARGS[0])
option = lambda nom, defaut: ARGS[ARGS.index(nom) + 1] if nom in ARGS else defaut
SEUL, HAUT = option("--seul", None), int(option("--haut", 1500))
os.makedirs(DOSSIER, exist_ok=True)

sys.path[:0] = [os.path.join(ICI, "decor"), os.path.join(ICI, "style")]  # le fusil et le crabe viennent du décor

# goules.py fabrique ses goules dès qu'on l'ouvre : on n'en prend que les fonctions, jusqu'à cette ligne.
source = open(os.path.join(ICI, "goules.py"), encoding="utf-8").read().split("\nassert SEULE is None")[0].replace('"cupsize": .5, "firmness": .5', '"cupsize": 0, "firmness": 0')
g = {"__file__": os.path.join(ICI, "goules.py"), "__name__": "goules"}
argv, sys.argv = sys.argv, sys.argv[:1]
exec(compile(source, "goules.py", "exec"), g)
sys.argv = argv


class Habille(Exception):
    pass


def arreter(*_):
    raise Habille


# Ici le corps garde toute sa finesse, et s'arrête avant l'habillage du jeu (matières, creux cuits, export).
g["alleger"] = lambda *_: None
g["deplier"] = arreter

HOMME = dict(gender=1.0, age=.5, muscle=.55, weight=.42, proportions=.6, height=.5)
FEMME = dict(gender=0.0, age=.5, muscle=.45, weight=.42, proportions=.6, height=.5)
VIEILLE = dict(gender=0.0, age=.95, muscle=.35, weight=.4, proportions=.4, height=.4)
VIEUX = dict(gender=1.0, age=.92, muscle=.4, weight=.35, proportions=.4, height=.45)
VIF = dict(plaques=0, tablier=False, chiffon=None, plis=.8, pied=.72)
FRAPPE_LE_GONG = dict(bassin=(0, 0, -6), ventre=(-4, 0, 6), poitrine=(-4, 0, 14), cou=(2, 0, -4), tete=(6, 0, -8), epaule_g=(0, -12, 0), bras_g=(-30, -74, 0), avantbras_g=(-20, -42, 0),
                      epaule_d=(0, 8, 0), bras_d=(-46, 24, 0), avantbras_d=(-86, -20, 0), cuisse_g=(-16, 0, 0), jambe_g=(10, 0, 0), cuisse_d=(14, 0, 0), jambe_d=(8, 0, 0))
FUSIL_A_L_EPAULE = dict(bassin=(0, 0, 6), poitrine=(-3, 0, -8), cou=(0, 0, 4), tete=(2, 0, 6), epaule_d=(0, 6, 0), bras_d=(-22, 20, 0), avantbras_d=(-92, 6, 0), bras_g=(6, -8, 0), avantbras_g=(-26, 0, 0),
                        cuisse_g=(-12, 0, 0), jambe_g=(8, 0, 0), cuisse_d=(8, 0, 0), jambe_d=(6, 0, 0))
SORT_DE_L_EAU = dict(bassin=(14, 0, 0), ventre=(12, 0, -6), poitrine=(8, 0, -8), tete=(-30, -8, 0), machoire=(26, 0, 0), bras_g=(-104, 8, 0), avantbras_g=(-30, 0, 0), bras_d=(-62, 20, 0), avantbras_d=(-20, 0, 0))
REPOS = dict(bras=(4, 9, 0), avantbras=(-14, 0, 0))
TIRE = dict(bassin=(8, 0, 0), ventre=(8, 0, 0), poitrine=(8, 0, -8), cou=(-10, 0, 0), tete=(-22, 0, 0), bras_g=(-120, 10, 0), avantbras_g=(-20, 0, 0), bras_d=(-86, -10, 0), avantbras_d=(-42, 0, 0),
            cuisse_g=(-34, 0, 0), jambe_g=(36, 0, 0), cuisse_d=(18, 0, 0), jambe_d=(6, 0, 0))
GRIFFE = dict(bassin=(10, 0, 0), ventre=(12, 0, 6), poitrine=(14, 0, 10), cou=(6, 0, 0), tete=(-26, 8, 0), machoire=(30, 0, 0), bras_d=(-128, 14, 0), avantbras_d=(-36, 0, 0), bras_g=(-52, 16, 0), avantbras_g=(-48, 0, 0),
              cuisse_g=(-34, 0, 0), jambe_g=(30, 0, 0), cuisse_d=(20, 0, 0), jambe_d=(22, 0, 0))
RAMPE = dict(bassin=(24, 0, 0), ventre=(16, 0, 0), poitrine=(14, 0, 0), tete=(-44, -8, 0), machoire=(24, 0, 0), bras=(-88, 18, 0), avantbras=(-24, 0, 0), cuisse_g=(-44, 0, 0), jambe_g=(38, 0, 0), cuisse_d=(4, 0, 0), jambe_d=(24, 0, 0))
TRAINE = dict(bassin=(6, 0, 0), ventre=(12, 0, 0), poitrine=(16, 0, 4), cou=(10, 0, 0), tete=(-12, 12, 0), machoire=(12, 0, 0), bras_g=(-10, 8, 0), avantbras_g=(-18, 0, 0), bras_d=(-24, 12, 0), avantbras_d=(-34, 0, 0),
              cuisse_g=(-22, 0, 0), jambe_g=(14, 0, 0), cuisse_d=(16, 0, 0), jambe_d=(20, 0, 0))

base, brute = g["GOULES"]["base"], g["GOULES"]["brute"]
# vue : d'où regarde l'appareil, en degrés autour du personnage (0 : de face, positif : depuis sa gauche), sa hauteur ; cadre : hauteur montrée, centre, en mètres.
PERSONNAGES = {
    "sonneur": dict(corps=dict(VIF, genere=HOMME, taille=1.74, cheveux_=1, gong=True, sangle=True), pose=FRAPPE_LE_GONG, vue=(16, -12), cadre=(2.3, 1.12), large=.86),
    "sonneur-dos": dict(corps=dict(VIF, genere=HOMME, taille=1.74, cheveux_=1, gong=True, sangle=True), pose=dict(REPOS, avantbras_g=(-20, 0, 0)), vue=(168, 4), cadre=(2.05, .95), large=.7),
    "portrait-sonneur": dict(corps=dict(VIF, genere=HOMME, taille=1.74, cheveux_=1, sangle=True), pose=dict(REPOS, tete=(0, 0, 6)), vue=(-14, 2), cadre=(.5, 1.57), large=.8),
    "portrait-femme": dict(corps=dict(VIF, genere=FEMME, taille=1.62, cheveux_=2), pose=dict(REPOS, tete=(2, 0, -4)), vue=(12, 2), cadre=(.48, 1.46), large=.8),
    "portrait-vieille": dict(corps=dict(VIF, genere=VIEILLE, taille=1.54, cheveux_=2), pose=dict(REPOS, tete=(4, 0, 6)), vue=(-10, 2), cadre=(.47, 1.39), large=.8),
    "portrait-vieux": dict(corps=dict(VIF, genere=VIEUX, taille=1.64, cheveux_=1), pose=dict(REPOS, tete=(0, 0, -8)), vue=(10, -4), cadre=(.56, 1.5), large=.8),
    "haleuse": dict(corps=dict(VIF, genere=FEMME, taille=1.62, cheveux_=2, corde=True), pose=TIRE, vue=(-72, 0), cadre=(2.2, 1.02), large=.95),
    "goule-griffe": dict(corps=dict(base), pose=GRIFFE, vue=(-24, -8), cadre=(2.3, 1.08), large=.95),
    "goule-bras": dict(corps=dict(base), pose=RAMPE, vue=(20, 6), cadre=(1.9, .86), large=1.0),
    "goule-traine": dict(corps=dict(base), pose=TRAINE, vue=(-38, 0), cadre=(1.95, .88), large=.8),
    "goule-portrait": dict(corps=dict(base), pose=dict(REPOS, tete=(-4, 6, 0), machoire=(16, 0, 0)), vue=(-16, 2), cadre=(.5, 1.47), large=.8),
    "brute": dict(corps=dict(brute), pose=dict(TRAINE, bras_d=(-40, 24, 0)), vue=(26, -10), cadre=(2.5, 1.16), large=.95),
    # la planche du village flottant
    "tireur": dict(corps=dict(VIF, genere=HOMME, taille=1.7, cheveux_=1, sangle=True, paille=True, fusil=True), pose=FUSIL_A_L_EPAULE, vue=(-12, -12), cadre=(2.6, 1.25), large=.86),
    "noyee-tend": dict(corps=dict(base, noyee=True), pose=SORT_DE_L_EAU, vue=(-22, -6), cadre=(2.1, 1.02), large=1.0),
    "noyee-griffe": dict(corps=dict(base, noyee=True), pose=GRIFFE, vue=(26, -6), cadre=(2.3, 1.08), large=.95),
    "crabe": dict(crabe=True, vue=(-24, 2), cadre=(5.6, 2.1), large=1.9),
}
# Les couleurs à plat : une valeur par matière, que tirage.py reconnaît et remplace par les encres de chaque tirage.
CODES = dict(peau=(1, 0, 0), chemise=(0, 1, 0), pantalon=(0, 0, 1), tablier=(1, 1, 0), ceinture=(1, 1, 0), oeil=(1, 1, 1), dents=(1, 1, 1), chiffon=(1, 0, 1), cheveux=(0, 0, 0), laiton=(1, .5, 0), bois=(0, .5, 1), trait=(.5, 0, 0))


def lier(objet, ao, os_):
    """Accroche un objet, dessiné autour du corps au repos, à un os."""
    objet.vertex_groups.new(name=os_).add(range(len(objet.data.vertices)), 1.0, "REPLACE")
    objet.modifiers.new("squelette", "ARMATURE").object = ao


def objet(nom, bm, piece):
    me = bpy.data.meshes.new(nom)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    o["piece"] = piece
    return o


def tour(profil, n=48):  # un solide tourné autour de z : profil = [(rayon, hauteur)]
    bm = bmesh.new()
    rangs = [[bm.verts.new((r * math.cos(g["TAU"] * i / n), r * math.sin(g["TAU"] * i / n), z)) for i in range(n)] for r, z in profil]
    for a, b in zip(rangs, rangs[1:]):
        for i in range(n):
            bm.faces.new((a[i - 1], a[i], b[i], b[i - 1]))
    return bm


def tuyau(points, r, n=8):
    bm, rangs = bmesh.new(), []
    for i, p in enumerate(points):
        d = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        q = d.to_track_quat("Z", "Y")
        rangs.append([bm.verts.new(p + q @ Vector((r * math.cos(g["TAU"] * k / n), r * math.sin(g["TAU"] * k / n), 0))) for k in range(n)])
    for a, b in zip(rangs, rangs[1:]):
        for i in range(n):
            bm.faces.new((a[i - 1], a[i], b[i], b[i - 1]))
    bm.faces.new(rangs[0]), bm.faces.new(rangs[-1])
    return bm


def coiffer(corps, ao, c, yeux):
    """Les cheveux : le cuir chevelu recopié et gonflé, en mèches ; un chignon pour 2. Les sourcils : deux traits."""
    H = c["taille"] / 1.66
    oeil = (yeux["_g"] + yeux["_d"]) / 2
    tete = corps.vertex_groups["tete"].index
    bm = bmesh.new()
    bm.from_mesh(corps.data)
    dv = bm.verts.layers.deform.verify()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v[dv].get(tete, 0) < .5 or v.co.z < oeil.z - .06 * H], context="VERTS")
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True, smooth=.6)

    def chevelu(v):
        d = (v.co - oeil) / H
        bord = .006 * noise.noise(v.co * 60)
        lisiere = .062 if d.y < .035 else .062 - (d.y - .035) * 1.9 if d.y < .085 else -.033
        return d.z > lisiere + bord and not (.06 < d.y < .1 and abs(d.x) > .068 and d.z < .02)  # l'oreille dépasse

    garde = {v for v in bm.verts if chevelu(v)}
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in garde], context="VERTS")
    bm.normal_update()
    normales = {v: v.normal.copy() for v in bm.verts}
    bords = {v for v in bm.verts if v.is_boundary}
    for v, n in normales.items():
        v.co += n * H * ((.004 if v in bords else .015) + .006 * noise.noise(Vector((v.co.x * 90, v.co.y * 25, v.co.z * 25))))
    lier(objet("cheveux", bm, "cheveux"), ao, "tete")
    if c["cheveux_"] == 2:
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=.04 * H, matrix=Matrix.Translation(oeil + Vector((0, .205, .005)) * H) @ Matrix.Diagonal((1.15, .8, 1, 1)))
        lier(objet("chignon", bm, "cheveux"), ao, "tete")


def ampleur(corps, H):
    """Une veste de coton pend, elle ne moule pas : le devant et le dos de la chemise sont tendus à plat."""
    bm = bmesh.new()
    bm.from_mesh(corps.data)
    rang = list(g["PIECES"]).index("chemise")
    tissu = {v for f in bm.faces if f.material_index == rang for v in f.verts}
    torse = [v for v in tissu if .98 * H < v.co.z < 1.33 * H and abs(v.co.x) < .17 * H and not v.is_boundary]
    for _ in range(40):
        bmesh.ops.smooth_vert(bm, verts=torse, factor=.5, use_axis_x=False, use_axis_y=True, use_axis_z=False)
    bm.to_mesh(corps.data)
    bm.free()


def col(corps, ao, H):
    """Le col droit de la veste : un ruban debout autour du cou."""
    cou = corps.vertex_groups["cou"].index
    pts = [v.co for v in corps.data.vertices if any(a.group == cou and a.weight > .3 for a in v.groups)]
    bas = min(p.z for p in pts) + .035 * H
    axe = Vector((0, sum(p.y for p in pts) / len(pts), 0))
    bm, rangs = bmesh.new(), []
    for i in range(49):
        t = .09 + (g["TAU"] - .18) * i / 48  # ouvert devant
        sens = Vector((math.sin(t), -math.cos(t), 0))
        r = max(((p - axe).dot(sens) for p in pts if abs(p.z - bas - .02 * H) < .02 * H and Vector((p.x - axe.x, p.y - axe.y, 0)).normalized().dot(sens) > .9), default=.06 * H)
        dos = (1 - math.cos(t)) / 2 * .03 * H  # plus haut sur la nuque
        rangs.append([bm.verts.new(axe + sens * (r + e * H) + Vector((0, 0, bas + dos + z * H))) for e, z in ((.055, -.05), (.02, -.022), (.01, .0), (.007, .03), (.003, .03))])
    for a, b in zip(rangs, rangs[1:]):
        for k in range(4):
            bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    lier(objet("col", bm, "chemise"), ao, "poitrine")


def accessoires(corps, ao, c, yeux):
    H = c["taille"] / 1.66
    if not c["plaques"]:
        col(corps, ao, H)
    oeil = (yeux["_g"] + yeux["_d"]) / 2
    if c.get("cheveux_"):
        coiffer(corps, ao, c, yeux)
    if c.get("paille"):  # le chapeau de paille, large, un peu relevé devant
        bm = tour([(.012, .235), (.03, .228), (.09, .165), (.16, .088), (.235, .018), (.238, .008), (.225, .012), (.15, .07), (.08, .14), (.001, .2)], 72)
        bm.transform(Matrix.Translation(oeil + Vector((0, .085, .035)) * H) @ Matrix.Rotation(math.radians(-7), 4, "X"))
        lier(objet("chapeau", bm, "tablier"), ao, "tete")
    if c.get("noyee"):  # de longs cheveux trempés, en mèches collées au crâne et aux épaules
        for i in range(46):
            a = math.radians(-150 + 300 * i / 45)
            d, h = Vector((math.sin(a), math.cos(a), 0)), .30 + .16 * (i * 37 % 10) / 10
            t = oeil + Vector((0, .09, 0)) * H
            meche = tuyau([t + Vector((d.x * .03, d.y * .04, .125)) * H, t + Vector((d.x * .07, d.y * .09, .085)) * H, t + Vector((d.x * .088, d.y * .108, 0)) * H, t + Vector((d.x * .095, d.y * .11, -.12)) * H, t + Vector((d.x * .12, d.y * .12, -h)) * H], .0095, 6)
            lier(objet("meche", meche, "cheveux"), ao, "tete")
    if c.get("sangle"):  # une sangle de toile, de l'épaule droite à la hanche gauche, posée sur la chemise
        dep = bpy.context.evaluated_depsgraph_get()
        arbre = __import__("mathutils").bvhtree.BVHTree.FromObject(corps, dep)
        a, b = Vector((-.1, 0, 1.42)) * H, Vector((.15, 0, 1.0)) * H
        axe = (b - a).normalized()
        centre, n_ = (a + b) / 2, axe.cross(Vector((0, 1, 0))).normalized()
        points = []
        for i in range(65):
            t = g["TAU"] * i / 64
            sens = axe * math.cos(t) + Vector((0, 1, 0)) * math.sin(t)
            touche = arbre.ray_cast(centre + sens * .6, -sens)[0]
            points.append((touche or centre + sens * .15) + sens * .006)
        points = [sum((points[(i + k) % 64] for k in (-2, -1, 0, 1, 2)), Vector()) / 5 for i in range(65)]
        bm = bmesh.new()
        rangs = [[bm.verts.new(p + n_ * k * .021 + (p - centre).normalized() * e) for k, e in ((-1, 0), (-1, .004), (1, .004), (1, 0))] for p in points]
        for r, s in zip(rangs, rangs[1:]):
            for k in range(3):
                bm.faces.new((r[k], r[k + 1], s[k + 1], s[k]))
        o = objet("sangle", bm, "tablier")
        lier(o, ao, "poitrine")


def du_decor(modeles):
    """Des modèles du décor ou des armes, en morceaux d'une matière de tirage chacun : [(modèle, sa place)]. Leur avant, +z, regarde vers -y ici."""
    lots = {}
    for modele, place in modeles:
        for _, pts, _, mat, teinte, *_ in modele.tris:
            piece = "chiffon" if teinte == "orange" else "tablier" if teinte in ("corde", "ivoire", "papier", "porcelaine", "verre-jaune") else "bois" if mat == "bois" else "cheveux" if teinte in ("charbon", "cheveux-noirs", "herbe") else "chemise" if teinte in ("laque", "chair") else "pantalon"
            lots.setdefault(piece, []).append([place @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ Vector(p) for p in pts])
    for piece, tris in lots.items():
        bm = bmesh.new()
        for t in tris:
            bm.faces.new([bm.verts.new(p) for p in t])
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
        objet("decor-" + piece, bm, piece)


def crabe():
    """Le crabe du jeu, dressé, les deux pinces levées : mêmes morceaux et mêmes attaches que src/objets/crabe.ts."""
    from objets_lagune import OBJETS as L
    T, R = lambda *p: Matrix.Translation((p[0], -p[2], p[1])), lambda a, axe: Matrix.Rotation(a, 4, axe)
    poses = [("crabe-corps", Matrix()), ("crabe-plastron", T(0, .62, 1.62) @ Matrix.Diagonal((1, 2, 1, 1)))]
    for c in (-1, 1):
        bras = T(c * 2.1, 1.72, 2.2) @ R(-c * .5, "Z") @ R(-(1.05 if c < 0 else .75), "X")
        poses += [("crabe-pince", bras), ("crabe-doigt", bras @ T(0, .42, 1.5) @ R(-.75, "X"))]
        for k in range(4):
            cap = math.radians((-28 + 20 * k) * c) + (math.pi if c < 0 else 0)
            hanche = T(c * 2.5, 1.38, .75 - .62 * k) @ R(cap, "Z") @ R(-.55, "Y")
            poses += [("crabe-cuisse", hanche), ("crabe-tibia", hanche @ T(1.6, 0, 0) @ R(.3, "Y"))]
    du_decor([(L[n](0), m) for n, m in poses])


def poser(ao, pose):
    tout = {}
    for cle, v in pose.items():
        if cle in g["COTES"]:
            tout.setdefault(cle + "_g", v), tout.setdefault(cle + "_d", (v[0], -v[1], -v[2]))
    tout.update({k: v for k, v in pose.items() if k not in g["COTES"]})
    for pb in ao.pose.bones:
        pb.rotation_mode = "QUATERNION"
        q = ao.data.bones[pb.name].matrix_local.to_quaternion()
        pb.rotation_quaternion = q.conjugated() @ Euler([math.radians(a) for a in tout.get(pb.name, (0, 0, 0))]).to_quaternion() @ q
    bpy.context.view_layer.update()


def en_main(ao, c):
    """Ce qui se tient, posé une fois le corps en place : le gong pendu à la main gauche, la mailloche dans la droite ; ou la corde du panier."""
    os_ = ao.pose.bones
    paume = lambda cote: os_["main" + cote].head.lerp(os_["main" + cote].tail, .8)
    if c.get("gong"):
        m = paume("_g")
        o = objet("gong", tour([(.001, .012), (.045, .012), (.055, .004), (.15, .0), (.19, -.004), (.2, -.014), (.2, -.05), (.193, -.05), (.193, -.014), (.001, -.004)], 72), "laiton")
        pend = m + Vector((0, 0, -.3))
        o.data.transform(Matrix.Translation(pend) @ Euler((math.radians(82), 0, math.radians(c.get("tourne", 8)))).to_matrix().to_4x4())
        for k in (-1, 1):
            objet("corde", tuyau([m, pend + Vector((k * .07, 0, .18))], .004), "bois")
        m, av = paume("_d"), (os_["main_d"].head - os_["avantbras_d"].head).normalized()
        d = (av.cross(Vector((0, 1, 0))).normalized() * .9 + Vector((0, -.3, .4))).normalized()
        objet("manche", tuyau([m - d * .1, m + d * .24], .011), "bois")
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=.046, matrix=Matrix.Translation(m + d * .27))
        objet("mailloche", bm, "tablier")
    if c.get("fusil"):  # le fusil de précision, tenu debout devant l'épaule, la lunette au-dehors
        from armes import OBJETS as A
        m, d = paume("_d"), Vector((-.30, .10, .95)).normalized()         # du poing vers la bouche du canon
        haut = (Vector((-1, 0, 0)) - d * -d.x).normalized()
        cote = d.cross(haut)
        # Dans le repère de l'arme : le canon vers -z, le dessus vers +y ; `du_decor` a déjà tourné z vers -y et y vers z.
        place = Matrix.Translation(m) @ Matrix((cote, d, haut)).transposed().to_4x4() @ Matrix.Translation((0, .10, -.02))
        du_decor([(A["precision"](0), place)])
    if c.get("corde"):
        a, b = paume("_g"), paume("_d")
        d = (a - b).normalized()
        objet("corde", tuyau([b - Vector((0, -.12, .95)), b - Vector((0, -.05, .35)), b, a, a + d * 2.5], .011), "bois")


def matiere(nom, couleur=None, relief=False):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    sortie = n.new("ShaderNodeOutputMaterial")
    s = n.new("ShaderNodeBsdfDiffuse" if couleur is None and not relief else "ShaderNodeEmission")
    m.node_tree.links.new(s.outputs[0], sortie.inputs[0])
    if relief:
        geo, vers, mul = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeVectorTransform"), n.new("ShaderNodeVectorMath")
        vers.vector_type, vers.convert_from, vers.convert_to = "NORMAL", "WORLD", "CAMERA"
        mul.operation = "MULTIPLY_ADD"
        mul.inputs[1].default_value = mul.inputs[2].default_value = (.5, .5, .5)
        for a, b in ((geo.outputs["Normal"], vers.inputs[0]), (vers.outputs[0], mul.inputs[0]), (mul.outputs[0], s.inputs[0])):
            m.node_tree.links.new(a, b)
    else:
        s.inputs[0].default_value = (*(couleur or (.8, .8, .8)), 1)
    return m


def visage(m, yeux, H, vivant):
    """Les traits que la géométrie n'a pas, peints à plat dans le code des couleurs : sourcils, iris, lèvres. Lus à la place de repos du corps."""
    arbre = m.node_tree
    n, liens = arbre.nodes, arbre.links
    s = next(x for x in n if x.type == "EMISSION")
    repos = n.new("ShaderNodeAttribute")
    repos.attribute_name = "repos"
    couleur = None
    fond = tuple(s.inputs[0].default_value)

    def tache(centre, rayons, penche=0):
        nonlocal couleur
        d, tourne, div, long_ = (n.new("ShaderNodeVectorMath") for _ in range(4))
        d.operation, div.operation, long_.operation = "SUBTRACT", "DIVIDE", "LENGTH"
        rot = n.new("ShaderNodeVectorRotate")
        rot.rotation_type = "Y_AXIS"
        rot.inputs["Angle"].default_value = math.radians(penche)
        d.inputs[1].default_value, div.inputs[1].default_value = centre, rayons
        liens.new(repos.outputs["Vector"], d.inputs[0]), liens.new(d.outputs[0], rot.inputs["Vector"]), liens.new(rot.outputs[0], div.inputs[0]), liens.new(div.outputs[0], long_.inputs[0])
        dedans, mix = n.new("ShaderNodeMath"), n.new("ShaderNodeMix")
        dedans.operation = "LESS_THAN"
        dedans.inputs[1].default_value = 1
        mix.data_type = "RGBA"
        liens.new(long_.outputs["Value"], dedans.inputs[0]), liens.new(dedans.outputs[0], mix.inputs["Factor"])
        a, b = [x for x in mix.inputs if x.type == "RGBA"]
        a.default_value, b.default_value = fond, (*CODES["trait"], 1)
        if couleur:
            liens.new(couleur, a)
        couleur = next(x for x in mix.outputs if x.type == "RGBA")
        liens.new(couleur, s.inputs[0])

    if m.name == "chemise":  # la patte du devant et ses brandebourgs
        tache(Vector((0, -1, 1.13)) * H, Vector((.0045, 1.1, .42)) * H)
        for i in range(5):
            tache(Vector((0, -1, 1.31 - .085 * i)) * H, Vector((.05, 1.1, .0075)) * H)
        return
    for cote, k in (("_g", 1), ("_d", -1)):
        o = yeux[cote]
        if m.name == "oeil":
            tache(o + Vector((0, -.012, 0)) * H, Vector((.0062, .02, .0062)) * H)
        elif vivant:
            tache(o + Vector((k * .002, -.02, .0205)) * H, Vector((.02, .05, .0032)) * H, k * 7)


def fabriquer(nom, p):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if p.get("crabe"):
        crabe()
        plats = {k: matiere(k, v) for k, v in CODES.items()}
        for o in bpy.context.scene.objects:
            o.data.materials.append(plats[o["piece"]])
        return photographier(nom, p)
    c = {**g["DEFAUT"], **p["corps"]}
    vus = {}
    vetir = g["vetir_"] = g.get("vetir_") or g["vetir"]
    g["vetir"] = lambda corps, arm, c_, yeux, *reste: (vus.update(yeux={k[4:]: v for k, v in yeux.items()}), vetir(corps, arm, c_, yeux, *reste))
    try:
        g["generer"](nom, c)
    except Habille:
        pass
    corps, ao = bpy.data.objects["corps"], bpy.data.objects["squelette"]
    yeux, H = vus["yeux"], c["taille"] / 1.66
    if not c["plaques"]:
        ampleur(corps, H)
    repos = corps.data.attributes.new("repos", "FLOAT_VECTOR", "POINT")
    for v in corps.data.vertices:
        repos.data[v.index].vector = v.co
    accessoires(corps, ao, c, yeux)
    corps.modifiers.new("squelette", "ARMATURE").object = ao
    fin = corps.modifiers.new("finesse", "SUBSURF")
    fin.levels = fin.render_levels = 1
    poser(ao, p["pose"])
    en_main(ao, c)

    scene = bpy.context.scene
    objets = [o for o in scene.objects if o.type == "MESH"]
    plats = {k: matiere(k, v) for k, v in CODES.items()}
    visage(plats["peau"], yeux, H, not c["plaques"])
    if not c["plaques"]:
        visage(plats["oeil"], yeux, H, True)
        visage(plats["chemise"], yeux, H, True)
    pieces = list(g["PIECES"])
    rangs = [f.material_index for f in corps.data.polygons]  # vider la liste des matières remet les rangs à zéro
    corps.data.materials.clear()
    for k in pieces:
        corps.data.materials.append(plats.get(k, plats["chemise"]))  # les pièces des autres corps ne servent pas ici
    corps.data.polygons.foreach_set("material_index", rangs)
    for o in objets:
        if o != corps:
            o.data.materials.append(plats[o["piece"]])

    photographier(nom, p)


def photographier(nom, p):
    scene = bpy.context.scene
    blanc, relief = matiere("blanc"), matiere("relief", relief=True)
    # L'appareil : tourné autour du personnage, sans perspective.
    angle, haut = (math.radians(a) for a in p["vue"])
    cadre, centre = p["cadre"]
    cam = bpy.data.objects.new("appareil", bpy.data.cameras.new("appareil"))
    scene.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end = "ORTHO", cadre, 50
    sens = Vector((math.sin(angle) * math.cos(haut), -math.cos(angle) * math.cos(haut), math.sin(haut)))
    cam.location = Vector((0, 0, centre)) + sens * 8
    cam.rotation_euler = (-sens).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    # Une seule lampe franche, à gauche et en haut de l'image : c'est elle qui taille les ombres du tirage.
    soleil = bpy.data.objects.new("soleil", bpy.data.lights.new("soleil", "SUN"))
    scene.collection.objects.link(soleil)
    soleil.data.energy, soleil.data.angle = 3.4, math.radians(4)
    q = cam.rotation_euler.to_quaternion()
    soleil.rotation_euler = (q @ Vector((.62, -.62, -.5))).to_track_quat("-Z", "Y").to_euler()
    scene.world = bpy.data.worlds.new("fond")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.5, .5, .5, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .35

    r = scene.render
    r.engine, scene.cycles.device = "CYCLES", "CPU"
    r.film_transparent = True
    r.resolution_y, r.resolution_x = HAUT, round(HAUT * p["large"])
    if p["large"] > 1:
        cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_fit = "VERTICAL"
    scene.view_settings.view_transform = "Standard"
    r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
    for suffixe, impose, essais in (("lumiere", blanc, 40), ("plat", None, 8), ("relief", relief, 8)):
        bpy.context.view_layer.material_override = impose
        scene.cycles.samples = essais
        scene.cycles.use_denoising = suffixe == "lumiere"
        r.filepath = os.path.join(DOSSIER, f"{nom}-{suffixe}.png")
        bpy.ops.render.render(write_still=True)
    print(f"FAIT {nom}")


for nom_, p_ in PERSONNAGES.items():
    if SEUL is None or nom_ in SEUL.split(","):
        fabriquer(nom_, p_)
