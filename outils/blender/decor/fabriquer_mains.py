# Fabrique les mains du joueur, une droite et une gauche par arme (formes : mains.py). Blender 5.3.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/decor/fabriquer_mains.py
#
# Produit dans src/objets/modeles/ : mains.glb (un nœud par main, dans le repère de son arme) et mains.webp (l'ombre de leurs creux).
import os, sys
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', 'style')]
sys.dont_write_bytecode = True
import fabriquer as F                                           # noqa: E402
from cuisson import cuire, eclairer, maillage, preparer          # noqa: E402
from fabriquer_armes import PAS, PAS_UV                          # noqa: E402
from mains import OBJETS                                         # noqa: E402
from reglages import LUMIERE                                     # noqa: E402

TAILLE = LUMIERE['creux']['taille']['arme']


def principal():
    scene = preparer(LUMIERE['creux']['passes'])
    tables = {n: F.tableaux(f(0)) for n, f in OBJETS.items()}
    plis, places, dens = F.finesse(tables, list(tables), TAILLE, 60.0, 6000.0)
    for t, place in zip(tables.values(), places):
        t['lum'] = (t['lum'] + place) / TAILLE
    P = np.concatenate([t['P'] + np.array((3.0 * k, 0, 0), np.float32) for k, t in enumerate(tables.values())])      # loin les unes des autres
    ob = maillage('mains', P, np.concatenate([t['lum'] for t in tables.values()]))
    eclairer(scene, creux=True)
    cuire(scene, ob, np.concatenate([t['mat'][::3] for t in tables.values()]), TAILLE, os.path.join(F.SORTIE, 'mains.webp'))
    n = F.ecrire(os.path.join(F.SORTIE, 'mains.glb'), {n: {'P': t['P'], 'uv': t['uv'], 'lum': np.array((0, 1)) + t['lum'] * (1, -1), 'mat': t['mat'], 'col': t['col']} for n, t in tables.items()}, PAS, PAS_UV, tasse=True)
    print('mains.glb : %d mains, %d triangles, %d sommets, %.0f pixels par metre' % (len(tables), sum(len(t['P']) // 3 for t in tables.values()), n, dens), flush=True)


if __name__ == '__main__':
    principal()
