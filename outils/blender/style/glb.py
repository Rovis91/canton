# Écrit des modèles dans un GLB compact, lisible tel quel par GLTFLoader (extension KHR_mesh_quantization, permise par le format), sauf s'il est tassé.
# https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_mesh_quantization
#   POSITION    entiers courts, multiples de `pas` mètres (l'échelle du nœud les remet en mètres)
#   TEXCOORD_0  entiers courts, multiples de `pas_uv` mètres : la matière
#   TEXCOORD_1  de 0 à 1 : la place dans le rectangle de lumière de l'objet, origine en haut à gauche
#   TEXCOORD_2  rang de la matière, rang de la teinte
#   COLOR_0     usure (0 : neuf), mousse, clarté, souplesse
import json, struct
import numpy as np


def ecrire(chemin, modeles, pas, pas_uv, extras=None, pas_lum=1, tasse=False):
    """modeles : nom → dict(P, uv, lum, mat, col), des tableaux d'un rang par coin de triangle. Rend le nombre de sommets.
    pas_lum : TEXCOORD_1 en multiples de tant de 65 535es ; plus grossier, le fichier se compresse mieux.
    tasse : voir tasser ; le fichier ne se lit alors que par src/objets/glb.ts."""
    morceaux, vues, acces, mailles, noeuds, taille, sommets = [], [], [], [], [], 0, 0

    def ajouter(t, cible, pas_octets=None):
        nonlocal taille
        o = t.tobytes()
        o += b'\0' * (-len(o) % 4)
        vues.append({'buffer': 0, 'byteOffset': taille, 'byteLength': len(o), 'target': cible, **({'byteStride': pas_octets} if pas_octets else {})})
        morceaux.append(o)
        taille += len(o)
        return len(vues) - 1

    for nom, m in modeles.items():
        n = len(m['P'])
        t = np.zeros(n, np.dtype([('p', '<i2', 4), ('uv', '<i2', 2), ('lum', '<u2', 2), ('mat', '<u2', 2), ('col', 'u1', 4)]))
        p, uv = np.rint(m['P'] / pas), np.rint(m['uv'] / pas_uv)
        assert np.abs(p).max() < 32767 and np.abs(uv).max() < 32767, (nom, 'trop grand pour ce pas', np.abs(p).max(), np.abs(uv).max())
        t['p'][:, :3], t['uv'], t['mat'] = p, uv, m['mat']
        t['lum'], t['col'] = np.minimum(np.rint(np.clip(m['lum'], 0, 1) * 65535 / pas_lum) * pas_lum, 65535), np.rint(np.clip(m['col'], 0, 1) * 255)
        _, premier, rang = np.unique(t.view('V%d' % t.dtype.itemsize), return_index=True, return_inverse=True)
        ordre = np.argsort(premier)                          # les sommets dans l'ordre où ils servent : le fichier se compresse mieux
        neuf = np.empty(len(ordre), np.int64)
        neuf[ordre] = np.arange(len(ordre))
        t, index = t[premier[ordre]], neuf[rang.ravel()]
        k = len(t)
        sommets += k
        attributs = {}
        for cle, champ, genre, forme, norme in (('POSITION', 'p', 5122, 'VEC3', False), ('TEXCOORD_0', 'uv', 5122, 'VEC2', False), ('TEXCOORD_1', 'lum', 5123, 'VEC2', True),
                                                ('TEXCOORD_2', 'mat', 5123, 'VEC2', False), ('COLOR_0', 'col', 5121, 'VEC4', True)):
            a = {'bufferView': ajouter(t[champ], 34962, 8 if champ == 'p' else None), 'componentType': genre, 'count': k, 'type': forme, **({'normalized': True} if norme else {})}
            if champ == 'p':
                a |= {'min': t['p'][:, :3].min(0).tolist(), 'max': t['p'][:, :3].max(0).tolist()}
            acces.append(a)
            attributs[cle] = len(acces) - 1
        long = k > 65535
        acces.append({'bufferView': ajouter(index.astype('<u4' if long else '<u2'), 34963), 'componentType': 5125 if long else 5123, 'count': n, 'type': 'SCALAR'})
        mailles.append({'name': nom, 'primitives': [{'attributes': attributs, 'indices': len(acces) - 1}]})
        noeuds.append({'name': nom, 'mesh': len(mailles) - 1, 'scale': [pas] * 3})
    entete = json.dumps({'asset': {'version': '2.0', 'generator': 'canton outils/blender/decor'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
                         'scene': 0, 'scenes': [{'nodes': list(range(len(noeuds))), 'extras': {'pasUv': pas_uv, **(extras or {})}}], 'nodes': noeuds, 'meshes': mailles, 'accessors': acces, 'bufferViews': vues,
                         'buffers': [{'byteLength': taille}]}, ensure_ascii=False, separators=(',', ':')).encode()
    entete += b' ' * (-len(entete) % 4)
    corps = b''.join(morceaux)
    with open(chemin, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(entete) + len(corps)) + struct.pack('<I4s', len(entete), b'JSON') + entete + struct.pack('<I4s', len(corps), b'BIN\0') + corps)
    if tasse:
        tasser(chemin)
    return sommets


def tasser(chemin):
    """Range autrement les nombres d'un fichier d'ecrire, sans rien perdre : l'écart au sommet d'avant (en zigzag, pour qu'un petit écart négatif
    reste petit), puis tous les octets de même rang ensemble. La compression du serveur en gagne plus de la moitié. Défait par src/objets/glb.ts."""
    b = open(chemin, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    entete, d = json.loads(b[20:20 + n]), bytearray(b[28 + n:])
    if entete['asset'].get('extras', {}).get('tasse'):
        return
    for a in entete['accessors']:
        t = {5121: 'u1', 5122: '<u2', 5123: '<u2'}.get(a['componentType'])
        if not t:
            continue
        v, o = entete['bufferViews'][a['bufferView']], np.dtype(t).itemsize
        k = v.get('byteStride', o * {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]) // o
        x = np.frombuffer(d, t, a['count'] * k, v['byteOffset']).reshape(-1, k)
        e = np.diff(x, axis=0, prepend=np.zeros((1, k), t)).astype(t)
        if o == 2:
            i = e.view('<i2').astype(np.int32)
            e = ((i << 1) ^ (i >> 15)).astype('<u2')
        r = np.ascontiguousarray(e.T).view('u1').reshape(k, -1, o).transpose(0, 2, 1).tobytes()
        d[v['byteOffset']:v['byteOffset'] + len(r)] = r
    entete['asset']['extras'] = {'tasse': True}
    tete = json.dumps(entete, ensure_ascii=False, separators=(',', ':')).encode()
    tete += b' ' * (-len(tete) % 4)
    with open(chemin, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(tete) + len(d)) + struct.pack('<I4s', len(tete), b'JSON') + tete + struct.pack('<I4s', len(d), b'BIN\0') + d)
