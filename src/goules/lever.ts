// Un mort qui se relève (#102, #113) : sur le ventre, il ramène les bras et les genoux sous lui et pousse sur ses mains ; sur le dos, il s'assied, replie une
// jambe et bascule dessus ; puis un genou à terre, une main sur l'autre, et debout. Il part de la pose où il gît et finit dans celle de ses mouvements.
// Les mains et les pieds mènent : posés, ils ne bougent plus jusqu'au pas suivant ; bras et jambes s'en déduisent. Axes de la goule : x vers sa gauche,
// y en haut, z vers l'avant ; mètres d'un corps de 1,66 m, comme dans rampe.ts.
import * as THREE from 'three'
import type { Repos } from './clips.ts'

type Vecteur = [number, number, number]
type Cote = 'g' | 'd'
/** Un os dans les axes de celui qui le porte. */
export interface PoseDOs {
  position: THREE.Vector3
  rotation: THREE.Quaternion
}

/** Une étape. `a` : le côté qui passe devant, `b` : celui dont le genou reste à terre ; x compté vers le dehors. */
interface Etape {
  /** À quelle part du temps il y est, et quelle part du chemin il a faite, de là où il gît vers là où la partie le met et vers le joueur. */
  quand: number
  venu: number
  bassin: [number, number]
  /** De combien chaque os du dos penche en avant (degrés), chacun porté par celui d'avant : au bassin, 90 à plat ventre, -90 sur le dos. */
  dos: { bassin: number; ventre: number; poitrine: number; cou: number; tete: number }
  mains: { a: Vecteur; b: Vecteur }
  /** Les chevilles. null : là où ce pied finira, debout. */
  pieds: { a: Vecteur | null; b: Vecteur | null }
  /** De combien chaque pied pointe vers le sol (degrés). */
  pointes: { a: number; b: number }
  /** Vers où sort le genou `b` ; devant, sinon. */
  genou?: Vecteur
}
/** À plat ventre, les mains sous les épaules, la poitrine décollée. */
const APPUI: Etape = {
  quand: 0.2, venu: 0.1, bassin: [0.15, -0.1], dos: { bassin: 80, ventre: -10, poitrine: -14, cou: -14, tete: -14 },
  mains: { a: [0.27, 0.06, 0.27], b: [0.25, 0.06, 0.3] }, pieds: { a: [0.14, 0.14, -0.84], b: [0.14, 0.14, -0.88] }, pointes: { a: 70, b: 70 },
}
/** À quatre pattes, la tête qui pend. */
const QUATRE: Etape = {
  quand: 0.42, venu: 0.45, bassin: [0.45, -0.34], dos: { bassin: 84, ventre: 4, poitrine: 2, cou: 0, tete: 12 },
  mains: { a: [0.24, 0.07, 0.1], b: [0.24, 0.07, 0.16] }, pieds: { a: [0.13, 0.14, -0.7], b: [0.13, 0.14, -0.76] }, pointes: { a: 70, b: 70 },
}
/** Un pied vient entre les mains, qui portent encore. */
const PASSE: Etape = {
  quand: 0.57, venu: 0.85, bassin: [0.5, -0.27], dos: { bassin: 78, ventre: 6, poitrine: 4, cou: -4, tete: 8 },
  mains: { a: [0.27, 0.07, 0.17], b: [0.24, 0.07, 0.2] }, pieds: { a: null, b: [0.13, 0.14, -0.66] }, pointes: { a: 0, b: 70 },
}
/** Un genou à terre, une main sur l'autre. */
const GENOU: Etape = {
  quand: 0.72, venu: 1, bassin: [0.48, -0.2], dos: { bassin: 36, ventre: 10, poitrine: 8, cou: 0, tete: 6 },
  mains: { a: [0.14, 0.47, 0.22], b: [0.3, 0.36, 0.08] }, pieds: { a: null, b: [0.13, 0.14, -0.6] }, pointes: { a: 0, b: 70 },
}
/** Il pousse sur cette main ; l'autre pied revient. */
const POUSSE: Etape = {
  quand: 0.87, venu: 1, bassin: [0.7, -0.07], dos: { bassin: 36, ventre: 12, poitrine: 8, cou: -6, tete: -4 },
  mains: { a: [0.15, 0.53, 0.2], b: [0.3, 0.52, 0.12] }, pieds: { a: null, b: null }, pointes: { a: 0, b: 0 },
}
/** Assis, renversé sur ses mains, une jambe pliée devant, l'autre repliée à plat. */
const ASSIS: Etape = {
  quand: 0.24, venu: 0.1, bassin: [0.13, -0.25], dos: { bassin: -38, ventre: 16, poitrine: 16, cou: 10, tete: 8 },
  mains: { a: [0.32, 0.06, -0.48], b: [0.34, 0.06, -0.44] }, pieds: { a: [0.15, 0.07, 0.2], b: [0.08, 0.08, 0.06] }, pointes: { a: 0, b: 40 }, genou: [1, 0.25, 0.6],
}
/** Il bascule par-dessus la jambe repliée, les deux mains au sol devant lui. */
const BASCULE: Etape = {
  quand: 0.5, venu: 0.6, bassin: [0.4, -0.22], dos: { bassin: 68, ventre: 8, poitrine: 6, cou: -6, tete: 8 },
  mains: { a: [0.26, 0.07, 0.2], b: [0.27, 0.07, 0.16] }, pieds: { a: [0.15, 0.07, 0.1], b: [0.14, 0.14, -0.56] }, pointes: { a: 0, b: 70 },
}
const [VENTRE, DOS] = [[APPUI, QUATRE, PASSE, GENOU, POUSSE], [ASSIS, BASCULE, GENOU, POUSSE]]
/** Ceux qui vont à quatre pattes, et ceux qui rampent, s'arrêtent en chemin ; sur le dos, ils se retournent d'abord. */
const [A_QUATRE, RAMPANT] = [[{ ...APPUI, quand: 0.35 }, { ...QUATRE, quand: 0.7, venu: 0.8 }], [{ ...APPUI, quand: 0.5, venu: 0.5 }]]

/** Les os qui se plient à deux : celui du haut, celui du bas, le bout, et de quel côté va le bas quand il se plie (1 : vers l'arrière, une jambe). */
const MEMBRES = (['g', 'd'] as const).flatMap((c) => [
  { haut: `bras_${c}`, bas: `avantbras_${c}`, bout: `main_${c}`, c, sens: -1 },
  { haut: `cuisse_${c}`, bas: `jambe_${c}`, bout: `pied_${c}`, c, sens: 1 },
])
/** Entre deux étapes, quand bouge chaque main et chaque pied, du début à la fin : l'un après l'autre, sans quoi il sauterait. */
const FENETRES: Record<string, [number, number]> = { main_a: [0.3, 0.9], main_b: [0, 0.6], pied_a: [0.1, 0.75], pied_b: [0.35, 1] }
/** Un pied ou une main qui se déplace se lève d'autant de son chemin, et au plus de tant (m). */
const [LEVEE, LEVEE_MAX] = [0.25, 0.12]
/** Un pied qui revient de derrière passe à côté de la hanche, écarté d'autant de son chemin, au ras du sol (m) : à dix centimètres sous elle, la jambe pliée ferait un demi-tour en trois images. */
const [CONTOURNE, AU_RAS] = [0.3, 0.04]
/** Un coude ou un genou ne passe pas sous cette hauteur (m). */
const AU_SOL = 0.06
/**
 * À quelle vitesse tournent au plus la ligne de la hanche au pied, ou de l'épaule à la main, et le genou ou le coude autour d'elle (radians par relevé). Quand celui d'un
 * corps couché veut aller droit dans le sol, le côté où il s'en écarte tient à un cheveu, et change d'une image à l'autre : il passe alors par-dessus, sans sauter.
 */
const TOURNE = 26
/** Le dos passe d'une étape à l'autre sans s'y arrêter : sa pose est la moyenne de ce qu'elle est autour de cet instant, à tant près (part du temps). */
const [AUTOUR, POINTS] = [0.09, 9]

/** Une pose dite par ce qui la mène. */
interface Posture {
  bassin: THREE.Vector3
  /** Le tour des os qui ne sont pas d'un membre, depuis le repos : le bassin dans les axes de la goule, les autres dans ceux de l'os qui les porte. */
  tronc: Map<string, THREE.Quaternion>
  /** Les poignets et les chevilles, leur tour, et vers où sort le coude ou le genou. */
  bouts: Map<string, { place: THREE.Vector3; tour: THREE.Quaternion; pli: THREE.Vector3 }>
}
const doux = (k: number) => THREE.MathUtils.smoothstep(k, 0, 1)
const X = new THREE.Vector3(1, 0, 0)
const DROIT = new THREE.Quaternion()

/**
 * Prépare le relevé d'un corps. `de` : ses os tels qu'il gît ; `repos` : son squelette ; `axes` : le tour commun des os au repos ; `places` : chaque os au repos
 * dans celui qui le porte ; `devant` : le côté qui passe devant ; `allure` : comment il va, une fois relevé.
 * Rend sa pose à une part `k` du temps, `vers` étant celle de ses mouvements à cet instant.
 */
export function seLever(de: PoseDOs[], repos: Repos, axes: Repos, places: THREE.Vector3[], devant: Cote, allure: 'debout' | 'quatre pattes' | 'rampe') {
  const { noms, parent, place } = repos
  const taille = repos.jambe / 0.79
  const rang = new Map(noms.map((nom, i) => [nom, i]))
  const estDuMembre = new Set(MEMBRES.flatMap(({ haut, bas, bout }) => [haut, bas, bout]))

  /** Où est chaque os, et de combien il a tourné depuis le repos, dans les axes de la goule. */
  function deplier(pose: PoseDOs[]) {
    const [lieux, tours] = [new Map<string, THREE.Vector3>(), new Map<string, THREE.Quaternion>()]
    for (const [i, os] of noms.entries()) {
      const p = parent.get(os)
      const duParent = p ? tours.get(p)!.clone().multiply(axes.tour.get(p)!) : new THREE.Quaternion()
      lieux.set(os, pose[i]!.position.clone().applyQuaternion(duParent).add(p ? lieux.get(p)! : new THREE.Vector3()))
      tours.set(os, duParent.multiply(pose[i]!.rotation).multiply(axes.tour.get(os)!.clone().invert()))
    }
    return { lieux, tours }
  }
  function lire(pose: PoseDOs[]): Posture & { tours: Map<string, THREE.Quaternion> } {
    const { lieux, tours } = deplier(pose)
    const tronc = new Map(noms.filter((os) => !estDuMembre.has(os)).map((os) => [os, parent.get(os) ? tours.get(parent.get(os)!)!.clone().invert().multiply(tours.get(os)!) : tours.get(os)!]))
    const bouts = new Map(MEMBRES.map(({ haut, bas, bout, sens }) => {
      const ligne = lieux.get(bout)!.clone().sub(lieux.get(haut)!).normalize()
      const pli = lieux.get(bas)!.clone().sub(lieux.get(haut)!)
      pli.addScaledVector(ligne, -pli.dot(ligne))
      // Tendu, il ne dit pas de quel côté il se plie : comme son os.
      if (pli.length() < 0.02) pli.set(0, 0, sens).applyQuaternion(tours.get(haut)!)
      return [bout, { place: lieux.get(bout)!, tour: tours.get(bout)!, pli: pli.normalize() }]
    }))
    return { bassin: lieux.get('bassin')!, tronc, bouts, tours }
  }

  /** Ce qui mène un os couché au repos le long de `de`, sa charnière en travers, vers ce sens et cette charnière. */
  const base = (long: THREE.Vector3, charniere: THREE.Vector3) => {
    const y = long.clone().normalize()
    const x = charniere.clone().addScaledVector(y, -charniere.dot(y)).normalize()
    return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))
  }
  const mener = (long: THREE.Vector3, vers: THREE.Vector3, charniere: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(base(vers, charniere).multiply(base(long, X).transpose()))
  const entre = (a: string, b: string) => place.get(b)!.clone().sub(place.get(a)!)

  /** Le tour de chaque os pour tenir cette posture. `decale` : les places des os, que la chute a un peu écartées. `suite` : où étaient les bras et les jambes, et de combien ils peuvent tourner depuis. */
  function tendre(posture: Posture, decale: THREE.Vector3[], suite?: { avant: Map<string, { ligne: THREE.Vector3; cote: THREE.Vector3 }>; auPlus: number }) {
    const [lieux, tours] = [new Map([['bassin', posture.bassin.clone()]]), new Map([['bassin', posture.tronc.get('bassin')!.clone()]])]
    const lieu = (os: string) => {
      const p = parent.get(os)!
      return decale[rang.get(os)!]!.clone().applyQuaternion(tours.get(p)!.clone().multiply(axes.tour.get(p)!)).add(lieux.get(p)!)
    }
    for (const [os, tour] of posture.tronc) if (os !== 'bassin') (lieux.set(os, lieu(os)), tours.set(os, tours.get(parent.get(os)!)!.clone().multiply(tour)))
    for (const { haut, bas, bout, sens } of MEMBRES) {
      const { place: cible, tour, pli } = posture.bouts.get(bout)!
      const depart = lieu(haut)
      const [os1, os2] = [entre(haut, bas), entre(bas, bout)]
      const [a, b] = [os1.length(), os2.length()]
      const ligne = cible.clone().sub(depart)
      // La main passe tout contre l'épaule quand il se retourne : écartée du coude, sans quoi le bras changerait de côté d'un coup.
      ligne.addScaledVector(pli, -0.15 * taille * (1 - doux(ligne.length() / (0.25 * taille))))
      const l = Math.min(Math.max(ligne.length(), Math.abs(a - b) + 0.02), (a + b) * 0.998)
      ligne.normalize()
      // Quand la main passe tout contre l'épaule, ou le pied contre la hanche, cette ligne ferait un demi-tour d'un coup : ils prennent un peu de retard sur leur chemin.
      const avant = suite?.avant.get(bas)
      if (avant) {
        const ecart = avant.ligne.angleTo(ligne)
        if (ecart > suite!.auPlus) ligne.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ligne, avant.ligne).slerp(DROIT, suite!.auPlus / ecart)).normalize()
      }
      const k = (a * a + l * l - b * b) / (2 * l)
      const large = Math.sqrt(Math.max(a * a - k * k, 0))
      const cote = pli.clone().addScaledVector(ligne, -pli.dot(ligne)).normalize()
      // Le coude ou le genou tourne autour de la ligne de l'épaule à la main : jamais sous le sol, au plus près de là où il voulait aller, et sans quitter d'un coup le côté où il était.
      const haute = new THREE.Vector3(0, 1, 0).addScaledVector(ligne, -ligne.y)
      const pente = haute.length()
      const manque = pente * large > 1e-4 ? (AU_SOL * taille - depart.y - ligne.y * k) / (pente * large) : -1
      if (pente > 1e-4 && (manque > -1 || avant)) {
        haute.normalize()
        const travers = ligne.clone().cross(haute)
        const angleDe = (v: THREE.Vector3) => Math.atan2(v.dot(travers), v.dot(haute))
        const borne = Math.acos(Math.min(1, Math.max(-1, manque)))
        const borner = (angle: number) => Math.min(borne, Math.max(-borne, angle))
        let angle = borner(angleDe(cote))
        if (avant) {
          const la = borner(angleDe(avant.cote))
          let chemin = angle - la
          // Rien dessous : par le plus court.
          if (manque <= -1) chemin = Math.atan2(Math.sin(chemin), Math.cos(chemin))
          angle = la + Math.min(suite!.auPlus, Math.max(-suite!.auPlus, chemin))
        }
        cote.copy(haute).multiplyScalar(Math.cos(angle)).addScaledVector(travers, Math.sin(angle))
      }
      suite?.avant.set(bas, { ligne: ligne.clone(), cote: cote.clone() })
      const milieu = ligne.clone().multiplyScalar(k).addScaledVector(cote, large)
      const charniere = cote.clone().cross(ligne).multiplyScalar(sens)
      tours.set(haut, mener(os1, milieu, charniere))
      tours.set(bas, mener(os2, ligne.multiplyScalar(l).sub(milieu), charniere))
      tours.set(bout, tour.clone())
    }
    return tours
  }

  const depart = lire(de)
  const auDos = new THREE.Vector3(0, 0, 1).applyQuaternion(depart.tours.get('poitrine')!).y > 0
  // Tombé les genoux déjà sous lui : l'étendre pour les ramener n'aurait pas de sens.
  const ramasse = ['pied_g', 'pied_d'].every((pied) => depart.bouts.get(pied)!.place.distanceTo(depart.bassin) < 0.6 * taille)
  const etapes = allure === 'rampe' ? RAMPANT : allure === 'quatre pattes' ? A_QUATRE : auDos ? DOS : ramasse ? VENTRE.slice(1) : VENTRE
  // Assis, il regarde vers ses pieds ; sur le ventre, ou s'il doit s'y mettre, vers où pointe sa tête.
  const vers = new THREE.Vector3(0, 1, 0).applyQuaternion(depart.tours.get('bassin')!).multiplyScalar(etapes === DOS ? -1 : 1)
  const cap = Math.atan2(vers.x, vers.z)
  const Y = new THREE.Vector3(0, 1, 0)
  const tourne = (venu: number) => new THREE.Quaternion().setFromAxisAngle(Y, cap * (1 - venu))
  const [la] = etapes as [Etape]
  const ecart = depart.bassin.clone().sub(new THREE.Vector3(0, 0, la.bassin[1] * taille).applyQuaternion(tourne(0))).setY(0)
  const penche = (degres: number) => new THREE.Quaternion().setFromAxisAngle(X, (degres * Math.PI) / 180)
  const lettre = (c: string): 'a' | 'b' => (c === devant ? 'a' : 'b')

  /** Une étape, là où il en est de son chemin. */
  function poser(etape: Etape, fin: Posture): Posture {
    const tour = tourne(etape.venu)
    const placer = (v: Vecteur, signe = 1) => new THREE.Vector3(signe * v[0], v[1], v[2]).multiplyScalar(taille).applyQuaternion(tour).addScaledVector(ecart, 1 - etape.venu)
    const tronc = new Map([...fin.tronc.keys()].map((os) => [os, penche(etape.dos[os as keyof Etape['dos']] ?? 0)]))
    tronc.get('bassin')!.premultiply(tour)
    const bouts: Posture['bouts'] = new Map(MEMBRES.map(({ bout, c, sens }) => {
      const [signe, qui] = [c === 'g' ? 1 : -1, lettre(c)]
      if (sens < 0) {
        const main = etape.mains[qui]
        // Les coudes en arrière et en dehors ; à plat par terre, les doigts devant, la paume dessous.
        const paume = mener(entre(`avantbras_${c}`, bout), new THREE.Vector3(0.25 * signe, -0.12, 1), new THREE.Vector3(0, signe, 0))
        return [bout, { place: placer(main, signe), tour: paume.premultiply(tour), pli: new THREE.Vector3(0.6 * signe, 0.3, -1).normalize().applyQuaternion(tour) }]
      }
      const pied = etape.pieds[qui]
      const pli = qui === 'b' && etape.genou ? new THREE.Vector3(etape.genou[0] * signe, etape.genou[1], etape.genou[2]) : new THREE.Vector3(0.15 * signe, 0, 1)
      pli.normalize().applyQuaternion(tour)
      return [bout, pied ? { place: placer(pied, signe), tour: tour.clone().multiply(penche(etape.pointes[qui])), pli } : { ...fin.bouts.get(bout)!, pli }]
    }))
    const posture = { bassin: placer([0, ...etape.bassin]), tronc, bouts }
    // Une main levée prolonge l'avant-bras.
    const tours = tendre(posture, places)
    for (const { bas, bout, c, sens } of MEMBRES) if (sens < 0 && etape.mains[lettre(c)][1] >= 0.15) bouts.get(bout)!.tour.copy(tours.get(bas)!)
    return posture
  }

  /** Ce qui manque à une posture tendue pour être la pose lue : le tour de chaque os sur lui-même. */
  const reste = ({ tours, ...posture }: ReturnType<typeof lire>, decale: THREE.Vector3[], suite?: Parameters<typeof tendre>[2]) => {
    const tendus = tendre(posture, decale, suite)
    return new Map(MEMBRES.flatMap(({ haut, bas }) => [haut, bas]).map((os) => [os, tendus.get(os)!.clone().invert().multiply(tours.get(os)!)]))
  }
  const placesDe = de.map(({ position }) => position)
  const suite: NonNullable<Parameters<typeof tendre>[2]> = { avant: new Map(), auPlus: 0 }
  const resteDe = reste(depart, placesDe, suite)
  let dernier = 0

  return (k: number, versPose: PoseDOs[]): PoseDOs[] => {
    const fin = lire(versPose)
    const quand = [0, ...etapes.map((e) => e.quand), 1]
    const cles: Posture[] = [depart, ...etapes.map((e) => poser(e, fin)), fin]
    const entreDeux = (t: number) => {
      const i = Math.max(0, quand.findIndex((q, j) => j > 0 && (t <= q || j === quand.length - 1)) - 1)
      return [i, (t - quand[i]!) / (quand[i + 1]! - quand[i]!)] as const
    }
    // Le dos : la moyenne de sa pose autour de cet instant, sans déborder du début ni de la fin.
    const large = Math.min(AUTOUR, k, 1 - k)
    const posture: Posture = { bassin: new THREE.Vector3(), tronc: new Map(), bouts: new Map() }
    for (let n = 0; n < POINTS; n++) {
      const [i, part] = entreDeux(k + large * ((2 * n) / (POINTS - 1) - 1))
      posture.bassin.addScaledVector(cles[i]!.bassin.clone().lerp(cles[i + 1]!.bassin, part), 1 / POINTS)
      for (const [os, tour] of cles[i]!.tronc) {
        const ici = tour.clone().slerp(cles[i + 1]!.tronc.get(os)!, part)
        const deja = posture.tronc.get(os)
        if (deja) deja.slerp(ici, 1 / (n + 1))
        else posture.tronc.set(os, ici)
      }
    }
    const [i, part] = entreDeux(k)
    const dehors = new THREE.Vector3(1, 0, 0).applyQuaternion(posture.tronc.get('bassin')!).setY(0)
    for (const { bout, c, sens } of MEMBRES) {
      const [debut, bord] = FENETRES[`${bout.split('_')[0]}_${lettre(c)}`]!
      const avance = doux((part - debut) / (bord - debut))
      const [avant, apres] = [cles[i]!.bouts.get(bout)!, cles[i + 1]!.bouts.get(bout)!]
      const chemin = avant.place.distanceTo(apres.place)
      // Depuis là où il gît, ses pieds peuvent être de n'importe quel côté.
      const contourne = sens > 0 && i > 0
      const leve = Math.min(LEVEE * chemin, (contourne ? AU_RAS : LEVEE_MAX) * taille) * Math.sin(Math.PI * avance)
      const pli = avant.pli.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(avant.pli, apres.pli), doux(part)))
      const place = avant.place.clone().lerp(apres.place, avance).add(new THREE.Vector3(0, leve, 0))
      if (contourne) place.addScaledVector(dehors, (c === 'g' ? 1 : -1) * CONTOURNE * chemin * Math.sin(Math.PI * avance))
      posture.bouts.set(bout, { place, tour: avant.tour.clone().slerp(apres.tour, avance), pli })
    }
    const [debut, bout] = [doux(k / quand[1]!), doux((k - quand.at(-2)!) / (1 - quand.at(-2)!))]
    const decale = places.map((p, j) => (j ? placesDe[j]!.clone().lerp(p, debut) : p))
    suite.auPlus = TOURNE * (k - dernier)
    dernier = k
    const tours = tendre(posture, decale, suite)
    const resteVers = reste(fin, places)
    for (const [os, manque] of resteDe) tours.get(os)!.multiply(DROIT.clone().slerp(manque, 1 - debut)).multiply(DROIT.clone().slerp(resteVers.get(os)!, bout))
    return noms.map((os, j) => {
      const p = parent.get(os)
      const monde = tours.get(os)!.clone().multiply(axes.tour.get(os)!)
      return { position: j ? decale[j]! : posture.bassin, rotation: p ? tours.get(p)!.clone().multiply(axes.tour.get(p)!).invert().multiply(monde) : monde }
    })
  }
}
