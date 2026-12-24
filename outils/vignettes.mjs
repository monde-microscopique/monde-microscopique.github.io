// Images de l'accueil (nouveau look, essai du 24.12.2026) : une vignette par scène et la descente à travers les
// échelles (flocon). Rendu par les scènes elles-mêmes, dans Chrome, puis converti en WebP (Python, Pillow).
// Usage : node outils/construire.mjs && node outils/vignettes.mjs   (écrit src/images/*.webp)

import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { servir, lancer, RACINE } from '../tests/outils-navigateur.mjs';

const SORTIE = join(RACINE, 'src/images');
const TEMP = join(RACINE, '.vignettes-temp');
rmSync(TEMP, { recursive: true, force: true });
mkdirSync(TEMP, { recursive: true });
mkdirSync(SORTIE, { recursive: true });

// Ce que montre chaque vignette : adresse, puis réglage de la scène (code exécuté dans la page, s = la scène).
const VIGNETTES = {
  flocon: ['#flocon/zoom', 's.etat.lecture = false; s.etat.largeur = 4.6e-3;'],
  nacl: ['#nacl/dissolution-graduelle', 's.etat.tc = 52; s.etat.lecture = false; s.appliquerTemps();'],
  ionique: ['#ionique/voisins', '', 0.8],
  metal: ['#metal/electrons', ''],
  hydrate: ['#hydrate/motif', 's.etat.largeur *= 0.62;'],
  isomeres: ['#isomeres/paire-4', '', 0.62],
  composition: ['#composition/modeles', '', 0.5],
};
const DESCENTE = [3e-3, 3e-4, 3e-5, 3e-6, 1.5e-8, 3e-9];
const CACHER = '.message,.regle,.instrument,.barre-echelle,.encart,.compteurs,.equation,.bandeau-brouillon,.question{display:none!important}';

const { serveur, url } = await servir();
const nav = await lancer();
const ctx = await nav.newContext({ viewport: { width: 1000, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();

// recadrage : part du plus petit côté de la vue gardée au centre (les molécules seules sont petites).
async function capturer(adresse, reglage, fichier, attente = 1800, recadrage = 1) {
  await page.goto('about:blank');
  await page.goto(url + '?brouillon' + adresse);
  await page.waitForFunction(() => window.__monde && window.__monde.scene, null, { timeout: 20000 });
  await page.addStyleTag({ content: CACHER });
  if (reglage) await page.evaluate(`{ const s = window.__monde.scene; ${reglage} }`);
  await page.waitForTimeout(attente);
  const r = await page.locator('.vue').boundingBox();
  const c = Math.min(r.width, r.height) * recadrage;
  await page.screenshot({ path: fichier, clip: { x: r.x + (r.width - c) / 2, y: r.y + (r.height - c) / 2, width: c, height: c } });
}

const liste = [];
for (const [id, [adresse, reglage, recadrage]] of Object.entries(VIGNETTES)) {
  const f = join(TEMP, `vignette-${id}.png`);
  await capturer(adresse, reglage, f, 1800, recadrage || 1);
  liste.push([f, join(SORTIE, `vignette-${id}.webp`), 240]);
}
for (const [k, W] of DESCENTE.entries()) {
  const f = join(TEMP, `descente-${k + 1}.png`);
  await capturer('#flocon/zoom', `s.etat.lecture = false; s.etat.largeur = ${W};`, f, 700);
  liste.push([f, join(SORTIE, `descente-${k + 1}.webp`), 300]);
}
await nav.close();
serveur.close();

const script = `
import sys, json
from PIL import Image
for src, dst, taille in json.loads(sys.argv[1]):
    im = Image.open(src).convert('RGB').resize((taille, taille), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=82, method=6)
    print(dst.split('/')[-1], im.size)
`;
console.log(execFileSync('python3', ['-c', script, JSON.stringify(liste)], { encoding: 'utf8' }));
rmSync(TEMP, { recursive: true, force: true });
