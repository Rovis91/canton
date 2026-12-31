# Le style commun (src/style/style.json) lu par tous les scripts Blender. Notice : docs/STYLE.md.
import json, os, sys

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
STYLE = json.load(open(os.path.join(RACINE, 'src', 'style', 'style.json'), encoding='utf8'))
FORMES, TEXTURES, LUMIERE = STYLE['formes'], STYLE['textures'], STYLE['lumiere']
# `--niveau village` ou `--niveau temple` : un autre niveau, son ciel et son heure (src/style/ambiance.ts fait le même choix dans le jeu). None : le quartier.
NIVEAU = sys.argv[sys.argv.index('--niveau') + 1] if '--niveau' in sys.argv else None
if NIVEAU:
    LUMIERE = {**LUMIERE, **STYLE[NIVEAU]['lumiere']}
COUCHES = TEXTURES['couches']
RANGS = {nom: i for i, nom in enumerate(COUCHES)}
# None : la matière garde sa couleur.
TEINTES = STYLE['palette']
NOMS_TEINTES = list(TEINTES)

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
option = lambda nom, defaut: type(defaut)(ARGS[ARGS.index(nom) + 1]) if nom in ARGS else defaut


def lineaire(h):
    c = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(c(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
