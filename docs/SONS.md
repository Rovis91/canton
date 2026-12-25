# Sons

Chaque son du jeu, avec sa source et sa licence, relue sur la page d'origine avant d'entrer dans le dépôt.

| Fichier | Ce que c'est | Source | Auteur | Licence | Relue le |
|---|---|---|---|---|---|
| `src/jeu/tir.wav` | Un coup de feu, découpé (0,5 s, mono, 48 kHz) dans l'enregistrement « 22 Magnum.wav » du lot « Gunshots » | https://opengameart.org/content/gunshots | kurt | CC0 (domaine public) ; la page indique « Copyright/Attribution Notice: None needed » | 2026-12-23 |

## Tirs candidats de l'échantillon (E3)

Trois enregistrements par arme, entre lesquels le porteur choisit dans l'échantillon. Tous viennent de The Free Firearm Sound Library, pris dans l'archive jointe à sa page OpenGameArt : `Prepared SFX Library.7z`, 193 954 738 octets, SHA-1 `1eed3824b14e23209a2db95c800c7954947ee6c8`, téléchargée le 2026-12-25 depuis <https://opengameart.org/sites/default/files/Prepared%20SFX%20Library.7z>. Les prises d'origine (WAV stéréo 96 kHz 24 bits) ne sont pas dans le dépôt ; `outils/blender/sons.py` refait les six fichiers à partir de l'archive.

| Fichier | Ce que c'est | Page | Prise dans l'archive | Auteurs | Licence | Licence dans l'archive | Modifications | Relue le |
|---|---|---|---|---|---|---|---|---|
| `src/echantillon/sons/pistolet-a.wav` | Tir de pistolet, candidat A (Walther PPQ, micro proche) | https://opengameart.org/content/the-free-firearm-sound-library | `Prepared SFX Library/Walther PPQ/X_39P.wav` | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney (Still North Media) | CC0 ; la page dit : « Our team holds CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit » | aucun fichier de licence | premier tir de la prise, 0,9 s ; canaux mélangés en mono ; 48 kHz, 16 bits ; fondu de fin de 0,25 s ; crête à −1 dB. Aucune synthèse. 29 échantillons du tir découpé (mono, 48 kHz) touchent le plafond avant la mise à niveau | 2026-12-25 |
| `src/echantillon/sons/pistolet-b.wav` | Tir de pistolet, candidat B (1911, micro proche) | https://opengameart.org/content/the-free-firearm-sound-library | `Prepared SFX Library/1911/A_42P.wav` | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney (Still North Media) | CC0 ; la page dit : « Our team holds CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit » | aucun fichier de licence | premier tir de la prise, 0,9 s ; canaux mélangés en mono ; 48 kHz, 16 bits ; fondu de fin de 0,25 s ; crête à −1 dB. Aucune synthèse. 111 échantillons du tir découpé (mono, 48 kHz) touchent le plafond avant la mise à niveau | 2026-12-25 |
| `src/echantillon/sons/pistolet-c.wav` | Tir de pistolet, candidat C (Bersa, micro proche) | https://opengameart.org/content/the-free-firearm-sound-library | `Prepared SFX Library/Bersa/F_47P.wav` | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney (Still North Media) | CC0 ; la page dit : « Our team holds CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit » | aucun fichier de licence | premier tir de la prise, 0,9 s ; canaux mélangés en mono ; 48 kHz, 16 bits ; fondu de fin de 0,25 s ; crête à −1 dB. Aucune synthèse. 126 échantillons du tir découpé (mono, 48 kHz) touchent le plafond avant la mise à niveau | 2026-12-25 |
| `src/echantillon/sons/pompe-a.wav` | Tir de fusil à pompe, candidat A (Benelli Nova, micro proche) | https://opengameart.org/content/the-free-firearm-sound-library | `Prepared SFX Library/Nova/O_21P.wav` | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney (Still North Media) | CC0 ; la page dit : « Our team holds CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit » | aucun fichier de licence | premier tir de la prise, 1,4 s ; canaux mélangés en mono ; 48 kHz, 16 bits ; fondu de fin de 0,25 s ; crête à −1 dB. Aucune synthèse. 92 échantillons du tir découpé (mono, 48 kHz) touchent le plafond avant la mise à niveau | 2026-12-25 |
| `src/echantillon/sons/pompe-b.wav` | Tir de fusil à pompe, candidat B (Winchester Model 12, micro proche) | https://opengameart.org/content/the-free-firearm-sound-library | `Prepared SFX Library/Model 12/K_22P.wav` | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney (Still North Media) | CC0 ; la page dit : « Our team holds CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit » | aucun fichier de licence | premier tir de la prise, 1,4 s ; canaux mélangés en mono ; 48 kHz, 16 bits ; fondu de fin de 0,25 s ; crête à −1 dB. Aucune synthèse. 102 échantillons du tir découpé (mono, 48 kHz) touchent le plafond avant la mise à niveau | 2026-12-25 |
| `src/echantillon/sons/pompe-c.wav` | Tir de fusil à pompe, candidat C (Benelli Nova, micro à mi-distance) | https://opengameart.org/content/the-free-firearm-sound-library | `Prepared SFX Library/Nova/O_17P.wav` | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney (Still North Media) | CC0 ; la page dit : « Our team holds CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit » | aucun fichier de licence | premier tir de la prise, 1,4 s ; canaux mélangés en mono ; 48 kHz, 16 bits ; fondu de fin de 0,25 s ; crête à −1 dB. Aucune synthèse. 114 échantillons du tir découpé (mono, 48 kHz) touchent le plafond avant la mise à niveau | 2026-12-25 |

Réserves, à dire au porteur :

- **Origine.** Le site des auteurs (freefirearmsfx.com, puis une page de stillnorthmedia.com) est fermé. La phrase de licence n'a été lue que sur la page OpenGameArt, déposée le 2014-03-09 par un administrateur du site, qui cite la page d'accueil de la bibliothèque et nomme les quatre auteurs. Deux copies d'époque du site d'origine existent peut-être dans la Wayback Machine, qui a refusé les lectures automatiques : `web.archive.org/web/20140918062909/http://freefirearmsfx.com/` et `web.archive.org/web/20160913053631/http://www.stillnorthmedia.com/firearm-sound-library.html`, à ouvrir à la main. La fiche de l'Internet Archive qui porte le même nom est un dépôt d'un particulier d'avril 2026 : elle ne prouve rien.
- **Saturation.** Dans les six tirs, des échantillons touchent le plafond avant la mise à niveau (colonne « Modifications » ; deux à quatre fois plus dans la prise d'origine en stéréo 96 kHz) : le tir a saturé le micro à l'enregistrement, comme souvent de près. Cela ne se rattrape pas et se juge à l'oreille.
- **Tir actuel du jeu.** `src/jeu/tir.wav` (première ligne de cette page) vient d'un lot dont l'auteur écrit qu'il a retrouvé les fichiers sur son ordinateur et que les armes n'étaient pas les siennes : la page affiche CC0, l'origine est douteuse (`docs/recherche/sons-v1.md` § 1.3). À remplacer avant toute mise en ligne, au plus tard à E6, par le tir que le porteur aura choisi ici.

Écarté : le lot « gunshot-sounds » du même site, dont la page annonce CC0 mais dont le fichier joint `creativecommons.txt` dit CC-BY 3.0. Écartés aussi, pour doute sur l'origine malgré une mention CC0 : les bandes « USC Sound Effects Library » de l'Internet Archive (copies d'effets de studios de cinéma) ; détail dans `docs/recherche/sons-v1.md` § 1.3.

## Banque de sons (page d'écoute, E3)

Les sons retenus par le porteur le 2026-12-25, et les candidats des quatre bruits qui restent à trancher sur la page d'écoute (`son.html`). 83 fichiers Ogg Vorbis dans `src/son/sons/`, 1,2 Mo. Les candidats recalés sont dans l'historique de git (commit `9f9b7e9`). `outils/blender/banque-son.py` refait tous les fichiers à partir des originaux et dit, pour chacun, quel passage est pris.

- **Licence.** Tout est CC0. Pour chaque son Freesound, la page donnée ci-dessous a été ouverte le 2026-12-25 : elle affiche « Creative Commons 0 » et rien d'autre. Un nom d'auteur `deleted_user_…` est celui d'un compte fermé depuis ; la page et la licence restent.
- **D'où viennent les fichiers.** Les sons Freesound ont été pris sans compte dans FSD50K (<https://zenodo.org/records/4060432>), le jeu de données publié par Freesound, qui contient ces sons convertis en mono 44,1 kHz. Le jeu, en tant que compilation, est en CC BY 4.0 : Fonseca, Favory, Pons, Font, Serra, « FSD50K: an open dataset of human-labeled sound events », 2020. L'archive de The Free Firearm Sound Library est celle décrite plus haut. Le lot de zer0_sol (`shotgunsounds.zip`) vient de sa page OpenGameArt, qui dit : « Feel free to use these sounds without attribution » ; le zip ne contient aucun fichier de licence.
- **Modifications, les mêmes pour tous** : découpe, canaux mélangés en mono, 48 kHz, fondus de début et de fin, niveau amené à −20 LUFS sans dépasser −1 dB de crête (les sons brefs restent plus faibles : leur sonie est dans `src/son/sonies.json`, le moteur rattrape), Ogg Vorbis 80 kb/s. En plus : les tirs perdent le retour de leur champ de tir, 200 dB par seconde après leur premier dixième de seconde ; les boucles (`fond-*`) ont leur fin fondue dans leur début ; les rechargements de pistolet sont un montage de plusieurs bruits, dont un accéléré. Aucune synthèse.

| Fichiers (`src/son/sons/`) | Ce que c'est | Variantes | Source, auteur, page | Licence |
|---|---|---|---|---|
| `tir-pistolet-a*` | tir de pistolet, Colt 1911, candidat A | 2 | `Prepared SFX Library/1911/A_42P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pistolet-b*` | tir de pistolet, PPSh au coup par coup (la cartouche du Type 54), candidat B | 5 | `Prepared SFX Library/PPSh/P_30P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pompe-a*` | tir de fusil à pompe, Winchester Model 12, candidat A | 2 | `Prepared SFX Library/Model 12/K_22P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pompe-b*` | tir de fusil à pompe, Benelli Nova, candidat B | 2 | `Prepared SFX Library/Nova/O_17P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-assaut-a*` | tir de fusil d’assaut, AK-47 (le Type 56 en est la copie), candidat A | 4 | `Prepared SFX Library/AK-47/C_28P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `recharge-pistolet-a*` | rechargement de pistolet (montage) | 1 | « Ballisong Click », supersound23, <https://freesound.org/people/supersound23/sounds/431533/> ; « shotgun sounds », lensflare8642, <https://freesound.org/people/lensflare8642/sounds/145209/> | CC0 |
| `recharge-pompe-a*` | rechargement de fusil à pompe | 1 | `4 Shell Reload.mp3`, zer0_sol, <https://opengameart.org/content/shotgun-reload-sound-effects> | CC0 |
| `pas-pierre-a*` | pas, pierre | 5 | « paving_17c_boots_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273116/> | CC0 |
| `pas-bois-a*` | pas, bois | 5 | « WoodType_1_Footstep_LeatherBoot.wav », monte32, <https://freesound.org/people/monte32/sounds/405112/> | CC0 |
| `pas-eau-a*` | pas, flaque | 3 | « running through a puddle », launemax, <https://freesound.org/people/launemax/sounds/249930/> | CC0 |
| `pas-sable-a*` | pas, sable (en fait de la terre et du gravier) | 5 | « Footsteps_6_Dirt_shoe.wav », monte32, <https://freesound.org/people/monte32/sounds/353799/> | CC0 |
| `pas-verre-a*` | pas, verre cassé, verre frotté, candidat A | 4 | « Glass Breaking_1-2.aif », lucaslara, <https://freesound.org/people/lucaslara/sounds/154466/> | CC0 |
| `pas-verre-b*` | pas, verre cassé, éclats qui rebondissent, candidat B | 3 | « glass_shard_bounce_2.ogg », C_Rogers, <https://freesound.org/people/C_Rogers/sounds/203378/> ; « glass_shard_bounce.ogg », C_Rogers, <https://freesound.org/people/C_Rogers/sounds/203379/> ; « glass_shard_bounce_3.ogg », C_Rogers, <https://freesound.org/people/C_Rogers/sounds/203380/> | CC0 |
| `pas-verre-c*` | pas, verre cassé, candidat C | 1 | « breaking glass with feet.wav », squidge316, <https://freesound.org/people/squidge316/sounds/404923/> | CC0 |
| `goule-pas-pierre-a*` | pas de goule, pierre | 5 | « paving_01c_barefeet_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273102/> | CC0 |
| `goule-pas-bois-a*` | pas de goule, bois | 3 | « Passos arrastados.wav », pollyschambers, <https://freesound.org/people/pollyschambers/sounds/428981/> | CC0 |
| `goule-repos-a*` | goule au repos | 3 | « Wheezing », thedapperdan, <https://freesound.org/people/thedapperdan/sounds/205012/> | CC0 |
| `goule-alerte-a*` | goule qui te voit | 1 | « screech.wav », Chesshunter, <https://freesound.org/people/Chesshunter/sounds/340940/> | CC0 |
| `goule-attaque-a*` | goule qui va frapper | 1 | « SZ_Zombies_02.wav », PaulMorek, <https://freesound.org/people/PaulMorek/sounds/196720/> | CC0 |
| `goule-mort-a*` | mort d’une goule, dernier souffle (la voix de la goule au repos), ralenti, candidat A | 1 | « Wheezing », thedapperdan, <https://freesound.org/people/thedapperdan/sounds/205012/> | CC0 |
| `goule-mort-b*` | mort d’une goule, râle (l’auteur du bruit d’attaque), ralenti, candidat B | 1 | « SZ_Zombies_01.wav », PaulMorek, <https://freesound.org/people/PaulMorek/sounds/196721/> | CC0 |
| `goule-mort-c*` | mort d’une goule, cri qui s’éteint, ralenti, candidat C | 1 | « Scream_ooa-1.aif », RutgerMuller, <https://freesound.org/people/RutgerMuller/sounds/104038/> | CC0 |
| `goule-touchee-a*` | balle dans une goule | 1 | « Squelch_4.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/148972/> | CC0 |
| `joueur-touche-a*` | le joueur prend un coup | 4 | « human grunts 2 », Halgrimm, <https://freesound.org/people/Halgrimm/sounds/218894/> | CC0 |
| `barricade-coup-a*` | coup sur une barricade | 3 | « Door impact 1.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164566/> ; « Door impact 7.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164568/> ; « Door impact 9.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164571/> | CC0 |
| `barricade-casse-a*` | barricade qui casse | 1 | « Wood Crack 1 », utsuru, <https://freesound.org/people/utsuru/sounds/183453/> | CC0 |
| `chute-corps-a*` | chute d’un corps | 4 | « Body fall_04.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346692/> ; « Body fall_03.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346693/> ; « Body fall_02.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346694/> ; « Body fall_01.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346695/> | CC0 |
| `fond-vent-a*` | vent (boucle) | 1 | « Soft Wind Blowing.mp3 », Aeonemi, <https://freesound.org/people/Aeonemi/sounds/180328/> | CC0 |
| `fond-eau-a*` | eau du canal (boucle) | 1 | « boat_on_the_dock.wav », suonidigenova, <https://freesound.org/people/suonidigenova/sounds/55041/> | CC0 |
| `travail-bois-a*` | bois qui travaille | 4 | « CHAIR,_WOODEN_SQUEAKS2.wav », rightpurdy, <https://freesound.org/people/rightpurdy/sounds/159645/> | CC0 |
| `travail-tole-a*` | tôle qui travaille | 1 | « cemeterygate3.aif », celadon_noise, <https://freesound.org/people/celadon_noise/sounds/399453/> | CC0 |
| `rare-choc-a*` | choc au loin | 1 | « Door slam far.aiff », kd_jack, <https://freesound.org/people/kd_jack/sounds/217796/> | CC0 |
| `rare-grincement-a*` | grille au loin | 1 | « cemeterygate16.aif », celadon_noise, <https://freesound.org/people/celadon_noise/sounds/399449/> | CC0 |
| `rare-animal-a*` | animal au loin | 1 | « owl.wav », Anthousai, <https://freesound.org/people/Anthousai/sounds/398734/> | CC0 |
| `rare-orage-a*` | tonnerre au loin | 1 | « Distant Thunder isolated.wav », dr19, <https://freesound.org/people/dr19/sounds/414064/> | CC0 |

Réserves :

- **Sable.** Les pas dans du vrai sable trouvés en CC0 ont la mer ou le vent derrière eux : le son retenu est de la terre et du gravier.
- **Rechargement de pistolet.** Aucun enregistrement libre d'un vrai rechargement n'a pu être pris sans compte : le son retenu est composé avec un couteau papillon et une culasse de fusil à pompe. De meilleurs existent en CC0, à télécharger à la main : tableau ci-dessous.
- **Goule qui va frapper** (`goule-attaque-a`) **et mort B** (`goule-mort-b`) : l'auteur écrit en plaisantant « Recorded from a live zombie » ; il ne dit donc pas comment le son a été fait. Gardés : rien n'y désigne une autre œuvre. Un doute de plus les écarterait.
- **Saturation.** `goule-alerte-a` : 2,9 % des échantillons de la prise d'origine touchent le plafond, surtout à la fin (l'auteur dit que son micro est mauvais). À juger à l'oreille.
- **Écartés après relecture.** « ruin wind.wav » (Freesound 69509), CC0 affiché mais origine douteuse : format d'ancien fichier de jeu, et le même compte publie d'autres « Ambient » aux noms de zones de jeu. « Dragons Dying Breath » (276577) : 18,7 % de la prise au plafond.

### Armes chinoises des années 50

| Arme du jeu | Modèle d'époque | Son employé |
|---|---|---|
| Pistolet | Type 54, copie du Tokarev TT-33 soviétique (Type 51 dès 1951) | Colt 1911, dont le mécanisme du Tokarev s'inspire ; ou PPSh au coup par coup, même cartouche 7,62 × 25 |
| Fusil d'assaut | Type 56, adopté en 1956, copie de l'AK-47 | AK-47 |
| Fusil à pompe | aucun modèle réglementaire trouvé ; à défaut, le Winchester Model 12, que les Américains avaient dans le Pacifique et en Corée ; **douteux** pour l'époque : aucune trace d'un fusil à pompe en mains chinoises (`EPOQUE.md`, branche de l'histoire) | Winchester Model 12 |

Sources, lues le 2026-12-25 : [Type 54](https://en.wikipedia.org/wiki/Type_54_pistol), [TT-33](https://en.wikipedia.org/wiki/TT_pistol), [Type 56](https://en.wikipedia.org/wiki/Type_56_assault_rifle), [PPSh-41](https://en.wikipedia.org/wiki/PPSh-41), [Winchester Model 12](https://en.wikipedia.org/wiki/Winchester_Model_1912).

À télécharger à la main (compte Freesound gratuit ; CC0 lu sur chaque page le 2026-12-25) :

| Bruit | Page | Ce que l'auteur en dit |
|---|---|---|
| Recharger le pistolet | <https://freesound.org/people/GluonFish/sounds/867734/> | réplique d'un pistolet TT, au poids et aux cotes : chargeur, culasse, chien |
| Pomper le fusil à pompe | <https://freesound.org/people/Guy_Personface/sounds/796560/> | vrai Winchester 1897, l'arme voisine, pompé à trois vitesses |
| Recharger le fusil d'assaut | <https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/674742/> | chargeur d'AK-47, monté à partir de répliques à billes |

### Musiques

À faire juger sur la page d'écoute ; **aucune n'est dans le jeu**. Pages lues le 2026-12-25. Extraits en stéréo, −20 LUFS, fondus au bout.

| Fichier (`src/son/musiques/`) | Ce que c'est | Source, auteur, page | Licence |
|---|---|---|---|
| `musique-guqin` | cithare guqin, trois phrases : gammes qiliang et wumei, harmoniques | Charlie Huang, <https://commons.wikimedia.org/wiki/File:Qiliang_diao.ogg>, <https://commons.wikimedia.org/wiki/File:Fanyin.ogg>, <https://commons.wikimedia.org/wiki/File:Wumei_diao.ogg> (« Own work, all rights released ») | domaine public |
| `musique-pipa-erhu` | pipa et erhu, la première minute | « night falls early », dan guillano, <https://archive.org/details/NightFallsEarly> | CC0 |
| `musique-gongs` | coups de gong graves et lents | « Gong_Hits_slow.wav », jcdecha, <https://freesound.org/people/jcdecha/sounds/235459/>, pris dans FSD50K | CC0 |
| `musique-nappe` | clavier d'ambiance moderne, hors d'époque, les 45 premières secondes | « Ambient music test, Yamaha CK61 », Wilfredo Rodríguez, <https://commons.wikimedia.org/wiki/File:Ambient_music_test,_Yamaha_CK61.flac> | CC0 |

Écarté : « Gong Mongolian temple » (Freesound 365035), CC0 dans FSD50K mais CC BY 4.0 sur sa page.
