// Outil de développement : captures de la scène du métal à des instants choisis.
// Usage : node outils/captures-metal.mjs [largeur hauteur] [2d]   (après node outils/construire.mjs)
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { servir, lancer, RACINE } from '../tests/outils-navigateur.mjs';

const args = process.argv.slice(2);
const mode2d = args.includes('2d');
const [l = 1280, h = 760] = args.filter((a) => a !== '2d').map(Number);
const dossier = join(RACINE, 'captures');
mkdirSync(dossier, { recursive: true });
const { serveur, url } = await servir();
const navigateur = await lancer();
const page = await navigateur.newPage({ viewport: { width: l, height: h } });
page.on('pageerror', (e) => console.log('erreur page :', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console :', m.text()); });
const adresse = (id) => url + `?brouillon${mode2d ? '&2d' : ''}#metal/${id}`;
await page.goto(adresse('question-1'));
await page.waitForFunction(() => window.__monde && window.__monde.pret);
// [étape, largeur (m) ou null, tc, interrupteurs à basculer]
const vues = [
  ['question-1', null, 0, ''], ['zoom', 3e-2, 0, ''], ['zoom', 3e-3, 0, ''], ['zoom', 8e-4, 0, ''], ['zoom', 1.2e-4, 0, ''],
  ['zoom', 1.5e-5, 0, ''], ['zoom', 2e-6, 0, ''], ['zoom', 2e-7, 0, ''], ['zoom', 4e-8, 0, ''], ['zoom', 1.6e-8, 0, ''],
  ['zoom', 9e-9, 0, ''], ['zoom', 3.2e-9, 0, ''], ['electrons', null, 0, ''], ['electrons', null, 0, 'e'], ['electrons', null, 0, 'b'],
  ['electrons', null, 0, 'n'], ['electrons', null, 0, 't'],
  ['question-2', null, 0, ''], ['glissement', null, 0.5, ''], ['glissement', null, 2.0, ''], ['glissement', null, 3.4, ''],
  ['glissement', null, 5.0, ''], ['glissement', null, 8.5, ''], ['mise-en-commun', null, 8.5, ''],
];
let n = 0;
for (const [id, W, tc, touches] of vues) {
  const i = await page.evaluate((id) => window.__monde.scene.etapes.findIndex((e) => e.id === id), id);
  const actuelle = await page.evaluate(() => window.__monde.scene.etape.id);
  if (actuelle !== id) {
    if (await page.locator('.pastille').nth(i).isVisible()) await page.locator('.pastille').nth(i).click();
    else { await page.goto(adresse(id)); await page.reload(); await page.waitForFunction(() => window.__monde && window.__monde.pret); }
  }
  await page.evaluate(([W, tc]) => {
    const s = window.__monde.scene;
    s.etat.lecture = false;
    if (W) s.etat.largeur = W;
    if (s.temps2) { s.etat.tc = tc; s.appliquerGlissement(); }
  }, [W, tc]);
  for (const t of touches) await page.keyboard.press(t);
  await page.waitForTimeout(id === 'electrons' && !touches ? 1900 : 450);
  await page.screenshot({ path: join(dossier, `me-${mode2d ? '2d-' : ''}${l}-${String(n++).padStart(2, '0')}-${id}.png`) });
}
await navigateur.close();
serveur.close();
console.log('Captures dans', dossier);
