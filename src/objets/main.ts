// Le catalogue du décor : les fiches par lieu, la liste à revoir, les réglages. Tout ce qui se dessine est dans affichage.ts.
import { ARMES, creerAffichage, MOBILES, QUARTIER } from './affichage.ts'
import { DEPART, lieuDe, ORDRE_DES_LIEUX, VUES, type Fiche } from './donnees.ts'

declare const VERSION_DU_JEU: string
type Reglage = keyof typeof DEPART
const GARDE = 'canton-objets-a-revoir'
const SOURCES: Record<string, string> = { vu: 'forme vue sur une photo d’époque', décrit: 'décrit par un texte', supposé: 'forme supposée, sans photo trouvée' }

const el = <E extends HTMLElement>(id: string) => document.getElementById(id) as E
const etat = el('etat')
el('version').textContent = VERSION_DU_JEU

/** Le navigateur peut refuser de garder la liste (navigation privée) : elle vit alors le temps de la page. */
function lireListe() {
  try {
    const lu: unknown = JSON.parse(localStorage.getItem(GARDE) ?? '[]')
    return new Set(Array.isArray(lu) ? lu.filter((n): n is string => typeof n === 'string') : [])
  } catch {
    return new Set<string>()
  }
}

try {
  const affichage = await creerAffichage(el<HTMLCanvasElement>('scene'))

  const curseurs = Object.keys(DEPART) as Reglage[]
  const regler = (nom: Reglage, valeur: number) => {
    el<HTMLInputElement>(nom).value = String(valeur)
    affichage.regler(nom, valeur)
  }
  for (const nom of curseurs) {
    el(nom).addEventListener('input', () => affichage.regler(nom, Number(el<HTMLInputElement>(nom).value)))
    regler(nom, DEPART[nom])
  }
  el('depart').addEventListener('click', () => curseurs.forEach((nom) => regler(nom, DEPART[nom])))
  el<HTMLInputElement>('lampe').addEventListener('change', (e) => affichage.eclairer((e.target as HTMLInputElement).checked))
  el<HTMLInputElement>('volumes').addEventListener('change', (e) => affichage.voirVolumes((e.target as HTMLInputElement).checked))

  const bouton = (parent: HTMLElement, texte: string, action: () => void) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = texte
    b.addEventListener('click', action)
    parent.append(b)
    return b
  }

  // --- Les fiches, dans l'ordre de la visite ---------------------------------------------------------------------------------------
  const armes = Object.keys(ARMES.armes)
  const fiches: (Omit<Fiche, 'oeil' | 'cible'> & Partial<Fiche>)[] = [...QUARTIER.fiches, ...MOBILES.fiches, ...ARMES.fiches]
  const visite = ORDRE_DES_LIEUX.flatMap((lieu) => fiches.filter((f) => lieuDe(f) === lieu))
  const boutons = new Map<string, HTMLButtonElement>()
  const aRevoir = lireListe()
  let rang = -1

  function ecrireListe() {
    const noms = visite.map((f) => f.nom).filter((n) => aRevoir.has(n))
    el('compte').textContent = String(noms.length)
    el<HTMLTextAreaElement>('liste').value = noms.length ? `À revoir :\n${noms.map((n) => `- ${n} : `).join('\n')}` : 'Rien : tout est accepté.'
    for (const [nom, b] of boutons) b.classList.toggle('revoir', aRevoir.has(nom))
    if (rang >= 0) el('revoir').setAttribute('aria-pressed', String(aRevoir.has(visite[rang]!.nom)))
    try {
      localStorage.setItem(GARDE, JSON.stringify(noms))
    } catch {
      /* la liste vit le temps de la page */
    }
  }

  function montrer(i: number) {
    rang = (i + visite.length) % visite.length
    const f = visite[rang]!
    const arme = armes.find((a) => f.modeles.includes(a)) ?? null
    affichage.montrerArme(arme)
    if (f.oeil && f.cible) affichage.regarder({ oeil: f.oeil, cible: f.cible })
    el('fiche').hidden = false
    el('gestes').hidden = !arme
    el('nom').textContent = f.nom
    el('ou').textContent = `${rang + 1} sur ${visite.length} — ${f.lieu} — ${f.temps} la guerre — ${SOURCES[f.source] ?? f.source}`
    el('pourquoi').textContent = f.pourquoi
    for (const [nom, b] of boutons) b.setAttribute('aria-pressed', String(nom === f.nom))
    const b = boutons.get(f.nom)!
    b.closest('details')!.open = true
    b.scrollIntoView({ block: 'nearest' })
    ecrireListe()
  }

  for (const lieu of ORDRE_DES_LIEUX) {
    const ici = visite.filter((f) => lieuDe(f) === lieu)
    if (!ici.length) continue
    const bloc = document.createElement('details')
    const titre = document.createElement('summary')
    titre.textContent = `${lieu} (${ici.length})`
    const rangee = document.createElement('div')
    rangee.className = 'boutons'
    bloc.append(titre, rangee)
    for (const f of ici) boutons.set(f.nom, bouton(rangee, f.nom, () => montrer(visite.indexOf(f))))
    el('catalogue').append(bloc)
  }
  for (const [nom, vue] of Object.entries(VUES))
    bouton(el('vues'), nom, () => {
      rang = -1
      affichage.montrerArme(null)
      affichage.regarder(vue)
      el('fiche').hidden = true
      for (const b of boutons.values()) b.setAttribute('aria-pressed', 'false')
    })

  el('precedent').addEventListener('click', () => montrer(rang - 1))
  el('suivant').addEventListener('click', () => montrer(rang + 1))
  el('revoir').addEventListener('click', () => {
    const { nom } = visite[rang]!
    if (!aRevoir.delete(nom)) aRevoir.add(nom)
    ecrireListe()
  })
  el('vider').addEventListener('click', () => {
    if (!aRevoir.size || !confirm('Vider la liste « À revoir » ?')) return
    aRevoir.clear()
    ecrireListe()
  })
  el('copier').addEventListener('click', async () => {
    const liste = el<HTMLTextAreaElement>('liste')
    try {
      await navigator.clipboard.writeText(liste.value)
      el('copier').textContent = 'Copié'
    } catch {
      liste.select() // copie refusée par le navigateur : le texte est sélectionné, prêt pour Ctrl+C
      el('copier').textContent = 'Fais Ctrl+C'
    }
    setTimeout(() => (el('copier').textContent = 'Copier la liste'), 2000)
  })
  el('tir').addEventListener('click', () => affichage.animer('tir'))
  el('recharge').addEventListener('click', () => affichage.animer('recharge'))
  ecrireListe()

  affichage.regarder(VUES['Le quai']!, true)
  const image = (t: number) => {
    affichage.image(t)
    requestAnimationFrame(image)
  }
  requestAnimationFrame(image)
  etat.textContent = ''

  // Les chiffres : le poids vient de la construction (vite.objets.config.ts), le reste de la dernière image.
  const poids: { texte?: string } = await fetch('poids.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  setInterval(() => {
    const { appels, triangles } = affichage.rendu
    el('chiffres').textContent = [`${appels} appels de dessin, ${triangles.toLocaleString('fr-FR')} triangles à l’image`, poids.texte].filter(Boolean).join('\n')
  }, 1000)

  Object.assign(window, { objets: { affichage, montrer, visite } })
} catch (erreur) {
  console.error(erreur)
  etat.textContent = 'La page n’a pas pu démarrer : ton navigateur a refusé l’affichage 3D, ou un fichier manque. Relance la page ; si le message revient, rapporte-le tel quel.'
}
