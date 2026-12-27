// Ce que pèse le décor, compressé, face à tout ce qui se charge avant de jouer (cahier § 6 : 20 Mo).
import type { Fichier } from '../echantillon/poids.ts'
import style from '../style/style.json' with { type: 'json' }

const mo = (octets: number) => `${(octets / 1e6).toFixed(2).replace('.', ',')} Mo`

export function peserObjets(fichiers: Fichier[]) {
  const somme = (motif: RegExp) => fichiers.filter((f) => motif.test(f.nom)).reduce((s, f) => s + f.gzip, 0)
  const lot = { matieres: somme(/^(couches|reliefs)-.*\.webp$/), modeles: somme(/^quartier-.*\.glb$|^mobiles-.*\.(glb|webp)$|^vues-.*\.bin$/), lumiere: somme(/^(lumiere|sondes)-.*\.webp$/), armes: somme(/^(armes|mains)-.*\.(glb|webp)$/) }
  const total = lot.matieres + lot.modeles + lot.lumiere + lot.armes
  return {
    ...lot,
    total,
    texte: `Le quartier et les armes, compressés : ${mo(total)} (matières ${mo(lot.matieres)}, modèles ${mo(lot.modeles)}, lumière ${mo(lot.lumiere)}, armes ${mo(lot.armes)}), sur ${mo(style.budgets.total)} pour tout ce qui se charge avant de jouer`,
  }
}
