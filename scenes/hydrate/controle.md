# À contrôler par Roger : scène hydrate (fiche F-E)

Scène **validée par Roger le 11.12.2026** (`validee` dans `scenes/catalogue.json`) : elle figure sur la page d'accueil publique. Toute modification ultérieure passe par Roger.

## Décisions de Roger appliquées (18.11.2026)
- Motif **option a** : chaque ion Cu²⁺ est entouré de 4 molécules d'eau (oxygène tourné vers l'ion) et de 2 atomes O de deux ions sulfate ; la 5ᵉ molécule d'eau n'est pas liée au cuivre.
- Chauffage **par paliers réels**, avec explication : 5 → 3 → 1 → 0 molécule d'eau par unité CuSO₄ (CuSO₄·5H₂O → CuSO₄·3H₂O → CuSO₄·H₂O → CuSO₄).
- Cuivre en **orange cuivré vif** (#E8731A ; avant le 08.12.2026 : #B8692E, trop terne selon Roger).

## Décisions de Roger appliquées (20.11.2026)
- **Cu²⁺ agrandi seul** : avec les boules réduites, il est dessiné 2,5 fois plus gros (rayon affiché 73 × 2,5 × 0,28 = 51 pm), annoncé « pas à l'échelle » dans le bandeau ; avec « tailles réelles », il reprend son vrai rayon (73 pm).
- **Étiquettes** : l'identité de chaque atome, dans l'atome : Cu²⁺, S, O, H (plus de « H₂O » ni de « SO₄²⁻ »).
- **Rotation pendant le zoom** : permise dès que les cristaux dessinés ont disparu (au-dessous de 5 nm) ; si l'on dézoome au-delà, la vue revient doucement à l'orientation de départ. Même règle dans la scène NaCl (au-dessous de 4 nm).

## Décisions de Roger appliquées (07.12.2026)
- **Structures réelles** : le motif est un bloc de 6 unités CuSO₄·5H₂O découpé dans le cristal mesuré ; l'état anhydre est un morceau de 6 unités du cristal de CuSO₄ mesuré.
- **Réorganisation du solide en une étape, après 250 °C** (étape 8, « Le solide se réorganise ») : les ions Cu²⁺ et SO₄²⁻ passent de leurs places dans l'hydrate à leurs places dans l'anhydre. À l'ajout d'eau, ils reprennent leurs places de l'hydrate pendant que les premières molécules d'eau reviennent. Le message dit qu'en réalité le réarrangement se fait à chaque palier.

## Demandes de Roger appliquées (08.12.2026)
- **5ᵉ molécule d'eau repérable** : à l'étape 3, halo vert autour des 6 molécules d'eau non liées au cuivre, et message standard qui l'explique ; interrupteur « Eau non liée au cuivre » (touche L) qui fait pâlir les 24 molécules liées au cuivre, à toutes les étapes.
- **Cuivre plus brillant** : #E8731A.

## Ce que montrent les structures mesurées
| | CuSO₄·5H₂O | CuSO₄·3H₂O | CuSO₄·H₂O | CuSO₄ |
|---|---|---|---|---|
| Atomes O autour d'un Cu²⁺ | 4 de H₂O + 2 de sulfate | 3 de H₂O + 3 de sulfate | deux sortes de Cu²⁺, eau et sulfate mêlés | 6 de sulfate |
| Volume d'une unité CuSO₄ | 0,179 à 0,183 nm³ | 0,132 nm³ | 0,087 nm³ | 0,068 nm³ |

Sources : Ibrahim et Boeré 2022 (voir plus bas) ; volumes calculés à partir des mailles publiées (volume de la maille divisé par le nombre d'unités qu'elle contient). Le solide perd donc environ 60 % de son volume par unité CuSO₄ entre le pentahydrate et l'anhydre.

**Correction d'une erreur de l'exécutant** : le motif dessiné jusqu'au 07.12.2026 occupait 0,60 nm³ par unité, plus de 3 fois trop. Il est remplacé par la structure mesurée.

## Vérification demandée : quels hydrates sont stables ?
Pas seulement le pentahydrate. Il existe **quatre formes cristallines stables** : CuSO₄ anhydre (incolore, blanc en poudre), CuSO₄·H₂O (bleu pâle), CuSO₄·3H₂O (bleu ciel) et CuSO₄·5H₂O (bleu vif). Un heptahydrate existe aussi comme minéral rare (boothite) ; il n'apparaît pas au chauffage.
Source : M. A. Ibrahim et R. T. Boeré, *New J. Chem.* 2022, 46, 5479, « The copper sulfate hydration cycle » (DOI 10.1039/D2NJ00169A).

## Valeurs utilisées
| Grandeur | Valeur | Source |
|---|---|---|
| Positions dans CuSO₄·5H₂O | structure mesurée par diffraction des neutrons : Cu–O(eau) 194 à 198 pm, Cu–O(sulfate) environ 240 pm, S–O 148 pm | G. E. Bacon et D. H. Titterton, *Z. Kristallogr.* 141 (1975) 330 ; fichier de l'American Mineralogist Crystal Structure Database, code 0010779 |
| Positions dans CuSO₄ anhydre | structure mesurée : Cu–O 192, 204 et 237 pm (6 O de sulfate) | M. Wildner et G. Giester, *Mineralogy and Petrology* 39 (1988) ; mêmes valeurs à 1 pm près que la diffraction des neutrons de *Chem. Commun.* 2009 |
| O–H, angle H–O–H | 96 pm, 104,5° (O et direction des H mesurées, géométrie idéale) | comme la scène NaCl |
| Paliers | vers 80 °C (→ trihydrate), vers 120 °C (→ monohydrate), au-delà de 240 °C (→ anhydre) | Ibrahim et Boeré 2022 ; d'autres sources donnent 63, 109 et 200 °C : cela dépend de la vitesse de chauffage. La scène affiche « ≈ 80 °C », « ≈ 120 °C », « ≈ 250 °C ». |
| Couleurs du solide | bleu vif, bleu ciel, bleu pâle, blanc | idem |
| Rayon de Cu²⁺ | 73 pm (ionique, coordinence 6) ; affiché 2,5 fois plus gros avec les boules réduites | rayon : **de mémoire, à contrôler (CRM)** ; agrandissement : décision de Roger du 20.11.2026 |
| Rayons de S, O, H | 180, 152, 120 pm (Van der Waals) | **de mémoire, à contrôler (CRM)** |
| Réduction des boules | 0,28 (convention du dossier §3) ; interrupteur « tailles réelles » | décision du 15.11.2026 |
| Vibration | 10 pm à 20 °C ; proportionnelle à la température absolue : 12 pm à 80 °C, 13 pm à 120 °C, 18 pm à 250 °C. **Exagérée** : en réalité, l'amplitude croît comme la racine de la température absolue (13 pm à 250 °C), ce qui ne se voit pas à l'écran | demande de Roger du 08.12.2026 ; annoncée dans le bandeau |

## Simplifications et choix de l'exécutant
1. **Bloc de 6 unités découpé dans le cristal réel** (calcul hors ligne, `outils/hydrate_structures.py`, à partir de `scenes/hydrate/structures-sources.json`) : 3 mailles le long de l'axe c, molécules entières ; le bloc se répète par les vecteurs du réseau pendant le zoom. Une copie publiée de cette structure (AFLOW Prototype Encyclopedia) contient une faute de frappe (x(O3) = 0,8061 au lieu de 0,8601) : elle a été repérée parce qu'une liaison S–O mesurait 174 pm ; la valeur de l'AMCSD est utilisée.
2. **Quelles molécules partent à chaque palier** : on ne sait pas le montrer (la littérature en discute). Choix : au 1ᵉʳ palier, la 5ᵉ molécule et une molécule liée au cuivre ; au 2ᵉ, deux autres liées ; au 3ᵉ, la dernière. Pendant les paliers, les ions restent à leurs places de l'hydrate ; ils ne bougent qu'à l'étape de réorganisation.
3 bis. **Réorganisation** : morceau de l'anhydre = deux colonnes de 3 ions Cu²⁺ (Cu–Cu 335 pm) et les 6 ions sulfate qui leur donnent le plus de liaisons Cu–O. Appariement des ions entre les deux états : celui qui rend le déplacement total le plus petit. Chemin : inventé (courbes calculées pour qu'aucun ion n'en traverse un autre ; chaque ion sulfate glisse et tourne d'un bloc). Le vrai chemin passe par le trihydrate et le monohydrate. **Effet de bord** : dans ce petit morceau, chaque Cu²⁺ n'a que 2 à 4 atomes O voisins (16 liaisons Cu–O au lieu de 36) ; au cœur du cristal, il en a 6. Le message avancé le dit.
3 ter. **Ajout d'eau** (remarque de Roger du 08.12.2026 : l'eau d'abord, l'écartement des ions ensuite) : les 30 molécules arrivent et se posent contre le solide compact (places d'attente, à 300 pm au-delà du solide) ; puis elles entrent pendant que les ions s'écartent (4 s), le long de courbes calculées pour qu'aucune ne traverse un ion ni une autre molécule (O–ion ≥ 194 pm, O–O ≥ 250 pm). Dans la réalité, l'eau entre par la surface et l'hydrate se forme par petites zones qui grandissent.
3. **Pas de trait** entre Cu²⁺ et ses voisins (liaison dative : chapitre 5). Bâtons pour les liaisons covalentes S–O et O–H. Les 4 liaisons S–O sont dessinées identiques (pas de doubles liaisons dans le modèle 3D).
4. **Étiquettes** et **taille de Cu²⁺** : tranchées le 20.11.2026 (voir plus haut).
6. **Zoom** : cristaux dessinés schématiquement (prismes inclinés), marches de croissance de plus en plus fines sur les faces (ordres de grandeur, de mémoire) ; de 40 à 4 nm, le motif apparaît, répété autour du motif étudié, puis le reste s'efface.
7. **Vapeur** : une molécule qui part sort de la zone dessinée en 3 s environ, en tournant sur elle-même, puis n'est plus dessinée (compteur « H₂O sortie du solide »). Sa direction de sortie est choisie pour ne traverser aucun autre atome.
8. **Ajout d'eau** : de nouvelles molécules reprennent les places vides ; le tube « chauffe » (mot affiché, sans température).
9. **Question 2 ajoutée** (« Part-elle d'un seul coup, ou par étapes ? »), pour la décision « ce n'est pas tout ou rien ». La fiche n'avait qu'une question.

## Points à regarder en priorité
0. **Étape 8, « Le solide se réorganise »** : lire avec « Lecture » ; le message (standard et avancé) est-il juste et au bon niveau ? Le motif réel (étape 3) est plus touffu que l'ancien motif dessiné : reste-t-il lisible ?
1. Le motif est-il lisible (étape 3, avec « Étiquettes » et « Compteurs ») ? Faire tourner (glisser).
2. Les messages des paliers (standard et avancé) : justes, au bon niveau ?
3. Le Cu²⁺ agrandi : assez visible, sans tromper ?
4. Sur téléphone, le motif est petit au départ : pincer pour zoomer.
