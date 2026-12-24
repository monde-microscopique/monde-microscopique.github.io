<!--
Panneau « À contrôler par Roger » de la scène NaCl. Visible seulement en mode brouillon.
Ce fichier se modifie comme les textes (Markdown simple).
-->

## Ce qui est à relire dans cette livraison
Scène **publiée le 24.12.2026** (« publie tout » de Roger). Dernière livraison relue : le **temps 2 refait** (dissolution, décisions du 16.11.2026, fiche §12) ; le temps 1 était accepté.

Mode d'emploi du test : `docs/tester-une-scene.md` dans le dépôt.

## Essai du 24.12.2026 : l'eau à sa vraie densité (visible seulement avec ?brouillon)
À ta demande (« essaie ta proposition »). Tant que tu ne l'as pas validé, la page publique reste comme avant.
À voir : https://monde-microscopique.github.io/?brouillon#nacl/grain-dans-eau

**Déroulé**
- Étape 1 (« le grain dans l'eau »), avant le film : 6 s d'eau à sa vraie densité, le cristal est caché ; puis 3 s de passage (les molécules s'effacent une à une, l'eau dessinée réapparaît, le voile bleu arrive) ; puis 5 s pour lire le second message. Le film commence ensuite. Pause et reprise marchent pendant ce temps.
- Interrupteur **« Toute l'eau »** (touche W), aux étapes animées du temps 2 : film en pause, champ ramené à 7 nm au plus, eau à sa vraie densité pour la vue du moment ; le couper (ou relancer le film) rend la largeur d'avant. Pendant l'eau réelle, on ne peut ni tourner ni zoomer : l'eau est calculée pour une vue.
- **Voile bleu** (#CDE2F3) derrière les particules pendant tout le temps 2, sauf à la question 2.
- Bandeau des simplifications : la ligne de l'eau est réécrite, une ligne ajoutée sur l'eau réelle (version brouillon seulement).

| Grandeur | Valeur | Source |
|---|---|---|
| Densité de l'eau dessinée | 33,4 molécules par nm³ | eau liquide à 20 °C : 0,998 g/cm³, M = 18,02 g/mol |
| Distance O–O minimale | 250 pm | premier pic O–O de l'eau liquide vers 280 pm, presque aucune paire en dessous de 250 pm : **de mémoire, à contrôler** |
| Pas d'oxygène plus près que | Na⁺ : 235 pm ; Cl⁻ : 305 pm | comme le cortège de la scène (Na⁺–O 240 pm ; Cl⁻–O ≈ 326 pm) |
| Épaisseur d'eau calculée | 1,4 nm devant l'ion le plus en avant, 0,5 nm derrière | choix de l'exécutant : assez pour cacher le cristal partout (contrôlé) |
| Nombre de molécules | environ 1 900 (ordinateur) à 6 000 (téléphone) calculées ; on ne dessine que les visibles (environ 800 à 3 300) | calcul |

**Choix de l'exécutant, à trancher**
1. Positions tirées au hasard avec une distance minimale : pas de liaisons hydrogène, pas de structure locale de l'eau. Seules les molécules au contact d'un ion sont orientées (O vers Na⁺, un H vers Cl⁻).
2. Durées : 6 s, 3 s, 5 s (14 s avant le film, à chaque entrée dans l'étape 1). Trop long ?
3. Couleur du voile.
4. Le second message : « Pour voir les ions, on ne dessine plus qu'une petite partie des molécules ; le voile bleu rappelle que l'eau remplit tout l'espace. »
5. Coût : l'eau réelle demande bien plus de calcul graphique que le reste de la scène (dans mon environnement de test sans carte graphique, 4 à 7 images par seconde au lieu de 20 à 30). Sur un vrai ordinateur ou téléphone, ça devrait rester fluide ; **à vérifier sur un laptop d'apprenti et sur un téléphone**.

## Nouveautés de cette version (16.11.2026) : le temps 2 sur le modèle de la diffusion
- Étapes 4 à 10 : question 2 ; 1. le grain dans l'eau ; 2. un Na⁺ se détache ; 3. un Cl⁻ se détache ; 4. le grain se dissout ; 5. la solution ; mise en commun « Où est passé le sel ? ».
- **L'eau est là dès le départ** : 100 molécules autour du cristal, en agitation ; celles qui touchent le cristal s'orientent pendant l'étape 1.
- **Un ion à la fois** : un Na⁺ de surface (étape 2), puis un Cl⁻ de surface (étape 3) se détachent avec l'eau qui les touchait ; leur cortège se complète (6 molécules) ; ils diffusent ; de temps en temps, une molécule du cortège est remplacée (échanges lents).
- **Diffusion** : chaque ion dissous fait une marche au hasard (tirée une fois pour toutes : même film à chaque lecture), avec un léger éloignement du cristal ; aucun ion ne revient dans le cristal.
- **Retouches du 16.11.2026 (après ta relecture)** : eau en représentation compacte ; pendant toute la dissolution, ions et eau à leur vraie taille (l'interrupteur « tailles réelles » est masqué au temps 2) ; chaque ion dissous garde ses 6 molécules d'eau (plus de halo) ; plus de trait rouge derrière l'ion suivi ; trajet des ions lissé et plus lent ; la caméra suit une position moyennée ; l'interrupteur Étiquettes affiche aussi « O » et « H » sur l'eau (δ+ δ− les remplace quand il est actif).
- Les places libérées à la surface sont reprises par de l'eau venue de l'extérieur, au bout de 1,5 s.
- **Corrections du 16.11.2026 (relecture des étapes 9 et 10)** : la solution remplit maintenant une boule (avant : les ions s'accumulaient sur la surface d'une sphère, poussés vers l'extérieur jusqu'à la limite). Chaque ion dérive lentement vers un point tiré au hasard dans une boule de 4,4 nm de rayon, en se déplaçant au hasard ; les premiers partis vont le plus loin. Zoomer pendant une animation ne l'arrête plus. Plus de « null » à la mise en commun. Zoom dans l'ion : le schéma de Bohr est limité à la taille de l'écran (il débordait sur un portable, et au temps 2 où l'ion est à sa vraie taille), et les particules voisines s'estompent derrière lui.
- **Correction du 16.11.2026 (étape 8)** : un ion ne part plus seul. Dans les 3 s qui précèdent son départ, l'eau vient occuper toutes ses places tournées vers l'extérieur ; il part avec elle (1 à 3 molécules selon sa position : face, arête, coin). Les places tournées vers le cristal sont remplies dès qu'elles sont dégagées (cortège complet en 4 s environ, 8 s au plus). Contrôlé : sur 214 ions, 2 partent encore sans eau, à la toute fin, quand le cristal restant est très encombré.

## Points à regarder en priorité (temps 2)
1. **Étapes 2 et 3** : voit-on qu'un ion se détache avec son eau, puis se déplace au hasard ? Le Na⁺ est souvent caché derrière ses 6 molécules (vraies tailles) : faire tourner la vue le montre.
2. **La solution** (étape 5, 17 nm) : 216 ions et 1 296 molécules d'eau ; lisible en projection ?
3. **La quantité d'eau** à l'étape 1 : 100 molécules, assez ou trop ?
4. **Le rythme du grain qui se dissout** (étape 4, 35 s) : irrégulier, coins et arêtes d'abord.
5. **Les textes** des étapes (standard et avancé) : rédigés par l'exécutant, à corriger.

## Grille de relecture
1. La chimie est-elle juste ?
2. Le vocabulaire est-il celui du polycopié ?
3. La scène peut-elle faire naître une conception erronée ?
4. La question de prédiction est-elle au bon niveau ?
5. Les valeurs sont-elles conformes aux tables CRM ?

## Valeurs utilisées
| Grandeur | Valeur | Source |
|---|---|---|
| Rayon de Na⁺ (ion sodium) | 102 pm | fiche NaCl §4, validée le 15.11.2026 ; CRM non contrôlé |
| Rayon de Cl⁻ (ion chlorure) | 181 pm | fiche NaCl §4 ; CRM non contrôlé |
| Arête de la maille | 564 pm, soit 282 pm entre voisins | fiche NaCl §4 ; CRM non contrôlé |
| Arête du grain | 0,3 mm | fiche NaCl §4 |
| Cristal affiché | 6 × 6 × 6 ions = 108 Na⁺ + 108 Cl⁻ | fiche NaCl §4 |
| Facteur de réduction des boules | 0,28 (le même pour toutes) | dossier §3, valeur choisie dans la plage 25 à 30 % |
| Amplitude de vibration | 10 pm, ordre de grandeur réel (de mémoire, non vérifié), mouvement ralenti | réduite à la demande de Roger le 15.11.2026 |
| Couleur de Na | #AB5CF2 (violet) | palette usuelle des modèles moléculaires |
| Couleur de Cl | #1E9E1E (vert assombri) | validée par Roger le 15.11.2026 (le vert usuel #1FF01F contraste mal sur fond clair) |

| Texture du grain : marches concentriques | à 32, 60 et 85 µm des arêtes | **ordre de grandeur de mémoire, non vérifié** |
| Marches de quelques µm, puis fines | de 22 µm à 75 nm des arêtes | **ordre de grandeur de mémoire, non vérifié** |
| Marches d'une couche d'ions | 282 pm de haut (demi-arête de la maille), à 13 à 52 nm des arêtes | hauteur : géométrie du réseau ; positions : choix de l'exécutant |
| Bulles de saumure | 5 à 13 µm | **ordre de grandeur de mémoire, non vérifié** |
| Noyau de Na⁺ | ²³Na : 11 protons, 12 neutrons, rayon ≈ 3,4 fm | rayon ≈ 1,2 × A^(1/3) fm (ordre de grandeur) |
| Noyau de Cl⁻ | ³⁵Cl : 17 protons, 18 neutrons, rayon ≈ 3,9 fm | isotope 35, comme le défi 2 de ton artefact (« Cl⁻ formé à partir de l'isotope 35 ») |
| Schéma de Bohr | Na⁺ : 2, 8 ; Cl⁻ : 2, 8, 8 | électrons = protons − charge, contrôlé automatiquement |

| Molécule d'eau | O–H 96 pm, H–O–H 104,5° | fiche NaCl §4 ; contrôlé à chaque étape |
| Rayons de O et H (eau) | 152 et 120 pm, à leur vraie taille au temps 2 (représentation compacte, décision de Roger du 16.11.2026) | **rayons de Van der Waals (Bondi), de mémoire, à contrôler CRM** |
| Cortège de Na⁺ | 6 H₂O en octaèdre, O à 240 pm, H vers l'extérieur | décision de Roger du 15.11.2026 |
| Cortège de Cl⁻ | 6 H₂O en octaèdre, H à 230 pm, Cl⁻···H–O aligné (O à 326 pm) | décision de Roger (pseudo-octaèdre dessiné comme un octaèdre régulier) |
| Durée du film | question 2 ; étape 1 : 8 s ; étapes 2 et 3 : 14 s chacune ; étape 4 : 52 s ; solution en mouvement continu | **choix de l'exécutant** |
| Eau dessinée | près du grain : 100 molécules au plus, espacées d'au moins 560 pm (O–O), en une couche de 650 à 950 pm du cristal, plus l'eau de surface ; autour de chaque ion dissous : 6 molécules | **nombre : décision de Roger du 16.11.2026 ; espacements : choix de l'exécutant** |
| Diffusion | pas de 0,5 s ; déplacement au hasard de 38 pm par axe et par pas (écart type), trajet lissé ; dérive lente vers un point tiré au hasard dans une boule de 4,4 nm de rayon (au plus 150 pm/s), plus 400 pm/s vers l'extérieur près du cristal (sauf ions suivis) ; limite à 5 nm du centre | **choix de l'exécutant** (film ralenti ; pas une vitesse réelle) |
| Distances minimales | ions dissous : 950 pm entre eux, 950 pm du cristal ; ions suivis : 1 200 pm du cristal | **choix de l'exécutant** (pour que les cortèges ne se chevauchent pas) |
| Échanges dans le cortège | toutes les 6 à 9 s, une molécule s'en va, une autre prend sa place | **rythme : choix de l'exécutant** |

pm = picomètre (10⁻¹² m) ; fm = femtomètre (10⁻¹⁵ m) ; µm = micromètre (10⁻⁶ m) ; A = nombre de masse.

## Choix de l'exécutant, à confirmer
1. **Question 1** : posée sur le grain isolé (champ de 1,2 mm) ; le zoom repart ensuite de la salière (10 cm).
2. **Coin du grain** : pendant le zoom, le réseau continue au-delà des 6 × 6 × 6 ions, puis s'efface entre 5 et 3 nm ; il reste le cube de 216 ions, annoncé comme « un coin du grain ».
3. **Ion au coin du cube** : Cl⁻ (sans effet sur les nombres : 108 de chaque).
4. **Lecture du relief** : les ions du fond sont légèrement pâlis (indice de profondeur), pour que le cube se lise même immobile.
5. **Repère** : un cercle rouge entoure le grain étudié tant qu'il est petit à l'écran.
6. **Textes rédigés par l'exécutant** : tous les messages du zoom (message-…), instrument-…, coin-du-grain, aide-reseau, aide-maille, repere-noyau, et les puces du bandeau sur les tailles et le cristal parfait.
7. **Zoom dans l'ion** : le schéma de Bohr a la taille de la boule dessinée (pas à l'échelle, c'est écrit). Conventions reprises de ton artefact « Lire le tableau périodique » : rayons des couches 62 : 98 : 134, électrons sur 4 positions, célibataires puis paires, couche externe soulignée, noyau compact (protons rouges, neutrons gris) annoté « p⁺ / n⁰ ». Le noyau est dessiné à sa vraie taille, d'où le repère « le noyau est ici » tant qu'il est invisible.
8. **Nuage électronique (avancé)** : dégradé plus dense au centre, très dilué vers l'extérieur ; il reste visible en zoomant (formulation du « vide » validée le 15.11.2026).
9. **Maille** : choisie au centre du cube de 216 ions ; volume teinté bleu, sans trait.
11. **Ordre de départ** : le Na⁺ suivi, puis le Cl⁻ suivi (deux coins vus de profil depuis l'angle de départ), puis toujours un ion qui a le moins de voisins restants (coins, arêtes, puis couche après couche), Na⁺ et Cl⁻ en nombres égaux (écart d'au plus 1), en évitant deux voisins à la suite ; instants de départ tirés au hasard (rythme irrégulier).
12. **Eau de surface** : toutes les places de surface ne sont pas occupées (une sur deux environ), pour ne pas saturer l'écran ; l'eau libre est une couche clairsemée autour du cristal restant ; elle disparaît quand le cristal a disparu. L'eau de surface qui gêne le départ d'un ion s'efface et sera remplacée.
13. **Caméra** : elle se rapproche de l'ion suivi aux étapes 2 et 3, puis s'éloigne jusqu'à 11 nm pour la solution.
14. **Compteurs au temps 2** : une ligne « Encore dans le cristal » sous 108 Na⁺ / 108 Cl⁻ / charge 0.
15. **Vraies tailles pendant la dissolution** : le cristal devient compact au temps 2 (ions qui se touchent). Les sphères voisines se touchent, sans s'interpénétrer (contrôlé : plus de 300 pm entre deux ions dissous, plus de 200 pm entre un O et un autre ion), sauf brièvement quand un ion qui part frôle l'eau d'un voisin.
17. **Échanges** : seulement autour des deux ions suivis.
16. **Après 2 min 30 de film**, la solution rejoue sa dernière minute à l'envers puis à l'endroit (une marche au hasard jouée à l'envers reste une marche au hasard).
10. **Exploration** : dézoom possible jusqu'à 15 nm (demande de Roger du 16.11.2026) ; le cube de 216 ions reste seul, sans le reste du grain, et l'instrument affiché est « modèle ».

## Écart par rapport à la fiche
- Départ du zoom à 10 cm au lieu de 1 cm (validé le 15.11.2026).

## Pas encore construit
- Fichier HTML unique de repli.
