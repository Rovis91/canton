# Découpe la banque de sons (src/son/sons/) dans les enregistrements d'origine. Aucune synthèse : découpe, mélange des canaux,
# vitesse, montage bout à bout, niveau, fondus. Sources, auteurs et licences : docs/SONS.md, « Banque de sons ».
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
#   zer0sol/<nom>.mp3           « Shotgun reload sound effects » de zer0_sol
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
AK, AR, SKS = 'ffsl/AK-47/C_28P', 'ffsl/AR-15/D_32P', 'ffsl/SKS/U_14P'


def m(source, *bornes):
    """Une variante d'un seul morceau."""
    return [(source, *bornes)]


def pas(source, debuts, duree):
    """Une variante par pas : l'attaque relevée, 10 ms avant, `duree` après. Une course ('course') : les pas les plus francs."""
    if debuts == 'course':
        return lambda: pas(source, attaques(lire(source)), duree)
    return [m(source, d - 0.01, d + duree) for d in debuts]


SONS = {
    # Armes : premier tir net de chaque prise, micro proche
    'tir-pistolet-a': [m('ffsl/Walther PPQ/X_39P', 'tir', 0.9)],
    'tir-pistolet-b': [m('ffsl/1911/A_42P', 'tir', 0.9)],
    'tir-pistolet-c': [m('ffsl/Bersa/F_47P', 'tir', 0.9)],
    'tir-pompe-a': [m('ffsl/Nova/O_21P', 'tir', 1.3)],
    'tir-pompe-b': [m('ffsl/Model 12/K_22P', 'tir', 1.3)],
    'tir-pompe-c': [m('ffsl/Nova/O_17P', 'tir', 1.3)],
    'tir-assaut-a': [m(AK, 'tir', 0.8)],
    'tir-assaut-b': [m(AR, 'tir', 0.8)],
    'tir-assaut-c': [m(SKS, 'tir', 0.8)],
    # Rechargement. Pistolet : montage de vrais bruits de métal, faute d'enregistrement libre (docs/SONS.md)
    'recharge-pistolet-a': [[('fsd/431533', 1.68, 1.95), (None, 0.35), ('fsd/328768', 0.24, 0.55), (None, 0.2), ('zer0sol/Rack', 0.6, 1.05, 1.35)]],
    'recharge-pistolet-b': [[('fsd/431533', 6.18, 6.4), (None, 0.4), ('fsd/431533', 6.5, 6.8), (None, 0.25), ('fsd/145209', 7.34, 7.65, 1.3)]],
    'recharge-pompe-a': [m('zer0sol/4 Shell Reload', 0, 4.99)],
    'recharge-pompe-b': [m('fsd/145209', 1.2, 5.4)],
    # Pas du joueur
    'pas-pierre-a': pas('fsd/273116', 'course', 0.26),
    'pas-pierre-b': [m('fsd/422756', 0.02, 0.4), m('fsd/422756', 0.49, 0.6), m('fsd/422762', 0.02, 0.3), m('fsd/422762', 0.34, 0.45)],
    'pas-pierre-c': pas('fsd/273117', 'course', 0.26),
    'pas-bois-a': pas('fsd/273399', 'course', 0.26),
    'pas-bois-b': pas('fsd/405112', [0.14, 1.14, 3.16, 6.5, 7.33], 0.4),
    'pas-bois-c': pas('fsd/273409', 'course', 0.26),
    'pas-eau-a': [m('fsd/249930', 0.68, 1.05), m('fsd/249930', 1.78, 2.18), m('fsd/249930', 2.42, 2.67)],
    'pas-eau-b': pas('fsd/404472', [0.91, 1.97, 3.08, 5.25, 6.28], 0.4),
    'pas-sable-a': pas('fsd/431893', [0.18, 1.46, 2.61, 4.53, 7.0], 0.3),
    'pas-sable-b': pas('fsd/353799', [0.33, 1.32, 2.28, 4.18, 5.15], 0.42),
    'pas-verre-a': [*pas('fsd/208696', [2.15, 2.55, 3.62], 0.4), m('fsd/208696', 4.22, 4.51)],
    'pas-verre-b': pas('fsd/51734', [0.57, 1.75], 0.6),
    # Pas des goules
    'goule-pas-pierre-a': [m('fsd/221650', 0.6, 2.4), m('fsd/221650', 2.8, 4.7), m('fsd/221650', 5.05, 6.8), m('fsd/221650', 7.35, 9.2)],
    'goule-pas-pierre-b': pas('fsd/273102', 'course', 0.4),
    'goule-pas-bois-a': [*pas('fsd/273384', [0.76, 3.93, 8.58, 12.79], 0.6), m('fsd/273384', 7.01, 7.4), m('fsd/273384', 9.42, 9.9)],
    'goule-pas-bois-b': [m('fsd/428981', 0.6, 1.3), m('fsd/428981', 1.35, 2.0), m('fsd/428981', 2.02, 2.55)],
    # Voix des goules
    'goule-repos-a': [m('fsd/426229', 1.45, 4.2), m('fsd/426229', 4.2, 6.95), m('fsd/426229', 6.95, 9.6)],
    'goule-repos-b': [m('fsd/205012', 0, 2.8), m('fsd/205012', 2.8, 5.3), m('fsd/205012', 5.3, 7.9)],
    'goule-repos-c': [m('fsd/202066', 1.3, 3.05), m('fsd/202066', 3.05, 4.4), m('fsd/202066', 5.2, 6.6)],
    'goule-alerte-a': [m('fsd/340940', 0, 3.15)],
    'goule-alerte-b': [m('fsd/104029', 0.05, 2.6), m('fsd/104030', 0.9, 4.2), m('fsd/104032', 0.1, 3.4)],
    'goule-alerte-c': [m('fsd/196718', 0.1, 2.3), m('fsd/196721', 0.1, 3.8), m('fsd/196723', 0, 3.6)],
    'goule-attaque-a': [m('fsd/196720', 0.15, 1.15)],
    'goule-attaque-b': [m('fsd/389617', 0, 1.3)],
    'goule-attaque-c': [m('fsd/218893', 1.84, 2.4)],
    'goule-mort-a': [m('fsd/171758', 0.25, 3.9)],
    'goule-mort-b': [m('fsd/345450', 0, 1.8)],
    # Coups
    'goule-touchee-a': [m('fsd/148972', 0.1, 0.6)],
    'goule-touchee-b': pas('fsd/395375', [0.27, 1.79, 5.27, 16.62], 0.25),
    'goule-touchee-c': pas('fsd/413292', [0.58, 4.87, 8.34, 10.82], 0.25),
    'joueur-touche-a': [m('fsd/218894', 2.3, 2.9), m('fsd/218894', 4.0, 4.7), m('fsd/218894', 8.0, 8.5), m('fsd/218894', 9.2, 9.7)],
    'joueur-touche-b': [m('fsd/256603', 0.25, 1.0), m('fsd/256603', 3.6, 4.35), m('fsd/256603', 6.95, 7.7)],
    'joueur-touche-c': [m('fsd/221543', 0.24, 0.9)],
    # Barricade
    'barricade-coup-a': [m('fsd/164566', 0.08, 1.1), m('fsd/164568', 0.08, 0.8), m('fsd/164571', 0.08, 0.95)],
    'barricade-coup-b': pas('fsd/412857', [1.0, 1.6, 2.21, 2.51], 0.28),
    'barricade-casse-a': [m('fsd/183453', 0, 1.6)],
    'barricade-casse-b': [m('fsd/109359', 0.98, 2.5)],
    'barricade-casse-c': [m('fsd/349267', 0.15, 1.4)],
    # Chute d'un corps
    'chute-corps-a': [m('fsd/346692', 0.4, 1.2), m('fsd/346693', 0.7, 1.6), m('fsd/346694', 0.35, 1.3), m('fsd/346695', 0.55, 1.2)],
    'chute-corps-b': [m('fsd/187136', 0.28, 1.0)],
    'chute-corps-c': [m('fsd/389665', 0.4, 1.4)],
    # Fond du monde : boucles (fin fondue dans le début)
    'fond-vent-a': [m('fsd/422859', 1.0, 9.8)],
    'fond-vent-b': [m('fsd/180328', 0, 6.6)],
    'fond-eau-a': [m('fsd/184622', 0, 16.3)],
    'fond-eau-b': [m('fsd/55041', 0, 19.8)],
    'fond-eau-c': [m('fsd/350755', 0, 7.2)],
    # Fond du monde : le bois et la tôle qui travaillent
    'travail-bois-a': [m('fsd/159645', 0.6, 1.15), m('fsd/159645', 1.2, 2.3), m('fsd/159645', 3.7, 5.0), m('fsd/159645', 5.5, 6.6)],
    'travail-bois-b': [m('fsd/104096', 0, 2.2), m('fsd/104098', 0.15, 2.0)],
    'travail-tole-a': [m('fsd/421154', 1.0, 3.5), m('fsd/421154', 7.0, 9.0), m('fsd/421154', 13.0, 16.0)],
    'travail-tole-b': [m('fsd/399453', 0.1, 3.4)],
    'travail-tole-c': [m('fsd/104367', 0.1, 2.4), m('fsd/104367', 2.4, 5.2)],
    # Bruits rares
    'rare-choc-a': [m('fsd/217796', 0.65, 1.6)],
    'rare-choc-b': [m('fsd/426587', 1.7, 3.4)],
    'rare-choc-c': [m('fsd/415333', 0.25, 5.0)],
    'rare-grincement-a': [m('fsd/399449', 0, 3.2)],
    'rare-animal-a': [m('fsd/67356', 0.55, 2.0), m('fsd/67356', 2.6, 4.5)],
    'rare-animal-b': [m('fsd/398734', 0.9, 3.6)],
    'rare-orage-a': [m('fsd/414064', 0.2, 13.0)],
}

# Sonie visée (les 400 ms les plus fortes, pondérées comme l'oreille). La crête ne dépasse jamais -1 dB : un son bref reste donc plus
# faible. La sonie obtenue par chaque fichier est écrite dans src/son/sonies.json, et le moteur rattrape la différence.
CIBLE = -20

_lus = {}


def lire(nom):
    if nom not in _lus:
        chemin = os.path.join(origine, nom + ('.mp3' if nom.startswith('zer0sol') else '.wav'))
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


def morceau(source, debut, fin, vitesse=1.0):
    x = lire(source)
    if debut == 'tir':
        fort = int(np.argmax(np.abs(x) > 0.35 * np.abs(x).max()))
        d = max(0, fort - F // 10)
        fenetre = np.abs(x[d : d + F // 2])
        depart = max(0, d + int(np.argmax(fenetre > 0.1 * fenetre.max())) - F // 500)
        x = x[depart : depart + int(fin * F)].copy()
    else:
        x = x[max(0, int(debut * F)) : int(fin * F)].copy()
    if vitesse != 1:
        x = np.interp(np.arange(0, len(x) - 1, vitesse), np.arange(len(x)), x)
    x -= x.mean()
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
    sortie = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'son', 'sons')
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
            if nom.startswith('fond-'):
                source, debut, fin = variante[0]
                brut = lire(source)[int(debut * F) : int(fin * F)]
                x = boucler(brut - brut.mean())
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
