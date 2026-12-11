#!/usr/bin/env python3
"""Calcule hors ligne la superposition des paires de la scène « isomères » (fiche F-B).

Entrées : scenes/isomeres/donnees.json (liste des paires a, b) et molecules/<id>.json
(coordonnées calculées par outils/molecules.py).
Sortie : scenes/isomeres/superpositions.json, avec, pour chaque paire :
  - la rotation et la translation qui posent la molécule B sur la molécule A (repère propre de A, pm) ;
  - les atomes de B qui tombent sur un atome du même élément de A (à moins de SEUIL_PM).

Méthode (choix de l'exécutant, à contrôler) :
  1. Correspondance des atomes autres que H :
     - si les deux molécules ont le même enchaînement, atome par atome (même notation SMILES,
       au descripteur stéréo près), la correspondance est directe ;
     - sinon (petites molécules), on cherche le plus grand morceau d'enchaînement commun, sans
       regarder les éléments ; à égalité, celui qui fait correspondre le plus d'atomes de carbone,
       puis le plus d'atomes du même élément. On superpose ainsi le squelette carboné.
  2. Rotation (jamais de miroir) et translation qui superposent au mieux les atomes correspondants
     (méthode de Kabsch). Les atomes qui restent à plus de SEUIL_PM de leur partenaire sont écartés
     un par un, puis on recommence : le squelette commun se superpose exactement, la différence ressort.

Usage : python3 outils/superpositions.py   (numpy requis ; il est installé avec RDKit)
"""
import itertools, json
from pathlib import Path
import numpy as np

RACINE = Path(__file__).resolve().parent.parent
SCENE = RACINE / 'scenes' / 'isomeres'
SEUIL_PM = 40.0


def lire_molecule(cle):
    m = json.loads((RACINE / 'molecules' / f'{cle}.json').read_text(encoding='utf-8'))
    m['xyz'] = np.array([a['pos'] for a in m['atomes']], dtype=float)
    m['els'] = [a['el'] for a in m['atomes']]
    m['voisins'] = [set() for _ in m['atomes']]
    for i, j, _ in m['liaisons']:
        m['voisins'][i].add(j)
        m['voisins'][j].add(i)
    m['lourds'] = [i for i, e in enumerate(m['els']) if e != 'H']
    return m


def meme_enchainement(a, b):
    """Correspondance directe atome par atome (atomes lourds), si elle conserve éléments et liaisons."""
    if a['els'] != b['els']:
        return None
    la = {frozenset((i, j)) for i, j, _ in a['liaisons'] if a['els'][i] != 'H' and a['els'][j] != 'H'}
    lb = {frozenset((i, j)) for i, j, _ in b['liaisons'] if b['els'][i] != 'H' and b['els'][j] != 'H'}
    return [(i, i) for i in b['lourds']] if la == lb else None


def plus_grand_commun(a, b):
    """Plus grand enchaînement commun (atomes lourds, éléments ignorés), recherche exhaustive."""
    LA, LB = a['lourds'], b['lourds']
    if len(LA) > 8 or len(LB) > 8:
        raise SystemExit('recherche exhaustive limitée à 8 atomes lourds : donner deux molécules de même enchaînement')
    meilleur, score_max = None, None
    for k in range(min(len(LA), len(LB)), 0, -1):
        for sb in itertools.combinations(LB, k):
            if not connexe(b, sb):
                continue
            for sa in itertools.permutations(LA, k):
                ok = all((sa[p] in a['voisins'][sa[q]]) == (sb[p] in b['voisins'][sb[q]]) for p in range(k) for q in range(p + 1, k))
                if not ok:
                    continue
                carbones = sum(a['els'][x] == 'C' and b['els'][y] == 'C' for x, y in zip(sa, sb))
                memes = sum(a['els'][x] == b['els'][y] for x, y in zip(sa, sb))
                score = (k, carbones, memes)
                if score_max is None or score > score_max:
                    score_max, meilleur = score, list(zip(sb, sa))
        if meilleur:
            return meilleur
    raise SystemExit('aucun enchaînement commun')


def connexe(m, sous):
    sous = set(sous)
    vus, pile = set(), [next(iter(sous))]
    while pile:
        x = pile.pop()
        if x in vus:
            continue
        vus.add(x)
        pile.extend(y for y in m['voisins'][x] if y in sous)
    return vus == sous


def kabsch(P, Q):
    """Rotation propre R et translation t qui minimisent |R P + t - Q| (P, Q : N × 3)."""
    p0, q0 = P.mean(0), Q.mean(0)
    H = (P - p0).T @ (Q - q0)
    U, _, Vt = np.linalg.svd(H)
    d = np.sign(np.linalg.det(Vt.T @ U.T))
    R = Vt.T @ np.diag([1.0, 1.0, d]) @ U.T
    return R, q0 - R @ p0


def superposer(a, b):
    corresp = meme_enchainement(a, b)
    methode = 'même enchaînement : correspondance directe des atomes lourds'
    if corresp is None:
        corresp = plus_grand_commun(a, b)
        methode = 'plus grand enchaînement commun (squelette carboné en priorité)'
    garde = list(corresp)
    ecartes = []
    while True:
        P = b['xyz'][[y for y, _ in garde]]
        Q = a['xyz'][[x for _, x in garde]]
        R, t = kabsch(P, Q)
        ecarts = np.linalg.norm(P @ R.T + t - Q, axis=1)
        if ecarts.max() <= SEUIL_PM or len(garde) <= 3:
            break
        pire = int(ecarts.argmax())
        ecartes.append(garde.pop(pire))
    B = b['xyz'] @ R.T + t
    # Atomes qui coïncident : même élément, à moins de SEUIL_PM ; une seule fois chacun (plus proches d'abord).
    paires = sorted((float(np.linalg.norm(B[i] - a['xyz'][j])), i, j)
                    for i in range(len(B)) for j in range(len(a['xyz'])) if b['els'][i] == a['els'][j])
    partenaire_b, partenaire_a = [-1] * len(B), [-1] * len(a['xyz'])
    for dist, i, j in paires:
        if dist > SEUIL_PM:
            break
        if partenaire_b[i] < 0 and partenaire_a[j] < 0:
            partenaire_b[i], partenaire_a[j] = j, i
    distances = [float(np.linalg.norm(B[i] - a['xyz'][partenaire_b[i]])) for i in range(len(B)) if partenaire_b[i] >= 0]
    return {
        'methode': methode,
        'correspondance': [[int(y), int(x)] for y, x in corresp],
        'ajustes': [[int(y), int(x)] for y, x in garde],
        'ecartes': [[int(y), int(x)] for y, x in ecartes],
        'ecart_ajustes_pm': round(float(ecarts.max()), 1),
        'rotation': [round(float(v), 6) for v in R.flatten()],
        'translation': [round(float(v), 2) for v in t],
        'partenaire_b': partenaire_b,
        'partenaire_a': partenaire_a,
        'coincident': sum(p >= 0 for p in partenaire_b),
        'atomes': len(B),
        'ecart_max_coincident_pm': round(max(distances), 1) if distances else None,
    }


def main():
    donnees = json.loads((SCENE / 'donnees.json').read_text(encoding='utf-8'))
    res = {'_lisez-moi': "Calculé par outils/superpositions.py à partir de molecules/*.json ; ne pas modifier à la main.",
           'seuil_pm': SEUIL_PM, 'paires': {}}
    for p in donnees['paires']:
        a, b = lire_molecule(p['a']), lire_molecule(p['b'])
        s = superposer(a, b)
        res['paires'][p['id']] = {'a': p['a'], 'b': p['b'], **s}
        print(f"{p['id']:9s} {p['a']:15s} / {p['b']:15s} {s['coincident']:2d} atomes sur {s['atomes']:2d} se superposent ; "
              f"{len(s['ajustes'])} atomes ajustés (écart max {s['ecart_ajustes_pm']} pm), écartés : {s['ecartes']}")
    (SCENE / 'superpositions.json').write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    main()
