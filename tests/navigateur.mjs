// Contrôles dans un vrai navigateur (Chrome sans écran) : critères d'acceptation de la fiche NaCl, temps 1.
// Usage : node outils/construire.mjs && node tests/navigateur.mjs

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { servir, lancer, RACINE } from './outils-navigateur.mjs';

let echecs = 0, total = 0;
function verifier(nom, condition, detail = '') {
  total++;
  if (condition) console.log(`  ok   ${nom}`);
  else { echecs++; console.log(`  ÉCHEC ${nom}${detail ? ' — ' + detail : ''}`); }
}

const { serveur, url } = await servir();
const origine = new URL(url).origin;
const navigateur = await lancer();
const externes = [];
const erreurs = [];

async function nouvellePage(options = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 760 }, ...options });
  const page = await ctx.newPage();
  page.on('request', (r) => { if (!r.url().startsWith(origine) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) externes.push(r.url()); });
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) erreurs.push(m.text()); });
  return page;
}
const attendre = (page) => page.waitForFunction(() => window.__monde && window.__monde.pret, null, { timeout: 15000 });

try {
  console.log('Accueil et publication');
  let page = await nouvellePage();
  await page.goto(url);
  await attendre(page);
  // Publication : d'après le catalogue, chaque scène validée est listée et s'ouvre sans ?brouillon (sans bandeau
  // ni panneau « à contrôler ») ; chaque scène en brouillon affiche « scène non publiée ».
  const catalogue = JSON.parse(readFileSync(join(RACINE, 'scenes/catalogue.json'), 'utf8')).scenes;
  const validees = catalogue.filter((x) => x.statut === 'validee').map((x) => x.id);
  const cartesPubliques = await page.locator('.carte-scene').evaluateAll((l) => l.map((a) => a.getAttribute('href').replace(/^.*#/, '')));
  verifier(`accueil public : les ${validees.length} scènes validées sont listées, et elles seules`, cartesPubliques.length === validees.length && validees.every((id) => cartesPubliques.includes(id)), JSON.stringify(cartesPubliques));
  const piedLiens = await page.locator('footer.pied a').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
  verifier('accueil public : pied de page avec les liens des licences (MIT, CC BY-NC-SA 4.0)', piedLiens.some((h) => /LICENSE$/.test(h)) && piedLiens.some((h) => /by-nc-sa\/4\.0/.test(h)), JSON.stringify(piedLiens));
  for (const x of catalogue) {
    await page.goto(url + '#' + x.id);
    await page.reload();
    await page.waitForFunction(() => window.__monde && window.__monde.pret);
    const vu = await page.evaluate(() => ({ id: window.__monde.sceneId, np: document.querySelectorAll('.non-publiee').length,
      bandeau: document.querySelectorAll('.bandeau-brouillon').length, controle: document.querySelectorAll('.bouton-lien.controle').length }));
    if (x.statut === 'validee') verifier(`scène validée « ${x.id} » affichée sans ?brouillon, sans bandeau ni panneau « à contrôler »`, vu.id === x.id && vu.np === 0 && vu.bandeau === 0 && vu.controle === 0, JSON.stringify(vu));
    else verifier(`scène « ${x.id} » (brouillon) inaccessible sans ?brouillon`, vu.np === 1, JSON.stringify(vu));
  }
  verifier('page publique : ancien look (pas de classe look-2027, pas de descente)',
    !(await page.evaluate(() => document.documentElement.classList.contains('look-2027'))) && (await page.locator('.descente').count()) === 0);
  verifier('description de la page neutre', (await page.locator('meta[name="description"]').getAttribute('content')) === 'Monde microscopique : voir la chimie à l\'échelle des particules.');
  await page.goto(url + '?brouillon#hydrate');
  await page.reload();
  await attendre(page);
  verifier('mode brouillon : pas de bandeau « brouillon » sur la scène validée', (await page.locator('.bandeau-brouillon').count()) === 0);
  await page.goto(url + '?brouillon');
  await page.reload();
  await attendre(page);
  verifier(`mode brouillon : les ${catalogue.length} scènes sont listées`, (await page.locator('.carte-scene').count()) === catalogue.length);
  // Essai du nouveau look (24.12.2026) : seulement en mode brouillon.
  await page.waitForTimeout(600);
  const look = await page.evaluate(async () => {
    await document.fonts.ready;
    const imgs = [...document.querySelectorAll('.descente img, .vignette')];
    return {
      classe: document.documentElement.classList.contains('look-2027'),
      descente: document.querySelectorAll('.descente img').length,
      vignettes: document.querySelectorAll('.vignette').length,
      chargees: imgs.every((i) => i.complete && i.naturalWidth > 0) || imgs.filter((i) => i.loading !== 'lazy').every((i) => i.naturalWidth > 0),
      police: document.fonts.check('17px "Atkinson Hyperlegible Next"'),
      axes: document.querySelectorAll('.axe-echelles').length,
    };
  });
  verifier('nouveau look (brouillon) : police, descente en 6 images, une vignette et un axe des échelles par scène',
    look.classe && look.descente === 6 && look.vignettes === catalogue.length && look.axes === catalogue.length && look.chargees && look.police, JSON.stringify(look));

  console.log('Scène NaCl, temps 1 (WebGL)');
  await page.goto(url + '?brouillon#nacl');
  await page.reload();
  await attendre(page);
  const etat = () => page.evaluate(() => ({ ...window.__monde.scene.etat, etape: window.__monde.scene.etape.id, type: window.__monde.scene.etape.type }));
  verifier('rendu WebGL actif', await page.evaluate(() => !window.__monde.rendu.mode2d));
  const naclBrouillon = catalogue.find((x) => x.id === 'nacl').statut !== 'validee';
  verifier(naclBrouillon ? 'bandeau brouillon affiché' : 'scène validée : pas de bandeau brouillon', (await page.locator('.bandeau-brouillon').count()) === (naclBrouillon ? 1 : 0));
  verifier('la scène commence par la question 1', (await etat()).etape === 'question-1');
  const textesInter = await page.locator('.inter').allInnerTexts();
  verifier('NaCl : aucun interrupteur des molécules (H, formule brute, compact, formule plane)', !textesInter.some((t) => /Afficher les H|Formule brute|Compact|Formule plane/.test(t)), textesInter.join(' | '));

  // Critère 5 : rien ne bouge pendant une question.
  const vue = page.locator('.vue');
  await page.waitForTimeout(600); // fin des transitions d'interface au chargement
  const a = await vue.screenshot();
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, -600);
  await page.waitForTimeout(600);
  const b2 = await vue.screenshot();
  verifier('question : image strictement identique après 0,6 s et un coup de molette', a.equals(b2));
  verifier('question : la molette ne change pas l\'échelle', (await etat()).largeur === 1.2e-3);

  // Navigation
  await page.keyboard.press('ArrowRight');
  verifier('flèche droite : étape de zoom', (await etat()).etape === 'zoom');
  verifier('adresse mise à jour (#nacl/zoom)', page.url().endsWith('#nacl/zoom'));
  verifier('le zoom part de 10 cm', (await etat()).largeur === 0.1);

  // Critère 1 : règle juste à chaque instant + barre d'échelle cohérente.
  let regleOk = true, barreOk = true, detail = '';
  for (const W of [0.1, 0.02, 3e-3, 4e-4, 5e-5, 6e-6, 7e-7, 8e-8, 9e-9, 3e-9, 1e-9, 4e-10]) {
    await page.evaluate((W) => window.__monde.scene.definirLargeur(W), W);
    // Attendre deux images dessinées : la caméra, la règle et la barre sont mises à jour dans la même image.
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const r = await page.evaluate(() => {
      const s = window.__monde.scene;
      const barre = document.querySelector('.barre-trait').getBoundingClientRect().width;
      const texte = document.querySelector('.barre-texte').textContent;
      const vue = document.querySelector('.vue').getBoundingClientRect().width;
      return { W: s.camera.largeur, barre, texte, vue, valeur: document.querySelector('.regle-valeur').textContent };
    });
    const [nv, uv] = r.valeur.split(' ');
    const fv = { cm: 1e-2, mm: 1e-3, 'µm': 1e-6, nm: 1e-9, pm: 1e-12 }[uv];
    if (Math.abs(parseFloat(nv.replace(',', '.')) * fv - r.W) / r.W > 0.05) { regleOk = false; detail = JSON.stringify(r); }
    const [n, u] = r.texte.split(' ');
    const f = { cm: 1e-2, mm: 1e-3, 'µm': 1e-6, nm: 1e-9, pm: 1e-12 }[u];
    const longueur = parseFloat(n.replace(',', '.')) * f;
    if (Math.abs(r.barre / r.vue - longueur / r.W) > 0.004) { barreOk = false; detail = JSON.stringify(r); }
    if (Math.abs(r.W - W) / W > 1e-9) { regleOk = false; detail = JSON.stringify(r); }
  }
  verifier('règle : la largeur affichée est celle de la caméra', regleOk, detail);
  verifier('barre d\'échelle : longueur à l\'écran = longueur annoncée (±0,4 %)', barreOk, detail);

  // Critère 2 : tailles à l'échelle entre elles.
  const tailles = await page.evaluate(() => {
    const s = window.__monde.scene;
    return s.spheresCristal.slice(0, 2).map((x) => x.rayon);
  });
  verifier('rayons transmis au rendu : 181 et 102 pm', tailles.includes(181) && tailles.includes(102), JSON.stringify(tailles));

  // Lecture automatique
  await page.evaluate(() => window.__monde.scene.definirLargeur(0.1));
  await page.keyboard.press(' ');
  await page.waitForTimeout(1500);
  const enLecture = await etat();
  verifier('lecture : le zoom avance tout seul', enLecture.lecture && enLecture.largeur < 0.08, String(enLecture.largeur));
  await page.keyboard.press(' ');

  // Zoom au clavier et à la molette
  await page.evaluate(() => window.__monde.scene.definirLargeur(1e-6));
  await page.keyboard.press('ArrowUp');
  verifier('flèche haut : on s\'approche', (await etat()).largeur < 1e-6);
  const rotN = await page.evaluate(async () => {
    const s = window.__monde.scene;
    s.etat.lecture = false;
    const avant = () => s.camera.base.avant.slice();
    s.etat.largeur = 1e-6; const a0 = avant(); s.tourner(60, 20); const a1 = avant();
    s.etat.largeur = 3e-9; s.tourner(60, 20); const a2 = avant();
    s.etat.largeur = 1e-6;
    await new Promise((r) => setTimeout(r, 1200));
    const a3 = avant();
    const d = (x, y) => Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]);
    return { loinBloque: d(a0, a1) < 1e-9, presTourne: d(a1, a2) > 0.05, retour: d(a3, a0) < 1e-6 };
  });
  verifier('NaCl, zoom : rotation seulement quand les ions sont seuls, puis retour à la vue de départ', rotN.loinBloque && rotN.presTourne && rotN.retour, JSON.stringify(rotN));
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(100);
  verifier('molette : on s\'éloigne', (await etat()).largeur > 1e-6);

  // Critère 4 : tous les interrupteurs à toutes les étapes, retour en arrière.
  let interOk = true, detailInter = '';
  const nbEtapes = await page.evaluate(() => window.__monde.scene.etapes.length);
  const NOMS = ['etiquettes', 'voisins', 'compteurs', 'tailles', 'agitation', 'maille', 'ion', 'avance', 'equation', 'delta'];
  const TOUCHES = ['e', 'v', 'c', 't', 'g', 'm', 'i', 'a', 'q', 'd'];
  for (let i = 0; i < nbEtapes; i++) {
    await page.locator('.pastille').nth(i).click();
    for (let n = 0; n < NOMS.length; n++) {
      const nom = NOMS[n];
      const avant = (await etat()).inter[nom];
      await page.keyboard.press(TOUCHES[n]);
      await page.waitForTimeout(30);
      const apres = (await etat()).inter[nom];
      const bouton = await page.locator('.inter').nth(n).getAttribute('aria-pressed');
      if (apres === avant || bouton !== String(apres)) { interOk = false; detailInter = `étape ${i + 1}, ${nom}`; }
      await page.keyboard.press(TOUCHES[n]);
    }
  }
  verifier(`les 10 interrupteurs fonctionnent aux ${nbEtapes} étapes (clavier et état des boutons)`, interOk, detailInter);
  await page.locator('.pastille').nth(2).click();
  await page.keyboard.press('c');
  const compteurs = await page.locator('.compteurs').innerText();
  verifier('compteurs : 108 Na⁺, 108 Cl⁻, charge totale 0', /Na⁺ : 108/.test(compteurs) && /Cl⁻ : 108/.test(compteurs) && /Charge totale : 0/.test(compteurs), compteurs);
  await page.keyboard.press('c');
  await page.locator('.pastille').nth(2).click();
  await page.keyboard.press('ArrowLeft');
  verifier('retour en arrière : exploration → zoom', (await etat()).etape === 'zoom');
  await page.keyboard.press('ArrowLeft');
  verifier('retour en arrière : zoom → question', (await etat()).etape === 'question-1');

  // Exploration : rotation à la souris, sélection d'un ion au clic.
  await page.locator('.pastille').nth(2).click();
  const base0 = await page.evaluate(() => window.__monde.scene.camera.base.avant.slice());
  await page.mouse.move(640, 420); await page.mouse.down(); await page.mouse.move(760, 460, { steps: 6 }); await page.mouse.up();
  const base1 = await page.evaluate(() => window.__monde.scene.camera.base.avant.slice());
  verifier('exploration : glisser fait tourner le cristal', Math.abs(base0[0] - base1[0]) + Math.abs(base0[1] - base1[1]) + Math.abs(base0[2] - base1[2]) > 0.05, JSON.stringify({ base0, base1, etape: (await etat()).etape }));
  // Ion le plus en avant parmi ceux projetés près du centre de la vue (loin de la règle et des encarts).
  const ionCentral = () => page.evaluate(() => {
    const s = window.__monde.scene;
    const r = document.querySelector('.vue').getBoundingClientRect();
    let meilleur = null;
    s.cristal.forEach((ion, i) => {
      const p = s.camera.projeter(ion.pos.map((v) => v * 1e-12));
      if (Math.hypot(p.x - r.width / 2, p.y - r.height / 2) < 90 && (!meilleur || p.z < meilleur.z)) meilleur = { i, x: p.x + r.left, y: p.y + r.top, z: p.z };
    });
    return meilleur;
  });
  const cible = await ionCentral();
  await page.mouse.click(cible.x, cible.y);
  const sel = await etat();
  verifier('exploration : un clic sur un ion le sélectionne et allume ses voisins', sel.inter.voisins && sel.selection === cible.i, JSON.stringify({ cible, selection: sel.selection, voisins: sel.inter.voisins }));

  // Zoom dans l'ion
  await page.keyboard.press('i');
  await page.evaluate(() => window.__monde.scene.definirLargeur(3e-14));
  await page.waitForTimeout(900);
  const ionEtat = await page.evaluate(() => ({ W: window.__monde.scene.etat.largeur, regle: [...document.querySelectorAll('.graduation span')].map((x) => x.textContent).at(-1), message: document.querySelector('.message').textContent, opacite: document.querySelector('.couche-atome').style.opacity }));
  verifier('zoom dans l\'ion : on descend sous 300 pm', ionEtat.W === 3e-14, JSON.stringify(ionEtat));
  verifier('zoom dans l\'ion : la règle va jusqu\'à 1 fm', ionEtat.regle === '1 fm', ionEtat.regle);
  verifier('zoom dans l\'ion : message sur le noyau', /noyau/.test(ionEtat.message), ionEtat.message);
  await page.keyboard.press('i');
  verifier('interrupteur coupé : retour à 300 pm', (await etat()).largeur === 3e-10);
  await page.evaluate(() => window.__monde.scene.definirLargeur(2e-9));

  // ---------------------------------------------------------------- temps 2
  console.log('Scène NaCl, temps 2 (dissolution)');
  await page.locator('.pastille').nth(3).click();
  verifier('question 2 affichée (cristal entouré d\'eau)', (await etat()).etape === 'question-2' && await page.locator('.question').isVisible());
  await page.waitForTimeout(600);
  const q2a = await page.locator('.vue').screenshot();
  await page.waitForTimeout(600);
  const q2b = await page.locator('.vue').screenshot();
  verifier('question 2 : rien ne bouge', q2a.equals(q2b));
  verifier('question 2 : de l\'eau est déjà dessinée autour du cristal', await page.evaluate(() => Array.from(window.__monde.scene.etat2.fonduEau).filter((f) => f < 0.5).length > 10));
  await page.keyboard.press('ArrowRight');
  // Mode brouillon : l'étape 1 commence par l'eau à sa vraie densité, film arrêté (essai du 24.12.2026).
  await page.waitForTimeout(500);
  const pro = await page.evaluate(() => { const s = window.__monde.scene; return { prologue: !!s.prologue, tc: s.etat.tc, n: s.eauDense ? s.eauDense.n : 0, nTotal: s.eauDense ? s.eauDense.nTotal : 0, densite: s.eauDense ? s.eauDense.densite_nm3 : 0, visible: !!s.lotDenseO && s.lotDenseO.visible }; });
  const msgPro = await page.locator('.message').innerText();
  verifier('brouillon : l\'étape 1 commence par l\'eau à sa vraie densité, film arrêté', pro.prologue && pro.tc === 0 && pro.visible && pro.nTotal > 1000 && pro.n > 300 && pro.n < pro.nTotal && Math.abs(pro.densite - 33.4) < 1 && /vraie densité/.test(msgPro), JSON.stringify(pro));
  verifier('brouillon : interrupteur « Toute l\'eau » visible', await page.locator('.inter', { hasText: "Toute l'eau" }).isVisible());
  await page.evaluate(() => window.__monde.scene.passerPrologue());
  const t0 = (await etat()).tc;
  await page.waitForTimeout(1200);
  const e1 = await etat();
  verifier('étape 1 : la chorégraphie se joue toute seule', e1.etape === 'grain-dans-eau' && e1.tc > t0 + 0.5, JSON.stringify({ t0, tc: e1.tc }));
  await page.keyboard.press(' ');
  const tPause = (await etat()).tc;
  await page.waitForTimeout(500);
  verifier('pause : la chorégraphie s\'arrête', Math.abs((await etat()).tc - tPause) < 1e-9);
  // « Toute l'eau » (touche W) : l'eau à sa vraie densité, film en pause, puis retour à l'eau dessinée.
  await page.keyboard.press('w');
  await page.waitForTimeout(400);
  const te = await page.evaluate(() => { const s = window.__monde.scene; return { on: s.etat.inter.touteleau, lecture: s.etat.lecture, visible: s.lotDenseO.visible, n: s.eauDense.nTotal }; });
  const msgTe = await page.locator('.message').innerText();
  await page.keyboard.press('w');
  await page.waitForTimeout(200);
  const te2 = await page.evaluate(() => { const s = window.__monde.scene; return { on: s.etat.inter.touteleau, visible: s.lotDenseO.visible }; });
  verifier('« Toute l\'eau » : eau réelle et film en pause, puis retour à l\'eau dessinée', te.on && !te.lecture && te.visible && te.n > 1000 && /Toute l'eau/.test(msgTe) && !te2.on && !te2.visible, JSON.stringify({ te, te2 }));
  // Conservation à chaque étape, lue dans la page (compteurs et contrôle de l'eau).
  let conservation = true, detailCons = '';
  for (let i = 4; i < nbEtapes; i++) {
    await page.locator('.pastille').nth(i).click();
    const r = await page.evaluate(() => {
      const s = window.__monde.scene;
      const e = s.etape;
      if (e.type === 'choregraphie') { s.etat.tc = (e.debut + e.fin) / 2; s.appliquerTemps(); }
      const c = s.compteurs();
      let pire = 0;
      const E = s.etat2;
      for (let k = 0; k < s.plan.molecules.length; k++) {
        const o = [E.O[k * 3], E.O[k * 3 + 1], E.O[k * 3 + 2]];
        for (let h = 0; h < 2; h++) pire = Math.max(pire, Math.abs(Math.hypot(E.H[k * 6 + h * 3] - o[0], E.H[k * 6 + h * 3 + 1] - o[1], E.H[k * 6 + h * 3 + 2] - o[2]) - 96));
      }
      return { id: e.id, na: c.compte['Na+'], cl: c.compte['Cl-'], q: c.charge, pire };
    });
    if (r.na !== 108 || r.cl !== 108 || r.q !== 0 || r.pire > 0.01) { conservation = false; detailCons = JSON.stringify(r); }
  }
  verifier('conservation à chaque étape du temps 2 (108 Na⁺, 108 Cl⁻, charge 0, eau intacte)', conservation, detailCons);
  // Solution : compteurs et équation.
  const iSol = await page.evaluate(() => window.__monde.scene.etapes.findIndex((e) => e.id === 'solution'));
  await page.locator('.pastille').nth(iSol).click();
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.tc = 92; s.appliquerTemps(); });
  await page.keyboard.press('c');
  await page.keyboard.press('q');
  await page.waitForTimeout(150);
  const compteSol = await page.locator('.compteurs').innerText();
  verifier('solution : toujours 108 Na⁺ et 108 Cl⁻, plus aucun ion dans le cristal', /Na⁺ : 108/.test(compteSol) && /Cl⁻ : 108/.test(compteSol) && /cristal : 0/.test(compteSol), compteSol);
  verifier('équation affichée (notation du polycopié, image vectorielle)', await page.locator('.equation svg').count() === 1);
  const becher = await page.locator('.encart-legende').innerText();
  verifier('écran macro : le bécher', becher === 'bécher', becher);
  await page.keyboard.press('c');
  await page.keyboard.press('q');
  // δ+ δ− seulement en avancé
  verifier('δ+ δ− caché au niveau standard', await page.locator('.inter', { hasText: 'δ+' }).isHidden());
  await page.keyboard.press('a');
  verifier('δ+ δ− visible au niveau avancé', await page.locator('.inter', { hasText: 'δ+' }).isVisible());
  await page.keyboard.press('a');
  // Solution : chaque ion avec ses 6 molécules d'eau, en représentation compacte (vraies tailles).
  const sol = await page.evaluate(() => { const s = window.__monde.scene; return { eau: Array.from(s.etat2.fonduEau).filter((f) => f < 0.5).length, facteur: s.facteurTaille, tailles: document.querySelectorAll('.inter')[3].hidden }; });
  verifier('solution : 6 molécules d\'eau par ion, eau et ions à leur vraie taille, « tailles réelles » masqué', sol.eau >= 1295 && sol.facteur === 1 && sol.tailles, JSON.stringify(sol));
  // Zoomer pendant une animation ne l'arrête pas ; la dernière question n'affiche pas « null ».
  const zoomAnim = await page.evaluate(async () => {
    const s = window.__monde.scene;
    s.allerEtape(s.etapes.findIndex((e) => e.id === 'dissolution-graduelle'));
    s.etat.lecture = true;
    const t0 = s.etat.tc;
    document.querySelector('.vue').dispatchEvent(new WheelEvent('wheel', { deltaY: -200, bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 1500));
    const res = { lecture: s.etat.lecture, avance: s.etat.tc - t0 };
    s.etat.lecture = false;
    return res;
  });
  verifier('zoomer pendant une animation ne l\'arrête pas', zoomAnim.lecture && zoomAnim.avance > 0, JSON.stringify(zoomAnim));
  await page.locator('.pastille').last().click();
  const texteFin = await page.locator('.question').innerText();
  verifier('dernière question : pas de « null » affiché', !texteFin.includes('null'), texteFin.slice(0, 80));
  await page.locator('.pastille').nth(await page.evaluate(() => window.__monde.scene.etapes.findIndex((e) => e.id === 'solution'))).click();
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.lecture = false; s.etat.tc = 92; s.appliquerTemps(); });
  // Étiquettes « O » et « H » sur l'eau.
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__monde.scene.etiqIons.opacite === 1, null, { timeout: 5000 }).catch(() => {});
  const etiq = await page.evaluate(() => { const s = window.__monde.scene; return [s.etiqNomO.opacite, s.etiqNomH.opacite, s.etiqIons.opacite]; });
  verifier('étiquettes : aussi sur l\'eau (O et H)', etiq.every((x) => x === 1), JSON.stringify(etiq));
  await page.keyboard.press('e');
  // Suivre l'ion qui se solvate (étapes 2 et 3)
  for (const [id, esp] of [['cation-solvate', 'Na+'], ['anion-solvate', 'Cl-']]) {
    const iE = await page.evaluate((x) => window.__monde.scene.etapes.findIndex((e) => e.id === x), id);
    await page.locator('.pastille').nth(iE).click();
    const suivi = await page.evaluate((x) => { const s = window.__monde.scene; return { suivi: s.etat.suivi, sel: s.etat.selection, attendu: s.plan.suivis[x] }; }, esp);
    verifier(`étape « ${id} » : le ${esp === 'Na+' ? 'Na⁺' : 'Cl⁻'} qui se solvate est marqué et suivi`, suivi.suivi && suivi.sel === suivi.attendu, JSON.stringify(suivi));
  }
  // Mise en commun : figée
  await page.locator('.pastille').nth(nbEtapes - 1).click();
  verifier('mise en commun : question affichée, scène figée', (await etat()).etape === 'mise-en-commun' && await page.locator('.question').isVisible());
  await page.locator('.pastille').nth(2).click();

  // Critère 8 : capture sur fond blanc.
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Capture' }).click()]);
  verifier('capture : un fichier PNG est produit', /\.png$/.test(telechargement.suggestedFilename()), telechargement.suggestedFilename());
  await page.context().close();

  console.log('Scène NaCl, mode public : sans l\'essai de l\'eau réelle');
  page = await nouvellePage();
  await page.goto(url + '#nacl/grain-dans-eau');
  await page.reload();
  await attendre(page);
  await page.waitForTimeout(1500);
  const pub = await page.evaluate(() => { const s = window.__monde.scene; return { etape: s.etape.id, tc: s.etat.tc, prologue: !!s.prologue, voile: s.voile, eau: !!s.eauReelle }; });
  verifier('mode public : ni eau réelle ni voile, le film part tout de suite, pas de « Toute l\'eau »',
    pub.etape === 'grain-dans-eau' && pub.tc > 0.5 && !pub.prologue && pub.voile === 0 && !pub.eau && !(await page.locator('.inter', { hasText: "Toute l'eau" }).isVisible()), JSON.stringify(pub));
  await page.context().close();

  console.log('Scène « flocon » (surprise de Noël, brouillon)');
  page = await nouvellePage();
  const erreursFlocon = [];
  page.on('pageerror', (e) => erreursFlocon.push(String(e)));
  await page.goto(url + '?brouillon#flocon');
  await page.reload();
  await attendre(page);
  verifier('flocon : la question 1 s\'affiche sur le flocon', await page.locator('.question').isVisible() && /six branches/.test(await page.locator('.question-texte').innerText()));
  await page.locator('.question button').click();
  await page.waitForTimeout(700);
  const z1 = await page.evaluate(() => { const s = window.__monde.scene; return { etape: s.etape.id, lecture: s.etat.lecture, W: s.etat.largeur }; });
  verifier('flocon : le zoom démarre seul', z1.etape === 'zoom' && z1.lecture && z1.W < 6e-3, JSON.stringify(z1));
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.lecture = false; s.etat.largeur = 4.6e-9; });
  await page.waitForTimeout(400);
  verifier('flocon : au bout du zoom, les molécules et leurs hexagones', /hexagones/.test(await page.locator('.message').innerText())
    && await page.evaluate(() => Number(window.__monde.scene.rendu.canvas.style.opacity) > 0.99));
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  const ponts1 = await page.evaluate(() => window.__monde.scene.lotPonts.visible);
  await page.locator('.inter', { hasText: 'Ponts hydrogène' }).click();
  await page.waitForTimeout(200);
  const ponts2 = await page.evaluate(() => window.__monde.scene.lotPonts.visible);
  verifier('flocon : ponts hydrogène dessinés, puis cachés par l\'interrupteur', ponts1 && !ponts2 && /hexagones/.test(await page.locator('.message').innerText()));
  await page.locator('.inter', { hasText: 'Ponts hydrogène' }).click();
  await page.keyboard.press('v');
  await page.waitForTimeout(2000);
  const choix = await page.evaluate(() => {
    const s = window.__monde.scene;
    const r = document.querySelector('.vue').getBoundingClientRect();
    // La molécule du dessus la plus proche du milieu de la vue (autre que la molécule choisie).
    let autre = -1, dm = Infinity;
    s.coin.O.forEach((p, k) => {
      if (k === s.etat.selection || p[2] < -200 || s.fonduMol[k] > 0) return;
      const e = s.ecranDe(p);
      const d = Math.hypot(e.x - r.width / 2, e.y - r.height / 2);
      if (d < dm) { dm = d; autre = k; }
    });
    const q = s.ecranDe(s.coin.O[autre]);
    return { autre, x: r.left + q.x, y: r.top + q.y, avant: s.etat.selection };
  });
  await page.mouse.click(choix.x, choix.y);
  await page.waitForTimeout(200);
  verifier('flocon : « Voisins », un clic choisit une autre molécule', await page.evaluate(() => window.__monde.scene.etat.selection) !== choix.avant, JSON.stringify(choix));
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  verifier('flocon : question 2 (le glaçon qui flotte)', /glaçon flotte/.test(await page.locator('.question-texte').innerText()));
  await page.locator('.question button').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.tc = 16; s.etat.lecture = false; });
  await page.waitForTimeout(300);
  const cmp = await page.evaluate(() => { const s = window.__monde.scene; return { n: s.cubes.map((c) => c.n), visibles: s.lotsCubes.map((l) => l.visible), coin: s.lotCoin.visible }; });
  verifier('flocon : comparaison, 245 molécules de glace et 267 d\'eau liquide, « la glace flotte »',
    cmp.n.join() === '245,267' && cmp.visibles.every(Boolean) && !cmp.coin && /la glace flotte/.test(await page.locator('.message').innerText()), JSON.stringify(cmp));
  // Zoom et rotation des deux cubes, à la souris (demande de Roger, 26.12.2026).
  const vF = await page.locator('.vue').boundingBox();
  const etatCubes = () => page.evaluate(() => { const s = window.__monde.scene; return { W: s.etat.largeur, r: s.etat.cubes.rotation[0][0], cible: s.etat.cubes.cible, x: s.ecranDe(s.centresCubes[1]).x }; });
  const c0 = await etatCubes();
  await page.mouse.move(vF.x + c0.x, vF.y + vF.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(vF.x + c0.x + 80, vF.y + vF.height * 0.5 + 30, { steps: 4 });
  await page.mouse.up();
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -100);
  await page.waitForTimeout(1500);
  const c1 = await etatCubes();
  verifier('flocon : comparaison, glisser fait tourner les cubes, la molette zoome sur le cube pointé',
    c0.r === 1 && c1.r < 0.95 && c1.W < 0.5 * c0.W && c1.cible === 1 && Math.abs(c1.x - vF.width / 2) < vF.width * 0.15, JSON.stringify({ c0, c1 }));
  verifier('flocon : aucune erreur dans la page', erreursFlocon.length === 0, erreursFlocon.join(' | '));
  await page.goto(url + '#flocon');
  await page.reload();
  await page.waitForTimeout(800);
  verifier('flocon : non publiée sans ?brouillon', await page.locator('.non-publiee').isVisible());
  await page.context().close();

  console.log('Interrupteur « Agitation thermique » (26.12.2026), dans chaque scène');
  for (const { id } of catalogue) {
    page = await nouvellePage();
    await page.goto(url + '?brouillon#' + id);
    await page.reload();
    await attendre(page);
    // Passage par la pastille d'étape : c'est elle qui rafraîchit les interrupteurs de la page.
    const iEx = await page.evaluate(() => window.__monde.scene.etapes.findIndex((e) => e.type === 'exploration'));
    await page.locator('.pastille', { hasText: String(iEx + 1) }).first().click();
    const av = await page.evaluate(async (i) => {
      const s = window.__monde.scene;
      s.etat.lecture = false;
      window.__amps = [];
      const r = s.rendu, dessiner = r.dessiner.bind(r);
      r.dessiner = (p) => { window.__amps.push(p.amp); return dessiner(p); };
      await new Promise((ok) => setTimeout(ok, 2200));
      return { etape: s.etapes[i].id, ici: s.etat.etape === i, amp: window.__amps.at(-1), defaut: s.etat.inter.agitation };
    }, iEx);
    const bouton = page.locator('.inter', { hasText: 'Agitation thermique' });
    const visible = await bouton.isVisible();
    const vue = await page.locator('.vue').boundingBox();
    const clip = { x: vue.x + 60, y: vue.y + 80, width: vue.width - 160, height: vue.height - 200 };
    const i1 = await page.screenshot({ clip });
    await page.waitForTimeout(350);
    const i2 = await page.screenshot({ clip });
    await bouton.click();
    await page.waitForTimeout(400);
    const ap = await page.evaluate(() => ({ amp: window.__amps.at(-1), etat: window.__monde.scene.etat.inter.agitation }));
    const presse = await bouton.getAttribute('aria-pressed');
    const i3 = await page.screenshot({ clip });
    await page.waitForTimeout(350);
    const i4 = await page.screenshot({ clip });
    verifier(`${id} : « Agitation thermique » allumée par défaut, coupée d'un clic (étape ${av.etape})`,
      visible && av.ici && av.defaut === true && av.amp > 0 && ap.etat === false && ap.amp === 0 && presse === 'false', JSON.stringify({ av, ap, presse, visible }));
    if (id === 'ionique' || id === 'flocon') {
      verifier(`${id} : avec l'agitation, l'image bouge ; sans, elle ne bouge plus`, !i1.equals(i2) && i3.equals(i4));
    }
    await page.keyboard.press('g');
    await page.waitForTimeout(250);
    verifier(`${id} : touche G, l'agitation revient`, await page.evaluate(() => window.__monde.scene.etat.inter.agitation === true && window.__amps.at(-1) > 0));
    await page.locator('.pastille', { hasText: '1' }).first().click();
    verifier(`${id} : « Agitation thermique » cachée à la question 1`, !(await bouton.isVisible()));
    await page.context().close();
  }

  console.log('Scène hydrate (fiche F-E)');
  page = await nouvellePage();
  await page.goto(url + '?brouillon#hydrate');
  await page.reload();
  await attendre(page);
  const etatH = () => page.evaluate(() => { const s = window.__monde.scene; return { etape: s.etape.id, largeur: s.etat.largeur, tc: s.etat.tc, lecture: s.etat.lecture }; });
  verifier('hydrate : la scène commence par la question 1, figée', (await etatH()).etape === 'question-1' && await page.locator('.question').isVisible());
  const interH = await page.locator('.inter').count();
  verifier('hydrate : 7 interrupteurs (étiquettes, compteurs, tailles réelles, eau non liée au cuivre, avancé, équation, agitation thermique)', interH === 7, String(interH));
  await page.keyboard.press('ArrowRight');
  verifier('hydrate : étape de zoom depuis 2 cm', (await etatH()).etape === 'zoom' && (await etatH()).largeur === 0.02);
  await page.locator('.bouton-lecture').click();
  await page.waitForTimeout(800);
  const zH = await etatH();
  verifier('hydrate : le zoom avance tout seul', zH.lecture && zH.largeur < 0.015, JSON.stringify(zH));
  // Rotation pendant le zoom : interdite tant que les cristaux sont dessinés, permise ensuite ;
  // en dézoomant, retour automatique à la vue de départ.
  const rotZoom = await page.evaluate(async () => {
    const s = window.__monde.scene;
    s.etat.lecture = false;
    const avant = () => s.camera.base.avant.slice();
    s.etat.largeur = 1e-6; const a0 = avant(); s.tourner(60, 20); const a1 = avant();
    s.etat.largeur = 3e-9; s.tourner(60, 20); const a2 = avant();
    s.etat.largeur = 2e-8;
    await new Promise((r) => setTimeout(r, 1200));
    const a3 = avant();
    const d = (x, y) => Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]);
    return { loinBloque: d(a0, a1) < 1e-9, presTourne: d(a1, a2) > 0.05, retour: d(a3, a0) < 1e-6 };
  });
  verifier('hydrate, zoom : rotation seulement quand les particules sont seules, puis retour à la vue de départ', rotZoom.loinBloque && rotZoom.presTourne && rotZoom.retour, JSON.stringify(rotZoom));
  await page.keyboard.press('ArrowRight');
  verifier('hydrate : exploration du motif à 4 nm', (await etatH()).etape === 'motif' && Math.abs((await etatH()).largeur - 4e-9) < 1e-15);
  await page.keyboard.press('e');
  const etiqH = await page.evaluate(() => { const s = window.__monde.scene; return s.etiquettes.map((e) => [e.opacite, e.textes ? e.textes.length : null]); });
  const textesH = await page.evaluate(() => [...new Set(window.__monde.scene.etiquettes.flatMap((e) => (e.items || []).map((x) => x.texte)))]);
  verifier('hydrate : étiquettes = identité de chaque atome (Cu²⁺, S, O, H)', ['Cu²⁺', 'S', 'O', 'H'].every((t) => textesH.includes(t)) && !textesH.includes('H₂O') && !textesH.includes('SO₄²⁻'), JSON.stringify({ textesH, etiqH }));
  await page.keyboard.press('e');
  const cuTaille = await page.evaluate(() => { const s = window.__monde.scene; return [s.spheresCuGrand[0].rayon, s.spheresCuReel[0].rayon]; });
  verifier('hydrate : Cu²⁺ dessiné 2,5 fois plus gros (vrai rayon avec « tailles réelles »)', cuTaille[0] === 182.5 && cuTaille[1] === 73, JSON.stringify(cuTaille));
  await page.keyboard.press('c');
  const cH = await page.locator('.compteurs').innerText();
  verifier('hydrate : compteurs 6 Cu²⁺, 6 SO₄²⁻, 30 H₂O, charge 0, 5 par unité', /Cu²⁺ : 6/.test(cH) && /SO₄²⁻ : 6/.test(cH) && /solide : 30/.test(cH) && /Charge totale : 0/.test(cH) && /CuSO₄ : 5/.test(cH), cH);
  // Tous les interrupteurs, à toutes les étapes, sans erreur ; retour en arrière.
  const nH = await page.evaluate(() => window.__monde.scene.etapes.length);
  let interOkH = true;
  for (let i = 0; i < nH; i++) {
    await page.evaluate((i) => { window.__monde.scene.allerEtape(i); }, i);
    for (const k of ['e', 'c', 't', 'a', 'q']) { await page.keyboard.press(k); await page.keyboard.press(k); }
    await page.waitForTimeout(40);
  }
  verifier(`hydrate : les interrupteurs fonctionnent aux ${nH} étapes`, interOkH && erreurs.length === 0, erreurs.join(' | '));
  // Paliers : nombre de molécules dans le solide et équation de chaque palier.
  const paliers = await page.evaluate(() => {
    const s = window.__monde.scene;
    return ['palier-1', 'palier-2', 'palier-3', 'ajout-eau'].map((id) => {
      const e = s.etapes.find((x) => x.id === id);
      s.allerEtape(s.etapes.indexOf(e));
      s.etat.lecture = false; s.etat.tc = e.fin; s.appliquerTemps();
      return [s.etatEau.solide, s.cleEquation];
    });
  });
  verifier('hydrate : fin des paliers 18, 6, 0 puis 30 molécules d\'eau dans le solide', paliers.map((x) => x[0]).join(',') === '18,6,0,30', JSON.stringify(paliers));
  // Réorganisation du solide (décision de Roger du 07.12.2026) : les ions bougent, puis reviennent.
  const reorg = await page.evaluate(() => {
    const s = window.__monde.scene;
    const i = s.etapes.findIndex((x) => x.id === 'reorganisation');
    s.allerEtape(i);
    const e = s.etapes[i];
    s.etat.lecture = false;
    const cu0 = Array.from(s.posCu.slice(0, 3));
    s.etat.tc = e.fin; s.appliquerTemps();
    const cu1 = Array.from(s.posCu.slice(0, 3));
    const a = s.etapes.find((x) => x.id === 'ajout-eau');
    s.allerEtape(s.etapes.indexOf(a)); s.etat.lecture = false; s.etat.tc = a.fin; s.appliquerTemps();
    const cu2 = Array.from(s.posCu.slice(0, 3));
    return { i, s: s.etatIons.s, deplace: Math.hypot(...cu1.map((v, k) => v - cu0[k])), retour: Math.hypot(...cu2.map((v, k) => v - cu0[k])) };
  });
  verifier('hydrate : étape « le solide se réorganise » après 250 °C ; les ions bougent, puis reprennent leurs places', reorg.i === 7 && reorg.deplace > 50 && reorg.retour < 0.5 && reorg.s === 0, JSON.stringify(reorg));
  await page.evaluate(() => { const s = window.__monde.scene; s.allerEtape(s.etapes.findIndex((x) => x.id === 'palier-1')); });
  await page.keyboard.press('q');
  await page.waitForTimeout(100);
  verifier('hydrate : équation du palier affichée (image vectorielle)', await page.locator('.equation svg').count() === 1);
  await page.keyboard.press('q');
  await page.waitForTimeout(1200);
  const pH = await etatH();
  verifier('hydrate : le chauffage se joue tout seul', pH.etape === 'palier-1' && pH.tc > 0.5, JSON.stringify(pH));
  const encartH = await page.locator('.encart-legende').innerText();
  verifier('hydrate : encart = tube à essai', encartH === 'tube à essai', encartH);
  await page.locator('.pastille').last().click();
  const finH = await page.locator('.question').innerText();
  verifier('hydrate : mise en commun affichée, sans « null »', /Où était l'eau/.test(finH) && !finH.includes('null'), finH.slice(0, 60));
  await page.goto(url + '?brouillon&2d#hydrate/motif');
  await page.reload();
  await attendre(page);
  await page.waitForTimeout(300);
  const pixH = await page.evaluate(() => {
    const c = document.querySelector('.couche-gl');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++;
    return n;
  });
  verifier('hydrate, mode 2D : le motif est dessiné', pixH > 100, String(pixH));
  await page.context().close();

  console.log('Scène « Même composition, substances différentes » (fiches F-D et F-A)');
  page = await nouvellePage();
  await page.goto(url + '?brouillon#composition');
  await page.reload();
  await attendre(page);
  const etatC = () => page.evaluate(() => {
    const s = window.__monde.scene;
    return { etape: s.etape.id, inter: { ...s.etat.inter }, plan: s.etat.plan, rotation: s.etat.rotation.slice(), fige: s.fige };
  });
  verifier('composition : la scène commence par la question, figée', (await etatC()).etape === 'question-1' && await page.locator('.question').isVisible());
  const interC = await page.locator('.inter:not([hidden])').count();
  verifier('composition : 6 interrupteurs (étiquettes, compteurs, afficher les H, formule brute, compact, formule plane)', interC === 6, String(interC));
  await page.locator('.question button').click();
  verifier('composition : étape « quatre molécules »', (await etatC()).etape === 'modeles');
  const r0 = (await etatC()).rotation;
  await page.mouse.move(640, 420); await page.mouse.down(); await page.mouse.move(760, 460, { steps: 6 }); await page.mouse.up();
  const r1 = (await etatC()).rotation;
  verifier('composition : glisser fait tourner les molécules', r0.some((x, k) => Math.abs(x - r1[k]) > 0.05), JSON.stringify(r1.map((x) => x.toFixed(2))));
  await page.locator('.pastille').nth(2).click();
  const eC = await etatC();
  verifier('composition : « compter » allume les compteurs, écrits sous les molécules (pas de boîte)', eC.inter.compteurs && await page.locator('.compteurs').isHidden(), JSON.stringify(eC.inter));
  const nC = await page.evaluate(() => window.__monde.scene.etapes.length);
  for (let i = 0; i < nC; i++) {
    await page.evaluate((i) => { window.__monde.scene.allerEtape(i); }, i);
    for (const k of ['e', 'c', 'h', 'f', 'k', 'p']) { await page.keyboard.press(k); await page.waitForTimeout(30); await page.keyboard.press(k); }
    await page.waitForTimeout(40);
  }
  verifier(`composition : les interrupteurs fonctionnent aux ${nC} étapes`, erreurs.length === 0, erreurs.join(' | '));
  await page.locator('.pastille').nth(4).click();
  await page.keyboard.press('p');
  await page.waitForTimeout(1300);
  const pl = await etatC();
  const opaciteGl = await page.locator('.couche-gl').evaluate((c) => c.style.opacity);
  verifier('composition : formule plane (les boules laissent place aux symboles)', pl.plan === 1 && opaciteGl === '0', JSON.stringify({ plan: pl.plan, opaciteGl }));
  await page.keyboard.press('p');
  await page.waitForTimeout(1300);
  verifier('composition : retour au modèle 3D', (await etatC()).plan === 0);
  await page.locator('.pastille').nth(nC - 1).click();
  const finC = await page.locator('.question').innerText();
  verifier('composition : mise en commun affichée, sans « null »', /suffit-elle à identifier/.test(finC) && !finC.includes('null'), finC.slice(0, 60));
  await page.goto(url + '?brouillon&2d#composition/compter');
  await page.reload();
  await attendre(page);
  await page.waitForTimeout(300);
  const pixC = await page.evaluate(() => {
    const c = document.querySelector('.couche-gl');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++;
    return n;
  });
  verifier('composition, mode 2D : les molécules sont dessinées', pixC > 100, String(pixC));
  await page.context().close();

  console.log('Scène « Isomères » (fiche F-B)');
  page = await nouvellePage();
  await page.goto(url + '?brouillon#isomeres');
  await page.reload();
  await attendre(page);
  const etatI = () => page.evaluate(() => {
    const s = window.__monde.scene;
    const p = s.paireCourante;
    return {
      etape: s.etape.id, fige: s.fige, inter: { ...s.etat.inter }, plan: s.etat.plan, sup: s.etat.sup, revele: s.revele,
      RA: p ? p.A.R.slice() : null, RB: p ? p.B.R.slice() : null, bilan: s.bilanSuperposition(),
    };
  });
  const centresI = () => page.evaluate(() => {
    const s = window.__monde.scene, p = s.paireCourante, r = document.querySelector('.vue').getBoundingClientRect();
    const c = (m) => { const q = s.camera.projeter(m.centre.map((v) => v * 1e-12)); return { x: r.x + q.x, y: r.y + q.y }; };
    return { A: c(p.A), B: c(p.B) };
  });
  const glisser = async (x, y, dx, dy) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 6 }); await page.mouse.up(); };
  const bouge = (a, b) => a.some((x, k) => Math.abs(x - b[k]) > 0.05);
  let eI = await etatI();
  verifier('isomères : la scène commence par la question 1, figée, en formule plane', eI.etape === 'question-1' && eI.fige && eI.plan === 1 && await page.locator('.question').isVisible());
  verifier('isomères : la question est en haut de la vue, sans « null »', await page.locator('.question.question-haut').count() === 1 && !(await page.locator('.question').innerText()).includes('null'));
  const interQ = await page.locator('.inter:not([hidden])').allInnerTexts();
  verifier('isomères : pendant la question, ni « Formule plane » ni « Superposer »', interQ.length === 3 && !interQ.some((t) => /Formule plane|Superposer/.test(t)), interQ.join(' | '));
  await page.keyboard.press('s');
  verifier('isomères : S ne fait rien pendant la question', !(await etatI()).inter.superposer);
  await page.locator('.question button').click();
  await page.waitForTimeout(1300);
  eI = await etatI();
  verifier('isomères : observer → la formule plane se relève en modèle 3D', eI.etape === 'paire-1' && eI.plan === 0 && !eI.fige, JSON.stringify({ e: eI.etape, plan: eI.plan }));
  const interE = await page.locator('.inter:not([hidden])').allInnerTexts();
  verifier('isomères : 6 interrupteurs en observation, dont « Superposer » et « Agitation thermique »', interE.length === 6 && interE.some((t) => /Superposer/.test(t)) && interE.some((t) => /Agitation/.test(t)), interE.join(' | '));
  let cI = await centresI();
  verifier('isomères : molécule A à gauche, B à droite', cI.B.x - cI.A.x > 200, JSON.stringify(cI));
  await glisser(cI.A.x, cI.A.y, 90, 30);
  const eA = await etatI();
  verifier('isomères : glisser sur A fait tourner A seule', bouge(eA.RA, eI.RA) && !bouge(eA.RB, eI.RB));
  await glisser(cI.B.x, cI.B.y, -60, 70);
  const eB = await etatI();
  verifier('isomères : glisser sur B fait tourner B seule', bouge(eB.RB, eA.RB) && !bouge(eB.RA, eA.RA));
  await page.keyboard.press('s');
  await page.waitForTimeout(2400);
  eI = await etatI();
  const msg1 = await page.locator('.message').innerText();
  verifier('isomères : Superposer pose B sur A, 9 atomes sur 9, conclusion « même molécule »', eI.sup === 1 && eI.revele && eI.bilan.n === 9 && eI.bilan.total === 9 && /même molécule/.test(msg1), JSON.stringify({ sup: eI.sup, bilan: eI.bilan, msg1 }));
  const ecartSup = await page.evaluate(() => { const p = window.__monde.scene.paireCourante; return Math.max(...p.B.pos.map((q, i) => Math.hypot(q[0] - p.A.pos[i][0], q[1] - p.A.pos[i][1], q[2] - p.A.pos[i][2]))); });
  verifier('isomères : chaque atome de B sur son atome de A (< 0,5 pm)', ecartSup < 0.5, ecartSup.toFixed(2));
  cI = await centresI();
  await glisser(cI.A.x, cI.A.y, 70, -40);
  const ecartTourne = await page.evaluate(() => { const p = window.__monde.scene.paireCourante; return Math.max(...p.B.pos.map((q, i) => Math.hypot(q[0] - p.A.pos[i][0], q[1] - p.A.pos[i][1], q[2] - p.A.pos[i][2]))); });
  verifier('isomères : superposées, elles tournent ensemble', bouge((await etatI()).RA, eI.RA) && ecartTourne < 0.5, ecartTourne.toFixed(2));
  await page.keyboard.press('p');
  eI = await etatI();
  verifier('isomères : « Formule plane » sépare les molécules (Superposer s\'éteint)', eI.inter.plane && !eI.inter.superposer);
  await page.keyboard.press('s');
  eI = await etatI();
  verifier('isomères : « Superposer » éteint « Formule plane »', eI.inter.superposer && !eI.inter.plane);
  const nI = await page.evaluate(() => window.__monde.scene.etapes.length);
  const attendusI = { 'paire-2': [5, 9, /isomères/], 'paire-3': [9, 12, /isomères/], 'paire-4': [46, 49, /isomères/] };
  for (const [id, [n, tot, re]] of Object.entries(attendusI)) {
    await page.locator('.pastille').nth(await page.evaluate((id) => window.__monde.scene.etapes.findIndex((e) => e.id === id), id)).click();
    await page.waitForTimeout(100);
    await page.keyboard.press('s');
    await page.waitForTimeout(2300);
    const e = await etatI();
    const m = await page.locator('.message').innerText();
    verifier(`isomères, ${id} : ${n} atomes superposés sur ${tot}, conclusion « isomères »`, e.bilan.n === n && e.bilan.total === tot && re.test(m), JSON.stringify({ bilan: e.bilan, m: m.slice(0, 50) }));
  }
  for (let i = 0; i < nI; i++) {
    await page.evaluate((i) => { window.__monde.scene.allerEtape(i); }, i);
    for (const k of ['e', 'h', 'f', 'p', 's']) { await page.keyboard.press(k); await page.waitForTimeout(30); await page.keyboard.press(k); }
    await page.waitForTimeout(40);
  }
  verifier(`isomères : les interrupteurs fonctionnent aux ${nI} étapes, sans erreur`, erreurs.length === 0, erreurs.join(' | '));
  await page.locator('.pastille').nth(nI - 1).click();
  const finI = await page.locator('.question').innerText();
  verifier('isomères : mise en commun affichée, sans « null »', /Comment savoir/.test(finI) && !finI.includes('null'), finI.slice(0, 60));
  const [captureI] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Capture' }).click()]);
  verifier('isomères : capture téléchargée', /isomeres-mise-en-commun\.png$/.test(captureI.suggestedFilename()), captureI.suggestedFilename());
  await page.goto(url + '?brouillon&2d#isomeres/paire-4');
  await page.reload();
  await attendre(page);
  await page.keyboard.press('s');
  await page.waitForTimeout(2300);
  const pixI = await page.evaluate(() => {
    const c = document.querySelector('.couche-gl');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++;
    return n;
  });
  verifier('isomères, mode 2D : molécule et contours de la superposition dessinés', pixI > 100 && (await etatI()).sup === 1, String(pixI));
  await page.context().close();


  console.log('Scène « Le métal » (fiche L-E)');
  page = await nouvellePage();
  await page.goto(url + '?brouillon#metal');
  await attendre(page);
  const etatM = () => page.evaluate(() => {
    const s = window.__monde.scene;
    return { etape: s.etape.id, fige: s.fige, inter: { ...s.etat.inter }, largeur: s.etat.largeur, lecture: s.etat.lecture, tc: s.etat.tc, avant: s.camera.base.avant.slice() };
  });
  // Pixels dessinés dans une couche (un pixel sur 7). Couche WebGL : on redessine et on lit dans la même tâche,
  // avant que le navigateur n'efface l'image.
  const pixelsCouche = (classe) => page.evaluate((classe) => {
    const c = document.querySelector(classe);
    const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
    const k = t.getContext('2d');
    if (classe === '.couche-gl' && !window.__monde.rendu.mode2d) window.__monde.scene.dessiner(window.__monde.ecran());
    k.drawImage(c, 0, 0);
    const d = k.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 0) n++;
    return n;
  }, classe);
  let eM = await etatM();
  verifier('métal : la scène commence par la question 1, figée', eM.etape === 'question-1' && eM.fige && await page.locator('.question').isVisible() && !(await page.locator('.question').innerText()).includes('null'));
  let interM = await page.locator('.inter:not([hidden])').allInnerTexts();
  verifier('métal : pendant la question, ni « Électrons mobiles » ni « Courant »', interM.length === 2 && !interM.some((t) => /Électrons|Courant/.test(t)), interM.join(' | '));
  await page.locator('.question button').click();
  await page.keyboard.press(' ');
  await page.waitForTimeout(1200);
  eM = await etatM();
  verifier('métal : « Lecture » lance le zoom depuis 10 cm', eM.etape === 'zoom' && eM.lecture && eM.largeur < 0.06, JSON.stringify({ e: eM.etape, l: eM.largeur }));
  verifier('métal : message du fil au début du zoom', /fil de cuivre/.test(await page.locator('.message').innerText()));
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.lecture = false; s.etat.largeur = 1e-4; });
  await page.waitForTimeout(250);
  verifier('métal : à 100 µm, les grains (message et instrument)', /grains/.test(await page.locator('.message').innerText()) && /microscope/.test(await page.locator('.instrument').innerText()));
  await page.evaluate(() => { window.__monde.scene.etat.largeur = 3.2e-9; });
  await page.waitForTimeout(300);
  verifier('métal : à 3,2 nm, les atomes sont dessinés et le dessin du fil a disparu', Number(await page.locator('.couche-gl').evaluate((c) => c.style.opacity)) > 0.99 && await pixelsCouche('.couche-gl') > 100);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(2000);
  eM = await etatM();
  verifier('métal : étape « électrons », vue de biais et nuage allumé', eM.etape === 'electrons' && eM.avant[2] < -0.5 && eM.avant[1] > 0.4 && eM.inter.electrons, JSON.stringify(eM.avant));
  interM = await page.locator('.inter:not([hidden])').allInnerTexts();
  verifier('métal : 5 interrupteurs à l\'étape « électrons », dont « Courant » et « Agitation thermique »', interM.length === 5 && interM.some((t) => /Courant/.test(t)) && interM.some((t) => /Agitation/.test(t)), interM.join(' | '));
  const vide = await pixelsCouche('.couche-atome');
  await page.keyboard.press('b');
  await page.waitForTimeout(300);
  eM = await etatM();
  verifier('métal : « Courant » (B) : bornes dessinées, message de la pile', eM.inter.courant && eM.inter.electrons && /pile/.test(await page.locator('.message').innerText()) && await pixelsCouche('.couche-atome') > vide + 200);
  await page.keyboard.press('n');
  await page.waitForTimeout(200);
  eM = await etatM();
  verifier('métal : sans électrons (N), plus de courant, message de la liaison métallique', !eM.inter.electrons && !eM.inter.courant && /liaison métallique/.test(await page.locator('.message').innerText()));
  await page.keyboard.press('n');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  eM = await etatM();
  verifier('métal : question 2 en haut de la vue, étiquettes et tailles réelles allumées', eM.etape === 'question-2' && await page.locator('.question.question-haut').count() === 1 && eM.inter.etiquettes && eM.inter.tailles);
  verifier('métal : légendes « cuivre » et « chlorure de sodium » dessinées sous les cristaux', await pixelsCouche('.couche-atome') > 150);
  await page.locator('.question button').click();
  await page.waitForTimeout(400);
  eM = await etatM();
  verifier('métal : le glissement démarre seul', eM.etape === 'glissement' && eM.lecture && eM.tc > 0.1);
  verifier('métal : l\'adresse suit l\'étape', (await page.evaluate(() => location.hash)) === '#metal/glissement');
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.tc = s.etape.fin; s.etat.lecture = false; });
  await page.waitForTimeout(200);
  verifier('métal : à la fin, « il se fend »', /il se fend/.test(await page.locator('.message').innerText()));
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  const finM = await page.locator('.question').innerText();
  verifier('métal : mise en commun affichée, sans « null » ni bouton « observer »', /conduit-il le courant/.test(finM) && !finM.includes('null') && await page.locator('.question button').count() === 0, finM.slice(0, 60));
  const [captureM] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Capture' }).click()]);
  verifier('métal : capture téléchargée', /metal-mise-en-commun\.png$/.test(captureM.suggestedFilename()), captureM.suggestedFilename());
  const nM = await page.evaluate(() => window.__monde.scene.etapes.length);
  for (let i = 0; i < nM; i++) {
    await page.evaluate((i) => { window.__monde.scene.allerEtape(i); }, i);
    for (const k of ['e', 't', 'n', 'b']) { await page.keyboard.press(k); await page.waitForTimeout(30); await page.keyboard.press(k); }
    await page.waitForTimeout(40);
  }
  verifier(`métal : les interrupteurs fonctionnent aux ${nM} étapes, sans erreur`, erreurs.length === 0, erreurs.join(' | '));
  await page.goto(url + '?brouillon&2d#metal/electrons');
  await page.reload();
  await attendre(page);
  await page.waitForTimeout(1900);
  verifier('métal, mode 2D : cations et nuage dessinés', await pixelsCouche('.couche-gl') > 100);
  await page.context().close();
  page = await nouvellePage({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  await page.goto(url + '?brouillon#metal/glissement');
  await attendre(page);
  await page.waitForTimeout(300);
  const dansVue = await page.evaluate(() => {
    const s = window.__monde.scene, r = document.querySelector('.vue').getBoundingClientRect();
    const pts = [];
    for (const A of [s.posTrCu, s.posTrSel]) for (let k = 0; k < A.length; k += 3) pts.push(s.camera.projeter([A[k] * 1e-12, A[k + 1] * 1e-12, A[k + 2] * 1e-12]));
    return pts.every((p) => p.x > 0 && p.x < r.width && p.y > 0 && p.y < r.height);
  });
  verifier('métal, téléphone : les deux cristaux du glissement sont dans la vue', dansVue);
  await page.context().close();


  console.log('Scène « Du transfert d\'électrons au réseau » (fiche L-B)');
  page = await nouvellePage();
  await page.goto(url + '?brouillon#ionique');
  await attendre(page);
  const etatI2 = () => page.evaluate(() => {
    const s = window.__monde.scene;
    return { etape: s.etape.id, fige: s.fige, inter: { ...s.etat.inter }, lecture: s.etat.lecture, tc: s.etat.tc, selection: s.selection, largeur: s.etat.largeur };
  });
  const pixelsDessus = () => page.evaluate(() => {
    const c = document.querySelector('.couche-atome');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 0) n++;
    return n;
  });
  let eI2 = await etatI2();
  verifier('ionique : la scène commence par la question 1, en haut de la vue', eI2.etape === 'question-1' && eI2.fige && await page.locator('.question.question-haut').count() === 1 && !(await page.locator('.question').innerText()).includes('null'));
  verifier('ionique : notation de Lewis dessinée autour des atomes pendant la question', await pixelsDessus() > 40);
  const interI2 = await page.locator('.inter:not([hidden])').allInnerTexts();
  verifier('ionique : au temps 1, seulement « Étiquettes » et « Compteurs »', interI2.length === 2, interI2.join(' | '));
  await page.locator('.question button').click();
  // L'électron part après le message de départ : on attend qu'il soit en route (temps lu dans les données).
  await page.waitForFunction(() => { const s = window.__monde.scene; return s.etape.id === 'transfert-nacl' && s.etat.tc > s.groupe.t.electrons[0].t[0] + 0.3; }, null, { timeout: 10000 }).catch(() => {});
  eI2 = await etatI2();
  verifier('ionique : le transfert NaCl démarre seul, électron en route', eI2.etape === 'transfert-nacl' && eI2.lecture && /cède son électron/.test(await page.locator('.message').innerText()));
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.tc = s.etape.fin; s.etat.lecture = false; });
  await page.waitForTimeout(250);
  const cpt1 = await page.locator('.compteurs').innerText();
  verifier('ionique : fin du transfert NaCl, 1 électron cédé, 1 capté (compteurs)', /cédés : 1/.test(cpt1) && /captés : 1/.test(cpt1), cpt1);
  await page.keyboard.press('ArrowRight');
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.tc = s.etape.fin; s.etat.lecture = false; });
  await page.waitForTimeout(250);
  const cpt2 = await page.locator('.compteurs').innerText();
  verifier('ionique : fin du transfert CaCl₂, 2 électrons cédés, 2 captés, formule CaCl₂', /cédés : 2/.test(cpt2) && /captés : 2/.test(cpt2) && /CaCl₂/.test(await page.locator('.message').innerText()), cpt2);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  eI2 = await etatI2();
  verifier('ionique : question 2 (temps 2), compteurs éteints par défaut', eI2.etape === 'question-2' && !eI2.inter.compteurs && eI2.inter.etiquettes);
  await page.locator('.question button').click();
  await page.waitForTimeout(500);
  eI2 = await etatI2();
  verifier('ionique : la construction du cristal démarre seule', eI2.etape === 'reseau' && eI2.lecture);
  await page.evaluate(() => { const s = window.__monde.scene; s.etat.tc = 15; s.etat.lecture = false; s.avancer(0); });
  await page.waitForTimeout(250);
  verifier('ionique : à la fin, « où est passée la paire » et vue resserrée', /paire du départ/.test(await page.locator('.message').innerText()) && (await etatI2()).largeur < 5e-9);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  eI2 = await etatI2();
  verifier('ionique : voisins allumés, message des 6 Cl⁻', eI2.etape === 'voisins' && eI2.inter.voisins && /6 ions Cl⁻/.test(await page.locator('.message').innerText()));
  const pcI = await page.evaluate(() => {
    const s = window.__monde.scene, r = document.querySelector('.vue').getBoundingClientRect();
    const q = s.voisins[s.paire[0]][0];
    const p = s.camera.projeter(s.cristal[q].pos.map((v) => v * 1e-12));
    return { x: r.x + p.x, y: r.y + p.y, q };
  });
  await page.mouse.click(pcI.x, pcI.y);
  await page.waitForTimeout(200);
  eI2 = await etatI2();
  verifier('ionique : toucher un voisin le choisit, message des 6 Na⁺', eI2.selection !== (await page.evaluate(() => window.__monde.scene.paire[0])) && /6 ions Na⁺/.test(await page.locator('.message').innerText()), JSON.stringify({ sel: eI2.selection, cible: pcI.q }));
  await page.keyboard.press('c');
  await page.waitForTimeout(150);
  const cpt3 = await page.locator('.compteurs').innerText();
  verifier('ionique : compteurs du cristal, 864 Na⁺ et 864 Cl⁻, charge nulle', /Na⁺ : 864/.test(cpt3) && /Cl⁻ : 864/.test(cpt3) && /: 0/.test(cpt3), cpt3);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  const finI2 = await page.locator('.question').innerText();
  verifier('ionique : mise en commun affichée, sans « null »', /molécule de NaCl/.test(finI2) && !/\bnull\b/.test(finI2), `${await page.evaluate(() => window.__monde.scene.etape.id)} : ${finI2.slice(0, 80)}`);
  const [captureI2] = await Promise.all([page.waitForEvent('download'), page.locator('button', { hasText: 'Capture' }).click()]);
  verifier('ionique : capture téléchargée', /ionique-mise-en-commun\.png$/.test(captureI2.suggestedFilename()), captureI2.suggestedFilename());
  const nI2 = await page.evaluate(() => window.__monde.scene.etapes.length);
  for (let i = 0; i < nI2; i++) {
    await page.evaluate((i) => { window.__monde.scene.allerEtape(i); }, i);
    for (const k of ['e', 'c', 't', 'v']) { await page.keyboard.press(k); await page.waitForTimeout(30); await page.keyboard.press(k); }
    await page.waitForTimeout(40);
  }
  verifier(`ionique : les interrupteurs fonctionnent aux ${nI2} étapes, sans erreur`, erreurs.length === 0, erreurs.join(' | '));
  await page.goto(url + '?brouillon&2d#ionique/voisins');
  await page.reload();
  await attendre(page);
  await page.waitForTimeout(400);
  const pixI2 = await page.evaluate(() => {
    const c = document.querySelector('.couche-gl');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++;
    return n;
  });
  verifier('ionique, mode 2D : le cristal est dessiné', pixI2 > 100, String(pixI2));
  await page.context().close();

  // Critère 6 : au doigt (écran tactile de téléphone).
  console.log('Téléphone (tactile, 390 × 760)');
  page = await nouvellePage({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  await page.goto(url + '?brouillon#nacl/reseau');
  await attendre(page);
  const cibleT = await ionCentral();
  await page.touchscreen.tap(cibleT.x, cibleT.y);
  await page.waitForTimeout(100);
  const etatT = await page.evaluate(() => window.__monde.scene.etat);
  verifier('toucher un ion le sélectionne', etatT.inter.voisins === true && etatT.selection === cibleT.i, JSON.stringify({ cibleT, sel: etatT.selection }));
  await page.locator('.inter').first().tap();
  verifier('toucher un interrupteur l\'active', (await page.locator('.inter').first().getAttribute('aria-pressed')) === 'true');
  const hauteurVue = await page.locator('.vue').evaluate((e) => e.getBoundingClientRect().height);
  verifier('téléphone : la zone de dessin garde au moins la moitié de l\'écran', hauteurVue >= 380, String(hauteurVue));
  await page.context().close();

  console.log('Affichage 2D de secours');
  page = await nouvellePage();
  await page.goto(url + '?brouillon&2d#nacl/dissolution-graduelle');
  await attendre(page);
  await page.waitForTimeout(400);
  const pixels2 = await page.evaluate(() => {
    const c = document.querySelector('.couche-gl');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++;
    return n;
  });
  verifier('mode 2D : la dissolution est dessinée (ions et eau)', pixels2 > 100, String(pixels2));
  await page.goto(url + '?brouillon&2d#nacl/reseau');
  await page.reload();
  await attendre(page);
  verifier('mode 2D actif', await page.evaluate(() => window.__monde.rendu.mode2d === true));
  await page.waitForTimeout(300);
  const pixels = await page.evaluate(() => {
    const c = document.querySelector('.couche-gl');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++;
    return n;
  });
  verifier('mode 2D : les ions sont dessinés', pixels > 100, String(pixels));
  await page.context().close();
} catch (e) {
  echecs++;
  console.error('Erreur pendant les contrôles :', e);
}

verifier('aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
verifier('aucune ressource chargée depuis un autre serveur', externes.length === 0, externes.join(', '));

await navigateur.close();
serveur.close();
console.log(`\n${total - echecs}/${total} contrôles réussis.`);
if (echecs) { console.error(`${echecs} contrôle(s) en échec.`); process.exit(1); }
