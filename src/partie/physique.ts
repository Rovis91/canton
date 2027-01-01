// Seul module qui appelle Rapier (docs/DECISIONS.md, « Architecture »). API vérifiée sur les types 0.21.0 : docs/recherche/bibliotheques.md.
import RAPIER from '@dimforge/rapier3d-compat'
import { enColonnes, epaisseur, type Colonnes, type Tas } from './dunes.ts'
import type { Pave, TypePave, Volume } from './decor.ts'
import { PAS } from './pas.ts'

export const RAYON_JOUEUR = 0.35
export const HAUTEUR_JOUEUR = 1.8
/** Hauteur des yeux du joueur au-dessus de ses pieds : c'est de là que part la balle, et de là qu'il voit un ennemi apparaître. */
export const HAUTEUR_YEUX = 1.65

/** Accroupi : avec l'écart que le contrôleur garde en bas et en haut, il passe un trou d'un mètre (#91). */
export const HAUTEUR_ACCROUPI = 0.85

const DEMI_HAUTEUR = HAUTEUR_JOUEUR / 2
// Écart que le contrôleur garde avec le décor : 0,05 et pas moins, voir l'issue 1066 de dimforge/rapier.
const ECART = 0.05
/** Sur les morts : ce qu'il monte au plus en un pas, et de combien ses pieds les suivent en descendant (m). */
const [MONTEE, ACCROCHE] = [0.12, 0.3]
const SANS_ROTATION = { x: 0, y: 0, z: 0, w: 1 }
/** Pente à partir de laquelle le joueur glisse : le contrôleur ne le retient plus. */
const PENTE_DE_GLISSADE = Math.PI / 6
// La même limite, lue au contact du corps. Sur l'arête d'un pavé, le contrôleur mesure la pente à 5 cm de l'arête (son écart) :
// l'arête qu'il tient à 30° se lit à 34,8° une fois le corps posé dessus.
// shortcut: une pente pleine de 30° à 34,8° est dite « au sol » alors que le joueur y glisse (au ralenti, comme avant la revue du
// ticket #12) ; aucun décor n'en a (rampes à 26,6°). À revoir si une telle pente entre dans le jeu.
const COS_APPUI = Math.sqrt(1 - ((Math.sin(PENTE_DE_GLISSADE) * (RAYON_JOUEUR + ECART)) / RAYON_JOUEUR) ** 2)

// Groupes de collision (docs/recherche/bibliotheques.md) : qui est le volume dans les 16 bits hauts, ce qu'il accepte
// dans les 16 bits bas. Une requête voit un volume si chacun accepte l'autre.
const DECOR = 0x0001_ffff
const BARRICADE = 0x0002_ffff
const AJOURE = 0x0004_ffff
/** Un mur, un plancher ou un escalier du quartier : du décor, qui cache en plus un ennemi qui apparaît. */
const MUR = 0x0009_ffff
/** Une part de mur qui cache et n'arrête rien : l'arrêt est tenu par le mur entier. */
const CACHE = 0x0008_ffff
/**
 * Les murs de l'étage sont pleins pour les corps et les balles, mais dessinés avec des fenêtres cassées (outils/blender/decor/batiments.py) :
 * à cette hauteur depuis leur pied (m), ils ne cachent pas.
 * shortcut: au rez-de-chaussée, les lucarnes à barreaux sous plafond cachent encore (moins d'une apparition sur mille s'y voit) ; à ouvrir ici si cela se voit en jeu.
 */
const FENETRES = { etage: 4, de: 0.85, a: 2.55 }
/** Les balles, les plombs et la lecture des pieds d'un ennemi ne voient que le décor plein. */
const VOIT_DECOR = 0xffff_0001
/** Le corps du joueur, son test de sol et la ligne de vue d'un coup d'ennemi voient le décor, ses rambardes et les barricades debout. */
const VOIT_OBSTACLES = 0xffff_0007
/** Ce qui cache un ennemi qui apparaît : ni meuble, ni étal, ni pilier, ni feuillage, ni rien de posé. */
const VOIT_MURS = 0xffff_0008
/** Les corps des joueurs : aucun rayon ne les voit, et ils se traversent entre eux ; seule la pose d'une pièce les évite. */
const JOUEURS = 0x0010_ffff
const VOIT_LA_PLACE = 0xffff_0017
const CACHENT: readonly TypePave[] = ['mur', 'sol', 'dalle', 'rampe', 'marche']

let rapierPret: Promise<void> | undefined

export type Triplet = [number, number, number]

export interface Physique {
  /** Déplace le joueur d'au plus ce vecteur, en butant sur le décor, puis avance la physique d'un pas. */
  deplacerJoueur(dx: number, dy: number, dz: number): void
  /** Le déplacement au sol que `deplacerJoueur` donnerait au joueur pour cette demande, sans le déplacer : le décor l'arrête ou le dévie. */
  prevoirJoueur(dx: number, dy: number, dz: number): { x: number; z: number }
  joueur(): { x: number; y: number; z: number; auSol: boolean }
  /** Un joueur de plus, posé là ; rend son rang. Le premier, de rang 0, naît avec la physique. */
  accueillir(depart: { x: number; z: number; pieds?: number }): number
  /** Le joueur de ce rang est celui dont parlent toutes les fonctions du joueur, jusqu'au prochain appel. */
  incarner(rang: number): void
  /** Le corps de ce joueur n'encombre plus la place d'une pièce : il est parti, ou hors de la partie. */
  absenter(rang: number, absent: boolean): void
  /** Ce qui s'est ajouté depuis la création, et ce qui est debout : de quoi refaire les mêmes solides ailleurs (la page d'un invité). */
  solides(): Solides
  /** Les morts s'entassent ainsi : le joueur marche dessus, il ne les traverse pas. */
  entasser(tas: Tas): void
  /** Range les solides comme ceux-là. */
  suivre(solides: Solides): void
  /** Baisse ou relève le corps du joueur, les pieds en place ; rend vrai s'il est baissé : sous un obstacle, il le reste. */
  accroupir(voulu: boolean): boolean
  /** Pose le joueur au sol à cet endroit, sans buter sur rien. */
  placerJoueur(x: number, z: number, pieds?: number): void
  /** Vrai si la capsule du joueur recoupe un pavé du décor. */
  joueurDansLeDecor(): boolean
  /**
   * Distance du premier pavé du décor ou volume plein sur ce rayon (direction unitaire), ou null s'il n'y en a pas avant la portée.
   * Une balle traverse les barricades et les rambardes ajourées ; avec `obstacles`, le rayon s'arrête à tout ce qui arrête un corps
   * (ligne de vue d'un coup) ; avec 'murs', aux seuls murs, planchers et escaliers du quartier (`CACHENT`).
   */
  lancerRayon(origine: Triplet, direction: Triplet, portee: number, obstacles?: boolean | 'murs'): number | null
  /** Ajoute un volume de barricade, ou de mur s'il est `plein` ('mur' : il cache aussi un ennemi qui apparaît), éteint, et rend son rang. Les mêmes commandes l'ajoutent au même pas : la partie se rejoue à l'identique. */
  ajouter(volume: Volume, plein?: boolean | 'mur'): number
  /** Vrai si ce volume, à 5 cm au-dessus de son sol, recoupe un pavé du décor, une barricade debout ou le joueur. */
  encombre(volume: Volume, sauf?: number): boolean
  /** Dresse la barricade de ce rang parmi les volumes donnés à la création ou ajoutés, ou la couche : vu dès le pas suivant de la partie. */
  barricade(rang: number, debout: boolean): void
  liberer(): void
}

export interface Solides {
  ajoutes: { volume: Volume; plein: boolean | 'mur' }[]
  /** Les rangs de ce qui est debout. */
  debout: number[]
  tas: Tas
}

/** @param volumes Les volumes des barricades, un par emplacement : créés ici, éteints, et jamais retirés (l'ordre de création reste fixe). */
export async function creerPhysique(paves: Pave[], depart: { x: number; z: number; pieds?: number }, volumes: Volume[] = []): Promise<Physique> {
  await (rapierPret ??= RAPIER.init())
  const monde = new RAPIER.World({ x: 0, y: 0, z: 0 }) // la gravité du joueur est tenue par la partie
  monde.timestep = PAS

  for (const { type, centre, taille, pente = 0, penteNord = 0, ajoure, aveugle } of paves) {
    const pied = centre[1] - taille[1] / 2
    const vitre = type === 'mur' && !aveugle && pied > FENETRES.etage
    monde.createCollider(
      RAPIER.ColliderDesc.cuboid(taille[0] / 2, taille[1] / 2, taille[2] / 2)
        .setTranslation(...centre)
        .setCollisionGroups(ajoure ? AJOURE : CACHENT.includes(type) && !vitre ? MUR : DECOR)
        // Un pavé n'a qu'une pente : autour de z, ou autour de x (docs/recherche/bibliotheques.md, « Escaliers et étages »).
        .setRotation(penteNord ? { x: Math.sin(penteNord / 2), y: 0, z: 0, w: Math.cos(penteNord / 2) } : { x: 0, y: 0, z: Math.sin(pente / 2), w: Math.cos(pente / 2) }),
    )
    if (vitre)
      for (const [de, a] of [[0, Math.min(FENETRES.de, taille[1])], [FENETRES.a, taille[1]]] as const)
        if (a > de) monde.createCollider(RAPIER.ColliderDesc.cuboid(taille[0] / 2, (a - de) / 2, taille[2] / 2).setTranslation(centre[0], pied + (de + a) / 2, centre[2]).setCollisionGroups(CACHE))
  }

  const autourDeY = (lacet = 0) => ({ x: 0, y: Math.sin(lacet / 2), z: 0, w: Math.cos(lacet / 2) })
  // Un volume plein arrête ce que le décor arrête : les balles et la vue autant que les corps.
  const dresser = ({ centre, taille, lacet }: Volume, plein: boolean | 'mur' = false) =>
    monde.createCollider(RAPIER.ColliderDesc.cuboid(taille[0] / 2, taille[1] / 2, taille[2] / 2).setTranslation(...centre).setRotation(autourDeY(lacet)).setCollisionGroups(plein === 'mur' ? MUR : plein ? DECOR : BARRICADE).setEnabled(false))
  const barricades = volumes.map((volume) => dresser(volume))

  // Capsule témoin, 1 cm plus fine que celle du joueur : elle ne recoupe le décor que si le joueur y est entré.
  const temoinDe = (demi: number) => new RAPIER.Capsule(demi - RAYON_JOUEUR, RAYON_JOUEUR - 0.01)
  const incarnation = ({ x, z, pieds = 0 }: { x: number; z: number; pieds?: number }) => {
    const corps = monde.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, pieds + DEMI_HAUTEUR + ECART, z))
    return {
      corps,
      capsule: monde.createCollider(RAPIER.ColliderDesc.capsule(DEMI_HAUTEUR - RAYON_JOUEUR, RAYON_JOUEUR).setCollisionGroups(JOUEURS), corps),
      demi: DEMI_HAUTEUR,
      temoin: temoinDe(DEMI_HAUTEUR),
      entier: new RAPIER.Capsule(DEMI_HAUTEUR - RAYON_JOUEUR, RAYON_JOUEUR),
      auSol: false,
      /** Pas de suite où il tombe sans descendre : coincé dans une fente plus étroite que lui, rien ne le porte et il ne tombe plus. */
      suspendu: 0,
    }
  }
  const joueurs = [incarnation(depart)]
  let moi = joueurs[0]!
  const ajoutes: Solides['ajoutes'] = []
  let tas: Tas = {}
  let colonnes: Colonnes = new Map()
  const controleur = monde.createCharacterController(ECART)
  controleur.setMaxSlopeClimbAngle(Math.PI / 4)
  controleur.setMinSlopeSlideAngle(PENTE_DE_GLISSADE)
  controleur.enableAutostep(0.3, 0.2, false)
  controleur.enableSnapToGround(0.3)
  // Un pas à vide : avant lui, ni le contrôleur ni les rayons ne voient le décor.
  monde.step()

  const recoupe = (position: { x: number; y: number; z: number }) =>
    monde.intersectionWithShape(position, SANS_ROTATION, moi.temoin, undefined, VOIT_OBSTACLES, moi.capsule) !== null
  // « Au sol » : le corps, descendu tout droit, se pose à moins de 5 cm sur une surface où le contrôleur le retient.
  // Le `computedGrounded` du contrôleur ne convient pas : il dit oui dès qu'un pavé est à moins de 10 cm du corps avec une normale
  // tant soit peu vers le haut (89,94° de la verticale), fût-ce une arête touchée par le côté ou un pavé caché derrière un autre
  // (source du moteur 0.36.0, `character_controller.rs`, `is_grounded_at_contact_manifold`). Le joueur ressautait alors en l'air
  // contre le flanc d'une rampe, et glissait d'une arête au ralenti, sa chute remise à zéro à chaque pas (revue du ticket #12).
  const porte = (position: { x: number; y: number; z: number }) => {
    // Lancer sans écart : avec l'écart du contrôleur, la normale rendue est fausse au centre d'une dalle (0,57 au lieu de 1 ;
    // même famille que l'issue 1066). `normal2` : la normale du corps là où il touche, vers le bas quand l'appui est à plat.
    const appui = monde.castShape(position, SANS_ROTATION, { x: 0, y: -1, z: 0 }, moi.entier, 0, ECART + 0.05, false, undefined, VOIT_OBSTACLES, moi.capsule)
    return appui !== null && -appui.normal2.y >= COS_APPUI
  }

  /** Où le contrôleur mène le joueur pour ce déplacement demandé. */
  const viserJoueur = (dx: number, dy: number, dz: number) => {
    const p = moi.corps.translation()
    // Un joueur qui se déplace au sol n'est pas poussé vers le bas : sinon le contrôleur perd un pas entier de déplacement une
    // fois sur soixante environ (revue du ticket #3) ; l'accroche au sol du contrôleur suffit à descendre la rampe.
    // La poussée reste dans deux cas, où c'est elle qui fait glisser de l'arête d'un pavé un joueur que seul le bord de sa
    // capsule retient : à l'arrêt, et quand il n'y a pas de sol à moins de 5 cm sous son centre.
    const solDessous = () => monde.castRay(new RAPIER.Ray(p, { x: 0, y: -1, z: 0 }), moi.demi + ECART + 0.05, true, undefined, VOIT_OBSTACLES, moi.capsule)
    if (moi.auSol && dy < 0 && (dx !== 0 || dz !== 0) && solDessous()) dy = 0
    // Position visée par le contrôleur pour ce déplacement, et si elle recoupe le décor.
    const viser = (x: number, z: number) => {
      controleur.computeColliderMovement(moi.capsule, { x, y: dy, z }, undefined, VOIT_OBSTACLES)
      const m = controleur.computedMovement()
      const cible = { x: p.x + m.x, y: p.y + m.y, z: p.z + m.z }
      return { cible, avance: Math.hypot(m.x, m.z), dedans: recoupe(cible) }
    }
    let choix = viser(dx, dz)
    // shortcut: contournement d'un défaut du contrôleur de Rapier 0.21.0, à réexaminer à sa prochaine mise à jour.
    // En biais contre un mur, le contrôleur laisse parfois passer le déplacement entier dans le mur (revue du ticket #2,
    // cause non établie). On réessaie alors un seul axe horizontal à la fois, et on garde celui qui avance le plus.
    if (choix.dedans && !recoupe(p)) {
      const replis = [viser(dx, 0), viser(0, dz), viser(0, 0)].filter((r) => !r.dedans)
      choix = replis.sort((a, b) => b.avance - a.avance)[0] ?? { ...choix, cible: p }
    }
    return { depuis: p, cible: choix.cible }
  }

  /** La hauteur des pieds sur les morts, pour ce corps ; null : il n'y en a pas là. */
  const surLesMorts = ({ x, y, z }: { x: number; y: number; z: number }) => {
    if (!colonnes.size) return null
    const de = y - moi.demi - ECART + 0.3
    const loin = monde.castRay(new RAPIER.Ray({ x, y: de, z }, { x: 0, y: -1, z: 0 }), 6, true, undefined, VOIT_OBSTACLES, moi.capsule)?.timeOfImpact
    const haut = loin === undefined ? 0 : epaisseur(colonnes, x, z, de - loin)
    return haut > 0 ? de - loin! + haut : null
  }

  const physique: Physique = {
    deplacerJoueur(dx, dy, dz) {
      const { auSol } = moi
      const { depuis, cible } = viserJoueur(dx, dy, dz)
      moi.suspendu = dy < 0 && Math.abs(cible.y - depuis.y) < 1e-3 ? moi.suspendu + 1 : 0
      // Un dixième de seconde ainsi vaut un appui : il peut sauter pour en sortir.
      moi.auSol = porte(cible) || moi.suspendu >= 6
      const surEux = surLesMorts(cible)
      const manque = surEux === null ? -Infinity : surEux - (cible.y - moi.demi - ECART)
      // Il gravit le tas, et le redescend sans sauter de bosse en bosse. Sous un plafond trop bas pour s'y tenir, il passe au travers.
      if (manque >= 0 || (auSol && dy <= 0 && manque > -ACCROCHE)) {
        const la = { ...cible, y: cible.y + Math.min(manque, MONTEE) }
        if (!recoupe(la)) [cible.y, moi.auSol] = [la.y, moi.auSol || dy <= 0]
      }
      moi.corps.setNextKinematicTranslation(cible)
      monde.step()
    },
    prevoirJoueur(dx, dy, dz) {
      const { depuis, cible } = viserJoueur(dx, dy, dz)
      return { x: cible.x - depuis.x, z: cible.z - depuis.z }
    },
    joueur() {
      const p = moi.corps.translation()
      // Le contrôleur tient la capsule à l'écart du sol : les pieds du joueur, eux, touchent le sol.
      return { x: p.x, y: p.y - moi.demi - ECART, z: p.z, auSol: moi.auSol }
    },
    accroupir(voulu) {
      const voulue = (voulu ? HAUTEUR_ACCROUPI : HAUTEUR_JOUEUR) / 2
      if (voulue === moi.demi) return voulu
      const { x, y, z } = moi.corps.translation()
      const centre = { x, y: y + voulue - moi.demi, z }
      const forme = temoinDe(voulue)
      // Relevé, il lui faut encore sous le plafond l'écart du contrôleur, et le centimètre du témoin : sans eux, il serait debout et coincé.
      if (!voulu && monde.intersectionWithShape({ ...centre, y: centre.y + ECART + 0.01 }, SANS_ROTATION, forme, undefined, VOIT_OBSTACLES, moi.capsule)) return true
      moi.demi = voulue
      moi.temoin = forme
      moi.entier = new RAPIER.Capsule(voulue - RAYON_JOUEUR, RAYON_JOUEUR)
      moi.capsule.setShape(moi.entier)
      moi.corps.setTranslation(centre, true)
      monde.step()
      return voulu
    },
    placerJoueur(x, z, pieds = 0) {
      moi.corps.setTranslation({ x, y: pieds + moi.demi + ECART, z }, true)
      moi.auSol = false
      moi.suspendu = 0
      monde.step()
    },
    accueillir(depart) {
      const rang = joueurs.push(incarnation(depart)) - 1
      monde.step()
      return rang
    },
    incarner: (rang) => void (moi = joueurs[rang]!),
    absenter: (rang, absent) => void joueurs[rang]!.capsule.setEnabled(!absent),
    solides: () => ({ ajoutes: [...ajoutes], debout: barricades.flatMap((b, rang) => (b.isEnabled() ? [rang] : [])), tas }),
    entasser(neuf) {
      if (neuf !== tas) [tas, colonnes] = [neuf, enColonnes(neuf)]
    },
    suivre({ ajoutes: tous, debout, tas: morts }) {
      physique.entasser(morts)
      // Une autre partie a commencé : ses pièces ne sont pas celles d'avant.
      const autre = ajoutes.findIndex((a, i) => JSON.stringify(a) !== JSON.stringify(tous[i]))
      if (autre >= 0) for (const b of barricades.splice(barricades.length - ajoutes.splice(autre).length)) monde.removeCollider(b, false)
      for (const { volume, plein } of tous.slice(ajoutes.length)) physique.ajouter(volume, plein)
      const oui = new Set(debout)
      for (const [rang, b] of barricades.entries()) if (b.isEnabled() !== oui.has(rang)) b.setEnabled(oui.has(rang))
      monde.step()
    },
    joueurDansLeDecor() {
      return recoupe(moi.corps.translation())
    },
    lancerRayon([ox, oy, oz], [dx, dy, dz], portee, obstacles = false) {
      const rayon = new RAPIER.Ray({ x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz })
      // Le joueur lui-même n'arrête pas le rayon.
      return monde.castRay(rayon, portee, true, undefined, obstacles === 'murs' ? VOIT_MURS : obstacles ? VOIT_OBSTACLES : VOIT_DECOR, moi.capsule)?.timeOfImpact ?? null
    },
    ajouter(volume, plein = false) {
      ajoutes.push({ volume, plein })
      return barricades.push(dresser(volume, plein)) - 1
    },
    encombre({ centre: [x, y, z], taille, lacet }, sauf) {
      // 2 cm de jeu au sol : deux pièces se posent bord à bord, ou contre un mur.
      const forme = new RAPIER.Cuboid(taille[0] / 2 - 0.02, taille[1] / 2 - 0.025, taille[2] / 2 - 0.02)
      return monde.intersectionWithShape({ x, y: y + 0.025, z }, autourDeY(lacet), forme, undefined, VOIT_LA_PLACE, sauf === undefined ? undefined : barricades[sauf]) !== null
    },
    barricade(rang, debout) {
      barricades[rang]!.setEnabled(debout)
      // Un collider allumé ou éteint n'est vu qu'après un pas du monde : sans ce pas, le joueur avancerait encore d'un pas
      // dans une barricade qui vient d'être posée.
      monde.step()
    },
    liberer() {
      monde.free()
    },
  }
  return physique
}
