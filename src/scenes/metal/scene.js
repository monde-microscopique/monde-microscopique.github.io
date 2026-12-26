// Scène du métal (fiche L-E) : le cuivre, du fil aux atomes ; les électrons mobiles ; une couche qui glisse.
// Temps 1 : question, zoom continu du fil de cuivre aux couches d'atomes, exploration (cations Cu⁺ dans le nuage
// d'électrons mobiles, courant). Temps 2 : question, glissement de la moitié du haut d'un cristal de cuivre et
// d'un cristal de sel, côte à côte ; mise en commun. Ce module ne crée pas d'interface : il calcule l'état et dessine.

import { Camera } from '../../moteur/camera.js';
import { baseDepuisVisee, interpolerBase, tourner, lisse, borner, couleurRvb, melanger, scalaire } from '../../moteur/vec.js';
import { aleatoire } from '../nacl/reseau.js';
import { parametresCuivre, blocCuivre, surfaceCuivre, trancheCuivre, trancheSel, creerNuage, positionsNuage, attenuationsNuage } from './reseau.js';
import { dessinerFil, dessinerEncart as dessinerEncartMacro, calculerGrains, calculerMarches } from './macro.js';

const PM = 1e-12;
const SEUIL_ROTATION_ZOOM = 3.6e-9; // m : au-dessous, la surface autour du bloc a disparu ; on peut tourner
const DUREE_BASCULE = 1.6;          // s : passage de la vue de dessus à la vue oblique
const ENCRE = '#1F2A37';
const LEGENDES_PX = 44; // deux lignes de légende sous les cristaux du temps 2
const log10 = Math.log10;

// Vues : de dessus (le fil est posé sur la table, axe x) ; oblique (le bloc d'atomes, couches horizontales) ;
// de face, un peu de haut (les deux cristaux côte à côte, le plan de glissement horizontal).
export const BASE_DESSUS = baseDepuisVisee([0, 0, -1], [0, 1, 0]);
export const BASE_OBLIQUE = baseDepuisVisee([0.3, 0.62, -0.72], [0, 0, 1]);
export const BASE_COTE = baseDepuisVisee([0.1, 1, -0.3], [0, 0, 1]);

export class SceneMetal {
  constructor(donnees, rendu, ctxMacro, ctxDessus) {
    this.d = donnees;
    this.rendu = rendu;
    this.ctxMacro = ctxMacro;
    this.ctx = ctxDessus || null;
    this.camera = new Camera();
    this.camera.base = BASE_DESSUS;
    this.ecran = { l: 1000, h: 650 };
    this.grains = calculerGrains();
    this.marches = calculerMarches();

    const cu = this.d.cuivre, sel = this.d.sel, nu = this.d.nuage, esp = this.d.especes;
    const { b, d } = parametresCuivre(cu.arete_pm);
    this.b = b;
    this.dc = d;
    const alea = aleatoire(2031);
    const phase = () => [alea() * 6.283, alea() * 6.283, alea() * 6.283];
    const sphere = (pos, e) => ({ pos: pos.slice(), rayon: esp[e].rayon_pm, couleur: couleurRvb(esp[e].couleur), phase: phase() });
    const mg = b / 2;

    // ---- temps 1 : bloc de cuivre (exploré), couches du dessus prolongées autour (pendant le zoom),
    // nuage d'électrons mobiles du bloc (une tache par atome : chaque atome de cuivre libère un électron).
    const [X, Y] = cu.bloc_pm;
    this.X = X;
    this.Y = Y;
    this.bloc = blocCuivre(cu.arete_pm, X, Y, cu.couches_bloc);
    this.surface = surfaceCuivre(cu.arete_pm, cu.surface_rayon_pm, X, Y, cu.couches_bloc, cu.couches_surface);
    this.zBas = -(cu.couches_bloc - 1) * d;
    this.centreBloc = [0, 0, this.zBas / 2];
    this.nuageBloc = creerNuage(Math.round(this.bloc.length * nu.par_atome), [-X / 2 - mg, -Y / 2 - mg, this.zBas - d / 2], [X / 2 + mg, Y / 2 + mg, d / 2],
      7, nu.vitesse_pm_s, { rebond: [false, false, true], fondre: { x: true, y: true, zBas: true, zHaut: true } });

    // ---- temps 2 : tranche de cuivre à gauche, tranche de sel à droite, centrées ensemble (glissements compris).
    const [Xt, Yt] = cu.tranche_pm;
    const dSel = sel.arete_pm / 2;
    this.dSel = dSel;
    const W2 = (sel.ions[0] - 1) * dSel;
    const G = this.d.glissement.ecart_pm;
    this.xCu = -(b + G + W2 + dSel) / 2;
    this.xSel = this.xCu + Xt / 2 + b + G + W2 / 2;
    this.Xt = Xt;
    this.W2 = W2;
    this.trCu = trancheCuivre(cu.arete_pm, Xt, Yt, cu.couches_tranche).map((a) => ({ ...a, pos: [a.pos[0] + this.xCu, a.pos[1], a.pos[2]] }));
    this.trSel = trancheSel(sel.arete_pm, ...sel.ions).map((a) => ({ ...a, pos: [a.pos[0] + this.xSel, a.pos[1], a.pos[2]] }));
    this.indexSel = new Map(this.trSel.map((a, k) => [`${a.i},${a.j},${a.k}`, k]));
    this.zHautCu = (cu.couches_tranche - 1) * d / 2;
    this.zHautSel = (sel.ions[2] - 1) * dSel / 2;
    this.nBas = this.trCu.filter((a) => !a.haut).length;
    // Nuage de la tranche : dessiné devant les boules (voile), sans estompage à l'avant et à l'arrière, où une tache
    // qui reparaît de l'autre côté ne change rien à l'image.
    const xMin = this.xCu - Xt / 2 - mg, xMax = this.xCu + Xt / 2 + mg;
    this.nuageBas = creerNuage(this.nBas, [xMin, -mg, -this.zHautCu - d / 2], [xMax, Yt + mg, 0], 8, nu.vitesse_pm_s,
      { rebond: [false, false, true], fondre: { x: true, zBas: true } });
    this.nuageHaut = creerNuage(this.trCu.length - this.nBas, [xMin, -mg, 0], [xMax, Yt + mg, this.zHautCu + d / 2], 9, nu.vitesse_pm_s,
      { rebond: [false, false, true], fondre: { x: true, zHaut: true } });

    this.posTrCu = new Float32Array(this.trCu.length * 3);
    this.posTrSel = new Float32Array(this.trSel.length * 3);
    this.posNuageBloc = new Float32Array(this.nuageBloc.taches.length * 3);
    this.posNuageTr = new Float32Array(this.trCu.length * 3);
    this.etatsNuageBloc = this.nuageBloc.taches.map(() => [0, 0, 0]);
    this.etatsNuageTr = this.trCu.map(() => [0, 0, 0]);

    if (rendu) {
      this.lotSurface = rendu.creerLot(this.surface.map((a) => sphere(a.pos, 'Cu+')));
      this.lotBloc = rendu.creerLot(this.bloc.map((a) => sphere(a.pos, 'Cu+')));
      const tache = () => ({ pos: [0, 0, 0], rayon: esp['e-'].rayon_pm, couleur: couleurRvb(esp['e-'].couleur), phase: phase() });
      this.lotNuageBloc = rendu.creerLot(this.nuageBloc.taches.map(tache), { dynamique: true, nuage: true, intensite: nu.intensite });
      this.lotTrCu = rendu.creerLot(this.trCu.map((a) => sphere(a.pos, 'Cu+')), { dynamique: true });
      this.lotTrSel = rendu.creerLot(this.trSel.map((a) => sphere(a.pos, a.espece)), { dynamique: true });
      // Temps 2 : boules à leur vraie taille, serrées ; le nuage passe devant elles comme un voile léger.
      this.lotNuageTr = rendu.creerLot(this.trCu.map(tache), { dynamique: true, nuage: true, devant: true, intensite: nu.intensite_tranche });
      rendu.creerAtlas([esp['Cu+'].etiquette, esp['Na+'].etiquette, esp['Cl-'].etiquette]);
      const jeu = (lot, liste, texte) => {
        const j = rendu.creerEtiquettes(lot, liste.map((x, k) => ({ index: k, texte: texte(x) })));
        j.seuil = 10; // px : au-dessous, l'étiquette déborderait de la boule
        return j;
      };
      this.etiquettes = [
        jeu(this.lotBloc, this.bloc, () => esp['Cu+'].etiquette),
        jeu(this.lotTrCu, this.trCu, () => esp['Cu+'].etiquette),
        jeu(this.lotTrSel, this.trSel, (x) => esp[x.espece].etiquette),
      ];
    }

    this.etapes = this.d.etapes.map((e) => ({ ...e }));
    this.etat = {
      etape: 0,
      largeur: this.etapes[0].largeur_m,
      temps: 0,
      tc: 0,
      lecture: false,
      zoomManuel: false,
      inter: { etiquettes: false, electrons: true, courant: false, tailles: false, agitation: true },
      derive: 0,       // pm : déplacement commun des électrons dû au courant
      nuage: 0,        // 0 à 1 : apparition du nuage d'électrons
      centre: [0, 0, 0], // pm : point visé
      anim: null,
      ajuster: false,
    };
    // Étiquettes et tailles réelles : un réglage par temps. Au temps 2, les deux sont allumées au départ : on doit
    // voir les charges des ions du sel, et les couches serrées qui glissent.
    this.reglagesTemps = { 1: { etiquettes: false, tailles: false }, 2: { etiquettes: true, tailles: true } };
    this.fonduSurface = -1;
    this.appliquerGlissement();
  }

  get etape() { return this.etapes[this.etat.etape]; }
  get fige() { return this.etape.type === 'question'; }
  get temps2() { return this.etape.temps === 2; }

  // ---------------------------------------------------------------- navigation
  allerEtape(i) {
    i = borner(i, 0, this.etapes.length - 1);
    const e = this.etapes[i];
    const precedent = this.etape;
    this.etat.etape = i;
    this.etat.lecture = false;
    this.etat.zoomManuel = false;
    this.etat.anim = null;
    if (e.temps !== precedent.temps) {
      const inter = this.etat.inter;
      this.reglagesTemps[precedent.temps] = { etiquettes: inter.etiquettes, tailles: inter.tailles };
      Object.assign(inter, this.reglagesTemps[e.temps]);
    }
    if (e.temps === 2) {
      this.etat.inter.courant = false;
      if (e.type === 'choregraphie') { this.etat.tc = e.debut; this.etat.lecture = true; }
      else this.etat.tc = e.id === 'mise-en-commun' ? this.d.glissement.fin : 0;
      if (e.type === 'question' || precedent.temps !== 2) this.camera.base = BASE_COTE;
      this.etat.ajuster = true;
    } else if (e.type === 'question') {
      this.etat.largeur = e.largeur_m;
      this.camera.base = BASE_DESSUS;
      this.etat.centre = [0, 0, 0];
      this.etat.tc = 0;
    } else if (e.type === 'zoom') {
      this.etat.tc = 0;
      if (precedent.type === 'question') this.etat.largeur = e.depart_m;
      this.etat.largeur = borner(this.etat.largeur, e.min_m, e.max_m);
      if (precedent.temps === 2) { this.camera.base = BASE_DESSUS; this.etat.centre = [0, 0, 0]; }
      else if (precedent.type !== 'question') this.animerVers(BASE_DESSUS, [0, 0, 0], 0.8);
    } else if (e.type === 'exploration') {
      this.etat.tc = 0;
      if (precedent.type !== 'exploration' || this.etat.largeur > e.max_m || this.etat.largeur < e.min_m) {
        this.etat.largeur = e.largeur_m;
        this.etat.ajuster = true; // cadrage du bloc selon l'écran, au premier dessin
      }
      if (precedent.temps === 2) { this.camera.base = BASE_OBLIQUE; this.etat.centre = this.centreBloc.slice(); }
      else this.animerVers(BASE_OBLIQUE, this.centreBloc, DUREE_BASCULE);
    }
    this.appliquerGlissement();
  }

  animerVers(base, centre, duree) {
    this.etat.anim = { de: { base: this.camera.base, centre: this.etat.centre.slice() }, vers: { base, centre: centre.slice() }, t: 0, duree };
  }

  // Cadrage selon l'écran. Temps 2 : les deux cristaux entiers (avant et après le glissement) et leurs légendes ;
  // exploration : le bloc et son nuage, vus de biais. Le contenu va dans la partie de la vue que ne couvrent ni la
  // question, ni le message, ni l'encart, ni la règle (réserves en pixels, ordinateur / téléphone, données par l'étape).
  ajusterLargeur(ecran) {
    this.etat.ajuster = false;
    const e = this.etape;
    const pts = [];
    let base, marge, bas = 0, debord = 1;
    if (this.temps2) {
      base = this.camera.base;
      const P = new Float32Array(this.posTrCu.length), Q = new Float32Array(this.posTrSel.length);
      for (const tc of [0, this.d.glissement.fin]) {
        this.calculerGlissement(tc, P, Q);
        for (const A of [P, Q]) for (let k = 0; k < A.length; k += 3) pts.push([A[k], A[k + 1], A[k + 2]]);
      }
      marge = 260; // pm : boules (tailles réelles) et nuage autour des centres
      bas = LEGENDES_PX;
    } else if (e.type === 'exploration') {
      // Le bloc remplit la largeur de la vue (on est dans le métal) ; il peut déborder un peu en hauteur.
      base = BASE_OBLIQUE;
      for (const x of [-this.X / 2, this.X / 2]) for (const y of [-this.Y / 2, this.Y / 2]) for (const z of [0, this.zBas]) pts.push([x, y, z]);
      marge = 0;
      debord = 1.45;
    } else return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) {
      const x = scalaire(p, base.droite), y = scalaire(p, base.haut);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const xa = x0 - marge, xb = x1 + marge, ya = y0 - marge, yb = y1 + marge;
    const tel = ecran.l <= 640 ? 1 : 0;
    const haut = Math.min((e.reserve_haut_px || [160, 100])[tel], 0.6 * ecran.h);
    bas += (e.reserve_bas_px || [50, 110])[tel];
    const gauche = 16, droite = tel ? 100 : 140;
    const aw = Math.max(120, ecran.l - gauche - droite), ah = Math.max(90, ecran.h - haut - bas);
    let k = Math.min(aw / (xb - xa), debord * ah / (yb - ya)); // px par pm
    this.etat.largeur = borner(ecran.l / k * PM, e.min_m ?? 2e-9, e.max_m ?? 2e-8);
    k = ecran.l / (this.etat.largeur / PM);
    // Centre de la caméra : le milieu du contenu tombe au milieu de la partie libre.
    const cx = (xa + xb) / 2 - (gauche + aw / 2 - ecran.l / 2) / k;
    const cy = (ya + yb) / 2 + (haut + ah / 2 - ecran.h / 2) / k;
    const centre = [0, 1, 2].map((q) => base.droite[q] * cx + base.haut[q] * cy);
    // Pendant la bascule vers la vue de biais, c'est la cible de l'animation qui change.
    if (this.etat.anim) this.etat.anim.vers.centre = centre;
    else this.etat.centre = centre;
  }

  get minimum() { return this.etape.min_m ?? 1e-9; }
  get maximum() { return this.etape.max_m ?? 1.2e-8; }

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
    if (this.fige || (e.type !== 'zoom' && e.type !== 'choregraphie')) { this.etat.lecture = false; return; }
    if (e.type === 'zoom' && !this.etat.lecture && this.etat.largeur <= e.fin_lecture_m * 1.01) this.etat.largeur = e.depart_m;
    if (e.type === 'choregraphie' && !this.etat.lecture && this.etat.tc >= e.fin - 1e-6) this.etat.tc = e.debut;
    this.etat.lecture = !this.etat.lecture;
  }

  basculer(nom) {
    const inter = this.etat.inter;
    inter[nom] = !inter[nom];
    // Pas de courant sans électrons mobiles.
    if (nom === 'courant' && inter.courant) inter.electrons = true;
    if (nom === 'electrons' && !inter.electrons) inter.courant = false;
  }

  // Interrupteur « Agitation thermique » (26.12.2026) : coupé, les particules ne vibrent plus (structure plus lisible).
  get agitation() { return this.etat.inter.agitation === false ? 0 : 1; }

  interrupteurVisible(nom) {
    const e = this.etape;
    if (nom === 'agitation') return !this.fige;
    if (nom === 'electrons') return e.type !== 'zoom' && e.id !== 'question-1';
    if (nom === 'courant') return e.type === 'exploration';
    return true;
  }

  get rotationPermise() {
    const t = this.etape.type;
    return t === 'exploration' || t === 'choregraphie' || (t === 'zoom' && this.etat.largeur <= SEUIL_ROTATION_ZOOM);
  }

  tourner(dxPx, dyPx) {
    if (!this.rotationPermise) return;
    if (this.etat.anim) { this.etat.centre = this.etat.anim.vers.centre.slice(); this.etat.anim = null; }
    const a = 0.008;
    let { droite, haut, avant } = this.camera.base;
    avant = tourner(avant, haut, -dxPx * a); droite = tourner(droite, haut, -dxPx * a);
    avant = tourner(avant, droite, -dyPx * a); haut = tourner(haut, droite, -dyPx * a);
    this.camera.base = interpolerBase({ droite, haut, avant }, { droite, haut, avant }, 0);
  }

  cliquer() { return false; }

  get facteurTaille() { return this.etat.inter.tailles ? 1 : this.d.affichage.facteur_reduction; }

  // Fondus selon la largeur du champ (zoom) : dessin du fil, atomes, couches prolongées autour du bloc (1 = effacées).
  fondus(W) {
    const t = this.etape.type;
    if (this.temps2 || t === 'exploration') return { macro: 0, atomes: 1, surface: 1 };
    const lw = log10(W);
    return {
      macro: 1 - lisse(log10(1.2e-8), log10(4.5e-9), lw),
      atomes: lisse(log10(2.5e-8), log10(9e-9), lw),
      surface: lisse(5.5e-9, SEUIL_ROTATION_ZOOM, W),
    };
  }

  get nuageVisible() {
    return this.etat.inter.electrons && (this.temps2 || this.etape.type === 'exploration');
  }

  // ---------------------------------------------------------------- glissement (temps 2)
  etatGlissement(tc) {
    const g = this.d.glissement;
    return {
      glisse: lisse(g.glisse[0], g.glisse[1], tc),
      repousse: lisse(g.repousse[0], g.repousse[0] + 0.4, tc) * (1 - lisse(g.fente[1] - 1, g.fente[1], tc)),
      fente: lisse(g.fente[0], g.fente[1], tc),
    };
  }

  // Positions des deux tranches au temps tc : le haut du cuivre glisse d'un cran (distance entre voisins d'une
  // couche) ; le haut du sel glisse d'un cran (distance entre deux ions voisins), puis se soulève en basculant
  // autour de son bord droit (le cristal se fend).
  calculerGlissement(tc, P, Q) {
    const g = this.d.glissement;
    const s = this.etatGlissement(tc);
    const dCu = s.glisse * this.b;
    this.trCu.forEach((a, k) => {
      P[k * 3] = a.pos[0] + (a.haut ? dCu : 0); P[k * 3 + 1] = a.pos[1]; P[k * 3 + 2] = a.pos[2];
    });
    const dx = s.glisse * this.dSel;
    const th = s.fente * g.inclinaison_deg * Math.PI / 180, cth = Math.cos(th), sth = Math.sin(th);
    const px = this.xSel + this.W2 / 2 + this.dSel;
    this.trSel.forEach((a, k) => {
      let [x, y, z] = a.pos;
      if (a.haut) {
        x += dx;
        const u = x - px;
        x = px + u * cth + z * sth;
        z = -u * sth + z * cth + s.fente * g.soulevement_pm;
      }
      Q[k * 3] = x; Q[k * 3 + 1] = y; Q[k * 3 + 2] = z;
    });
    return { s, dCu };
  }

  appliquerGlissement() {
    const r = this.calculerGlissement(this.temps2 ? this.etat.tc : 0, this.posTrCu, this.posTrSel);
    this.etatG = r.s;
    this.glisseCu = r.dCu;
    this.tcApplique = this.temps2 ? this.etat.tc : 0;
    if (this.lotTrCu) { this.lotTrCu.majPositions(this.posTrCu); this.lotTrSel.majPositions(this.posTrSel); }
  }

  // ---------------------------------------------------------------- nuage d'électrons
  majNuage() {
    const t = this.etat.temps;
    const marge = this.d.especes['e-'].rayon_pm * 0.7;
    if (!this.temps2) {
      positionsNuage(this.nuageBloc, t, [this.etat.derive, 0, 0], [0, 0, 0], this.posNuageBloc, 0);
      attenuationsNuage(this.nuageBloc, this.posNuageBloc, marge, this.etatsNuageBloc, 0);
      if (this.lotNuageBloc) { this.lotNuageBloc.majPositions(this.posNuageBloc); this.lotNuageBloc.definirEtats(this.etatsNuageBloc); }
    } else {
      // Deux boîtes : celle du haut suit la moitié du haut quand elle glisse ; le nuage reste d'un seul tenant.
      positionsNuage(this.nuageBas, t, [0, 0, 0], [0, 0, 0], this.posNuageTr, 0);
      positionsNuage(this.nuageHaut, t, [0, 0, 0], [this.glisseCu, 0, 0], this.posNuageTr, this.nBas);
      attenuationsNuage(this.nuageBas, this.posNuageTr, marge, this.etatsNuageTr, 0);
      attenuationsNuage(this.nuageHaut, this.posNuageTr, marge, this.etatsNuageTr, this.nBas, [this.glisseCu, 0, 0]);
      if (this.lotNuageTr) { this.lotNuageTr.majPositions(this.posNuageTr); this.lotNuageTr.definirEtats(this.etatsNuageTr); }
    }
  }

  // ---------------------------------------------------------------- animation
  avancer(dt) {
    const e = this.etape;
    if (!this.fige) this.etat.temps += dt;
    if (this.etat.lecture && e.type === 'zoom') {
      const decades = log10(e.depart_m) - log10(e.fin_lecture_m);
      this.etat.largeur *= 10 ** (-dt * decades / (e.duree_s || 30));
      if (this.etat.largeur <= e.fin_lecture_m) { this.etat.largeur = e.fin_lecture_m; this.etat.lecture = false; }
    }
    if (e.type === 'choregraphie' && this.etat.lecture) {
      this.etat.tc += dt;
      if (this.etat.tc >= e.fin) { this.etat.tc = e.fin; this.etat.lecture = false; }
    }
    if (this.temps2 && this.etat.tc !== this.tcApplique) this.appliquerGlissement();
    if (e.type === 'exploration' && this.etat.inter.courant) this.etat.derive += this.d.nuage.derive_pm_s * dt;
    const cible = this.nuageVisible ? 1 : 0;
    if (this.etat.nuage !== cible) this.etat.nuage = cible > this.etat.nuage ? Math.min(1, this.etat.nuage + dt / 0.8) : Math.max(0, this.etat.nuage - dt / 0.4);
    // Zoom : au-dessus du seuil, la vue revient doucement à la vue de dessus (le dessin du fil en dépend).
    if (e.type === 'zoom' && this.etat.largeur > SEUIL_ROTATION_ZOOM * 1.05 && !this.etat.anim && this.camera.base !== BASE_DESSUS) {
      this.animerVers(BASE_DESSUS, [0, 0, 0], 0.6);
    }
    const an = this.etat.anim;
    if (an) {
      an.t = Math.min(1, an.t + dt / an.duree);
      const s = lisse(0, 1, an.t);
      this.camera.base = interpolerBase(an.de.base, an.vers.base, s);
      this.etat.centre = melanger(an.de.centre, an.vers.centre, s);
      if (an.t >= 1) { this.camera.base = an.vers.base; this.etat.centre = an.vers.centre.slice(); this.etat.anim = null; }
    }
  }

  // ---------------------------------------------------------------- dessin
  dessiner(ecran, options = {}) {
    this.ecran = ecran;
    if (this.etat.ajuster) this.ajusterLargeur(ecran);
    const c = this.camera;
    c.ecran = { l: ecran.l, h: ecran.h };
    c.largeur = this.etat.largeur;
    c.centre = this.etat.centre.map((v) => v * PM);
    const f = this.fondus(c.largeur);
    const fond = this.d.affichage.fond;
    const dpr = ecran.dpr || 1;
    for (const ctx of [this.ctxMacro, this.ctx]) {
      if (!ctx) continue;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ecran.l, ecran.h);
    }
    const ctx = this.ctxMacro;
    if (ctx) {
      if (options.fondCapture) { ctx.fillStyle = options.fondCapture; ctx.fillRect(0, 0, ecran.l, ecran.h); }
      if (!this.temps2) dessinerFil(ctx, ecran, c.largeur, f.macro, this.grains, this.marches, fond);
      // Pendant le zoom, un repère montre le point visé (pas sur les captures).
      if (this.etape.type === 'zoom' && c.largeur > 2e-8 && !options.fondCapture) {
        ctx.strokeStyle = 'rgba(192,57,43,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ecran.l / 2, ecran.h / 2, 14, 0, Math.PI * 2); ctx.stroke();
      }
    }

    const r = this.rendu;
    if (r) {
      r.canvas.style.opacity = String(f.atomes);
      if (f.atomes > 0.002) {
        const t1 = !this.temps2;
        this.majSurface(f.surface);
        this.lotSurface.visible = t1 && this.etape.type !== 'exploration' && f.surface < 0.999;
        this.lotBloc.visible = t1;
        this.lotTrCu.visible = this.lotTrSel.visible = !t1;
        const nuage = this.etat.nuage > 0.003;
        this.lotNuageBloc.visible = t1 && nuage;
        this.lotNuageTr.visible = !t1 && nuage;
        this.lotNuageBloc.intensite = this.d.nuage.intensite * this.etat.nuage;
        this.lotNuageTr.intensite = this.d.nuage.intensite_tranche * this.etat.nuage;
        if (nuage) this.majNuage();
        for (const j of this.etiquettes) j.opacite = this.etat.inter.etiquettes ? 1 : 0;
        r.dessiner({
          base: c.base,
          centrePm: this.etat.centre,
          pxParPm: c.pxParMetre * PM,
          temps: this.etat.temps * (this.d.affichage.vitesse_vibration ?? 1),
          amp: this.agitation * this.d.affichage.vibration_pm,
          facteur: this.facteurTaille,
          facteurBaton: 1,
          fond: couleurRvb(options.fondCapture || fond),
          profondeurPm: 4e4,
          brume: [-0.3 * c.largeur / PM, 0.6 * c.largeur / PM, 0.45],
        });
      }
    }
    if (this.ctx) {
      if (this.temps2) this.dessinerLegendesGlissement();
      else if (this.etape.type === 'exploration' && this.etat.inter.courant) this.dessinerBornes();
    }
  }

  majSurface(v) {
    if (!this.lotSurface) return;
    if (Math.abs(v - this.fonduSurface) < 0.01 && !(v === 1 && this.fonduSurface !== 1) && !(v === 0 && this.fonduSurface !== 0)) return;
    this.fonduSurface = v;
    this.lotSurface.definirEtats(this.surface.map((a) => [Math.max(v, lisse(0.72, 1, a.bord)), 0, 0]));
  }

  // Point du monde (pm) → écran (px).
  ecranDe(p) {
    const q = this.camera.projeter(p.map((v) => v * PM));
    return [q.x, q.y];
  }

  texte(cle) { return this.brut ? this.brut(cle) : cle; }

  // Courant : borne − et borne + aux deux bouts de la vue, dans la direction du fil (axe x à l'écran) ; flèche du
  // déplacement des électrons, parallèle, un peu plus bas. Tout reste dans la partie libre de la vue.
  dessinerBornes() {
    const ctx = this.ctx;
    const { l, h } = this.ecran;
    const c0 = this.ecranDe(this.centreBloc), c1 = this.ecranDe([this.centreBloc[0] + 1000, this.centreBloc[1], this.centreBloc[2]]);
    let ux = c1[0] - c0[0], uy = c1[1] - c0[1];
    const n = Math.hypot(ux, uy);
    if (n < 1e-6) return;
    ux /= n; uy /= n;
    const petit = tel(this.ecran);
    const zone = { x0: 26, x1: l - (petit ? 108 : 148), y0: petit ? 96 : 112, y1: h - (petit ? 150 : 56) };
    const centre = [(zone.x0 + zone.x1) / 2, (zone.y0 + zone.y1) / 2];
    const portee = (sx, sy) => {
      let t = Infinity;
      if (sx > 1e-6) t = Math.min(t, (zone.x1 - centre[0]) / sx);
      if (sx < -1e-6) t = Math.min(t, (zone.x0 - centre[0]) / sx);
      if (sy > 1e-6) t = Math.min(t, (zone.y1 - centre[1]) / sy);
      if (sy < -1e-6) t = Math.min(t, (zone.y0 - centre[1]) / sy);
      return t;
    };
    const tp = portee(ux, uy) - 16, tm = portee(-ux, -uy) - 16;
    const pp = [centre[0] + ux * tp, centre[1] + uy * tp], pm = [centre[0] - ux * tm, centre[1] - uy * tm];
    ctx.save();
    ctx.font = '700 18px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [p, signe, couleur] of [[pm, '−', '#2F6FD0'], [pp, '+', '#C0392B']]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(p[0], p[1], 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = couleur;
      ctx.beginPath(); ctx.arc(p[0], p[1], 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(signe, p[0], p[1] + 1);
    }
    let px = -uy, py = ux;
    if (py < 0) { px = -px; py = -py; }
    const dec = Math.min(80, 0.28 * (zone.y1 - zone.y0));
    const L = 0.4 * Math.min(tp, tm);
    const a = [centre[0] - ux * L + px * dec, centre[1] - uy * L + py * dec];
    const c = [centre[0] + ux * L + px * dec, centre[1] + uy * L + py * dec];
    const couleur = this.d.especes['e-'].couleur;
    fleche(ctx, a, c, '#FFFFFF', 7, false);
    fleche(ctx, a, c, couleur, 3, false);
    ctx.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.font = '700 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeText(this.texte('sens-electrons'), 0, -14);
    ctx.fillStyle = couleur;
    ctx.fillText(this.texte('sens-electrons'), 0, -14);
    ctx.restore();
  }

  // Temps 2 : plan de glissement, flèches, répulsion entre ions de même charge, légendes sous les cristaux.
  dessinerLegendesGlissement() {
    const ctx = this.ctx;
    const g = this.d.glissement;
    const e = this.etape;
    const tc = this.etat.tc;
    const s = this.etatG;
    const pxParPm = this.camera.pxParMetre * PM;
    ctx.save();
    ctx.lineCap = 'round';
    // Plan de glissement : trait en tirets sur la face avant, jusqu'à la fin du glissement.
    const aPlan = e.type === 'question' && e.id !== 'mise-en-commun' ? 1 : e.type === 'choregraphie' ? 1 - lisse(g.glisse[1], g.glisse[1] + 0.8, tc) : 0;
    const x0Cu = this.xCu - this.Xt / 2 - 0.6 * this.b, x1Cu = this.xCu + this.Xt / 2 + 1.6 * this.b;
    const x0Sel = this.xSel - this.W2 / 2 - this.dSel, x1Sel = this.xSel + this.W2 / 2 + 2 * this.dSel;
    if (aPlan > 0.01) {
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = `rgba(31,42,55,${0.75 * aPlan})`;
      ctx.lineWidth = 1.6;
      for (const [x0, x1] of [[x0Cu, x1Cu], [x0Sel, x1Sel]]) {
        const a = this.ecranDe([x0, 0, 0]), c = this.ecranDe([x1, 0, 0]);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    // Flèches « la moitié du haut glisse vers la droite » : pendant la question et le glissement.
    const aFl = e.id === 'question-2' ? 1 : e.type === 'choregraphie' ? 1 - lisse(g.glisse[1] - 0.3, g.glisse[1] + 0.3, tc) : 0;
    if (aFl > 0.01) {
      for (const [xc, zh] of [[this.xCu + this.glisseCu, this.zHautCu], [this.xSel + s.glisse * this.dSel, this.zHautSel]]) {
        const a = this.ecranDe([xc - 0.45 * this.dSel, 0, zh + 330]), c = this.ecranDe([xc + 0.95 * this.dSel, 0, zh + 330]);
        ctx.globalAlpha = aFl;
        fleche(ctx, a, c, '#C0392B', 3, false);
      }
      ctx.globalAlpha = 1;
    }
    // Répulsion : flèches doubles sur chaque paire d'ions de même charge face à face (rangée avant), centrées sur
    // le milieu de la paire ; liseré blanc pour qu'elles se lisent sur les boules.
    if (s.repousse > 0.01) {
      const kt = this.d.sel.ions[2] / 2, kb = kt - 1;
      const A = this.posTrSel;
      for (let i = 0; i < this.d.sel.ions[0] - 1; i++) {
        const qa = this.indexSel.get(`${i},0,${kt}`), qb = this.indexSel.get(`${i + 1},0,${kb}`);
        if (qa === undefined || qb === undefined) continue;
        const h = this.ecranDe([A[qa * 3], A[qa * 3 + 1], A[qa * 3 + 2]]);
        const bas = this.ecranDe([A[qb * 3], A[qb * 3 + 1], A[qb * 3 + 2]]);
        const dist = Math.hypot(h[0] - bas[0], h[1] - bas[1]);
        if (dist < 1) continue;
        const ux = (h[0] - bas[0]) / dist, uy = (h[1] - bas[1]) / dist;
        const L = borner(0.9 * dist, 26, 64) / 2;
        const m = [(h[0] + bas[0]) / 2, (h[1] + bas[1]) / 2];
        const p0 = [m[0] - ux * L, m[1] - uy * L], p1 = [m[0] + ux * L, m[1] + uy * L];
        ctx.globalAlpha = s.repousse;
        fleche(ctx, p0, p1, '#FFFFFF', 6, true);
        fleche(ctx, p0, p1, '#C0392B', 2.6, true);
      }
      ctx.globalAlpha = 1;
    }
    // Légendes sous les cristaux ; résultat une fois le glissement terminé.
    const resultat = e.id === 'mise-en-commun' || (e.type === 'choregraphie' && tc >= g.fente[1] - 0.6);
    const aRes = e.id === 'mise-en-commun' ? 1 : e.type === 'choregraphie' ? lisse(g.fente[1] - 0.6, g.fente[1], tc) : 0;
    const taille = tel(this.ecran) ? 13 : 15;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const rBas = (esp) => this.d.especes[esp].rayon_pm * this.facteurTaille;
    for (const [x, zb, nom, res] of [[this.xCu, -this.zHautCu - rBas('Cu+'), 'legende-cuivre', 'resultat-cuivre'], [this.xSel, -this.zHautSel - rBas('Cl-'), 'legende-sel', 'resultat-sel']]) {
      const p = this.ecranDe([x, 0, zb]);
      p[1] += 8;
      ctx.font = `600 ${taille}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = ENCRE;
      ctx.fillText(this.texte(nom), p[0], p[1]);
      if (resultat) {
        ctx.globalAlpha = aRes;
        ctx.font = `700 ${taille}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
        ctx.fillStyle = '#C0392B';
        ctx.fillText(this.texte(res), p[0], p[1] + taille * 1.35);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- textes
  message() {
    const e = this.etape;
    if (e.type === 'zoom') {
      const W = this.etat.largeur;
      const m = this.d.zoom.messages.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
      return m ? m.texte : null;
    }
    if (e.type === 'exploration') {
      if (!this.etat.inter.electrons) return { cle: 'message-sans-electrons', aide: 'aide-electrons' };
      if (this.etat.inter.courant) return { cle: 'message-courant', aide: 'aide-courant' };
      return { cle: 'message-electrons', aide: 'aide-electrons' };
    }
    if (e.type === 'choregraphie') {
      const tc = this.etat.tc;
      const ms = this.d.glissement.messages;
      const m = ms.find((x) => tc >= x.de - 1e-9 && tc < x.a);
      return (m || ms[ms.length - 1]).texte;
    }
    return null;
  }

  instrument() {
    const e = this.etape;
    if (this.temps2 || (e.type !== 'zoom' && e.type !== 'question')) return 'instrument-modele';
    const W = this.etat.largeur;
    const m = this.d.zoom.instruments.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
    return m ? m.texte : null;
  }

  get cleEquation() { return null; }

  lignesCompteurs() { return { cle: '', lignes: [] }; }

  // Encart : le fil entier (temps 1), le coup de marteau (temps 2). Renvoie la légende.
  dessinerEncart(ctx, w, h) {
    if (this.temps2) {
      dessinerEncartMacro(ctx, w, h, 'marteau', this.d.affichage.fond);
      return 'coup de marteau';
    }
    dessinerEncartMacro(ctx, w, h, 'fil', this.d.affichage.fond, this.etape.type !== 'question');
    return 'fil de cuivre';
  }
}

const tel = (ecran) => ecran.l <= 640;

// Flèche de a vers b (px) ; double : pointe aux deux bouts.
function fleche(ctx, a, b, couleur, epaisseur, double) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 4) return;
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const t = Math.min(10, L / 2.5);
  ctx.strokeStyle = couleur;
  ctx.fillStyle = couleur;
  ctx.lineWidth = epaisseur;
  const debut = double ? [a[0] + ux * t * 0.8, a[1] + uy * t * 0.8] : a;
  const fin = [b[0] - ux * t * 0.8, b[1] - uy * t * 0.8];
  ctx.beginPath(); ctx.moveTo(debut[0], debut[1]); ctx.lineTo(fin[0], fin[1]); ctx.stroke();
  const pointe = (p, sx, sy) => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(p[0] - sx * t - sy * t * 0.55, p[1] - sy * t + sx * t * 0.55);
    ctx.lineTo(p[0] - sx * t + sy * t * 0.55, p[1] - sy * t - sx * t * 0.55);
    ctx.closePath();
    ctx.fill();
  };
  pointe(b, ux, uy);
  if (double) pointe(a, -ux, -uy);
}
