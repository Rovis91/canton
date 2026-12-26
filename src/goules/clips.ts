// Les mouvements, prêtés d'un corps à l'autre : écrits pour un squelette, ils se jouent sur tous, et à l'envers pour un gaucher.
// Chaque mouvement est coupé en deux couches, le haut du corps et les jambes : une goule touchée en pleine course court toujours.
import * as THREE from 'three'

/** Les os que mène la marche, même quand le haut du corps fait un geste. */
const JAMBES = /^(bassin|cuisse|jambe|pied)/
/**
 * Deux repères posés à côté du bassin, que les mouvements tournent à la place des os ; le jeu y ajoute la tenue de chaque goule, puis tourne l'os.
 * `buste` : le tour du ventre, bassin du geste compris, sans quoi la pente du bassin de la course s'ajouterait à celle du geste ; sa place dit
 * de combien le bassin s'écarte du repos, en longueurs de jambe. `regard` : le tour de la tête.
 */
export const [BUSTE, REGARD] = ['buste', 'regard']

/** Un squelette au repos, dans les axes de la goule : la place et le tour de chaque os. */
export interface Repos {
  noms: string[]
  parent: Map<string, string | null>
  place: Map<string, THREE.Vector3>
  tour: Map<string, THREE.Quaternion>
  /** La longueur d'une jambe, de la hanche à la cheville. */
  jambe: number
}
export function lireRepos({ bones }: THREE.Skeleton): Repos {
  const place = new Map(bones.map((os) => [os.name, os.getWorldPosition(new THREE.Vector3())]))
  const entre = (a: string, b: string) => place.get(a)!.distanceTo(place.get(b)!)
  return {
    noms: bones.map((os) => os.name),
    parent: new Map(bones.map((os) => [os.name, (os.parent as THREE.Bone).isBone ? os.parent!.name : null])),
    place,
    tour: new Map(bones.map((os) => [os.name, os.getWorldQuaternion(new THREE.Quaternion())])),
    jambe: entre('cuisse_g', 'jambe_g') + entre('jambe_g', 'pied_g'),
  }
}

export interface Couches {
  haut: THREE.AnimationClip
  bas: THREE.AnimationClip
  duree: number
}
const autreCote = (os: string) => os.replace(/_[gd]$/, (cote) => (cote === '_g' ? '_d' : '_g'))

/** Le mouvement écrit pour le squelette `de`, pour un squelette dont les os au repos sont tournés comme ceux de `vers`. */
export function preter(clip: THREE.AnimationClip, de: Repos, vers: Repos, miroir: boolean): Couches {
  const pistes = new Map(clip.tracks.map((piste) => [piste.name, piste]))
  const tourDuParent = (r: Repos, os: string) => (r.parent.get(os) ? r.tour.get(r.parent.get(os)!)! : new THREE.Quaternion())
  const neuves = new Map<string, THREE.KeyframeTrack>()
  for (const os of vers.noms) {
    const source = miroir ? autreCote(os) : os
    const lue = pistes.get(`${source}.quaternion`)!
    const [avant, apres] = [tourDuParent(de, source), de.tour.get(source)!.clone().invert()]
    const [avantNous, apresNous] = [tourDuParent(vers, os).clone().invert(), vers.tour.get(os)!]
    const valeurs = new Float32Array(lue.values.length)
    const q = new THREE.Quaternion()
    for (let i = 0; i < valeurs.length; i += 4) {
      q.fromArray(lue.values, i).premultiply(avant).multiply(apres)
      if (miroir) q.set(q.x, -q.y, -q.z, q.w)
      q.premultiply(avantNous).multiply(apresNous).toArray(valeurs, i)
    }
    neuves.set(os, new THREE.QuaternionKeyframeTrack(`${os === 'tete' ? REGARD : os}.quaternion`, Array.from(lue.times), Array.from(valeurs)))
  }
  const deplace = pistes.get('bassin.position')!
  const depart = de.place.get('bassin')!.toArray()
  const ecarts = Array.from(deplace.values, (v, i) => ((v - depart[i % 3]!) / de.jambe) * (miroir && i % 3 === 0 ? -1 : 1))
  // Le ventre, bassin compris.
  const [bassin, ventre] = [neuves.get('bassin')!, neuves.get('ventre')!]
  const temps = bassin.times.length > ventre.times.length ? bassin.times : ventre.times
  const [duBassin, duVentre] = [bassin, ventre].map((p) => new THREE.QuaternionLinearInterpolant(p.times, p.values, 4))
  const tours = Array.from(temps, (t) => new THREE.Quaternion().fromArray(duBassin!.evaluate(t)).multiply(new THREE.Quaternion().fromArray(duVentre!.evaluate(t))).toArray())
  const haut = [new THREE.QuaternionKeyframeTrack(`${BUSTE}.quaternion`, Array.from(temps), tours.flat()), ...[...neuves].filter(([os]) => !JAMBES.test(os) && os !== 'ventre').map(([, piste]) => piste)]
  const bas = [new THREE.VectorKeyframeTrack(`${BUSTE}.position`, Array.from(deplace.times), ecarts), ...[...neuves].filter(([os]) => JAMBES.test(os)).map(([, piste]) => piste)]
  return { haut: new THREE.AnimationClip(clip.name, clip.duration, haut), bas: new THREE.AnimationClip(clip.name, clip.duration, bas), duree: clip.duration }
}
