# Allège les tirages de tirage.py pour le jeu : AVIF, taille réduite.  python outils/blender/alleger.py <dossier des .webp> src/interface/images
import sys
from pathlib import Path
from PIL import Image

for f in Path(sys.argv[1]).glob("*.webp"):
    im = Image.open(f)
    k = .6 if f.stem.startswith("feuille") else .75
    if f.stem == "ecaille":  # une seule teinte : seule la transparence dessine
        im = Image.merge("RGBA", (*Image.new("RGB", im.size, "#c8ba94").split(), im.getchannel("A")))
        k = .6
    im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).save(Path(sys.argv[2], f.stem + ".avif"), quality=22, speed=4)
