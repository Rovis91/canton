// La porte blindée du bout du quai (#121) dans ses trois états : fermée ; bombée, elle saute à chaque coup du boss ; enfoncée, ses deux battants tombent vers le quai.
import * as THREE from 'three'
import type { Volume } from '../partie/decor.ts'
import type { Etat } from '../partie/partie.ts'
import { creerLueur } from './enMain.ts'

const CHUTE = 0.7 // secondes
const [DEMI, FEUX, RETRAIT] = [3.8, [1.9, 6.92, 1.02], 0.15] as const // mètres, ceux d'objets_blindee.py : la moitié de l'ouverture, un feu, et ce que le volume avance devant le pied du cadre
/** Un coup toutes les 1,1 s tant que le boss cogne. */
export const COUP_DE_BOSS = 1.1

export function creerBlindee({ centre: [x, y, z], taille, lacet = 0 }: Volume, exemplaire: (nom: string) => THREE.Mesh, racine: THREE.Object3D) {
  const porte = new THREE.Group().add(exemplaire('blindee-cadre'))
  porte.rotation.y = lacet
  porte.position.set(x - RETRAIT * Math.sin(lacet), y - taille[1] / 2, z - RETRAIT * Math.cos(lacet))
  const battants = [-1, 1].map((cote) => {
    const pivot = new THREE.Group()
    pivot.position.x = cote * DEMI
    pivot.scale.x = -cote
    const etats = ['blindee-battant', 'blindee-cogne', 'blindee-tombe'].map((nom) => exemplaire(nom))
    pivot.add(...etats)
    porte.add(pivot)
    return { cote, pivot, etats }
  })
  const feux = [-1, 1].map((cote) => {
    const feu = creerLueur()
    feu.position.set(cote * FEUX[0], FEUX[1], FEUX[2])
    porte.add(feu)
    return feu
  })
  racine.add(porte)
  let [chute, montre] = [1, '' as string | null]
  return {
    remettre: () => void (montre = ''),
    image(etat: Etat['blindee'], ouverte: boolean, dt: number, temps: number) {
      if (etat !== montre) {
        chute = etat === 'enfoncee' && montre === 'coups' ? 0 : 1
        montre = etat
      }
      chute = Math.min(1, chute + dt / CHUTE)
      const depuis = temps % COUP_DE_BOSS
      const saute = etat === 'coups' && depuis < 0.3 ? 0.10 * (1 - depuis / 0.3) * Math.cos(depuis * 50) : 0
      for (const { cote, pivot, etats } of battants) {
        const rang = etat === 'enfoncee' ? 2 : etat === 'coups' ? 1 : 0
        for (const [k, m] of etats.entries()) m.visible = k === rang
        const tombe = rang === 2 ? chute ** 2 : 0
        pivot.rotation.set((Math.PI / 2) * tombe, 0.13 * cote * tombe, 0, 'YXZ')
        pivot.position.set(cote * (DEMI + 0.25 * tombe), (cote > 0 ? 0.13 : 0.2) * tombe, saute + 0.5 * tombe)
      }
      for (const feu of feux) {
        // Rouge et battant tant qu'il cogne, vert quand on peut sortir.
        feu.visible = etat === 'coups' || ouverte
        feu.material.color.setRGB(ouverte ? 0.25 : 1, ouverte ? 1 : 0.18, ouverte ? 0.45 : 0.1)
        feu.scale.setScalar(ouverte ? 1.3 : 0.5 + 1.1 * Math.max(0, Math.sin(temps * 9)))
      }
    },
  }
}
