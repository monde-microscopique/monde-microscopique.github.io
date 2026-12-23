# À contrôler par Roger : scène du métal (fiche L-E)

Scène en **brouillon** (`brouillon` dans `scenes/catalogue.json`) : elle n'apparaît pas sur la page d'accueil publique. Relecture : `https://monde-microscopique.github.io/?brouillon#metal`. L'adresse `#metal` est celle du code QR du chapitre 5 (section 5.6) : elle ne doit pas changer.

## Déroulé
1. **Prédiction** : un fil de cuivre. Que verrait-on en zoomant sans limite ? Le cuivre est-il fait de molécules ?
2. **Du fil aux atomes** : zoom continu de 10 cm à 3 nm (environ 30 s avec « Lecture ») : le fil ; sa surface polie puis attaquée à l'acide (grains) ; l'intérieur d'un grain (terrasses séparées par des marches de la hauteur d'un atome) ; les couches d'atomes.
3. **Les électrons mobiles** : le bloc vu de biais, les cations Cu⁺ dans le nuage d'électrons. Interrupteurs « Électrons mobiles » (touche N) et « Courant » (touche B : bornes − et +, les électrons dérivent vers la borne +).
4. **Prédiction** : on décale d'un cran la moitié du haut d'un morceau de cuivre et d'un morceau de sel, côte à côte.
5. **Une couche glisse** (8,5 s) : glissement ; dans le sel, des ions de même charge face à face et flèches de répulsion ; le sel se fend, le cuivre tient.
6. **Mise en commun** : déformation et cassure, conduction, molécules.

## Choix de l'exécutant à valider
- **Étiquette Cu⁺** : chaque atome de cuivre libère un électron (mesuré : environ un électron mobile par atome). Autre possibilité : étiquette « cation » ou « Cu » sans charge. Le nuage compte une tache par atome.
- **Taille des boules de cuivre** : rayon métallique (128 pm), c'est-à-dire la taille de l'atome dans le métal ; le cation seul est plus petit. Dit dans le bandeau.
- **Temps 2 en tailles réelles et avec étiquettes** au départ : les couches serrées qui glissent et les charges des ions du sel se lisent mieux. Le nuage y passe devant le cuivre comme un voile léger. Au temps 1, ces deux interrupteurs restent éteints ; chaque temps garde ses propres réglages.
- **Terrasses** (de 8 µm à 30 nm de champ) : ajout par rapport à la fiche, avec un instrument nouveau, « vu au microscope à effet tunnel ».
- **Écart à la fiche L-E** : la partie « Qui conduit ? » (quatre cas avec ampoule : cuivre, sel solide, sel fondu à 801 °C, eau salée) est réduite à l'interrupteur « Courant » du cuivre. Le sel fondu et l'eau salée conduisent par des ions mobiles, ce qui relève du chapitre 8. Dis-moi si tu veux les quatre cas ici.
- **Le marteau n'est pas animé** : ta démonstration le montre ; l'encart du temps 2 rappelle le résultat (cuivre aplati, sel éclaté).

## Valeurs utilisées
| Grandeur | Valeur | Source |
|---|---|---|
| Arête de la maille du cuivre (cubique à faces centrées) | 361,5 pm | tables de constantes (cuivre à 20 °C) |
| Distance entre deux atomes voisins | 255,6 pm (arête / √2) ; rayon métallique 128 pm | calcul |
| Distance entre deux couches serrées, hauteur d'une marche | 208,7 pm (arête / √3) | calcul |
| Électrons mobiles | environ 1 par atome (8,5 × 10²⁸ par m³) | C. Kittel, *Physique de l'état solide*, tableau des électrons libres des métaux |
| Vitesse des électrons | environ 1,6 × 10⁶ m/s d'agitation ; dérive inférieure à 1 mm/s dans un fil électrique ordinaire | Kittel ; calcul v = I / (n · e · S), par exemple 10 A dans 1,5 mm² : 0,5 mm/s |
| Chlorure de sodium | arête 564 pm ; Na⁺ 102 pm, Cl⁻ 181 pm | mêmes valeurs que la scène NaCl |
| Taille des grains | 45 µm (dessin) ; cuivre recuit : 10 à 50 µm | ordre de grandeur |
| Agitation des atomes | 10 pm (dessin) ; environ 8 pm à 20 °C | ordre de grandeur |

Symboles : I, intensité du courant ; n, nombre d'électrons mobiles par m³ ; e, charge d'un électron (1,6 × 10⁻¹⁹ C) ; S, section du fil.

## Ce que montre le glissement
- **Cuivre** : les couches serrées sont horizontales ; la moitié du haut glisse d'une distance entre voisins (255,6 pm), dans la direction où les atomes se touchent. Chaque atome retrouve une place identique : même nombre de voisins, mêmes distances. Seuls les bords du morceau gardent une marche.
- **Sel** : la moitié du haut glisse d'une distance entre ions voisins (282 pm). Chaque ion se retrouve au-dessus d'un ion de même charge : ils se repoussent, la moitié du haut se soulève en basculant.

## Contrôles automatiques
- Dans le bloc, chaque atome intérieur a 12 voisins à 255,6 pm (empilement compact).
- Glisser d'un cran remet chaque atome du cuivre sur une place du réseau ; dans le sel, le même décalage met face à face des ions de même charge (de charges opposées avant).
- Le nuage reste dans sa boîte ; une tache par atome.
- Les deux cristaux du temps 2 restent dans la vue, hors des réserves (question, message, encart, règle), sur plusieurs tailles d'écran.
