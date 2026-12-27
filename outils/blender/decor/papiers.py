# Tout ce qui est imprimé, peint ou griffonné dans le quartier : affiches, photographies, menus, peintures murales, comptes des sonneurs.
#
#   python outils/blender/decor/papiers.py            (Python ordinaire avec Pillow et numpy, pas celui de Blender)
#
# Produit src/objets/modeles/papiers.webp (une image de 2048 × 2048, le vide est transparent) et outils/blender/decor/papiers.json (la case de
# chaque dessin : x, y, large, haut, de 0 à 1 ; puis sa largeur en mètres), que lit objets_vie.py. Les images du dossier affiches/
# viennent du porteur (ChatGPT, prompts dans affiches/PROMPTS.md) ; les mots, l'usure et les marques sont ajoutés ici. Le reste est dessiné ici.
# Mots chinois : la liste est dans MOTS. Personne qui lit le chinois ne les a relus : choix du porteur (docs/DECISIONS.md).
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__))
COTE, SUR = 2048, 3
MOTS = {
    '小心火燭': 'attention au feu : le cri du veilleur de nuit', '勿飲': 'ne pas boire', '防空洞': 'abri antiaérien', '防空': 'défense antiaérienne', '往對岸': "vers l'autre rive",
    '尋人': 'on recherche', '粵劇': 'opéra cantonais', '茶': 'thé', '香皂': 'savon', '出入平安': 'paix à qui entre et sort', '福': 'bonheur', '茶樓': 'maison de thé', '客棧': 'auberge',
    '鮮魚': 'poisson frais', '米': 'riz', '藥': 'remèdes', '布': 'tissus', '正': 'cinq traits : on compte par cinq',
    '雲吞麵': 'nouilles aux raviolis', '叉燒包': 'brioches au porc', '蝦餃': 'raviolis de crevette', '燒賣': 'bouchées', '白粥': 'soupe de riz', '油條': 'beignets',
    '上等好茶': 'bon thé de premier choix', '飲茶': 'prendre le thé', '清潔衛生': 'propreté, hygiène', '藥膏': 'baume', '內河輪船': 'vapeurs du fleuve', '每日開航': 'départ chaque jour',
    '炮竹': 'pétards', '歲歲平安': 'la paix, année après année', '年年有餘': "de l'abondance chaque année (« reste » se dit comme « poisson »)", '今晚開演': 'ce soir, représentation', '連演三晚': 'trois soirs de suite',
    '鑼鼓喧天': 'gongs et tambours à grand bruit', '全新戲服': 'costumes tout neufs', '名伶登台': 'des chanteurs connus en scène', '請早購票': 'prenez vos billets tôt', '月台夜雨': 'pluie de nuit sur le quai (titre inventé)', '今日上映': "à l'écran aujourd'hui",
    '速往防空洞': "vite, à l'abri", '請飲滾水': "buvez de l'eau bouillie", '小心吊貨': 'attention aux charges levées', '留心對岸': "surveillez l'autre rive",
}
ROUGE, OCRE, JADE, INDIGO, CREME, NOIR = (166, 52, 38), (206, 158, 82), (74, 122, 106), (44, 62, 92), (222, 210, 176), (38, 36, 34)
alea = np.random.default_rng(7)
police = lambda nom, t: ImageFont.truetype({'gras': 'msjhbd.ttc', 'fin': 'msjh.ttc', 'song': 'simsun.ttc'}[nom], int(t))


def bruit(l, h, pas, graine=0):
    """Bruit doux de 0 à 1, taches d'environ `pas` points."""
    g = np.random.default_rng(graine).random((max(2, h // pas + 2), max(2, l // pas + 2)))
    return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((l, h), Image.BICUBIC), np.float32) / 255


def fractal(l, h, pas, graine=0):
    return sum(bruit(l, h, max(2, pas >> k), graine + k) / 2 ** k for k in range(4)) / 1.875


def toile(l, h, fond=None):
    im = Image.new('RGBA', (l * SUR, h * SUR), (*fond, 255) if fond else (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def colonne(d, mots, x, y, t, couleur, nom='gras', pas=1.08):
    """Des signes les uns sous les autres, centrés sur x."""
    f = police(nom, t)
    for k, c in enumerate(mots):
        assert any(c in m for m in MOTS), c
        d.text((x, y + k * t * pas), c, font=f, fill=couleur, anchor='mt')


def tordre(im, force, pas, graine):
    """Déplace les points d'un bruit doux : le trait perd sa règle."""
    a = np.asarray(im)
    h, l = a.shape[:2]
    dx, dy = ((bruit(l, h, pas, graine + k) - 0.5) * 2 * force for k in (0, 50))
    y, x = np.mgrid[0:h, 0:l]
    return Image.fromarray(a[np.clip(y + dy, 0, h - 1).astype(int), np.clip(x + dx, 0, l - 1).astype(int)])


def vieillir(im, graine, dechire=0.5, passe=0.35, plis=(2, 3)):
    """Quarante ans : l'encre a pâli, l'eau a taché, les bords et des lambeaux sont partis."""
    l, h = im.size
    a = np.asarray(im, np.float32) / 255
    c, al = a[..., :3], a[..., 3]
    grand, fin = fractal(l, h, l // 3, graine), fractal(l, h, 14 * SUR, graine + 9)
    gris = c.mean(-1, keepdims=True)
    c = c + (gris * np.array([1.02, 0.98, 0.84]) - c) * (passe + 0.3 * grand[..., None])
    c *= (0.62 + 0.55 * fin)[..., None] * 0.94
    tache = np.clip((fractal(l, h, l // 2, graine + 20) - 0.52) * 9, 0, 1) * np.clip((0.66 - fractal(l, h, l // 2, graine + 20)) * 9, 0, 1)
    c *= (1 - 0.42 * tache)[..., None]
    y, x = np.mgrid[0:h, 0:l]
    for u, n in zip((x / l, y / h), plis):                    # les plis d'une feuille pliée
        for k in range(1, n):
            c *= (1 - 0.28 * np.exp(-((u - k / n) * 260) ** 2))[..., None]
    bord = np.minimum(np.minimum(x, l - x) / l, np.minimum(y, h - y) / h)
    reste = bord * 5.5 + (grand - 0.5) * 2.2 + (fin - 0.5) * 0.9 > 0.95 * dechire - 0.35
    franc = bord * l > 1.5 * SUR * (1 + 3 * fin)
    masque = (reste & franc).astype(np.float32)
    proche = np.asarray(Image.fromarray((masque * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2 * SUR)), np.float32) / 255
    c = c + (0.72 - c) * np.clip((0.86 - proche) * 2, 0, 1)[..., None] * 0.6      # la fibre claire du papier arraché
    return Image.fromarray((np.clip(np.dstack([c, al * masque]), 0, 1) * 255).astype(np.uint8))


def peindre(im, graine, use=0.42, coule=0.0):
    """Une peinture au mur : le trait tremble, la peinture s'écaille et, fraîche, elle a coulé."""
    im = tordre(im, 2.2 * SUR, 26 * SUR, graine)
    l, h = im.size
    a = np.array(im, np.float32) / 255
    if coule:
        for x in np.random.default_rng(graine).integers(0, l, 16):
            ys = np.nonzero(a[:, x, 3] > 0.5)[0]
            if len(ys):
                y, n, e = ys[-1], int(h * coule * alea.random()), int(1.6 * SUR)
                a[y:y + n, max(0, x - e):x + e] = a[y, x]
    ecaille = fractal(l, h, 30 * SUR, graine + 3) * 0.55 + bruit(l, h, 3 * SUR, graine + 8) * 0.45
    a[..., 3] *= ecaille > use
    a[..., :3] *= (0.75 + 0.4 * fractal(l, h, 20 * SUR, graine + 5))[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def cadre(d, l, h, couleur, e=10):
    for k, w in ((14, e), (14 + e + 8, 3)):
        d.rectangle([k * SUR // 2, k * SUR // 2, l - k * SUR // 2, h - k * SUR // 2], outline=couleur, width=w * SUR // 2)


def rayons(d, c, r, n, couleur, part=0.5):
    for k in range(n):
        a = 2 * math.pi * k / n
        d.polygon([c, *((c[0] + r * math.cos(a + s), c[1] + r * math.sin(a + s)) for s in (0, 2 * math.pi / n * part))], fill=couleur)


def bandeau(mots, fond, encre, graine, l=78, h=300, dechire=0.4):
    im, d = toile(l, h, fond)
    t = min(l * SUR * .74, h * SUR * .86 / len(mots) / 1.08)
    colonne(d, mots, l * SUR / 2, h * SUR * .5 - len(mots) * t * 1.08 / 2, t, encre, 'song')
    return vieillir(im, graine, dechire, 0.2)


def bonheur():
    im, d = toile(150, 150, ROUGE)
    d.text((225, 225), '福', font=police('song', 300), fill=(44, 30, 26), anchor='mm')
    d.rectangle([14, 14, 436, 436], outline=OCRE, width=6)
    return vieillir(im, 95, 0.4, 0.15)


# --- Les images du porteur ------------------------------------------------------------------------------------------------------------
def ligne(d, mots, x, y, t, couleur, nom='gras', pas=1.1):
    """Une ligne centrée en (x, y), écrite de droite à gauche comme à l'époque."""
    for k, c in enumerate(reversed(mots)):
        assert any(c in m for m in MOTS), c
        d.text((x + (k - (len(mots) - 1) / 2) * t * pas, y), c, font=police(nom, t), fill=couleur, anchor='mm')


def affiche(fichier, large, graine, ecrire=None, dechire=0.5, passe=0.45, trous=(), marque=None, plis=(1, 1)):
    """Une image du dossier affiches/, à `large` points : les mots, puis quarante ans, puis ce qu'une main a tracé dessus au charbon.
    ecrire(d, l, h), marque(d, l, h) ; trous : (x, y, rayon) de 0 à 1, là où le papier est parti."""
    im = Image.open(os.path.join(ICI, 'affiches', fichier + '.webp')).convert('RGBA')
    l = large * SUR
    h = round(large * im.size[1] / im.size[0]) * SUR
    im = im.resize((l, h), Image.LANCZOS)
    if ecrire:
        encre = Image.new('RGBA', (l, h))
        ecrire(ImageDraw.Draw(encre), l, h)
        im = Image.alpha_composite(im, encre)
    a = np.array(vieillir(im, graine, dechire, passe, plis))
    y, x = np.mgrid[0:h, 0:l]
    n = fractal(l, h, l // 9, graine + 40)
    for cx, cy, r in trous:
        a[..., 3] = np.where(np.hypot(x - cx * l, y - cy * h) < r * l * (3.2 * n - 0.6), 0, a[..., 3])
    a[..., :3] = np.clip(a[..., :3] * 1.22, 0, 255)            # le mur la salira encore : elle part plus claire
    im = Image.fromarray(a)
    if marque:
        t = Image.new('RGBA', (l, h))
        marque(ImageDraw.Draw(t), l, h)
        t = np.array(peindre(t, graine + 60, 0.30))
        t[..., 3] = np.minimum(t[..., 3], a[..., 3])
        im = Image.alpha_composite(im, Image.fromarray(t))
    return im


def avis(k, graine):
    """Avis de recherche : une des quatre photographies, collée sur une feuille ; l'eau a emporté l'écriture."""
    p = Image.open(os.path.join(ICI, 'affiches', '19-disparus.webp')).convert('RGBA')
    l, h = p.size
    p = p.crop((k % 2 * l // 2 + 12, k // 2 * h // 2 + 12, (k % 2 + 1) * l // 2 - 12, (k // 2 + 1) * h // 2 - 12))
    im, d = toile(120, 176, (212, 202, 172))
    L, H = im.size
    ligne(d, '尋人', L / 2, H * .13, L * .24, (150, 44, 32), 'song', 1.5)
    im.paste(p.resize((int(L * .62), int(L * .62))), (int(L * .19), int(H * .25)))
    for j in range(4):                                       # l'encre des lignes a coulé : plus rien n'est lisible
        d.line([(L * (.14 + .06 * bruit(8, 8, 2, graine + j)[0, 0]), H * (.74 + .06 * j)), (L * (.70 + .18 * bruit(8, 8, 2, graine + j)[3, 3]), H * (.74 + .06 * j))], fill=(96, 92, 88), width=5)
    return vieillir(im, graine, 0.35, 0.3)


# --- Peint, tracé ou gravé à même le mur --------------------------------------------------------------------------------------------
def mur(l, h, dessiner, graine, use=0.42, coule=0.0):
    im, d = toile(l, h)
    dessiner(d, *im.size)
    return peindre(im, graine, use, coule)


def bol_barre(d, x, y, r, c, e):
    d.pieslice([x - r, y - r, x + r, y + r], 0, 180, outline=c, width=e); d.line([(x - r * 1.15, y), (x + r * 1.15, y)], fill=c, width=e); d.rectangle([x - r * .35, y + r * .95, x + r * .35, y + r * 1.12], fill=c)
    d.line([(x - r * 1.1, y + r * 1.25), (x + r * 1.1, y - r * .75)], fill=c, width=int(e * 1.3))


def fleche(d, x, y, L, c, e):
    s = 1 if L > 0 else -1
    d.line([(x, y), (x + L, y)], fill=c, width=e); d.line([(x + L - s * e * 3, y - e * 2.4), (x + L, y), (x + L - s * e * 3, y + e * 2.4)], fill=c, width=e, joint='curve')


def comptes(graine, n, colonnes, couleur, epais, reste):
    """Les vagues tenues, par cinq : cinq traits font un signe. Une main par sonneur."""
    a = np.random.default_rng(graine)
    def f(d, l, h):
        pas = l / colonnes
        for k in range(n + 1):
            x, y, t = (k % colonnes + .5) * pas, (k // colonnes + .5) * pas * 1.12, pas * .34 * a.uniform(.85, 1.1)
            g = lambda v: v + a.uniform(-.09, .09) * t
            traits = [((-1, -1), (1, -1)), ((0, -1), (0, 1)), ((0, 0), (.8, 0)), ((-.65, -.1), (-.65, 1)), ((-1.1, 1), (1.1, 1))]
            for (x0, y0), (x1, y1) in traits[:5 if k < n else reste]:
                d.line([(g(x + x0 * t), g(y + y0 * t)), (g(x + x1 * t), g(y + y1 * t))], fill=couleur, width=int(epais * a.uniform(.7, 1.2)))
    return f


def gong(d, l, h):
    c, r, e = NOIR, l * .36, int(l * .05)
    d.ellipse([l * .5 - r, h * .42 - r, l * .5 + r, h * .42 + r], outline=c, width=e); d.ellipse([l * .5 - r * .3, h * .42 - r * .3, l * .5 + r * .3, h * .42 + r * .3], fill=c)
    d.line([(l * .74, h * .96), (l * .90, h * .66)], fill=c, width=e); d.ellipse([l * .84, h * .56, l * .99, h * .70], fill=c)


def enfants(d, l, h):
    """Un enfant a dessiné sa maison, un bateau, le soleil et les siens, à la craie."""
    b, r, j, e = (212, 208, 190), (178, 92, 74), (208, 176, 98), 9
    d.line([(l * .06, h * .86), (l * .06, h * .50), (l * .20, h * .30), (l * .34, h * .50), (l * .34, h * .86), (l * .06, h * .86)], fill=b, width=e); d.line([(l * .06, h * .50), (l * .34, h * .50)], fill=r, width=e)
    d.rectangle([l * .16, h * .64, l * .24, h * .86], outline=b, width=e)
    d.ellipse([l * .44, h * .06, l * .56, h * .06 + l * .12], outline=j, width=e); rayons_ = [(l * .5 + l * .09 * math.cos(a), h * .06 + l * .06 + l * .09 * math.sin(a), l * .5 + l * .13 * math.cos(a), h * .06 + l * .06 + l * .13 * math.sin(a)) for a in np.linspace(0, 5.6, 9)]
    for q in rayons_:
        d.line(q, fill=j, width=e)
    for k, (x, t) in enumerate(((.42, .34), (.51, .40), (.59, .22))):
        y = h * (.86 - t)
        d.ellipse([l * x - h * .05, y, l * x + h * .05, y + h * .10], outline=b, width=e); d.line([(l * x, y + h * .10), (l * x, h * .74)], fill=b, width=e)
        d.line([(l * x - l * .035, h * .86), (l * x, h * .74), (l * x + l * .035, h * .86)], fill=b, width=e); d.line([(l * x - l * .045, y + h * .19), (l * x + l * .045, y + h * .19)], fill=r if k == 1 else b, width=e)
    d.line([(l * .68, h * .66), (l * .74, h * .82), (l * .92, h * .82), (l * .98, h * .66), (l * .68, h * .66)], fill=b, width=e); d.line([(l * .83, h * .66), (l * .83, h * .30), (l * .94, h * .58), (l * .83, h * .58)], fill=r, width=e)
    for k in range(4):
        d.arc([l * (.64 + .09 * k), h * .86, l * (.73 + .09 * k), h * .96], 180, 360, fill=(120, 150, 164), width=e)


def plan(d, l, h):
    """Le quartier vu par un sonneur, au charbon : les îlots, le canal, une croix là où elles entrent, le panier, le gong."""
    c, e = (40, 38, 36), 8
    for k in range(3):
        d.arc([l * (-.1 + .4 * k), h * .01, l * (.32 + .4 * k), h * .14], 0, 180, fill=c, width=e)
    for x0, y0, x1, y1 in ((.06, .22, .28, .40), (.06, .44, .28, .62), (.38, .20, .66, .33), (.36, .42, .70, .74), (.78, .24, .97, .42), (.78, .48, .95, .72), (.10, .78, .30, .96)):
        d.rectangle([l * x0, h * y0, l * x1, h * y1], outline=c, width=e)
    for x, y in ((.33, .12), (.99, .45), (.52, .93), (.03, .70)):
        d.line([(l * x - 22, h * y - 22), (l * x + 22, h * y + 22)], fill=ROUGE, width=11); d.line([(l * x - 22, h * y + 22), (l * x + 22, h * y - 22)], fill=ROUGE, width=11)
    d.ellipse([l * .55, h * .13, l * .62, h * .13 + l * .07], outline=ROUGE, width=9)
    d.ellipse([l * .44, h * .78, l * .54, h * .78 + l * .10], outline=c, width=e); d.ellipse([l * .47, h * .78 + l * .03, l * .51, h * .78 + l * .07], fill=c)      # le gong, sur la place : le même signe qu'au mur de l'entrepôt


def mains(d, l, h):
    """Des mains pleines de vase ont glissé là."""
    c = (62, 62, 46)
    for x, y, a, L in ((.22, .22, -.2, .5), (.58, .12, .15, .72), (.80, .42, .3, .38)):
        x, y, r = l * x, h * y, l * .085
        d.ellipse([x - r, y - r, x + r, y + r * 1.2], fill=c)
        for k in range(4):
            q = a - .55 + .36 * k
            d.line([(x, y), (x + 2.3 * r * math.sin(q), y - 2.3 * r * math.cos(q))], fill=c, width=int(r * .42)); d.line([(x + r * (-.7 + .45 * k), y + r), (x + r * (-.7 + .45 * k) + a * 20, y + h * L * alea.uniform(.5, 1))], fill=(*c, 255), width=int(r * .3))
        d.line([(x, y + r * .3), (x + r * 1.7, y - r * .3)], fill=c, width=int(r * .45))


def colonne_peinte(mots, couleur, l=170, bas=None):
    def f(d, L, H):
        t = L * .82
        colonne(d, mots, L / 2, L * .06, t, couleur)
        if bas:
            bas(d, L, H, L * .06 + len(mots) * t * 1.08)
    return f


def dessins():
    """nom → (image, largeur en mètres)."""
    paille = (198, 182, 140)
    rouge, nuit = (150, 40, 30), (40, 46, 62)
    bas = lambda mots, c, y=.92, t=.13: lambda d, l, h: ligne(d, mots, l / 2, h * y, l * t, c)
    def the(d, l, h):
        colonne(d, '上等好茶', l * .915, h * .155, l * .082, rouge, 'song', 1.25); ligne(d, '飲茶', l / 2, h * .885, l * .19, (52, 92, 70), 'song', 1.3)
    def savon(d, l, h):
        ligne(d, '香皂', l / 2, h * .088, l * .17, rouge, 'song', 1.5); ligne(d, '清潔衛生', l / 2, h * .925, l * .10, (52, 92, 70), 'song', 1.2)
    def vapeur(d, l, h):
        ligne(d, '內河輪船', l / 2, h * .12, l * .19, (240, 226, 190)); ligne(d, '每日開航', l / 2, h * .235, l * .085, (60, 40, 40), pas=1.5)
    def petards(d, l, h):
        ligne(d, '炮竹', l / 2, h * .115, h * .11, rouge, pas=2.2); colonne(d, '歲歲', l * .918, h * .33, h * .125, rouge, pas=1.6); colonne(d, '平安', l * .086, h * .33, h * .125, rouge, pas=1.6)
    def opera(d, l, h):
        for k, m in enumerate(('粵劇', '今晚開演', '名伶登台', '全新戲服', '鑼鼓喧天', '連演三晚', '請早購票')):
            colonne(d, m, l * (.928 - .1425 * k), h * .575, l * (.125 if k == 0 else .092), (176, 30, 84) if k % 3 == 0 else (52, 50, 120), 'song', 1.3)
    def film(d, l, h):
        ligne(d, '月台夜雨', l / 2, h * .84, l * .205, (214, 170, 70)); ligne(d, '今日上映', l / 2, h * .945, l * .08, (206, 196, 170), pas=1.5)
    cercle = lambda x, y, r: lambda d, l, h: [d.arc([l * (x - r) + 7 * k, h * y - l * r - 5 * k, l * (x + r) + 5 * k, h * y + l * r + 6 * k], -50 + 25 * k, 300 + 20 * k, fill=(186, 58, 40), width=15) for k in range(2)]
    D = {
        'affiche-the': (affiche('01-the', 300, 301, the, 0.5, 0.42), .84), 'affiche-savon': (affiche('02-savon', 280, 302, savon, 0.5, 0.45, plis=(1, 2)), .78), 'affiche-baume': (affiche('03-baume', 280, 303, bas('藥膏', rouge, .845, .17), 0.6, 0.38), .81),
        'affiche-vapeur': (affiche('04-vapeur', 290, 304, vapeur, 0.45, 0.68, plis=(2, 3)), .95), 'affiche-petards': (affiche('05-petards', 230, 305, petards, 0.45, 0.35), .57),
        'affiche-carpe': (affiche('06-carpe', 270, 306, None, 0.45, 0.35), .68), 'affiche-gardien': (affiche('07-gardien', 210, 307, None, 0.55, 0.42), .62), 'affiche-coq': (affiche('08-coq', 230, 308, None, 0.6, 0.38), .60),
        'affiche-poisson': (affiche('09-poisson', 380, 309, bas('年年有餘', rouge, .918, .085), 0.6, 0.45), 1.10), 'affiche-opera': (affiche('10-opera', 280, 310, opera, 0.4, 0.35, plis=(1, 3)), .81), 'affiche-film': (affiche('11-film', 280, 311, film, 0.55, 0.3, plis=(2, 2)), .84),
        'affiche-veilleur': (affiche('12-veilleur', 300, 312, bas('小心火燭', rouge), 0.5, 0.42, marque=cercle(.235, .73, .15)), .86),
        # le foulard de la fillette ferait un emblème : le papier est parti à cet endroit
        'affiche-abri': (affiche('13-abri', 300, 313, bas('速往防空洞', rouge, .08), 0.5, 0.42, trous=((.605, .665, .085),)), .86),
        'affiche-eau': (affiche('14-eau', 300, 314, bas('請飲滾水', (44, 76, 116), .925), 0.5, 0.42, marque=lambda d, l, h: bol_barre(d, l * .52, h * .40, l * .26, NOIR, 26)), .86),
        'affiche-quai': (affiche('15-quai', 300, 315, bas('小心吊貨', rouge, .943, .115), 0.65, 0.45), .86), 'affiche-sentinelle': (affiche('16-sentinelle', 320, 316, bas('留心對岸', (44, 76, 116), .095), 0.6, 0.42), .95),
        'photo-famille': (affiche('17-famille', 200, 317, None, 0.1, 0.3), .42), 'photo-mariage': (affiche('18-mariage', 150, 318, None, 0.1, 0.25), .30),
        **{'avis-%d' % k: (avis(k, 320 + k), .35) for k in range(4)},
        'bonheur': (bonheur(), .32),
        **{'menu-%d' % k: (bandeau(m, ROUGE if k % 2 else paille, NOIR, 120 + k, 56, 190, 0.25), .16) for k, m in enumerate(('雲吞麵', '叉燒包', '蝦餃', '燒賣', '白粥', '油條'))},
        'mur-feu': (mur(150, 580, colonne_peinte('小心火燭', (150, 44, 32)), 201, 0.40), .60),
        'mur-eau': (mur(170, 460, colonne_peinte('勿飲', NOIR, bas=lambda d, L, H, y: bol_barre(d, L * .5, y + L * .40, L * .30, NOIR, 22)), 202, 0.30, 0.16), .62),
        'mur-abri': (mur(150, 560, colonne_peinte('防空洞', CREME, bas=lambda d, L, H, y: fleche(d, L * .1, y + L * .25, L * .78, CREME, 24)), 203, 0.44), .55),
        'mur-rive': (mur(150, 560, colonne_peinte('往對岸', NOIR, bas=lambda d, L, H, y: fleche(d, L * .9, y + L * .25, -L * .78, NOIR, 22)), 204, 0.32, 0.10), .50),
        'mur-the': (mur(230, 480, colonne_peinte('茶樓', (214, 172, 92)), 205, 0.42), .95), 'mur-auberge': (mur(230, 480, colonne_peinte('客棧', (214, 172, 92)), 206, 0.42), .95), 'mur-poisson': (mur(230, 480, colonne_peinte('鮮魚', (214, 172, 92)), 207, 0.42), .95),
        'mur-riz': (mur(170, 180, colonne_peinte('米', (214, 172, 92)), 208, 0.40), .62), 'mur-remedes': (mur(170, 180, colonne_peinte('藥', (214, 172, 92)), 209, 0.40), .62), 'mur-tissus': (mur(170, 180, colonne_peinte('布', (214, 172, 92)), 210, 0.40), .62),
        'comptes-a': (mur(300, 210, comptes(1, 21, 6, (206, 202, 186), 9, 3), 211, 0.34), 1.60), 'comptes-b': (mur(240, 170, comptes(2, 9, 5, (42, 38, 36), 12, 4), 212, 0.30), 1.25), 'comptes-c': (mur(170, 130, comptes(3, 3, 3, (150, 52, 36), 14, 2), 213, 0.30), .95),
        'gong': (mur(130, 160, gong, 214, 0.28), .60), 'bol': (mur(150, 130, lambda d, l, h: bol_barre(d, l * .5, h * .42, l * .30, NOIR, 22), 215, 0.26, 0.2), .70),
        'enfants': (mur(420, 210, enfants, 216, 0.36), 1.90), 'plan': (mur(300, 300, plan, 217, 0.30), 1.40), 'mains': (mur(280, 330, mains, 218, 0.40), .80),
        'fleche': (mur(180, 70, lambda d, l, h: fleche(d, l * .08, h * .5, l * .82, (150, 52, 36), 24), 219, 0.30), 1.10),
    }
    return D


def principal():
    D = dessins()
    grand = Image.new('RGBA', (COTE, COTE))
    x = y = haut = 0
    cases = {}
    for nom, (im, large) in sorted(D.items(), key=lambda q: -q[1][0].size[1]):
        im = im.resize((im.size[0] // SUR, im.size[1] // SUR), Image.LANCZOS)
        if x + im.size[0] + 4 > COTE:
            x, y, haut = 0, y + haut, 0
        assert y + im.size[1] + 4 <= COTE, 'image pleine'
        # La couleur déborde sous le transparent : sans quoi un liseré noir borde chaque dessin vu de loin.
        a = np.asarray(im, np.float32)
        plein, flou = a[..., 3:] / 255, a.copy()
        flou[..., :3] *= plein
        f = np.dstack([np.asarray(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32) for c in (*flou[..., :3].transpose(2, 0, 1), a[..., 3])])
        moyenne = (flou[..., :3].sum((0, 1)) / max(1, plein.sum()))
        dehors = np.where(f[..., 3:] > 4, f[..., :3] / np.maximum(f[..., 3:], 1) * 255, moyenne)
        # shortcut: la transparence garde 1 sur 255 pour que WebP ne jette pas ces couleurs ; à revoir si l'image change de format
        a = np.dstack([a[..., :3] * plein + dehors * (1 - plein), np.maximum(a[..., 3], 1)])
        grand.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (x + 2, y + 2))
        cases[nom] = [round(v / COTE, 6) for v in (x + 2, y + 2, *im.size)] + [large]
        x, haut = x + im.size[0] + 4, max(haut, im.size[1] + 4)
    sortie = os.path.normpath(os.path.join(ICI, '..', '..', '..', 'src', 'objets', 'modeles', 'papiers.webp'))
    grand.save(sortie, quality=62, alpha_quality=60, method=6, exact=True)
    with open(os.path.join(ICI, 'papiers.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(cases, f, ensure_ascii=False, indent=0)
    print('%d dessins, remplie à %d %%, %d octets' % (len(cases), 100 * (y + haut) / COTE, os.path.getsize(sortie)))


if __name__ == '__main__':
    principal()
