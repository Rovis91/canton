# Le coin de rue de l'échantillon de style (E3) : modèle 3D fabriqué par Blender 5.3, sans interface.
#
# Lancement, depuis la racine du dépôt :
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/coin.py
# Avec des rendus de contrôle (PNG 1280 × 720 des couleurs de sommets du traitement A, faces à l'envers en magenta) :
#   ... --python outils/blender/coin.py -- --controle <dossier>
#
# Produit, dans src/echantillon/modeles/ :
#   coin-a.glb         traitement A : positions + COLOR_0 (lumière × couleur de la matière), un seul maillage, sans les flaques
#   coin.glb           traitements B et C : positions, normales, TEXCOORD_0 (au mètre), TEXCOORD_1 (lumière), COLOR_0 (occlusion)
#   coin-lumiere.webp  lightmap 1024 × 1024 sur TEXCOORD_1
#
# Les cotes font foi dans src/echantillon/coin.ts ; la recette de cuisson et d'export dans docs/recherche/bibliotheques.md, « Blender ».
# Tout est écrit en cotes du jeu (x est, y haut, z sud, mètres) et converti par vers_blender() à la création des maillages.
# Le script se contrôle lui-même à la fin (relecture des GLB, cotes des piliers, des portes et des poteaux) et s'arrête sur une erreur.
import bpy, bmesh, json, os, random, struct, sys, time
from math import atan2, ceil, cos, degrees, hypot, pi, radians, sin
from mathutils import Matrix, Vector
import numpy as np

T0 = time.time()
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.normpath(os.path.join(ICI, '..', '..', 'src', 'echantillon', 'modeles'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
CONTROLE = ARGS[ARGS.index('--controle') + 1] if '--controle' in ARGS else None

# --- Cotes de coin.ts -------------------------------------------------------------------------------------------------------
PORTES = ((-12, -8), (-4, 0), (4, 8))                   # bornes en x des trois portes, dans le mur z = -8
POTEAUX = (((-4, -3.7), (4, 4.3)), ((19.4, 19.7), (3.7, 4)))  # bornes en x et en z
PILIERS = [-20 + 4 * i for i in range(11)]              # centres en x ; z de -4,6 à -4,0
BUDGET_TRIANGLES = 14000

# --- Matières : <texture>.<teinte>, couleur de base = teinte (sRGB), aucune image --------------------------------------------
MATIERES = {
    'enduit.ivoire': '#D0D0B8', 'enduit.jade': '#587064', 'enduit.gris': '#5C645B',
    'beton.gris': '#788177',
    'bois.jade': '#40594F', 'bois.brut': '#5A5246',
    'tole.rouille': '#915038', 'tole.charbon': '#172321',
    'pave.sombre': '#4B5550', 'pave.gris': '#6C746B',
    'brique.rouille': '#84493A',
    'flaque': '#24302D',
}
# Lumière. Le ciel et le soleil servent aux deux cuissons ; les lampes à la lightmap seule.
CIEL = ((0.80, 0.82, 0.74), 1.25)
SOLEIL = ((1.0, 0.96, 0.86), 0.9)                       # voilé : faible, ombres douces
LAMPE = (1.0, 0.90, 0.72)                               # chaude, ivoire, pas orange
LAMPES = (((-1.9, 4.92, 4.15), 400), ((-2.0, 3.27, -6.0), 150))   # (position jeu, watts) : rue, galerie
ECHELLE_LIGHTMAP = 0.7                                  # lumières baissées à la cuisson de la lightmap : remonter par lightMapIntensity
REDUCTION_LOIN = 0.04                                   # place du lointain (toits, silhouettes) dans la lightmap


def vers_blender(p):
    """Repère du jeu (x est, y haut, z sud) → Blender (Z haut). L'export « +Y Up » fait le chemin inverse."""
    return Vector((p[0], -p[2], p[1]))


def lineaire(h):
    c = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(c(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))


# --- Outil de construction : des faces dans un repère local (u le long du mur, y haut, w vers le dehors) ----------------------
FACES = []  # (matière, [points du jeu], lointain)


class Rep:
    def __init__(self, M=None, loin=False):
        self.M = M if M is not None else Matrix.Identity(4)
        self.loin = loin

    @classmethod
    def facade(cls, o, n):
        """Repère d'une façade : origine o au sol, normale sortante n = (nx, nz). u court vers la droite de qui la regarde."""
        nx, nz = n
        return cls(Matrix(((nz, 0, nx, o[0]), (0, 1, 0, o[1]), (-nx, 0, nz, o[2]), (0, 0, 0, 1))))

    def sous(self, u=0, y=0, w=0, ru=0, ry=0, rw=0):
        """Repère déplacé puis tourné (degrés) autour de ses axes y, w, u : volet entrouvert, planche de travers."""
        M = self.M @ Matrix.Translation((u, y, w))
        for a, axe in ((ry, 'Y'), (rw, 'Z'), (ru, 'X')):
            if a:
                M = M @ Matrix.Rotation(radians(a), 4, axe)
        return Rep(M, self.loin)

    def poly(self, mat, pts):
        FACES.append((mat, [self.M @ Vector(p) for p in pts], self.loin))

    def face(self, mat, p0, p1, p3, pas=None):
        """Parallélogramme p0, p1, p3 (normale = p0p1 × p0p3), découpé en cases d'au plus `pas` mètres (u, v)."""
        p0, p1, p3 = Vector(p0), Vector(p1), Vector(p3)
        du, dv = p1 - p0, p3 - p0
        pu, pv = pas if isinstance(pas, tuple) else (pas, pas)
        nu = max(1, ceil(du.length / pu - 1e-6)) if pu else 1
        nv = max(1, ceil(dv.length / pv - 1e-6)) if pv else 1
        for i in range(nu):
            for j in range(nv):
                a = p0 + du * (i / nu) + dv * (j / nv)
                self.poly(mat, [a, a + du / nu, a + du / nu + dv / nv, a + dv / nv])

    def rect(self, mat, u0, u1, y0, y1, w, pas=None):
        """Rectangle du plan w, tourné vers le dehors."""
        (u0, u1), (y0, y1) = sorted((u0, u1)), sorted((y0, y1))
        self.face(mat, (u0, y0, w), (u1, y0, w), (u0, y1, w), pas)

    def boite(self, mat, u0, u1, y0, y1, w0, w1, faces='fgdhb', pas=None):
        """Faces d'une boîte : f devant (+w), r derrière, g gauche (-u), d droite, h dessus, b dessous."""
        (u0, u1), (y0, y1), (w0, w1) = sorted((u0, u1)), sorted((y0, y1)), sorted((w0, w1))
        coins = {'f': ((u0, y0, w1), (u1, y0, w1), (u0, y1, w1)), 'r': ((u1, y0, w0), (u0, y0, w0), (u1, y1, w0)),
                 'd': ((u1, y0, w1), (u1, y0, w0), (u1, y1, w1)), 'g': ((u0, y0, w0), (u0, y0, w1), (u0, y1, w0)),
                 'h': ((u0, y1, w1), (u1, y1, w1), (u0, y1, w0)), 'b': ((u0, y0, w0), (u1, y0, w0), (u0, y0, w1))}
        for f in faces:
            self.face(mat, *coins[f], pas)


JEU = Rep()                 # repère du jeu tel quel : u = x, w = z
LOIN = Rep(loin=True)       # ce que le joueur ne voit que de loin ou pas du tout : presque pas de place dans la lightmap


def quad_vers(mat, pts, dehors, rep=JEU):
    """Face dont on donne le côté visible : l'ordre des points est retourné s'il le faut."""
    n = (Vector(pts[1]) - Vector(pts[0])).cross(Vector(pts[2]) - Vector(pts[0]))
    rep.poly(mat, pts if n.dot(Vector(dehors)) >= 0 else pts[::-1])


# --- Le kit modulaire --------------------------------------------------------------------------------------------------------
def pilier(rep, u):
    """Pilier d'arcade de 0,6 × 0,6 × 4 m, en retrait de la rue (w de -0,6 à 0) ; base et chapiteau débordent de 5 cm."""
    rep.boite('beton.gris', u - 0.3, u + 0.3, 0.25, 3.1, -0.6, 0, 'frgd', pas=(None, 1.5))
    rep.boite('beton.gris', u - 0.35, u + 0.35, 0, 0.25, -0.65, 0.05, 'frgdh')
    rep.boite('beton.gris', u - 0.35, u + 0.35, 3.1, 3.3, -0.65, 0.05, 'frgdhb')


def volet(rep, sens, etat, mat, L=0.7, H=1.9):
    """Volet persienné posé sur sa charnière (origine du repère). sens : +1 s'étend vers +u, -1 vers -u.
    etat : ferme, entrouvert, ouvert, pend (arraché d'un gond), absent."""
    if etat == 'absent':
        return
    angle = {'ferme': 0, 'entrouvert': 35, 'ouvert': 160, 'pend': 20}[etat]
    r = rep.sous(ry=-sens * angle, rw=-sens * 9 if etat == 'pend' else 0)
    r.boite(mat, 0, sens * L, 0, H, -0.06, -0.03, 'fgdhb' if etat == 'ferme' else 'fgdhbr')
    pas = (H - 0.2) / 4                                 # quatre lames
    for k in range(4):
        r.boite(mat, sens * 0.07, sens * (L - 0.07), 0.12 + k * pas, 0.02 + (k + 1) * pas, -0.03, 0.005, 'fgdhb')


def baie(rep, u0, y0, mur, volets=('ferme', 'ferme'), plaques=(), mat_plaque='brique.rouille', mat_volet='bois.jade'):
    """Travée d'étage de 4 × 4 m : mur, baie en retrait, appui, deux volets. plaques : cases (colonne, rangée) d'une autre matière."""
    ua, ub, ya, yb = u0 + 1.3, u0 + 2.7, y0 + 1.1, y0 + 3.0
    for i, (a, b) in enumerate(((u0, ua), (ua, ub), (ub, u0 + 4))):
        for j, (c, d) in enumerate(((y0, ya), (ya, yb), (yb, y0 + 4))):
            if (i, j) != (1, 1):
                rep.rect(mat_plaque if (i, j) in plaques else mur, a, b, c, d, 0, pas=(None, 1.0))
    rep.boite(mur, u0, ua, ya, yb, -0.2, 0, 'd')        # tableaux de la baie
    rep.boite(mur, ub, u0 + 4, ya, yb, -0.2, 0, 'g')
    rep.boite(mur, ua, ub, yb, y0 + 4, -0.2, 0, 'b')
    rep.boite(mur, ua, ub, y0, ya, -0.2, 0, 'h')
    rep.rect('tole.charbon', ua, ub, ya, yb, -0.2)      # le noir de la pièce
    rep.boite('beton.gris', ua - 0.1, ub + 0.1, ya - 0.12, ya, 0, 0.1, 'fgdhb')   # appui
    volet(rep.sous(ua, ya), 1, volets[0], mat_volet)
    volet(rep.sous(ub, ya), -1, volets[1], mat_volet)


def devanture(rep, u0, mur, fermeture='rideau', mat_fermeture='tole.rouille', haut=4.0, soubassement=None):
    """Travée de boutique fermée de 4 m : pilastres, rideau de tôle ou volets de planches, imposte à barreaux, bandeau."""
    ua, ub, p = u0 + 0.4, u0 + 3.6, 0.12
    yi = haut - (0.3 if haut >= 4 else 0.15)            # haut de l'imposte
    for a, b in ((u0, ua), (ub, u0 + 4)):
        rep.rect(soubassement or mur, a, b, 0, 1.2, 0)
        rep.rect(mur, a, b, 1.2, haut, 0, pas=(None, 1.5))
    rep.rect(mur, ua, ub, yi, haut, 0, pas=(1.6, None))
    rep.boite(mur, u0, ua, 0, yi, -p, 0, 'd')
    rep.boite(mur, ub, u0 + 4, 0, yi, -p, 0, 'g')
    rep.boite(mur, ua, ub, yi, haut, -p, 0, 'b')
    if fermeture == 'rideau':
        rep.rect(mat_fermeture, ua, ub, 0, 3.0, -p, pas=(1.6, 1.5))
        for y in (0.6, 1.2, 1.8, 2.4):                  # nervures de la tôle
            rep.boite(mat_fermeture, ua, ub, y, y + 0.06, -p, -p + 0.03, 'fhb')
    else:
        for k in range(5):                              # planches debout, à recouvrement
            rep.boite('bois.brut', ua + k * 0.64, ua + (k + 1) * 0.64, 0, 3.0, -p - 0.01, -p + 0.025 * (k % 2), 'fgd' if k % 2 else 'f', pas=(None, 1.5))
        for y in (0.7, 2.2):
            rep.boite('bois.brut', ua, ub, y, y + 0.14, -p, -p + 0.07, 'fhb')
    rep.boite('beton.gris', ua, ub, 3.0, 3.1, -p, -0.03, 'fb')
    rep.rect('tole.charbon', ua, ub, 3.1, yi, -p)
    for k in range(4):                                  # barreaux de l'imposte
        uc = ua + (k + 0.5) * (ub - ua) / 4
        rep.boite('tole.rouille', uc - 0.03, uc + 0.03, 3.1, yi, -p, -p + 0.05, 'fgd')


def porte(rep, u0, mur, haut=3.6, ep=0.4):
    """Porte ouverte de 4 × 3 m dans un mur épais de 0,4 m : la baie reste vide, on n'en fait que le linteau et les tableaux."""
    rep.rect('beton.gris', u0, u0 + 4, 3, haut, 0, pas=(2, None))
    rep.boite('beton.gris', u0, u0 + 4, 3, haut, -ep, 0, 'b', pas=(2, None))
    rep.boite('enduit.ivoire', u0, u0 + 4, 3, haut, -ep, 0, 'r', pas=(2, None))
    rep.boite(mur, u0 - 0.4, u0, 0, 3, -ep, 0, 'd', pas=(None, 1.5))
    rep.boite(mur, u0 + 4, u0 + 4.4, 0, 3, -ep, 0, 'g', pas=(None, 1.5))


def acrotere(rep, u0, u1, mur, y=8.0):
    """Corniche puis acrotère, au-dessus de la façade."""
    rep.boite('beton.gris', u0, u1, y, y + 0.15, 0, 0.15, 'fgdhb', pas=(4, None))
    rep.boite(mur, u0, u1, y + 0.15, y + 0.8, -0.3, 0.05, 'fgdhr', pas=(4, None))


def marquise(rep, u0, u1, manquantes=(), ya=3.95, yb=3.45, s=1.2):
    """Marquise de toile rayée, en bandes de 0,8 m, sur trois bras de fer. Rien sous 3,3 m."""
    for k in range(round((u1 - u0) / 0.8)):
        if k in manquantes:
            continue
        a, b = u0 + k * 0.8, u0 + (k + 1) * 0.8
        m = 'enduit.ivoire' if k % 2 else 'enduit.jade'
        rep.poly(m, [(a, yb, s), (b, yb, s), (b, ya, 0), (a, ya, 0)])       # dessus
        rep.poly(m, [(a, ya - 0.01, 0), (b, ya - 0.01, 0), (b, yb - 0.01, s - 0.01), (a, yb - 0.01, s - 0.01)])   # dessous, 1 cm plus bas
        rep.boite(m, a, b, yb - 0.15, yb, s - 0.01, s, 'fr')                # lambrequin
    for u in (u0 + 0.02, (u0 + u1) / 2, u1 - 0.02):
        rep.boite('tole.charbon', u - 0.02, u + 0.02, yb - 0.02, yb + 0.02, 0, s, 'gdb')


def balcon(rep, u0, u1, y=4.0, s=0.8):
    """Balcon ajouré en applique : dalle, barreaux, main courante. De y à y + 1."""
    fer = 'tole.rouille'
    rep.boite('beton.gris', u0, u1, y, y + 0.12, 0, s, 'fgdhb')
    rep.boite(fer, u0, u1, y + 0.94, y + 1.0, s - 0.05, s, 'fhbr')
    rep.boite(fer, u0, u1, y + 0.3, y + 0.34, s - 0.045, s - 0.005, 'fhbr')
    for u in (u0, u1 - 0.05):
        rep.boite(fer, u, u + 0.05, y + 0.94, y + 1.0, 0, s - 0.05, 'gdhb')
        for w in (0.2, 0.45):
            rep.boite(fer, u, u + 0.04, y + 0.12, y + 0.94, w, w + 0.04, 'fgdr')
    n = round((u1 - u0) / 0.34)
    for k in range(n + 1):
        u = u0 + k * (u1 - u0 - 0.04) / n
        rep.boite(fer, u, u + 0.04, y + 0.12, y + 0.94, s - 0.045, s - 0.005, 'fgdr')


def enseigne(rep, u, etat, y=4.5):
    """Support d'enseigne en saillie de 1,2 m, de y à y + 2 : potence de fer et panneau SANS inscription.
    etat : panneau (délavé), cadre (vide), pend (de travers, sur une seule attache)."""
    fer = 'tole.charbon'
    rep.boite(fer, u - 0.05, u + 0.05, y + 1.2, y + 2.0, 0, 0.03, 'fgdhb')          # platine
    rep.boite(fer, u - 0.025, u + 0.025, y + 1.85, y + 1.9, 0, 1.2, 'fgdhb')        # bras
    rep.sous(u, y + 1.3, 0, ru=-38).boite(fer, -0.02, 0.02, -0.02, 0.02, 0, 0.89, 'gdhb')   # jambe de force
    attaches = (0.5,) if etat == 'pend' else (0.3, 1.0)
    for w in attaches:
        rep.boite(fer, u - 0.012, u + 0.012, y + 1.7, y + 1.85, w - 0.012, w + 0.012, 'fgdr')
    if etat == 'panneau':
        rep.boite('enduit.ivoire', u - 0.03, u + 0.03, y + 0.1, y + 1.7, 0.2, 1.1, 'fgdhbr')
    elif etat == 'cadre':
        for w in (0.2, 1.05):
            rep.boite(fer, u - 0.025, u + 0.025, y + 0.1, y + 1.7, w, w + 0.05, 'fgdrhb')
        for yy in (y + 0.1, y + 1.65):
            rep.boite(fer, u - 0.025, u + 0.025, yy, yy + 0.05, 0.25, 1.05, 'gdhb')
        rep.boite('bois.jade', u - 0.012, u + 0.012, y + 0.15, y + 0.55, 0.25, 0.7, 'gd')   # un reste de panneau
    else:
        rep.sous(u, y + 1.85, 0.5, ru=14).boite('bois.jade', -0.03, 0.03, -1.3, -0.12, -0.15, 0.65, 'fgdhbr')


def abat_jour(cx, y, cz, tige):
    """Lampe : abat-jour de tôle (bas à y), ampoule, tige jusqu'à y + tige."""
    haut = [(cx + a * 0.08, y + 0.22, cz + b * 0.08) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bas = [(cx + a * 0.26, y, cz + b * 0.26) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(4):
        j = (i + 1) % 4
        q = [bas[i], bas[j], haut[j], haut[i]]
        m = (Vector(bas[i]) + Vector(bas[j])) / 2 - Vector((cx, y, cz))
        quad_vers('tole.charbon', q, m + Vector((0, 0.3, 0)))
        c = Vector((cx, y + 0.02, cz))                                      # l'intérieur, émaillé : un peu plus petit, sommets à part
        quad_vers('enduit.ivoire', [c + (Vector(v) - c) * 0.94 for v in q], -m - Vector((0, 0.3, 0)))
    JEU.boite('tole.charbon', cx - 0.08, cx + 0.08, y + 0.21, y + 0.22, cz - 0.08, cz + 0.08, 'hb')
    JEU.boite('enduit.ivoire', cx - 0.05, cx + 0.05, y + 0.02, y + 0.14, cz - 0.05, cz + 0.05, 'frgdb')
    JEU.boite('tole.charbon', cx - 0.015, cx + 0.015, y + 0.22, y + tige, cz - 0.015, cz + 0.015, 'frgd')


def fil(a, b, fleche=0.4, seg=4, r=0.02):
    """Fil tendu de a à b, qui pend de `fleche` au milieu : section en triangle, pour être vu de partout."""
    a, b = Vector(a), Vector(b)
    axe = (b - a).normalized()
    cote = axe.cross(Vector((0, 1, 0))).normalized()
    haut = cote.cross(axe)
    dec = [haut * r, (cote * 0.866 - haut * 0.5) * r, (-cote * 0.866 - haut * 0.5) * r]
    pt = lambda t: a + (b - a) * t - Vector((0, 4 * fleche * t * (1 - t), 0))
    for i in range(seg):
        p, q = pt(i / seg), pt((i + 1) / seg)
        for k in range(3):
            d0, d1 = dec[k], dec[(k + 1) % 3]
            quad_vers('tole.charbon', [p + d0, p + d1, q + d1, q + d0], d0 + d1)


def poteau(bx, bz, traverses, mat='bois.brut', rep=JEU):
    """Poteau électrique de 0,3 m de côté et de 8 m. traverses : (y, z0, z1, [z des isolateurs]). Rend le haut des isolateurs."""
    cx = (bx[0] + bx[1]) / 2
    rep.boite(mat, bx[0], bx[1], 0, 8, bz[0], bz[1], 'frgdh', pas=(None, 2))
    tetes = []
    for y, z0, z1, isolateurs in traverses:
        rep.boite(mat, cx - 0.05, cx + 0.05, y, y + 0.1, z0, z1, 'frgdhb')
        for z in isolateurs:
            rep.boite('enduit.ivoire', cx - 0.04, cx + 0.04, y + 0.1, y + 0.24, z - 0.04, z + 0.04, 'frgdh')
            tetes.append((cx, y + 0.22, z))
    return tetes


def pan_eventre(rep, u_coin, sens, mur, hauteurs, briques=(1, 2, 5), y0=4.0, ep=0.35):
    """Pan de mur éventré par le souffle : colonnes de 0,5 m dont le haut monte en gradins à partir du coin.
    On voit la tranche et le dos du mur ; rien ne dépasse du nu de la façade."""
    vers_coin, autre = ('g', 'd') if sens > 0 else ('d', 'g')
    prec = hauteurs[0]
    for k, h in enumerate(hauteurs):
        a, b = u_coin + sens * k * 0.5, u_coin + sens * (k + 1) * 0.5
        rep.rect('brique.rouille' if k in briques else mur, a, b, y0, h, 0, pas=(None, 1.2))
        rep.boite('brique.rouille', a, b, y0, h, -ep, 0, 'h')
        rep.boite('enduit.gris', a, b, y0, h, -ep, 0, 'r')
        if h > prec:
            rep.boite('brique.rouille', a, b, prec, h, -ep, 0, vers_coin)
        elif h < prec:
            rep.boite('brique.rouille', a - sens * 0.5, a, h, prec, -ep, 0, autre)
        prec = h
    fin = u_coin + sens * len(hauteurs) * 0.5
    rep.boite('brique.rouille', fin, fin + sens * ep, prec, 8.8, -ep, 0, vers_coin)


# --- Le coin de rue ----------------------------------------------------------------------------------------------------------
def sol():
    cassures = ((-13.2, 0.8, 2.7, 1.5), (7.5, -1.2, 3.2, 1.3), (15.2, 2.4, 1.7, 1.2), (0.6, 12.5, 1.6, 2.7))  # cx, cz, rx, rz

    def chaussee(x0, x1, z0, z1):
        dans = lambda x, z: any(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1 for cx, cz, rx, rz in cassures)
        mat = lambda casse: 'beton.gris' if casse else 'pave.sombre'
        for x in range(x0, x1):
            for z in range(z0, z1):
                coins = [(x, z + 1), (x + 1, z + 1), (x + 1, z), (x, z)]            # dans le sens des faces du dessus
                c = [dans(*p) for p in coins]
                if sum(c) in (0, 4) or c[0] == c[2] and c[1] == c[3]:
                    JEU.boite(mat(dans(x + 0.5, z + 0.5)), x, x + 1, 0, 0, z, z + 1, 'h')
                    continue
                for casse in (True, False):                                         # bord de cassure : la case est coupée par le milieu de ses côtés
                    pts = []
                    for i in range(4):
                        (ax, az), (bx, bz) = coins[i], coins[(i + 1) % 4]
                        if c[i] == casse:
                            pts.append((ax, 0, az))
                        if c[i] != c[(i + 1) % 4]:
                            pts.append(((ax + bx) / 2, 0, (az + bz) / 2))
                    JEU.poly(mat(casse), pts)

    chaussee(-20, 20, -4, 4)                                                # la rue
    chaussee(-4, 4, 4, 20)                                                  # la ruelle
    # Dallage de la galerie et de la boutique, coupé au nu du mur des boutiques (z = -7,8 et -8,2) : aucun sommet dans le mur.
    JEU.boite('pave.gris', -20, 20, 0, 0, -7, -4, 'h', pas=1)
    JEU.boite('pave.gris', -20, 20, 0, 0, -7.8, -7, 'h', pas=1)
    JEU.boite('pave.gris', -12, 8, 0, 0, -12, -9, 'h', pas=1)
    JEU.boite('pave.gris', -12, 8, 0, 0, -9, -8.2, 'h', pas=1)
    for a, b in PORTES:                                                     # seuils
        JEU.boite('beton.gris', a, b, 0, 0, -8.2, -7.8, 'h', pas=(2, None))
    hasard = random.Random(5)
    for cx, cz, r in ((-14.5, 1.8, 1.5), (-7, -2.2, 1.2), (-1, 1.0, 1.7), (5.5, -0.8, 1.3), (12, 1.8, 1.5), (16.5, -2.0, 1.1),
                      (1.2, 8.5, 1.4), (-1.6, 14.5, 1.6)):                  # flaques, dans les creux
        ex = hasard.uniform(0.55, 0.9)                                      # plus longue dans le sens de la rue
        pts = []
        for k in range(9):
            t, rr = k * 2 * pi / 9, r * hasard.uniform(0.6, 1.0)
            pts.append((cx + rr * cos(t), 0.01, cz - rr * sin(t) * ex))
        JEU.poly('flaque', pts)


def rangee_nord():
    R = Rep.facade((-20, 0, -4), (0, 1))                # façade sur rue : u = x + 20, w = z + 4
    F = Rep.facade((-20, 0, -7.8), (0, 1))              # mur des boutiques, face sud
    volets = (('ferme', 'ferme'), ('ferme', 'entrouvert'), ('absent', 'ferme'), ('ferme', 'ferme'), ('ouvert', 'ferme'),
              ('ferme', 'pend'), ('ferme', 'ferme'), ('absent', 'absent'), ('entrouvert', 'ferme'), ('ferme', 'ouvert'))
    plaques = {1: {(0, 0)}, 4: {(2, 1), (2, 0)}, 6: {(0, 2)}, 8: {(2, 2), (1, 2)}}
    fermetures = {0: ('rideau', 'tole.rouille'), 1: ('planches', None), 3: ('rideau', 'tole.charbon'), 5: ('planches', None),
                  7: ('rideau', 'tole.rouille'), 8: ('rideau', 'tole.charbon'), 9: ('planches', None)}
    for i in range(10):
        u = 4 * i
        pilier(R, u)
        R.rect('beton.gris', u, u + 4, 3.3, 4.0, 0, pas=(2, None))                      # poutre : bandeau sur rue
        R.boite('beton.gris', u, u + 4, 3.3, 3.6, -0.6, 0, 'rb', pas=(2, None))         # retombée sous le plafond
        baie(R, u, 4, 'enduit.ivoire', volets[i], plaques.get(i, ()))
        if i in fermetures:
            devanture(F, u, 'enduit.ivoire', *fermetures[i], haut=3.6, soubassement='enduit.jade')
        else:
            porte(F, u, 'enduit.ivoire')
    pilier(R, 40)
    acrotere(R, 0, 40, 'enduit.ivoire')
    enseigne(R, 12, 'panneau')
    JEU.boite('enduit.ivoire', -20, 20, 3.6, 4, -7.8, -4.6, 'b', pas=(1, 1.1))          # plafond de la galerie, blanchi
    # L'arrière-boutique : rien au sol. Enduit clair (sali par la texture et l'occlusion) : en gris, la pièce cuisait noire.
    g = 'enduit.ivoire'
    JEU.rect(g, -12, 8, 0, 3.6, -12, pas=(1, 1.8))
    JEU.boite(g, -13, -12, 0, 3.6, -12, -8.2, 'd', pas=(1, 1.8))
    JEU.boite(g, 8, 9, 0, 3.6, -12, -8.2, 'g', pas=(1, 1.8))
    JEU.boite(g, -12, 8, 3.6, 4, -12, -8.2, 'b', pas=(1, 1.3))
    for u in (12, 20):                                                                  # dos des travées fermées, entre les portes
        F.boite(g, u, u + 4, 0, 3.6, -0.4, 0, 'r', pas=(1, 1.8))
    abat_jour(LAMPES[1][0][0], 3.32, LAMPES[1][0][2], 0.28)                             # lampe de la galerie, devant les portes


def immeuble_sud_ouest():
    """Enduit jade, volets de bois brut, marquise sur la rue, balcon sur la ruelle."""
    N = Rep.facade((-4, 0, 4), (0, -1))                 # façade nord : u = -4 - x
    E = Rep.facade((-4, 0, 20), (1, 0))                 # façade est : u = 20 - z
    mur = 'enduit.jade'
    vn = (('ferme', 'ouvert'), ('ferme', 'ferme'), ('entrouvert', 'absent'), ('ferme', 'ferme'))
    ve = (('ferme', 'ferme'), ('absent', 'pend'), ('ouvert', 'ferme'), ('ferme', 'entrouvert'))
    fn = (('planches', None), ('rideau', 'tole.charbon'), ('rideau', 'tole.rouille'), ('planches', None))
    fe = (('rideau', 'tole.rouille'), ('planches', None), ('rideau', 'tole.charbon'), ('planches', None))
    for k in range(4):
        devanture(N, 4 * k, mur, *fn[k], soubassement='beton.gris')
        devanture(E, 4 * k, mur, *fe[k], soubassement='beton.gris')
        baie(N, 4 * k, 4, mur, vn[k], {(0, 0)} if k == 3 else (), mat_volet='bois.brut')
        baie(E, 4 * k, 4, mur, ve[k], {(2, 2), (2, 1)} if k == 0 else (), mat_volet='bois.brut')
    acrotere(N, 0, 16, mur)
    acrotere(E, 0, 16, mur)
    marquise(N, 4, 12, manquantes=(6,))
    balcon(E, 8.3, 11.7)


def immeuble_sud_est():
    """Brique, restes d'enduit ivoire qui pèle, soubassement carrelé ; l'angle haut du carrefour est éventré."""
    N = Rep.facade((20, 0, 4), (0, -1))                 # façade nord : u = 20 - x ; le carrefour est à u = 16
    O = Rep.facade((4, 0, 4), (-1, 0))                  # façade ouest : u = z - 4 ; le carrefour est à u = 0
    mur, reste = 'brique.rouille', 'enduit.ivoire'
    vn = (('ferme', 'ferme'), ('pend', 'ferme'), ('ferme', 'absent'))
    vo = (('absent', 'ferme'), ('ferme', 'ferme'), ('ferme', 'entrouvert'))
    pn = ({(0, 1), (0, 2), (1, 2)}, {(2, 0), (2, 1), (1, 0)}, {(0, 2), (1, 2), (2, 2), (2, 1)})
    po = ({(0, 0), (0, 1)}, {(1, 2), (2, 2), (2, 1)}, {(0, 2), (0, 1), (1, 0)})
    for k in range(4):
        devanture(N, 4 * k, reste, 'planches' if k % 2 else 'rideau', 'tole.charbon', soubassement='pave.gris')
        devanture(O, 4 * k, reste, 'rideau' if k % 2 else 'planches', 'tole.rouille', soubassement='pave.gris')
    for k in range(3):
        baie(N, 4 * k, 4, mur, vn[k], pn[k], mat_plaque=reste)
        baie(O, 4 * (k + 1), 4, mur, vo[k], po[k], mat_plaque=reste)
    acrotere(N, 0, 12, mur)
    acrotere(O, 4, 16, mur)
    pan_eventre(N, 16, -1, mur, (5.0, 5.3, 5.2, 6.0, 6.6, 6.4, 7.3, 7.8))
    pan_eventre(O, 0, 1, mur, (5.0, 5.4, 6.1, 5.9, 6.9, 7.5, 7.2, 8.0), briques=(0, 3, 4))
    # La pièce mise à nu : son plancher, ses deux cloisons, deux solives restées en l'air.
    JEU.boite('bois.brut', 4, 8, 4, 4, 4, 8, 'h', pas=2)
    Rep.facade((8, 0, 4), (-1, 0)).rect('enduit.gris', 0, 4, 4, 8.2, 0, pas=2)
    Rep.facade((8, 0, 8), (0, -1)).rect('enduit.gris', 0, 4, 4, 8.2, 0, pas=2)
    JEU.boite('bois.brut', 4.4, 8, 7.5, 7.68, 6.6, 6.75, 'frhbg')
    JEU.sous(8, 7.6, 5.2, rw=14).boite('bois.brut', -3.2, 0, -0.09, 0.09, -0.07, 0.07, 'frhbg')
    enseigne(N, 8, 'cadre')
    enseigne(O, 8, 'pend')


def reseau():
    """Deux poteaux aux places de coin.ts, leurs fils, la lampe de rue au coin de la ruelle."""
    (x1, z1), (x2, z2) = POTEAUX
    t1 = poteau(x1, z1, ((7.4, 3.0, 4.6, (3.1, 3.6, 4.5)), (6.6, 3.4, 4.5, (3.5, 4.4))))
    t2 = poteau(x2, z2, ((7.4, 2.5, 3.95, (2.6, 3.1, 3.6)), (6.6, 2.9, 3.95, (3.0, 3.5))))
    o1 = poteau((-26.0, -25.7), (3.3, 3.6), ((7.4, 2.7, 4.2, (2.9, 4.0)),), rep=LOIN)   # relais hors du coin, dans la brume
    e1 = poteau((26.0, 26.3), (2.6, 2.9), ((7.4, 2.0, 3.5, (2.2, 3.3)),), rep=LOIN)
    for i in range(3):
        fil(t1[i], t2[i], 0.6, 5)
    fil(t1[0], o1[0], 0.5, 5); fil(t1[2], o1[1], 0.5, 5)
    fil(t2[0], e1[0], 0.3, 3); fil(t2[2], e1[1], 0.3, 3)
    for tete, mur in ((t1[3], (-6.0, 6.9, -4.0)), (t1[4], (4.0, 6.9, 13.0)), (t2[3], (16.0, 6.9, -4.0))):   # vers les façades
        fil(tete, mur, 0.3)
        JEU.boite('enduit.ivoire', mur[0] - 0.05, mur[0] + 0.05, mur[1] - 0.07, mur[1] + 0.07, mur[2] - 0.05, mur[2] + 0.05, 'frgdhb')
    # Lampe de rue sur potence, au poteau du coin de la ruelle : tête vers y = 5, au-dessus de la ruelle.
    lx, _, lz = LAMPES[0][0]
    JEU.boite('tole.charbon', x1[1], lx + 0.1, 5.43, 5.48, lz - 0.02, lz + 0.02, 'frhbd')
    JEU.sous(x1[1], 4.9, lz, rw=degrees(atan2(0.53, 1.0))).boite('tole.charbon', 0, hypot(0.53, 1.0), -0.015, 0.015, -0.015, 0.015, 'frhb')
    abat_jour(lx, 5.0, lz, 0.43)


def fermetures():
    """Les trois bouts fermés : on voit qu'on ne passe pas. Rien ne dépasse de plus de 10 cm vers l'intérieur."""
    O = Rep.facade((-20, 0, 4), (1, 0))                 # ouest : palissade de tôles, u = 4 - z
    O.rect('tole.charbon', 0, 12, 0, 3.1, 0)            # fond sombre derrière les joints
    for k in range(12):
        h = 3.6 if k >= 8 else (3.4, 3.25, 3.4, 3.1, 3.4, 3.3, 3.4, 3.2)[k]             # jusqu'au plafond sous la galerie
        O.rect('tole.charbon' if k in (3, 9) else 'tole.rouille', k - 0.04 * (k % 2), k + 1 + 0.04 * (k % 2), 0, h,
               0.02 + 0.03 * (k % 2), pas=(None, 1.8))
    for y in (1.0, 2.4):
        O.boite('bois.brut', 0, 12, y, y + 0.12, 0.05, 0.09, 'fhb', pas=(2, None))
    E = Rep.facade((20, 0, -8), (-1, 0))                # est : mur de parpaings et portail de tôle, u = z + 8
    E.rect('beton.gris', 0, 4, 0, 3.6, 0, pas=(1, 1.2))
    E.rect('beton.gris', 4, 6, 0, 3.0, 0, pas=1)
    E.rect('beton.gris', 10, 12, 0, 3.0, 0, pas=1)
    E.rect('beton.gris', 6, 10, 2.8, 3.0, 0, pas=(2, None))
    E.boite('beton.gris', 4, 12, 2.9, 3.0, -0.3, 0, 'h', pas=(2, None))
    E.boite('beton.gris', 4, 6, 0, 2.8, -0.08, 0, 'd')
    E.boite('beton.gris', 10, 12, 0, 2.8, -0.08, 0, 'g')
    E.boite('beton.gris', 6, 10, 2.8, 3.0, -0.08, 0, 'b')
    E.rect('tole.rouille', 6, 10, 0, 2.8, -0.08, pas=(1, 1.4))
    for y in (0.3, 1.4, 2.5):
        E.boite('tole.charbon', 6, 10, y, y + 0.08, -0.08, -0.03, 'fhb')
    E.boite('tole.charbon', 7.94, 8.06, 0, 2.8, -0.08, -0.02, 'fgd')
    E.boite('tole.charbon', 7.8, 8.2, 1.25, 1.45, -0.02, 0.03, 'fgdhb')                 # chaîne et cadenas
    S = Rep.facade((4, 0, 20), (0, -1))                 # fond de la ruelle : mur de briques, porte de bois condamnée, u = 4 - x
    S.rect('brique.rouille', 0, 3.3, 0, 3.6, 0, pas=(1.1, 1.2))
    S.rect('brique.rouille', 4.7, 8, 0, 3.6, 0, pas=(1.1, 1.2))
    S.rect('brique.rouille', 3.3, 4.7, 2.3, 3.6, 0)
    S.boite('brique.rouille', 0, 3.3, 0, 2.3, -0.1, 0, 'd')
    S.boite('brique.rouille', 4.7, 8, 0, 2.3, -0.1, 0, 'g')
    S.boite('brique.rouille', 3.3, 4.7, 2.3, 3.6, -0.1, 0, 'b')
    S.rect('bois.jade', 3.3, 4.7, 0, 2.3, -0.1, pas=(None, 1.2))
    S.boite('beton.gris', 3.2, 4.8, 2.3, 2.45, 0, 0.04, 'fgdhb')
    for y, a in ((0.6, 8), (1.25, -6), (1.9, 4)):                                       # planches clouées en travers
        S.sous(4.0, y, 0, rw=a).boite('bois.brut', -0.95, 0.95, -0.08, 0.08, -0.02, 0.04, 'fgdhb')
    S.boite('beton.gris', 0, 8, 3.6, 3.7, -0.3, 0.05, 'fhb', pas=(2, None))


def lointain():
    """Toits et murs que le joueur ne voit pas (ils arrêtent la lumière), puis les silhouettes au-delà des fermetures."""
    b = 'beton.gris'
    LOIN.boite(b, -20, 20, 0, 8.2, -12.4, -4.3, 'hrgd')                 # rangée nord
    LOIN.boite(b, -20, -4, 0, 8.2, 4, 20, 'hgf')                        # immeuble sud-ouest
    LOIN.boite(b, 8, 20, 0, 8.2, 4, 20, 'hfd')                          # immeuble sud-est, sans l'angle éventré
    LOIN.boite(b, 4, 8, 0, 8.2, 8, 20, 'hf')

    def toit(x0, x1, z0, z1, h, hf, mat):
        zm = (z0 + z1) / 2
        LOIN.poly(mat, [(x0, h, z1), (x1, h, z1), (x1, h + hf, zm), (x0, h + hf, zm)])
        LOIN.poly(mat, [(x1, h, z0), (x0, h, z0), (x0, h + hf, zm), (x1, h + hf, zm)])
        LOIN.poly(mat, [(x1, h, z1), (x1, h, z0), (x1, h + hf, zm)])
        LOIN.poly(mat, [(x0, h, z0), (x0, h, z1), (x0, h + hf, zm)])

    for x0, x1, z0, z1, h, mat, pente in (
            (-38, -26, -15, -3, 14, 'enduit.gris', 0), (-52, -40, -2, 12, 18, b, 0), (-36, -25, 6, 15, 10, 'enduit.jade', 3),   # ouest
            (26, 38, -11, 2, 12, 'enduit.jade', 0), (41, 53, -5, 10, 17, b, 0), (27, 36, 5, 14, 10, 'enduit.gris', 3),         # est
            (-9, 2, 27, 39, 13, 'enduit.gris', 3.5), (3, 13, 35, 47, 17, b, 0)):                                               # sud
        LOIN.boite(mat, x0, x1, 0, h, z0, z1, 'frgdh')
        if pente:
            toit(x0, x1, z0, z1, h, pente, 'tole.rouille')
    for dx in (-1.6, 1.6):                                              # château d'eau, à l'ouest
        for dz in (-1.6, 1.6):
            LOIN.boite(b, -46 + dx - 0.2, -46 + dx + 0.2, 0, 17, -11 + dz - 0.2, -11 + dz + 0.2, 'frgd')
    LOIN.boite('tole.rouille', -48.4, -43.6, 17, 21, -13.4, -8.6, 'frgdhb')
    LOIN.boite('brique.rouille', 31, 32.6, 0, 23, -7.5, -5.9, 'frgdh')  # cheminée, à l'est


# --- Maillages -----------------------------------------------------------------------------------------------------------------
def uv_metre(p, n):
    """Projection par boîte : 1 unité d'UV = 2 m, sur l'axe dominant de la normale."""
    axe = max(range(3), key=lambda i: abs(n[i]))
    u, v = ((p.z, p.y), (p.x, -p.z), (p.x, p.y))[axe]
    return u / 2, v / 2


def construire(scene):
    """Un objet par matière (et un second, « .loin », pour le lointain), sommets soudés."""
    materiaux = {}
    for nom, teinte in MATIERES.items():
        m = bpy.data.materials.new(nom)
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*lineaire(teinte), 1)
        bsdf.inputs['Roughness'].default_value = 0.15 if nom == 'flaque' else 0.9
        materiaux[nom] = m
    lots = {}
    for mat, pts, loin in FACES:
        lots.setdefault((mat, loin), []).append(pts)
    objets = []
    for (mat, loin), faces in sorted(lots.items()):
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new('UVMap')
        for pts in faces:
            n = (pts[1] - pts[0]).cross(pts[2] - pts[0])
            f = bm.faces.new([bm.verts.new(vers_blender(p)) for p in pts])
            for boucle, p in zip(f.loops, pts):
                boucle[uv].uv = uv_metre(p, n)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        nom = mat + ('.loin' if loin else '')
        me = bpy.data.meshes.new(nom)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(materiaux[mat])
        o = bpy.data.objects.new(nom, me)
        scene.collection.objects.link(o)
        if mat == 'flaque':                             # posée 1 cm au-dessus du sol, elle ne doit pas lui faire d'ombre
            o.visible_shadow = o.visible_diffuse = False
        objets.append(o)
    return objets, materiaux


def seul(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def triangles(objs):
    return sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)


def uv_lumiere(objs):
    """Second jeu d'UV, tout le modèle dans un seul carré, sans chevauchement.
    Les grandes faces sont dépliées par Blender ; le lointain est rétréci le temps du dépliage et y prend peu de place.
    Les petites faces (lames, barreaux, fils : des milliers) recevraient chacune un îlot et sa marge, et mangeraient l'image :
    elles sont rangées à la main dans une bande en bas, une case de 3 × 3 pixels chacune (une teinte de lumière par face)."""
    PX, CASE = 1024, 4
    petites = []
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    for o in objs:
        me, loin = o.data, o.name.endswith('.loin')
        me.uv_layers.active = me.uv_layers.new(name='UVLumiere')
        me.vertices.foreach_set('select', [False] * len(me.vertices))
        me.edges.foreach_set('select', [False] * len(me.edges))
        for p in me.polygons:
            cotes = [(me.vertices[a].co - me.vertices[b].co).length for a, b in p.edge_keys]
            p.select = loin or len(cotes) > 4 or not (p.area < 0.3 or min(cotes) < 0.13)
            if not p.select:
                petites.append((o, p.index))
        if loin:
            me.transform(Matrix.Scale(REDUCTION_LOIN, 4))
    seul(*objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.smart_project(angle_limit=radians(66), island_margin=0.003)   # ne touche que les faces sélectionnées
    bpy.ops.object.mode_set(mode='OBJECT')
    bande = ceil(len(petites) / (PX // CASE)) * CASE / PX
    for o in objs:
        if o.name.endswith('.loin'):
            o.data.transform(Matrix.Scale(1 / REDUCTION_LOIN, 4))
        couche = o.data.uv_layers['UVLumiere'].data
        uv = np.empty(len(couche) * 2, dtype=np.float32)
        couche.foreach_get('uv', uv)
        uv[1::2] = bande + uv[1::2] * (1 - bande)                           # le dépliage de Blender, tassé au-dessus de la bande
        couche.foreach_set('uv', uv)
    for k, (o, i) in enumerate(petites):
        x, y = (k % (PX // CASE)) * CASE, (k // (PX // CASE)) * CASE
        couche = o.data.uv_layers['UVLumiere'].data
        for li, (dx, dy) in zip(o.data.polygons[i].loop_indices, ((0.25, 0.25), (2.75, 0.25), (2.75, 2.75), (0.25, 2.75))):
            couche[li].uv = ((x + dx) / PX, (y + dy) / PX)
    return len(petites), bande


def cuire_sommets(objs, **bake):
    """Cuisson dans l'unique attribut de couleur de chaque maillage (un seul : c'est lui que l'export « ACTIVE » écrit)."""
    for o in objs:
        me = o.data
        if not me.color_attributes:
            me.color_attributes.new('Cuisson', 'BYTE_COLOR', 'CORNER')
        me.color_attributes.active_color = me.color_attributes[0]
        seul(o)
        bpy.ops.object.bake(target='VERTEX_COLORS', **bake)


def exporter(chemin, objs, **options):
    seul(*objs)
    bpy.ops.export_scene.gltf(filepath=chemin, export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='ACTIVE',
                              export_cameras=False, export_lights=False, export_animations=False, **options)


# --- Relecture des GLB et contrôles ----------------------------------------------------------------------------------------------
def lire_glb(chemin):
    """Rend la liste des primitives du fichier : nom, matériau, attributs (tableaux numpy), indices."""
    d = open(chemin, 'rb').read()
    n = struct.unpack_from('<I', d, 12)[0]
    js = json.loads(d[20:20 + n])
    debut = 20 + n + 8
    assert all(not ({'rotation', 'translation', 'scale', 'matrix'} & set(nd)) for nd in js['nodes']), 'un noeud porte une transformation'

    def acc(i):
        a = js['accessors'][i]
        vue = js['bufferViews'][a['bufferView']]
        assert 'byteStride' not in vue, 'attributs entrelacés'
        t = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        v = np.frombuffer(d, dtype=t, count=a['count'] * nc, offset=debut + vue.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, nc)
        return v / np.iinfo(v.dtype).max if a.get('normalized') else v

    prims = []
    for m in js['meshes']:
        for p in m['primitives']:
            mat = js['materials'][p['material']]['name'] if 'material' in p else None
            prims.append({'nom': m['name'], 'materiau': mat, 'indices': acc(p['indices']).reshape(-1, 3),
                          **{k: acc(i) for k, i in p['attributes'].items()}})
    return prims


def resume(chemin, attributs, plafond=1.0):
    prims = lire_glb(chemin)
    pos = np.concatenate([p['POSITION'] for p in prims])
    coul = np.concatenate([p['COLOR_0'][:, :3] for p in prims])
    tris = sum(len(p['indices']) for p in prims)
    print('\n# %s : %d octets, %d maillage(s), %d triangles, %d sommets' % (os.path.basename(chemin), os.path.getsize(chemin), len(prims), tris, len(pos)))
    print('  attributs :', sorted(k for k in prims[0] if k.isupper()))
    print('  boite : x [%.2f ; %.2f]  y [%.2f ; %.2f]  z [%.2f ; %.2f]' % tuple(v for i in range(3) for v in (pos[:, i].min(), pos[:, i].max())))
    print('  COLOR_0 : moyenne %.3f, max %.3f, part des sommets >= 0,98 : %.2f %%' % (coul.mean(), coul.max(), 100 * (coul.max(axis=1) >= 0.98).mean()))
    print('  materiaux :', ', '.join(sorted({p['materiau'] or '-' for p in prims})))
    for p in prims:
        assert sorted(k for k in p if k.isupper()) == sorted(attributs), (p['nom'], [k for k in p if k.isupper()])
    assert pos[:, 0].min() <= -20 and pos[:, 0].max() >= 20 and pos[:, 2].min() <= -12 and pos[:, 2].max() >= 20
    assert pos[:, 1].min() <= 0 and pos[:, 1].max() >= 8
    assert 0.02 < coul.mean() < 0.97 and coul.max() <= plafond, 'COLOR_0 blanc, noir ou saturé'
    assert tris <= BUDGET_TRIANGLES, 'trop de triangles'
    return prims, tris


def coupe(poly, axe, borne, signe):
    """Sutherland-Hodgman : garde la part du polygone du côté signe·(p[axe] - borne) >= 0."""
    sortie = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        da, db = signe * (a[axe] - borne), signe * (b[axe] - borne)
        if da >= 0:
            sortie.append(a)
        if (da >= 0) != (db >= 0):
            sortie.append(a + (b - a) * (da / (da - db)))
    return sortie


def controler_cotes(prims):
    """Piliers, portes et poteaux aux cotes de coin.ts, à 5 cm près ; les trois baies des portes vides."""
    def boite_de(nom, x, y, z):
        p = np.concatenate([q['POSITION'] for q in prims if q['nom'] == nom])
        p = p[(p[:, 0] > x[0]) & (p[:, 0] < x[1]) & (p[:, 1] > y[0]) & (p[:, 1] < y[1]) & (p[:, 2] > z[0]) & (p[:, 2] < z[1])]
        assert len(p), 'rien de %s dans %s %s' % (nom, x, z)
        return p[:, 0].min(), p[:, 0].max(), p[:, 2].min(), p[:, 2].max()

    def proche(trouve, attendu, quoi):
        assert all(abs(a - b) <= 0.05 for a, b in zip(trouve, attendu)), '%s : %s au lieu de %s' % (quoi, trouve, attendu)

    for cx in PILIERS:                                  # le fût, entre la base et le chapiteau
        proche(boite_de('beton.gris', (cx - 0.36, cx + 0.36), (0.5, 3.0), (-4.66, -3.94)), (cx - 0.3, cx + 0.3, -4.6, -4.0), 'pilier x = %d' % cx)
    for (x, z) in POTEAUX:
        proche(boite_de('bois.brut', (x[0] - 0.06, x[1] + 0.06), (1, 7), (z[0] - 0.06, z[1] + 0.06)), (*x, *z), 'poteau %s' % (x,))
    tris = np.concatenate([p['POSITION'][p['indices'].astype(np.int64)] for p in prims]).astype(float)
    for a, b in PORTES:
        mini, maxi = np.array((a + 0.03, 0.03, -8.17)), np.array((b - 0.03, 2.97, -7.83))   # la baie, à 3 cm de ses bords
        for t in tris[((tris.max(axis=1) > mini) & (tris.min(axis=1) < maxi)).all(axis=1)]:
            poly = list(t)
            for axe in range(3):
                poly = coupe(poly, axe, mini[axe], 1) if poly else poly
                poly = coupe(poly, axe, maxi[axe], -1) if poly else poly
            assert len(poly) < 3, 'la baie de la porte x = %s n est pas vide : %s' % ((a, b), t.tolist())
        # Tableaux à x = a et x = b, linteau à y = 3 : il y a des sommets juste au bord de la baie.
        s = np.concatenate([p['POSITION'] for p in prims])
        s = s[(s[:, 2] > -8.25) & (s[:, 2] < -7.75) & (s[:, 0] > a - 0.05) & (s[:, 0] < b + 0.05)]
        for axe, v in ((0, a), (0, b), (1, 3.0)):
            assert (np.abs(s[:, axe] - v) < 0.05).any(), 'porte %s : pas de bord à %s' % ((a, b), v)
    print('  cotes : 11 piliers, 2 poteaux, 3 portes vides : conformes à 5 cm près')


# --- Rendus de contrôle ----------------------------------------------------------------------------------------------------------
VUES = (('1-ruelle-vers-nord', (0, 1.65, 9), (0, 1.65, -8), 105), ('2-rue-vers-est', (-17, 1.65, 0), (20, 1.65, 0), 105),
        ('3-galerie-vers-ouest', (10, 1.65, -6), (-20, 1.65, -6), 105), ('4-oiseau', (-30, 36, 36), (0, 1, 1), 62),
        ('5-rue-vers-sud', (2, 1.65, -3), (1, 2.5, 20), 105), ('6-angle-evente', (-7, 1.65, -2.5), (6, 5.5, 5), 80),
        ('7-rue-vers-ouest', (17, 1.65, 0.5), (-20, 2.5, 0), 105), ('8-boutique', (6, 1.65, -11), (-12, 1.65, -9), 105))


def rendus(scene, objet, dossier):
    """Les couleurs de sommets du traitement A, telles que le jeu les montrera ; une face vue de dos sort en magenta."""
    os.makedirs(dossier, exist_ok=True)
    for o in scene.objects:
        o.hide_render = o is not objet
    nt = objet.data.materials[0].node_tree
    nt.nodes.clear()
    attr, geo = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeNewGeometry')
    attr.attribute_name = 'Cuisson'
    em, dos, mix, fin = (nt.nodes.new(t) for t in ('ShaderNodeEmission', 'ShaderNodeEmission', 'ShaderNodeMixShader', 'ShaderNodeOutputMaterial'))
    dos.inputs['Color'].default_value = (1, 0, 1, 1)
    nt.links.new(attr.outputs['Color'], em.inputs['Color'])
    nt.links.new(geo.outputs['Backfacing'], mix.inputs[0])
    nt.links.new(em.outputs[0], mix.inputs[1])
    nt.links.new(dos.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], fin.inputs['Surface'])
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.30, 0.36, 0.33, 1)   # la couleur de la brume
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 1
    scene.cycles.samples, scene.cycles.use_denoising = 12, False
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 1280, 720, 100
    scene.render.image_settings.file_format = 'PNG'
    cam = bpy.data.cameras.new('controle')
    cam.sensor_fit, cam.clip_start, cam.clip_end = 'HORIZONTAL', 0.05, 500
    oc = bpy.data.objects.new('controle', cam)
    scene.collection.objects.link(oc)
    scene.camera = oc
    for nom, pos, cible, champ in VUES:
        oc.location = vers_blender(pos)
        oc.rotation_euler = (vers_blender(cible) - vers_blender(pos)).to_track_quat('-Z', 'Y').to_euler()
        cam.angle = radians(champ)
        scene.render.filepath = os.path.join(dossier, nom + '.png')
        bpy.ops.render.render(write_still=True)


# --- Déroulé -------------------------------------------------------------------------------------------------------------------
def principal():
    os.makedirs(SORTIE, exist_ok=True)
    scene = bpy.context.scene
    for o in list(scene.objects):
        bpy.data.objects.remove(o)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.seed, scene.cycles.use_animated_seed = 7, False            # graine fixe : relancer redonne les mêmes fichiers
    scene.view_settings.view_transform = 'Standard'

    sol(); rangee_nord(); immeuble_sud_ouest(); immeuble_sud_est(); reseau(); fermetures(); lointain()
    objets, materiaux = construire(scene)
    n = triangles(objets)
    n_flaques = triangles([o for o in objets if o.name.startswith('flaque')])
    print('construit : %d objets, %d triangles (%.1f s)' % (len(objets), n, time.time() - T0), flush=True)
    assert n <= BUDGET_TRIANGLES, 'trop de triangles : %d' % n
    print('UV de lumière : %d petites faces dans une bande de %.3f (%.1f s)' % (*uv_lumiere(objets), time.time() - T0), flush=True)

    # Lumière : ciel couvert ivoire-gris, soleil voilé venant du sud-ouest, haut de 50°.
    fond = scene.world.node_tree.nodes['Background']
    fond.inputs[0].default_value, fond.inputs[1].default_value = (*CIEL[0], 1), CIEL[1]
    soleil = bpy.data.lights.new('soleil', 'SUN')
    soleil.color, soleil.energy, soleil.angle = SOLEIL[0], SOLEIL[1], radians(18)
    os_ = bpy.data.objects.new('soleil', soleil)
    scene.collection.objects.link(os_)
    vers_soleil = vers_blender((-cos(radians(50)) * sin(radians(45)), sin(radians(50)), cos(radians(50)) * cos(radians(45))))
    os_.rotation_euler = vers_soleil.to_track_quat('Z', 'Y').to_euler()

    # 1. Traitement A : lumière × couleur de la matière, dans les couleurs de sommets.
    scene.cycles.samples = 256
    cuire_sommets(objets, type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'COLOR'})
    seul(*[o for o in objets if not o.name.startswith('flaque')])                       # A et B ont le sol sec : les flaques ne sont qu'à C
    bpy.ops.object.duplicate()
    bpy.ops.object.join()
    aplat = bpy.context.view_layer.objects.active
    aplat.name = aplat.data.name = 'coin'
    aplat.data.polygons.foreach_set('material_index', [0] * len(aplat.data.polygons))    # un seul matériau : un seul maillage dans le GLB
    aplat.data.materials.clear()
    aplat.data.materials.append(bpy.data.materials.new('aplat'))
    chemin_a = os.path.join(SORTIE, 'coin-a.glb')
    exporter(chemin_a, [aplat], export_texcoords=False, export_normals=False)
    aplat.hide_render = True                                                            # sinon il ferait de l'ombre aux cuissons suivantes
    print('A cuit et exporté (%.1f s)' % (time.time() - T0), flush=True)

    # 2. Lightmap : lumière seule (sans la couleur), avec les deux lampes ; tout est baissé pour ne pas saturer.
    fond.inputs[1].default_value = CIEL[1] * ECHELLE_LIGHTMAP
    soleil.energy = SOLEIL[1] * ECHELLE_LIGHTMAP
    for i, (pos, watts) in enumerate(LAMPES):
        l = bpy.data.lights.new('lampe%d' % i, 'SPOT')
        l.color, l.energy, l.shadow_soft_size, l.spot_size, l.spot_blend = LAMPE, watts * ECHELLE_LIGHTMAP, 0.08, radians(125), 0.6
        ol = bpy.data.objects.new(l.name, l)                                            # un projecteur neuf éclaire vers le bas
        ol.location = vers_blender(pos)
        scene.collection.objects.link(ol)
    image = bpy.data.images.new('coin-lumiere', 1024, 1024, alpha=False, float_buffer=True)
    for m in materiaux.values():
        noeud = m.node_tree.nodes.new('ShaderNodeTexImage')
        noeud.image = image
        m.node_tree.nodes.active = noeud
    scene.cycles.samples, scene.cycles.use_denoising = 128, True
    seul(*objets)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES', uv_layer='UVLumiere', margin=2, use_clear=True)
    px = np.empty(1024 * 1024 * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    lum = px.reshape(-1, 4)[:, :3].max(axis=1)
    lightmap = 'lightmap : %.0f %% des pixels utilisés, moyenne %.3f, max %.2f, part >= 1 : %.3f %%' % (
        100 * (lum > 0).mean(), lum[lum > 0].mean(), lum.max(), 100 * (lum >= 1).mean())
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 85
    chemin_l = os.path.join(SORTIE, 'coin-lumiere.webp')
    image.save_render(chemin_l, scene=scene)
    for m in materiaux.values():                                                        # aucune image dans les matériaux exportés
        m.node_tree.nodes.remove(m.node_tree.nodes.active)
    print('lightmap cuite (%.1f s)' % (time.time() - T0), flush=True)

    # 3. Traitements B et C : occlusion ambiante dans les couleurs de sommets, un maillage par matière.
    scene.world.light_settings.distance = 3.0
    scene.cycles.samples, scene.cycles.use_denoising = 128, False
    cuire_sommets(objets, type='AO')
    finaux = []
    groupes = [sorted((o for o in objets if o.name in (nom, nom + '.loin')), key=lambda o: o.name) for nom in MATIERES]
    for nom, groupe in zip(MATIERES, groupes):
        if not groupe:
            continue
        if len(groupe) > 1:
            seul(*groupe)
            bpy.ops.object.join()
        groupe[0].name = groupe[0].data.name = nom
        finaux.append(groupe[0])
    for o in finaux:
        assert [u.name for u in o.data.uv_layers] == ['UVMap', 'UVLumiere'] and len(o.data.color_attributes) == 1
    chemin_c = os.path.join(SORTIE, 'coin.glb')
    exporter(chemin_c, finaux)
    print('B/C cuit et exporté (%.1f s)' % (time.time() - T0), flush=True)

    # Résumé et contrôles.
    pa, ta = resume(chemin_a, ('POSITION', 'COLOR_0'), plafond=0.98)                    # la lumière cuite ne sature pas ; l'occlusion, elle, vaut 1 à l'air libre
    pc, tc = resume(chemin_c, ('POSITION', 'NORMAL', 'TEXCOORD_0', 'TEXCOORD_1', 'COLOR_0'))
    uv1 = np.concatenate([p['TEXCOORD_1'] for p in pc])
    print('  TEXCOORD_1 dans [%.3f ; %.3f]' % (uv1.min(), uv1.max()))
    print('\n' + lightmap + ' ; %d octets' % os.path.getsize(chemin_l))
    assert len(pa) == 1 and ta == tc - n_flaques and [p['nom'] for p in pc] == [p['materiau'] for p in pc]
    assert uv1.min() >= 0 and uv1.max() <= 1
    assert os.path.getsize(chemin_c) <= 1_600_000 and os.path.getsize(chemin_a) <= 1_000_000, 'fichier trop lourd'
    controler_cotes(pc)
    if CONTROLE:
        rendus(scene, aplat, CONTROLE)
        print('rendus de contrôle dans', CONTROLE)
    print('fini en %.0f s' % (time.time() - T0))


principal()
