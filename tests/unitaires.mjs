// Contrôles automatiques sans navigateur : données, géométrie, échelle, textes.
// Usage : node tests/unitaires.mjs   (code de sortie 1 si un contrôle échoue)

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE } from './outils-navigateur.mjs';
import { genererCristal, genererSurface, voisins, bilan } from '../src/scenes/nacl/reseau.js';
import { SceneNaCl } from '../src/scenes/nacl/scene.js';
import { ecrireLongueur, barreEchelle } from '../src/moteur/echelle.js';
import { lireTextes, markdownVersHtml } from '../outils/markdown.mjs';
import { norme, soustraire } from '../src/moteur/vec.js';
import { positionsElectrons } from '../src/scenes/nacl/atome.js';
import { planDissolution, etatDissolution, controler, positionIon, roleMolecule } from '../src/scenes/nacl/dissolution.js';
import { lireMotif, bilanMotif } from '../src/scenes/hydrate/motif.js';
import { planReorganisation, avancement, etatIons, placerEaux } from '../src/scenes/hydrate/reorganisation.js';
import { SceneMolecules } from '../src/scenes/molecules/scene.js';
import { orientationPrincipale, rapportSimple, formuleIndices, appliquer, interpolerRotation } from '../src/scenes/molecules/visionneuse.js';
import { SceneIsomeres, formulePlane } from '../src/scenes/molecules/isomeres.js';
import { planChauffage, etatChauffage, controler as controlerChauffage, temperature, relierAttente } from '../src/scenes/hydrate/deshydratation.js';
import { parametresCuivre, blocCuivre, trancheCuivre, trancheSel, creerNuage, positionsNuage, voisinsA } from '../src/scenes/metal/reseau.js';
import { SceneMetal } from '../src/scenes/metal/scene.js';
import { SceneIonique } from '../src/scenes/ionique/scene.js';
import { calculerGrains, calculerMarches } from '../src/scenes/metal/macro.js';
import { SceneFlocon } from '../src/scenes/flocon/scene.js';
import { SceneHydrate } from '../src/scenes/hydrate/scene.js';
import { partNuit } from '../src/scenes/flocon/flocon2d.js';
import { genererEauReelle } from '../src/scenes/nacl/eau-reelle.js';
import { baseDepuisVisee } from '../src/moteur/vec.js';

let echecs = 0, total = 0;
function verifier(nom, condition, detail = '') {
  total++;
  if (condition) console.log(`  ok   ${nom}`);
  else { echecs++; console.log(`  ÉCHEC ${nom}${detail ? ' — ' + detail : ''}`); }
}
const proche = (a, b, tol) => Math.abs(a - b) <= tol;

const d = JSON.parse(readFileSync(join(RACINE, 'scenes/nacl/donnees.json'), 'utf8'));

console.log('Données de la fiche NaCl (§4)');
verifier('rayon de Na⁺ = 102 pm', d.especes['Na+'].rayon_pm === 102);
verifier('rayon de Cl⁻ = 181 pm', d.especes['Cl-'].rayon_pm === 181);
verifier('arête de la maille = 564 pm', d.reseau.arete_maille_pm === 564);
verifier('cristal de 6 × 6 × 6 ions', d.reseau.ions_par_arete === 6);
verifier('grain de 0,3 mm', d.grain.arete_m === 3e-4);
verifier('charges +1 et −1', d.especes['Na+'].charge === 1 && d.especes['Cl-'].charge === -1);

console.log('Réseau');
const cristal = genererCristal(6, 564, d.reseau.ion_au_coin);
const b = bilan(cristal, d.especes);
verifier('108 Na⁺', b.compte['Na+'] === 108, JSON.stringify(b.compte));
verifier('108 Cl⁻', b.compte['Cl-'] === 108, JSON.stringify(b.compte));
verifier('charge totale nulle', b.charge === 0);
const v = voisins(cristal);
const interieurs = cristal.map((ion, i) => i).filter((i) => { const c = cristal[i]; return [c.i, c.j, c.k].every((x) => x > 0 && x < 5); });
verifier('chaque ion intérieur a 6 voisins', interieurs.every((i) => v[i].length === 6));
verifier('les voisins sont de signe opposé', cristal.every((ion, i) => v[i].every((j) => cristal[j].espece !== ion.espece)));
verifier('distance entre voisins = 282 pm', cristal.every((ion, i) => v[i].every((j) => proche(norme(soustraire(ion.pos, cristal[j].pos)), 282, 1e-9))));
let dmin = Infinity;
for (let i = 0; i < cristal.length; i++) for (let j = i + 1; j < cristal.length; j++) dmin = Math.min(dmin, norme(soustraire(cristal[i].pos, cristal[j].pos)));
verifier('aucun ion plus proche que 282 pm d\'un autre', proche(dmin, 282, 1e-9));
const surface = genererSurface(40, 6, 564, d.reseau.ion_au_coin);
verifier('le reste du grain ne recouvre pas le cristal affiché', surface.every((s) => !(s.i < 6 && s.j < 6 && s.k < 6)));
verifier('le reste du grain prolonge l\'alternance', surface.every((s) => s.espece === ((s.i + s.j + s.k) % 2 === 0 ? d.reseau.ion_au_coin : (d.reseau.ion_au_coin === 'Cl-' ? 'Na+' : 'Cl-'))));

console.log('Convention de taille (dossier §3)');
const f = d.affichage.facteur_reduction;
verifier('facteur unique entre 0,25 et 0,30', f >= 0.25 && f <= 0.30, String(f));
verifier('aucune boule en contact avec le facteur réduit', (102 + 181) * f < 282);
verifier('tailles réelles : Na⁺ et Cl⁻ au contact (102 + 181 ≈ 282 pm)', proche(102 + 181, 282, 2));

console.log('Échelle');
verifier('10 cm', ecrireLongueur(0.1) === '10 cm', ecrireLongueur(0.1));
verifier('300 µm', ecrireLongueur(3e-4) === '300 µm', ecrireLongueur(3e-4));
verifier('1,2 mm', ecrireLongueur(1.2e-3) === '1,2 mm', ecrireLongueur(1.2e-3));
verifier('282 pm', ecrireLongueur(282e-12) === '282 pm', ecrireLongueur(282e-12));
verifier('2 nm', ecrireLongueur(2e-9) === '2 nm', ecrireLongueur(2e-9));
let barreOk = true;
for (let e = -1; e >= -10; e -= 0.01) {
  const W = 10 ** e, br = barreEchelle(W);
  const m = br.longueur / 10 ** Math.floor(Math.log10(br.longueur) + 1e-9);
  if (!(br.fraction >= 0.12 - 1e-9 && br.fraction <= 0.3 + 1e-9) || ![1, 2, 5].some((x) => proche(m, x, 1e-6))) { barreOk = false; break; }
}
verifier('barre d\'échelle ronde (1, 2, 5) et lisible sur toute la plage', barreOk);

console.log('Caméra et zoom');
const scene = new SceneNaCl(d, null, null);
scene.allerEtape(1);
const cam = scene.camera;
cam.ecran = { l: 1000, h: 600 };
let continu = true, pire = 0;
let prec = null;
for (let e = -1; e >= Math.log10(3e-10); e -= 0.001) {
  const W = 10 ** e;
  const c = scene.centrePour(W);
  if (prec) {
    const saut = norme(soustraire(c, prec)) / W; // déplacement du centre, en largeurs de champ
    pire = Math.max(pire, saut);
    if (saut > 0.02) continu = false;
  }
  prec = c;
}
verifier('trajectoire continue (aucun saut du centre entre deux pas de 0,23 %)', continu, `pire saut : ${(pire * 100).toFixed(2)} % du champ`);
cam.largeur = 2e-9; cam.centre = scene.centrePour(2e-9);
const p0 = cam.projeter([0, 0, 0]);
const p1 = cam.projeter(cam.base.droite.map((x) => x * 282e-12));
verifier('282 pm le long de l\'écran = 282 pm × largeur écran / largeur champ', proche(p1.x - p0.x, 282e-12 * 1000 / 2e-9, 1e-6));
let monotone = true;
let fPrec = scene.fondus(0.1);
for (let e = -1; e >= -10; e -= 0.01) {
  const fo = scene.fondus(10 ** e);
  if (fo.ions < fPrec.ions - 1e-12 || fo.faces > fPrec.faces + 1e-12) monotone = false;
  fPrec = fo;
}
verifier('fondus monotones (les ions apparaissent, les faces s\'effacent, sans retour)', monotone);
verifier('ions visibles sous 8 nm', scene.fondus(8e-9).ions > 0.99);
verifier('faces du grain encore pleines à 7 nm', scene.fondus(7e-9).faces > 0.99);
const msgs = d.temps1.messages;
verifier('messages de zoom contigus de 10 cm à 100 pm', msgs.every((m, i) => i === 0 || m.de_m === msgs[i - 1].a_m) && msgs[0].de_m === 0.1 && msgs.at(-1).a_m <= 1e-10);

console.log('Zoom dans l\'ion et maille');
for (const [nom, e] of Object.entries(d.especes)) {
  const electrons = e.noyau.protons - e.charge;
  verifier(`${nom} : électrons du schéma de Bohr = protons − charge (${electrons})`, e.couches.reduce((a, b) => a + b, 0) === electrons);
  const A = e.noyau.protons + e.noyau.neutrons;
  verifier(`${nom} : rayon du noyau ≈ 1,2 × A^(1/3) fm (A = ${A})`, proche(e.noyau.rayon_fm, 1.2 * A ** (1 / 3), 0.1));
}
verifier('Bohr : couche K pleine = une paire', JSON.stringify(positionsElectrons(2, 1)) === '[2]');
verifier('Bohr : 8 électrons = 4 paires', JSON.stringify(positionsElectrons(8, 4)) === '[2,2,2,2]');
verifier('Bohr : célibataires avant les paires (5 → 2,1,1,1)', JSON.stringify(positionsElectrons(5, 4)) === '[2,1,1,1]');
verifier('Bohr : 3 électrons = 3 célibataires (1,1,1,0)', JSON.stringify(positionsElectrons(3, 4)) === '[1,1,1,0]');
verifier('Na⁺ : 11 protons, 12 neutrons (²³Na)', d.especes['Na+'].noyau.protons === 11 && d.especes['Na+'].noyau.neutrons === 12);
verifier('Cl⁻ : 17 protons', d.especes['Cl-'].noyau.protons === 17);
verifier('1 fm s\'écrit « 1 fm »', ecrireLongueur(1e-15) === '1 fm', ecrireLongueur(1e-15));
verifier('0,5 pm s\'écrit « 500 fm »', ecrireLongueur(5e-13) === '500 fm', ecrireLongueur(5e-13));
const sceneIon = new SceneNaCl(d, null, null);
sceneIon.allerEtape(2);
sceneIon.basculer('ion');
sceneIon.etat.fonduIon = 1;
let continuIon = true, pireIon = 0, precIon = null;
for (let e = -1; e >= -15; e -= 0.001) {
  const W = 10 ** e, c = sceneIon.centrePour(W);
  if (precIon) { const saut = norme(soustraire(c, precIon)) / W; pireIon = Math.max(pireIon, saut); if (saut > 0.02) continuIon = false; }
  precIon = c;
}
verifier('zoom dans l\'ion : trajectoire continue jusqu\'à 1 fm', continuIon, `pire saut : ${(pireIon * 100).toFixed(2)} % du champ`);
const cIon = sceneIon.centrePour(1e-15), pIon = sceneIon.centreIonSelectionne();
verifier('à 1 fm, la vue est centrée sur le noyau de l\'ion sélectionné', norme(soustraire(cIon, pIon)) < 1e-18);
sceneIon.definirLargeur(1e-16);
verifier('avec l\'interrupteur, le zoom descend jusqu\'à 1 fm (pas plus)', sceneIon.etat.largeur === 1e-15);
sceneIon.basculer('ion');
verifier('sans l\'interrupteur, retour à 300 pm', sceneIon.etat.largeur === 3e-10);
const ma = sceneIon.maille;
verifier('maille : 27 positions d\'ions', ma.membres.size === 27);
const sommets = [...ma.membres].map((i) => sceneIon.cristal[i]).filter((x) => [x.i, x.j, x.k].every((v, q) => v === ma.depart[q] || v === ma.depart[q] + 2));
verifier('maille : 8 sommets, tous Cl⁻', sommets.length === 8 && sommets.every((x) => x.espece === 'Cl-'));
verifier('maille : arête de 564 pm', proche(ma.max[0] - ma.min[0], 564, 1e-9) && proche(ma.max[1] - ma.min[1], 564, 1e-9) && proche(ma.max[2] - ma.min[2], 564, 1e-9));

const sceneExp = new SceneNaCl(d, null, null);
sceneExp.allerEtape(2);
sceneExp.definirLargeur(1e-7);
verifier('exploration : on peut dézoomer jusqu\'à 15 nm (pas plus)', sceneExp.etat.largeur === 1.5e-8, String(sceneExp.etat.largeur));
const fe = sceneExp.fondus(1.5e-8);
verifier('exploration à 15 nm : cube seul, ions pleinement visibles, ni faces ni reste du grain', fe.ions === 1 && fe.faces === 0 && fe.surface === 1);
verifier('exploration : vue centrée sur le cube à toute échelle', norme(soustraire(sceneExp.centrePour(1.5e-8), sceneExp.centreCristalPm.map((v) => v * 1e-12))) < 1e-20);
verifier('exploration : instrument « modèle »', sceneExp.instrument() === 'instrument-modele');

console.log('Dissolution (temps 2)');
const plan = planDissolution(d, cristal, v);
const plan2 = planDissolution(d, cristal, v);
const naS = plan.suivis['Na+'], clS = plan.suivis['Cl-'];
verifier('ions suivis : un Na⁺ et un Cl⁻ de surface (coins, 3 voisins)', cristal[naS].espece === 'Na+' && cristal[clS].espece === 'Cl-' && v[naS].length === 3 && v[clS].length === 3);
verifier('le Na⁺ suivi part seul, puis le Cl⁻ suivi, puis les autres', plan.ordre[0] === naS && plan.ordre[1] === clS
  && plan.ions[naS].tDepart < plan.ions[clS].tDepart && plan.ions.every((ion, q) => q === naS || q === clS || ion.tDepart >= d.temps2.chronologie.debut_dissolution - 0.25));
let ecartNaCl = 0; const partis = { 'Na+': 0, 'Cl-': 0 };
plan.ordre.forEach((i) => { partis[cristal[i].espece]++; ecartNaCl = Math.max(ecartNaCl, Math.abs(partis['Na+'] - partis['Cl-'])); });
verifier('Na⁺ et Cl⁻ partent en nombres égaux (écart ≤ 1 à tout moment)', ecartNaCl <= 1, String(ecartNaCl));
const intervalles = plan.ordre.slice(2).map((q) => plan.ions[q].tDepart).sort((x, y) => x - y).map((t, k, l) => (k ? t - l[k - 1] : null)).slice(1);
const moy = intervalles.reduce((x, y) => x + y, 0) / intervalles.length;
const ecartType = Math.sqrt(intervalles.reduce((x, y) => x + (y - moy) ** 2, 0) / intervalles.length);
verifier('rythme des départs irrégulier', ecartType > 0.5 * moy, `moyenne ${moy.toFixed(2)} s, écart type ${ecartType.toFixed(2)} s`);
verifier('même plan à chaque chargement (graine fixe)', plan.molecules.length === plan2.molecules.length
  && [5, 30, 50, 80].every((t) => { const a = etatDissolution(plan, t), b = etatDissolution(plan2, t); return a.ions.every((x, k) => x === b.ions[k]) && a.O.every((x, k) => x === b.O[k]); }));
const etapes2 = d.temps2.etapes.filter((e) => e.type === 'choregraphie');
const instants = [...new Set([0, ...etapes2.flatMap((e) => [e.debut, (e.debut + e.fin) / 2, e.fin]), 200, 400])];
let conserve = true, rigide = true, pireOH = 0, pireAngle = 0, maxEau = 0, maxEauGrain = 0;
for (let t = 0; t <= 180; t += 0.5) {
  const e = etatDissolution(plan, t);
  const k = controler(plan, e, d.especes);
  if (k.compte['Na+'] !== 108 || k.compte['Cl-'] !== 108 || k.charge !== 0 || e.ions.some((x) => !Number.isFinite(x))) conserve = false;
  pireOH = Math.max(pireOH, k.pireOH); pireAngle = Math.max(pireAngle, k.pireAngleDeg);
  if (k.pireOH > 0.01 || k.pireAngleDeg > 0.01) rigide = false;
  maxEau = Math.max(maxEau, k.visibles);
  // Eau autour du grain : les molécules qui ne sont pas dans le cortège d'un ion dissous.
  let pres = 0;
  plan.molecules.forEach((m, q) => {
    const { seg, j } = roleMolecule(m, t);
    const ion = seg.role === 'absent' ? m.segs[j - 1]?.ion : seg.ion;
    if (e.fonduEau[q] < 0.5 && !(ion !== undefined && !e.dansCristal[ion])) pres++;
  });
  maxEauGrain = Math.max(maxEauGrain, pres);
}
for (const t of instants) { const k = controler(plan, etatDissolution(plan, t), d.especes); if (k.compte['Na+'] !== 108 || k.charge !== 0) conserve = false; }
verifier('conservation toutes les 0,5 s et à chaque étape : 108 Na⁺, 108 Cl⁻, charge 0', conserve);
verifier('aucune molécule d\'eau modifiée : O–H = 96 pm et H–O–H = 104,5° à 0,01 près', rigide, `écarts : ${pireOH.toExponential(1)} pm, ${pireAngle.toExponential(1)}°`);
const e0 = etatDissolution(plan, 0);
const eauDepart = controler(plan, e0, d.especes).visibles;
verifier('eau présente dès le départ : une centaine de molécules au plus autour du grain', eauDepart >= 80 && eauDepart <= d.temps2.eau_libre.maximum, String(eauDepart));
verifier('jamais plus de 100 molécules dessinées autour du grain (cortèges des ions dissous à part)', maxEauGrain <= d.temps2.eau_libre.maximum, String(maxEauGrain));
verifier('au total, jamais plus de 100 + 6 par ion dissous (+ 2 pendant un échange)', maxEau <= d.temps2.eau_libre.maximum + 216 * 6 + 2, String(maxEau));
const fin = etatDissolution(plan, 88);
verifier('solution : plus aucun ion dans le cristal', fin.dansCristal.every((x) => x === 0));
const visFin = controler(plan, etatDissolution(plan, 92), d.especes).visibles;
verifier('solution : 6 molécules d\'eau par ion (1296 dessinées, ± 1 pendant un échange), plus d\'eau libre', visFin >= 216 * 6 - 1 && visFin <= 216 * 6 + 2, String(visFin));

// Géométrie des molécules installées (sur le cristal ou dans un cortège).
let geoNa = true, geoCl = true, nGeo = 0, cortegeComplet = true;
const pos = (A, k) => [A[k * 3], A[k * 3 + 1], A[k * 3 + 2]];
for (const t of [9, 16, 20, 30, 45, 60, 92]) {
  const e = etatDissolution(plan, t);
  const autour = { [naS]: 0, [clS]: 0 };
  plan.molecules.forEach((m, k) => {
    const { seg, avance } = roleMolecule(m, t);
    const prec = m.segs[m.segs.indexOf(seg) - 1];
    if (seg.role !== 'lie' || avance < 1) return;
    if (seg.ion in autour) autour[seg.ion]++;
    nGeo++;
    const ion = pos(e.ions, seg.ion), o = pos(e.O, k), h1 = pos(e.H, k * 2), h2 = pos(e.H, k * 2 + 1);
    if (plan.ions[seg.ion].espece === 'Na+') {
      const dNaO = norme(soustraire(o, ion));
      if (Math.abs(dNaO - 240) > 0.5 || norme(soustraire(h1, ion)) <= dNaO || norme(soustraire(h2, ion)) <= dNaO) geoNa = false;
    } else {
      const dH = Math.min(norme(soustraire(h1, ion)), norme(soustraire(h2, ion)));
      const dO = norme(soustraire(o, ion));
      if (Math.abs(dH - 230) > 0.5 || Math.abs(dO - (230 + 96)) > 0.5) geoCl = false; // Cl⁻···H–O aligné : dO = dH + O–H
    }
  });
  if (t >= 16 && autour[naS] < 5) cortegeComplet = false;
  if (t >= 30 && autour[clS] < 5) cortegeComplet = false;
  if (t === 92) for (let q = 0; q < 216; q++) if (!plan.ions[q].suivi && plan.molecules.filter((m) => { const r = roleMolecule(m, t); return r.seg.role === 'lie' && r.seg.ion === q && r.avance >= 1; }).length !== 6) cortegeComplet = false;
}
verifier(`eau orientée vers Na⁺ : O à 240 pm, hydrogènes vers l'extérieur (${nGeo} positions contrôlées)`, geoNa);
verifier('eau orientée vers Cl⁻ : H à 230 pm, Cl⁻···H–O aligné (O à 326 pm)', geoCl);
verifier('cortèges complets : ions suivis (6 ; 5 pendant un échange) et, dans la solution, chaque ion dissous', cortegeComplet);
// Un ion part entouré : l'eau occupe ses places tournées vers l'extérieur avant le départ, puis le cortège se complète.
const lies = (q, t) => plan.molecules.filter((m) => { const r = roleMolecule(m, t); return r.seg.role === 'lie' && r.seg.ion === q && r.avance >= 1; }).length;
const autres = plan.ordre.slice(2);
const seuls = autres.filter((q) => lies(q, plan.ions[q].tDepart) === 0).length;
const lents = autres.filter((q) => lies(q, plan.ions[q].tDepart + 10) < 6).length;
verifier('un ion part avec de l\'eau déjà liée (au plus 2 % partent seuls)', seuls <= 0.02 * autres.length, `${seuls} ion(s) sur ${autres.length}`);
verifier('cortège complet (6 molécules) moins de 10 s après le départ', lents === 0, `${lents} ion(s)`);
const echangesNa = plan.molecules.filter((m) => m.segs.some((s) => s.role === 'errant' && s.ion === naS && s.t < 22)).length;
verifier('échanges lents : une molécule du cortège du Na⁺ est remplacée pendant l\'étape 2', echangesNa >= 1, String(echangesNa));

// Pas de chevauchement, pas de retour dans le cristal, mouvement continu.
let dIon = Infinity, dEau = Infinity, retour = false, saut = 0;
for (let t = 0; t <= 100; t += 0.25) {
  const e = etatDissolution(plan, t);
  for (let i = 0; i < 216; i++) for (let j = i + 1; j < 216; j++) {
    if (e.dansCristal[i] && e.dansCristal[j]) continue;
    if (t - plan.ions[i].tDepart < 1.5 || t - plan.ions[j].tDepart < 1.5) continue; // voisins du réseau qui se séparent
    dIon = Math.min(dIon, norme(soustraire(pos(e.ions, i), pos(e.ions, j))));
  }
  for (let i = 0; i < 216; i++) {
    if (e.dansCristal[i] || t - plan.ions[i].tDepart < 1.5) continue;
    for (let j = 0; j < 216; j++) if (e.dansCristal[j] && norme(soustraire(pos(e.ions, i), pos(e.ions, j))) < 450) retour = true;
  }
  plan.molecules.forEach((m, k) => {
    if (e.fonduEau[k] > 0.5) return;
    const { seg } = roleMolecule(m, t);
    for (let i = 0; i < 216; i++) if (i !== seg.ion) dEau = Math.min(dEau, norme(soustraire(pos(e.O, k), pos(e.ions, i))));
  });
  const e2 = etatDissolution(plan, t + 0.02);
  for (let i = 0; i < 216; i++) saut = Math.max(saut, norme(soustraire(pos(e.ions, i), pos(e2.ions, i))));
}
// Représentation compacte (vraies tailles) : des sphères voisines peuvent se toucher, pas s'interpénétrer.
verifier('ions dissous : jamais l\'un dans l\'autre (plus de 300 pm entre centres ; Cl⁻ + Cl⁻ = 362 pm)', dIon > 300, `distance minimale ${dIon.toFixed(0)} pm`);
verifier('aucune molécule d\'eau dans un autre ion (plus de 200 pm entre O et le centre de l\'ion)', dEau > 200, `distance minimale ${dEau.toFixed(0)} pm`);
verifier('un ion parti ne revient pas dans le cristal (toujours à plus de 450 pm)', !retour);
verifier('mouvement continu : pas de saut (moins de 25 pm en 0,02 s)', saut < 25, `${saut.toFixed(1)} pm`);
verifier('un ion dissous bouge encore longtemps après (diffusion)', norme(soustraire(positionIon(plan, 100, 80), positionIon(plan, 100, 85))) > 50);
// La solution remplit une boule (et non une coquille) : on compte les ions selon leur distance au centre.
const rayons = cristal.map((_, q) => norme(soustraire(positionIon(plan, q, 100), plan.centre)) / 1000);
const Rc = d.temps2.diffusion.rayon_cible_nm;
const dedans = rayons.filter((x) => x < Rc / 2).length / 216, dehors = rayons.filter((x) => x > 0.8 * Rc).length / 216;
verifier('solution : les ions remplissent une boule, pas une coquille', dedans >= 0.08 && dehors <= 0.6,
  `${(100 * dedans).toFixed(0)} % à moins de ${Rc / 2} nm du centre (boule uniforme : 12 %), ${(100 * dehors).toFixed(0)} % au-delà de ${(0.8 * Rc).toFixed(1)} nm (boule uniforme : 49 %)`);
const F = d.temps2.chronologie.fin_simulation;
const loinA = etatDissolution(plan, F - 0.1), loinB = etatDissolution(plan, F + 0.1), loinC = etatDissolution(plan, 450);
verifier('au-delà de la fin du calcul, le film continue sans saut (aller-retour)', loinA.ions.every((x, k) => Math.abs(x - loinB.ions[k]) < 5) && loinC.ions.every(Number.isFinite));

console.log('Eau à sa vraie densité (essai du 24.12.2026, mode brouillon)');
{
  const p = d.temps2.eau_reelle, eau = d.temps2.eau;
  const nA = d.reseau.ions_par_arete, demi = d.reseau.arete_maille_pm / 2;
  const centre = [(nA - 1) / 2 * demi, -(nA - 1) / 2 * demi, (nA - 1) / 2 * demi];
  const base = baseDepuisVisee([0.38, -0.42, 1]);
  const ionsCristal = cristal.map((ion) => ({ pos: ion.pos, espece: ion.espece }));
  const vueTel = { base, centre, demiL: 3250, demiH: 3250 * 760 / 390 };
  const g = genererEauReelle(vueTel, ionsCristal, p, eau);
  const g2 = genererEauReelle(vueTel, ionsCristal, p, eau);
  verifier('eau réelle : même vue, même eau (graine fixe)', g.n === g2.n && g.O.every((x, k) => x === g2.O[k]));
  verifier('eau réelle : densité visée atteinte (33,4 molécules par nm³ à 3 % près), sous le maximum',
    Math.abs(g.densite_nm3 - p.densite_nm3) / p.densite_nm3 < 0.03 && g.n <= p.maximum, `${g.n} molécules, ${g.densite_nm3.toFixed(2)} par nm³`);
  // Distances : O–O, O–ion, géométrie de chaque molécule.
  let dOO = Infinity, viol = 0, geo = 0;
  const P = (t, k) => [t[k * 3], t[k * 3 + 1], t[k * 3 + 2]];
  for (let i = 0; i < g.n; i++) {
    const o = P(g.O, i);
    for (let j = i + 1; j < g.n; j++) dOO = Math.min(dOO, norme(soustraire(o, P(g.O, j))));
    for (const ion of ionsCristal) if (norme(soustraire(o, ion.pos)) < p.exclusion_O_pm[ion.espece] - 1e-6) viol++;
    const h1 = P(g.H, 2 * i), h2 = P(g.H, 2 * i + 1);
    const a1 = soustraire(h1, o), a2 = soustraire(h2, o);
    const ang = Math.acos((a1[0] * a2[0] + a1[1] * a2[1] + a1[2] * a2[2]) / (norme(a1) * norme(a2))) * 180 / Math.PI;
    if (Math.abs(norme(a1) - eau.OH_pm) > 0.01 || Math.abs(norme(a2) - eau.OH_pm) > 0.01 || Math.abs(ang - eau.angle_deg) > 0.01) geo++;
  }
  verifier('eau réelle : deux oxygènes jamais à moins de 250 pm, aucun oxygène dans un ion, molécules rigides (96 pm, 104,5°)',
    dOO >= p.distance_min_O_pm - 1e-6 && viol === 0 && geo === 0, `O–O min ${dOO.toFixed(1)} pm, ${viol} O trop près d'un ion, ${geo} molécules déformées`);
  // Près d'un Na⁺, l'oxygène est tourné vers l'ion ; près d'un Cl⁻, un hydrogène.
  let orient = true;
  for (let i = 0; i < g.n && orient; i++) {
    const o = P(g.O, i);
    let proche = null, dm = Infinity;
    for (const ion of ionsCristal) { const dd = norme(soustraire(o, ion.pos)); if (dd < dm) { dm = dd; proche = ion; } }
    if (dm > p.exclusion_O_pm[proche.espece] + 100) continue;
    const dh = [P(g.H, 2 * i), P(g.H, 2 * i + 1)].map((h) => norme(soustraire(h, proche.pos)));
    if (proche.espece === 'Na+' && Math.min(...dh) < dm) orient = false;
    if (proche.espece === 'Cl-' && Math.min(...dh) > dm - eau.OH_pm + 1) orient = false;
  }
  verifier('eau réelle : O tourné vers Na⁺, un H tourné vers Cl⁻ au contact du cristal', orient);
  // L'écran est entièrement couvert : le cristal est caché.
  const ecranPt = (q) => { const dd = soustraire(q, centre); return [dd[0] * base.droite[0] + dd[1] * base.droite[1] + dd[2] * base.droite[2], dd[0] * base.haut[0] + dd[1] * base.haut[1] + dd[2] * base.haut[2]]; };
  const disques = [];
  for (let k = 0; k < g.n; k++) disques.push([...ecranPt(P(g.O, k)), eau.rayon_O_pm]);
  for (let k = 0; k < 2 * g.n; k++) disques.push([...ecranPt(P(g.H, k)), eau.rayon_H_pm]);
  let trous = 0, total = 0;
  for (let i = 0; i <= 30; i++) for (let j = 0; j <= 50; j++) {
    const u = -vueTel.demiL + 2 * vueTel.demiL * i / 30, v = -vueTel.demiH + 2 * vueTel.demiH * j / 50;
    total++;
    if (!disques.some(([x, y, r]) => (x - u) ** 2 + (y - v) ** 2 < r * r)) trous++;
  }
  verifier('eau réelle : tout l\'écran du téléphone est couvert d\'eau (le cristal est caché)', trous === 0, `${trous} points non couverts sur ${total}`);
  // Écran trop grand pour le maximum : le pavé est aminci, sans descendre sous l'épaisseur minimale.
  const gGrand = genererEauReelle({ base, centre, demiL: 8500, demiH: 8500 * 900 / 1600 }, ionsCristal, p, eau);
  verifier('eau réelle : au-delà du maximum, pavé aminci (épaisseur ≥ minimum), toujours la bonne densité',
    gGrand.n <= p.maximum && gGrand.epaisseur_pm >= p.epaisseur_min_pm - 1e-6 && gGrand.epaisseur_pm < p.epaisseur_devant_pm + p.profondeur_derriere_pm && Math.abs(gGrand.densite_nm3 - p.densite_nm3) / p.densite_nm3 < 0.03,
    `${gGrand.n} molécules, ${gGrand.epaisseur_pm.toFixed(0)} pm, ${gGrand.densite_nm3.toFixed(2)} par nm³`);
  const t0 = performance.now();
  genererEauReelle(vueTel, ionsCristal, p, eau, 99);
  const duree = performance.now() - t0;
  verifier('eau réelle : calcul rapide (moins de 0,5 s pour un téléphone)', duree < 500, `${duree.toFixed(0)} ms`);

  // Déroulé dans la scène : seulement en mode brouillon.
  const iGrain = d.temps2.etapes.findIndex((e) => e.id === p.etape) + d.temps1.etapes.length;
  const sb = new SceneNaCl(d, null, null, null, { brouillon: true });
  sb.allerEtape(iGrain);
  const d0 = sb.message();
  for (let k = 0; k < 20; k++) sb.avancer(0.1);
  const pendant = { tc: sb.etat.tc, msg: sb.message(), dense: sb.eauDenseVisible, voile: sb.voile, cache: sb.fonduEauDessinee };
  for (let k = 0; k < 50; k++) sb.avancer(0.1);
  const passage = { msg: sb.message(), voile: sb.voile, cache: sb.fonduEauDessinee };
  for (let k = 0; k < 80; k++) sb.avancer(0.1);
  const apres = { tc: sb.etat.tc, msg: sb.message(), dense: sb.eauDenseVisible, voile: sb.voile, cache: sb.fonduEauDessinee };
  const dureeP = p.prologue_s.vraie + p.prologue_s.fondu + p.prologue_s.dessinee;
  verifier('brouillon : l\'eau réelle d\'abord (film arrêté), puis le passage à l\'eau dessinée et au voile, puis le film',
    d0 === 'message-eau-reelle' && pendant.tc === 0 && pendant.msg === 'message-eau-reelle' && pendant.dense && pendant.voile === 0 && pendant.cache === 1
    && passage.msg === 'message-eau-dessinee' && passage.voile > 0 && passage.voile < 1
    && apres.tc > 0 && Math.abs(apres.tc - (15 - dureeP)) < 0.2 && apres.msg === 'message-grain-dans-eau' && !apres.dense && apres.voile === 1 && apres.cache === 0,
    JSON.stringify({ d0, pendant, passage, apres }));
  // « Toute l'eau » : film en pause, champ ramené à 7 nm au plus, puis largeur d'avant.
  const iDiss = d.temps2.etapes.findIndex((e) => e.id === 'dissolution-graduelle') + d.temps1.etapes.length;
  sb.allerEtape(iDiss);
  for (let k = 0; k < 300; k++) sb.avancer(0.1);
  const avantW = sb.etat.largeur;
  sb.etat.lecture = true;
  sb.basculer('touteleau');
  const on = { lecture: sb.etat.lecture, W: sb.etat.largeur, dense: sb.eauDenseVisible, msg: sb.message(), rot: sb.rotationPermise };
  sb.zoomer(2);
  const wBloque = sb.etat.largeur;
  sb.basculerLecture();
  const off = { inter: sb.etat.inter.touteleau, lecture: sb.etat.lecture, W: sb.etat.largeur };
  verifier('« Toute l\'eau » : film en pause, 7 nm au plus, ni zoom ni rotation ; relancer le film la coupe et rend la largeur',
    !on.lecture && on.W <= p.largeur_max_m + 1e-15 && avantW > p.largeur_max_m && on.dense && on.msg === 'message-toute-eau' && !on.rot && wBloque === on.W
    && !off.inter && off.lecture && Math.abs(off.W - avantW) < 1e-15, JSON.stringify({ avantW, on, wBloque, off }));
  sb.allerEtape(1);
  verifier('« Toute l\'eau » invisible au temps 1 et à la question du temps 2 ; voile absent', !sb.interrupteurVisible('touteleau') && sb.voile === 0
    && (() => { sb.allerEtape(iGrain - 1); return !sb.interrupteurVisible('touteleau') && sb.voile === 0; })());
  // Mode public : rien ne change.
  const sp = new SceneNaCl(d, null, null);
  sp.allerEtape(iGrain);
  for (let k = 0; k < 10; k++) sp.avancer(0.1);
  sp.basculer('touteleau');
  verifier('mode public : pas d\'eau réelle, pas de voile, pas d\'interrupteur « Toute l\'eau », le film part tout de suite',
    sp.etat.tc > 0.9 && sp.message() === 'message-grain-dans-eau' && sp.voile === 0 && !sp.interrupteurVisible('touteleau') && !sp.etat.inter.touteleau && !sp.eauDenseVisible);
}

console.log('Flocon (surprise de Noël du 24.12.2026)');
{
  const df = JSON.parse(readFileSync(join(RACINE, 'scenes/flocon/donnees.json'), 'utf8'));
  const gl = JSON.parse(readFileSync(join(RACINE, 'scenes/flocon/glace.json'), 'utf8'));
  df.glace = gl;
  const c = gl.coin;
  const nC = c.O.length;
  // Distances O–O des voisines, géométrie de chaque molécule, règles de la glace.
  let ecartOO = 0, malH = 0, deuxH = 0, sansH = 0;
  const cle = (i, j) => (i < j ? `${i},${j}` : `${j},${i}`);
  const hSurLiaison = new Map();
  c.voisins.forEach((vs, i) => vs.forEach((j) => { ecartOO = Math.max(ecartOO, Math.abs(norme(soustraire(c.O[i], c.O[j])) - 276)); }));
  for (let k = 0; k < nC; k++) {
    for (const h of [c.H[2 * k], c.H[2 * k + 1]]) {
      if (Math.abs(norme(soustraire(h, c.O[k])) - gl.OH_pm) > 0.2) malH++;
      // L'H pointe vers une voisine (si elle est dans le coin) : H···O = 276 − 100 pm.
      for (const j of c.voisins[k]) if (Math.abs(norme(soustraire(h, c.O[j])) - 176.3) < 1.5) hSurLiaison.set(cle(k, j), (hSurLiaison.get(cle(k, j)) || 0) + 1);
    }
  }
  c.voisins.forEach((vs, i) => vs.forEach((j) => { if (i < j) { const n = hSurLiaison.get(cle(i, j)) || 0; if (n > 1) deuxH++; if (n === 0) sansH++; } }));
  verifier('glace : 4 voisines au plus, O–O = 276 pm (à 1 pm près), O–H = 100 pm', c.voisins.every((v) => v.length <= 4) && ecartOO < 1 && malH === 0, `écart O–O ${ecartOO.toFixed(2)} pm, ${malH} H mal placés`);
  verifier('glace : règles de la glace (un seul H sur chaque liaison O···O, aucune liaison sans H)', deuxH === 0 && sansH === 0, `${deuxH} liaisons à 2 H, ${sansH} sans H`);
  verifier('glace : un pont hydrogène pour chaque liaison du coin', c.ponts.length === [...hSurLiaison.values()].reduce((a, b) => a + b, 0), `${c.ponts.length} ponts`);
  verifier('glace : coin de 120° (pointe en +x), dessus à z = 0', c.O.every((p) => p[0] * 0.866 + p[1] * 0.5 <= 1 && p[0] * 0.866 - p[1] * 0.5 <= 1 && p[2] <= 1));
  const dG = gl.cube_glace.n / 8, dL = gl.cube_liquide.n / 8;
  let dminL = Infinity;
  const OL = gl.cube_liquide.O;
  for (let i = 0; i < OL.length; i++) for (let j = i + 1; j < OL.length; j++) dminL = Math.min(dminL, norme(soustraire(OL[i], OL[j])));
  verifier('cubes de 2 nm : 245 molécules de glace (30,6 par nm³), 267 d\'eau liquide (33,4 par nm³), O–O ≥ 250 pm dans le liquide',
    gl.cube_glace.n === 245 && gl.cube_liquide.n === 267 && Math.abs(dG - 30.64) < 0.2 && Math.abs(dL - 33.43) < 0.2 && dminL >= 250 - 1e-6
    && [gl.cube_glace, gl.cube_liquide].every((cu) => cu.O.every((p) => p.every((x) => Math.abs(x) <= 1000.01))), `glace ${dG}, liquide ${dL}, O–O min ${dminL.toFixed(1)} pm`);
  verifier('glace : masse volumique 0,917 g/cm³ (maille a = 452,4 pm, c = 736,6 pm)', Math.abs(gl.masse_volumique_glace_g_cm3 - 0.917) < 0.002);

  // Déroulé.
  const sf = new SceneFlocon(df, null, null);
  verifier('flocon : six étapes, question → zoom → réseau → question → comparaison → mise en commun',
    sf.etapes.map((e) => e.type).join(',') === 'question,zoom,exploration,question,choregraphie,question');
  sf.allerEtape(1);
  const lectureDepart = sf.etat.lecture;
  const messages = new Set();
  for (let k = 0; k < 400 && sf.etat.lecture; k++) { sf.avancer(0.1); messages.add(sf.message()); }
  verifier('zoom : il démarre seul et s\'arrête sur les molécules (4,6 nm), en passant par les quatre messages',
    lectureDepart && !sf.etat.lecture && Math.abs(sf.etat.largeur - 4.6e-9) < 1e-15 && ['message-flocon', 'message-plaque', 'message-coin', 'message-molecules'].every((m) => messages.has(m)), [...messages].join(' '));
  verifier('zoom : instrument selon l\'échelle (œil, loupe, microscope, électronique, modèle)',
    [[5e-3, 'instrument-oeil'], [1e-3, 'instrument-loupe'], [5e-5, 'instrument-microscope'], [1e-6, 'instrument-electronique'], [5e-9, 'instrument-modele']]
      .every(([W, cle]) => { sf.etat.largeur = W; return sf.instrument() === cle; }));
  const c1 = sf.centreZoom(6e-3), c2 = sf.centreZoom(4.6e-9);
  verifier('zoom : de loin le centre du flocon, de près juste derrière la pointe du coin', Math.hypot(...c1) < 1e-9 && Math.abs(c2[0] - (2e-3 - 0.3 * 4.6e-9)) < 1e-15);
  verifier('fond : nuit au loin, clair de près', partNuit(6e-3) === 1 && partNuit(1e-6) === 0);
  sf.allerEtape(2);
  const sel = sf.etat.selection;
  verifier('réseau : la molécule choisie au départ a 4 voisines ; rotation permise', c.voisins[sel].length === 4 && sf.rotationPermise && sf.interrupteurVisible('voisins'));
  {
    // Étape 3 vue de dessus (26.12.2026) : le 4e pont hydrogène est sur la ligne du regard.
    for (let i = 0; i < 30; i++) sf.avancer(0.1);
    const av = sf.camera.base.avant;
    verifier('réseau : reste vu de dessus, centré, tant qu\'on ne tourne pas', Math.abs(av[2] + 1) < 1e-9 && sf.etat.anim === null && sf.etat.centre.join() === df.exploration.centre_pm.join(), av.join(' '));
    const complets = c.O.map((_, k) => k).filter((k) => c.voisins[k].length === 4);
    const cachees = (k) => c.voisins[k].filter((j) => Math.hypot(c.O[j][0] - c.O[k][0], c.O[j][1] - c.O[k][1]) < 30).length;
    verifier('réseau : vu de dessus, chaque molécule à 4 voisines en a exactement une cachée sur la verticale', complets.length > 300 && complets.every((k) => cachees(k) === 1));
    const devant = (k) => c.O.some((p, j) => j !== k && p[2] > c.O[k][2] && Math.hypot(p[0] - c.O[k][0], p[1] - c.O[k][1]) < 100);
    verifier('réseau : la molécule choisie au départ n\'est cachée par aucune autre', !devant(sel));
    const ec = { l: 1280, h: 610 };
    sf.ecran = ec; sf.camera.ecran = ec; sf.camera.largeur = sf.etat.largeur; sf.camera.centre = sf.etat.centre.map((v) => v * 1e-12);
    sf.etat.inter.voisins = true;
    let vus = 0, faux = 0, bord = 0;
    c.O.forEach((p, k) => {
      const q = sf.ecranDe(p);
      if (devant(k) || q.x < 0 || q.x > ec.l || q.y < 0 || q.y > ec.h) return;
      vus++;
      if (!sf.cliquer(q.x, q.y) || sf.etat.selection !== k) faux++;
      const cle = sf.message().aide, n = c.voisins[k].length;
      if (cle !== (n === 4 ? 'aide-voisins' : 'aide-voisins-bord')) faux++;
      if (n < 4) bord++;
    });
    verifier('réseau : un clic choisit la molécule visible, pas celles dessous ; message exact pour celles de la surface', vus > 40 && bord > 5 && faux === 0, `${vus} vues, ${bord} au bord, ${faux} fautes`);
    sf.etat.inter.voisins = false; sf.etat.selection = sel;
    sf.tourner(60, 30);
    verifier('réseau : la rotation part de la vue de dessus', sf.camera.base.avant[2] > -0.95);
    sf.allerEtape(3);
    verifier('question 2 : glace vue de dessus', Math.abs(sf.camera.base.avant[2] + 1) < 1e-9);
  }
  sf.allerEtape(4);
  sf.disposerCubes({ l: 1280, h: 720 });
  const paysage = sf.centresCubes.map((p) => p.slice());
  sf.disposerCubes({ l: 390, h: 760 });
  const portrait = sf.centresCubes.map((p) => p.slice());
  verifier('comparaison : cubes côte à côte sur un écran large, l\'un sur l\'autre sur un téléphone',
    paysage[0][0] < 0 && paysage[1][0] > 0 && paysage[0][1] === 0 && portrait[0][1] > 0 && portrait[1][1] < 0 && portrait[0][0] === 0);
  {
    // Zoom et rotation pendant la comparaison (26.12.2026).
    const ec = { l: 1280, h: 610 };
    const image = () => { sf.ecran = ec; sf.disposerCubes(ec); sf.camera.ecran = ec; sf.camera.largeur = sf.etat.largeur; sf.camera.centre = sf.etat.centre.map((v) => v * 1e-12); };
    sf.allerEtape(4); image();
    const entier = sf.etat.largeur, tc0 = sf.etat.tc;
    verifier('comparaison : rotation permise', sf.rotationPermise);
    sf.tourner(200, 0);
    const devant = sf.etat.cubes.rotation.map((l) => l[2]); // point qui faisait face à l'œil
    verifier('comparaison : glisser vers la droite emmène la face avant vers la droite', devant[0] > 0.9 && Math.abs(devant[1]) < 1e-9, devant.join(' '));
    for (let i = 0; i < 400; i++) sf.tourner(7 - (i % 5), (i % 7) - 3);
    const Ro = sf.etat.cubes.rotation, ps = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const det = ps(Ro[0], [Ro[1][1] * Ro[2][2] - Ro[1][2] * Ro[2][1], Ro[1][2] * Ro[2][0] - Ro[1][0] * Ro[2][2], Ro[1][0] * Ro[2][1] - Ro[1][1] * Ro[2][0]]);
    verifier('comparaison : après 400 glissements, toujours une rotation propre (pas de déformation ni de miroir)',
      Math.abs(det - 1) < 1e-9 && [0, 1, 2].every((i) => Math.abs(ps(Ro[i], Ro[i]) - 1) < 1e-9 && Math.abs(ps(Ro[i], Ro[(i + 1) % 3])) < 1e-9), det);
    for (const [cible, x] of [[0, 300], [1, 900]]) {
      sf.allerEtape(4); image();
      for (let i = 0; i < 30; i++) { sf.zoomer(0.9, x, 300); sf.avancer(0.05); image(); }
      const q = sf.ecranDe(sf.centresCubes[cible]);
      verifier(`comparaison : zoom sur le cube ${cible ? "d'eau liquide" : 'de glace'}, amené au milieu, jusqu'à 1,6 nm`,
        sf.etat.cubes.cible === cible && Math.abs(sf.etat.largeur - 1.6e-9) < 1e-13 && q.x > 400 && q.x < 800 && q.y > 200 && q.y < 420, `${q.x} ${q.y} ${sf.etat.largeur}`);
    }
    for (let i = 0; i < 40; i++) { sf.zoomer(1.2, 900, 300); sf.avancer(0.05); image(); }
    for (let i = 0; i < 40; i++) { sf.avancer(0.05); image(); }
    verifier('comparaison : en s\'éloignant, on retrouve les deux cubes en entier', Math.abs(sf.etat.largeur - entier) < 1e-13 && Math.hypot(...sf.etat.cubes.vise) < 1);
    sf.tourner(50, 50); sf.allerEtape(5);
    const largeurMc = sf.etat.largeur; sf.zoomer(0.5, 300, 300); sf.tourner(50, 0);
    verifier('mise en commun : cubes remis de face, ni zoom ni rotation', sf.etat.largeur === largeurMc && sf.etat.cubes.facteur === 1 && sf.etat.cubes.rotation[0][0] === 1);
    sf.allerEtape(4); image();
  }
  const msgsC = [];
  for (let k = 0; k < 200 && sf.etat.lecture; k++) { sf.avancer(0.1); const m = sf.message(); msgsC.push(m?.cle ?? m); }
  verifier('comparaison : trois messages, le dernier dit que la glace flotte ; tailles réelles',
    msgsC.includes('message-comparaison-depart') && msgsC.includes('message-comparaison-glace') && msgsC.at(-1) === 'message-comparaison-liquide' && sf.facteurTaille === 1 && !sf.interrupteurVisible('tailles'));
}

console.log('Hydrate (fiche F-E)');
{
  const dh = JSON.parse(readFileSync(join(RACINE, 'scenes/hydrate/donnees.json'), 'utf8'));
  dh.structures = JSON.parse(readFileSync(join(RACINE, 'scenes/hydrate', dh.structures), 'utf8'));
  const m = lireMotif(dh.structures);
  const b = bilanMotif(m, dh.especes);
  verifier('motif : 6 Cu²⁺, 6 SO₄²⁻, 30 H₂O, charge totale 0', b.compte['Cu2+'] === 6 && b.compte.SO4 === 6 && b.compte.H2O === 30 && b.charge === 0, JSON.stringify(b));
  verifier('motif : 5 molécules d\'eau par unité CuSO₄', m.unites.every((_, u) => m.eaux.filter((e) => e.unite === u).length === 5));
  const d3 = (a, c) => norme(soustraire(a, c));
  let geo = true, detail = '';
  m.unites.forEach((u, k) => {
    const cu = m.atomes[u.Cu].pos;
    const liees = m.eaux.filter((e) => e.unite === k && e.site !== 'libre');
    if (liees.length !== 4 || liees.some((e) => d3(e.pos, cu) < 190 || d3(e.pos, cu) > 200)) { geo = false; detail = 'eau liée'; }
    const libre = m.eaux.find((e) => e.unite === k && e.site === 'libre');
    if (m.atomes.filter((x) => x.role === 'Cu').some((x) => d3(x.pos, libre.pos) < 300)) { geo = false; detail = '5e eau trop près d\'un Cu'; }
  });
  verifier('motif mesuré : 4 H₂O entre 190 et 200 pm de chaque Cu²⁺, 5e H₂O loin de tout Cu²⁺', geo, detail);
  let soOk = true;
  for (const [i, j] of m.liaisons) if (m.atomes[i].role === 'S' && Math.abs(d3(m.atomes[i].pos, m.atomes[j].pos) - 148) > 4) soOk = false;
  verifier('ions sulfate : S–O entre 144 et 152 pm', soOk);
  let minNonLies = Infinity;
  const groupe = (i) => { const x = m.atomes[i]; if (x.role === 'eau') return 'E' + m.eaux.findIndex((e) => e.O === i || e.H.includes(i)); if (x.role === 'Cu') return 'C' + i; return 'S' + x.unite; };
  for (let i = 0; i < m.atomes.length; i++) for (let j = i + 1; j < m.atomes.length; j++) {
    if (groupe(i) === groupe(j)) continue;
    const dd = d3(m.atomes[i].pos, m.atomes[j].pos);
    const cu = m.atomes[i].role === 'Cu' || m.atomes[j].role === 'Cu';
    if (!cu) minNonLies = Math.min(minNonLies, dd);
  }
  // Les plus courtes : H d'une molécule d'eau et O voisin (liaison hydrogène, environ 175 pm dans le cristal).
  verifier('aucun atome trop près d\'un autre groupe (hors cuivre) : plus de 160 pm', minNonLies > 160, `${minNonLies.toFixed(0)} pm`);

  // Réorganisation du solide (décision de Roger du 07.12.2026).
  const ro = planReorganisation(dh, m);
  const ch = dh.chauffage;
  verifier('réorganisation : rien ne bouge pendant les paliers, tout est en place à la fin de l\'étape', avancement(ro, ch.reorganisation.debut) === 0 && avancement(ro, ch.reorganisation.fin) === 1);
  const fin = etatIons(ro, 1);
  const P = (a) => [fin.pos[a * 3], fin.pos[a * 3 + 1], fin.pos[a * 3 + 2]];
  const Os = m.atomes.map((x, i) => i).filter((i) => m.atomes[i].role === 'sulfate');
  const voisins = m.unites.map((u) => Os.filter((o) => d3(P(o), P(u.Cu)) < 250).length);
  const attendus = dh.structures.anhydre.Cu.map((c) => c.index).map((i) => dh.structures.anhydre.voisins_O_par_Cu[dh.structures.anhydre.Cu.findIndex((x) => x.index === i)]);
  verifier('anhydre : chaque Cu²⁺ a les voisins O de la structure mesurée (morceau de 6 unités)', JSON.stringify(voisins) === JSON.stringify(attendus), voisins.join(','));
  let soFin = true;
  for (const [i, j] of m.liaisons) if (m.atomes[i].role === 'S' && Math.abs(d3(P(i), P(j)) - 148) > 6) soFin = false;
  verifier('anhydre : ions sulfate intacts (S–O entre 142 et 154 pm)', soFin);
  const vol = dh.structures.chiffres.volume_par_unite_A3;
  verifier('volume par unité : 183 Å³ (hydrate) → 68 Å³ (anhydre), 2,7 fois moins', Math.round(vol.pentahydrate) === 183 && Math.round(vol.anhydre) === 68 && Math.abs(vol.pentahydrate / vol.anhydre - 2.7) < 0.05);
  const ionsDe = (i) => { const x = m.atomes[i]; return x.role === 'Cu' ? 'C' + i : 'S' + x.unite; };
  const idxIons = m.atomes.map((x, i) => i).filter((i) => m.atomes[i].role !== 'eau');
  let traverse = Infinity;
  for (let sv = 0; sv <= 1.0001; sv += 0.01) {
    const e = etatIons(ro, sv);
    const Q = (a) => [e.pos[a * 3], e.pos[a * 3 + 1], e.pos[a * 3 + 2]];
    for (let x = 0; x < idxIons.length; x++) for (let y = x + 1; y < idxIons.length; y++) {
      if (ionsDe(idxIons[x]) === ionsDe(idxIons[y])) continue;
      traverse = Math.min(traverse, d3(Q(idxIons[x]), Q(idxIons[y])));
    }
  }
  verifier('réorganisation : aucun ion ne traverse un autre (plus de 175 pm entre atomes de deux ions)', traverse > 175, `${traverse.toFixed(0)} pm`);
  const retour = etatIons(ro, avancement(ro, ch.rehydratation.fin));
  verifier('après l\'ajout d\'eau : les ions ont repris leurs places de l\'hydrate', idxIons.every((a) => d3([retour.pos[a * 3], retour.pos[a * 3 + 1], retour.pos[a * 3 + 2]], m.atomes[a].pos) < 0.01));

  const p = planChauffage(dh, m);
  relierAttente(p, ro.attente);
  const derniere = Math.max(...p.eaux.map((e) => e.arrivee)) + ch.duree_trajet_s;
  verifier('ajout d\'eau : les ions restent serrés tant que toutes les molécules d\'eau ne sont pas arrivées contre le solide', avancement(ro, derniere) === 1 && avancement(ro, ch.rehydratation.retour_ions[0]) === 1, `dernière arrivée ${derniere.toFixed(1)} s`);
  let cons = true, rigide = true, pire = 0;
  for (let t = 0; t <= 72; t += 0.25) {
    const e = etatChauffage(p, t);
    const k = controlerChauffage(p, e);
    if (k.total !== 30) cons = false;
    pire = Math.max(pire, k.pireOH, k.pireAngleDeg);
    if (k.pireOH > 0.01 || k.pireAngleDeg > 0.01) rigide = false;
  }
  verifier('conservation toutes les 0,25 s : 30 molécules d\'eau (dans le solide + sorties)', cons);
  verifier('molécules d\'eau intactes (O–H 96 pm, H–O–H 104,5°)', rigide, String(pire));
  const niveaux = dh.chauffage.paliers.map((pa) => etatChauffage(p, pa.fin).solide / 6);
  verifier('paliers : 5 → 3 → 1 → 0 molécule d\'eau par unité CuSO₄', niveaux.join(',') === '3,1,0' && etatChauffage(p, 0).solide === 30, niveaux.join(','));
  verifier('après l\'ajout d\'eau : de nouveau 5 par unité', etatChauffage(p, 70).solide === 30);
  const T = dh.chauffage.paliers.map((pa) => Math.round(temperature(p, pa.fin - 0.01)));
  verifier('températures des paliers : 80, 120, 250 °C', T.join(',') === '80,120,250', T.join(','));
  let monotone = true;
  for (let t = 0.1; t < 42; t += 0.1) if (temperature(p, t) < temperature(p, t - 0.1) - 1e-9) monotone = false;
  verifier('la température ne baisse jamais pendant le chauffage', monotone);
  let depAvant = true;
  for (const e of p.eaux) {
    const pa = dh.chauffage.paliers[e.palier];
    if (!(e.depart >= pa.departs[0] - 1e-9 && e.depart <= pa.departs[1] + 1e-9 && e.depart >= pa.debut + pa.montee - 1e-9)) depAvant = false;
  }
  verifier('chaque molécule part pendant son palier, une fois la température atteinte', depAvant);
  // Une molécule qui part ou qui arrive ne traverse aucun autre atome (plus de 180 pm entre centres).
  let passe = Infinity;
  for (let t = 0; t <= 72; t += 0.1) {
    const e = etatChauffage(p, t);
    const io = etatIons(ro, avancement(ro, t));
    placerEaux(ro, p, t, io, e, p.OH, p.demi);
    const fixesPos = idxIons.map((a) => [io.pos[a * 3], io.pos[a * 3 + 1], io.pos[a * 3 + 2]]);
    for (let k = 0; k < 30; k++) {
      if (e.fondu[k] > 0.7) continue;
      const o = [e.O[k * 3], e.O[k * 3 + 1], e.O[k * 3 + 2]];
      const ici = [0, 1, 2].map((q) => p.eaux[k].pos[q] + io.decalages[k][q]);
      if (d3(o, ici) < 5) continue;
      for (const f of fixesPos) passe = Math.min(passe, d3(o, f));
      for (let j = 0; j < 30; j++) if (j !== k && e.fondu[j] <= 0.7) passe = Math.min(passe, d3(o, [e.O[j * 3], e.O[j * 3 + 1], e.O[j * 3 + 2]]));
    }
  }
  verifier('une molécule d\'eau qui part ou arrive ne traverse aucun autre atome (> 180 pm)', passe > 180, `${passe.toFixed(0)} pm`);
}

{
  console.log('Molécules (fiches F-A et F-D)');
  const sources = JSON.parse(readFileSync(join(RACINE, 'molecules/sources.json'), 'utf8'));
  const dc = JSON.parse(readFileSync(join(RACINE, 'scenes/composition/donnees.json'), 'utf8'));
  dc.bibliotheque = {};
  for (const id of dc.molecules) dc.bibliotheque[id] = JSON.parse(readFileSync(join(RACINE, `molecules/${id}.json`), 'utf8'));
  const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // Longueurs de liaison attendues (pm), avec une tolérance : contrôle que le calcul hors ligne est sain
  // (C–O : environ 135 pm dans un groupe carboxyle, 143 pm dans un alcool).
  const attendu = { 'C-H': [105, 112], 'C-C': [148, 156], 'C-O': [132, 146], 'C=O': [118, 124], 'H-O': [94, 99] };
  for (const id of dc.molecules) {
    const m = dc.bibliotheque[id];
    const src = sources.molecules ? sources.molecules.find((x) => x.id === id) : sources[id];
    verifier(`${id} : formule ${m.formule} et M = ${m.M} g/mol comme le polycopié`, src && m.formule === src.formule_attendue && Math.abs(m.M - src.M_attendue) < 0.06);
    const compte = {};
    for (const a of m.atomes) compte[a.el] = (compte[a.el] || 0) + 1;
    verifier(`${id} : le compte d'atomes correspond aux coordonnées`, JSON.stringify(Object.keys(compte).sort().map((k) => [k, compte[k]])) === JSON.stringify(Object.keys(m.compte).sort().map((k) => [k, m.compte[k]])));
    let horsBornes = [];
    for (const [i, j, o] of m.liaisons) {
      const els = [m.atomes[i].el, m.atomes[j].el].sort().join(o === 2 ? '=' : '-');
      const L = d3(m.atomes[i].pos, m.atomes[j].pos);
      const b = attendu[els];
      if (!b || L < b[0] || L > b[1]) horsBornes.push(`${els} ${L.toFixed(0)}`);
    }
    verifier(`${id} : longueurs de liaison plausibles`, horsBornes.length === 0, horsBornes.join(', '));
    const r = rapportSimple(m.compte);
    verifier(`${id} : rapport le plus simple C : H : O = 1 : 2 : 1`, r.elements.join() === 'C,H,O' && r.valeurs.join() === '1,2,1', `${r.elements} ${r.valeurs}`);
  }
  verifier('formule brute écrite avec des indices', formuleIndices('C6H12O6') === 'C₆H₁₂O₆');
  const R = orientationPrincipale(dc.bibliotheque.glucose.atomes.map((a) => a.pos));
  const det = R[0] * (R[4] * R[8] - R[5] * R[7]) - R[1] * (R[3] * R[8] - R[5] * R[6]) + R[2] * (R[3] * R[7] - R[4] * R[6]);
  verifier('orientation de départ : rotation propre (pas de miroir, qui changerait l\'acide lactique L en D)', Math.abs(det - 1) < 1e-6, det);

  const sc = new SceneMolecules(dc, null, null, null);
  sc.ecran = { l: 1280, h: 760 };
  const longueurs = () => sc.mols.flatMap((m) => m.liaisons.map(([i, j]) => d3(m.pos[i], m.pos[j])));
  sc.majPositions();
  const L0 = longueurs();
  sc.allerEtape(1);
  sc.tourner(140, -60);
  const L1 = longueurs();
  verifier('la rotation ne déforme pas les molécules', L0.every((x, k) => Math.abs(x - L1[k]) < 0.01));
  const centres = sc.mols.map((m) => m.centre[0]);
  verifier('quatre molécules côte à côte, sans se chevaucher', centres.every((x, k) => k === 0 || x - centres[k - 1] > sc.mols[k].rayon + sc.mols[k - 1].rayon - 1));
  sc.ecran = { l: 390, h: 844 };
  sc.majPositions();
  verifier('sur un écran étroit : deux colonnes', Math.abs(sc.mols[0].centre[1] - sc.mols[1].centre[1]) < 1 && sc.mols[2].centre[1] < sc.mols[0].centre[1]);
  sc.ecran = { l: 1280, h: 760 };
  sc.allerEtape(2);
  verifier('l\'étape « compter » allume les compteurs', sc.etat.inter.compteurs && !sc.etat.inter.formule);
  sc.allerEtape(1);
  verifier('revenir en arrière éteint les compteurs imposés', !sc.etat.inter.compteurs);
  sc.basculer('plane');
  for (let k = 0; k < 40; k++) sc.avancer(0.05);
  verifier('formule plane : tous les atomes dans le plan de l\'écran', sc.mols.every((m) => m.pos.every((p) => Math.abs(p[2]) < 1e-6)));
  verifier('formule plane : pas de rotation possible', !sc.rotationPermise);
  sc.basculer('compact');
  verifier('compact et formule plane s\'excluent', sc.etat.inter.compact && !sc.etat.inter.plane);
  sc.basculer('hydrogenes');
  verifier('H masqués', sc.fonduH(sc.mols[0].debut + sc.mols[0].atomes.findIndex((a) => a.el === 'H')) === 1);
  sc.basculer('hydrogenes');
  const iH = sc.mols[3].debut + sc.mols[3].atomes.map((a, i) => [a.el, i]).filter(([e]) => e === 'H').pop()[1];
  sc.avancer(0.5);
  const enCours = sc.fonduH(iH);
  for (let k = 0; k < 120; k++) sc.avancer(0.05);
  verifier('les H apparaissent un par un (le dernier H du glucose est encore caché après 0,5 s, visible à la fin)', enCours === 1 && sc.fonduH(iH) === 0, `${enCours} ${sc.fonduH(iH)}`);
}

{
  console.log('Isomères (fiche F-B)');
  const sources = JSON.parse(readFileSync(join(RACINE, 'molecules/sources.json'), 'utf8'));
  const di = JSON.parse(readFileSync(join(RACINE, 'scenes/isomeres/donnees.json'), 'utf8'));
  di.bibliotheque = {};
  for (const id of di.molecules) di.bibliotheque[id] = JSON.parse(readFileSync(join(RACINE, `molecules/${id}.json`), 'utf8'));
  di.superpositions = JSON.parse(readFileSync(join(RACINE, 'scenes/isomeres/superpositions.json'), 'utf8'));
  const B = di.bibliotheque;
  const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const det3 = (R) => R[0] * (R[4] * R[8] - R[5] * R[7]) - R[1] * (R[3] * R[8] - R[5] * R[6]) + R[2] * (R[3] * R[7] - R[4] * R[6]);

  // Données des molécules : formule et M du polycopié, longueurs de liaison plausibles (pm).
  const attendu = { 'C-H': [105, 112], 'C-C': [145, 159], 'C=C': [130, 138], 'C-O': [138, 146], 'C=O': [118, 125], 'H-O': [94, 99] };
  for (const id of di.molecules) {
    const m = B[id];
    verifier(`${id} : formule ${m.formule} et M = ${m.M} g/mol comme le polycopié`, m.formule === sources[id].formule_attendue && Math.abs(m.M - sources[id].M_attendue) < 0.06);
    const hors = [];
    for (const [i, j, o] of m.liaisons) {
      const els = [m.atomes[i].el, m.atomes[j].el].sort().join(o === 2 ? '=' : '-');
      const L = d3(m.atomes[i].pos, m.atomes[j].pos);
      if (!attendu[els] || L < attendu[els][0] || L > attendu[els][1]) hors.push(`${els} ${L.toFixed(0)}`);
    }
    verifier(`${id} : longueurs de liaison plausibles`, hors.length === 0, hors.join(', '));
  }
  verifier('paires de même formule brute', di.paires.every((p) => B[p.a].formule === B[p.b].formule));

  // Stéréo des hormones. Atomes (ordre de la notation SMILES) : 1 = C13, 4 = C9, 5 = C8, 6 = C14, 9 = C17,
  // 19 = C10 ; 0 et 20 = méthyles C18 et C19 ; 10 = O du C17 ; 35 = H du C17.
  const T = B.testosterone, E = B.epitestosterone;
  verifier('testostérone : (8R, 9S, 10R, 13S, 14S, 17S)', JSON.stringify(T.stereo) === JSON.stringify({ 1: 'S', 4: 'S', 5: 'R', 6: 'S', 9: 'S', 19: 'R' }), JSON.stringify(T.stereo));
  verifier('épitestostérone : la même, sauf 17R', JSON.stringify(E.stereo) === JSON.stringify({ 1: 'S', 4: 'S', 5: 'R', 6: 'S', 9: 'R', 19: 'R' }), JSON.stringify(E.stereo));
  verifier('les deux hormones ont le même enchaînement (mêmes atomes, mêmes liaisons)', JSON.stringify(T.liaisons) === JSON.stringify(E.liaisons) && T.atomes.every((a, i) => a.el === E.atomes[i].el));
  const cote = (m) => {
    const P = (i) => m.atomes[i].pos;
    const b = [0, 1, 2].map((k) => P(0)[k] - P(1)[k] + P(20)[k] - P(19)[k]);
    const n = Math.hypot(...b);
    return { O: scal(sous(P(10), P(9)), b) / n, H: scal(sous(P(35), P(9)), b) / n };
  };
  const cT = cote(T), cE = cote(E);
  verifier('testostérone (modèle 3D) : le OH du C17 penche du côté des méthyles (β), son H de l\'autre', cT.O > 30 && cT.H < -30, JSON.stringify(cT));
  verifier('épitestostérone (modèle 3D) : le OH du C17 du côté opposé aux méthyles (α)', cE.O < -30 && cE.H > 30, JSON.stringify(cE));

  // Superpositions calculées hors ligne : rotation sans miroir ; recompte indépendant des atomes qui coïncident.
  const poser = (s, p) => { const R = s.rotation; return [0, 1, 2].map((k) => R[3 * k] * p[0] + R[3 * k + 1] * p[1] + R[3 * k + 2] * p[2] + s.translation[k]); };
  const attendus = { sens: 9, c2h6o: 5, c3h8o: 9, hormones: 46 };
  for (const p of di.paires) {
    const s = di.superpositions.paires[p.id];
    const R = s.rotation;
    const orth = [0, 1, 2].every((i) => [0, 1, 2].every((j) => Math.abs(R[3 * i] * R[3 * j] + R[3 * i + 1] * R[3 * j + 1] + R[3 * i + 2] * R[3 * j + 2] - (i === j ? 1 : 0)) < 1e-4));
    verifier(`${p.id} : rotation sans miroir (orthonormée, déterminant +1)`, orth && Math.abs(det3(R) - 1) < 1e-4, String(det3(R)));
    const A = B[p.a].atomes, Bm = B[p.b].atomes;
    const pris = new Set();
    let n = 0;
    Bm.forEach((x, i) => {
      const q = poser(s, x.pos);
      let best = -1, dmin = 40;
      A.forEach((y, j) => { if (y.el === x.el && !pris.has(j) && d3(q, y.pos) <= dmin) { dmin = d3(q, y.pos); best = j; } });
      if (best >= 0) { pris.add(best); n++; }
    });
    verifier(`${p.id} : ${attendus[p.id]} atomes sur ${Bm.length} coïncident (recompte)`, n === attendus[p.id] && s.coincident === n, `${n}, fichier ${s.coincident}`);
  }
  const S = di.superpositions.paires;
  const posB = (id, i) => poser(S[id], B[di.paires.find((p) => p.id === id).b].atomes[i].pos);
  verifier('même molécule : chaque atome retombe sur lui-même (< 0,5 pm)', B.ethanol.atomes.every((a, i) => d3(posB('sens', i), a.pos) < 0.5));
  verifier('éthanol / méthoxyméthane : le O du méthoxyméthane tombe sur le C du milieu de l\'éthanol', d3(posB('c2h6o', 1), B.ethanol.atomes[1].pos) < 40 && B.methoxymethane.atomes[1].el === 'O' && B.ethanol.atomes[1].el === 'C');
  verifier('propan-1-ol / propan-2-ol : les trois C coïncident, pas les O', [0, 1, 2].every((i) => d3(posB('c3h8o', i), B['propan-1-ol'].atomes[i].pos) < 5) && d3(posB('c3h8o', 3), B['propan-1-ol'].atomes[3].pos) > 40);
  const lourdsOk = T.atomes.every((a, i) => a.el === 'H' || i === 10 || d3(posB('hormones', i), a.pos) < 10);
  verifier('hormones : tous les atomes autres que H coïncident (< 10 pm), sauf le O du C17', lourdsOk && d3(posB('hormones', 10), T.atomes[10].pos) > 40);

  // Formules planes.
  const plan = (m) => formulePlane(m);
  const oA = plan(B.ethanol)[2];
  verifier('formule plane de CH₃–CH₂–OH : le O à droite', oA[0] > 100, JSON.stringify(oA));
  const sc = new SceneIsomeres(di, null, null, null);
  // Le dessin (sans contexte graphique ici) règle la caméra comme dans le navigateur.
  const cadrer = (l, h) => sc.dessiner({ l, h, dpr: 1 });
  cadrer(1280, 615);
  const p1 = sc.paires[0], p4 = sc.paires[3];
  verifier('paire 1 : HO–CH₂–CH₃ dessinée comme CH₃–CH₂–OH retournée de gauche à droite', p1.B.plan.every((q, i) => Math.abs(q[0] + p1.A.plan[i][0]) < 1e-9 && Math.abs(q[1] - p1.A.plan[i][1]) < 1e-9));
  verifier('paire 4 : les deux hormones ont exactement le même dessin à plat', p4.B.plan.every((q, i) => q[0] === p4.A.plan[i][0] && q[1] === p4.A.plan[i][1]));
  const lourdsPlan = p4.A.plan.filter((_, i) => T.atomes[i].el !== 'H');
  const longPlan = T.liaisons.filter(([i, j]) => T.atomes[i].el !== 'H' && T.atomes[j].el !== 'H').map(([i, j]) => Math.hypot(p4.A.plan[i][0] - p4.A.plan[j][0], p4.A.plan[i][1] - p4.A.plan[j][1]));
  verifier('formule topologique des hormones : toutes les liaisons de même longueur (± 5 %)', Math.max(...longPlan) / Math.min(...longPlan) < 1.05 && lourdsPlan.length === 21, `${Math.min(...longPlan).toFixed(0)} à ${Math.max(...longPlan).toFixed(0)}`);
  const methyles = [0, 20].map((i) => p4.A.plan[i][1] - p4.A.plan[i === 0 ? 1 : 19][1]);
  verifier('formule topologique des hormones : les deux méthyles dessinés vers le haut', methyles.every((dy) => dy > 0), JSON.stringify(methyles));

  // Déroulé.
  sc.allerEtape(0);
  verifier('question 1 : scène figée, formule plane, Superposer et Formule plane cachés', sc.fige && sc.etat.plan === 1 && !sc.interrupteurVisible('superposer') && !sc.interrupteurVisible('plane'));
  sc.basculer('superposer');
  verifier('pendant une question, Superposer ne fait rien', !sc.etat.inter.superposer);
  sc.allerEtape(1);
  verifier('de la question à l\'observation : la formule plane se relève', sc.etat.plan === 1 && !sc.etat.inter.plane);
  for (let k = 0; k < 30; k++) sc.avancer(0.05);
  cadrer(1280, 615);
  verifier('… en modèle 3D', sc.etat.plan === 0 && sc.rotationPermise);
  const longueurs = (m) => m.liaisons.map(([i, j]) => d3(m.pos[i], m.pos[j]));
  const LA = longueurs(p1.A), LB = longueurs(p1.B);
  const centreA = p1.A.centre.slice(), RA = p1.A.R.slice();
  const ecranA = sc.camera.projeter(p1.A.centre.map((v) => v * 1e-12)), ecranB = sc.camera.projeter(p1.B.centre.map((v) => v * 1e-12));
  verifier('A à gauche, B à droite', ecranB.x - ecranA.x > 200, `${ecranA.x.toFixed(0)}, ${ecranB.x.toFixed(0)} px`);
  sc.saisir(ecranB.x, ecranB.y);
  sc.tourner(120, 40);
  verifier('glisser sur B fait tourner B seule', p1.A.R.every((x, k) => x === RA[k]) && p1.B.R.some((x, k) => Math.abs(x - p1.B.R0[k]) > 0.05));
  sc.saisir(ecranA.x, ecranA.y);
  sc.tourner(-80, 60);
  verifier('glisser sur A fait tourner A', p1.A.R.some((x, k) => Math.abs(x - RA[k]) > 0.05));
  verifier('les rotations ne déforment pas les molécules', longueurs(p1.A).every((x, k) => Math.abs(x - LA[k]) < 0.01) && longueurs(p1.B).every((x, k) => Math.abs(x - LB[k]) < 0.01));
  const largeurCote = sc.etat.largeur;
  verifier('avant la superposition, pas de conclusion', sc.message().cle === 'message-tourner' || sc.message() === 'message-tourner', JSON.stringify(sc.message()));
  sc.basculer('superposer');
  sc.avancer(0.9);
  verifier('pendant la superposition, B est encore en route', p1.B.pos.some((q, i) => d3(q, p1.A.pos[i]) > 20) && !sc.revele);
  for (let k = 0; k < 30; k++) sc.avancer(0.05);
  cadrer(1280, 615);
  const ecartMax = Math.max(...p1.B.pos.map((q, i) => d3(q, p1.A.pos[i])));
  verifier('Superposer : chaque atome de B sur l\'atome correspondant de A (< 0,5 pm)', sc.etat.sup === 1 && ecartMax < 0.5, `${ecartMax.toFixed(2)} pm`);
  verifier('ordinateur : la vue ne rapetisse pas quand on superpose', sc.etat.largeur <= largeurCote * 1.001, `${(sc.etat.largeur * 1e12).toFixed(0)} pm contre ${(largeurCote * 1e12).toFixed(0)} pm`);
  const bil1 = sc.bilanSuperposition();
  verifier('compte : 9 atomes superposés sur 9', bil1.n === 9 && bil1.total === 9, JSON.stringify(bil1));
  verifier('conclusion « même molécule » affichée', sc.revele && sc.message().cle === 'verdict-1' && sc.message().aide === 'detail-1', JSON.stringify(sc.message()));
  sc.saisir(640, 300);
  sc.tourner(90, -70);
  const ecartTourne = Math.max(...p1.B.pos.map((q, i) => d3(q, p1.A.pos[i])));
  verifier('superposées, elles tournent ensemble (B reste sur A)', sc.cible === 'ensemble' && ecartTourne < 0.5, `${ecartTourne.toFixed(2)} pm`);
  sc.basculer('plane');
  verifier('Formule plane éteint Superposer', sc.etat.inter.plane && !sc.etat.inter.superposer);
  sc.basculer('plane');
  sc.basculer('superposer');
  for (let k = 0; k < 50; k++) sc.avancer(0.05);
  sc.basculer('superposer');
  const RBsup = sc.rotationAfficheeB(p1);
  for (let k = 0; k < 50; k++) sc.avancer(0.05);
  verifier('séparées de nouveau, B garde l\'orientation qu\'elle avait sur A', sc.etat.sup === 0 && p1.B.R.every((x, k) => Math.abs(x - RBsup[k]) < 1e-9) && centreA.length === 3);

  const superposer = (i) => { sc.allerEtape(i); sc.basculer('superposer'); for (let k = 0; k < 50; k++) sc.avancer(0.05); return sc.bilanSuperposition(); };
  const bil2 = superposer(3);
  verifier('paire 2 : 5 atomes superposés sur 9, conclusion « isomères »', bil2.n === 5 && bil2.total === 9 && sc.message().cle === 'verdict-2', JSON.stringify(bil2));
  sc.basculer('hydrogenes');
  const bil2h = sc.bilanSuperposition();
  verifier('paire 2 sans les H : 1 sur 3', bil2h.n === 1 && bil2h.total === 3, JSON.stringify(bil2h));
  sc.basculer('hydrogenes');
  verifier('paire 3 : 9 sur 12', JSON.stringify(superposer(5)) === JSON.stringify({ n: 9, total: 12 }));
  verifier('paire 4 : 46 sur 49', JSON.stringify(superposer(7)) === JSON.stringify({ n: 46, total: 49 }));
  sc.allerEtape(6);
  verifier('en revenant à une question : molécules séparées, formule plane', sc.etat.sup === 0 && sc.etat.plan === 1 && sc.fige);
  sc.allerEtape(8);
  verifier('mise en commun : molécules cachées', sc.paireCourante === null);
  // Toutes les étapes, molécules séparées puis superposées : chaque atome dessiné reste dans la vue, hors des
  // réserves du haut (question, consigne, conclusion) et du bas (barre d'échelle, message sur un téléphone).
  // Dans la formule topologique dessinée à plat, les H ne sont pas écrits : ils ne comptent pas.
  const etapesI = sc.etapes.length;
  for (const [l, h] of [[390, 580], [1280, 615], [1920, 935], [1024, 520]]) {
    const pire = [];
    for (let i = 0; i < etapesI; i++) {
      for (const sup of [false, true]) {
        sc.allerEtape(i);
        if (sup) sc.basculer('superposer');
        for (let k = 0; k < 50; k++) sc.avancer(0.05);
        cadrer(l + 1, h);
        cadrer(l, h);
        const p = sc.paireCourante;
        if (!p) continue;
        const dessines = (m) => m.pos.filter((_, a) => !(p.style === 'topologique' && sc.etat.plan > 0.5 && m.atomes[a].el === 'H'));
        const pts = (sc.etat.sup > 0 ? dessines(p.A) : [...dessines(p.A), ...dessines(p.B)]).map((q) => sc.camera.projeter(q.map((v) => v * 1e-12)));
        const haut = Math.min(...pts.map((q) => q.y)), basP = Math.max(...pts.map((q) => q.y));
        const gauche = Math.min(...pts.map((q) => q.x)), droite = Math.max(...pts.map((q) => q.x));
        const reserveHaut = l < 600 ? (sc.fige ? 150 : 0) : (sc.fige ? 150 : 75);
        const reserveBas = l < 600 ? (sc.revele ? 220 : 95) : 40;
        if (!(gauche > 0 && droite < l - 50 && haut > reserveHaut && basP < h - reserveBas)) pire.push(`${sc.etape.id}${sup ? ' superposées' : ''} : x ${gauche.toFixed(0)}–${droite.toFixed(0)}, y ${haut.toFixed(0)}–${basP.toFixed(0)}`);
      }
    }
    verifier(`vue ${l} × ${h} : molécules dans la vue, hors des réserves, à toutes les étapes`, pire.length === 0, pire.join(' ; '));
  }
  sc.allerEtape(1);
  for (let k = 0; k < 40; k++) sc.avancer(0.05);
  cadrer(390, 580);
  const largeurTel = sc.etat.largeur;
  sc.basculer('superposer');
  for (let k = 0; k < 50; k++) sc.avancer(0.05);
  cadrer(390, 580);
  verifier('téléphone : la vue grandit quand on superpose', sc.etat.largeur < largeurTel * 0.9, `${(sc.etat.largeur * 1e12).toFixed(0)} pm contre ${(largeurTel * 1e12).toFixed(0)} pm`);
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const Rz = [0, -1, 0, 1, 0, 0, 0, 0, 1];
  const mi = interpolerRotation(I, Rz, 0.5);
  verifier('interpolation des rotations : extrémités exactes, rotation propre à mi-chemin (45°)', interpolerRotation(I, Rz, 0).every((x, k) => Math.abs(x - I[k]) < 1e-9) && interpolerRotation(I, Rz, 1).every((x, k) => Math.abs(x - Rz[k]) < 1e-9) && Math.abs(det3(mi) - 1) < 1e-9 && Math.abs(mi[0] - Math.SQRT1_2) < 1e-9);
}

console.log('Scène du métal');
{
  const dm = JSON.parse(readFileSync(join(RACINE, 'scenes/metal/donnees.json'), 'utf8'));
  const a = dm.cuivre.arete_pm;
  const { b, d: dc } = parametresCuivre(a);
  verifier('cuivre : voisins à 255,6 pm, couches à 208,7 pm', proche(b, 255.6, 0.1) && proche(dc, 208.7, 0.1), `${b.toFixed(2)} / ${dc.toFixed(2)}`);
  const bloc = blocCuivre(a, 2600, 2200, 5);
  const v = voisinsA(bloc, b, 1);
  const zMin = Math.min(...bloc.map((x) => x.pos[2]));
  const interieurs = bloc.map((x, i) => i).filter((i) => {
    const p = bloc[i].pos;
    return Math.abs(p[0]) < 1300 - 2 * b && Math.abs(p[1]) < 1100 - 2 * b && p[2] < -1 && p[2] > zMin + 1;
  });
  verifier('empilement compact : chaque atome intérieur a 12 voisins', interieurs.length > 20 && interieurs.every((i) => v[i].length === 12), `${interieurs.length} intérieurs`);
  // Pas d'autre atome plus près que la distance entre voisins.
  let plusPres = Infinity;
  for (let i = 0; i < bloc.length; i++) for (let j = i + 1; j < bloc.length; j++) {
    const p = bloc[i].pos, q = bloc[j].pos;
    plusPres = Math.min(plusPres, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
  }
  verifier('aucun atome plus près que 255,6 pm', plusPres > b - 0.5, plusPres.toFixed(1));

  // Glissement du cuivre : la moitié du haut décalée d'un cran retombe sur des places du réseau.
  const tr = trancheCuivre(a, 1300, 460, 6);
  const cle = (p) => p.map((x) => Math.round(x * 10)).join(',');
  const grand = trancheCuivre(a, 4000, 460, 6);
  const places = new Set(grand.map((x) => cle(x.pos)));
  const hauts = tr.filter((x) => x.haut);
  verifier('cuivre : après un cran, chaque atome du haut est sur une place du réseau', hauts.every((x) => places.has(cle([x.pos[0] + b, x.pos[1], x.pos[2]]))));
  // La première couche du haut garde 3 voisins dans la couche du dessous, à 255,6 pm (même place qu'avant).
  const k3 = Math.min(...hauts.map((x) => x.couche));
  const dessous = grand.filter((x) => x.couche === k3 - 1);
  const voisinsDessous = (p) => dessous.filter((q) => proche(Math.hypot(p[0] - q.pos[0], p[1] - q.pos[1], p[2] - q.pos[2]), b, 0.5)).length;
  const milieu = hauts.filter((x) => x.couche === k3 && Math.abs(x.pos[0]) < 300 && x.pos[1] > 150 && x.pos[1] < 320);
  verifier('cuivre : avant et après le glissement, 3 voisins dans la couche du dessous', milieu.length > 0 && milieu.every((x) => voisinsDessous(x.pos) === 3 && voisinsDessous([x.pos[0] + b, x.pos[1], x.pos[2]]) === 3), `${milieu.length} atomes testés`);

  // Glissement du sel : avant, chaque ion du plan du haut est au-dessus d'un ion de charge opposée ; après un cran,
  // au-dessus d'un ion de même charge.
  const sel = trancheSel(dm.sel.arete_pm, ...dm.sel.ions);
  const kt = dm.sel.ions[2] / 2;
  const espece = new Map(sel.map((x) => [`${x.i},${x.j},${x.k}`, x.espece]));
  const plan = sel.filter((x) => x.k === kt);
  const avant = plan.every((x) => espece.get(`${x.i},${x.j},${kt - 1}`) !== x.espece);
  const apres = plan.filter((x) => x.i + 1 < dm.sel.ions[0]).every((x) => espece.get(`${x.i + 1},${x.j},${kt - 1}`) === x.espece);
  verifier('sel : charges opposées face à face avant, mêmes charges après un cran', avant && apres);

  // Nuage : reste dans sa boîte (rebond en z), une tache par atome, dérive comprise.
  const nu = creerNuage(300, [-1000, -800, -900], [1000, 800, 100], 3, [70, 190], { rebond: [false, false, true] });
  let dehors = 0;
  for (const t of [0, 1.3, 7.7, 55, 600]) {
    const P = positionsNuage(nu, t, [t * 260, 0, 0]);
    for (let k = 0; k < 300; k++) {
      const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
      if (x < -1000 - 1e-6 || x > 1000 + 1e-6 || y < -800 - 1e-6 || y > 800 + 1e-6 || z < -900 - 1e-6 || z > 100 + 1e-6) dehors++;
    }
  }
  verifier('nuage : les taches restent dans leur boîte, courant compris', dehors === 0, `${dehors} hors de la boîte`);

  // Grains et marches : le point visé est loin d'un joint de grain et d'une marche.
  const grains = calculerGrains();
  const centre = grains.find((g) => g.centre);
  const dSeg = (p, q) => { // distance de l'origine au segment [p, q]
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const t = Math.max(0, Math.min(1, -(p[0] * dx + p[1] * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p[0] + t * dx, p[1] + t * dy);
  };
  const dJoint = Math.min(...centre.poly.map((p, i) => dSeg(p, centre.poly[(i + 1) % centre.poly.length])));
  verifier('grains : le point visé est à plus de 14 µm d\'un joint', dJoint > 14e-6, `${(dJoint * 1e6).toFixed(1)} µm`);
  const marches = calculerMarches();
  verifier('terrasses : le point visé est à plus de 18 nm d\'une marche (demi-diagonale de l\'écran quand les atomes apparaissent)', Math.min(...marches.map((m) => Math.abs(m.s) - m.amp)) > 18e-9);

  // Scène : toutes les étapes, messages, chorégraphie, cadrage.
  const sm = new SceneMetal(dm, null, null, null);
  verifier('scène : une tache du nuage par atome du bloc', sm.nuageBloc.taches.length === sm.bloc.length);
  const erreurs = [];
  for (let i = 0; i < sm.etapes.length; i++) {
    sm.allerEtape(i);
    try { for (let k = 0; k < 40; k++) { sm.avancer(0.05); sm.dessiner({ l: 1280, h: 615, dpr: 1 }); } } catch (e) { erreurs.push(`${sm.etape.id} : ${e.message}`); }
  }
  verifier('scène : toutes les étapes avancent et se dessinent sans erreur', erreurs.length === 0, erreurs.join(' ; '));
  sm.allerEtape(1);
  const sansMessage = [];
  for (let lw = -1; lw >= -8.9; lw -= 0.05) { sm.etat.largeur = 10 ** lw; if (!sm.message() || !sm.instrument()) sansMessage.push(lw.toFixed(2)); }
  verifier('zoom : un message et un instrument à chaque échelle', sansMessage.length === 0, sansMessage.join(' '));
  sm.allerEtape(0);
  sm.allerEtape(1);
  sm.basculerLecture();
  let n = 0;
  while (sm.etat.lecture && n < 2000) { sm.avancer(0.05); n++; }
  verifier('zoom : la lecture va du fil aux atomes en 25 à 40 s', n * 0.05 > 25 && n * 0.05 < 40 && proche(sm.etat.largeur, dm.etapes[1].fin_lecture_m, 1e-12), `${(n * 0.05).toFixed(1)} s`);
  sm.allerEtape(4);
  verifier('glissement : la lecture démarre seule', sm.etat.lecture);
  n = 0;
  while (sm.etat.lecture && n < 1000) { sm.avancer(0.05); n++; }
  verifier('glissement : la chorégraphie s\'arrête à la fin', sm.etat.tc === dm.glissement.fin && !sm.etat.lecture);
  verifier('glissement : le cuivre a glissé d\'un cran, le haut du sel s\'est soulevé', proche(sm.glisseCu, b, 1e-6)
    && sm.trSel.every((x, k) => !x.haut || sm.posTrSel[k * 3 + 2] > x.pos[2] + 100));
  sm.allerEtape(2);
  verifier('temps 1 : étiquettes et tailles réelles éteintes', !sm.etat.inter.etiquettes && !sm.etat.inter.tailles);
  sm.basculer('courant');
  verifier('courant : allume aussi les électrons', sm.etat.inter.courant && sm.etat.inter.electrons);
  sm.basculer('electrons');
  verifier('électrons éteints : plus de courant', !sm.etat.inter.courant && !sm.etat.inter.electrons);
  sm.basculer('electrons');
  sm.allerEtape(3);
  verifier('temps 2 : étiquettes et tailles réelles allumées au départ', sm.etat.inter.etiquettes && sm.etat.inter.tailles);
  // Cadrage du temps 2 : tous les ions et atomes dans la vue, hors des réserves, à toutes les étapes du temps 2.
  for (const [l, h] of [[1280, 615], [1920, 935], [1024, 520], [390, 560]]) {
    const pire = [];
    for (const i of [3, 4, 5]) {
      sm.allerEtape(i);
      sm.dessiner({ l, h, dpr: 1 });
      const e = sm.etape;
      const tel = l <= 640 ? 1 : 0;
      const haut = Math.min(e.reserve_haut_px[tel], 0.6 * h), bas = e.reserve_bas_px[tel];
      const r = 181 * 1e-12 * sm.camera.pxParMetre;
      for (const tc of [0, dm.glissement.fin]) {
        sm.etat.tc = tc;
        sm.appliquerGlissement();
        const pts = [];
        for (const A of [sm.posTrCu, sm.posTrSel]) for (let k = 0; k < A.length; k += 3) pts.push(sm.camera.projeter([A[k] * 1e-12, A[k + 1] * 1e-12, A[k + 2] * 1e-12]));
        const x0 = Math.min(...pts.map((p) => p.x)) - r, x1 = Math.max(...pts.map((p) => p.x)) + r;
        const y0 = Math.min(...pts.map((p) => p.y)) - r, y1 = Math.max(...pts.map((p) => p.y)) + r;
        if (!(x0 > 0 && x1 < l - (tel ? 100 : 140) && y0 > haut - 2 && y1 < h - bas - 40)) pire.push(`${e.id} (tc ${tc}) : x ${x0.toFixed(0)}–${x1.toFixed(0)}, y ${y0.toFixed(0)}–${y1.toFixed(0)}`);
      }
    }
    verifier(`métal, vue ${l} × ${h} : les deux cristaux dans la vue, hors des réserves`, pire.length === 0, pire.join(' ; '));
  }
}

console.log('Scène « Du transfert d\'électrons au réseau »');
{
  const di = JSON.parse(readFileSync(join(RACINE, 'scenes/ionique/donnees.json'), 'utf8'));
  const esp = di.especes;
  const si = new SceneIonique(di, null, null, null);
  // Transferts : charge conservée, tailles qui changent dans le bon sens, ions au contact à la fin.
  for (const [nom, t] of Object.entries(di.transferts)) {
    const charge = t.atomes.reduce((x, a) => x + esp[a.ion].charge, 0);
    const cedes = t.electrons.length;
    const parDonneur = t.atomes.map((a, q) => t.electrons.filter((e) => e.de[0] === q).length);
    const parAccepteur = t.atomes.map((a, q) => t.electrons.filter((e) => e.vers[0] === q).length);
    const chargesOk = t.atomes.every((a, q) => esp[a.ion].charge === parDonneur[q] - parAccepteur[q]);
    verifier(`${nom} : charge totale nulle, chaque ion a la charge des électrons cédés ou captés`, charge === 0 && chargesOk && cedes === parAccepteur.reduce((x, y) => x + y, 0));
    const tailles = t.atomes.every((a) => (esp[a.ion].charge > 0 ? esp[a.ion].rayon_pm < esp[a.espece].rayon_pm : esp[a.ion].rayon_pm > esp[a.espece].rayon_pm));
    verifier(`${nom} : le cation est plus petit que l'atome, l'anion plus gros`, tailles);
    // Notation de Lewis : électrons de valence (point 1, trait 2) avant ; octet de l'anion et cation sans électron après.
    const compte = (m) => Object.values(m).reduce((x, v) => x + (v === 'point' ? 1 : 2), 0);
    const valence = { Na: 1, Cl: 7, Ca: 2 };
    verifier(`${nom} : électrons de valence corrects en notation de Lewis (Na 1, Cl 7, Ca 2)`, t.atomes.every((a) => compte(a.lewis) === valence[a.espece]));
    const g = si.groupes[nom];
    si.appliquerTransfert(g, t.fin);
    const apres = si.marques(g);
    verifier(`${nom} : après le transfert, l'anion a 8 électrons, le cation aucun`, t.atomes.every((a, q) => compte(apres[q]) === (esp[a.ion].charge < 0 ? 8 : 0)));
    const contacts = [];
    for (let q = 0; q + 1 < t.atomes.length; q++) contacts.push(Math.abs(g.pos[(q + 1) * 3] - g.pos[q * 3]) - g.rayons[q] - g.rayons[q + 1]);
    verifier(`${nom} : à la fin, les ions voisins se touchent (± 1 pm)`, contacts.every((x) => Math.abs(x) < 1), contacts.map((x) => x.toFixed(1)).join(' '));
    si.appliquerTransfert(g, 0);
    const avant = [];
    for (let q = 0; q + 1 < t.atomes.length; q++) avant.push(Math.abs(g.pos[(q + 1) * 3] - g.pos[q * 3]) - g.rayons[q] - g.rayons[q + 1]);
    verifier(`${nom} : au départ, les atomes sont séparés (plus de 250 pm entre leurs bords)`, avant.every((x) => x > 250), avant.map((x) => x.toFixed(0)).join(' '));
  }
  // Cristal : 1728 ions, autant de Na⁺ que de Cl⁻ ; chaque ion intérieur a 6 voisins de charge opposée à 282 pm ;
  // la paire du départ est au centre, et le partenaire du Na⁺ n'est qu'un de ses 6 voisins.
  const n = di.cristal.ions_par_arete;
  const na = si.cristal.filter((x) => x.espece === 'Na+').length;
  verifier('cristal : 12 × 12 × 12 ions, autant de Na⁺ que de Cl⁻', si.cristal.length === n ** 3 && na * 2 === n ** 3);
  const interieurs = si.cristal.map((x, q) => q).filter((q) => { const x = si.cristal[q]; return [x.i, x.j, x.k].every((v) => v > 0 && v < n - 1); });
  const okVoisins = interieurs.every((q) => si.voisins[q].length === 6 && si.voisins[q].every((v) => si.cristal[v].espece !== si.cristal[q].espece
    && proche(Math.hypot(...si.cristal[v].pos.map((c, k) => c - si.cristal[q].pos[k])), 282, 0.01)));
  verifier('cristal : chaque ion intérieur a 6 voisins de charge opposée, à 282 pm', okVoisins);
  const [qa, qb] = si.paire;
  verifier('cristal : la paire du départ (Na⁺, Cl⁻) est au centre, aux positions de la fin du transfert', si.cristal[qa].espece === 'Na+' && si.cristal[qb].espece === 'Cl-'
    && proche(si.cristal[qa].pos[0], -141, 0.5) && proche(si.cristal[qb].pos[0], 141, 0.5) && si.voisins[qa].includes(qb) && si.voisins[qa].length === 6);
  verifier('cristal : tous les ions sont arrivés avant la fin de la construction', si.vols.every((v) => v.debut + di.cristal.vol_s <= si.finCristal - 2));
  // Déroulé complet, messages, compteurs.
  const ecranI = { l: 1280, h: 615, dpr: 1 };
  const erreursI = [];
  for (let i = 0; i < si.etapes.length; i++) {
    si.allerEtape(i);
    try { for (let k = 0; k < 40; k++) { si.avancer(0.05); si.dessiner(ecranI); } } catch (e) { erreursI.push(`${si.etape.id} : ${e.message}`); }
  }
  verifier('ionique : toutes les étapes avancent et se dessinent sans erreur', erreursI.length === 0, erreursI.join(' ; '));
  si.allerEtape(1);
  verifier('ionique : le transfert démarre seul', si.etat.lecture);
  let k = 0;
  while (si.etat.lecture && k < 1000) { si.avancer(0.05); k++; }
  const l1 = si.lignesCompteurs((c) => c).lignes;
  verifier('NaCl : à la fin, 1 électron cédé, 1 capté', l1[0].valeur === 1 && l1[1].valeur === 1);
  si.allerEtape(2);
  k = 0;
  while (si.etat.lecture && k < 1000) { si.avancer(0.05); k++; }
  const l2 = si.lignesCompteurs((c) => c).lignes;
  verifier('CaCl₂ : à la fin, 2 électrons cédés, 2 captés', l2[0].valeur === 2 && l2[1].valeur === 2);
  si.allerEtape(4);
  k = 0;
  while (si.etat.lecture && k < 2000) { si.avancer(0.05); si.dessiner(ecranI); k++; }
  const l3 = si.lignesCompteurs((c) => c).lignes;
  verifier('construction : à la fin, 864 Na⁺, 864 Cl⁻, charge totale nulle', l3[0].valeur === 864 && l3[1].valeur === 864 && l3[2] && l3[2].valeur === 0, JSON.stringify(l3));
  const W = si.etat.largeur;
  verifier('construction : la vue finit resserrée sur la paire (moins de 5 nm)', W < 5e-9, `${(W * 1e9).toFixed(2)} nm`);
  si.allerEtape(5);
  verifier('voisins : « Voisins » allumé, Na⁺ du départ choisi, message des 6 Cl⁻', si.etat.inter.voisins && si.selection === qa && si.message().cle === 'message-voisins-na');
  const cible = si.voisins[qa][2];
  const pc = si.camera.projeter(si.cristal[cible].pos.map((v) => v * 1e-12));
  const choisi = si.cliquer(pc.x, pc.y);
  verifier('voisins : toucher un ion le choisit (ou un ion devant lui)', choisi && si.cristal[si.selection].espece !== undefined);
  // Cadrage : au temps 1, atomes et ions dans la vue, hors des réserves, notation de Lewis comprise.
  for (const [l, h] of [[1280, 615], [1920, 935], [1024, 520], [390, 560]]) {
    const pire = [];
    for (const i of [0, 1, 2]) {
      si.allerEtape(i);
      si.dessiner({ l, h, dpr: 1 });
      const e = si.etape;
      const t = l <= 640 ? 1 : 0;
      const haut = Math.min(e.reserve_haut_px[t], 0.6 * h), bas = e.reserve_bas_px[t];
      const g = si.groupe;
      for (const tc of [0, g.t.fin]) {
        si.appliquerTransfert(g, tc);
        const kpx = si.camera.pxParMetre * 1e-12;
        const bords = g.t.atomes.map((a, q) => { const p = si.camera.projeter([g.pos[q * 3] * 1e-12, 0, 0]); const r = g.rayons[q] * kpx + 20; return [p.x - r, p.x + r, p.y - r, p.y + r]; });
        const x0 = Math.min(...bords.map((b) => b[0])), x1 = Math.max(...bords.map((b) => b[1]));
        const y0 = Math.min(...bords.map((b) => b[2])), y1 = Math.max(...bords.map((b) => b[3]));
        if (!(x0 > 0 && x1 < l - (t ? 100 : 140) && y0 > haut && y1 < h - bas)) pire.push(`${e.id} (tc ${tc}) : x ${x0.toFixed(0)}–${x1.toFixed(0)}, y ${y0.toFixed(0)}–${y1.toFixed(0)}`);
      }
    }
    verifier(`ionique, vue ${l} × ${h} : atomes et notation de Lewis dans la vue, hors des réserves`, pire.length === 0, pire.join(' ; '));
  }
}

console.log('Interrupteur « Agitation thermique » (26.12.2026)');
{
  const donneesT = {};
  const CLASSES_T = { nacl: SceneNaCl, hydrate: SceneHydrate, composition: SceneMolecules, isomeres: SceneIsomeres, metal: SceneMetal, ionique: SceneIonique, flocon: SceneFlocon };
  for (const [id, Classe] of Object.entries(CLASSES_T)) {
    const donnees = JSON.parse(readFileSync(join(RACINE, `scenes/${id}/donnees.json`), 'utf8'));
    // Champs calculés hors ligne : chargés comme le fait la construction du site.
    for (const champ of ['structures', 'superpositions', 'glace']) {
      if (typeof donnees[champ] === 'string') donnees[champ] = JSON.parse(readFileSync(join(RACINE, `scenes/${id}`, donnees[champ]), 'utf8'));
    }
    if (donnees.molecules) {
      donnees.bibliotheque = {};
      for (const m of donnees.molecules) donnees.bibliotheque[m] = JSON.parse(readFileSync(join(RACINE, `molecules/${m}.json`), 'utf8'));
    }
    donneesT[id] = donnees;
    const sc = new Classe(donnees, null, null, null);
    verifier(`${id} : « agitation » dans la liste des interrupteurs`, donnees.interrupteurs.includes('agitation'));
    verifier(`${id} : agitation allumée par défaut`, sc.etat.inter.agitation === true && sc.agitation === 1);
    sc.allerEtape(0);
    verifier(`${id} : interrupteur caché à la question 1`, sc.interrupteurVisible('agitation') === false);
    const iEx = sc.etapes.findIndex((e) => e.type === 'exploration');
    sc.allerEtape(iEx);
    verifier(`${id} : interrupteur visible à l'étape « ${sc.etape.id} »`, sc.interrupteurVisible('agitation') === true);
    sc.basculer('agitation');
    verifier(`${id} : un clic coupe l'agitation (amplitude multipliée par 0)`, sc.etat.inter.agitation === false && sc.agitation === 0);
    sc.basculer('agitation');
    verifier(`${id} : un second clic la rallume`, sc.etat.inter.agitation === true && sc.agitation === 1);
  }
  // NaCl : la caméra qui suit l'ion zoomé ne doit plus trembler quand l'agitation est coupée.
  const sa = new SceneNaCl(d, null, null);
  const c = (t) => { sa.etat.temps = t; return sa.centreIonSelectionne(); };
  const ecart = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
  const avec = ecart(c(1), c(1.7));
  sa.basculer('agitation');
  const sans = ecart(c(1), c(1.7));
  verifier('NaCl : ion suivi immobile sans agitation (il tremblait avec)', avec > 1e-13 && sans === 0, `${avec} / ${sans}`);
  // Hydrate : pendant le chauffage, l'agitation reste affichée (c'est le phénomène montré), interrupteur caché.
  const sh = new SceneHydrate(donneesT.hydrate, null, null);
  sh.allerEtape(sh.etapes.findIndex((e) => e.id === 'motif'));
  sh.basculer('agitation');
  const coupeeMotif = sh.agitation === 0;
  sh.allerEtape(sh.etapes.findIndex((e) => e.id === 'palier-1'));
  const chauffe = sh.agitation === 1 && sh.interrupteurVisible('agitation') === false;
  sh.allerEtape(sh.etapes.findIndex((e) => e.id === 'reorganisation'));
  verifier('hydrate : agitation coupée au motif, forcée pendant les paliers de chauffage, de nouveau coupée ensuite',
    coupeeMotif && chauffe && sh.agitation === 0 && sh.interrupteurVisible('agitation') === true);
  // NaCl : pendant le zoom, le message « qui vibrent sans cesse » change quand l'agitation est coupée.
  const sz = new SceneNaCl(d, null, null);
  sz.allerEtape(sz.etapes.findIndex((e) => e.type === 'zoom'));
  const mi = d.temps1.messages.find((x) => x.texte === 'message-ions');
  sz.etat.largeur = (mi.de_m + mi.a_m) / 2;
  const avecMsg = sz.message();
  sz.basculer('agitation');
  verifier('NaCl : message du zoom sans « vibrent sans cesse » quand l\'agitation est coupée', avecMsg === 'message-ions' && sz.message() === 'message-ions-sans-agitation', `${avecMsg} / ${sz.message()}`);
  // Flocon : interrupteur visible au temps 2 (comparaison des cubes), caché pendant la première partie du zoom.
  const sf2 = new SceneFlocon(donneesT.flocon, null, null);
  sf2.allerEtape(sf2.etapes.findIndex((e) => e.id === 'zoom'));
  const caché = sf2.interrupteurVisible('agitation') === false;
  sf2.etat.largeur = 5e-9;
  const visibleFin = sf2.interrupteurVisible('agitation') === true;
  sf2.allerEtape(sf2.etapes.findIndex((e) => e.id === 'comparaison'));
  verifier('flocon : « Agitation » cachée au début du zoom, visible en fin de zoom et pendant la comparaison', caché && visibleFin && sf2.interrupteurVisible('agitation') === true);
}

console.log('Liens dans les textes');
{
  const h = markdownVersHtml('Voir [la licence](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr) et [ceci](javascript:alert(1)).');
  verifier('lien https rendu, ouvert dans un nouvel onglet', h.includes('<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr" target="_blank" rel="noopener">la licence</a>'), h);
  verifier('lien autre que http(s) laissé en texte', !h.includes('javascript:alert(1)"') && !/<a [^>]*javascript/.test(h), h);
}

console.log('Textes');
let refuse = false;
try { lireTextes('## bon-titre\nTexte\n## titre abîmé\nTexte', 'essai.md'); } catch { refuse = true; }
verifier('un titre « ## » abîmé est refusé', refuse);
let refuseOrphelin = false;
try { lireTextes('Texte sans titre\n## a\nb', 'essai.md'); } catch { refuseOrphelin = true; }
verifier('un texte sans titre est refusé', refuseOrphelin);
const t = lireTextes('## a\nUn **mot** fort.\n\n## b\n- un\n- deux', 'essai.md');
verifier('gras et listes rendus', t.a.html === 'Un <strong>mot</strong> fort.' && t.b.html === '<ul><li>un</li><li>deux</li></ul>', JSON.stringify(t));

console.log(`\n${total - echecs}/${total} contrôles réussis.`);
if (echecs) { console.error(`${echecs} contrôle(s) en échec.`); process.exit(1); }
