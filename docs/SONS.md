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

Les candidats entre lesquels le porteur choisit sur la page d'écoute (`son.html`). 163 fichiers Ogg Vorbis dans `src/son/sons/`, 2,48 Mo ; un seul candidat par son restera dans le jeu, 0,8 à 1,3 Mo selon les choix. `outils/blender/banque-son.py` les refait tous à partir des originaux et dit, pour chacun, quel passage est pris.

- **Licence.** Tout est CC0. Pour chaque son Freesound, la page donnée ci-dessous a été ouverte le 2026-12-25 : elle affiche « Creative Commons 0 » et rien d'autre. Un nom d'auteur `deleted_user_…` est celui d'un compte fermé depuis ; la page et la licence restent.
- **D'où viennent les fichiers.** Les sons Freesound ont été pris sans compte dans FSD50K (<https://zenodo.org/records/4060432>), le jeu de données publié par Freesound, qui contient ces sons convertis en mono 44,1 kHz. Le jeu, en tant que compilation, est en CC BY 4.0 : Fonseca, Favory, Pons, Font, Serra, « FSD50K: an open dataset of human-labeled sound events », 2020. L'archive de The Free Firearm Sound Library est celle décrite plus haut. Le lot de zer0_sol (`shotgunsounds.zip`) vient de sa page OpenGameArt, qui dit : « Feel free to use these sounds without attribution » ; le zip ne contient aucun fichier de licence.
- **Modifications, les mêmes pour tous** : découpe, canaux mélangés en mono, 48 kHz, fondus de début et de fin, niveau amené à −20 LUFS sans dépasser −1 dB de crête (les sons brefs restent plus faibles : leur sonie est dans `src/son/sonies.json`, le moteur rattrape), Ogg Vorbis 80 kb/s. En plus : les boucles (`fond-*`) ont leur fin fondue dans leur début ; les rechargements de pistolet sont un montage de plusieurs bruits, dont un accéléré. Aucune synthèse.

| Fichiers (`src/son/sons/`) | Ce que c'est | Variantes | Source, auteur, page | Licence |
|---|---|---|---|---|
| `tir-pistolet-a*` | tir de pistolet, candidat A | 1 | `Prepared SFX Library/Walther PPQ/X_39P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pistolet-b*` | tir de pistolet, candidat B | 1 | `Prepared SFX Library/1911/A_42P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pistolet-c*` | tir de pistolet, candidat C | 1 | `Prepared SFX Library/Bersa/F_47P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pompe-a*` | tir de fusil à pompe, candidat A | 1 | `Prepared SFX Library/Nova/O_21P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pompe-b*` | tir de fusil à pompe, candidat B | 1 | `Prepared SFX Library/Model 12/K_22P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-pompe-c*` | tir de fusil à pompe, candidat C | 1 | `Prepared SFX Library/Nova/O_17P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-assaut-a*` | tir de fusil d’assaut, candidat A | 1 | `Prepared SFX Library/AK-47/C_28P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-assaut-b*` | tir de fusil d’assaut, candidat B | 1 | `Prepared SFX Library/AR-15/D_32P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `tir-assaut-c*` | tir de fusil d’assaut, candidat C | 1 | `Prepared SFX Library/SKS/U_14P.wav`, The Free Firearm Sound Library (voir plus haut) | CC0 |
| `recharge-pistolet-a*` | rechargement de pistolet (montage), candidat A | 1 | « Ballisong Click », supersound23, <https://freesound.org/people/supersound23/sounds/431533/> ; « staple gun shooting.wav », aerror, <https://freesound.org/people/aerror/sounds/328768/> ; `Rack.mp3`, zer0_sol, <https://opengameart.org/content/shotgun-reload-sound-effects> | CC0 |
| `recharge-pistolet-b*` | rechargement de pistolet (montage), candidat B | 1 | « Ballisong Click », supersound23, <https://freesound.org/people/supersound23/sounds/431533/> ; « shotgun sounds », lensflare8642, <https://freesound.org/people/lensflare8642/sounds/145209/> | CC0 |
| `recharge-pompe-a*` | rechargement de fusil à pompe, candidat A | 1 | `4 Shell Reload.mp3`, zer0_sol, <https://opengameart.org/content/shotgun-reload-sound-effects> | CC0 |
| `recharge-pompe-b*` | rechargement de fusil à pompe, candidat B | 1 | « shotgun sounds », lensflare8642, <https://freesound.org/people/lensflare8642/sounds/145209/> | CC0 |
| `pas-pierre-a*` | pas, pierre, candidat A | 5 | « paving_17c_boots_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273116/> | CC0 |
| `pas-pierre-b*` | pas, pierre, candidat B | 4 | « Footsteps_Stone_2.wav », KieranKeegan, <https://freesound.org/people/KieranKeegan/sounds/422756/> ; « Footsteps_Stone_4.wav », KieranKeegan, <https://freesound.org/people/KieranKeegan/sounds/422762/> | CC0 |
| `pas-pierre-c*` | pas, pierre, candidat C | 5 | « paving_18c_trekkingboots_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273117/> | CC0 |
| `pas-bois-a*` | pas, bois, candidat A | 5 | « wood_17c_boots_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273399/> | CC0 |
| `pas-bois-b*` | pas, bois, candidat B | 5 | « WoodType_1_Footstep_LeatherBoot.wav », monte32, <https://freesound.org/people/monte32/sounds/405112/> | CC0 |
| `pas-bois-c*` | pas, bois, candidat C | 5 | « wood_18c_trekkingboots_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273409/> | CC0 |
| `pas-eau-a*` | pas, flaque, candidat A | 3 | « running through a puddle », launemax, <https://freesound.org/people/launemax/sounds/249930/> | CC0 |
| `pas-eau-b*` | pas, flaque, candidat B | 5 | « walking on wet road.wav », Ethanred1, <https://freesound.org/people/Ethanred1/sounds/404472/> | CC0 |
| `pas-sable-a*` | pas, sable (en fait de la poussière), candidat A | 5 | « Walking on dust.wav », JanIsAGuy, <https://freesound.org/people/JanIsAGuy/sounds/431893/> | CC0 |
| `pas-sable-b*` | pas, sable (en fait de la terre et du gravier), candidat B | 5 | « Footsteps_6_Dirt_shoe.wav », monte32, <https://freesound.org/people/monte32/sounds/353799/> | CC0 |
| `pas-verre-a*` | pas, verre cassé, candidat A | 4 | « Glass smash under boot (+ footsteps) », peridactyloptrix, <https://freesound.org/people/peridactyloptrix/sounds/208696/> | CC0 |
| `pas-verre-b*` | pas, verre cassé, candidat B | 2 | « pied sur Neon Eclate.wav », cidchili, <https://freesound.org/people/cidchili/sounds/51734/> | CC0 |
| `goule-pas-pierre-a*` | pas de goule, pierre, candidat A | 4 | « Footstep Drag Indoors .wav », abbahoot, <https://freesound.org/people/abbahoot/sounds/221650/> | CC0 |
| `goule-pas-pierre-b*` | pas de goule, pierre, candidat B | 5 | « paving_01c_barefeet_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273102/> | CC0 |
| `goule-pas-bois-a*` | pas de goule, bois, candidat A | 6 | « wood_10b_startassneakers_shuffle.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273384/> | CC0 |
| `goule-pas-bois-b*` | pas de goule, bois, candidat B | 3 | « Passos arrastados.wav », pollyschambers, <https://freesound.org/people/pollyschambers/sounds/428981/> | CC0 |
| `goule-repos-a*` | goule au repos, candidat A | 3 | « zombie breath », derjuli, <https://freesound.org/people/derjuli/sounds/426229/> | CC0 |
| `goule-repos-b*` | goule au repos, candidat B | 3 | « Wheezing », thedapperdan, <https://freesound.org/people/thedapperdan/sounds/205012/> | CC0 |
| `goule-repos-c*` | goule au repos, candidat C | 3 | « härg2.3.wav », harleto, <https://freesound.org/people/harleto/sounds/202066/> | CC0 |
| `goule-alerte-a*` | goule qui te voit, candidat A | 1 | « screech.wav », Chesshunter, <https://freesound.org/people/Chesshunter/sounds/340940/> | CC0 |
| `goule-alerte-b*` | goule qui te voit, candidat B | 3 | « Scream2_Hissy.aif », RutgerMuller, <https://freesound.org/people/RutgerMuller/sounds/104029/> ; « Scream3_Hissy.aif », RutgerMuller, <https://freesound.org/people/RutgerMuller/sounds/104030/> ; « Scream5_Hissy.aif », RutgerMuller, <https://freesound.org/people/RutgerMuller/sounds/104032/> | CC0 |
| `goule-alerte-c*` | goule qui te voit, candidat C | 3 | « SZ_Zombies_04.wav », PaulMorek, <https://freesound.org/people/PaulMorek/sounds/196718/> ; « SZ_Zombies_01.wav », PaulMorek, <https://freesound.org/people/PaulMorek/sounds/196721/> ; « SZ_Zombies_05.wav », PaulMorek, <https://freesound.org/people/PaulMorek/sounds/196723/> | CC0 |
| `goule-attaque-a*` | goule qui va frapper, candidat A | 1 | « SZ_Zombies_02.wav », PaulMorek, <https://freesound.org/people/PaulMorek/sounds/196720/> | CC0 |
| `goule-attaque-b*` | goule qui va frapper, candidat B | 1 | « Growl 2 », _stubb, <https://freesound.org/people/_stubb/sounds/389617/> | CC0 |
| `goule-attaque-c*` | goule qui va frapper, candidat C | 1 | « not quite human grunts 1 », Halgrimm, <https://freesound.org/people/Halgrimm/sounds/218893/> | CC0 |
| `goule-mort-a*` | mort d’une goule, candidat A | 1 | « Groan_male_normalised.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/171758/> | CC0 |
| `goule-mort-b*` | mort d’une goule, candidat B | 1 | « Male_Death_03 », Artmasterrich, <https://freesound.org/people/Artmasterrich/sounds/345450/> | CC0 |
| `goule-touchee-a*` | balle dans une goule, candidat A | 1 | « Squelch_4.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/148972/> | CC0 |
| `goule-touchee-b*` | balle dans une goule, candidat B | 4 | « Hands.wav », sergiovasquez, <https://freesound.org/people/sergiovasquez/sounds/395375/> | CC0 |
| `goule-touchee-c*` | balle dans une goule, candidat C | 4 | « Fist Hitting Hand », Timmeh515, <https://freesound.org/people/Timmeh515/sounds/413292/> | CC0 |
| `joueur-touche-a*` | le joueur prend un coup, candidat A | 4 | « human grunts 2 », Halgrimm, <https://freesound.org/people/Halgrimm/sounds/218894/> | CC0 |
| `joueur-touche-b*` | le joueur prend un coup, candidat B | 3 | « Male Grunts », Kodack, <https://freesound.org/people/Kodack/sounds/256603/> | CC0 |
| `joueur-touche-c*` | le joueur prend un coup, candidat C | 1 | « Injury scream », joseppujol, <https://freesound.org/people/joseppujol/sounds/221543/> | CC0 |
| `barricade-coup-a*` | coup sur une barricade, candidat A | 3 | « Door impact 1.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164566/> ; « Door impact 7.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164568/> ; « Door impact 9.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164571/> | CC0 |
| `barricade-coup-b*` | coup sur une barricade, candidat B | 4 | « Banging on a door.MP3 », SoundsForHim, <https://freesound.org/people/SoundsForHim/sounds/412857/> | CC0 |
| `barricade-casse-a*` | barricade qui casse, candidat A | 1 | « Wood Crack 1 », utsuru, <https://freesound.org/people/utsuru/sounds/183453/> | CC0 |
| `barricade-casse-b*` | barricade qui casse, candidat B | 1 | « wood breaking.aiff », SoundCollectah, <https://freesound.org/people/SoundCollectah/sounds/109359/> | CC0 |
| `barricade-casse-c*` | barricade qui casse, candidat C | 1 | « Clatter wood_08.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/349267/> | CC0 |
| `chute-corps-a*` | chute d’un corps, candidat A | 4 | « Body fall_04.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346692/> ; « Body fall_03.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346693/> ; « Body fall_02.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346694/> ; « Body fall_01.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346695/> | CC0 |
| `chute-corps-b*` | chute d’un corps, candidat B | 1 | « BodyFall.wav », 000600, <https://freesound.org/people/000600/sounds/187136/> | CC0 |
| `chute-corps-c*` | chute d’un corps, candidat C | 1 | « Thump; close.wav », TylerAM, <https://freesound.org/people/TylerAM/sounds/389665/> | CC0 |
| `fond-vent-a*` | vent (boucle), candidat A | 1 | « WindBlowing.wav », ciaranm758, <https://freesound.org/people/ciaranm758/sounds/422859/> | CC0 |
| `fond-vent-b*` | vent (boucle), candidat B | 1 | « Soft Wind Blowing.mp3 », Aeonemi, <https://freesound.org/people/Aeonemi/sounds/180328/> | CC0 |
| `fond-eau-a*` | eau du canal (boucle), candidat A | 1 | « canalloop.wav », kim.headlee, <https://freesound.org/people/kim.headlee/sounds/184622/> | CC0 |
| `fond-eau-b*` | eau du canal (boucle), candidat B | 1 | « boat_on_the_dock.wav », suonidigenova, <https://freesound.org/people/suonidigenova/sounds/55041/> | CC0 |
| `fond-eau-c*` | eau du canal (boucle), candidat C | 1 | « floatingpier.wav », aerror, <https://freesound.org/people/aerror/sounds/350755/> | CC0 |
| `travail-bois-a*` | bois qui travaille, candidat A | 4 | « CHAIR,_WOODEN_SQUEAKS2.wav », rightpurdy, <https://freesound.org/people/rightpurdy/sounds/159645/> | CC0 |
| `travail-bois-b*` | bois qui travaille, candidat B | 2 | « Wooden Door Squeaking Opened Slowly 3.aif », RutgerMuller, <https://freesound.org/people/RutgerMuller/sounds/104096/> ; « Wooden Door Squeaking Short 2.aif », RutgerMuller, <https://freesound.org/people/RutgerMuller/sounds/104098/> | CC0 |
| `travail-tole-a*` | tôle qui travaille, candidat A | 3 | « Metal_Rattling_Small.wav », GiocoSound, <https://freesound.org/people/GiocoSound/sounds/421154/> | CC0 |
| `travail-tole-b*` | tôle qui travaille, candidat B | 1 | « cemeterygate3.aif », celadon_noise, <https://freesound.org/people/celadon_noise/sounds/399453/> | CC0 |
| `travail-tole-c*` | tôle qui travaille, candidat C | 2 | « Squeaking Metal Closet Door in Basement 1.aif », RutgerMuller, <https://freesound.org/people/RutgerMuller/sounds/104367/> | CC0 |
| `rare-choc-a*` | choc au loin, candidat A | 1 | « Door slam far.aiff », kd_jack, <https://freesound.org/people/kd_jack/sounds/217796/> | CC0 |
| `rare-choc-b*` | choc au loin, candidat B | 1 | « Door close far distance.wav », MootMcnoodles, <https://freesound.org/people/MootMcnoodles/sounds/426587/> | CC0 |
| `rare-choc-c*` | choc au loin, candidat C | 1 | « bang.wav », harleto, <https://freesound.org/people/harleto/sounds/415333/> | CC0 |
| `rare-grincement-a*` | grille au loin, candidat A | 1 | « cemeterygate16.aif », celadon_noise, <https://freesound.org/people/celadon_noise/sounds/399449/> | CC0 |
| `rare-animal-a*` | animal au loin, candidat A | 2 | « Raven 2.mp3 », Bidone, <https://freesound.org/people/Bidone/sounds/67356/> | CC0 |
| `rare-animal-b*` | animal au loin, candidat B | 1 | « owl.wav », Anthousai, <https://freesound.org/people/Anthousai/sounds/398734/> | CC0 |
| `rare-orage-a*` | tonnerre au loin, candidat A | 1 | « Distant Thunder isolated.wav », dr19, <https://freesound.org/people/dr19/sounds/414064/> | CC0 |

Réserves :

- **Sable.** Les pas dans du vrai sable trouvés en CC0 ont la mer ou le vent derrière eux : les deux candidats sont de la poussière et de la terre.
- **Rechargement de pistolet.** Aucun enregistrement libre d'un vrai rechargement n'a pu être pris sans compte : les deux candidats sont composés avec un couteau papillon, une agrafeuse et une culasse de fusil à pompe. De vrais existent en CC0, à télécharger à la main : adresses dans `docs/recherche/son-banque-et-moteur.md`.
- **Voix de goule C, alerte** (`goule-alerte-c*`) **et attaque A** : l'auteur écrit en plaisantant « Recorded from a live zombie » ; il ne dit donc pas comment le son a été fait. Gardés : rien n'y désigne une autre œuvre. Un doute de plus les écarterait.
- **Saturation.** `goule-alerte-a` : 2,9 % des échantillons de la prise d'origine touchent le plafond, surtout à la fin (l'auteur dit que son micro est mauvais). À juger à l'oreille.
- **Écartés après relecture.** « ruin wind.wav » (Freesound 69509), CC0 affiché mais origine douteuse : format d'ancien fichier de jeu, et le même compte publie d'autres « Ambient » aux noms de zones de jeu. « Dragons Dying Breath » (276577) : 18,7 % de la prise au plafond.
