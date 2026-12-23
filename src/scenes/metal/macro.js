// Dessins macroscopiques de la scène du métal (canvas 2D), dans le plan de l'écran, vu de dessus :
//  - le fil de cuivre posé sur la table ;
//  - sa surface polie puis attaquée à l'acide : les grains (chacun est un petit cristal) ;
//  - dans un grain : des terrasses séparées par des marches de la hauteur d'un atome (microscope à effet tunnel).
// L'encart montre le fil entier, ou le coup de marteau (cuivre aplati, sel éclaté).
// Positions en mètres : u vers la droite, v vers le haut ; l'origine est le point visé par le zoom, sur le dessus
// du fil. Aux forts grossissements, rien n'est tracé loin de l'écran (les coordonnées en pixels deviendraient énormes).

import { aleatoire } from '../nacl/reseau.js';
import { lisse, borner } from '../../moteur/vec.js';

export const FIL = { debut: -0.045, fin: 0.035, rayon: 1e-3 };
const CUIVRE = [192, 112, 62];
const GRAIN = 45e-6;              // m : taille moyenne d'un grain (cuivre recuit : 10 à 50 µm)
const ZONE_GRAINS = [0.9e-3, 1.0e-3]; // m : demi-largeurs de la zone où les grains sont calculés
const log10 = Math.log10;

const rvb = (c, a = 1) => `rgba(${c.map((x) => Math.round(borner(x, 0, 255))).join(',')},${a})`;

// Teinte du dessus du fil vu de haut, selon la position v à travers le fil (−R à R) : cylindre métallique éclairé
// d'en haut à gauche.
function teinteFil(v) {
  const s = borner(v / FIL.rayon, -0.999, 0.999);
  const n = [0, s, Math.sqrt(1 - s * s)];
  const L = [-0.3, 0.5, 0.81];
  const H = [-0.3 / 1.9, 0.5 / 1.9, 1.81 / 1.9];
  const diff = Math.max(0, n[1] * L[1] + n[2] * L[2]);
  const spec = Math.max(0, n[1] * H[1] + n[2] * H[2]) ** 40;
  const bord = 1 - 0.45 * lisse(0.75, 1, Math.abs(s));
  return CUIVRE.map((x, i) => (x * (0.38 + 0.72 * diff) + [255, 226, 196][i] * 0.75 * spec) * bord);
}

// ------------------------------------------------------------------ grains (Voronoï sur une grille perturbée)
function decouper(poly, a, b) {
  // Garde la partie du polygone où (x − m)·n ≤ 0, avec m milieu de [a, b] et n = b − a.
  const n = [b[0] - a[0], b[1] - a[1]];
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const f = (p) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1];
  const res = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const fp = f(p), fq = f(q);
    if (fp <= 0) res.push(p);
    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) {
      const t = fp / (fp - fq);
      res.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return res;
}

export function calculerGrains(graine = 11) {
  const alea = aleatoire(graine);
  const ni = Math.ceil(ZONE_GRAINS[0] / GRAIN) + 2, nj = Math.ceil(ZONE_GRAINS[1] / GRAIN) + 2;
  const germes = new Map();
  for (let i = -ni; i <= ni; i++) for (let j = -nj; j <= nj; j++) {
    // Le grain du point visé a son germe exactement à l'origine : le joint le plus proche est à plus de 14 µm.
    const centre = i === 0 && j === 0;
    const p = centre ? [0, 0] : [(i + 0.7 * (alea() - 0.5)) * GRAIN, (j + 0.7 * (alea() - 0.5)) * GRAIN];
    germes.set(`${i},${j}`, { i, j, p, teinte: centre ? 1 : 0.86 + 0.3 * alea() });
  }
  const grains = [];
  for (const g of germes.values()) {
    if (Math.abs(g.i) > ni - 2 || Math.abs(g.j) > nj - 2) continue;
    let poly = [[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([a, b]) => [g.p[0] + a * GRAIN, g.p[1] + b * GRAIN]);
    for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
      if (!di && !dj) continue;
      const h = germes.get(`${g.i + di},${g.j + dj}`);
      if (h) poly = decouper(poly, g.p, h.p);
    }
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    grains.push({ poly, teinte: g.teinte, centre: g.i === 0 && g.j === 0, boite: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] });
  }
  return grains;
}

// ------------------------------------------------------------------ marches entre terrasses (dans un grain)
const ANGLE_MARCHES = 0.35;
export function calculerMarches(graine = 5) {
  const alea = aleatoire(graine);
  // La terrasse du point visé est un peu plus large (50 nm) : aucune marche n'est à l'écran quand les atomes apparaissent.
  const pos = [26e-9, -24e-9];
  let s = 26e-9;
  while (s < 4e-6) { s += (25 + 35 * alea()) * 1e-9; pos.push(s); }
  s = -24e-9;
  while (s > -4e-6) { s -= (25 + 35 * alea()) * 1e-9; pos.push(s); }
  return pos.sort((a, b) => a - b).map((p) => ({ s: p, phase: alea() * 6.283, amp: (2 + 3 * alea()) * 1e-9 }));
}

// Dessin principal : fil, grains, marches. largeur : largeur du champ (m) ; opacite : 0 à 1.
export function dessinerFil(ctx, ecran, largeur, opacite, grains, marches, fond) {
  if (opacite <= 0.002) return;
  const k = ecran.l / largeur;
  const X = (u) => ecran.l / 2 + u * k, Y = (v) => ecran.h / 2 - v * k;
  const demiU = largeur / 2, demiV = largeur * ecran.h / ecran.l / 2;
  const marge = 40 / k; // 40 px, en mètres
  ctx.save();
  ctx.globalAlpha = opacite;

  // Ombre portée du fil sur la table (seulement de loin) : dégradé sous le fil.
  if (largeur > 4e-3) {
    const a = lisse(4e-3, 1.2e-2, largeur);
    const u0 = Math.max(FIL.debut + 0.3 * FIL.rayon, -demiU - marge), u1 = Math.min(FIL.fin + 0.3 * FIL.rayon, demiU + marge);
    const ya = Y(-0.6 * FIL.rayon), yb = Y(-1.9 * FIL.rayon);
    const g = ctx.createLinearGradient(0, ya, 0, yb);
    g.addColorStop(0, `rgba(40,50,70,${0.22 * a})`);
    g.addColorStop(1, 'rgba(40,50,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(X(u0), ya, X(u1) - X(u0), yb - ya);
  }

  // Dessus du fil : bande de v = −R à v = R, limitée à l'écran.
  const u0 = Math.max(FIL.debut, -demiU - marge), u1 = Math.min(FIL.fin, demiU + marge);
  const v0 = Math.max(-FIL.rayon, -demiV - marge), v1 = Math.min(FIL.rayon, demiV + marge);
  if (u1 > u0 && v1 > v0) {
    const g = ctx.createLinearGradient(0, Y(v1), 0, Y(v0));
    for (let i = 0; i <= 10; i++) { const v = v1 + (v0 - v1) * i / 10; g.addColorStop(i / 10, rvb(teinteFil(v))); }
    ctx.fillStyle = g;
    ctx.fillRect(X(u0), Y(v1), X(u1) - X(u0), Y(v0) - Y(v1));
    // Bouts coupés du fil, s'ils sont à l'écran : un liseré plus sombre.
    ctx.fillStyle = 'rgba(90,45,20,0.55)';
    for (const ub of [FIL.debut, FIL.fin]) {
      if (ub > -demiU - marge && ub < demiU + marge) ctx.fillRect(X(ub) - (ub === FIL.debut ? 0 : 1.5), Y(v1), 1.5, Y(v0) - Y(v1));
    }
  }

  // Grains : visibles de 1,6 mm à environ 10 µm de champ (au-delà, l'écran est dans un seul grain).
  const ag = lisse(log10(1.6e-3), log10(7e-4), log10(largeur));
  if (ag > 0.002 && grains) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(X(u0), Y(v1), X(u1) - X(u0), Y(v0) - Y(v1));
    ctx.clip();
    if (largeur < 8e-6) {
      const c = grains.find((x) => x.centre);
      ctx.fillStyle = rvb(CUIVRE.map((x) => x * 0.95 * c.teinte), ag);
      ctx.fillRect(0, 0, ecran.l, ecran.h);
    } else {
      ctx.lineJoin = 'round';
      for (const gr of grains) {
        const b = gr.boite;
        if (b[1] < -demiU - marge || b[0] > demiU + marge || b[3] < -demiV - marge || b[2] > demiV + marge) continue;
        ctx.beginPath();
        gr.poly.forEach((p, i) => (i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))));
        ctx.closePath();
        ctx.fillStyle = rvb(CUIVRE.map((x) => x * 0.95 * gr.teinte), ag);
        ctx.fill();
        ctx.strokeStyle = `rgba(70,35,15,${0.7 * ag})`;
        ctx.lineWidth = borner(GRAIN * k / 40, 0.8, 2.2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Marches entre terrasses : visibles de 8 µm à 30 nm de champ environ.
  const am = lisse(log10(8e-6), log10(3e-6), log10(largeur)) * (1 - lisse(log10(3e-8), log10(1.2e-8), log10(largeur)));
  if (am > 0.002 && marches) {
    const c = Math.cos(ANGLE_MARCHES), s = Math.sin(ANGLE_MARCHES);
    const R = Math.hypot(demiU, demiV) + marge;
    const lambda = 180e-9;
    const pas = Math.max(R / 40, lambda / 12);
    for (const m of marches) {
      if (Math.abs(m.s) > R) continue;
      const espace = 30e-9 * k;
      const a = am * borner((espace - 4) / 10, 0, 1);
      if (a < 0.01) continue;
      for (const [decal, couleur] of [[0, `rgba(80,38,16,${0.5 * a})`], [1.2 / k, `rgba(255,214,180,${0.45 * a})`]]) {
        ctx.beginPath();
        for (let t = -R, i = 0; t <= R + 1e-30; t += pas, i++) {
          const o = m.s + m.amp * Math.sin(t * 2 * Math.PI / lambda + m.phase) + decal;
          const u = t * c - o * s, v = t * s + o * c;
          if (i) ctx.lineTo(X(u), Y(v)); else ctx.moveTo(X(u), Y(v));
        }
        ctx.strokeStyle = couleur;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ encart
// quoi : 'fil' (le fil entier ; cible : point visé) ou 'marteau' (après le coup de marteau).
export function dessinerEncart(ctx, w, h, quoi, fond, cible = true) {
  ctx.fillStyle = fond;
  ctx.fillRect(0, 0, w, h);
  if (quoi === 'fil') {
    const L = w * 0.86, x0 = (w - L) / 2, e = Math.max(4, h * 0.07), y = h * 0.5;
    ctx.fillStyle = 'rgba(40,50,70,0.12)';
    ctx.fillRect(x0 + 2, y - e / 2 + 4, L, e);
    const g = ctx.createLinearGradient(0, y - e / 2, 0, y + e / 2);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rvb(teinteFil(FIL.rayon * (1 - 2 * i / 6))));
    ctx.fillStyle = g;
    ctx.fillRect(x0, y - e / 2, L, e);
    if (cible) {
      const xc = x0 + L * (0 - FIL.debut) / (FIL.fin - FIL.debut);
      ctx.strokeStyle = 'rgba(192,57,43,0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(xc, y, e * 1.3, 0, Math.PI * 2); ctx.stroke();
    }
    return;
  }
  // Coup de marteau : à gauche, un fil de cuivre aplati au milieu ; à droite, un cristal de sel en morceaux.
  const sol = h * 0.78;
  ctx.fillStyle = '#9AA6B4';
  ctx.fillRect(0, sol, w, h - sol);
  // Fil aplati
  const xf = w * 0.06, lf = w * 0.4, ef = Math.max(4, h * 0.06);
  ctx.fillStyle = rvb(CUIVRE.map((x) => x * 0.9));
  ctx.fillRect(xf, sol - ef, lf, ef);
  ctx.fillStyle = rvb(CUIVRE.map((x) => x * 1.12));
  ctx.beginPath();
  ctx.ellipse(xf + lf / 2, sol - ef * 0.55, lf * 0.22, ef * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  // Morceaux de sel
  const alea = aleatoire(3);
  const xs = w * 0.58, ls = w * 0.36;
  for (let i = 0; i < 9; i++) {
    const t = Math.max(4, h * (0.05 + 0.08 * alea()));
    const x = xs + ls * alea(), yy = sol - t * (0.6 + 0.5 * alea()) - (i < 3 ? h * 0.12 * alea() : 0);
    ctx.save();
    ctx.translate(x, yy);
    ctx.rotate(alea() * 1.2 - 0.6);
    ctx.fillStyle = '#F4F6F8';
    ctx.strokeStyle = '#8C98A8';
    ctx.lineWidth = 1;
    ctx.fillRect(-t / 2, -t / 2, t, t);
    ctx.strokeRect(-t / 2, -t / 2, t, t);
    ctx.restore();
  }
  // Marteau stylisé au-dessus, entre les deux
  ctx.save();
  ctx.translate(w * 0.5, h * 0.2);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#7A5230';
  ctx.fillRect(-2, 0, 4, h * 0.34);
  ctx.fillStyle = '#4A525C';
  ctx.fillRect(-w * 0.07, -h * 0.07, w * 0.14, h * 0.1);
  ctx.restore();
}
