# Le sang, dessiné ici de toutes pièces, au trait de graveur : giclées image par image, morceaux qui tournent, taches, coulures, traînées, mares et chair à vif.
#
#   python outils/sang.py            (Python ordinaire avec Pillow, numpy et scipy, pas celui de Blender ; trois minutes)
#
# Produit src/objets/modeles/sang.webp, que lisent effets.ts et traces.ts (cases : src/objets/sang.ts). Trois nombres par point, pas une couleur :
#   rouge : la distance au bord, 0,5 sur le bord, plus loin dedans que dehors : le contour reste net de près ;
#   vert : le ton du trait, 0 l'encre, 0,5 le sang, 1 le reflet ;
#   bleu : pour ce qui s'étale, l'instant où ce point est mouillé, 0 au premier contact.
import math, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

LARGE, HAUT = 2048, 2304
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'objets', 'modeles', 'sang.webp')
FIN = 2                       # chaque case se dessine à cette échelle, puis se réduit
planche = np.zeros((HAUT, LARGE, 3))


def cadre(n):
    """x vers la droite, y vers le haut, de -1 à 1."""
    a = (np.arange(n * FIN) + 0.5) / (n * FIN) * 2 - 1
    x, y = np.meshgrid(a, -a)
    return x, y


def bruit(x, y, pas, graine):
    """Bruit lisse de -1 à 1, lu en (x, y), une bosse tous les `pas`."""
    g = np.random.default_rng(graine).uniform(-1, 1, (64, 64))
    return nd.map_coordinates(g, [(y / pas) % 64, (x / pas) % 64], order=3, mode='grid-wrap')


def fuseau(x, y, a, b, ra, rb):
    """Distance à un trait qui va de a (gros de ra) à b (gros de rb)."""
    (ax, ay), (bx, by) = a, b
    dx, dy = bx - ax, by - ay
    t = np.clip(((x - ax) * dx + (y - ay) * dy) / max(dx * dx + dy * dy, 1e-9), 0, 1)
    return np.hypot(x - ax - t * dx, y - ay - t * dy) - (ra + (rb - ra) * t)


def fondre(d, e, k):
    """Réunit deux formes ; à moins de k l'une de l'autre, elles se rejoignent comme deux gouttes."""
    h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
    return e + (d - e) * h - k * h * (1 - h)


def graver(d, x, y, epais, pas, vers, graine):
    """Le ton : l'encre au bord et en tailles du côté de l'ombre, qui suivent le bombé ; un reflet du côté du jour."""
    dedans = np.maximum(-d, 0)
    bombe = nd.gaussian_filter(np.sqrt(np.minimum(dedans / epais, 1)), FIN * 1.6)
    gy, gx = np.gradient(bombe, y[1, 0] - y[0, 0], x[0, 1] - x[0, 0])
    jour = np.clip((-0.55 * gx + 0.83 * gy) * epais * 0.9, -1, 1)
    u = (x * math.cos(vers) + y * math.sin(vers) + 0.35 * epais * bombe + 0.025 * bruit(x, y, 0.21, graine)) / pas
    trait = np.abs(u - np.floor(u) - 0.5) * 2
    ombre = np.clip(0.62 - 0.9 * jour - 0.72 * bombe + 0.2 * bruit(x, y, 0.13, graine + 1), 0, 0.85)
    encre = np.maximum(trait < ombre * 0.85, dedans < epais * 0.09)
    reflet = (jour > 0.42 + 0.3 * bruit(x, y, 0.09, graine + 2)) & (dedans > epais * 0.2) & (trait > 0.45)
    return np.where(encre, 0.0, np.where(reflet, 1.0, 0.5))


def ranger(px, py, n, d, ton, instant=None):
    """Réduit la case et la pose sur la planche ; la distance se compte en points : seize de part et d'autre du bord."""
    petit = lambda v: v.reshape(n, FIN, n, FIN).mean(axis=(1, 3))
    pleine = d < 0
    loin = (nd.distance_transform_edt(pleine) - nd.distance_transform_edt(~pleine)) / FIN
    # Rien ne touche le bord de la case : la voisine n'y baverait pas.
    marge = np.minimum.reduce([np.arange(n)[None, :] + np.zeros((n, 1)), np.arange(n)[:, None] + np.zeros((1, n))])
    marge = np.minimum(marge, marge[::-1, ::-1])
    rouge = np.clip(0.5 + petit(loin) / 32, 0, 1)
    rouge = np.where(marge < 3, np.minimum(rouge, 0.3), rouge)
    # Hors de la forme, le ton et l'instant du bord le plus proche : la réduction ne le salit pas.
    proche = nd.distance_transform_edt(~pleine, return_distances=False, return_indices=True)
    planche[py:py + n, px:px + n] = np.stack([rouge, petit(ton[tuple(proche)]), petit((np.zeros_like(d) if instant is None else instant)[tuple(proche)])], -1)


# --- Les giclées : trois tirages de huit images. Une nappe déjà déchirée, étirée vers le haut de la case (le sens du tir), dont les filets
# s'allongent, s'effilent, se fendent et se rompent en gouttes inégales.

def giclee(px, py, n, tirage):
    al = np.random.default_rng(130 + tirage)
    x, y = (v * 0.86 for v in cadre(n))
    vers = math.pi / 2 + al.uniform(-0.2, 0.2)
    # Des filets par paquets inégaux, surtout devant ; quelques courts reviennent en arrière. Rien n'est réparti sur le tour.
    paquets = [(vers + al.normal(0, 0.45), al.uniform(0.6, 1.1)) for _ in range(4)] + [(vers + al.choice([-1, 1]) * al.uniform(1.5, 2.6), 0.4)]
    filets = []
    for k in range(21):
        angle, force = paquets[k % 5 if k < 17 else k % 4]
        filets.append(dict(angle=angle + al.normal(0, 0.16), force=min(1.05, force * al.uniform(0.35, 1.05)), gros=al.uniform(0.012, 0.045) * (1.5 if k % 6 == 0 else 1), courbe=al.uniform(-0.6, 0.6),
                           fendu=al.random() < 0.35, phase=al.uniform(0, 9), depart=al.uniform(0, 0.08), rompt=al.uniform(0.25, 0.9)))
    gouttes = [(vers + al.normal(0, 0.75), al.uniform(0.35, 1.1), 0.006 + 0.03 * al.random() ** 3, al.uniform(1.5, 6), al.uniform(0.05, 0.5), al.random()) for _ in range(34)]
    lobes = [(al.uniform(-0.09, 0.09), al.uniform(0.2, 0.46), al.uniform(0.03, 0.07), al.normal(0, 0.4), al.uniform(-0.12, 0.1)) for _ in range(6)]
    wx = x + 0.07 * bruit(x, y, 0.24, tirage + 20) + 0.028 * bruit(x, y, 0.08, tirage + 21)
    wy = y + 0.07 * bruit(x, y, 0.24, tirage + 22) + 0.028 * bruit(x, y, 0.08, tirage + 23)
    for image in range(8):
        t = image / 7.6
        ouvert = 1 - math.exp(-3.0 * (t + 0.3))
        # Serrée d'abord autour du sens du tir, elle s'ouvre ensuite.
        lx = wx * (1 + 0.8 * (1 - t) ** 3)
        d = np.full_like(x, 9.0)
        # La nappe : des lames couchées dans le sens du tir, de plus en plus minces et trouées.
        for ou, long, gros, penche, pied in lobes:
            g = gros * (1.15 - 1.25 * t)
            if g > 0.008:
                a = vers + penche
                bas = (ou * (0.5 + 2 * ouvert), pied - 0.1 + 0.25 * t)
                # Le plus gros au tiers, en pointe aux deux bouts.
                milieu, haut = ((bas[0] + long * k * (0.55 + 0.9 * ouvert) * math.cos(a), bas[1] + long * k * (0.55 + 0.9 * ouvert) * math.sin(a)) for k in (0.35, 1))
                d = fondre(d, np.minimum(fuseau(lx, wy, milieu, bas, g, g * 0.1), fuseau(lx, wy, milieu, haut, g, g * 0.1)), 0.025)
        d = np.maximum(d, 0.012 + 0.09 * t - 0.2 * np.abs(bruit(x * 1.7, y * 0.6, 0.12, tirage + 7)))
        for f in filets:
            def point(s, cote=0.0):
                """Le filet à la part s de sa longueur ; `cote` : l'écart d'une branche."""
                loin = f['force'] * ouvert * (f['depart'] + 0.5 * t * t + s * (0.95 - 0.5 * t * t))
                a = f['angle'] + f['courbe'] * loin + cote + 0.05 * math.sin(7 * s + f['phase'])
                return loin * math.cos(a), -0.1 + loin * math.sin(a) - 0.3 * t * t * (0.4 + s)
            for branche in ((0.0, 0.0), (0.55, 0.2)) if f['fendu'] else ((0.0, 0.0),):
                debut, ecarte = branche
                N = 15
                for i in range(int(debut * N), N):
                    s0, s1 = i / N, (i + 1) / N
                    c0, c1 = (ecarte * max(0, s - debut) * (0.4 + t) for s in (s0, s1))
                    # Gros à la base, en pointe au bout ; des renflements longs, jamais une bille.
                    gros = lambda s: f['gros'] * (1.2 - 0.75 * t) * (1 - s) ** 0.75 * (1 + 0.55 * math.sin(5.3 * s + f['phase'])) + 0.003
                    # Il se rompt là où il est le plus mince.
                    if t > 0.3 and math.sin(9 * s0 + 1.7 * f['phase']) + math.sin(23 * s0 + f['phase']) < 2.6 * (t - 0.3) / f['rompt'] - 1.5:
                        continue
                    d = fondre(d, fuseau(lx, wy, point(s0, c0), point(s1, c1), gros(s0), gros(s1)), 0.012)
        for angle, force, g, long, naissance, sort in gouttes:
            if t < naissance:
                continue
            loin = force * ouvert
            c = (loin * math.cos(angle), -0.1 + loin * math.sin(angle) - 0.4 * t * t * (0.5 + sort))
            # Dans le sens où elle va, qui penche vers le bas à la fin.
            a = math.atan2(math.sin(angle) - 0.9 * t * t, math.cos(angle))
            q = (c[0] - long * g * math.cos(a), c[1] - long * g * math.sin(a))
            d = fondre(d, fuseau(lx, wy, c, q, g * (1.1 - 0.4 * t), g * 0.12), 0.008)
        ranger(px + image * n, py, n, d, graver(d, x, y, 0.06, 0.034, vers + 1.2, tirage))


# --- Les gouttes en vol : quatre tirages de deux images. La tête vers le haut, la queue derrière ; la carte graphique les tourne dans leur sens.

def goutte(px, py, n, tirage, image):
    al = np.random.default_rng(200 + tirage)
    x, y = cadre(n)
    x = x + 0.07 * np.sin(y * 4 + tirage + image * 2.4) + 0.05 * bruit(x, y, 0.5, tirage)
    d = fuseau(x, y, (0, 0.42), (0.05, 0.05), 0.27 + 0.05 * al.random(), 0.12)
    d = fondre(d, fuseau(x, y, (0.05, 0.05), (-0.06, -0.45 - 0.1 * image), 0.09, 0.03), 0.08)
    for k in range(2 + tirage % 2):
        cy = -0.52 - 0.13 * k - 0.05 * image
        d = np.minimum(d, fuseau(x, y, (0.09 * al.normal(), cy), (0.05 * al.normal(), cy - 0.05), 0.055 - 0.01 * k, 0.03))
    if tirage % 2:
        d = fondre(d, fuseau(x, y, (0.2, 0.2), (0.36, -0.02 - 0.12 * image), 0.1, 0.05), 0.09)
    ranger(px, py, n, d, graver(d, x, y, 0.2, 0.12, 0.35, tirage))


# --- Les morceaux : six lambeaux de huit images, un tour complet. De vraies bosses, vues sous un autre angle à chaque image.

def morceau(px, py, n, tirage):
    al = np.random.default_rng(300 + tirage)
    x, y = (v * 1.05 for v in cadre(n))
    boules = []
    p = np.zeros(3)
    sens = al.normal(size=3) * (1, 1, 0.4)
    for _ in range(7):
        sens = sens * 0.6 + al.normal(size=3) * (0.9, 0.9, 0.6)
        boules.append((p.copy(), al.uniform(0.1, 0.3)))
        p = p + sens / np.linalg.norm(sens) * al.uniform(0.17, 0.26)
    centre = np.mean([b[0] for b in boules], axis=0)
    etendue = max(np.linalg.norm(c - centre) + r for c, r in boules)
    axe = al.normal(size=3)
    axe /= np.linalg.norm(axe)
    # Un éclat d'os dans deux morceaux sur trois.
    os_ = (boules[0][0] - centre) * 1.0
    for image in range(8):
        a = image / 8 * 2 * math.pi
        k = np.array([[0, -axe[2], axe[1]], [axe[2], 0, -axe[0]], [-axe[1], axe[0], 0]])
        tour = np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * k @ k
        haut = np.full_like(x, -9.0)
        d = np.full_like(x, 9.0)
        for c, r in boules:
            cx, cy, cz = tour @ (c - centre) * 0.82 / etendue
            r = r * 0.82 / etendue
            e = np.hypot(x - cx, y - cy) - r
            d = fondre(d, e, 0.09)
            haut = np.maximum(haut, np.where(e < 0, cz + np.sqrt(np.maximum(r * r - (x - cx) ** 2 - (y - cy) ** 2, 0)), -9))
        d = d + 0.10 * bruit(x * math.cos(a) + 3, y + a, 0.2, tirage) + 0.05 * bruit(x, y + a, 0.07, tirage + 9)
        # Des filaments arrachés qui traînent.
        for f in range(4):
            c = tour @ (boules[(f * 2) % 7][0] - centre) * 0.82 / etendue
            v = tour @ al_dir(tirage, f)
            d = fondre(d, fuseau(x, y, c[:2], (c[0] + v[0] * 0.42, c[1] + v[1] * 0.42), 0.075, 0.012), 0.05)
        haut = nd.gaussian_filter(np.where(haut < -5, -0.4, haut), 3 * FIN)
        gy, gx = np.gradient(haut, y[1, 0] - y[0, 0], x[0, 1] - x[0, 0])
        jour = np.clip((-0.5 * gx + 0.8 * gy) * 0.75, -1, 1)
        u = (x * 0.8 + y * 0.6 + 0.6 * haut + 0.09 * bruit(x, y, 0.2, tirage)) / 0.085
        trait = np.abs(u - np.floor(u) - 0.5) * 2
        ton = np.where((trait < np.clip(0.3 - 0.95 * jour + 0.15 * bruit(x, y, 0.17, tirage + 5), 0, 0.85)) | (d > -0.035), 0.0, np.where((jour > 0.5 + 0.25 * bruit(x, y, 0.15, tirage + 6)) & (trait > 0.5), 1.0, 0.5))
        if tirage % 3 != 1:
            c = tour @ os_ * 0.82 / etendue
            v = tour @ al_dir(tirage, 9)
            eclat = fuseau(x, y, (c[0] - v[0] * 0.1, c[1] - v[1] * 0.1), (c[0] + v[0] * 0.5, c[1] + v[1] * 0.5), 0.085, 0.03) + 0.02 * bruit(x, y, 0.1, tirage + 3)
            d = np.minimum(d, eclat)
            ton = np.where(eclat < 0, np.where(eclat > -0.022, 0.0, 1.0), ton)
        ranger(px + image * n, py, n, d, ton)


def al_dir(tirage, f):
    v = np.random.default_rng(900 + tirage * 17 + f).normal(size=3)
    return v / np.linalg.norm(v)


# --- Les taches : le coup allait vers le haut de la case. Un cœur aux bords déchirés, des langues, des gouttes parties plus loin, allongées dans leur sens.

def tache(px, py, n, tirage, coulures=False):
    al = np.random.default_rng(400 + tirage + 60 * coulures)
    x, y = cadre(n)
    wx = x + 0.09 * bruit(x, y, 0.3, tirage) + 0.045 * bruit(x, y, 0.1, tirage + 1) + 0.014 * bruit(x, y, 0.04, tirage + 5)
    wy = y + 0.09 * bruit(x, y, 0.3, tirage + 2) + 0.045 * bruit(x, y, 0.1, tirage + 3) + 0.014 * bruit(x, y, 0.04, tirage + 6)
    bas = 0.42 if coulures else 0.3        # le cœur, vers le bas de la case : la place est devant
    coeur = (0.06 * al.normal(), -bas)
    d = np.full_like(x, 9.0)
    arrive = np.full_like(x, 9.0)
    def poser(e, quand, k=0.03):
        nonlocal d, arrive
        arrive = np.where(e < np.maximum(d, 0.01), quand, arrive)
        d = fondre(d, e, k)
    # Deux à quatre lobes inégaux, jamais un disque.
    for _ in range(4):
        a, l = al.uniform(0, 2 * math.pi), al.uniform(0.04, 0.22)
        c = (coeur[0] + l * math.cos(a) * 1.3, coeur[1] + l * math.sin(a))
        b = (c[0] + al.normal(0, 0.09), c[1] + al.uniform(0.0, 0.2))
        poser(fuseau(wx, wy, c, b, al.uniform(0.09, 0.19), al.uniform(0.04, 0.13)), np.hypot(x - coeur[0], y - coeur[1]) * 0.25, 0.05)
    for k in range(24 if not coulures else 15):
        # Vers l'avant de longues langues, vers l'arrière de courtes.
        a = math.pi / 2 + (al.normal(0, 0.42) if k % 3 else al.uniform(-math.pi, math.pi))
        avant = 0.5 + 0.5 * math.sin(a)
        l = al.uniform(0.2, 0.62) * (0.55 + 0.75 * avant)
        g = al.uniform(0.012, 0.045)
        bout = (coeur[0] + l * math.cos(a), coeur[1] + l * math.sin(a))
        poser(fuseau(wx, wy, coeur, bout, 0.075, g * 0.3), 0.05 + l * 0.35, 0.03)
        if al.random() < 0.75:
            poser(fuseau(wx, wy, bout, (bout[0] + g * math.cos(a), bout[1] + g * math.sin(a)), g, g * 0.7), 0.05 + l * 0.4, 0.02)
    for k in range(38 if not coulures else 20):
        a = math.pi / 2 + al.normal(0, 0.55) * (1 if k % 5 else 3)
        l = al.uniform(0.35, 1.2) * (0.5 + 0.5 * max(0, math.sin(a)))
        g = al.uniform(0.008, 0.04) * (1.2 - 0.6 * l) * (1.4 if k % 7 == 0 else 1)
        c = (coeur[0] + l * math.cos(a), coeur[1] + l * math.sin(a))
        if max(abs(c[0]), abs(c[1])) > 0.9:
            continue
        queue = g * al.uniform(1.0, 4.5) * (0.4 + l)
        poser(fuseau(wx, wy, c, (c[0] + queue * math.cos(a), c[1] + queue * math.sin(a)), g, g * 0.2), 0.08 + l * 0.18, 0.008)
    if coulures:
        for k in range(4 + tirage % 3):
            # Une rigole part du cœur, dévie, et finit en goutte.
            cx, cy = coeur[0] + al.uniform(-0.24, 0.24), coeur[1] + al.uniform(-0.02, 0.12)
            fin_, g = al.uniform(0.15, 0.85), al.uniform(0.014, 0.03)
            while cy < fin_:
                nx, ny = cx + al.normal(0, 0.009), cy + 0.06
                poser(fuseau(x, wy, (cx, cy), (nx, ny), g, g * 0.92), 0.2 + 0.8 * max(0, (cy + bas) / 1.3) ** 0.7, 0.012)
                cx, cy, g = nx, ny, max(0.009, g * 0.965)
            poser(fuseau(x, wy, (cx, cy - 0.02), (cx, cy + 0.02), g * 1.2, g * 1.75), 0.2 + 0.8 * max(0, (cy + bas) / 1.3) ** 0.7, 0.012)
    ranger(px, py, n, d, graver(d, x, y, 0.085, 0.034, 0.6 + tirage * 0.4, tirage), np.clip(nd.gaussian_filter(np.minimum(arrive, 1), FIN), 0, 1))


# --- Les traînées : ce que laisse un corps qui rampe vers le haut de la case. Des filets côte à côte, qui se touchent, se cassent et se croisent.

def trainee(px, py, n, tirage):
    al = np.random.default_rng(500 + tirage)
    x, y = (v * 1.07 for v in cadre(n))
    wx = x + 0.06 * bruit(x, y, 0.55, tirage) + 0.012 * bruit(x, y, 0.07, tirage + 4)
    d = np.full_like(x, 9.0)
    for k in range(26):
        cx = al.normal(0, 0.2)
        a, b = sorted(al.uniform(-0.95, 0.95, 2))
        if b - a < 0.25:
            continue
        g = al.uniform(0.012, 0.055) * (1.2 - abs(cx) * 1.6)
        if g > 0.004:
            d = fondre(d, fuseau(wx, y, (cx, a), (cx + al.normal(0, 0.05), b), g, g * 0.3), 0.015)
    # Le frottement l'éraille dans sa longueur.
    d = np.maximum(d, 0.055 * bruit(wx * 5, y * 0.6, 0.16, tirage + 8) - 0.028)
    for k in range(14):
        c, g = (al.normal(0, 0.36), al.uniform(-0.85, 0.85)), al.uniform(0.008, 0.022)
        if abs(c[0]) < 0.85:
            d = np.minimum(d, fuseau(x, y, c, (c[0], c[1] + g * 2), g, g * 0.4))
    u = (wx + 0.02 * bruit(x, y, 0.3, tirage + 6)) / 0.05
    trait = np.abs(u - np.floor(u) - 0.5) * 2
    tailles = 0.42 + 0.35 * bruit(wx * 3, y, 0.3, tirage + 2)
    ton = np.where((trait < tailles) | (d > -0.008), 0.0, np.where((trait > 0.86) & (bruit(x * 2, y, 0.2, tirage + 3) > 0.25), 1.0, 0.5))
    ranger(px, py, n, d, ton, np.clip((y + 1) / 2, 0, 1) * 0.35)


# --- Les mares : une nappe qui gagne de proche en proche.

def mare(px, py, n, tirage):
    al = np.random.default_rng(600 + tirage)
    x, y = (v * 1.07 for v in cadre(n))
    wx = x + 0.13 * bruit(x, y, 0.55, tirage) + 0.035 * bruit(x, y, 0.17, tirage + 1) + 0.008 * bruit(x, y, 0.05, tirage + 7)
    wy = y + 0.13 * bruit(x, y, 0.55, tirage + 2) + 0.035 * bruit(x, y, 0.17, tirage + 3) + 0.008 * bruit(x, y, 0.05, tirage + 8)
    d = np.full_like(x, 9.0)
    for k in range(9):
        a, l = al.uniform(0, 2 * math.pi), al.uniform(0.05, 0.42)
        c = (l * math.cos(a), l * math.sin(a) * 0.8)
        b = (c[0] * al.uniform(1.0, 1.5), c[1] * al.uniform(1.0, 1.5))
        d = fondre(d, fuseau(wx, wy, c, b, al.uniform(0.12, 0.27), al.uniform(0.05, 0.16)), 0.07)
    # Des langues qui suivent les joints du sol, parties du milieu.
    for k in range(5):
        a, l = al.uniform(0, 2 * math.pi), al.uniform(0.6, 0.85)
        p, q = (0.25 * math.cos(a), 0.25 * math.sin(a)), (l * math.cos(a + 0.3), l * math.sin(a + 0.3))
        d = fondre(d, fuseau(wx, wy, p, q, 0.15, 0.065), 0.09)
    for k in range(20):
        a, l, g = al.uniform(0, 2 * math.pi), al.uniform(0.6, 0.9), al.uniform(0.006, 0.026)
        c = (l * math.cos(a), l * math.sin(a))
        d = np.minimum(d, fuseau(wx, wy, c, (c[0] + g * math.cos(a), c[1] + g * math.sin(a)), g, g * 0.6))
    loin = np.hypot(wx, wy)
    instant = np.clip((loin + 0.10 * bruit(x, y, 0.2, tirage + 5)) / 0.95, 0, 1)
    dedans = np.maximum(-d, 0)
    # Le bord bombe et prend l'ombre ; le milieu est une nappe pleine.
    ton = graver(d, x, y, 0.075, 0.021, 0.9 + 0.5 * tirage, tirage + 9)
    # Le ciel s'y reflète : des coups de burin couchés, tous dans le même sens.
    v = (y + 0.02 * bruit(x, y, 0.4, tirage + 10)) / 0.03
    reflet = (np.abs(v - np.floor(v) - 0.5) * 2 > 0.8) & (bruit(x * 0.5, y * 5, 0.15, tirage + 11) > 0.4) & (dedans > 0.05)
    ranger(px, py, n, d, np.where(reflet, 1.0, ton), instant)


# --- La chair : les replis d'un boyau, ses veines, son dessous en tailles. Sans couture : les deux bouts se rejoignent, le tour aussi.

def chair(px, py, l, h):
    al = np.random.default_rng(700)
    u, v = np.meshgrid(np.arange(l) / l, np.arange(h) / h)
    def onde(k, m, graine):
        """Un bruit qui boucle : des ondes entières dans les deux sens."""
        a = np.random.default_rng(graine)
        return sum(math.sqrt(1 / 5) * np.sin(2 * math.pi * (int(a.integers(-k, k + 1)) * u + int(a.integers(-m, m + 1)) * v + a.random())) for _ in range(5))
    ton = np.full_like(u, 0.5)
    # Le dessous : des tailles serrées en travers, qui s'amincissent vers le côté.
    dessous = 0.5 - 0.5 * np.cos(2 * math.pi * v)
    c = (u + 0.004 * onde(9, 2, 1)) * 150
    ton[np.abs(c - np.floor(c) - 0.5) * 2 < 0.75 * dessous - 0.25 + 0.25 * onde(14, 2, 2)] = 0.0
    # Les replis : inégalement espacés, chacun bordé de courtes tailles.
    ou = np.sort(np.concatenate([np.arange(21) / 21 + al.uniform(-0.016, 0.016, 21)]))
    for k, p in enumerate(ou):
        e = (u - p + 0.007 * onde(3, 2, 20 + k) + 0.5) % 1 - 0.5
        fort = np.clip(0.6 + 0.6 * onde(1, 1, 60 + k), 0, 1)
        t = (v * 26 + 3 * onde(4, 1, 90)) % 1
        ton[(e > 0) & (e < 0.011 * fort * (1 - np.abs(t - 0.5) * 1.6))] = 0.0
        ton[np.abs(e) < 0.0022 * (0.4 + fort)] = 0.0
        ton[(e < -0.004) & (e > -0.009 * fort) & (np.abs(v - 0.06 - 0.03 * onde(5, 0, 5)) < 0.05)] = 1.0
    # Les veines.
    for k in range(3):
        e = np.abs((v - k / 3 - 0.09 * onde(7, 0, 40 + k) + 0.5) % 1 - 0.5)
        ton[e < 0.012 * np.clip(0.7 + onde(11, 0, 50 + k), 0, 1.4)] = 0.0
    # Le mouillé, sur le dessus.
    e = np.abs((v - 0.02 * onde(9, 0, 8) + 0.5) % 1 - 0.5)
    ton[(e < 0.028) & (onde(17, 0, 9) > 0.35)] = 1.0
    planche[py:py + h, px:px + l, 0] = 1
    planche[py:py + h, px:px + l, 1] = nd.gaussian_filter(ton, 0.6, mode='wrap')


# La planche : les mêmes cases que src/objets/sang.ts.
for i in range(4):
    mare(i * 512, 0, 512, i)
for i in range(8):
    tache(i * 256, 512, 256, i)
for i in range(4):
    tache(i * 256, 768, 256, i, coulures=True)
    trainee(1024 + i * 256, 768, 256, i)
for i in range(3):
    giclee(0, 1024 + i * 256, 256, i)
for i in range(6):
    morceau(i % 2 * 1024, 1792 + i // 2 * 128, 128, i)
for i in range(8):
    goutte(i * 128, 2176, 128, i // 2, i % 2)
chair(1024, 2176, 1024, 128)
image = Image.fromarray((np.clip(planche, 0, 1) * 255 + 0.5).astype(np.uint8))
image.save(SORTIE, lossless=True, quality=100, method=6)  # comprimée avec pertes, la planche mélange ses trois nombres le long des bords
print(f'{SORTIE} : {os.path.getsize(SORTIE) / 1000:.0f} Ko')
