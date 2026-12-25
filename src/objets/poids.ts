// Ce que pèse le lot d'objets, compressé, face au budget du jeu entier (cahier § 6 : 15 Mo).
import { BUDGET, type Fichier } from '../echantillon/poids.ts'

const mo = (octets: number) => `${(octets / 1e6).toFixed(2).replace('.', ',')} Mo`

/** Le jeu n'embarque qu'un état de destruction : on compte les images de matière, et les modèles et la lumière de l'état « moyen ». */
export function peserObjets(fichiers: Fichier[]) {
  const somme = (motif: RegExp) => fichiers.filter((f) => motif.test(f.nom)).reduce((s, f) => s + f.gzip, 0)
  const lot = { matieres: somme(/^(couches|reliefs)-.*\.webp$/), modeles: somme(/^objets-moyen-.*\.glb$/), lumiere: somme(/^lumiere-moyen-.*\.webp$/) }
  const total = lot.matieres + lot.modeles + lot.lumiere
  return {
    ...lot,
    total,
    texte: `Le lot, compressé : ${mo(total)} (matières ${mo(lot.matieres)}, modèles ${mo(lot.modeles)}, lumière ${mo(lot.lumiere)}), sur ${mo(BUDGET)} pour le jeu entier`,
  }
}
