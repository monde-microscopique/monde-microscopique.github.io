// Géométrie de la scène du métal (sans DOM : utilisée aussi par les contrôles automatiques). Unités : pm.
//  - Cuivre : réseau cubique à faces centrées, vu comme un empilement de couches compactes (plans (111))
//    dans l'ordre A, B, C ; les couches sont horizontales (axe z), la couche du dessus est en z = 0.
//  - Électrons mobiles : taches qui dérivent dans une boîte, en reparaissant de l'autre côté quand elles
//    en sortent (une par atome : chaque atome de cuivre libère un électron).
//  - Tranches pour le glissement : une de cuivre, une de chlorure de sodium ; le plan de glissement est z = 0.

import { aleatoire, espece } from '../nacl/reseau.js';

export const RACINE3 = Math.sqrt(3);

// b : distance entre voisins dans une couche compacte ; d : distance entre deux couches compactes.
export function parametresCuivre(arete) {
  return { b: arete / Math.SQRT2, d: arete / RACINE3 };
}

// Position dans le plan d'un nœud (i, j) de la couche k (ordre A, B, C), avant tout décalage.
function nœud(b, i, j, k) {
  const ox = (k % 3) * b / 2, oy = (k % 3) * b / (2 * RACINE3);
  return [i * b + j * b / 2 + ox, j * b * RACINE3 / 2 + oy];
}

// Atomes dont la position dans le plan tombe dans le rectangle [x0, x1] × [y0, y1] (et hors du rectangle
// « trou » s'il est donné). couches : nombre de couches ; z de la couche k = zBas + k·d ; kMin : première
// couche gardée.
function couchesDansRectangle(arete, x0, x1, y0, y1, couches, zBas, trou = null, kMin = 0) {
  const { b, d } = parametresCuivre(arete);
  const atomes = [];
  const jMin = Math.floor(y0 / (b * RACINE3 / 2)) - 2, jMax = Math.ceil(y1 / (b * RACINE3 / 2)) + 2;
  for (let k = 0; k < couches; k++) {
    if (k < kMin) continue;
    for (let j = jMin; j <= jMax; j++) {
      const iMin = Math.floor((x0 - j * b / 2) / b) - 2, iMax = Math.ceil((x1 - j * b / 2) / b) + 2;
      for (let i = iMin; i <= iMax; i++) {
        const [x, y] = nœud(b, i, j, k);
        if (x < x0 - 1e-6 || x > x1 + 1e-6 || y < y0 - 1e-6 || y > y1 + 1e-6) continue;
        if (trou && x > trou[0] - 1e-6 && x < trou[1] + 1e-6 && y > trou[2] - 1e-6 && y < trou[3] + 1e-6) continue;
        atomes.push({ pos: [x, y, zBas + k * d], couche: k, i, j });
      }
    }
  }
  return atomes;
}

// Bloc de cuivre centré en x et y, la couche du dessus en z = 0.
export function blocCuivre(arete, X, Y, couches) {
  const { d } = parametresCuivre(arete);
  return couchesDansRectangle(arete, -X / 2, X / 2, -Y / 2, Y / 2, couches, -(couches - 1) * d);
}

// Couches du dessus prolongées autour du bloc (pendant le zoom, elles montrent que le métal continue).
// Vu de dessus, trois couches (A, B, C) suffisent : les suivantes sont exactement cachées derrière elles.
// bord : 0 au centre, 1 à la limite du disque (pour estomper les atomes du bord).
export function surfaceCuivre(arete, rayon, X, Y, couches, couchesSurface = 3) {
  const { d } = parametresCuivre(arete);
  const trou = [-X / 2, X / 2, -Y / 2, Y / 2];
  return couchesDansRectangle(arete, -rayon, rayon, -rayon, rayon, couches, -(couches - 1) * d, trou, couches - couchesSurface)
    .filter((a) => Math.hypot(a.pos[0], a.pos[1]) <= rayon)
    .map((a) => ({ ...a, bord: Math.hypot(a.pos[0], a.pos[1]) / rayon }));
}

// Tranche de cuivre pour le glissement : couches compactes horizontales, centrée en x, y ≥ 0 (profondeur),
// plan de glissement en z = 0 (moitié du haut : couches ≥ couches/2).
export function trancheCuivre(arete, X, Y, couches) {
  const { d } = parametresCuivre(arete);
  return couchesDansRectangle(arete, -X / 2, X / 2, 0, Y, couches, -(couches - 1) * d / 2)
    .map((a) => ({ ...a, haut: a.couche >= couches / 2 }));
}

// Tranche de chlorure de sodium (ni × nj × nk ions, arête de maille en pm) : x centré, y ≥ 0 (profondeur),
// plan de glissement en z = 0 entre les deux moitiés.
export function trancheSel(arete, ni, nj, nk) {
  const s = arete / 2;
  const ions = [];
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) for (let k = 0; k < nk; k++) {
    ions.push({ i, j, k, espece: espece(i, j, k, 'Cl-'), pos: [(i - (ni - 1) / 2) * s, j * s, (k - (nk - 1) / 2) * s], haut: k >= nk / 2 });
  }
  return ions;
}

// Électrons mobiles : n taches dans la boîte [min, max] (pm), vitesses et phases tirées une fois.
// options.rebond : pour chaque axe, la tache rebondit sur les faces (sinon elle reparaît de l'autre côté) ;
// options.fondre : faces près desquelles la tache s'estompe ({ x, y, zBas, zHaut }), pour qu'aucune
// n'apparaisse ou ne disparaisse d'un coup.
export function creerNuage(n, min, max, graine, vitesse = [80, 220], options = {}) {
  const alea = aleatoire(graine);
  const taches = [];
  for (let k = 0; k < n; k++) {
    const pos = [0, 1, 2].map((q) => min[q] + alea() * (max[q] - min[q]));
    // Direction au hasard (uniforme sur la sphère), vitesse entre les deux bornes (pm/s).
    const u = 2 * alea() - 1, phi = 2 * Math.PI * alea(), s = Math.sqrt(1 - u * u);
    const v = vitesse[0] + alea() * (vitesse[1] - vitesse[0]);
    taches.push({
      depart: pos,
      vitesse: [s * Math.cos(phi) * v, s * Math.sin(phi) * v, u * v],
      phase: [alea() * 6.283, alea() * 6.283, alea() * 6.283],
    });
  }
  return { taches, min: min.slice(), max: max.slice(), rebond: options.rebond || [false, false, false], fondre: options.fondre || {} };
}

const ramener = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));
const rebondir = (v, a, b) => {
  const L = b - a, u = ((((v - a) % (2 * L)) + 2 * L) % (2 * L));
  return a + (u <= L ? u : 2 * L - u);
};

// Positions des taches au temps t (s). derive : déplacement commun (pm) dû au courant ; decalage : translation
// de la boîte entière (pm), pour une moitié de tranche qui glisse. Écrit dans sortie (Float32Array) si fourni.
export function positionsNuage(nuage, t, derive = [0, 0, 0], decalage = [0, 0, 0], sortie = null, debut = 0) {
  const { taches, min, max, rebond } = nuage;
  const out = sortie || new Float32Array((debut + taches.length) * 3);
  const A = 45; // pm : petit mouvement sur place, en plus du trajet
  for (let k = 0; k < taches.length; k++) {
    const c = taches[k];
    for (let q = 0; q < 3; q++) {
      const brut = c.depart[q] + c.vitesse[q] * t + derive[q] + A * Math.sin(t * (0.9 + 0.3 * q) + c.phase[q]);
      out[(debut + k) * 3 + q] = (rebond[q] ? rebondir : ramener)(brut, min[q], max[q]) + decalage[q];
    }
  }
  return out;
}

// Estompage de chaque tache près des faces choisies (0 : pleine, 1 : effacée), écrit dans sortie[debut + k][0].
// marge : distance (pm) sur laquelle la tache s'estompe ; decalage : translation de la boîte (pm).
export function attenuationsNuage(nuage, positions, marge, sortie, debut = 0, decalage = [0, 0, 0]) {
  const { taches, min, max, fondre } = nuage;
  const lisse01 = (x) => { const t = Math.min(1, Math.max(0, x / marge)); return t * t * (3 - 2 * t); };
  for (let k = 0; k < taches.length; k++) {
    const o = (debut + k) * 3;
    const x = positions[o] - decalage[0], y = positions[o + 1] - decalage[1], z = positions[o + 2] - decalage[2];
    let f = 1;
    if (fondre.x) f *= lisse01(x - min[0]) * lisse01(max[0] - x);
    if (fondre.y) f *= lisse01(y - min[1]) * lisse01(max[1] - y);
    if (fondre.zBas) f *= lisse01(z - min[2]);
    if (fondre.zHaut) f *= lisse01(max[2] - z);
    sortie[debut + k][0] = 1 - f;
  }
  return sortie;
}

// Voisins à distance donnée (± tolérance) : liste d'indices pour chaque atome.
export function voisinsA(atomes, distance, tolerance = 2) {
  return atomes.map((a, i) => atomes.reduce((l, b, j) => {
    if (j !== i && Math.abs(Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) - distance) <= tolerance) l.push(j);
    return l;
  }, []));
}
