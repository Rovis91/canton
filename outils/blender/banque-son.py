# Découpe la banque de sons (src/son/sons/) dans les enregistrements d'origine. Aucune synthèse : découpe, mélange des canaux,
# vitesse, montage bout à bout ou en couches, filtre, niveau, fondus. Sources, auteurs et licences : docs/SONS.md, « Banque de sons ».
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup ^
#       --python outils/blender/banque-son.py -- <dossier des sources> [<début de nom>…]
#
# Sans nom, tout est refait ; avec, seulement les sons qui commencent ainsi. L'encodeur tire un numéro au hasard dans chaque fichier :
# le même son refait donne d'autres octets, pas un autre son.
#
# Le dossier des sources contient :
#   fsd/<numéro>.wav            le clip de ce numéro Freesound dans FSD50K (https://zenodo.org/records/4060432)
#   ffsl/<arme>/<prise>.wav     « Prepared SFX Library » de The Free Firearm Sound Library
#   musique/yamaha.flac         « Ambient music test, Yamaha CK61 », Wikimedia Commons
#   zer0sol/<nom>.mp3           « Shotgun reload sound effects » de zer0_sol
# « banque/<fichier> » : un son déjà fait, repris de src/son/sons/ ; le commentaire de sa ligne dit de quel enregistrement il vient.
# Blender sert de lecteur et d'encodeur de sons (module aud), comme dans sons.py.
import json
import os
import sys

import aud
import numpy as np

F = 48000
CRETE = 10 ** (-1 / 20)
DEBIT = 80000  # bit/s, mono

# Un son = « nom-candidat » : liste de variantes. Une variante = liste de morceaux mis bout à bout.
# Un morceau = (source, début en s, fin en s) ou (source, début, fin, vitesse) ; None = silence, durée en deuxième.

def m(source, *bornes):
    """Une variante d'un seul morceau."""
    return [(source, *bornes)]


def pas(source, debuts, duree):
    """Une variante par pas : l'attaque relevée, 10 ms avant, `duree` après. Une course ('course') : les pas les plus francs."""
    if debuts == 'course':
        return lambda: pas(source, attaques(lire(source)), duree)
    return [m(source, d - 0.01, d + duree) for d in debuts]


def tirs(*prises):
    """Une variante par prise. Une prise = des couches jouées ensemble, calées sur leur attaque, chacune un dictionnaire (`couche`)."""
    return [[('couches', prise)] for prise in prises]


def couche(source, debut, db=0, garde=0.1, chute=200, bas=None, vitesse=1.0, retard=0.0):
    """Un tir ou un souffle : `db` par rapport à la première couche, intact `garde` secondes, puis `chute` dB perdus par seconde ;
    `bas` : ne garde que ce qui est sous cette fréquence ; `retard` : secondes après le début du son."""
    return dict(source=source, debut=debut, db=db, garde=garde, chute=chute, bas=bas, vitesse=vitesse, retard=retard)


SONS = {
    # Armes : le claquement, pris de très près, et le corps que ce micro-là n'a pas. Porteur, 2026-12-25 : « trop secs ».
    'tir-pistolet-a': tirs(*[[couche('ffsl/1911/A_42P', d), couche('fsd/212678', 0.0, -8, 0.06, 110, 500, v)] for d, v in ((0.94, 1.1), (5.0, 1.05))]),
    'tir-assaut-a': tirs(*[[couche('ffsl/AK-47/C_28P', d), couche('fsd/212678', 0.0, -5, 0.08, 90, 600, v)] for d, v in ((0.61, 1), (3.26, 0.96), (6.02, 1.03), (9.16, 0.93))]),
    # Fusil de chasse : « gros bruit », « explosion »
    'tir-chasse-a': tirs(*[[couche('fsd/156904', 0.0, 0, 0.15, 50, None, v), couche('fsd/401630', 0.14, -6, 0.15, 60, 120)] for v in (1, 0.95)]),
    # Rechargement. Pistolet : montage de vrais bruits de métal, faute d'enregistrement libre (docs/SONS.md)
    'recharge-pistolet-a': [[('fsd/431533', 6.18, 6.4), (None, 0.4), ('fsd/431533', 6.5, 6.8), (None, 0.25), ('fsd/145209', 7.34, 7.65, 1.3)]],
    # Fusil de chasse à deux canons : ouvrir, une cartouche, l'autre, fermer. Montage de vrais bruits de fusils
    'recharge-chasse-a': [[('zer0sol/Rack', 0.58, 0.8), (None, 0.35), ('zer0sol/Subsequent Shells', 0.62, 0.98), (None, 0.12), ('zer0sol/First Shell', 0.33, 0.68), (None, 0.2), ('zer0sol/Rack', 0.8, 1.1, 0.85)]],
    'recharge-chasse-b': [[('fsd/145209', 6.75, 7.1, 0.85), (None, 0.25), ('fsd/145209', 1.18, 1.5), (None, 0.1), ('fsd/145209', 1.72, 2.05, 0.95), (None, 0.1), ('fsd/145209', 7.2, 7.5, 0.8)]],
    # Fusil d'assaut : ôter le chargeur, mettre l'autre, tirer la culasse. Montage de vrais bruits de métal et de fusils
    'recharge-assaut-a': [[('fsd/431533', 4.0, 4.2, 0.75), (None, 0.4), ('fsd/145209', 0.3, 0.6, 0.9), (None, 0.25), ('zer0sol/Rack', 0.58, 1.1, 1.15)]],
    # Pas du joueur
    'pas-pierre-a': pas('fsd/273116', 'course', 0.26),
    'pas-bois-a': pas('fsd/405112', [0.14, 1.14, 3.16, 6.5, 7.33], 0.4),
    'pas-eau-a': [m('fsd/249930', 0.68, 1.05), m('fsd/249930', 1.78, 2.1), m('fsd/249930', 2.475, 2.67)],
    'pas-sable-a': pas('fsd/353799', [0.33, 1.32, 2.28, 4.18, 5.15], 0.42),
    # Pas des goules
    'goule-pas-pierre-a': pas('fsd/273102', 'course', 0.4),
    'goule-pas-bois-a': [m('fsd/428981', 0.6, 1.3), m('fsd/428981', 1.35, 2.0), m('fsd/428981', 2.02, 2.55)],
    # Voix des goules
    'goule-repos-a': [m('fsd/205012', 0, 2.8), m('fsd/205012', 2.8, 5.3), m('fsd/205012', 5.3, 7.9)],
    'goule-alerte-a': [m('fsd/340940', 0, 3.15)],
    'goule-attaque-a': [m('fsd/196720', 0.15, 1.15)],
    'goule-mort-a': [m('fsd/205012', 8.2, 10.0, 0.85)],
    # La sprinteuse : un halètement, une voix plus aiguë, des pieds nus qui claquent
    'sprinteuse-repos-a': [[('souffle', ('fsd/426229', d, d + 0.5), None, 1.2) for d in debuts] for debuts in ((0.45, 1.7, 3.3, 4.5, 6.0, 7.45), (3.5, 4.65, 0.6, 1.9, 6.1, 7.6), (6.0, 7.45, 0.75, 2.0, 3.4, 4.6))],
    # Deux voix (porteur : « j'aime les deux ») : chaque sprinteuse garde la sienne, dans cet ordre pour les deux cris
    'sprinteuse-alerte-a': [m('fsd/196723', 0, 2.2, 1.25), m('fsd/104029', 0.08, 1.5, 1.2)],
    'sprinteuse-attaque-a': [m('fsd/196723', 1.35, 2.25, 1.4), m('fsd/104029', 0.12, 1.0, 1.45)],
    'sprinteuse-pas-pierre-a': [[('couches', [couche('fsd/326954', d, 0, 0.03, 150, vitesse=0.7), couche('fsd/164585', 0.1, -8, 0.03, 150, vitesse=v)], 0.22)] for d, v in ((0.84, 1.5), (4.1, 1.4), (7.46, 1.6), (9.54, 1.45), (13.49, 1.55))],
    'sprinteuse-pas-bois-a': [[('couches', [couche('fsd/326954', d, 0, 0.03, 150, vitesse=0.7), couche(bois, 0.0, 0, 0.06, 90, vitesse=v)], 0.28)] for d, bois, v in ((11.12, 'fsd/406270', 0.8), (15.61, 'fsd/406272', 0.7), (18.48, 'fsd/406273', 0.75))],
    # L'échafaudeur : des plaques dures qui grattent la brique ; une gorge qui cliquette, le râle d'une goule haché de plus en plus serré
    'echafaudeur-gratte-a': [[('couches', [couche('banque/papier-crayon-a1', d, 0, 0.09, 90, vitesse=v), couche(f'banque/pas-sable-a{n}', 0.0, 1, 0.05, 90, vitesse=1.7, retard=0.02), couche(f'banque/tourelle-claquoir-a{n}', 0.0, -9, 0.01, 200, vitesse=1.5), couche(f'banque/pas-sable-a{n + 1}', 0.0, -5, 0.04, 110, vitesse=2.1, retard=0.09)], 0.2)] for d, v, n in ((0.03, 0.75, 1), (0.12, 0.65, 2), (0.2, 0.85, 3))],  # fsd/335501 fsd/353799 fsd/406272 fsd/406270 fsd/406274
    'echafaudeur-repos-a': [[p for k in range(8) for p in (('banque/goule-repos-a3', 1.1 + 0.075 * k, 1.17 + 0.075 * k, 1.35 + 0.03 * k), (None, 0.034 - 0.003 * k))]],  # fsd/205012
    'echafaudeur-alerte-a': [[p for k in range(4) for p in (('banque/goule-alerte-a1', 0.3 + 0.1 * k, 0.4 + 0.1 * k, 1.5), (None, 0.03 - 0.007 * k))] + [('banque/goule-alerte-a1', 0.9, 1.17, 1.7)]],  # fsd/340940
    'echafaudeur-attaque-a': [[p for k in range(3) for p in (('banque/goule-attaque-a1', 0.2 + 0.04 * k, 0.28 + 0.04 * k, 1.6), (None, 0.022))] + [('banque/goule-attaque-a1', 0.22, 0.7, 1.75)]],  # fsd/196720
    # Le filet du pêcheur : ses petits plombs (une chaîne, plus aiguë) tintent à chaque bout du balancement, de plus en plus fort ; puis il s'ouvre dans un souffle ; puis il retombe
    'filet-balance-a': [[('pose', [p for quand, fort, v in ((0.1, -6, 1.7), (0.45, -3, 1.8), (0.82, 0, 1.95)) for p in (('banque/geste-a1', 0, 0.26, 0.7, quand - 0.08, fort - 1), ('banque/panier-descend-a1', 0.02, 0.5, v, quand, fort))], 1.2)]],  # fsd/180328 fsd/386173
    'filet-lance-a': [[('pose', [('banque/geste-a2', 0, 0.26, 0.5, 0.0, 0), ('banque/geste-a1', 0, 0.26, 0.42, 0.14, -3), ('banque/panier-descend-a1', 0.02, 0.5, 2.3, 0.05, -5), ('banque/livraison-prise-a1', 0.05, 0.6, 1.6, 0.1, -6)], 0.75)]],  # fsd/180328 fsd/386173 fsd/416286
    'filet-tombe-a': [[('pose', [('banque/pas-sable-a1', 0, 0.3, 0.8, 0.0, 0), ('banque/livraison-prise-a1', 0.05, 0.5, 1.3, 0.0, -2), ('banque/panier-descend-a1', 0.02, 0.4, 2.1, 0.02, -3), ('banque/panier-descend-a1', 0.6, 0.9, 2.5, 0.16, -8)], 0.5)]],  # fsd/353799 fsd/416286 fsd/386173
    # Le cocktail : la bouteille se brise (une chaîne très aiguë fait le verre) et l'essence s'enflamme d'un souffle ; le feu ronfle et craque, en boucle
    'cocktail-brise-a': [[('pose', [('banque/grenade-rebond-a1', 0, 0.3, 1.6, 0.0, -6), ('banque/panier-descend-a1', 0.02, 0.5, 3.4, 0.0, 0), ('banque/panier-descend-a1', 0.55, 1.1, 4.0, 0.07, -4), ('banque/panier-descend-a1', 0.2, 0.7, 4.6, 0.2, -9), ('banque/geste-a2', 0, 0.26, 0.3, 0.1, 2), ('banque/geste-a1', 0, 0.26, 0.24, 0.25, 1), ('banque/bidon-meche-a1', 0.2, 1.2, 0.8, 0.2, -5)], 1.3)]],  # fsd/164220 fsd/406272 fsd/386173 fsd/180328 fsd/45650
    'fond-feu-a': [[('pose', [('banque/fond-vent-a1', 0.5, 6.5, 0.8, 0.0, 0), ('banque/bidon-meche-a1', 0.1, 1.6, 0.45, 0.0, -1), ('banque/bidon-meche-a1', 0.3, 1.8, 0.4, 2.6, -1), *[(f'banque/tourelle-claquoir-a{1 + k % 3}', 0, 0.05, 1.3 + 0.23 * (k * 7 % 5), 0.3 + 0.42 * k + 0.17 * (k * 5 % 3), -1 - 2 * (k * 3 % 4)) for k in range(10)]], 4.8)]],  # fsd/180328 fsd/45650 fsd/406272 fsd/406270 fsd/406274
    # Le soldat aux braises : un corps lourd qui se pose, et ses plaques qui raclent le granit ; le plomb est mou, il ne sonne pas
    'boss-pas-a': [[('couches', [couche(f'banque/chute-corps-a{n}', 0.0, 0, 0.1, 60, 450, 0.8), couche(f'banque/tourelle-coup-a{n - 1}', 0.0, -7, 0.05, 90, 1100, 0.55, 0.01), couche(f'banque/pas-sable-a{n}', 0.0, -5, 0.22, 45, vitesse=0.55, retard=0.13)], 0.65)] for n in (2, 3)],  # fsd/346693 fsd/346694 fsd/164220 fsd/406273 fsd/406270 fsd/421154 fsd/353799
    'plomb-coup-a': [[('couches', [couche(f'banque/tourelle-coup-a{n}', 0.0, 0, 0.03, 170, 900, v), couche(f'banque/mur-coup-a{n}', 0.0, -2, 0.03, 170, 1400, 0.9)], 0.3)] for n, v in ((1, 0.62), (3, 0.55))],  # fsd/164220 fsd/406273 fsd/406272 fsd/421154 fsd/389798 fsd/349267 fsd/164585
    'plomb-tombe-a': [[('pose', [('banque/livraison-prise-a1', 0.05, 0.4, 1.5, 0.0, -9), ('banque/tourelle-coup-a3', 0, 0.55, 0.5, 0.5, 0), ('banque/chute-corps-a2', 0, 0.6, 0.8, 0.5, -3), ('banque/pas-sable-a3', 0, 0.4, 0.55, 0.62, -7), ('banque/tourelle-coup-a2', 0, 0.4, 0.62, 0.78, -9)], 1.3)]],  # fsd/416286 fsd/164220 fsd/406272 fsd/406270 fsd/421154 fsd/346693 fsd/353799
    # Coups
    'goule-touchee-a': [m('fsd/148972', 0.1, 0.6)],
    'joueur-touche-a': [m('fsd/218894', 2.3, 2.9), m('fsd/218894', 4.0, 4.7), m('fsd/218894', 8.0, 8.5), m('fsd/218894', 9.2, 9.7)],
    # Sa propre mort : le coup, un os, un cri coupé net ; puis le corps et l'arme au sol
    'joueur-mort-a': [[('pose', [('fsd/348244', 0, 0.6, 1, 0, 0), ('fsd/145361', 0.1, 0.55, 1, 0.02, -9), ('fsd/396799', 0, 0.95, 1, 0.08, -4)], 1.1)]],
    'joueur-chute-a': [[('pose', [('fsd/346692', 0.4, 1.2, 0.8, 0, 0), ('fsd/187136', 0.2, 0.9, 0.9, 0, -6), ('fsd/349267', 0.1, 0.9, 1, 0.14, -14), ('fsd/164220', 0, 0.4, 1, 0.2, -16)], 1.6)]],
    # Barricade
    'barricade-coup-a': [m('fsd/164566', 0.08, 1.1), m('fsd/164568', 0.08, 0.8), m('fsd/164571', 0.08, 0.95)],
    'barricade-casse-a': [m('fsd/183453', 0, 1.6)],
    # Mur : deux panneaux de grosses planches, de la terre entre les deux. Posé, le bois puis deux pelletées ; frappé ou
    # détruit, du bois seulement (porteur : la terre sonnait comme des pas dans le sable) : un gros coup ; il se fend, puis les planches tombent
    'mur-pose-a': [[('couches', [couche('fsd/349268', 0.31, 0, 0.6, 30), couche('fsd/164585', 0.1, -2, 0.15, 60, vitesse=0.8), couche('fsd/353799', 2.29, -4, 0.3, 40, vitesse=0.7, retard=0.6), couche('fsd/353799', 4.2, -7, 0.3, 40, vitesse=0.65, retard=1.15)], 1.9)]],
    'mur-coup-a': [[('couches', [couche('fsd/389798', d, 0, 0.12, 60, vitesse=v), couche('fsd/349267', 0.5, -3, 0.1, 60, vitesse=v), couche('fsd/164585', 0.1, -9, 0.1, 60, vitesse=0.9)], 0.52)] for d, v in ((0.0, 0.7), (0.5, 0.62), (0.0, 0.78))],
    'mur-casse-a': [[('couches', [couche('fsd/183453', 0.07, 0, 0.35, 40), couche('fsd/164472', 0.1, -2, 0.3, 40, vitesse=0.6, retard=0.18), couche('fsd/349267', 0.5, 2, 0.5, 28, vitesse=0.65, retard=0.42), couche('fsd/164585', 0.1, 0, 0.2, 40, vitesse=0.7, retard=0.42), couche('fsd/349268', 0.31, -1, 0.6, 28, vitesse=0.75, retard=0.68), couche('fsd/349267', 0.93, -7, 0.3, 40, vitesse=0.8, retard=1.2), couche('fsd/349268', 0.57, -10, 0.3, 40, vitesse=0.95, retard=1.55)], 2.1)]],
    # Démonter une barricade ou un mur : les planches qu'on arrache, puis qu'on laisse tomber
    'demontage-a': [[('couches', [couche('fsd/400653', 5.88, 0, 0.9, 40), couche('fsd/349268', 0.31, -2, 0.5, 30, vitesse=0.9, retard=1.1)], 2.0)]],
    # Tourelle : le claquoir de bambou, imité avec de petits coups sur du bois (porteur : « il me va ») ; un coup reçu, bois et métal ;
    # un pied casse et la tête tombe ; on la replie
    'tourelle-claquoir-a': [[('couches', [couche('fsd/406272', 0.0, 0, 0.02, 120, vitesse=v), couche('fsd/406270', 0.0, -2, 0.03, 110, vitesse=w, retard=r), couche('fsd/406274', 0.0, -5, 0.04, 90, vitesse=1.7, retard=r)], 0.2)] for v, w, r in ((0.95, 1.5, 0.014), (1.0, 1.42, 0.017), (0.9, 1.56, 0.012), (0.98, 1.46, 0.02))],
    'tourelle-coup-a': [[('couches', [couche('fsd/164220', 0.2, 0, 0.08, 60, vitesse=v), couche(bois, 0.0, -1, 0.05, 90, vitesse=w), couche('fsd/421154', d, -9, 0.12, 50, vitesse=0.9, retard=0.03)], 0.6)] for v, bois, w, d in ((1.25, 'fsd/406273', 0.9, 0.4), (1.1, 'fsd/406270', 0.85, 5.2), (1.35, 'fsd/406272', 0.8, 9.1))],
    'tourelle-chute-a': [[('couches', [couche('fsd/144890', 1.12, 0, 0.15, 60, vitesse=1.1), couche('fsd/406273', 0.0, -3, 0.05, 80, vitesse=0.7, retard=0.06), couche('fsd/164220', 0.2, 3, 0.2, 40, vitesse=0.75, retard=0.5), couche('fsd/349268', 0.31, -2, 0.4, 40, retard=0.5), couche('fsd/421154', 5.2, -6, 0.4, 25, vitesse=0.85, retard=0.55), couche('fsd/164220', 0.2, -6, 0.1, 60, vitesse=1.15, retard=0.95), couche('fsd/406270', 0.0, -8, 0.05, 80, vitesse=0.8, retard=1.25)], 1.9)]],
    'tourelle-reprise-a': [[('couches', [couche('fsd/406272', 0.0, 0, 0.05, 90, vitesse=0.8), couche('fsd/416286', 0.42, -3, 0.7, 40, retard=0.15), couche('fsd/406270', 0.0, -2, 0.05, 90, vitesse=0.85, retard=0.45), couche('fsd/431533', 6.2, 0, 0.2, 60, vitesse=0.75, retard=0.85), couche('fsd/164220', 0.2, -6, 0.08, 70, vitesse=1.3, retard=1.1), couche('fsd/406273', 0.0, -3, 0.05, 90, vitesse=0.75, retard=1.12)], 1.5)]],
    # Bidon : la mèche qui brûle, puis un claquement et la boule de feu, quatre secondes en tout
    'bidon-meche-a': [m('fsd/45650', 0.1, 2.1)],
    'bidon-explosion-a': [[('couches', [couche('fsd/67469', 0.0, 0, 0.1, 40), couche('fsd/265623', 0.6, 3, 1.5, 12)], 4.0)]],
    # Panier : la chaîne du palan, trois brassées en montant, trois en descendant
    'panier-monte-a': [[('fsd/386172', 0, 0.45), (None, 0.12), ('fsd/386172', 0, 0.45, 0.96), (None, 0.15), ('fsd/386172', 0, 0.6, 0.93)]],
    'panier-descend-a': [[('fsd/386173', 0, 0.55), (None, 0.05), ('fsd/386173', 0, 0.55, 0.95), (None, 0.08), ('fsd/386173', 0, 0.7, 0.9)]],
    # Grenade à manche : cordon tiré, mèche, choc de métal et de bois, tombée dans l'eau, explosion et éclats qui retombent
    'grenade-cordon-a': [[('couches', [couche('fsd/431533', 0.45, 0, 0.12, 100), couche('fsd/416286', 0.42, -8, 0.2, 60, retard=0.03)], 0.45)]],
    'grenade-meche-a': [m('fsd/45650', 1.0, 4.9)],
    'grenade-rebond-a': [[('couches', [couche('fsd/164220', 0.2, 0, 0.1, 60, vitesse=v), couche(bois, 0.0, -4, 0.05, 120, vitesse=w)], 0.35)] for bois, v, w in (('fsd/406272', 1.25, 0.9), ('fsd/406273', 1.4, 0.85), ('fsd/406272', 1.1, 0.75))],
    'grenade-plouf-a': [[('couches', [couche('fsd/361030', 0.0, 0, 0.1, 30, vitesse=0.9), couche('fsd/364701', 0.0, -8, 0.5, 40)], 0.9)]],
    'grenade-explosion-a': [[('couches', [couche('fsd/67469', 0.0, 0, 0.2, 40), couche('fsd/265623', 0.6, -1, 0.25, 40), couche('fsd/349267', 0.5, -12, 0.6, 20, retard=0.55, vitesse=1.3), couche('fsd/421154', 0.05, -18, 0.5, 40, retard=0.75)], 1.9)]],
    # L'ouverture : la poulie sur son câble, à la vitesse de la glisse (`glisser`). Porteur, sur la première : « beaucoup trop lents », « pas ce bruit aigu de métal »
    'tyrolienne-a': [[('glisse', ('fsd/139001', 'fsd/433749', 'fsd/335752', 'fsd/180328', 'fsd/386172'))]],
    # Mailloche du gong : le geste (qui sert aussi à lancer), puis le coup dans un corps
    'geste-a': [[('souffle', ('fsd/180328', d, d + 1.3), None, 5)] for d in (1.5, 4.7)],
    'mailloche-goule-a': [[('couches', [couche('fsd/164585', 0.1, 0, 0.15, 60, vitesse=v), couche('fsd/148972', 0.18, -6, 0.1, 60, vitesse=v)], 0.45)] for v in (1, 1.12)],
    # Commande : un trait de crayon sur le papier du panier
    'papier-crayon-a': [m('fsd/335501', 0.15, 0.55)],
    # Achat refusé : deux petits coups secs sur du bois. Livraison prise : on fouille le panier
    'achat-refuse-a': [[('fsd/406274', 0, 0.12), (None, 0.05), ('fsd/406277', 0, 0.2)]],
    'livraison-prise-a': [m('fsd/416286', 0.38, 1.35)],
    # Menus : un petit bois quand la ligne change, un tampon quand on choisit, un trait de crayon pour un réglage, une page qui tourne
    'menu-bois-a': [[('couches', [couche('fsd/406277', 0.0, 0, 0.02, 160, vitesse=v)], 0.14)] for v in (1.5, 1.65)],
    'menu-tampon-a': [[('couches', [couche('fsd/164585', 0.0, 0, 0.05, 90, vitesse=1.15), couche('fsd/406270', 0.0, -1, 0.02, 150, vitesse=1.3, retard=0.012), couche('fsd/416286', 0.42, -13, 0.05, 70, vitesse=1.5, retard=0.13)], 0.32)]],
    'menu-crayon-a': [m('fsd/335501', 0.17, 0.30, 1.1)],
    'menu-page-a': [m('fsd/211246', 0.38, 1.08, 1.3), m('fsd/211246', 1.1, 1.62, 1.1)],
    # Chute d'un corps
    'chute-corps-a': [m('fsd/346692', 0.4, 1.2), m('fsd/346693', 0.7, 1.6), m('fsd/346694', 0.35, 1.3), m('fsd/346695', 0.55, 1.2)],
    # Fond du monde : boucles (fin fondue dans le début)
    'fond-vent-a': [m('fsd/180328', 0, 6.6)],
    'fond-eau-a': [m('fsd/55041', 0, 14)],
    # La radio sans émission : de l'eau qui coule, très régulière, réduite à la bande d'un petit haut-parleur (`HAUT_PARLEUR`)
    'fond-radio-a': [m('fsd/184622', 4.6, 12.6)],
    # Fond du monde : le bois et la tôle qui travaillent
    'travail-bois-a': [m('fsd/159645', 0.6, 1.15), m('fsd/159645', 1.2, 2.3), m('fsd/159645', 3.7, 5.0), m('fsd/159645', 5.5, 6.6)],
    'travail-tole-a': [m('fsd/399453', 0.1, 3.4)],
    # Bruits rares
    'rare-choc-a': [m('fsd/217796', 0.65, 1.6)],
    'rare-grincement-a': [m('fsd/399449', 0, 3.2)],
    'rare-animal-a': [m('fsd/398734', 0.9, 3.6)],
    'rare-orage-a': [m('fsd/414064', 0.2, 13.0)],
    # Les vagues : un coup de gong au début, une nappe à la fin
    'vague-debut-a': [[('gong', ('fsd/235459', 0, 6.8))], [('gong', ('fsd/235459', 7.4, 14.6))], [('gong', ('fsd/235459', 15.4, 21.8))]],
    'vague-fin-a': [m('musique/yamaha.flac', 0, 9)],
    # La partie gagnée : le même gong, trois coups pressés, le dernier sonne
    'victoire-a': [[('couches', [couche('fsd/235459', 15.6, 0, 0.8, 25), couche('fsd/235459', 7.58, -4, 0.8, 25, retard=0.8), couche('fsd/235459', 0.11, -3, 1.5, 14, retard=1.6)], 5.5)]],
}

# Sonie visée (les 400 ms les plus fortes, pondérées comme l'oreille). La crête ne dépasse jamais -1 dB : un son bref reste donc plus
# faible. La sonie obtenue par chaque fichier est écrite dans src/son/sonies.json, et le moteur rattrape la différence.
CIBLE = -20

# Un tir dure TIR secondes au plus.
TIR = 0.7

# Les fréquences qu'un vieux petit haut-parleur laisse passer.
HAUT_PARLEUR = 1000, 4000

_lus = {}
BANQUE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'son', 'sons')


def lire(nom):
    if nom not in _lus:
        chemin = os.path.join(BANQUE, nom[7:] + '.ogg') if nom.startswith('banque/') else os.path.join(origine, nom if os.path.splitext(nom)[1] else nom + ('.mp3' if nom.startswith('zer0sol') else '.wav'))
        _lus[nom] = aud.Sound(chemin).rechannel(1).resample(F).data()[:, 0].astype(np.float64)
    return _lus[nom]


def attaques(x, combien=5):
    """Les pas les plus francs d'une course : attaques séparées, triées par écart au-dessus de ce qui les précède."""
    h = F // 200
    e = np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1) + 1e-12)
    monte = np.array([e[k] / (e[max(0, k - 8) : k].mean() + 1e-9) if k > 8 else 0 for k in range(len(e))])
    monte[e < np.percentile(e, 90)] = 0
    choisis = []
    for k in np.argsort(-monte):
        if len(choisis) == combien:
            break
        if all(abs(k - c) > 60 for c in choisis) and k * h < len(x) - F:
            choisis.append(int(k))
    return [k * h / F for k in sorted(choisis)]


def attaque(x, debut):
    """Le premier échantillon du coup qui part vers `debut`, 2 ms avant son attaque."""
    d = max(0, int((debut - 0.05) * F))
    fenetre = np.abs(x[d : d + F // 5])
    return max(0, d + int(np.argmax(fenetre > 0.1 * fenetre.max())) - F // 500)


def passe_bas(x, coupure):
    """Second ordre, « Audio EQ Cookbook », Q de 0,707."""
    n = len(x) * 2
    w = 2 * np.pi * coupure / F
    a = np.sin(w) / np.sqrt(2)
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    h = (1 - np.cos(w)) / 2 * (1 + z) ** 2 / (1 + a - 2 * np.cos(w) * z + (1 - a) * z**2)
    return np.fft.irfft(np.fft.rfft(x, n) * h, n)[: len(x)]


def superposer(couches, duree=TIR):
    """Un tir, une explosion : ses couches, chacune ramenée à l'énergie de la première plus ses décibels."""
    total, repere = np.zeros(int(duree * F)), None
    for c in couches:
        x = lire(c['source'])
        x = x[attaque(x, c['debut']) :][: int(duree * F * c['vitesse']) + 2]
        x = np.interp(np.arange(0, len(x) - 1, c['vitesse']), np.arange(len(x)), x)[: len(total)]
        x = x - x.mean()
        if c['bas']:
            x = passe_bas(x, c['bas'])
        x *= 10 ** (-c['chute'] * np.maximum(0, np.arange(len(x)) / F - c['garde']) / 20)
        energie = np.sqrt((x**2).sum())
        repere = repere or energie
        r = int(c['retard'] * F)
        x = x[: len(total) - r]
        total[r : r + len(x)] += x * repere / energie * 10 ** (c['db'] / 20)
    return total


def poser(prises, duree):
    """Des bouts posés à leur instant : (source, début, fin, vitesse, quand, LUFS par rapport aux autres)."""
    total = np.zeros(int(duree * F))
    for source, debut, fin, vitesse, quand, lufs in prises:
        x = morceau(source, debut, fin, vitesse)
        x *= 10 ** ((lufs - 20 - niveau(x)) / 20)
        r = int(quand * F)
        x = x[: len(total) - r]
        total[r : r + len(x)] += x
    return total


def glisser(barillet, sifflement, cri, vent, chaine):
    """La descente au câble : des bouts tenus en boucle, lus d'autant plus vite que le joueur glisse vite, un freinage, l'arrêt au mur."""
    n = int(5.6 * F)  # la glisse du jeu dure 5,5 s (`DUREES`, src/jeu/histoire.ts)
    t = np.arange(n) / F
    freine = np.clip((t / 5.5 - 0.8) / 0.2, 0, 1)
    allure = (0.3 + 0.7 * np.minimum(1, t / 5.5 / 0.55)) * (1 - 0.8 * freine**2 * (3 - 2 * freine))

    def tenu(nom, a, b, lente, rapide, db, fondu, tremble=1.0):
        """Le bout de a à b, à force égale, à `lente` à l'arrêt et à `rapide` à pleine vitesse, à `db`."""
        x = lire(nom)[int(a * F) : int(b * F)]
        x = x - x.mean()
        force = np.sqrt(np.maximum(passe_bas(np.pad(x**2, 4800, 'edge'), 12)[4800:-4800], 0))
        x = boucler(x / (force + 0.15 * x.std()), fondu)
        y = np.interp(np.cumsum(lente + (rapide - lente) * allure) % (len(x) - 1), np.arange(len(x)), x)
        return y / y.std() * 10 ** (db / 20) * tremble

    # Le câble n'est pas lisse.
    grain = passe_bas(np.random.default_rng(3).standard_normal(n), 14)
    grain = 1 + 0.35 * grain / grain.std()
    x = tenu(barillet, 0.12, 0.55, 0.28, 0.7, -10, 0.05, grain) + tenu(sifflement, 0.22, 0.72, 0.45, 1.0, -10, 0.12, grain)
    x += tenu(cri, 1.0, 1.75, 0.6, 1.25, -9, 0.1, grain) + tenu(vent, 1, 6, 1.2, 3.2, -14, 0.5)
    x *= (0.45 + 0.55 * allure) * np.minimum(1, t / 0.06)
    frein = lire(cri)[int(0.3 * F) : int(1.6 * F)][: n - int(4.45 * F)]
    y = np.zeros(n)
    y[int(4.45 * F) :][: len(frein)] = frein * np.hanning(len(frein))
    x += y / y.std() * 10 ** (-16 / 20)
    x *= 0.09 / x.std()
    x[-F // 4 :] *= np.linspace(1, 0, F // 4)
    arret = lire(chaine)[int(0.05 * F) : int(0.5 * F)]
    arret = np.interp(np.arange(0, len(arret) - 1, 0.9), np.arange(len(arret)), arret)[: n - int(5.32 * F)]
    x[int(5.32 * F) :][: len(arret)] += arret / np.abs(arret).max() * 0.32 * np.linspace(1, 0, len(arret))
    return x


def sonner(source, debut, fin):
    """Le gong de la place : la résonance tenue après le coup, plus claire, et une seule réponse de la place, qui vient de loin."""
    x = lire(source)[int(debut * F) : int(fin * F)].copy()
    x[-int(0.8 * F) :] *= np.linspace(1, 0, int(0.8 * F)) ** 2
    x *= 10 ** (9 * np.clip((np.arange(len(x)) / F - 0.05) / 1.2, 0, 1) / 20)
    n = len(x) * 2
    q = np.fft.rfftfreq(n, 1 / F)
    x = np.fft.irfft(np.fft.rfft(x, n) * 10 ** (16 * np.clip(np.log2(np.maximum(q, 1) / 200), 0, 1) / 20), n)[: len(x)]
    x = np.pad(x, (0, F))
    place = np.random.default_rng(3).standard_normal(int(1.6 * F)) * np.exp(-4.3 * np.arange(int(1.6 * F)) / F)
    place = passe_bas(place / np.sqrt((place**2).sum()), 2000)
    tard = np.pad(x, (int(0.22 * F), 0))[: len(x)] * 10 ** (-13 / 20)
    return x + np.fft.irfft(np.fft.rfft(tard, 2 * n) * np.fft.rfft(place, 2 * n), 2 * n)[: len(x)]


def morceau(source, debut, fin=None, vitesse=1.0):
    if source == 'souffle':
        # Un geste vif : un bout de vent accéléré, qui enfle et retombe.
        nom, a, b = debut
        x = lire(nom)[int(a * F) : int(b * F)]
        x = (x - x.mean()) * np.hanning(len(x)) ** 2
    elif source == 'couches':
        x = superposer(debut, fin or TIR)
    elif source == 'pose':
        x = poser(debut, fin)
    elif source == 'glisse':
        x = glisser(*debut)
    elif source == 'gong':
        x = sonner(*debut)
    else:
        x = lire(source)[max(0, int(debut * F)) : int(fin * F)].copy()
        x -= x.mean()
    if vitesse != 1:
        x = np.interp(np.arange(0, len(x) - 1, vitesse), np.arange(len(x)), x)
    entree, sortie_ = min(F // 500, len(x) // 4), min(int(0.12 * F), len(x) // 3)
    x[:entree] *= np.linspace(0, 1, entree)
    x[-sortie_:] *= np.linspace(1, 0, sortie_) ** 2
    return x


def ponderer(x):
    """Pondération K (ITU-R BS.1770-4, coefficients à 48 kHz), par la réponse en fréquence des deux filtres."""
    n = len(x) * 2
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    h1 = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z**2) / (1 - 1.69065929318241 * z + 0.73248077421585 * z**2)
    h2 = (1 - 2 * z + z**2) / (1 - 1.99004745483398 * z + 0.99007225036621 * z**2)
    return np.fft.irfft(np.fft.rfft(x, n) * h1 * h2, n)[: len(x)]


def niveau(x, boucle=False):
    """Sonie en LUFS : des 400 ms les plus fortes, ou de toute la durée pour une boucle (une rafale n'y compte pas plus que le reste)."""
    p = ponderer(x) ** 2
    if boucle:
        return -0.691 + 10 * np.log10(p.mean() + 1e-12)
    c = np.concatenate([[0], np.cumsum(p)])
    w = min(len(p), int(0.4 * F))
    return -0.691 + 10 * np.log10((c[w:] - c[:-w]).max() / (0.4 * F) + 1e-12)


def boucler(x, fondu=1.5):
    """Boucle sans raccord audible : la fin se fond dans le début, à puissance constante."""
    n = int(fondu * F)
    t = np.linspace(0, np.pi / 2, n)
    y = x[: len(x) - n].copy()
    y[:n] = y[:n] * np.sin(t) + x[-n:] * np.cos(t)
    return y


if __name__ == '__main__':
    origine, *seulement = sys.argv[sys.argv.index('--') + 1 :]
    sortie = BANQUE
    os.makedirs(sortie, exist_ok=True)
    total = 0
    registre = os.path.join(sortie, '..', 'sonies.json')
    sonies = json.load(open(registre, encoding='utf-8')) if seulement and os.path.exists(registre) else {}
    for nom, variantes in SONS.items():
        if seulement and not nom.startswith(tuple(seulement)):
            continue
        for rang, variante in enumerate(variantes() if callable(variantes) else variantes, 1):
            parties = [np.zeros(int(p[1] * F)) if p[0] is None else morceau(*p) for p in variante]
            x = np.concatenate(parties)
            if nom.startswith('fond-feu'):
                x = boucler(x - x.mean(), 0.8)
            elif nom.startswith('fond-'):
                source, debut, fin = variante[0]
                brut = lire(source)[int(debut * F) : int(fin * F)]
                if nom.startswith('fond-radio'):
                    grave, aigu = HAUT_PARLEUR
                    brut = passe_bas(brut, aigu)
                    for _ in range(2):
                        brut = brut - passe_bas(brut, grave)
                x = boucler(brut - brut.mean())
            if nom.startswith('vague-fin'):
                # La nappe monte, puis s'éteint en trois secondes.
                x[:F] *= np.linspace(0, 1, F)
                x[-3 * F :] *= np.linspace(1, 0, 3 * F) ** 2
            gain = min(10 ** ((CIBLE - niveau(x)) / 20), CRETE / np.abs(x).max())
            x *= gain
            chemin = os.path.join(sortie, f'{nom}{rang}.ogg')
            aud.Sound.buffer(x.astype(np.float32).reshape(-1, 1), F).write(chemin, F, 1, aud.FORMAT_FLOAT32, aud.CONTAINER_OGG, aud.CODEC_VORBIS, DEBIT)
            sonies[f'{nom}{rang}'] = round(float(niveau(x, nom.startswith('fond-'))), 1)
            poids = os.path.getsize(chemin)
            total += poids
            print(f'{nom}{rang} | {len(x) / F:.2f} s | gain {20 * np.log10(gain):+.1f} dB | {niveau(x):.1f} LUFS | crête {20 * np.log10(np.abs(x).max()):.1f} | {poids} o')
    with open(registre, 'w', encoding='utf-8', newline='\n') as fichier:
        json.dump(dict(sorted(sonies.items())), fichier, indent=2)
        fichier.write('\n')
    print(f'TOTAL {total} octets')
