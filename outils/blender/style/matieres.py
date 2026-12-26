# Les matières de tout le jeu, fabriquées par calcul (aucune photo) : une image de couleur et un relief par matière, plus trois masques.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/style/matieres.py
#   ... -- --taille 1024 --controle <dossier>     autre finesse ; planche de contrôle en PNG
#
# Produit dans src/style/images/ : couches.webp (couleurs empilées, une matière sous l'autre), reliefs.webp (reliefs puis masques, en
# gris, sur deux colonnes) et moyennes.json. L'ordre, l'échelle et la couche du dessous sont dans src/style/style.json. Une image WebP ne
# dépasse pas 16 383 points : 21 matières de 768 est le maximum. Toute image se répète sans raccord.
# L'usure, la mousse et la ligne de crue ne sont pas peintes ici : la page les calcule en direct à partir des masques.
import bpy, json, os, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from reglages import COUCHES, RACINE, TEXTURES, option          # noqa: E402

SORTIE = os.path.join(RACINE, 'src', 'style', 'images')
N = option('--taille', TEXTURES['taille'])
QUALITE = option('--qualite', TEXTURES['qualite'])
Y, X = np.mgrid[0:N, 0:N] / N                                   # y vers le bas, comme l'image


# --- Bruits qui se répètent ------------------------------------------------------------------------------------------------
def spectre(graine, pente, bas=1, haut=None, etire=(1, 1)):
    """Bruit fractal périodique, ramené entre 0 et 1 à parts égales : un seuil s couvre exactement une fraction 1 - s de l'image."""
    alea = np.random.default_rng(graine)
    fx, fy = np.meshgrid(np.fft.fftfreq(N) * N * etire[0], np.fft.fftfreq(N) * N * etire[1])
    f = np.hypot(fx, fy)
    amp = np.where((f >= bas) & (f <= (haut or N)), 1 / np.maximum(f, 1) ** pente, 0)
    b = np.fft.ifft2(np.fft.fft2(alea.standard_normal((N, N))) * amp).real
    return egaliser(b)


def egaliser(b):
    r = np.empty(b.size, np.float32)
    r[np.argsort(b, axis=None, kind='stable')] = np.linspace(0, 1, b.size)
    return r.reshape(b.shape)


def cellules(graine, nx, ny, gigue=0.9, deforme=None):
    """Voronoï périodique : distance au plus proche germe, écart au second (0 sur les joints), numéro tiré au sort de la cellule."""
    alea = np.random.default_rng(graine)
    gx, gy, num = alea.random((ny, nx)) * gigue, alea.random((ny, nx)) * gigue, alea.random((ny, nx))
    x, y = X * nx, Y * ny
    if deforme is not None:
        x, y = x + deforme[0], y + deforme[1]
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    d1, d2, quoi = np.full((N, N), 9.0), np.full((N, N), 9.0), np.zeros((N, N))
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            cx, cy = (ix + dx) % nx, (iy + dy) % ny
            d = np.hypot(ix + dx + gx[cy, cx] - x, iy + dy + gy[cy, cx] - y)
            pres = d < d1
            d2 = np.where(pres, d1, np.minimum(d2, d))
            quoi = np.where(pres, num[cy, cx], quoi)
            d1 = np.minimum(d1, d)
    return d1, d2 - d1, quoi


def flou(b, r):
    fx, fy = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N))
    return np.fft.ifft2(np.fft.fft2(b) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2))).real


marche = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
melange = lambda a, b, t: a + (b - a) * t[..., None] if np.ndim(t) == 2 else a + (b - a) * t
hexa = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
plein = lambda h: np.broadcast_to(hexa(h), (N, N, 3)).copy()
PX = N / 1024                                                   # les épaisseurs sont pensées à 1024 pixels


def finir(coul, relief, force=1.0, creux=0.5):
    """Le relief est peint dans la couleur : la page n'a pas de lumière en direct. Jour venu d'en haut, creux assombris."""
    pente = np.roll(relief, 1, 0) - np.roll(relief, -1, 0)      # un bord qui regarde vers le haut de l'image prend le jour
    cote = (np.roll(relief, 1, 1) - np.roll(relief, -1, 1)) * 0.35
    ombre = 1 - np.clip((pente + cote) * 6 * force / PX, -0.4, 0.4)
    trou = np.clip((flou(relief, 7 * PX) - relief) * 2.2 * creux, -0.12, 0.45)
    return np.clip(coul * (ombre * (1 - trou))[..., None], 0, 1), np.clip(relief, 0, 1)


def fissures(graine, n, largeur):
    d = (spectre(graine + 1, 1.6, 2) - 0.5) * 0.9, (spectre(graine + 2, 1.6, 2) - 0.5) * 0.9
    _, ecart, _ = cellules(graine, n, n, deforme=d)
    return 1 - marche(0, largeur * n / 4, ecart)


# --- Les matières ------------------------------------------------------------------------------------------------------------
# Une matière teintée est peinte en gris clair (moyenne 0,72 à l'écran) : la page la multiplie par la teinte voulue.
def enduit():
    gros, fin = spectre(1, 1.7), spectre(2, 0.8, 8)
    f = fissures(5, 3, 0.035) * marche(0.45, 0.75, spectre(6, 2))
    h = 0.62 + 0.10 * (gros - 0.5) + 0.05 * (fin - 0.5) - 0.35 * f
    c = plein('#BBBAB2') * (0.86 + 0.26 * gros)[..., None]
    c = melange(c, plein('#8F9384'), 0.55 * marche(0.62, 0.95, spectre(3, 1.9, etire=(1, 0.35))))      # auréoles d'humidité
    c = melange(c, plein('#5E6257'), 0.8 * f)
    return finir(c, h, 1.2)


def appareil(rangs, colonnes, joint, graine, gigue):
    """Briques, dalles ou carreaux : numéro de l'élément, distance au bord du joint (0 dans le joint, 1 au cœur)."""
    y = Y * rangs + (spectre(graine, 1.8, 2) - 0.5) * gigue
    r = np.floor(y).astype(int) % rangs
    x = X * colonnes + 0.5 * (r % 2) + (spectre(graine + 1, 1.8, 2) - 0.5) * gigue
    k = np.floor(x).astype(int) % colonnes
    num = np.random.default_rng(graine + 2).random((rangs, colonnes))[r, k]
    bx, by = np.abs(x % 1 - 0.5), np.abs(y % 1 - 0.5)
    ratio = rangs / colonnes
    bord = np.minimum((0.5 - bx) * ratio, 0.5 - by)
    return num, marche(joint * 0.5, joint * 1.6, bord)


def brique():
    """La brique grise de Canton, longue et mince, à joints fins et clairs."""
    num, b = appareil(32, 8, 0.07, 10, 0.12)                                                            # 2 m : 25 × 6 cm
    grain, tache = spectre(13, 0.9, 6), spectre(14, 1.8)
    b = b * marche(0.02, 0.2, grain + 0.1)
    h = 0.35 + 0.35 * b + 0.12 * (grain - 0.5) + 0.12 * (num - 0.5) * b
    c = melange(plein('#5C6666'), plein('#8B9490'), num)
    c = melange(c, plein('#454C4B'), 0.6 * marche(0.8, 1.0, num))
    c = melange(plein('#A6A79B'), c * (0.8 + 0.4 * grain)[..., None], b)
    return finir(c * (0.85 + 0.3 * tache)[..., None], h, 1.3, 0.8)


def beton():
    gros, fin = spectre(20, 1.6), spectre(21, 0.7, 12)
    bulles, _, n = cellules(22, 48, 48)
    trous = (1 - marche(0.05, 0.16, bulles)) * (n > 0.72)
    f = fissures(24, 2, 0.02) * marche(0.35, 0.6, spectre(25, 2))
    banche = np.minimum(np.abs((Y * 4) % 1 - 0.5) * 2, 1)                                               # traces des planches de coffrage
    h = 0.6 + 0.1 * (gros - 0.5) + 0.06 * (fin - 0.5) - 0.3 * trous - 0.35 * f - 0.05 * marche(0.96, 1, banche)
    c = melange(plein('#6B7268'), plein('#9BA294'), 0.25 + 0.5 * gros + 0.25 * fin)
    c = melange(c, plein('#4F564B'), 0.6 * marche(0.7, 1, spectre(26, 1.9, etire=(1, 0.3))))
    return finir(melange(c, plein('#3E443C'), 0.8 * f), h, 1.2)


def bois():
    """Six planches de 33 cm pour 2 m, le fil dans le sens de la largeur de l'image."""
    r = np.floor(Y * 6).astype(int) % 6
    alea = np.random.default_rng(30)
    dec, ton = alea.integers(0, N, 6)[r], alea.random(6)[r]
    fil = spectre(31, 1.1, 2, etire=(1, 0.05))
    veine = np.take_along_axis(fil, (np.arange(N)[None, :] + dec) % N, 1)
    noeud, _, n = cellules(33, 5, 6)
    noeud = (1 - marche(0.05, 0.2, noeud)) * (n > 0.6)
    fente = marche(0.93, 0.99, np.take_along_axis(spectre(34, 1.3, 2, etire=(1, 0.03)), (np.arange(N)[None, :] + dec) % N, 1))
    joint = 1 - marche(0.0, 0.035, 0.5 - np.abs((Y * 6) % 1 - 0.5))
    h = 0.6 + 0.22 * (veine - 0.5) - 0.3 * fente - 0.5 * joint - 0.1 * noeud
    c = plein('#B9B4A8') * (0.72 + 0.34 * veine + 0.14 * ton)[..., None]
    c = melange(c, plein('#5B5348'), np.clip(0.75 * fente + 0.9 * joint + 0.7 * noeud, 0, 1))
    return finir(c, h, 1.0)


def tole():
    """Tôle peinte, plate : la peinture seule ; la rouille vient d'une autre couche, en direct."""
    gros, fin = spectre(40, 1.8), spectre(41, 0.8, 10)
    cloque, _, n = cellules(42, 26, 26)
    cloque = (1 - marche(0.1, 0.42, cloque)) * (n > 0.7)
    h = 0.6 + 0.05 * (gros - 0.5) + 0.04 * (fin - 0.5) + 0.12 * cloque
    c = plein('#B9BAB4') * (0.86 + 0.2 * gros + 0.08 * fin)[..., None]
    return finir(melange(c, plein('#8A7664'), 0.35 * marche(0.6, 1, spectre(43, 1.6, etire=(1, 0.2)))), h, 1.0)


def tuile():
    """Terre cuite des tuiles, des jarres et du fourneau : grain fin, taches de cuisson, croûte de lichen."""
    gros, moyen, fin = spectre(45, 1.8), spectre(46, 1.1, 5), spectre(47, 0.6, 16)
    lichen = marche(0.80, 0.90, 0.6 * moyen + 0.4 * fin)
    h = 0.55 + 0.10 * (moyen - 0.5) + 0.12 * (fin - 0.5) + 0.12 * lichen
    c = melange(plein('#4A4742'), plein('#8A7766'), 0.45 * gros + 0.35 * moyen + 0.2 * fin)
    return finir(melange(c, plein('#8C9280'), 0.55 * lichen), h, 1.1)


def rouille():
    gros, moyen, fin = spectre(50, 1.7), spectre(51, 1.1, 5), spectre(52, 0.6, 20)
    ecaille = fissures(53, 14, 0.08) * marche(0.3, 0.7, moyen)
    h = 0.5 + 0.2 * (moyen - 0.5) + 0.16 * (fin - 0.5) - 0.22 * ecaille
    c = melange(plein('#3F2A22'), plein('#7D4A36'), marche(0.15, 0.7, 0.6 * gros + 0.4 * moyen))
    c = melange(c, plein('#93603F'), 0.75 * marche(0.72, 0.98, 0.5 * moyen + 0.5 * fin))
    return finir(melange(c, plein('#2C211D'), 0.6 * ecaille), h, 1.3, 0.8)


def dalle():
    """Le granit des dalles du quai : la dalle elle-même, sans joint (les joints sont dans le modèle)."""
    gros, moyen, grain = spectre(60, 1.8), spectre(61, 1.1, 4), spectre(62, 0.3, 40)
    f = fissures(64, 2, 0.02) * marche(0.3, 0.5, spectre(65, 2))
    pique, _, n = cellules(66, 60, 60)
    pique = (1 - marche(0.1, 0.35, pique)) * (n > 0.5)
    h = 0.6 + 0.16 * (moyen - 0.5) + 0.08 * (grain - 0.5) - 0.14 * pique - 0.4 * f
    c = melange(plein('#5E665F'), plein('#8D9389'), 0.5 * gros + 0.3 * moyen + 0.2 * grain)
    return finir(melange(c, plein('#333A34'), 0.85 * f), h, 1.3, 0.8)


def vase():
    """La vase grise de la crue, séchée en plaques, humide dans les fentes."""
    d = (spectre(70, 1.7, 2) - 0.5) * 0.7, (spectre(71, 1.7, 2) - 0.5) * 0.7
    _, e1, n1 = cellules(72, 11, 11, deforme=d)
    _, e2, _ = cellules(73, 30, 30, deforme=d)
    f = np.maximum(1 - marche(0, 0.12, e1), 0.55 * (1 - marche(0, 0.10, e2)) * marche(0.4, 0.8, spectre(74, 1.8)))
    grain, gros = spectre(75, 0.8, 10), spectre(76, 1.8)
    h = 0.6 + 0.12 * (n1 - 0.5) + 0.08 * (grain - 0.5) - 0.5 * f + 0.06 * marche(0.1, 0.5, e1)
    c = melange(plein('#565A4E'), plein('#7D7F70'), 0.5 * gros + 0.3 * n1 + 0.2 * grain)
    return finir(melange(c, plein('#2E332B'), 0.9 * f), h, 1.4, 0.9)


def mousse():
    gros, moyen = spectre(80, 1.6), spectre(81, 1.0, 6)
    t, _, n = cellules(82, 70, 70)
    touffe = 1 - marche(0.0, 0.75, t)
    h = 0.35 + 0.4 * touffe + 0.25 * (moyen - 0.5)
    c = melange(plein('#26351F'), plein('#56713A'), np.clip(0.55 * touffe + 0.45 * moyen, 0, 1))
    c = melange(c, plein('#7F8F4A'), 0.5 * marche(0.75, 1, 0.5 * gros + 0.5 * n))
    return finir(c, h, 1.6, 1.0)


def toile():
    trame = 0.5 + 0.25 * np.sin(2 * np.pi * 170 * X) + 0.25 * np.sin(2 * np.pi * 170 * Y)
    pli, gros = spectre(90, 2.0, 2, etire=(1, 0.3)), spectre(91, 1.7)
    h = 0.5 + 0.3 * (pli - 0.5) + 0.08 * (trame - 0.5)
    c = plein('#BCB8A8') * (0.70 + 0.30 * pli + 0.12 * (trame - 0.5))[..., None]
    return finir(melange(c, plein('#6B6A58'), 0.65 * marche(0.55, 1, gros)), h, 0.9)


def verre():
    """Verre coloré ou glaçure sales : presque lisse, fêlures fines, poussière au bord des coulures."""
    gros, coul = spectre(103, 1.8), spectre(105, 1.3, 2, etire=(0.12, 1))
    f = fissures(101, 3, 0.012) * marche(0.55, 0.75, spectre(102, 2))
    c = plein('#C3C6BC') * (0.72 + 0.34 * gros)[..., None]
    c = melange(c, plein('#8E8C7C'), 0.5 * marche(0.55, 1, coul))
    return finir(melange(c, plein('#4E5347'), 0.8 * f), 0.6 + 0.06 * (gros - 0.5) - 0.2 * f, 0.7)


def feuille():
    """Une feuille par unité d'image : nervure au milieu (x = 0,5), base en bas ; le bord est taillé dans le modèle."""
    cote = np.abs(X - 0.5) * 2
    nerv = 1 - marche(0, 0.05, cote)
    lat = (1 - marche(0.0, 0.10, np.abs(((Y * 9 + cote * 2.2) % 1) - 0.5))) * 0.6 * (1 - marche(0.75, 1, cote))
    gros, fin = spectre(110, 1.7), spectre(111, 0.9, 8)
    c = melange(plein('#33502B'), plein('#5F8038'), 0.45 * gros + 0.35 * fin + 0.2 * (1 - cote))
    c = melange(c, plein('#9AA85A'), np.clip(0.75 * nerv + 0.4 * lat, 0, 1))
    c = melange(c, plein('#7A6A35'), 0.8 * marche(0.86, 1, fin * 0.6 + cote * 0.4))                      # bords roussis
    return finir(c, 0.5 + 0.15 * nerv + 0.1 * lat, 0.8)


def ecorce():
    """Écorce pâle des racines du figuier, fil dans la hauteur de l'image."""
    fil, gros, fin = spectre(120, 1.2, 2, etire=(0.12, 1)), spectre(121, 1.7), spectre(122, 0.8, 10)
    lent = marche(0.9, 1, spectre(123, 1.2, 4, etire=(1, 0.2)))
    h = 0.5 + 0.35 * (fil - 0.5) + 0.1 * (fin - 0.5) + 0.1 * lent
    c = melange(plein('#4A443A'), plein('#8C8470'), 0.6 * fil + 0.25 * gros + 0.15 * fin)
    return finir(melange(c, plein('#A39A80'), 0.4 * lent), h, 1.4, 0.8)


def vannerie():
    """Bambou tressé : brins de 2,5 cm qui passent dessus, dessous."""
    n = 40
    a, b = X * n, Y * n
    dessus = (np.floor(a) + np.floor(b)) % 2
    bx, by = np.abs(a % 1 - 0.5) * 2, np.abs(b % 1 - 0.5) * 2
    brin = np.where(dessus == 1, np.sqrt(np.clip(1 - by ** 2 * 0.95, 0, 1)) * (0.75 + 0.25 * (1 - bx ** 2)), np.sqrt(np.clip(1 - bx ** 2 * 0.95, 0, 1)) * (0.75 + 0.25 * (1 - by ** 2)))
    num = np.random.default_rng(130).random((n, n))[np.floor(b).astype(int) % n, np.floor(a).astype(int) % n]
    c = plein('#C2B690') * (0.35 + 0.65 * brin + 0.12 * (num - 0.5))[..., None]
    return finir(c, 0.2 + 0.6 * brin, 0.5, 0.4)


def acier():
    """Acier usiné ou tôle nue : traits de lime dans la largeur, piqûres, lustre aux endroits touchés."""
    trait, gros, fin = spectre(140, 0.9, 6, etire=(1, 0.05)), spectre(141, 1.8), spectre(142, 0.7, 16)
    pique, _, n = cellules(143, 44, 44)
    pique = (1 - marche(0.06, 0.28, pique)) * (n > 0.78)
    h = 0.6 + 0.07 * (trait - 0.5) + 0.05 * (fin - 0.5) - 0.2 * pique
    c = plein('#A6A9A6') * (0.70 + 0.22 * gros + 0.18 * trait)[..., None]
    return finir(melange(c, plein('#4E4138'), 0.7 * pique), h, 0.8)


def faience():
    """Carreaux de faïence blanche de 12,5 cm, joints gris, éclats ; le carreau tombé laisse voir l'enduit."""
    n = 8
    a, b = X * n, Y * n
    j = np.minimum(np.minimum(a % 1, 1 - a % 1), np.minimum(b % 1, 1 - b % 1))
    joint = 1 - marche(0.02, 0.05, j)
    num = np.random.default_rng(150).random((n, n))[np.floor(b).astype(int) % n, np.floor(a).astype(int) % n]
    f, gros = fissures(151, 5, 0.012) * marche(0.45, 0.65, spectre(152, 1.8)), spectre(153, 1.7)
    h = 0.65 + 0.05 * (num - 0.5) - 0.35 * joint - 0.15 * f
    c = plein('#C9CDC2') * (0.80 + 0.14 * num + 0.14 * gros)[..., None]
    return finir(melange(c, plein('#4C5047'), np.clip(0.8 * joint + 0.7 * f, 0, 1)), h, 0.9)


def peau():
    """Peau grise et tirée, marbrée de veines sombres, pores et ridules, quelques meurtrissures : une vieille peau sans sang."""
    gros, moyen, fin = spectre(160, 2.2), spectre(161, 1.5, 5), spectre(162, 0.4, 60)
    d = [(spectre(g, 2.6, 1) - 0.5) * a for g, a in ((163, 2.2), (164, 2.2))]
    _, v1, _ = cellules(165, 5, 5, deforme=d)
    _, v2, _ = cellules(169, 11, 11, deforme=(d[1] * 2, d[0] * 2))
    veine = flou(np.clip((1 - marche(0.0, 0.07, v1)) + 0.6 * (1 - marche(0.0, 0.09, v2)), 0, 1), 2.5 * PX) * marche(0.35, 0.75, spectre(166, 1.8))
    ride = flou(np.abs(spectre(167, 1.1, 14, etire=(0.35, 1)) - 0.5) * 2, 0.8 * PX)
    ride = 1 - marche(0.0, 0.22, ride)
    h = 0.55 + 0.12 * (moyen - 0.5) + 0.06 * (fin - 0.5) - 0.07 * ride + 0.09 * veine
    c = melange(plein('#77725F'), plein('#A39C85'), 0.5 * gros + 0.35 * moyen + 0.15 * fin)
    c = melange(c, plein('#55615E'), 0.65 * veine)
    c = melange(c, plein('#6A4B45'), 0.55 * marche(0.80, 1, spectre(168, 2.2, 2)))
    return finir(c, h, 0.55, 0.7)


def plaque():
    """Plaques de la mutation : une corne claire, fendue en pans irréguliers, la chair sombre au fond des fentes."""
    d = [(spectre(g, 2.5, 1) - 0.5) * 1.6 for g in (170, 171)]
    _, fente, num = cellules(172, 8, 8, deforme=d)
    _, petite, _ = cellules(173, 24, 24, deforme=(d[1] * 2, d[0] * 2))
    creux = 1 - marche(0.03, 0.16, fente)
    fil = (1 - marche(0.0, 0.08, petite)) * marche(0.45, 0.7, spectre(176, 1.6))
    strie, gros, fin = spectre(177, 1.0, 8, etire=(0.2, 1)), spectre(174, 1.8), spectre(175, 0.6, 24)
    h = 0.30 + 0.45 * np.sqrt(np.clip(fente, 0, 1)) + 0.10 * (num - 0.5) + 0.06 * (strie - 0.5) + 0.03 * (fin - 0.5) - 0.20 * creux - 0.07 * fil
    c = melange(plein('#968E75'), plein('#CDC7AF'), 0.35 * gros + 0.30 * num + 0.25 * strie + 0.10 * fin)
    c = melange(c, plein('#3B302A'), np.clip(0.92 * creux + 0.45 * fil, 0, 1))
    return finir(c, np.clip(h, 0, 1), 0.7, 0.9)


def coton():
    """Coton tissé serré, lavé cent fois : trame de 2 mm, fils irréguliers, plis marqués, auréoles."""
    n = 128
    a, b = X * n, Y * n
    dessus = (np.floor(a) + np.floor(b)) % 2
    bx, by = np.abs(a % 1 - 0.5) * 2, np.abs(b % 1 - 0.5) * 2
    alea = np.random.default_rng(185)
    chaine, duite = alea.random(n)[np.floor(a).astype(int) % n], alea.random(n)[np.floor(b).astype(int) % n]
    trame = np.where(dessus == 1, (1 - by ** 2) * (0.7 + 0.3 * duite), (1 - bx ** 2) * (0.7 + 0.3 * chaine))
    gros, moyen, fin = spectre(180, 1.9), spectre(181, 1.4, 4), spectre(182, 0.4, 60)
    pli = np.abs(spectre(183, 2.4, 2, etire=(1, 0.4)) - 0.5) * 2
    pli = flou(1 - marche(0.0, 0.12, pli), 3 * PX) * marche(0.3, 0.7, spectre(186, 1.8))
    h = 0.45 + 0.13 * trame + 0.10 * (moyen - 0.5) + 0.16 * pli
    c = plein('#A8A79C') * (0.68 + 0.14 * trame + 0.16 * gros + 0.10 * moyen + 0.05 * fin)[..., None]
    c = melange(c, plein('#C4C2B4'), 0.35 * pli)
    c = melange(c, plein('#6B6250'), 0.45 * marche(0.72, 1, spectre(184, 2.1, 2)))
    return finir(c, h, 0.6, 0.5)


def cheveux():
    """Cheveux gras et ternes, collés en mèches, le fil dans la hauteur de l'image."""
    meche, fil, gros = spectre(190, 1.0, 5, etire=(0.10, 1)), spectre(191, 0.5, 30, etire=(0.04, 1)), spectre(192, 1.7)
    h = 0.45 + 0.35 * (meche - 0.5) + 0.20 * (fil - 0.5)
    c = melange(plein('#2A2825'), plein('#6B675E'), 0.35 * meche + 0.4 * fil + 0.25 * gros)
    return finir(c, h, 1.0, 0.8)


def masques():
    """Taches larges ; taches fines ; coulures verticales. Égalisés : la page règle la surface touchée par un simple seuil."""
    taches = egaliser(0.8 * spectre(200, 1.75, 2) + 0.2 * spectre(201, 0.9, 12))
    fines = egaliser(0.6 * spectre(202, 1.3, 5) + 0.4 * spectre(203, 0.6, 24))
    coulures = egaliser(spectre(204, 1.2, 2, etire=(0.10, 1)) + 0.25 * spectre(205, 1.6))
    return [taches, fines, coulures]


def ecrire(nom, bandes, qualite):
    """Bandes empilées de haut en bas, valeurs d'écran (0 à 1)."""
    img = np.concatenate(bandes, 0)
    if img.ndim == 2:
        img = np.repeat(img[..., None], 3, 2)
    h, l = img.shape[:2]
    im = bpy.data.images.new(nom, l, h, alpha=False)
    im.pixels.foreach_set(np.concatenate([img[::-1], np.ones((h, l, 1))], 2).astype(np.float32).ravel())
    s = bpy.context.scene
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG' if nom.endswith('png') else 'WEBP'
    s.render.image_settings.color_mode = 'RGB'
    s.render.image_settings.quality = qualite
    chemin = nom if os.path.isabs(nom) else os.path.join(SORTIE, nom)
    im.save_render(chemin, scene=s)
    return os.path.getsize(chemin)


if __name__ == '__main__':
    faites = {nom: globals()[nom]() for nom in COUCHES}         # une fonction par matière, du même nom
    noms = list(COUCHES)
    poids = ecrire('couches.webp', [c for c, _ in faites.values()], QUALITE)
    # Les cases en deux colonnes, deux fois plus petites que les couleurs : à l'œil la même chose, trois fois moins lourd.
    moitie = lambda g: (g[::2, ::2] + g[1::2, ::2] + g[::2, 1::2] + g[1::2, 1::2]) / 4
    gris = [moitie(g) for g in [egaliser(h) for _, h in faites.values()] + masques()]
    poids += ecrire('reliefs.webp', [np.concatenate(gris[i:i + 2], 1) for i in range(0, len(gris), 2)], QUALITE)
    # La couleur moyenne de chaque matière : ce par quoi on la divise pour la teinter.
    json.dump({n: [round(float(v), 4) for v in (c ** 2.2).mean((0, 1))] for n, (c, _) in faites.items()}, open(os.path.join(SORTIE, 'moyennes.json'), 'w', encoding='utf8'), indent=1)
    print('matieres : %d couches de %d px, %d octets' % (len(noms), N, poids))
    if option('--controle', ''):
        planche = [c for c, _ in faites.values()] + [np.repeat(m[..., None], 3, 2) for m in masques()]
        planche = [p[::2, ::2] for p in planche]
        while len(planche) % 6:
            planche.append(np.zeros_like(planche[0]))
        ecrire(os.path.join(os.path.abspath(option('--controle', '')), 'matieres.png'), [np.concatenate(planche[i:i + 6], 1) for i in range(0, len(planche), 6)], 90)
