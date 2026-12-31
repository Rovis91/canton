// Les trois robots qui jouent des parties entières dans un décor (spec E2, « Robots ») : l'économe, le campeur et le coureur.
// Chacun lit l'état de la partie et ne donne que des commandes, comme le clavier (docs/DECISIONS.md, « Architecture »). Ses trajets viennent de la
// navigation, sa vue du décor de la physique : il a les siennes, celles de la partie ne lui sont pas ouvertes.
import { ARTICLES, ATOUTS, MUNITIONS, SORTE_DU_KIT, prixDuKit, tourelleEnVente, tourellesPayees, type Article, type ArticleAPrix, type PointDAchat } from './achats.ts'
import { ARMES, PISTOLET, estPistolet } from './arme.ts'
import { prixDuGeste } from './construction.ts'
import { distanceAuVolume, type Decor } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import { TYPES, hauteurDe, type EtatEnnemi } from './ennemis.ts'
import { atteintVolume } from './corpsACorps.ts'
import { PIECE, PORTEE_DE_POSE } from './pose.ts'
import { CRABE, duCrabe } from './lagune.ts'
import { creerNavigation, type Point } from './navigation.ts'
import { creerOuvertures } from './ouvertures.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, JOUEUR, type Commandes, type Etat } from './partie.ts'
import { creerHasard, enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { couche } from './sanctuaire.ts'
import { PAS_INTERMEDE } from './vagues.ts'

export const ROBOTS = ['econome', 'campeur', 'coureur'] as const
export type NomRobot = (typeof ROBOTS)[number]

const RADIANS = Math.PI / 180
// L'adresse commune, fixée par la spec : 360 degrés par seconde, 15 pas de réaction devant une nouvelle cible, 2 degrés d'erreur
// au plus à chaque tir, et les munitions lâchées ramassées à moins de 5 m.
const ROTATION = (360 * RADIANS) / 60
const PAS_DE_REACTION = 15
const ERREUR_DE_VISEE = 2 * RADIANS
const RAYON_DES_BOITES = 5
/** L'économe recule devant l'ennemi le plus proche en gardant cette distance (spec). */
const DISTANCE_GARDEE = 8
// Choix de l'auteur, que la spec ne fixe pas. Un robot garde sa cible tant qu'aucune autre n'est plus proche de cette marge :
// sinon, entre deux ennemis à égale distance, il changerait de cible à chaque pas et ne tirerait jamais.
const MARGE_DE_CIBLE = 3
/** Écart de hauteur des pieds au-delà duquel un ennemi est à un autre niveau : il ne menace pas, une boîte ne se ramasse pas. */
const AUTRE_NIVEAU = 3
/** Un point de trajet est atteint à cette distance au sol. */
const ATTEINT = 1
/** Le trajet est redemandé à la navigation au bout de ce nombre de pas, ou dès que son but change. */
const PAS_DE_TRAJET = 20
/** L'économe ne change de sens sur la boucle qu'au bout de ce temps : sinon il hésite sur place entre deux ennemis. */
const PAS_DE_SENS = enPas(0.5)
/**
 * Passé ce temps d'intermède, un robot laisse ses achats et ses pièces. Avec un gong il va sonner, sinon un achat ou une pose toujours
 * refusés le retiendraient sans fin ; sans gong, le campeur rentre à son recoin avant la fin du compte à rebours.
 */
const PATIENCE = { campeur: enPas(30), econome: PAS_INTERMEDE, coureur: PAS_INTERMEDE }

const TOURELLES_DU_CAMPEUR = 2
/** Les places que le campeur essaie pour une tourelle, de son recoin : à ces mètres de lui, tournées de ces degrés par rapport à ce qu'il regarde. */
const PLACES_DE_TOURELLE = [2, 3, 1.5].flatMap((loin) => [40, -40, 80, -80, 0, 130, -130].map((degres) => ({ loin, degres })))

/** Les armes et les atouts, que l'économe achète une fois chacun, du moins cher au plus cher. */
const A_ACHETER_UNE_FOIS: ArticleAPrix[] = ['chasse', 'assaut', 'sulfateuse', ...(Object.keys(ATOUTS) as ArticleAPrix[])]

export interface RobotJoueur {
  /** Les commandes du pas, d'après l'état de la partie. */
  commandes(etat: Etat): Commandes
  liberer(): void
}

/** Ce que le joueur a déjà commandé au panier et pas encore en main : sur son ticket, en route, ou qui l'attend au pied de la grue. */
const commande = ({ panier }: Etat): Article[] => [...panier.ticket, ...panier.enRoute, ...panier.arrivee]

/**
 * L'article que la liste de la spec fait acheter à ce robot dans cet état, ou null s'il n'a plus rien à acheter. Au panier, un
 * article déjà commandé ne se recommande pas, et le ticket en cours compte comme dépensé.
 */
export function articleVoulu(nom: NomRobot, etat: Etat, prix: Difficulte['prix']): Article | null {
  const { portees } = etat.arme
  const attendu = commande(etat)
  const argent = etat.liste?.reste ?? etat.argent
  const libre = (article: ArticleAPrix) => !attendu.includes(article) && prix[article] <= argent
  if (etat.vie < etat.vieMax / 2 && libre('soins')) return 'soins'
  // De quoi remplir une réserve vide, et le pistolet pour la vague : huit chargeurs, quatre de plus à chacune ; sans fin dans l'arène.
  const lots = attendu.filter((a) => a === 'munitions').length
  const vide = lots * MUNITIONS.part < 1 && portees.some((portee) => !estPistolet(portee.nom) && portee.reserve === 0)
  const balles = portees.find((portee) => estPistolet(portee.nom))!.reserve + MUNITIONS.balles * lots
  if ((vide || balles < (8 + 4 * etat.vague) * PISTOLET.chargeur) && prix.munitions <= argent) return 'munitions'
  if (nom === 'coureur') return null
  // Jamais achetés : une arme achetée reste portée, un atout acheté reste possédé.
  const acquis: string[] = [...portees.map((portee) => portee.nom), ...etat.atouts, ...attendu]
  const [moinsCher] = A_ACHETER_UNE_FOIS.filter((article) => !acquis.includes(article)).sort((a, b) => prix[a] - prix[b])
  if (moinsCher && prix[moinsCher] <= argent) return moinsCher
  return etat.armure < JOUEUR.armure && libre('armure') ? 'armure' : null
}

/**
 * @param graine Celle de la partie : l'erreur de visée du robot en sort, par son propre générateur, et le recoin du campeur.
 * @param decor Celui de la partie : il porte la boucle, les recoins et les points d'achat que le robot connaît.
 */
export async function creerRobotJoueur(nom: NomRobot, difficulte: Difficulte, graine: number, { paves, depart, robots, pointsDAchat = {}, gong: disque, ...reste }: Decor): Promise<RobotJoueur> {
  if (!robots?.boucle.length || !robots.recoins.length) throw new Error(`Le décor « ${reste.nom ?? 'sans nom'} » n'a ni boucle ni recoin pour les robots`)
  const BOUCLE = robots.boucle
  /** Au temple, c'est la cloche qui appelle l'assaut. */
  const gong = disque ?? (reste.sanctuaire && reste.cloche)
  let { ou: RECOIN, regard: REGARD_DU_RECOIN, barricade: BARRICADE, devant: DEVANT } = robots.recoins[Math.abs(graine) % robots.recoins.length]!
  /** Ce qui ferme sa porte dans le quartier : une barricade, où il tire au travers, puis un mur plein, et ainsi de suite. */
  const PORTE = typeof BARRICADE === 'string' ? [] : BARRICADE.map((p, i) => ({ ...p, sorte: i % 2 ? ('mur' as const) : ('barricade' as const) }))
  /** La place de tourelle qu'il essaie. */
  let place = 0
  const navigation = await creerNavigation({ paves, depart, ...reste })
  // Les rues qui ne s'ouvrent jamais : il en fait le tour.
  navigation.barrer(creerOuvertures({ paves, depart, ...reste }, true).absents())
  const decor = await creerPhysique(paves, depart)
  const hasard = creerHasard(~graine)
  /** Les barricades debout que sa navigation connaît : elles l'arrêtent comme les ennemis. */
  const debout = new Set<string>()
  /** Les pièces posées que sa navigation connaît, par leurs noms. */
  let connues = ''
  let vue = { lacet: 0, tangage: 0 }
  let cible: number | null = null
  let reaction = 0
  let tirait = false
  let trajet: { but: Point; points: Point[]; age: number } | null = null
  /** Sur la boucle : le rang du point vers lequel il va en avançant, son sens, et depuis combien de pas il le tient. */
  let rang = 0
  let sens = 1
  let pasDeSens = 0
  let pasSurLePoint = 0
  let enVague = false
  /** Pas écoulés depuis le début de l'intermède. */
  let calme = 0

  const auSol = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
  const point = (i: number) => BOUCLE[((i % BOUCLE.length) + BOUCLE.length) % BOUCLE.length]!

  return {
    commandes(etat) {
      const { joueur, ennemis } = etat
      // Au temple, il se replie avec le mur qui tient encore.
      if (etat.sanctuaire) ({ ou: RECOIN, regard: REGARD_DU_RECOIN, barricade: BARRICADE, devant: DEVANT } = robots.recoins[Math.min(etat.sanctuaire.ligne, 2)]!)
      const moi: Point = { x: joueur.x, y: joueur.pieds, z: joueur.z }
      const memeNiveau = (pieds: number) => Math.abs(pieds - joueur.pieds) <= AUTRE_NIVEAU
      // Les pièces posées changent son plan de marche dès qu'il en voit une neuve ou une tombée ; les autres volumes y sont déjà marqués.
      const posees = etat.emplacements.filter((e) => e.posee && e.solidite > 0)
      const tombes = etat.sanctuaire?.palanquins.filter((p) => p.etape === 'tombe') ?? []
      const cle = [...posees.map((e) => e.nom), ...tombes.map((p) => p.id)].join()
      if (cle !== connues) {
        connues = cle
        navigation.refaire(Object.fromEntries([...posees.map((e) => [e.nom, e.volume]), ...tombes.map((p) => [`palanquin${p.id}`, couche(p)])]))
        trajet = null
      }
      for (const { nom: emplacement, solidite, posee } of etat.emplacements)
        if (!posee && solidite > 0 !== debout.has(emplacement)) {
          navigation.fermer(emplacement, solidite > 0)
          if (!debout.delete(emplacement)) debout.add(emplacement)
          trajet = null
        }

      // La cible : le milieu du corps de l'ennemi visible le plus proche ; une barricade ne cache pas, un pavé du décor si.
      const oeil: [number, number, number] = [joueur.x, joueur.pieds + HAUTEUR_YEUX, joueur.z]
      const vers = (e: EtatEnnemi) => {
        const [dx, dy, dz] = [e.x - oeil[0], e.pieds + hauteurDe(e) / 2 - oeil[1], e.z - oeil[2]]
        return { e, dx, dy, dz, distance: Math.hypot(dx, dy, dz) }
      }
      const visible = ({ dx, dy, dz, distance }: ReturnType<typeof vers>) => decor.lancerRayon(oeil, [dx / distance, dy / distance, dz / distance], distance) === null
      // La tête du dragon ne craint rien tant qu'on porte son corps (sanctuaire.ts).
      const parDistance = ennemis.filter((e) => e.id !== etat.sanctuaire?.dragon?.tete || !etat.sanctuaire.dragon.corps.length).map(vers).sort((a, b) => a.distance - b.distance)
      // Le crabe sorti : sa première ficelle qu'il voit, puis son ventre, comme une cible de plus.
      const crabe = etat.lagune?.crabe
      if (crabe && (crabe.etape === 'dehors' || crabe.etape === 'etourdi')) {
        const nu = crabe.ficelles.every((f) => f <= 0)
        for (const [i, point] of (nu ? [CRABE.ventre] : CRABE.ficelles).entries()) {
          const [x, y, z] = duCrabe(crabe, point)
          // De face seulement : derrière, sa carapace la cache.
          const face = nu || point[2] > 1 || Math.sign((joueur.x - crabe.x) * -Math.cos(crabe.cap) + (joueur.z - crabe.z) * Math.sin(crabe.cap)) === Math.sign(point[0])
          if (nu || (crabe.ficelles[i]! > 0 && face)) parDistance.push(vers({ id: -1 - i, type: 'goule', x, z, pieds: y - TYPES.goule.hauteur / 2 } as EtatEnnemi))
        }
        parDistance.sort((a, b) => a.distance - b.distance)
      }
      const proche = parDistance.find(visible)
      const gardee = parDistance.find((v) => v.e.id === cible)
      const visee = gardee && proche && gardee.distance <= proche.distance + MARGE_DE_CIBLE && visible(gardee) ? gardee : proche
      if ((visee?.e.id ?? null) !== cible) [cible, reaction] = [visee?.e.id ?? null, PAS_DE_REACTION]
      else if (reaction > 0) reaction--

      // Où aller. Une boîte de munitions à moins de 5 m, quand la réserve d'une arme portée n'est pas pleine, passe d'abord ; à bout de
      // patience il la laisse, sinon une boîte hors d'atteinte (derrière sa barricade, au-dessus d'un escalier) le retiendrait sans fin.
      const { portees } = etat.arme
      const boite = calme <= PATIENCE[nom] && portees.some((portee) => portee.reserve < ARMES[portee.nom].reserve) ? etat.boites.find((b) => memeNiveau(b.pieds) && auSol(b, moi) < RAYON_DES_BOITES) : undefined
      let but: Point | null = boite ? { x: boite.x, y: boite.pieds, z: boite.z } : null
      const commandes: Commandes = { ...COMMANDES_NEUTRES }
      const debutDeVague = etat.moment === 'vague' && !enVague
      enVague = etat.moment === 'vague'
      calme = enVague ? 0 : calme + 1
      // La boucle se reprend au point le plus proche quand la vague commence : l'intermède l'a mené aux points d'achat.
      if (debutDeVague && nom === 'econome') rang = BOUCLE.reduce((pres, p, i) => (Math.hypot(p.x - moi.x, p.y - moi.y, p.z - moi.z) < Math.hypot(point(pres).x - moi.x, point(pres).y - moi.y, point(pres).z - moi.z) ? i : pres), 0)
      /** Le coureur parcourt la boucle sans s'arrêter ; un point non atteint en 10 s est passé. */
      const courir = () => {
        if ((auSol(point(rang), moi) < ATTEINT && memeNiveau(point(rang).y)) || ++pasSurLePoint >= 600) [rang, pasSurLePoint] = [rang + 1, 0]
        return point(rang)
      }

      /** Prêt : il va frapper le gong, d'un pas devant lui. */
      let sonner = false
      if (etat.moment === 'intermede') {
        // À l'intermède : les achats de sa liste, dans l'ordre ; le campeur met ensuite ce qui reste dans sa barricade
        // et revient à son recoin, ou y revient après avoir sonné ; qui n'a plus rien à faire écourte.
        const tard = calme > PATIENCE[nom]
        const article = tard ? null : articleVoulu(nom, etat, difficulte.prix)
        const aPoser = PORTE.filter((p) => !posees.some(({ volume }) => Math.abs(volume.centre[1] - PIECE[1] / 2 - DEVANT.y) < 1 && auSol({ x: volume.centre[0], z: volume.centre[2] }, p) < 0.5))
        const pont = etat.emplacements.find((e) => e.nom === BARRICADE)
        const { solidite } = difficulte.barricade
        const aPayer = prixDuGeste(difficulte.barricade, !!pont && pont.solidite > 0, etat.rabais)
        const milieu = (carre: NonNullable<(typeof pointsDAchat)[PointDAchat]>): Point => ({ x: (carre.x[0] + carre.x[1]) / 2, y: carre.niveau, z: (carre.z[0] + carre.z[1]) / 2 })
        const acheter = (voulu: Article) => {
          // Au village flottant, on achète au bateau, là où il est à quai ; au temple, à l'étal de la marchande.
          const { lagune: eau } = reste
          const points = etat.lagune?.bateau.etape === 'amarre' ? { ...pointsDAchat, ravitailleur: eau!.escales.find((e) => e.nom === etat.lagune!.bateau.escale)!.carre } : etat.sanctuaire ? { ...pointsDAchat, ravitailleur: reste.sanctuaire!.etals[etat.sanctuaire.ligne > 1 ? 1 : 0] } : pointsDAchat
          const lieu = (Object.keys(ARTICLES) as PointDAchat[]).find((p) => points[p] && (ARTICLES[p] as readonly Article[]).includes(voulu))
          if (lieu && etat.liste?.point === lieu) commandes.acheter = etat.liste.articles.findIndex((a) => a.nom === voulu)
          else if (lieu) but ??= milieu(points[lieu]!)
        }
        const { panier } = pointsDAchat
        // Sans emplacement dans le décor, il ferme sa porte de pièces posées et garde son recoin de tourelles : celles qui n'y sont pas, ou plus. Un kit chacune, à commander une vague à l'avance.
        const tourelles = PORTE.length && place < PLACES_DE_TOURELLE.length ? TOURELLES_DU_CAMPEUR - posees.filter((e) => e.sorte === 'tourelle').length : 0
        const enPoche = { kit: etat.kits, kitMur: etat.kitsMur, kitTourelle: etat.kitsTourelle, kitMine: etat.kitsMine, kitBarbele: etat.kitsBarbele, kitPetards: 0 }
        const kit = panier && nom === 'campeur' && (Object.keys(SORTE_DU_KIT) as (keyof typeof SORTE_DU_KIT)[]).find((article) => {
          const sorte = SORTE_DU_KIT[article]
          const manque = sorte === 'tourelle' ? tourelles : aPoser.filter((p) => p.sorte === sorte).length
          return (article !== 'kitTourelle' || tourelleEnVente(etat.vague)) && enPoche[article] + commande(etat).filter((a) => a === article).length < manque && prixDuKit(article, difficulte, etat.rabais, tourellesPayees(etat.journal) + etat.panier.ticket.filter((a) => a === 'kitTourelle').length) <= (etat.liste?.reste ?? etat.argent)
        })
        const piece = aPoser.find((p) => (p.sorte === 'mur' ? etat.kitsMur : etat.kits) > 0)
        if (tard && gong) sonner = true
        // Ce qui l'attend au pied de la grue se prend d'abord.
        else if (panier && etat.panier.arrivee.length) but ??= milieu(panier)
        else if (article) acheter(article)
        else if (kit && !tard) acheter(kit)
        else if (etat.panier.ticket.length && etat.liste?.point === 'panier') commandes.valider = true
        else if (nom === 'campeur' && piece && !tard) {
          if (auSol(piece, moi) < PORTEE_DE_POSE && memeNiveau(DEVANT.y)) Object.assign(commandes, { apercu: { lacet: piece.lacet, sorte: piece.sorte, ou: piece }, poser: true })
          else but ??= DEVANT
        } else if (nom === 'campeur' && tourelles > 0 && etat.kitsTourelle > 0 && !tard) {
          // Autour de lui, à la première place que le jeu ne refuse pas ; les places passées ne se réessaient pas.
          if (auSol(RECOIN, moi) < ATTEINT && memeNiveau(RECOIN.y)) {
            if (etat.apercu?.sorte === 'tourelle' && etat.apercu.refus) place++
            const { loin, degres } = PLACES_DE_TOURELLE[place] ?? PLACES_DE_TOURELLE[0]!
            const vers = Math.atan2(REGARD_DU_RECOIN.x - RECOIN.x, REGARD_DU_RECOIN.z - RECOIN.z) + degres * RADIANS
            Object.assign(commandes, { apercu: { lacet: 0, sorte: 'tourelle', ou: { x: RECOIN.x + loin * Math.sin(vers), z: RECOIN.z + loin * Math.cos(vers) } }, poser: true })
          } else but ??= RECOIN
        } else if (nom === 'campeur' && pont && pont.solidite < solidite && aPayer <= etat.argent && !tard) {
          if (etat.invite?.emplacement === BARRICADE && etat.invite.refus === null) commandes.interagir = true
          else but ??= DEVANT
        } else if (nom === 'campeur' && auSol(RECOIN, moi) >= ATTEINT && !gong) but ??= RECOIN
        else if (gong) sonner = true
        else {
          commandes.ecourter = true
          if (nom === 'coureur') but ??= courir()
        }
        // Devant le disque, du côté où il regarde.
        if (sonner) but ??= { x: gong!.centre[0] + 1.2 * Math.sin(gong!.lacet ?? 0), y: gong!.centre[1] - gong!.taille[1] / 2, z: gong!.centre[2] + 1.2 * Math.cos(gong!.lacet ?? 0) }
      } else if (nom === 'campeur') but ??= RECOIN
      else if (nom === 'coureur') but ??= courir()
      else {
        // L'économe : tant qu'un ennemi de son niveau est à moins de 8 m, il recule le long de la boucle, dans le sens qui
        // l'éloigne le plus des ennemis proches, les plus proches pesant le plus.
        const menaces = ennemis.filter((e) => memeNiveau(e.pieds)).map((e) => ({ x: moi.x - e.x, z: moi.z - e.z, distance: Math.max(0.1, auSol(e, moi)) }))
        if (menaces.some((m) => m.distance < DISTANCE_GARDEE)) {
          const fuite = menaces.filter((m) => m.distance < 2 * DISTANCE_GARDEE).reduce((f, m) => ({ x: f.x + m.x / m.distance ** 3, z: f.z + m.z / m.distance ** 3 }), { x: 0, z: 0 })
          const gain = (p: Point) => ((p.x - moi.x) * fuite.x + (p.z - moi.z) * fuite.z) / Math.max(0.1, auSol(p, moi))
          if (auSol(point(rang), moi) < ATTEINT && memeNiveau(point(rang).y)) rang += sens
          if (--pasDeSens <= 0 && gain(point(rang - sens)) > gain(point(rang))) [rang, sens, pasDeSens] = [rang - sens, -sens, PAS_DE_SENS]
          but ??= point(rang)
        }
      }

      // Le trajet vient de la navigation ; sans chemin (en l'air, hors du maillage), tout droit.
      if (!but) trajet = null
      else if (!trajet || trajet.age++ >= PAS_DE_TRAJET || auSol(trajet.but, but) > 0.5 || trajet.but.y !== but.y) trajet = { but, points: navigation.trajet(moi, but)?.slice(1) ?? [but], age: 0 }
      // Le premier point de la navigation est celui d'où il part ; les suivants sortent du trajet à mesure qu'il les atteint.
      while (trajet?.points[0] && auSol(trajet.points[0], moi) < 0.3) trajet.points.shift()
      const suivant = trajet?.points[0]

      // La vue : vers la cible, le recul de l'arme compensé ; sans cible, vers où il va. Elle tourne de 6 degrés par pas au plus.
      const auGong = sonner && distanceAuVolume(joueur, gong!) < difficulte.corpsACorps.portee
      const regard = visee ?? (auGong ? { dx: gong!.centre[0] - moi.x, dy: 0, dz: gong!.centre[2] - moi.z } : suivant ? { dx: suivant.x - moi.x, dy: 0, dz: suivant.z - moi.z } : nom === 'campeur' ? { dx: REGARD_DU_RECOIN.x - moi.x, dy: 0, dz: REGARD_DU_RECOIN.z - moi.z } : null)
      let enJoue = false
      if (regard) {
        const lacet = Math.atan2(-regard.dx, -regard.dz) - vue.lacet
        const tour = Math.atan2(Math.sin(lacet), Math.cos(lacet))
        const leve = Math.atan2(regard.dy, Math.hypot(regard.dx, regard.dz)) - (visee ? etat.arme.recul * RADIANS : 0) - vue.tangage
        const angle = Math.hypot(tour, leve)
        enJoue = angle <= ROTATION
        vue = { lacet: vue.lacet + (enJoue ? tour : (tour * ROTATION) / angle), tangage: vue.tangage + (enJoue ? leve : (leve * ROTATION) / angle) }
      }
      Object.assign(commandes, vue)
      commandes.frapper = auGong && etat.pas % 2 === 0 && atteintVolume(joueur, vue.lacet, gong!, difficulte.corpsACorps.portee)

      // L'arme : la dernière arme payante achetée tant qu'il lui reste des munitions, sinon une autre qui en a, sinon le pistolet.
      const chargees = portees.slice(1).filter((payante) => payante.balles + payante.reserve > 0)
      const derniere = etat.journal.vagues.flatMap((v) => v.achats).findLast((a) => a.article in ARMES)?.article
      const portee = chargees.find((payante) => payante.nom === derniere) ?? chargees[0] ?? portees[0]!
      const enMain = portees.indexOf(portee)
      commandes.prendre = enMain === etat.arme.enMain ? null : enMain
      // Le tir : la cible en joue, la réaction passée, et assez proche pour être au moins moitié aussi large que le cône où
      // partent ses balles (dispersion en visant, plus la moitié de son erreur).
      const arme = ARMES[portee.nom]
      commandes.recharger = portee.balles === 0
      const tire = visee !== undefined && enJoue && reaction === 0 && visee.distance * Math.tan(arme.dispersionVisee * RADIANS + ERREUR_DE_VISEE / 2) <= 2 * (visee.e.id < 0 ? CRABE.rayonFicelle : TYPES[visee.e.type].rayon)
      commandes.viser = tire
      commandes.tir = tirait = tire && (arme.continu || !tirait)
      if (commandes.tir) {
        // À chaque tir, une erreur de visée tirée à graine, de 2 degrés au plus.
        const ecart = ERREUR_DE_VISEE * Math.sqrt(hasard())
        const tour = 2 * Math.PI * hasard()
        commandes.lacet += ecart * Math.cos(tour)
        commandes.tangage += ecart * Math.sin(tour)
      }

      // Le déplacement, vers le point suivant du trajet, quelle que soit la vue ; au sprint dès qu'il ne tire pas.
      if (suivant) {
        const d = auSol(suivant, moi)
        const [dx, dz] = [(suivant.x - moi.x) / d, (suivant.z - moi.z) / d]
        const [sin, cos] = [Math.sin(commandes.lacet), Math.cos(commandes.lacet)]
        commandes.avant = -dx * sin - dz * cos
        commandes.droite = dx * cos - dz * sin
        commandes.sprint = !tire
      }
      return commandes
    },
    liberer() {
      navigation.liberer()
      decor.liberer()
    },
  }
}
