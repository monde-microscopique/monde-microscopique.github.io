// Réorganisation du solide quand il perd son eau (décision de Roger du 07.12.2026 : une étape après 250 °C).
// Les ions Cu²⁺ et SO₄²⁻ du bloc passent de leurs places dans CuSO₄·5H₂O à leurs places dans un morceau de
// 6 unités du cristal anhydre (structure mesurée, Wildner et Giester 1988), posé au même endroit.
// Trajets calculés hors ligne (outils/hydrate_structures.py) : courbes de Bézier dont les points de contrôle
// évitent que deux ions se traversent ; chaque ion sulfate glisse et tourne d'un bloc.
// Le chemin réel passe par le trihydrate et le monohydrate (choix de l'exécutant, dit dans le message).
// Module sans DOM. Unités : picomètres, secondes.

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lisse = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// Rotation d'un vecteur par un quaternion [w, x, y, z].
function tournerQ(q, v) {
  const [w, x, y, z] = q;
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}

// Fraction s de la rotation : de l'identité à q (chemin le plus court).
function fractionQ(q, s) {
  let [w, x, y, z] = q;
  if (w < 0) { w = -w; x = -x; y = -y; z = -z; }
  const th = 2 * Math.acos(Math.min(1, w));
  const n = Math.hypot(x, y, z);
  if (n < 1e-9) return [1, 0, 0, 0];
  const a = (s * th) / 2, k = Math.sin(a) / n;
  return [Math.cos(a), x * k, y * k, z * k];
}

export function planReorganisation(donnees, motif) {
  const an = donnees.structures.anhydre;
  const ions = [];
  for (const c of an.Cu) {
    ions.push({ atomes: [c.index], P0: motif.atomes[c.index].pos, C: c.controle, P1: c.fin, q: [1, 0, 0, 0], vecs: [[0, 0, 0]], residus: [[0, 0, 0]] });
  }
  for (const s of an.sulfates) {
    const P0 = motif.atomes[s.S].pos;
    const vecs = [[0, 0, 0], ...s.O.map((j) => motif.atomes[j].pos.map((v, k) => v - P0[k]))];
    const fins = [[0, 0, 0], ...s.O_fin.map((p) => p.map((v, k) => v - s.S_fin[k]))];
    // Résidu : ce qui reste quand le tétraèdre a tourné d'un bloc (les S–O ne sont pas tous égaux dans l'anhydre).
    const residus = vecs.map((v, i) => { const r = tournerQ(s.rotation, v); return fins[i].map((f, k) => f - r[k]); });
    ions.push({ atomes: [s.S, ...s.O], P0, C: s.controle, P1: s.S_fin, q: s.rotation, vecs, residus });
  }
  // Ancre de chaque molécule d'eau : le Cu²⁺ de son unité (eau liée au cuivre) ou son ion sulfate (5e eau).
  const ionDeAtome = new Map();
  ions.forEach((io, n) => io.atomes.forEach((a) => ionDeAtome.set(a, n)));
  const ancres = motif.eaux.map((e) => {
    const u = motif.unites[e.unite];
    return ionDeAtome.get(e.site === 'libre' ? u.S : u.Cu);
  });
  // Ajout d'eau (remarque de Roger du 08.12.2026 : l'eau arrive d'abord, les ions s'écartent ensuite).
  // Chaque molécule se pose d'abord contre le solide anhydre compact (place d'attente), puis entre pendant que
  // les ions s'écartent, le long d'une courbe calculée hors ligne (aucune traversée).
  return {
    ions, ancres, ch: donnees.chauffage, nAtomes: motif.atomes.length,
    attente: an.eau.map((x) => x.attente), controleEau: an.eau.map((x) => x.controle),
  };
}

// Positions des molécules d'eau, une fois celles des ions connues : chaque molécule suit l'ion auquel elle est
// attachée ; pendant l'ajout d'eau, une molécule posée à sa place d'attente entre à mesure que les ions
// s'écartent (fraction g = 1 − s), jusqu'à sa place dans l'hydrate.
export function placerEaux(plan, planC, tc, io, e, OH, demi) {
  const rh = plan.ch.rehydratation, D = plan.ch.duree_trajet_s;
  const cb = Math.cos(demi) * OH, sp = Math.sin(demi) * OH;
  const g = 1 - io.s;
  planC.eaux.forEach((w, k) => {
    const dec = io.decalages[k];
    if (tc >= rh.debut && tc >= w.arrivee + D) {
      const W = plan.attente[k], C = plan.controleEau[k];
      const b0 = (1 - g) * (1 - g), b1 = 2 * g * (1 - g), b2 = g * g;
      const o = [0, 1, 2].map((q) => b0 * W[q] + b1 * C[q] + b2 * w.pos[q]);
      e.O.set(o, k * 3);
      e.H.set(o.map((v, q) => v + w.b[q] * cb + w.p[q] * sp), k * 6);
      e.H.set(o.map((v, q) => v + w.b[q] * cb - w.p[q] * sp), k * 6 + 3);
    } else if (tc < rh.debut || tc < w.arrivee) {
      for (let q = 0; q < 3; q++) { e.O[k * 3 + q] += dec[q]; e.H[k * 6 + q] += dec[q]; e.H[k * 6 + 3 + q] += dec[q]; }
    }
  });
  return e;
}

// Avancement de la réorganisation au temps tc : 0 = hydrate, 1 = anhydre. Aller pendant l'étape
// « réorganisation » ; retour pendant l'ajout d'eau, une fois toutes les molécules d'eau posées contre le solide.
export function avancement(plan, tc) {
  const ro = plan.ch.reorganisation, rh = plan.ch.rehydratation;
  if (tc < rh.debut) return lisse((tc - ro.aller[0]) / (ro.aller[1] - ro.aller[0]));
  return 1 - lisse((tc - rh.retour_ions[0]) / (rh.retour_ions[1] - rh.retour_ions[0]));
}

// Positions de tous les atomes des ions (Float32Array de 3 × nAtomes ; les atomes d'eau ne sont pas écrits)
// et déplacement de l'ancre de chaque molécule d'eau.
export function etatIons(plan, s, sortie) {
  const out = sortie || { pos: new Float32Array(plan.nAtomes * 3), decalages: plan.ancres.map(() => [0, 0, 0]), s: -1 };
  out.s = s;
  const b0 = (1 - s) * (1 - s), b1 = 2 * s * (1 - s), b2 = s * s;
  plan.ions.forEach((io) => {
    const c = [0, 1, 2].map((k) => b0 * io.P0[k] + b1 * io.C[k] + b2 * io.P1[k]);
    const q = fractionQ(io.q, s);
    io.atomes.forEach((a, i) => {
      const r = tournerQ(q, io.vecs[i]);
      out.pos[a * 3] = c[0] + r[0] + s * io.residus[i][0];
      out.pos[a * 3 + 1] = c[1] + r[1] + s * io.residus[i][1];
      out.pos[a * 3 + 2] = c[2] + r[2] + s * io.residus[i][2];
    });
    io.centre = c;
  });
  plan.ancres.forEach((n, k) => {
    const io = plan.ions[n];
    const a = io.atomes[0];
    out.decalages[k] = [out.pos[a * 3] - io.P0[0], out.pos[a * 3 + 1] - io.P0[1], out.pos[a * 3 + 2] - io.P0[2]];
  });
  return out;
}
