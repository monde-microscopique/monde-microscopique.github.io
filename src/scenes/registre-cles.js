// Liste des textes obligatoires de chaque scène, lue par la construction (sans DOM).
function clesReferencees(donnees) {
  const cles = new Set();
  const parcourir = (o) => {
    if (Array.isArray(o)) o.forEach(parcourir);
    else if (o && typeof o === 'object') {
      for (const [k, v] of Object.entries(o)) {
        if (['texte', 'titre', 'texte_avance', 'message', 'message_avance'].includes(k) && typeof v === 'string') cles.add(v);
        else parcourir(v);
      }
    }
  };
  parcourir(donnees);
  return [...cles];
}

export const SCENES = {
  nacl: {
    cles: (d) => [...new Set([
      'titre', 'sous-titre', 'coin-du-grain', 'aide-reseau', 'aide-maille', 'repere-noyau', 'simplifications',
      'simplifications-brouillon', 'message-ions-sans-agitation',
      ...clesReferencees(d.temps1 || {}),
      ...clesReferencees(d.temps2 || {}),
      'equation-dissolution',
    ])],
  },
  hydrate: {
    cles: (d) => [...new Set([
      'titre', 'sous-titre', 'simplifications', 'instrument-modele', 'formule-hydrate', 'equation-hydrate',
      'compteur-eau-solide', 'compteur-eau-dehors', 'compteur-par-unite',
      ...clesReferencees(d.etapes || []),
      ...clesReferencees(d.zoom || {}),
      ...(d.etapes || []).filter((e) => e.equation).map((e) => e.equation),
    ])],
  },
  composition: {
    cles: (d) => [...new Set([
      'titre', 'sous-titre', 'simplifications', 'instrument-modele', 'formule-empirique',
      ...(d.molecules || []).map((m) => `nom-${m}`),
      ...clesReferencees(d.etapes || []),
    ])],
  },
  metal: {
    cles: (d) => [...new Set([
      'titre', 'sous-titre', 'simplifications', 'instrument-modele',
      'message-electrons', 'message-courant', 'message-sans-electrons', 'aide-electrons', 'aide-courant',
      'legende-cuivre', 'legende-sel', 'resultat-cuivre', 'resultat-sel', 'sens-electrons',
      ...clesReferencees(d.etapes || []),
      ...clesReferencees(d.zoom || {}),
      ...clesReferencees(d.glissement || {}),
    ])],
  },
  flocon: {
    cles: (d) => [...new Set([
      'titre', 'sous-titre', 'simplifications', 'instrument-modele', 'message-sans-ponts', 'aide-voisins', 'aide-voisins-bord', 'aide-reseau', 'aide-comparaison',
      'legende-glace', 'legende-liquide', 'legende-nombre', 'encart-flocon', 'encart-glacon',
      ...clesReferencees(d.etapes || []),
      ...clesReferencees(d.zoom || {}),
    ])],
  },
  ionique: {
    cles: (d) => [...new Set([
      'titre', 'sous-titre', 'simplifications', 'instrument-modele',
      'message-cristal', 'message-voisins-na', 'message-voisins-cl', 'aide-voisins', 'compteur-cedes', 'compteur-captes',
      ...clesReferencees(d.etapes || []),
      ...clesReferencees(d.transferts || {}),
      ...clesReferencees(d.cristal || {}),
    ])],
  },
  isomeres: {
    cles: (d) => [...new Set([
      'titre', 'sous-titre', 'simplifications', 'instrument-modele', 'molecule-a', 'molecule-b',
      ...(d.molecules || []).map((m) => `nom-${m}`),
      ...clesReferencees(d.etapes || []),
      ...(d.etapes || []).flatMap((e) => [e.verdict, e.detail]).filter(Boolean),
    ])],
  },
};
