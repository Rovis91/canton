# Découpe un album en morceaux pour les haut-parleurs (#82) : aux blancs, en mono, au même niveau, réduits à la bande qu'un haut-parleur
# rend. L'original n'est que lu. `radio/` est ignoré par git : la musique n'entre dans le dépôt qu'avec sa source et sa licence (docs/SONS.md).
#
#   python -I outils/radio.py "<album>" radio        (demande numpy et soundfile)
import os
import sys

import numpy as np
import soundfile as sf

SEUIL, BLANC = -42, 3.5  # dB (les craquements du disque restent dessous) ; secondes : plus court, c'est une pause dans une chanson
BANDE, F = (300, 4500), 16000  # hertz ; la cadence est celle de src/jeu/radio.ts
NIVEAU = -20  # dB ; src/son/nasillard.ts compte dessus

album, dossier = sys.argv[1:]
h = sf.SoundFile(album)
f0, t = h.samplerate, h.samplerate // 20
blocs = [b.mean(1) for b in h.blocks(t * 200, dtype='float32', always_2d=True)]
e = np.concatenate([10 * np.log10((b[: len(b) // t * t].reshape(-1, t) ** 2).mean(1) + 1e-12) for b in blocs])
del blocs
calme = np.array([np.median(e[max(0, i - 15) : i + 15]) for i in range(len(e))]) < SEUIL
bords = np.flatnonzero(np.diff(np.r_[0, calme.astype(int), 0])) / 20
blancs = []
for a, b in zip(bords[::2], bords[1::2]):
    if blancs and a - blancs[-1][1] < 3:  # un craquement au milieu d'un blanc
        blancs[-1][1] = b
    else:
        blancs.append([a, b])
blancs = [b for b in blancs if b[1] - b[0] >= BLANC]
# Un album sans blanc au début ou à la fin garde quand même sa première et sa dernière chanson.
if not blancs or blancs[0][0] > 3:
    blancs.insert(0, [0, 0.5])
if len(e) / 20 - blancs[-1][1] > 3:
    blancs.append([len(e) / 20 - 0.8, len(e) / 20])

os.makedirs(dossier, exist_ok=True)
for rang, ((_, a), (b, _)) in enumerate(zip(blancs, blancs[1:]), 1):
    h.seek(int((a - 0.5) * f0))
    x = h.read(int((b + 0.8 - a + 0.5) * f0), dtype='float32', always_2d=True).mean(1)
    n = round(len(x) * F / f0)
    s = np.fft.rfft(x)[: n // 2 + 1]
    q = np.arange(len(s)) * f0 / len(x)
    s = s / np.sqrt(1 + (BANDE[0] / np.maximum(q, 1)) ** 6) / np.sqrt(1 + (q / BANDE[1]) ** 12)
    y = np.fft.irfft(s, n) * n / len(x)
    p = (y[: n // 800 * 800].reshape(-1, 800) ** 2).mean(1)
    p = p[p > 1e-5]
    y *= 10 ** (NIVEAU / 20) / np.sqrt(p[p > p.mean() / 10].mean())  # le niveau de la musique, sans ses silences
    y = np.where(np.abs(y) > 0.7, np.sign(y) * (0.7 + 0.25 * np.tanh((np.abs(y) - 0.7) / 0.25)), y)
    rampe = np.linspace(0, 1, F // 5)
    y[: len(rampe)] *= rampe
    y[-len(rampe) :] *= rampe[::-1]
    chemin = os.path.join(dossier, f'{rang:02d}.ogg')
    with sf.SoundFile(chemin, 'w', F, 1, format='OGG', subtype='VORBIS', compression_level=0.8) as o:
        for j in range(0, n, 4096):  # d'un seul bloc, l'encodeur plante sur un long morceau
            o.write(y[j : j + 4096])
    print(f'{chemin} | de {a:.1f} à {b:.1f} s | {n / F:.1f} s | {os.path.getsize(chemin) / 1e6:.2f} Mo')
