# Ce que `fabriquer.py -- --partiel` garde d'une fois sur l'autre : la lumière brute du dernier calcul, et la place de chaque pose dedans.
# Rangé dans le dossier .git commun à toutes les copies de travail : chacune repart du dernier calcul, de qui qu'il soit. Rien n'y est à livrer.
import hashlib, json, os, subprocess, sys
import numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'style'))
from reglages import LUMIERE, TEINTES                         # noqa: E402

# À augmenter quand le calcul change dans cuisson.py ou fabriquer.py : l'ancienne lumière ne sert plus.
VERSION = 1
VERS = np.array(LUMIERE['soleil']['vers'], np.float64)


def dossier(taille, passes):
    """Un dossier par finesse : un brouillon n'écrase pas le vrai calcul."""
    git = subprocess.run(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], cwd=os.path.dirname(os.path.abspath(__file__)), capture_output=True, text=True, check=True).stdout.strip()
    return os.path.join(git, 'canton-lumiere', '%d-%d' % (taille, passes))


def signer(*choses):
    h = hashlib.sha1()
    for c in choses:
        h.update(c.tobytes() if isinstance(c, np.ndarray) else json.dumps(c, sort_keys=True).encode())
    return h.hexdigest()[:16]


def reglages(*autres):
    """Ce qui change la lumière partout : seul un calcul complet le suit."""
    return signer(VERSION, LUMIERE, TEINTES, *autres)


def cles(poses, tables):
    """La clé de chaque pose : la forme de son modèle, sa place, sa teinte. Même clé, même objet au même endroit."""
    formes = {nom: signer(t['P'], t['uv0'], t['mat'], t['ch'], np.array(t['tailles'], np.float64)) for nom, t in tables.items()}
    vues, sortie = {}, []
    for p in poses:
        c = '%s %s %.3f %.3f %.3f %.2f %s %s' % (p.objet, formes[p.objet], p.x, p.y, p.z, p.cap, ','.join('%.4f' % e for e in p.etire), p.peinture)
        vues[c] = vues.get(c, 0) + 1
        sortie.append('%s #%d' % (c, vues[c]))
    return sortie


def zone(boite, lampe=False):
    """Jusqu'où un objet posé ou ôté change la lumière : autour de lui, d'autant plus loin qu'il est gros, et là où tombe son ombre,
    jusqu'au sol même quand il est posé à l'étage."""
    bas, haut = np.array(boite[:3], np.float64), np.array(boite[3:], np.float64)
    loin = 8.0 if lampe else min(10.0, max(1.5, 2 * float((haut - bas).max())))
    ombre = -VERS / VERS[1] * max(0.0, haut[1])
    au_sol = np.array((bas[0], min(bas[1], 0.0), bas[2]))
    return np.minimum(au_sol, au_sol + ombre * (1, 0, 1)) - loin, np.maximum(haut, haut + ombre * (1, 0, 1)) + loin


def lire(ou, signature):
    """Le dernier calcul, ou la raison pour laquelle il ne peut pas servir."""
    try:
        with open(os.path.join(ou, 'base.json'), encoding='utf8') as f:
            base = json.load(f)
    except FileNotFoundError:
        return None, 'aucun calcul complet gardé à cette finesse'
    if base['reglages'] != signature:
        return None, 'un réglage de lumière, une teinte ou une matière a changé'
    with np.load(os.path.join(ou, base['fichier'])) as f:
        base['image'], base['sondes'] = f['image'], (f['sondes'], f['dedans'])
    return base, None


def garder(ou, signature, dens, cles_, boites, places, tailles, image, sondes):
    """Les images d'abord, sous un nom neuf, puis base.json qui les désigne : arrêté au milieu, l'ancien calcul reste entier."""
    os.makedirs(ou, exist_ok=True)
    fichier = 'lumiere-%s.npz' % signer(signature, dens, cles_)
    np.savez(os.path.join(ou, 'neuf.npz'), image=image, sondes=sondes[0], dedans=sondes[1])
    os.replace(os.path.join(ou, 'neuf.npz'), os.path.join(ou, fichier))
    base = {'reglages': signature, 'dens': dens, 'fichier': fichier,
            'poses': {c: [[round(float(v), 3) for v in b], [int(v) for v in (*p, *t)]] for c, b, p, t in zip(cles_, boites, places, tailles)}}
    with open(os.path.join(ou, 'base.json.neuf'), 'w', encoding='utf8') as f:
        json.dump(base, f)
    os.replace(os.path.join(ou, 'base.json.neuf'), os.path.join(ou, 'base.json'))
    for f in os.listdir(ou):
        if f.startswith('lumiere-') and f != fichier:
            os.remove(os.path.join(ou, f))


def comparer(base, cles_, boites, tailles, lampes):
    """(rangs des poses à recuire, zones touchées) entre le dernier calcul et maintenant. Un objet déplacé compte à ses deux places."""
    ici = set(cles_)
    changees = [(b, c.split(' ', 1)[0]) for c, b in zip(cles_, boites) if c not in base['poses']]
    changees += [(b, c.split(' ', 1)[0]) for c, (b, _) in base['poses'].items() if c not in ici]
    zones = [zone(b, nom in lampes) for b, nom in changees]
    B = np.array(boites, np.float64)
    refaire = np.array([c not in base['poses'] or tuple(base['poses'][c][1][2:]) != tuple(t) for c, t in zip(cles_, tailles)])
    for bas, haut in zones:
        refaire |= ((B[:, :3] <= haut) & (B[:, 3:] >= bas)).all(1)
    return np.flatnonzero(refaire).tolist(), zones, len(changees)


if __name__ == '__main__':                                      # python outils/blender/decor/partiel.py : l'essai de ce fichier, sans Blender
    boite = lambda x, z, c=0.5: [x - c, 0, z - c, x + c, 2 * c, z + c]
    base = {'poses': {'caisse a #1': [boite(10, 10), [0, 0, 8, 8]], 'mur b #1': [boite(11, 10), [8, 0, 8, 8]], 'mur c #1': [boite(60, 60), [16, 0, 8, 8]], 'mur d #1': [boite(40, 10), [24, 0, 8, 8]]}}
    noms, ou = ['caisse a2 #1', 'mur b #1', 'mur c #1', 'mur d #1'], [boite(40, 11), boite(11, 10), boite(60, 60), boite(40, 10)]
    tailles = [(8, 8)] * 4
    assert comparer(base, list(base['poses']), [b for b, _ in base['poses'].values()], tailles, ()) == ([], [], 0)      # rien n'a bougé : rien à refaire
    assert comparer(base, noms, ou, tailles, ())[0::2] == ([0, 1, 3], 2)                                                 # déplacé : lui, ses anciens voisins, ses nouveaux
    bas, haut = zone(boite(10, 10, 2))
    assert bas[0] < 10 - 2 - 4 * 0.62 / 0.72 and haut[2] > 10 + 2 + 4 * 0.60 / 0.72                                       # l'ombre, à l'opposé du soleil
    haute = [10, 4.5, 10, 11, 5.5, 11]                                                                                     # posé à l'étage : le pavé sous son ombre est à refaire
    pave = [10 - 0.62 / 0.72 * 5 - 1, -0.1, 10 + 0.60 / 0.72 * 5 - 1, 10 - 0.62 / 0.72 * 5 + 1, 0, 10 + 0.60 / 0.72 * 5 + 1]
    assert comparer({'poses': {'parapet a #1': [haute, [0, 0, 8, 8]], 'pave b #1': [pave, [8, 0, 8, 8]]}}, ['pave b #1'], [pave], [(8, 8)], ())[0] == [0]
    print('partiel : bon')
