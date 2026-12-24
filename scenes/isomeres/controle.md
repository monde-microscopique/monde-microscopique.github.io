# À contrôler par Roger : scène « Isomères » (fiche F-B)

Scène **publiée le 24.12.2026** (« publie tout » de Roger) : `validee` dans `scenes/catalogue.json`. Les questions ci-dessous restent ouvertes.

Ancrage : chapitre 4, section 4.5 (définition des isomères, encadré « Attention » : CH₃–CH₂–OH et HO–CH₂–CH₃ sont la même molécule ; activité « Une formule, deux substances » et son bonus C₃H₈O). La 4ᵉ paire accompagne l'enquête antidopage (2/3), question 2.

## Déroulé
Quatre paires, chacune en deux étapes : **prédiction** sur les formules planes (molécules figées, noms cachés : « molécule A », « molécule B »), puis **observation** : la formule plane se relève en modèle 3D ; on fait tourner chaque molécule (glisser sur l'une, puis sur l'autre) ; **Superposer** (touche S) pose B sur A. Les noms et la conclusion n'apparaissent qu'une fois la superposition terminée.
1. et 2. CH₃–CH₂–OH et HO–CH₂–CH₃ (la même molécule, écrite dans l'autre sens) : **même molécule**.
3. et 4. Éthanol et méthoxyméthane (C₂H₆O) : **isomères**. Températures d'ébullition et renvoi « Pourquoi ? Réponse au chapitre 8 » (fiche I-B).
5. et 6. Propan-1-ol et propan-2-ol (C₃H₈O) : **isomères**. Températures d'ébullition.
7. et 8. Testostérone et épitestostérone (C₁₉H₂₈O₂), dessinées par la **même** formule topologique : **isomères**, presque identiques ; « Une petite différence de structure peut changer beaucoup les propriétés : la testostérone développe entre autres les muscles, l'épitestostérone n'a pas cet effet. »
9. Mise en commun : « Deux molécules ont la même formule brute. Comment savoir si c'est la même molécule, ou deux isomères ? Justifiez avec un des exemples. »

## Ce que montre « Superposer »
- B glisse et tourne (1,8 s) jusqu'à la position calculée, puis n'est plus dessinée qu'en **contours en tirets**, de la couleur de ses atomes (gris pour H) ; A garde ses boules et bâtons. Pendant la superposition, la vue grandit pour que la molécule superposée occupe la place libérée.
- Lecture : une boule entourée d'un contour de sa couleur = atome de B qui coïncide avec un atome du même élément de A. Un contour vide, ou autour d'une boule d'une autre couleur = atome de B qui ne coïncide pas.
- **Plus de score sous la molécule** (décision de Roger du 24.12.2026) : la ligne « atomes superposés : n sur total » est supprimée. Deux molécules sont identiques ou ne le sont pas ; un score laissait croire à une ressemblance mesurée en pourcentage. Le décompte reste calculé dans les contrôles automatiques (tableau ci-dessous).
- Une fois superposées, on fait tourner l'ensemble. « Superposer » une deuxième fois sépare les molécules ; B garde l'orientation qu'elle avait sur A, pour comparer atome par atome.
- Pendant les questions, « Formule plane » et « Superposer » sont cachés. En observation, l'un éteint l'autre.

## Molécules et valeurs
| Molécule | Notation SMILES | Formule, M | Stéréo |
|---|---|---|---|
| éthanol | `CCO` | C₂H₆O, 46,07 g/mol | — |
| méthoxyméthane | `COC` | C₂H₆O, 46,07 g/mol | — |
| propan-1-ol | `CCCO` | C₃H₈O, 60,09 g/mol | — |
| propan-2-ol | `CC(C)O` | C₃H₈O, 60,09 g/mol | — |
| testostérone | `C[C@]12CC[C@H]3[C@H]([C@@H]1CC[C@@H]2O)CCC4=CC(=O)CC[C@]34C` | C₁₉H₂₈O₂, 288,4 g/mol | (8R, 9S, 10R, 13S, 14S, 17S) : OH en 17β |
| épitestostérone | la même, avec `[C@H]2O` au lieu de `[C@@H]2O` | C₁₉H₂₈O₂, 288,4 g/mol | (8R, 9S, 10R, 13S, 14S, 17R) : OH en 17α |

(M = masse molaire, calculée avec les masses atomiques du polycopié ; R, S = descripteurs de configuration de chaque carbone asymétrique, numérotation des stéroïdes ; 17β, 17α = groupe OH du carbone 17, du même côté que les deux méthyles (β) ou du côté opposé (α).)

- Coordonnées **calculées** par RDKit 2026.09.2, comme pour la scène « Même composition » : géométrie 3D par ETKDG puis champ de force MMFF94 (graine fixe), formule plane par CoordGen. Pour les deux hormones, la formule plane est calculée **sans les H**, puis les H sont placés autour de leur atome : avec les H, CoordGen dessinait le méthyle du C13 deux fois trop long.
- **Stéréo** : descripteurs calculés par RDKit à partir de la notation, identiques à ceux des noms systématiques. Contrôle sur le modèle 3D, par rapport au plan moyen des 17 C des cycles (sens positif : côté des méthyles) : testostérone, liaison C17→O +51 pm, C17→H −107 pm ; épitestostérone, C17→O −138 pm, C17→H +48 pm. Le OH de la testostérone est donc presque dans le plan des cycles, légèrement du côté des méthyles ; celui de l'épitestostérone pointe nettement de l'autre côté.
- Longueurs de liaison obtenues : C–H 108 à 110 pm ; C–C 148 à 158 pm ; C=C 134,5 pm ; C=O 122,8 pm ; C–O 141 à 142 pm (alcools et éther) ; O–H 97 pm.
- Rayons des boules : C 170 pm, H 120 pm, O 152 pm (Van der Waals). **De mémoire, à contrôler (CRM).** Boules réduites (facteur 0,28).
- Températures d'ébullition : éthanol 78 °C et méthoxyméthane −24 °C (tableau de l'activité, polycopié) ; propan-1-ol 97 °C (INRS, fiche toxicologique n° 211) ; propan-2-ol 82 °C (Encyclopaedia Britannica, articles « 1-propanol » et « isopropyl alcohol »).

## Superposition : méthode (choix de l'exécutant)
Calcul hors ligne : `outils/superpositions.py` → `scenes/isomeres/superpositions.json`.
1. **Correspondance des atomes autres que H** : même enchaînement (paires 1 et 4) → atome par atome. Sinon, le plus grand morceau d'enchaînement commun, sans regarder les éléments ; à égalité, celui qui fait correspondre le plus de C, puis le plus d'atomes du même élément. C'est le squelette qu'un élève essaierait de faire coïncider avec ses modèles.
2. **Rotation et translation** (méthode de Kabsch), **jamais de miroir** (déterminant +1). Les atomes restés à plus de 40 pm de leur partenaire sont écartés un par un, puis on recommence : le squelette commun coïncide, la différence ressort.
3. Un atome de B **coïncide** s'il est à moins de 40 pm d'un atome du même élément de A (un partenaire au plus par atome).

| Paire | Coïncident | Atomes de B qui ne coïncident pas |
|---|---|---|
| CH₃–CH₂–OH / HO–CH₂–CH₃ | 9 sur 9 | aucun (écart 0 pm : c'est le même calcul) |
| éthanol / méthoxyméthane | 5 sur 9 | O (sur le C du milieu de A, à 5 pm) ; C d'un bout (sur le O de A, à 1 pm) ; 2 H de ce C (là où A n'a rien) |
| propan-1-ol / propan-2-ol | 9 sur 12 | O (sur un H du C du milieu de A, à 33 pm) ; un H d'un groupe CH₃ (sur le O de A, à 33 pm) ; le H du groupe OH |
| testostérone / épitestostérone | 46 sur 49 | O du C17 (sur le H du C17 de A, à 31 pm) ; H du C17 (sur le O de A, à 31 pm) ; H du groupe OH |

**Écart à la fiche** : la fiche demandait « le squelette des liaisons mis en évidence ». Choix : A garde ses bâtons, B n'a que des contours. Un essai de liaisons de B en pointillés a été abandonné : cachées par les boules et les contours, elles n'apparaissaient presque jamais.

Source pour l'effet de l'épitestostérone : elle a longtemps été décrite comme un épimère inactif de la testostérone ; on lui connaît aujourd'hui un faible effet antagoniste du récepteur des androgènes, et aucun effet sur la performance n'a été montré (Wikipedia, « Epitestosterone » ; fiche Sigma-Aldrich E5878).

## Questions pour Roger
1. **Paire des hormones ajoutée** (la fiche prévoyait trois paires). Elle montre que la formule plane ne suffit pas toujours (question 2 de l'enquête antidopage 2/3). Le mot « stéréo-isomère » n'est pas employé : la conclusion dit seulement « isomères ». Garder ?
2. **Noms cachés** pendant la prédiction et jusqu'à la fin de la superposition (« molécule A », « molécule B »). D'accord ?
3. **Formule topologique** pour les hormones (comme les cases du polycopié). Les élèves la lisent-ils déjà à ce moment du chapitre ?
4. **Formulations** : question 4 (« Dessinées à plat, elles ont exactement la même formule ») et conclusion 4 (« le groupe OH ne part pas du même côté des cycles : du côté des deux CH₃ dans la testostérone, de l'autre côté dans l'épitestostérone »). Le polycopié dit « en avant ou en arrière du plan » : faut-il reprendre ces mots ? Attention : dans le modèle 3D, le OH de la testostérone est presque dans le plan des cycles (voir « Stéréo » plus haut).
5. **Contours en tirets** : lisibles au beamer ? Taille actuelle : 1,6 fois la boule (57 pm au moins pour un H).

## Simplifications et choix de l'exécutant
1. **Une seule conformation** par molécule (celle du calcul). Dit dans le bandeau, avec la raison pour laquelle cela ne change pas le résultat.
2. **Formules planes** : CH₃–CH₂–OH développée, puis la même retournée de gauche à droite pour HO–CH₂–CH₃ (paire 1) ; dessins calculés pour les autres, le O à droite ou en haut ; les deux hormones ont exactement le même dessin.
3. **Orientation de départ** du modèle 3D : celle qui ressemble le plus à la formule plane (rotation seulement), pour que le relevé de la formule en 3D se suive.
4. **Disposition** : côte à côte sur un ordinateur, l'une au-dessus de l'autre sur un téléphone. Pendant les questions, chaque formule plane occupe toute la place disponible.
5. **Les H** apparaissent un par un quand on rallume « Afficher les H » (en 3,5 s au plus pour les 28 H d'une hormone).
6. Couleurs : C gris foncé, H blanc, O rouge, comme dans les autres scènes de molécules.
