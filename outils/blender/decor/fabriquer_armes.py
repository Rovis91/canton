# Fabrique les trois armes, chaque pièce mobile à part, pour que le tir et la recharge puissent être animés. Blender 5.3.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/decor/fabriquer_armes.py
#
# Produit dans src/objets/modeles/ : armes.glb (une pièce par nœud, autour de son pivot), armes.webp (l'ombre des creux) et armes.json (la
# place et la course de chaque pièce, la bouche, la fenêtre d'éjection, l'œil qui vise, les fiches). Format : glb.py ; formes : armes.py.
import json, math, os, sys
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', 'style')]
sys.dont_write_bytecode = True
import fabriquer as F                                           # noqa: E402
from armes import ARMES, FICHES, OBJETS                          # noqa: E402
from cuisson import cuire, eclairer, maillage, preparer          # noqa: E402
from reglages import LUMIERE                                     # noqa: E402

TAILLE, PAS, PAS_UV = LUMIERE['creux']['taille']['arme'], 1 / 20000, 1 / 8192       # une arme se regarde à 40 cm : cinquante fois plus fin que le décor


def principal():
    scene = preparer(LUMIERE['creux']['passes'])
    pieces = [n for a in ARMES.values() for n in a['pieces']]
    tables = {n: F.tableaux(OBJETS[n](0)) for n in pieces}
    plis, places, dens = F.finesse(tables, pieces, TAILLE, 60.0, 6000.0)
    for n, (x, y) in zip(pieces, places):
        tables[n]['lum'] = (tables[n]['lum'] + (x, y)) / TAILLE
    P, k = [], 0
    for a in ARMES.values():                                    # montées, pour que chaque pièce fasse de l'ombre à sa voisine ; les armes loin l'une de l'autre
        for n, p in a['pieces'].items():
            sorti = 1.5 if n.endswith(('-cartouches', '-chargeur')) else 0     # calculé dans l'arme, ce qui en sort en recharge serait noir
            P.append(tables[n]['P'] + np.array(p['place'], np.float32) + np.array((3.0 * k + sorti, 0, 0), np.float32))
        k += 1
    ob = maillage('armes', np.concatenate(P), np.concatenate([tables[n]['lum'] for n in pieces]))
    eclairer(scene, creux=True)
    cuire(scene, ob, np.concatenate([tables[n]['mat'][::3] for n in pieces]), TAILLE, os.path.join(F.SORTIE, 'armes.webp'))
    n = F.ecrire(os.path.join(F.SORTIE, 'armes.glb'), {n: {'P': t['P'], 'uv': t['uv'], 'lum': np.array((0, 1)) + t['lum'] * (1, -1), 'mat': t['mat'], 'col': t['col']} for n, t in tables.items()}, PAS, PAS_UV)
    with open(os.path.join(F.SORTIE, 'armes.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump({'armes': ARMES, 'fiches': FICHES}, f, ensure_ascii=False, separators=(',', ':'))
    print('armes.glb : %d pieces, %d triangles, %d sommets, %.0f pixels par metre' % (len(pieces), sum(len(t['P']) // 3 for t in tables.values()), n, dens), flush=True)


if __name__ == '__main__':
    principal()
