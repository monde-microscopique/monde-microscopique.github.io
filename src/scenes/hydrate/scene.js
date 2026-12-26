// Scène hydrate (fiche F-E) : l'eau dans le cristal de sulfate de cuivre(II) pentahydraté.
// Temps 1 : question, zoom continu des cristaux bleus au motif des particules, exploration du motif.
// Temps 2 : question, chauffage par paliers (5 → 3 → 1 → 0 molécule d'eau par unité CuSO₄), ajout d'eau,
// mise en commun. Ce module ne crée pas d'interface : il calcule l'état et dessine.

import { Camera } from '../../moteur/camera.js';
import { baseDepuisVisee, interpolerBase, tourner, lisse, borner, couleurRvb } from '../../moteur/vec.js';
import { aleatoire } from '../nacl/reseau.js';
import { lireMotif, bilanMotif } from './motif.js';
import { planReorganisation, avancement, etatIons, placerEaux } from './reorganisation.js';
import { planChauffage, etatChauffage, temperature, relierAttente } from './deshydratation.js';
import { dessinerCristaux, dessinerTube } from './macro.js';

const PM = 1e-12;
const SEUIL_ROTATION_ZOOM = 5e-9; // m : au-dessous, plus de cristaux dessinés (dessin plan) à l'écran
const log10 = Math.log10;
// Étiquettes : l'identité de chaque atome, dans l'atome (décision de Roger du 20.11.2026).
const ETIQUETTE = { 'Cu2+': 'Cu²⁺', S: 'S', O: 'O', H: 'H' };

// Couleur du solide selon le nombre moyen de molécules d'eau par unité CuSO₄ (interpolée entre les hydrates).
function couleurSolide(couleurs, n) {
  const niveaux = [0, 1, 3, 5];
  const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  let a = 0;
  while (a < niveaux.length - 2 && n > niveaux[a + 1]) a++;
  const u = borner((n - niveaux[a]) / (niveaux[a + 1] - niveaux[a]), 0, 1);
  const c0 = rvb(couleurs[niveaux[a]]), c1 = rvb(couleurs[niveaux[a + 1]]);
  return '#' + c0.map((x, i) => Math.round(x + (c1[i] - x) * u).toString(16).padStart(2, '0')).join('');
}

export class SceneHydrate {
  constructor(donnees, rendu, ctxMacro) {
    this.d = donnees;
    this.rendu = rendu;
    this.ctxMacro = ctxMacro;
    this.camera = new Camera();
    this.baseDepart = baseDepuisVisee([-0.5, -0.35, -0.8]);
    this.camera.base = this.baseDepart;

    this.motif = lireMotif(this.d.structures);
    this.reorg = planReorganisation(this.d, this.motif);
    this.plan = planChauffage(this.d, this.motif);
    relierAttente(this.plan, this.reorg.attente);
    this.bilan = bilanMotif(this.motif, this.d.especes);
    this.etatEau = etatChauffage(this.plan, 0);

    const alea = aleatoire(2027);
    const phase = () => [alea() * 6.283, alea() * 6.283, alea() * 6.283];
    const esp = this.d.especes;
    const especeAtome = (x) => (x.espece === 'Cu2+' ? 'Cu2+' : x.espece);
    // Une phase de vibration par groupe rigide : Cu²⁺ seul, ion sulfate (S et ses 4 O), molécule d'eau.
    const phases = new Map();
    const groupe = (i) => {
      const x = this.motif.atomes[i];
      if (x.role === 'Cu') return `Cu${x.unite}`;
      if (x.role === 'S' || x.role === 'sulfate') return `S${x.unite}`;
      return `E${this.motif.eaux.findIndex((e) => e.O === i || e.H.includes(i))}`;
    };
    const phaseDe = (i) => { const g = groupe(i); if (!phases.has(g)) phases.set(g, phase()); return phases.get(g); };
    const sphere = (i, decalage = [0, 0, 0], ph = null) => {
      const x = this.motif.atomes[i];
      const e = esp[especeAtome(x)];
      return { pos: [x.pos[0] + decalage[0], x.pos[1] + decalage[1], x.pos[2] + decalage[2]], rayon: e.rayon_pm, couleur: couleurRvb(e.couleur), phase: ph || phaseDe(i) };
    };

    // Atomes fixes : ions sulfate ; ions Cu²⁺ (deux lots : agrandi avec les boules réduites, vrai rayon avec
    // « tailles réelles ») ; molécules d'eau (mobiles).
    this.fixes = this.motif.atomes.map((x, i) => i).filter((i) => ['S', 'sulfate'].includes(this.motif.atomes[i].role));
    this.spheresFixes = this.fixes.map((i) => sphere(i));
    this.cuivres = this.motif.atomes.map((x, i) => i).filter((i) => this.motif.atomes[i].role === 'Cu');
    const grand = esp['Cu2+'].agrandissement_affichage || 1;
    this.spheresCuReel = this.cuivres.map((i) => sphere(i));
    this.spheresCuGrand = this.spheresCuReel.map((x) => ({ ...x, rayon: x.rayon * grand }));
    this.spheresO = this.motif.eaux.map((e) => sphere(e.O));
    this.spheresH = this.motif.eaux.flatMap((e) => e.H.map((h) => sphere(h)));
    const rb = this.d.motif.rayon_baton_pm;
    const baton = (i, j, dec = [0, 0, 0]) => {
      const a = this.motif.atomes[i], b = this.motif.atomes[j];
      return {
        a: a.pos.map((v, q) => v + dec[q]), b: b.pos.map((v, q) => v + dec[q]), rayon: rb,
        couleurA: couleurRvb(esp[especeAtome(a)].couleur), couleurB: couleurRvb(esp[especeAtome(b)].couleur), phase: phaseDe(i),
      };
    };
    const liaisonsFixes = this.motif.liaisons.filter(([i]) => this.motif.atomes[i].role === 'S');
    this.batonsFixes = liaisonsFixes.map(([i, j]) => baton(i, j));
    this.liaisonsFixes = liaisonsFixes;
    this.posFixes = new Float32Array(this.fixes.length * 3);
    this.posCu = new Float32Array(this.cuivres.length * 3);
    this.extremitesFixes = new Float32Array(liaisonsFixes.length * 6);
    this.batonsEau = this.motif.eaux.flatMap((e) => e.H.map((h) => baton(e.O, h)));

    // Copies du motif autour du motif étudié (zoom seulement) : le cristal continue, puis s'efface.
    // Le bloc se répète par les trois vecteurs du réseau (non orthogonaux) ; on garde les copies à gauche,
    // à droite, derrière et dessous, comme pour un morceau de cristal vu en coin.
    const T = this.motif.translations;
    const L = 1.6 * Math.max(...[0, 1, 2].map((k) => Math.max(...T.map((v) => Math.abs(v[k])))));
    this.copies = [];
    for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) for (let c = -3; c <= 3; c++) {
      if (!a && !b && !c) continue;
      const dec = [0, 1, 2].map((k) => a * T[0][k] + b * T[1][k] + c * T[2][k]);
      if (Math.abs(dec[0]) > L || dec[1] > 0.1 * L || dec[1] < -L || dec[2] > 0.1 * L || dec[2] < -L) continue;
      this.copies.push({ dec, bord: Math.max(Math.abs(dec[0]), -dec[1], -dec[2]) / L });
    }
    this.spheresCopies = [];
    this.bordCopies = [];
    const batonsCopies = [];
    for (const c of this.copies) {
      const ph = new Map();
      const phc = (i) => { const g = groupe(i); if (!ph.has(g)) ph.set(g, phase()); return ph.get(g); };
      this.motif.atomes.forEach((_, i) => { this.spheresCopies.push(sphere(i, c.dec, phc(i))); this.bordCopies.push(c.bord); });
      for (const [i, j] of this.motif.liaisons) { const b = baton(i, j, c.dec); b.phase = phc(i); batonsCopies.push(b); }
    }

    if (rendu) {
      this.lotCopies = rendu.creerLot(this.spheresCopies);
      this.batonsCopies = rendu.creerBatons(batonsCopies);
      // Ions : lots mobiles (réorganisation du solide après 250 °C).
      this.lotFixes = rendu.creerLot(this.spheresFixes, { dynamique: true });
      this.lotCuGrand = rendu.creerLot(this.spheresCuGrand, { dynamique: true });
      this.lotCuReel = rendu.creerLot(this.spheresCuReel, { dynamique: true });
      this.lotBatonsFixes = rendu.creerBatons(this.batonsFixes, { dynamique: true });
      this.lotO = rendu.creerLot(this.spheresO, { dynamique: true });
      this.lotH = rendu.creerLot(this.spheresH, { dynamique: true });
      this.lotBatonsEau = rendu.creerBatons(this.batonsEau, { dynamique: true });
      // Halo autour de la 5ᵉ molécule d'eau de chaque unité, celle qui n'est pas liée au cuivre
      // (demande de Roger du 08.12.2026 : on n'en voyait que 4 par ion Cu²⁺).
      const ha = this.d.affichage.halo_eau_libre;
      this.libres = this.motif.eaux.map((e, k) => (e.site === 'libre' ? k : -1)).filter((k) => k >= 0);
      // Deux tailles : autour de la molécule dessinée réduite, ou en vraie taille (« Tailles réelles »).
      const halo = (r) => rendu.creerLot(this.libres.map((k) => ({ pos: [0, 0, 0], rayon: r, couleur: couleurRvb(ha.couleur), phase: this.spheresO[k].phase })), { dynamique: true, halo: true });
      this.lotHaloReduit = halo(ha.rayon_reduit_pm);
      this.lotHaloReel = halo(ha.rayon_reel_pm);
      this.posHalo = new Float32Array(this.libres.length * 3);
      rendu.creerAtlas(Object.values(ETIQUETTE));
      const tous = (lot, n, texte) => rendu.creerEtiquettes(lot, Array.from({ length: n }, (_, k) => ({ index: k, texte: typeof texte === 'function' ? texte(k) : texte })));
      this.etiquettes = [
        tous(this.lotFixes, this.fixes.length, (k) => ETIQUETTE[this.motif.atomes[this.fixes[k]].espece]),
        tous(this.lotCuGrand, this.cuivres.length, 'Cu²⁺'),
        tous(this.lotCuReel, this.cuivres.length, 'Cu²⁺'),
        tous(this.lotO, this.motif.eaux.length, 'O'),
        tous(this.lotH, this.motif.eaux.length * 2, 'H'),
      ];
      [this.etiqFixes, this.etiqCuGrand, this.etiqCuReel, this.etiqEauO, this.etiqEauH] = this.etiquettes;
      for (const e of this.etiquettes) e.seuil = 3;
    }

    this.etapes = this.d.etapes.map((e) => ({ ...e }));
    this.etat = {
      etape: 0,
      largeur: this.etapes[0].largeur_m,
      temps: 0,
      tc: 0,
      lecture: false,
      zoomManuel: false,
      inter: { etiquettes: false, compteurs: false, tailles: false, avance: false, equation: false, agitation: true },
      retourBase: null,
    };
    this.fonduCopies = -1;
    this.extremites = new Float32Array(this.batonsEau.length * 6);
    this.appliquerTemps();
  }

  get etape() { return this.etapes[this.etat.etape]; }
  get fige() { return this.etape.type === 'question'; }

  // Interrupteur « Agitation thermique » (26.12.2026) : coupé, les particules ne vibrent plus (structure plus lisible).
  // Pendant le chauffage (paliers), l'agitation est le phénomène montré (elle croît avec la température et chasse
  // l'eau) : elle reste affichée et l'interrupteur est caché.
  get chauffage() { return /^palier-/.test(this.etape.id); }
  get agitation() { return this.etat.inter.agitation === false && !this.chauffage ? 0 : 1; }

  interrupteurVisible(nom) { return nom !== 'agitation' || (!this.fige && !this.chauffage); }
  get temps2() { return this.etape.temps === 2; }

  // ---------------------------------------------------------------- navigation
  allerEtape(i) {
    i = borner(i, 0, this.etapes.length - 1);
    const e = this.etapes[i];
    const precedent = this.etape;
    this.etat.etape = i;
    this.etat.lecture = false;
    this.etat.zoomManuel = false;
    this.etat.retourBase = null;
    if (e.temps === 2) {
      this.etat.tc = e.type === 'question' ? e.t : e.debut;
      if (e.type === 'question') this.camera.base = this.baseDepart;
      if (e.type === 'choregraphie') this.etat.lecture = true;
      if (this.etat.largeur > 1.2e-8 || this.etat.largeur < 1e-9 || precedent.temps !== 2) this.etat.largeur = this.d.largeur_temps2_m || 5.5e-9;
    } else if (e.type === 'question') {
      this.etat.largeur = e.largeur_m;
      this.camera.base = this.baseDepart;
      this.etat.tc = 0;
    } else if (e.type === 'zoom') {
      this.etat.tc = 0;
      if (precedent.type === 'question') this.etat.largeur = e.depart_m;
      this.etat.largeur = borner(this.etat.largeur, e.min_m, e.max_m);
      if (precedent.type !== 'question') this.etat.retourBase = { de: this.camera.base, t: 0 };
    } else if (e.type === 'exploration') {
      this.etat.tc = 0;
      // En arrivant du zoom ou de la question, on se place à la largeur prévue (motif lisible).
      if (precedent.type !== 'exploration' || this.etat.largeur > e.max_m || this.etat.largeur < e.min_m) this.etat.largeur = e.largeur_m;
    }
    this.appliquerTemps();
  }

  // Positions des molécules d'eau selon le temps de la chorégraphie (rien ne bouge au temps 1).
  appliquerTemps() {
    const tc = this.temps2 ? this.etat.tc : 0;
    this.etatEau = etatChauffage(this.plan, tc, this.etatEau);
    // Réorganisation des ions ; les molécules d'eau suivent l'ion auquel elles sont attachées.
    const s = this.temps2 ? avancement(this.reorg, tc) : 0;
    const changeIons = !this.etatIons || Math.abs(s - this.etatIons.s) > 1e-7;
    if (changeIons) this.etatIons = etatIons(this.reorg, s, this.etatIons);
    const e = this.etatEau;
    placerEaux(this.reorg, this.plan, tc, this.etatIons, e, this.plan.OH, this.plan.demi);
    if (!this.lotO) return;
    if (changeIons) this.majIons();
    this.lotO.majPositions(e.O);
    this.lotH.majPositions(e.H);
    this.libres.forEach((k, i) => this.posHalo.set(e.O.subarray(k * 3, k * 3 + 3), i * 3));
    this.lotHaloReduit.majPositions(this.posHalo);
    this.lotHaloReel.majPositions(this.posHalo);
    const x = this.extremites;
    for (let k = 0; k < this.motif.eaux.length; k++) {
      for (let h = 0; h < 2; h++) {
        x.set(e.O.subarray(k * 3, k * 3 + 3), (k * 2 + h) * 6);
        x.set(e.H.subarray(k * 6 + h * 3, k * 6 + h * 3 + 3), (k * 2 + h) * 6 + 3);
      }
    }
    this.lotBatonsEau.majPositions(x);
    const f = e.fondu;
    // « Eau non liée au cuivre » : les molécules liées au cuivre pâlissent (fondues vers le fond).
    const pale = this.etat.inter.eaulibre ? 0.72 : 0;
    const cle = f.reduce((s, v, k) => s + v * (k + 1), 0) + (pale ? 1e6 : 0);
    if (cle !== this.cleFondus) {
      this.cleFondus = cle;
      const fe = Array.from(f);
      const att = this.motif.eaux.map((w) => (w.site === 'libre' ? 0 : pale));
      this.lotO.definirEtats(fe.map((v, k) => [v, att[k], 0]));
      this.lotH.definirEtats(fe.flatMap((v, k) => [[v, att[k], 0], [v, att[k], 0]]));
      this.lotBatonsEau.definirFondus(fe.flatMap((v, k) => [Math.max(v, att[k] * 0.8), Math.max(v, att[k] * 0.8)]));
      for (const lot of [this.lotHaloReduit, this.lotHaloReel]) lot.definirEtats(this.libres.map((k) => [fe[k], 0, 0]));
      this.etiqEauO.fondre(fe);
      this.etiqEauH.fondre(fe.flatMap((v) => [v, v]));
    }
  }

  // Positions des ions (lots mobiles) depuis l'état de la réorganisation.
  majIons() {
    const P = this.etatIons.pos;
    this.fixes.forEach((a, k) => this.posFixes.set(P.subarray(a * 3, a * 3 + 3), k * 3));
    this.cuivres.forEach((a, k) => this.posCu.set(P.subarray(a * 3, a * 3 + 3), k * 3));
    this.liaisonsFixes.forEach(([i, j], k) => {
      this.extremitesFixes.set(P.subarray(i * 3, i * 3 + 3), k * 6);
      this.extremitesFixes.set(P.subarray(j * 3, j * 3 + 3), k * 6 + 3);
    });
    this.lotFixes.majPositions(this.posFixes);
    this.lotCuGrand.majPositions(this.posCu);
    this.lotCuReel.majPositions(this.posCu);
    this.lotBatonsFixes.majPositions(this.extremitesFixes);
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
    this.etat.inter[nom] = !this.etat.inter[nom];
    if (nom === 'eaulibre') { this.cleFondus = null; this.appliquerTemps(); }
  }

  // Rotation : exploration, animations, et zoom dès que les particules sont seules à l'écran.
  // Si l'on dézoome au-delà, la vue revient doucement à l'orientation de départ (le dessin des cristaux en dépend).
  get rotationPermise() {
    const t = this.etape.type;
    return t === 'exploration' || t === 'choregraphie' || (t === 'zoom' && this.etat.largeur <= SEUIL_ROTATION_ZOOM);
  }

  tourner(dxPx, dyPx) {
    if (!this.rotationPermise) return;
    const a = 0.008;
    let { droite, haut, avant } = this.camera.base;
    avant = tourner(avant, haut, -dxPx * a); droite = tourner(droite, haut, -dxPx * a);
    avant = tourner(avant, droite, -dyPx * a); haut = tourner(haut, droite, -dyPx * a);
    this.camera.base = interpolerBase({ droite, haut, avant }, { droite, haut, avant }, 0);
  }

  cliquer() { return false; }

  get facteurTaille() { return this.etat.inter.tailles ? 1 : this.d.affichage.facteur_reduction; }

  // Fondus selon la largeur du champ : cristaux (dessin), particules, copies du motif autour.
  fondus(W) {
    if (this.etape.type !== 'zoom' && this.etape.type !== 'question') return { cristaux: 0, particules: 1, copies: 1 };
    if (this.temps2) return { cristaux: 0, particules: 1, copies: 1 };
    const lw = log10(W);
    return {
      cristaux: 1 - lisse(log10(1.5e-8), log10(5e-9), lw),
      particules: lisse(log10(4e-8), log10(1.2e-8), lw),
      copies: lisse(log10(7e-9), log10(4e-9), lw), // 1 = effacées
    };
  }

  get tcAffiche() { return this.temps2 ? this.etat.tc : 0; }

  // Nombre moyen de molécules d'eau par unité CuSO₄ encore dans le solide.
  get eauParUnite() { return this.etatEau.solide / this.plan.nUnites; }

  // ---------------------------------------------------------------- animation
  avancer(dt) {
    const e = this.etape;
    if (!this.fige) this.etat.temps += dt;
    if (this.etat.lecture && e.type === 'zoom') {
      const decades = log10(e.depart_m) - log10(e.fin_lecture_m);
      this.etat.largeur *= 10 ** (-dt * decades / 28);
      if (this.etat.largeur <= e.fin_lecture_m) { this.etat.largeur = e.fin_lecture_m; this.etat.lecture = false; }
    }
    if (e.type === 'choregraphie' && this.etat.lecture) {
      this.etat.tc += dt;
      if (this.etat.tc >= e.fin) { this.etat.tc = e.fin; this.etat.lecture = false; }
    }
    if (this.temps2) this.appliquerTemps();
    if (e.type === 'zoom' && this.etat.largeur > SEUIL_ROTATION_ZOOM * 1.05 && !this.etat.retourBase && this.camera.base !== this.baseDepart) {
      this.etat.retourBase = { de: this.camera.base, t: 0 };
    }
    if (this.etat.retourBase) {
      const rb = this.etat.retourBase;
      rb.t = Math.min(1, rb.t + dt / 0.6);
      this.camera.base = interpolerBase(rb.de, this.baseDepart, lisse(0, 1, rb.t));
      if (rb.t >= 1) { this.etat.retourBase = null; this.camera.base = this.baseDepart; }
    }
  }

  dessiner(ecran, options = {}) {
    const c = this.camera;
    c.ecran = { l: ecran.l, h: ecran.h };
    c.largeur = this.etat.largeur;
    c.centre = [0, 0, 0];
    const f = this.fondus(c.largeur);

    const ctx = this.ctxMacro;
    const dpr = ecran.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, ecran.l, ecran.h);
    if (options.fondCapture) { ctx.fillStyle = options.fondCapture; ctx.fillRect(0, 0, ecran.l, ecran.h); }
    dessinerCristaux(ctx, ecran, c.largeur, f.cristaux, this.d.chauffage.couleurs_solide['5']);
    // Pendant le zoom, un repère montre le point visé (pas sur les captures).
    if (this.etape.type === 'zoom' && c.largeur > 2e-8 && !options.fondCapture) {
      ctx.strokeStyle = 'rgba(192,57,43,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ecran.l / 2, ecran.h / 2, 14, 0, Math.PI * 2); ctx.stroke();
    }

    const r = this.rendu;
    if (!r) return;
    r.canvas.style.opacity = String(f.particules);
    if (f.particules < 0.002) return;
    this.majCopies(f.copies);
    const T = this.temps2 ? (temperature(this.plan, this.etat.tc) ?? 20) : 20;
    const reel = this.etat.inter.tailles;
    this.lotCuGrand.visible = !reel;
    this.lotCuReel.visible = reel;
    const halo = !!(this.etape.halo_eau_libre || this.etat.inter.eaulibre);
    this.lotHaloReduit.visible = halo && !reel;
    this.lotHaloReel.visible = halo && reel;
    for (const e of this.etiquettes) e.opacite = this.etat.inter.etiquettes ? 1 : 0;
    this.etiqCuGrand.opacite *= reel ? 0 : 1;
    this.etiqCuReel.opacite *= reel ? 1 : 0;
    r.dessiner({
      base: c.base,
      centrePm: c.centre.map((v) => v / PM),
      pxParPm: c.pxParMetre * PM,
      temps: this.etat.temps * (this.d.affichage.vitesse_vibration ?? 1),
      // L'agitation augmente avec la température. En réalité, l'amplitude croît comme la racine de T (en kelvins),
      // +34 % de 20 à 250 °C, ce qui ne se voit pas ; elle est exagérée ici (proportionnelle à T : ×1,8),
      // demande de Roger du 08.12.2026, annoncée dans le bandeau.
      amp: this.agitation * this.d.affichage.vibration_pm * ((T + 273) / 293),
      facteur: this.facteurTaille,
      facteurBaton: this.facteurTaille,
      fond: couleurRvb(options.fondCapture || this.d.affichage.fond),
      profondeurPm: 4e4,
      brume: [-0.3 * c.largeur / PM, 0.6 * c.largeur / PM, 0.5],
    });
  }

  majCopies(v) {
    if (!this.lotCopies) return;
    this.lotCopies.visible = this.batonsCopies.visible = v < 0.999;
    if (Math.abs(v - this.fonduCopies) < 0.01 && !(v === 1 && this.fonduCopies !== 1)) return;
    this.fonduCopies = v;
    const fondu = this.bordCopies.map((b) => Math.max(v, 0.6 * lisse(0.6, 1, b)));
    this.lotCopies.definirEtats(fondu.map((x) => [x, 0, 0]));
    const parCopie = this.motif.atomes.length, liaisons = this.motif.liaisons.length;
    this.batonsCopies.definirFondus(this.copies.flatMap((_, k) => Array(liaisons).fill(fondu[k * parCopie])));
  }

  // ---------------------------------------------------------------- textes
  message() {
    const e = this.etape;
    const W = this.etat.largeur;
    if (e.type === 'choregraphie' || e.type === 'exploration') return (this.etat.inter.avance && e.message_avance) || e.message;
    if (e.type !== 'zoom') return null;
    const m = this.d.zoom.messages.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
    return m ? m.texte : null;
  }

  instrument() {
    if (this.etape.type !== 'zoom' && this.etape.type !== 'question') return 'instrument-modele';
    if (this.temps2) return 'instrument-modele';
    const W = this.etat.largeur;
    const m = this.d.zoom.instruments.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
    return m ? m.texte : null;
  }

  get cleEquation() {
    const e = this.etape;
    if (e.equation) return e.equation;
    return e.id === 'mise-en-commun' ? 'equation-hydrate' : 'formule-hydrate';
  }

  lignesCompteurs(t) {
    const esp = this.d.especes;
    const b = this.bilan.compte;
    const n = this.etatEau.solide;
    const parUnite = n / this.plan.nUnites;
    const lignes = [
      { couleur: esp['Cu2+'].couleur, texte: 'Cu²⁺', valeur: b['Cu2+'] },
      { couleur: esp.S.couleur, texte: 'SO₄²⁻', valeur: b.SO4 },
      { texte: t('compteur-charge'), valeur: this.bilan.charge },
      { couleur: esp.O.couleur, texte: t('compteur-eau-solide'), valeur: n },
    ];
    if (this.temps2) lignes.push({ couleur: '#9FB4C8', texte: t('compteur-eau-dehors'), valeur: this.etatEau.vapeur });
    lignes.push({ detail: true, texte: t('compteur-par-unite'), valeur: Number.isInteger(parUnite) ? parUnite : parUnite.toFixed(1).replace('.', ',') });
    return { cle: `${n}|${this.temps2}`, lignes };
  }

  dessinerEncart(ctx, w, h) {
    const tc = this.temps2 ? this.etat.tc : 0;
    const ch = this.d.chauffage;
    const rh = ch.rehydratation;
    const premierDepart = ch.paliers[0].departs[0];
    dessinerTube(ctx, w, h, {
      couleur: couleurSolide(ch.couleurs_solide, this.eauParUnite),
      flamme: this.temps2 && this.etape.type === 'choregraphie' ? 1 - lisse(rh.debut, rh.debut + 1, tc) : 0,
      buee: this.temps2 ? lisse(premierDepart, premierDepart + 4, tc) * (1 - 0.6 * lisse(rh.refroidi, rh.fin, tc)) : 0,
      gouttes: this.temps2 ? lisse(rh.refroidi, rh.refroidi + 1, tc) : 0,
      temperature: this.temps2 ? temperature(this.plan, tc) : null,
      chaud: this.temps2 && tc > rh.arrivees[0] + 1,
    }, this.d.affichage.fond);
    return 'tube à essai';
  }
}
