// Les morceaux que la page fait juger. Seule la page les importe : le jeu n'a pas de musique tant que le porteur n'a pas dit oui.
// Sources et licences : docs/SONS.md, « Musiques ».
const FICHIERS = import.meta.glob<string>('./musiques/*.ogg', { eager: true, query: '?url', import: 'default' })

export const MORCEAUX = [
  { cle: 'musique-guqin', titre: 'Cithare guqin', texte: 'Trois courtes phrases, l’instrument des lettrés chinois. Charlie Huang.' },
  { cle: 'musique-pipa-erhu', titre: 'Pipa et erhu', texte: 'Luth et violon chinois, lent et dépouillé. « night falls early », dan guillano.' },
  { cle: 'musique-gongs', titre: 'Gongs graves', texte: 'Trois coups espacés, plus un signal qu’une musique. jcdecha.' },
  { cle: 'musique-nappe', titre: 'Nappe', texte: 'Un fond de clavier moderne : l’ambiance seule, rien de chinois. Wilfredo Rodríguez.' },
].map((morceau) => ({ ...morceau, adresse: FICHIERS[`./musiques/${morceau.cle}.ogg`] }))
