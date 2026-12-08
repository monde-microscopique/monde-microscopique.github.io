#!/usr/bin/env python3
"""Calcule hors ligne le motif de la scène « hydrate » (fiche F-E) à partir des structures mesurées.

Entrée : scenes/hydrate/structures-sources.json (structures de CuSO₄·5H₂O et de CuSO₄ anhydre).
Sortie : scenes/hydrate/structures.json :
  - « motif » : un bloc de 6 unités CuSO₄·5H₂O découpé dans le cristal réel (molécules entières),
    avec les vecteurs qui le répètent (copies autour du motif pendant le zoom) ;
  - « anhydre » : la place de chaque ion Cu²⁺ et SO₄²⁻ du bloc dans un morceau de 6 unités du cristal
    anhydre, posé au même endroit (réorganisation du solide, décision de Roger du 07.12.2026).

Ce qui est mesuré : positions des atomes dans les deux cristaux. Ce qui est calculé ici : le choix du bloc,
l'appariement des ions entre les deux états (déplacement total le plus petit), l'orientation.
Molécules d'eau : O à sa place mesurée, H dans le plan et la direction mesurés, mais avec la géométrie
idéale de la scène (O–H 96 pm, angle 104,5°), pour que la molécule reste rigide quand elle bouge.

Usage : python3 outils/hydrate_structures.py   (numpy et scipy requis)
Le résultat est enregistré dans le dépôt : la publication n'a pas besoin de Python.
"""
import itertools, json, math
from pathlib import Path
import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial.transform import Rotation

RACINE = Path(__file__).resolve().parent.parent
SRC = RACINE / 'scenes/hydrate/structures-sources.json'
SORTIE = RACINE / 'scenes/hydrate/structures.json'
# Géométrie de l'eau dans la scène (pm, degrés) : celle des données de la scène.
_m = json.loads((RACINE / 'scenes/hydrate/donnees.json').read_text())['motif']
OH, HOH = _m['O_H_pm'], _m['angle_HOH_deg']


def matrice(m):
    a, b, c = m['a'], m['b'], m['c']
    al, be, ga = (math.radians(m[k]) for k in ('alpha', 'beta', 'gamma'))
    va = [a, 0, 0]
    vb = [b * math.cos(ga), b * math.sin(ga), 0]
    cx = c * math.cos(be)
    cy = c * (math.cos(al) - math.cos(be) * math.cos(ga)) / math.sin(ga)
    vc = [cx, cy, math.sqrt(c * c - cx * cx - cy * cy)]
    return np.array([va, vb, vc]).T * 100.0   # colonnes : vecteurs de la maille, en pm


def operer(op, f):
    env = {'x': f[0], 'y': f[1], 'z': f[2]}
    return np.array([eval(e, {}, env) for e in op])   # expressions du fichier source (x, y, z, fractions)


def maille_complete(s):
    """Tous les atomes de la maille (coordonnées fractionnaires ramenées dans [0, 1))."""
    out = []
    for nom, el, *f in s['atomes']:
        for op in s['operations']:
            g = np.mod(operer(op, np.array(f, float)), 1.0)
            if not any(e == el and np.allclose(np.mod(g - h + 0.5, 1) - 0.5, 0, atol=1e-4) for e, h, _ in out):
                out.append((el, g, nom))
    return out


def images(M, at, n=2):
    """Atomes de la maille et de ses voisines (positions cartésiennes, pm)."""
    res = []
    for t in itertools.product(range(-n, n + 1), repeat=3):
        for el, f, nom in at:
            res.append((el, M @ (f + np.array(t)), nom, tuple(t)))
    return res


def kabsch(P, Q):
    """Rotation propre R qui amène les vecteurs P (lignes) au plus près de Q : Q ≈ P Rᵀ."""
    H = P.T @ Q
    U, S, Vt = np.linalg.svd(H)
    d = np.sign(np.linalg.det(Vt.T @ U.T))
    D = np.diag([1, 1, d])
    return Vt.T @ D @ U.T


# ---------------------------------------------------------------- pentahydrate : un bloc de 6 unités
def bloc_pentahydrate(s):
    M = matrice(s['maille'])
    maille = maille_complete(s)
    assert sum(1 for e, _, _ in maille if e == 'Cu') == 2
    tout = images(M, maille, 2)
    Cu = [p for e, p, _, _ in tout if e == 'Cu']
    Ox = [p for e, p, _, _ in tout if e == 'O']
    Hx = [p for e, p, _, _ in tout if e == 'H']
    Sx = [p for e, p, _, t in tout if e == 'S' and max(map(abs, t)) <= 1]

    # Bloc : 3 mailles le long de l'axe le plus court parmi a et c (deux colonnes de 3 ions Cu²⁺).
    meilleur = None
    for axe in (0, 2):
        T = np.eye(3, dtype=int); T[axe, axe] = 3
        A = M @ T                         # vecteurs du bloc (colonnes)
        cuivres = []
        for el, f, nom in maille:
            if el != 'Cu':
                continue
            for k in range(3):
                g = f.copy(); g[axe] += k
                cuivres.append(M @ g)
        cuivres = np.array(cuivres)
        etendue = np.linalg.norm(cuivres - cuivres.mean(0), axis=1).max()
        if meilleur is None or etendue < meilleur[0]:
            meilleur = (etendue, A, cuivres)
    _, A, cuivres = meilleur
    Ainv = np.linalg.inv(A)
    centre = cuivres.mean(0)

    def classe(p):
        """Position ramenée dans le bloc (pour savoir si deux images sont la même molécule du bloc)."""
        f = Ainv @ (p - centre)
        return tuple(np.round(np.mod(f + 1e-6, 1.0), 4))

    # Molécules : sulfates (S + 4 O à moins de 165 pm), eaux (O + 2 H à moins de 110 pm).
    sulfates, eaux = {}, {}
    for S in Sx:
        os_ = [o for o in Ox if np.linalg.norm(o - S) < 165]
        assert len(os_) == 4, len(os_)
        c = classe(S)
        d = np.linalg.norm(S - centre)
        if c not in sulfates or d < sulfates[c][0]:
            sulfates[c] = (d, S, os_)
    for O in Ox:
        hs = [h for h in Hx if np.linalg.norm(h - O) < 110]
        if len(hs) != 2:
            continue
        c = classe(O)
        eaux.setdefault(c, []).append((O, hs))
    assert len(sulfates) == 6, len(sulfates)

    unites = []
    for cu in cuivres:
        liees = []
        for c, imgs in eaux.items():
            for O, hs in imgs:
                if np.linalg.norm(O - cu) < 210:
                    liees.append((c, O, hs))
        assert len(liees) == 4, len(liees)
        unites.append({'Cu': cu, 'liees': liees})
    classes_liees = {c for u in unites for c, _, _ in u['liees']}
    libres = [c for c in eaux if c not in classes_liees]
    assert len(libres) == 6, len(libres)

    # Sulfate et eau libre de chaque unité : appariement du plus petit écart (images les plus proches du Cu²⁺).
    def plus_proche(c, cu, liste):
        return min(liste, key=lambda x: np.linalg.norm(x[0] - cu))
    cs = list(sulfates)
    cout = np.array([[min(np.linalg.norm(S - u['Cu']) for S in [sulfates[c][1] + A @ np.array(t) for t in itertools.product(range(-3, 4), repeat=3)]) for c in cs] for u in unites])
    ri, ci = linear_sum_assignment(cout)
    for i, j in zip(ri, ci):
        c = cs[j]
        S0, os0 = sulfates[c][1], sulfates[c][2]
        t = min((A @ np.array(t) for t in itertools.product(range(-3, 4), repeat=3)), key=lambda v: np.linalg.norm(S0 + v - unites[i]['Cu']))
        unites[i]['S'] = S0 + t
        unites[i]['OS'] = [o + t for o in os0]
    # 5e molécule d'eau : pour chaque molécule du bloc, l'image la plus proche des autres atomes du bloc
    # (elle est liée par des liaisons hydrogène à des ions sulfate et à des molécules d'eau liées au cuivre),
    # puis appariement aux unités (étiquette seulement).
    OS_bloc = np.array([o for u in unites for o in u['OS']] + [O for u in unites for _, O, _ in u['liees']])
    choisies = []
    for c in libres:
        O0, hs0 = eaux[c][0]
        imgs = [(O0 + A @ np.array(t), [h + A @ np.array(t) for h in hs0]) for t in itertools.product(range(-3, 4), repeat=3)]
        choisies.append(min(imgs, key=lambda x: np.linalg.norm(OS_bloc - x[0], axis=1).min()))
    cout = np.array([[np.linalg.norm(O - u['S']) for O, _ in choisies] for u in unites])
    ri, ci = linear_sum_assignment(cout)
    for i, j in zip(ri, ci):
        unites[i]['libre'] = choisies[j]
    return unites, A


# ---------------------------------------------------------------- anhydre : 6 unités
def bloc_anhydre(s):
    M = matrice(s['maille'])
    maille = maille_complete(s)
    tout = images(M, maille, 2)
    # Deux colonnes de 3 ions Cu²⁺ le long de b (octaèdres CuO₆ qui partagent une arête, Cu–Cu 335 pm).
    cuivres = [M @ np.array(f) for f in ([0, 0, 0], [0, .5, 0], [0, 1, 0], [.5, 0, .5], [.5, .5, .5], [.5, 1, .5])]
    Ox = [(p, n) for e, p, n, _ in tout if e == 'O']
    Sx = [p for e, p, _, t in tout if e == 'S' and max(map(abs, t)) <= 1]
    sulfs = []
    for S in Sx:
        os_ = [p for p, _ in Ox if np.linalg.norm(p - S) < 165]
        contacts = sum(1 for o in os_ for cu in cuivres if np.linalg.norm(o - cu) < 250)
        if contacts:
            sulfs.append((contacts, S, os_))
    # Les 6 ions sulfate qui donnent le plus de liaisons Cu–O avec les 6 Cu²⁺, puis le groupe le plus compact.
    centre = np.mean(cuivres, axis=0)
    best = None
    sulfs.sort(key=lambda x: (-x[0], np.linalg.norm(x[1] - centre)))
    for combo in itertools.combinations(range(min(len(sulfs), 14)), 6):
        n = sum(sulfs[k][0] for k in combo)
        e = sum(np.linalg.norm(sulfs[k][1] - centre) for k in combo)
        cle = (-n, e)
        if best is None or cle < best[0]:
            best = (cle, combo)
    choisis = [sulfs[k] for k in best[1]]
    return np.array(cuivres), [(S, os_) for _, S, os_ in choisis], -best[0][0]


# ---------------------------------------------------------------- appariement des deux états
def apparier(cuH, sH, cuA, sA):
    """Rotation, translation et appariement des ions qui rendent le déplacement total le plus petit."""
    PH = np.vstack([cuH, sH]); cH = PH.mean(0)
    PA = np.vstack([cuA, sA]); cA = PA.mean(0)
    best = None
    rots = Rotation.random(4000, random_state=20261207).as_matrix()
    for R0 in rots:
        R = R0
        for _ in range(12):
            a_cu = (cuA - cA) @ R.T + cH
            a_s = (sA - cA) @ R.T + cH
            _, pc = linear_sum_assignment(np.linalg.norm(cuH[:, None] - a_cu[None], axis=2) ** 2)
            _, ps = linear_sum_assignment(np.linalg.norm(sH[:, None] - a_s[None], axis=2) ** 2)
            P = np.vstack([cuA[pc], sA[ps]]) - cA
            Q = np.vstack([cuH, sH]) - cH
            Rn = kabsch(P, Q)
            if np.allclose(Rn, R, atol=1e-9):
                break
            R = Rn
        a = np.vstack([(cuA[pc] - cA) @ R.T + cH, (sA[ps] - cA) @ R.T + cH])
        cout = ((a - np.vstack([cuH, sH])) ** 2).sum()
        if best is None or cout < best[0]:
            best = (cout, R, pc, ps)
    return best[1], best[2], best[3], cH, cA


def main():
    src = json.loads(SRC.read_text())
    unites, A = bloc_pentahydrate(src['pentahydrate'])

    # Repère de la scène : x le long des colonnes de Cu²⁺ (étendue la plus grande), z entre les deux colonnes,
    # y vers le haut. Origine au centre du bloc.
    tous = np.array([u['Cu'] for u in unites])
    centre = np.mean([p for u in unites for p in [u['Cu'], u['S'], *u['OS'], *[O for _, O, _ in u['liees']], u['libre'][0]]], axis=0)
    X = tous - tous.mean(0)
    _, _, Vt = np.linalg.svd(X)
    ex, ez = Vt[0], Vt[1]
    ey = np.cross(ez, ex)
    B = np.array([ex, ey, ez])           # lignes : axes de la scène
    vers = lambda p: B @ (np.asarray(p) - centre)

    atomes, liaisons, eaux, unites_sortie = [], [], [], []
    def ajouter(esp, pos, u, role):
        atomes.append({'espece': esp, 'pos': [round(float(v), 2) for v in vers(pos)], 'unite': u, 'role': role})
        return len(atomes) - 1

    def eau(u, site, O, hs):
        o = vers(O); h1, h2 = vers(hs[0]), vers(hs[1])
        b = (h1 + h2) / 2 - o; b /= np.linalg.norm(b)
        p = h1 - h2; p -= b * (p @ b); p /= np.linalg.norm(p)
        demi = math.radians(HOH) / 2
        iO = len(atomes)
        atomes.append({'espece': 'O', 'pos': [round(float(v), 2) for v in o], 'unite': u, 'role': 'eau'})
        iH = []
        for sgn in (1, -1):
            h = o + b * OH * math.cos(demi) + p * sgn * OH * math.sin(demi)
            atomes.append({'espece': 'H', 'pos': [round(float(v), 2) for v in h], 'unite': u, 'role': 'eau'})
            iH.append(len(atomes) - 1)
            liaisons.append([iO, iH[-1]])
        eaux.append({'unite': u, 'site': site, 'O': iO, 'H': iH, 'pos': atomes[iO]['pos'],
                     'b': [round(float(v), 5) for v in b], 'p': [round(float(v), 5) for v in p],
                     'mesure_H': [[round(float(v), 1) for v in h1], [round(float(v), 1) for v in h2]]})

    # Ordre des unités : par colonne (z), puis le long de la colonne (x).
    ordre = sorted(range(6), key=lambda i: (round(vers(unites[i]['Cu'])[2] / 200), vers(unites[i]['Cu'])[0]))
    for u, i in enumerate(ordre):
        un = unites[i]
        iCu = ajouter('Cu2+', un['Cu'], u, 'Cu')
        iS = ajouter('S', un['S'], u, 'S')
        for o in un['OS']:
            liaisons.append([iS, ajouter('O', o, u, 'sulfate')])
        # Les 4 molécules d'eau liées au Cu²⁺ forment deux paires opposées (centre de symétrie sur le Cu).
        # Noms des places (repères pour l'ordre des départs, choix de l'exécutant) : paire 1 → z+ et z−,
        # paire 2 → y+ et y−.
        cu = vers(un['Cu'])
        liees = sorted(un['liees'], key=lambda x: -abs(vers(x[1])[2] - cu[2]))
        p1 = liees[:2]; p2 = liees[2:]
        p1.sort(key=lambda x: -(vers(x[1])[2] - cu[2]))
        p2.sort(key=lambda x: -(vers(x[1])[1] - cu[1]))
        for site, (_, O, hs) in zip(['z+', 'z-', 'y+', 'y-'], p1 + p2):
            eau(u, site, O, hs)
        eau(u, 'libre', *un['libre'])
        unites_sortie.append({'Cu': iCu, 'S': iS, 'chaine': 0 if u < 3 else 1})

    translations = [[round(float(v), 2) for v in B @ A[:, k]] for k in range(3)]

    # Anhydre.
    cuA, sulfA, contacts = bloc_anhydre(src['anhydre'])
    cuH = np.array([atomes[u['Cu']]['pos'] for u in unites_sortie])
    sH = np.array([atomes[u['S']]['pos'] for u in unites_sortie])
    sA = np.array([S for S, _ in sulfA])
    R, pc, ps, cH, cA = apparier(cuH, sH, cuA, sA)
    place = lambda p: (np.asarray(p) - cA) @ R.T + cH
    anh_cu = [place(cuA[pc[k]]) for k in range(6)]
    anh_s = []
    for k in range(6):
        S_a, os_a = sulfA[ps[k]]
        S_a = place(S_a); os_a = [place(o) for o in os_a]
        u = unites_sortie[k]
        iS = u['S']
        iO = [j for (i, j) in liaisons if i == iS]
        vh = np.array([np.array(atomes[j]['pos']) - np.array(atomes[iS]['pos']) for j in iO])
        best = None
        for perm in itertools.permutations(range(4)):
            va = np.array([os_a[q] - S_a for q in perm])
            Rk = kabsch(vh, va)
            err = np.linalg.norm(vh @ Rk.T - va)
            if best is None or err < best[0]:
                best = (err, perm, Rk, va)
        err, perm, Rk, va = best
        q = Rotation.from_matrix(Rk).as_quat()          # x, y, z, w
        anh_s.append({
            'S': iS, 'O': iO, 'S_fin': [round(float(v), 2) for v in S_a],
            'rotation': [round(float(q[3]), 6), round(float(q[0]), 6), round(float(q[1]), 6), round(float(q[2]), 6)],
            'O_fin': [[round(float(v), 2) for v in S_a + va[i]] for i in range(4)],
            'ecart_tetraedre_pm': round(float(err), 1),
        })

    # Contrôles et chiffres pour le panneau « à contrôler ».
    def dist(a, b): return float(np.linalg.norm(np.asarray(a) - np.asarray(b)))
    cuO_eau = sorted(round(dist(atomes[u['Cu']]['pos'], atomes[e['O']]['pos'])) for u in unites_sortie for e in eaux if e['unite'] == unites_sortie.index(u) and e['site'] != 'libre')
    finO = [o for s in anh_s for o in s['O_fin']]
    voisins_anh = [sum(1 for o in finO if dist(c, o) < 250) for c in anh_cu]
    vol_penta = abs(np.linalg.det(A)) / 6 / 1e6        # nm³ ... en Å³ : pm³ / 1e6
    Ma = matrice(src['anhydre']['maille'])
    vol_anh = abs(np.linalg.det(Ma)) / 4 / 1e6

    sortie = {
        '_note': 'Calculé par outils/hydrate_structures.py à partir de structures-sources.json. Ne pas modifier à la main.',
        'motif': {'atomes': atomes, 'liaisons': liaisons, 'eaux': eaux, 'unites': unites_sortie, 'translations': translations},
        'anhydre': {
            'Cu': [{'index': unites_sortie[k]['Cu'], 'fin': [round(float(v), 2) for v in anh_cu[k]]} for k in range(6)],
            'sulfates': anh_s,
            'voisins_O_par_Cu': voisins_anh,
        },
        'chiffres': {
            'volume_par_unite_A3': {'pentahydrate': round(vol_penta, 1), 'anhydre': round(vol_anh, 1)},
            'Cu_O_eau_pm': [cuO_eau[0], cuO_eau[-1]],
            'liaisons_Cu_O_anhydre_dans_le_bloc': contacts,
        },
    }
    # Trajets des ions : chaque ion (Cu²⁺ seul, ou sulfate d'un bloc qui tourne) suit une courbe de Bézier
    # (départ, point de contrôle, arrivée). Les points de contrôle sont calculés pour qu'aucun ion ne traverse
    # un autre : à chaque instant, deux atomes d'ions différents restent plus loin que min(200 pm,
    # 95 % de leur distance au départ et à l'arrivée).
    ions = []
    for k in range(6):
        a0 = np.array(atomes[unites_sortie[k]['Cu']]['pos']); a1 = np.array(anh_cu[k])
        ions.append({'P0': a0, 'P1': a1, 'vecs': [np.zeros(3)], 'fins': [np.zeros(3)], 'rot': Rotation.identity()})
    for sd in anh_s:
        S0 = np.array(atomes[sd['S']]['pos']); S1 = np.array(sd['S_fin'])
        q = sd['rotation']; Rk = Rotation.from_quat([q[1], q[2], q[3], q[0]])
        vecs = [np.zeros(3)] + [np.array(atomes[j]['pos']) - S0 for j in sd['O']]
        fins = [np.zeros(3)] + [np.array(sd['O_fin'][i]) - S1 for i in range(4)]
        ions.append({'P0': S0, 'P1': S1, 'vecs': vecs, 'fins': fins, 'rot': Rk})
    T = np.linspace(0, 1, 41)
    rotvecs = [io['rot'].as_rotvec() for io in ions]

    def atomes_a(t, C):
        out = []
        for n, io in enumerate(ions):
            c = io['P0'] + 0.0
            centre = (1 - t) ** 2 * io['P0'] + 2 * t * (1 - t) * C[n] + t ** 2 * io['P1']
            Rt = Rotation.from_rotvec(rotvecs[n] * t)
            for v, f in zip(io['vecs'], io['fins']):
                out.append((n, centre + Rt.apply(v) + t * (f - io['rot'].apply(v))))
        return out
    idx = np.array([n for n, io in enumerate(ions) for _ in io['vecs']])
    # Partie des positions qui ne dépend pas des points de contrôle : X(t) = base(t) + 2t(1−t)·C[ion].
    base = np.array([[p - 2 * t * (1 - t) * 0 for _, p in atomes_a(t, [np.zeros(3)] * len(ions))] for t in T])
    poids = 2 * T * (1 - T)
    X0, X1 = base[0], base[-1]
    paires = [(i, j) for i in range(len(idx)) for j in range(i + 1, len(idx)) if idx[i] != idx[j]]
    I = np.array([i for i, _ in paires]); J = np.array([j for _, j in paires])
    seuil = np.minimum(200.0, 0.95 * np.minimum(np.linalg.norm(X0[I] - X0[J], axis=1), np.linalg.norm(X1[I] - X1[J], axis=1)))
    milieux = np.array([(io['P0'] + io['P1']) / 2 for io in ions])

    def positions(delta):
        C = milieux + delta.reshape(-1, 3)
        return base + poids[:, None, None] * C[idx][None]
    def cout(delta):
        X = positions(delta)
        v = X[:, I] - X[:, J]
        d = np.linalg.norm(v, axis=2)
        pen = np.maximum(0, seuil[None] - d)
        f = (pen ** 2).sum() + 1e-4 * (delta ** 2).sum()
        g_pair = (-2 * pen / np.maximum(d, 1e-9))[..., None] * v       # dérivée par rapport à X_i (−… pour X_j)
        gX = np.zeros_like(X)
        np.add.at(gX, (slice(None), I), g_pair)
        np.add.at(gX, (slice(None), J), -g_pair)
        gC = np.zeros((len(ions), 3))
        np.add.at(gC, idx, (gX * poids[:, None, None]).sum(0))
        return f, gC.ravel() + 2e-4 * delta
    from scipy.optimize import minimize
    rs = np.random.default_rng(20261207)
    best = None
    for essai in range(40):
        d0 = rs.normal(0, 200, size=len(ions) * 3) if essai else np.zeros(len(ions) * 3)
        r = minimize(cout, d0, jac=True, method='L-BFGS-B', options={'maxiter': 2000})
        if best is None or r.fun < best.fun:
            best = r
    delta = best.x
    X = positions(delta)
    d = np.linalg.norm(X[:, I] - X[:, J], axis=2)
    marge = float((d - seuil[None]).min())
    pire = float(d.min())
    controles = milieux + delta.reshape(-1, 3)
    for k in range(6):
        sortie['anhydre']['Cu'][k]['controle'] = [round(float(v), 2) for v in controles[k]]
    for k in range(6):
        sortie['anhydre']['sulfates'][k]['controle'] = [round(float(v), 2) for v in controles[6 + k]]
    sortie['chiffres']['plus_petite_distance_pendant_reorganisation_pm'] = round(pire)
    sortie['chiffres']['marge_au_seuil_pm'] = round(marge, 1)
    print('plus petite distance entre ions pendant la réorganisation (pm) :', round(pire), '; marge au seuil :', round(marge, 1))
    assert marge > -5, 'des ions se traversent pendant la réorganisation'

    # ------------------------------------------------------------ ajout d'eau (remarque de Roger du 08.12.2026)
    # L'eau arrive d'abord : chaque molécule se pose contre le solide anhydre compact (place d'attente W),
    # puis entre pendant que les ions s'écartent (même avancement que les ions, en sens inverse), le long d'une
    # courbe de Bézier W → point de contrôle → place dans l'hydrate. Points de contrôle calculés pour que l'O
    # de chaque molécule reste à plus de 230 pm de tout atome d'ion et à plus de 260 pm des autres O d'eau.
    Xions = positions(delta)                        # [t, atome d'ion, 3], t = avancement s (0 hydrate, 1 anhydre)
    compact = Xions[-1]
    cen = compact.mean(0)
    sites = np.array([e['pos'] for e in eaux], float)
    ancre = []
    for e in eaux:
        u = unites_sortie[e['unite']]
        ancre.append(u['S'] if e['site'] == 'libre' else u['Cu'])
    # Place du site quand le solide est compact : le site suit son ion d'ancrage.
    pos_ion = {}
    for n, io in enumerate(ions):
        pass
    a_index = {}
    k = 0
    for n in range(len(ions)):
        for i in range(len(ions[n]['vecs'])):
            a_index.setdefault(n, k); k += 1
    ion_de = {unites_sortie[q]['Cu']: q for q in range(6)}
    ion_de.update({anh_s[q]['S']: 6 + q for q in range(6)})
    W = []
    for kk, e in enumerate(eaux):
        n = ion_de[ancre[kk]]
        dec = compact[a_index[n]] - Xions[0][a_index[n]]
        ici = sites[kk] + dec
        d = ici - cen; d /= np.linalg.norm(d)
        r = ((compact - cen) @ d).max()
        W.append(cen + d * (r + 300))
    W = np.array(W)
    for _ in range(400):
        for i in range(len(W)):
            for j in range(i + 1, len(W)):
                v = W[i] - W[j]; dd = np.linalg.norm(v)
                if dd < 300:
                    v = v / max(dd, 1e-6); m = (300 - dd) / 2 + 1
                    W[i] += v * m; W[j] -= v * m
            dv = W[i] - compact; dd = np.linalg.norm(dv, axis=1)
            for q in np.where(dd < 280)[0]:
                W[i] += dv[q] / dd[q] * (280 - dd[q] + 1)
    nE = len(W)
    g = 1 - T                                       # entrée de l'eau : 0 → 1 quand s va de 1 à 0
    be0, be1, be2 = (1 - g) ** 2, 2 * g * (1 - g), g ** 2
    baseE = be0[:, None, None] * W[None] + be2[:, None, None] * sites[None]
    milE = (W + sites) / 2
    pe = [(i, j) for i in range(nE) for j in range(i + 1, nE)]
    PI = np.array([i for i, _ in pe]); PJ = np.array([j for _, j in pe])
    S_IO, S_EE = 230.0, 260.0

    def coutE(x):
        C = milE + x.reshape(-1, 3)
        E = baseE + be1[:, None, None] * C[None]
        v1 = E[:, :, None] - Xions[:, None]           # [t, eau, ion, 3]
        d1 = np.linalg.norm(v1, axis=3)
        p1 = np.maximum(0, S_IO - d1)
        v2 = E[:, PI] - E[:, PJ]
        d2 = np.linalg.norm(v2, axis=2)
        p2 = np.maximum(0, S_EE - d2)
        f = (p1 ** 2).sum() + (p2 ** 2).sum() + 1e-4 * (x ** 2).sum()
        gE = (-2 * p1 / np.maximum(d1, 1e-9))[..., None] * v1
        gE = gE.sum(2)
        g2 = (-2 * p2 / np.maximum(d2, 1e-9))[..., None] * v2
        np.add.at(gE, (slice(None), PI), g2)
        np.add.at(gE, (slice(None), PJ), -g2)
        gC = (gE * be1[:, None, None]).sum(0)
        return f, gC.ravel() + 2e-4 * x
    best = None
    for essai in range(30):
        x0 = rs.normal(0, 250, size=nE * 3) if essai else np.zeros(nE * 3)
        r = minimize(coutE, x0, jac=True, method='L-BFGS-B', options={'maxiter': 3000})
        if best is None or r.fun < best.fun:
            best = r
    CE = milE + best.x.reshape(-1, 3)
    E = baseE + be1[:, None, None] * CE[None]
    mio = float(np.linalg.norm(E[:, :, None] - Xions[:, None], axis=3).min())
    mee = float(np.linalg.norm(E[:, PI] - E[:, PJ], axis=2).min())
    sortie['anhydre']['eau'] = [{'attente': [round(float(v), 2) for v in W[q]], 'controle': [round(float(v), 2) for v in CE[q]]} for q in range(nE)]
    sortie['chiffres']['entree_eau_plus_petite_distance_O_ion_pm'] = round(mio)
    sortie['chiffres']['entree_eau_plus_petite_distance_O_O_pm'] = round(mee)
    print('entrée de l\'eau : O–ion', round(mio), 'pm ; O–O', round(mee), 'pm')

    SORTIE.write_text(json.dumps(sortie, ensure_ascii=False, indent=1) + '\n')
    print('volume par unité (Å³) :', sortie['chiffres']['volume_par_unite_A3'])
    print('Cu–O(eau) (pm) :', cuO_eau)
    print('O autour de chaque Cu²⁺ dans le bloc anhydre :', voisins_anh)
    print('écart aux tétraèdres (pm) :', [s['ecart_tetraedre_pm'] for s in anh_s])
    print('déplacements Cu (pm) :', [round(dist(atomes[unites_sortie[k]['Cu']]['pos'], anh_cu[k])) for k in range(6)])
    print('déplacements S (pm) :', [round(dist(atomes[unites_sortie[k]['S']]['pos'], anh_s[k]['S_fin'])) for k in range(6)])
    print('translations (pm) :', translations)


if __name__ == '__main__':
    main()
