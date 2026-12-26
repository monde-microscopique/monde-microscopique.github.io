// Scène « isomères » (fiche F-B, chapitre 4, section 4.5).
// Pour chaque paire de molécules de même formule brute : prédiction sur les formules planes, puis modèles 3D.
// On fait tourner chaque molécule (glisser sur l'une ou sur l'autre), puis « Superposer » pose la molécule B
// sur la molécule A. La rotation et la translation sont calculées hors ligne (outils/superpositions.py).
// Une fois posée, la molécule B n'est plus dessinée qu'en contours en tirets (« fantômes »), de la couleur
// de ses atomes ; A garde ses boules et bâtons. Un contour vide, ou autour d'une boule d'une autre couleur,
// est un atome de B qui ne tombe pas sur un atome du même élément de A.

import { Camera } from '../../moteur/camera.js';
import { lisse, borner, couleurRvb } from '../../moteur/vec.js';
import { aleatoire } from '../nacl/reseau.js';
import {
  produit, appliquer, rotationX, rotationY, orthonormer, orientationPlane, orientationSelonPlan,
  interpolerRotation, formuleIndices, directionDecalage,
} from './visionneuse.js';

const PM = 1e-12;
const INTER_DEFAUT = { etiquettes: false, hydrogenes: true, formule: true, plane: false, superposer: false, agitation: true };
const ECART_H = 0.35, DUREE_H = 0.25, DUREE_PLAN = 0.9;
const BASE = { droite: [1, 0, 0], haut: [0, 1, 0], avant: [0, 0, -1] };
const ENCRE = '#26323F';
const melanger3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// Formule plane (pm) : disposition 2D calculée hors ligne, axe le plus long horizontal, liaisons de même
// longueur moyenne que dans le modèle 3D. Puis retournée si besoin : les atomes autres que C et H à droite
// (CH₃–CH₂–OH se lit de gauche à droite), ou en haut s'ils sont au milieu. « reglage » impose les retournements.
export function formulePlane(m, reglage) {
  const tourne = orientationPlane(m.atomes.map((a) => a.plan));
  const moyenne = (f) => m.liaisons.reduce((s, [i, j]) => s + f(i, j), 0) / m.liaisons.length;
  const echelle = moyenne((i, j) => Math.hypot(...m.atomes[i].pos.map((v, k) => v - m.atomes[j].pos[k])))
    / moyenne((i, j) => Math.hypot(m.atomes[i].plan[0] - m.atomes[j].plan[0], m.atomes[i].plan[1] - m.atomes[j].plan[1]));
  const P = m.atomes.map((a) => tourne(a.plan).map((v) => v * echelle));
  let mx = false, my = false;
  if (reglage) { mx = !!reglage.miroir_x; my = !!reglage.miroir_y; }
  else {
    const autres = P.filter((_, i) => m.atomes[i].el !== 'C' && m.atomes[i].el !== 'H');
    if (autres.length) {
      const cx = autres.reduce((s, p) => s + p[0], 0) / autres.length;
      const cy = autres.reduce((s, p) => s + p[1], 0) / autres.length;
      const etendue = Math.max(...P.map((p) => Math.abs(p[0])));
      if (cx < -0.15 * etendue) mx = true;
      else if (Math.abs(cx) <= 0.15 * etendue && cy < 0) my = true;
    }
  }
  return P.map(([x, y]) => [mx ? -x : x, my ? -y : y]);
}

// Couleur du contour d'un fantôme : celle de l'élément, foncée si elle est trop claire pour le fond (H blanc).
function couleurFantome(hex) {
  const c = couleurRvb(hex);
  return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] > 0.6 ? [0.46, 0.49, 0.54] : c.map((v) => v * 0.92);
}

export class SceneIsomeres {
  constructor(donnees, rendu, ctxMacro, ctxDessus) {
    this.d = donnees;
    this.rendu = rendu;
    this.ctxMacro = ctxMacro;
    this.ctx = ctxDessus;
    this.camera = new Camera();
    this.camera.base = BASE;
    this.compteursDansLaVue = true;
    const el = this.d.especes;
    const aff = this.d.affichage;
    const alea = aleatoire(47);

    // Deux molécules par paire (A et B), chacune avec sa formule plane et son orientation de départ.
    this.mols = [];
    this.paires = this.d.paires.map((p, k) => {
      const s = this.d.superpositions.paires[p.id];
      const mA = this.d.bibliotheque[p.a], mB = this.d.bibliotheque[p.b];
      const planA = formulePlane(mA, p.plan_a);
      let planB;
      if (p.plan_b === 'miroir') planB = planA.map(([x, y]) => [-x, y]);        // la même, écrite de droite à gauche
      else if (p.plan_b === 'copie') planB = planA.map((q) => q.slice());       // même dessin à plat
      else planB = formulePlane(mB, p.plan_b_reglage);
      const style = p.plan === 'topologique' ? 'topologique' : 'developpee';
      const A = this.creerMolecule(p.a, planA, k, 'a', alea, style);
      const B = this.creerMolecule(p.b, planB, k, 'b', alea, style);
      return { ...p, k, A, B, T: s.rotation, t: s.translation, partenaireB: s.partenaire_b, style };
    });

    // Sphères (une par atome), bâtons (un par liaison simple, deux par double, trois par triple),
    // fantômes (un par atome de chaque molécule B).
    this.spheres = [];
    this.batons = [];
    this.fantomes = [];
    this.mols.forEach((m, n) => {
      m.debut = this.spheres.length;
      m.atomes.forEach((a) => this.spheres.push({ pos: [0, 0, 0], rayon: el[a.el].rayon_pm, couleur: couleurRvb(el[a.el].couleur), phase: m.phase, mol: n, el: a.el }));
      for (const [i, j, ordre] of m.liaisons) {
        for (let o = 0; o < ordre; o++) {
          this.batons.push({
            a: [0, 0, 0], b: [0, 0, 0], rayon: aff.rayon_baton_pm * (ordre > 1 ? 0.62 : 1),
            couleurA: couleurRvb(el[m.atomes[i].el].couleur), couleurB: couleurRvb(el[m.atomes[j].el].couleur), phase: m.phase,
            mol: n, i, j, ordre, o,
          });
        }
      }
      if (m.role === 'b') {
        m.fantomesDebut = this.fantomes.length;
        m.atomes.forEach((a) => this.fantomes.push({
          pos: [0, 0, 0], couleur: couleurFantome(el[a.el].couleur), phase: m.phase, mol: n, el: a.el,
          rayon: Math.max(el[a.el].rayon_pm * aff.facteur_reduction * aff.fantome_facteur, aff.fantome_rayon_min_pm),
        }));
      }
    });
    this.positions = new Float32Array(this.spheres.length * 3);
    this.extremites = new Float32Array(this.batons.length * 6);
    this.positionsFantomes = new Float32Array(this.fantomes.length * 3);

    if (rendu) {
      this.lot = rendu.creerLot(this.spheres, { dynamique: true });
      this.lotBatons = rendu.creerBatons(this.batons, { dynamique: true });
      this.lotFantomes = rendu.creerLot(this.fantomes, { dynamique: true, fantome: true });
      rendu.creerAtlas(Object.keys(el));
      this.etiq = rendu.creerEtiquettes(this.lot, this.spheres.map((s, k) => ({ index: k, texte: s.el })));
      this.etiq.seuil = 3;
    }

    this.etapes = this.d.etapes.map((e) => ({ ...e }));
    this.etat = { etape: -1, largeur: 4e-9, temps: 0, zoom: 1, inter: { ...INTER_DEFAUT }, plan: 0, sup: 0, question: 0 };
    this.ecran = { l: 1280, h: 720 };
    this.cleEtats = '';
    this.cible = 'a';
    this.ecartH = ECART_H;
    this.allerEtape(0);
  }

  creerMolecule(id, plan, k, role, alea, style) {
    const m = this.d.bibliotheque[id];
    const local = m.atomes.map((a) => a.pos);
    const voisins = m.atomes.map(() => []);
    for (const [i, j] of m.liaisons) { voisins[i].push(j); voisins[j].push(i); }
    const R0 = orientationSelonPlan(local, plan);
    // Rayon d'encombrement du modèle 3D : l'atome le plus éloigné du centre, dans n'importe quelle orientation,
    // plus sa boule.
    const rayon = Math.max(...local.map((p) => Math.hypot(...p)))
      + this.d.especes.C.rayon_pm * this.d.affichage.facteur_reduction + 20;
    // Demi-largeur et demi-hauteur de la formule plane (pm) : atomes écrits, plus une demi-lettre et de l'air ;
    // en écriture topologique, seuls les atomes autres que H comptent, et « OH » déborde d'une lettre.
    const ecrits = plan.filter((_, a) => style !== 'topologique' || m.atomes[a].el !== 'H');
    const demiPlan = [
      Math.max(...ecrits.map((q) => Math.abs(q[0]))) + (style === 'topologique' ? 80 : 40),
      Math.max(...ecrits.map((q) => Math.abs(q[1]))) + 40,
    ];
    let rangH = 0;
    const molecule = {
      ...m, role, paire: k, local, plan, voisins, R0, R: R0.slice(), Raff: R0.slice(), rayon, demiPlan,
      rangsH: m.atomes.map((a) => (a.el === 'H' ? rangH++ : -1)),
      phase: [alea() * 6.28, alea() * 6.28, alea() * 6.28],
      slot: [0, 0, 0], centre: [0, 0, 0], basTexte: 0, pos: local.map(() => [0, 0, 0]),
    };
    this.mols.push(molecule);
    return molecule;
  }

  get etape() { return this.etapes[this.etat.etape]; }
  get fige() { return this.etape.type === 'question'; }
  get temps2() { return false; }
  get paireCourante() {
    const k = this.etape.paire;
    return k === undefined || this.etape.cacher_molecules ? null : this.paires[k];
  }

  allerEtape(i) {
    i = borner(i, 0, this.etapes.length - 1);
    const ancienne = this.etapes[this.etat.etape];
    this.etat.etape = i;
    this.etat.lecture = false;
    const e = this.etape;
    // Interrupteurs imposés par les étapes (formule plane pendant les questions, molécules séparées en arrivant).
    const imposes = new Set(this.etapes.flatMap((x) => Object.keys(x.inter || {})));
    for (const k of imposes) this.etat.inter[k] = e.inter?.[k] ?? INTER_DEFAUT[k];
    // Nouvelle paire, ou retour à une question : les molécules reprennent leur orientation de départ.
    if (!ancienne || ancienne.paire !== e.paire || e.type === 'question') {
      for (const p of this.paires) for (const m of [p.A, p.B]) { m.R = m.R0.slice(); m.Raff = m.R0.slice(); }
    }
    // De la question à l'observation de la même paire : la formule plane se relève en modèle 3D.
    const releve = ancienne && ancienne.type === 'question' && ancienne.paire === e.paire && e.type === 'exploration';
    this.etat.plan = this.etat.inter.plane || releve ? 1 : 0;
    // Place réservée à la question (0 ou 1) : elle se libère pendant que la formule plane se relève.
    this.etat.question = this.fige || releve ? 1 : 0;
    this.etat.sup = this.etat.inter.superposer ? 1 : 0;
    this.revele = this.etat.sup >= 1;
    this.apparitionH = null;
    this.cible = 'a';
    this.majPositions();
  }

  // ---------------------------------------------------------------- géométrie
  // Disposition : les deux molécules côte à côte (l'une au-dessus de l'autre sur un écran en hauteur),
  // place pour les textes en dessous. Chaque molécule occupe un rectangle : son encombrement dans toutes
  // les orientations (modèle 3D), ou l'étendue de sa formule plane. Superposées, elles n'en font plus qu'une,
  // au centre : l'échelle grandit pendant la superposition pour qu'elle remplisse la place libre.
  // Calcul en pixels (y vers le haut, origine au centre de la vue), puis conversion en pm.
  // Renvoie la largeur du champ (m).
  disposition() {
    const { l, h } = this.ecran;
    const p = this.paireCourante || this.paires[this.paires.length - 1];
    const etroit = l < 600;
    const regle = etroit ? 54 : 70;
    const k = etroit ? 0.8 : borner((l - regle) / 2 / 260, 0.75, 1);
    this.echelleTexte = k;
    const plan = lisse(0, 1, this.etat.plan);
    const q = lisse(0, 1, this.etat.question);
    const e = lisse(0, 1, this.etat.sup);
    // Réserves (px). En haut : la question et son bouton, ou la consigne puis la conclusion (titre et
    // explication, plus haute). En bas : la barre d'échelle ; sur un téléphone, la consigne puis la conclusion,
    // qui ne prend sa place qu'avec la superposition (la vue grandit alors moins). Sur un ordinateur, la place
    // de la conclusion est réservée dès le début : la vue ne rapetisse jamais quand on superpose.
    // Sous chaque molécule : deux lignes.
    const v = this.revele ? 1 : e;
    let haut, bas;
    if (etroit) {
      haut = 12 + (Math.min(0.34 * h, 210) - 12) * q;
      const basE = 116 + (60 - 116) * q;
      bas = basE + (Math.min(270, 0.47 * h) - basE) * v;
    } else {
      const hautV = Math.min(175, 0.3 * h);
      haut = hautV + Math.max(0, Math.min(0.3 * h, 200) - hautV) * q;
      bas = Math.min(64, 0.1 * h);
    }
    const texte = 2 * 19 * k + 10;
    const demi = (m) => [m.rayon + (m.demiPlan[0] - m.rayon) * plan, m.rayon + (m.demiPlan[1] - m.rayon) * plan];
    const [wA, hA] = demi(p.A), [wB, hB] = demi(p.B);
    const rMax = Math.max(p.A.rayon, p.B.rayon);
    const dispoH = Math.max(40, h - haut - bas - texte);
    const yCentre = h / 2 - (haut + dispoH / 2);          // centre de la zone libre (px, y vers le haut)
    const xCentre = -regle / 2;
    const pxSup = Math.min((l - regle) / (2.08 * rMax), dispoH / (2.08 * rMax));
    let pxCote, slotA, slotB, basA, basB;
    if (l / h >= 0.95) {
      const ecart = (0.12 + 0.18 * plan) * Math.max(wA, wB);
      const largeur = 2 * wA + ecart + 2 * wB;
      const hMax = Math.max(hA, hB);
      pxCote = Math.min((l - regle) / (1.04 * largeur), dispoH / (2.08 * hMax));
      const xA = xCentre - (largeur / 2 - wA) * pxCote;
      slotA = [xA, yCentre];
      slotB = [xA + (wA + ecart + wB) * pxCote, yCentre];
      basA = basB = yCentre - hMax * pxCote;
    } else {
      pxCote = Math.min((l - regle) / (2.08 * Math.max(wA, wB)), Math.max(40, h - haut - bas - 2 * texte) / (1.04 * (2 * hA + 2 * hB)));
      const total = (2 * hA + 2 * hB) * pxCote + 2 * texte;
      const y0 = h / 2 - haut - Math.max(0, (h - haut - bas - total) / 2);
      slotA = [xCentre, y0 - hA * pxCote];
      basA = y0 - 2 * hA * pxCote;
      slotB = [xCentre, basA - texte - hB * pxCote];
      basB = slotB[1] - hB * pxCote;
    }
    const px = pxCote + (pxSup - pxCote) * e;
    p.A.slot = [slotA[0] / px, slotA[1] / px, 0];
    p.B.slot = [slotB[0] / px, slotB[1] / px, 0];
    p.A.basTexte = basA / px;
    p.B.basTexte = basB / px;
    this.milieu = [xCentre / px, yCentre / px, 0];
    this.basMilieu = this.milieu[1] - rMax;
    return (l / px) * PM;
  }

  // Orientation affichée de B : la sienne, puis, pendant la superposition, celle qui la pose sur A.
  rotationAfficheeB(p) {
    const e = lisse(0, 1, this.etat.sup);
    return e > 0 ? interpolerRotation(p.B.R, produit(p.A.R, p.T), e) : p.B.R;
  }

  majPositions() {
    this.ajustement = this.disposition();
    this.etat.largeur = this.ajustement / this.etat.zoom;
    const p = this.paireCourante;
    if (p) {
      const e = lisse(0, 1, this.etat.sup);
      const s = lisse(0, 1, this.etat.plan);
      p.A.centre = melanger3(p.A.slot, this.milieu, e);
      const t = appliquer(p.A.R, p.t);
      p.B.centre = melanger3(p.B.slot, [p.A.centre[0] + t[0], p.A.centre[1] + t[1], p.A.centre[2] + t[2]], e);
      p.A.Raff = p.A.R;
      p.B.Raff = this.rotationAfficheeB(p);
      for (const m of [p.A, p.B]) {
        m.pos = m.local.map((q, a) => {
          const r = appliquer(m.Raff, q);
          const pl = m.plan[a];
          return [m.centre[0] + r[0] + (pl[0] - r[0]) * s, m.centre[1] + r[1] + (pl[1] - r[1]) * s, m.centre[2] + r[2] * (1 - s)];
        });
      }
    }
    const P = this.positions;
    this.mols.forEach((m) => m.pos.forEach((q, a) => P.set(q, (m.debut + a) * 3)));
    for (const q of this.paires) q.B.pos.forEach((x, a) => this.positionsFantomes.set(x, (q.B.fantomesDebut + a) * 3));
    const E = this.extremites;
    const ecartBaton = this.d.affichage.rayon_baton_pm * this.d.affichage.facteur_reduction * 1.7;
    this.batons.forEach((b, k) => {
      const m = this.mols[b.mol];
      const A = m.pos[b.i], B = m.pos[b.j];
      let dx = 0, dy = 0, dz = 0;
      if (b.ordre > 1) {
        const n = directionDecalage(m.pos, m.voisins, b.i, b.j);
        const f = b.ordre === 2 ? (b.o - 0.5) * 2 * ecartBaton : (b.o - 1) * 2 * ecartBaton;
        dx = n[0] * f; dy = n[1] * f; dz = n[2] * f;
      }
      E.set([A[0] + dx, A[1] + dy, A[2] + dz, B[0] + dx, B[1] + dy, B[2] + dz], k * 6);
    });
    if (!this.lot) { this.majFondus(); return; }
    this.lot.majPositions(P);
    this.lotBatons.majPositions(E);
    this.lotFantomes.majPositions(this.positionsFantomes);
    this.majEtats();
  }

  // Fondu d'un H (0 visible, 1 caché) ; quand on les affiche, ils apparaissent un par un
  // (plus vite quand ils sont nombreux : 3,5 s au plus pour les 28 H d'une hormone).
  fonduH(m, a) {
    if (!this.etat.inter.hydrogenes) return 1;
    if (this.apparitionH === null) return 0;
    return 1 - lisse(0, 1, (this.etat.temps - this.apparitionH - m.rangsH[a] * this.ecartH) / DUREE_H);
  }

  get nMaxH() {
    const p = this.paireCourante;
    return p ? Math.max(p.A.compte.H || 0, p.B.compte.H || 0) : 0;
  }

  // Fondus : seule la paire courante est visible ; H masqués ; B s'efface quand elle est posée sur A,
  // et ses fantômes apparaissent à sa place.
  majFondus() {
    const p = this.paireCourante;
    const fB = lisse(0.55, 1, this.etat.sup);
    const fs = new Array(this.spheres.length).fill(1);
    const ff = new Array(this.fantomes.length).fill(1);
    if (p) {
      for (const m of [p.A, p.B]) {
        m.atomes.forEach((x, a) => {
          const h = x.el === 'H' ? this.fonduH(m, a) : 0;
          fs[m.debut + a] = Math.max(h, m.role === 'b' ? fB : 0);
          if (m.role === 'b') ff[m.fantomesDebut + a] = Math.max(h, 1 - fB);
        });
      }
    }
    this.fondus = fs;
    this.fondusFantomes = ff;
    this.fondusBatons = this.batons.map((b) => {
      const m = this.mols[b.mol];
      return Math.max(fs[m.debut + b.i], fs[m.debut + b.j]);
    });
  }

  majEtats() {
    this.majFondus();
    if (!this.lot) return;
    const cle = `${this.fondus.map((f) => f.toFixed(2)).join(',')}|${this.fondusFantomes.map((f) => f.toFixed(2)).join(',')}`;
    if (cle === this.cleEtats) return;
    this.cleEtats = cle;
    this.lot.definirEtats(this.fondus.map((f) => [f, 0, 0]));
    this.etiq.fondre(this.fondus);
    this.lotBatons.definirFondus(this.fondusBatons);
    this.lotFantomes.definirEtats(this.fondusFantomes.map((f) => [f, 0, 0]));
  }

  // Atomes de B qui tombent sur un atome du même élément de A (H comptés seulement s'ils sont affichés).
  // N'est plus affiché depuis le 24.12.2026 ; sert aux tests, pour vérifier les superpositions.
  bilanSuperposition(p = this.paireCourante) {
    if (!p) return { n: 0, total: 0 };
    const visible = (m, a) => m.atomes[a].el !== 'H' || this.etat.inter.hydrogenes;
    let n = 0, total = 0;
    p.B.atomes.forEach((_, a) => {
      if (!visible(p.B, a)) return;
      total++;
      const j = p.partenaireB[a];
      if (j >= 0 && visible(p.A, j)) n++;
    });
    return { n, total };
  }

  // ---------------------------------------------------------------- commandes
  get minimum() { return this.ajustement / 4; }
  get maximum() { return this.ajustement / 0.6; }

  zoomer(f) {
    if (this.fige) return;
    this.etat.zoom = borner(this.etat.zoom / f, 0.6, 4);
    this.etat.largeur = this.ajustement / this.etat.zoom;
  }

  definirLargeur(m) {
    if (this.fige) return;
    this.etat.zoom = borner(this.ajustement / m, 0.6, 4);
    this.etat.largeur = this.ajustement / this.etat.zoom;
  }

  basculerLecture() { this.etat.lecture = false; }

  basculer(nom) {
    const p = this.paireCourante;
    // Pendant une question, la formule plane reste affichée et les molécules restent séparées.
    if ((nom === 'superposer' || nom === 'plane') && (this.fige || !p)) return;
    // En séparant les molécules, B garde l'orientation qu'elle avait sur A : on voit les mêmes atomes côte à côte.
    const separer = (nom === 'superposer' && this.etat.inter.superposer) || (nom === 'plane' && !this.etat.inter.plane && this.etat.inter.superposer);
    if (separer) p.B.R = this.rotationAfficheeB(p);
    this.etat.inter[nom] = !this.etat.inter[nom];
    if (nom === 'superposer' && this.etat.inter.superposer) this.etat.inter.plane = false;
    if (nom === 'plane' && this.etat.inter.plane) this.etat.inter.superposer = false;
    if (nom === 'hydrogenes') {
      this.apparitionH = this.etat.inter.hydrogenes ? this.etat.temps : null;
      this.ecartH = Math.min(ECART_H, 3.5 / Math.max(1, this.nMaxH));
    }
    this.majEtats();
  }

  // Interrupteur « Agitation thermique » (26.12.2026) : coupé, les particules ne vibrent plus (structure plus lisible).
  get agitation() { return this.etat.inter.agitation === false ? 0 : 1; }

  interrupteurVisible(nom) {
    if (nom === 'agitation') return !this.fige;
    if (nom === 'superposer' || nom === 'plane') return !this.fige && !!this.paireCourante;
    return true;
  }

  get rotationPermise() { return !this.fige && !!this.paireCourante && !this.etat.inter.plane && this.etat.plan < 0.01; }

  // Quelle molécule fait-on tourner ? Celle dont le centre est le plus près du doigt ; les deux ensemble
  // quand elles sont superposées.
  saisir(x, y) {
    const p = this.paireCourante;
    if (!p) return;
    if (this.etat.sup > 0.5) { this.cible = 'ensemble'; return; }
    const d = (m) => { const q = this.camera.projeter(m.centre.map((v) => v * PM)); return Math.hypot(q.x - x, q.y - y); };
    this.cible = d(p.B) < d(p.A) ? 'b' : 'a';
  }

  tourner(dxPx, dyPx) {
    if (!this.rotationPermise) return;
    const p = this.paireCourante;
    const M = produit(rotationY(dxPx * 0.008), rotationX(dyPx * 0.008));
    if (this.cible === 'b' && this.etat.sup < 0.5) p.B.R = orthonormer(produit(M, p.B.R));
    else p.A.R = orthonormer(produit(M, p.A.R));
    this.majPositions();
  }

  cliquer() { return false; }

  get facteurTaille() { return this.d.affichage.facteur_reduction; }

  // ---------------------------------------------------------------- animation et dessin
  avancer(dt) {
    this.etat.temps += dt;
    if (this.apparitionH !== null) {
      this.majEtats();
      if (this.etat.temps - this.apparitionH > this.nMaxH * this.ecartH + DUREE_H) { this.apparitionH = null; this.majEtats(); }
    }
    let change = false;
    const ciblePlan = this.etat.inter.plane ? 1 : 0;
    if (this.etat.plan !== ciblePlan) {
      this.etat.plan = ciblePlan > this.etat.plan ? Math.min(1, this.etat.plan + dt / DUREE_PLAN) : Math.max(0, this.etat.plan - dt / DUREE_PLAN);
      change = true;
    }
    const cibleQuestion = this.fige ? 1 : 0;
    if (this.etat.question !== cibleQuestion) {
      this.etat.question = cibleQuestion > this.etat.question ? 1 : Math.max(0, this.etat.question - dt / DUREE_PLAN);
      change = true;
    }
    const cibleSup = this.etat.inter.superposer ? 1 : 0;
    if (this.etat.sup !== cibleSup) {
      const v = dt / this.d.affichage.duree_superposition_s;
      this.etat.sup = cibleSup > this.etat.sup ? Math.min(1, this.etat.sup + v) : Math.max(0, this.etat.sup - v);
      if (this.etat.sup >= 1) this.revele = true;
      change = true;
    }
    if (change) this.majPositions();
  }

  dessiner(ecran, options = {}) {
    if (ecran.l !== this.ecran.l || ecran.h !== this.ecran.h) { this.ecran = { l: ecran.l, h: ecran.h }; this.majPositions(); }
    const c = this.camera;
    c.ecran = { l: ecran.l, h: ecran.h };
    c.largeur = this.etat.largeur;
    c.centre = [0, 0, 0];
    const dpr = ecran.dpr;
    for (const ctx of [this.ctxMacro, this.ctx]) {
      if (!ctx) continue;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ecran.l, ecran.h);
    }
    if (options.fondCapture) { this.ctxMacro.fillStyle = options.fondCapture; this.ctxMacro.fillRect(0, 0, ecran.l, ecran.h); }
    const s = lisse(0, 1, this.etat.plan);
    const opaciteGl = 1 - lisse(0.75, 1, this.etat.plan);
    const r = this.rendu;
    if (r) {
      r.canvas.style.opacity = String(opaciteGl);
      this.etiq.opacite = this.etat.inter.etiquettes ? 1 : 0;
      if (opaciteGl > 0.002) {
        r.dessiner({
          base: c.base, centrePm: c.centre.map((v) => v / PM), pxParPm: c.pxParMetre * PM,
          temps: this.etat.temps * (this.d.affichage.vitesse_vibration ?? 1), amp: this.agitation * this.d.affichage.vibration_pm * (1 - s),
          facteur: this.facteurTaille, facteurBaton: this.d.affichage.facteur_reduction,
          fond: couleurRvb(options.fondCapture || this.d.affichage.fond), profondeurPm: 2e4,
        });
      }
    }
    if (s > 0.7) this.dessinerFormulesPlanes(lisse(0.7, 1, this.etat.plan));
    this.dessinerTextes();
  }

  // Formules planes : développée (tous les atomes) ou topologique (squelette en zigzag, C et H des C non écrits).
  dessinerFormulesPlanes(opacite) {
    const p = this.paireCourante;
    const ctx = this.ctx;
    if (!p || !ctx) return;
    const c = this.camera;
    const P = (q) => { const r = c.projeter(q.map((v) => v * PM)); return [r.x, r.y]; };
    const topo = p.style === 'topologique';
    const taille = borner(c.pxParMetre * PM * 48, topo ? 11 : 7, 26);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = Math.max(1.2, taille / 10);
    ctx.font = `600 ${taille}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const m of [p.A, p.B]) {
      const f = (a) => (m.atomes[a].el === 'H' ? this.fonduH(m, a) : 0);
      const ecrit = (a) => !topo || (m.atomes[a].el !== 'C' && m.atomes[a].el !== 'H');
      for (const [i, j, ordre] of m.liaisons) {
        if (topo && (m.atomes[i].el === 'H' || m.atomes[j].el === 'H')) continue;
        const fl = Math.max(f(i), f(j));
        if (fl > 0.99) continue;
        ctx.globalAlpha = opacite * (1 - fl);
        const a = P(m.pos[i]), b = P(m.pos[j]);
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
        const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
        const ra = ecrit(i) ? taille * 0.62 : 0, rb = ecrit(j) ? taille * 0.62 : 0;
        const ecart = taille * 0.22;
        const decal = ordre === 1 ? [0] : ordre === 2 ? [-ecart, ecart] : [-1.6 * ecart, 0, 1.6 * ecart];
        for (const d of decal) {
          ctx.beginPath();
          ctx.moveTo(a[0] + ux * ra + nx * d, a[1] + uy * ra + ny * d);
          ctx.lineTo(b[0] - ux * rb + nx * d, b[1] - uy * rb + ny * d);
          ctx.stroke();
        }
      }
      m.atomes.forEach((x, a) => {
        if (!ecrit(a) || f(a) > 0.99) return;
        ctx.globalAlpha = opacite * (1 - f(a));
        const q = P(m.pos[a]);
        let texte = x.el;
        if (topo) {
          // Formule topologique : les H d'un atome autre que C s'écrivent avec lui (OH, ou HO si la liaison arrive de droite).
          const nH = m.voisins[a].filter((v) => m.atomes[v].el === 'H').length;
          if (nH) {
            const lourd = m.voisins[a].find((v) => m.atomes[v].el !== 'H');
            const deDroite = lourd !== undefined && P(m.pos[lourd])[0] > q[0] + 1;
            const h = `H${nH > 1 ? formuleIndices(String(nH)) : ''}`;
            texte = deDroite ? h + x.el : x.el + h;
          }
        }
        ctx.fillStyle = this.d.especes[x.el].couleur_texte || ENCRE;
        ctx.fillText(texte, q[0], q[1]);
      });
    }
    ctx.restore();
  }

  // Sous chaque molécule : son nom (une fois superposées) ou « molécule A / B », puis la formule brute et M.
  // Superposées : légende (boules = A, contours = B), puis la formule brute et M. Pas de score de
  // ressemblance (décision de Roger du 24.12.2026) : deux molécules sont identiques ou ne le sont pas.
  dessinerTextes() {
    const p = this.paireCourante;
    const ctx = this.ctx;
    if (!p || !ctx) return;
    const c = this.camera;
    const k = this.echelleTexte ?? 1;
    const pas = 19 * k;
    const police = (t, gras) => `${gras ? '600 ' : ''}${Math.round(t * k)}px system-ui, sans-serif`;
    const nom = (m) => (this.revele ? this.texte(`nom-${m.id}`, m.nom) : this.texte(m.role === 'a' ? 'molecule-a' : 'molecule-b', m.role === 'a' ? 'molécule A' : 'molécule B'));
    const formule = (m) => `${formuleIndices(m.formule)}   M = ${m.M.toPrecision(4).replace('.', ',')} g/mol`;
    ctx.save();
    ctx.textBaseline = 'top';
    ctx.fillStyle = ENCRE;
    if (this.etat.sup < 0.5) {
      ctx.textAlign = 'center';
      for (const m of [p.A, p.B]) {
        const bas = c.projeter([m.slot[0] * PM, m.basTexte * PM, 0]);
        let y = bas.y + 6;
        ctx.font = police(15, true);
        ctx.fillText(nom(m), bas.x, y);
        y += pas + 1;
        if (this.etat.inter.formule) { ctx.font = police(14); ctx.fillText(formule(m), bas.x, y); }
      }
    } else {
      const bas = c.projeter([this.milieu[0] * PM, this.basMilieu * PM, 0]);
      let y = bas.y + 6;
      // Légende : ● A (boules et bâtons)   ◌ B (contours en tirets)
      ctx.font = police(15, true);
      const tA = nom(p.A), tB = nom(p.B), r0 = 6 * k, ecart = 26 * k;
      const largeur = 2 * (2 * r0 + 6 * k) + ctx.measureText(tA).width + ecart + ctx.measureText(tB).width;
      let x = bas.x - largeur / 2;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5A5A5A';
      ctx.beginPath(); ctx.arc(x + r0, y + pas * 0.45, r0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ENCRE;
      x += 2 * r0 + 6 * k;
      ctx.fillText(tA, x, y);
      x += ctx.measureText(tA).width + ecart;
      ctx.strokeStyle = ENCRE; ctx.lineWidth = 1.6; ctx.setLineDash([3, 2.4]);
      ctx.beginPath(); ctx.arc(x + r0, y + pas * 0.45, r0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      x += 2 * r0 + 6 * k;
      ctx.fillText(tB, x, y);
      y += pas + 1;
      ctx.textAlign = 'center';
      if (this.etat.inter.formule) { ctx.font = police(14); ctx.fillStyle = ENCRE; ctx.fillText(formule(p.A), bas.x, y); }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- textes
  texte(cle, defaut) { return this.brut ? this.brut(cle) : defaut; }

  // Avant la superposition : la consigne ; une fois les molécules posées l'une sur l'autre : le verdict.
  message() {
    const e = this.etape;
    if (e.type === 'question') return null;
    if (this.revele && e.verdict) return { cle: e.verdict, aide: e.detail };
    return e.message || null;
  }

  instrument() { return 'instrument-modele'; }
  get cleEquation() { return null; }
  lignesCompteurs() { return { cle: '', lignes: [] }; }
}
