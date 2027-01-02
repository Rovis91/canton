# Les goules de Canton : d'anciens habitants du quartier, debout. Corps, vêtements, texture, squelette, mouvements, export GLB.
# Les réglages d'une goule sont ses variables, dans GOULES. Aucune image reprise. Les corps du jeu sortent du générateur libre
# MPFB 2, un greffon de Blender (code GPL v3, corps MakeHuman en CC0) ; la résistante est encore un corps en tubes du premier lot.
# Le greffon s'installe une fois :  blender --online-mode --command extension install mpfb --enable
#
# Lancement, depuis la racine du dépôt (Blender 5.3, sans interface) :
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python outils/blender/goules.py
# Écrit src/goules/modeles/goule-<nom>.glb, puis relit chaque fichier et s'arrête s'il sort des cotes.
# Options, après « -- » :  --planches <dossier> (images de contrôle)   --seule <nom> (une seule goule)
#
# La base suit le style commun à tout le jeu (docs/STYLE.md) : ni matière ni image dans son fichier, ses creux dans goule-base.webp à côté ;
# contrôle :  outils/goules.test.ts, ou node outils/goules-etendre.ts <goule.glb> <nu.glb> puis node outils/style.ts personnage <nu.glb> . La résistante porte encore sa matière et son image.
#
# Le fichier : y en haut, avant vers +z, pieds à y = 0 ; un maillage. 20 os : bassin, ventre, poitrine, cou, tete,
# machoire, puis epaule, bras, avantbras, main, cuisse, jambe, pied en _g et _d. Mouvements : attente, marche, course (en boucle), alerte,
# signal, frappe, touche ; casse (en boucle) pour la brute ; grimpe et tombe (en boucle) pour l'échafaudeur ; balance et reprise pour le pêcheur. Le nœud « squelette » porte vitesse_marche et vitesse_course (m/s : la vitesse
# à laquelle les pieds ne patinent pas), pose_marche et pose_course (la part du cycle où le pied droit se pose ; le gauche se pose à 0)
# et rayons (le rayon de chaque os, en mètres, pour la chute).
#
# Repères. Dans Blender : z en haut, l'avant de la goule vers -y, sa gauche vers +x. Dans le fichier : y en haut, avant vers +z.
# Les mêmes axes pour les poses. Rotations des poses, en degrés, dans les axes de la goule, portées par l'os parent :
#   rx > 0 : ce qui monte (dos, tête) penche en avant, ce qui pend (bras, jambe) part en arrière ;
#   ry > 0 : ce qui monte verse à gauche, ce qui pend part à droite ;  rz > 0 : tourne vers la gauche.
import bmesh, bpy, json, math, os, struct, sys
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector, noise

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), "style")]
import chien
from lanceur import DUREES as DUREES_AU_FILET, lanceur
from quatre_pattes import DUREES as DUREES_AU_MUR, MUR, quatre_pattes

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SORTIE = os.path.join(RACINE, "src", "goules", "modeles")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PLANCHES = ARGS[ARGS.index("--planches") + 1] if "--planches" in ARGS else None
SEULE = ARGS[ARGS.index("--seule") + 1] if "--seule" in ARGS else None
IPS, ATLAS, MARGE = 30, 1024, 3
TAU = 2 * math.pi

# Les variables d'une goule. taille : m. maigre : épaisseur du corps. carrure : largeur d'épaules. voute : degrés, dos rond.
# plaques : part de la peau prise par les plaques (le signe de la mutation). chiffon : le chiffon orange noué par les siens.
# Défauts d'une goule ; chaque goule ne dit que ce qui la distingue.
#   manches : "roulees" ou "sans".  court : pantalon noué sous le genou.  bandes : chevilles bandées.  bottes : bottes de caoutchouc.
#   chiffon : "hanche", "cou" ou None.  cheveux : "meches" (crâne dégarni) ou "queue".  motif : "carreaux", "matelasse" ou "uni".
#   tablier, casse (elle sait casser une barricade) : oui ou non.  ceinture : "lin" ou "corde".  graine : le tirage des taches.
#   bras, bras_d : épaisseur des bras.  peaux : matière de chaque bras.  tete, pied, hanches, bouffant : proportions.
#   tenue : ce qui change dans sa façon de se tenir.  allure : (images, pas en degrés, genou, penche, bras, boite, rebond) pour marche et course.
#   ourlet : hauteur du bas du pantalon, de 0 à 1.  coiffe : "courte", "couronne" (le dessus du crâne nu), "longue" (un chignon défait) ou "queue".
#   ajuste : de combien la chemise serre le torse (1 : large) ; drape : le tissu passe droit d'une bosse du corps à l'autre au lieu d'en suivre les creux.  sac : une sacoche de toile en bandoulière, à la place du tablier.
#   plaques_os : les os que les plaques ont pris, en plus de plaques_bras ; epargne : ceux qu'elles ont laissés.
#   penchee : ce qui s'ajoute à tous ses mouvements reportés.  redresse : ses écarts à REDRESSE ; raide : ce qui en reste au milieu d'un coup.
#   ampleur : de combien ses jambes s'ouvrent et se plient dans un mouvement, par rapport au fichier d'origine.
#   liens : des lames de bambou fendu passées à la ceinture.  quadrupede : ses mouvements sont ceux de quatre_pattes.py, sans fichier.
#   bete : ni corps ni mouvements d'ici, ceux de chien.py.
#   filet : l'épervier du pêcheur, deux fois : plié sur son épaule gauche, et pendu à sa main droite ; le jeu montre l'un, l'autre ou aucun. Son bras gauche le tient (lanceur.py).
#   algues, chapeau : ce que portent les corps du village flottant (lagune.py). vivant : ni plaques, ni yeux laiteux.
#   dos_nu : le dos de la chemise est parti.
#   robe : l'habit du moine (moine.py), l'épaule et le bras droits nus.
#   plomb : l'armure du soldat aux braises et les étuis vides à sa ceinture (plomb.py) ; le jeu en ôte les plaques une à une.
#   seul : un corps de plus pour le même ennemi ; il n'a pas de mouvements à lui, le jeu lui prête ceux de la base.
#   genere : le corps sort du générateur libre MPFB 2 (ses réglages : sexe, âge, muscle, poids, proportions, taille, de 0 à 1) ; sinon, en tubes.
#   Bornes des contrôles : tris (triangles), octets (poids du fichier), marche et course (m/s).
DEFAUT = dict(taille=1.66, maigre=1.0, carrure=1.0, voute=10, plaques=0.45, tablier=True, chiffon="hanche", graine=7,
              manches="roulees", court=False, bandes=False, bottes=False, cheveux="meches", motif="carreaux", ceinture="lin",
              genere=None, mouvements=None, visage={}, teintes={}, triangles={}, triangles_loin={}, affine=None, loin=False, plis=1.0, pan=.78, plaques_bras="_g", plaques_os=(), epargne=(), ajuste=1.0, drape=False, sac=False, liens=False, quadrupede=False, bete=False, filet=False, plomb=False, algues=False, chapeau=False, vivant=False, dos_nu=False, robe=False, penchee={}, raide=0, ampleur={}, redresse={}, bras=1.0, peaux={"_g": "plaques", "_d": "peau"}, tete=1.0, pied=1.0, hanches=1.0, bouffant=1.0, casse=False, ourlet=.2, coiffe=None, seul=False,
              chemise="#4F5A49", pantalon="#3B3936", peau="#8E8973", tris=(1500, 4500), octets=450_000, tenue={},
              allure=dict(marche=(36, 21, 42, 8, 14, 1.0, .5), course=(16, 32, 78, 30, 30, .45, .2)), marche=(0.7, 1.3), course=(2.3, 4.0))
# Le visage de la mutation (et le bras droit de la brute), avec les réglages du générateur (fichiers de data/targets ; « * » : les deux côtés) : décharné, les yeux écarquillés.
DECHARNE = {"cheek/*-cheek-volume-decr": 1, "cheek/*-cheek-inner-decr": 1, "cheek/*-cheek-bones-incr": 1, "head/head-fat-decr": 1, "head/head-age-incr": .8,
            "forehead/forehead-temple-decr": 1, "eyes/*-eye-height1-incr": 1, "eyes/*-eye-height2-incr": 1, "eyes/*-eye-height3-incr": 1, "eyes/*-eye-scale-incr": .5,
            "eyes/*-eye-bag-incr": .8, "eyebrows/eyebrows-trans-forward": .6, "mouth/mouth-scale-horiz-incr": .7, "mouth/mouth-lowerlip-volume-decr": 1,
            "mouth/mouth-upperlip-volume-decr": 1, "neck/neck-scale-horiz-decr": .6}
BRUTAL = {"eyes/*-eye-height1-incr": .8, "eyes/*-eye-height2-incr": .8, "eyes/*-eye-height3-incr": .8, "eyes/*-eye-bag-incr": 1, "eyebrows/eyebrows-trans-forward": 1,
          "eyebrows/eyebrows-angle-down": 1, "chin/chin-width-incr": 1, "chin/chin-jaw-drop-incr": .8, "head/head-square": .7, "head/head-age-incr": .5,
          "mouth/mouth-angles-down": 1, "mouth/mouth-scale-horiz-incr": 1, "neck/neck-scale-horiz-incr": 1,
          "arms/r-upperarm-muscle-incr": 1, "arms/r-upperarm-shoulder-muscle-incr": 1, "arms/r-upperarm-fat-incr": .8, "arms/r-lowerarm-muscle-incr": 1, "arms/r-lowerarm-fat-incr": 1}
# Le batteur de cuivre : le même mal, dans l'autre bras, sous un visage empâté et un ventre lourd.
BATTEUR = {**{k.replace("arms/r-", "arms/l-"): v for k, v in BRUTAL.items() if k != "head/head-square"}, "head/head-round": .8, "head/head-fat-incr": .8, "cheek/*-cheek-volume-incr": .6,
           "nose/nose-scale-horiz-incr": 1, "stomach/stomach-pregnant-incr": .8, "torso/measure-waist-circ-incr": .7}
VIEILLE = {"cheek/*-cheek-volume-decr": 1, "cheek/*-cheek-bones-incr": .6, "head/head-age-incr": 1, "head/head-oval": .6, "eyes/*-eye-height1-incr": .9, "eyes/*-eye-height2-incr": .9,
           "eyes/*-eye-height3-incr": .9, "eyes/*-eye-scale-incr": .6, "eyes/*-eye-bag-incr": 1, "mouth/mouth-lowerlip-volume-decr": 1, "mouth/mouth-upperlip-volume-decr": 1,
           "mouth/mouth-angles-down": .8, "chin/chin-width-decr": .8, "nose/nose-scale-vert-incr": .5, "neck/neck-scale-horiz-decr": .8}
BOUFFI = {"stomach/stomach-pregnant-incr": .75, "torso/torso-scale-depth-incr": .5, "torso/measure-waist-circ-incr": .8, "hip/hip-scale-horiz-incr": .5, "arms/*-upperarm-fat-incr": 1, "arms/*-lowerarm-fat-incr": .8, "head/head-round": .8, "head/head-fat-incr": .8, "cheek/*-cheek-volume-incr": .7, "eyes/*-eye-height1-incr": .9, "eyes/*-eye-height2-incr": .9, "eyes/*-eye-height3-incr": .9,
          "eyes/*-eye-bag-incr": 1, "nose/nose-scale-horiz-incr": 1, "chin/chin-width-incr": .8, "mouth/mouth-scale-horiz-incr": .8, "mouth/mouth-angles-down": .6, "neck/neck-scale-horiz-incr": .8}
# La coursière : jeune, les joues creuses, le regard écarquillé.
VIVE = {**DECHARNE, "head/head-age-incr": .2, "head/head-oval": .7, "chin/chin-width-decr": .6, "mouth/mouth-scale-horiz-incr": .3, "eyebrows/eyebrows-angle-down": .8}
# La même goule vue de loin : le corps ramené à ce nombre de triangles, sur le même squelette ; le jeu lui prête les mouvements du corps de près.
LOIN = dict(tete=400, main=200, pied=100, peau=300, chemise=430, pantalon=400, cheveux=150)
# D'où vient chaque mouvement d'un corps généré : le fichier de outils/blender/mouvements/, et pour un geste joué une fois, à quelle seconde du
# fichier correspond chaque image du nôtre (les durées du jeu font foi). Puis l'ouverture de la mâchoire, en degrés, aux mêmes images.
BASE = dict(attente=("zombie-idle-2", None, 7), marche=("zombie-walk", None, 9), course=("zombie-run", None, 20),
            alerte=("zombie-yell", ([0, 7, 24], [.85, 1.45, 2.3]), [8, 36, 30]), signal=("zombie-scratch", ([0, 9, 12], [.1, .5, .54]), [8, 26, 28]),
            frappe=("zombie-scratch", ([0, 3, 9], [.54, .78, 1.45]), [28, 34, 10]), touche=("hit-chest", ([0, 8], [0, .37]), [26, 9]))
# Les mêmes gestes, autrement : le jeu tire au hasard, pour chaque goule, une course et une tenue de bras, et pour chaque coup un geste.
AUTRES = {"course-b": ("jog", None, 14), "course-c": ("run-anime", None, 24), "marche-b": ("zombie-walk-2", None, 24), "marche-c": ("walk-stealth", None, 12),
          "signal-b": ("melee-hook", ([0, 9, 12], [0, .13, .16]), [8, 30, 32]), "frappe-b": ("melee-hook", ([0, 3, 9], [.16, .29, .43]), [32, 34, 12]), "touche-b": ("hit-head", ([0, 8], [0, .5]), [30, 9])}
REDRESSE = {"course-b": .2, "course-c": .5, "marche-b": 2.2, "frappe-b": 2}  # de combien « tenir » redresse ces allures (1 : de 18 degrés)
SECOUSSE = 2.0  # combien de fois la secousse d'origine, trop petite à dix mètres
LOURD = dict(BASE, marche=("walk-large", None, 8), course=("zombie-walk-3", None, 16), signal=("two-handed-overhead-slam", ([0, 9, 12], [.05, .5, .54]), [8, 15, 16]),  # sa bouche est large : plus ouverte, ce n'est qu'un rond noir
             frappe=("two-handed-overhead-slam", ([0, 3, 9], [.54, .77, 1.5]), [16, 20, 8]),
             casse=("two-handed-overhead-slam", ([0, 12, 16, 30], [0, .54, .77, 1.79]), [8, 16, 20, 8]))
VIFS = {**{n_: m for n_, m in {**BASE, **AUTRES}.items() if n_ in ("attente", "alerte", "signal", "frappe", "signal-b", "frappe-b", "touche")},
        "marche": AUTRES["marche-c"], "course": AUTRES["course-b"], "course-b": BASE["course"]}
GOULES = {
    # un homme du marché : chemise à brandebourgs, tablier, chaussons de toile. Voûté, il traîne la jambe droite.
    "base": dict(mouvements={**BASE, **AUTRES}, coiffe="courte", allure={"marche": (40,), "course": (22,), "course-b": (34,), "course-c": (21,), "marche-b": (50,), "marche-c": (43,)}, course=(2.3, 5.5), visage=DECHARNE, genere=dict(gender=1.0, age=.9, muscle=.3, weight=.22, proportions=.4, height=.42), pied=.72, tris=(6000, 12000), octets=1_500_000),
    # une vieille marchande : tunique longue fermée haut, manches jusqu'au poignet, chignon défait. Sans tablier.
    "femme": dict(seul=True, mouvements=dict(attente=BASE["attente"]), taille=1.6, coiffe="longue", visage=VIEILLE, genere=dict(gender=.0, age=.82, muscle=.35, weight=.3, proportions=.45, height=.42), pied=.72,
                  tablier=False, chiffon=None, manches="longues", pan=.68, plis=.8, bouffant=.95, plaques=.5, plaques_bras="_d", graine=19, tris=(6000, 12000), octets=1_500_000,
                  teintes=dict(chemise="indigo"), triangles=dict(tete=2400, chemise=1900)),
    # un cuisinier de rue, ventre et bras lourds : maillot sans manches, pantalon coupé au genou, le crâne nu entre deux touffes.
    "gros": dict(seul=True, mouvements=dict(attente=BASE["attente"]), taille=1.7, coiffe="couronne", visage=BOUFFI, genere=dict(gender=1.0, age=.75, muscle=.4, weight=.95, proportions=.3, height=.45), pied=.72,
                 manches="sans", chiffon=None, pan=.84, ourlet=.4, plis=.5, bouffant=1.15, plaques=.4, plaques_bras="_g", graine=43, tris=(6000, 12000), octets=1_500_000,
                 teintes=dict(chemise="coton-ecru", tablier="cuir", pantalon="kaki"), triangles=dict(peau=2300, pantalon=1200, chemise=1300)),
    # une coursière : sèche et vive, penchée en avant. Chemise sans manches fermée sur le côté, pantalon noué sous le genou, chevilles bandées,
    # sacoche en bandoulière, chiffon noué au cou. Les plaques ont pris ses bras et son cou, et laissé ses jambes (docs/HISTOIRE.md).
    "sprinteuse": dict(mouvements=VIFS, coiffe="queue", taille=1.6, visage=VIVE, genere=dict(gender=.0, age=.45, muscle=.62, weight=.12, proportions=.6, height=.45, cupsize=.0, firmness=.0), pied=.72,
                       tablier=False, sac=True, chiffon="cou", manches="sans", court=True, bandes=True, ourlet=.33, pan=.79, plis=.7, bouffant=1.0, ajuste=.88, drape=True, graine=11,
                       plaques=.55, plaques_bras="", plaques_os=("avantbras_g", "avantbras_d", "main_g", "main_d", "cou"), epargne=("cuisse", "jambe", "pied"),
                       tris=(6000, 12000), octets=1_500_000, triangles=dict(peau=1900, cheveux=450, chemise=1300), triangles_loin=dict(tete=350, main=150, pied=80, peau=280, chemise=330, pantalon=330),
                       teintes=dict(chemise="kaki", tablier="cuir", ceinture="corde"),
                       penchee=dict(tete=(-4, 0, 0)), raide=.5,
                       ampleur={"course": 1.15, "course-b": 1.25, **{n_: .6 for n_ in ("attente", "alerte", "signal", "frappe", "signal-b", "frappe-b", "touche")}},
                       redresse={"course": .4, "course-b": .7, "attente": 1.8, "signal": 1.8, "frappe": 1.8, "signal-b": 1.8, "frappe-b": 1.8},
                       allure={"marche": (30,), "course": (19,), "course-b": (16,)}, marche=(.7, 2.0), course=(5.5, 9.5)),
    # un monteur d'échafaudages : sec, voûté, à quatre pattes, pieds nus. Maillot de travail sans manches, pantalon noué sous le genou, corde à la
    # taille, des lames de bambou à lier passées dedans, le chiffon noué sur les reins. Les plaques ont pris ses mains et ses avant-bras.
    "echafaudeur": dict(quadrupede=True, liens=True, coiffe="courte", taille=1.6, visage={**DECHARNE, "head/head-age-incr": .5, "chin/chin-width-decr": .5, "nose/nose-scale-vert-incr": .4},
                        genere=dict(gender=1.0, age=.6, muscle=.62, weight=.08, proportions=.5, height=.42), pied=.72, tablier=False, chiffon="reins", manches="sans", court=True, ourlet=.33, pan=.9, plis=.6, bouffant=.92,
                        ajuste=.78, drape=True, graine=71, plaques=.5, plaques_bras="", plaques_os=("avantbras_g", "avantbras_d", "main_g", "main_d"), tris=(6000, 12000), octets=1_500_000,
                        triangles=dict(peau=2300, chemise=1200), triangles_loin=dict(tete=350, main=200, pied=100, peau=340, chemise=330, pantalon=330),
                        teintes=dict(chemise="drap", tablier="bambou", pantalon="indigo", ceinture="corde"),
                        allure={"marche": (21,), "course": (12,)}, marche=(.7, 1.6), course=(5.0, 7.5)),
    # un pêcheur du bord du quai : un homme mûr, sec et large d'épaules, pieds nus. Maillot sans manches dont le dos est parti, pantalon noué sous le genou,
    # le chiffon noué au bras qui lance. Les plaques ont pris son dos et ses bras. Son filet rond à petits plombs : sur l'épaule, ou à la main.
    "pecheur": dict(mouvements={**{n_: BASE[n_] for n_ in ("attente", "alerte", "signal", "frappe", "touche")}, "marche": AUTRES["marche-b"], "course": AUTRES["course-b"]}, filet=True, dos_nu=True, coiffe="couronne", taille=1.7,
                    visage={**DECHARNE, "head/head-square": .6, "chin/chin-width-incr": .5, "head/head-age-incr": 1}, genere=dict(gender=1.0, age=.8, muscle=.7, weight=.22, proportions=.45, height=.45), pied=.72,
                    tablier=False, chiffon="bras", manches="sans", court=True, ourlet=.36, pan=.86, plis=.7, bouffant=1.0, ajuste=.9, graine=88, plaques=.55, plaques_bras="",
                    plaques_os=("avantbras_g", "avantbras_d", "main_g", "main_d", "bras_g", "bras_d"), tris=(6000, 12000), octets=1_500_000,
                    triangles=dict(tete=1750, main=1000, pied=430, peau=1750, chemise=780, pantalon=830, cheveux=250), redresse={"attente": 1.9, "marche": 2.6, "course": .3, "alerte": 1.3, "signal": 1.6, "frappe": 1.6}, triangles_loin=dict(tete=310, main=140, pied=80, peau=310, chemise=230, pantalon=280, cheveux=80),
                    teintes=dict(chemise="coton-ecru", tablier="cuir", pantalon="brun", ceinture="corde"), allure={"marche": (50,), "course": (34,)}, marche=(.6, 1.8), course=(1.8, 5.5)),
    # la goule aquatique du village flottant (#121) : un batelier noyé, la peau verdie, les cheveux longs collés, des algues en lanières et des coquilles sur les épaules.
    "aquatique": dict(seul=True, mouvements=dict(attente=BASE["attente"]), algues=True, dos_nu=True, taille=1.7, coiffe="longue", visage={**DECHARNE, "mouth/mouth-scale-horiz-incr": 1, "head/head-oval": .6}, genere=dict(gender=1.0, age=.7, muscle=.6, weight=.3, proportions=.45, height=.45), pied=.72,
                      tablier=False, chiffon="hanche", manches="sans", court=True, ourlet=.34, pan=.9, plis=.5, bouffant=.9, ajuste=.86, graine=131, plaques=.5, plaques_bras="", plaques_os=("poitrine", "epaule_g", "epaule_d", "main_g", "main_d"), tris=(6000, 12000), octets=1_500_000,
                      triangles=dict(tete=2000, main=1000, pied=430, peau=1900, chemise=750, pantalon=900, cheveux=450), triangles_loin=dict(tete=330, main=140, pied=80, peau=320, chemise=230, pantalon=260, cheveux=80),
                      teintes=dict(peau="vert-de-gris", chemise="drap", pantalon="charbon", ceinture="corde")),
    # le compagnon, et les veilleurs sur leurs vigies : des vivants. Veste longue indigo, bandoulière, foulard clair, et le chapeau de paille qu'on reconnaît de loin.
    "compagnon": dict(seul=True, vivant=True, chapeau=True, mouvements=dict(attente=BASE["attente"]), taille=1.68, coiffe="courte", visage={"head/head-oval": .5, "eyes/*-eye-height2-decr": .4}, genere=dict(gender=.85, age=.55, muscle=.6, weight=.4, proportions=.6, height=.45), pied=.72,
                      tablier=False, sac=True, chiffon="cou", bandes=True, manches="longues", ourlet=.2, pan=.74, plis=.7, bouffant=.95, graine=140, plaques=0, plaques_bras="", tris=(6000, 12000), octets=1_500_000,
                      triangles=dict(tete=1800, chemise=1700), triangles_loin=dict(tete=260, main=130, pied=80, peau=250, chemise=320, pantalon=280),
                      teintes=dict(peau="ocre", chemise="indigo", pantalon="brun", tablier="cuir", ceinture="coton-ecru", chiffon="ivoire", oeil="bleui")),
    # ceux qui s'abritent au temple (#123) : une femme et un vieil homme, des vivants. Leurs habits et leurs traits se tirent au chargement (allies.ts), comme ceux des goules.
    "vivante": dict(seul=True, vivant=True, mouvements=dict(attente=BASE["attente"]), taille=1.56, coiffe="queue", visage={"head/head-oval": .7, "eyes/*-eye-height2-decr": .3}, genere=dict(gender=0.0, age=.5, muscle=.45, weight=.45, proportions=.6, height=.4), pied=.7,
                    tablier=True, chiffon="cou", manches="longues", ourlet=.16, pan=.8, plis=.7, bouffant=1.0, graine=151, plaques=0, plaques_bras="", tris=(6000, 12000), octets=1_500_000,
                    triangles=dict(tete=1700, chemise=1700), triangles_loin=dict(tete=260, main=130, pied=80, peau=250, chemise=320, pantalon=280),
                    teintes=dict(peau="ocre", chemise="drap", pantalon="charbon", tablier="coton-ecru", ceinture="corde", chiffon="ivoire", oeil="bleui")),
    "ancien": dict(seul=True, vivant=True, mouvements=dict(attente=BASE["attente"]), taille=1.63, coiffe="couronne", visage={"head/head-oval": .3, "head/head-age-incr": .8, "cheek/*-cheek-volume-decr": .5}, genere=dict(gender=1.0, age=.85, muscle=.45, weight=.4, proportions=.5, height=.42), pied=.72,
                   tablier=False, chiffon="cou", manches="longues", ourlet=.2, pan=.76, plis=.8, bouffant=1.0, graine=163, plaques=0, plaques_bras="", tris=(6000, 12000), octets=1_500_000,
                   triangles=dict(tete=1800, chemise=1700), triangles_loin=dict(tete=260, main=130, pied=80, peau=250, chemise=320, pantalon=280),
                   teintes=dict(peau="ocre", chemise="charbon", pantalon="brun", ceinture="corde", chiffon="ivoire", oeil="bleui", cheveux="acier")),
    # le moine du temple (#123) : grand, décharné, le crâne rasé. Robe de drap ocre jusqu'aux mollets, l'épaule droite nue sous une écharpe brune, un chapelet de grosses perles, une cloche à la ceinture.
    "moine": dict(seul=True, mouvements=dict(attente=BASE["attente"]), robe=True, taille=1.86, coiffe=None, visage={**DECHARNE, "head/head-oval": .5}, genere=dict(gender=1.0, age=.75, muscle=.3, weight=.12, proportions=.5, height=.6), pied=.72,
                  tablier=False, chiffon="bras", manches="longues", ourlet=.3, pan=.93, plis=.4, bouffant=.72, ajuste=.95, graine=177, plaques=.5, plaques_bras="_d", tris=(6000, 12000), octets=1_500_000,
                  triangles=dict(tete=1750, main=950, pied=430, peau=1200, chemise=2250, pantalon=560), triangles_loin=dict(tete=330, main=140, pied=80, peau=280, chemise=620, pantalon=140),
                  teintes=dict(chemise="ocre", tablier="laque", pantalon="brun", ceinture="cuir")),
    # le chien du quartier : fauve, une oreille cassée, la queue en faucille (chien.py).
    "chien": dict(bete=True, genere=True, taille=.76, graine=5, tris=(6000, 12000), octets=1_500_000, teintes=dict(cheveux="brun"),
                  triangles=dict(tete=2500, main=1100, pied=1100, peau=2900, cheveux=2800), triangles_loin=dict(tete=560, main=300, pied=300, peau=800, cheveux=850),
                  allure={"marche": (14,), "course": (10,)}, marche=(.9, 1.6), course=(6.0, 8.0)),
    # une vieille du marché prise dans ses plaques : épaisse, lente, la peau devenue carapace. Coton noir, sans tablier.
    "resistante": dict(taille=1.7, maigre=1.2, carrure=1.12, voute=14, plaques=.95, tablier=False, graine=23, bras=1.25, peaux={"_g": "ecailles", "_d": "ecailles"},
                       motif="uni", chemise="#34373C", pantalon="#2F3033", peau="#857F6C", pied=1.1,
                       allure=dict(marche=(42, 17, 34, 6, 8, .5, .5), course=(22, 27, 60, 20, 16, .3, .2)), marche=(0.5, 1.0), course=(1.6, 2.8)),
    # un porteur du quai devenu énorme : gilet sans manches en toile sombre, corde à la taille, pieds nus (docs/EPOQUE.md) ; les plaques
    # ont pris l'épaule qui portait et tout le bras droit, celui qui casse les barricades.
    "brute": dict(mouvements=LOURD, coiffe="couronne", taille=2.12, voute=18, plaques=.7, plaques_bras="_d", tablier=False, graine=31, manches="sans", visage=BRUTAL, pied=.72, bouffant=1.1, casse=True,
                  genere=dict(gender=1.0, age=.62, muscle=1.0, weight=.86, proportions=.3, height=.6), tris=(6000, 12000), octets=1_500_000,
                  triangles=dict(tete=1500, cheveux=300, main=850, pied=450, peau=2300, chemise=1300, pantalon=2000), affine="pantalon", plis=.35, pan=.87,
                  teintes=dict(peau="peau-plombee", chemise="brun", pantalon="coton-noir", ceinture="corde"),
                  tenue=dict(cou=(26, 0, 0), tete=(-16, 6, -4), bras=(-8, 16, 0), avantbras=(-22, 0, 0), epaule_d=(0, 6, 0), epaule_g=(0, -4, 0)),
                  allure=dict(marche=(42,), course=(24,)), marche=(0.6, 1.8), course=(1.8, 3.4)),
    # le soldat aux braises (docs/HISTOIRE.md) : énorme, voûté sous son plomb, la veste et le pantalon de l'armée en lambeaux, les chevilles bandées ;
    # dessous, un homme que l'irradiation a presque tout pris.
    "boss": dict(mouvements=dict({k: v for k, v in LOURD.items() if k != "casse"}, marche=("zombie-walk-3", None, 14), course=("zombie-run", None, 18)), plomb=True, coiffe=None, taille=2.25, voute=18, plaques=.95, plaques_bras="", plaques_os=("avantbras_g", "avantbras_d", "main_g", "main_d", "cou"),
                 tablier=False, chiffon="hanche", bandes=True, graine=89, manches="longues", visage={**BRUTAL, "head/head-age-incr": 1, "cheek/*-cheek-volume-decr": 1}, pied=.75, bouffant=1.05,
                 genere=dict(gender=1.0, age=.7, muscle=1.0, weight=.8, proportions=.3, height=.65), tris=(6000, 12000), octets=1_500_000, affine="pantalon", plis=.1, ourlet=.16, pan=.8,
                 triangles=dict(tete=1200, main=650, pied=360, peau=830, chemise=1940, pantalon=120), triangles_loin=dict(tete=230, main=120, pied=70, peau=120, chemise=420, pantalon=300),
                 teintes=dict(peau="peau-plombee", chemise="kaki", pantalon="drap", ceinture="cuir"),
                 penchee=dict(ventre=(-2, 0, 0), poitrine=(-2, 0, 0), cou=(0, 0, 0), tete=(-4, 0, 0)), allure=dict(marche=(26,), course=(23,)), marche=(1.5, 3.2), course=(2.8, 7.5)),
    # un batteur de cuivre des ateliers, la seconde silhouette de la brute : chemise aux manches roulées, tablier de cuir, tous ses cheveux,
    # le ventre lourd ; les plaques lui ont pris le bras gauche.
    "batteur": dict(seul=True, mouvements=dict(attente=BASE["attente"]), taille=2.05, coiffe="courte", plaques=.6, plaques_bras="_g", chiffon=None, graine=57, visage=BATTEUR, pied=.72, bouffant=1.0,
                    genere=dict(gender=1.0, age=.7, muscle=.8, weight=1.0, proportions=.3, height=.58), tris=(6000, 12000), octets=1_500_000, ourlet=.12, plis=.6,
                    triangles=dict(tete=1500, cheveux=400, main=850, pied=450, peau=1500, chemise=1900, pantalon=1600), affine="pantalon",
                    teintes=dict(peau="peau-plombee", chemise="coton-ecru", tablier="cuir", pantalon="coton-noir", ceinture="corde")),
}
TEINTES = dict(lin="#9C947D", chaussure="#22221F", semelle="#8A8474", orange="#E8833A", plaque="#CFC4A6", cheveux="#1B1A18",
               oeil="#D9D8CC", boue="#5A4B38", tache="#33382B", bouton="#2E2620")
COTES = ("bras", "avantbras", "main", "epaule", "cuisse", "jambe", "pied")
genre = lambda n_: n_.split("-")[0]  # « course-b » est une course
DUREES = dict(attente=90, alerte=24, signal=12, frappe=9, touche=8, casse=30, **DUREES_AU_MUR, **DUREES_AU_FILET)  # en images ; marche et course : l'allure de la goule


def hexa(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def lineaire(c):
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


def doux(k):
    k = np.clip(k, 0.0, 1.0)  # un nombre ou une image entière
    return k * k * (3 - 2 * k)


def marche_douce(a, b, x):  # 0 sous a, 1 au-dessus de b
    return doux((x - a) / (b - a))


# ---------------------------------------------------------------------------------------------- la texture : motifs
def bruit(U, V, fu, fv, graine):  # bruit de valeur, entre 0 et 1, qui se referme en U
    g = np.random.default_rng(graine).random((fv + 2, fu))
    x, y = (U % 1) * fu, np.clip(V, 0, 1) * fv
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    tx, ty = x - x0, y - y0
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    x1, x0, y1 = (x0 + 1) % fu, x0 % fu, np.minimum(y0 + 1, fv + 1)
    return (g[y0, x0] * (1 - tx) + g[y0, x1] * tx) * (1 - ty) + (g[y1, x0] * (1 - tx) + g[y1, x1] * tx) * ty


def nuage(U, V, f, graine):  # trois octaves
    return (bruit(U, V, f, f, graine) * 4 + bruit(U, V, 2 * f, 2 * f, graine + 1) * 2 + bruit(U, V, 4 * f, 4 * f, graine + 2)) / 7


def cellules(U, V, n, graine):  # plaques : distance au bord de la cellule (0 sur la fissure), et un tirage par cellule
    rng = np.random.default_rng(graine)
    pts, tir = rng.random((n, 2)), rng.random(n)
    du = np.abs((U % 1)[..., None] - pts[:, 0])
    d = np.hypot(np.minimum(du, 1 - du), np.clip(V, 0, 1)[..., None] - pts[:, 1])
    ordre = np.argsort(d, axis=-1)[..., :2]
    d1, d2 = np.take_along_axis(d, ordre[..., :1], -1)[..., 0], np.take_along_axis(d, ordre[..., 1:], -1)[..., 0]
    return d2 - d1, tir[ordre[..., 0]]


def mel(a, b, k):  # mélange de deux couleurs, k par pixel
    k = np.clip(k, 0, 1)[..., None]
    return a * (1 - k) + b * k


def tissu(U, V, teinte, c, fils=60, carreaux=0, trous=False):  # toile : trame, usure, taches ; carreaux : nombre de carreaux en U
    g = c["graine"]
    img = np.broadcast_to(hexa(teinte), U.shape + (3,)).copy()
    img *= (0.9 + 0.2 * nuage(U, V, 5, g + 10))[..., None]
    trame = 0.5 + 0.25 * np.sin(U * fils * TAU) + 0.25 * np.sin(V * fils * TAU * 1.3)
    img *= (0.93 + 0.1 * trame)[..., None]
    if carreaux:
        ligne = np.minimum(np.abs((U * carreaux) % 1 - .5), np.abs((V * carreaux * 1.2) % 1 - .5))
        img *= (1 - 0.16 * (ligne < 0.06))[..., None]
    taches = nuage(U, V, 4, g + 20)
    img = mel(img, hexa(TEINTES["tache"]), marche_douce(.56, .7, taches) * .55)
    img = mel(img, img.mean(axis=-1, keepdims=True) * 1.25, .45 * nuage(U, V, 2, g + 40))  # quarante ans : déteinte par plaques
    if trous:  # et cédée par endroits : un bord effiloché, plus clair, autour du trou
        t = nuage(U, V, 7, g + 33)
        img = mel(mel(img, img * 1.4, marche_douce(.72, .755, t) * .6), hexa(c["peau"]) * .4, marche_douce(.755, .77, t))
    return img


def peau(U, V, c, masque=None):  # peau grise, marbrée ; plaques claires fendues là où le masque le dit
    g = c["graine"]
    img = np.broadcast_to(hexa(c["peau"]), U.shape + (3,)).copy()
    img *= (0.82 + 0.3 * nuage(U, V, 6, g + 30))[..., None]
    veines = np.abs(nuage(U, V, 7, g + 40) - .5)
    img = mel(img, hexa("#4E5148"), (veines < .012) * .5)
    if masque is not None:
        bord, tir = cellules(U, V, 70, g + 50)
        k = marche_douce(1 - c["plaques"], 1 - c["plaques"] + .12, masque + .25 * (nuage(U, V, 5, g + 60) - .5))
        plaque = hexa(TEINTES["plaque"]) * (0.8 + 0.25 * tir)[..., None]
        plaque = mel(plaque, hexa("#4A4234"), 1 - marche_douce(.0, .012, bord))
        img = mel(img, plaque, k)
    return img


def p_chemise(U, V, c):
    img = tissu(U, V, c["chemise"], c, carreaux=9 if c["motif"] == "carreaux" else 0, trous=True)
    f = np.abs((U % 1) - .5)  # 0 au milieu du devant
    if c["motif"] == "matelasse":  # piqûres en carrés, le coton bourre entre elles
        q = np.minimum(np.abs((U * 14) % 1 - .5), np.abs((V * 9) % 1 - .5))
        img *= (.72 + .5 * np.clip(q * 2.4, 0, .6))[..., None]
    img = mel(img, img * .55, (f < .006) * (V > .1))  # la patte de boutonnage
    for v in (.42, .54, .66, .78):  # brandebourgs : une barrette de corde et son nœud
        img = mel(img, hexa(TEINTES["bouton"]), (f < .05) * (np.abs(V - v) < .007))
        img = mel(img, hexa(TEINTES["bouton"]), np.hypot(f * 2.2, V - v) < .016)
    ouvert = (f < (V - .86) * .45) * (V > .86)  # le col ouvert laisse voir la peau
    img = mel(img, peau(U, V, c), ouvert)
    img = mel(img, img * .6, marche_douce(.22, .0, np.abs(f - .25)) * marche_douce(.6, .9, V) * .5)  # sueur sous les bras
    return mel(img, hexa(TEINTES["boue"]), marche_douce(.06, .0, V + .03 * nuage(U, V, 12, 3)) * .5)  # le bas, sali et effiloché


def p_manche(U, V, c):
    img = tissu(U, V, c["chemise"], c, carreaux=5 if c["motif"] == "carreaux" else 0, trous=True)
    return mel(img, img * .6, marche_douce(.78, .8, V) * marche_douce(.84, .82, V) + marche_douce(.9, .92, V) * .6)  # les plis du revers


def p_pantalon(U, V, c):
    img = tissu(U, V, c["pantalon"], c, fils=90, trous=True)
    f = np.abs((U % 1) - .5)
    img = mel(img, img * 1.35, marche_douce(.12, .0, np.hypot(f, (V - .55) * .6)) * .5)  # le genou, râpé
    img = mel(img, hexa(TEINTES["boue"]), marche_douce(.3, .0, V + .12 * nuage(U, V, 6, 5)) * .7)  # la boue monte du bas
    return mel(img, img * .55, marche_douce(.07, .08, V) * marche_douce(.1, .09, V))  # le pli du revers


def p_tablier(U, V, c):
    img = tissu(U, V, TEINTES["lin"], c, fils=45, trous=True)
    img = mel(img, hexa(TEINTES["boue"]), marche_douce(.45, .75, nuage(U, V, 3, c["graine"] + 70)) * .7)
    return mel(img, img * .7, marche_douce(.2, .0, V) * .6)


def p_visage(U, V, c):
    f = (U % 1) - .5  # < 0 : sa droite, > 0 : sa gauche ; 0 : le nez
    plaques_g = 1.5 * np.exp(-((f - .15) / .09) ** 2 - ((V - .36) / .26) ** 2)  # joue et mâchoire gauches
    img = peau(U, V, c, plaques_g)
    for s in (-1, 1):  # orbites creuses, œil blanc sans iris
        d = np.hypot((f - s * .068) * 1.5, (V - .5) * 1.0)
        img = mel(img, hexa("#2A2622"), marche_douce(.075, .03, d) * .85)
        img = mel(img, hexa(TEINTES["oeil"]), marche_douce(.024, .018, d))
        img = mel(img, hexa("#3B372F"), (np.abs(f - s * .07) < .05) * (np.abs(V - .585 - .02 * np.abs(f)) < .008) * .7)  # sourcil
        img = mel(img, hexa("#1E1A17"), np.hypot((f - s * .017) * 1.5, V - .385) < .009)  # narine
    img = mel(img, hexa("#231C19"), (np.abs(f) < .065) * (np.abs(V - .27 + 0.25 * f * f) < .011))  # la bouche, une fente
    img = mel(img, img * .7, marche_douce(.1, .04, np.abs(np.abs(f) - .13)) * marche_douce(.45, .25, V) * .7)  # joues creuses
    arriere = np.abs(f) - .5  # -0 à l'arrière du crâne
    if c["cheveux"] == "queue":  # tous ses cheveux, tirés en arrière, avec des plaques de crâne nu
        ligne = .8 - .5 * marche_douce(.3, .75, np.abs(f) * 2)
        poil = marche_douce(ligne - .03, ligne + .03, V + .05 * (nuage(U * 2, V, 8, 9) - .5)) * (nuage(U, V, 5, c["graine"] + 3) > .34)
        return mel(img, hexa(TEINTES["cheveux"]), poil * (.6 + .4 * bruit(U, V, 60, 3, 12)))
    poil = marche_douce(.3, .22, np.abs(arriere) + .1 * (nuage(U * 3, V, 9, 9) - .5)) * marche_douce(.3, .45, V) * marche_douce(.93, .8, V + .25 * np.abs(arriere))
    meches = bruit(U, V, 46, 3, 12)
    return mel(img, hexa(TEINTES["cheveux"]), poil * (.5 + .5 * meches))


def p_peau_plaques(U, V, c):  # avant-bras gauche : les plaques montent du poignet, sur le dessus
    return peau(U, V, c, marche_douce(.95, .2, V) * 1.3)


def p_cou(U, V, c):
    return peau(U, V, c, marche_douce(.05, .2, (U % 1) - .5) * marche_douce(.4, .25, np.abs((U % 1) - .68)) * 1.5)


def p_main(U, V, c):
    img = peau(U, V, c)
    return mel(img, hexa("#3F3A30"), (np.abs((U * 4) % 1 - .5) < .05) * (V > .62) * .8)  # les doigts : trois sillons


def p_chaussure(U, V, c):
    img = tissu(U, V, TEINTES["chaussure"], c, fils=40)
    bas = np.abs((U % 1) - .5) < .17  # le dessous et son bord
    img = mel(img, hexa(TEINTES["semelle"]) * (.8 + .3 * nuage(U, V, 8, 4))[..., None], bas)
    return mel(img, hexa(TEINTES["boue"]), marche_douce(.6, .8, nuage(U, V, 5, 6)) * .6)


PEINTRES = dict(
    chemise=p_chemise, manche=p_manche, pantalon=p_pantalon, tablier=p_tablier, visage=p_visage, peau=lambda U, V, c: peau(U, V, c),
    plaques=p_peau_plaques, cou=p_cou, main=p_main, chaussure=p_chaussure,
    lin=lambda U, V, c: tissu(U, V, TEINTES["lin"], c, fils=30), ecailles=lambda U, V, c: peau(U, V, c, np.full(U.shape, 1.3)),
    botte=lambda U, V, c: mel(tissu(U, V, "#262724", c, fils=8), hexa(TEINTES["boue"]), marche_douce(.5, .0, V + .2 * nuage(U, V, 5, 6)) * .7),
    corde=lambda U, V, c: tissu(U, V, "#8A7350", c, fils=30) * (.7 + .45 * (((U * 26 + V * 1.5) % 1) > .5))[..., None], col=lambda U, V, c: tissu(U, V, c["chemise"], c) * .8,
    orange=lambda U, V, c: mel(tissu(U, V, TEINTES["orange"], c, fils=25), hexa(TEINTES["boue"]), marche_douce(.35, .0, V) * .6),
    oeil=lambda U, V, c: np.broadcast_to(hexa(TEINTES["oeil"]), U.shape + (3,)) * (0.85 + 0.15 * nuage(U, V, 4, 2))[..., None],
    cheveux=lambda U, V, c: np.broadcast_to(hexa(TEINTES["cheveux"]), U.shape + (3,)) * (0.7 + 0.6 * bruit(U, V, 40, 2, 8))[..., None],
    dessous=lambda U, V, c: np.broadcast_to(np.array([.07, .07, .065]), U.shape + (3,)),
)


# ---------------------------------------------------------------------------------------------- le maillage : des tubes
class Corps:
    def __init__(self):
        self.pts, self.poids, self.ombre, self.faces, self.pieces = [], [], [], [], []

    def piece(self, matiere, px):
        self.pieces.append(dict(matiere=matiere, px=px))
        return len(self.pieces) - 1

    def point(self, p, w, o):
        self.pts.append(Vector(p)); self.poids.append(dict(w)); self.ombre.append(o)
        return len(self.pts) - 1

    def tube(self, anneaux, matiere, px, n=12, bouts=(False, False), piece=None):
        """anneaux : dict(c centre, u et v demi-axes, w poids, o ombre, e exposant de forme, r rayon selon l'angle, t place en V).
        L'angle 0 est sur u (l'arrière), il tourne vers v : le milieu de la texture (U = 0,5) tombe à l'opposé, devant."""
        pid = self.piece(matiere, px) if piece is None else piece
        long = [0.0]
        for a, b in zip(anneaux, anneaux[1:]):
            long.append(long[-1] + (b["c"] - a["c"]).length)
        rangs = []
        for i, an in enumerate(anneaux):
            e, r = an.get("e", 2.0), an.get("r")
            rang = []
            for k in range(n):
                ang = TAU * k / n
                co, si = math.cos(ang), math.sin(ang)
                co, si = math.copysign(abs(co) ** (2 / e), co), math.copysign(abs(si) ** (2 / e), si)
                m = r(ang) if r else 1.0
                rang.append(self.point(an["c"] + (an["u"] * co + an["v"] * si) * m, an["w"], an.get("o", 1.0)))
            rangs.append(rang)
            an["_t"] = an.get("t", long[i] / (long[-1] or 1))
        axe = anneaux[-1]["c"] - anneaux[0]["c"]
        envers = anneaux[0]["u"].cross(anneaux[0]["v"]).dot(axe) > 0
        for i in range(len(rangs) - 1):
            t0, t1 = anneaux[i]["_t"], anneaux[i + 1]["_t"]
            for k in range(n):
                k1 = (k + 1) % n
                q = [(rangs[i][k], (k / n, t0)), (rangs[i + 1][k], (k / n, t1)), (rangs[i + 1][k1], ((k + 1) / n, t1)), (rangs[i][k1], ((k + 1) / n, t0))]
                self.faces.append((q[::-1] if envers else q, pid))
        for bout, i, sens in ((bouts[0], 0, True), (bouts[1], -1, False)):
            if bout:
                an = anneaux[i]
                centre = self.point(an["c"], an["w"], an.get("o", 1.0) * (bout if isinstance(bout, float) else 1.0))
                for k in range(n):
                    k1 = (k + 1) % n
                    tri = [(rangs[i][k1], ((k + 1) / n, an["_t"])), (rangs[i][k], (k / n, an["_t"])), (centre, ((k + .5) / n, an["_t"]))]
                    self.faces.append((tri if (sens != envers) else tri[::-1], pid))
        return pid

    def nappe(self, grille, matiere, px, piece=None):  # grille[i][j] = (point, poids, ombre) ; U le long de j, V le long de i
        pid = self.piece(matiere, px) if piece is None else piece
        idx = [[self.point(*g) for g in rang] for rang in grille]
        ni, nj = len(grille), len(grille[0])
        for i in range(ni - 1):
            for j in range(nj - 1):
                uv = lambda a, b: (b / (nj - 1), a / (ni - 1))
                self.faces.append(([(idx[i][j], uv(i, j)), (idx[i][j + 1], uv(i, j + 1)), (idx[i + 1][j + 1], uv(i + 1, j + 1)), (idx[i + 1][j], uv(i + 1, j))], pid))
        return pid


def modeler(c):
    """Le corps au repos : debout, bras écartés du corps. Rend le maillage et la table des os."""
    H = c["taille"] / 1.66
    M, CA = c["maigre"], c["carrure"]
    HX = .088 * (1 + (M - 1) * .6)  # demi-écart des hanches
    K = Corps()
    EPX, EPZ = .156, 1.322  # l'articulation de l'épaule
    X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))

    def V3(x, y, z):
        return Vector((x, y, z)) * H

    def h(z, rx, ry, w, cy=0.0, cx=0.0, **k):  # anneau horizontal : u vers l'arrière, v vers la gauche
        return dict(c=V3(cx, cy, z), u=Y * ry * H * M, v=X * rx * H * M, w=w, **k)

    def le_long(p, d, r, w, large=None, **k):  # anneau en travers de la direction d ; u vers l'arrière
        d = d.normalized()
        u = (Y - d * d.dot(Y)).normalized()
        v = u.cross(d)
        return dict(c=p, u=u * r * H * M, v=v * (large or r) * H * M, w=w, **k)

    # --- la culotte, sous la chemise, puis la chemise : ourlet évasé, taille, poitrine creuse, épaules tombantes
    K.tube([h(.76, .16, .108, {"bassin": 1}, o=.5), h(.86, .172, .113, {"bassin": 1}), h(1.0, .15, .1, {"bassin": .6, "ventre": .4})],
           "pantalon", (200, 60), n=12, bouts=(.5, False))
    torse = [
        h(.775, .192, .132, {"bassin": 1}, o=.45, e=2.3), h(.80, .19, .13, {"bassin": 1}, o=.8, e=2.3), h(.90, .176, .118, {"bassin": 1}, e=2.3),
        h(1.0, .162, .106, {"bassin": .55, "ventre": .45}, o=.85, e=2.3), h(1.1, .166, .106, {"ventre": 1}, e=2.3),
        h(1.2, .172, .109, {"ventre": .4, "poitrine": .6}, cy=.004, e=2.3), h(1.3, .178 * CA, .113, {"poitrine": 1}, cy=.008, e=2.3),
        h(1.36, .168 * CA, .1, {"poitrine": 1}, cy=.01, e=2.2), h(1.4, .11 * CA, .084, {"poitrine": 1}, cy=.006, e=2.1),
        h(1.425, .066, .066, {"poitrine": .6, "cou": .4}, o=.6),
    ]
    for an in torse:
        an["t"] = (an["c"].z / H - .775) / (1.425 - .775)
        if an["c"].z / H < .95:
            an["v"] = an["v"] * c["hanches"]
    K.tube(torse, "chemise", (360, 330), n=14, bouts=(.35, False))
    K.tube([h(1.39, .062, .064, {"poitrine": .6, "cou": .4}), h(1.428, .067, .068, {"cou": .6, "poitrine": .4}, cy=-.006),
            h(1.43, .058, .06, {"cou": .6, "poitrine": .4}, cy=-.006, o=.4)], "col", (160, 24), n=10)

    # --- le cou, penché en avant, et la tête : mâchoire étroite, pommettes, crâne nu
    K.tube([h(1.39, .05, .052, {"cou": .5, "poitrine": .5}), h(1.44, .047, .05, {"cou": 1}, cy=-.012),
            h(1.49, .046, .05, {"cou": .5, "tete": .5}, cy=-.026)], "cou", (150, 70), n=10)

    def trait(z):  # reliefs du visage : le rayon selon l'angle (pi : le nez)
        def r(a):
            f = abs(a - math.pi)  # écart au nez, en radians
            g = lambda centre, largeur: math.exp(-((f - centre) / largeur) ** 2)
            return (1 + {1.47: .07 * g(0, .5), 1.5: .03 * g(0, .3) - .07 * g(1.0, .35), 1.53: .32 * g(0, .16) - .04 * g(.95, .3),
                         1.56: .1 * g(0, .16) - .1 * g(.42, .16) + .04 * g(1.0, .25), 1.59: .08 * g(0, .7)}.get(z, 0))
        return r

    def w_tete(z):
        return {"tete": 1} if z > 1.5 else {"tete": .45, "machoire": .55} if z > 1.47 else {"tete": .25, "machoire": .75}

    tete = [h(1.452, .022, .03, w_tete(1.452), cy=-.056), h(1.47, .04, .066, w_tete(1.47), cy=-.044, r=trait(1.47)),
            h(1.5, .053, .084, w_tete(1.5), cy=-.036, r=trait(1.5)), h(1.53, .066, .092, w_tete(1.53), cy=-.03, r=trait(1.53)),
            h(1.56, .073, .095, w_tete(1.56), cy=-.027, r=trait(1.56)), h(1.59, .074, .097, w_tete(1.59), cy=-.024, r=trait(1.59)),
            h(1.62, .07, .093, w_tete(1.62), cy=-.02), h(1.643, .058, .078, w_tete(1.643), cy=-.016), h(1.655, .04, .054, w_tete(1.655), cy=-.014),
            h(1.66, .014, .02, w_tete(1.66), cy=-.014)]
    GROS = 1.1 * c["tete"]  # la tête un peu plus grosse que nature : elle se lit de loin
    for an in tete:
        an["t"] = (an["c"].z / H - 1.452) / (1.66 - 1.452)
        an["c"] = Vector((0, an["c"].y * GROS, 1.66 * H - (1.66 * H - an["c"].z) * GROS))
        an["u"], an["v"] = an["u"] * GROS / M, an["v"] * GROS / M

    def crane(a, z, k=1.0):  # un point sur le crâne, à l'angle a et à la hauteur z (en mètres de la goule de 1,66 m)
        zz = [x["c"].z for x in tete]
        i = max(0, min(len(tete) - 2, sum(z * H > q for q in zz) - 1))
        t = min(1.0, max(0.0, (z * H - zz[i]) / (zz[i + 1] - zz[i])))
        A, B = tete[i], tete[i + 1]
        return (A["c"].lerp(B["c"], t) + (A["u"].lerp(B["u"], t) * math.cos(a) + A["v"].lerp(B["v"], t) * math.sin(a)) * k)
    K.tube(tete, "visage", (330, 230), n=16, bouts=(True, True))
    for s in (-1, 1):
        g = "_g" if s > 0 else "_d"
        # oreille, puis deux mèches qui pendent derrière elle
        o = crane(math.pi / 2 * s + .12 * s, 1.545, .97)
        K.tube([dict(c=o + X * s * .002 * H, u=Y * .01 * H, v=Z * .019 * H, w={"tete": 1}, o=.8), dict(c=o + X * s * .009 * H + Y * .006 * H, u=Y * .008 * H, v=Z * .015 * H, w={"tete": 1})],
               "peau", (40, 20), n=6, bouts=(False, True))
        for j, (ang, haut, long) in enumerate(((.5, 1.6, .1), (.25, 1.615, .13), (.85, 1.585, .08)) if c["cheveux"] == "meches" else ((2.2, 1.63, -.05), (1.2, 1.645, -.045), (.5, 1.64, -.04))):  # mèches : du crâne, elles pendent et s'en écartent
            K.nappe([[(crane(ang * s + q * .1, haut - t * long, 1.02 + .14 * t * t), {"tete": 1}, 1 - .3 * t) for q in (-1, 1)] for t in (0, .5, 1)],
                    "cheveux", (16, 40), piece=None if (s, j) == (-1, 0) else K.pieces_cheveux)
            if (s, j) == (-1, 0):
                K.pieces_cheveux = len(K.pieces) - 1

        # --- le bras : manche large roulée au-dessus du coude, avant-bras nu, main en moufle et son pouce
        ep = V3(s * EPX * CA * M, .008, EPZ)
        d = Vector((s * math.sin(math.radians(22)), 0, -math.cos(math.radians(22))))
        coude = ep + d * .27 * H
        d2 = (d + Vector((0, -.14, 0))).normalized()
        poignet = coude + d2 * .24 * H
        B, AB, MA, E = "bras" + g, "avantbras" + g, "main" + g, "epaule" + g
        gb = c.get("bras" + g, c["bras"])  # l'épaisseur de ce bras
        if c["manches"] == "roulees":
            manche = [le_long(ep - d * .07 * H, d, .03, {"poitrine": .3, E: .7}, o=.7), le_long(ep + d * .02 * H, d, .05, {E: .45, B: .55}),
                      le_long(ep + d * .12 * H, d, .056, {B: 1}), le_long(ep + d * .2 * H, d, .053, {B: 1}),
                      le_long(ep + d * .212 * H, d, .062, {B: 1}), le_long(ep + d * .245 * H, d, .062, {B: 1}),
                      le_long(ep + d * .25 * H, d, .04, {B: .85, AB: .15}, o=.4)]
            for an, t in zip(manche, (0, .2, .5, .78, .82, .92, 1)):
                an["t"] = t
                an["u"], an["v"] = an["u"] * (1 + (gb - 1) * .8), an["v"] * (1 + (gb - 1) * .8)
            K.pieces_manche = K.tube(manche, "manche", (150, 150), n=10, piece=getattr(K, "pieces_manche", None) if s > 0 else None)
            haut = [le_long(ep + d * .23 * H, d, .034 * gb, {B: .75, AB: .25})]
        else:  # sans manches : le bras nu depuis l'épaule
            haut = [le_long(ep - d * .05 * H, d, .034 * gb, {"poitrine": .3, E: .7}, o=.7), le_long(ep + d * .03 * H, d, .045 * gb, {E: .45, B: .55}),
                    le_long(ep + d * .13 * H, d, .042 * gb, {B: 1}), le_long(ep + d * .22 * H, d, .036 * gb, {B: .8, AB: .2})]
        K.tube(haut + [le_long(coude, d, .035 * gb, {B: .5, AB: .5}), le_long(coude + d2 * .05 * H, d2, .037 * gb, {AB: .85, B: .15}),
                       le_long(coude + d2 * .13 * H, d2, .033 * gb, {AB: 1}), le_long(poignet - d2 * .015 * H, d2, .025 * gb, {AB: .7, MA: .3})],
               c["peaux"][g], (120, 190), n=8)
        paume = [le_long(poignet - d2 * .02 * H, d2, .026, {AB: .4, MA: .6}, large=.022), le_long(poignet + d2 * .035 * H, d2, .04, {MA: 1}, large=.017),
                 le_long(poignet + d2 * .09 * H, d2, .045, {MA: 1}, large=.014), le_long(poignet + d2 * .125 * H + X * s * .01 * H, d2, .041, {MA: 1}, large=.012),
                 le_long(poignet + d2 * .15 * H + X * s * .022 * H, d2, .033, {MA: 1}, large=.01)]
        for an in paume:  # une main à la mesure du bras
            an["u"], an["v"] = an["u"] * (1 + (gb - 1) * .7), an["v"] * (1 + (gb - 1) * .7)
        K.pieces_main = K.tube(paume, "main", (110, 110), n=8, bouts=(False, True), piece=getattr(K, "pieces_main", None) if s > 0 else None)
        dp = (d2 * .8 - Y * .6).normalized()
        base = poignet + d2 * .03 * H - Y * .03 * H
        K.tube([le_long(base, dp, .014, {MA: 1}), le_long(base + dp * .035 * H, dp, .012, {MA: 1}), le_long(base + dp * .065 * H, dp, .008, {MA: 1})],
               "peau", (40, 20), n=6, bouts=(False, True))

        # --- la jambe : pantalon large au revers roulé, cheville nue, chausson de toile
        hx = s * HX
        jambe_w = lambda z: ({"bassin": .5, "cuisse" + g: .5} if z > .82 else {"cuisse" + g: 1} if z > .5 else
                             {"cuisse" + g: .5, "jambe" + g: .5} if z > .44 else {"jambe" + g: 1})
        pant = [h(.9, .078, .094, jambe_w(.9), cx=hx - s * .006, o=.6), h(.84, .084, .096, jambe_w(.84), cx=hx - s * .003), h(.74, .09, .097, jambe_w(.74), cx=hx + s * .003),
                h(.6, .086, .09, jambe_w(.6), cx=hx + s * .006, cy=-.006), h(.46, .081, .086, jambe_w(.46), cx=hx + s * .008, cy=-.012)]
        for an in pant[2:]:  # pas en haut : la jambe resterait sous la chemise
            an["u"], an["v"] = an["u"] * c["bouffant"], an["v"] * c["bouffant"]
        cx_, bas_w = hx + s * .01, {"jambe" + g: .6, "pied" + g: .4}
        if c["court"]:  # noué sous le genou : le mollet est nu
            pant += [h(.43, .068, .074, jambe_w(.4), cx=hx + s * .009, cy=-.01), h(.412, .05, .055, jambe_w(.4), cx=hx + s * .009, cy=-.008),
                     h(.408, .04, .045, jambe_w(.4), cx=hx + s * .009, cy=-.008, o=.3)]
            nu = [h(.43, .042, .046, jambe_w(.4), cx=hx + s * .009, cy=-.008), h(.34, .047, .055, jambe_w(.3), cx=cx_, cy=.008), h(.2, .036, .04, jambe_w(.2), cx=cx_, cy=.01)]
        elif c["bottes"]:  # rentré dans la botte
            pant += [h(.4, .08, .085, {"jambe" + g: .85, "cuisse" + g: .15}, cx=hx + s * .009, cy=-.008), h(.36, .078, .083, jambe_w(.3), cx=cx_),
                     h(.335, .056, .06, jambe_w(.3), cx=cx_, o=.4)]
            nu = []
            K.pieces_tige = K.tube([h(.345, .064, .07, jambe_w(.3), cx=cx_, cy=.004), h(.33, .06, .066, jambe_w(.3), cx=cx_, cy=.004), h(.2, .055, .06, jambe_w(.2), cx=cx_, cy=.008),
                                    h(.1, .052, .058, bas_w, cx=cx_, cy=.01), h(.05, .05, .06, {"pied" + g: 1}, cx=cx_, cy=.006)][::-1], "botte", (120, 110), n=10,
                                   piece=getattr(K, "pieces_tige", None) if s > 0 else None)
        else:  # long, au revers roulé
            pant += [h(.4, .08, .085, {"jambe" + g: .85, "cuisse" + g: .15}, cx=hx + s * .009, cy=-.008), h(.28, .078, .082, jambe_w(.28), cx=cx_, cy=.002),
                     h(.17, .076, .08, jambe_w(.17), cx=cx_, cy=.008), h(.155, .084, .088, jambe_w(.155), cx=cx_, cy=.008),
                     h(.125, .084, .088, jambe_w(.125), cx=cx_, cy=.008), h(.122, .05, .05, jambe_w(.12), cx=cx_, cy=.008, o=.3)]
            nu = [h(.17, .034, .036, {"jambe" + g: 1}, cx=cx_, cy=.01)]
        z_bas = pant[-1]["c"].z / H
        for an in pant:
            an["t"] = (an["c"].z / H - z_bas) / (.9 - z_bas)
        K.pieces_pant = K.tube(pant[::-1], "pantalon", (200, 330), n=12, piece=getattr(K, "pieces_pant", None) if s > 0 else None)
        if nu:
            K.tube((nu + [h(.09, .031, .034, bas_w, cx=cx_, cy=.012), h(.05, .033, .04, {"pied" + g: 1}, cx=cx_, cy=.006)])[::-1], "peau", (60, 90), n=8)
        if c["bandes"]:  # des bandes de toile autour des chevilles
            K.pieces_bande = K.tube([h(.21, .04, .044, jambe_w(.2), cx=cx_, cy=.01), h(.14, .038, .042, jambe_w(.2), cx=cx_, cy=.011), h(.075, .037, .042, bas_w, cx=cx_, cy=.01)][::-1],
                                    "lin", (70, 50), n=8, piece=getattr(K, "pieces_bande", None) if s > 0 else None)
        f = Vector((s * .14, -1, 0)).normalized()  # la pointe du pied tourne un peu dehors
        cote = Vector((-f.y, f.x, 0))
        cheville = V3(hx + s * .01, .012, 0)

        def semelle(a, large, haut, **k):
            a, large, haut = a * c["pied"], large * c["pied"], haut * c["pied"]
            return dict(c=cheville + f * a * H + Z * haut * H, u=Z * haut * H, v=cote * large * H, w={"pied" + g: 1}, e=2.6, **k)

        chausson = [semelle(-.06, .03, .028), semelle(-.035, .041, .044), semelle(.03, .047, .041), semelle(.11, .052, .031), semelle(.17, .046, .023), semelle(.2, .026, .014)]
        K.pieces_pied = K.tube(chausson, "botte" if c["bottes"] else "chaussure", (120, 130), n=10, bouts=(True, True), piece=getattr(K, "pieces_pied", None) if s > 0 else None)

    # --- le tablier : une toile nouée à la taille, déchirée en biais ; la ceinture et le chiffon orange sur la hanche gauche
    if c["tablier"]:
        rng = np.random.default_rng(c["graine"])
        cols, rangs = 11, 7
        bas = [.5 + .16 * marche_douce(.35, .75, j / (cols - 1)) + .02 * rng.random() for j in range(cols)]
        grille = []
        for i in range(rangs):
            t = i / (rangs - 1)
            rang = []
            for j in range(cols):
                a = math.pi + (j / (cols - 1) - .5) * 2.4
                z = 1.0 - t * (1.0 - bas[cols - 1 - j])
                k = marche_douce(1.0, .86, z)  # sous la taille, la toile s'écarte du corps et pend droit
                rx, ry = (.166 + .034 * k) * M, (.11 + .032 * k) * M
                x = rx * math.sin(a)
                cuisse = "cuisse_g" if x > 0 else "cuisse_d"
                kc = marche_douce(.97, .72, z) * marche_douce(.0, .05, abs(x))  # la toile suit la cuisse, dès sous la ceinture
                rang.append((V3(x, ry * math.cos(a), z), {"bassin": 1 - kc, cuisse: kc}, 1 - .25 * t))
            grille.append(rang)
        K.nappe(grille[::-1], "tablier", (230, 250))
    K.tube([h(.982, .168, .114, {"bassin": .7, "ventre": .3}), h(.996, .172, .118, {"bassin": .6, "ventre": .4}), h(1.01, .168, .114, {"bassin": .5, "ventre": .5})],
           c["ceinture"], (200, 20), n=14)
    if c["cheveux"] == "queue":  # la queue, nouée bas sur la nuque
        q0 = crane(0, 1.585, 1.0)
        K.tube([dict(c=q0 + (Y * .6 - Z * .8) * t * .075 * H, u=X * r * H, v=(Y * .8 + Z * .6) * r * H, w={"tete": 1}) for t, r in ((0, .018), (.5, .02), (1, .009))],
               "cheveux", (40, 30), n=6, bouts=(False, True))
    if c["chiffon"] == "cou":  # noué autour du cou, les deux pans dans le dos
        K.tube([h(1.4, .066, .068, {"cou": .5, "poitrine": .5}), h(1.42, .072, .074, {"cou": .6, "poitrine": .4}, cy=-.004), h(1.438, .064, .066, {"cou": .7, "poitrine": .3}, cy=-.006)],
               "orange", (160, 30), n=10)
        for j, (ecart, long) in enumerate(((-.03, .2), (.035, .15))):
            a = V3(ecart, .068 * M, 1.42)
            K.nappe([[(a + X * q * (.018 + .012 * t) * H + (Y * .75 - Z * .66) * t * long * H, {"poitrine": 1}, 1.0) for q in (-1, 1)] for t in (0, .5, 1)],
                    "orange", (40, 90), piece=None if j == 0 else len(K.pieces) - 1)
    if c["chiffon"] == "hanche":  # noué à la ceinture, sur le devant gauche, où le bras ne le cache pas
        ang = math.radians(60)
        noeud = V3(.172 * M * math.sin(ang), -.118 * M * math.cos(ang), .995)
        dehors = Vector((math.sin(ang) / .172, -math.cos(ang) / .118, 0)).normalized()
        long_ = Vector((-dehors.y, dehors.x, 0))
        for j, (ecart, long) in enumerate(((-.02, .32), (.026, .24))):
            a = noeud + long_ * ecart * H
            K.nappe([[(a + long_ * q * (.024 + .012 * t) * H - Z * t * long * H + dehors * (.012 + .045 * t) * H, {"bassin": 1 - .5 * t, "cuisse_g": .5 * t}, 1.0) for q in (-1, 1)] for t in (0, .5, 1)][::-1],
                    "orange", (60, 130), piece=None if j == 0 else len(K.pieces) - 1)
        K.tube([dict(c=noeud + dehors * .01 * H - Z * .018 * H, u=long_ * .02 * H, v=dehors * .016 * H, w={"bassin": 1}), dict(c=noeud + dehors * .01 * H + Z * .018 * H, u=long_ * .017 * H, v=dehors * .014 * H, w={"bassin": 1})],
               "orange", (50, 26), n=6, bouts=(True, True), piece=len(K.pieces) - 1)

    # --- les os : nom, tête, queue, parent
    OS = [("bassin", V3(0, 0, .9), V3(0, 0, 1.02), None), ("ventre", V3(0, 0, 1.02), V3(0, .004, 1.18), "bassin"),
          ("poitrine", V3(0, .004, 1.18), V3(0, .006, 1.4), "ventre"), ("cou", V3(0, .0, 1.4), V3(0, -.02, 1.48), "poitrine"),
          ("tete", V3(0, -.02, 1.48), V3(0, -.02, 1.66), "cou"), ("machoire", V3(0, -.01, 1.505), V3(0, -.09, 1.462), "tete")]
    for s, g in ((1, "_g"), (-1, "_d")):
        ep = V3(s * EPX * CA * M, .008, EPZ)
        d = Vector((s * math.sin(math.radians(22)), 0, -math.cos(math.radians(22))))
        coude = ep + d * .27 * H
        d2 = (d + Vector((0, -.14, 0))).normalized()
        poignet = coude + d2 * .24 * H
        hx = s * HX
        OS += [("epaule" + g, V3(s * .025, .008, 1.36), ep, "poitrine"), ("bras" + g, ep, coude, "epaule" + g),
               ("avantbras" + g, coude, poignet, "bras" + g), ("main" + g, poignet, poignet + d2 * .16 * H, "avantbras" + g),
               ("cuisse" + g, V3(hx, 0, .86), V3(hx + s * .008, -.012, .46), "bassin"),
               ("jambe" + g, V3(hx + s * .008, -.012, .46), V3(hx + s * .01, .012, .085), "cuisse" + g),
               ("pied" + g, V3(hx + s * .01, .012, .085), V3(hx + s * .03, -.15, .02), "jambe" + g)]
    # les épaules : le haut de la chemise suit un peu l'os de l'épaule
    for i, p in enumerate(K.pts):
        w = K.poids[i]
        if set(w) <= {"poitrine", "ventre"} and "poitrine" in w:
            k = .55 * marche_douce(.07, .16, abs(p.x) / H) * marche_douce(1.22, 1.32, p.z / H)
            if k > 0:
                for n_ in list(w):
                    w[n_] *= 1 - k
                w["epaule_g" if p.x > 0 else "epaule_d"] = k
    return K, OS


MPFB = "bl_ext.blender_org.mpfb"  # greffon de Blender « MPFB 2 » (extensions.blender.org) : code GPL v3, corps MakeHuman en CC0
OS_MPFB = dict(pelvis="bassin", spine_01="ventre", spine_03="poitrine", neck_01="cou", head="tete", machoire="machoire",
               **{a + l: z + g for a, z in (("clavicle", "epaule"), ("upperarm", "bras"), ("lowerarm", "avantbras"), ("hand", "main"), ("thigh", "cuisse"),
                                           ("calf", "jambe"), ("foot", "pied")) for l, g in (("_l", "_g"), ("_r", "_d"))})
DOIGTS = ("index", "middle", "ring", "pinky", "thumb")
# Chaque pièce : sa matière et sa teinte du style commun (src/style/style.json, notice docs/STYLE.md), et les triangles qu'on lui laisse.
# L'orange est réservé aux dangers : le chiffon en est un. L'œil laiteux emprunte la faïence, faute de matière d'œil.
PIECES = dict(peau=("peau", "peau-grise"), chemise=("coton", "coton-vert"), pantalon=("coton", "coton-noir"), tablier=("coton", "coton-ecru"),
              ceinture=("coton", "corde"), oeil=("faience", "porcelaine"), chiffon=("coton", "orange"), cheveux=("cheveux", "cheveux-noirs"), dents=("faience", "ivoire"))
# Le filet du pêcheur : la masse pliée et ses plombs, puis les mailles par-dessus ; sur l'épaule, et à la main. Les teintes ne servent qu'à les distinguer : le jeu leur donne les mêmes.
FILET = dict(epaule_fond=("coton", "charbon"), epaule_mailles=("coton", "ciment"), main_fond=("coton", "bleui"), main_mailles=("coton", "acier"))
# L'armure du soldat aux braises : une pièce par plaque de la partie, d'une teinte à elle pour la même raison, et les étuis de ses braises.
PLOMB = dict(plaque_tete=("acier", "ciment"), plaque_torse=("acier", "acier"), plaque_dos=("acier", "bleui"), plaque_epauleGauche=("acier", "charbon"),
             plaque_epauleDroite=("acier", "drap"), plaque_jambes=("acier", "kaki"), etuis=("acier", "cuir"))
# Au village flottant : les algues et les coquilles de la goule aquatique, le chapeau du compagnon.
NOYEE, PAILLE = dict(algues=("coton", "verre-vert"), coquilles=("plaque", "papier")), dict(paille=("vannerie", "neuf"))
# Le moine du temple : ses perles de bois et sa cloche de bronze.
MOINE = dict(chapelet=("bois", "noyer"), cloche=("acier", "laiton"))
PIECES |= FILET | PLOMB | NOYEE | PAILLE | MOINE
TRIANGLES = dict(tete=2400, main=1400, pied=650, peau=1300, chemise=1500, pantalon=1000, cheveux=500)  # le reste (tablier, lien, yeux, chiffon) est déjà léger
from goules_tasser import tasser
from moine import draper, epaule_nue


def generer(nom, c):
    """Le corps du générateur libre, ramené au contrat des goules : à la taille, au repos (bras à 22°, jambes droites, doigts crochus),
    avec leurs 20 os. Le générateur donne 53 os : le dos en trois, les doigts, les orteils ; on les fond dans les nôtres.
    La mâchoire n'est pas dans son squelette de jeu : on la lit dans son squelette complet. Rend (corps, squelette, atlas, corps nu)."""
    import importlib
    vl = bpy.context.view_layer
    bpy.ops.preferences.addon_enable(module=MPFB)
    assert MPFB in bpy.context.preferences.addons, "le greffon MPFB 2 manque : blender --online-mode --command extension install mpfb --enable"
    humain, cibles, sortie = (getattr(importlib.import_module(f"{MPFB}.services.{n_.lower()}"), n_) for n_ in ("HumanService", "TargetService", "ExportService"))
    dossier = os.path.join(os.path.dirname(importlib.import_module(MPFB).__file__), "data", "rigs", "standard")
    corps = humain.create_human(macro_detail_dict={"cupsize": .1, "firmness": .5, **c["genere"], "race": dict(asian=1.0, caucasian=0.0, african=0.0)})
    donnees = os.path.dirname(os.path.dirname(dossier))
    for cible, poids_ in c["visage"].items():
        for chemin_ in sorted({cible.replace("*", l) for l in "lr"}):
            cibles.load_target(corps, os.path.join(donnees, "targets", chemin_ + ".target.gz"), weight=poids_)
    cibles.bake_targets(corps)
    humain.add_builtin_rig(corps, "game_engine", import_weights=True)
    ao = corps.parent
    arm = ao.data
    V = corps.data.vertices

    # --- la mâchoire : son os et ses attaches, ceux de l'os « jaw » du squelette complet et de tout ce qu'il porte (lèvre du bas, langue)
    complet = json.load(open(os.path.join(dossier, "rig.default.json"), encoding="utf-8"))
    attaches = json.load(open(os.path.join(dossier, "weights.default.json"), encoding="utf-8"))["weights"]

    def lieu(d):  # un bout d'os, comme le générateur le décrit : le centre d'un repère du maillage, ou un sommet
        if d["strategy"] == "CUBE":
            gi = corps.vertex_groups[d["cube_name"]].index
            pts = [v.co for v in V if any(g.group == gi for g in v.groups)]
        else:
            pts = [V[d["vertex_index"]].co]
        return sum(pts, Vector()) / len(pts)

    famille, pile = [], ["jaw"]
    while pile:
        famille.append(pile.pop())
        pile += [k for k in complet if complet[k]["parent"] == famille[-1]]
    gm = corps.vertex_groups.new(name="machoire")
    for n_ in famille:
        for i, w in attaches.get(n_, []):
            gm.add([i], w, "ADD")
    reperes = {"machoire": (lieu(complet["jaw"]["head"]), lieu(complet["special04"]["tail"]))}
    reperes.update({"oeil" + g: (lieu(complet["eye" + l]["head"]), lieu(complet["eye" + l]["tail"])) for l, g in ((".L", "_g"), (".R", "_d"))})
    # les dents : deux arcs que le générateur garde à part et ôterait ; sans elles, la bouche ouverte n'est qu'un trou noir
    dents = []
    for n_, os_ in (("helper-upper-teeth", "tete"), ("helper-lower-teeth", "machoire")):
        gi = corps.vertex_groups[n_].index
        rangs = {v.index: k for k, v in enumerate(v for v in V if any(g.group == gi for g in v.groups))}
        dents.append((os_, [V[i].co.copy() for i in rangs], [[rangs[i] for i in p.vertices] for p in corps.data.polygons if all(i in rangs for i in p.vertices)]))
    vl.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    for n_, (tete, queue) in reperes.items():
        b = arm.edit_bones.new(n_)
        b.head, b.tail, b.parent = tete, queue, arm.edit_bones["head"]
    bpy.ops.object.mode_set(mode="OBJECT")
    sortie.bake_modifiers_remove_helpers(corps, bake_masks=True, bake_subdiv=False, remove_helpers=True, also_proxy=False)

    # --- le repos des goules : les rotations sont dites dans les axes du squelette, portées par l'os parent
    PB = ao.pose.bones
    for pb in PB:
        pb.rotation_mode = "QUATERNION"

    def sens(n_):
        return (arm.bones[n_].tail_local - arm.bones[n_].head_local).normalized()

    def tourner(n_, q):
        q0 = arm.bones[n_].matrix_local.to_quaternion()
        PB[n_].rotation_quaternion = q0.conjugated() @ q @ q0
        return q

    def viser(monde, n_, cible):  # tourne l'os vers la cible ; rend la rotation cumulée de la chaîne
        return monde @ tourner(n_, monde.conjugated() @ (monde @ sens(n_)).rotation_difference(cible) @ monde)

    for s, g in ((1, "_l"), (-1, "_r")):
        d = Vector((s * math.sin(math.radians(22)), 0, -math.cos(math.radians(22))))
        d2 = (d + Vector((0, -.14, 0))).normalized()
        monde = Quaternion()
        for n_, cible in (("upperarm", d), ("lowerarm", d2), ("hand", d2)):
            monde = viser(monde, n_ + g, cible)
        monde = Quaternion()
        for n_ in ("thigh", "calf"):
            monde = viser(monde, n_ + g, Vector((0, 0, -1)))
        tourner("foot" + g, monde.conjugated())  # le pied reste à plat
        # les doigts se referment : autour de la ligne des jointures, du côté qui rapproche le majeur du pouce
        k = (arm.bones["pinky_01" + g].head_local - arm.bones["index_01" + g].head_local).normalized()
        bout, pouce, pivot = arm.bones["middle_03" + g].tail_local, arm.bones["thumb_03" + g].tail_local, arm.bones["middle_01" + g].head_local
        if (Quaternion(k, .5) @ (bout - pivot) + pivot - pouce).length > (bout - pouce).length:
            k = -k
        for doigt, pli in (("index", .75), ("middle", 1.0), ("ring", 1.15), ("pinky", 1.3)):
            for i, a in ((1, 20), (2, 34), (3, 24)):
                tourner(f"{doigt}_0{i}{g}", Quaternion(k, math.radians(a * pli)))
    vl.update()
    vl.objects.active = corps
    for m in list(corps.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    vl.objects.active = ao
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # --- à la taille, pieds au sol
    zs = [v.co.z for v in V]
    k = c["taille"] / (max(zs) - min(zs))
    mise = Matrix.Translation((0, 0, -min(zs) * k)) @ Matrix.Scale(k, 4)
    corps.data.transform(mise)
    arm.transform(mise)

    # --- les attaches et les os fondus dans ceux des goules
    def notre(n_):
        if n_.split("_")[0] in DOIGTS:
            return "main" + ("_g" if n_.endswith("_l") else "_d")
        return OS_MPFB.get(n_) or {"spine_02": "ventre", "ball_l": "pied_g", "ball_r": "pied_d"}.get(n_)

    groupes = {g.index: notre(g.name) for g in corps.vertex_groups}
    poids = []
    for v in V:
        w = {}
        for g in v.groups:
            if groupes[g.group]:
                w[groupes[g.group]] = w.get(groupes[g.group], 0) + g.weight
        m = min(1.0, w.pop("machoire", 0))
        somme = sum(w.values())
        w = {n_: x / somme * (1 - m) for n_, x in w.items()}
        if m > 0:
            w["machoire"] = m
        poids.append(w)
    corps.vertex_groups.clear()
    attacher(corps, poids)
    vl.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    E = arm.edit_bones
    yeux = {n_: E[n_].head.copy() for n_ in ("oeil_g", "oeil_d")}
    for b in E:
        b.use_connect = False
    E["spine_03"].parent = E["spine_01"]
    E["spine_01"].tail = E["spine_03"].head
    for l in ("_l", "_r"):
        E["hand" + l].tail = E["middle_02" + l].head  # l'os de la main va jusqu'au milieu des doigts
    for b in list(E):
        if b.name in OS_MPFB:
            b.name = OS_MPFB[b.name]
        else:
            E.remove(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    assert len(arm.bones) == 20 and arm.bones["bassin"].parent is None, [b.name for b in arm.bones]
    ao.name = arm.name = "squelette"
    corps.name = corps.data.name = "corps"
    nu = [v.co.copy() for v in V], poids  # le corps nu : c'est lui que la chute mesure, pas ses vêtements
    vetir(corps, arm, c, yeux, [(os_, [mise @ p for p in pts], faces) for os_, pts, faces in dents])

    # --- le style commun : allégé au budget, déplié, habillé de ses matières, ses creux cuits ; le squelette ne se pose qu'après
    import corps as style
    for p in corps.data.polygons:
        p.use_smooth = True
    alleger(corps, c)
    me = corps.data

    def arrondir(champ, cle, k):  # au huitième de millimètre, sur une grille en puissance de deux : pareil à l'œil, et le fichier se compresse d'un cinquième mieux
        t = np.empty(len(champ) * k, np.float32)
        champ.foreach_get(cle, t)
        champ.foreach_set(cle, np.round(t * 8192) / 8192)

    arrondir(me.vertices, "co", 3)
    deplier(corps)
    piece_de = np.zeros(len(me.vertices), np.int32)
    for p in me.polygons:
        piece_de[list(p.vertices)] = p.material_index
    usure = np.zeros(len(me.vertices), np.float32)
    for v in me.vertices:
        nom_, w = list(PIECES)[piece_de[v.index]], {corps.vertex_groups[g.group].name: g.weight for g in v.groups}
        grain = noise.noise(v.co * 5 / c["taille"])  # entre -1 et 1
        if nom_ == "peau":  # les plaques de la mutation : partout un peu, et un bras pris de l'épaule à la main
            usure[v.index] = .04 + .12 * c["plaques"] + .05 * grain + .3 * sum(w.get(n_, 0) for n_ in (*c["plaques_os"], *(n_ + c["plaques_bras"] for n_ in ("epaule", "bras", "avantbras", "main") if c["plaques_bras"])))
            usure[v.index] *= 1 - sum(x for n_, x in w.items() if n_.split("_")[0] in c["epargne"])
            if c["dos_nu"]:
                usure[v.index] += .3 * w.get("poitrine", 0) * marche_douce(.1, .6, v.normal.y)
        elif nom_ in ("chemise", "pantalon", "tablier", "ceinture"):  # quarante ans : sali, râpé, troué par endroits
            usure[v.index] = .34 + .2 * grain
    # Le ton : les plis se salissent (creux : de combien les voisins d'un sommet dépassent sa surface), les orbites sont noires, l'œil clair.
    creux, voisins = np.zeros(len(me.vertices)), np.zeros(len(me.vertices))
    for e in me.edges:
        for i, j in (e.vertices, reversed(e.vertices)):
            creux[i] += me.vertices[i].normal.dot((me.vertices[j].co - me.vertices[i].co).normalized())
            voisins[i] += 1
    ton = .5 - np.clip(creux / np.maximum(voisins, 1), -.1, .3) * 1.2
    dents = []
    for v in me.vertices:
        if piece_de[v.index] == list(PIECES).index("peau"):
            ton[v.index] -= (.15 if c["vivant"] else .45) * max(math.exp(-((v.co - o).length / (.017 * c["taille"])) ** 4) for o in yeux.values())
        elif piece_de[v.index] == list(PIECES).index("oeil"):
            ton[v.index] = .1 if c["vivant"] else .9
        elif piece_de[v.index] == list(PIECES).index("dents"):
            ton[v.index] = .12 + .3 * (round(math.atan2(v.co.x, .03 * c["taille"]) / .16) % 2)  # sales, un creux sombre de l'une à l'autre
            dents.append(v)
    if c["plomb"]:  # le plomb, terne : l'acier de la palette assombri, martelé, plus clair sur les bords râpés ; une teinte plus sombre se couvrait de traits de graveur et passait pour du tricot
        seules = {}
        for p in me.polygons:
            for k in p.edge_keys:
                seules[k] = seules.get(k, 0) + 1
        bords = {i for k, n_ in seules.items() if n_ == 1 for i in k}
        for v in me.vertices:
            if list(PIECES)[piece_de[v.index]].startswith("plaque_"):
                ton[v.index] = .14 if v.index in bords else np.clip(.12 * noise.noise(v.co * 14 / c["taille"]) + .08 * noise.noise(v.co * 30 / c["taille"]), 0, 1)
    c["leste"] = np.isin(piece_de, [list(PIECES).index(n_) for n_ in FILET])  # son filet ne le porte pas : il peut passer sous ses pieds
    pieces = {n_: (m, c["teintes"].get(n_, t)) for n_, (m, t) in PIECES.items() if (n_ not in FILET or c["filet"]) and (n_ not in PLOMB or c["plomb"]) and (n_ not in NOYEE or c["algues"]) and (n_ not in PAILLE or c["chapeau"]) and (n_ not in MOINE or c["robe"])}
    assert len(set(pieces.values())) == len(pieces), "deux pièces de même matière et de même teinte : le jeu ne saurait plus les distinguer"
    from reglages import NOMS_TEINTES, RANGS
    ao["pieces"] = json.dumps({n_: [RANGS[m], NOMS_TEINTES.index(t)] for n_, (m, t) in pieces.items()})
    style.habiller(corps, [pieces[list(PIECES)[p.material_index]] for p in me.polygons], usure=np.round(usure * 64) / 64, ton=np.round(ton * 64) / 64)
    for nom_ in ("UVMatiere", "UVLumiere"):
        arrondir(me.uv_layers[nom_].data, "uv", 2)
    # Les creux se cuisent membres écartés : collés, les cuisses et les bras se faisaient des taches noires qui restaient quand elle court.
    corps.modifiers.new("squelette", "ARMATURE").object = ao
    # La bouche aussi, et les dents se cuisent à l'air libre, un mètre devant : dans la bouche elles seraient aussi noires que son fond.
    ecartes = [(ao.pose.bones[n_ + l], (0, s_, 0)) for n_, a_ in (("cuisse", 28), ("bras", 35)) for l, s_ in (("_g", -a_), ("_d", a_))] + [(ao.pose.bones["machoire"], (30, 0, 0))]
    for pb, degres in ecartes:
        q0 = pb.bone.matrix_local.to_quaternion()
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = q0.conjugated() @ Euler([math.radians(a) for a in degres]).to_quaternion() @ q0
    vl.update()
    # Ses filets de même, plus loin encore : il les pose et les lance, leur ombre ne doit pas lui rester sur la poitrine. Ni celle des plaques qu'il perd.
    ailleurs = [(v, 1) for v in dents] + [(v, 3 if list(PIECES)[piece_de[v.index]].startswith("epaule") else 6) for v in me.vertices if c["leste"][v.index]] + [(v, 4) for v in me.vertices if list(PIECES)[piece_de[v.index]].startswith("plaque_")]
    for v, loin_ in ailleurs:
        v.co.y -= loin_
    style.cuire_creux(corps, os.path.join(SORTIE, f"goule-{nom}.webp"), "personnage-loin" if c["loin"] else "personnage")
    for v, loin_ in ailleurs:
        v.co.y += loin_
    for pb, _ in ecartes:
        pb.rotation_quaternion = (1, 0, 0, 0)
    for o in (corps, corps.data, ao, arm):  # les réglages que le générateur laisse sur ses objets n'ont rien à faire dans le fichier
        for k in [pr.identifier for pr in o.bl_rna.properties if pr.identifier.startswith(("MPFB_", "Mh"))]:
            o.property_unset(k)
        for k in list(o.keys()):
            if k != "pieces":
                del o[k]
    return corps, ao, None, nu


def partie(corps, p):
    """La partie du corps d'une face : sa pièce, et pour la peau l'os qui la tient le plus."""
    nom_ = list(PIECES)[p.material_index]
    if nom_ != "peau":
        return nom_
    w = {}
    for i in p.vertices:
        for g in corps.data.vertices[i].groups:
            n_ = corps.vertex_groups[g.group].name.split("_")[0]
            w[n_] = w.get(n_, 0) + g.weight
    return {"tete": "tete", "machoire": "tete", "cou": "tete", "main": "main", "pied": "pied"}.get(max(w, key=w.get), "peau")


def alleger(corps, c):
    """Ramène chaque partie du corps à son nombre de triangles (TRIANGLES) : le visage et les mains gardent leur détail, le tissu en perd."""
    bpy.context.view_layer.objects.active = corps
    for nom_, cible in {**TRIANGLES, **c["triangles"]}.items():
        choix = [partie(corps, p) == nom_ for p in corps.data.polygons]
        tris = sum(len(p.vertices) - 2 for p, k in zip(corps.data.polygons, choix) if k)
        if tris <= cible and nom_ != c["affine"]:
            continue
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_mode(type="FACE")
        bpy.ops.mesh.select_all(action="DESELECT")
        bm = bmesh.from_edit_mesh(corps.data)
        for f, k in zip(bm.faces, choix):
            f.select_set(k)
        bmesh.update_edit_mesh(corps.data)
        if nom_ == c["affine"]:  # trop grossier au départ pour une goule plus grande : coupé en quatre, arrondi, puis ramené au compte
            bpy.ops.mesh.subdivide(number_cuts=1, smoothness=1.0)
            tris = sum(len(f.verts) - 2 for f in bmesh.from_edit_mesh(corps.data).faces if f.select)
        bpy.ops.mesh.decimate(ratio=cible / tris)
        bpy.ops.object.mode_set(mode="OBJECT")


def deplier(corps):
    """Une seule couche d'uv, dépliée sans recouvrement ni triangle écrasé : des îlots par orientation, puis chaque îlot remis à plat.
    La tête fait deux îlots, devant et derrière, coupés derrière les oreilles : aucune couture ne traverse le visage."""
    tete = [partie(corps, p) == "tete" for p in corps.data.polygons]
    fond = [p.center.y for p, k in zip(corps.data.polygons, tete) if k]
    coupe = min(fond) + .62 * (max(fond) - min(fond))  # l'avant est vers -y
    bpy.context.view_layer.objects.active = corps
    while corps.data.uv_layers:
        corps.data.uv_layers.remove(corps.data.uv_layers[0])
    corps.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(89), island_margin=.004)
    bpy.ops.uv.seams_from_islands()
    bm = bmesh.from_edit_mesh(corps.data)
    bm.faces.ensure_lookup_table()
    cote_ = [(f.calc_center_median().y > coupe) + 1 if k else 0 for f, k in zip(bm.faces, tete)]  # 0 : pas la tête, 1 : devant, 2 : derrière
    for e in bm.edges:
        rangs = {cote_[f.index] for f in e.link_faces}
        if rangs != {0}:
            e.seam = len(rangs) > 1
    bmesh.update_edit_mesh(corps.data)
    bpy.ops.uv.unwrap(method="MINIMUM_STRETCH", iterations=60, margin=.004)
    bpy.ops.object.mode_set(mode="OBJECT")


def vetir(corps, arm, c, yeux, dents):
    """Les vêtements, taillés dans le corps lui-même : les faces couvertes sont recopiées, écartées du corps pour que le tissu tombe droit,
    lissées, plissées ; elles gardent les attaches de la peau qu'elles couvrent, donc elles suivent les mouvements. La peau cachée est ôtée.
    Tenue de la goule de base, d'après docs/EPOQUE.md : chemise et pantalon larges de coton, tablier de toile des gens du marché, pieds nus."""
    H = c["taille"] / 1.66
    bm = bmesh.new()
    bm.from_mesh(corps.data)
    dv = bm.verts.layers.deform.verify()
    noms = [g.name for g in corps.vertex_groups]
    peau, faces_peau = list(bm.verts), list(bm.faces)
    dehors = {v: v.co.copy() for v in peau}  # le point le plus dehors au-dessus de chaque sommet de peau : la peau, puis ce qui la couvre

    def teindre(faces, nom):  # la pièce d'une face : son rang dans PIECES
        for f in faces:
            f.material_index = list(PIECES).index(nom)

    teindre(faces_peau, "peau")
    W = {v: {noms[i]: w for i, w in v[dv].items()} for v in peau}
    N = {v: v.normal.copy() for v in peau}

    def part(v, *os_):  # la part d'un sommet tenue par ces os, des deux côtés
        return sum(w for n_, w in W[v].items() if n_.split("_")[0] in os_)

    def frange(p, f=9.0):  # un bord déchiré : entre -1 et 1
        return noise.noise(p * f / H)

    def autour(p, a, b):  # ce qui sépare p de l'axe a-b : le vecteur, à plat sur l'axe
        d = b - a
        return p - (a + d * max(0.0, min(1.0, (p - a).dot(d) / d.length_squared)))

    def tomber(rayon_, ecart):  # le tissu ne colle pas : au moins « ecart » de la peau, et pas plus près de l'axe que « rayon_ »
        r = ecart.length
        return ecart * (max(r + .012 * H, rayon_) / r - 1)

    def piece(nom, couvre, pousse, lisse, marge=.007):
        dedans = {v for v in peau if couvre(v)}
        geom = bmesh.ops.duplicate(bm, geom=[f for f in faces_peau if all(v in dedans for v in f.verts)])
        faces = {f for f in geom["geom"] if isinstance(f, bmesh.types.BMFace)}
        teindre(faces, nom)
        morceaux = []  # un bord déchiré laisse des lambeaux détachés : on ne garde que le grand morceau
        while faces:
            morceau, pile = set(), [next(iter(faces))]
            while pile:
                f = pile.pop()
                if f in faces:
                    faces.discard(f)
                    morceau.add(f)
                    pile += [g for e in f.edges for g in e.link_faces]
            morceaux.append(morceau)
        morceaux.sort(key=len)
        bmesh.ops.delete(bm, geom=[f for m in morceaux[:-1] for f in m], context="FACES")
        neufs = {n: v for v, n in geom["vert_map"].items() if isinstance(v, bmesh.types.BMVert) and v in dedans and n.is_valid}
        dedans = set(neufs.values())
        for n, v in neufs.items():
            W[n], N[n] = W[v], N[v]
            n.co = v.co + pousse(v)
        for _ in range(lisse):
            bmesh.ops.smooth_vert(bm, verts=list(neufs), factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        for n, v in neufs.items():  # le lissage ne doit pas rentrer le tissu dans ce qu'il couvre
            n.co += N[v] * max(0.0, marge * H - (n.co - dehors[v]).dot(N[v]))
        return dedans, neufs

    dos = Vector((0, sum(v.co.y for v in peau if part(v, "ventre") > .5) / sum(1 for v in peau if part(v, "ventre") > .5), 0))
    tendu = {}  # de combien écarter un sommet du tronc pour que le tissu soit tendu entre ce qui dépasse à sa hauteur et juste au-dessus de lui
    if c["drape"]:
        tronc = [v for v in peau if part(v, "bassin", "ventre", "poitrine", "cuisse") > .6 and .74 * H < v.co.z < 1.3 * H]
        P = np.array([v.co - dos for v in tronc])
        for v, q in zip(tronc, P):
            r_ = math.hypot(q[0], q[1])
            pres_ = P[(P[:, 2] > q[2] - .02 * H) & (P[:, 2] < q[2] + .1 * H)]
            tendu[v] = Vector((q[0], q[1], 0)) * max(0.0, float((pres_[:, :2] @ q[:2]).max()) / r_ ** 2 - 1)

    # --- le pantalon : large, tombant droit de la hanche, l'ourlet déchiré à mi-mollet
    fourche = min(v.co.z for v in peau if abs(v.co.x) < .01 * H and part(v, "bassin") > .5)
    hanche = {g: arm.bones["cuisse" + g].head_local for g in ("_g", "_d")}

    def couvre_pantalon(v):
        z = v.co.z / H
        return part(v, "bassin", "cuisse", "jambe", "ventre") > .5 and (c["ourlet"] + .045 * frange(v.co)) < z < .99

    def pousse_pantalon(v):
        p, s = v.co, 1 if v.co.x > 0 else -1
        a = hanche["_g" if s > 0 else "_d"]
        large = (.094 - .014 * (fourche - p.z) / (fourche - .2 * H)) * H * c["bouffant"]
        if c["court"]:  # noué sous le genou : il bouffe, puis se resserre sur le mollet
            large *= 1.12 - .62 * (1 - marche_douce(c["ourlet"] * H, (c["ourlet"] + .1) * H, p.z))
        droit = tomber(large, Vector((p.x - a.x, p.y - a.y, 0)))
        k = marche_douce(fourche - .02 * H, fourche + .07 * H, p.z)  # au-dessus de la fourche, il suit le bassin
        d = droit * (1 - k) + (N[v] * .016 * H + tendu.get(v, Vector())) * k
        d.x = s * max(s * (p.x + d.x), .004 * H) - p.x  # une jambe ne traverse pas l'autre
        return d

    sous_pantalon, pantalon = piece("pantalon", couvre_pantalon, pousse_pantalon, 5)

    # --- la chemise : large, par-dessus le pantalon, manches roulées au coude, pan déchiré
    coude = {g: arm.bones["avantbras" + g].head_local for g in ("_g", "_d")}

    def cote(v):
        return "_g" if v.co.x > 0 else "_d"

    def couvre_chemise(v):
        z = v.co.z / H
        manche = part(v, "avantbras") if (v.co - coude[cote(v)]).length < (.05 + .012 * frange(v.co, 14)) * H else 0
        if c["manches"] == "longues":  # jusqu'au poignet, en lambeaux
            manche = part(v, "avantbras") * (part(v, "main") < .25 + .15 * frange(v.co, 14))
        if c["manches"] == "sans":  # coupée à l'épaule, en lambeaux
            manche = -.6 - .5 * frange(v.co, 12) if part(v, "bras") > .3 else 0
        if c["robe"] and (v.co.x < 0 and part(v, "bras", "avantbras") > .2 or epaule_nue(v.co, H, frange(v.co, 9))):
            return False
        haut = part(v, "ventre", "poitrine", "epaule", "bras") + manche
        pan = part(v, "bassin", "cuisse") if z > c["pan"] + .03 * frange(v.co, 6) else 0
        nu_ = c["dos_nu"] and N[v].y > .25 + .25 * frange(v.co, 9) and z > .98 + .04 * frange(v.co, 7) and abs(v.co.x) < (.15 + .02 * frange(v.co, 11)) * H
        return haut + pan > .5 and part(v, "cou", "tete") < .35 and not nu_

    def pousse_chemise(v):
        p, g = v.co, cote(v)
        torse, bras_ = part(v, "ventre", "poitrine", "bassin", "cuisse"), part(v, "bras", "avantbras")
        e = Vector((p.x - dos.x, p.y - dos.y, 0))
        ample = 1 / math.hypot(e.x / (.178 * H * c["ajuste"]), e.y / (.128 * H * c["ajuste"])) if e.length else 1  # une ellipse autour du dos
        k = 1 - marche_douce(1.12 * H, 1.26 * H, p.z)  # sous les aisselles elle tombe droit ; aux épaules elle suit le corps
        d = (max(tomber(e.length * ample, e), tendu.get(v, Vector()) + e.normalized() * .02 * H, key=lambda t: t.length) * k + N[v] * .016 * H * (1 - k)) * torse
        e = autour(p, arm.bones["bras" + g].head_local, coude[g]) if (p - coude[g]).dot(arm.bones["avantbras" + g].vector) < 0 else autour(p, coude[g], arm.bones["avantbras" + g].tail_local)
        d += tomber(.05 * H, e) * bras_
        return d + N[v] * .012 * H * max(0.0, 1 - torse - bras_)

    def plisser(tissu, haut):  # le tissu pend en plis droits sous la poitrine et le long des jambes, et se casse en anneaux sur les manches
        for n, v in tissu.items():
            p = n.co
            a = dos if haut or p.z > fourche else hanche[cote(v)]
            tour = math.atan2(p.x - a.x, a.y - p.y)
            pend = .6 * math.sin(tour * 7 + 3 * frange(p, 2.5)) + .4 * math.sin(tour * 13 + 5 * frange(p + Vector((3, 0, 0)), 2))
            pend *= marche_douce(1.3 * H, 1.1 * H, p.z) if haut else 1  # rien sur les épaules
            casse = math.sin(p.z / H * 80 + 4 * frange(p, 3))
            bras_ = part(v, "bras", "avantbras")
            n.co += N[v] * H * c["plis"] * (.008 * pend * (1 - bras_) + .005 * casse * bras_)
            dehors[v] = n.co.copy()

    plisser(pantalon, False)  # avant la chemise : elle passe par-dessus le pantalon plissé
    sous_chemise, chemise = piece("chemise", couvre_chemise, pousse_chemise, 4)
    plisser(chemise, True)

    def suit(n, pres):  # un sommet cousu à part suit ce qu'il touche
        for v, _ in pres:
            for k_, w in W[v].items():
                n[dv][noms.index(k_)] = n[dv].get(noms.index(k_), 0) + w / len(pres)

    # --- le tablier des gens du marché : une toile cousue à part, qui pend à plat de la taille aux genoux, déchirée en biais
    grille, nx, nz = {}, *((7, 8) if c["loin"] else (13, 18))
    if c["tablier"]:
        face_ = [(v, dehors[v]) for v in peau if N[v].y < -.3 and abs(v.co.x) < .17 * H and .42 * H < v.co.z < 1.02 * H]
        for i in range(nx):
            x = (-.135 + .27 * i / (nx - 1)) * H
            bas = .5 + .17 * i / (nx - 1) + .02 * frange(Vector((x, 0, 0)), 14)  # le bas, déchiré en biais
            for j in reversed(range(nz)):  # de la taille vers le bas : la toile pend, elle ne revient jamais en arrière
                z = (bas + (.975 - bas) * j / (nz - 1)) * H
                pres = sorted(face_, key=lambda vd: (vd[1].x - x) ** 2 + (vd[1].z - z) ** 2)[:4]
                y = min(d.y for _, d in pres) - .006 * H
                n = grille[i, j] = bm.verts.new((x, min(y, grille[i, j + 1].co.y) if j < nz - 1 else y, z))
                suit(n, pres)  # le ventre, puis les deux cuisses
        for _ in range(2):  # pas de marche d'une colonne à l'autre
            for (i, j), n in grille.items():
                n.co.y = min(n.co.y, sum(grille[k, j].co.y for k in (max(i - 1, 0), i, min(i + 1, nx - 1))) / 3)
        teindre([bm.faces.new((grille[i, j], grille[i + 1, j], grille[i + 1, j + 1], grille[i, j + 1])) for i in range(nx - 1) for j in range(nz - 1)], "tablier")
        for n in grille.values():
            n.co.y -= .004 * H * math.sin(n.co.x / H * 60 + 2 * frange(n.co, 3)) * (1 - n.co.z / H)  # quelques plis, plus marqués vers le bas
    # --- le lien : un ruban qui fait le tour de la taille, posé sur ce qu'il serre
    taille_ = [(v, dehors[v]) for v in peau if abs(v.co.z / H - .972) < .03 and part(v, "ventre", "bassin", "poitrine") > .5]
    tour = []
    for i in range(40):
        a = TAU * i / 40
        sens_ = Vector((math.sin(a), -math.cos(a), 0))
        pres = sorted(taille_, key=lambda vd: -(vd[1] - dos).normalized().dot(sens_))[:3]
        r = max((d - dos).dot(sens_) for _, d in pres) + .005 * H
        r = max(r, (-grille[min(nx - 1, max(0, round((r * sens_.x / H + .135) / .27 * (nx - 1)))), nz - 1].co.y + dos.y) / max(.2, -sens_.y) + .003 * H) if grille and sens_.y < -.75 else r
        paire = [bm.verts.new((dos.x + r * sens_.x, dos.y + r * sens_.y, (.972 + dz) * H)) for dz in (-.008, .008)]
        for n in paire:
            suit(n, pres)
        tour.append(paire)
    teindre([bm.faces.new((tour[i][0], tour[i - 1][0], tour[i - 1][1], tour[i][1])) for i in range(40)], "ceinture")

    def nouer(noeud, sens_, long_, chute, pans, pres):  # le chiffon orange noué par les siens : un nœud, et ses deux pans qui partent vers « chute »
        neufs = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=.027 * H, matrix=Matrix.Translation(noeud) @ Matrix.Diagonal((1, .75, .8, 1)))["verts"]
        for pan, biais in pans:
            rangs = []
            for j in range(8):
                t = j / 7
                milieu = noeud + (long_ * biais * t * pan + sens_ * (.006 + .01 * math.sin(t * 4 + pan * 30)) + chute * t * pan) * H
                rangs.append([bm.verts.new(milieu + long_ * k * (.034 - .008 * t + .005 * frange(milieu, 30)) * H) for k in (-1, 1)])
                neufs += rangs[-1]
            teindre([bm.faces.new((rangs[j][0], rangs[j][1], rangs[j + 1][1], rangs[j + 1][0])) for j in range(7)], "chiffon")
        for n in neufs:
            suit(n, pres)
        teindre({f for n in neufs for f in n.link_faces}, "chiffon")

    def lame(points, normale, large, nom, pres):  # une lame de bambou fendu : un ruban raide qui passe par ces points
        rangs = []
        for i, p in enumerate(points):
            long_ = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            cote__ = long_.cross(normale(p)).normalized() * large * H
            rangs.append([bm.verts.new(p + cote__ * k_) for k_ in (-1, 1)])
            for n in rangs[-1]:
                suit(n, pres)
        teindre([bm.faces.new((a[0], a[1], b[1], b[0])) for a, b in zip(rangs, rangs[1:])], nom)

    if c["liens"]:
        def au_dos(x, z, ecart):  # un point posé sur ses reins
            y = max((d.y for _, d in taille_ if abs(d.x - x) < .04 * H), default=dos.y + .1 * H)
            return Vector((x, y + ecart * H, z))

        reins = sorted(taille_, key=lambda vd: -vd[1].y)[:4]
        dehors_ = lambda p: Vector((.35 * p.x / H, 1, 0))
        for k in range(3 if c["loin"] else 4):  # un rouleau de lames, accroché à droite
            nb = 12 if c["loin"] else 22
            r_ = .082 - .009 * k
            lame([au_dos(-.075 * H + r_ * H * math.cos(TAU * i / nb), (.965 + .008 * k + r_ * math.sin(TAU * i / nb)) * H, .012 + .006 * k + .006 * math.sin(TAU * i / nb + k)) for i in range(nb + 1)], dehors_, .0065, "tablier", reins)
        for k in range(4 if c["loin"] else 7):  # et une poignée passée dans la corde, en éventail
            a = math.radians(-58 + 15 * k * (7 / 4 if c["loin"] else 1))
            nb = 4 if c["loin"] else 8
            lame([au_dos((.05 + .012 * k) * H + math.sin(a) * t * H, (.972 + math.cos(a) * t) * H, .013 + .004 * k + .9 * t * t) for t in ((-.1 + .29 * i / (nb - 1)) for i in range(nb))], dehors_, .006, "tablier", reins)

    if c["chiffon"] == "reins":  # noué derrière, sur la corde : à quatre pattes, c'est ce qu'on voit de lui d'en haut et d'en bas
        noeud = max((n for paire in tour for n in paire), key=lambda n: n.co.y).co + Vector((.005 * H, .016 * H, 0))
        nouer(noeud, Vector((0, .75, .3)).normalized(), Vector((1, 0, 0)), Vector((0, .24, -.97)), ((.27, -.3), (.2, .45)), sorted(taille_, key=lambda vd: (vd[1] - noeud).length)[:3])
    if c["chiffon"] == "hanche":  # sur le lien, à la hanche gauche
        a = TAU * 5.5 / 40
        sens_ = Vector((math.sin(a), -math.cos(a), 0))
        noeud = (tour[5][0].co + tour[6][1].co) / 2 + sens_ * .012 * H
        nouer(noeud, sens_, Vector((math.cos(a), math.sin(a), 0)), Vector((0, 0, -1)), ((.19, -.22), (.13, .3)), sorted(taille_, key=lambda vd: (vd[1] - noeud).length)[:3])

    def ruban(centre, axe, proches, large, epais, nom, tours=24, marge=.004):  # une bande de tissu autour d'un membre ou du buste, à plat sur ce qu'elle serre
        u = axe.orthogonal().normalized()
        w = axe.cross(u)
        rangs = []
        for i in range(tours):
            sens_ = u * math.cos(TAU * i / tours) + w * math.sin(TAU * i / tours)
            pres = sorted(proches, key=lambda vd: -(vd[1] - centre).normalized().dot(sens_))[:3]
            r = max((d - centre).dot(sens_) for _, d in pres) + marge * H
            rangs.append([bm.verts.new(centre + sens_ * (r + e * H) + axe * dz * H) for dz, e in ((-large, 0), (0, epais), (large, 0))])
            for n in rangs[-1]:
                suit(n, pres)
        teindre([bm.faces.new((rangs[i][k], rangs[i - 1][k], rangs[i - 1][k + 1], rangs[i][k + 1])) for i in range(tours) for k in (0, 1)], nom)
        return [n for rang in rangs for n in rang]

    if c["chiffon"] == "bras":  # au-dessus du coude droit : il vole quand il lance
        axe = (coude["_d"] - arm.bones["bras_d"].head_local).normalized()
        centre = arm.bones["bras_d"].head_local.lerp(coude["_d"], .55)
        rond = [(v, dehors[v]) for v in peau if part(v, "bras") > .5 and v.co.x < 0 and abs((dehors[v] - centre).dot(axe)) < .03 * H]
        noeud = min(ruban(centre, axe, rond, .019, .008, "chiffon", 16), key=lambda n: n.co.x - .5 * abs(n.co.y - centre.y)).co + Vector((-.008 * H, 0, 0))
        nouer(noeud, Vector((-1, 0, 0)), Vector((0, 1, 0)), Vector((-.2, 0, -.98)), ((.2, -.3), (.14, .42)), sorted(rond, key=lambda vd: (vd[1] - noeud).length)[:3])
    if c["filet"]:
        from lanceur import tresser
        tresser(bm, arm, H, c["loin"], [(v, dehors[v]) for v in peau if part(v, "ventre", "poitrine", "epaule", "bassin", "cou") > .5], lambda n, w: n[dv].__setitem__(noms.index(w[0]), w[1]), teindre)
    if c["robe"]:
        draper(bm, arm, H, c["loin"], [(v, dehors[v], W[v]) for v in peau], lambda n, w: n[dv].__setitem__(noms.index(w[0]), w[1]), suit, teindre, frange)
    if c["algues"]:
        from lagune import noyer
        noyer(bm, H, c["loin"], [(v, dehors[v], N[v], W[v]) for v in peau], suit, teindre, noise.noise)
    if c["chapeau"]:
        from lagune import coiffer
        coiffer(bm, H, c["loin"], [dehors[v] for v in peau if part(v, "tete") > .6], lambda n, w: n[dv].__setitem__(noms.index(w[0]), w[1]), teindre)
    if c["plomb"]:
        from plomb import cuirasser
        cuirasser(bm, arm, H, c["loin"], [(dehors[v], W[v]) for v in peau], lambda n, os_: n[dv].__setitem__(noms.index(os_), 1.0), teindre, frange)
    if c["chiffon"] == "cou":  # autour du col, noué sur la nuque : ses pans volent derrière elle quand elle court
        axe = (arm.bones["tete"].head_local - arm.bones["cou"].head_local).normalized()
        centre = arm.bones["cou"].head_local + Vector((0, -.03 * H, .004 * H))
        col = [(v, dehors[v]) for v in peau if part(v, "cou", "tete", "poitrine") > .5 and abs((dehors[v] - centre).dot(axe)) < .016 * H and (dehors[v] - centre).length < .075 * H]
        noeud = max(ruban(centre, axe, col, .017, .012, "chiffon"), key=lambda n: n.co.y).co + Vector((0, .008 * H, 0))
        nouer(noeud, Vector((0, .5, .86)), Vector((1, 0, 0)), Vector((0, .84, -.54)), ((.25, -.3), (.19, .42)), sorted(col, key=lambda vd: (vd[1] - noeud).length)[:3])
    if c["bandes"]:  # les chevilles bandées
        for g in ("_g", "_d"):
            piece("ceinture", lambda v: cote(v) == g and part(v, "jambe", "pied") > .5 and .07 < v.co.z / H + .012 * frange(v.co, 20) < .185, lambda v: N[v] * .005 * H, 1, .004)
    if c["sac"]:  # la sacoche de la coursière, sur la hanche droite, et sa bandoulière sur l'épaule gauche
        buste_ = [(v, dehors[v]) for v in peau if part(v, "ventre", "poitrine", "bassin", "epaule") > .6 and part(v, "cou") < .2]
        haut_, bas_ = arm.bones["bras_g"].head_local.copy(), Vector((-.15 * H, dos.y, .93 * H))
        haut_.x *= .62
        axe = (haut_ - bas_).cross(Vector((0, 1, 0))).normalized()
        centre = (haut_ + bas_) / 2
        centre.y = dos.y
        ruban(centre, axe, [vd for vd in buste_ if abs((vd[1] - centre).dot(axe)) < .035 * H], .013, .002, "tablier", 32)
        flanc = [vd for vd in buste_ if vd[1].x < 0 and abs(vd[1].z - .9 * H) < .05 * H]
        ou = Vector((min(d.x for _, d in flanc) - .02 * H, dos.y + .035 * H, .87 * H))
        cube = bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(ou) @ Euler((0, math.radians(8), math.radians(-14))).to_matrix().to_4x4() @ Matrix.Diagonal((.045 * H, .17 * H, .13 * H, 1)))["verts"]
        bords = list({e for v in cube for e in v.link_edges})
        faces_ = bmesh.ops.bevel(bm, geom=bords + cube, offset=.018 * H, segments=2, affect="EDGES", profile=.6)["faces"]
        neufs = {v for f in faces_ for v in f.verts}
        pres = sorted(flanc, key=lambda vd: (vd[1] - ou).length)[:4]
        for n in neufs:
            n.co += Vector((frange(n.co, 14), frange(n.co + Vector((5, 0, 0)), 14), 0)) * .006 * H  # molle, à moitié vide
            suit(n, pres)
        teindre({f for n in neufs for f in n.link_faces}, "tablier")

    # --- les cheveux : une calotte taillée dans le crâne, au bord mangé ; longs, un chignon défait et des mèches qui pendent
    if c["coiffe"]:
        oeil = sum(yeux.values(), Vector()) / 2
        crane = [v for v in peau if part(v, "tete") > .6 and v.co.z > oeil.z]
        av, ar = min(v.co.y for v in crane), max(v.co.y for v in crane)

        def lisiere(p):  # la hauteur où ils commencent, au-dessus des yeux : haut sur le front, au-dessus de l'oreille, bas sur la nuque
            f = (p.y - av) / (ar - av)
            return oeil.z + float(np.interp(f, (0, .3, .55, .75, 1), (.062, .05, .012, -.03, -.055))) * H

        def couvre_cheveux(v):
            haut_ = v.co.z - lisiere(v.co) - .012 * H * frange(v.co, 16)
            nu_ = c["coiffe"] == "couronne" and v.co.z > oeil.z + (.052 + .012 * frange(v.co, 12)) * H
            nu_ = nu_ or c["coiffe"] == "queue" and v.co.x > .03 * H and v.co.z < oeil.z + (.07 + .02 * frange(v.co, 12)) * H  # tombés par plaques au-dessus de l'oreille gauche
            return part(v, "tete", "cou") > .9 and part(v, "machoire") < .05 and haut_ > 0 and not nu_

        _, meches = piece("cheveux", couvre_cheveux, lambda v: N[v] * (.003 + .009 * marche_douce(0, .03 * H, v.co.z - lisiere(v.co)) + .003 * frange(v.co, 30)) * H, 2, .002)
        if c["coiffe"] == "queue":  # nouée haut derrière la tête : des mèches raides qui partent en arrière
            nuque = Vector((0, ar - .006 * H, oeil.z + .045 * H))
            nb, rangs_ = (6, 3) if c["loin"] else (14, 5)
            for i in range(nb):
                a = TAU * i / nb
                vers = Vector((.42 * math.cos(a), 1, -.35 + .42 * math.sin(a) + .2 * frange(Vector((i, 0, 0)), 5))).normalized()
                long_, cote__, avant_ = (.1 + .05 * abs(noise.noise(Vector((i * 1.7, 9, 0))))) * H, Vector((-math.sin(a), 0, math.cos(a))), []
                for j in range(rangs_):
                    t = j / (rangs_ - 1)
                    m = nuque + Vector((math.cos(a), 0, math.sin(a))) * .011 * H + vers * long_ * t + Vector((0, 0, -.045 * t * t * H))
                    paire = [bm.verts.new(m + cote__ * k_ * (.013 if c["loin"] else .009) * H * (1 - .7 * t * t)) for k_ in (-1, 1)]
                    for n in paire:
                        n[dv][noms.index("tete")] = 1.0
                    if avant_:
                        teindre([bm.faces.new((avant_[0], avant_[1], paire[1], paire[0]))], "cheveux")
                    avant_ = paire
        if c["coiffe"] == "longue":
            nuque = Vector((0, ar - .002 * H, oeil.z + .035 * H))
            noeud = bmesh.ops.create_uvsphere(bm, u_segments=8 if c["loin"] else 14, v_segments=6 if c["loin"] else 10, radius=.043 * H, matrix=Matrix.Translation(nuque) @ Matrix.Diagonal((1.1, .85, .95, 1)))["verts"]
            for n in noeud:
                n.co += (n.co - nuque) * .22 * frange(n.co, 26)
                n[dv][noms.index("tete")] = 1.0
            nb, rangs_ = (11, 4) if c["loin"] else (22, 7)
            for i in range(nb):  # des mèches, des tempes à la nuque ; de longueurs inégales, elles s'écartent du crâne en tombant
                a = math.radians(-125 + 250 * i / (nb - 1))
                vers = Vector((math.sin(a), math.cos(a), 0))
                pied_ = max((n.co for n in meches if n.co.z < oeil.z + .05 * H), key=lambda q: (Vector((q.x, q.y - (av + ar) / 2, 0)).normalized().dot(vers), -q.z))
                long_, large_ = (.1 + .1 * abs(noise.noise(Vector((i * 1.7, 3, 0)))) + .05 * (i % 3 == 0)) * H, (.016 if c["loin"] else .0095) * H
                cote__, avant_ = Vector((vers.y, -vers.x, 0)), []
                for j in range(rangs_):
                    t = j / (rangs_ - 1)
                    m = pied_ + vers * (-.004 + .016 * math.sin(t * 2.2) + .006 * math.sin(i * 2.1 + t * 7)) * H + Vector((0, 0, (.02 - t * (long_ / H + .02)) * H))
                    paire = [bm.verts.new(m + cote__ * k_ * large_ * (1 - .75 * t * t)) for k_ in (-1, 1)]
                    for n in paire:
                        n[dv][noms.index("tete")], n[dv][noms.index("cou")] = 1 - .4 * t, .4 * t
                    if avant_:
                        teindre([bm.faces.new((avant_[0], avant_[1], paire[1], paire[0]))], "cheveux")
                    avant_ = paire
            teindre({f for v in noeud for f in v.link_faces}, "cheveux")

    # --- les yeux : deux billes laiteuses, tenues par la tête
    for o in yeux.values():
        bille = bmesh.ops.create_uvsphere(bm, u_segments=6 if c["loin"] else 10, v_segments=4 if c["loin"] else 6, radius=.0122 * H, matrix=Matrix.Translation(o))["verts"]
        for v in bille:
            v[dv][noms.index("tete")] = 1.0
        teindre({f for v in bille for f in v.link_faces}, "oeil")

    for os_, pts, faces in () if c["loin"] else dents:
        neufs = [bm.verts.new(p + Vector((0, 0, (-.009 if os_ == "tete" else .007) * H))) for p in pts]  # déchaussées : elles dépassent des lèvres quand la bouche s'ouvre
        for v in neufs:
            v[dv][noms.index(os_)] = 1.0
        teindre([bm.faces.new([neufs[i] for i in f]) for f in faces], "dents")

    # --- la peau cachée s'en va : on garde quatre rangs sous les bords, pour qu'aucun trou ne se voie
    caches = sous_pantalon | sous_chemise
    bord = {v for v in caches if any(e.other_vert(v) not in caches for e in v.link_edges)}
    for _ in range(3):
        bord |= {e.other_vert(v) for v in bord for e in v.link_edges}
    profond = caches - bord
    bmesh.ops.delete(bm, geom=[f for f in faces_peau if all(v in profond for v in f.verts)], context="FACES")
    bm.normal_update()
    bm.to_mesh(corps.data)
    bm.free()


def attacher(corps, poids):  # les attaches d'un sommet : ses quatre os les plus forts, de somme 1
    for n_ in sorted({n_ for w in poids for n_ in w}):
        corps.vertex_groups.new(name=n_)
    for i, w in enumerate(poids):
        gros = sorted(w.items(), key=lambda kv: -kv[1])[:4]
        somme = sum(v for _, v in gros)
        for n_, v in gros:
            corps.vertex_groups[n_].add([i], v / somme, "REPLACE")


def matiere(corps, image):  # une seule matière, mate, qui lit l'image
    mat = bpy.data.materials.new("goule")
    mat.use_backface_culling = False
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value, bsdf.inputs["Metallic"].default_value = 1.0, 0.0
    corps.data.materials.append(mat)


def tubes(nom, c):
    """Le corps du premier lot, en tubes : le maillage, sa texture peinte, son squelette. Rend (corps, squelette, atlas)."""
    scene, vl = bpy.context.scene, bpy.context.view_layer
    K, OS = modeler(c)

    # ------------------------------------------------------------------ l'atlas : une case par pièce, rangées par étagères
    ordre = sorted(range(len(K.pieces)), key=lambda i: -K.pieces[i]["px"][1])
    x = y = rang_h = 0
    pas = 2 * MARGE + 2
    for i in ordre:
        w, hh = K.pieces[i]["px"]
        if x + w + pas > ATLAS:
            x, y, rang_h = 0, y + rang_h + pas, 0
        K.pieces[i]["case"] = (x + MARGE + 1, y + MARGE + 1)
        x, rang_h = x + w + pas, max(rang_h, hh)
    assert y + rang_h + pas <= ATLAS, ("atlas trop petit", y + rang_h)
    atlas = np.zeros((ATLAS, ATLAS, 4), np.float32)
    atlas[..., :3], atlas[..., 3] = hexa(c["peau"]), 1
    for pc in K.pieces:
        (x0, y0), (w, hh) = pc["case"], pc["px"]
        U, V = np.meshgrid((np.arange(-MARGE, w + MARGE) + .5) / w, (np.arange(-MARGE, hh + MARGE) + .5) / hh)
        atlas[y0 - MARGE:y0 + hh + MARGE, x0 - MARGE:x0 + w + MARGE, :3] = np.clip(PEINTRES[pc["matiere"]](U, V, c), 0, 1)
    image = bpy.data.images.new("goule-" + nom, ATLAS, ATLAS)
    image.pixels.foreach_set(atlas.ravel())  # image sRGB : valeurs d'écran, telles quelles
    image.pack()

    # ------------------------------------------------------------------ le maillage
    mesh = bpy.data.meshes.new("corps")
    mesh.from_pydata([tuple(p) for p in K.pts], [], [[i for i, _ in f] for f, _ in K.faces])
    mesh.update()
    uv = mesh.uv_layers.new(name="UVMap")
    boucle = 0
    for f, pid in K.faces:
        (x0, y0), (w, hh) = K.pieces[pid]["case"], K.pieces[pid]["px"]
        for _, (u, v) in f:
            uv.data[boucle].uv = ((x0 + u * w) / ATLAS, (y0 + v * hh) / ATLAS)
            boucle += 1
    assert boucle == len(mesh.loops)
    attr = mesh.color_attributes.new("Ombre", "BYTE_COLOR", "CORNER")
    for b in mesh.loops:
        o = K.ombre[b.vertex_index]
        attr.data[b.index].color = (o, o, o, 1)
    for p in mesh.polygons:
        p.use_smooth = True
    corps = bpy.data.objects.new("corps", mesh)
    scene.collection.objects.link(corps)
    matiere(corps, image)

    # ------------------------------------------------------------------ squelette et attaches
    arm = bpy.data.armatures.new("squelette")
    ao = bpy.data.objects.new("squelette", arm)
    scene.collection.objects.link(ao)
    vl.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    for n_, tete, queue, parent in OS:
        b = arm.edit_bones.new(n_)
        b.head, b.tail = tete, queue
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    attacher(corps, K.poids)
    corps.parent = ao
    corps.modifiers.new("squelette", "ARMATURE").object = ao
    return corps, ao, atlas, None


# Nos os, et ceux du squelette de Mesh2Motion qui les mènent : l'os, puis celui qui dit où il pointe (None : son tour seul compte).
OS_LUS = dict(bassin=("pelvis", None), ventre=("spine_02", None), poitrine=("spine_03", None), cou=("neck_01", None), tete=("head", None),
              **{n_ + "_" + g: (a + "_" + l, b and b + "_" + l) for g, l in (("g", "l"), ("d", "r")) for n_, a, b in (
                  ("epaule", "clavicle", "upperarm"), ("bras", "upperarm", "lowerarm"), ("avantbras", "lowerarm", "hand"), ("main", "hand", "middle_01"),
                  ("cuisse", "thigh", "calf"), ("jambe", "calf", "foot"), ("pied", "foot", None))})


def lire_mouvement(fichier, arm):
    """Un mouvement libre de Mesh2Motion (CC0, docs/ASSETS.md), reporté sur notre squelette : rend (pose à l'instant t, durée en s).
    Chaque os tourne dans le monde comme celui qui le mène, après avoir été couché dans la même direction que lui au repos."""
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RACINE, "outils", "blender", "mouvements", fichier + ".glb"))
    neufs = [o for o in bpy.data.objects if o not in avant]
    lu = next(o for o in neufs if o.type == "ARMATURE")
    act = lu.animation_data.action
    M, B = lu.matrix_world, lu.data.bones
    lieu = {b.name: M @ b.head_local for b in B}
    droit = {b.name: (M @ b.matrix_local).to_quaternion() for b in B}
    couche = {}
    for n_, (a, b) in OS_LUS.items():
        nous = arm.bones[n_].tail_local - arm.bones[n_].head_local
        couche[n_] = nous.rotation_difference(lieu[b] - lieu[a]) if b else Quaternion()
    echelle = (arm.bones["cuisse_g"].length + arm.bones["jambe_g"].length) / ((lieu["thigh_l"] - lieu["calf_l"]).length + (lieu["calf_l"] - lieu["foot_l"]).length)
    debut, fin = act.frame_range
    scene, images = bpy.context.scene, []
    for i in range(round((fin - debut) * 4) + 1):  # quatre relevés par image, pour ralentir ou presser sans à-coup
        scene.frame_set(int(debut + i / 4), subframe=(debut + i / 4) % 1)
        monde = {n_: (M @ lu.pose.bones[a].matrix).to_quaternion() @ droit[a].conjugated() @ couche[n_] for n_, (a, _) in OS_LUS.items()}
        images.append((monde, (M @ lu.pose.bones["pelvis"].head - lieu["pelvis"]) * echelle))
    for o in neufs:
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.actions.remove(act)
    parents = {n_: arm.bones[n_].parent.name if arm.bones[n_].parent else None for n_ in OS_LUS}

    def pose(t):
        k = min(max(t * IPS * 4, 0), len(images) - 1)
        i, j = int(k), min(int(k) + 1, len(images) - 1)
        q = {n_: images[i][0][n_].slerp(images[j][0][n_], k - i) for n_ in OS_LUS}
        d = images[i][1].lerp(images[j][1], k - i)
        rendu = {n_: tuple(math.degrees(a) for a in ((q[parents[n_]].conjugated() @ q[n_]) if parents[n_] else q[n_]).to_euler("XYZ")) for n_ in OS_LUS}
        return {**rendu, "deplace": tuple(d)}

    return pose, (fin - debut) / IPS


def fabriquer(nom, c):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene, vl = bpy.context.scene, bpy.context.view_layer
    scene.render.fps = IPS
    corps, ao, atlas, nu = chien.batir(nom, c, PIECES, alleger, attacher, SORTIE) if c["bete"] else generer(nom, c) if c["genere"] else tubes(nom, c)
    arm = ao.data
    OS = [b.name for b in arm.bones]
    PTS = [v.co.copy() for v in corps.data.vertices]  # au repos
    POIDS = [{corps.vertex_groups[g.group].name: g.weight for g in v.groups} for v in corps.data.vertices]
    PB = ao.pose.bones
    for pb in PB:
        pb.rotation_mode = "QUATERNION"
    REPOS = {b.name: b.matrix_local.to_quaternion() for b in arm.bones}
    ad = ao.animation_data_create()

    def developper(pose):  # « bras » vaut pour les deux côtés, le droit en miroir ; « bras_g » ne vaut que pour lui
        tout = {}
        for cle, val in pose.items():
            if cle in COTES:
                tout.setdefault(cle + "_g", tuple(val))
                tout.setdefault(cle + "_d", (val[0], -val[1], -val[2]))
        tout.update({k: v if k in ("vol", "libre") else tuple(v) for k, v in pose.items() if k not in COTES})
        return tout

    def poser(pose):
        pose = developper(pose)
        for pb in PB:
            r = pose.get(pb.name, (0, 0, 0))
            q0 = REPOS[pb.name]
            pb.rotation_quaternion = q0.conjugated() @ Euler([math.radians(v) for v in r[:3]], "XYZ").to_quaternion() @ q0
            pb.location = (0, 0, 0)
        dep = pose.get("deplace", (0, 0, 0))
        PB["bassin"].location = REPOS["bassin"].conjugated() @ Vector(dep)
        vl.update()

    def sommets_poses():
        ev = corps.evaluated_get(bpy.context.evaluated_depsgraph_get())
        co = np.empty(len(ev.data.vertices) * 3, np.float32)
        ev.data.vertices.foreach_get("co", co)
        return co.reshape(-1, 3)

    def melange(a, b, k):
        a, b = developper(a), developper(b)
        return {n_: tuple(a.get(n_, (0, 0, 0))[i] * (1 - k) + b.get(n_, (0, 0, 0))[i] * k for i in range(3)) for n_ in set(a) | set(b)}

    def ajoute(a, b):
        a, b = developper(a), developper(b)
        return {n_: tuple(a.get(n_, (0, 0, 0))[i] + b.get(n_, (0, 0, 0))[i] for i in range(3)) for n_ in set(a) | set(b)}

    pieds = {g: [i for i, w in enumerate(POIDS) if w.get("pied" + g, 0) > .9] for g in ("_g", "_d")}
    porteurs = ~c["leste"] if c["genere"] else slice(None)
    tete_ = [i for i, w in enumerate(POIDS) if w.get("tete", 0) > .9]
    hauts = {}  # la hauteur du sommet de la tête dans chaque mouvement, au plus bas et au plus haut (m)
    appuis, reportees = {}, {}  # reportees : vitesse, et part du cycle où le pied droit se pose, des marches venues d'un fichier

    def clip(n_, images, f_pose, boucle_=False):  # une clé par image et par os ; le point le plus bas du corps est posé au sol à chaque image
        act = bpy.data.actions.new(n_)
        act.use_fake_user = True
        ad.action = act
        avant, trace, sommets = {}, [], []
        for f in range(images + 1):
            pose = developper(f_pose((f % images) if boucle_ else f))
            libre = pose.pop("libre", False)  # ses mains et ses pieds sont déjà où il faut, au sol ou au mur
            poser(pose)
            pts = sommets_poses()
            z = 0 if libre else float(pts[porteurs, 2].min())
            dep, vol = pose.get("deplace", (0, 0, 0)), pose.pop("vol", 0)  # vol : de combien les deux pieds quittent le sol, dans une course
            pose["deplace"] = (dep[0], dep[1], dep[2] - z + vol)
            poser(pose)
            pts = sommets_poses()
            trace.append({g: (float(pts[pieds[g], 2].min()), float(pts[pieds[g], 1].mean())) for g in pieds})
            sommets.append(float(pts[tete_, 2].max()))
            for pb in PB:
                q = pb.rotation_quaternion.copy()
                if pb.name in avant and q.dot(avant[pb.name]) < 0:
                    q.negate(); pb.rotation_quaternion = q
                avant[pb.name] = q
                pb.keyframe_insert("rotation_quaternion", frame=f)
            PB["bassin"].keyframe_insert("location", frame=f)
        appuis[n_] = trace
        hauts[n_] = [round(h(sommets), 2) for h in (min, max)]
        return act

    def allures(n_, f_pose, images):
        """Pour une marche reportée : le pied qui porte recule au rythme du sol, sinon il glisserait. Rend (pose corrigée, vitesse en m/s, part du
        cycle où le pied droit se pose) ; le gauche se pose à l'image 0. Le corps avance ou retarde un peu pour que ce soit exact."""
        lieux, bas = [], []
        for f in range(images):
            poser(f_pose(f))
            pts = sommets_poses()
            lieux.append({g: (float(pts[pieds[g], 2].min()), float(pts[pieds[g], 1].mean()), float(pts[pieds[g], 0].mean())) for g in pieds})
            bas.append(min(z for z, _, _ in lieux[-1].values()))
        vol = [max(0.0, z - min(bas) - .03) for z in bas]
        if max(vol) < .05:  # un balancement du bassin, pas un envol : un pied reste au sol
            vol = [0.0] * images
        porte = [min(pieds, key=lambda g: lieux[f][g][0] + lieux[(f + 1) % images][g][0]) for f in range(images)]
        recul = [lieux[(f + 1) % images][porte[f]][1] - lieux[f][porte[f]][1] for f in range(images)]
        appui = [max(vol[f], vol[(f + 1) % images]) < .01 for f in range(images)]
        pas_ = sum(d for d, a in zip(recul, appui) if a) / sum(appui)

        def suivre(ecarts_):  # de combien déplacer le corps à chaque image, autour de sa place
            place = [0.0]
            for e in ecarts_:
                place.append(place[-1] + e)
            milieu = (max(place) + min(place)) / 2
            return [p - milieu for p in place]

        avance = suivre([pas_ - d if a else 0.0 for d, a in zip(recul, appui)])
        # de côté, le pied qui porte ne bouge pas ; ce qui en resterait au bout du cycle se partage entre toutes les images
        cote = [lieux[f][porte[f]][2] - lieux[(f + 1) % images][porte[f]][2] if appui[f] else 0.0 for f in range(images)]
        cote = suivre([d - sum(cote) / images for d in cote])
        debut = {g: next((f for f in range(images) if porte[f] == g and porte[f - 1] != g), 0) for g in pieds}

        def corrigee(f):
            i = (f + debut["_g"]) % images
            pose = f_pose(i)
            x, y, z = pose["deplace"]
            return {**pose, "deplace": (x + cote[i], y + avance[i], 0), "vol": vol[i]}

        print(f"  {n_} : le corps avance ou retarde de {round(max(avance), 3)} m au plus, penche de {round(max(cote), 3)} m, s'envole de {round(max(vol), 3)} m")
        return corrigee, pas_ * IPS, ((debut["_d"] - debut["_g"]) % images) / images

    def patine(n_):  # le plus grand écart, sur une image, entre le recul du pied qui porte et celui du sol ; en part du recul du sol
        trace, pire = appuis[n_], 0.0
        n = len(trace) - 1
        _, _, part, v = (0, 0, 0, reportees[n_][0]) if n_ in reportees else foulee(n_)
        for f in range(n):
            if n_ in reportees:  # le pied le plus bas, s'il touche le sol au début et à la fin de l'image
                g = min(pieds, key=lambda k: trace[f][k][0] + trace[f + 1][k][0])
                g = g if max(trace[f][g][0], trace[f + 1][g][0]) < .01 else None
            else:
                g = "_g" if (f + 1) / n <= part else "_d" if f / n >= part else None
            if g:
                pire = max(pire, abs(trace[f + 1][g][1] - trace[f][g][1] - v / IPS) / (v / IPS))
        return pire

    # ------------------------------------------------------------------ les mouvements
    v = c["voute"]
    # la tenue de la goule : dos rond, tête pendue de travers, épaule gauche tombée, bras lourds un peu en avant, genoux fléchis
    TENUE = dict(bassin=(4, 0, 0), ventre=(v * .5, 2, 0), poitrine=(v, 2, 0), cou=(v * 1.3, 0, 0), tete=(-v * .9, 9, -6), machoire=(7, 0, 0),
                 epaule_g=(0, -7, 0), epaule_d=(0, -2, 0), bras=(-10, 8, 0), avantbras=(-16, 0, 0), main=(-8, 0, 0),
                 cuisse=(-9, 0, 0), jambe=(16, 0, 0), pied=(-7, 0, 0))

    TENUE = {**TENUE, **c["tenue"]}
    DUR = {k: n for k, n in {**DUREES, "marche": c["allure"]["marche"][0], "course": c["allure"]["course"][0]}.items() if k not in {**DUREES_AU_MUR, **DUREES_AU_FILET} and (k != "casse" or c["casse"])}
    if c["mouvements"]:
        DUR = {k: c["allure"][k][0] if genre(k) in ("marche", "course") else DUREES[genre(k)] for k in c["mouvements"]}

    def attente(f):  # 3 s : elle respire, oscille d'un pied sur l'autre, et sa tête a un sursaut
        a = TAU * f / 90
        s, s2 = math.sin(a), math.sin(2 * a)
        sursaut = math.exp(-((f - 58) / 2.5) ** 2) - .6 * math.exp(-((f - 64) / 3) ** 2)
        return ajoute(TENUE, dict(bassin=(0, 1.5 * s, 1.5 * s), ventre=(1.2 * s2, -1 * s, 0), poitrine=(1.5 * s2, -1 * s, -1.5 * s),
                                  cou=(-1 * s2, 0, 3 * math.sin(a + 1)), tete=(2 * math.sin(a + .7), 3 * s + 9 * sursaut, 4 * math.sin(a + 2) - 14 * sursaut),
                                  machoire=(3 + 3 * s2 + 6 * abs(sursaut), 0, 0), epaule=(0, -1.5 * s2, 0),
                                  bras_g=(2 * s, 0, 0), bras_d=(-2 * s, 0, 0), avantbras_g=(-3 * s2, 0, 0), avantbras_d=(-2 - 3 * math.sin(2 * a + 1), 0, 0),
                                  cuisse_g=(0, -1.5 * s, 0), cuisse_d=(0, -1.5 * s, 0), deplace=(.012 * s * c["taille"] / 1.66, 0, 0)))

    L1, L2 = arm.bones["cuisse_g"].length, arm.bones["jambe_g"].length
    PIED = c["taille"] / 1.66 * c["pied"]
    # ce que ses jambes pliées lui ôtent de hauteur, quand elle se tient
    tasse = L1 + L2 - L1 * math.cos(math.radians(TENUE["cuisse"][0])) - L2 * math.cos(math.radians(TENUE["cuisse"][0] + TENUE["jambe"][0]))

    def foulee(n_):  # demi-pas de chaque jambe (m), part du cycle où la gauche porte, vitesse (m/s)
        images, pas_, boite = c["allure"][n_][0], c["allure"][n_][1], c["allure"][n_][5]
        xg = (L1 + L2) * math.sin(math.radians(pas_))
        xd = xg * (1 - .25 * boite)  # la jambe qui traîne fait un pas plus court, et porte moins longtemps : sinon un pied patinerait
        return xg, xd, xg / (xg + xd), 2 * (xg + xd) / (images / IPS)

    def plie(x, z):  # l'angle du genou qui met la cheville à x devant et z sous la hanche
        d = min(math.hypot(x, z), (L1 + L2) * .999)
        return math.acos(max(-1, min(1, (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2))))

    def leve(pointe):  # ce qu'un pied penché soulève la cheville : sur la pointe, ou sur le talon
        return PIED * (.16 * math.sin(math.radians(max(0, pointe))) + .05 * math.sin(math.radians(max(0, -pointe))))

    def jambe(porte, t, demi, elan, haut, genou):  # une jambe à la fraction t de son appui ou de son retour : (cuisse, genou, pied), la cuisse dans les axes de la goule
        if porte:  # le pied recule à la vitesse du sol, la hanche suit la hauteur voulue : le genou s'en déduit
            pointe = -12 * (1 - marche_douce(0, .15, t)) + 16 * marche_douce(.7, 1, t)  # elle pose le talon, puis pousse sur la pointe
            x, z = demi * (1 - 2 * t), haut - leve(pointe)
            g, versant = plie(x, z), math.atan2(x, z)
        else:  # il revient par l'avant, parti et arrivé à la vitesse du sol ; le genou plie pendant le retour. « haut » : la hauteur des hanches au posé
            pointe = 16 * (1 - marche_douce(0, .2, t)) - 12 * marche_douce(.75, 1, t)
            x = demi * (-4 * t ** 3 + 6 * t * t - 1) + elan * (2 * t ** 3 - 3 * t * t + t)
            g0, g1 = plie(demi, haut - leve(16)), plie(demi, haut - leve(-12))
            g = g0 + (g1 - g0) * t + math.radians(genou) * math.sin(math.pi * t) ** 2
            versant = math.asin(max(-.98, min(.98, x / math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * math.cos(g)))))
        a = -math.degrees(versant + math.atan2(L2 * math.sin(g), L1 + L2 * math.cos(g)))
        return a, math.degrees(g), -a - math.degrees(g) + pointe

    def pas_de(n_, f):
        images, _, genou, penche, bras_, boite, rebond = c["allure"][n_]
        xg, xd, part, _ = foulee(n_)
        ph = (f % images) / images
        gauche = ph < part  # la gauche porte, la droite revient
        t1 = ph / part if gauche else (ph - part) / (1 - part)  # où en est l'appui ; l'autre jambe revient pendant le même temps
        th = (t1 if gauche else 1 + t1) / 2  # le tour du haut du corps : 0 quand le talon gauche se pose, 0,5 pour le droit
        sn, co = math.sin(TAU * th), math.cos(TAU * th)
        dessus = (L1 + L2) * .995 - .6 * tasse
        pose_ = math.sqrt(dessus ** 2 - xg ** 2)  # la hauteur des hanches quand un talon se pose
        haut = pose_ + rebond * (dessus - pose_) * math.sin(math.pi * t1)
        dp, dr = (xg, xd) if gauche else (xd, xg)
        porte = jambe(True, t1, dp, 0, haut, 0)
        revient = jambe(False, t1, dr, -2 * dp, pose_, genou * (1 - .5 * boite if gauche else 1))  # parti à la vitesse du sol : deux demi-pas de l'autre par retour
        (cg, jg, pg), (cd, jd, pd) = (porte, revient) if gauche else (revient, porte)
        plonge = boite * 5 * max(0.0, math.sin(TAU * (th - .5)))  # le buste tombe quand la mauvaise jambe porte
        bassin = TENUE["bassin"][0] + penche * .3
        return ajoute(TENUE, dict(
            bassin=(penche * .3, 2.5 * sn, 5 * co), ventre=(penche * .3 + plonge * .4, -2 * sn - plonge * .5, -3 * co), poitrine=(penche * .4 + plonge * .6, -2 * sn, -6 * co),
            cou=(-penche * .35, 0, 3 * co), tete=(-penche * .45 + 2 * math.cos(2 * TAU * th), 3 * sn, 3 * co), machoire=(4 + 3 * math.cos(2 * TAU * th + 1), 0, 0),
            bras_g=(bras_ * co - penche * .4, 0, 0), bras_d=(-bras_ * .6 * co - penche * .8, 0, 0),
            avantbras_g=(-6 - bras_ * .4 * (1 - co), 0, 0), avantbras_d=(-14 - bras_ * .3 * (1 + co), 0, 0), main=(-6 * co, 0, 0),
            cuisse_g=(cg - bassin - TENUE["cuisse"][0], 0, 0), jambe_g=(jg - TENUE["jambe"][0], 0, 0), pied_g=(pg - TENUE["pied"][0], 0, 0),
            cuisse_d=(cd - bassin - TENUE["cuisse"][0], 0, 0), jambe_d=(jd - TENUE["jambe"][0], 0, 0), pied_d=(pd - TENUE["pied"][0], 0, 0)))

    # dressée : elle a vu. Le dos se redresse, la tête se lève d'un coup, les bras s'ouvrent, la mâchoire tombe
    DRESSEE = ajoute(TENUE, dict(bassin=(-4, 0, 0), ventre=(-v * .6, -2, 0), poitrine=(-v * 1.2, -2, 0), cou=(-v * 1.6, 0, 0), tete=(-6, -9, 6), machoire=(30, 0, 0),
                                 epaule=(0, 6, 0), bras=(14, -14, 0), avantbras=(-30, 0, 0), main=(-20, 0, 0), cuisse=(-4, -3, 0), jambe=(8, 0, 0), pied=(-4, 0, 0)))
    # armée : le bras droit levé haut au-dessus de la tête (on le voit de face), le gauche tendu vers sa proie, le buste en arrière
    ARMEE = ajoute(TENUE, dict(bassin=(-3, 0, -10), ventre=(-v * .6 - 4, 0, -8), poitrine=(-v - 6, 0, -12), cou=(-4, 0, 10), tete=(4, -9, 12), machoire=(26, 0, 0),
                               epaule_d=(0, 22, 0), bras_d=(-150, -16, 0), avantbras_d=(-35, 0, 0), main_d=(-20, 0, 0),
                               bras_g=(-62, -6, 0), avantbras_g=(-18, 0, 0), main_g=(20, 0, 0), cuisse_g=(-14, 0, 0), jambe_g=(8, 0, 0), cuisse_d=(8, 0, 0), jambe_d=(12, 0, 0)))
    # abattue : le bras a fauché devant elle, le buste a suivi et plonge
    ABATTUE = ajoute(TENUE, dict(bassin=(4, 0, 12), ventre=(7, 0, 10), poitrine=(10, 0, 18), cou=(-8, 0, -10), tete=(-10, -9, -8), machoire=(34, 0, 0),
                                 epaule_d=(0, -6, 0), bras_d=(-75, 34, 0), avantbras_d=(-22, 0, 0), main_d=(10, 0, 0),
                                 bras_g=(28, -12, 0), avantbras_g=(-20, 0, 0), cuisse_g=(-24, 0, 0), jambe_g=(26, 0, 0), cuisse_d=(12, 0, 0), jambe_d=(8, 0, 0)))
    # touchée : l'épaule droite part en arrière, la tête suit avec retard
    TOUCHEE = ajoute(TENUE, dict(bassin=(-6, 0, -8), ventre=(-8, 3, -8), poitrine=(-12, 4, -14), cou=(10, 0, 6), tete=(12, 0, 8), machoire=(24, 0, 0),
                                 bras=(16, -8, 0), avantbras=(-18, 0, 0), cuisse_d=(10, 0, 0), jambe_d=(8, 0, 0)))

    def alerte(f):  # 0,8 s : sursaut (5 images), puis elle se dresse et crie, et tient
        return melange(TENUE, DRESSEE, doux(f / 7) + .12 * math.sin(math.pi * min(f / 7, 1)) * (f < 7) + .03 * math.sin(f * 1.7) * (f >= 7))

    def signal(f):  # 0,4 s, la durée du signal dans le jeu : elle arme son coup, lisible de face comme de profil
        return melange(TENUE, ARMEE, doux(f / 9) + .04 * math.sin(f * 2.1) * (f >= 9))

    def frappe(f):  # 0,3 s : le coup part à l'image 0 et touche à l'image 3, puis elle se ramasse
        return melange(ARMEE, ABATTUE, doux(f / 3)) if f <= 3 else melange(ABATTUE, TENUE, doux((f - 3) / 6))

    def touche(f):  # 0,27 s : le coup reçu la secoue, elle revient
        return melange(TENUE, TOUCHEE, doux(f / 2)) if f <= 2 else melange(TOUCHEE, TENUE, doux((f - 2) / 6))

    def casse(f):  # 1 s, en boucle : elle arme lentement, abat son bras sur la barricade à l'image 16, se redresse
        return melange(TENUE, ARMEE, doux(f / 12)) if f <= 12 else melange(ARMEE, ABATTUE, doux((f - 12) / 4)) if f <= 16 else melange(ABATTUE, TENUE, doux((f - 16) / 14))

    poses = dict(attente=attente, marche=lambda f: pas_de("marche", f), course=lambda f: pas_de("course", f),
                 alerte=alerte, signal=signal, frappe=frappe, touche=touche, casse=casse)
    if c["mouvements"]:
        lus = {f_: lire_mouvement(f_, arm) for f_ in {m[0] for m in c["mouvements"].values()}}

        def tenir(pose, k):
            """Les mouvements d'origine la courbent trop : sa tête sortirait du volume que les tirs touchent. Redressée d'autant que k, et reculée."""
            x, y, z = pose["deplace"]
            return {**ajoute(pose, dict(ventre=(-10 * k, 0, 0), poitrine=(-8 * k, 0, 0))), "deplace": (x, y + .1 * c["taille"] / 1.66, z)}

        def reporter(n_):
            fichier, quand, gueule = c["mouvements"][n_]
            p_, duree = lus[fichier]
            if genre(n_) == "touche":  # la secousse du coup, prise dans sa propre tenue : reportée telle quelle, elle la remettrait debout d'un bloc
                calme, repos = p_(duree), reporter("attente")(0)
                return lambda f: {**repos, **{o: tuple(a + SECOUSSE * (b - z) for a, b, z in zip(repos[o], p_(float(np.interp(f, *quand)))[o], calme[o]))
                                             for o in ("ventre", "poitrine", "cou", "tete", "bras_g", "bras_d")},
                                  "machoire": (float(np.interp(f, quand[0], gueule)), 0, 0)}
            droite = {"signal": lambda f: max(c["raide"], 1 - f / DUREES["signal"]), "frappe": lambda f: max(c["raide"], f / DUREES["frappe"]), "casse": lambda f: 0}.get(genre(n_), lambda f: 1)
            if quand:
                return lambda f: {**tenir(p_(float(np.interp(f, *quand))), droite(f) * {**REDRESSE, **c["redresse"]}.get(n_, 1)), "machoire": (float(np.interp(f, quand[0], gueule)), 0, 0)}
            tours = 2 if n_ == "attente" else 1  # une attente courte se joue deux fois dans ses trois secondes
            return lambda f: {**tenir(p_((f * tours / DUR[n_] % 1) * duree), {**REDRESSE, **c["redresse"]}.get(n_, 1)), "machoire": (gueule + 3 * math.sin(TAU * f * tours / DUR[n_]), 0, 0)}

        def ouvrir(pose, k):  # les jambes s'ouvrent k fois plus autour de leur milieu ; le genou ne se plie jamais à l'envers, le pied garde sa pente
            pose = developper(pose)
            for g in ("_g", "_d"):
                (a, *ra), (b, *rb), (p_, *rp) = (pose[n_ + g] for n_ in ("cuisse", "jambe", "pied"))
                a2, b2 = OUVERT + k * (a - OUVERT), max(4.0, b * (1 + .6 * (k - 1) if k > 1 else k))
                pose |= {"cuisse" + g: (a2, *ra), "jambe" + g: (b2, *rb), "pied" + g: (p_ + a + b - a2 - b2, *rp)}
            return pose

        OUVERT = -12  # la cuisse au milieu d'une foulée, en degrés

        def ajuster(n_):
            r_, k = reporter(n_), c["ampleur"].get(n_, 1)
            return lambda f: ajoute(ouvrir(r_(f), k) if k != 1 else r_(f), c["penchee"])

        poses = {n_: ajuster(n_) for n_ in DUR}
        if c["filet"]:
            bras_, gestes = lanceur(arm, PTS, POIDS, c["taille"])
            poses = {**{n_: (lambda f, p=p: {**developper(p(f)), **bras_}) for n_, p in poses.items()}, **gestes}
            DUR |= DUREES_AU_FILET
        for n_ in [k for k in DUR if genre(k) in ("marche", "course")]:
            poses[n_], *reportees[n_] = allures(n_, poses[n_], DUR[n_])
    if c["quadrupede"] or c["bete"]:
        images_ = {k: c["allure"][k][0] for k in ("marche", "course")}
        poses, allures_ = chien.mouvements(arm, PTS, POIDS, images_) if c["bete"] else quatre_pattes(arm, PTS, POIDS, c["taille"], images_)
        DUR = {k: c["allure"][k][0] if k in ("marche", "course") else DUREES[k] for k in poses}
        reportees.update(allures_)
        if c["quadrupede"]:
            ao["mur"] = round(MUR * c["taille"] / 1.66, 3)  # à quelle distance de son axe est le mur qu'il grimpe (m)
    actions = {n_: clip(n_, DUR[n_], poses[n_], genre(n_) in ("attente", "marche", "course", "casse", "grimpe", "tombe")) for n_ in DUR}

    def utiliser(act):
        ad.action = act
        if act and ad.action_slot is None:
            ad.action_slot = act.slots[0]
        if not act:
            poser({})

    ao["vitesses"] = json.dumps({n_: round(v_[0], 3) for n_, v_ in reportees.items()})
    for n_ in () if c["seul"] else ("marche", "course"):
        vitesse, pose_d = reportees.get(n_) or (foulee(n_)[3], foulee(n_)[2])
        ao["vitesse_" + n_], ao["pose_" + n_] = round(vitesse, 3), round(pose_d, 3)
    glisse = {n_: round(patine(n_), 2) for n_ in ([k for k in reportees if k != "grimpe"] or (() if c["seul"] else ("marche", "course")))}
    # ce qu'il faut à la page pour faire tomber le corps : le rayon de chaque os, en mètres
    rayons = {}
    for n_ in OS:
        tete, axe = arm.bones[n_].head_local, arm.bones[n_].tail_local - arm.bones[n_].head_local
        liste = [((p - tete) - axe * ((p - tete).dot(axe) / axe.length_squared)).length for p, w in zip(*(nu or (PTS, POIDS))) if w.get(n_, 0) > (.3 if nu else .5)]
        rayons[n_] = round(float(np.percentile(liste, 80)), 3) if liste else 0.03
    ao["rayons"] = json.dumps(rayons)
    utiliser(None)
    scene.frame_set(0)
    pts = sommets_poses()
    bb = [(float(pts[:, i].min()), float(pts[:, i].max())) for i in range(3)]

    # ------------------------------------------------------------------ planches de contrôle (option --planches)
    def planches():
        os.makedirs(PLANCHES, exist_ok=True)
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.render.image_settings.file_format = "PNG"
        scene.view_settings.view_transform = "Standard"
        scene.display.shading.light, scene.display.shading.color_type = "STUDIO", "SINGLE" if c["genere"] else "TEXTURE"
        scene.display.shading.show_specular_highlight = False
        scene.display.shading.show_cavity = bool(c["genere"])
        scene.world = bpy.data.worlds.new("fond")
        scene.world.color = lineaire([.42, .44, .42])
        cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
        scene.collection.objects.link(cam)
        scene.camera = cam
        cam.data.type, cam.data.clip_end = "ORTHO", 100
        VUES = {"face": Vector((0, -6, 0)), "profil": Vector((-6, 0, 0)), "dos": Vector((0, 6, 0)), "trois_quarts": Vector((-3.4, -4.4, 1.2)), "gauche": Vector((6, 0, 0))}

        def planche(fichier, tuiles, colonnes, taille=(360, 600), cadre=1.95, centre=.86):
            cadre, centre = cadre * max(1.0, c["taille"] / 1.7), centre * c["taille"] / 1.66
            scene.render.resolution_x, scene.render.resolution_y = taille
            images = []
            for i, (act, f, vue) in enumerate(tuiles):
                utiliser(act)
                scene.frame_set(f)
                cam.data.ortho_scale = cadre
                cible = Vector((0, 0, centre))
                cam.location = cible + VUES[vue]
                cam.rotation_euler = (cible - cam.location).to_track_quat("-Z", "Y").to_euler()
                scene.render.filepath = os.path.join(PLANCHES, f"_{nom}{i}.png")
                bpy.ops.render.render(write_still=True)
                im = bpy.data.images.load(scene.render.filepath)
                w, hh = im.size
                a = np.empty(w * hh * 4, np.float32)
                im.pixels.foreach_get(a)
                images.append(a.reshape(hh, w, 4))
                bpy.data.images.remove(im)
                os.remove(scene.render.filepath)
            while len(images) % colonnes:
                images.append(np.zeros_like(images[0]))
            rangs = [np.concatenate(images[i:i + colonnes], axis=1) for i in range(0, len(images), colonnes)]
            tout = np.concatenate(rangs[::-1], axis=0)
            out = bpy.data.images.new("planche", tout.shape[1], tout.shape[0])
            out.pixels.foreach_set(tout.ravel())
            out.filepath_raw, out.file_format = os.path.join(PLANCHES, fichier), "PNG"
            out.save()
            bpy.data.images.remove(out)

        A = actions
        planche(f"{nom}-repos.png", [(None, 0, v_) for v_ in ("face", "profil", "dos", "trois_quarts")], 4)
        planche(f"{nom}-tete.png", [(None, 0, v_) for v_ in ("face", "profil", "trois_quarts", "gauche")], 4, (360, 360), .42, 1.55)
        if c["seul"]:
            return
        for n_ in [k for k in A if "-" in k or k in {**DUREES_AU_MUR, **DUREES_AU_FILET}]:
            planche(f"{nom}-{n_}.png", [(A[n_], round(DUR[n_] * i / 6), v_) for v_ in ("profil", "face") for i in range(7)], 7, (250, 420), 2.3, .95)
        if c["filet"]:  # ses deux gestes en détail
            for n_, pas_ in (("balance", 3), ("reprise", 8)):
                planche(f"{nom}-{n_}-detail.png", [(A[n_], f, v_) for v_ in ("face", "trois_quarts") for f in range(0, DUR[n_] + 1, pas_)], len(range(0, DUR[n_] + 1, pas_)), (230, 300), 2.6, 1.0)
        planche(f"{nom}-attente.png", [(A["attente"], f, v_) for v_ in ("trois_quarts", "profil") for f in (0, 22, 45, 58)], 4, (300, 500))
        planche(f"{nom}-marche.png", [(A["marche"], round(DUR["marche"] * i / 6), v_) for v_ in ("profil", "face") for i in range(6)], 6, (270, 450))
        planche(f"{nom}-course.png", [(A["course"], round(DUR["course"] * i / 6), v_) for v_ in ("profil", "trois_quarts") for i in range(6)], 6, (270, 450))
        planche(f"{nom}-alerte.png", [(A["alerte"], f, v_) for v_ in ("profil", "face") for f in (0, 4, 8, 24)], 4, (300, 500))
        planche(f"{nom}-coup.png", [(A["signal"], f, v_) for v_ in ("profil", "face") for f in (4, 12)] + [(A["frappe"], f, v_) for v_ in ("profil", "face") for f in (2, 3, 6)]
                + [(A["touche"], 2, "profil"), (A["touche"], 2, "face")], 6, (270, 450), 2.3, 1.0)
        if c["casse"]:
            planche(f"{nom}-casse.png", [(A["casse"], f, v_) for v_ in ("profil", "face") for f in (0, 12, 16, 22)], 4, (300, 500), 2.3, 1.0)
        if atlas is not None:
            atl = bpy.data.images.new("atlas", atlas.shape[1], atlas.shape[0])
            atl.pixels.foreach_set(atlas.ravel())
            atl.filepath_raw, atl.file_format = os.path.join(PLANCHES, f"{nom}-atlas.png"), "PNG"
            atl.save()

    # ------------------------------------------------------------------ export, planches, relecture du fichier
    os.makedirs(SORTIE, exist_ok=True)
    chemin = os.path.join(SORTIE, f"goule-{nom}.glb")
    utiliser(actions["attente"])
    if c["genere"]:  # l'export du style commun : ni image ni matériau dans le fichier
        import corps as style
        if c["loin"]:  # un seul mouvement : ceux du corps de près lui servent
            for a in list(bpy.data.actions):
                if a != actions["attente"]:
                    bpy.data.actions.remove(a)
        style.exporter(chemin, export_animations=True, export_animation_mode="ACTIONS", export_anim_slide_to_zero=True)
        tasser(chemin)
        if c["loin"]:
            print(f"RESULTAT {nom} : {os.path.getsize(chemin)} octets")
            return
    else:
        bpy.ops.export_scene.gltf(filepath=chemin, export_format="GLB", export_yup=True, export_extras=True,
                                  export_animations=True, export_animation_mode="ACTIONS", export_anim_slide_to_zero=True,
                                  export_vertex_color="ACTIVE", export_image_format="WEBP", export_image_quality=80)
    if PLANCHES:
        planches()
    data = open(chemin, "rb").read()
    n_json = struct.unpack_from("<I", data, 12)[0]
    g = json.loads(data[20:20 + n_json])
    acc = g["accessors"]
    prims = [pr for m in g["meshes"] for pr in m["primitives"]]
    tris = sum(acc[pr["indices"]]["count"] // 3 for pr in prims)
    clips = {a["name"]: max(acc[s_["input"]]["max"][0] for s_ in a["samplers"]) for a in g["animations"]}
    image_octets = sum(g["bufferViews"][im["bufferView"]]["byteLength"] for im in g.get("images", []))
    print(f"RESULTAT {nom} : {tris} triangles, {len(OS)} os, {len(data)} octets (image {image_octets}), {len(prims)} primitive(s), "
          f"hauteur {round(bb[2][1], 3)} m, largeur {round(bb[0][1] - bb[0][0], 3)} m, vitesses {ao['vitesses']}, "
          f"clips {({k: round(v_, 3) for k, v_ in clips.items()})}, patinage {glisse}, tête à {hauts}")
    assert len(g["skins"]) == 1 and sorted(g["nodes"][j]["name"] for j in g["skins"][0]["joints"]) == sorted(OS), "squelette"
    assert len(prims) == 1 and len(g.get("images", [])) == (0 if c["genere"] else 1), "un seul maillage ; une image, ou aucune avec le style commun"
    assert all(k in prims[0]["attributes"] for k in ("COLOR_0", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0")), prims[0]["attributes"]
    for n_, images in DUR.items():
        assert n_ in clips and abs(clips[n_] - images / IPS) <= .5 / IPS, ("clip", n_, clips.get(n_))
    assert len(clips) == len(DUR), clips
    assert any(({"rayons", "vitesses"} if c["seul"] else {"rayons", "vitesse_marche", "vitesse_course", "pose_marche", "pose_course"}) <= set(n.get("extras", {})) for n in g["nodes"]), "extras"
    assert c["tris"][0] <= tris <= c["tris"][1], ("triangles", tris)
    assert len(data) <= c["octets"], ("poids", len(data))
    assert abs(bb[2][1] - c["taille"]) <= (0.12 if c["algues"] or c["chapeau"] else 0.07 if c["plomb"] else 0.02) and bb[2][0] >= -0.002, ("taille", bb[2])
    if c["seul"]:
        return
    assert max(glisse.values()) <= .25, ("un pied patine", glisse)
    assert c["marche"][0] <= ao["vitesse_marche"] <= c["marche"][1], ("vitesse de marche", ao["vitesse_marche"])
    assert c["course"][0] <= ao["vitesse_course"] <= c["course"][1], ("vitesse de course", ao["vitesse_course"])


assert SEULE is None or SEULE in GOULES, f"--seule : {SEULE} n'est pas une goule ({', '.join(GOULES)})"
echecs = []
for nom_goule, reglages in GOULES.items():
    if SEULE and nom_goule != SEULE:
        continue
    try:
        fabriquer(nom_goule, {**DEFAUT, **reglages})
        if reglages.get("genere"):
            fabriquer(nom_goule + "-loin", {**DEFAUT, **reglages, "triangles": {**LOIN, **reglages.get("triangles_loin", {})}, "affine": None, "loin": True})
    except AssertionError as e:  # on fabrique quand même les autres, puis on s'arrête en erreur
        echecs.append((nom_goule, e.args))
if echecs:
    raise SystemExit(f"CONTROLE EN ECHEC : {echecs}")
