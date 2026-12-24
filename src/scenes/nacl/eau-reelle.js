// Eau à sa vraie densité (essai du 24.12.2026, visible seulement en mode brouillon).
// Module sans DOM. Unités : picomètres (pm).
//
// Ce que l'on calcule : une image de l'eau liquide autour de ce que montre la caméra, au moment où on la
// demande (début du temps 2, ou interrupteur « Toute l'eau »). La scène est arrêtée pendant ce temps : l'eau
// est calculée une fois pour la vue, puis seulement dessinée.
//
// Modèle :
//  - densité : densite_nm3 molécules par nm³ (eau liquide à 20 °C : 0,998 g/cm³, M = 18,02 g/mol, soit 33,4) ;
//  - aucune paire d'oxygènes plus proche que distance_min_O_pm : tirage au hasard avec rejet (addition
//    séquentielle aléatoire), jusqu'à la densité visée ;
//  - aucun oxygène plus près d'un ion que exclusion_O_pm (Na⁺ : premiers voisins O vers 240 pm ;
//    Cl⁻ : O vers 320 pm, l'hydrogène tourné vers l'ion) ;
//  - orientation : près d'un Na⁺, l'oxygène vers l'ion ; près d'un Cl⁻, un hydrogène vers l'ion ; ailleurs,
//    au hasard (les liaisons hydrogène entre molécules d'eau ne sont pas modélisées) ;
//  - région : un pavé tourné comme la caméra, qui couvre l'écran (plus une marge) et va de epaisseur_devant_pm
//    devant l'ion le plus en avant à profondeur_derriere_pm derrière lui. Plus loin, les molécules seraient
//    cachées par celles de devant : on ne les calcule pas. Si le nombre visé dépasse le maximum, le pavé est
//    aminci (jamais en dessous de epaisseur_min_pm) ;
//  - seules les molécules visibles sont gardées pour le dessin : celles qu'aucune molécule plus en avant ne
//    cache entièrement (test sur une grille de l'écran). L'image est la même ; le dessin coûte bien moins cher.

import { aleatoire } from './reseau.js';

const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit3 = (a) => { const l = Math.sqrt(dot3(a, a)); return l > 1e-12 ? mul3(a, 1 / l) : [1, 0, 0]; };

// Vecteur unitaire perpendiculaire à e, d'angle « angle » autour de e.
function perpendiculaire(e, angle) {
  const a = Math.abs(e[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = unit3(cross3(e, a));
  const v = cross3(e, u);
  return add3(mul3(u, Math.cos(angle)), mul3(v, Math.sin(angle)));
}

// Grille de hachage (cellules cubiques) pour trouver vite les voisins. Clé numérique (plus rapide qu'une chaîne) :
// valable tant que les indices de cellule restent entre -512 et 511, soit ±128 nm pour des cellules de 250 pm.
class Grille {
  constructor(cote) { this.cote = cote; this.cases = new Map(); }
  cle(i, j, k) { return ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512); }
  ajouter(p, valeur) {
    const c = this.cote;
    const k = this.cle(Math.floor(p[0] / c), Math.floor(p[1] / c), Math.floor(p[2] / c));
    let l = this.cases.get(k);
    if (!l) { l = []; this.cases.set(k, l); }
    l.push(valeur);
  }
  // Appelle f(valeur) pour chaque valeur des cellules voisines de p (rayon : r cellules).
  voisins(p, r, f) {
    const c = this.cote;
    const i0 = Math.floor(p[0] / c), j0 = Math.floor(p[1] / c), k0 = Math.floor(p[2] / c);
    for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) for (let k = k0 - r; k <= k0 + r; k++) {
      const l = this.cases.get(this.cle(i, j, k));
      if (l) for (const v of l) if (f(v) === false) return false;
    }
    return true;
  }
}

// vue : { base: { droite, haut, avant }, centre (pm), demiL, demiH (pm, moitiés de l'écran) }
// ions : [{ pos: [x, y, z] (pm), espece: 'Na+' | 'Cl-' }]
// p : paramètres temps2.eau_reelle ; eau : temps2.eau (OH_pm, angle_deg).
export function genererEauReelle(vue, ions, p, eau, graine = 724) {
  const { droite, haut, avant } = vue.base;
  const c = vue.centre;
  const marge = p.marge_pm;
  const U = vue.demiL + marge, V = vue.demiH + marge;
  const rho = p.densite_nm3 * 1e-9; // molécules par pm³
  const dmin = p.distance_min_O_pm, dmin2 = dmin * dmin;
  const exclMax = Math.max(...Object.values(p.exclusion_O_pm));

  // Ions en coordonnées de la caméra (u vers la droite, v vers le haut, w en profondeur, positif vers le fond).
  const ionsCam = ions.map((ion) => {
    const d = [ion.pos[0] - c[0], ion.pos[1] - c[1], ion.pos[2] - c[2]];
    return { q: [dot3(d, droite), dot3(d, haut), dot3(d, avant)], espece: ion.espece, r: p.exclusion_O_pm[ion.espece] };
  });
  const dansEcran = ionsCam.filter((i) => Math.abs(i.q[0]) <= U && Math.abs(i.q[1]) <= V);
  const zf = dansEcran.length ? Math.min(...dansEcran.map((i) => i.q[2])) : 0;

  // Épaisseur : réduite si le nombre visé dépasse le maximum.
  let devant = p.epaisseur_devant_pm, derriere = p.profondeur_derriere_pm;
  const volume = (dv, dr) => 4 * U * V * (dv + dr);
  const estime = rho * volume(devant, derriere);
  if (estime > p.maximum) {
    const s = Math.max(p.epaisseur_min_pm / (devant + derriere), p.maximum / estime);
    devant *= s; derriere *= s;
  }
  const w0 = zf - devant, w1 = zf + derriere;

  // Ions qui peuvent gêner (près du pavé).
  const gIons = new Grille(400);
  for (const i of ionsCam) {
    if (Math.abs(i.q[0]) <= U + 400 && Math.abs(i.q[1]) <= V + 400 && i.q[2] >= w0 - 400 && i.q[2] <= w1 + 400) gIons.ajouter(i.q, i);
  }
  const exclu = (q) => !gIons.voisins(q, 1, (i) => {
    const dx = q[0] - i.q[0], dy = q[1] - i.q[1], dz = q[2] - i.q[2];
    return dx * dx + dy * dy + dz * dz >= i.r * i.r;
  });

  const r = aleatoire(graine);
  const tirer = () => [(2 * r() - 1) * U, (2 * r() - 1) * V, w0 + r() * (w1 - w0)];

  // Volume occupé par les ions : estimé par tirage, pour viser la bonne densité dans l'eau seule.
  let horsIons = 0;
  const essais = 4000;
  for (let k = 0; k < essais; k++) if (!exclu(tirer())) horsIons++;
  const volumeEau = volume(w1 - zf, zf - w0) * (horsIons / essais);
  const cible = Math.min(p.maximum, Math.round(rho * volumeEau));

  // Tirage avec rejet.
  const gEau = new Grille(dmin);
  const O = [];
  let tentatives = 0;
  const maxTentatives = 60 * cible;
  while (O.length < cible && tentatives < maxTentatives) {
    tentatives++;
    const q = tirer();
    if (exclu(q)) continue;
    const libre = gEau.voisins(q, 1, (o) => {
      const dx = q[0] - o[0], dy = q[1] - o[1], dz = q[2] - o[2];
      return dx * dx + dy * dy + dz * dz >= dmin2;
    });
    if (!libre) continue;
    gEau.ajouter(q, q);
    O.push(q);
  }

  // Orientation de chaque molécule (coordonnées de la caméra).
  const theta = (eau.angle_deg * Math.PI) / 180;
  const dOH = eau.OH_pm;
  const nTotal = O.length;
  const Hc = new Array(nTotal);
  for (let k = 0; k < nTotal; k++) {
    const q = O[k];
    let proche = null, d2min = Infinity;
    gIons.voisins(q, 1, (i) => {
      const dx = q[0] - i.q[0], dy = q[1] - i.q[1], dz = q[2] - i.q[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < d2min) { d2min = d2; proche = i; }
    });
    let h1, h2;
    const limite = proche ? proche.r + 150 : 0;
    if (proche && d2min < limite * limite) {
      const e = unit3([q[0] - proche.q[0], q[1] - proche.q[1], q[2] - proche.q[2]]); // de l'ion vers O
      if (proche.espece === 'Na+') {
        // Oxygène vers Na⁺ : les deux H du côté opposé, symétriques autour de e.
        const pp = perpendiculaire(e, r() * 6.283);
        h1 = add3(mul3(e, Math.cos(theta / 2)), mul3(pp, Math.sin(theta / 2)));
        h2 = add3(mul3(e, Math.cos(theta / 2)), mul3(pp, -Math.sin(theta / 2)));
      } else {
        // Un hydrogène vers Cl⁻.
        h1 = mul3(e, -1);
        const pp = perpendiculaire(h1, r() * 6.283);
        h2 = add3(mul3(h1, Math.cos(theta)), mul3(pp, Math.sin(theta)));
      }
    } else {
      const b = unit3([r() - 0.5, r() - 0.5, r() - 0.5]);
      const pp = perpendiculaire(b, r() * 6.283);
      h1 = add3(mul3(b, Math.cos(theta / 2)), mul3(pp, Math.sin(theta / 2)));
      h2 = add3(mul3(b, Math.cos(theta / 2)), mul3(pp, -Math.sin(theta / 2)));
    }
    Hc[k] = [add3(q, mul3(h1, dOH)), add3(q, mul3(h2, dOH))];
  }

  // Molécules visibles : de l'avant vers le fond, on garde une molécule si l'un de ses atomes couvre encore
  // une case libre de l'écran, puis on remplit ses cases (rayon un peu réduit : une molécule à peine visible
  // derrière une autre est gardée, la vibration ne fait pas de trou).
  const garder = visibles(O, Hc, vue.demiL, vue.demiH, eau);
  const vers = (q) => add3(c, add3(add3(mul3(droite, q[0]), mul3(haut, q[1])), mul3(avant, q[2])));
  const n = garder.length;
  const tabO = new Float32Array(n * 3), tabH = new Float32Array(n * 6);
  garder.forEach((k, m) => {
    tabO.set(vers(O[k]), m * 3);
    tabH.set(vers(Hc[k][0]), m * 6);
    tabH.set(vers(Hc[k][1]), m * 6 + 3);
  });
  return {
    n, O: tabO, H: tabH, cible, tentatives, nTotal,
    densite_nm3: volumeEau > 0 ? (nTotal / volumeEau) * 1e9 : 0,
    epaisseur_pm: w1 - w0,
    region: { U, V, w0, w1, zf },
  };
}

// Indices des molécules visibles (au moins une case de l'écran où elles sont devant tout le reste).
function visibles(O, Hc, demiL, demiH, eau) {
  const pas = 20; // pm par case
  const nx = Math.ceil((2 * demiL) / pas), ny = Math.ceil((2 * demiH) / pas);
  const plein = new Uint8Array(nx * ny);
  const reduit = 15; // pm retirés au rayon pour remplir
  const disques = (k) => [[O[k], eau.rayon_O_pm], [Hc[k][0], eau.rayon_H_pm], [Hc[k][1], eau.rayon_H_pm]];
  const parcourir = (q, r, f) => {
    const i0 = Math.max(0, Math.floor((q[0] - r + demiL) / pas)), i1 = Math.min(nx - 1, Math.floor((q[0] + r + demiL) / pas));
    const j0 = Math.max(0, Math.floor((q[1] - r + demiH) / pas)), j1 = Math.min(ny - 1, Math.floor((q[1] + r + demiH) / pas));
    for (let i = i0; i <= i1; i++) {
      const x = -demiL + (i + 0.5) * pas - q[0];
      for (let j = j0; j <= j1; j++) {
        const y = -demiH + (j + 0.5) * pas - q[1];
        if (x * x + y * y <= r * r && f(i * ny + j) === false) return false;
      }
    }
    return true;
  };
  const ordre = O.map((_, k) => k).sort((a, b) => O[a][2] - O[b][2]);
  const garder = [];
  for (const k of ordre) {
    const d = disques(k);
    const vu = d.some(([q, r]) => !parcourir(q, r, (cellule) => (plein[cellule] ? true : false)));
    if (!vu) continue;
    garder.push(k);
    for (const [q, r] of d) parcourir(q, r - reduit, (cellule) => { plein[cellule] = 1; });
  }
  return garder.sort((a, b) => a - b);
}
