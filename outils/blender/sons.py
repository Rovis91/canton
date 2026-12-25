# Découpe les tirs candidats de l'échantillon (E3) dans les prises d'origine : un tir par fichier,
# mono, 48 kHz, 16 bits, crête à -1 dB. Aucune synthèse : découpe, mélange des canaux, niveau, fondu de fin.
# Les prises viennent toutes de The Free Firearm Sound Library (CC0, docs/SONS.md), dont l'archive (194 Mo) n'est pas
# dans le dépôt : https://opengameart.org/sites/default/files/Prepared%20SFX%20Library.7z, à extraire avec 7-Zip.
#
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup ^
#       --python outils/blender/sons.py -- "<dossier extrait>\Prepared SFX Library"
#
# Blender sert ici de lecteur de sons (module aud) : Python seul ne sait plus rééchantillonner (audioop retiré en 3.13).
import os
import sys
import wave

import aud
import numpy as np

FREQUENCE = 48000
CRETE = 10 ** (-1 / 20)
FONDU = 0.25  # secondes de fondu à la fin : la queue du tir est plus longue que la découpe

# fichier de sortie : (prise d'origine dans l'archive, durée gardée en secondes). Le premier tir de la prise est pris.
TIRS = {
    'pistolet-a': ('Walther PPQ/X_39P.wav', 0.9),  # Walther PPQ 9 mm, micro proche
    'pistolet-b': ('1911/A_42P.wav', 0.9),  # 1911 calibre .45, micro proche
    'pistolet-c': ('Bersa/F_47P.wav', 0.9),  # Bersa .380, micro proche
    'pompe-a': ('Nova/O_21P.wav', 1.4),  # Benelli Nova calibre 12, micro proche
    'pompe-b': ('Model 12/K_22P.wav', 1.4),  # Winchester Model 12 calibre 12, micro proche
    'pompe-c': ('Nova/O_17P.wav', 1.4),  # Benelli Nova, micro à mi-distance
}

origine = sys.argv[sys.argv.index('--') + 1]
sortie = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'echantillon', 'sons')
os.makedirs(sortie, exist_ok=True)

for nom, (prise, duree) in TIRS.items():
    son = aud.Sound(os.path.join(origine, prise)).rechannel(1).resample(FREQUENCE)
    signal = son.data()[:, 0].astype(np.float64)
    # Le premier tir : le premier échantillon au-dessus de 35 % de la crête de la prise. Son attaque : dans le dixième de
    # seconde qui précède, le premier échantillon au-dessus de 10 % de la crête du tir ; on garde 2 ms avant.
    fort = int(np.argmax(np.abs(signal) > 0.35 * np.abs(signal).max()))
    debut = max(0, fort - FREQUENCE // 10)
    fenetre = np.abs(signal[debut : debut + FREQUENCE // 2])
    attaque = debut + int(np.argmax(fenetre > 0.1 * fenetre.max()))
    depart = max(0, attaque - FREQUENCE // 500)
    tir = signal[depart : depart + int(duree * FREQUENCE)].copy()
    # Ce que la prise d'origine touchait déjà du plafond : la saturation ne se rattrape pas, on la compte.
    plafond = int(np.sum(np.abs(tir) >= 0.999))
    queue = int(FONDU * FREQUENCE)
    tir[-queue:] *= np.linspace(1, 0, queue) ** 2
    tir *= CRETE / np.abs(tir).max()
    with wave.open(os.path.join(sortie, nom + '.wav'), 'wb') as fichier:
        fichier.setnchannels(1)
        fichier.setsampwidth(2)
        fichier.setframerate(FREQUENCE)
        fichier.writeframes((tir * 32767).round().astype('<i2').tobytes())
    print(f'{nom}: {prise}, pris à {depart / FREQUENCE:.3f} s, {len(tir) / FREQUENCE:.2f} s, '
          f'{plafond} échantillons au plafond dans la prise d\'origine')
