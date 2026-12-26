# Change les rendus de personnages.py en images imprimées : affiche peinte à la gouache, gravure sur bois, photo d'identité.
#   blender --background --factory-startup --python outils/blender/tirage.py -- <dossier des rendus> <dossier de sortie> style:nom[:haut] ...
# Tout est calculé ici : aucune trame, aucun grain, aucun papier repris d'ailleurs.
import bpy, os, sys
import numpy as np

ENTREE, SORTIE, *DEMANDES = sys.argv[sys.argv.index("--") + 1:]
os.makedirs(SORTIE, exist_ok=True)
CODES = dict(peau=(1, 0, 0), chemise=(0, 1, 0), pantalon=(0, 0, 1), toile=(1, 1, 0), oeil=(1, 1, 1), chiffon=(1, 0, 1), cheveux=(0, 0, 0), chapeau=(0, 1, 1), laiton=(1, .73, 0), bois=(0, .73, 1), trait=(.73, 0, 0))
hexa = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
# Quatre gouaches par matière, de l'ombre à la lumière, tirées des teintes de src/style/style.json.
VIVANT = dict(peau="#3a2a24 #7a5638 #b98a5c #e2c08c", chemise="#17262a #2b4247 #4a6a68 #8aa394", pantalon="#14191c #23292d #39433f #5f6858", toile="#4a4030 #7d6b4c #b79e74 #e0cfa4", oeil="#8a7a60 #cbbf9f #e8dfc4 #e8dfc4",
              chiffon="#6e2c10 #b4481a #e2671f #f08a4a", cheveux="#0f1112 #15181a #22272a #39433f", chapeau="#3d3222 #85683c #c9a767 #ecd9a4", laiton="#4a3216 #8c6a34 #cfa04e #f4dc96", bois="#231811 #3a271b #553a27 #7d5a3c", trait="#15181a #1b1f21 #22272a #2a3033")
MORT = dict(VIVANT, peau="#1f2a26 #46584f #8b9a80 #cfd2b0", chemise="#10201b #1f352c #3a5546 #64806a", pantalon="#0e1517 #182226 #283639 #40524f", toile="#2f332a #5f6450 #97967a #c9c5a2", oeil="#c6cec6 #dfe3d2 #f2f0de #f2f0de", trait="#0e1517 #0e1517 #182226 #182226")
VALEUR = dict(peau=.95, chemise=.42, pantalon=.2, toile=.9, oeil=1.2, chiffon=.45, cheveux=.05, chapeau=.95, laiton=.85, bois=.35, trait=.04)


def lire(chemin, haut):
    im = bpy.data.images.load(chemin)
    l, h = im.size
    a = np.empty(l * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, l, 4)[::-1]


def agrandir(a, h, l):  # bilinéaire
    y, x = np.linspace(0, a.shape[0] - 1.001, h), np.linspace(0, a.shape[1] - 1.001, l)
    i, j = y.astype(int), x.astype(int)
    v, u = (y - i)[:, None], (x - j)[None]
    return (a[i][:, j] * (1 - v) + a[i + 1][:, j] * v) * (1 - u) + (a[i][:, j + 1] * (1 - v) + a[i + 1][:, j + 1] * v) * u


def bruit(h, l, pas, graine=0, etire=1.0, octaves=4):  # entre -1 et 1 ; etire : des traits plus longs que larges
    r, s, t = np.random.default_rng(graine), np.zeros((h, l), np.float32), 0
    for o in range(octaves):
        p = max(pas / 2 ** o, 1.5)
        s += agrandir(r.uniform(-1, 1, (int(h / p) + 3, int(l / p / etire) + 3)), h, l) / 2 ** (o * .8)
        t += .6 / 2 ** (o * .8)
    return np.clip(s / t, -1, 1)


def flou(a, r):
    r = int(r)
    if r < 1:
        return a
    for axe in (0, 1):
        for _ in range(2):
            large = [(0, 0)] * a.ndim
            large[axe] = (r + 1, r)
            c = np.cumsum(np.pad(a, large, mode="edge"), axis=axe, dtype=np.float64)
            n = a.shape[axe]
            a = ((np.take(c, range(2 * r + 1, n + 2 * r + 1), axe) - np.take(c, range(0, n), axe)) / (2 * r + 1)).astype(np.float32)
    return a


def ecrire(a, nom, qualite):
    h, l = a.shape[:2]
    im = bpy.data.images.new(nom, l, h, alpha=True)
    if a.shape[2] == 3:
        a = np.dstack([a, np.ones((h, l), np.float32)])
    im.pixels.foreach_set(np.clip(a[::-1], 0, 1).astype(np.float32).ravel())
    im.filepath_raw, im.file_format = os.path.join(SORTIE, nom + ".webp"), "WEBP"
    im.save(quality=qualite)
    print("TIRE", nom, os.path.getsize(im.filepath_raw))


def charger(nom):
    lum, plat, relief = (lire(os.path.join(ENTREE, f"{nom}-{s}.png"), None) for s in ("lumiere", "plat", "relief"))
    noms = list(CODES)
    ecart = np.stack([((plat[..., :3] - np.array(CODES[n], np.float32)) ** 2).sum(-1) for n in noms])
    return lum[..., 0], ecart.argmin(0), noms, relief, lum[..., 3]


def affiche(nom, h):
    t, piece, noms, _, alpha = charger(nom)
    H, L = t.shape
    e = H / 1500
    t = flou(t, 2 * e)
    # Le bord de chaque aplat tremble comme un pinceau ; la brosse laisse des traînées dans la couleur.
    t = t + .055 * bruit(H, L, 60 * e, 1) + .03 * bruit(H, L, 10 * e, 2, 5, 3)
    palette = MORT if nom.startswith(("goule", "brute")) else VIVANT
    table = np.stack([np.stack([hexa(c) for c in palette[n].split()]) for n in noms])
    ton = (t > .4).astype(int) + (t > .62) + (t > .86)
    c = table[piece, ton]
    c = flou(c, 1 * e)
    c = c * (1 + .05 * bruit(H, L, 7 * e, 3, 9, 2)[..., None] + .05 * bruit(H, L, 200 * e, 4)[..., None])
    use = np.clip((bruit(H, L, 26 * e, 5, 1, 5) - .62) * 9, 0, 1) * .8  # la peinture partie par écailles
    return np.dstack([c, alpha * (1 - use)]), 78


def gravure(nom, h):
    t, piece, noms, relief, alpha = charger(nom)
    H, L = t.shape
    e = H / 1500
    valeur = np.array([VALEUR[n] for n in noms], np.float32)[piece]
    v = np.clip((flou(t, 1.5 * e) - .3) / .62, 0, 1) * flou(valeur, 1 * e) ** .8
    # Les tailles du graveur : des sillons qui tournent avec le volume, creusés d'autant plus large que c'est clair.
    nx, ny = relief[..., 0] - .5, relief[..., 1] - .5
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    phase = (y * .92 + x * .38 + 95 * e * flou(ny - .7 * nx, 5 * e) + 5 * e * bruit(H, L, 80 * e, 6)) / ((11.5 if "portrait" in nom else 7.6) * e)
    onde = np.abs((phase % 1) * 2 - 1)
    encre = v + .1 * bruit(H, L, 5 * e, 7, 3, 2) < .08 + .74 * onde
    encre = encre & (v < .74)
    bord = flou(alpha, 3 * e)
    encre = np.where((alpha > .5) & (bord < .93), 1.0, encre.astype(np.float32))
    encre = np.where(np.isin(piece, [noms.index("trait")]), 1.0, encre)
    encre = flou(encre, 1 * e)
    papier, noir = hexa("#d8cfb6"), hexa("#16191a")
    return np.dstack([papier * (1 - encre[..., None]) + noir * encre[..., None], alpha]), 72


def photo(nom, h):
    t, piece, noms, _, alpha = charger(nom)
    H, L = t.shape
    e = H / 1500
    valeur = np.array([dict(VALEUR, chemise=.5, peau=.86, cheveux=.5 if "vieil" in nom or "vieux" in nom else .05)[n] for n in noms], np.float32)[piece]
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    fond = .62 - .22 * (((x / L - .4) ** 2) + ((y / H - .35) ** 2)) + .03 * bruit(H, L, 300 * e, 8)
    v = np.clip(t * 1.12 - .06, 0, 1) * flou(valeur, 2 * e)
    v = flou(v * alpha + fond * (1 - alpha), 3.5 * e)
    v = np.clip((v - .5) * 1.12 + .52, 0, 1)
    v = .1 + .8 * v + .05 * np.random.default_rng(1).normal(size=(H, L)).astype(np.float32) + .05 * bruit(H, L, 160 * e, 9)
    v -= .3 * np.clip(((x / L - .5) ** 2 + (y / H - .5) ** 2) * 1.6 - .2, 0, 1)
    rayure = np.clip((bruit(H, L, 5 * e, 10, .02, 1) - .93) * 12, 0, 1) * (bruit(H, L, 400 * e, 11) > .1)
    v = v + .25 * rayure
    sombre, clair = hexa("#1d201c"), hexa("#d9cfb4")
    return sombre + (clair - sombre) * np.clip(v, 0, 1)[..., None], 68


def lieu(nom):  # une vue du jeu, sans interface, prise dans la page : sa clarté seule
    im = lire(os.path.join(ENTREE, nom + ".jpg"), None)
    return im[..., :3] @ np.array([.3, .6, .1], np.float32)


def affiche_lieu(nom, h):
    v = lieu(nom)
    H, L = v.shape
    v = flou(v, 2) + .035 * bruit(H, L, 50, 1) + .03 * bruit(H, L, 9, 2, 6, 3)
    teintes = np.stack([hexa(c) for c in "#14201f #22383a #3a5a55 #6d8a72 #aeb48c #ddcb9c #ecdcb2".split()])
    c = teintes[np.digitize(v, [.14, .24, .35, .47, .58, .69])]
    return flou(c, 1) * (1 + .05 * bruit(H, L, 6, 3, 9, 2)[..., None]), 62


def gravure_lieu(nom, h):
    v = lieu(nom)
    H, L = v.shape
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    v = np.clip((v - .16) / .5, 0, 1)
    ciel = flou((flou(v, 4) > .8).astype(np.float32), 3)
    phase = (y + 7 * bruit(H, L, 90, 4)) / 6.5
    encre = (v + .12 * bruit(H, L, 4, 5, 3, 2) < .1 + .8 * np.abs((phase % 1) * 2 - 1)).astype(np.float32) * (1 - ciel)
    encre = flou(encre, 1)[..., None]
    return hexa("#d8cfb6") * (1 - encre) + hexa("#16191a") * encre, 55


def vue(nom, h):  # une vue du jeu telle quelle, pour les maquettes
    return lire(os.path.join(ENTREE, nom + ".jpg"), None)[..., :3], 52


def papier(nom, h):  # une feuille vieillie : fibres, taches, plis de la feuille pliée en huit, bords brunis
    H, L = 900, 1400
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    v = .93 + .035 * bruit(H, L, 260, 1) + .025 * bruit(H, L, 4, 2, 4, 2) + .012 * np.random.default_rng(3).normal(size=(H, L)).astype(np.float32)
    for p, a in ((x / L, .25), (x / L, .5), (x / L, .75), (y / H, .5)):
        d = (p - a) * (L if p is not y / H else H) + 1.5 * bruit(H, L, 90, int(a * 100))
        v += .05 * np.exp(-((d - 1.5) / 1.6) ** 2) - .09 * np.exp(-((d + 1.2) / 2.2) ** 2) - .02 * np.exp(-(d / 40) ** 2)
    bord = np.minimum(np.minimum(x, L - x), np.minimum(y, H - y)) + 26 * bruit(H, L, 120, 5)
    v -= .16 * np.exp(-np.clip(bord, 0, None) / 38)
    tache = np.clip((bruit(H, L, 200, 9) - .45) * 14, 0, 1)
    v -= .035 * tache + .05 * tache * (1 - tache) * 4
    clair, brun = hexa("#e3d8bb"), hexa("#7a5e3a")
    return brun + (clair - brun) * np.clip(v, 0, 1.02)[..., None], 62


def feuille(nom, h):  # « 640x760-23 » : une feuille froissée, tachée, déchirée, à sa taille exacte ; « fond » dans le nom : sans déchirure
    taille, graine = nom.replace("fond", "").split("-")
    L, H = map(int, taille.split("x"))
    g, r = int(graine), np.random.default_rng(int(graine))
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    # Froissée : des facettes qui prennent la lumière d'un seul côté, des arêtes usées.
    plis = sum(np.abs(bruit(H, L, p, g + i, 1, 2)) * p for i, p in enumerate((330, 170, 80)))
    gy, gx = np.gradient(flou(plis, 5))
    v = .84 + .1 * np.clip((gx + .8 * gy) / 3.2, -1, 1) + .07 * bruit(H, L, 240, g + 5) + .05 * bruit(H, L, 5, g + 6, 5, 2) + .025 * r.normal(size=(H, L)).astype(np.float32)
    arete = sum(np.exp(-(np.abs(bruit(H, L, p, g + i, 1, 2)) * p / 1.1) ** 2) * a for i, (p, a) in enumerate(((330, 1), (170, .7), (80, .3))))
    v += .1 * arete * (.4 + bruit(H, L, 30, g + 7))
    # Pliée en quatre, longtemps, dans une poche : le pli a blanchi puis noirci.
    for p, a, n in ((x, .5, L), (y, .34, H), (y, .67, H)):
        d = p - a * n + 5 * bruit(H, L, 200, g + 8 + int(a * 50))
        v += .16 * np.exp(-((d - 2) / 2.2) ** 2) - .3 * np.exp(-((d + 2) / 2.6) ** 2) * (.6 + .6 * bruit(H, L, 40, g + 9)) - .07 * np.exp(-(d / 34) ** 2)
    # Eau séchée : le liseré est plus sombre que la tache.
    for i in range(4):
        cx, cy, ray = r.uniform(0, L), r.uniform(0, H), r.uniform(.1, .26) * min(L, H)
        d = np.hypot(x - cx, (y - cy) * r.uniform(.8, 1.3)) / ray + .3 * bruit(H, L, 120, g + 20 + i)
        v -= .05 * np.clip((1 - d) * 9, 0, 1) + .24 * np.exp(-((d - 1) / .03) ** 2) * (.6 + .5 * bruit(H, L, 60, g + 30 + i))
    piqure = np.zeros((H, L), np.float32)  # des piqûres d'humidité, rondes et rares
    for _ in range(int(L * H / 9000)):
        cx, cy, ray = r.integers(L), r.integers(H), r.uniform(1, 2.2) ** 2
        k = int(ray * 3) + 1
        s = np.s_[max(cy - k, 0):cy + k, max(cx - k, 0):cx + k]
        piqure[s] = np.maximum(piqure[s], r.uniform(.25, .8) * np.exp(-(((x[s] - cx) ** 2 + (y[s] - cy) ** 2) / ray ** 2)))
    bord = np.minimum(np.minimum(x, L - x), np.minimum(y, H - y)) - 9 + 13 * bruit(H, L, 46, g + 42, 1, 5) + 9 * bruit(H, L, 240, g + 43)
    for _ in range(5):  # des déchirures qui entrent dans la feuille
        cote, s, prof = r.integers(4), r.uniform(.12, .88), r.uniform(26, 78)
        u, w = [(x - s * L, y), (x - s * L, H - y), (y - s * H, x), (y - s * H, L - x)][cote]
        bord = np.minimum(bord, np.abs(u + 9 * bruit(H, L, 34, g + 44) + .25 * w) - 9 * np.clip(1 - w / prof, 0, 1) + 60 * (w > prof))
    v -= .3 * np.exp(-np.clip(bord, 0, None) / 30)
    v -= .2 * np.clip((bruit(H, L, 420, g + 52, 1, 5) - .3) * 2, 0, 1)
    clair, brun = hexa("#e0d2ad"), hexa("#4a3620")
    c = brun + (clair - brun) * np.clip(v, 0, 1.05)[..., None]
    c = c * (1 - .62 * piqure[..., None]) + hexa("#6b3d1c") * .62 * piqure[..., None]
    if nom.endswith("fond"):
        return c, 60
    fibre = np.clip(1 - np.abs(bord - 3) / 4.5, 0, 1) * (.5 + .5 * bruit(H, L, 5, g + 53))
    c = c * (1 - fibre[..., None]) + hexa("#ece2c6") * fibre[..., None]
    return np.dstack([c, np.clip(bord / 1.6, 0, 1)]), 66


def encre_usee(nom, h):  # ce qui reste d'une encre : opaque où elle tient, trouée où elle s'est écaillée
    H, L = 720, 1280
    v = .97 + .2 * bruit(H, L, 170, 1) + .12 * bruit(H, L, 3, 2, 7, 2)
    v -= 1.3 * np.clip((bruit(H, L, 9, 3, 1.6, 4) - .6) * 6, 0, 1) * np.clip(bruit(H, L, 130, 4) + .55, 0, 1)
    v -= .6 * np.clip((bruit(H, L, 2, 5, 60, 1) - .93) * 12, 0, 1)
    return np.dstack([np.ones((H, L, 3), np.float32), np.clip(v, 0, 1)]), 60


def ecaille(nom, h):  # à poser sur une impression : les éclats où l'on revoit le papier, les frottements, la crasse
    H, L = 1080, 1920
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    n = bruit(H, L, 60, 1, 1, 6)
    a = np.clip((n - .64) * 12, 0, 1) + .5 * np.clip((bruit(H, L, 3, 2, 50, 1) - .94) * 14, 0, 1) + .8 * np.clip((bruit(H, L, 6, 3, 1, 3) - .62) * 8, 0, 1) * np.clip(bruit(H, L, 200, 4) + .3, 0, 1)
    for p, q, m in ((x, .33, L), (x, .66, L), (y, .5, H)):
        d = np.abs(p - q * m + 7 * bruit(H, L, 220, int(q * 100)))
        a += np.clip(1.2 - d / 5, 0, 1) * np.clip(bruit(H, L, 24, 6) + .55, 0, 1)
    return np.dstack([np.broadcast_to(hexa("#c9ba94"), (H, L, 3)) * (1 + .06 * bruit(H, L, 30, 7))[..., None], np.clip(a, 0, 1) * .75]), 55


def bureau(nom, h):  # des planches de table, sombres et usées
    H, L = 1080, 1920
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    rang = (y // 216).astype(int)
    veine = bruit(H, L, 14, 1, 26, 4) * .5 + .35 * np.sin((y + 26 * bruit(H, L, 240, 2, 3)) / 5.5) * (.5 + .5 * bruit(H, L, 200, 3, 4))
    v = .42 + .16 * veine + np.array([.02, -.05, .05, -.02, .03])[rang] + .1 * np.clip(bruit(H, L, 300, 4), 0, 1)
    v = v - .4 * np.exp(-((y % 216) / 3.2) ** 2) - .06 * np.clip((bruit(H, L, 3, 6, 40, 1) - .8) * 8, 0, 1)
    v -= .38 * ((x / L - .5) ** 2 + (y / H - .5) ** 2)
    noir, clair = hexa("#14100c"), hexa("#8a6440")
    return noir + (clair - noir) * np.clip(v, 0, 1)[..., None], 55


def mur(nom, h):  # l'enduit vert du quartier, écaillé : ce sur quoi l'affiche est collée
    H, L = 1080, 1920
    v = .5 + .16 * bruit(H, L, 300, 1) + .1 * bruit(H, L, 18, 2, 1, 5) + .02 * np.random.default_rng(3).normal(size=(H, L)).astype(np.float32)
    n = bruit(H, L, 170, 7, 1, 6)
    trou = np.clip((n - .2) * 30, 0, 1)
    arete = np.exp(-((n - .2) / .02) ** 2)
    y, x = np.mgrid[0:H, 0:L].astype(np.float32)
    coule = np.clip(bruit(H, L, 40, 8, .04, 3), 0, 1)
    enduit = hexa("#18251f") + (hexa("#5d7f6d") - hexa("#18251f")) * np.clip(v - .22 * coule, 0, 1)[..., None]
    brut = hexa("#1c1f1c") + (hexa("#8f8f7f") - hexa("#1c1f1c")) * np.clip(v * .9 + .1 * bruit(H, L, 7, 9), 0, 1)[..., None]
    c = enduit * (1 - trou[..., None]) + brut * trou[..., None] + (.12 * arete)[..., None]
    return c * (1 - .7 * ((x / L - .5) ** 2 + (y / H - .5) ** 2))[..., None], 50


for d in DEMANDES:
    style, nom, *reste = d.split(":")
    a, q = globals()[style](nom, None)
    if reste:  # réduit par moyenne de blocs, puis à la taille demandée
        h = int(reste[0])
        k = max(1, a.shape[0] // h)
        a = flou(a, a.shape[0] / h / 2.6)
        H, L = a.shape[:2]
        yy, xx = (np.arange(h) * H / h).astype(int), (np.arange(round(L * h / H)) * H / h).astype(int)
        a = a[yy][:, xx]
    ecrire(a, f"{style}-{nom}", q)
