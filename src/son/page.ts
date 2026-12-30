// La page d'écoute (son.html) : six situations, le choix entre les candidats, des questions, et le texte à renvoyer.
import { MATIERES, TAILLES, type Marcheur, type Matiere, type Taille } from './acoustique.ts'
import { A_CHOISIR, BANQUE, type NomSon } from './banque.ts'
import { mesurer, texteMesures } from './mesures.ts'
import { creerMoteur, type BruitRare, type Moteur } from './moteur.ts'
import { FORCES, QUESTIONS, relire, texteReponses, TITRES } from './reponses.ts'
import { creerSituations, LIEUX, type Arme, type Bruit, type Lieu } from './situations.ts'
import { GROUPES, type Groupe } from './zones.ts'

declare const VERSION_DU_JEU: string
// Troisième tour : les candidats ont changé, les réponses d'avant ne valent plus.
const CLE = 'canton-son-reponses-4'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const creer = <K extends keyof HTMLElementTagNameMap>(balise: K, proprietes: Partial<HTMLElementTagNameMap[K]> = {}, ...enfants: (Node | string)[]) => {
  const element = document.createElement(balise)
  Object.assign(element as object, proprietes)
  element.append(...enfants)
  return element
}
const bouton = (texte: string, onclick: () => unknown) => creer('button', { type: 'button', textContent: texte, onclick })
const rangee = (...boutons: HTMLElement[]) => creer('div', { className: 'boutons' }, ...boutons)

let garde: string | null = null
try {
  garde = localStorage.getItem(CLE)
} catch {
  // Stockage refusé par le navigateur : la page marche, elle ne se souvient de rien.
}
const reponses = relire(garde)
function garder() {
  $<HTMLTextAreaElement>('reponses').value = texteReponses(reponses)
  try {
    localStorage.setItem(CLE, JSON.stringify(reponses))
  } catch {
    // Même raison.
  }
}

/** Des boutons ronds ; `change` reçoit la valeur cochée. */
function radios<T extends string>(nom: string, options: readonly (readonly [T, string])[], coche: T | undefined, change: (valeur: T) => void) {
  return options.map(([valeur, texte]) =>
    creer('label', {}, creer('input', { type: 'radio', name: nom, value: valeur, checked: valeur === coche, onchange: () => change(valeur) }), ` ${texte}`),
  )
}
const reglage = (titre: string, ...contenu: HTMLElement[]) => creer('fieldset', { className: 'reglage' }, creer('legend', { textContent: titre }), ...contenu)
const situation = (titre: string, texte: string, ...contenu: HTMLElement[]) => creer('section', { className: 'situation' }, creer('h3', { textContent: titre }), creer('p', { textContent: texte }), ...contenu)

$('version').textContent = VERSION_DU_JEU

function monter(moteur: Moteur, contexte: AudioContext) {
  const dire = (texte: string) => void ($('direct').textContent = texte)
  const entendu = bouton('Je l’entends', () => {
    const la = jeu.entendue()
    if (la) dire(`Elle était à ${la}.`)
  })
  entendu.disabled = true
  const jeu = creerSituations(moteur, dire, (vient) => {
    entendu.disabled = !vient
    if (vient) entendu.focus()
  })
  const armes = [['pistolet', 'pistolet'], ['chasse', 'fusil de chasse'], ['assaut', 'fusil d’assaut']] as const

  // Ses essais s'écrivent dans la table des zones : toutes les situations les suivent.
  for (const groupe of GROUPES) Object.assign(groupe, reponses.zones[groupe.nom])
  const liste = <T extends string>(groupe: Groupe, quoi: 'taille' | 'matiere', valeurs: Record<T, unknown>) => {
    const choix = creer('select', { onchange: () => {
      Object.assign(groupe, { [quoi]: choix.value })
      reponses.zones[groupe.nom] = { taille: groupe.taille, matiere: groupe.matiere }
      garder()
      void jeu.partout(bruit, [groupe])
    } }, ...Object.keys(valeurs).map((v) => creer('option', { value: v, textContent: v, selected: v === groupe[quoi] })))
    choix.setAttribute('aria-label', `${groupe.nom}, ${quoi === 'taille' ? 'taille' : 'matière'}`)
    return choix
  }
  let grossi = 1

  let bruit: Bruit = 'chasse'
  let derriere: Arme | 'goule-alerte' = 'pistolet'
  const lieux = Object.keys(LIEUX) as Lieu[]

  $('situations').append(
    situation(
      'L’écho de chaque zone',
      'Chaque zone de la carte a sa taille et sa matière : dur (pierre, brique, carreaux), bois, ou doux (sacs, tissus). Change-les si ça ne colle pas : tu entends aussitôt le résultat.',
      reglage('Bruit :', ...radios('quoi', [...armes, ['pas', 'tes pas'], ['goule', 'cri de goule']], bruit, (valeur) => (bruit = valeur))),
      creer('label', { className: 'reglage' }, creer('input', { type: 'checkbox', onchange: (e) => {
        grossi = (e.target as HTMLInputElement).checked ? 2 : 1
        doser()
      } }), ' Grossir l’écho deux fois, seulement pour mieux entendre les différences'),
      creer('div', { className: 'zones' }, ...GROUPES.map((groupe) =>
        creer('div', {}, bouton(groupe.nom, () => jeu.partout(bruit, [groupe])), liste<Taille>(groupe, 'taille', TAILLES), liste<Matiere>(groupe, 'matiere', MATIERES)),
      )),
      rangee(bouton('Toutes à la suite', () => jeu.partout(bruit, GROUPES))),
    ),
    situation(
      'Derrière un mur',
      'Le même bruit, à 12 m devant toi, sans mur puis derrière un mur.',
      reglage('Bruit :', ...radios('derriere', [...armes, ['goule-alerte', 'cri de goule']], derriere, (valeur) => (derriere = valeur))),
      rangee(bouton('Sans mur', () => jeu.mur(derriere, [false])), bouton('Derrière le mur', () => jeu.mur(derriere, [true])), bouton('L’un puis l’autre', () => jeu.mur(derriere, [false, true]))),
    ),
    situation(
      'Les pas changent de sol',
      'Pierre, bois, eau, sable, sans s’arrêter.',
      rangee(...([['joueur', 'Tes pas'], ['goule', 'Les pas d’une goule'], ['sprinteuse', 'Les pas d’une sprinteuse'], ['echafaudeur', 'Un échafaudeur'], ['boss', 'Le boss'], ['chien', 'Un chien']] as [Marcheur, string][]).map(([qui, texte]) => bouton(texte, () => jeu.pas(qui)))),
    ),
    situation(
      'Une goule approche',
      'Ferme les yeux. Elle part de 28 m, derrière un mur, d’un côté tiré au hasard, puis elle vient te frapper.',
      rangee(
        bouton('Lancer', () => jeu.goule()),
        entendu,
      ),
    ),
    situation(
      'Le fond du monde',
      'Le vent, l’eau du canal à ta gauche, et sous un toit le bois et la tôle qui travaillent. Passe d’un lieu à l’autre pendant qu’il joue.',
      rangee(...lieux.map((lieu) => bouton(LIEUX[lieu].nom, () => jeu.fond(lieu)))),
      creer('p', { textContent: 'Dans le jeu, un bruit rare attend quarante secondes de silence. Ici, tu peux le faire venir :' }),
      rangee(...([['rare-choc', 'Choc'], ['rare-grincement', 'Grille'], ['rare-animal', 'Animal'], ['rare-orage', 'Tonnerre']] as [BruitRare, string][]).map(([nom, texte]) => bouton(texte, () => moteur.jouerRare(nom)))),
    ),
    situation(
      'Une vague',
      'Un gong quand elle commence, une nappe quand elle est finie : ceux que tu as aimés.',
      rangee(bouton('Elle commence', () => jeu.vague('debut')), bouton('Elle est finie', () => jeu.vague('fin'))),
    ),
    situation(
      'Les bruits nouveaux',
      'Le mur, la tourelle, la sprinteuse, l’échafaudeur, le filet du pêcheur, le plomb du boss, les haut-parleurs et la partie gagnée. La sprinteuse a deux voix : relance un cri pour entendre l’autre.',
      rangee(...(['joueur-mort', 'joueur-chute', 'tyrolienne', 'menu-bois', 'menu-tampon', 'menu-crayon', 'menu-page', 'mur-pose', 'mur-coup', 'mur-casse', 'demontage', 'tourelle-claquoir', 'tourelle-coup', 'tourelle-chute', 'tourelle-reprise', 'fond-radio', 'sprinteuse-alerte', 'sprinteuse-attaque', 'sprinteuse-repos', 'sprinteuse-pas-pierre', 'echafaudeur-gratte', 'echafaudeur-repos', 'echafaudeur-alerte', 'echafaudeur-attaque', 'filet-balance', 'filet-lance', 'filet-tombe', 'boss-pas', 'plomb-coup', 'plomb-tombe', 'victoire'] as const).map((nom) => bouton(TITRES[nom], () => jeu.essayer(nom, { candidat: 'a', titre: TITRES[nom], retenu: () => 'a' })))),
    ),
  )

  /** « Aucun » laisse A dans les situations : il faut bien y entendre quelque chose. */
  const retenu = (nom: NomSon) => (reponses.sons[nom] === 'aucun' ? 'a' : (reponses.sons[nom] ?? 'a'))
  for (const nom of A_CHOISIR) {
    moteur.choisir({ [nom]: retenu(nom) })
    const cocher = (valeur: string) => {
      reponses.sons[nom] = valeur
      jeu.retenir(nom, retenu(nom))
      garder()
    }
    const options = [...Object.keys(BANQUE[nom]).map((c) => [c, c.toUpperCase()] as const), ['aucun', 'aucun ne va'] as const]
    const boutons = radios(nom, options, reponses.sons[nom], cocher)
    $('choix').append(
      creer(
        'fieldset',
        { className: 'son' },
        creer('legend', { textContent: TITRES[nom] }),
        creer(
          'div',
          {},
          ...options.map(([c], i) => {
            const bloc = creer('span', { className: 'candidat' }, boutons[i]!)
            if (c !== 'aucun') {
              const ecouter = bouton('▶', () => jeu.essayer(nom, { candidat: c, titre: `${TITRES[nom]}, ${c.toUpperCase()}`, retenu: () => retenu(nom) }))
              ecouter.setAttribute('aria-label', `Écouter ${TITRES[nom]}, ${c.toUpperCase()}`)
              bloc.prepend(ecouter)
            }
            return bloc
          }),
        ),
      ),
    )
  }

  const doser = () => moteur.doserEcho((FORCES[reponses.questions.echo!] ?? 1) * grossi)
  doser()
  for (const { cle, question, reponses: options } of QUESTIONS)
    // L'écho se règle en haut, sous la main pendant qu'on écoute.
    $(cle === 'echo' ? 'echo' : 'questions').append(
      creer(
        'fieldset',
        { className: 'son' },
        creer('legend', { textContent: question }),
        rangee(...radios(`question-${cle}`, options.map((o) => [o, o] as const), reponses.questions[cle], (valeur) => {
          reponses.questions[cle] = valeur
          if (cle === 'echo') doser()
          garder()
        })),
      ),
    )

  const remarques = $<HTMLTextAreaElement>('remarques')
  remarques.value = reponses.remarques
  remarques.oninput = () => {
    reponses.remarques = remarques.value
    garder()
  }
  garder()

  $('stop').onclick = jeu.arreter
  $<HTMLInputElement>('volume').oninput = (evenement) => moteur.volumeGeneral((evenement.target as HTMLInputElement).valueAsNumber)
  $('copier').onclick = async () => {
    const texte = $<HTMLTextAreaElement>('reponses')
    try {
      await navigator.clipboard.writeText(texte.value)
      $('copie').textContent = 'Copié : colle-le dans notre conversation.'
    } catch {
      texte.select()
      $('copie').textContent = 'Le navigateur refuse la copie : le texte est sélectionné, fais Ctrl + C.'
    }
  }
  const mesure = $<HTMLButtonElement>('mesurer')
  mesure.onclick = async () => {
    mesure.disabled = true
    $('resultat').textContent = 'Je calcule…'
    try {
      $('resultat').textContent = texteMesures(await mesurer(moteur.tampons, contexte.sampleRate, moteur.etat.choix, FORCES[reponses.questions.echo!]))
    } catch (erreur) {
      $('resultat').textContent = `Mesure impossible : ${String(erreur)}`
    }
    mesure.disabled = false
  }
  setInterval(() => moteur.avancer(), 50)
  // Pour les vérifications de l'agent.
  Object.assign(window, { son: { moteur, jeu, reponses, mesurer: (choix = {}, echo?: number) => mesurer(moteur.tampons, contexte.sampleRate, { ...moteur.etat.choix, ...choix }, echo) } })
}

const demarrer = $<HTMLButtonElement>('demarrer')
demarrer.onclick = async () => {
  demarrer.disabled = true
  $('etat').textContent = 'Je charge les sons…'
  try {
    // Dans le clic : le navigateur n'autorise le son qu'après un geste.
    const contexte = new AudioContext()
    void contexte.resume()
    const moteur = creerMoteur(contexte)
    const echecs = await moteur.charger('tous')
    monter(moteur, contexte)
    $('ouverture').hidden = true
    $('contenu').hidden = false
    if (echecs.length) {
      $('ouverture').hidden = false
      demarrer.hidden = true
      $('etat').textContent = `${echecs.length} sons n’ont pas pu être chargés. À rapporter tel quel : ${echecs.join(', ')}`
    }
  } catch (erreur) {
    $('etat').textContent = `Le son n’a pas pu démarrer. À rapporter tel quel : ${String(erreur)}`
    demarrer.disabled = false
  }
}
