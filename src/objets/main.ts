// La page des objets 3D : les curseurs, les vues, les fiches. Tout ce qui se dessine est dans affichage.ts.
import { creerAffichage } from './affichage.ts'
import { ETATS, FICHES, VUES, type Etat } from './donnees.ts'

declare const VERSION_DU_JEU: string
const DEPART = { usure: 1, vert: 0.5, obscurite: 0.4 }
type Reglage = keyof typeof DEPART

const el = <E extends HTMLElement>(id: string) => document.getElementById(id) as E
const etat = el('etat')
el('version').textContent = VERSION_DU_JEU

try {
  const affichage = await creerAffichage(el<HTMLCanvasElement>('scene'))
  const destruction = el<HTMLInputElement>('destruction')

  let demande: Etat = ETATS[Number(destruction.defaultValue)]!
  async function detruire(voulu: Etat) {
    demande = voulu
    etat.textContent = 'Chargement…'
    try {
      await affichage.montrer(voulu)
      // Curseur déplacé pendant le téléchargement : c'est le dernier choix qui compte.
      if (demande !== voulu) return
      etat.textContent = ''
    } catch (erreur) {
      console.error(erreur)
      if (demande === voulu) etat.textContent = 'Cet état de destruction n’a pas pu se charger. Relance la page.'
    }
  }
  destruction.addEventListener('input', () => void detruire(ETATS[Number(destruction.value)]!))

  const curseurs = Object.keys(DEPART) as Reglage[]
  const regler = (nom: Reglage, valeur: number) => {
    el<HTMLInputElement>(nom).value = String(valeur)
    affichage.regler(nom, valeur)
  }
  for (const nom of curseurs) {
    el(nom).addEventListener('input', () => affichage.regler(nom, Number(el<HTMLInputElement>(nom).value)))
    regler(nom, DEPART[nom])
  }
  el('depart').addEventListener('click', () => {
    for (const nom of curseurs) regler(nom, DEPART[nom])
    if (destruction.value !== destruction.defaultValue) {
      destruction.value = destruction.defaultValue
      void detruire(ETATS[Number(destruction.value)]!)
    }
  })

  const boutons: HTMLButtonElement[] = []
  const bouton = (parent: string, texte: string, vue: Parameters<typeof affichage.regarder>[0], fiche: string) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = texte
    b.setAttribute('aria-pressed', 'false')
    b.addEventListener('click', () => {
      affichage.regarder(vue)
      el('fiche').textContent = fiche
      for (const autre of boutons) autre.setAttribute('aria-pressed', String(autre === b))
    })
    boutons.push(b)
    el(parent).append(b)
  }
  for (const [nom, vue] of Object.entries(VUES)) bouton('vues', nom, vue, '')
  for (const f of FICHES) bouton('objets', f.nom, f, `${f.nom} (${f.temps} la guerre). ${f.pourquoi}`)
  affichage.regarder(VUES['Vue d’ensemble'], true)

  el<HTMLInputElement>('volumes').addEventListener('change', (e) => affichage.voirVolumes((e.target as HTMLInputElement).checked))

  await detruire(ETATS[Number(destruction.value)]!) // le curseur a pu bouger pendant l'ouverture
  const image = (t: number) => {
    affichage.image(t)
    requestAnimationFrame(image)
  }
  requestAnimationFrame(image)

  // Les chiffres : le poids vient de la construction (vite.objets.config.ts), le reste de la dernière image.
  const poids: { texte?: string } = await fetch('poids.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  setInterval(() => {
    const { appels, triangles } = affichage.rendu
    el('chiffres').textContent = [`${appels} appels de dessin, ${triangles.toLocaleString('fr-FR')} triangles à l’image`, poids.texte].filter(Boolean).join('\n')
  }, 1000)

  Object.assign(window, { objets: { affichage } })
} catch (erreur) {
  console.error(erreur)
  etat.textContent = 'La page n’a pas pu démarrer : ton navigateur a refusé l’affichage 3D, ou un fichier manque. Relance la page ; si le message revient, rapporte-le tel quel.'
}
