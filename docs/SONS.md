# Sons

Chaque son du jeu, avec sa source et sa licence, relue sur la page d'origine avant d'entrer dans le dépôt.

## Règle de tri

- **CC0 par défaut.** CC-BY seulement par exception, acceptée par le porteur son par son, avec une ligne de crédit dans le jeu. Jamais de licence « non commercial », « partage à l'identique » ni maison.
- **Un doute sur l'origine écarte le son**, même affiché CC0. Préférer ceux dont l'auteur dit les avoir enregistrés ; écarter les extraits de vidéo, les sons faits à partir de ceux d'un autre et ceux dont la page a disparu. Une licence jointe à l'archive qui contredit la page l'écarte aussi.
- **Un son n'entre que dans le même commit que sa ligne ici.** `outils/banque-son.test.ts` et `outils/mise-en-ligne.test.ts` lisent ces tableaux : ne pas en changer la forme.
- **Banques retenues** : The Free Firearm Sound Library, OpenGameArt et Freesound en CC0. **Écartées** : Sonniss, Pixabay, ZapSplat, 99Sounds (le fichier seul ne se redistribue pas), BBC (non commercial), Mixkit (licence non lue), « The Designer's Choice » (la page et l'archive se contredisent), YouTube.
- **Sons Freesound écartés**, page disparue : 402402, 350578, 182898, 182904, 182915.
- **Si le jeu devient commercial**, relire la page de FSD50K : elle demande d'écrire à ses auteurs pour un usage commercial du jeu de données. Nous n'en prenons que des sons CC0.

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
- **Ancien tir du jeu, retiré.** `src/jeu/tir.wav` venait du lot « Gunshots » de kurt : la page affiche CC0, l'origine est douteuse : l'auteur écrit qu'il a « trouvé » ces fichiers sur son ordinateur. Remplacé le 2026-12-26 par `tir-pistolet-a`, à la demande du porteur. L'historique du dépôt le contient encore.

Écarté : le lot « gunshot-sounds » du même site, dont la page annonce CC0 mais dont le fichier joint `creativecommons.txt` dit CC-BY 3.0. Écartés aussi, pour doute sur l'origine malgré une mention CC0 : les bandes « USC Sound Effects Library » de l'Internet Archive (copies d'effets de studios de cinéma).

## Banque de sons (page d'écoute, E3)

Les sons retenus par le porteur le 2026-12-25, et les deux candidats du rechargement du fusil de chasse, à trancher sur la page d'écoute (`son.html`). 91 fichiers Ogg Vorbis dans `src/son/sons/`, 1,5 Mo. Bidons, panier, crayon, rechargement du fusil d'assaut, achat refusé, livraison, grenade, mailloche et poulie ont été ajoutés le 2026-12-26 pour la V1, pages relues le même jour ; le porteur ne les a pas encore entendus. Les candidats recalés sont dans l'historique de git (commit `9f9b7e9`). `outils/blender/banque-son.py` refait tous les fichiers à partir des originaux et dit, pour chacun, quel passage est pris.

- **Licence.** Tout est CC0. Pour chaque son Freesound, la page donnée ci-dessous a été ouverte le 2026-12-25 : elle affiche « Creative Commons 0 » et rien d'autre. Un nom d'auteur `deleted_user_…` est celui d'un compte fermé depuis ; la page et la licence restent.
- **D'où viennent les fichiers.** Les sons Freesound ont été pris sans compte dans FSD50K (<https://zenodo.org/records/4060432>), le jeu de données publié par Freesound, qui contient ces sons convertis en mono 44,1 kHz. Le jeu, en tant que compilation, est en CC BY 4.0 : Fonseca, Favory, Pons, Font, Serra, « FSD50K: an open dataset of human-labeled sound events », 2020. L'archive de The Free Firearm Sound Library est celle décrite plus haut. Le lot de zer0_sol (`shotgunsounds.zip`) vient de sa page OpenGameArt, qui dit : « Feel free to use these sounds without attribution » ; le zip ne contient aucun fichier de licence.
- **Modifications, les mêmes pour tous** : découpe, canaux mélangés en mono, 48 kHz, fondus de début et de fin, niveau amené à −20 LUFS sans dépasser −1 dB de crête (les sons brefs restent plus faibles : leur sonie est dans `src/son/sonies.json`, le moteur rattrape), Ogg Vorbis 80 kb/s. En plus : les tirs superposent plusieurs prises (claquement, corps, souffle grave filtré), dont la fin est éteinte pour ne garder aucun écho du lieu d'enregistrement ; le gong et la nappe ont un fondu de trois secondes ; les boucles (`fond-*`) ont leur fin fondue dans leur début ; les rechargements sont des montages de plusieurs bruits, dont certains accélérés ou ralentis. Aucune synthèse.

| Fichiers (`src/son/sons/`) | Ce que c'est | Variantes | Source, auteur, page | Licence |
|---|---|---|---|---|
| `tir-pistolet-a*` | tir de pistolet : Colt 1911, et un peu de grave de feu d'artifice | 2 | `Prepared SFX Library/1911/A_42P.wav`, The Free Firearm Sound Library (voir plus haut) ; « Firework Explosion 1 », deleted_user_3544904 (fridobeck dans FSD50K), <https://freesound.org/people/deleted_user_3544904/sounds/212678/> | CC0 |
| `tir-assaut-a*` | tir de fusil d’assaut : AK-47 (le Type 56 en est la copie), et un peu de grave de feu d'artifice | 4 | `Prepared SFX Library/AK-47/C_28P.wav`, The Free Firearm Sound Library (voir plus haut) ; « Firework Explosion 1 », deleted_user_3544904 (fridobeck dans FSD50K), <https://freesound.org/people/deleted_user_3544904/sounds/212678/> | CC0 |
| `tir-chasse-a*` | tir de fusil de chasse à deux canons : SPAS-12, même calibre, et un souffle grave | 2 | « SPAS-12 », duesto, <https://freesound.org/people/duesto/sounds/156904/> ; « Booms.wav », studiomandragore, <https://freesound.org/people/studiomandragore/sounds/401630/> | CC0 |
| `recharge-pistolet-a*` | rechargement de pistolet (montage) | 1 | « Ballisong Click », supersound23, <https://freesound.org/people/supersound23/sounds/431533/> ; « shotgun sounds », lensflare8642, <https://freesound.org/people/lensflare8642/sounds/145209/> | CC0 |
| `recharge-chasse-a*` | rechargement de fusil de chasse à deux canons (montage) : ouvrir, deux cartouches, fermer, candidat A | 1 | `Rack.mp3`, `First Shell.mp3` et `Subsequent Shells.mp3`, zer0_sol, <https://opengameart.org/content/shotgun-reload-sound-effects> | CC0 |
| `recharge-chasse-b*` | le même geste, autres prises (montage), candidat B | 1 | « shotgun sounds », lensflare8642, <https://freesound.org/people/lensflare8642/sounds/145209/> | CC0 |
| `recharge-assaut-a*` | rechargement de fusil d'assaut (montage) : chargeur ôté, chargeur mis, culasse | 1 | « Ballisong Click », supersound23, <https://freesound.org/people/supersound23/sounds/431533/> ; « shotgun sounds », lensflare8642, <https://freesound.org/people/lensflare8642/sounds/145209/> ; `Rack.mp3`, zer0_sol, <https://opengameart.org/content/shotgun-reload-sound-effects> | CC0 |
| `achat-refuse-a*` | achat refusé : deux coups secs sur du bois (montage) | 1 | « hit - wooden 08.wav », Anthousai, <https://freesound.org/people/Anthousai/sounds/406274/> ; « hit - wooden 05.wav », Anthousai, <https://freesound.org/people/Anthousai/sounds/406277/> | CC0 |
| `livraison-prise-a*` | livraison prise : on fouille le panier | 1 | « Rummaging through Pockets.wav », Fugeni, <https://freesound.org/people/Fugeni/sounds/416286/> | CC0 |
| `grenade-cordon-a*` | grenade : capuchon et cordon tirés (couches) | 1 | « Ballisong Click », supersound23, <https://freesound.org/people/supersound23/sounds/431533/> ; « Rummaging through Pockets.wav », Fugeni, <https://freesound.org/people/Fugeni/sounds/416286/> | CC0 |
| `grenade-meche-a*` | grenade : la mèche | 1 | « fuse_burning_48khz.wav », elonen, <https://freesound.org/people/elonen/sounds/45650/> | CC0 |
| `grenade-rebond-a*` | grenade : choc de métal et de bois (couches) | 3 | « Thud_metallic_1.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164220/> ; « hit - wooden 02.wav », Anthousai, <https://freesound.org/people/Anthousai/sounds/406272/> ; « hit - wooden 01.wav », Anthousai, <https://freesound.org/people/Anthousai/sounds/406273/> | CC0 |
| `grenade-plouf-a*` | grenade tombée dans l'eau (couches) | 1 | « splat2.ogg », gprosser, <https://freesound.org/people/gprosser/sounds/361030/> ; « Water Splashes », alegemaate, <https://freesound.org/people/alegemaate/sounds/364701/> | CC0 |
| `grenade-explosion-a*` | grenade qui explose, éclats qui retombent (couches) | 1 | « Fragmentation Grenade Explosion Military M67 1.flac », qubodup, <https://freesound.org/people/qubodup/sounds/67469/> ; « oil barrel explosion.wav », Veiler, <https://freesound.org/people/Veiler/sounds/265623/> ; « Clatter wood_08.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/349267/> ; « Metal_Rattling_Small.wav », GiocoSound, <https://freesound.org/people/GiocoSound/sounds/421154/> | CC0 |
| `tyrolienne-a*` | poulie sur le câble, pendant l'ouverture (couches) | 1 | « Metal_Rattling_Small.wav », GiocoSound, <https://freesound.org/people/GiocoSound/sounds/421154/> ; « Soft Wind Blowing.mp3 », Aeonemi, <https://freesound.org/people/Aeonemi/sounds/180328/> | CC0 |
| `geste-a*` | coup dans le vide, lancer (vent accéléré, qui enfle et retombe) | 2 | « Soft Wind Blowing.mp3 », Aeonemi, <https://freesound.org/people/Aeonemi/sounds/180328/> | CC0 |
| `mailloche-goule-a*` | mailloche sur une goule (couches) | 2 | « Thump 1.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164585/> ; « Squelch_4.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/148972/> | CC0 |
| `pas-pierre-a*` | pas, pierre | 5 | « paving_17c_boots_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273116/> | CC0 |
| `pas-bois-a*` | pas, bois | 5 | « WoodType_1_Footstep_LeatherBoot.wav », monte32, <https://freesound.org/people/monte32/sounds/405112/> | CC0 |
| `pas-eau-a*` | pas, flaque | 3 | « running through a puddle », launemax, <https://freesound.org/people/launemax/sounds/249930/> | CC0 |
| `pas-sable-a*` | pas, sable (en fait de la terre et du gravier) | 5 | « Footsteps_6_Dirt_shoe.wav », monte32, <https://freesound.org/people/monte32/sounds/353799/> | CC0 |
| `goule-pas-pierre-a*` | pas de goule, pierre | 5 | « paving_01c_barefeet_run.wav », sturmankin, <https://freesound.org/people/sturmankin/sounds/273102/> | CC0 |
| `goule-pas-bois-a*` | pas de goule, bois | 3 | « Passos arrastados.wav », pollyschambers, <https://freesound.org/people/pollyschambers/sounds/428981/> | CC0 |
| `goule-repos-a*` | goule au repos | 3 | « Wheezing », thedapperdan, <https://freesound.org/people/thedapperdan/sounds/205012/> | CC0 |
| `goule-alerte-a*` | goule qui te voit | 1 | « screech.wav », Chesshunter, <https://freesound.org/people/Chesshunter/sounds/340940/> | CC0 |
| `goule-attaque-a*` | goule qui va frapper | 1 | « SZ_Zombies_02.wav », PaulMorek, <https://freesound.org/people/PaulMorek/sounds/196720/> | CC0 |
| `goule-mort-a*` | mort d’une goule, dernier souffle (la voix de la goule au repos), ralenti, candidat A | 1 | « Wheezing », thedapperdan, <https://freesound.org/people/thedapperdan/sounds/205012/> | CC0 |
| `goule-touchee-a*` | balle dans une goule | 1 | « Squelch_4.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/148972/> | CC0 |
| `joueur-touche-a*` | le joueur prend un coup | 4 | « human grunts 2 », Halgrimm, <https://freesound.org/people/Halgrimm/sounds/218894/> | CC0 |
| `barricade-coup-a*` | coup sur une barricade | 3 | « Door impact 1.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164566/> ; « Door impact 7.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164568/> ; « Door impact 9.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/164571/> | CC0 |
| `barricade-casse-a*` | barricade qui casse | 1 | « Wood Crack 1 », utsuru, <https://freesound.org/people/utsuru/sounds/183453/> | CC0 |
| `bidon-meche-a*` | mèche de bidon qui brûle | 1 | « fuse_burning_48khz.wav », elonen, <https://freesound.org/people/elonen/sounds/45650/> | CC0 |
| `bidon-explosion-a*` | bidon qui explose : un claquement de grenade, puis une boule de feu | 1 | « Fragmentation Grenade Explosion Military M67 1.flac », qubodup, <https://freesound.org/people/qubodup/sounds/67469/> ; « oil barrel explosion.wav », Veiler, <https://freesound.org/people/Veiler/sounds/265623/> | CC0 |
| `panier-monte-a*` | panier qui remonte : chaîne de palan (montage) | 1 | « Chain pulley 750kg - Pulled up 1 short », ldezem, <https://freesound.org/people/ldezem/sounds/386172/> | CC0 |
| `panier-descend-a*` | panier qui descend : chaîne de palan (montage) | 1 | « Chain pulley 750kg - Pulled down 1 short », ldezem, <https://freesound.org/people/ldezem/sounds/386173/> | CC0 |
| `papier-crayon-a*` | crayon sur le papier de la commande | 1 | « writing-short-15 », newagesoup, <https://freesound.org/people/newagesoup/sounds/335501/> | CC0 |
| `chute-corps-a*` | chute d’un corps | 4 | « Body fall_04.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346692/> ; « Body fall_03.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346693/> ; « Body fall_02.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346694/> ; « Body fall_01.wav », deleted_user_2104797, <https://freesound.org/people/deleted_user_2104797/sounds/346695/> | CC0 |
| `fond-vent-a*` | vent (boucle) | 1 | « Soft Wind Blowing.mp3 », Aeonemi, <https://freesound.org/people/Aeonemi/sounds/180328/> | CC0 |
| `fond-eau-a*` | eau du canal (boucle) | 1 | « boat_on_the_dock.wav », suonidigenova, <https://freesound.org/people/suonidigenova/sounds/55041/> | CC0 |
| `travail-bois-a*` | bois qui travaille | 4 | « CHAIR,_WOODEN_SQUEAKS2.wav », rightpurdy, <https://freesound.org/people/rightpurdy/sounds/159645/> | CC0 |
| `travail-tole-a*` | tôle qui travaille | 1 | « cemeterygate3.aif », celadon_noise, <https://freesound.org/people/celadon_noise/sounds/399453/> | CC0 |
| `rare-choc-a*` | choc au loin | 1 | « Door slam far.aiff », kd_jack, <https://freesound.org/people/kd_jack/sounds/217796/> | CC0 |
| `rare-grincement-a*` | grille au loin | 1 | « cemeterygate16.aif », celadon_noise, <https://freesound.org/people/celadon_noise/sounds/399449/> | CC0 |
| `rare-animal-a*` | animal au loin | 1 | « owl.wav », Anthousai, <https://freesound.org/people/Anthousai/sounds/398734/> | CC0 |
| `rare-orage-a*` | tonnerre au loin | 1 | « Distant Thunder isolated.wav », dr19, <https://freesound.org/people/dr19/sounds/414064/> | CC0 |
| `vague-debut-a*` | début d'une vague, coup de gong grave | 3 | « Gong_Hits_slow.wav », jcdecha, <https://freesound.org/people/jcdecha/sounds/235459/> | CC0 |
| `vague-fin-a*` | fin d'une vague, nappe de clavier | 1 | « Ambient music test, Yamaha CK61 », Wilfredo Rodríguez, <https://commons.wikimedia.org/wiki/File:Ambient_music_test,_Yamaha_CK61.flac> | CC0 |

Réserves :

- **Écartés pour les bidons et le fusil d'assaut**, malgré leur mention CC0 : « Explosion and Rubble/Debris » (132929), fait avec les sons d'un autre auteur ; « AK47 SFX.mp3 » (351778), rechargement dont l'auteur ne dit pas l'origine.
- **Bidon qui explose** : la page de 67469 porte bien CC0 ; sa description parle aussi d'une demande de citation (CC BY) pour les images de l'armée américaine, domaine public, dont vient le son. L'auteur est cité ici dans tous les cas. L'auteur de 265623, « Veiler », s'appelle maintenant Logicogonist.
- **Sable.** Les pas dans du vrai sable trouvés en CC0 ont la mer ou le vent derrière eux : le son retenu est de la terre et du gravier.
- **Rechargement de pistolet.** Aucun enregistrement libre d'un vrai rechargement n'a pu être pris sans compte : le son retenu est composé avec un couteau papillon et une culasse de fusil à pompe. De meilleurs existent en CC0, à télécharger à la main : tableau ci-dessous.
- **Goule qui va frapper** (`goule-attaque-a`) : l'auteur écrit en plaisantant « Recorded from a live zombie » ; il ne dit donc pas comment le son a été fait. Gardé : rien n'y désigne une autre œuvre. Un doute de plus les écarterait.
- **Saturation.** `goule-alerte-a` : 2,9 % des échantillons de la prise d'origine touchent le plafond, surtout à la fin (l'auteur dit que son micro est mauvais). À juger à l'oreille.
- **Saturation du SPAS-12** (`tir-chasse-a`) : la prise touche le plafond ; c'est aussi ce qui lui donne son épaisseur.
- **Écartés après relecture.** « ruin wind.wav » (Freesound 69509), CC0 affiché mais origine douteuse : format d'ancien fichier de jeu, et le même compte publie d'autres « Ambient » aux noms de zones de jeu. « Dragons Dying Breath » (276577) : 18,7 % de la prise au plafond.

### Armes chinoises des années 50

| Arme du jeu | Modèle d'époque | Son employé |
|---|---|---|
| Pistolet | Type 54, copie du Tokarev TT-33 soviétique (Type 51 dès 1951) | Colt 1911, dont le mécanisme du Tokarev s'inspire |
| Fusil d'assaut | Type 56, adopté en 1956, copie de l'AK-47 | AK-47 |
| Fusil de chasse, à la place du fusil à pompe (porteur, 2026-12-26) | fusil de chasse chinois à deux canons côte à côte, calibre 16 ou 12, d'après des modèles soviétiques et allemands ; usines de Huinan (1952), de Qiqihar (1954) et de Chongqing (1955), pour les chasseurs et la garde des récoltes (un deux-canons avant 1960 : probable, pas prouvé) | SPAS-12 et souffle grave, le « B » du porteur : arme moderne, prise pour le bruit seul |

Sources, lues le 2026-12-25 : [Type 54](https://en.wikipedia.org/wiki/Type_54_pistol), [TT-33](https://en.wikipedia.org/wiki/TT_pistol), [Type 56](https://en.wikipedia.org/wiki/Type_56_assault_rifle), [PPSh-41](https://en.wikipedia.org/wiki/PPSh-41), [Winchester Model 12](https://en.wikipedia.org/wiki/Winchester_Model_1912).

Fusil de chasse, lu le 2026-12-26 : [article d'un connaisseur sur les fusils de chasse chinois](https://www.toutiao.com/article/6707956761887769100/), sans références ; il dit aussi que les premiers modèles copiaient des armes soviétiques et allemandes. La [chronique officielle de la province du Heilongjiang](https://www.hljszw.org.cn/home/book/info/get_id/306987.html) dirait la même chose de Qiqihar (atelier ouvert en mars 1954, 260 fusils par an, un deux-canons côte à côte abandonné en 1964) : connue par un résumé de recherche seulement, le site n'a pas répondu. Aucune des deux ne date le premier deux-canons d'avant 1960 : c'est probable, pas prouvé. Et rien ne dit qu'il s'en trouvait à Canton.

#### À télécharger à la main

Il faut un compte Freesound gratuit ; CC0 lu sur chaque page le 2026-12-25.

| Bruit | Page | Ce que l'auteur en dit |
|---|---|---|
| Recharger le pistolet | <https://freesound.org/people/GluonFish/sounds/867734/> | réplique d'un pistolet TT, au poids et aux cotes : chargeur, culasse, chien |
| Recharger le fusil de chasse, vrai fusil | <https://freesound.org/people/sentryx86/sounds/52202/> | fusil à un canon qui se casse en deux : ouvert, armé, chargé, rouvert, la cartouche éjectée (CC0 lu le 2026-12-26) |
| Recharger le fusil de chasse, deux canons | <https://freesound.org/people/JumboSizedFish/sounds/693507/> | rechargement complet d'un jouet à deux canons (CC0 lu le 2026-12-26) |
| Recharger le fusil d'assaut | <https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/674742/> | chargeur d'AK-47, monté à partir de répliques à billes |

### Musiques

Aucune dans le jeu : « jamais » (porteur, 2026-12-25). Il apportera lui-même des morceaux s'il en veut. Le gong et la nappe qu'il a aimés servent aux vagues ; le guqin, le pipa et l'erhu sont écartés (historique : `9866357`).
