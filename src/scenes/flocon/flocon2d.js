// Le flocon de neige dessiné (couche 2D, sous les molécules). Coordonnées du monde en mètres, flocon centré
// sur l'origine, branche 0 le long de +x. Le zoom vise le coin de la petite plaque hexagonale qui termine la
// branche 0 (pointe en +x, angle de 120°) : c'est le coin de glace dont on montre ensuite les molécules.

import { aleatoire } from '../nacl/reseau.js';
import { lisse } from '../../moteur/vec.js';

const log10 = Math.log10;

// Géométrie du flocon (m).
export const FLOCON = {
  rayon: 2.0e-3,           // bout des branches : 4 mm d'un bout à l'autre
  plaqueCentre: 0.30e-3,   // rayon de la plaque hexagonale du centre
  plaqueBout: 0.16e-3,     // rayon de la plaque hexagonale au bout de chaque branche
  demiLargeur: 0.045e-3,   // demi-largeur de la branche principale
  branches: [              // branches latérales : position le long de la branche, longueur
    [0.55e-3, 0.55e-3], [0.82e-3, 0.48e-3], [1.08e-3, 0.40e-3], [1.32e-3, 0.31e-3], [1.56e-3, 0.20e-3],
  ],
};
export const POINTE = [FLOCON.rayon, 0]; // coin visé (m)

// Stries de la plaque du bout, parallèles aux deux bords du coin : quelques familles d'écarts, pour qu'on voie
// le zoom avancer. Schématiques (voir le bandeau des simplifications).
const STRIES = [3e-5, 3e-6, 3e-7, 3e-8].map((d) => [d, 2.2 * d, 3.7 * d, 5.6 * d]);

// Couleurs.
const NUIT_CENTRE = '#1D3E6E', NUIT_BORD = '#0A1830';

const hexagone = (cx, cy, r, a0 = 0) => Array.from({ length: 6 }, (_, k) => {
  const a = a0 + (k * Math.PI) / 3;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
const tourner = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];

// Ruban de l'origine o, dans la direction d (angle), de longueur L, de demi-largeur w, terminé par une petite
// plaque hexagonale (rayon rp) dont un coin pointe dans la direction d.
function ruban(o, a, L, w, rp) {
  const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
  const fin = L - rp;
  const corps = [
    [o[0] + vx * w, o[1] + vy * w], [o[0] + ux * fin + vx * w, o[1] + uy * fin + vy * w],
    [o[0] + ux * fin - vx * w, o[1] + uy * fin - vy * w], [o[0] - vx * w, o[1] - vy * w],
  ];
  const plaque = hexagone(o[0] + ux * (L - rp), o[1] + uy * (L - rp), rp, a);
  return [corps, plaque];
}

// Polygones d'une branche (branche 0, le long de +x), et lignes de nervure.
function brancheZero() {
  const F = FLOCON;
  const polys = [], nervures = [];
  polys.push(...ruban([F.plaqueCentre * 0.6, 0], 0, F.rayon - F.plaqueCentre * 0.6, F.demiLargeur, F.plaqueBout));
  nervures.push([[F.plaqueCentre * 0.6, 0], [F.rayon - F.plaqueBout, 0]]);
  for (const [s, L] of F.branches) {
    for (const sg of [1, -1]) {
      const a = sg * Math.PI / 3;
      const w = F.demiLargeur * 0.62, rp = Math.max(0.035e-3, L * 0.16);
      polys.push(...ruban([s, 0], a, L, w, rp));
      nervures.push([[s, 0], [s + Math.cos(a) * (L - rp), Math.sin(a) * (L - rp)]]);
      // Petites branches sur la branche latérale, vers l'extérieur.
      for (const f of [0.42, 0.7]) {
        const o = [s + Math.cos(a) * L * f, Math.sin(a) * L * f];
        const l2 = L * (0.34 - 0.12 * f);
        polys.push(...ruban(o, 0, l2, w * 0.7, l2 * 0.22));
        polys.push(...ruban(o, sg * 2 * Math.PI / 3, l2 * 0.8, w * 0.7, l2 * 0.18));
      }
    }
  }
  return { polys, nervures };
}
const BRANCHE = brancheZero();
const ETOILES = (() => {
  const r = aleatoire(1224);
  return Array.from({ length: 46 }, () => [r(), r(), 0.4 + r() * 1.1, 0.25 + r() * 0.5]);
})();

// Découpe d'un polygone par un rectangle (Sutherland-Hodgman) : garde des coordonnées raisonnables à fort zoom.
function decouper(poly, x0, y0, x1, y1) {
  const bords = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]],
  ];
  let sortie = poly;
  for (const [dedans, coupe] of bords) {
    const entree = sortie;
    sortie = [];
    for (let k = 0; k < entree.length; k++) {
      const a = entree[k], b = entree[(k + 1) % entree.length];
      if (dedans(b)) { if (!dedans(a)) sortie.push(coupe(a, b)); sortie.push(b); }
      else if (dedans(a)) sortie.push(coupe(a, b));
    }
    if (!sortie.length) break;
  }
  return sortie;
}

// Découpe d'un segment par un rectangle (Liang-Barsky) ; null s'il est dehors.
function couperSegment(a, b, x0, y0, x1, y1) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
    else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
}

// Mélange de deux couleurs #RRGGBB.
function melange(c1, c2, t) {
  const a = [1, 3, 5].map((k) => parseInt(c1.slice(k, k + 2), 16));
  const b = [1, 3, 5].map((k) => parseInt(c2.slice(k, k + 2), 16));
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(',')})`;
}

// Part de nuit dans le fond (1 au-dessus de 300 µm, 0 au-dessous de 30 µm).
export const partNuit = (W) => 1 - lisse(log10(3e-4), log10(3e-5), log10(W));

// ecran : { l, h } ; W : largeur du champ (m) ; centre : point visé (m) ; opacite : du dessin (fondu final) ;
// fond : couleur du fond clair (temps des molécules) ; reperes : cercle sur le point visé pendant le zoom.
export function dessinerFlocon(ctx, ecran, W, centre, opacite, fond, options = {}) {
  const { l, h } = ecran;
  const k = l / W; // px par m
  const X = (x) => l / 2 + (x - centre[0]) * k;
  const Y = (y) => h / 2 - (y - centre[1]) * k;
  const nuit = options.fondCapture ? 0 : partNuit(W);

  // Fond : nuit d'hiver au loin, fond clair des molécules de près.
  ctx.fillStyle = options.fondCapture || fond;
  ctx.fillRect(0, 0, l, h);
  if (nuit > 0.002) {
    ctx.save();
    ctx.globalAlpha = nuit;
    const g = ctx.createRadialGradient(l / 2, h * 0.45, 0, l / 2, h * 0.45, Math.hypot(l, h) * 0.6);
    g.addColorStop(0, NUIT_CENTRE);
    g.addColorStop(1, NUIT_BORD);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, l, h);
    ctx.fillStyle = '#DCEBFF';
    for (const [u, v, r, a] of ETOILES) {
      ctx.globalAlpha = nuit * a;
      ctx.beginPath(); ctx.arc(u * l, v * h, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (opacite <= 0.002) return;

  // Glace : presque blanche sur la nuit, plus bleue sur le fond clair (sinon on ne la verrait plus).
  const remplissage = melange('#C9E2F6', '#F2F8FF', nuit);
  const bord = melange('#5E97C8', '#BFE0FF', nuit);
  const loin = W > 5e-5;
  const marge = 0.75 * Math.max(W, W * h / l);
  const x0 = centre[0] - marge, x1 = centre[0] + marge, y0 = centre[1] - marge, y1 = centre[1] + marge;

  ctx.save();
  ctx.globalAlpha = opacite;
  const chemin = new Path2D();
  const ajouter = (poly) => {
    const p = loin ? poly : decouper(poly, x0, y0, x1, y1);
    if (p.length < 3) return;
    chemin.moveTo(X(p[0][0]), Y(p[0][1]));
    for (let q = 1; q < p.length; q++) chemin.lineTo(X(p[q][0]), Y(p[q][1]));
    chemin.closePath();
  };
  if (loin) {
    ajouter(hexagone(0, 0, FLOCON.plaqueCentre));
    for (let b = 0; b < 6; b++) {
      const a = (b * Math.PI) / 3;
      for (const poly of BRANCHE.polys) ajouter(poly.map((p) => tourner(p, a)));
    }
  } else {
    // De près, seule compte la plaque du bout de la branche 0.
    ajouter(hexagone(FLOCON.rayon - FLOCON.plaqueBout, 0, FLOCON.plaqueBout));
  }
  if (nuit > 0.05) { ctx.shadowColor = `rgba(170, 215, 255, ${0.75 * nuit})`; ctx.shadowBlur = 14; }
  ctx.fillStyle = remplissage;
  ctx.fill(chemin, 'nonzero');
  ctx.shadowBlur = 0;
  ctx.strokeStyle = bord;
  ctx.lineWidth = 1.2;
  ctx.stroke(chemin);

  // Nervures (de loin) et plaque du centre.
  if (loin) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 + 0.3 * nuit})`;
    ctx.lineWidth = Math.max(0.6, Math.min(2.2, 1.2e-5 * k));
    ctx.beginPath();
    for (let b = 0; b < 6; b++) {
      const a = (b * Math.PI) / 3;
      for (const [p, q] of BRANCHE.nervures) {
        const P = tourner(p, a), Q = tourner(q, a);
        ctx.moveTo(X(P[0]), Y(P[1])); ctx.lineTo(X(Q[0]), Y(Q[1]));
      }
      const A = tourner([FLOCON.plaqueCentre * 0.62, 0], a), B = tourner([FLOCON.plaqueCentre * 0.62, 0], a + Math.PI / 3);
      ctx.moveTo(X(A[0]), Y(A[1])); ctx.lineTo(X(B[0]), Y(B[1]));
    }
    ctx.stroke();
  }

  // Stries parallèles aux bords du coin visé (plaque du bout de la branche 0).
  const [px, py] = POINTE;
  for (const famille of STRIES) {
    const a = lisse(-2.2, -1.3, log10(famille[0] / W)) * (1 - lisse(-0.7, -0.25, log10(famille[0] / W)));
    if (a < 0.01) continue;
    ctx.strokeStyle = `rgba(94, 151, 200, ${0.55 * a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of famille) {
      // Chevron décalé de d vers l'intérieur : sommet à (px - 2d, py), bords parallèles à ceux du coin.
      const sx = px - 2 * d;
      const longueur = Math.min(FLOCON.plaqueBout - 2 * d, 6 * marge);
      if (longueur <= 0) continue;
      for (const sg of [1, -1]) {
        const ex = sx - 0.5 * longueur, ey = py + sg * 0.866 * longueur;
        const seg = couperSegment([sx, py], [ex, ey], x0, y0, x1, y1);
        if (!seg) continue;
        ctx.moveTo(X(seg[0][0]), Y(seg[0][1]));
        ctx.lineTo(X(seg[1][0]), Y(seg[1][1]));
      }
    }
    ctx.stroke();
  }
  ctx.restore();

  if (options.repere) {
    ctx.strokeStyle = 'rgba(192, 57, 43, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(options.repere[0]), Y(options.repere[1]), 14, 0, Math.PI * 2); ctx.stroke();
  }
}

// Encart : le flocon entier, petit.
export function dessinerEncartFlocon(ctx, w, h) {
  dessinerFlocon(ctx, { l: w, h }, FLOCON.rayon * 2.5, [0, 0], 1, '#E2E9F0');
}
