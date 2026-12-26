// Scène « le flocon de neige » (surprise de Noël du 24.12.2026, en brouillon) : du flocon aux molécules d'eau
// de la glace, ponts hydrogène, puis glace et eau liquide comparées (pourquoi la glace flotte).
//
// Temps 1 : question 1 ; zoom du flocon (4 mm) jusqu'aux molécules du coin d'une plaque ; exploration du réseau.
// Temps 2 : question 2 ; deux cubes de 2 nm (glace, eau liquide) et le nombre de molécules ; mise en commun.
// Données de la glace et de l'eau liquide calculées hors ligne : outils/glace.py → scenes/flocon/glace.json.

import { Camera } from '../../moteur/camera.js';
import { baseDepuisVisee, interpolerBase, tourner, lisse, borner, couleurRvb, melanger, scalaire } from '../../moteur/vec.js';
import { aleatoire } from '../nacl/reseau.js';
import { dessinerFlocon, POINTE, FLOCON } from './flocon2d.js';

const PM = 1e-12;
const log10 = Math.log10;
const POLICE = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
export const BASE_DESSUS = baseDepuisVisee([0, 0, -1], [0, 1, 0]);
const DUREE_CENTRAGE = 1.2; // s : de la fin du zoom au centre de l'exploration
const SANS_ROTATION = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const Z_CENTRE = -350;     // pm : profondeur visée (le dessus de la glace est à z = 0)

export class SceneFlocon {
  constructor(donnees, rendu, ctxMacro, ctxAtome = null) {
    this.d = donnees;
    this.rendu = rendu;
    this.ctxMacro = ctxMacro;
    this.ctx = ctxAtome || null;
    this.camera = new Camera();
    this.camera.base = BASE_DESSUS;
    const g = this.d.glace, esp = this.d.especes, aff = this.d.affichage;
    const alea = aleatoire(1224);
    const phase = () => [alea() * 6.283, alea() * 6.283, alea() * 6.283];
    const cO = couleurRvb(esp.O.couleur), cH = couleurRvb(esp.H.couleur), cP = couleurRvb(aff.couleur_ponts);
    const sphere = (pos, e, ph) => ({ pos: pos.slice(), rayon: esp[e].rayon_pm, couleur: e === 'O' ? cO : cH, phase: ph });

    // ---- coin de glace (bout d'une branche) : O de chaque molécule, puis ses 2 H.
    const coin = g.coin;
    this.coin = coin;
    this.nCoin = coin.O.length;
    const phCoin = coin.O.map(() => phase());
    this.spheresCoin = [...coin.O.map((p, k) => sphere(p, 'O', phCoin[k])), ...coin.H.map((p, k) => sphere(p, 'H', phCoin[k >> 1]))];
    this.batonsCoin = coin.H.map((p, k) => ({ a: coin.O[k >> 1], b: p, rayon: aff.rayon_baton_pm, couleurA: cO, couleurB: cH, phase: phCoin[k >> 1] }));
    // Bord arrondi du coin adouci : les molécules s'y effacent ; la pointe et ses deux faces restent nettes.
    const Rc = coin.rayon_pm;
    this.fonduMol = coin.O.map((p) => lisse(Rc - 1100, Rc - 150, Math.hypot(p[0], p[1])));
    // Ponts hydrogène : trois points entre l'H donneur et l'O accepteur.
    this.pointsPonts = [];
    this.fonduPoints = [];
    for (const [h, o] of coin.ponts) {
      const H = coin.H[h], O = coin.O[o];
      const f = Math.max(this.fonduMol[h >> 1], this.fonduMol[o]);
      for (const t of [0.28, 0.5, 0.72]) {
        this.pointsPonts.push({ pos: melanger(H, O, t), rayon: aff.rayon_point_pm, couleur: cP, phase: phCoin[h >> 1] });
        this.fonduPoints.push(f);
      }
    }
    // Molécule choisie au départ pour « Voisins » : 4 voisines, près du centre de l'exploration, et visible de dessus
    // (couche du haut : aucune molécule posée devant elle).
    const ce = this.d.exploration.centre_pm;
    let choix = 0, dmin = Infinity;
    coin.O.forEach((p, k) => {
      if (coin.voisins[k].length !== 4 || p[2] < -200) return;
      const dd = Math.hypot(p[0] - ce[0], p[1] - ce[1]);
      if (dd < dmin) { dmin = dd; choix = k; }
    });
    this.selectionDefaut = choix;

    // ---- temps 2 : cube de glace et cube d'eau liquide (positions selon l'écran : côte à côte ou l'un sur l'autre).
    this.cubes = ['cube_glace', 'cube_liquide'].map((nom) => {
      const c = g[nom];
      const ph = c.O.map(() => phase());
      return {
        nom, n: c.n, cote: c.cote_pm, O: c.O, H: c.H,
        spheres: [...c.O.map((p, k) => sphere(p, 'O', ph[k])), ...c.H.map((p, k) => sphere(p, 'H', ph[k >> 1]))],
      };
    });
    this.disposition = null;

    if (rendu) {
      this.lotCoin = rendu.creerLot(this.spheresCoin);
      this.lotBatonsCoin = rendu.creerBatons(this.batonsCoin);
      this.lotPonts = rendu.creerLot(this.pointsPonts);
      this.lotPonts.definirFondus(Float32Array.from(this.fonduPoints));
      this.lotBatonsCoin.definirFondus(Float32Array.from(coin.H, (_, k) => this.fonduMol[k >> 1]));
      this.lotsCubes = this.cubes.map((c) => rendu.creerLot(c.spheres, { dynamique: true }));
      rendu.creerAtlas(['O', 'H']);
      this.etiquettes = rendu.creerEtiquettes(this.lotCoin, this.spheresCoin.map((s, k) => ({ index: k, texte: k < this.nCoin ? 'O' : 'H' })));
      this.etiquettes.seuil = 9;
    }

    this.etapes = this.d.etapes.map((e) => ({ ...e }));
    this.etat = {
      etape: 0,
      largeur: this.etapes[0].largeur_m,
      temps: 0,
      tc: 0,
      lecture: false,
      zoomManuel: false,
      inter: { ponts: true, voisins: false, etiquettes: false, tailles: false, agitation: true },
      centre: [0, 0, Z_CENTRE], // pm, par rapport à la pointe du coin (hors zoom)
      anim: null,
      selection: this.selectionDefaut,
      ajuster: false,
      // Comparaison : les deux cubes tournent ensemble, chacun sur lui-même ; zoom vers l'un des deux.
      cubes: { rotation: SANS_ROTATION, facteur: 1, cible: 0, vise: [0, 0] },
    };
    this.cleEtats = null;
  }

  get etape() { return this.etapes[this.etat.etape]; }
  get fige() { return this.etape.type === 'question'; }
  get temps2() { return this.etape.temps === 2; }

  allerEtape(i) {
    i = borner(i, 0, this.etapes.length - 1);
    const e = this.etapes[i];
    const precedent = this.etape;
    this.etat.etape = i;
    this.etat.lecture = false;
    this.etat.zoomManuel = false;
    this.etat.anim = null;
    const ex = this.d.exploration;
    this.etat.cubes = { rotation: SANS_ROTATION, facteur: 1, cible: 0, vise: [0, 0] };
    this.disposition = null;
    if (e.temps === 2) {
      this.camera.base = BASE_DESSUS;
      if (e.id === 'question-2') {
        // Image sous la question : le coin de glace, vu de dessus (on n'a pas encore compté).
        this.etat.largeur = ex.largeur_m;
        this.etat.centre = ex.centre_pm.slice();
        this.etat.tc = 0;
      } else {
        this.etat.tc = e.type === 'choregraphie' ? e.debut : this.d.comparaison.fin;
        if (e.type === 'choregraphie') this.etat.lecture = true;
        this.etat.ajuster = true;
      }
    } else if (e.type === 'question') {
      this.camera.base = BASE_DESSUS;
      this.etat.largeur = e.largeur_m;
      this.etat.tc = 0;
    } else if (e.type === 'zoom') {
      this.camera.base = BASE_DESSUS;
      this.etat.tc = 0;
      if (precedent.type === 'question') { this.etat.largeur = e.depart_m; this.etat.lecture = true; }
      this.etat.largeur = borner(this.etat.largeur, e.min_m, e.max_m);
    } else if (e.type === 'exploration') {
      this.etat.tc = 0;
      if (this.etat.largeur > e.max_m || this.etat.largeur < e.min_m || precedent.temps === 2) this.etat.largeur = e.largeur_m;
      if (precedent.temps === 2) { this.camera.base = BASE_DESSUS; this.etat.centre = ex.centre_pm.slice(); }
      else {
        // Vue de dessus, comme à la fin du zoom : les hexagones se lisent ; c'est l'élève qui fait tourner (26.12.2026).
        this.camera.base = BASE_DESSUS;
        this.etat.centre = this.centreZoomPm(this.etat.largeur);
        this.animerVers(BASE_DESSUS, ex.centre_pm, DUREE_CENTRAGE);
      }
    }
    this.cleEtats = null;
  }

  animerVers(base, centre, duree) {
    this.etat.anim = { de: { base: this.camera.base, centre: this.etat.centre.slice() }, vers: { base, centre: centre.slice() }, t: 0, duree };
  }

  // Zoom : point visé (m, coordonnées du flocon). De loin, le centre du flocon ; de près, juste derrière la pointe
  // du coin, qui tombe aux trois quarts de la largeur de l'écran.
  centreZoom(W) {
    const s = lisse(log10(5e-3), log10(5e-4), log10(W));
    return [s * (POINTE[0] - 0.3 * W), s * POINTE[1]];
  }

  // Même point, en pm, par rapport à la pointe du coin (repère des molécules).
  centreZoomPm(W) {
    const c = this.centreZoom(W);
    return [(c[0] - POINTE[0]) / PM, (c[1] - POINTE[1]) / PM, Z_CENTRE];
  }

  get minimum() { return this.etape.min_m ?? 2e-9; }
  get maximum() { return this.etape.max_m ?? 1.2e-8; }

  // Comparaison des cubes : seule étape du temps 2 où l'on peut zoomer et tourner (demande de Roger, 26.12.2026).
  get comparaison() { return this.etape.id === 'comparaison'; }

  // Cube le plus proche du point (px) de l'écran : c'est vers lui que va le zoom.
  viserCube(x, y) {
    if (!this.comparaison || !this.ecran || !this.centresCubes || x === undefined) return;
    const d = this.centresCubes.map((p) => { const q = this.ecranDe(p); return Math.hypot(q.x - x, q.y - y); });
    this.etat.cubes.cible = d[0] <= d[1] ? 0 : 1;
  }

  // Facteur 1 : les deux cubes en entier. Le plus petit laisse voir largeur_min_m.
  zoomerCubes(facteur) {
    const fMin = Math.min(1, this.d.comparaison.largeur_min_m / (this.largeurCubes || 7.8e-9));
    this.etat.cubes.facteur = borner(facteur, fMin, 1);
  }

  saisir(x, y) { this.viserCube(x, y); }

  zoomer(facteur, x, y) {
    if (this.comparaison) { this.viserCube(x, y); this.zoomerCubes(this.etat.cubes.facteur * facteur); return; }
    const t = this.etape.type;
    if (this.fige || this.temps2 || (t !== 'zoom' && t !== 'exploration')) return;
    this.etat.largeur = borner(this.etat.largeur * facteur, this.minimum, this.maximum);
    this.etat.zoomManuel = true;
  }

  definirLargeur(m) {
    if (this.comparaison) { this.zoomerCubes(m / (this.largeurCubes || 7.8e-9)); return; }
    const t = this.etape.type;
    if (this.fige || this.temps2 || (t !== 'zoom' && t !== 'exploration')) return;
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
    if (!(nom in this.etat.inter)) return;
    this.etat.inter[nom] = !this.etat.inter[nom];
    this.cleEtats = null;
  }

  // Interrupteur « Agitation thermique » (26.12.2026) : coupé, les particules ne vibrent plus (structure plus lisible).
  get agitation() { return this.etat.inter.agitation === false ? 0 : 1; }

  interrupteurVisible(nom) {
    const e = this.etape;
    if (nom === 'agitation') return !this.fige && (this.temps2 || e.type === 'exploration' || (e.type === 'zoom' && this.etat.largeur < 3e-8));
    if (this.temps2) return false;
    if (nom === 'voisins') return e.type === 'exploration';
    if (nom === 'ponts' || nom === 'tailles' || nom === 'etiquettes') return e.type === 'exploration' || (e.type === 'zoom' && this.etat.largeur < 3e-8);
    return true;
  }

  get rotationPermise() { return this.etape.type === 'exploration' || this.comparaison; }

  tourner(dxPx, dyPx) {
    if (!this.rotationPermise) return;
    if (this.comparaison) { this.tournerCubes(dxPx, dyPx); return; }
    if (this.etat.anim) { this.etat.centre = this.etat.anim.vers.centre.slice(); this.etat.anim = null; }
    const a = 0.008;
    let { droite, haut, avant } = this.camera.base;
    avant = tourner(avant, haut, -dxPx * a); droite = tourner(droite, haut, -dxPx * a);
    avant = tourner(avant, droite, -dyPx * a); haut = tourner(haut, droite, -dyPx * a);
    this.camera.base = interpolerBase({ droite, haut, avant }, { droite, haut, avant }, 0);
  }

  // Même rotation pour les deux cubes, chacun autour de son centre : ils restent à leur place, et on les compare
  // sous le même angle. Lignes de la matrice : axes x (droite), y (haut) et z (vers l'œil) de l'écran.
  tournerCubes(dxPx, dyPx) {
    const a = 0.008, cx = Math.cos(dxPx * a), sx = Math.sin(dxPx * a), cy = Math.cos(dyPx * a), sy = Math.sin(dyPx * a);
    const [X, Y, Z] = this.etat.cubes.rotation;
    const comb = (p, u, q, v) => u.map((c, i) => p * c + q * v[i]);
    const X1 = comb(cx, X, sx, Z), Z1 = comb(-sx, X, cx, Z);
    const Y1 = comb(cy, Y, -sy, Z1), Z2 = comb(sy, Y, cy, Z1);
    // Remise à l'équerre (les arrondis s'accumulent).
    const unite = (u) => { const n = Math.hypot(...u); return u.map((c) => c / n); };
    const z = unite(Z2);
    const y = unite(comb(1, Y1, -scalaire(Y1, z), z));
    const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
    if (scalaire(x, X1) < 0) return;
    this.etat.cubes.rotation = [x, y, z];
    this.disposition = null;
  }

  // Exploration, « Voisins » allumé : un clic choisit la molécule dont on montre les 4 voisines.
  cliquer(x, y) {
    if (this.etape.type !== 'exploration' || !this.etat.inter.voisins || !this.ecran) return false;
    // Vue de dessus, quatre molécules sont empilées sous chaque point : on prend la plus proche de l'œil.
    const pres = [];
    for (let k = 0; k < this.nCoin; k++) {
      const q = this.camera.projeter(this.coin.O[k].map((v) => v * PM));
      const d = Math.hypot(q.x - x, q.y - y);
      if (d < 26) pres.push({ k, d, z: q.z });
    }
    const dMin = Math.min(...pres.map((m) => m.d));
    const meilleur = pres.filter((m) => m.d < dMin + 6).reduce((a, m) => (!a || m.z < a.z ? m : a), null)?.k ?? -1;
    if (meilleur < 0) return false;
    this.etat.selection = meilleur;
    this.cleEtats = null;
    return true;
  }

  // Tailles réelles : à la demande ; toujours pour les deux cubes du temps 2.
  get facteurTaille() {
    const cubes = this.temps2 && this.etape.id !== 'question-2';
    return cubes || this.etat.inter.tailles ? 1 : this.d.affichage.facteur_reduction;
  }

  avancer(dt) {
    const e = this.etape;
    if (!this.fige) this.etat.temps += dt;
    if (this.etat.lecture && e.type === 'zoom') {
      const decades = log10(e.depart_m) - log10(e.fin_lecture_m);
      this.etat.largeur *= 10 ** (-dt * decades / (e.duree_s || 26));
      if (this.etat.largeur <= e.fin_lecture_m) { this.etat.largeur = e.fin_lecture_m; this.etat.lecture = false; }
    }
    if (e.type === 'choregraphie' && this.etat.lecture) {
      this.etat.tc += dt;
      if (this.etat.tc >= e.fin) { this.etat.tc = e.fin; this.etat.lecture = false; }
    }
    // Zoom sur un cube : le point visé glisse des deux cubes vers celui qu'on a choisi.
    const cu = this.etat.cubes;
    if (this.comparaison && this.viseCubes) {
      const part = borner((1 - cu.facteur) / 0.45, 0, 1), k = 1 - Math.exp(-dt * 12);
      cu.vise = cu.vise.map((v, i) => v + (part * (this.centresCubes[cu.cible][i] - this.viseCubes[i]) - v) * k);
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

  // Temps 2 : cubes côte à côte (écran large) ou l'un au-dessus de l'autre (téléphone en hauteur), puis cadrage.
  disposerCubes(ecran) {
    const portrait = ecran.h > ecran.l * 1.1;
    const cle = portrait ? 'portrait' : 'paysage';
    const ecart = this.d.comparaison.ecart_pm;
    const dec = portrait ? [[0, ecart / 2 + 120], [0, -ecart / 2 - 120]] : [[-ecart / 2, 0], [ecart / 2, 0]];
    const R = this.etat.cubes.rotation;
    if (cle !== this.disposition) {
      this.disposition = cle;
      this.centresCubes = dec.map(([x, y]) => [x, y, -1000]);
      if (this.lotsCubes) {
        this.cubes.forEach((c, i) => {
          const P = new Float32Array(c.spheres.length * 3);
          c.spheres.forEach((s, k) => {
            P[k * 3] = scalaire(R[0], s.pos) + dec[i][0];
            P[k * 3 + 1] = scalaire(R[1], s.pos) + dec[i][1];
            P[k * 3 + 2] = scalaire(R[2], s.pos) - 1000;
          });
          this.lotsCubes[i].majPositions(P);
        });
      }
    }
    // Cadrage : les deux cubes et leurs légendes dans la partie libre de la vue (réserves en px).
    const tel = ecran.l <= 640 ? 1 : 0;
    const e = this.etape;
    const haut = (e.reserve_haut_px || [110, 30])[tel], bas = (e.reserve_bas_px || [70, 150])[tel];
    const leg = 50; // px de légende sous chaque cube
    const demi = 1000 + 160;
    const xs = dec.map((p) => p[0]), ys = dec.map((p) => p[1]);
    const xa = Math.min(...xs) - demi, xb = Math.max(...xs) + demi, ya = Math.min(...ys) - demi, yb = Math.max(...ys) + demi;
    const aw = Math.max(120, ecran.l - 32 - (tel ? 90 : 140)), ah = Math.max(90, ecran.h - haut - bas - leg * (portrait ? 2 : 1));
    const cu = this.etat.cubes;
    const kEntier = Math.min(aw / (xb - xa), ah / (yb - ya)); // px par pm, les deux cubes en entier
    this.largeurCubes = ecran.l / kEntier * PM;
    const k = kEntier / cu.facteur;
    this.etat.largeur = ecran.l / k * PM;
    this.viseCubes = [(xa + xb) / 2, (ya + yb) / 2];
    const cx = this.viseCubes[0] + cu.vise[0] + (ecran.l / 2 - (16 + aw / 2)) / k;
    const cy = this.viseCubes[1] + cu.vise[1] + (haut + ah / 2 - ecran.h / 2) / k - (portrait ? 0 : leg / 2 / k);
    this.etat.centre = [cx, cy, -1000];
  }

  // ---------------------------------------------------------------- dessin
  dessiner(ecran, options = {}) {
    this.ecran = ecran;
    const e = this.etape;
    if (this.temps2 && e.id !== 'question-2') this.disposerCubes(ecran);
    const c = this.camera;
    c.ecran = { l: ecran.l, h: ecran.h };
    c.largeur = this.etat.largeur;
    const W = c.largeur;
    const zoom = e.type === 'zoom' || e.id === 'question-1';
    if (zoom) this.etat.centre = this.centreZoomPm(W);
    c.centre = this.etat.centre.map((v) => v * PM);
    const fond = this.d.affichage.fond;
    const dpr = ecran.dpr || 1;
    for (const ctx of [this.ctxMacro, this.ctx]) {
      if (!ctx) continue;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ecran.l, ecran.h);
    }
    // Molécules : elles apparaissent à la fin du zoom, quand le dessin du flocon s'efface.
    const molecules = zoom ? lisse(log10(3e-8), log10(1.1e-8), log10(W)) : 1;
    const ctx = this.ctxMacro;
    if (ctx) {
      if (zoom) {
        // La glace dessinée reste sous les molécules jusqu'à la fin du zoom (elles la remplissent peu à peu).
        const opacite = 1 - lisse(log10(9e-9), log10(5e-9), log10(W));
        const repere = e.type === 'zoom' && W > 4e-5 && !options.fondCapture ? POINTE : null;
        dessinerFlocon(ctx, ecran, W, this.centreZoom(W), opacite, fond, { fondCapture: options.fondCapture, repere });
      } else {
        ctx.fillStyle = options.fondCapture || fond;
        ctx.fillRect(0, 0, ecran.l, ecran.h);
      }
    }

    const r = this.rendu;
    if (r) {
      r.canvas.style.opacity = String(molecules);
      if (molecules > 0.002) {
        const t1 = !this.temps2 || e.id === 'question-2';
        const reduit = !this.etat.inter.tailles && t1;
        this.lotCoin.visible = t1;
        this.lotBatonsCoin.visible = t1 && reduit;
        this.lotPonts.visible = t1 && reduit && this.etat.inter.ponts;
        for (const lot of this.lotsCubes) lot.visible = !t1;
        this.majEtats();
        this.etiquettes.opacite = t1 && this.etat.inter.etiquettes ? 1 : 0;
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
          brume: [-0.3 * W / PM, 0.6 * W / PM, 0.45],
        });
      }
    }
    if (this.ctx && this.temps2 && e.id !== 'question-2') this.dessinerLegendes();
  }

  // Voisins : la molécule choisie (anneau) et ses 4 voisines restent vives, les autres pâlissent.
  majEtats() {
    if (!this.lotCoin) return;
    const v = this.etape.type === 'exploration' && this.etat.inter.voisins;
    const cle = v ? `v${this.etat.selection}` : 'normal';
    if (cle === this.cleEtats) return;
    this.cleEtats = cle;
    const n = this.nCoin;
    const vives = new Set(v ? [this.etat.selection, ...this.coin.voisins[this.etat.selection]] : []);
    const etat = (k) => {
      const mol = k < n ? k : (k - n) >> 1;
      const f = this.fonduMol[mol];
      if (!v) return [f, 0, 0];
      return [f, vives.has(mol) ? 0 : 0.8, mol === this.etat.selection && k < n ? 1 : 0];
    };
    this.lotCoin.definirEtats(this.spheresCoin.map((_, k) => etat(k)));
  }

  // Point du monde (pm) → écran (px).
  ecranDe(p) {
    const q = this.camera.projeter(p.map((x) => x * PM));
    return { x: q.x, y: q.y };
  }

  // Légendes des cubes : nom, puis nombre de molécules (il apparaît après quelques secondes).
  dessinerLegendes() {
    const ctx = this.ctx;
    const cmp = this.d.comparaison;
    const a = lisse(cmp.compte_s, cmp.compte_s + 1, this.etat.tc);
    const tel = this.ecran.l <= 640;
    // Liseré clair : sur téléphone, un cube tourné peut passer derrière la légende de l'autre.
    ctx.lineJoin = 'round';
    const ecrire = (texte, x, y) => {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 5;
      ctx.strokeText(texte, x, y);
      ctx.fillText(texte, x, y);
    };
    // Sous le cube, même tourné ; de près, au bas de la vue, sur un fond clair.
    const demi = 1000 * this.etat.cubes.rotation[1].reduce((t, c) => t + Math.abs(c), 0);
    const yMax = this.ecran.h - (this.etape.reserve_bas_px || [70, 150])[tel ? 1 : 0] - 50;
    this.cubes.forEach((cube, i) => {
      const [x, y] = this.centresCubes[i];
      const p = this.ecranDe([x, y - demi - 160, 0]);
      const centre = this.ecranDe([x, y, 0]);
      if (centre.x < 0 || centre.x > this.ecran.l || centre.y < 0 || centre.y > this.ecran.h) return;
      if (p.y > yMax + 1) {
        p.y = yMax;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fillRect(p.x - 70, p.y, 140, 52);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#1F2A37';
      ctx.font = `700 ${tel ? 15 : 18}px ${POLICE}`;
      ecrire(this.brut(cube.nom === 'cube_glace' ? 'legende-glace' : 'legende-liquide'), p.x, p.y + 6);
      if (a > 0.01) {
        ctx.globalAlpha = a;
        ctx.font = `600 ${tel ? 14 : 16}px ${POLICE}`;
        ctx.fillStyle = cube.nom === 'cube_glace' ? '#1F5FA8' : '#B03A2E';
        ecrire(this.brut('legende-nombre').replace('{n}', cube.n), p.x, p.y + (tel ? 25 : 29));
        ctx.globalAlpha = 1;
      }
    });
  }

  brut(cle) { return cle; } // remplacé par la page (textes de la scène)

  message() {
    const e = this.etape;
    if (e.type === 'question') return null;
    if (e.type === 'zoom') {
      const W = this.etat.largeur;
      const m = this.d.zoom.messages.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
      return m ? m.texte : null;
    }
    if (e.type === 'exploration') {
      if (!this.etat.inter.ponts && !this.etat.inter.tailles) return 'message-sans-ponts';
      return { cle: e.message, aide: !this.etat.inter.voisins ? e.aide : this.coin.voisins[this.etat.selection].length === 4 ? 'aide-voisins' : 'aide-voisins-bord' };
    }
    if (e.type === 'choregraphie') {
      const m = e.messages.find((x) => this.etat.tc >= x.de && this.etat.tc < x.a);
      return m && m.aide ? { cle: m.texte, aide: m.aide } : m ? m.texte : null;
    }
    return null;
  }

  instrument() {
    const e = this.etape;
    if (e.type !== 'zoom' && e.id !== 'question-1') return 'instrument-modele';
    const W = this.etat.largeur;
    const m = this.d.zoom.instruments.find((x) => W <= x.de_m * 1.0001 && W > x.a_m);
    return m ? m.texte : null;
  }

  get cleEquation() { return null; }

  lignesCompteurs() { return { cle: '', lignes: [] }; }

  // Encart : le flocon entier (temps 1), un glaçon qui flotte (temps 2). Renvoie la légende.
  dessinerEncart(ctx, w, h) {
    if (this.temps2) {
      dessinerGlacon(ctx, w, h, this.d.affichage.fond, this.d.comparaison.part_emergee);
      return this.brut('encart-glacon');
    }
    dessinerFlocon(ctx, { l: w, h }, FLOCON.rayon * 2.6, [0, 0], 1, this.d.affichage.fond);
    return this.brut('encart-flocon');
  }
}

// Verre d'eau et glaçon : la part émergée est celle que donnent les masses volumiques (1 − 0,917 / 1,000).
function dessinerGlacon(ctx, w, h, fond, emerge) {
  ctx.fillStyle = fond;
  ctx.fillRect(0, 0, w, h);
  const x0 = w * 0.22, x1 = w * 0.78, y0 = h * 0.12, y1 = h * 0.9, niveau = h * 0.42;
  ctx.fillStyle = '#BFD9F2';
  ctx.fillRect(x0, niveau, x1 - x0, y1 - niveau);
  const cote = h * 0.3;
  const cx = (x0 + x1) / 2;
  const haut = niveau - emerge * cote;
  ctx.fillStyle = 'rgba(240, 248, 255, 0.95)';
  ctx.strokeStyle = '#5E97C8';
  ctx.lineWidth = 1.2;
  ctx.fillRect(cx - cote / 2, haut, cote, cote);
  ctx.strokeRect(cx - cote / 2, haut, cote, cote);
  ctx.strokeStyle = '#2C3E50';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y0); ctx.stroke();
  ctx.strokeStyle = '#5E97C8';
  ctx.beginPath(); ctx.moveTo(x0, niveau); ctx.lineTo(cx - cote / 2, niveau); ctx.moveTo(cx + cote / 2, niveau); ctx.lineTo(x1, niveau); ctx.stroke();
}
