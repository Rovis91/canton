# Fabrique ce qui change pendant la partie : barricades, cassables, bidons, boîte de munitions, panier. Blender 5.3.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/decor/fabriquer_mobiles.py
#
# Produit dans src/objets/modeles/ : mobiles.glb (un nœud par modèle), mobiles.webp (l'ombre de leurs creux ; le jour du lieu vient des sondes)
# et mobiles.json (triangles, volumes, fiches et leurs vues). Formes : mobiles.py ; format : glb.py.
import json, os, sys
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', 'style')]
sys.dont_write_bytecode = True
import fabriquer as F                                           # noqa: E402
from cuisson import cuire, eclairer, maillage, preparer          # noqa: E402
from mobiles import CAISSES, FICHES, OBJETS, VUES                       # noqa: E402
import objets_lagune                                         # noqa: E402
from reglages import LUMIERE, NIVEAU                                      # noqa: E402
from vigie import BOUCHE, OBJETS as VIGIE, PENCHE, PIECES                # noqa: E402

# --niveau village, --niveau temple : ce qui bouge dans un autre niveau, à part, pour que le premier ne le télécharge pas.
NOM = 'mobiles'
if NIVEAU == 'village':
    NOM, OBJETS, FICHES, VUES = 'village-mobiles', objets_lagune.OBJETS, [{**f, 'vue': None} for f in objets_lagune.FICHES], {}
elif NIVEAU == 'temple':
    import objets_sanctuaire
    NOM, OBJETS, FICHES, VUES = 'temple-mobiles', objets_sanctuaire.OBJETS, [{**f, 'vue': None} for f in objets_sanctuaire.FICHES], {}
TAILLE = LUMIERE['creux']['taille']['mobiles']
# Ce qu'on regarde de près a plus de points d'image que ce qu'on traverse.
F.SECONDAIRE.update({'munitions': 4, 'mine': 3, 'panier': 2, 'livraison': 2, 'bidon': 2, 'bidon-allume': 2, 'bidon-creve': 1.5, 'corde-panier': 0.3, 'debris': 0.6, 'debris-caisses': 0.7, **{n: 1.5 for n in ('materiau-bois', 'materiau-ferraille', 'materiau-poudre')}, **{n: 2 if n.endswith(('contenu', 'scelles')) else 1.5 for n in CAISSES}, **{n: 2 for n in VIGIE}, 'blindee-cadre': 0.25, **{f'blindee-{n}': 0.4 for n in ('battant', 'cogne', 'tombe')}})


def principal():
    scene = preparer(LUMIERE['creux']['passes'])
    objets = {n: f(F.D) for n, f in OBJETS.items()}
    tables = {n: F.tableaux(o) for n, o in objets.items()}
    plis, places, dens = F.finesse(tables, list(tables), TAILLE, 2.0, 1000.0)
    P = []
    for k, (t, place) in enumerate(zip(tables.values(), places)):
        t['lum'] = (t['lum'] + place) / TAILLE
        P.append(t['P'] + np.array((12.0 * k, 0, 0), np.float32))      # loin les uns des autres : chacun n'a que l'ombre de ses propres plis
    ob = maillage('mobiles', np.concatenate(P), np.concatenate([t['lum'] for t in tables.values()]))
    eclairer(scene, creux=True)
    cuire(scene, ob, np.concatenate([t['mat'][::3] for t in tables.values()]), TAILLE, os.path.join(F.SORTIE, NOM + '.webp'))
    n = F.ecrire(os.path.join(F.SORTIE, NOM + '.glb'), {n: {'P': t['P'], 'uv': t['uv'], 'lum': np.array((0, 1)) + t['lum'] * (1, -1), 'mat': t['mat'], 'col': t['col']} for n, t in tables.items()}, F.PAS, F.PAS_UV, tasse=True)
    with open(os.path.join(F.SORTIE, NOM + '.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump({'objets': {n: {'triangles': len(o.tris), 'volumes': o.volumes} for n, o in objets.items()},
                   'vigie': {'pieces': {n: p['place'] for n, p in PIECES.items()}, 'bouche': BOUCHE, 'penche': [PENCHE['rx'], 0, PENCHE['rz']]},
                   'fiches': [{**{k: f[k] for k in ('nom', 'modeles', 'lieu', 'temps', 'pourquoi', 'source')}, **({'oeil': VUES[f['nom']][0], 'cible': VUES[f['nom']][1]} if f['nom'] in VUES else {})} for f in FICHES]}, f, ensure_ascii=False, separators=(',', ':'))
    print(NOM + '.glb : %d modeles, %d triangles, %d sommets, %.0f pixels par metre' % (len(objets), sum(len(o.tris) for o in objets.values()), n, dens), flush=True)


if __name__ == '__main__':
    principal()
