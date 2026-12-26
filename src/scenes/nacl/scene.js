// Scène NaCl : temps 1 (question, zoom continu de la salière aux ions, exploration du réseau)
// et temps 2 (question, dissolution en 5 étapes : le grain dans l'eau, un Na⁺ puis un Cl⁻ se solvatent,
// le grain se dissout, la solution ; puis mise en commun).
// Ce module ne crée pas d'interface : il calcule l'état et dessine. L'interface (src/interface) le pilote.

import { Camera } from '../../moteur/camera.js';
import { baseDepuisVisee, interpolerBase, tourner, melanger, lisse, borner, couleurRvb, scalaire, soustraire } from '../../moteur/vec.js';
import { genererCristal, genererSurface, voisins, bilan, aleatoire } from './reseau.js';
import { creerDecor, dessinerMacro, dessinerRepere } from './macro.js';
import { dessinerBecher } from './becher.js';
import { dessinerAtome, fondusAtome } from './atome.js';
import { planDissolution, etatDissolution, positionIon, tempsJoue } from './dissolution.js';
import { genererEauReelle } from './eau-reelle.js';

const PM = 1e-12;
const SEUIL_ROTATION_ZOOM = 4e-9; // m : au-dessous, plus de faces du grain dessinées
const log10 = Math.log10;

export class SceneNaCl {
  // options.brouillon : mode brouillon (?brouillon) ; l'essai « eau à sa vraie densité » n'est visible que là.
  constructor(donnees, rendu, ctxMacro, ctxAtome = null, options = {}) {
    this.d = donnees;
    this.rendu = rendu;
    this.brouillon = !!options.brouillon;
    // Essai du 24.12.2026 : l'eau à sa vraie densité (début du temps 2, interrupteur « Toute l'eau »), voile bleu.
    this.eauReelle = this.brouillon ? this.d.temps2.eau_reelle || null : null;
    this.prologue = null;     // { t } : l'eau à sa vraie densité, puis le passage à l'eau dessinée
    this.sauveLargeur = null; // largeur du champ avant « Toute l'eau »
    this.ctxMacro = ctxMacro;
    this.ctxAtome = ctxAtome;
    this.camera = new Camera();
    this.baseDepart = baseDepuisVisee([0.38, -0.42, 1]);
    this.camera.base = this.baseDepart;

    const r = this.d.reseau;
    this.demiArete = r.arete_maille_pm / 2; // distance entre voisins, pm
    this.L = this.d.grain.arete_m;
    this.decor = creerDecor(this.L);
    const n = r.ions_par_arete;
    this.centreCristalPm = [(n - 1) / 2 * this.demiArete, -(n - 1) / 2 * this.demiArete, (n - 1) / 2 * this.demiArete];

    // Ions
    this.cristal = genererCristal(n, r.arete_maille_pm, r.ion_au_coin);
    this.voisins = voisins(this.cristal);
    this.surface = genererSurface(40, n, r.arete_maille_pm, r.ion_au_coin);
    this.bilan = bilan(this.cristal, this.d.especes);
    const alea = aleatoire(2026);
    const phase = () => [alea() * 6.283, alea() * 6.283, alea() * 6.283];
    const sphere = (ion) => {
      const e = this.d.especes[ion.espece];
      return { pos: ion.pos, rayon: e.rayon_pm, couleur: couleurRvb(e.couleur), phase: phase() };
    };
    this.spheresCristal = this.cristal.map(sphere);
    this.spheresSurface = this.surface.map(sphere);

    // Temps 2 : plan de la dissolution et molécules d'eau (corps rigides : même phase de vibration pour O et H).
    this.plan = planDissolution(this.d, this.cristal, this.voisins);
    const eau = this.d.temps2.eau;
    const nM = this.plan.molecules.length;
    const phasesEau = this.plan.molecules.map(() => phase());
    this.spheresO = phasesEau.map((ph) => ({ pos: [0, 0, 0], rayon: eau.rayon_O_pm, couleur: couleurRvb(eau.couleur_O), phase: ph }));
    this.spheresH = phasesEau.flatMap((ph) => [0, 1].map(() => ({ pos: [0, 0, 0], rayon: eau.rayon_H_pm, couleur: couleurRvb(eau.couleur_H), phase: ph })));
    this.etat2 = etatDissolution(this.plan, 0);

    if (rendu) {
      this.lotSurface = rendu.creerLot(this.spheresSurface);
      this.lotCristal = rendu.creerLot(this.spheresCristal, { dynamique: true });
      this.lotO = rendu.creerLot(this.spheresO, { dynamique: true });
      this.lotH = rendu.creerLot(this.spheresH, { dynamique: true });
      rendu.creerAtlas([...Object.values(this.d.especes).map((e) => e.etiquette), 'δ+', 'δ−', 'O', 'H']);
      this.etiqIons = rendu.creerEtiquettes(this.lotCristal, this.cristal.map((ion, i) => ({ index: i, texte: this.d.especes[ion.espece].etiquette })));
      this.etiqO = rendu.creerEtiquettes(this.lotO, phasesEau.map((_, k) => ({ index: k, texte: 'δ−' })));
      this.etiqH = rendu.creerEtiquettes(this.lotH, this.spheresH.map((_, k) => ({ index: k, texte: 'δ+' })));
      // Étiquettes « O » et « H » de l'eau (interrupteur Étiquettes) ; δ+ δ− les remplace quand il est actif.
      this.etiqNomO = rendu.creerEtiquettes(this.lotO, phasesEau.map((_, k) => ({ index: k, texte: 'O' })));
      this.etiqNomH = rendu.creerEtiquettes(this.lotH, this.spheresH.map((_, k) => ({ index: k, texte: 'H' })));
      this.etiqO.seuil = this.etiqH.seuil = this.etiqNomO.seuil = this.etiqNomH.seuil = 7;
    }

    this.etapes = [
      ...this.d.temps1.etapes.map((e) => ({ ...e, temps: 1 })),
      ...this.d.temps2.etapes.map((e) => ({ ...e, temps: 2 })),
    ];
    this.etat = {
      etape: 0,
      largeur: this.etapes[0].largeur_m,
      temps: 0,       // horloge de la vibration thermique
      tc: 0,          // temps de la chorégraphie (temps 2), en secondes
      lecture: false,
      zoomManuel: false,
      inter: { etiquettes: false, voisins: false, compteurs: false, tailles: false, maille: false, ion: false, avance: false, equation: false, delta: false, touteleau: false, agitation: true },
      fonduIon: 0,
      selection: this.cristal.findIndex((ion) => ion.i === 2 && ion.j === 2 && ion.k === 2),
      suivi: false,
      retourBase: null,
    };
    // Maille : cube de 564 pm (3 ions par arête), ion Cl⁻ aux sommets (fiche v0.3).
    this.maille = this.calculerMaille();
    this.fonduSurface = -1;
    this.appliquerTemps();
    this.majEtatsCristal();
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
    this.etat.inter.touteleau = false;
    this.sauveLargeur = null;
    this.prologue = this.eauReelle && e.id === this.eauReelle.etape ? { t: 0 } : null;
    this.etat.zoomManuel = false;
    this.etat.retourBase = null; // un retour d'orientation en cours ne doit pas survivre au changement d'étape
    if (e.temps === 2) {
      this.etat.tc = e.type === 'question' ? e.t : e.debut;
      if (e.type === 'question') this.camera.base = this.baseDepart;
      if (e.type === 'choregraphie') this.etat.lecture = true;
      // Étapes 2 et 3 : l'ion qui se solvate (un Na⁺, puis un Cl⁻) est marqué et suivi.
      if (e.suivre) { this.etat.selection = this.plan.suivis[e.suivre]; this.etat.suivi = true; }
      this.etat.largeur = this.largeurAuto(this.etat.tc);
    } else if (e.type === 'question') {
      this.etat.largeur = e.largeur_m;
      this.camera.base = this.baseDepart;
    } else if (e.type === 'zoom') {
      if (precedent.type === 'question') this.etat.largeur = e.depart_m;
      this.etat.largeur = borner(this.etat.largeur, this.minimum, e.max_m);
      if (precedent.type === 'exploration' || precedent.temps === 2) this.etat.retourBase = { de: this.camera.base, t: 0 };
    } else if (e.type === 'exploration') {
      if (this.etat.largeur > e.max_m || (this.etat.largeur < 1e-9 && !this.etat.inter.ion)) this.etat.largeur = e.largeur_m;
    }
    this.appliquerTemps();
    this.majEtatsCristal();
  }

  // Positions des particules selon le temps : réseau au temps 1, chorégraphie au temps 2.
  appliquerTemps() {
    const t2 = this.temps2;
    this.etat2 = etatDissolution(this.plan, t2 ? this.etat.tc : 0, this.etat2);
    if (!this.lotCristal) return;
    if (t2) this.lotCristal.majPositions(this.etat2.ions);
    else if (this.dernierTemps2 !== false) this.lotCristal.majPositions(Float32Array.from(this.spheresCristal.flatMap((s) => s.pos)));
    this.dernierTemps2 = t2;
    this.lotO.visible = this.lotH.visible = t2;
    if (!t2) return;
    const e = this.etat2;
    this.lotO.majPositions(e.O);
    this.lotH.majPositions(e.H);
    // Visibilité des molécules d'eau (l'eau n'est dessinée que près du grain et autour des ions suivis).
    // Pendant l'eau à sa vraie densité, l'eau dessinée est cachée, puis elle réapparaît.
    const g = this.fonduEauDessinee;
    const f = g > 0 ? Float32Array.from(e.fonduEau, (v) => Math.max(v, g)) : e.fonduEau;
    const cle = f.reduce((s, v, k) => s + v * (k + 1), 0);
    if (cle !== this.cleFondus) {
      this.cleFondus = cle;
      this.lotO.definirEtats(Array.from(f, (v) => [v, 0, 0]));
      this.lotH.definirEtats(Array.from(f).flatMap((v) => [[v, 0, 0], [v, 0, 0]]));
      const fe = Array.from(f);
      const fe2 = fe.flatMap((v) => [v, v]);
      this.etiqO.fondre(fe); this.etiqNomO.fondre(fe);
      this.etiqH.fondre(fe2); this.etiqNomH.fondre(fe2);
    }
  }

  // Caméra de la chorégraphie : largeur du champ, et rapprochement vers le Na⁺ suivi (poids pNa)
  // ou vers le Cl⁻ suivi (poids pCl). Points de passage : [t, largeur, pNa, pCl].
  // (L'utilisateur peut zoomer : la largeur choisie par lui est alors gardée jusqu'à l'étape suivante.)
  cameraAuto(tc) {
    const pts = this.d.temps2.camera;
    const lire = (p) => ({ W: p[1], pNa: p[2] ?? 0, pCl: p[3] ?? 0 });
    if (tc <= pts[0][0]) return lire(pts[0]);
    for (let k = 1; k < pts.length; k++) {
      if (tc <= pts[k][0]) {
        const u = lisse(pts[k - 1][0], pts[k][0], tc);
        const a = lire(pts[k - 1]), b = lire(pts[k]);
        return {
          W: 10 ** (log10(a.W) + (log10(b.W) - log10(a.W)) * u),
          pNa: a.pNa + (b.pNa - a.pNa) * u,
          pCl: a.pCl + (b.pCl - a.pCl) * u,
        };
      }
    }
    return lire(pts[pts.length - 1]);
  }

  largeurAuto(tc) { return this.cameraAuto(tc).W; }

  // Facteur > 1 : on s'éloigne ; < 1 : on s'approche.
  // Limite basse du zoom : 300 pm, ou 1 fm quand l'interrupteur « zoom dans l'ion » est activé.
  get minimum() {
    return this.etat.inter.ion ? this.d.echelle.regle_min_ion_m : (this.etape.min_m ?? 3e-10);
  }

  get maximum() {
    return this.etape.max_m ?? 2e-8;
  }

  zoomer(facteur) {
    if (this.fige || this.eauDenseVisible) return;
    this.etat.largeur = borner(this.etat.largeur * facteur, this.minimum, this.maximum);
    this.etat.zoomManuel = true;
  }

  definirLargeur(m) {
    if (this.fige || this.eauDenseVisible) return;
    this.etat.largeur = borner(m, this.minimum, this.maximum);
    this.etat.zoomManuel = true;
  }

  basculerLecture() {
    // « Toute l'eau » arrête le film : relancer la lecture revient à l'eau dessinée.
    if (this.etat.inter.touteleau) this.basculer('touteleau');
    const e = this.etape;
    if (this.fige || (e.type !== 'zoom' && e.type !== 'choregraphie')) { this.etat.lecture = false; return; }
    if (e.type === 'zoom' && !this.etat.lecture && this.etat.largeur <= e.fin_lecture_m * 1.01) this.etat.largeur = e.depart_m;
    if (e.type === 'choregraphie' && !this.etat.lecture && !e.continu && this.etat.tc >= e.fin - 1e-6) {
      this.etat.tc = e.debut;
      this.etat.zoomManuel = false;
    }
    this.etat.lecture = !this.etat.lecture;
  }

  basculer(nom) {
    if (nom === 'touteleau') { this.basculerEauReelle(); return; }
    this.etat.inter[nom] = !this.etat.inter[nom];
    // Sans le zoom dans l'ion, on remonte à la limite habituelle (300 pm).
    if (nom === 'ion' && !this.etat.inter.ion && !this.fige) this.etat.largeur = Math.max(this.etat.largeur, this.etape.min_m ?? 3e-10);
    this.majEtatsCristal();
  }

  // Rotation : exploration, animations, et zoom dès que les ions sont seuls à l'écran (faces du grain effacées).
  // Si l'on dézoome au-delà, la vue revient doucement à l'orientation de départ (le dessin du grain en dépend).
  get rotationPermise() {
    if (this.eauDenseVisible) return false; // l'eau réelle est calculée pour une vue : elle ne tourne pas
    const t = this.etape.type;
    return t === 'exploration' || t === 'choregraphie' || (t === 'zoom' && this.etat.largeur <= SEUIL_ROTATION_ZOOM);
  }

  tourner(dxPx, dyPx) {
    if (!this.rotationPermise) return;
    const a = 0.008;
    const b = this.camera.base;
    // Glisser horizontal : rotation autour de l'axe vertical de l'écran ; vertical : autour de l'axe horizontal.
    let { droite, haut, avant } = b;
    avant = tourner(avant, haut, -dxPx * a); droite = tourner(droite, haut, -dxPx * a);
    avant = tourner(avant, droite, -dyPx * a); haut = tourner(haut, droite, -dyPx * a);
    this.camera.base = interpolerBase({ droite, haut, avant }, { droite, haut, avant }, 0);
  }

  // Position actuelle d'un ion (pm), sans la vibration.
  positionActuelle(i) {
    return this.temps2 ? positionIon(this.plan, i, tempsJoue(this.plan, this.etat.tc)) : this.cristal[i].pos;
  }

  // Clic ou toucher sur l'écran : sélection de l'ion le plus proche de l'observateur sous le pointeur.
  // Au temps 2, l'ion sélectionné est marqué (anneau sombre).
  cliquer(x, y) {
    if (this.fige || this.eauDenseVisible || this.camera.largeur > 2e-8) return false;
    const c = this.camera;
    const facteur = this.facteurTaille;
    let meilleur = -1, zMin = Infinity;
    this.cristal.forEach((ion, i) => {
      const p = c.projeter(this.positionActuelle(i).map((v) => v * PM));
      const r = this.d.especes[ion.espece].rayon_pm * PM * facteur * c.pxParMetre;
      if ((p.x - x) ** 2 + (p.y - y) ** 2 <= Math.max(r, 8) ** 2 && p.z < zMin) { zMin = p.z; meilleur = i; }
    });
    if (meilleur < 0) return false;
    this.etat.selection = meilleur;
    if (this.temps2) this.etat.suivi = true;
    else if (!this.etat.inter.voisins) this.etat.inter.voisins = true;
    this.majEtatsCristal();
    return true;
  }

  get facteurTaille() {
    // Pendant la dissolution, ions et eau sont à leur vraie taille (eau en représentation compacte).
    if (this.temps2 && this.d.temps2.tailles_reelles?.valeur) return 1;
    return this.etat.inter.tailles ? 1 : this.d.affichage.facteur_reduction;
  }

  // Maille choisie près du centre du cristal : indices de départ dont l'ion est l'espèce demandée aux sommets.
  calculerMaille() {
    const n = this.d.reseau.ions_par_arete;
    const sommet = 'Cl-';
    const depart = [1, 2].map((a) => [a, a, a]).find(([i, j, k]) => {
      const ion = this.cristal.find((x) => x.i === i && x.j === j && x.k === k);
      return ion && ion.espece === sommet && i + 2 < n;
    });
    const [i0, j0, k0] = depart;
    const membres = new Set();
    this.cristal.forEach((x, idx) => {
      if (x.i >= i0 && x.i <= i0 + 2 && x.j >= j0 && x.j <= j0 + 2 && x.k >= k0 && x.k <= k0 + 2) membres.add(idx);
    });
    const d = this.demiArete;
    const a = [i0 * d, -j0 * d, k0 * d], b = [(i0 + 2) * d, -(j0 + 2) * d, (k0 + 2) * d];
    return { depart, membres, min: a.map((v, q) => Math.min(v, b[q])), max: a.map((v, q) => Math.max(v, b[q])), sommet };
  }

  majEtatsCristal() {
    if (!this.lotCristal) return;
    const sel = this.etat.selection;
    const dans = (i) => !this.temps2 || this.etat2.dansCristal[i] === 1;
    const proches = new Set([sel, ...this.voisins[sel].filter(dans)]);
    const v = this.etat.inter.voisins && dans(sel);
    // Au temps 2, la maille n'a de sens que tant que ses 27 ions sont encore dans le cristal.
    const m = this.etat.inter.maille && [...this.maille.membres].every(dans);
    const attenuation = (i) => (m && !this.maille.membres.has(i) ? 0.88 : v && !proches.has(i) ? 0.78 : 0);
    const marque = this.etat.inter.voisins || this.etat.inter.ion || (this.temps2 && this.etat.suivi);
    const fb = this.fonduBoule || 0;
    this.lotCristal.definirEtats(this.cristal.map((_, i) => [i === sel ? fb : 0, attenuation(i), marque && i === sel && fb < 0.5 ? 1 : 0]));
    this.etiqIons.fondre(this.cristal.map((_, i) => Math.max(attenuation(i) ? 0.85 : 0, i === sel ? fb : 0)));
    this.cleEtats = `${m}|${v}|${this.temps2 ? this.etat2.dansCristal.reduce((s, x) => s + x, 0) : 216}`;
    if (m) this.rendu.definirBoite(this.maille.min, this.maille.max);
    else this.rendu.definirBoite(null);
  }

  // ------------------------------------------------------------------- caméra
  // Centre de la vue en fonction de la largeur du champ (trajectoire du zoom).
  centrePour(W) {
    const L = this.L;
    const grain = [L / 2, -L / 2, L / 2];
    const lw = log10(W);
    let c;
    if (W >= 1e-3) {
      // Zoom vers un point fixe : le grain étudié garde la même place à l'écran de 10 cm à 1 mm.
      c = melanger(grain, this.decor.centreVue, (W - 1e-3) / (0.1 - 1e-3));
    } else {
      // En dessous d'un millimètre, c'est le coin du grain qui garde sa place à l'écran.
      c = melanger([0, 0, 0], grain, W / 1e-3);
    }
    const cristal = this.centreCristalPm.map((v) => v * PM);
    // En exploration et au temps 2, la vue reste centrée sur le cube, quelle que soit l'échelle.
    const centre = this.etape.type === 'exploration' || this.temps2;
    c = centre ? cristal : melanger(c, cristal, lisse(log10(2e-8), log10(3e-9), lw));
    // Temps 2 : la caméra se rapproche de l'ion qui se solvate, puis le suit un moment.
    if (this.temps2) {
      const { pNa, pCl } = this.cameraAuto(this.etat.tc);
      const t = tempsJoue(this.plan, this.etat.tc);
      // La caméra suit une position moyennée sur 4 s : elle ne reproduit pas chaque écart de l'ion.
      const moyenne = (q) => {
        let m = [0, 0, 0];
        for (let k = -4; k <= 4; k++) m = m.map((v, x) => v + positionIon(this.plan, q, Math.max(0, t + k * 0.5))[x] / 9);
        return m.map((v) => v * PM);
      };
      if (pNa > 0) c = melanger(c, moyenne(this.plan.suivis['Na+']), pNa);
      if (pCl > 0) c = melanger(c, moyenne(this.plan.suivis['Cl-']), pCl);
    }
    // Zoom dans l'ion : on se rapproche de l'ion sélectionné, en suivant sa vibration (et son trajet).
    const fi = this.etat.fonduIon * lisse(log10(6e-10), log10(2.5e-10), lw);
    if (fi > 0) c = melanger(c, this.centreIonSelectionne(), fi);
    return c;
  }

  // Position (m) de l'ion sélectionné, vibration comprise (même formule que le rendu).
  centreIonSelectionne() {
    const s = this.spheresCristal[this.etat.selection];
    const p = this.positionActuelle(this.etat.selection);
    const t = this.etat.temps * (this.d.affichage.vitesse_vibration ?? 1);
    const A = this.agitation * this.d.affichage.vibration_pm;
    return [
      (p[0] + A * Math.sin(t * 5.1 + s.phase[0])) * PM,
      (p[1] + A * Math.sin(t * 4.3 + s.phase[1])) * PM,
      (p[2] + A * Math.sin(t * 5.9 + s.phase[2])) * PM,
    ];
  }

  // Grandeurs de fondu entre représentations, selon la largeur du champ.
  fondus(W) {
    const lw = log10(W);
    // Exploration et temps 2 : les ions seuls (modèle), à toutes les échelles permises.
    if (this.etape.type === 'exploration' || this.temps2) return { ions: 1, faces: 0, surface: 1 };
    return {
      ions: lisse(log10(3e-8), log10(8e-9), lw),                       // les ions apparaissent
      faces: 1 - lisse(log10(7e-9), log10(4e-9), lw),                  // les faces du grain s'effacent
      surface: lisse(log10(5e-9), log10(2.8e-9), lw),                  // le reste du grain s'efface
    };
  }

  // ---------------------------------------------------------------- animation
  avancer(dt) {
    const e = this.etape;
    if (!this.fige) this.etat.temps += dt;
    const cibleIon = this.etat.inter.ion ? 1 : 0;
    if (this.etat.fonduIon !== cibleIon) {
      const pas = dt / 0.6;
      this.etat.fonduIon = cibleIon > this.etat.fonduIon ? Math.min(1, this.etat.fonduIon + pas) : Math.max(0, this.etat.fonduIon - pas);
    }
    if (this.etat.lecture && e.type === 'zoom') {
      // Vitesse logarithmique constante : environ 40 s de 10 cm à 2 nm.
      const decades = log10(e.depart_m) - log10(e.fin_lecture_m);
      this.etat.largeur *= 10 ** (-dt * decades / 40);
      if (this.etat.largeur <= e.fin_lecture_m) { this.etat.largeur = e.fin_lecture_m; this.etat.lecture = false; }
    }
    if (e.type === 'choregraphie') {
      if (this.etat.lecture && this.prologue) {
        this.prologue.t += dt;
        if (this.prologue.t >= this.dureePrologue) this.prologue = null;
      } else if (this.etat.lecture) {
        this.etat.tc += dt;
        if (!e.continu && this.etat.tc >= e.fin) { this.etat.tc = e.fin; this.etat.lecture = false; }
      }
      if (!this.etat.zoomManuel && !this.etat.inter.ion) this.etat.largeur = this.largeurAuto(this.etat.tc);
    }
    if (this.temps2) {
      this.appliquerTemps();
      const cle = `${this.etat.inter.maille && [...this.maille.membres].every((i) => this.etat2.dansCristal[i] === 1)}|${this.etat.inter.voisins && this.etat2.dansCristal[this.etat.selection] === 1}|${this.etat2.dansCristal.reduce((s, x) => s + x, 0)}`;
      if (cle !== this.cleEtats && (this.etat.inter.maille || this.etat.inter.voisins)) this.majEtatsCristal();
    }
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

  // Dessine les couches (2D, WebGL, atome). fondCapture : fond blanc pour la capture.
  dessiner(ecran, options = {}) {
    const c = this.camera;
    c.ecran = { l: ecran.l, h: ecran.h };
    c.largeur = this.etat.largeur;
    c.centre = this.centrePour(c.largeur);
    const f = this.fondus(c.largeur);
    this.derniersFondus = f;

    // Couche 2D (sous les ions) : décor du temps 1.
    const ctx = this.ctxMacro;
    const dpr = ecran.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, ecran.l, ecran.h);
    if (options.fondCapture) { ctx.fillStyle = options.fondCapture; ctx.fillRect(0, 0, ecran.l, ecran.h); }
    // Voile bleu (essai, brouillon) : l'eau qu'on ne dessine pas remplit tout l'espace.
    const voile = options.fondCapture ? 0 : this.voile;
    if (voile > 0) {
      const [vr, vg, vb] = couleurRvb(this.eauReelle.couleur_voile).map((v) => Math.round(v * 255));
      ctx.fillStyle = `rgba(${vr}, ${vg}, ${vb}, ${voile})`;
      ctx.fillRect(0, 0, ecran.l, ecran.h);
    }
    if (!this.temps2 && this.etape.type !== 'exploration' && (f.faces > 0.001 || c.largeur > 1e-8)) {
      dessinerMacro(ctx, c, this.decor, { couleurTable: this.d.affichage.couleur_support, opaciteFaces: f.faces, repereCible: this.etape.type === 'zoom' && !options.fondCapture });
    }

    // Zoom dans l'ion : la boule de l'ion sélectionné s'efface, le schéma (ou le nuage) prend le relais.
    const fa = fondusAtome(c.largeur);
    const fb = this.etat.fonduIon > 0 ? (1 - fa.boule) * this.etat.fonduIon : 0;
    if (Math.abs(fb - (this.fonduBoule || 0)) > 0.01 || (fb === 0 && this.fonduBoule)) { this.fonduBoule = fb; this.majEtatsCristal(); }
    const ca = this.ctxAtome;
    if (ca) {
      ca.setTransform(dpr, 0, 0, dpr, 0, 0);
      ca.clearRect(0, 0, ecran.l, ecran.h);
      ca.canvas.style.opacity = String(this.etat.fonduIon);
      if (this.etat.fonduIon > 0 && c.largeur < 6e-10) {
        const ion = this.cristal[this.etat.selection];
        const esp = this.d.especes[ion.espece];
        dessinerAtome(ca, c, { centre: this.centreIonSelectionne(), rayonAffiche: esp.rayon_pm * PM * this.facteurTaille, espece: esp },
          { avance: this.etat.inter.avance, texteRepere: options.texteRepere || 'noyau' });
      }
    }

    // Couche WebGL : rien à dessiner tant que les ions ne sont pas visibles, ni au cœur de l'ion
    // (en dessous de 150 pm, la précision du calcul graphique ne suffit plus ; la couche 2D prend le relais).
    const r = this.rendu;
    if (!r) return;
    // Dans le zoom dans l'ion, les voisins s'estompent derrière le schéma de l'atome.
    const estompe = this.etat.fonduIon * (1 - fa.boule) * 0.6;
    const visibleGl = c.largeur > 1.5e-10 ? f.ions * (1 - estompe) : 0;
    r.canvas.style.opacity = String(visibleGl);
    if (visibleGl < 0.002) return;
    this.majFonduSurface(f.surface);
    let fond = couleurRvb(options.fondCapture || this.d.affichage.fond);
    if (voile > 0) { const cv = couleurRvb(this.eauReelle.couleur_voile); fond = fond.map((v, k) => v + (cv[k] - v) * voile); }
    if (this.eauReelle) this.majEauReelle(ecran, c);
    const delta = this.temps2 && this.etat.inter.avance && this.etat.inter.delta;
    this.etiqIons.opacite = this.etat.inter.etiquettes ? 1 : 0;
    this.etiqO.opacite = this.etiqH.opacite = delta ? 1 : 0;
    this.etiqNomO.opacite = this.etiqNomH.opacite = this.etat.inter.etiquettes && !delta ? 1 : 0;
    r.dessiner({
      base: c.base,
      centrePm: c.centre.map((v) => v / PM),
      pxParPm: c.pxParMetre * PM,
      temps: this.etat.temps * (this.d.affichage.vitesse_vibration ?? 1),
      amp: this.agitation * this.d.affichage.vibration_pm,
      facteur: this.facteurTaille,
      facteurBaton: this.facteurTaille,
      fond,
      profondeurPm: 4e4,
      brume: [-0.3 * c.largeur / PM, 0.5 * c.largeur / PM, 0.55],
    });
  }

  majFonduSurface(v) {
    if (!this.lotSurface) return;
    this.lotSurface.visible = v < 0.999;
    if (Math.abs(v - this.fonduSurface) < 0.01 && !(v === 1 && this.fonduSurface !== 1)) return;
    this.fonduSurface = v;
    // Les ions du bord de la zone dessinée s'effacent aussi, pour ne pas montrer de limite nette.
    this.lotSurface.definirEtats(this.surface.map((ion) => [Math.max(v, lisse(0.8, 1, ion.bord)), 0, 0]));
  }

  // Message à afficher : selon l'échelle (zoom), l'étape (temps 2) ou le zoom dans l'ion.
  message() {
    const e = this.etape;
    const W = this.etat.largeur;
    if (this.etat.inter.ion && W < 3e-10 * 1.0001) {
      const m = this.d.temps1.messages_ion.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
      if (m) return this.etat.inter.avance ? m.texte_avance : m.texte;
    }
    if (this.etat.inter.touteleau) return this.messageEau('toute');
    if (this.prologue) return this.messageEau(this.prologue.t < this.eauReelle.prologue_s.vraie ? 'vraie' : 'dessinee');
    if (e.type === 'choregraphie') return (this.etat.inter.avance && e.message_avance) || e.message;
    if (e.type !== 'zoom') return null;
    const m = this.d.temps1.messages.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
    if (m && m.texte === 'message-ions' && !this.agitation) return 'message-ions-sans-agitation';
    return m ? m.texte : null;
  }

  // Instrument capable de montrer l'image à cette échelle (affiché sous la règle).
  instrument() {
    const W = this.etat.largeur;
    if (this.etape.type === 'exploration' || this.temps2) return 'instrument-modele';
    const m = (this.d.temps1.instruments || []).find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
    return m ? m.texte : null;
  }

  // Compteurs : nombres d'ions (toujours 108 et 108) et, au temps 2, combien sont encore dans le cristal.
  compteurs() {
    const dansCristal = this.temps2 ? this.etat2.dansCristal.reduce((s, x) => s + x, 0) : this.cristal.length;
    return { ...this.bilan, dansCristal, total: this.cristal.length };
  }

  // Lignes des compteurs (interface). t(cle) : texte de l'interface ou de la scène.
  lignesCompteurs(t) {
    const b = this.compteurs();
    const lignes = Object.entries(b.compte).map(([esp, n]) => ({ couleur: this.d.especes[esp].couleur, texte: this.d.especes[esp].etiquette, valeur: n }));
    lignes.push({ texte: t('compteur-charge'), valeur: b.charge });
    if (this.temps2) lignes.push({ detail: true, texte: t('compteur-cristal'), valeur: b.dansCristal, suite: ` / ${b.total}` });
    return { cle: `${b.dansCristal}|${this.temps2}`, lignes };
  }

  get cleEquation() { return 'equation-dissolution'; }

  interrupteurVisible(nom) {
    if (nom === 'agitation') return !this.fige;
    // « Toute l'eau » : essai du 24.12.2026, en mode brouillon, pendant les animations du temps 2.
    if (nom === 'touteleau') return !!this.eauReelle && this.temps2 && this.etape.type === 'choregraphie';
    // « Tailles réelles » : inutile pendant la dissolution, où tout est déjà à sa vraie taille.
    return !(nom === 'tailles' && this.temps2);
  }

  // Interrupteur « Agitation thermique » (26.12.2026) : coupé, les particules ne vibrent plus (structure plus lisible).
  get agitation() { return this.etat.inter.agitation === false ? 0 : 1; }

  // Bandeau des simplifications : une version avec l'essai de l'eau réelle, en mode brouillon.
  get cleSimplifications() { return this.eauReelle ? 'simplifications-brouillon' : 'simplifications'; }

  // ------------------------------------------------- eau à sa vraie densité (essai du 24.12.2026, brouillon)
  get dureePrologue() { const d = this.eauReelle.prologue_s; return d.vraie + d.fondu + d.dessinee; }

  // Avancement du passage de l'eau réelle à l'eau dessinée : 0 avant, 1 après.
  get passageEau() {
    if (!this.prologue) return 1;
    const d = this.eauReelle.prologue_s;
    return lisse(d.vraie, d.vraie + d.fondu, this.prologue.t);
  }

  // L'eau réelle est-elle (au moins en partie) à l'écran ?
  get eauDenseVisible() {
    if (!this.eauReelle) return false;
    if (this.etat.inter.touteleau) return true;
    return !!this.prologue && this.prologue.t < this.eauReelle.prologue_s.vraie + this.eauReelle.prologue_s.fondu;
  }

  // Fondu supplémentaire de l'eau dessinée (0 : comme d'habitude, 1 : cachée).
  get fonduEauDessinee() {
    if (!this.eauReelle) return 0;
    if (this.etat.inter.touteleau) return 1;
    return 1 - this.passageEau;
  }

  // Voile bleu : pendant le temps 2, sauf à la question qui l'ouvre ; il apparaît pendant le passage.
  get voile() {
    if (!this.eauReelle || !this.temps2 || this.etape.id === 'question-2') return 0;
    return this.passageEau;
  }

  messageEau(phase) {
    const m = this.eauReelle.messages.find((x) => x.phase === phase);
    return m ? m.message : null;
  }

  // Interrupteur « Toute l'eau » : le film s'arrête et le champ est ramené à 7 nm au plus (au-delà, il faudrait
  // trop de molécules pour couvrir l'écran) ; en le coupant, on retrouve la largeur d'avant.
  basculerEauReelle() {
    const on = !this.etat.inter.touteleau && !!this.eauReelle && this.temps2 && this.etape.type === 'choregraphie';
    if (on) {
      this.prologue = null;
      this.etat.lecture = false;
      this.sauveLargeur = { largeur: this.etat.largeur, manuel: this.etat.zoomManuel };
      this.etat.largeur = Math.min(this.etat.largeur, this.eauReelle.largeur_max_m);
      this.etat.zoomManuel = true;
    } else if (this.sauveLargeur) {
      this.etat.largeur = this.sauveLargeur.largeur;
      this.etat.zoomManuel = this.sauveLargeur.manuel;
      this.sauveLargeur = null;
    }
    this.etat.inter.touteleau = on;
    this.cleEauDense = null;
    if (this.temps2) this.appliquerTemps();
  }

  // Pour les tests et la console : saute l'eau réelle du début et lance la chorégraphie.
  passerPrologue() {
    this.prologue = null;
    if (this.temps2) this.appliquerTemps();
  }

  // Lots de l'eau réelle, créés au premier besoin (capacité fixe ; les places en trop restent invisibles).
  preparerLotsEauReelle() {
    if (this.lotDenseO || !this.rendu) return;
    const p = this.eauReelle, eau = this.d.temps2.eau;
    const M = p.maximum;
    const alea = aleatoire(2412);
    const phases = Array.from({ length: M }, () => [alea() * 6.283, alea() * 6.283, alea() * 6.283]);
    // Moment où chaque molécule s'efface pendant le passage (0 à 1), tiré une fois pour toutes.
    this.departsEau = Float32Array.from({ length: M }, () => alea());
    const cO = couleurRvb(eau.couleur_O), cH = couleurRvb(eau.couleur_H);
    this.lotDenseO = this.rendu.creerLot(phases.map((ph) => ({ pos: [0, 0, 0], rayon: eau.rayon_O_pm, couleur: cO, phase: ph })));
    this.lotDenseH = this.rendu.creerLot(phases.flatMap((ph) => [0, 1].map(() => ({ pos: [0, 0, 0], rayon: eau.rayon_H_pm, couleur: cH, phase: ph }))));
    this.lotDenseO.visible = this.lotDenseH.visible = false;
    this.fondusDenseO = new Float32Array(M).fill(1);
    this.fondusDenseH = new Float32Array(2 * M).fill(1);
  }

  // Calcule l'eau réelle pour la vue (une fois par vue), puis règle les fondus de chaque molécule.
  majEauReelle(ecran, cam) {
    const visible = this.eauDenseVisible;
    if (!visible) {
      if (this.lotDenseO) this.lotDenseO.visible = this.lotDenseH.visible = false;
      return;
    }
    this.preparerLotsEauReelle();
    if (!this.lotDenseO) return;
    const M = this.eauReelle.maximum;
    const cle = [ecran.l, ecran.h, cam.largeur.toExponential(4), ...cam.centre.map((v) => (v / PM).toFixed(0)), ...cam.base.avant.map((v) => v.toFixed(4)), this.etat.tc.toFixed(3)].join('|');
    if (cle !== this.cleEauDense) {
      this.cleEauDense = cle;
      const E = this.etat2.ions;
      const ions = this.cristal.map((ion, i) => ({ pos: [E[i * 3], E[i * 3 + 1], E[i * 3 + 2]], espece: ion.espece }));
      const pxParPm = cam.pxParMetre * PM;
      this.eauDense = genererEauReelle(
        { base: cam.base, centre: cam.centre.map((v) => v / PM), demiL: ecran.l / 2 / pxParPm, demiH: ecran.h / 2 / pxParPm },
        ions, this.eauReelle, this.d.temps2.eau);
      const O = new Float32Array(M * 3), H = new Float32Array(M * 6);
      O.set(this.eauDense.O); H.set(this.eauDense.H);
      this.lotDenseO.majPositions(O);
      this.lotDenseH.majPositions(H);
      this.cleFondusDense = null;
    }
    // Fondus : toutes visibles, puis chacune s'efface à son tour pendant le passage (15 % de sa durée).
    const n = this.eauDense.n;
    const u = this.etat.inter.touteleau || !this.prologue ? 0 : borner((this.prologue.t - this.eauReelle.prologue_s.vraie) / this.eauReelle.prologue_s.fondu, 0, 1);
    const cleF = `${n}|${u.toFixed(3)}`;
    if (cleF !== this.cleFondusDense) {
      this.cleFondusDense = cleF;
      for (let k = 0; k < M; k++) {
        const f = k >= n ? 1 : borner((u - this.departsEau[k] * 0.85) / 0.15, 0, 1);
        this.fondusDenseO[k] = f;
        this.fondusDenseH[2 * k] = this.fondusDenseH[2 * k + 1] = f;
      }
      this.lotDenseO.definirFondus(this.fondusDenseO);
      this.lotDenseH.definirFondus(this.fondusDenseH);
    }
    this.lotDenseO.visible = this.lotDenseH.visible = true;
  }

  messageParDefaut() {
    if (this.etape.type !== 'exploration') return null;
    return { cle: this.etat.inter.maille ? 'aide-maille' : 'coin-du-grain', aide: 'aide-reseau' };
  }

  // Encart macro (en haut à gauche) : salière, grain, ou bécher au temps 2. Renvoie la légende.
  dessinerEncart(ctx, ew, eh) {
    if (this.temps2) {
      dessinerBecher(ctx, ew, eh, this.fractionCristal, this.etat.tc, this.d.affichage.fond);
      return 'bécher';
    }
    if (!this.camEncart) this.camEncart = new Camera();
    const cam = this.camEncart;
    const W = this.etat.largeur;
    cam.base = this.baseDepart;
    cam.ecran = { l: ew, h: eh };
    const grand = W > 4e-3;
    cam.largeur = grand ? 0.13 : 1.4e-3;
    cam.centre = grand ? this.centrePour(0.1) : [this.L / 2, -this.L / 2, this.L / 2];
    ctx.fillStyle = this.d.affichage.fond;
    ctx.fillRect(0, 0, ew, eh);
    dessinerMacro(ctx, cam, this.decor, { couleurTable: this.d.affichage.couleur_support, opaciteFaces: 1 });
    dessinerRepere(ctx, cam, this.camera);
    return grand ? 'salière' : 'grain de sel';
  }

  // Fraction des ions encore dans le cristal (taille du grain dans le bécher).
  get fractionCristal() {
    return this.compteurs().dansCristal / this.cristal.length;
  }

  // Contrôles (utilisés par les tests automatiques et la console) : écart entre deux ions voisins à l'écran.
  mesureVoisinsPx() {
    const a = this.cristal[0], b = this.cristal[this.voisins[0][0]];
    const pa = this.camera.projeter(a.pos.map((v) => v * PM));
    const pb = this.camera.projeter(b.pos.map((v) => v * PM));
    const ecart = soustraire([pa.x, pa.y, 0], [pb.x, pb.y, 0]);
    const vrai = soustraire(b.pos, a.pos).map((v) => v * PM);
    const attendu = Math.hypot(scalaire(vrai, this.camera.base.droite), scalaire(vrai, this.camera.base.haut)) * this.camera.pxParMetre;
    return { mesure: Math.hypot(ecart[0], ecart[1]), attendu };
  }
}
