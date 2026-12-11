// Outil de développement : captures de la scène « Isomères » (fiche F-B).
// Usage : node outils/captures-isomeres.mjs [largeur hauteur] [2d]   (après node outils/construire.mjs)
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
page.on('response', (r) => { if (r.status() >= 400) console.log('réponse', r.status(), r.url()); });
const suffixe = `${mode2d ? '2d-' : ''}${l}`;
// [étape, actions, attente (ms), nom] ; action : touche, ou ['glisser', x0, y0, dx, dy] (fractions de la vue).
const vues = [
  ['question-1', [], 300, 'q1'], ['paire-1', [], 1300, 'p1'], ['paire-1', ['e'], 1300, 'p1-etiquettes'],
  ['paire-1', ['s'], 2400, 'p1-superposees'],
  ['question-2', [], 300, 'q2'], ['paire-2', [['glisser', 0.7, 0.5, 0.12, 0.05]], 1300, 'p2-b-tournee'], ['paire-2', ['s'], 2400, 'p2-superposees'],
  ['question-3', [], 300, 'q3'], ['paire-3', ['s'], 2400, 'p3-superposees'], ['paire-3', ['s', 'h'], 2600, 'p3-sans-h'],
  ['question-4', [], 300, 'q4'], ['paire-4', [], 1300, 'p4'], ['paire-4', ['s'], 2400, 'p4-superposees'],
  ['paire-4', ['s', ['glisser', 0.45, 0.5, 0, 0.32]], 2600, 'p4-tranche'],
  ['mise-en-commun', [], 300, 'mise-en-commun'],
];
let n = 0;
for (const [id, actions, attente, nom] of vues) {
  await page.goto(url + `?brouillon${mode2d ? '&2d' : ''}#isomeres/${id}`);
  await page.reload();
  await page.waitForFunction(() => window.__monde && window.__monde.pret);
  await page.waitForTimeout(150);
  for (const a of actions) {
    if (typeof a === 'string') { await page.keyboard.press(a); await page.waitForTimeout(attente / 2); continue; }
    const r = await page.locator('.vue').boundingBox();
    const [, x0, y0, dx, dy] = a;
    await page.mouse.move(r.x + x0 * r.width, r.y + y0 * r.height);
    await page.mouse.down();
    await page.mouse.move(r.x + (x0 + dx) * r.width, r.y + (y0 + dy) * r.height, { steps: 8 });
    await page.mouse.up();
  }
  await page.waitForTimeout(attente / 2);
  await page.screenshot({ path: join(dossier, `is-${suffixe}-${String(n++).padStart(2, '0')}-${nom}.png`) });
}
await navigateur.close();
serveur.close();
console.log('Captures dans', dossier);
