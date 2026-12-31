// Les grenades à manche (docs/EPOQUE.md, « La grenade, en détail ») : lancées de la main, elles volent, rebondissent, roulent et explosent.
// Et les cocktails : lancés du même geste, ils se brisent au premier choc et laissent un feu au sol (`FEU`, tenu par la partie).
// Logique de la partie, sans affichage (docs/DECISIONS.md, « Architecture »). Elles ont leur propre monde Rapier, fait des mêmes pavés et volumes que celui du
// joueur : il n'avance que lorsqu'une grenade est dehors, et la partie sans grenade reste au bit près la même.
// API : types 0.21.0 et https://rapier.rs/docs/user_guides/javascript/rigid_bodies (corps dynamiques).
import RAPIER from '@dimforge/rapier3d-compat'
import type { Decor, Volume } from '../partie/decor.ts'
import { TYPES, type EtatEnnemi } from '../partie/ennemis.ts'
import { PAS, enPas } from '../partie/pas.ts'
import type { Triplet } from '../partie/physique.ts'

/** Valeurs de sensation, sauf la longueur, tirée du modèle d'époque, et le rayon, dans ce qu'on en dit (7 à 10 m, docs/EPOQUE.md). Le porteur, le 2026-12-27 : « plus de zone d'effet et qu'elle explose un peu plus vite ». */
export const GRENADE = {
  /** Secondes entre le cordon tiré et l'explosion. */
  delai: 2.5,
  /** Secondes entre le cordon tiré et le lâcher : le geste du bras. */
  geste: 0.5,
  /** Vitesse au lâcher dans la direction du regard, et ce que le bras y ajoute vers le haut (m/s). L'élan du joueur s'ajoute aux deux. */
  vitesse: 16,
  levee: 2.5,
  /** Rayon de l'explosion (m), ce qu'elle retire de près, et jusqu'où elle le retire en entier ; au-delà, la perte baisse en ligne droite jusqu'à 0 au bord. */
  rayon: 9,
  degats: 120,
  plein: 3,
  /** La part que le joueur en prend : le rayon a grandi pour les ennemis, pas pour lui. */
  auLanceur: 0.5,
  /** Mètres. L'axe long est y, la tête vers +y, l'origine au milieu de la longueur. */
  longueur: 0.25,
}
/** Le cocktail, une bouteille : sa longueur, son rayon (m). Il se lance comme la grenade ; sans avoir rien heurté, il se brise au bout de `auPlus` secondes. */
export const COCKTAIL = { longueur: 0.28, rayon: 0.035, auPlus: 8 }
/** Le feu qu'il laisse, valeurs de sensation : son rayon (m), sa durée et le temps entre deux brûlures (s), ce que chacune retire, et la part qu'en prend le joueur. */
export const FEU = { rayon: 2.5, duree: 7, tic: 0.5, degats: 15, auLanceur: 0.4 }
const TETE = { longueur: 0.1, rayon: 0.025 }
const MANCHE = { longueur: GRENADE.longueur - TETE.longueur, rayon: 0.015 }
/** La main au lâcher, vue de l'œil : à droite, vers le bas, devant (m). */
const MAIN: Triplet = [0.25, -0.05, 0.35]
/** Elle culbute en vol, tête en avant (rad/s). */
const CULBUTE = 9
/** Un choc s'entend à partir de ce changement de vitesse, et sonne à pleine force à partir du second (m/s) ; un seul par dixième de seconde. */
const [CHOC, CHOC_FORT] = [1, 12]
const PAS_ENTRE_CHOCS = enPas(0.1)
/** Un ennemi qui bouge de plus que cela en un pas a été replacé : il ne pousse rien en chemin (m). */
const REPLACEMENT = 1

const PAS_DE_DELAI = enPas(GRENADE.delai)
const PAS_DE_GESTE = enPas(GRENADE.geste)

// Groupes de collision : qui il est dans les 16 bits hauts, ce qu'il accepte dans les 16 bits bas (src/partie/physique.ts).
const SOLIDE = 0x0001_ffff
const MOBILE = 0x0002_ffff
/** Le souffle et la main ne sont arrêtés que par ce qui est solide : ni par un ennemi, ni par une autre grenade. */
const VOIT_SOLIDE = 0xffff_0001
const SANS_ROTATION = { x: 0, y: 0, z: 0, w: 1 }

export interface EtatGrenade {
  id: number
  position: Triplet
  /** Quaternion [x, y, z, w]. */
  rotation: [number, number, number, number]
}

/** `grenade` : son `id`, le même du cordon à l'explosion. */
export type EvenementGrenade =
  | { /** Le cordon est tiré : la mèche brûle, le geste commence, la grenade a quitté la réserve. */ type: 'cordon'; grenade: number; /** Son rang, s'il n'est pas le premier. */ lanceur?: number }
  | { /** Elle quitte la main. */ type: 'lancer'; grenade: number }
  | { /** Elle heurte quelque chose. `force` : de 0 à 1. */ type: 'rebond'; grenade: number; point: Triplet; force: number }
  | { /** Elle tombe dans l'eau : perdue. */ type: 'plouf'; grenade: number; point: Triplet }
  | {
      type: 'explosion'
      grenade: number
      point: Triplet
      /** Les points que l'explosion retire à ce qui se tient en ce point : 0 hors de portée, ou derrière un mur ou une barricade debout. À lire dans le pas de l'événement. */
      souffle(cible: Triplet): number
    }

/** `cocktail` : son `id`, le même de la main au feu qu'il laisse ; jamais celui d'une grenade. */
export type EvenementCocktail = {
  type: 'cocktail'
  /** Le chiffon s'allume, le geste commence ; il quitte la main ; il se brise. */
  etape: 'allume' | 'lance' | 'brise'
  cocktail: number
  point: Triplet
  /** Allumé : le rang du lanceur, s'il n'est pas le premier. */
  lanceur?: number
  /** Brisé seulement : la hauteur du sol sous lui, où le feu prend ; null, il n'y en a pas. */
  sol?: number | null
}

export interface Lanceur {
  /** Le joueur en lance une. Sans effet pendant le geste d'une autre. */
  lancer: boolean
  /** Un cocktail, de même ; une grenade demandée au même pas passe avant. */
  cocktail?: boolean
  yeux: Triplet
  lacet: number
  tangage: number
  /** L'élan du joueur (m/s). */
  vitesse: Triplet
}
export interface PasDesGrenades extends Lanceur {
  /** Ses coéquipiers, chacun à son rang : celui de tête est le premier. */
  autres?: Lanceur[]
  ennemis: Pick<EtatEnnemi, 'id' | 'type' | 'x' | 'z' | 'pieds'>[]
  /** Vrai si la barricade, le cassable ou le bidon de ce nom est debout. */
  debout(nom: string): boolean
}

export interface Grenades {
  /** Une barricade que le joueur vient de poser : elle arrête la grenade tant que `debout` le dit de son nom. */
  ajouter(nom: string, volume: Volume): void
  avancer(pas: PasDesGrenades): (EvenementGrenade | EvenementCocktail)[]
  /** Les grenades, ou les cocktails, qui ont quitté la main. */
  etat(sorte?: 'cocktail'): EtatGrenade[]
  liberer(): void
}

/** Ce que retire une explosion à cette distance, sans mur. */
export const degatsA = (distance: number) => GRENADE.degats * Math.min(1, Math.max(0, (GRENADE.rayon - distance) / (GRENADE.rayon - GRENADE.plein)))

export async function creerGrenades(decor: Decor): Promise<Grenades> {
  await RAPIER.init()
  const monde = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  monde.timestep = PAS

  const eaux = (decor.dessin ?? []).filter((p) => p.type === 'eau')
  /** Plus bas, elle n'est plus sur aucun sol : tombée dans le canal, ou lancée par-dessus les murs du pourtour. */
  const fond = eaux.length ? Math.max(...eaux.map((p) => p.centre[1] + p.taille[1] / 2)) : -1
  for (const p of decor.paves) {
    // Le mur que le joueur ne voit pas, au bord du canal, n'arrête que lui : une grenade tombe à l'eau.
    if (p.type === 'mur' && decor.dessin && !decor.dessin.includes(p)) continue
    const { centre, taille, pente = 0, penteNord = 0 } = p
    monde.createCollider(
      RAPIER.ColliderDesc.cuboid(taille[0] / 2, taille[1] / 2, taille[2] / 2)
        .setTranslation(...centre)
        .setCollisionGroups(SOLIDE)
        .setRotation(penteNord ? { x: Math.sin(penteNord / 2), y: 0, z: 0, w: Math.cos(penteNord / 2) } : { x: 0, y: 0, z: Math.sin(pente / 2), w: Math.cos(pente / 2) }),
    )
  }
  const volume = (nom: string, { centre, taille, lacet = 0 }: Volume) => ({
    nom,
    solide: monde.createCollider(
      RAPIER.ColliderDesc.cuboid(taille[0] / 2, taille[1] / 2, taille[2] / 2)
        .setTranslation(...centre)
        .setRotation({ x: 0, y: Math.sin(lacet / 2), z: 0, w: Math.cos(lacet / 2) })
        .setCollisionGroups(SOLIDE)
        .setEnabled(false),
    ),
  })
  const volumes = Object.entries({ ...decor.emplacements, ...decor.bidons }).map(([nom, v]) => volume(nom, v))

  // Le premier pas range tout le décor, 5 à 10 ms : ici, au chargement, plutôt qu'au premier lancer.
  monde.step()

  const corpsDesEnnemis = new Map<number, RAPIER.RigidBody>()
  const enVol: { id: number; cocktail: boolean; corps: RAPIER.RigidBody; /** Pas avant l'explosion, celui du lâcher compris. */ reste: number; vitesse: RAPIER.Vector; muette: number }[] = []
  /** De chaque lanceur : les pas qu'il reste à son geste en cours, 0 s'il n'en fait pas, et ce que ce geste lance. */
  const gestes: { reste: number; unCocktail: boolean }[] = []
  let suivante = 0

  function suivreLesEnnemis(ennemis: PasDesGrenades['ennemis']) {
    const vus = new Set<number>()
    for (const { id, type, x, z, pieds } of ennemis) {
      vus.add(id)
      const { rayon, hauteur } = TYPES[type]
      const place = { x, y: pieds + hauteur / 2, z }
      const corps = corpsDesEnnemis.get(id)
      if (!corps) {
        const neuf = monde.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(place.x, place.y, place.z))
        monde.createCollider(RAPIER.ColliderDesc.capsule(hauteur / 2 - rayon, rayon).setCollisionGroups(MOBILE), neuf)
        corpsDesEnnemis.set(id, neuf)
        continue
      }
      const avant = corps.translation()
      if (Math.hypot(place.x - avant.x, place.y - avant.y, place.z - avant.z) > REPLACEMENT) corps.setTranslation(place, true)
      else corps.setNextKinematicTranslation(place)
    }
    for (const [id, corps] of corpsDesEnnemis)
      if (!vus.has(id)) {
        monde.removeRigidBody(corps)
        corpsDesEnnemis.delete(id)
      }
  }

  function lacher({ yeux, lacet, tangage, vitesse }: Lanceur, unCocktail: boolean) {
    const [sin, cos, plat, haut] = [Math.sin(lacet), Math.cos(lacet), Math.cos(tangage), Math.sin(tangage)]
    const regard = { x: -sin * plat, y: haut, z: -cos * plat }
    const [droite, bas, devant] = MAIN
    const bras = { x: cos * droite + regard.x * devant, y: bas + regard.y * devant, z: -sin * droite + regard.z * devant }
    const depart = { x: yeux[0], y: yeux[1], z: yeux[2] }
    // Contre un mur, le bras ne s'étend que jusqu'à lui : la grenade ne naît jamais dedans ni derrière.
    const mur = monde.castShape(depart, SANS_ROTATION, bras, new RAPIER.Ball(GRENADE.longueur / 2), 0, 1, true, undefined, VOIT_SOLIDE)
    const part = mur ? mur.time_of_impact : 1
    const corps = monde.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(depart.x + bras.x * part, depart.y + bras.y * part, depart.z + bras.z * part)
        .setLinvel(vitesse[0] + regard.x * GRENADE.vitesse, vitesse[1] + regard.y * GRENADE.vitesse + GRENADE.levee, vitesse[2] + regard.z * GRENADE.vitesse)
        .setAngvel({ x: -cos * CULBUTE, y: 0, z: sin * CULBUTE })
        // Pas de `setCcdEnabled` : mesuré, une planche de 2 cm arrête déjà un corps à 150 m/s (grenade.test.ts garde le cas du jeu).
        .setAngularDamping(4) // sans frottement de roulement dans Rapier, elle roulerait sans fin
    )
    const piece = ({ longueur, rayon }: typeof TETE, y: number, densite: number) =>
      monde.createCollider(RAPIER.ColliderDesc.cylinder(longueur / 2, rayon).setTranslation(0, y, 0).setDensity(densite).setRestitution(0.35).setFriction(1.2).setCollisionGroups(MOBILE), corps)
    if (unCocktail) piece(COCKTAIL, 0, 1000)
    else {
      piece(TETE, MANCHE.longueur / 2, 2500)
      piece(MANCHE, -TETE.longueur / 2, 700)
    }
    enVol.push({ id: suivante, cocktail: unCocktail, corps, reste: unCocktail ? enPas(COCKTAIL.auPlus) : PAS_DE_DELAI - PAS_DE_GESTE + 1, vitesse: corps.linvel(), muette: 0 })
    return suivante++
  }

  function exploser(grenade: number, { x, y, z }: RAPIER.Vector): EvenementGrenade {
    // Le souffle part un peu au-dessus du sol, pour qu'une marche ou un pavé en saillie ne l'étouffe pas ; jamais à travers un plafond.
    const plafond = monde.castRay(new RAPIER.Ray({ x, y, z }, { x: 0, y: 1, z: 0 }), 0.25, true, undefined, VOIT_SOLIDE)?.timeOfImpact ?? 0.25
    const point: Triplet = [x, y + Math.max(0, plafond - 0.05), z]
    return {
      type: 'explosion',
      grenade,
      point,
      souffle(cible) {
        const vers = { x: cible[0] - point[0], y: cible[1] - point[1], z: cible[2] - point[2] }
        const distance = Math.hypot(vers.x, vers.y, vers.z)
        if (distance >= GRENADE.rayon) return 0
        // Les derniers 5 cm ne comptent pas : une barricade ou un bidon n'est pas à l'abri derrière sa propre face.
        const portee = distance - 0.05
        if (portee <= 0) return GRENADE.degats
        const direction = { x: vers.x / distance, y: vers.y / distance, z: vers.z / distance }
        return monde.castRay(new RAPIER.Ray({ x: point[0], y: point[1], z: point[2] }, direction), portee, true, undefined, VOIT_SOLIDE) ? 0 : degatsA(distance)
      },
    }
  }

  /** Le sol sous ce point, où le liquide coule en brûlant. */
  function briser(cocktail: number, { x, y, z }: RAPIER.Vector): EvenementCocktail {
    const chute = monde.castRay(new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), 30, true, undefined, VOIT_SOLIDE)
    return { type: 'cocktail', etape: 'brise', cocktail, point: [x, y, z], sol: chute ? y - chute.timeOfImpact : null }
  }

  return {
    ajouter: (nom, v) => void volumes.push(volume(nom, v)),
    avancer(pas) {
      const evenements: (EvenementGrenade | EvenementCocktail)[] = []
      const lanceurs = [pas, ...(pas.autres ?? [])]
      for (const [rang, l] of lanceurs.entries()) {
        const geste = (gestes[rang] ??= { reste: 0, unCocktail: false })
        if (!(l.lancer || l.cocktail) || geste.reste) continue
        Object.assign(geste, { reste: PAS_DE_GESTE + 1, unCocktail: !l.lancer })
        const lui = rang > 0 && { lanceur: rang }
        evenements.push(geste.unCocktail ? { type: 'cocktail', etape: 'allume', cocktail: suivante, point: l.yeux, ...lui } : { type: 'cordon', grenade: suivante, ...lui })
      }
      if (gestes.every((g) => !g.reste) && enVol.length === 0) return evenements
      for (const { nom, solide } of volumes) if (solide.isEnabled() !== pas.debout(nom)) solide.setEnabled(pas.debout(nom))
      suivreLesEnnemis(pas.ennemis)
      for (const [rang, l] of lanceurs.entries()) {
        const geste = gestes[rang]!
        if (!geste.reste || --geste.reste) continue
        const id = lacher(l, geste.unCocktail)
        evenements.push(geste.unCocktail ? { type: 'cocktail', etape: 'lance', cocktail: id, point: l.yeux } : { type: 'lancer', grenade: id })
      }
      monde.step()

      for (const g of [...enVol]) {
        const p = g.corps.translation()
        const v = g.corps.linvel()
        const choc = Math.hypot(v.x - g.vitesse.x, v.y - g.vitesse.y + 9.81 * PAS, v.z - g.vitesse.z)
        g.vitesse = v
        g.muette--
        const point: Triplet = [p.x, p.y, p.z]
        if (choc > CHOC && !g.cocktail && g.muette <= 0) {
          g.muette = PAS_ENTRE_CHOCS
          evenements.push({ type: 'rebond', grenade: g.id, point, force: Math.min(1, choc / CHOC_FORT) })
        }
        if (p.y < fond) {
          // Le plan ne dessine que dix mètres du canal : au nord, il va jusqu'à l'autre rive.
          if (eaux.some(({ centre, taille }) => p.z < centre[2] + taille[2] / 2)) evenements.push({ type: 'plouf', grenade: g.id, point })
        } else if (g.cocktail) {
          if (choc <= CHOC && --g.reste > 0) continue
          evenements.push(briser(g.id, p))
        } else if (--g.reste <= 0) evenements.push(exploser(g.id, p))
        else continue
        monde.removeRigidBody(g.corps)
        enVol.splice(enVol.indexOf(g), 1)
      }
      return evenements
    },
    etat: (sorte) =>
      enVol.filter((g) => g.cocktail === (sorte === 'cocktail')).map(({ id, corps }) => {
        const [p, r] = [corps.translation(), corps.rotation()]
        return { id, position: [p.x, p.y, p.z], rotation: [r.x, r.y, r.z, r.w] }
      }),
    liberer: () => monde.free(),
  }
}
