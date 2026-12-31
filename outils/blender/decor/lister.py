# Recopie les fiches du décor et des armes dans docs/OBJETS_3D.md, entre les deux marques. `npm run lumiere` le lance ; seul : python outils/blender/decor/lister.py
import json, os

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
lire = lambda *p: open(os.path.join(RACINE, *p), encoding='utf8').read()
fiches = [f for n in ('quartier', 'village', 'temple', 'mobiles', 'village-mobiles', 'temple-mobiles', 'armes') for f in json.loads(lire('src', 'objets', 'modeles', n + '.json'))['fiches']]
DEBUT, FIN = '<!-- fiches : écrites par lister.py -->', '<!-- fin des fiches -->'
texte = lire('docs', 'OBJETS_3D.md')
avant, _, suite = texte.partition(DEBUT)
_, _, apres = suite.partition(FIN)
assert suite and apres, 'marques introuvables dans OBJETS_3D.md'
lignes = ['| Quoi | Où | De quel temps | Source | Pourquoi là |', '|---|---|---|---|---|'] + ['| %s |' % ' | '.join(f[k] for k in ('nom', 'lieu', 'temps', 'source', 'pourquoi')) for f in fiches]
with open(os.path.join(RACINE, 'docs', 'OBJETS_3D.md'), 'w', encoding='utf8', newline='\n') as f:
    f.write(avant + DEBUT + '\n' + '\n'.join(lignes) + '\n' + FIN + apres)
print(len(fiches), 'fiches')
