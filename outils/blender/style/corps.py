# Habille un corps qui se déforme (peau, tissu) des matières communes, depuis un script Blender qui a son maillage et son squelette.
# Notice et exemple : docs/STYLE.md. Le maillage arrive avec une seule couche d'uv, dépliée sans recouvrement entre 0 et 1.
import bpy, os
import numpy as np
from reglages import LUMIERE, NOMS_TEINTES, RANGS


def lire(champ, cle, n, k, genre=np.float32):
    t = np.empty(n * k, genre)
    champ.foreach_get(cle, t)
    return t.reshape(n, k) if k > 1 else t


def habiller(ob, faces, usure=0.1, mousse=0.5, ton=0.5):
    """faces : pour chaque face, (matière, teinte), des noms de style.json. usure, mousse, ton : un nombre, ou un par sommet.
    usure : 0 neuf ; la couche du dessous sort ensuite (tableau dans STYLE.md : dès 0,5, la peau n'est plus que plaques). mousse, ton : 0,5 est
    neutre ; ton : plus sombre, plus clair.
    Remplace les uv par les trois couches que lit la matière commune, et la couleur par celle qu'elle attend."""
    me = ob.data
    n, nf = len(me.loops), len(me.polygons)
    assert len(faces) == nf, 'une (matière, teinte) par face : %d pour %d' % (len(faces), nf)
    assert len(me.uv_layers) == 1, 'une seule couche d’uv attendue, dépliée entre 0 et 1'
    sommet, co = lire(me.loops, 'vertex_index', n, 1, np.int32), lire(me.vertices, 'co', len(me.vertices), 3)
    total = lire(me.polygons, 'loop_total', nf, 1, np.int32)
    uv = lire(me.uv_layers[0].data, 'uv', n, 2)
    assert uv.min() >= 0 and uv.max() <= 1, 'uv hors de 0..1'
    metres = en_metres(me, co, sommet, uv, total)
    rang = np.repeat(np.array([(RANGS[m], NOMS_TEINTES.index(t)) for m, t in faces], np.float32), total, 0)
    # L'export glTF retourne le second nombre de chaque couche : on le retourne d'avance. L'image de lumière, elle, se lit depuis le haut.
    me.uv_layers[0].name = 'UVLumiere'
    for nom, t in (('UVMatiere', metres), ('UVRangs', rang)):
        me.uv_layers.new(name=nom).data.foreach_set('uv', (t * (1, -1) + (0, 1)).astype(np.float32).ravel())
    # L'ordre compte : matière, lumière, rangs. Blender n'ajoute qu'à la fin : on remet la lumière au milieu.
    lum, mat = uv.copy(), lire(me.uv_layers['UVMatiere'].data, 'uv', n, 2)
    me.uv_layers[0].data.foreach_set('uv', mat.ravel())
    me.uv_layers[1].data.foreach_set('uv', lum.ravel())
    me.uv_layers[0].name = 'x'
    me.uv_layers[1].name = 'UVLumiere'
    me.uv_layers[0].name = 'UVMatiere'
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    c = np.ones((n, 4), np.float32)
    for k, v in enumerate((usure, mousse, ton)):
        c[:, k] = np.clip(np.asarray(v, np.float32)[sommet] if np.ndim(v) else v, 0, 1)
    c[:, 3] = 0                                              # la souplesse au vent ne sert qu'au décor
    a = me.color_attributes.new('Usure', 'FLOAT_COLOR', 'CORNER')
    a.data.foreach_set('color', c.ravel())
    me.color_attributes.active_color = a


def en_metres(me, co, sommet, uv, total):
    """Chaque îlot d'uv remis à l'échelle du corps, sur ses deux axes : la matière y a partout la même finesse."""
    n = len(uv)
    pere = np.arange(n)

    def tete(i):
        while pere[i] != i:
            pere[i] = pere[pere[i]]
            i = pere[i]
        return i
    vus = {}
    debut = np.concatenate([[0], np.cumsum(total)])
    for f in range(len(total)):
        for i in range(debut[f], debut[f + 1]):
            pere[tete(i)] = tete(debut[f])
            cle = (int(sommet[i]), round(float(uv[i, 0]) * 8192), round(float(uv[i, 1]) * 8192))
            pere[tete(i)] = tete(vus.setdefault(cle, i))
    ilot = np.array([tete(i) for i in range(n)])
    me.calc_loop_triangles()
    t = lire(me.loop_triangles, 'loops', len(me.loop_triangles), 3, np.int32)
    p, q = co[sommet[t]], uv[t]
    e1, e2, d1, d2 = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0], q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
    # Pesé par l'aire dans l'image : un triangle écrasé sur une ligne n'a pas d'échelle, il ne compte pas.
    signe = np.sign(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])[:, None]
    du = np.linalg.norm((e1 * d2[:, 1:] - e2 * d1[:, 1:]) * signe, axis=1)
    dv = np.linalg.norm((e2 * d1[:, :1] - e1 * d2[:, :1]) * signe, axis=1)
    a = ilot[t[:, 0]]
    aire = np.bincount(a, np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]), n) + 1e-12
    k = np.stack([np.bincount(a, v, n) / aire for v in (du, dv)], 1)
    return uv * k[ilot]


def cuire_creux(ob, chemin, genre='personnage'):
    """L'image des creux du corps, dans sa pose de repos : à appeler après `habiller`, avant de poser le squelette. Rend l'image."""
    import cuisson                                           # lit l'ambiance de la scène : seulement quand on cuit
    scene = bpy.context.scene
    if scene.world is None:
        scene.world = bpy.data.worlds.new('jour')
    cuisson.preparer(LUMIERE['creux']['passes'], vider=False)
    cuisson.eclairer(scene, creux=True)
    me = ob.data
    n = len(me.loops)
    v = lire(me.uv_layers['UVRangs'].data, 'uv', n, 2)
    premier = lire(me.polygons, 'loop_start', len(me.polygons), 1, np.int32)
    mats = np.rint(np.stack([v[:, 0], 1 - v[:, 1]], 1)[premier]).astype(np.int32)
    image = cuisson.cuire(scene, ob, mats, LUMIERE['creux']['taille'][genre], os.path.abspath(chemin))
    me.materials.clear()
    return image


def exporter(chemin, **options):
    """L'export glTF avec ce que la matière commune demande : normales lisses, trois uv, usure, aucune image ni matériau embarqués."""
    bpy.ops.export_scene.gltf(filepath=chemin, export_format='GLB', export_yup=True, export_extras=True, export_materials='NONE',
                              export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', **options)
