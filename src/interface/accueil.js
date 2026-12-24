// Page d'accueil : liste des scènes publiées (toutes, en mode brouillon).
// Mode brouillon : essai d'un nouveau look (24.12.2026) : descente en images à travers les échelles, et pour chaque
// scène une vignette et la plage d'échelles qu'elle parcourt.

import { el } from './dom.js';
import { ecrireLongueur } from '../moteur/echelle.js';

// Images de la descente (outils/vignettes.mjs) : largeur du champ de chaque image (m), chiffres affichés.
const DESCENTE = [[3e-3, 1], [3e-4, 1], [3e-5, 1], [3e-6, 1], [1.5e-8, 2], [3e-9, 1]];
// Axe des échelles de chaque scène : de 1 cm à 0,1 nm.
const AXE_MAX = 1e-2, AXE_MIN = 1e-10;

export function afficherAccueil(racine, contenu, textes, brouillon) {
  racine.innerHTML = '';
  const suffixe = brouillon ? '?brouillon' : '';
  const scenes = Object.entries(contenu.scenes).filter(([, s]) => brouillon || s.statut === 'validee');
  const page = brouillon ? accueil2027(contenu, textes, scenes, suffixe) : el('main', { class: 'accueil' },
    el('header', {},
      textes.bloc('h1', 'site-titre'),
      textes.bloc('p', 'site-sous-titre', null, { class: 'sous-titre' }),
    ),
    scenes.length
      ? el('section', {},
          textes.bloc('h2', 'accueil-liste'),
          el('ul', { class: 'liste-scenes' }, scenes.map(([id, s]) => el('li', {},
            el('a', { href: `${suffixe}#${id}`, class: 'carte-scene' },
              el('span', { class: 'titre-scene', html: s.textes.titre?.html || id }),
              el('span', { class: 'sous-titre-scene', html: s.textes['sous-titre']?.html || '' }),
              el('span', { class: 'meta' }, `Chapitre ${s.chapitre}`, s.statut === 'brouillon' ? el('span', { class: 'etiquette-brouillon' }, 'brouillon') : null),
            ),
          ))),
        )
      : textes.bloc('p', 'accueil-vide', null, { class: 'vide' }),
    el('footer', { class: 'pied' }, textes.bloc('span', 'pied-de-page'), el('span', { class: 'version' }, ` · version ${contenu.version}`)),
  );
  racine.append(page);
  document.title = textes.brut('site-titre');
}

// Plage d'échelles d'une scène, lue dans ses données (largeurs de champ des étapes) ; null : échelle des molécules.
function plage(donnees) {
  const v = [];
  const lire = (o) => {
    if (Array.isArray(o)) o.forEach(lire);
    else if (o && typeof o === 'object') {
      for (const [k, x] of Object.entries(o)) {
        if (['depart_m', 'largeur_m', 'fin_lecture_m'].includes(k) && typeof x === 'number') v.push(x);
        else lire(x);
      }
    }
  };
  lire(donnees?.etapes || donnees);
  if (!v.length) return null;
  const max = Math.max(...v), min = Math.min(...v);
  return max / min > 20 ? [max, min] : null;
}

// Petit axe des échelles (une graduation par puissance de 10) et le segment parcouru par la scène.
function axe([haut, bas]) {
  const L = 168, H = 16;
  const x = (m) => 4 + (L - 8) * (Math.log10(AXE_MAX) - Math.log10(m)) / (Math.log10(AXE_MAX) - Math.log10(AXE_MIN));
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${L} ${H}`);
  svg.setAttribute('width', String(L));
  svg.setAttribute('height', String(H));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'axe-echelles');
  const ligne = (x1, y1, x2, y2, cls) => {
    const l = document.createElementNS(NS, 'line');
    Object.entries({ x1, y1, x2, y2, class: cls }).forEach(([k, val]) => l.setAttribute(k, String(val)));
    svg.append(l);
  };
  ligne(x(AXE_MAX), H / 2, x(AXE_MIN), H / 2, 'axe-ligne');
  for (let e = -2; e >= -10; e--) ligne(x(10 ** e), H / 2 - 3, x(10 ** e), H / 2 + 3, 'axe-graduation');
  ligne(x(Math.min(haut, AXE_MAX)), H / 2, x(Math.max(bas, AXE_MIN)), H / 2, 'axe-plage');
  return svg;
}

function accueil2027(contenu, textes, scenes, suffixe) {
  const descente = el('figure', { class: 'descente' },
    el('ol', {}, DESCENTE.map(([W, chiffres], k) => el('li', {},
      el('img', { src: `images/descente-${k + 1}.webp`, alt: '', width: '300', height: '300', decoding: 'async' }),
      el('span', { class: 'champ' }, ecrireLongueur(W, chiffres)),
    ))),
    textes.bloc('figcaption', 'accueil-descente'),
  );
  const ligne = ([id, s]) => {
    const p = plage(s.donnees);
    return el('li', {},
      el('a', { href: `${suffixe}#${id}`, class: 'carte-scene' },
        el('img', { class: 'vignette', src: `images/vignette-${id}.webp`, alt: '', width: '240', height: '240', loading: 'lazy', decoding: 'async' }),
        el('span', { class: 'texte-scene' },
          el('span', { class: 'titre-scene', html: s.textes.titre?.html || id }),
          el('span', { class: 'sous-titre-scene', html: s.textes['sous-titre']?.html || '' }),
          el('span', { class: 'meta' },
            el('span', {}, `Chapitre ${s.chapitre}`),
            s.statut === 'brouillon' ? el('span', { class: 'etiquette-brouillon' }, 'brouillon') : null,
          ),
          el('span', { class: 'plage' },
            axe(p || [1e-8, 1e-9]),
            el('span', {}, p ? textes.brut('accueil-plage').replace('{haut}', ecrireLongueur(p[0], 1)).replace('{bas}', ecrireLongueur(p[1], 1))
              : textes.brut('accueil-plage-molecules')),
          ),
        ),
      ),
    );
  };
  return el('main', { class: 'accueil accueil-2027' },
    textes.bloc('div', 'brouillon-accueil', null, { class: 'bandeau-brouillon' }),
    el('header', { class: 'tete' },
      textes.bloc('h1', 'site-titre'),
      textes.bloc('p', 'site-sous-titre', null, { class: 'sous-titre' }),
    ),
    descente,
    scenes.length
      ? el('section', { class: 'scenes' },
          textes.bloc('h2', 'accueil-liste'),
          el('ul', { class: 'liste-scenes' }, scenes.map(ligne)),
        )
      : textes.bloc('p', 'accueil-vide', null, { class: 'vide' }),
    el('footer', { class: 'pied' }, textes.bloc('span', 'pied-de-page'), el('span', { class: 'version' }, ` · version ${contenu.version}`)),
  );
}
