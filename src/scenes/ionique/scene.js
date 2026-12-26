// Scène « Du transfert d'électrons au réseau » (fiche L-B, corrigée par la révision du 16.11.2026).
// Temps 1 : question ; le sodium cède son électron de valence au chlore (notation de Lewis autour des boules,
// flèche, tailles qui changent, attraction) ; le calcium en cède un à chacun de deux atomes de chlore.
// Temps 2 : question ; des milliers d'ions s'empilent autour de la première paire ; voisins de chaque ion ;
// mise en commun. Ce module ne crée pas d'interface : il calcule l'état et dessine.

import { Camera } from '../../moteur/camera.js';
import { baseDepuisVisee, interpolerBase, tourner, lisse, borner, couleurRvb, melanger, scalaire } from '../../moteur/vec.js';
import { aleatoire, espece } from '../nacl/reseau.js';

const PM = 1e-12;
const ENCRE = '#1F2A37';
const ROUGE = '#C0392B';
const ELECTRON = '#0B6E7A';
const COTES = { droite: 0, haut: Math.PI / 2, gauche: Math.PI, bas: -Math.PI / 2 };
const ECART_LEWIS = 12; // px entre le bord de la boule et les points ou traits de la notation de Lewis
const MARGE_LEWIS = 28; // px de marge autour des boules au temps 1 (notation de Lewis, flèches)
const log = Math.log;

// Temps 1 : vue de face (la notation de Lewis est plane). Temps 2 : le cristal vu en coin, la paire à peu près
// horizontale.
export const BASE_FACE = baseDepuisVisee([0, 0, -1], [0, 1, 0]);
export const BASE_CRISTAL = baseDepuisVisee([-0.32, -0.42, -0.85], [0, 1, 0]);

const tel = (ecran) => ecran.l <= 640;

export class SceneIonique {
  constructor(donnees, rendu, ctxMacro, ctxDessus) {
    this.d = donnees;
    this.rendu = rendu;
    this.ctxMacro = ctxMacro;
    this.ctx = ctxDessus || null;
    this.camera = new Camera();
    this.camera.base = BASE_FACE;
    this.ecran = { l: 1000, h: 650 };
    const esp = this.d.especes;
    const alea = aleatoire(2032);
    const phase = () => [alea() * 6.283, alea() * 6.283, alea() * 6.283];
    const sphere = (pos, e) => ({ pos: pos.slice(), rayon: esp[e].rayon_pm, couleur: couleurRvb(esp[e].couleur), phase: phase() });
    if (rendu) rendu.creerAtlas([...new Set(Object.values(esp).map((e) => e.etiquette))]);
    const jeu = (lot, textes) => {
      const j = rendu.creerEtiquettes(lot, textes.map((texte, index) => ({ index, texte })));
      j.seuil = 10; // px : au-dessous, l'étiquette déborderait de la boule
      return j;
    };

    // ---- temps 1 : un groupe d'atomes par transfert (NaCl, CaCl₂)
    this.groupes = {};
    for (const [nom, t] of Object.entries(this.d.transferts)) {
      const spheres = t.atomes.map((a) => sphere([a.x0, 0, 0], a.espece));
      const g = { nom, t, pos: new Float32Array(spheres.length * 3), rayons: spheres.map((s) => s.rayon) };
      if (rendu) {
        g.lot = rendu.creerLot(spheres, { dynamique: true });
        g.etiqAtomes = jeu(g.lot, t.atomes.map((a) => esp[a.espece].etiquette));
        g.etiqIons = jeu(g.lot, t.atomes.map((a) => esp[a.ion].etiquette));
      }
      this.groupes[nom] = g;
    }

    // ---- temps 2 : cristal de n × n × n ions ; la paire du temps 1 en son centre, aux mêmes positions.
    const c = this.d.cristal;
    const n = c.ions_par_arete;
    this.dS = c.arete_pm / 2;
    const [pa, pb] = c.paire;
    this.cristal = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
      this.cristal.push({ i, j, k, espece: espece(i, j, k, c.ion_au_coin), pos: [(i - pa[0] - 0.5) * this.dS, (j - pa[1]) * this.dS, (k - pa[2]) * this.dS] });
    }
    const indice = new Map(this.cristal.map((x, q) => [`${x.i},${x.j},${x.k}`, q]));
    this.paire = [indice.get(pa.join(',')), indice.get(pb.join(','))];
    // Voisins : les 6 ions à une demi-arête (le long des trois axes).
    this.voisins = this.cristal.map((x) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
      .map(([a, b, e]) => indice.get(`${x.i + a},${x.j + b},${x.k + e}`)).filter((q) => q !== undefined));
    // Arrivées : de l'intérieur vers l'extérieur (distance au milieu de la paire), chacune d'une direction un peu
    // au hasard, vers l'extérieur.
    const alea2 = aleatoire(77);
    const rMax = Math.max(...this.cristal.map((x) => Math.hypot(...x.pos)));
    const [t0, t1] = c.construction;
    this.vols = this.cristal.map((x, q) => {
      if (this.paire.includes(q)) return { debut: -Infinity, de: x.pos.slice() };
      const r = Math.hypot(...x.pos);
      const debut = Math.max(t0, t0 + (t1 - t0) * (r / rMax) + (alea2() - 0.5) * 0.25);
      const u = x.pos.map((v) => v / r);
      let dir = u.map((v) => v + 0.6 * (alea2() - 0.5));
      const nd = Math.hypot(...dir);
      dir = dir.map((v) => v / nd);
      return { debut, de: x.pos.map((v, k) => v + dir[k] * c.depart_pm) };
    });
    this.posCristal = new Float32Array(this.cristal.length * 3);
    this.etatsCristal = this.cristal.map(() => [1, 0, 0]);
    this.fondusEtiq = new Array(this.cristal.length).fill(1);
    if (rendu) {
      this.lotCristal = rendu.creerLot(this.cristal.map((x) => sphere(x.pos, x.espece)), { dynamique: true });
      this.etiqCristal = jeu(this.lotCristal, this.cristal.map((x) => esp[x.espece].etiquette));
    }

    this.etapes = this.d.etapes.map((e) => ({ ...e }));
    this.etat = {
      etape: 0,
      largeur: 2e-9,
      temps: 0,
      tc: 0,
      lecture: false,
      zoomManuel: false,
      inter: { etiquettes: true, voisins: false, compteurs: true, tailles: false, agitation: true },
      centre: [0, 0, 0],
      ajuster: true,
    };
    // Réglages propres à chaque temps : au temps 1, étiquettes et compteur d'électrons allumés.
    this.reglagesTemps = { 1: { etiquettes: true, compteurs: true }, 2: { etiquettes: true, compteurs: false } };
    this.selection = this.paire[0];
    this.voisinsVus = false;
    this.cadres = null;
    this.appliquer();
  }

  get etape() { return this.etapes[this.etat.etape]; }
  get fige() { return this.etape.type === 'question'; }
  get temps2() { return this.etape.temps === 2; }
  get groupe() { return this.groupes[this.etape.transfert || 'nacl']; }
  get finCristal() { return this.etapes.find((e) => e.id === 'reseau').fin; }

  // Temps de la construction du cristal pour l'étape courante.
  get tcCristal() {
    const e = this.etape;
    if (e.id === 'question-2') return 0;
    if (e.type === 'choregraphie') return this.etat.tc;
    return this.finCristal;
  }

  // ---------------------------------------------------------------- navigation
  allerEtape(i) {
    i = borner(i, 0, this.etapes.length - 1);
    const e = this.etapes[i];
    const precedent = this.etape;
    this.etat.etape = i;
    this.etat.lecture = false;
    this.etat.zoomManuel = false;
    if (e.temps !== precedent.temps) {
      const inter = this.etat.inter;
      this.reglagesTemps[precedent.temps] = { etiquettes: inter.etiquettes, compteurs: inter.compteurs };
      Object.assign(inter, this.reglagesTemps[e.temps]);
    }
    this.etat.tc = e.type === 'choregraphie' ? e.debut : 0;
    if (e.type === 'choregraphie') this.etat.lecture = true;
    if (e.temps === 1 || e.type === 'question' || precedent.temps !== 2) this.camera.base = e.temps === 1 ? BASE_FACE : BASE_CRISTAL;
    if (e.id === 'voisins' && !this.voisinsVus) {
      this.voisinsVus = true;
      this.etat.inter.voisins = true;
      this.selection = this.paire[0];
    }
    // Cadrage : recalculé à chaque étape, sauf de la construction aux voisins (on garde la vue).
    this.etat.ajuster = !(e.id === 'voisins' && precedent.id === 'reseau');
    this.appliquer();
  }

  // Cadrage selon l'écran, dans la partie que ne couvrent ni la question, ni le message, ni les compteurs, ni la
  // règle (réserves en pixels, ordinateur / téléphone, données par l'étape).
  cadrer(points, margePm, margePx, base, e, ecran) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of points) {
      const x = scalaire(p, base.droite), y = scalaire(p, base.haut);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    x0 -= margePm; x1 += margePm; y0 -= margePm; y1 += margePm;
    const t = tel(ecran) ? 1 : 0;
    const haut = Math.min((e.reserve_haut_px || [110, 20])[t], 0.6 * ecran.h) + margePx;
    const bas = (e.reserve_bas_px || [50, 120])[t] + margePx;
    const gauche = 16 + margePx, droite = (t ? 100 : 140) + margePx;
    const aw = Math.max(100, ecran.l - gauche - droite), ah = Math.max(80, ecran.h - haut - bas);
    let k = Math.min(aw / (x1 - x0), ah / (y1 - y0));
    const largeur = borner(ecran.l / k * PM, e.min_m ?? 8e-10, e.max_m ?? 2e-8);
    k = ecran.l / (largeur / PM);
    const cx = (x0 + x1) / 2 - (gauche + aw / 2 - ecran.l / 2) / k;
    const cy = (y0 + y1) / 2 + (haut + ah / 2 - ecran.h / 2) / k;
    return { largeur, centre: [0, 1, 2].map((q) => base.droite[q] * cx + base.haut[q] * cy) };
  }

  ajusterLargeur(ecran) {
    this.etat.ajuster = false;
    const e = this.etape;
    const esp = this.d.especes;
    if (!this.temps2) {
      // Les atomes au départ et les ions à la fin, avec leurs deux tailles.
      const t = this.groupe.t;
      const pts = [];
      for (const a of t.atomes) {
        const r = Math.max(esp[a.espece].rayon_pm, esp[a.ion].rayon_pm);
        for (const x of [a.x0, a.x1]) pts.push([x - r, -r, 0], [x + r, r, 0]);
      }
      const c = this.cadrer(pts, 0, MARGE_LEWIS, BASE_FACE, e, ecran);
      this.etat.largeur = c.largeur;
      this.etat.centre = c.centre;
      return;
    }
    // Temps 2 : la paire (vraie taille) au début de la construction, le cristal entier à la fin.
    const base = this.camera.base;
    const pts = this.paire.map((q) => this.cristal[q].pos);
    const choreo = this.etapes.find((x) => x.id === 'reseau');
    const paire = this.cadrer(pts, 200, 10, base, e.id === 'question-2' ? e : choreo, ecran);
    const coins = [];
    for (const q of [0, this.cristal.length - 1]) coins.push(this.cristal[q].pos);
    const [a, b] = coins;
    const huit = [];
    for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) huit.push([x, y, z]);
    const cristal = this.cadrer(huit, 120, 0, base, e.id === 'reseau' || e.id === 'question-2' ? choreo : e, ecran);
    // Fin de la construction : retour sur la paire et ses voisins (les autres ions pâlissent).
    const m = this.cristal[this.paire[0]].pos.map((v, q) => (v + this.cristal[this.paire[1]].pos[q]) / 2);
    const bloc = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) bloc.push([m[0] + x * 1.7 * this.dS, m[1] + y * 1.3 * this.dS, m[2] + z * 1.3 * this.dS]);
    const zoom = this.cadrer(bloc, 0, 0, base, e.id === 'voisins' ? e : choreo, ecran);
    this.cadres = { paire, cristal, zoom };
    const c = e.id === 'question-2' || e.type === 'choregraphie' ? paire : e.id === 'voisins' ? zoom : cristal;
    this.etat.largeur = c.largeur;
    this.etat.centre = c.centre;
  }

  get minimum() { return this.etape.min_m ?? 8e-10; }
  get maximum() { return this.etape.max_m ?? 2e-8; }

  zoomer(facteur) {
    if (this.fige) return;
    this.etat.largeur = borner(this.etat.largeur * facteur, this.minimum, this.maximum);
    this.etat.zoomManuel = true;
  }

  definirLargeur(m) {
    if (this.fige) return;
    this.etat.largeur = borner(m, this.minimum, this.maximum);
    this.etat.zoomManuel = true;
  }

  basculerLecture() {
    const e = this.etape;
    if (this.fige || e.type !== 'choregraphie') { this.etat.lecture = false; return; }
    if (!this.etat.lecture && this.etat.tc >= e.fin - 1e-6) { this.etat.tc = e.debut; this.etat.zoomManuel = false; }
    this.etat.lecture = !this.etat.lecture;
  }

  basculer(nom) {
    this.etat.inter[nom] = !this.etat.inter[nom];
    this.appliquer();
  }

  // Interrupteur « Agitation thermique » (26.12.2026) : coupé, les particules ne vibrent plus (structure plus lisible).
  get agitation() { return this.etat.inter.agitation === false ? 0 : 1; }

  interrupteurVisible(nom) {
    const e = this.etape;
    if (!this.temps2) return nom === 'etiquettes' || nom === 'compteurs';
    if (nom === 'agitation') return !this.fige;
    if (nom === 'voisins') return e.id === 'voisins' || e.id === 'mise-en-commun';
    if (nom === 'tailles') return e.id !== 'question-2';
    return true;
  }

  get rotationPermise() { return this.temps2 && !this.fige; }

  tourner(dxPx, dyPx) {
    if (!this.rotationPermise) return;
    const a = 0.008;
    let { droite, haut, avant } = this.camera.base;
    avant = tourner(avant, haut, -dxPx * a); droite = tourner(droite, haut, -dxPx * a);
    avant = tourner(avant, droite, -dyPx * a); haut = tourner(haut, droite, -dyPx * a);
    this.camera.base = interpolerBase({ droite, haut, avant }, { droite, haut, avant }, 0);
  }

  // Toucher un ion du cristal le choisit et montre ses voisins.
  cliquer(x, y) {
    const e = this.etape;
    if (e.id !== 'voisins') return false;
    const k = this.camera.pxParMetre * PM;
    let meilleur = -1, zMin = Infinity;
    const P = this.posCristal;
    for (let q = 0; q < this.cristal.length; q++) {
      const p = this.camera.projeter([P[q * 3] * PM, P[q * 3 + 1] * PM, P[q * 3 + 2] * PM]);
      const r = Math.max(10, this.d.especes[this.cristal[q].espece].rayon_pm * this.facteurTaille * k);
      if (Math.hypot(p.x - x, p.y - y) <= r && p.z < zMin) { zMin = p.z; meilleur = q; }
    }
    if (meilleur < 0) return false;
    this.selection = meilleur;
    this.etat.inter.voisins = true;
    this.appliquer();
    return true;
  }

  get facteurTaille() {
    const e = this.etape;
    if (!this.temps2 || e.id === 'question-2') return 1;
    const reduit = this.d.affichage.facteur_reduction;
    if (this.etat.inter.tailles) return 1;
    if (e.id === 'reseau') return 1 + (reduit - 1) * lisse(this.d.cristal.reduction[0], this.d.cristal.reduction[1], this.etat.tc);
    return reduit;
  }

  // ---------------------------------------------------------------- transferts (temps 1)
  // État d'un transfert au temps tc : avancement de chaque électron (0 avant le départ, 1 arrivé), changement de
  // taille m (0 atome, 1 ion), rapprochement a.
  etatTransfert(t, tc) {
    return {
      electrons: t.electrons.map((ev) => borner((tc - ev.t[0]) / (ev.t[1] - ev.t[0]), 0, 1)),
      m: lisse(t.morph[0], t.morph[1], tc),
      a: lisse(t.attraction[0], t.attraction[1], tc),
    };
  }

  appliquerTransfert(g, tc) {
    const s = this.etatTransfert(g.t, tc);
    const esp = this.d.especes;
    g.t.atomes.forEach((a, q) => {
      g.pos[q * 3] = a.x0 + (a.x1 - a.x0) * s.a; g.pos[q * 3 + 1] = 0; g.pos[q * 3 + 2] = 0;
      g.rayons[q] = esp[a.espece].rayon_pm + (esp[a.ion].rayon_pm - esp[a.espece].rayon_pm) * s.m;
    });
    g.etat = s;
    if (g.lot) {
      g.lot.majPositions(g.pos);
      g.lot.majRayons(g.rayons);
      g.etiqAtomes.majRayons(g.rayons);
      g.etiqIons.majRayons(g.rayons);
    }
  }

  // Notation de Lewis de chaque atome à l'instant : un point s'en va avec son électron ; un point qui reçoit un
  // électron devient un trait (doublet).
  marques(g) {
    const s = g.etat;
    const m = g.t.atomes.map((a) => ({ ...a.lewis }));
    g.t.electrons.forEach((ev, k) => {
      if (s.electrons[k] > 0) delete m[ev.de[0]][ev.de[1]];
      if (s.electrons[k] >= 1) m[ev.vers[0]][ev.vers[1]] = 'trait';
    });
    return m;
  }

  // ---------------------------------------------------------------- cristal (temps 2)
  appliquerCristal(tc) {
    const c = this.d.cristal;
    const e = this.etape;
    const P = this.posCristal;
    const E = this.etatsCristal;
    const voisins = e.id === 'voisins' && this.etat.inter.voisins;
    const marques = new Set(voisins ? [this.selection, ...this.voisins[this.selection]] : this.paire);
    // Fin de la construction : les autres ions pâlissent, pour retrouver la paire du départ.
    const pale = voisins ? 0.88 : e.id === 'reseau' ? 0.88 * lisse(c.attenuation[0], c.attenuation[1], tc) : 0;
    for (let q = 0; q < this.cristal.length; q++) {
      const v = this.vols[q], x = this.cristal[q].pos;
      const u = (tc - v.debut) / c.vol_s;
      let f;
      if (u <= 0) { f = 1; for (let k = 0; k < 3; k++) P[q * 3 + k] = v.de[k]; }
      else {
        const w = 1 - (1 - Math.min(1, u)) ** 3;
        for (let k = 0; k < 3; k++) P[q * 3 + k] = v.de[k] + (x[k] - v.de[k]) * w;
        f = 1 - Math.min(1, u / 0.25);
      }
      const marque = marques.has(q);
      // Les ions pâlis deviennent aussi transparents : ils ne cachent plus les ions marqués placés derrière eux.
      E[q][0] = marque ? f : Math.max(f, 0.72 * pale / 0.88);
      E[q][1] = marque ? 0 : pale;
      E[q][2] = marque && e.id !== 'question-2' ? 1 : 0;
      this.fondusEtiq[q] = Math.max(f, marque ? 0 : pale * 1.2);
    }
    if (this.lotCristal) {
      this.lotCristal.majPositions(P);
      this.lotCristal.definirEtats(E);
      this.etiqCristal.fondre(this.fondusEtiq);
    }
  }

  // Ions déjà arrivés dans le cristal.
  arrives(tc = this.tcCristal) {
    let na = 0, cl = 0;
    this.cristal.forEach((x, q) => {
      if (tc - this.vols[q].debut >= this.d.cristal.vol_s * 0.25) { if (x.espece === 'Na+') na++; else cl++; }
    });
    return { na, cl, tout: na + cl === this.cristal.length };
  }

  appliquer() {
    if (this.temps2) this.appliquerCristal(this.tcCristal);
    else this.appliquerTransfert(this.groupe, this.etat.tc);
    this.tcApplique = this.etat.tc;
  }

  // ---------------------------------------------------------------- animation
  avancer(dt) {
    const e = this.etape;
    if (!this.fige) this.etat.temps += dt;
    if (e.type === 'choregraphie' && this.etat.lecture) {
      this.etat.tc += dt;
      if (this.etat.tc >= e.fin) { this.etat.tc = e.fin; this.etat.lecture = false; }
    }
    // Construction : la vue s'élargit de la paire au cristal entier (sauf si l'on a zoomé soi-même).
    // Construction : la vue s'élargit de la paire au cristal entier, puis revient sur la paire quand les autres
    // ions pâlissent (sauf si l'on a zoomé soi-même).
    if (e.id === 'reseau' && this.cadres && !this.etat.zoomManuel) {
      const c = this.d.cristal;
      const s1 = lisse(c.reduction[0], c.construction[1] + 0.8, this.etat.tc);
      const s2 = lisse(c.attenuation[0] - 0.2, c.attenuation[1], this.etat.tc);
      const { paire, cristal, zoom } = this.cadres;
      const l1 = log(paire.largeur) + (log(cristal.largeur) - log(paire.largeur)) * s1;
      this.etat.largeur = Math.exp(l1 + (log(zoom.largeur) - l1) * s2);
      this.etat.centre = melanger(melanger(paire.centre, cristal.centre, s1), zoom.centre, s2);
    }
    if (this.etat.tc !== this.tcApplique) this.appliquer();
  }

  // ---------------------------------------------------------------- dessin
  dessiner(ecran, options = {}) {
    this.ecran = ecran;
    if (this.etat.ajuster) this.ajusterLargeur(ecran);
    const c = this.camera;
    c.ecran = { l: ecran.l, h: ecran.h };
    c.largeur = this.etat.largeur;
    c.centre = this.etat.centre.map((v) => v * PM);
    const fond = this.d.affichage.fond;
    const dpr = ecran.dpr || 1;
    for (const ctx of [this.ctxMacro, this.ctx]) {
      if (!ctx) continue;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ecran.l, ecran.h);
    }
    if (this.ctxMacro && options.fondCapture) { this.ctxMacro.fillStyle = options.fondCapture; this.ctxMacro.fillRect(0, 0, ecran.l, ecran.h); }
    const r = this.rendu;
    if (r) {
      r.canvas.style.opacity = '1';
      const t2 = this.temps2;
      for (const g of Object.values(this.groupes)) g.lot.visible = !t2 && g === this.groupe;
      this.lotCristal.visible = t2;
      const lab = this.etat.inter.etiquettes ? 1 : 0;
      for (const g of Object.values(this.groupes)) {
        const m = g.etat ? g.etat.m : 0;
        g.etiqAtomes.opacite = lab * (1 - lisse(0.3, 0.6, m));
        g.etiqIons.opacite = lab * lisse(0.4, 0.7, m);
      }
      this.etiqCristal.opacite = lab;
      r.dessiner({
        base: c.base,
        centrePm: this.etat.centre,
        pxParPm: c.pxParMetre * PM,
        temps: this.etat.temps * (this.d.affichage.vitesse_vibration ?? 1),
        // Temps 1 : pas d'agitation, la notation de Lewis est dessinée autour des boules immobiles.
        amp: t2 ? this.agitation * this.d.affichage.vibration_pm : 0,
        facteur: this.facteurTaille,
        facteurBaton: 1,
        fond: couleurRvb(options.fondCapture || fond),
        profondeurPm: 4e4,
        brume: t2 ? [-0.3 * c.largeur / PM, 0.6 * c.largeur / PM, 0.45] : [0, 1, 0],
      });
    }
    if (this.ctx && !this.temps2) this.dessinerLewis(this.groupe);
  }

  ecranDe(p) {
    const q = this.camera.projeter(p.map((v) => v * PM));
    return [q.x, q.y];
  }

  // Notation de Lewis autour des boules (point : électron célibataire ; trait : doublet), électrons en route et
  // flèches de transfert, comme celles de l'activité.
  dessinerLewis(g) {
    const ctx = this.ctx;
    const k = this.camera.pxParMetre * PM;
    const s = g.etat;
    const t = g.t;
    const centre = (q) => this.ecranDe([g.pos[q * 3], 0, 0]);
    const rayon = (q) => g.rayons[q] * k;
    const point = (q, cote) => {
      const c = centre(q), a = COTES[cote], d = rayon(q) + ECART_LEWIS;
      return [c[0] + Math.cos(a) * d, c[1] - Math.sin(a) * d];
    };
    ctx.save();
    ctx.lineCap = 'round';
    // Notation de Lewis : seulement tant que l'on suit les électrons (elle s'efface quand les ions se rapprochent).
    const aLewis = 1 - lisse(t.attraction[0], t.attraction[0] + 0.6, this.etat.tc);
    if (aLewis > 0.01) {
      ctx.globalAlpha = aLewis;
      this.marques(g).forEach((m, q) => {
        for (const [cote, sorte] of Object.entries(m)) {
          const p = point(q, cote), a = COTES[cote];
          ctx.fillStyle = ENCRE;
          ctx.strokeStyle = ENCRE;
          if (sorte === 'point') { ctx.beginPath(); ctx.arc(p[0], p[1], 3.6, 0, Math.PI * 2); ctx.fill(); }
          else {
            const tx = -Math.sin(a), ty = -Math.cos(a); // direction tangente à l'écran
            ctx.lineWidth = 3.2;
            ctx.beginPath(); ctx.moveTo(p[0] - tx * 9, p[1] - ty * 9); ctx.lineTo(p[0] + tx * 9, p[1] + ty * 9); ctx.stroke();
          }
        }
      });
    }
    // Électrons en route et flèches : arc au-dessus des atomes.
    const aFleche = 1 - lisse(t.morph[1], t.morph[1] + 0.8, this.etat.tc);
    t.electrons.forEach((ev, n) => {
      const p = s.electrons[n];
      if (p <= 0 || aFleche <= 0.01) return;
      const A = point(ev.de[0], ev.de[1]), B = point(ev.vers[0], ev.vers[1]);
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 0.55 * L - 20];
      const bez = (u) => [(1 - u) ** 2 * A[0] + 2 * u * (1 - u) * C[0] + u * u * B[0], (1 - u) ** 2 * A[1] + 2 * u * (1 - u) * C[1] + u * u * B[1]];
      ctx.globalAlpha = aFleche;
      ctx.strokeStyle = ROUGE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const N = 40;
      for (let i = 0; i <= N; i++) { const q = bez(p * i / N); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      ctx.stroke();
      // Pointe de flèche au bout du tracé.
      const fin = bez(p), avant = bez(Math.max(0, p - 0.04));
      const dx = fin[0] - avant[0], dy = fin[1] - avant[1], dl = Math.hypot(dx, dy) || 1;
      const ux = dx / dl, uy = dy / dl;
      if (p > 0.08) {
        ctx.fillStyle = ROUGE;
        ctx.beginPath();
        ctx.moveTo(fin[0] + ux * 3, fin[1] + uy * 3);
        ctx.lineTo(fin[0] - ux * 11 - uy * 6, fin[1] - uy * 11 + ux * 6);
        ctx.lineTo(fin[0] - ux * 11 + uy * 6, fin[1] - uy * 11 - ux * 6);
        ctx.closePath();
        ctx.fill();
      }
      // L'électron lui-même, tant qu'il voyage.
      if (p < 1) {
        const q = bez(p);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(q[0], q[1], 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ELECTRON;
        ctx.beginPath(); ctx.arc(q[0], q[1], 4.6, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
  }

  // ---------------------------------------------------------------- textes
  message() {
    const e = this.etape;
    const tc = this.etat.tc;
    const parTemps = (ms) => { const m = ms.find((x) => tc >= x.de - 1e-9 && tc < x.a); return (m || ms[ms.length - 1]).texte; };
    if (e.type === 'choregraphie') return parTemps(e.id === 'reseau' ? this.d.cristal.messages : this.groupe.t.messages);
    if (e.id === 'voisins') {
      if (!this.etat.inter.voisins) return { cle: 'message-cristal', aide: 'aide-voisins' };
      return { cle: this.cristal[this.selection].espece === 'Na+' ? 'message-voisins-na' : 'message-voisins-cl', aide: 'aide-voisins' };
    }
    return null;
  }

  instrument() { return 'instrument-modele'; }

  get cleEquation() { return null; }

  // Compteurs : électrons cédés et captés (temps 1) ; ions du cristal (temps 2).
  lignesCompteurs(t) {
    const esp = this.d.especes;
    if (!this.temps2) {
      const s = this.groupe.etat;
      const cedes = s.electrons.filter((p) => p > 0).length, captes = s.electrons.filter((p) => p >= 1).length;
      return {
        cle: `t1|${this.groupe.nom}|${cedes}|${captes}`,
        lignes: [
          { couleur: ELECTRON, texte: t('compteur-cedes'), valeur: cedes },
          { couleur: ELECTRON, texte: t('compteur-captes'), valeur: captes },
          { texte: t('compteur-charge'), valeur: 0 },
        ],
      };
    }
    const a = this.arrives();
    const lignes = [
      { couleur: esp['Na+'].couleur, texte: esp['Na+'].etiquette, valeur: a.na },
      { couleur: esp['Cl-'].couleur, texte: esp['Cl-'].etiquette, valeur: a.cl },
    ];
    if (a.tout) lignes.push({ texte: t('compteur-charge'), valeur: a.na - a.cl });
    return { cle: `t2|${a.na}|${a.cl}`, lignes };
  }
}
