// Motif de CuSO₄·5H₂O (fiche F-E). Depuis le 07.12.2026 (décision de Roger : « structures réelles »),
// c'est un bloc de 6 unités découpé dans le cristal mesuré (diffraction des neutrons, Bacon et Titterton 1975),
// calculé hors ligne par outils/hydrate_structures.py (fichier scenes/hydrate/structures.json).
// Ce qui est mesuré : chaque ion Cu²⁺ entouré de 4 molécules d'eau (Cu–O 194 à 198 pm) et de 2 atomes O
// d'ions sulfate (environ 240 pm) ; la 5e molécule d'eau n'est liée qu'aux ions sulfate et aux autres H₂O.
// Unités : picomètres. Repère : x le long des colonnes d'ions Cu²⁺, y vers le haut.

export const SITES = ['y+', 'y-', 'z+', 'z-', 'libre'];

export function lireMotif(structures) {
  const m = structures.motif;
  const atomes = m.atomes.map((x) => ({ ...x, pos: x.pos.slice() }));
  const eaux = m.eaux.map((e) => ({ unite: e.unite, site: e.site, O: e.O, H: e.H.slice(), pos: atomes[e.O].pos, b: e.b.slice(), p: e.p.slice() }));
  return { atomes, liaisons: m.liaisons.map((l) => l.slice()), eaux, unites: m.unites.map((u) => ({ ...u })), translations: m.translations };
}

// Bilan du motif : nombres d'ions et charge totale (contrôles).
export function bilanMotif(motif, especes) {
  const compte = {};
  let charge = 0;
  for (const x of motif.atomes) {
    if (x.role === 'Cu') { compte['Cu2+'] = (compte['Cu2+'] || 0) + 1; charge += especes['Cu2+'].charge; }
    if (x.role === 'S') { compte['SO4'] = (compte['SO4'] || 0) + 1; charge -= 2; }
  }
  compte.H2O = motif.eaux.length;
  return { compte, charge };
}
