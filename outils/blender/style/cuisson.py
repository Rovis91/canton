# La lumière cuite d'avance, commune à tout le jeu : la scène de cuisson, le jour du quartier, et l'image des creux de ce qui bouge.
# Ses réglages sont dans src/style/style.json, « lumiere ». Repère du jeu partout : x vers l'est, y en haut, z vers le sud, en mètres.
import bpy, json, math, os, time
import numpy as np
from mathutils import Vector
from reglages import ARGS, LUMIERE, NIVEAU, NOMS_TEINTES, RACINE, RANGS, TEINTES, lineaire, option

T0 = time.time()
MOYENNES = json.load(open(os.path.join(RACINE, 'src', 'style', 'images', 'moyennes.json'), encoding='utf8'))
CIEL, SOLEIL = LUMIERE['ciel'], LUMIERE['soleil']
BLENDER = np.array(((1, 0, 0), (0, 0, -1), (0, 1, 0)), np.float32)      # (x, y, z) du jeu → (x, -z, y) de Blender


def preparer(passes, vider=True):
    """Une scène prête à cuire sur la carte graphique si elle est là, sinon sur le processeur : même image au grain près."""
    scene = bpy.context.scene
    for o in list(scene.objects) if vider else []:
        bpy.data.objects.remove(o)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.seed = passes, True, 7
    scene.cycles.debug_use_compact_bvh, scene.cycles.debug_bvh_type = True, 'STATIC_BVH'     # la scène prend moins de mémoire, pour la même image
    scene.view_settings.view_transform = 'Standard'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try:
            prefs.compute_device_type = t
            prefs.refresh_devices()
            if any(a.type == t for a in prefs.devices):
                for a in prefs.devices:
                    a.use = a.type == t
                scene.cycles.device = 'GPU'
                break
        except TypeError:
            pass
    return scene


def maillage(nom, P, uv=None, coins=None):
    """Triangles → maillage Blender, par blocs (un quartier entier fait des millions de coins). coins : le rang du point de chaque coin ;
    sans lui, P donne les coins l'un après l'autre. Des coins qui partagent leurs points prennent moins de mémoire."""
    me, n = bpy.data.meshes.new(nom), len(P) if coins is None else len(coins)
    me.vertices.add(len(P)); me.loops.add(n); me.polygons.add(n // 3)
    me.vertices.foreach_set('co', (P @ BLENDER.T).astype(np.float32).ravel())
    me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32) if coins is None else coins)
    me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    if uv is not None:
        me.uv_layers.new(name='UVLumiere').data.foreach_set('uv', uv.astype(np.float32).ravel())
    me.update()
    if coins is not None:
        me.shade_flat()                                      # sinon les faces voisines s'arrondissent
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def matiere(nom, c, image):
    m = bpy.data.materials.new(nom)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[min(0.8, float(v)) for v in c], 1)
    b.inputs['Roughness'].default_value = 1.0
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = image
    m.node_tree.nodes.active = t
    return m


def eclairer(scene, creux=False):
    """Le jour du quartier : ciel couvert, soleil voilé, l'eau et le sol au loin. `creux` : un jour blanc, égal de partout, pour ce qui
    bouge ; il ne reste que l'ombre de ses propres plis, et les sondes disent la lumière du lieu."""
    fond = scene.world.node_tree.nodes['Background']
    if creux:
        fond.inputs[0].default_value, fond.inputs[1].default_value = (1, 1, 1, 1), LUMIERE['creux']['force']
        return
    fond.inputs[0].default_value, fond.inputs[1].default_value = (*CIEL['couleur'], 1), CIEL['force'] * LUMIERE['exposition']
    # Le village : de l'eau de tous côtés, et le fond clair du soleil bas renvoyé par elle. Le temple : le canal au sud, la colline des deux côtés.
    autour = [('eau', (0.05, 0.06, 0.055), (-160, 330, -160, 280, -0.55))] if NIVEAU == 'village' else [('eau', (0.03, 0.05, 0.06), (-160, 260, 192, 257.9, -0.55)), ('loin', (0.05, 0.06, 0.04), (-160, -18, 60, 214, 8)), ('loin', (0.05, 0.06, 0.04), (118, 260, 60, 214, 8))] if NIVEAU == 'temple' else [('eau', (0.03, 0.05, 0.045), (-60, 180, -100, 1.9, -0.8))] + [('loin', (0.16, 0.17, 0.14), c) for c in ((-60, 4, 2, 180, -0.3), (116, 180, 2, 180, -0.3), (4, 116, 119, 180, -0.3))]
    for sorte, c, (x0, x1, z0, z1, y) in autour:
        q = maillage(sorte, np.array([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z1), (x1, y, z0), (x0, y, z0)], np.float32))
        q.data.materials.append(matiere(sorte, c, None))
    s = bpy.data.lights.new('soleil', 'SUN')
    s.color, s.energy, s.angle = SOLEIL['couleur'], SOLEIL['force'] * LUMIERE['exposition'], math.radians(SOLEIL['etendue'])
    so = bpy.data.objects.new('soleil', s)
    scene.collection.objects.link(so)
    so.rotation_euler = Vector(BLENDER @ np.array(SOLEIL['vers'])).to_track_quat('Z', 'Y').to_euler()


BRAISES = []


def allumer(scene, places):
    """Les lampes à braise : jaune pâle, fixes, dans l'image de lumière et les sondes. Quatre points autour de chaque verre plutôt qu'un dedans : le
    verre reçoit ainsi leur lumière, et se voit allumé sans rien ajouter au programme du jeu. `places` : le milieu du verre, et combien de fois la force commune."""
    for (x, y, z), fois, *loin in places:
        d = loin[0] if loin else 0.135
        for a in (45, 135, 225, 315):
            p = bpy.data.lights.new('braise', 'POINT')
            p.color, p.energy, p.shadow_soft_size = LUMIERE['braise']['couleur'], fois * LUMIERE['braise']['force'] / 4, 0.01
            o = bpy.data.objects.new('braise', p)
            scene.collection.objects.link(o)
            BRAISES.append((p, p.energy))
            o.location = Vector(BLENDER @ np.array((x + d * math.cos(math.radians(a)), y, z + d * math.sin(math.radians(a))), np.float32))


def eclairages(scene):
    """Le jour, puis les lampes seules, à additionner. Ensemble, Cycles tire trop rarement la lampe voisine à côté du soleil : des points blancs au
    lieu d'un halo, ou du grain sur tous les murs."""
    for p, _ in BRAISES:
        p.energy = 0
    yield
    if not BRAISES:
        return
    fond, soleil = scene.world.node_tree.nodes['Background'].inputs[1], bpy.data.lights['soleil']
    avant = fond.default_value, soleil.energy, scene.cycles.samples
    # Au temple, quatre cents points de lampe : à moins de 128 passes, chaque point du mur n'en voit que quelques-uns, et tout se couvre de taches.
    fond.default_value, soleil.energy, scene.cycles.samples = 0, 0, max(scene.cycles.samples // 2, 128 if NIVEAU == 'temple' else 0)
    for p, force in BRAISES:
        p.energy = force
    yield
    fond.default_value, soleil.energy, scene.cycles.samples = avant


def lisser(px, rayon=2, seuil=9 / 255):
    """Efface le grain du calcul, qui pèse lourd et ne montre rien, sans toucher aux bords d'ombre. px : haut × large × 3, valeurs d'écran."""
    clair = px @ np.float32([.3, .59, .11])
    somme, poids = np.zeros_like(px), np.zeros_like(clair)
    for dy in range(-rayon, rayon + 1):
        for dx in range(-rayon, rayon + 1):
            ecart = np.roll(clair, (dy, dx), (0, 1)) - clair
            w = np.exp(-(dx * dx + dy * dy) / (2 * (rayon * .7) ** 2) - ecart * ecart / (2 * seuil * seuil))
            somme += np.roll(px, (dy, dx), (0, 1)) * w[..., None]
            poids += w
    return somme / poids[..., None]


def couvrir(tris, large, haut):
    """Les points de l'image dont le milieu est dans un des triangles. tris : n × 3 × 2, en points."""
    plein = np.zeros((haut, large), bool)
    for t in np.asarray(tris, np.float64):
        (a, b), (c, d) = t[1] - t[0], t[2] - t[0]
        det = a * d - b * c
        if abs(det) < 1e-9:
            continue
        x0, y0 = np.maximum(np.ceil(t.min(0) - 0.5), 0).astype(int)
        x1, y1 = np.floor(t.max(0) - 0.5).astype(int) + 1
        if x1 > x0 and y1 > y0:
            x, y = np.arange(x0, x1) + 0.5 - t[0, 0], np.arange(y0, y1)[:, None] + 0.5 - t[0, 1]
            u, v = (x * d - y * c) / det, (y * a - x * b) / det
            plein[y0:y1, x0:x1] |= ((u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6))[:plein[y0:y1].shape[0], :plein[:, x0:x1].shape[1]]
    return plein


def border(tout, plein):
    """Le point qui borde chaque pan prend la lumière de ce pan : le jeu le lit à moitié au ras du bord. Blender y laissait parfois celle du pan d'à
    côté dans l'image, en plein jour, d'où un trait clair à la jonction des murs."""
    haut = len(tout)
    for r in range(0, haut, 512):
        rangs = np.arange(r - 1, min(r + 512, haut) + 1) % haut
        la = plein[rangs]
        px = np.where(la[..., None], tout[rangs], 0).astype(np.float32)
        voisins = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
        somme, compte = sum(np.roll(px, v, (0, 1)) for v in voisins), sum(np.roll(la, v, (0, 1)).astype(np.float32) for v in voisins)
        bord = (~la & (compte > 0))[1:-1]
        tout[r:r + 512][bord] = somme[1:-1][bord] / compte[1:-1][bord][:, None]


def cuire(scene, ob, mats, taille, chemin, uv='UVLumiere', qualite=None, marge=2, lisse=False):
    """Cuit la lumière reçue par `ob` et l'enregistre (`cuire_brut`, puis `finir`)."""
    return finir(scene, cuire_brut(scene, ob, mats, taille, chemin, uv, marge), chemin, qualite, lisse)


def cuire_brut(scene, ob, mats, taille, chemin, uv='UVLumiere', marge=2, a_la_bande=None, cle=''):
    """Cuit la lumière reçue par `ob`, rebonds compris, sans la couleur des matières. mats : (rang de matière, rang de teinte) par face.
    taille : côté de l'image, ou (large, haut). a_la_bande(y0, y1), à la place de `ob` et `mats`, monte les [(objet, mats)] qui ont une place entre
    ces deux rangs de l'image, et range ceux de la bande d'avant. Le premier porte ombre ; les suivants, ce qui est collé ou peint sur un mur, non :
    le mur noircirait autour de chaque lettre. cle : ce dont dépend le résultat ; `--reprendre` ne relit que les bandes de la même clé.
    Rend l'image linéaire, rang du bas en premier, avant `finir`."""
    large, haut = taille if isinstance(taille, tuple) else (taille, taille)
    # Bande par bande : d'un seul tenant, l'image du quartier demande plus de 6 Go. Chaque bande déborde un peu sur ses voisines, sans couture.
    # Le quartier monté d'un bloc étouffe la carte graphique dès 2048 (quatre heures au lieu de dix minutes, 2026-12-29) : ses bandes commencent plus tôt.
    bandes, bord = (haut // 200, 24) if haut > (512 if a_la_bande else 2048) else (1, 0)
    tout = np.empty((haut, large, 3), np.float16)
    noms = list(RANGS)
    for q in range(bandes):
        y0, y1 = haut * q // bandes, haut * (q + 1) // bandes
        garde = '%s.%s%dx%d-%d.npy' % (chemin[:-5], cle, large, haut, q)
        if '--reprendre' in ARGS and os.path.exists(garde):
            tout[y0:y1] = np.load(garde)
            continue
        lots = []
        for o, m in a_la_bande(y0 - bord, y1 + bord) if a_la_bande else [(ob, mats)]:
            o.visible_diffuse = o.visible_shadow = not lots  # avant le tour des murs, pas après
            paires, rang = np.unique(m, axis=0, return_inverse=True)
            plan = np.empty(len(o.data.loops) * 2, np.float32)
            o.data.uv_layers[uv].data.foreach_get('uv', plan)
            lots.append((o, paires, rang.ravel().astype(np.int32), plan))
        image = bpy.data.images.new('bande', large, y1 - y0 + 2 * bord, alpha=False, float_buffer=True)
        px = np.zeros(large * image.size[1] * 4, np.float32)
        for _ in eclairages(scene):
            for k, (o, paires, rang, plan) in enumerate(lots):
                o.data.materials.clear()
                for a, b in paires:
                    h = TEINTES[NOMS_TEINTES[int(b)]]
                    o.data.materials.append(matiere('%s.%d' % (noms[int(a)], b), lineaire(h) if h else MOYENNES[noms[int(a)]], image))
                o.data.polygons.foreach_set('material_index', rang)
                la = plan.copy()
                la[1::2] = (la[1::2] * haut - y0 + bord) / image.size[1]
                o.data.uv_layers[uv].data.foreach_set('uv', la)
                bpy.ops.object.select_all(action='DESELECT')
                o.select_set(True)
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES', uv_layer=uv, margin=marge, use_clear=k == 0)
            prise = np.empty_like(px)
            image.pixels.foreach_get(prise)
            px += prise
            del prise
        tout[y0:y1] = px.reshape(-1, large, 4)[bord:bord + y1 - y0, :, :3]
        if bandes > 1:
            os.makedirs(os.path.dirname(chemin), exist_ok=True)
            np.save(garde + '.tmp.npy', tout[y0:y1])
            os.replace(garde + '.tmp.npy', garde)
        for o, *_ in lots:
            o.data.materials.clear()
        for m in [m for m in bpy.data.materials if not m.users]:
            bpy.data.materials.remove(m)
        bpy.data.images.remove(image)
        print('bande %d sur %d (%.0f s)' % (q + 1, bandes, time.time() - T0), flush=True)
    return tout


def finir(scene, tout, chemin, qualite=None, lisse=False, plein=None):
    """L'image linéaire → le fichier. plein : les points qui portent une face (`couvrir`), pour refaire les bordures."""
    haut, large = tout.shape[:2]
    if plein is not None:
        border(tout, plein)
    px = np.ones((haut, large, 4), np.float32)
    for r in range(0, haut, 512):                            # par tranches, avec les deux rangs voisins que `lisser` regarde
        if lisse:
            tranche = tout[np.arange(r - 2, min(r + 512, haut) + 2) % haut].astype(np.float32)
            px[r:r + 512, :, :3] = lisser(np.clip(tranche, 0, 1) ** (1 / 2.2))[2:-2] ** 2.2
        else:
            px[r:r + 512, :, :3] = tout[r:r + 512]
    del tout
    image = bpy.data.images.new('lumiere', large, haut, alpha=False, float_buffer=True)
    image.pixels.foreach_set(px.ravel())
    del px
    return enregistrer(scene, image, chemin, qualite)


def enregistrer(scene, image, chemin, qualite=None):
    large, haut = image.size
    px = np.empty(large * haut * 4, np.float32)
    image.pixels.foreach_get(px)
    lum = px.reshape(-1, 4)[:, :3].max(1)
    r = scene.render.image_settings
    r.file_format, r.color_mode, r.quality = 'WEBP', 'RGB', qualite or option('--qualite', LUMIERE['image']['qualite'])
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    image.save_render(chemin, scene=scene)
    if '--brut' in ARGS:                                     # une copie sans perte, pour essayer d'autres compressions sans recuire
        r.file_format = 'PNG'
        image.save_render(chemin[:-5] + '.png', scene=scene)
    print('%s : %d %% des pixels, moyenne %.3f, part >= 1 : %.3f %%, %d octets (%.0f s)' % (os.path.basename(chemin), 100 * (lum > 0).mean(), lum[lum > 0].mean(), 100 * (lum >= 1).mean(), os.path.getsize(chemin), time.time() - T0), flush=True)
    return px.reshape(haut, large, 4)


# --- Les sondes : la lumière d'un lieu, pour ce qui y passe ----------------------------------------------------------------------
FACES = np.array(((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)), np.float32)


def cuire_sondes(scene, P, uv, image, px):
    """Le jour reçu par les cubes, ajouté à px."""
    ob = maillage('sondes', np.concatenate(P).reshape(-1, 3).astype(np.float32), np.concatenate(uv).reshape(-1, 2))
    ob.visible_diffuse = ob.visible_shadow = False           # les cubes ne s'éclairent ni ne se cachent entre eux
    ob.data.materials.append(matiere('sondes', (0.5, 0.5, 0.5), image))
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    avant = scene.cycles.samples, scene.cycles.use_denoising
    scene.cycles.samples, scene.cycles.use_denoising = option('--passes-sondes', LUMIERE['sondes']['passes']), False      # un pixel par face : le lissage mélangerait des lieux voisins
    for _ in eclairages(scene):
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES', uv_layer='UVLumiere', margin=0, use_clear=True)
        prise = np.empty_like(px)
        image.pixels.foreach_get(prise)
        px += prise
    scene.cycles.samples, scene.cycles.use_denoising = avant
    bpy.data.objects.remove(ob)


def sonder(scene, debut, nombre, chemin, alleger=lambda: None, ancien=None, zones=()):
    """Un petit cube tous les mètres, à chaque niveau de style.json : ses six faces disent le jour reçu de chaque côté. L'image range, de
    gauche à droite les six faces (+x, -x, +y, -y, +z, -z), de haut en bas les niveaux ; dans chaque case, x vers la droite et z vers le bas.
    La scène doit déjà porter le décor et `eclairer`. `alleger` est appelé entre les lancers de rayons et le calcul.
    ancien : ce qu'une fois d'avant a rendu ; seules les sondes prises dans une des `zones` (coin bas, coin haut) sont alors recalculées.
    Rend la lumière brute de chaque sonde et celles prises dans la matière."""
    pas, niveaux, (nx, nz) = LUMIERE['sondes']['pas'], LUMIERE['sondes']['niveaux'], nombre
    large, haut, c = nx * 6, nz * len(niveaux), 0.01
    P, uv = [], []
    coins = np.array(((-1, -1), (1, -1), (1, 1), (-1, -1), (1, 1), (-1, 1)), np.float32)
    n, i, j = np.meshgrid(np.arange(len(niveaux)), np.arange(nx), np.arange(nz), indexing='ij')
    n, i, j = n.ravel(), i.ravel(), j.ravel()
    centres = np.stack([debut[0] + i * pas, np.array(niveaux, np.float32)[n], debut[1] + j * pas], 1)
    faire = np.ones(len(n), bool) if ancien is None else np.zeros(len(n), bool)
    for bas, haut_zone in zones if ancien is not None else ():
        faire |= ((centres >= bas) & (centres <= haut_zone)).all(1)
    for f, axe in enumerate(FACES):
        b = np.roll(np.abs(axe), 1)
        a = np.cross(b, axe)                                 # a, b, axe : sens direct vu du dehors
        P.append((centres[:, None] + c * (axe + coins[:, :1] * a + coins[:, 1:] * b)[None])[faire])
        px = np.stack([f * nx + i, haut - 1 - (n * nz + j)], 1)[faire, None] + 0.5 + 0.5 * coins[None]
        uv.append(px / (large, haut))
    # Prise dans la matière : de quatre côtés sur six, le premier plat rencontré se voit par son envers.
    dg, dedans = bpy.context.evaluated_depsgraph_get(), np.zeros(len(n), bool) if ancien is None else ancien[1].copy()
    for k, c0 in zip(np.flatnonzero(faire), (centres @ BLENDER.T)[faire]):
        envers = 0
        for axe in FACES:
            touche, _, normale, *_ = scene.ray_cast(dg, Vector(c0), Vector(axe), distance=4)
            envers += touche and normale.dot(Vector(axe)) > 0
        dedans[k] = envers >= 4
    del dg
    alleger()
    image = bpy.data.images.new('sondes', large, haut, alpha=False, float_buffer=True)
    px = np.zeros(large * haut * 4, np.float32)
    if faire.any():
        cuire_sondes(scene, P, uv, image, px)
    T = px.reshape(haut, large, 4)[::-1, :, :3].reshape(len(niveaux), nz, 6, nx, 3)      # niveau, z, face, x
    if ancien is not None:
        T = np.where(faire.reshape(len(niveaux), nx, nz).transpose(0, 2, 1)[:, :, None, :, None], T, ancien[0])
    brut = T.copy(), dedans
    # Une sonde prise dans un mur ou un meuble prend la moyenne de ses voisines, de proche en proche.
    bonne = (T.max((2, 4)) > 0.0008) & ~dedans.reshape(len(niveaux), nx, nz).transpose(0, 2, 1)
    prises = int((~bonne).sum())
    for _ in range(60):
        if bonne.all():
            break
        somme, compte = np.zeros_like(T), np.zeros(bonne.shape, np.float32)
        for dz, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            b = np.roll(bonne, (dz, dx), (1, 2)).astype(np.float32)
            somme += np.roll(T, (dz, dx), (1, 3)) * b[:, :, None, :, None]
            compte += b
        neuf = ~bonne & (compte > 0)
        T = np.where(neuf[:, :, None, :, None], somme / np.maximum(compte, 1)[:, :, None, :, None], T)
        bonne |= neuf
    px = px.reshape(haut, large, 4)
    px[..., :3] = T.reshape(haut, large, 3)[::-1]
    image.pixels.foreach_set(px.ravel())
    print('sondes : %d, dont %d recalculées et %d prises dans la matière' % (len(n), faire.sum(), prises), flush=True)
    enregistrer(scene, image, chemin, LUMIERE['sondes']['qualite'])
    return brut
