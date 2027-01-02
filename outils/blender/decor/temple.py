# Où chaque pièce se pose au temple (niveau 3, #123). Les blocs, leurs habits et les objets viennent de la carte du jeu (temple.json, écrit par `npm run village`) ;
# ici, chaque bloc devient un modèle à sa taille (objets_temple.py), et s'ajoute ce que la partie ne connaît pas : toit, charpente, flancs des terrasses, lanternes, colline.
# Même contrat que quartier.py et village.py pour fabriquer.py (`--niveau temple`).
import json, math, os

import objets_avenue as Av
import objets_fete as F
import objets_hameau as H
import objets_rivage as Ri
import objets_temple as O
import objets_village as Vi
from quartier import Pose, bruit

ICI = os.path.dirname(os.path.abspath(__file__))
PLAN = json.load(open(os.path.join(ICI, 'temple.json'), encoding='utf8'))
ETAGE = 5.0
COUR, TERRASSE, MARCHE = PLAN['cour'], PLAN['terrasse'], PLAN['marche']
PLAFOND = TERRASSE + 4.6
DZ = 111                                                     # la grande salle a été dessinée 111 m plus au nord : ses pièces d'un seul tenant gardent leurs cotes
SONDES = {'debut': [1.5, 3.5], 'nombre': [97, 207]}
MODELES = {}
MEUBLES_NOMS, PLANTES, CASSABLES, ETABLI = set(), set(), set(), None
HAUT_BAIE = 2.5
BAIES = []                                                   # la nuit, aucun rayon de soleil
# Les lanternes pendues sous un toit : (x, hauteur du clou, z, fois la lampe commune).
LAMPIONS = [(x, 10.1, z + DZ, 26) for x in (43.4, 56.6) for z in (51.2, 57.8)] + [(50, 10.0, 48.4 + DZ, 30), (50, 10.0, 60.4 + DZ, 30)] + [(x, 9.6, 66.8 + DZ, 26) for x in (41, 50, 59)] + [(x, 9.6, 43.3 + DZ, 24) for x in (41, 50, 59)] \
    + [(35.2, 9.4, 165, 22), (64.8, 9.4, 165, 22)] + [(x, COUR + 3.3, z, 18) for x, z in ((23, 126.5), (77, 126.5), (22.5, 142), (77.5, 142), (29, 104.5))] 
# Celles qu'on a plantées au bord des chemins : (x, z, pied, cap du bras, fois la lampe commune).
PERCHES = [(37.6, 171.6, TERRASSE, 0, 30),                 # au râtelier : la lame se voit de l'entrée
           (45.4, 70.6, 0, 0, 20), (54.8, 72, 0, 180, 20), (18, 67.6, 0, 0, 16), (80, 67.6, 0, 0, 16), (45, 79, 0, 0, 18), (55, 86, MARCHE, 180, 18), (24, 82, MARCHE, 0, 16), (73.6, 81.4, MARCHE, 0, 18), (73.4, 93, MARCHE, 90, 16), (45, 95, MARCHE, 0, 18),
           (55, 104, COUR, 180, 20), (38.4, 104, COUR, 180, 16), (66, 99, COUR, 0, 18), (88, 104, COUR, 180, 14), (45, 115.4, COUR, 0, 20), (55.4, 115.4, COUR, 180, 20), (62, 126.6, COUR, 0, 18), (38, 131.4, COUR, 0, 18), (56, 142, COUR, 0, 18), (68.8, 140, COUR, 0, 18),
           (17, 150, COUR, 0, 14), (83, 150, COUR, 180, 14), (20, 167, COUR, 0, 18), (78, 166, COUR, 0, 18), (24, 184, COUR, 0, 16), (76, 184, COUR, 180, 16), (43, 188, COUR, 0, 18), (57, 188, COUR, 180, 18), (43, 202.4, 0, 0, 20), (57.4, 202.4, 0, 180, 20), (43.6, 209, 0, 0, 20), (56.4, 209, 0, 180, 20),
           (150, 256.6, 0.3, 0, 60)]                        # au loin, vers l'amont : là où les bateaux déposent les gens
BRASEROS = [(38, 56, 0, 70), (62, 56, 0, 70), (22, 57, 0, 55), (76, 57.6, 0, 55), (43, 72.6, 0, 34), (47.6, 47, 0, 60), (24, 46.6, 0, 50), (75, 47.4, 0, 50), (43.6, 105, COUR, 24), (50, 131, COUR, 26), (60, 109, COUR, 22)]
PIERRES = [(44.6, 183.6, COUR), (55.4, 183.6, COUR), (42.4, 149, COUR), (57.6, 149, COUR), (30, 160, COUR), (30, 170, COUR), (70, 160, COUR), (70, 170, COUR)]
BANNIERES = [(x, PLAFOND - 0.5, 64.24 + DZ, 0) for x in (38, 45.5, 54.5, 62)] + [(x, PLAFOND - 0.5, 155.74, 180) for x in (39.5, 45.4, 54.6, 60.5)]
SPIRALES = [(x, y, z + DZ) for x, y, z in ((47, 11.7, 52), (53, 11.7, 52), (50, 11.9, 55), (46.4, 11.7, 57.6), (53.6, 11.7, 57.6))]



def faire(nom, f, *a, **k):
    MODELES.setdefault(nom, lambda d: f(nom, *a, d, **k))
    return nom


cote = lambda v: ('%.2f' % v).rstrip('0').rstrip('.').replace('.', '_')      # three ôte les points des noms


def structure():
    P, vus, avant = [], set(), None
    pose = lambda nom, x, y, z, cap=0, peinture=None: P.append(Pose(nom, round(x, 3), round(y, 3), round(z, 3), cap, (1, 1, 1), peinture, None))
    une_fois = lambda cle: cle not in vus and not vus.add(cle)
    for i, b in enumerate(PLAN['blocs']):
        h, (x, y, z), (l, t, p) = b['habit'], b['centre'], b['taille']
        bas, haut, couche = y - t / 2, y + t / 2, l >= p
        L, ep, cap = (l, p, 0) if couche else (p, l, 90)
        v = int(3 * bruit(i, 'v'))
        if h == 'route':
            # Fendue partout ; soulevée au bord, où les pots ont fait racine ; passé z = 44, les vivants ont emporté les dalles.
            bord, reste = abs(x - 50) > 7, min(1, max(0, (z - 41) / 9))
            manque = (0.24 if bord else 0.09) + 0.8 * reste
            leve = 1.0 if bord and z < 46 else 0.35
            pose(faire('route-%sx%s-%d-%d-%d' % (cote(l), cote(p), round(10 * manque), round(10 * leve), v), F.dalles_mortes, l, p, round(manque, 1), leve), x, haut, z)
        elif h == 'mur-ruine':
            pose(faire('mur-ruine-%sx%s-%d' % (cote(L), cote(t), v % 2), H.mur_ruine, L, t, ep), x, bas, z, cap)
        elif h == 'rempart':
            n = max(1, math.ceil(L / 6))
            for k in range(n):
                pose(faire('rempart-%s-%d' % (cote(L / n), (k + i) % 4), H.rempart, L / n, t), x - L / 2 + L * (k + 0.5) / n, bas, z)
        elif h == 'maison':                                  # les étages sont posés d'un bloc par `avenue`
            if b['type'] == 'pilier':
                pose(faire('pilier-avenue', Av.pilier, 4.4), x, bas, z)
            elif b['type'] == 'dalle':
                pose(faire('plafond-%sx%s' % (cote(l), cote(p)), Av.plafond, l, p), x, bas, z)
            elif max(L, t) < 8.9 or t == 4.4:
                pose(faire('cloison-avenue-%sx%s' % (cote(L), cote(t)), Av.cloison, L, t, ep), x, bas, z, cap)
        elif h == 'soutenement':
            sud = z > 190                                    # au quai, on le voit du sud ; aux jardins, d'en bas, au nord
            if sud:                                          # jusqu'aux dalles de la cour, dont l'épaisseur ne se dessine pas
                haut, t = COUR, round(COUR - bas, 3)
            n = max(1, math.ceil(l / 12))
            for k in range(n):
                pose(faire('socle-%sx%s' % (cote(l / n), cote(t)), O.socle, l / n, t), x - l / 2 + l * (k + 0.5) / n, haut, z + (p / 2 if sud else -p / 2), 0 if sud else 180)
        elif h == 'palissade':
            n = max(1, math.ceil(p / 8))
            for k in range(n):
                pose(faire('palissade-%sx%s-%d' % (cote(p / n), cote(t), k % 2), Vi.palissade, p / n, t), x, bas, z - p / 2 + p * (k + 0.5) / n, 90)
        elif h == 'terre':
            # L'herbe reprend partout où l'on ne marche pas : au faubourg par endroits, aux jardins hors des trois chemins qui montent.
            vert = PLAN['murs'][0] < z < PLAN['murs'][1] and abs(x - 50) > 7 and abs(abs(x - 49) - 33) > 3
            pre = vert or (abs(x - 50) > 7 and bruit('pre', round(x), round(z)) > 0.42)
            pose(faire('terre-%s%sx%s-%d' % ('vert-' if vert else 'pre-' if pre else '', cote(l), cote(p), v), O.terre, l, p, pre=pre, vert=vert), x, haut, z)
        elif h in ('dalles', 'terrasse'):
            pose(faire('dalles-%s%sx%s-%d' % ('t-' if h == 'terrasse' else '', cote(l), cote(p), v), O.dalles, l, p, grand=1.3 if h == 'terrasse' else 1.0, ton=0.6 if h == 'terrasse' else 0.5), x, haut, z)
        elif h in ('marches', 'escalier', 'chemin') or (h == 'echafaudage' and b['type'] == 'rampe'):
            a = b.get('pente') or b['penteNord']
            sens = (0 if a > 0 else 180) if 'pente' in b else (90 if a > 0 else -90)
            a, long, large = abs(a), *((l, p) if 'pente' in b else (p, l))
            sol, monte = round(long * math.cos(a), 3), round(long * math.sin(a), 3)
            ux, uz = math.cos(math.radians(sens)), -math.sin(math.radians(sens))
            mx, mz, my = x - ux * math.sin(a) * t / 2, z - uz * math.sin(a) * t / 2, y + math.cos(a) * t / 2 - monte / 2
            if h == 'echafaudage':
                pose(faire('echafaudage-rampe-%s' % cote(monte), O.rampe_bambou, sol, monte, large, pied=round(monte / 2, 3)), mx, my, mz, sens)
            else:
                pose(faire('marches-%s%sx%sx%s-%d' % ('terre-' if h == 'chemin' else '', cote(sol), cote(monte), cote(large), v % 2), O.marches, sol, monte, large, rondins=h == 'chemin'), mx, my, mz, sens)
        elif h == 'echafaudage':
            pied = 0 if z < 80 else COUR
            pose(faire('plateforme-%sx%sx%s' % (cote(l), cote(p), cote(haut - pied)), O.plateforme, l, p, round(haut - pied, 3)), x, haut, z)
        elif h == 'balustrade':
            pose(faire('balustrade-%s' % cote(L), O.balustrade, L), x, bas, z, cap)
        elif h == 'garde-bambou':
            pose(faire('garde-bambou-%s' % cote(L), O.garde_bambou, L), x, bas, z, cap)
        elif h == 'mur-brique':
            pose(faire('mur-brique-%sx%sx%s' % (cote(L), cote(t), cote(ep)), O.mur_brique, L, t, ep), x, bas, z, cap)
        elif h == 'planches' or (h == 'linteau' and avant == 'planches'):
            f, sorte = (Vi.mur_planches, 'mur') if h == 'planches' else (Vi.linteau_planches, 'linteau')
            pose(faire('%s-planches-%sx%s-%d' % (sorte, cote(L), cote(t), i % 2), f, L, t), x, bas, z, cap, ('indigo', 'vert-de-gris', 'ivoire', 'brun')[int(4 * bruit(round(x / 8), round(z / 8), 'cabane'))])
        elif h == 'tole':
            pose(faire('toit-tole-%sx%s' % (cote(l), cote(p)), Vi.toit_tole, l, p), x, bas, z)
        elif h == 'linteau':
            if avant in ('maison', 'mur-ruine'):
                pose(faire('cloison-avenue-%sx%s' % (cote(L), cote(t)), Av.cloison, L, t, ep), x, bas, z, cap)
            elif avant == 'enceinte':
                pose(faire('linteau-enceinte-%sx%s' % (cote(L), cote(t)), O.enceinte, L, t, ep), x, bas, z, cap) if t > 1.2 else pose(faire('linteau-temple-e-%sx%s' % (cote(L), cote(t)), O.linteau, L, t, ep), x, bas, z, cap)
            else:
                pose(faire('linteau-temple-%sx%sx%s' % (cote(L), cote(t), cote(ep)), O.linteau, L, t, ep, riche=t > 1), x, bas, z, cap)
        elif h == 'colonne':
            pose(faire('colonne-temple', O.colonne, t), x, bas, z)
        elif h == 'enceinte':
            n = max(1, math.ceil(L / 7))                     # en morceaux : une pièce trop longue prend sa lumière d'un seul tenant
            for k in range(n):
                d = -L / 2 + L * (k + 0.5) / n
                pose(faire('enceinte-%s-%d' % (cote(L / n), k % 2), O.enceinte, L / n, t, ep), x + (d if couche else 0), bas, z + (0 if couche else d), cap)
        elif h == 'toit-pavillon':
            pose(faire('toit-pavillon-%sx%s' % (cote(l), cote(p)), Vi.toit_tuiles, l - 1.2, p - 1.2), x, bas, z)
        elif h == 'limon':
            pose(faire('limon-%s%sx%s' % ('large-' if ep > 0.4 else '', cote(L), cote(t)), O.limon, L, t), x, bas, z, cap)
        elif h not in ('toit', 'pignon'):                    # ceux-là sont posés d'un bloc par `tout`
            raise ValueError('habit inconnu : %s' % h)
        if h != 'linteau':
            avant = h
    return P


def avenue(poser):
    """La ville morte : l'avenue que la partie connaît, puis ce qui la prolonge jusqu'à la pagode, au bout. Tout ce qui est au nord de `nord` ne se visite pas."""
    rue = PLAN['rue']
    (x0, x1), nord = rue['avenue'], rue['nord']
    for x, z, cap, long, n, chute, *creux in rue['immeubles']:
        pied = 'arcade' if creux else 'haut' if long == 20 else 'plein'
        # Le côté nord et le côté sud d'une maison de l'avenue ; celle du coin n'a que le nord, l'autre façade fait le reste.
        flancs = '' if pied == 'haut' else 'gd' if not creux or z < 31 else 'g' if x > 50 else 'd'
        # Le souffle est venu de l'ouest : il a vidé les maisons de l'ouest par-derrière et arraché la façade de celles d'en face.
        souffle = '' if not creux else 'mince' if x < 50 else 'ouvert' if z > 13 else ''
        chute = 0.3 * chute if souffle == 'ouvert' else chute
        poser(faire('immeuble-%s-%d-%d-%s%s%s' % (cote(long), n, round(100 * chute), pied, flancs and '-' + flancs + str(int(x > 50)), souffle), Av.immeuble, long, n, chute, pied, flancs, souffle=souffle), x, 0, z, cap)
    for s in (-1, 1):                                        # sous les portes des maisons, le sol continue
        poser(faire('sol-seuil', O.terre, 6, 24), 50 + s * 51, -0.02, 52)
        poser(faire('sol-ruelle', O.terre, 6, 36), 50 + s * 43, -0.02, 22)
        poser(faire('sol-impasse', O.terre, 8, 6), 50 + s * 36, -0.02, 1)
    # Plus loin, les mêmes en plus haut, jusqu'au bout.
    for k in range(8):
        for cote_ in (-1, 1):
            i = (3 * k + (cote_ > 0)) % 5
            ouvert = cote_ > 0 and i in (0, 2, 4)
            poser(faire('immeuble-loin-%d%s' % (i, 'o' if ouvert else ''), Av.immeuble, 12, 3 + i % 2, (0.1, 0.55, 0.3, 0.75, 0.0)[i], 'plein', 'gd', souffle='ouvert' if ouvert else ''), 50 + 12 * cote_ + 0.6 * cote_ * (k % 2), 0, nord - 6.5 - 12.4 * k, -90 * cote_)
    for k in range(9):
        z = nord - 6 - 12 * k
        poser('route-loin', 50, 0, z)
        for s in (-1, 1):
            poser('sol-loin', 50 + s * 42, -0.03, z)
    for k in range(9):                                       # les réverbères morts : ils mènent l'œil au fond
        for s in (-1, 1):
            z = 36.4 - 13.5 * k
            if (k, s) not in ((1, 1), (3, -1)):
                q = (k + (s > 0)) % 3
                poser(faire('reverbere-%d' % q, Av.reverbere, (11, 16, 21)[q]), 50 + s * 10.6, 0, z, 24 * (bruit(k, s) - 0.5))
    # Le marché, jusqu'à la pagode : un arbre par étal, en rang, comme on avait posé les pots. Le souffle et les morts en ont pris quelques-uns.
    for k in range(9):
        for s in (-1, 1):
            z = nord - 6 - 9.4 * k
            if bruit(k, s, 'pe') > 0.2:
                poser('pecher-' + 'abc'[(k + (s > 0)) % 3], 50 + s * (9.6 - 1.2 * bruit(k, s, 'px')), 0, z, 360 * bruit(k, s))
            if k % 2 == (s > 0):
                poser('etal-fleurs-' + 'ab'[k % 2], 50 + s * 9.8, 0, z - 4.4, -90 * s)
    poser('banian-geant', 64, 0, -30, 130)
    for k in range(8):                                       # la vase de la crue, au pied des boutiques, une travée sur deux
        s = -1 if k % 2 else 1
        poser(faire('vase-arcade-%d' % (k % 3), F.vase_arcade), 50 + s * 15.3, 0, 6.3 + 4.5 * k, -90 * s)
    for z, y in ((33, 8.6), (8, 8.2), (-12, 10), (-34, 9)):
        poser(faire('corde-fete-%d' % (int(z) % 2), Av.cordes_de_fete, 24.6), 50, y, z, 5 * (bruit(z) - 0.5))
    poser('pagode-du-bout', 47, 0, nord - 112, 20, None, (1.9, 1.9, 1.9))
    for k in range(18):                                      # le reste de la ville morte, par-dessus les toits, des deux côtés
        s, rang = (1 if k % 2 else -1), k // 6
        i = (2 * k + rang) % 5
        ouvert = i in (0, 2, 4)
        poser(faire('immeuble-loin-%d%s' % (i, 'o' if ouvert else ''), Av.immeuble, 12, 3 + i % 2, (0.1, 0.55, 0.3, 0.75, 0.0)[i], 'plein', 'gd', souffle='ouvert' if ouvert else ''),
              50 + s * (60 + 17 * (k // 2 % 3) + 5 * bruit(k, 'lx')), -0.5, 18 - 24 * rang - 6 * bruit(k, 'lz'), 16 * (bruit(k, 'lc') - 0.5), None, (1, 1 + 0.25 * bruit(k, 'lh'), 1))


def tout():
    P = structure()
    poser = lambda nom, x, y, z, cap=0, peinture=None, etire=(1, 1, 1): P.append(Pose(nom, round(x, 3), round(y, 3), round(z, 3), round(cap, 1), etire, peinture, None))
    MODELES.setdefault('route-loin', lambda d: F.dalles_mortes('route-loin', 24, 12, 0.12, 0.8, d))
    MODELES.setdefault('sol-loin', lambda d: O.terre('sol-loin', 60, 12, d))
    MODELES.setdefault('pagode-du-bout', Ri.pagode)
    avenue(poser)
    # La grande salle, d'une pièce : le toit, sa charpente, ses pignons.
    for z, cap in ((48.2, -90), (61.8, 90)):
        poser('toit-pan', 50, PLAFOND, z + DZ, cap)
    poser('faitage', 50, PLAFOND + 3.2, 55 + DZ)
    poser('charpente', 50, PLAFOND, 55 + DZ)
    for x, cap in ((33.45, -90), (66.55, 90)):
        poser('pignon-oreille', x, PLAFOND, 55 + DZ, cap)
    for x, cap in ((37, -90), (63, 90)):
        poser('pignon', x, PLAFOND, 54.8 + DZ, cap)
    # Le portail du temple, au milieu du deuxième mur : c'est lui qu'on voit monter des jardins.
    z2 = PLAN['murs'][1]
    poser('portail', 50, COUR, z2, 180)
    poser(faire('toit-portail-bas', Vi.toit_tuiles, 8.6, 2.2), 50, COUR + 4.25, z2)
    poser(faire('toit-portail-haut', Vi.toit_tuiles, 6.6, 1.8), 50, COUR + 8.4, z2)
    poser('clochettes', 50, COUR + 3.05, z2 - 0.3, 180)
    # Les flancs de la terrasse et de ses volées.
    for a, b, z, cap in ((32, 44, 181, 0), (56, 68, 181, 0), (32, 43, 151, 180), (57, 68, 151, 180)):
        poser(faire('socle-%sx1' % cote(b - a), O.socle, b - a, 1.0), (a + b) / 2, TERRASSE, z, cap)
    for a, b, x, cap in ((151, 161, 32, -90), (169, 181, 32, -90), (151, 161, 68, 90), (169, 181, 68, 90)):
        poser(faire('socle-%sx1' % cote(b - a), O.socle, b - a, 1.0), x, TERRASSE, (a + b) / 2, cap)
    for x, z, cap in ((44, 182.2, -90), (56, 182.2, 90), (43, 149.8, -90), (57, 149.8, 90)):
        nord = z < 166
        poser(faire('cote-marches-1', O.cote_marches, 2.4, 1.0) if nord == (cap < 0) else faire('cote-marches-r', cote_retourne), x, COUR, z, cap)
    for z, cap in ((161, 180), (169, 0)):
        for x in (30.8, 69.2):
            poser(faire('cote-marches-1', O.cote_marches, 2.4, 1.0) if (x < 50) == (cap == 0) else faire('cote-marches-r', cote_retourne), x, COUR, z, cap)
    # Le quai ; de part et d'autre, la rive descend droit dans l'eau.
    for k in range(3):
        poser(faire('socle-8x1_6', O.socle, 8, 1.6), 42 + 8 * k, 0, 210, 0)
    # Les rizières : la terre au fond, les murets autour, le riz repiqué ; un carré sur six attend encore.
    for n, ((x0, x1), (z0, z1)) in enumerate(PLAN['rizieres']):
        for a, b, (x, z), cap in ((x0, x1, ((x0 + x1) / 2, z0), 0), (x0, x1, ((x0 + x1) / 2, z1), 180), (z0, z1, (x0, (z0 + z1) / 2), 90), (z0, z1, (x1, (z0 + z1) / 2), -90)):
            poser(faire('muret-riz-%s' % cote(b - a), O.socle, b - a, 0.6), x, MARCHE, z, cap)
        poser(faire('fond-riz-%d' % n, O.terre, x1 - x0, z1 - z0), (x0 + x1) / 2, MARCHE - 0.45, (z0 + z1) / 2)
        l, p = (x1 - x0) / 3, (z1 - z0) / 2
        for i in range(3):
            for k in range(2):
                if (n, i, k) != (1, 2, 0):
                    poser(faire('riz-%d' % n, H.riz, l - 0.5, p - 0.5), x0 + l * (i + 0.5), PLAN['eauDesRizieres'], z0 + p * (k + 0.5))
    # La colline, des deux côtés, du premier mur au canal ; des arbres et des bambous dessus.
    pente = lambda t: 9 * t ** 1.15
    for z, y, bord in ((84, 0, 7.7), (140, COUR - 0.4, 13.6), (186, COUR - 0.4, 13.6)):
        for ouest in (True, False):
            poser(faire('colline-%d' % (int(z) % 3 % 2), H.colline), bord if ouest else 100 - bord, y, z, 90 if ouest else -90)
    for k in range(70):
        ouest, t, z = k % 2 == 0, 0.12 + 0.8 * bruit(k, 'at'), 68 + 134 * ((k // 2) + 0.7 * bruit(k, 'az')) / 35
        bord, y = (7.7, 0) if z < 112 else (13.6, COUR - 0.4)
        x = bord - 26 * t
        poser(faire('arbre-loin-%d' % (k % 4), O.arbre_loin), x if ouest else 100 - x, y + pente(t) + 0.3, z, 360 * bruit(k))
    for k in range(8):
        ouest, z = k % 2 == 0, 120 + 19 * (k // 2)
        x = 11.6 - 1.6 * bruit(k, 'bx')
        poser('bambou', x if ouest else 100 - x, COUR + 0.2, z, 360 * bruit(k, 'b'))
    # L'autre rive : les pépinières d'où venaient les fleurs, redevenues forêt ; leur escalier d'eau fait face au quai. Le canal passe entre, vide : le bateau vient par là.
    for k, sorte in enumerate(('bois', 'bois', 'serre', 'escalier', 'maison', 'bois', 'bois')):
        n = '%s%s' % (sorte, k % 2 if sorte == 'bois' else '')
        poser(faire('pepiniere-' + n, F.pepiniere, sorte), 50 + 24 * (k - 3), 0, 259 + 1.5 * bruit(k, 'pz'), 180, None, (1, 1.45, 1.2))
    for k in range(6):                                       # derrière, la longue colline
        poser(faire('colline-%d' % (k % 2), H.colline), -70 + 50 * k, -1, 292 + 7 * bruit(k, 'cz'), 180, None, (1.15, 0.8, 1.6))
    for k in range(40):                                      # par bouquets, jamais en ligne
        t, g = bruit(k, 'bt') ** 0.7, 0.8 + 1.5 * bruit(k, 'bg') ** 2
        poser(faire('arbre-loin-%d' % (k % 4), O.arbre_loin), -80 + 36 * (k % 8) + 15 * bruit(k, 'bx'), 0.5 + 6 * t, 296 + 30 * t, 360 * bruit(k), None, (g * 1.2, g, g * 1.2))
    for k, (x, z) in enumerate(((22, 214), (26, 217.6), (79, 215), (74, 219), (83, 218))):
        poser(faire('jacinthes-%d' % (k % 2), Ri.jacinthes), x, -0.55, z, 70 * k, None, (1.8, 1.3, 1.8))
    for k in range(-1, 5):
        poser(faire('berge-loin', O.terre, 36, 30), 36 * k - 6, 0.35, 273)
    for objet, x, z, cap, *reste in PLAN['objets']:
        poser({'autel': 'autel-temple'}.get(objet, objet), x, reste[1] if len(reste) > 1 and reste[1] else 0, z, cap)
    for x, y, z, _ in LAMPIONS:
        poser('lampion-temple', x, y, z)
    for x, z, y, cap, _ in PERCHES:
        poser('perche-lanterne', x, y, z, cap)
    for x, z, y, _ in BRASEROS:
        poser('brasero', x, y, z, 77 * x)
    for x, z, y in PIERRES:
        poser('lanterne-pierre', x, y, z)
    for x, y, z in SPIRALES:
        poser('spirale', x, y, z)
    for k, (x, y, z, cap) in enumerate(BANNIERES):
        poser(faire('banniere-%d' % (k % 2), O.banniere, teinte='indigo' if k % 2 else 'chair'), x, y, z, cap)
    return P, []


def cote_retourne(nom, d):
    """Le même triangle, vu quand la volée monte de l'autre côté."""
    o = O.Objet(nom, d)
    O.Rep(o, mat='dalle', teinte='brut', usure=0.5, mousse=0.5, ton=0.44).poly([(-1.2, -0.05, 0), (1.2, -0.05, 0), (1.2, 0.02, 0), (-1.2, 1.0, 0)])
    return o


def lampes(poses):
    """Les lampes allumées, pour cuisson.allumer : le milieu du verre, combien de fois la lampe commune, à quelle distance du milieu part la lumière."""
    tour = lambda x, z, cap, d: (x + d * math.cos(math.radians(cap)), z - d * math.sin(math.radians(cap)))
    pendues = [((x, y - 0.36, z), f, 0.38) for x, y, z, f in LAMPIONS]
    plantees = [((tour(x, z, cap, 0.5)[0], y + 2.33, tour(x, z, cap, 0.5)[1]), f, 0.3) for x, z, y, cap, f in PERCHES]
    feux = [((x, y + 0.95, z), f, 0.3) for x, z, y, f in BRASEROS]
    table = [((*(lambda q: (q[0], p.y + 2.2, q[1]))(tour(p.x, p.z, p.cap, d)),), 14, 0.27) for p in poses if p.objet == 'lampions-table' for d in (-1.6, 0, 1.6)]
    cour = [((q[0], p.y + 4.1 - 0.9 * (1 - (d / 6) ** 2) - 0.41, q[1]), 15, 0.29) for p in poses if p.objet == 'guirlande' for d in (-4, -2, 0, 2, 4) for q in [tour(p.x, p.z, p.cap, d)]]
    return pendues + plantees + feux + table + cour + [((x, y + 1.21, z), 9, 0.2) for x, z, y in PIERRES]


def SECONDAIRE():
    """Ce qu'on ne voit jamais de près prend moins de place dans l'image de lumière."""
    parts = {'berge-loin': 0.06, 'sol-loin': 0.06, 'route-loin': 0.15, 'pepiniere': 0.12, 'pecher': 0.35, 'banian-geant': 0.3, 'camion-jardin': 0.4, 'etal-fleurs': 0.45, 'vase-arcade': 0.6, 'jacinthes': 0.2, 'immeuble-loin': 0.2, 'immeuble': 0.4, 'pagode-du-bout': 0.1, 'plafond': 0.35, 'cloison-avenue': 0.5, 'corde-fete': 0.4, 'reverbere': 0.4, 'colline': 0.18, 'arbre-loin': 0.2, 'maison-rive': 0.15, 'facade': 0.35, 'eboulement': 0.4, 'mur-ruine': 0.6, 'pignon-oreille': 0.4, 'toit-pan': 0.35, 'faitage': 0.4, 'charpente': 0.5, 'toit-pavillon': 0.45,
             'socle-8x1_6': 0.3, 'fond-riz': 0.3, 'muret-riz': 0.5, 'riz-': 0.3, 'marches-terre': 0.7, 'garde-bambou': 0.5, 'echafaudage': 0.6, 'plateforme': 0.6, 'toit-tole': 0.4, 'spirale': 0.5, 'herbe-haute': 0.3, 'potager': 0.45, 'meule': 0.5,
             'route': 0.7, 'palissade': 0.5, 'banian': 0.4, 'claies': 0.6, 'poste-': 0.6, 'vente-': 0.6}
    noms = [*MODELES, *O.OBJETS, *H.OBJETS, *F.OBJETS, 'banian', 'poste-popote', 'poste-munitions', 'vente-tissus', 'vente-sechoir', 'vente-vaisselle']
    return {nom: part for nom in noms for debut, part in parts.items() if nom.startswith(debut)}


def controle(P):
    print(len(P), 'poses,', len({p.objet for p in P}), 'modèles')
