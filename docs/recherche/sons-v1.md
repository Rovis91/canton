# Sons libres pour la v1 : banques, candidats, format

Date : 2026-12-25. Machine : Windows 11, Python 3.13.7, Blender 5.3.1, 7-Zip présent, ffmpeg absent.

Pendant la recherche, rien n'a été modifié dans le dépôt hors cette note (les sons de E3 et leur script sont venus après, avec le ticket des sons). Rien n'a été installé. Aucun compte n'a été créé. Les fichiers téléchargés sont hors du dépôt, dans `C:\Users\antoi\AppData\Local\Temp\claude\s\540973918458\scratchpad\sons-candidats\`, avec leur `manifeste.md`.

**Aucun son n'a été écouté.** Les candidats sont choisis sur leur titre, leur description, leur durée et leur format. L'écoute reste à faire.

## En bref

- **Trois banques suffisent pour la v1** : The Free Firearm Sound Library (armes, CC0), OpenGameArt (lots CC0) et Freesound (filtre CC0). Kenney (CC0) complète pour l'interface et les impacts.
- **Six banques sont à écarter** : Sonniss, Pixabay, ZapSplat et 99Sounds interdisent de redistribuer le fichier seul, ce que fait un dépôt public ; la BBC limite l'usage au non commercial ; la licence de Mixkit n'a pas pu être lue. itch.io non plus. Les bandes USC et le lot de kurt, affichés CC0, sont écartés par le doute sur leur origine (§ 1.3).
- **Le CC0 suffit pour presque tous les besoins.** Trois besoins sont minces en CC0 et pourraient demander du CC-BY après écoute : balle sur un corps, ambiance de ville vide, tourelle. L'arme lourde n'a pas de source sûre à ce jour.
- **Alerte sur le son déjà dans le jeu** : la page du lot « Gunshots » de kurt dit CC0, mais l'auteur écrit qu'il a « trouvé » ces fichiers sur son ordinateur, et un visiteur conteste la licence. Voir § 1.3.
- **Format conseillé** : WAV mono pour les quelques sons d'armes de l'étape E3, puis Ogg Vorbis pour toute la v1. Blender sait découper et convertir, essai fait.
- **14 fichiers affichés CC0 téléchargés**, dont **7 de sources retenues** (six prises de la Free Firearm Sound Library et le mouvement de pompe de zer0_sol ; les six tirs que le porteur écoute à E3 sont un autre lot de la même bibliothèque, nommé au § 5, « Suite proposée », et décrit dans `docs/SONS.md`) et **7 hors choix** (le fichier de kurt et les six des bandes USC, § 1.3 et § 4).

## Sources, citées par leur sigle

Toutes lues le 2026-12-25.

- **[FS-faq]** https://freesound.org/help/faq/ ; **[FS-son]** pages publiques de sons de freesound.org (encadré de licence de chaque page) ; **[FS-recherche]** pages publiques de recherche de freesound.org, filtre `license:"Creative Commons 0"` ; **[FS-api]** https://freesound.org/docs/api/terms_of_use.html et https://freesound.org/docs/api/authentication.html.
- **[OGA-faq]** https://opengameart.org/content/faq ; **[OGA-page]** pages de lots d'opengameart.org, nommées dans le texte ; **[OGA-recherche]** recherche avancée d'opengameart.org, type « Sound Effect », licence CC0.
- **[KN]** https://kenney.nl/support et les pages https://kenney.nl/assets/impact-sounds, …/interface-sounds, …/rpg-audio.
- **[SN-lic]** https://sonniss.com/gdc-bundle-license/ (version 2.0, en vigueur le 27 août 2026) ; **[SN]** https://sonniss.com/gameaudiogdc/.
- **[FFSL-oga]** https://opengameart.org/content/the-free-firearm-sound-library ; **[FFSL-ia]** https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media (fiche, liste du zip et « Prepared Master Sheet.csv »).
- **[USC-ia]** https://archive.org/details/GOLD_TAPE_35_Gun_Shots, …/Red_Library_Guns_Misc, …/SSE_Library_GUNS, …/sound-effect-libraries-red-gold-sunset-editorial ; **[USC-fs]** https://freesound.org/people/craigsmith/sounds/675674/ ; **[USC-blog]** https://blog.freesound.org/?p=1515.
- **[PX]** https://pixabay.com/service/license-summary/.
- **[ZS]** https://www.zapsplat.com/license-type/standard-license/.
- **[BBC]** https://sound-effects.bbcrewind.co.uk/licensing : la page est vide sans JavaScript ; le texte est lu dans le script du site, `/static/js/main.c5b8bbec.js`.
- **[99]** https://99sounds.org/license/.
- **[MK]** https://mixkit.co/license/ : le texte de la licence des sons n'a pas pu être lu. Voir « Non vérifié ».
- **[itch]** pages d'itch.io : refusées au lecteur automatique (403). Voir « Non vérifié ».
- **[CU-mp3]** https://caniuse.com/mp3 ; **[CU-wav]** https://caniuse.com/wav ; **[CU-ogg]** https://caniuse.com/ogg-vorbis ; **[CU-opus]** https://caniuse.com/opus.
- **[MDN-decode]** https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData (modifiée le 30 sept. 2026) ; **[MDN-codecs]** https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Audio_codecs (modifiée le 13 oct. 2026).
- **[essai]** mesures et conversions faites sur cette machine, dans le dossier temporaire.

## 1. Banques et ressources

### 1.1 Tableau

« Dépôt public » veut dire : le fichier son est posé tel quel dans le dépôt GitHub et servi par le site.

| Banque | Licence et où elle est écrite | Citation obligatoire | Fichier dans un dépôt public | Jeu gratuit | Compte | Formats, qualité | Poids | Verdict |
|---|---|---|---|---|---|---|---|---|
| **Freesound** | Une licence par son : CC0, CC-BY, CC-BY-NC. « freesound lets the user select one of three licenses for their sounds. » [FS-faq] | CC0 : non. CC-BY : oui, « you should always mention the original creators ». NC : oui | CC0 : oui, « You can copy, modify, distribute and perform the sound, even for commercial purposes » [FS-son]. CC-BY : oui avec citation | Oui | **Oui pour le fichier d'origine** : « To download a sound, first make sure you are logged into your registered account. » [FS-faq]. Les pages et l'écoute sont libres | « We support 4 formats » : MP3, FLAC, Ogg, AIFF/WAV. Qualité très inégale (de 8 kHz à 192 kHz dans le relevé) | Petit, son par son | **Utilisable** en CC0 ; **avec citation** en CC-BY ; **écarter** le CC-BY-NC |
| **OpenGameArt** | Une licence par lot : CC0, CC-BY 3.0/4.0, CC-BY-SA, OGA-BY, GPL [OGA-faq] | CC0 : non, « without asking, crediting or notifying the creating artist ». CC-BY et OGA-BY : oui | CC0 : oui, « may be copied, modified, distributed » | Oui, « Even in commercial projects » | Non (téléchargements faits sans compte) [essai] | Selon le lot : WAV, OGG, MP3, parfois `.7z` | De quelques Ko à 194 Mo | **Utilisable** en CC0, en relisant l'archive |
| **Kenney** | CC0 : « all game assets on the asset pages are public domain licensed (CC0) » [KN] | Non : « Attribution is not required. » | Oui (CC0) | Oui, « even in commercial projects » | Non vu sur la page ; téléchargement non essayé | Non lu sur la page. « Impact Sounds » 130 sons, « Interface Sounds » 100, « RPG Audio » 50 | Non lu | **Utilisable** : interface, impacts, bruitages. Pas d'armes réelles |
| **The Free Firearm Sound Library** (Still North Media) | CC0 : « Our team holds CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit » [FFSL-oga], seule copie d'époque lue (la fiche [FFSL-ia] est un dépôt tiers de 2026, § 1.3) | Non | Oui (CC0) | Oui, « for any application, personal or professional » | Non | WAV 96 kHz, 24 bits, stéréo ; vraies armes ; une vingtaine d'armes, 2 à 6 prises chacune [FFSL-ia, essai] | Lot préparé : 194 Mo (`.7z`, OGA) ou 228 Mo (zip, IA) ; prises brutes : 3,29 Go. Sur l'IA, chaque fichier du zip se prend seul (4 à 9 Mo) | **Utilisable, réserve du § 1.3. Première source pour les armes** |
| **Internet Archive** | Une licence par fiche (champ « Usage »). La licence est déclarée par celui qui dépose, pas vérifiée | Selon la fiche | Selon la fiche | Selon la fiche | Non (téléchargements faits sans compte) [essai] | Selon la fiche | Selon la fiche | **Utilisable au cas par cas**, en remontant à l'auteur |
| **Bandes USC** (Gold, Red, SSE), sur l'Internet Archive et Freesound | CC0 : « Usage CC0 1.0 Universal » [USC-ia] ; « Creative Commons 0 » [USC-fs] | Non | Oui (CC0 déclaré) | Oui | Non sur l'IA | WAV 48 kHz, 24 bits, mono. Vieux effets de cinéma : « from the 1930s through the '60s », « may have some noise » [USC-fs] | Fichier par fichier (0,3 à 15 Mo) ; zips complets de 4,5 à 12 Go | **Écartée par la règle du § 5** (doute sur l'origine, § 1.3), sauf décision écrite du porteur |
| **Sonniss** (GDC Game Audio Bundles) | Licence maison [SN-lic] | Non : « without attribution to the original creator » | **Non** : le licencié « may not distribute, publish, sub-license or otherwise supply the sound effects as sound effects » | Oui dans un jeu fini | Non exigé sur la page [SN] | Non lu | 9 à 48 Go par lot [SN] | **À écarter** : fichiers nus interdits dans un dépôt public |
| **Pixabay** | Pixabay Content License [PX] | Non | **Non** : « You cannot sell or distribute Content (either in digital or physical form) on a Standalone basis. » | Oui | Non lu | Non lu | Non lu | **À écarter** : même raison |
| **ZapSplat** | Licence standard maison [ZS] | Oui en gratuit : « You must provide clear credit to “ZapSplat” » | **Non** : interdit de « Redistribute our sounds in any form (e.g., sound libraries, file sharing, apps…) » | Oui dans un produit fini | Oui : « You may only download sounds through your own ZapSplat account. » | MP3 en gratuit (« the FREE MP3 version ») | Non lu | **À écarter** |
| **BBC Sound Effects** | Licence RemArc [BBC] | Oui (« crediting the BBC ») | Non prévu | **Restreint** : « For non-commercial, personal or research purposes » ; « Commercial use of this content is not allowed under the RemArc license. » | Non lu | WAV proposé (lu dans le script), reste non lu | Non lu | **À écarter** : usage limité, pas une licence libre |
| **99Sounds** | Licence maison [99] | Non : « is not obligatory » | **Non** : « You do not have the right to sell or redistribute (even for free) the audio files downloaded from 99Sounds on their own or as a separate attachment from any of your work. » | Oui, « projects like game development » | Non lu | Non lu | Non lu | **À écarter** |
| **Mixkit** | « Sound Effects Free License », texte non lu [MK] | Non lu | Non lu | Non lu | Non lu | Non lu | Non lu | **À écarter par défaut** (licence maison non lue) |
| **itch.io** | Une licence par lot, pages non lues [itch] | Non lu | Non lu | Non lu | Non lu | Non lu | Non lu | **Non vérifié.** À ouvrir à la main, lot par lot |
| **Wikimedia Commons** | Une licence par fichier | Selon le fichier | Selon le fichier | Selon le fichier | Non | OGG, WAV | Petit | **Sans intérêt ici** : la recherche d'armes n'a rendu que du CC BY-SA [essai] |

### 1.2 Freesound sans compte et par programme

- Le fichier d'origine demande un compte [FS-faq]. Créer un compte est une décision du porteur.
- Les pages de recherche et de son se lisent sans compte. Le relevé du § 2 a été fait ainsi.
- Programme (API) : « You can use the Freesound API for free only for non-commercial purposes. » et « To authenticate API calls with the token strategy you'll need to create a Freesound account. » [FS-api]. Donc pas d'API sans compte.
- Conseil : un compte Freesound au nom du porteur, pour télécharger à la main les quelques sons retenus après écoute. Pas besoin de l'API.

### 1.3 Trois réserves sur l'origine des sons

Une licence CC0 ne vaut que si celui qui la pose avait les droits. Trois cas à connaître.

- **Le tir actuel du jeu (`src/jeu/tir.wav`, lot « Gunshots » de kurt).** La page affiche bien « License(s): CC0 » et « None needed. ». Mais l'auteur écrit : « I found these on my computer from several years ago » et « these were not my guns ». Un commentaire du 5 janvier 2025 (date affichée à l'américaine, « 01/05/2025 »), le dernier de la page, demande : « If you found them on your computer and they are not your guns how do you know the license? ». Aucune réponse. **Conseil : remplacer ce son par une prise de la Free Firearm Sound Library**, dont la page OpenGameArt dit, dans la rubrique remplie par le déposant : « These sounds were created and recorded by Ben Jaszczak, Brian Nelson, Kevin Heras, and Matthew Nanney ». Le lot de kurt est écarté par la règle du § 5.
- **Les bandes USC.** Ce sont des copies d'effets de studios de cinéma, conservées à USC Cinema (le fonds SSE lui a été donné en 1990) puis numérisées par Craig Smith, qui les publie en CC0. Le billet [USC-blog] décrit leur origine : « a lot of these analog 35mm mag elements were copies of copies of copies » et « Freelance editors brought their own collections, and then copied effects to take as they went on to their next job ». Le fonds est donc fait de copies d'effets d'autrui, et celui qui pose le CC0 les a numérisées, pas créées. Les documents joints aux lots Gold et SSE ne parlent ni de droits ni de licence (relecteur du 2026-12-25), et les fiches de l'Internet Archive ont été déposées par un compte de l'Archive, pas par un ayant droit. **Écartées par la règle du § 5**, sauf décision écrite du porteur.
- **La Free Firearm Sound Library.** Le site des auteurs ne s'ouvre plus (stillnorthmedia.com renvoie vers un domaine parqué). La phrase CC0 est lue sur la page OpenGameArt, déposée en 2014 par « bart », qui la recopie de la page d'accueil du site alors en ligne : c'est la seule copie d'époque. La fiche de l'Internet Archive est le dépôt d'un particulier, du 2026-04-23, qui a posé lui-même le champ CC0 : elle ne corrobore rien. La recommandation « première source pour les armes » tient sur la page OpenGameArt, avec cette réserve. Deux copies d'archive du site d'origine existent et n'ont pas pu être lues par programme (429) : `web.archive.org/web/20140918062909/http://freefirearmsfx.com/` et `web.archive.org/web/20160913053631/http://www.stillnorthmedia.com/firearm-sound-library.html` ; à ouvrir à la main pour lire la phrase à la source. Les sons de E3 sont découpés dans l'archive de la page OpenGameArt (`outils/blender/sons.py`), pas dans les fichiers du § 4, qui viennent du dépôt de l'Internet Archive et ont servi au relevé.

## 2. Candidats par besoin

Méthode : pour chaque besoin, une recherche sur Freesound limitée au CC0, puis ouverture de la page de chaque son pour y lire licence, durée et format [FS-recherche, FS-son]. Le nombre entre parenthèses est le nombre de sons CC0 trouvés avec ces mots : il dit si le CC0 est abondant. Les lots OpenGameArt cités ont été ouverts un par un [OGA-page].

Sur chaque page de son Freesound en CC0, la phrase lue est : « You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author. »

### 2.1 Armes

**Première source : The Free Firearm Sound Library**, CC0 d'après [FFSL-oga] (réserve § 1.3) ; liste des fichiers lue sur [FFSL-ia] ; WAV 96 kHz 24 bits stéréo. Le lot préparé ne contient que des tirs, deux prises par arme en général (micro proche, micro à mi-distance) :

| Besoin | Dossiers du lot | Description lue dans la feuille du lot |
|---|---|---|
| Pistolet | `Walther PPQ`, `1911`, `Bersa` (aussi `Ruger Mark III`, `Smith & Wesson 642`, `Ruger Single Six`, non lus) | « Walther PPQ, handgun, pistol, semi automatic, striker, 9mm » ; « 1911 … .45 » ; « Bersa … .380 » |
| Fusil à pompe | `Nova`, `Model 12` | « Benelli, Nova, shotgun, pump action, 12 gauge » ; « Winchester, Model 12, shotgun, pump action, 12 gauge » |
| Fusil d'assaut | `AK-47` (6 prises : coup, rafale courte, rafale longue), `AR-15` | « AK-47 … assault rifle, 7.62x39 … short burst » ; « AR-15, M4 … .223, 5.56x45 » |
| Pistolet-mitrailleur | `PPSh`, `Carl Gustav M45` (6 prises chacun) | Descriptions non lues |
| Fusil de précision | `Mosin Nagant`, `Tikka`, `Savage 10 .300 Blackout`, `1917`, `Arisaka` | « Springfield 1917, rifle, bolt action, .30-06 » ; les autres non lues |
| Arme lourde | Rien dans ce lot. Les bandes USC en ont (fiche SSE : « 50 cal Browning machine gun », 15,3 s ; « Large machine gun », 8,5 s) mais elles sont écartées (§ 1.3) : **l'arme lourde n'a pas de source sûre à ce jour**, à chercher avant l'étape qui l'introduit | |

**Lots OpenGameArt en CC0** [OGA-page] : « Shotgun Reload Sound effects » de zer0_sol (6 MP3 : `Rack.mp3`, `First Shell.mp3`, `Shell in Chamber.mp3`…, « Feel free to use these sounds without attribution ») ; « Handgun Reload Sound Effect » de zer0_sol (`reload.wav`, « No attribution required ») ; « Gun reload, lock or click sound » de pauliuw (MP3) pour le chargeur vide. À éviter pour le réalisme : « Gun reload sounds » de SpringySpringo, faits « with airsoft guns ».

**Freesound, CC0 :**

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Tir du pistolet | « pistol shot » (219) | [Pistol Shot](https://freesound.org/people/LeMudCrab/sounds/163456/) | LeMudCrab | Creative Commons 0 | 0,46 s | WAV, 44.1 kHz, 16 bit, mono |
| Tir du pistolet | « pistol shot » (219) | [Gun (Pistol) Shot](https://freesound.org/people/synth2/sounds/844540/) | synth2 | Creative Commons 0 | 0,74 s | MP3, 44.1 kHz, stereo |
| Tir du pistolet (9 mm) | « 9mm gunshot » (42) | [9mm _Gunshot.mp3](https://freesound.org/people/ONgiaunbg/sounds/687398/) | ONgiaunbg | Creative Commons 0 | 1,51 s | MP3, 48 kHz, stereo |
| Tir du pistolet (9 mm) | « 9mm gunshot » (42) | [9mm.mp3](https://freesound.org/people/ngphil22/sounds/233318/) | ngphil22 | Creative Commons 0 | 1,18 s | MP3, 44.1 kHz, stereo |
| Tir du pistolet (9 mm) | « 9mm gunshot » (42) | [9mm pistol shot](https://freesound.org/people/michorvath/sounds/427592/) | michorvath | Creative Commons 0 | 1,66 s | WAV, 44.1 kHz, 16 bit, mono |
| Tir du fusil à pompe | « shotgun shot » (119) | [Shotgun Shot 01.wav](https://freesound.org/people/LilMati/sounds/405504/) | LilMati | Creative Commons 0 | 2,41 s | WAV, 44.1 kHz, 16 bit, stereo |
| Tir du fusil à pompe | « shotgun shot » (119) | [shotgun-one-shot.wav](https://freesound.org/people/DeltaCode/sounds/668353/) | DeltaCode | Creative Commons 0 | 0,72 s | WAV, 44.1 kHz, 16 bit, mono |
| Tir du fusil à pompe | « shotgun shot » (119) | [Shotgun Shot 03.wav](https://freesound.org/people/LilMati/sounds/473846/) | LilMati | Creative Commons 0 | 2,00 s | WAV, 44.1 kHz, 16 bit, stereo |
| Mouvement de pompe | « shotgun pump » (23) | [Shotgun Pump.wav](https://freesound.org/people/Dentrabert/sounds/673320/) | Dentrabert | Creative Commons 0 | 3,63 s | WAV, 44.1 kHz, 24 bit, stereo |
| Mouvement de pompe | « shotgun pump » (23) | [shotgun.wav](https://freesound.org/people/hiramjustus/sounds/55341/) | hiramjustus | Creative Commons 0 | 3,00 s | WAV, 44.1 kHz, 16 bit, mono |
| Tir du fusil à pompe (trouvé avec « shotgun pump » ; dérivé du son Freesound 145209 d'un autre déposant, CC0) | « shotgun pump » (23) | [Shotgun - Fire.wav](https://freesound.org/people/AbuNijmeh/sounds/318973/) | AbuNijmeh | Creative Commons 0 | 1,29 s | WAV, 44.1 kHz, 16 bit, stereo |
| Tir du fusil d'assaut | « assault rifle shot » (18) | [An M16 Assault Rifle being shot once with crackl](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/881733/) | serøutōnin--deprivəd | Creative Commons 0 | 1,40 s | WAV, 44.1 kHz, 32 bit, stereo |
| Tir du fusil d'assaut | « assault rifle shot » (18) | [An M16 Assault Rifle being shot once with crackl](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/882374/) | serøutōnin--deprivəd | Creative Commons 0 | 1,56 s | WAV, 44.1 kHz, 32 bit, stereo |
| Tir du fusil d'assaut | « assault rifle shot » (18) | [An AK-47 being shot // has distinctive metallic ](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/855842/) | serøutōnin--deprivəd | Creative Commons 0 | 1,57 s | WAV, 44.1 kHz, 16 bit, stereo |
| Tir du fusil d'assaut (AK) | « ak47 shot » (63) | [An AK-47 being shot // has distinctive metallic ](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/855842/) | serøutōnin--deprivəd | Creative Commons 0 | 1,57 s | WAV, 44.1 kHz, 16 bit, stereo |
| Tir du fusil d'assaut (AK) | « ak47 shot » (63) | [An AK-47 being shot // has distinctive metallic ](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/855841/) | serøutōnin--deprivəd | Creative Commons 0 | 1,17 s | WAV, 44.1 kHz, 16 bit, stereo |
| Tir du fusil d'assaut (AK) | « ak47 shot » (63) | [AK47 Shot](https://freesound.org/people/LeMudCrab/sounds/163457/) | LeMudCrab | Creative Commons 0 | 0,60 s | WAV, 44.1 kHz, 16 bit, mono |
| Pistolet-mitrailleur | « submachine gun » (17) | [Submachine Gun.wav](https://freesound.org/people/morganpurkis/sounds/390663/) | morganpurkis | Creative Commons 0 | 2,76 s | WAV, 44.1 kHz, 16 bit, stereo |
| Fusil de précision (extrait d'une vidéo de l'armée américaine, dit le déposant) | « sniper rifle shot » (123) | [Sniper Shot in Field 3 (M2010 Enhanced Sniper Ri](https://freesound.org/people/qubodup/sounds/855608/) | qubodup | Creative Commons 0 | 1,44 s | FLAC, 48 kHz, 16 bit, mono |
| Fusil de précision | « sniper rifle shot » (123) | [Sniper Rifle Instant Kill Shots 01](https://freesound.org/people/LilMati/sounds/524739/) | LilMati | Creative Commons 0 | 1,73 s | WAV, 44.1 kHz, 16 bit, stereo |
| Fusil de précision | « sniper rifle shot » (123) | [Sniper Rifle Instant Kill Shots 02](https://freesound.org/people/LilMati/sounds/524738/) | LilMati | Creative Commons 0 | 2,03 s | WAV, 44.1 kHz, 16 bit, stereo |
| Arme lourde (extrait d'une vidéo d'entraînement de l'armée américaine : « by the US Army (thus public domain) », dit le déposant ; pas un enregistrement de son auteur) | « heavy machine gun » (24) | [Air Defense Artillery Avenger Training .50cal (t](https://freesound.org/people/qubodup/sounds/160355/) | qubodup | Creative Commons 0 | 6,28 s | FLAC, 44.1 kHz, 24 bit, stereo |
| Rechargement pistolet | « pistol reload » (108) | [pistol reload sound.mp3](https://freesound.org/people/GFL7/sounds/276959/) | GFL7 | Creative Commons 0 | 2,38 s | MP3, 44.1 kHz, stereo |
| Rechargement pistolet | « pistol reload » (108) | [Reload Pistol Slide.mp3](https://freesound.org/people/baconandbeans/sounds/609668/) | baconandbeans | Creative Commons 0 | 4,85 s | MP3, 44.1 kHz, mono |
| Rechargement pistolet | « pistol reload » (108) | [Beretta pistol reload.wav](https://freesound.org/people/Physon712/sounds/580869/) | Physon712 | Creative Commons 0 | 2,91 s | WAV, 44.1 kHz, 16 bit, stereo |
| Rechargement pompe | « shotgun reload » (61) | [Shotgun_Reload.wav](https://freesound.org/people/ken788/sounds/386741/) | ken788 | Creative Commons 0 | 1,73 s | WAV, 44.1 kHz, 24 bit, stereo |
| Rechargement pompe | « shotgun reload » (61) | [Shotgun Reload](https://freesound.org/people/Bratish/sounds/500294/) | Bratish | Creative Commons 0 | 1,15 s | WAV, 44.1 kHz, 32 bit, mono |
| Rechargement fusil | « rifle reload magazine » (34) | [AK-47 Assault Rifle being unloaded and reloaded](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/674742/) | serøutōnin--deprivəd | Creative Commons 0 | 1,57 s | WAV, 44.1 kHz, 16 bit, mono |
| Rechargement fusil | « rifle reload magazine » (34) | [Rifle-or-shotgun-reload.wav](https://freesound.org/people/MaximBomba/sounds/432141/) | MaximBomba | Creative Commons 0 | 3,14 s | WAV, 44.1 kHz, 16 bit, stereo |
| Rechargement fusil | « rifle reload magazine » (34) | [LoadMagazine.wav](https://freesound.org/people/TampaJoey/sounds/588734/) | TampaJoey | Creative Commons 0 | 1,91 s | WAV, 44.1 kHz, 16 bit, mono |
| Chargeur vide (clic) | « gun empty click » (2) | [Empty Weapon Dry Fire](https://freesound.org/people/Qvantor/sounds/881271/) | Qvantor | Creative Commons 0 | 0,91 s | WAV, 48 kHz, 24 bit, stereo |

**Le CC0 suffit pour toutes les armes sauf l'arme lourde**, sans source sûre (tableau ci-dessus). Seul le chargeur vide est mince sur Freesound avec ces mots (2 sons) : le lot de pauliuw ou un clic tiré d'une prise de rechargement fera l'affaire.

### 2.2 Impacts

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Balle sur un corps | « bullet impact flesh » (2) | [VisceralBulletImpacts.wav](https://freesound.org/people/u1769092/sounds/423301/) | u1769092 | Creative Commons 0 | 2,47 s | WAV, 44.1 kHz, 16 bit, stereo |
| Balle sur un corps | « bullet impact flesh » (2) | [Headshot.wav](https://freesound.org/people/Pablobd/sounds/511194/) | Pablobd | Creative Commons 0 | 0,97 s | WAV, 48 kHz, 24 bit, mono |
| Balle sur métal | « bullet impact metal » (149) | [Small_Bullet_Very_Soft_Hit_07](https://freesound.org/people/BlondPanda/sounds/778028/) | BlondPanda | Creative Commons 0 | 0,30 s | WAV, 48 kHz, 24 bit, mono |
| Balle sur bois | « bullet impact wood » (1) | aucun candidat retenu avec ces mots | | | | |
| Balle sur mur | « bullet impact concrete » (0) | aucun candidat retenu avec ces mots | | | | |
| Ricochet | « bullet ricochet » (17) | [bullet ricochet.wav](https://freesound.org/people/aust_paul/sounds/30932/) | aust_paul | Creative Commons 0 | 2,36 s | WAV, 44.1 kHz, 16 bit, mono |
| Ricochet | « bullet ricochet » (17) | [22 caliber with ricochet.wav](https://freesound.org/people/C-V/sounds/523403/) | C-V | Creative Commons 0 | 0,83 s | WAV, 48 kHz, 24 bit, stereo |

Aussi : Kenney « Impact Sounds », 130 sons CC0 [KN] ; OpenGameArt « 75 CC0 breaking / falling / hit sfx » de rubberduck (CC0).

**Le CC0 suffit pour métal et ricochet. Il est mince pour le corps, le bois et le mur avec ces mots.** À élargir (« bullet hit », « thud », « squish ») ou à compléter par Kenney. Si l'écoute déçoit pour la balle sur un corps, c'est le premier besoin où accepter du CC-BY.

### 2.3 Joueur

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Coup reçu | « male grunt hurt » (50) | [Voice_AdultMale_PainGrunts_09.wav](https://freesound.org/people/MrFossy/sounds/547209/) | MrFossy | Creative Commons 0 | 0,32 s | WAV, 44.1 kHz, 16 bit, stereo |
| Coup reçu | « male grunt hurt » (50) | [malegrunt03](https://freesound.org/people/samrad20/sounds/874593/) | samrad20 | Creative Commons 0 | 2,02 s | M4A, 44.1 kHz, mono |
| Coup reçu | « male grunt hurt » (50) | [male_hurt9.ogg](https://freesound.org/people/micahlg/sounds/413186/) | micahlg | Creative Commons 0 | 0,38 s | Ogg, 44.1 kHz, stereo |
| Mort | « male death scream » (58) | [Male Death 4](https://freesound.org/people/scorpion67890/sounds/396801/) | scorpion67890 | Creative Commons 0 | 1,37 s | Ogg, 44.1 kHz, mono |
| Mort | « male death scream » (58) | [human male scream 5](https://freesound.org/people/JohnsonBrandEditing/sounds/243382/) | JohnsonBrandEditing | Creative Commons 0 | 2,72 s | MP3, 48 kHz, mono |
| Pas sur sol mouillé | « footsteps puddle » (14) | [squishy footsteps to walking in a puddle.wav](https://freesound.org/people/patchytherat/sounds/531571/) | patchytherat | Creative Commons 0 | 16,1 s | WAV, 48 kHz, 24 bit, stereo |
| Pas sur sol mouillé | « footsteps puddle » (14) | [puddle footsteps.wav](https://freesound.org/people/patchytherat/sounds/531566/) | patchytherat | Creative Commons 0 | 11,1 s | WAV, 48 kHz, 24 bit, stereo |
| Pas sur sol mouillé | « footsteps puddle » (14) | [Walking through puddle](https://freesound.org/people/NachtmahrTV/sounds/553238/) | NachtmahrTV | Creative Commons 0 | 13,1 s | WAV, 44.1 kHz, 16 bit, stereo |
| Pas mouillé, un seul pas | « footstep wet single » (0) | aucun candidat retenu avec ces mots | | | | |
| Saut / réception | « jump landing » (49) | [Landing On The Ground [5]](https://freesound.org/people/SoundDesignForYou/sounds/646664/) | SoundDesignForYou | Creative Commons 0 | 1,14 s | WAV, 48 kHz, 24 bit, stereo |
| Saut / réception | « jump landing » (49) | [jump_land.wav](https://freesound.org/people/nhill2003/sounds/572459/) | nhill2003 | Creative Commons 0 | 0,42 s | WAV, 48 kHz, 16 bit, mono |

Aussi : OpenGameArt « Footsteps » de GboxMikeFozzy (6 fichiers OGG, CC0, « None at all, use freely »), et « 40 CC0 water / splash / slime SFX » de rubberduck pour mouiller les pas.

**Le CC0 suffit.** Les pas mouillés existent surtout en longues prises (11 à 16 s) : il faudra y découper des pas isolés.

### 2.4 Goules

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Grognement de présence | « zombie growl » (284) | [Zombie Growl 5.wav](https://freesound.org/people/tonsil5/sounds/555417/) | tonsil5 | Creative Commons 0 | 2,64 s | WAV, 44.1 kHz, 24 bit, mono |
| Grognement de présence | « zombie growl » (284) | [Zombie growl noise 02.mp3](https://freesound.org/people/Vaporpup/sounds/565792/) | Vaporpup | Creative Commons 0 | 4,54 s | MP3, 48 kHz, stereo |
| Grognement de présence | « zombie growl » (284) | [zombie growl](https://freesound.org/people/adharca/sounds/323819/) | adharca | Creative Commons 0 | 4,15 s | WAV, 16 kHz, 16 bit, mono |
| Gémissement | « zombie moan » (56) | [SZ_Zombies_06.wav](https://freesound.org/people/PaulMorek/sounds/196722/) | PaulMorek | Creative Commons 0 | 4,55 s | WAV, 44.1 kHz, 16 bit, mono |
| Gémissement | « zombie moan » (56) | [Zombie moan 3](https://freesound.org/people/Breviceps/sounds/445995/) | Breviceps | Creative Commons 0 | 1,42 s | WAV, 44.1 kHz, 16 bit, stereo |
| Gémissement | « zombie moan » (56) | [zombie_moan.mp3](https://freesound.org/people/bigmonmulgrew/sounds/346626/) | bigmonmulgrew | Creative Commons 0 | 0,88 s | MP3, 44.1 kHz, mono |
| Signal avant le coup | « monster snarl » (100) | [Monster Snarl 4](https://freesound.org/people/pikachu09/sounds/204611/) | pikachu09 | Creative Commons 0 | 2,09 s | WAV, 44.1 kHz, 16 bit, stereo |
| Signal avant le coup | « monster snarl » (100) | [Monster snarl 3.wav](https://freesound.org/people/pikachu09/sounds/204610/) | pikachu09 | Creative Commons 0 | 2,07 s | WAV, 44.1 kHz, 16 bit, stereo |
| Signal avant le coup | « monster snarl » (100) | [Goblin Snarl](https://freesound.org/people/qubodup/sounds/442815/) | qubodup | Creative Commons 0 | 1,97 s | WAV, 44.1 kHz, 16 bit, stereo |
| Frappe | « punch impact » (116) | [soft_impact3](https://freesound.org/people/peoplearehappy/sounds/841274/) | peoplearehappy | Creative Commons 0 | 0,35 s | WAV, 22.05 kHz, 16 bit, stereo |
| Frappe | « punch impact » (116) | [Punch impact sound.wav](https://freesound.org/people/ms107/sounds/266823/) | ms107 | Creative Commons 0 | 0,84 s | WAV, 11.025 kHz, 16 bit, mono |
| Frappe (griffe) | « claw swipe » (0) | aucun candidat retenu avec ces mots | | | | |
| Touchée | « zombie hurt » (16) | [31-Quejido_2.wav](https://freesound.org/people/HidroLion/sounds/491833/) | HidroLion | Creative Commons 0 | 0,92 s | WAV, 44.1 kHz, 16 bit, stereo |
| Touchée | « zombie hurt » (16) | [Zombie Pain 5.wav](https://freesound.org/people/tonsil5/sounds/555426/) | tonsil5 | Creative Commons 0 | 0,83 s | WAV, 44.1 kHz, 24 bit, mono |
| Mort | « zombie death » (42) | [Zombie Death 1.wav](https://freesound.org/people/tonsil5/sounds/555412/) | tonsil5 | Creative Commons 0 | 0,69 s | WAV, 44.1 kHz, 24 bit, mono |
| Mort | « zombie death » (42) | [Zombie 3](https://freesound.org/people/Under7dude/sounds/163446/) | Under7dude | Creative Commons 0 | 2,59 s | WAV, 48 kHz, 16 bit, stereo |
| Mort | « zombie death » (42) | [Zombie Groan 0](https://freesound.org/people/OwNathan/sounds/754438/) | OwNathan | Creative Commons 0 | 1,00 s | WAV, 44.1 kHz, 16 bit, stereo |
| Variante grave (blindée) | « monster growl deep » (54) | [Deep Growl Echo 1.wav](https://freesound.org/people/noahpardo/sounds/345732/) | noahpardo | Creative Commons 0 | 2,87 s | WAV, 44.1 kHz, 16 bit, stereo |
| Variante grave (blindée) | « monster growl deep » (54) | [Monster Growl](https://freesound.org/people/SamsCollegeAccount/sounds/722984/) | SamsCollegeAccount | Creative Commons 0 | 5,71 s | WAV, 44.1 kHz, 16 bit, stereo |
| Variante grave (blindée) | « monster growl deep » (54) | [Creature Monster Alien Vocal FX-61.wav](https://freesound.org/people/CVLTIV8R/sounds/803035/) | CVLTIV8R | Creative Commons 0 | 4,52 s | WAV, 44.1 kHz, 32 bit, stereo |

Lots OpenGameArt en CC0 [OGA-page] : « Zombies Sound Pack » d'artisticdude (`zombies.zip`) ; « Zombie moans » et « Hungry ghoul » de Darsycho (OGG, « credit is appreciated ») ; « Zombie / Skeleton / Monster Voice Effects » d'ArcadeParty.

**Le CC0 suffit** : c'est le besoin le mieux servi (284 grognements). Le signal de 0,4 s avant le coup se découpe dans un grognement bref. La goule blindée peut reprendre les mêmes sons joués plus grave, sans autre fichier : ce n'est pas de la synthèse, c'est un réglage de lecture.

### 2.5 Barricade

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Pose / clouage | « hammer nail wood » (8) | [hammering or knocking sound](https://freesound.org/people/deraj/sounds/202231/) | deraj | Creative Commons 0 | 2,52 s | WAV, 44.1 kHz, 16 bit, mono |
| Pose / clouage | « hammer nail wood » (8) | [Outside Hammer](https://freesound.org/people/sgrowe/sounds/342542/) | sgrowe | Creative Commons 0 | 1,40 s | WAV, 48 kHz, 24 bit, stereo |
| Pose / clouage | « hammer nail wood » (8) | [Hammer hitting nail.wav](https://freesound.org/people/LiezelDippenaar/sounds/707525/) | LiezelDippenaar | Creative Commons 0 | 4,00 s | WAV, 48 kHz, 24 bit, stereo |
| Réparation (planche) | « wood plank drop » (6) | [Wood Fall 2.wav](https://freesound.org/people/Manim8/sounds/577455/) | Manim8 | Creative Commons 0 | 1,75 s | WAV, 44.1 kHz, 16 bit, stereo |
| Réparation (planche) | « wood plank drop » (6) | [wooden impact](https://freesound.org/people/agaisgsbs/sounds/803551/) | agaisgsbs | Creative Commons 0 | 1,03 s | MP3, 48 kHz, stereo |
| Réparation (planche) | « wood plank drop » (6) | [wood drop](https://freesound.org/people/CosmoX45/sounds/723568/) | CosmoX45 | Creative Commons 0 | 1,15 s | WAV, 48 kHz, 16 bit, mono |
| Coup reçu (bois frappé) | « wood door bang » (90) | [door wood glass bang on hits.flac](https://freesound.org/people/kyles/sounds/453972/) | kyles | Creative Commons 0 | 1,68 s | FLAC, 48 kHz, 16 bit, mono |
| Coup reçu (bois frappé) | « wood door bang » (90) | [bang wood light.wav](https://freesound.org/people/alegemaate/sounds/667274/) | alegemaate | Creative Commons 0 | 1,68 s | WAV, 44.1 kHz, 32 bit, stereo |
| Coup reçu (bois frappé) | « wood door bang » (90) | [26.07.26- Knocking on Wooden Door 4](https://freesound.org/people/Valerie-Vivegnis/sounds/865362/) | Valerie-Vivegnis | Creative Commons 0 | 3,00 s | WAV, 44.1 kHz, 24 bit, stereo |
| Rupture | « wood break crack » (25) | [SFX_wood_cracking.wav](https://freesound.org/people/EricsSoundschmiede/sounds/669457/) | EricsSoundschmiede | Creative Commons 0 | 3,35 s | WAV, 44.1 kHz, 24 bit, mono |
| Rupture | « wood break crack » (25) | [Wood Cracking - Ship Damage Taken Game SFX Alter](https://freesound.org/people/el_boss/sounds/853277/) | el_boss | Creative Commons 0 | 0,69 s | WAV, 44.1 kHz, 16 bit, stereo |
| Rupture | « wood break crack » (25) | [Break off wood stick 4](https://freesound.org/people/CAT-FOX_ALEX/sounds/875588/) | CAT-FOX_ALEX | Creative Commons 0 | 1,02 s | WAV, 44.1 kHz, 32 bit, stereo |

Lots OpenGameArt en CC0 : « 35 wooden cracks/hits/destructions » d'Independent.nu (archive `.7z`) ; « 75 CC0 breaking / falling / hit sfx » de rubberduck.

**Le CC0 suffit.** Pour que la rupture soit « un bruit distinct », prendre un craquement long (3 s) contre des coups courts (moins de 1 s).

### 2.6 Achats

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Achat validé | « cash register » (29) | [Cash Register Purchase](https://freesound.org/people/Zott820/sounds/209578/) | Zott820 | Creative Commons 0 | 2,75 s | WAV, 44.1 kHz, 16 bit, stereo |
| Achat validé (pièces) | « coins purchase » (2) | [Money Drop](https://freesound.org/people/LeMudCrab/sounds/163450/) | LeMudCrab | Creative Commons 0 | 1,90 s | WAV, 44.1 kHz, 16 bit, stereo |
| Achat validé (pièces) | « coins purchase » (2) | [Purchase Ka-Ching](https://freesound.org/people/Qvantor/sounds/878619/) | Qvantor | Creative Commons 0 | 1,22 s | WAV, 48 kHz, 24 bit, stereo |
| Achat refusé | « error buzz » (35) | [8-Bit Error Buzz](https://freesound.org/people/Qvantor/sounds/878325/) | Qvantor | Creative Commons 0 | 0,34 s | WAV, 48 kHz, 24 bit, stereo |
| Achat refusé | « error buzz » (35) | [Multimedia SFX - Error 01.wav](https://freesound.org/people/8bitmyketison/sounds/699923/) | 8bitmyketison | Creative Commons 0 | 0,16 s | WAV, 44.1 kHz, 24 bit, stereo |
| Achat refusé | « error buzz » (35) | [Access Denied Buzz](https://freesound.org/people/Qvantor/sounds/883505/) | Qvantor | Creative Commons 0 | 0,89 s | WAV, 48 kHz, 24 bit, stereo |
| Munitions ramassées | « ammo pickup » (6) | [Pickup_Ammo_Shock.wav](https://freesound.org/people/runningmind/sounds/363170/) | runningmind | Creative Commons 0 | 0,40 s | WAV, 32 kHz, 16 bit, mono |
| Munitions ramassées | « ammo pickup » (6) | [pickup_ammo.wav](https://freesound.org/people/BBBBilly/sounds/653032/) | BBBBilly | Creative Commons 0 | 0,72 s | WAV, 22.05 kHz, 16 bit, stereo |

Aussi : Kenney « Interface Sounds », 100 sons CC0 [KN].

**Le CC0 suffit.**

### 2.7 Partie

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Début de vague (sirène) | « air raid siren » (7) | [air_raid.R.wav](https://freesound.org/people/torn.rugged.audio.35/sounds/45933/) | torn.rugged.audio.35 | Creative Commons 0 | 7,03 s | WAV, 44.1 kHz, 24 bit, mono |
| Début de vague (sirène) | « air raid siren » (7) | [regea syren.wav](https://freesound.org/people/.Andre_Onate/sounds/135117/) | .Andre_Onate | Creative Commons 0 | 3,64 s | WAV, 44.1 kHz, 16 bit, stereo |
| Début de vague (gong) | « gong hit » (222) | [Low Gong Hit](https://freesound.org/people/Qvantor/sounds/879271/) | Qvantor | Creative Commons 0 | 8,02 s | WAV, 48 kHz, 24 bit, stereo |
| Début de vague (gong) | « gong hit » (222) | [Street Sign Gong - 03](https://freesound.org/people/robin.kaf/sounds/711881/) | robin.kaf | Creative Commons 0 | 3,23 s | WAV, 48 kHz, 24 bit, stereo |
| Début de vague (gong) | « gong hit » (222) | [Magyar gong.wav](https://freesound.org/people/Logicogonist/sounds/537206/) | Logicogonist | Creative Commons 0 | 6,03 s | WAV, 44.1 kHz, 16 bit, stereo |
| Fin de vague / prime | « bell toll » (5) | [Deep Gong Tolling.mp3](https://freesound.org/people/Yin_Yang_Jake007/sounds/415200/) | Yin_Yang_Jake007 | Creative Commons 0 | 6,40 s | MP3, 22.05 kHz, mono |
| Fin de vague / prime | « bell toll » (5) | [High-pitched Gong Tolling.mp3](https://freesound.org/people/Yin_Yang_Jake007/sounds/415206/) | Yin_Yang_Jake007 | Creative Commons 0 | 6,77 s | MP3, 22.05 kHz, mono |
| Mort du joueur (fin de partie) | « game over dark » (4) | [Game (of life) Over!](https://freesound.org/people/adh.dreaming/sounds/634692/) | adh.dreaming | Creative Commons 0 | 2,72 s | WAV, 44.1 kHz, 32 bit, stereo |

**Le CC0 suffit**, surtout par le gong (222 sons), qui colle à l'univers de Canton. « Game over » ne donne rien d'utile : prendre un gong grave ou une cloche lente.

### 2.8 Ambiance

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Pluie | « rain loop » (158) | [Rain from Indoors - Perfect loop](https://freesound.org/people/samesamesame/sounds/242889/) | samesamesame | Creative Commons 0 | 48,0 s | WAV, 44.1 kHz, 24 bit, stereo |
| Pluie | « rain loop » (158) | [Slowly Raining Loop](https://freesound.org/people/unfa/sounds/177479/) | unfa | Creative Commons 0 | 73,4 s | FLAC, 44.1 kHz, 16 bit, stereo |
| Pluie | « rain loop » (158) | [Heavy_Rain_Loop.wav](https://freesound.org/people/Rubaoliva/sounds/624645/) | Rubaoliva | Creative Commons 0 | 15,5 s | WAV, 44.1 kHz, 24 bit, stereo |
| Pluie sur tôle | « rain tin roof » (29) | [Rain Droplets on Tin Roof](https://freesound.org/people/moviebuffgavin/sounds/428889/) | moviebuffgavin | Creative Commons 0 | 46,6 s | WAV, 44.1 kHz, 16 bit, stereo |
| Pluie sur tôle | « rain tin roof » (29) | [Indoors_Shed_RainOnTinRoof_01.wav](https://freesound.org/people/MrFossy/sounds/521773/) | MrFossy | Creative Commons 0 | 95,0 s | WAV, 96 kHz, 24 bit, stereo |
| Pluie sur tôle | « rain tin roof » (29) | [rain light on tin roof soft.flac](https://freesound.org/people/kyles/sounds/451152/) | kyles | Creative Commons 0 | 47,0 s | FLAC, 48 kHz, 24 bit, stereo |
| Vent | « wind loop » (215) | [WIND_loop](https://freesound.org/people/kevinklang/sounds/841982/) | kevinklang | Creative Commons 0 | 19,4 s | WAV, 48 kHz, 24 bit, stereo |
| Vent | « wind loop » (215) | [wind_loop](https://freesound.org/people/peoplearehappy/sounds/862367/) | peoplearehappy | Creative Commons 0 | 5,04 s | WAV, 44.1 kHz, 16 bit, stereo |
| Vent | « wind loop » (215) | [Wind through trees (loop)](https://freesound.org/people/NomadApe/sounds/444921/) | NomadApe | Creative Commons 0 | 70,5 s | M4A, 44.1 kHz, stereo |
| Ville vide | « abandoned city ambience » (2) | [abnd_zone](https://freesound.org/people/PJ_Bear/sounds/708957/) | PJ_Bear | Creative Commons 0 | 7,82 s | MP3, 44.1 kHz, stereo |
| Eau du canal | « water lapping » (184) | [Water lapping on lake Pukaki,South Island,New Ze](https://freesound.org/people/laughatlantic/sounds/528067/) | laughatlantic | Creative Commons 0 | 22,6 s | MP3, 44.1 kHz, mono |
| Eau du canal | « water lapping » (184) | [waves ocean or lake lapping splashing deep slosh](https://freesound.org/people/kyles/sounds/451534/) | kyles | Creative Commons 0 | 59,4 s | FLAC, 48 kHz, 24 bit, stereo |
| Eau du canal | « water lapping » (184) | [Lapping water sound](https://freesound.org/people/JappeHallunken/sounds/501323/) | JappeHallunken | Creative Commons 0 | 35,2 s | FLAC, 44.1 kHz, 24 bit, stereo |
| Grincements | « metal creak » (189) | [Old_Truck_Metal_Squeaks-Creaks-Rattle-Impact_Squ](https://freesound.org/people/dilsun/sounds/508281/) | dilsun | Creative Commons 0 | 3,60 s | WAV, 48 kHz, 24 bit, stereo |
| Grincements | « metal creak » (189) | [METLImpt_Metal Impact Creak Resonant_SDFY_Metal ](https://freesound.org/people/SoundDesignForYou/sounds/697748/) | SoundDesignForYou | Creative Commons 0 | 3,40 s | WAV, 96 kHz, 24 bit, stereo |
| Grincements | « metal creak » (189) | [Metal Creak 4.wav](https://freesound.org/people/ingudios/sounds/119468/) | ingudios | Creative Commons 0 | 3,14 s | WAV, 48 kHz, 16 bit, mono |

Lots OpenGameArt en CC0 : « Rain (loopable) » d'Ylmir (zips MP3 et OGG) ; « Rain in the Gutter Loop » d'Ogrebane (MP3) ; « 30 CC0 SFX loops » de rubberduck.

**Le CC0 suffit pour pluie, tôle, vent, eau et grincements.** « Ville vide » ne donne presque rien (2 sons) : la fabriquer en superposant vent, pluie lointaine et grincements, ou accepter une ambiance CC-BY.

### 2.9 Pour plus tard

| Besoin | Mots cherchés (nombre de sons CC0 trouvés) | Candidat | Auteur | Licence lue sur la page | Durée | Format |
|---|---|---|---|---|---|---|
| Tourelle : tir | « turret gun » (4) | [RTS Game - Machine Gun Turret](https://freesound.org/people/Breviceps/sounds/505407/) | Breviceps | Creative Commons 0 | 2,01 s | WAV, 44.1 kHz, 16 bit, stereo |
| Tourelle : destruction | « machine break power down » (1) | [Electric Failure – High Voltage Power Down #2 AT](https://freesound.org/people/ATP2-kh/sounds/844244/) | ATP2-kh | Creative Commons 0 | 2,09 s | WAV, 48 kHz, 16 bit, stereo |
| Bidon qui explose | « barrel explosion » (11) | [oil barrel explosion.wav](https://freesound.org/people/Logicogonist/sounds/265625/) | Logicogonist | Creative Commons 0 | 7,42 s | WAV, 44.1 kHz, 16 bit, stereo |
| Caisse / palissade qui casse | « wooden crate break » (16) | [wooden-crate-break1.wav](https://freesound.org/people/DeltaCode/sounds/667653/) | DeltaCode | Creative Commons 0 | 0,66 s | WAV, 44.1 kHz, 16 bit, mono |
| Caisse / palissade qui casse | « wooden crate break » (16) | [wooden-crate-break2.wav](https://freesound.org/people/DeltaCode/sounds/667652/) | DeltaCode | Creative Commons 0 | 1,43 s | WAV, 44.1 kHz, 16 bit, mono |
| Caisse / palissade qui casse | « wooden crate break » (16) | [wooden-crate-impact1.wav](https://freesound.org/people/DeltaCode/sounds/667655/) | DeltaCode | Creative Commons 0 | 0,39 s | WAV, 44.1 kHz, 16 bit, mono |

**CC0 mince pour la tourelle** (4 et 1 sons). Son tir peut reprendre une rafale de la Free Firearm Sound Library. Bidon et caisse : le CC0 suffit.

### 2.10 Besoins du cahier sans relevé

Aucune recherche n'a été faite pour : le démolisseur (E5), la pose et la destruction d'un mur, la cloison fine qui cède (reprennent les sons de bois du § 2.5 et « wooden crate break » du § 2.9, à confirmer), le signal avant l'explosion d'un bidon, les soins et l'armure, et les ennemis de l'extension (explosif, cracheur, élite). À relever à l'étape qui introduit chacun.

## 3. Format et poids

### 3.1 Ce que les navigateurs lisent

Les chiffres de caniuse portent sur la balise `<audio>`, pas sur `decodeAudioData` : « Support refers to this format's use in the audio element, not other conditions. » La page MDN de `decodeAudioData` ne liste aucun format ; elle dit seulement : « This method only works on complete file data, not fragments of audio file data. » [MDN-decode].

| Format | Chrome | Firefox | Safari Mac | Safari iPhone | Part des usagers |
|---|---|---|---|---|---|
| WAV [CU-wav] | depuis 8 | depuis 3.5 | depuis 4 | depuis 3.2 | 97,38 % |
| MP3 [CU-mp3] | depuis 4 | depuis 22 | depuis 4 | depuis 4 | 97,54 % |
| Ogg Vorbis [CU-ogg] | depuis 4 | depuis 3.5 | partiel de 14.1 à 18.3, **complet depuis 18.4** | partiel de 17.4 à 18.3, **complet depuis 18.4** | 95,24 % + 1,49 % partiel |
| Opus [CU-opus] | depuis 33 | depuis 15 | **partiel** depuis 11, encore dans la dernière version | partiel de 11 à 18.3, complet depuis 18.4 | 93,29 % + 4,07 % partiel |
| AAC [MDN-codecs] | « only in MP4 containers » ; absent de Chromium | « Firefox does not directly support AAC », passe par le système | non lu | non lu | page caniuse non lue |

### 3.2 Poids mesurés [essai]

Conversions faites avec Blender 5.3.1 à partir d'un des fichiers téléchargés.

| Format et réglage | Tir de 1 s, mono, 48 kHz | Boucle de 30 s, stéréo, 48 kHz |
|---|---|---|
| WAV 16 bits | 98 Ko (donc 49 Ko pour 0,5 s, 147 Ko pour 1,5 s) | 5,76 Mo |
| MP3 128 kb/s | 17 Ko | 481 Ko |
| Ogg Vorbis 96 kb/s | 14 Ko | 271 Ko |
| Ogg Opus 64 kb/s | 7 Ko | 167 Ko |
| AAC 96 kb/s | 13 Ko | non essayé |

Le tir de 1 s a été pris au début d'une prise qui commence par du silence : pour les formats compressés, un vrai tir pèsera un peu plus. La « boucle de 30 s » est une prise mono dupliquée sur deux canaux : une vraie pluie stéréo pèsera plus en Vorbis et en Opus (environ 360 Ko et 240 Ko au débit nominal, calcul du relecteur). Ordre de grandeur seulement, pour les deux colonnes.

Estimation pour toute la v1, avec environ 80 sons courts de 1 s et 4 boucles de 30 s : WAV 30,9 Mo (impossible) ; MP3 3,3 Mo ; Ogg Vorbis 2,2 Mo (environ 2,6 Mo avec de vraies boucles stéréo) ; Opus 1,2 Mo. Le cahier donne 15 Mo de poids total téléchargé (§ 6), dont le moteur prend environ 2 Mo compressés (construction du 2026-12-25).

### 3.3 Recommandation de format

- **Étape E3 (sons de deux armes) : rester en WAV mono 16 bits 48 kHz**, comme `tir.wav`. Six à dix sons de moins de 1,5 s pèsent moins de 1,5 Mo. Rien à ajouter au projet.
- **V1 complète : Ogg Vorbis**, mono à 96 kb/s pour les effets, stéréo à 96 kb/s pour les ambiances. Environ 2,2 Mo au total. Lu par Chrome, Firefox et Safari depuis 18.4.
- **Pourquoi pas Opus** : plus léger, mais caniuse le marque encore « partiel » sur Safari Mac, avec pour seule note « requiring macOS 15.4 Sequoia or later ». La raison est mince ; non vérifié : que Vorbis n'ait pas la même condition dans Safari 18.4.
- **Pourquoi pas MP3 partout** : il passe partout et reste dans le budget (3,3 Mo). C'est le repli si le porteur veut les Mac et iPhone d'avant Safari 18.4. À essayer d'abord sur une boucle de pluie, pour entendre si le raccord se remarque.
- **Jamais de WAV pour une ambiance** : 5,76 Mo les 30 secondes.

### 3.4 Outils déjà sur la machine

- **Blender 5.3.1, module `aud`** [essai] : lit un WAV 24 bits, coupe un extrait (`limit`), passe en mono et en 48 kHz, écrit WAV, Ogg Vorbis, Ogg Opus, MP3 et AAC (`Sound.write`). Essai fait en ligne de commande, sans ouvrir Blender. **C'est l'outil à retenir : il remplace ffmpeg.** Ordre à tenir (relecteur) : rééchantillonner avant de couper, `s.rechannel(1).resample(48000, 3).limit(début, fin)` ; couper d'abord ailleurs qu'au début du fichier peut lever « File couldn't be written, filling the audio frame failed with ffmpeg ». Le script de E3 (`outils/blender/sons.py`) lit les échantillons par `Sound.data()` et écrit le WAV par le module `wave` de Python.
- **Python 3.13, module `wave`** [essai] : lit durée, fréquence, canaux des WAV 16 et 24 bits, et suffit pour couper un WAV. Il ne sait ni convertir ni changer la fréquence (`audioop` n'existe plus en 3.13 : `ModuleNotFoundError` constaté).
- **7-Zip** est installé (`C:\Program Files\7-Zip`) : utile pour les lots en `.7z`.
- Pour écouter et couper à l'oreille, il faudra un logiciel d'écoute. Aucun n'a été cherché ni installé.

## 4. Fichiers candidats téléchargés

Dossier : `C:\Users\antoi\AppData\Local\Temp\claude\s\540973918458\scratchpad\sons-candidats\`. Détail par fichier (URL, licence citée, durée, fréquence, canaux, taille, instants des tirs) dans `C:\Users\antoi\AppData\Local\Temp\claude\s\540973918458\scratchpad\sons-candidats\manifeste.md`. Tous affichés CC0. Total : 14 fichiers, 64,5 Mo. **Hors choix** (doute sur l'origine, § 1.3) : le fichier de kurt et les six des bandes USC ; ils ne sont pas proposés au porteur et n'entrent pas dans le dépôt. Les six prises de la Free Firearm Sound Library de ce tableau viennent du dépôt de l'Internet Archive : elles ont servi au relevé, et les sons de E3 sont redécoupés depuis l'archive d'OpenGameArt (« Suite proposée », § 5).

| Dossier | Fichier | Source | Durée | Tirs relevés |
|---|---|---|---|---|
| `pistolet\` | `ffsl_Walther-PPQ-9mm_X_39P.wav` | Free Firearm Sound Library | 15,74 s | 3 |
| `pistolet\` | `ffsl_1911-45_A_42P.wav` | Free Firearm Sound Library | 9,52 s | 2 |
| `pistolet\` | `oga-kurt_22-Pistol.wav` | OpenGameArt, kurt (réserve § 1.3) — **hors choix** | 2,13 s | 5 |
| `pistolet\` | `usc-sse_Exterior-pistol-shots-no-reverb.wav` | Bandes USC, SSE — **hors choix** | 2,27 s | 1 relevé |
| `pistolet\` | `usc-gold_G35-02-Pistol-Shots.wav` | Bandes USC, Gold — **hors choix** | 25,00 s | 11 |
| `pompe\` | `ffsl_Benelli-Nova-12g_O_21P.wav` | Free Firearm Sound Library | 6,82 s | 2 |
| `pompe\` | `ffsl_Winchester-Model-12-12g_K_22P.wav` | Free Firearm Sound Library | 10,66 s | 2 |
| `pompe\` | `usc-gold_G35-11-Shotgun-with-Reload.wav` | Bandes USC, Gold (tir et rechargement dans la prise) — **hors choix** | 84,97 s | 17 attaques |
| `pompe\` | `usc-red_R11-48-Shotgun-Blast.wav` | Bandes USC, Red — **hors choix** | 6,25 s | 1 |
| `pompe\` | `usc-sse_Shotgun.wav` | Bandes USC, SSE — **hors choix** | 2,35 s | 1 |
| `pompe\` | `oga-zer0sol_Rack.mp3` | OpenGameArt, zer0_sol : mouvement de pompe seul | 1,13 s | |
| `assaut\` | `ffsl_AR-15-556_D_32P.wav` | Free Firearm Sound Library | 10,22 s | 2 |
| `assaut\` | `ffsl_AK-47-762_C_28P.wav` | Free Firearm Sound Library | 12,47 s | 4 |
| `assaut\` | `usc-sse_M16-automatic-rifle-shots.wav` | Bandes USC, SSE — **hors choix** | 5,51 s | 1 relevé (rafale probable) |

Licence dans les archives : le zip de la Free Firearm Sound Library et le zip de zer0_sol ne contiennent **aucun fichier de licence**. Rien ne contredit donc les pages. Les fichiers de kurt et des bandes USC sont servis seuls.

Les six fichiers de la Free Firearm Sound Library ont une crête à 100 % : ils saturent peut-être. À écouter.

Freesound n'a fourni aucun fichier (compte obligatoire). itch.io non plus (pages refusées).

## 5. Recommandation

**Banques à retenir pour la v1**

1. **The Free Firearm Sound Library** pour tous les tirs.
2. **OpenGameArt, lots CC0** pour rechargements, goules, bois, pluie.
3. **Freesound, filtre CC0** pour le reste, une fois un compte créé par le porteur.
4. **Kenney** pour l'interface et les impacts.
**Banques à ne pas utiliser** : Sonniss, Pixabay, ZapSplat, 99Sounds, BBC, Mixkit. Motif commun : le fichier seul ne peut pas être redistribué, la licence n'est pas libre, ou elle n'a pas pu être lue. **Écartés par le doute sur l'origine**, bien qu'affichés CC0 : les bandes USC et le lot « Gunshots » de kurt ; seul le porteur peut en décider autrement, par écrit.

**Règle de licence**

- CC0 par défaut. CC-BY seulement par exception, décidée son par son.
- Jamais de CC-BY-NC, jamais de CC-BY-SA, jamais de licence maison.
- Préférer les sons dont l'auteur dit les avoir enregistrés lui-même. Un doute sur l'origine écarte le son, même affiché CC0.

**Règle à tenir dans `docs/SONS.md`**

Garder le tableau actuel et lui ajouter quatre colonnes :

- l'URL du fichier téléchargé, en plus de l'URL de la page ;
- la phrase de licence recopiée entre guillemets ;
- « Licence dans l'archive » : concordante, absente, ou contradictoire (dans ce cas le son n'entre pas) ;
- « Modifications » : découpe, passage en mono, conversion.

Un son n'entre dans le dépôt que dans le même commit que sa ligne.

**Règle de citation dans le jeu**

- Sons CC0 : aucune citation obligatoire. Un écran « Crédits » peut les remercier, par politesse.
- Sons CC-BY, s'il y en a : un écran « Crédits » dans le jeu, une ligne par son, sur le modèle donné par OpenGameArt : « "[asset name]" by [author name] licensed [license(s)] : [asset url] » [OGA-faq]. Ajouter ce qui a été modifié. La ligne entre dans le jeu en même temps que le son.

**Suite proposée pour l'étape E3**

1. Découpe d'un tir par prise de la Free Firearm Sound Library avec Blender, en WAV mono 48 kHz : trois candidats par arme. Pistolet : `Walther PPQ` (X_39P), `1911` (A_42P), `Bersa` (F_47P), micro proche. Fusil à pompe : `Nova` (O_21P) et `Model 12` (K_22P), micro proche, et `Nova` à mi-distance (O_17P). Les six prises sont extraites de l'archive de la page OpenGameArt (`Prepared SFX Library.7z`), pas du dépôt de l'Internet Archive.
2. Le porteur les écoute dans l'échantillon et choisit un tir par arme. Le mouvement de pompe (zer0_sol) est un fichier séparé, pour E6.
3. Remplacement de `src/jeu/tir.wav` (réserve du § 1.3) par le tir choisi, et mise à jour de `docs/SONS.md` : à E6, l'échantillon ne modifie pas le jeu.

## Non vérifié

- **Aucune écoute.** Qualité, saturation, bruit de fond, vraie arme ou non : rien n'est jugé à l'oreille. Les titres Freesound sont ceux des déposants.
- **Origine réelle des sons Freesound.** La licence est lue sur chaque page, mais rien ne prouve que le déposant a enregistré le son.
- **`decodeAudioData` par format.** Les chiffres de caniuse portent sur `<audio>`. Aucun essai sur un vrai Safari. Avant de passer à Ogg Vorbis, charger un `.ogg` dans le jeu sur un Mac ou un iPhone.
- **Raccord d'une boucle en MP3.** Non essayé.
- **MDN et caniuse se contredisent sur Safari.** [MDN-codecs] dit Vorbis « No » pour Safari et Opus seulement dans un fichier CAF ; caniuse dit Vorbis complet depuis 18.4. La note suit caniuse, plus récent dans ses numéros de version.
- **itch.io** : pages refusées (403). Des lots d'armes y existent (« Gun sounds » d'alienanthony, « Snake's Authentic Gun Sounds » de f8studios), licence non lue.
- **Mixkit** : texte de la licence des sons non lu (il s'ouvre dans une fenêtre que le lecteur automatique ne voit pas).
- **Pixabay, 99Sounds, BBC, Sonniss, Kenney** : compte, formats et poids non lus. Sans effet sur le verdict pour les quatre premiers.
- **Kenney** : téléchargement non essayé, format des fichiers non lu, fichier de licence de l'archive non lu.
- **Site d'origine de la Free Firearm Sound Library** : fermé. La copie d'archive de freefirearmsfx.com n'a pas pu être ouverte (429).
- **PDF joints aux lots USC** : non lus par l'auteur ; ceux des lots Gold et SSE ont été lus par le relecteur (§ 1.3), celui du lot Red non.
- **Textes complets des licences CC0 et CC-BY** : non relus aujourd'hui. L'obligation de signaler les modifications en CC-BY est à relire sur le texte de la licence le jour où un son CC-BY entre.
- **Lots OpenGameArt** autres que ceux du manifeste : page lue, archive non téléchargée, donc fichier de licence interne non relu.
- **API de Freesound** : la page d'authentification ne dit pas quelles ressources exigent OAuth2. Sans objet si l'on télécharge à la main.
- **Dossiers PPSh, Carl Gustav M45, Mosin Nagant, Tikka, Savage, Ruger, Smith & Wesson** de la Free Firearm Sound Library : descriptions non lues.

## Relectures

- **2026-12-25, sceptique : FAIL.** Un bloquant : la note proposait au choix du porteur sept fichiers (kurt, six des bandes USC) que sa propre règle de licence écarte (« un doute sur l'origine écarte le son, même affiché CC0 »), et minimisait la réserve sur les bandes USC, dont le billet de leur numériseur dit qu'elles sont des copies de copies d'effets de studios. Corrigé ci-dessus : ces sept fichiers sont hors choix, les bandes USC et le lot de kurt sont écartés sauf décision écrite du porteur, l'arme lourde est dite sans source sûre. Treize mineurs, reportés dans le texte (la fiche de l'Internet Archive de la FFSL est un dépôt tiers de 2026, phrase d'auteur citée, date du commentaire, citation de 99Sounds, un tir classé en mouvement de pompe, sons tirés de vidéos de l'armée, boucle stéréo, source du budget, Opus, ordre de découpe dans `aud`, besoins sans relevé, compte des banques, guillemets du crédit). Vérifié sans défaut par le relecteur : les phrases de licence de onze sources, 26 lignes des tableaux sur leur page, les chiffres de caniuse, la contradiction MDN/caniuse, les poids refaits avec Blender, l'arithmétique, les 14 fichiers téléchargés contre le manifeste.
- **2026-12-25, vérification limitée n° 1 : FAIL.** Le constat est levé dans le texte (plus rien ne propose les bandes USC ni le lot de kurt ; les deux phrases du billet sont retrouvées mot pour mot ; ce que la note dit des deux copies de la FFSL est exact), mais deux phrases étaient fausses dans la copie de travail au moment du contrôle : les troisièmes candidats de l'échantillon venaient encore de deux bandes USC, et les quatre autres du dépôt de l'Internet Archive et non de l'archive d'OpenGameArt. Corrigé : `outils/blender/sons.py` ne lit plus que six prises de la FFSL, extraites de l'archive d'OpenGameArt, et les six fichiers sont refaits. Six mineurs reportés (troisième prise nommée, arme lourde, preuve de licence citée sur [FFSL-oga], PDF lus par le relecteur, manifeste, réserve sur `src/jeu/tir.wav` portée dans `docs/SONS.md`, et dans `docs/ETAT.md` au dernier ticket de E3).
- **2026-12-25, vérification limitée n° 2 : PASS**, sur le commit `ab415f8`. Plus aucune bande USC ni lot de kurt dans le script ni dans les sons ; le relecteur a extrait lui-même les six prises de l'archive d'OpenGameArt (193 954 738 octets, SHA-1 conforme, `Content-Length` conforme) et relancé une copie du script : six fichiers identiques à l'octet près à ceux du dépôt. Trois mineurs de texte, reportés. Non vérifié par lui : le fichier servi n'a pas été retéléchargé, aucune écoute.
