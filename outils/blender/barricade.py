# Barricade de Canton dans ses trois états : intacte, abîmée, détruite.
#
# Lancement, depuis la racine du dépôt :
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/barricade.py
# (ajouter --python-exit-code 1 avant --python pour qu'un contrôle raté rende un code d'erreur)
#
# Écrit src/echantillon/modeles/barricade.glb, puis relit ce fichier et s'arrête en erreur
# si une règle n'est pas tenue (volumes, triangles, poids, trous, passage libre).
#
# Repère du fichier, celui du jeu : x le long de la porte (4 m), y vers le haut (3 m), z dans
# l'épaisseur ; origine au milieu du seuil. Tout le script raisonne dans ce repère ; la
# conversion vers Blender (z en haut) se fait en un seul endroit, `blender()`.
#
# Le fichier contient, par sommet : position, normale, TEXCOORD_0 (1 unité = 2 m, fil du bois
# le long de U) et COLOR_0 (occlusion ambiante cuite état par état, chacun seul dans la scène).
# Pièges d'export de COLOR_0 : docs/recherche/bibliotheques.md, « Blender ».

import json
import math
import os
import random
import struct

import bmesh
import bpy
import numpy as np
from mathutils import Vector

GRAINE = 1950  # même graine, mêmes maillages
RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SORTIE = os.path.join(RACINE, 'src', 'echantillon', 'modeles', 'barricade.glb')

# Teintes (sRGB) : la couleur de base du matériau Blender est la teinte. Pas d'orange.
TEINTES = {
    'bois.brut': '#9A8E7A',     # gris-brun délavé
    'bois.sombre': '#463D35',   # montants et écharpes, bois plus vieux
    'bois.jade': '#40594F',     # volet peint réemployé (jade de la palette)
    'tole.rouille': '#915038',  # rouille de la palette
}

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
EP = 0.04           # épaisseur d'une planche
Z_PLANCHE = -0.02   # couches en z : montants derrière, planches, puis écharpes et tôle devant
Z_ECHARPE = 0.02
Z_PENDU = 0.06      # les bouts cassés pendent devant tout le reste


def blender(p):
    """Repère du jeu (y en haut) → repère de Blender (z en haut). L'export « +Y Up » fait l'inverse."""
    return (p.x, -p.z, p.y)


def lineaire(hexa):
    """« #RRGGBB » sRGB → couleur linéaire, celle qu'attend Blender."""
    def canal(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(canal(int(hexa[i:i + 2], 16)) for i in (1, 3, 5)) + (1.0,)


def tourne(p, pivot, degres):
    """Tourne p autour du clou `pivot`, dans le plan de la porte (sens trigonométrique vu de face)."""
    c, s = math.cos(math.radians(degres)), math.sin(math.radians(degres))
    dx, dy = p.x - pivot.x, p.y - pivot.y
    return Vector((pivot.x + dx * c - dy * s, pivot.y + dx * s + dy * c, p.z))


class Etat:
    """Un état de la barricade : un seul maillage, qu'on remplit pièce par pièce."""

    def __init__(self, nom, graine):
        self.nom = nom
        self.rng = random.Random(graine)
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.matieres = []       # noms des matériaux utilisés, dans l'ordre des index de face
        self.entieres = 0        # planches en travers restées entières

    def face(self, coins, matiere):
        """coins : liste de (point dans le repère du jeu, uv), sens trigonométrique vu de dehors."""
        if matiere not in self.matieres:
            self.matieres.append(matiere)
        f = self.bm.faces.new([self.bm.verts.new(blender(p)) for p, _ in coins])
        f.material_index = self.matieres.index(matiere)
        for boucle, (_, uv) in zip(f.loops, coins):
            boucle[self.uv].uv = uv

    def planche(self, a, b, largeur, epaisseur, matiere, vers=Z, bouts='--', pas=0.5):
        """Planche de a à b (centres des deux bouts). `vers` : direction de l'épaisseur.
        bouts : '-' scié net, '<' cassé en pointe. La planche est découpée en tronçons
        d'environ `pas` mètres : l'occlusion se cuit aux sommets, il en faut le long du bois."""
        rng = self.rng
        d = b - a
        longueur = d.length
        d = d / longueur
        n = (vers - vers.dot(d) * d).normalized()
        w = n.cross(d)                                   # (d, w, n) : longueur, largeur, épaisseur
        s0 = rng.uniform(0.10, 0.24) if bouts[0] == '<' else 0.0
        s1 = longueur - (rng.uniform(0.10, 0.24) if bouts[1] == '<' else 0.0)
        k = max(1, round((s1 - s0) / pas))
        # anneaux : (abscisse, décalage en largeur, demi-largeur)
        anneaux = [(s0 + (s1 - s0) * i / k, 0.0, largeur / 2) for i in range(k + 1)]
        if bouts[0] == '<':
            anneaux.insert(0, (0.0, rng.uniform(-0.3, 0.3) * largeur, largeur * 0.07))
        if bouts[1] == '<':
            anneaux.append((longueur, rng.uniform(-0.3, 0.3) * largeur, largeur * 0.07))
        u0, v0 = rng.random(), rng.random()              # chaque planche prend un autre morceau de texture

        def coin(anneau, c):                             # → (point, (abscisse, largeur, épaisseur))
            s, dl, demi = anneau
            l = dl + (demi if c in (1, 2) else -demi)
            t = epaisseur / 2 if c in (2, 3) else -epaisseur / 2
            return a + d * s + w * l + n * t, (s, l, t)

        # projection en boîte : faces larges (c pair) en (s, l), chants (c impair) en (s, t), bouts en (l, t)
        for i in range(len(anneaux) - 1):
            for c in range(4):
                quad = [coin(anneaux[i], c), coin(anneaux[i], (c + 1) % 4),
                        coin(anneaux[i + 1], (c + 1) % 4), coin(anneaux[i + 1], c)]
                self.face([(p, (u0 + s / 2, v0 + (l if c % 2 == 0 else t) / 2)) for p, (s, l, t) in quad], matiere)
        for anneau, ordre in ((anneaux[0], (3, 2, 1, 0)), (anneaux[-1], (0, 1, 2, 3))):
            self.face([(p, (u0 + l / 2, v0 + t / 2)) for p, (s, l, t) in (coin(anneau, c) for c in ordre)], matiere)

    def tole(self, o, u, v, lu, lv, nu, nv, deforme=None, onde=0.012):
        """Plaque de tôle ondulée : coin o, côtés u et v (unitaires), lu × lv mètres, nu × nv cases.
        deforme(pu, pv, pn) → (pu, pv, pn) plie ou froisse la plaque, en repère local."""
        n = u.cross(v)

        def P(i, j, cote):
            pu, pv = lu * i / nu, lv * j / nv
            pn = onde * (1 if i % 2 else -1) + cote * 0.004      # 8 mm d'épaisseur, deux peaux
            uv = (pu / 2, pv / 2)
            if deforme:
                pu, pv, pn = deforme(pu, pv, pn)
            return o + u * pu + v * pv + n * pn, uv

        m = 'tole.rouille'
        for i in range(nu):
            for j in range(nv):
                self.face([P(i, j, 1), P(i + 1, j, 1), P(i + 1, j + 1, 1), P(i, j + 1, 1)], m)
                self.face([P(i, j + 1, -1), P(i + 1, j + 1, -1), P(i + 1, j, -1), P(i, j, -1)], m)
            self.face([P(i, 0, -1), P(i + 1, 0, -1), P(i + 1, 0, 1), P(i, 0, 1)], m)          # chant du bas
            self.face([P(i, nv, 1), P(i + 1, nv, 1), P(i + 1, nv, -1), P(i, nv, -1)], m)      # chant du haut
        for j in range(nv):
            self.face([P(0, j, 1), P(0, j + 1, 1), P(0, j + 1, -1), P(0, j, -1)], m)
            self.face([P(nu, j, -1), P(nu, j + 1, -1), P(nu, j + 1, 1), P(nu, j, 1)], m)

    def objet(self):
        """Ferme le maillage et le pose dans la scène, origine au milieu du seuil."""
        maillage = bpy.data.meshes.new(self.nom)
        self.bm.to_mesh(maillage)
        self.bm.free()
        for nom in self.matieres:
            maillage.materials.append(bpy.data.materials[nom])
        obj = bpy.data.objects.new(self.nom, maillage)
        bpy.context.scene.collection.objects.link(obj)
        return obj


# --- Le plan commun aux trois états -------------------------------------------------------

def plan(rng):
    """Les sept planches en travers, de bas en haut : (y, largeur, x0, x1, pente, matière).
    Largeurs et longueurs inégales, 8 à 15 cm de jour entre elles, clouées un peu de travers."""
    jours = [rng.uniform(0.08, 0.15) for _ in range(6)]
    larges = [rng.uniform(0.23, 0.37) for _ in range(7)]
    bas, haut = 0.07, 2.90
    k = (haut - bas - sum(jours)) / sum(larges)          # la pile remplit la porte
    matieres = ['bois.brut'] * 5 + ['bois.jade', 'bois.brut']   # le bois sombre est gardé aux montants et aux écharpes :
    # de loin, une planche sombre se confondrait avec un jour
    planches, y = [], bas
    for i in range(7):
        largeur = larges[i] * k
        planches.append((y + largeur / 2, largeur, rng.uniform(-1.97, -1.82), rng.uniform(1.82, 1.97),
                         math.tan(math.radians(rng.uniform(-0.7, 0.7))), matieres[i]))
        y += largeur + (jours[i] if i < 6 else 0)
    return planches


def bout(p, x, z=Z_PLANCHE):
    """Point de l'axe de la planche p à l'abscisse x."""
    return Vector((x, p[0] + x * p[4], z))


def montants(e):
    for x in (-1.72, 1.72):
        e.planche(Vector((x, 0.002, -0.085)), Vector((x + 0.012 * (1 if x < 0 else -1), 2.96, -0.085)),
                  0.14, 0.09, 'bois.sombre', pas=0.42)


# Écharpes : la grande en diagonale, une petite qui la rejoint par le haut.
ECHARPE_A = (Vector((-1.55, 0.30, Z_ECHARPE)), Vector((1.55, 2.72, Z_ECHARPE)))
ECHARPE_B = (Vector((-1.50, 2.70, Z_ECHARPE)), Vector((-0.25, 1.62, Z_ECHARPE)))
TOLE = dict(o=Vector((0.22, 0.05, 0.018)), u=X, v=Y, lu=1.68, lv=1.10, nu=12, nv=4)   # quart bas, à droite


def intacte(planches):
    e = Etat('intacte', GRAINE + 1)
    montants(e)
    for p in planches:
        e.planche(bout(p, p[2]), bout(p, p[3]), p[1], EP, p[5])
        e.entieres += 1
    e.planche(*ECHARPE_A, 0.18, EP, 'bois.sombre')
    e.planche(*ECHARPE_B, 0.16, EP, 'bois.sombre')
    e.tole(**TOLE)
    return e


def abimee(planches):
    """La même barricade après des coups : une planche partie, deux cassées dont les bouts
    pendent, la grande écharpe fendue, la tôle pliée et décrochée d'un coin."""
    e = Etat('abimee', GRAINE + 2)
    montants(e)
    for i, p in enumerate(planches):
        if i == 3:                       # la planche du milieu est partie : grand jour
            continue
        if i == 1:                       # cassée : le bout gauche pend à son clou, jusqu'au sol
            clou = bout(p, -1.72, Z_PENDU)
            e.planche(tourne(bout(p, p[2], Z_PENDU), clou, -12), tourne(bout(p, -0.45, Z_PENDU), clou, -12),
                      p[1], EP, p[5], bouts='-<')
            e.planche(bout(p, -0.20), bout(p, p[3]), p[1], EP, p[5], bouts='<-', pas=0.25)
        elif i == 4:                     # cassée au tiers : un petit bout pointe vers le haut
            clou = bout(p, -1.72, Z_PENDU)
            e.planche(tourne(bout(p, p[2], Z_PENDU), clou, 14), tourne(bout(p, -0.80, Z_PENDU), clou, 14),
                      p[1], EP, p[5], bouts='-<')
            e.planche(bout(p, -0.60), bout(p, p[3]), p[1], EP, p[5], bouts='<-')
        elif i == 6:                     # celle du haut : le grand bout droit pend en travers
            clou = bout(p, 1.72, Z_PENDU)
            e.planche(bout(p, p[2]), bout(p, -1.30), p[1], EP, p[5], bouts='-<')       # la ligne du haut est rompue
            e.planche(tourne(bout(p, -0.45, Z_PENDU), clou, 17), tourne(bout(p, p[3], Z_PENDU), clou, 17),
                      p[1], EP, p[5], bouts='<-')
        else:                            # (tronçons courts derrière la tôle : l'occlusion suit le bord du pli)
            e.planche(bout(p, p[2]), bout(p, p[3]), p[1], EP, p[5], pas=0.25 if i == 2 else 0.5)
            e.entieres += 1
    # grande écharpe fendue : le bas tient, le haut a tourné sur son clou
    a, b = ECHARPE_A
    milieu = a.lerp(b, 0.52)
    e.planche(a, milieu, 0.18, EP, 'bois.sombre', bouts='-<')
    e.planche(tourne(a.lerp(b, 0.60), b, -9), b, 0.18, EP, 'bois.sombre', bouts='<-')
    e.planche(*ECHARPE_B, 0.16, EP, 'bois.sombre')

    coin, angle = 0.45, math.radians(150)   # le coin haut gauche de la tôle, décroché, retombe vers l'avant

    def plie(pu, pv, pn):
        s = (pv - pu - (TOLE['lv'] - coin)) / math.sqrt(2)      # distance au pli, côté coin
        if s <= 0:
            return pu, pv, pn
        r = s * (1 - math.cos(angle)) / math.sqrt(2)
        return pu + r, pv - r, pn + s * math.sin(angle)
    e.tole(**TOLE, deforme=plie)
    return e


def detruite(planches):
    """Des bouts encore cloués aux deux bords, le reste au sol. Le milieu est libre."""
    e = Etat('detruite', GRAINE + 3)
    rng = e.rng
    montants(e)
    for p in planches:
        for cote in (-1, 1):
            if rng.random() < 0.2:
                continue
            clou = bout(p, cote * 1.72)
            angle = cote * rng.uniform(-8, 16)                   # la plupart piquent du nez
            dehors = bout(p, p[2] if cote < 0 else p[3])
            dedans = bout(p, cote * rng.uniform(1.53, 1.60))
            e.planche(tourne(dehors, clou, angle), tourne(dedans, clou, angle), p[1], EP, p[5], bouts='-<', pas=0.2)
    # débris : planches couchées, un bout au sol, l'autre posé sur le tas
    for i in range(10):
        while True:
            longueur, largeur = rng.uniform(0.5, 1.5), rng.uniform(0.2, 0.34)
            cx = -1.6 + 3.2 * (i + rng.random()) / 10            # étalés d'un bord à l'autre
            cz, cap = rng.uniform(-0.55, 0.55), math.radians(rng.uniform(-65, 65))
            dx, dz = math.cos(cap) * longueur / 2, math.sin(cap) * longueur / 2
            if abs(cx) + abs(dx) + largeur / 2 < 1.96 and abs(cz) + abs(dz) + largeur / 2 < 0.76:
                break
        matiere = planches[i % 7][5]
        e.planche(Vector((cx - dx, 0.025, cz - dz)), Vector((cx + dx, 0.025 + rng.uniform(0, 0.21), cz + dz)),
                  largeur, EP, matiere, vers=Y, bouts=rng.choice(('<<', '<-', '-<')), pas=0.4)
    for _ in range(6):                                           # éclats
        cx, cz, cap = rng.uniform(-1.7, 1.7), rng.uniform(-0.6, 0.6), rng.uniform(0, math.pi)
        dx, dz = math.cos(cap) * 0.16, math.sin(cap) * 0.16
        e.planche(Vector((cx - dx, 0.02, cz - dz)), Vector((cx + dx, 0.02 + rng.uniform(0, 0.05), cz + dz)),
                  0.06, 0.03, 'bois.brut', vers=Y, bouts='<<')

    def froisse(pu, pv, pn):                                     # tôle froissée, tombée à plat
        return pu, pv, pn + 0.05 * (1 + math.sin(7.3 * pu + 1.1) * math.cos(5.9 * pv + 0.4)) + 0.035 * (1 + math.sin(11 * pu * pv + 2))
    u = Vector((math.cos(math.radians(15)), 0, -math.sin(math.radians(15))))
    e.tole(o=Vector((0.30, 0.03, 0.52)), u=u, v=Y.cross(u), lu=1.3, lv=0.9, nu=8, nv=4, deforme=froisse)
    return e


# --- Cuisson de l'occlusion et export ------------------------------------------------------

def cuire(objets):
    """Occlusion ambiante de Cycles dans les couleurs de sommets, chaque état seul dans la scène."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 128
    scene.cycles.seed = 0
    scene.world.light_settings.distance = 0.45       # portée de l'occlusion, en mètres
    for o in objets:
        for autre in objets:
            autre.hide_render = autre is not o
        # un seul attribut de couleur par maillage : c'est lui que l'export « ACTIVE » écrit dans COLOR_0
        o.data.color_attributes.active_color = o.data.color_attributes.new('Occlusion', 'BYTE_COLOR', 'CORNER')
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    for o in objets:
        o.hide_render = False


def exporter(objets):
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=SORTIE, export_format='GLB', use_selection=True, export_yup=True,
                              export_vertex_color='ACTIVE', export_cameras=False, export_lights=False,
                              export_animations=False)


# --- Contrôles, sur le fichier relu ---------------------------------------------------------

def relire(chemin):
    """→ (json, {nom: (positions n×3, triangles m×3, couleurs n×3, attributs)}) sans passer par Blender."""
    with open(chemin, 'rb') as f:
        brut = f.read()
    n_json = struct.unpack_from('<I', brut, 12)[0]
    doc = json.loads(brut[20:20 + n_json])
    binaire = brut[20 + n_json + 8:]
    types = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    tailles = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

    def accesseur(i):
        a = doc['accessors'][i]
        vue = doc['bufferViews'][a['bufferView']]
        assert 'byteStride' not in vue
        t = np.frombuffer(binaire, types[a['componentType']], a['count'] * tailles[a['type']],
                          vue.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1)
        return t / np.iinfo(t.dtype).max if a.get('normalized') else t

    etats = {}
    for i in doc['scenes'][0]['nodes']:
        noeud = doc['nodes'][i]
        assert not ({'translation', 'rotation', 'scale', 'matrix', 'children'} & set(noeud)), noeud
        pos, tri, coul, attributs, decalage = [], [], [], [], 0
        for prim in doc['meshes'][noeud['mesh']]['primitives']:
            attributs.append(set(prim['attributes']))
            p = accesseur(prim['attributes']['POSITION'])
            pos.append(p)
            tri.append(accesseur(prim['indices']).reshape(-1, 3).astype(np.int64) + decalage)
            coul.append(accesseur(prim['attributes']['COLOR_0'])[:, :3])
            decalage += len(p)
        etats[noeud['name']] = (np.concatenate(pos), np.concatenate(tri), np.concatenate(coul), attributs)
    return doc, etats


PAS = 0.02  # trame de contrôle : 2 cm


def trame(pos, tri):
    """Ce que la barricade bouche, vue de face : grille de 2 cm sur la porte (x de −2 à 2, y de 0 à 3)."""
    nx, ny = round(4 / PAS), round(3 / PAS)
    plein = np.zeros((ny, nx), bool)
    cx, cy = -2 + (np.arange(nx) + 0.5) * PAS, (np.arange(ny) + 0.5) * PAS
    for t in pos[tri][:, :, :2]:
        i0, i1 = max(0, int((t[:, 0].min() + 2) / PAS)), min(nx, int((t[:, 0].max() + 2) / PAS) + 1)
        j0, j1 = max(0, int(t[:, 1].min() / PAS)), min(ny, int(t[:, 1].max() / PAS) + 1)
        if i0 >= i1 or j0 >= j1:
            continue
        gx, gy = np.meshgrid(cx[i0:i1], cy[j0:j1])
        s = [(b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0]) for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))]
        plein[j0:j1, i0:i1] |= ((s[0] >= 0) & (s[1] >= 0) & (s[2] >= 0)) | ((s[0] <= 0) & (s[1] <= 0) & (s[2] <= 0))
    return plein


def plus_grand_trou(plein, rond):
    """Côté du plus grand carré (ou diamètre du plus grand disque) qui tient dans un jour, en mètres.
    Le cadre de la porte et le sol comptent comme pleins."""
    marge = 30
    grille = np.pad(plein, marge, constant_values=True).astype(float)
    h, l = grille.shape
    spectre = np.fft.rfft2(grille)
    dy = np.minimum(np.arange(h), h - np.arange(h))[:, None] * PAS
    dx = np.minimum(np.arange(l), l - np.arange(l))[None, :] * PAS
    dernier = 0.0
    for demi in np.arange(0.05, 0.55, 0.01):
        noyau = (dx * dx + dy * dy <= demi * demi) if rond else ((dx <= demi) & (dy <= demi))
        bouche = np.fft.irfft2(spectre * np.fft.rfft2(noyau.astype(float)), s=grille.shape)
        if not (bouche < 0.5).any():
            break
        dernier = 2 * demi
    return dernier


def controler(compte_entieres):
    doc, etats = relire(SORTIE)
    assert sorted(doc['nodes'][i]['name'] for i in doc['scenes'][0]['nodes']) == ['abimee', 'detruite', 'intacte']
    assert not doc.get('images') and not doc.get('textures'), 'aucune image dans les matériaux'
    noms = sorted(m['name'] for m in doc['materials'])
    assert len(noms) <= 4 and all(n in TEINTES for n in noms), noms
    poids = os.path.getsize(SORTIE)
    assert poids <= 400_000, poids
    print('\n=== barricade.glb : %d octets, matériaux %s' % (poids, noms))
    volumes = {'intacte': ((-2, 0, -0.2), (2, 3, 0.2)), 'abimee': ((-2, 0, -0.2), (2, 3, 0.2)),
               'detruite': ((-2, 0, -0.8), (2, 3, 0.8))}
    for nom, (pos, tri, coul, attributs) in etats.items():
        assert all(a >= {'POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0'} for a in attributs), attributs
        mini, maxi = pos.min(0), pos.max(0)
        assert (mini >= np.array(volumes[nom][0]) - 1e-4).all() and (maxi <= np.array(volumes[nom][1]) + 1e-4).all(), (nom, mini, maxi)
        assert len(tri) <= 1500, (nom, len(tri))
        gris = coul.mean(1)
        assert gris.mean() < 0.97 and gris.min() < 0.8, (nom, 'COLOR_0 blanc')
        plein = trame(pos, tri)
        disque, carre = plus_grand_trou(plein, True), plus_grand_trou(plein, False)
        print('%-8s %4d triangles, %4d sommets, boîte [%.3f %.3f %.3f] à [%.3f %.3f %.3f], COLOR_0 min %.2f moy %.2f, '
              'bouche %2.0f %% de la porte, plus grand disque libre %.2f m, plus grand carré libre %.2f m, planches entières %d'
              % (nom, len(tri), len(pos), *mini, *maxi, gris.min(), gris.mean(), 100 * plein.mean(), disque, carre,
                 compte_entieres[nom]))
        if nom == 'detruite':
            # passage libre : chaque triangle est tout entier dans un bord (|x| ≥ 1,5) ou sous 0,3 m
            x, y = pos[tri][:, :, 0], pos[tri][:, :, 1]
            assert ((x <= -1.5).all(1) | (x >= 1.5).all(1) | (y <= 0.3).all(1)).all(), 'passage encombré'
            plein_milieu = plein[round(0.3 / PAS):, round(0.5 / PAS):round(3.5 / PAS)]
            assert not plein_milieu.any()
        else:
            assert disque < 0.8, (nom, 'une sphère de 0,8 m passe', disque)     # elle arrête les corps
            assert carre <= 0.7, (nom, 'trou de plus de 0,7 m de large et de haut', carre)
    assert compte_entieres['abimee'] < compte_entieres['intacte']
    assert etats['abimee'][0].shape != etats['intacte'][0].shape
    print('=== contrôles passés')


def main():
    for o in list(bpy.data.objects):                 # la scène d'usine a un cube, une lampe, une caméra
        bpy.data.objects.remove(o)
    for nom, teinte in TEINTES.items():
        m = bpy.data.materials.new(nom)
        m.diffuse_color = lineaire(teinte)
        m.use_backface_culling = True                # volumes fermés : une seule face à dessiner
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = lineaire(teinte)
        bsdf.inputs['Roughness'].default_value = 0.9
        bsdf.inputs['Metallic'].default_value = 0.0
    planches = plan(random.Random(GRAINE))
    etats = [intacte(planches), abimee(planches), detruite(planches)]
    entieres = {e.nom: e.entieres for e in etats}
    objets = [e.objet() for e in etats]
    cuire(objets)
    exporter(objets)
    controler(entieres)


main()
