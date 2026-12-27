# Les mouvements de l'échafaudeur : à quatre pattes au sol, à plat contre un mur. Écrits ici, sans fichier de mouvement : les bibliothèques
# libres n'ont que des bipèdes. Chaque pose dit où est le bassin, comment se plie le dos, et où sont les mains et les pieds ; les membres s'en déduisent.
#
# Repères de goules.py : z en haut, l'avant vers -y, sa gauche vers +x ; mètres d'un corps de 1,66 m, ramenés au sien. Appelé par goules.py.
import math
import numpy as np
from mathutils import Matrix, Quaternion, Vector

TAU = 2 * math.pi
IPS = 30
MUR = .42  # le mur, devant lui, quand il grimpe : src/goules/brancher.ts l'en approche, sans toujours l'y amener
DUREES = dict(grimpe=14, tombe=16)
AVANT, BAS, HAUT = Vector((0, -1, 0)), Vector((0, 0, -1)), Vector((0, 0, 1))


def doux(k):
    k = min(1.0, max(0.0, k))
    return k * k * (3 - 2 * k)


def repere(axe, normale):  # la rotation d'un repère dont le premier axe est « axe », le second du côté de « normale »
    a = axe.normalized()
    b = (normale - a * normale.dot(a)).normalized()
    return Matrix((a, b, a.cross(b))).transposed()


def mener(de, vers):  # ce qui tourne le repère « de » sur le repère « vers »
    return (vers @ de.transposed()).to_quaternion()


def articuler(arm, points, poids, H):
    """De quoi dire une pose par la place du bassin, des mains et des pieds : rend (poser, main, pied, deplier, mixer). Sert aussi au pêcheur (lanceur.py)."""
    B = arm.bones
    P = {b.name: b.head_local.copy() for b in B}
    sens = {b.name: (b.tail_local - b.head_local).normalized() for b in B}
    parent = {b.name: b.parent.name if b.parent else None for b in B}
    X = Vector((1, 0, 0))
    tenus = {n_: [points[i] for i, w in enumerate(poids) if w.get(n_, 0) > .9] for c in "gd" for n_ in ("main_" + c, "pied_" + c)}
    paume = {}
    for c in "gd":  # la paume est du côté où les doigts se referment
        n_ = "main_" + c
        loin = sorted(tenus[n_], key=lambda p: (p - P[n_]).dot(sens[n_]))[-len(tenus[n_]) // 6:]
        e = sum(loin, Vector()) / len(loin) - P[n_]
        paume[c] = (e - sens[n_] * e.dot(sens[n_])).normalized()

    def poser(membre, point, tour, contre=BAS):
        """Où mettre le poignet ou la cheville pour que la main ou le pied, ainsi tourné, touche ce point du sol (ou du mur : contre=AVANT)."""
        pts = [tour @ (p - P[membre]) for p in tenus[membre]]
        bout = max(p.dot(contre) for p in pts)
        touche = [p for p in pts if p.dot(contre) > bout - .012]
        m = sum(touche, Vector()) / len(touche)
        m += contre * (bout - m.dot(contre))
        return Vector(point) * H - m, tour

    def main(c, vers, dedans):  # une main dont les doigts pointent vers « vers », la paume du côté de « dedans »
        return mener(repere(sens["main_" + c], paume[c]), repere(Vector(vers), Vector(dedans)))

    def pied(degres, dehors=0.0, c="g"):  # talon levé d'autant, pointe tournée en dehors
        return Quaternion(HAUT, math.radians(dehors if c == "g" else -dehors)) @ Quaternion(X, math.radians(degres))

    def deplier(p):
        """La pose dite en rotations d'os (degrés, portées par l'os parent), comme goules.py les attend."""
        D, lieu = {}, {}
        bassin = Vector(p["bassin_a"]) * H

        def suivre(n_):
            q = Quaternion()
            for axe, a in zip((X, Vector((0, 1, 0)), HAUT), p.get(n_, (0, 0, 0))):
                q = Quaternion(axe, math.radians(a)) @ q
            pere = parent[n_]
            D[n_] = D[pere] @ q if pere else q
            lieu[n_] = lieu[pere] + D[pere] @ (P[n_] - P[pere]) if pere else bassin

        for n_ in ("bassin", "ventre", "poitrine", "cou", "tete", "machoire", "epaule_g", "epaule_d"):
            suivre(n_)
        for c, s in (("g", 1), ("d", -1)):
            for haut, bas, bout, h0, coude in (("bras_", "avantbras_", "main_", -X, p.get("coude", (.75, .6, .25))), ("cuisse_", "jambe_", "pied_", X, p.get("genou", (.55, -1, .3)))):
                haut, bas, bout = haut + c, bas + c, bout + c
                pere = parent[haut]
                o = lieu[pere] + D[pere] @ (P[haut] - P[pere])
                cible, tour = p[bout]
                a, b = (P[bas] - P[haut]).length, (P[bout] - P[bas]).length
                d = cible - o
                manque = d.length - (a + b) * .995
                deplier.manque = max(deplier.manque, manque)
                l = min(max(d.length, abs(a - b) + .02), (a + b) * .995)
                d.normalize()
                cote = Vector((s * coude[0], *coude[1:]))
                cote = (cote - d * cote.dot(d)).normalized()
                k = (a * a + l * l - b * b) / (2 * l)
                pli = o + d * k + cote * math.sqrt(max(a * a - k * k, 1e-8))
                u, v = (pli - o).normalized(), (o + d * l - pli).normalized()
                h = u.cross(v).normalized()
                D[haut] = mener(repere(P[bas] - P[haut], h0), repere(u, h))
                D[bas] = mener(repere(P[bout] - P[bas], h0), repere(v, h))
                if bout.startswith("main"):  # l'avant-bras prend la moitié du tour de la main : sinon le poignet se vrille
                    r = tour @ D[bas].conjugated()
                    t = 2 * math.atan2(Vector((r.x, r.y, r.z)).dot(v), r.w)
                    D[bas] = Quaternion(v, ((t + math.pi) % TAU - math.pi) * .5) @ D[bas]
                D[bout] = tour
        rendu = {n_: tuple(math.degrees(a) for a in ((D[parent[n_]].conjugated() @ q) if parent[n_] else q).to_euler("XYZ")) for n_, q in D.items()}
        return {**rendu, "deplace": tuple(bassin - P["bassin"]), "libre": True}

    deplier.manque = 0.0

    def mixer(a, b, k):  # d'une pose à l'autre : les mains et les pieds posés aux deux ne bougent pas
        def un(x, y):
            if isinstance(x[1], Quaternion):
                return x[0].lerp(y[0], k), x[1].slerp(y[1], k)
            return tuple(u * (1 - k) + v * k for u, v in zip(x, y))
        zero = (0.0, 0.0, 0.0)
        return {n_: un(a.get(n_, zero), b.get(n_, zero)) for n_ in {**a, **b}}

    return poser, main, pied, deplier, mixer


def quatre_pattes(arm, points, poids, taille, images):
    """Rend (poses par mouvement, vitesses et parts du cycle des allures). « images » : la durée de la marche et de la course."""
    H = taille / 1.66
    X = Vector((1, 0, 0))
    poser, main, pied, deplier, mixer = articuler(arm, points, poids, H)

    # ------------------------------------------------------------------ les allures : chaque membre porte, puis revient
    def cycle(t, porte, demi, leve):  # (de combien il est devant son milieu, sa hauteur, 0 à 1 dans l'appui ou None) à la part t de son cycle
        t %= 1
        if t < porte:
            return demi * (1 - 2 * t / porte), 0.0, t / porte
        r = (t - porte) / (1 - porte)
        elan = -2 * demi * (1 - porte) / porte  # parti et arrivé à la vitesse du sol
        return demi * (-4 * r ** 3 + 6 * r * r - 1) + elan * (2 * r ** 3 - 3 * r * r + r), leve * math.sin(math.pi * r) ** 1.5, None

    def au_sol(c, y, z, pointe, large):
        return poser("main_" + c, ((1 if c == "g" else -1) * large, y, z), main(c, (.12 if c == "g" else -.12, -math.cos(math.radians(pointe)), -math.sin(math.radians(pointe))), (0, -.3, -1)))

    def pied_au_sol(c, y, z, degres, large):
        return poser("pied_" + c, ((1 if c == "g" else -1) * large, y, z), pied(degres, 14, c))

    def marche(f):  # il rampe vite : un membre après l'autre, le dos ondule, la tête reste sur sa proie
        ph = f / images["marche"]
        s, co = math.sin(TAU * ph), math.cos(TAU * ph)
        p = dict(bassin_a=(.02 * s, .2, .555 + .012 * math.cos(2 * TAU * ph)), bassin=(71, 0, 7 * co), ventre=(8, 0, -6 * co), poitrine=(4, 0, -7 * co), cou=(-50, 0, 3 * co), tete=(-25, 0, 5 * co), machoire=(9, 0, 0))
        for c, d in (("g", 0), ("d", .5)):
            y, z, t = cycle(ph - d, .64, .22, .1)
            p["pied_" + c] = pied_au_sol(c, .22 - y, z, 34 + (24 * doux(t) if t is not None else 24 * (1 - doux((ph - d) % 1 / .36 - 1.78))), .15)
            y, z, t = cycle(ph - d - .3, .64, .22, .1)
            p["main_" + c] = au_sol(c, -.34 - y, z, 42 if t is None else 42 + 14 * t, .2)
        return p

    PORTE_P, PORTE_M, DEMI_P, DEMI_M = .31, .22, .39, .277  # les pieds et les mains reculent à la même vitesse : demi / porte est le même

    def course(f):  # il bondit : les deux pieds poussent, les deux mains reçoivent, le dos se ramasse et se détend
        ph = f / images["course"]
        onde = lambda quand: math.cos(TAU * (ph - quand))
        pique, rond = 79 + 18 * onde(.62), 9 * onde(.92)  # il se cabre pour pousser, plonge pour se recevoir ; ramassé quand ses pieds passent devant
        p = dict(bassin_a=(0, .2 - .03 * onde(.92), .53 + .05 * onde(.5)), bassin=(pique - 2 * rond - 6, 0, 0), ventre=(rond + 3, 0, 0), poitrine=(rond + 3, 0, 0),
                 cou=(-.6 * pique, 0, 0), tete=(-.28 * pique, 0, 0), machoire=(18 - 5 * onde(.92), 0, 0), epaule_g=(0, 8, 0), epaule_d=(0, -8, 0))
        for c, d in (("g", 0), ("d", .08)):
            y, z, t = cycle(ph - d, PORTE_P, DEMI_P, .17)
            p["pied_" + c] = pied_au_sol(c, .15 - y, z, 26 + (38 * doux(t) if t is not None else 38 + 20 * math.sin(math.pi * ((ph - d) % 1 - PORTE_P) / (1 - PORTE_P)) - 38 * doux(((ph - d) % 1 - PORTE_P) / (1 - PORTE_P))), .15)
            y, z, t = cycle(ph - d - .5, PORTE_M, DEMI_M, .15)
            p["main_" + c] = au_sol(c, -.3 - y, z, 40 if t is None else 40 + 16 * t, .16)
        return p

    # ------------------------------------------------------------------ le mur
    PORTE_G, DEMI_G = .42, .25

    def au_mur(c, x, z, y):
        s = 1 if c == "g" else -1
        return poser("main_" + c, (s * x, -MUR + y, z), main(c, (s * .15, -.45, 1), (0, -1, -.25)), AVANT)

    def pied_au_mur(c, x, z, y):  # sur les orteils, le genou ouvert
        s = 1 if c == "g" else -1
        return poser("pied_" + c, (s * x, -MUR + y, z), Quaternion(AVANT, math.radians(-s * 38)) @ Quaternion(X, math.radians(-28)), AVANT)

    def grimpe(f):  # une main et le pied d'en face se jettent plus haut pendant que les deux autres tirent ; il ne quitte pas le haut du mur des yeux
        ph = f / DUREES["grimpe"]
        s, co = math.sin(TAU * ph), math.cos(TAU * ph)
        p = dict(bassin_a=(-.035 * s, .02, .44 + .03 * math.cos(2 * TAU * ph)), bassin=(16, 9 * s, 5 * co), ventre=(4, -5 * s, -4 * co), poitrine=(4, -8 * s, -6 * co), cou=(-20, 0, 3 * co), tete=(-26, 4 * s, 3 * co), machoire=(12, 0, 0),
                 coude=(1, .5, -.3), genou=(1, -.25, .25))
        for c, d in (("g", 0), ("d", .5)):
            z, y, _ = cycle(ph - d, PORTE_G, DEMI_G, .12)
            p["main_" + c] = au_mur(c, .24, 1.13 + z, y)
            z, y, _ = cycle(ph - d - .5, PORTE_G, DEMI_G * .8, .09)
            p["pied_" + c] = pied_au_mur(c, .25, .2 + z * 1.25 * .8, y)
        return p

    def tombe(f):  # touché là-haut : il lâche, le dos en premier, et bat l'air des quatre membres
        a = TAU * f / DUREES["tombe"]
        p = dict(bassin_a=(0, .02, .5), bassin=(-38 + 5 * math.sin(a), 6 * math.sin(a), 0), ventre=(6, 0, 5 * math.sin(a)), poitrine=(8, 0, 6 * math.sin(a)), cou=(18, 0, 0), tete=(10, 6 * math.sin(a), 0), machoire=(34, 0, 0),
                 coude=(1, .4, -.4), genou=(.7, -.6, .6))
        for c, s, d in (("g", 1, 0), ("d", -1, 2.4)):
            m, n = math.sin(a + d), math.cos(a + d)
            p["main_" + c] = (Vector((s * (.36 + .06 * m), -.22 + .13 * n, 1.02 + .14 * m)) * H, main(c, (s * .3, -.6, .7), (0, -1, -.3)))
            p["pied_" + c] = (Vector((s * .2, -.5 + .1 * m, .52 + .13 * n)) * H, Quaternion(X, math.radians(-50 + 16 * m)))
        return p

    # ------------------------------------------------------------------ sur place
    PIEDS = {"pied_g": pied_au_sol("g", .1, 0, 38, .17), "pied_d": pied_au_sol("d", .16, 0, 42, .17)}
    MAINS = {"main_g": au_sol("g", -.34, 0, 44, .19), "main_d": au_sol("d", -.3, 0, 44, .17)}
    TAPI = dict(bassin_a=(0, .18, .42), bassin=(50, 0, 0), ventre=(10, 0, 0), poitrine=(6, 0, 0), cou=(-43, 0, 0), tete=(-16, 7, 0), machoire=(9, 0, 0), **PIEDS, **MAINS)

    def attente(f):  # 3 s, tapi : il respire du dos, et sa tête change de côté d'un coup sec
        a = TAU * f / 90
        s2 = math.sin(3 * a)
        tourne = doux((f - 18) / 4) - doux((f - 46) / 4) - doux((f - 60) / 4) + doux((f - 82) / 5)
        return mixer(TAPI, {**TAPI, "bassin_a": (.012 * math.sin(a), .18, .42 + .008 * s2), "poitrine": (6 + 2.5 * s2, 0, 0), "cou": (-43 - s2, 0, 13 * tourne), "tete": (-16 - s2, 7 - 14 * tourne, 17 * tourne), "machoire": (9 + 4 * s2, 0, 0)}, 1)

    # dressé sur ses jambes pliées, les deux bras ouverts : il a vu
    DRESSE = dict(TAPI, bassin_a=(0, .14, .48), bassin=(18, 0, 0), ventre=(2, 0, 0), poitrine=(-4, 0, 0), cou=(-10, 0, 0), tete=(-12, -8, 0), machoire=(36, 0, 0), coude=(1, .5, -.3),
                  main_g=(Vector((.42, -.24, .74)) * H, main("g", (.5, -.6, .5), (-.4, -.8, -.3))), main_d=(Vector((-.4, -.28, .66)) * H, main("d", (-.5, -.6, .4), (.4, -.8, -.3))))
    # armé : la main droite levée haut et en arrière, l'autre tient encore le sol
    ARME = dict(TAPI, bassin_a=(.02, .15, .46), bassin=(26, 0, -14), ventre=(4, 0, -10), poitrine=(0, 0, -16), cou=(-14, 0, 16), tete=(-16, -8, 18), machoire=(30, 0, 0), coude=(1, .5, .2),
                main_g=(Vector((.3, -.42, .42)) * H, main("g", (.1, -.8, -.4), (0, -.5, -1))), main_d=(Vector((-.4, .06, 1.16)) * H, main("d", (-.1, -.3, 1), (0, -1, -.2))))
    # abattu : le bras a fauché devant lui, tout le corps a suivi
    ABATTU = dict(TAPI, bassin_a=(0, .04, .5), bassin=(48, 0, 12), ventre=(8, 0, 10), poitrine=(8, 0, 14), cou=(-28, 0, -10), tete=(-28, -6, -12), machoire=(34, 0, 0), coude=(1, .4, .1),
                  main_g=(Vector((.34, -.2, .3)) * H, main("g", (.2, -.7, -.6), (0, -.4, -1))), main_d=(Vector((.06, -.72, .44)) * H, main("d", (.35, -.9, -.3), (.8, -.1, -.6))))
    # touché : la tête et une épaule partent en arrière, une main décolle
    TOUCHE = dict(TAPI, bassin_a=(0, .22, .4), bassin=(42, 0, -9), ventre=(4, 4, -9), poitrine=(0, 5, -14), cou=(-6, 0, 8), tete=(-12, 14, 8), machoire=(30, 0, 0),
                  main_d=(Vector((-.32, -.12, .5)) * H, main("d", (-.2, -.7, -.3), (0, -.4, -1))))

    def tremble(f, k):  # tenue, la pose vit encore un peu
        return {"poitrine": (k * math.sin(f * 1.7), 0, k * math.sin(f * 2.3)), "tete": (0, k * math.sin(f * 2.9), 0)}

    def avec(p, plus):
        return {**p, **{n_: tuple(a + b for a, b in zip(p[n_], v)) for n_, v in plus.items()}}

    poses = dict(
        attente=attente, marche=marche, course=course, grimpe=grimpe, tombe=tombe,
        alerte=lambda f: avec(mixer(TAPI, DRESSE, doux(f / 7)), tremble(f, 2.5 * doux(f / 7))),
        signal=lambda f: avec(mixer(TAPI, ARME, doux(f / 9)), tremble(f, 1.5 * doux(f / 9))),
        frappe=lambda f: mixer(avec(ARME, tremble(12, 1.5)), ABATTU, doux(f / 3)) if f <= 3 else mixer(ABATTU, TAPI, doux((f - 3) / 6)),
        touche=lambda f: mixer(TAPI, TOUCHE, doux(f / 2)) if f <= 2 else mixer(TOUCHE, TAPI, doux((f - 2) / 6)),
    )
    allures = dict(marche=(2 * .22 * H / .64 / images["marche"] * IPS, .5), course=(2 * DEMI_P * H / PORTE_P / images["course"] * IPS, .08), grimpe=(2 * DEMI_G * H / PORTE_G / DUREES["grimpe"] * IPS, .5))

    def finir(n_, p):
        def pose(f):
            deplier.manque = 0.0
            r = deplier(p(f))
            if deplier.manque > .01:
                print(f"  {n_}, image {f} : un membre trop court de {round(deplier.manque, 3)} m")
            return r
        return pose

    return {n_: finir(n_, p) for n_, p in poses.items()}, allures
