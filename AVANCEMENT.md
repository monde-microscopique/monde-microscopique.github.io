# Avancement

Mis à jour le 23 décembre 2026. Documents de référence (hors dépôt) : `monde-micro-protocole-execution.md`, `monde-micro-dossier-de-conception.md` (v0.3), `monde-micro-fiche-scene-nacl.md` (v0.6), `monde-micro-fiches-lot1-ch4-ch5.md` (fiches du chapitre 4), `monde-micro-revision-2026-11-16.md`, `monde-micro-insertion-polycopie.md`.

## Scènes

| Scène | Statut | Fait | Reste |
|---|---|---|---|
| Même composition, substances différentes (fiche F-D, chapitre 4.3) et visionneuse de molécules (fiche F-A) | brouillon | Prédiction ; formaldéhyde, acide acétique, acide lactique (L), glucose (β, cyclique) côte à côte, rotation commune ; compteurs d'atomes sous chaque molécule ; rapport C : H : O = 1 : 2 : 1 et formule empirique CH₂O ; formule brute et M ; mise en commun. Visionneuse : boules et bâtons, compact, formule plane animée, « Afficher les H » (un par un), étiquettes par atome. Coordonnées calculées par RDKit (`outils/molecules.py`) | Relecture de Roger (3 questions dans le panneau) ; doublets non liants (chapitre 5) |
| Isomères : même formule, autres molécules (fiche F-B, chapitre 4.5) | brouillon (livrée le 11.12.2026) | Quatre paires, chacune : prédiction sur les formules planes (noms cachés), puis modèles 3D qu'on fait tourner un à un, et « Superposer » (touche S) qui pose B sur A, avec contours en tirets et « atomes superposés : n sur total » : CH₃–CH₂–OH / HO–CH₂–CH₃ (même molécule, 9 sur 9), éthanol / méthoxyméthane (5 sur 9), propan-1-ol / propan-2-ol (9 sur 12), testostérone / épitestostérone (même formule topologique, 46 sur 49 : seul le OH du C17 change de côté) ; mise en commun. Superpositions calculées hors ligne (`outils/superpositions.py`, rotation sans miroir) | Relecture de Roger (5 questions dans le panneau, dont la paire des hormones ajoutée) |
| Hydrate — l'eau dans le cristal (fiche F-E, chapitre 4.2) | **validée par Roger le 11.12.2026** (page publique) | Question 1, zoom des cristaux bleus au motif (2 cm → 4 nm), exploration du motif (bloc de 6 unités du cristal mesuré, depuis le 07.12.2026), question 2, chauffage par paliers 5 → 3 → 1 → 0 (≈ 80, 120, 250 °C) avec équations, réorganisation des ions vers la structure anhydre mesurée (étape ajoutée le 07.12.2026), réhydratation, mise en commun ; tube à essai (couleur, flamme, buée, température) ; compteurs | — (toute modification passe par Roger) |
| NaCl — du grain de sel aux ions | brouillon | Temps 2 (refait le 16.11.2026, modèle de la diffusion) : question 2, eau autour du grain dès le départ, un Na⁺ puis un Cl⁻ se détachent et diffusent (échanges lents), le grain se dissout, solution (chaque ion avec 6 molécules d'eau), eau compacte et vraies tailles au temps 2, mise en commun, bécher, équation, δ+ δ− (avancé), suivre un ion. Temps 1 (accepté) : question 1, zoom texturé de 10 cm à 300 pm avec instruments, exploration du cristal (rotation, étiquettes, voisins, compteurs, tailles réelles, maille), zoom dans l'ion jusqu'au noyau (Bohr / nuage), capture sur fond blanc | Fichier HTML unique de repli ; relecture de Roger |

## Livraisons

1. **J1a — le zoom, seul (accepté).** C'est le point le plus risqué du projet : il est livré en premier. À relire : https://monde-microscopique.github.io/?brouillon#nacl
2. J1b — la dissolution (temps 2) : première version le 16.11.2026 (refusée : « voyageurs dans un train ») ; refaite le même jour sur le modèle de la diffusion, puis retouchée (eau compacte, vraies tailles, 6 molécules par ion, étiquettes O et H), en relecture.
3. **Chapitre 4 (rang 1 du protocole), dans l'ordre décidé par Roger le 18.11.2026 : F-E (hydrate, livrée le 18.11.2026, validée le 11.12.2026), F-D avec la visionneuse F-A (livrée le 20.11.2026), puis F-C, F-B.** F-B (isomères) livrée le 11.12.2026 à la demande de Roger, avant F-C. **F-C (H cachés) abandonnée le 23.12.2026** : chapitre 4 terminé en classe, activité déjà faite. Composition et isomères ne servent plus qu'en révision : leur validation n'est pas urgente.
4. **Chapitre 5 (rang 2), décisions de Roger du 23.12.2026.** Ordre : (1) le métal, `#metal` (fiche L-E : zoom sur un fil de cuivre, couche qui glisse dans le cuivre puis dans le sel, conduction), en premier car rien d'autre ne montre la cause ; (2) du transfert d'électrons au réseau, `#ionique` (fiche L-B corrigée par la révision du 16.11). Au 5.4, le temps 1 de la scène NaCl sert tel quel (à valider par Roger avant le cours). Au 5.5, simulation PhET « Polarité des molécules » (externe). Reportées : H₂ et liaisons multiples (L-A), degrés d'oxydation (L-F). Abandonnée : liaison dative (L-G), notion non essentielle. Les adresses `#nacl`, `#ionique` et `#metal` sont imprimées en codes QR dans `ch5-liaisons_v4.tex` : **ne plus les changer**.
5. J1c — finitions : niveau avancé, suivre une particule, fichier HTML unique de repli, réglages de fluidité sur téléphone réel.

## Contrôles automatiques

À chaque envoi : 193 contrôles sans navigateur (dont 64 pour les isomères : formules, M, longueurs de liaison, stéréo des hormones et côté du OH dans le modèle 3D, rotations sans miroir, recompte des atomes superposés, formules planes, déroulé, rotation d'une seule molécule, superposition exacte, disposition dans la vue sur quatre tailles d'écran ; dont 28 pour les molécules : formules et M comparées au polycopié, longueurs de liaison, rapport 1 : 2 : 1, rotation sans déformation ni miroir, formule plane, H un par un ; dont 20 pour l'hydrate : motif mesuré, distances, réorganisation (voisins O de l'anhydre, sulfates intacts, volumes, aucun ion qui en traverse un autre, retour exact), conservation de l'eau, paliers, températures, trajets sans traversée) (données de la fiche, réseau, convention de taille, échelle, continuité du zoom, zoom dans l'ion, maille, dissolution : conservation toutes les 0,5 s, eau intacte, 100 molécules au plus près du grain, orientation de l'eau, cortèges complets, échanges, ions qui partent entourés, cortèges complets dans la solution, aucune interpénétration, pas de retour dans le cristal, mouvement continu, même film à chaque chargement) et 107 contrôles dans Chrome (dont 21 pour les isomères, 10 pour la scène des molécules, 17 pour l'hydrate, la page publique qui ne liste que la scène validée, et la rotation pendant le zoom dans les deux scènes) (critères d'acceptation 1 à 8 sur les 10 étapes, téléphone tactile, affichage 2D de secours, aucune ressource externe). Si un contrôle échoue, rien n'est publié.

Non vérifiable automatiquement : fluidité sur un vrai téléphone d'entrée de gamme, confort au doigt, lisibilité en projection.

## Le moteur couvre-t-il le reste du catalogue ?

- **Étiquettes et bâtons de liaison.** Les étiquettes sur les boules existent déjà (Na⁺, Cl⁻), en 3D et en 2D, cachées correctement par les boules placées devant. Les bâtons des liaisons covalentes utilisent le même principe que les sphères : un rectangle tourné vers l'écran, ombré comme un cylindre, dessiné avec le même facteur de réduction (dossier §3). En 2D, ce sont des traits ombrés. Aucun bâton entre ions : c'est une règle des données, contrôlée automatiquement.
- **Brume d'électrons des métaux.** C'est une couche à part, dessinée après les ions : de nombreuses taches floues et translucides qui dérivent lentement, sans contour net et sans écrire la profondeur, si bien qu'aucune ne se lit comme une bille. En 2D : des dégradés transparents. Le zoom multi-échelle sert tel quel pour le fil de cuivre.
- **Scènes de population.** Elles ne peuvent pas être calculées depuis le temps comme une chorégraphie : chaque choc dépend des précédents. Le moteur les fera avancer à pas de temps fixe, avec un tirage aléatoire reproductible : même graine, même suite de chocs, même courbe, à chaque lecture et sur chaque appareil. Le générateur existe déjà (il fixe les phases de vibration). Pour le retour en arrière, l'état est enregistré à intervalles réguliers ; revenir à un instant revient à repartir de l'enregistrement le plus proche et à recalculer jusqu'à cet instant. La courbe de concentration vient de la même simulation, donc elle correspond toujours à ce qui est montré. Les positions changent à chaque image : le tampon est réécrit, ce qui reste léger pour quelques centaines de particules, en 3D comme en 2D.

## Décisions de Roger du 15.11.2026 pour le temps 2

- Cortège de Na⁺ : distance Na⁺–O environ 240 pm, 6 molécules d'eau en octaèdre, oxygène vers l'ion.
- Cortège de Cl⁻ : distance Cl⁻–H environ 230 pm, liaison hydrogène quasi linéaire Cl⁻···H–O, 6 molécules en pseudo-octaèdre (simplification assumée).
- Le cube de 216 ions est présenté comme « un cristal minuscule à la place du grain ».
- Couleur de Cl : #1E9E1E validée.

## Décisions de Roger du 16.11.2026 pour le temps 2 (fiche §12)

- Modèle : la diffusion, pas l'eau qui « vient chercher » un ion.
- Eau présente dès le départ, une centaine de molécules au plus autour du grain.
- Un Na⁺, puis un Cl⁻, se solvatent séparément (un à la fois), puis le grain se dissout peu à peu.
- Retouches : eau en représentation compacte, ions et eau à leur vraie taille au temps 2 ; chaque ion dissous avec ses 6 molécules d'eau (pas de halo) ; pas de trait derrière l'ion suivi ; mouvements simplifiés ; étiquettes « O » et « H » sur l'eau.
- Échanges lents dans le cortège.

## Questions ouvertes pour Roger

- Scène des molécules : acide lactique L ou sans chiralité ? glucose β ou α ? formule empirique affichée dès l'étape 4 (la scène sert après l'activité papier) ?
- Scène des isomères : garder la paire des hormones ? noms cachés jusqu'à la superposition ? formule topologique au chapitre 4 ? formulations de la question 4 et de sa conclusion ? contours en tirets lisibles au beamer ?

- Isotope du chlore : ³⁵Cl repris de l'artefact de Roger (défi 2) ; à confirmer.
- Scène NaCl : à valider avant le cours du 5.4 (le code QR du polycopié ouvre `#nacl` sans `?brouillon`) ; sinon, séparer le temps 1 en scène à part.
- Simulations PhET (liste envoyée à Roger le 23.12.2026) : page du site pour chacune, ou code QR direct vers PhET dans le polycopié (recommandé : QR direct, rien à construire).
- Dates des cours de janvier et février 2027 : à fournir pour caler les scènes du chapitre 5.
- Réglé le 23.12.2026 : le site s'ouvre sur les laptops des apprentis ; contrôle des valeurs « de mémoire » contre les tables CRM jugé sans importance réelle (elles restent signalées dans les panneaux).
- Retour sur le temps 1 : voir le panneau « À contrôler par Roger » et `docs/tester-une-scene.md`.
